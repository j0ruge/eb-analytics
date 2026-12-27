import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { Theme } from '../theme';
import { AnimatedPressable } from './AnimatedPressable';
import { SyncStatus } from '../types/sync';
import type { LessonWithDetails } from '../types/lesson';
import { formatSuggestedDate } from '../utils/date';

interface PendingSubmissionRowProps {
  lesson: LessonWithDetails;
  onRetry: (id: string) => void;
  onSend: (id: string) => void;
}

const STATE_LABELS: Partial<Record<SyncStatus, string>> = {
  [SyncStatus.LOCAL]: 'Não enviada',
  [SyncStatus.QUEUED]: 'Na fila para envio',
  [SyncStatus.SENDING]: 'Enviando...',
  [SyncStatus.REJECTED]: 'Rejeitada',
};

const ACTIONS: Partial<
  Record<
    SyncStatus,
    { text: string; spoken: string; icon: keyof typeof Ionicons.glyphMap }
  >
> = {
  [SyncStatus.LOCAL]: {
    text: 'Enviar pra Nuvem',
    spoken: 'Enviar pra Nuvem',
    icon: 'cloud-upload-outline',
  },
  [SyncStatus.QUEUED]: {
    text: 'Tentar agora',
    spoken: 'Tentar enviar agora',
    icon: 'refresh',
  },
  [SyncStatus.REJECTED]: {
    text: 'Tentar novamente',
    spoken: 'Tentar enviar novamente',
    icon: 'refresh',
  },
};

// Spec 008 FR-015 + T026 — list row for /sync.
// The footer names the state and offers what can be done about it:
//   LOCAL    → "Enviar pra Nuvem" button (FR-015a)
//   QUEUED   → "Tentar agora" button
//   SENDING  → spinner, no action
//   REJECTED → reason + "Tentar novamente" (recoverable after
//              catalog write-back; e.g. fix missing professor and re-enqueue)
export function PendingSubmissionRow({ lesson, onRetry, onSend }: PendingSubmissionRowProps) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const isLocal = lesson.sync_status === SyncStatus.LOCAL;
  const isRejected = lesson.sync_status === SyncStatus.REJECTED;
  const action = ACTIONS[lesson.sync_status];

  const title =
    lesson.topic_title || lesson.lesson_title || lesson.series_name || 'Aula';
  const professor =
    lesson.professor_name_resolved || lesson.professor_name || '';

  return (
    <View style={styles.container}>
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>
      <Text style={styles.subtitle}>
        {formatSuggestedDate(lesson.date)}
        {professor ? ` · ${professor}` : ''}
      </Text>

      {isRejected && lesson.sync_error && (
        <Text
          style={styles.error}
          numberOfLines={3}
          accessibilityRole="alert"
          accessibilityLabel={`Envio rejeitado: ${title}. ${lesson.sync_error}`}
        >
          {lesson.sync_error}
        </Text>
      )}

      <View style={styles.footer}>
        <View style={styles.state}>
          {isRejected && (
            <Ionicons
              name="alert-circle"
              size={16}
              color={theme.colors.danger}
              accessible={false}
            />
          )}
          <Text style={[styles.stateText, isRejected && styles.stateTextRejected]}>
            {STATE_LABELS[lesson.sync_status]}
          </Text>
        </View>

        {action ? (
          <AnimatedPressable
            onPress={() => (isLocal ? onSend : onRetry)(lesson.id)}
            style={styles.button}
            accessibilityLabel={`${action.spoken}: ${title}`}
          >
            <Ionicons
              name={action.icon}
              size={18}
              color={theme.colors.background}
              accessible={false}
            />
            <Text style={styles.buttonText}>{action.text}</Text>
          </AnimatedPressable>
        ) : (
          <ActivityIndicator size="small" color={theme.colors.primary} />
        )}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.md,
      marginBottom: theme.spacing.sm,
    },
    title: {
      ...theme.typography.body,
      color: theme.colors.text,
      fontWeight: '600',
    },
    subtitle: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
      marginTop: theme.spacing.xs / 2,
    },
    error: {
      ...theme.typography.bodySmall,
      color: theme.colors.danger,
      marginTop: theme.spacing.sm,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      minHeight: theme.spacing.xxl,
      marginTop: theme.spacing.sm,
    },
    state: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    stateText: {
      ...theme.typography.bodySmall,
      color: theme.colors.textSecondary,
    },
    stateTextRejected: {
      color: theme.colors.danger,
    },
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: theme.spacing.xxl,
      backgroundColor: theme.colors.primary,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.borderRadius.md,
      gap: theme.spacing.xs,
    },
    buttonText: {
      ...theme.typography.label,
      color: theme.colors.background,
      fontWeight: '600',
    },
  });
