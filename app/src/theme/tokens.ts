import type { ViewStyle } from "react-native";

import type { AccessScore, PointStatus } from "@/lib/schemas";

// Renk ve ölçülerin tek kaynağı. Tüm metin/zemin çiftleri WCAG AA (4.5:1),
// kenarlık (anahtarın kapalı izi, çip ve düğme sınırı) 3:1 (WCAG 1.4.11) üstünde; tokens.test.ts denetler
export type Palette = {
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  onPrimary: string;
  border: string;
  divider: string;
  focus: string;
  status: Record<PointStatus, string>;
  statusSoft: Record<PointStatus, string>;
  score: Record<AccessScore, string>;
  scoreSoft: Record<AccessScore, string>;
};

const normal: Palette = {
  background: "#FFFFFF",
  surface: "#F4F6F8",
  text: "#131B22",
  textMuted: "#4B5866",
  primary: "#0E5A6D",
  primarySoft: "#E6F3F6",
  onPrimary: "#FFFFFF",
  border: "#7B8794",
  divider: "#E2E8EE",
  focus: "#0E5A6D",
  status: { working: "#146C3A", broken: "#B42318", unknown: "#4B5866" },
  statusSoft: { working: "#E6F5EC", broken: "#FDECEB", unknown: "#EDF1F5" },
  score: { green: "#146C3A", yellow: "#8A4B00", red: "#B42318", unknown: "#4B5866" },
  scoreSoft: { green: "#E6F5EC", yellow: "#FEF4E2", red: "#FDECEB", unknown: "#EDF1F5" },
};

const dark: Palette = {
  background: "#161E26",
  surface: "#0D131A",
  text: "#F1F5F9",
  textMuted: "#9FB0C2",
  primary: "#5CC8DC",
  primarySoft: "#11313B",
  onPrimary: "#081C22",
  border: "#6C7E90",
  divider: "#253240",
  focus: "#5CC8DC",
  status: { working: "#5EDB96", broken: "#FF8E85", unknown: "#A8B7C7" },
  statusSoft: { working: "#102F20", broken: "#3A1919", unknown: "#212C37" },
  score: { green: "#5EDB96", yellow: "#F7C948", red: "#FF8E85", unknown: "#A8B7C7" },
  scoreSoft: { green: "#102F20", yellow: "#35280B", red: "#3A1919", unknown: "#212C37" },
};

const highContrast: Palette = {
  background: "#000000",
  surface: "#121212",
  text: "#FFFFFF",
  textMuted: "#E0E0E0",
  primary: "#FFD60A",
  primarySoft: "#262000",
  onPrimary: "#000000",
  border: "#FFFFFF",
  divider: "#FFFFFF",
  focus: "#FFD60A",
  status: { working: "#5CE08A", broken: "#FF8A80", unknown: "#E0E0E0" },
  statusSoft: { working: "#0B2413", broken: "#2D0E0C", unknown: "#1E1E1E" },
  score: { green: "#5CE08A", yellow: "#FFD60A", red: "#FF8A80", unknown: "#E0E0E0" },
  scoreSoft: { green: "#0B2413", yellow: "#262000", red: "#2D0E0C", unknown: "#1E1E1E" },
};

export const palettes = { normal, dark, highContrast };

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 } as const;

// Android'de önerilen en küçük dokunma alanı
export const minTouchSize = 48;

export const typography = {
  title: { fontSize: 22, lineHeight: 30, fontWeight: "700", letterSpacing: -0.3 },
  heading: { fontSize: 18, lineHeight: 25, fontWeight: "600", letterSpacing: -0.2 },
  subheading: { fontSize: 16, lineHeight: 22, fontWeight: "600" },
  body: { fontSize: 15, lineHeight: 22, fontWeight: "400" },
  label: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500" },
} as const;

export type TextRole = keyof typeof typography;

export type Shadows = {
  sm: ViewStyle;
  md: ViewStyle;
  lg: ViewStyle;
};

export const buildShadows = (isDark: boolean, highContrast: boolean): Shadows => {
  if (highContrast) {
    return { sm: {}, md: {}, lg: {} };
  }
  const color = "#000000";
  const mult = isDark ? 1.5 : 1;
  return {
    sm: {
      shadowColor: color,
      shadowOpacity: Math.min(0.18, 0.06 * mult),
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    md: {
      shadowColor: color,
      shadowOpacity: Math.min(0.28, 0.11 * mult),
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 5,
    },
    lg: {
      shadowColor: color,
      shadowOpacity: Math.min(0.35, 0.16 * mult),
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 6 },
      elevation: 10,
    },
  };
};

export type Theme = {
  colors: Palette;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  shadows: Shadows;
  highContrast: boolean;
  isDark: boolean;
};
