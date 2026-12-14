import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Link } from "expo-router";
import { View } from "react-native";

import { formatDistance, formatNumber } from "@/lib/format";
import { pointTypeIcon } from "@/lib/icons";
import { pointA11yLabel, pointSubtitle } from "@/lib/points";
import type { Point } from "@/lib/schemas";
import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";
import { AppPressable } from "./AppPressable";
import { AppText } from "./AppText";
import { StatusBadge } from "./StatusBadge";

// Nokta detayına giden liste satırı: tür simgesi, ad, tür · bina · kat, durum ve (konum varsa) mesafe;
// ekran okuyucu satırı tek parça okur
export function PointRow({ point, distance }: { point: Point; distance?: number }) {
  const { colors, spacing, radius, shadows, highContrast } = useTheme();
  const buildingName = useDataStore((s) => s.buildings.find((b) => b.id === point.building_id)?.name);
  const label = pointA11yLabel(point, buildingName);
  const broken = point.status === "broken";

  return (
    <Link href={{ pathname: "/nokta/[id]", params: { id: point.id } }} asChild>
      <AppPressable
        accessibilityRole="link"
        accessibilityLabel={distance === undefined ? label : `${label}, ${formatDistance(distance)}`}
        accessibilityHint="Ayrıntıları açar"
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm + 4,
          padding: spacing.sm + 4,
          borderWidth: highContrast ? 1.5 : 1,
          borderColor: highContrast ? colors.border : colors.divider,
          borderRadius: radius.lg,
          backgroundColor: colors.background,
          ...shadows.sm,
          opacity: pressed ? 0.82 : 1,
        })}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: radius.md,
            backgroundColor: broken ? colors.statusSoft.broken : colors.primarySoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialCommunityIcons
            name={pointTypeIcon[point.type]}
            size={22}
            color={broken ? colors.status.broken : colors.primary}
            importantForAccessibility="no"
          />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <AppText variant="subheading">{point.name}</AppText>
          <AppText variant="caption" muted>
            {pointSubtitle(point, buildingName)}
          </AppText>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, flexWrap: "wrap", marginTop: 3 }}>
            <StatusBadge status={point.status} />
            {point.type === "ramp" && point.ramp_slope_pct !== null && (
              <View
                style={{
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 4,
                  borderRadius: radius.pill,
                  backgroundColor:
                    point.ts9111_compliant === false ? colors.statusSoft.broken : colors.surface,
                }}
              >
                <AppText
                  style={{
                    fontSize: 12,
                    lineHeight: 16,
                    fontWeight: "600",
                    color: point.ts9111_compliant === false ? colors.status.broken : colors.text,
                  }}
                >
                  {`Eğim: %${formatNumber(point.ramp_slope_pct)}`}
                </AppText>
              </View>
            )}
          </View>
        </View>
        <View style={{ alignItems: "flex-end", gap: 4 }}>
          {distance !== undefined && (
            <View
              style={{
                paddingHorizontal: spacing.sm,
                paddingVertical: 3,
                borderRadius: radius.pill,
                backgroundColor: colors.primarySoft,
              }}
            >
              <AppText variant="caption" style={{ color: colors.primary, fontWeight: "700" }}>
                {formatDistance(distance, true)}
              </AppText>
            </View>
          )}
          <MaterialCommunityIcons
            name="chevron-right"
            size={20}
            color={colors.textMuted}
            importantForAccessibility="no"
          />
        </View>
      </AppPressable>
    </Link>
  );
}
