import { View } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { AppText } from "./AppText";

// Ekran okuyucu satırı "etiket: değer" olarak tek parça okur
export function InfoRow({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: spacing.sm,
        paddingVertical: spacing.sm + 2,
        borderBottomWidth: last ? 0 : 1,
        borderColor: colors.divider,
      }}
    >
      <AppText variant="label" muted style={{ flexShrink: 1 }}>
        {label}
      </AppText>
      <AppText style={{ fontWeight: "600", flexShrink: 1 }}>{value}</AppText>
    </View>
  );
}
