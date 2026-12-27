import { getDatabase } from '../db/client';
import { Professor } from '../types/professor';
import { normalizeCpf, validateCpf } from '../utils/cpf';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';
import { apiClient, CATALOG_WRITE_TIMEOUT_MS } from './apiClient';
import { enqueueCatalogPush } from './catalogPushQueue';

// Whitelist of columns that may be patched via the dynamic UPDATE builder.
// Closes the door on caller-supplied keys (e.g. `id`, `created_at`) being
// silently rewritten through `Partial<Professor>`.
const PROFESSOR_PATCHABLE_COLUMNS: readonly (keyof Professor)[] = ['doc_id', 'name'];

// CPF is optional; when filled it must be valid.
function _parseCpf(value: string | null): string | null {
  if (!value?.trim()) return null;
  if (!validateCpf(value)) {
    throw new Error('CPF inválido');
  }
  return normalizeCpf(value);
}

export const professorService = {
  async createProfessor(data: { doc_id: string | null; name: string }): Promise<Professor> {
    const db = await getDatabase();

    const cleanDocId = _parseCpf(data.doc_id);

    const newProfessor: Professor = {
      id: uuidv4(),
      doc_id: cleanDocId,
      name: data.name.trim(),
      created_at: new Date().toISOString(),
    };

    // Atomic: uniqueness check + insert in one transaction so two concurrent
    // creates with the same CPF can't both pass the check.
    await db.withTransactionAsync(async () => {
      if (cleanDocId !== null) {
        const existing = await db.getFirstAsync<Professor>(
          'SELECT * FROM professors WHERE doc_id = ?',
          [cleanDocId],
        );
        if (existing) {
          throw new Error('CPF já cadastrado');
        }
      }
      await db.runAsync(
        `INSERT INTO professors (id, doc_id, name, created_at) VALUES (?, ?, ?, ?)`,
        [newProfessor.id, newProfessor.doc_id, newProfessor.name, newProfessor.created_at],
      );
    });

    // Push to backend with timeout. Local row is committed; on failure we
    // enqueue for the drainer to retry instead of throwing — offline-first.
    const remotePayload = {
      id: newProfessor.id,
      name: newProfessor.name,
      doc_id: newProfessor.doc_id,
    };
    const r = await apiClient.postWithTimeout(
      '/catalog/professors',
      remotePayload,
      CATALOG_WRITE_TIMEOUT_MS,
    );
    if (r.error) {
      await enqueueCatalogPush(db, {
        entityType: 'PROFESSOR',
        entityId: newProfessor.id,
        op: 'CREATE',
        payload: remotePayload,
        lastError: r.error,
      });
    }

    return newProfessor;
  },

  async getAllProfessors(): Promise<Professor[]> {
    const db = await getDatabase();
    const results = await db.getAllAsync<Professor>(
      'SELECT * FROM professors ORDER BY name ASC',
    );
    return results;
  },

  async getById(id: string): Promise<Professor | null> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<Professor>(
      'SELECT * FROM professors WHERE id = ?',
      [id],
    );
    return result;
  },

  async updateProfessor(id: string, updates: Partial<Professor>): Promise<void> {
    const db = await getDatabase();

    // Filter to allowlisted columns only — protects against `Partial<Professor>`
    // ever growing fields we don't intend to expose to the dynamic UPDATE.
    const entries = Object.entries(updates).filter(([key]) =>
      (PROFESSOR_PATCHABLE_COLUMNS as readonly string[]).includes(key),
    );
    if (entries.length === 0) return;

    // undefined = leave as is, null = clear.
    const cleanDocId = updates.doc_id === undefined ? undefined : _parseCpf(updates.doc_id);

    const trimmedName = updates.name !== undefined ? updates.name.trim() : null;

    // Atomic: uniqueness check + UPDATE in one tx — closes TOCTOU on rapid
    // duplicate calls (debounced autosave double-fire, network retry).
    await db.withTransactionAsync(async () => {
      if (cleanDocId) {
        const dup = await db.getFirstAsync<Professor>(
          'SELECT * FROM professors WHERE doc_id = ? AND id != ?',
          [cleanDocId, id],
        );
        if (dup) {
          throw new Error('CPF já cadastrado');
        }
      }
      const fields: string[] = [];
      const values: unknown[] = [];
      if (cleanDocId !== undefined) {
        fields.push('doc_id');
        values.push(cleanDocId);
      }
      if (trimmedName !== null) {
        fields.push('name');
        values.push(trimmedName);
      }
      if (fields.length === 0) return;
      await db.runAsync(
        `UPDATE professors SET ${fields.map((f) => `${f} = ?`).join(', ')} WHERE id = ?`,
        [...values, id],
      );
    });

    // Push to backend (catalog write-back). Send whichever of {name, doc_id}
    // actually changed so partial updates stay partial.
    const patchPayload: { name?: string; doc_id?: string | null } = {};
    if (trimmedName !== null) patchPayload.name = trimmedName;
    if (cleanDocId !== undefined) patchPayload.doc_id = cleanDocId;

    if (Object.keys(patchPayload).length > 0) {
      const r = await apiClient.patchWithTimeout(
        `/catalog/professors/${id}`,
        patchPayload,
        CATALOG_WRITE_TIMEOUT_MS,
      );
      if (r.status === 404) {
        // Row exists locally but not on server — POST with the local id so
        // future sync_batch calls can resolve professor_id. Need both name
        // and doc_id (or whichever the local row currently has) — fall back
        // to the patch payload which is what the user just set.
        const local = await db.getFirstAsync<{
          name: string;
          doc_id: string | null;
        }>('SELECT name, doc_id FROM professors WHERE id = ?', [id]);
        const postPayload = {
          id,
          name: patchPayload.name ?? local?.name ?? '',
          doc_id: patchPayload.doc_id ?? local?.doc_id ?? null,
        };
        const post = await apiClient.postWithTimeout(
          '/catalog/professors',
          postPayload,
          CATALOG_WRITE_TIMEOUT_MS,
        );
        if (post.error) {
          await enqueueCatalogPush(db, {
            entityType: 'PROFESSOR',
            entityId: id,
            op: 'CREATE',
            payload: postPayload,
            lastError: post.error,
          });
        }
      } else if (r.error) {
        await enqueueCatalogPush(db, {
          entityType: 'PROFESSOR',
          entityId: id,
          op: 'UPDATE',
          payload: patchPayload,
          lastError: r.error,
        });
      }
    }
  },

  async deleteProfessor(id: string): Promise<void> {
    const db = await getDatabase();

    const lessonsCount = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM lessons_data WHERE professor_id = ? OR professor_name = (SELECT name FROM professors WHERE id = ?)',
      [id, id],
    );

    if (lessonsCount && lessonsCount.count > 0) {
      throw new Error('Não é possível excluir professor com aulas vinculadas');
    }

    await db.runAsync('DELETE FROM professors WHERE id = ?', [id]);
  },
};
