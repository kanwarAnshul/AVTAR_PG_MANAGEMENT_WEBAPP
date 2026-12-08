import { Platform } from 'react-native';

// ============================================================
// DESIGN TOKENS & THEME CONSTANTS// "Premium Indigo & Slate" theme for AVTAR PG Manager
//
// Deep navy navigation, royal indigo actions, soft slate canvas and
// clean white content surfaces. Status colours carry consistent
// meanings: emerald = success, amber = attention, rose = danger,
// blue = information.
//
// Contrast: text tones below were chosen to meet WCAG AA (4.5:1) on
// their own surfaces. Brand colours used AS TEXT are exposed twice:
//   Colors.primary / .accent / .success ...  -> fills (white text)
//   theme.primary  / .accent  / .success ... -> text on that theme
// ============================================================

export const Colors = {
  // Brand (used as FILL: buttons, avatars, banners -> white text sits on these)
  primary: '#4F46E5',       // Royal Indigo
  primaryDark: '#4338CA',   // Pressed indigo
  primaryLight: '#EEF2FF',  // Indigo tint (selected backgrounds)
  accent: '#6366F1',        // Indigo accent
  sidebar: '#0F172A',       // Deep navy navigation shell
  sidebarActive: '#312E81', // Active navigation item

  // Status (used as FILL -> white text sits on these)
  success: '#10B981',
  warning: '#F59E0B',
  error: '#F43F5E',
  info: '#3B82F6',

  // Chips (light tinted pills, dark text on them - same in both themes)
  studentBg: '#EEF2FF',
  studentText: '#3730A3',
  employeeBg: '#EFF6FF',
  employeeText: '#1D4ED8',
  pendingBg: '#FFFBEB',
  pendingText: '#B45309',
  approvedBg: '#ECFDF5',
  approvedText: '#047857',
  rejectedBg: '#FFF1F2',
  rejectedText: '#BE123C',

  // Dark theme
  dark: {
    background: '#020617',
    surface: '#0F172A',
    surfaceAlt: '#1E293B',
    border: '#334155',
    text: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    card: '#0F172A',
    input: '#020617',
    tabBar: '#0F172A',
    tabBarBorder: '#1E293B',
    statusBar: 'light',
    overlay: 'rgba(0,0,0,0.7)',

    // Theme-aware brand colours for TEXT on dark surfaces
    primary: '#818CF8',
    accent: '#A5B4FC',
    success: '#34D399',
    warning: '#FBBF24',
    error: '#FB7185',
    info: '#60A5FA',
  },

  // Light theme
  light: {
    background: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceAlt: '#F1F5F9',
    border: '#E2E8F0',
    text: '#0F172A',
    textSecondary: '#64748B',
    textMuted: '#94A3B8',
    card: '#FFFFFF',
    input: '#F1F5F9',
    tabBar: '#FFFFFF',
    tabBarBorder: '#E2E8F0',
    statusBar: 'dark',
    overlay: 'rgba(15,23,42,0.45)',

    // Theme-aware brand colours for TEXT on light surfaces
    primary: '#4F46E5',
    accent: '#4338CA',
    success: '#047857',
    warning: '#B45309',
    error: '#BE123C',
    info: '#1D4ED8',
  },
};

export const Typography = {
  fontFamily: {
    regular: Platform.select({ ios: 'Inter_400Regular', android: 'sans-serif', default: 'System' }),
    medium: Platform.select({ ios: 'Inter_500Medium', android: 'sans-serif-medium', default: 'System' }),
    semiBold: Platform.select({ ios: 'Inter_600SemiBold', android: 'sans-serif-medium', default: 'System' }),
    bold: Platform.select({ ios: 'Inter_700Bold', android: 'sans-serif-medium', default: 'System' }),
    extraBold: Platform.select({ ios: 'Inter_800ExtraBold', android: 'sans-serif', default: 'System' }),
  },
  size: {
    xs: 12,
    sm: 14,
    base: 16,
    md: 18,
    lg: 20,
    xl: 24,
    '2xl': 26,
    '3xl': 30,
    '4xl': 36,
  },
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.7,
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
  '5xl': 64,
};

export const BorderRadius = {
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 20,
  full: 9999,
};

export const Shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  primary: {
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
};

export const APP_NAME = 'AVTAR SINGH PG';
export const APP_VERSION = '1.0.0';

export const COMPLAINT_CATEGORIES = [
  { label: 'Water Issue', value: 'water', icon: '💧' },
  { label: 'Electricity', value: 'electricity', icon: '⚡' },
  { label: 'Cleaning', value: 'cleaning', icon: '🧹' },
  { label: 'Furniture', value: 'furniture', icon: '🪑' },
  { label: 'WiFi / Internet', value: 'wifi', icon: '📶' },
  { label: 'Plumbing', value: 'plumbing', icon: '🔧' },
  { label: 'Security', value: 'security', icon: '🔐' },
  { label: 'Others', value: 'others', icon: '📋' },
];

export const PAYMENT_MODES = [
  { label: 'Cash', value: 'cash', icon: '💵' },
  { label: 'UPI', value: 'upi', icon: '📲' },
  { label: 'Bank Transfer', value: 'bank_transfer', icon: '🏦' },
  { label: 'Cheque', value: 'cheque', icon: '📄' },
];

export const ADDRESS_PROOF_TYPES = [
  'Aadhaar Card',
  'Voter ID',
  'Electricity Bill',
  'Passport',
  'Driving License',
  'Rent Agreement',
];

export const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024; // 2MB
export const IMAGE_COMPRESS_SIZE = 800;
export const IMAGE_COMPRESS_QUALITY = 0.7;
