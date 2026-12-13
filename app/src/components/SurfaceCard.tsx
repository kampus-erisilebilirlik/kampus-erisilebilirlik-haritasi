import { useContext } from "react";
import { View, type ViewProps } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { useTheme } from "@/theme/ThemeProvider";

// Test ortamında SafeAreaProvider olmasa da hata fırlatmadan alt sistem çubuğu boşluğunu döndürür
export function useSafeBottomPadding(extra = 24): number {
  const insets = useContext(SafeAreaInsetsContext);
  return (insets?.bottom ?? 0) + extra;
}

// Sayfa zemini (surface) üzerinde gruplanmış içerik kartı; normalde hafif gölge, yüksek kontrastta belirgin çerçeve
export function SurfaceCard({ style, children, ...rest }: ViewProps) {
  const { colors, spacing, radius, shadows, highContrast } = useTheme();
  return (
    <View
      style={[
        {
          padding: spacing.md,
          gap: spacing.sm,
          borderRadius: radius.lg,
          backgroundColor: colors.background,
          borderWidth: highContrast ? 1.5 : 1,
          borderColor: highContrast ? colors.border : colors.divider,
          ...shadows.sm,
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}
