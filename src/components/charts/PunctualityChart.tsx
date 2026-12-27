import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { useChartWidth } from '../../hooks/useChartWidth';
import { useTheme } from '../../hooks/useTheme';
import { Theme } from '../../theme';
import { PunctualityDatum } from '../../types/dashboard';
import { formatDayMonth } from '../../utils/date';
import { axisMax } from '../../utils/chart';

interface PunctualityChartProps {
  data: PunctualityDatum[];
  onBarPress?: (datum: PunctualityDatum) => void;
}

function colorFor(theme: Theme, minutes: number): string {
  if (minutes < 0) return theme.colors.chartNeutral;
  if (minutes > 5) return theme.colors.chartWarning;
  return theme.colors.chartPrimary;
}

export function PunctualityChart({
  data,
  onBarPress,
}: PunctualityChartProps) {
  const { theme } = useTheme();
  const width = useChartWidth();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const barData = useMemo(
    () =>
      data.map((datum) => ({
        // An early start has no delay to draw; its label still says how early (-8).
        value: Math.max(0, datum.minutesLate),
        label: formatDayMonth(datum.date),
        frontColor: colorFor(theme, datum.minutesLate),
        topLabelComponent: () => (
          <Text style={styles.valueLabel}>{`${datum.minutesLate}`}</Text>
        ),
        onPress: () => {
          onBarPress?.(datum);
        },
      })),
    [data, theme, styles.valueLabel, onBarPress],
  );

  return (
    <View style={styles.container}>
      <BarChart
        width={width}
        overflowTop={20}
        data={barData}
        barWidth={22}
        spacing={18}
        initialSpacing={12}
        endSpacing={12}
        noOfSections={5}
        maxValue={axisMax([10, ...data.map((d) => d.minutesLate)], 5)}
        yAxisTextStyle={styles.axisText}
        xAxisLabelTextStyle={styles.axisText}
        xAxisColor={theme.colors.chartAxis}
        yAxisColor={theme.colors.chartAxis}
        rulesColor={theme.colors.chartGrid}
        rulesType="dashed"
        showReferenceLine1
        referenceLine1Position={5}
        referenceLine1Config={{
          color: theme.colors.chartReferenceLine,
          dashWidth: 4,
          dashGap: 4,
        }}
        isAnimated
        animationDuration={400}
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.sm,
    },
    axisText: {
      ...theme.typography.caption,
      color: theme.colors.chartAxis,
    },
    valueLabel: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      marginBottom: theme.spacing.xs,
    },
  });
