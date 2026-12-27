import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { Theme } from '../theme';
import { AnimatedPressable } from './AnimatedPressable';

interface CounterStepperProps {
  label: string;
  value: number;
  onIncrement: () => void;
  onDecrement: () => void;
  disabled?: boolean;
}

export function CounterStepper({ label, value, onIncrement, onDecrement, disabled }: CounterStepperProps) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.controls}>
        {!disabled && (
          <AnimatedPressable
            style={styles.button}
            onPress={onDecrement}
            accessibilityLabel={`Diminuir ${label}`}
          >
            <Ionicons name="remove" size={24} color={theme.colors.background} />
          </AnimatedPressable>
        )}

        <View style={styles.valueContainer}>
          <Text
            style={styles.value}
            accessibilityLabel={`${label}: ${value}`}
            accessibilityLiveRegion="polite"
          >
            {value}
          </Text>
        </View>

        {!disabled && (
          <AnimatedPressable
            style={styles.button}
            onPress={onIncrement}
            accessibilityLabel={`Aumentar ${label}`}
          >
            <Ionicons name="add" size={24} color={theme.colors.background} />
          </AnimatedPressable>
        )}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => StyleSheet.create({
  container: {
    marginVertical: theme.spacing.sm,
  },
  label: {
    ...theme.typography.label,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.xs,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.xs,
    minHeight: theme.spacing.xxl,
  },
  button: {
    width: theme.spacing.xxl,
    height: theme.spacing.xxl,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  valueContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  value: {
    ...theme.typography.h3,
    color: theme.colors.text,
  },
});
