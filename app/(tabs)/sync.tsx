import React, { useState, useCallback, useMemo, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Alert,
  ActivityIndicator,
  FlatList,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { lessonService } from "../../src/services/lessonService";
import { exportService } from "../../src/services/exportService";
import { syncService } from "../../src/services/syncService";
import { useTheme } from "../../src/hooks/useTheme";
import { useAuth } from "../../src/hooks/useAuth";
import { useSyncQueue } from "../../src/hooks/useSyncQueue";
import { Theme } from "../../src/theme";
import { AnimatedPressable } from "../../src/components/AnimatedPressable";
import { SkeletonLoader } from "../../src/components/SkeletonLoader";
import { ErrorRetry } from "../../src/components/ErrorRetry";
import { PendingSubmissionRow } from "../../src/components/PendingSubmissionRow";
import { SyncHistoryRow } from "../../src/components/SyncHistoryRow";
import { LessonStatus, type LessonWithDetails } from "../../src/types/lesson";
import { SyncStatus } from "../../src/types/sync";

export default function SyncScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { retryNow, sending: queueSending } = useSyncQueue();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [completedCount, setCompletedCount] = useState(0);
  const [exportedCount, setExportedCount] = useState(0);
  const [pending, setPending] = useState<LessonWithDetails[]>([]);
  const [history, setHistory] = useState<LessonWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadAll = useCallback(async () => {
    if (authLoading) return;
    try {
      setError(false);
      setLoading(true);
      const lessons = await lessonService.getAllLessonsWithDetails(user?.id ?? null);
      const countByStatus = (status: LessonStatus) =>
        lessons.filter((lesson) => lesson.status === status).length;
      setCompletedCount(countByStatus(LessonStatus.COMPLETED));
      setExportedCount(countByStatus(LessonStatus.EXPORTED));

      if (user?.id) {
        const lists = await syncService.listForSyncScreen(user.id);
        setPending(lists.pending);
        setHistory(lists.history);
      } else {
        setPending([]);
        setHistory([]);
      }
    } catch (err) {
      console.error("Failed to load sync screen data:", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [authLoading, user?.id]);

  // Re-load on focus and whenever the sync loop wraps up a batch.
  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll]),
  );

  // Refresh only on the true → false transition of `queueSending` so mount
  // (where it starts `false`) does not race the useFocusEffect load.
  const prevSendingRef = useRef(queueSending);
  useEffect(() => {
    const wasSending = prevSendingRef.current;
    prevSendingRef.current = queueSending;
    if (wasSending && !queueSending) {
      loadAll().catch((err) =>
        console.error("queue-finished refresh failed:", err),
      );
    }
  }, [queueSending, loadAll]);

  async function handleExport() {
    if (completedCount === 0) {
      Alert.alert("Aviso", "Não há aulas finalizadas para exportar.");
      return;
    }
    setExporting(true);
    try {
      await exportService.exportData(user);
      Alert.alert(
        "Sucesso",
        `${completedCount} aula(s) exportada(s) com sucesso!`,
      );
      await loadAll();
    } catch (err: unknown) {
      Alert.alert(
        "Erro na Exportação",
        err instanceof Error ? err.message : String(err),
      );
    } finally {
      setExporting(false);
    }
  }

  const handleRetry = useCallback(
    (id: string) => {
      retryNow([id]).catch((err) => {
        console.error("retryNow failed:", err);
        Alert.alert(
          "Erro",
          err instanceof Error ? err.message : "Falha ao tentar novamente",
        );
      });
    },
    [retryNow],
  );

  const handleSend = useCallback(
    async (id: string) => {
      // Shows the row as sending, without its button, until the real status is read back.
      setPending((rows) =>
        rows.map((row) =>
          row.id === id ? { ...row, sync_status: SyncStatus.SENDING } : row,
        ),
      );
      try {
        await syncService.enqueue(id);
        await retryNow([id]);
      } catch (err) {
        console.error("handleSend failed:", err);
        Alert.alert(
          "Erro",
          err instanceof Error ? err.message : "Falha ao enviar para a nuvem",
        );
      }
      await loadAll();
    },
    [retryNow, loadAll],
  );

  if (loading || authLoading) {
    return (
      <View style={styles.container}>
        <SkeletonLoader count={2} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <ErrorRetry onRetry={loadAll} />
      </View>
    );
  }

  // One filled button per screen: with a login, sending to the cloud is the main action.
  const exportTextColor = isAuthenticated
    ? theme.colors.primary
    : theme.colors.background;
  const showHistory = pending.length === 0 && history.length > 0;
  const showEmpty = pending.length === 0 && history.length === 0;

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={pending}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <PendingSubmissionRow
          lesson={item}
          onRetry={handleRetry}
          onSend={handleSend}
        />
      )}
      ListHeaderComponent={
        <View>
          <View style={styles.card}>
            <Text style={styles.title}>Status da Sincronização</Text>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Aulas Finalizadas:</Text>
              <Text style={styles.statValue}>{completedCount}</Text>
            </View>
            {exportedCount > 0 && (
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Aulas Exportadas:</Text>
                <Text style={styles.statValue}>{exportedCount}</Text>
              </View>
            )}
            <Text style={styles.info}>
              O arquivo exportado leva todas as aulas finalizadas, inclusive as
              que já foram para a nuvem.
            </Text>
          </View>

          <AnimatedPressable
            style={[
              styles.exportButton,
              isAuthenticated && styles.exportButtonSecondary,
              completedCount === 0 && styles.disabledButton,
            ]}
            onPress={handleExport}
            disabled={exporting || completedCount === 0}
          >
            {exporting ? (
              <ActivityIndicator color={exportTextColor} />
            ) : (
              <Text style={[styles.exportButtonText, { color: exportTextColor }]}>
                Exportar Dados (JSON)
              </Text>
            )}
          </AnimatedPressable>

          {!authLoading && !isAuthenticated && (
            <AnimatedPressable
              style={styles.syncNotice}
              onPress={() => router.push("/login")}
              accessibilityLabel="Faça login para sincronizar com a nuvem"
            >
              <Ionicons
                name="cloud-offline-outline"
                size={20}
                color={theme.colors.textSecondary}
                accessible={false}
              />
              <Text style={styles.syncNoticeText}>
                Faça login para sincronizar com a nuvem
              </Text>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={theme.colors.textSecondary}
                accessible={false}
              />
            </AnimatedPressable>
          )}

          {isAuthenticated && showHistory && (
            <View style={styles.allDoneBanner}>
              <Ionicons
                name="checkmark-done-circle"
                size={22}
                color={theme.colors.background}
                accessible={false}
              />
              <Text style={styles.allDoneBannerText}>Tudo em dia</Text>
            </View>
          )}

          {isAuthenticated && pending.length > 0 && (
            <Text style={styles.sectionHeader}>
              Pendentes ({pending.length})
            </Text>
          )}
        </View>
      }
      ListFooterComponent={
        <View>
          {isAuthenticated && showHistory && (
            <View>
              <Text style={styles.sectionHeader}>
                Enviadas nos últimos 7 dias
              </Text>
              {history.map((item) => (
                <SyncHistoryRow key={item.id} lesson={item} />
              ))}
            </View>
          )}

          {isAuthenticated && showEmpty && (
            <View style={styles.emptyState}>
              <Ionicons
                name="cloud-done-outline"
                size={48}
                color={theme.colors.textSecondary}
                accessible={false}
              />
              <Text style={styles.emptyStateText}>
                Nenhuma submissão pendente.
              </Text>
            </View>
          )}
        </View>
      }
    />
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.surface,
    },
    content: {
      padding: theme.spacing.md,
    },
    card: {
      backgroundColor: theme.colors.surfaceElevated,
      padding: theme.spacing.md,
      borderRadius: theme.borderRadius.lg,
      marginBottom: theme.spacing.md,
    },
    title: {
      ...theme.typography.h3,
      color: theme.colors.text,
      marginBottom: theme.spacing.sm,
    },
    statRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    statLabel: {
      ...theme.typography.body,
      color: theme.colors.textSecondary,
    },
    statValue: {
      ...theme.typography.h3,
      color: theme.colors.text,
    },
    info: {
      marginTop: theme.spacing.sm,
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    exportButton: {
      backgroundColor: theme.colors.primary,
      padding: theme.spacing.md,
      borderRadius: theme.borderRadius.md,
      borderWidth: 1,
      borderColor: theme.colors.primary,
      alignItems: "center",
      marginBottom: theme.spacing.md,
    },
    exportButtonSecondary: {
      backgroundColor: theme.colors.surfaceElevated,
    },
    disabledButton: {
      opacity: 0.5,
    },
    exportButtonText: {
      ...theme.typography.body,
      fontWeight: "600",
    },
    syncNotice: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.borderRadius.md,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
      marginBottom: theme.spacing.md,
    },
    syncNoticeText: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
      flex: 1,
    },
    allDoneBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.success,
      padding: theme.spacing.md,
      borderRadius: theme.borderRadius.md,
      marginBottom: theme.spacing.md,
    },
    allDoneBannerText: {
      ...theme.typography.body,
      color: theme.colors.background,
      fontWeight: "bold",
    },
    sectionHeader: {
      ...theme.typography.h3,
      color: theme.colors.text,
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.sm,
    },
    emptyState: {
      alignItems: "center",
      paddingVertical: theme.spacing.xxl,
      gap: theme.spacing.md,
    },
    emptyStateText: {
      ...theme.typography.body,
      color: theme.colors.textSecondary,
    },
  });
