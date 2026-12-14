import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useColorScheme } from "react-native";

import { useSettingsStore, type ThemeMode } from "@/store/settings";
import { buildShadows, palettes, radius, spacing, typography, type Theme } from "./tokens";

const buildTheme = (mode: "light" | "dark", highContrast: boolean): Theme => {
  const isDark = highContrast || mode === "dark";
  const colors = highContrast ? palettes.highContrast : isDark ? palettes.dark : palettes.normal;
  return {
    colors,
    spacing,
    radius,
    typography,
    shadows: buildShadows(isDark, highContrast),
    highContrast,
    isDark,
  };
};

const ThemeContext = createContext<Theme>(buildTheme("light", false));

function resolveMode(themeMode: ThemeMode, systemScheme: ReturnType<typeof useColorScheme>): "light" | "dark" {
  if (themeMode === "dark") return "dark";
  if (themeMode === "light") return "light";
  return systemScheme === "dark" ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const highContrast = useSettingsStore((s) => s.highContrast);
  const themeMode = useSettingsStore((s) => s.themeMode);
  const systemScheme = useColorScheme();
  const mode = resolveMode(themeMode, systemScheme);
  const theme = useMemo(() => buildTheme(mode, highContrast), [mode, highContrast]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
