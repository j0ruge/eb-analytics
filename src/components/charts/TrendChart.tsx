import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import { useChartWidth } from '../../hooks/useChartWidth';
import { useTheme } from '../../hooks/useTheme';
import { Theme } from '../../theme';
import { TrendDatum } from '../../types/dashboard';
import { formatDayMonth } from '../../utils/date';
import { axisMax } from '../../utils/chart';

interface TrendChartProps {
  data: TrendDatum[];
  onPointPress?: (datum: TrendDatum) => void;
}

export function TrendChart({ data, onPointPress }: TrendChartProps) {
  const { theme } = useTheme();
  const width = useChartWidth();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const chartData = useMemo(
    () =>
      data.map((datum) => ({
        value: datum.attendanceEnd,
        label: formatDayMonth(datum.date),
        onPress: () => {
          onPointPress?.(datum);
        },
      })),
    [data, onPointPress],
  );

  return (
    <View style={styles.container}>
      <LineChart
        width={width}
        overflowTop={20}
        data={chartData}
        thickness={2}
        color={theme.colors.chartPrimary}
        dataPointsColor={theme.colors.chartPrimary}
        dataPointsRadius={4}
        xAxisColor={theme.colors.chartAxis}
        yAxisColor={theme.colors.chartAxis}
        yAxisTextStyle={styles.axisText}
        xAxisLabelTextStyle={styles.axisText}
        rulesColor={theme.colors.chartGrid}
        rulesType="dashed"
        noOfSections={4}
        maxValue={axisMax(data.map((d) => d.attendanceEnd), 4)}
        initialSpacing={23}
        endSpacing={23}
        spacing={40}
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
  });
