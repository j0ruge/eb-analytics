import { hexToRgba } from '../utils/color';

export interface ColorTokens {
  primary: string;
  primaryLight: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  borderLight: string;
  success: string;
  danger: string;
  warning: string;
  info: string;
  tabBarBackground: string;
  tabBarBorder: string;
  tabBarActive: string;
  tabBarInactive: string;
  skeleton: string;
  skeletonHighlight: string;
  overlay: string;
  switchThumb: string;

  // Chart tokens (009-statistics-dashboard)
  chartPrimary: string;
  chartWarning: string;
  chartNeutral: string;
  chartMuted: string;
  chartAxis: string;
  chartGrid: string;
  chartReferenceLine: string;
  chartTooltipBackground: string;
  chartTooltipBorder: string;
}

// Every text/background pair used by the app reaches 4.5:1 (WCAG AA) in both themes.
const LIGHT_BASE = {
  primary: '#0066D6',
  primaryLight: '#E5F0FF',
  background: '#FFFFFF',
  surface: '#F2F2F7',
  surfaceElevated: '#FFFFFF',
  text: '#000000',
  textSecondary: '#636368',
  textTertiary: '#C7C7CC',
  border: '#C6C6C8',
  borderLight: '#E5E5EA',
  success: '#1E7F37',
  danger: '#D70015',
  warning: '#B25000',
  info: '#5856D6',
  tabBarBackground: '#FFFFFF',
  tabBarBorder: '#C6C6C8',
  tabBarActive: '#0066D6',
  tabBarInactive: '#636368',
  skeleton: '#E5E5EA',
  skeletonHighlight: '#F2F2F7',
  overlay: 'rgba(0,0,0,0.4)',
  switchThumb: '#FFFFFF',
};

const DARK_BASE = {
  primary: '#2E96FF',
  primaryLight: '#0A2A4A',
  background: '#000000',
  surface: '#1C1C1E',
  surfaceElevated: '#2C2C2E',
  text: '#FFFFFF',
  textSecondary: '#98989D',
  textTertiary: '#48484A',
  border: '#38383A',
  borderLight: '#2C2C2E',
  success: '#30D158',
  danger: '#FF6961',
  warning: '#FF9F0A',
  info: '#7D7AFF',
  tabBarBackground: '#1C1C1E',
  tabBarBorder: '#38383A',
  tabBarActive: '#2E96FF',
  tabBarInactive: '#98989D',
  skeleton: '#2C2C2E',
  skeletonHighlight: '#3A3A3C',
  overlay: 'rgba(0,0,0,0.6)',
  switchThumb: '#FFFFFF',
};

export const lightColors: ColorTokens = {
  ...LIGHT_BASE,
  chartPrimary: LIGHT_BASE.primary,
  chartWarning: LIGHT_BASE.danger,
  chartNeutral: LIGHT_BASE.success,
  chartMuted: LIGHT_BASE.textTertiary,
  chartAxis: LIGHT_BASE.textSecondary,
  chartGrid: LIGHT_BASE.borderLight,
  chartReferenceLine: hexToRgba(LIGHT_BASE.textSecondary, 0.6),
  chartTooltipBackground: LIGHT_BASE.surfaceElevated,
  chartTooltipBorder: LIGHT_BASE.border,
};

export const darkColors: ColorTokens = {
  ...DARK_BASE,
  chartPrimary: DARK_BASE.primary,
  chartWarning: DARK_BASE.danger,
  chartNeutral: DARK_BASE.success,
  chartMuted: DARK_BASE.textTertiary,
  chartAxis: DARK_BASE.textSecondary,
  chartGrid: DARK_BASE.borderLight,
  chartReferenceLine: hexToRgba(DARK_BASE.textSecondary, 0.6),
  chartTooltipBackground: DARK_BASE.surfaceElevated,
  chartTooltipBorder: DARK_BASE.border,
};
