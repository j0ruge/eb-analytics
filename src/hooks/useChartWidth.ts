import { useWindowDimensions } from 'react-native';
import { useTheme } from './useTheme';

// react-native-gifted-charts reserves this for the labels at the left of the axis.
const Y_AXIS_WIDTH = 36;

/**
 * Plot width that fits inside a ChartCard. Without it the chart grows with its
 * data and runs past the card; with it, the extra lessons scroll.
 */
export function useChartWidth(): number {
  const { width } = useWindowDimensions();
  const { theme } = useTheme();
  // Card margin + card padding, on both sides.
  return width - theme.spacing.md * 4 - Y_AXIS_WIDTH;
}
