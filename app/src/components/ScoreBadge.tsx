import Ionicons from "@expo/vector-icons/Ionicons";
import { View } from "react-native";

import { accessScoreIcon } from "@/lib/icons";
import { accessScoreLabel } from "@/lib/labels";
import type { AccessScore } from "@/lib/schemas";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText } from "./AppText";

// Bina puanı: renk, simge ve metin birlikte (WCAG 1.4.1). Yumuşak semantik zemin + yüksek kontrastta belirgin çerçeve
export function ScoreBadge({ score, large = false }: { score: AccessScore; large?: boolean }) {
  const { colors, spacing, radius, highContrast } = useTheme();
  const color = colors.score[score];
  const bg = colors.scoreSoft[score];
  return (
    <View
      accessible
      accessibilityLabel={`Erişilebilirlik puanı: ${accessScoreLabel[score]}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        gap: large ? spacing.sm : 5,
        paddingHorizontal: large ? spacing.md : spacing.sm + 2,
        paddingVertical: large ? spacing.sm : 4,
        borderRadius: large ? radius.md : radius.pill,
        borderWidth: highContrast ? (large ? 2 : 1.5) : 0,
        borderColor: color,
        backgroundColor: bg,
      }}
    >
      <Ionicons name={accessScoreIcon[score]} size={large ? 24 : 15} color={color} importantForAccessibility="no" />
      <AppText
        variant={large ? "subheading" : "label"}
        accessibilityRole="text"
        style={{ color, ...(large ? {} : { fontSize: 13, lineHeight: 18 }) }}
      >
        {accessScoreLabel[score]}
      </AppText>
    </View>
  );
}
