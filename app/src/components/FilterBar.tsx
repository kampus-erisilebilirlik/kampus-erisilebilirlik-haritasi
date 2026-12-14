import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { ComponentProps, ReactNode } from "react";
import { useEffect, useRef } from "react";
import { AccessibilityInfo, ScrollView, View } from "react-native";

import { pointTypeIcon } from "@/lib/icons";
import { pointTypeLabel } from "@/lib/labels";
import { pointTypeSchema, type PointType } from "@/lib/schemas";
import { useFavoritesStore } from "@/store/favorites";
import { isFilterActive, useFilteredPoints, useFilterStore } from "@/store/filters";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppPressable } from "./AppPressable";
import { AppText } from "./AppText";

// Çipte kısa ad, ekran okuyucuda tam ad
const chipLabel: Record<PointType, string> = {
  ramp: "Rampa",
  elevator: "Asansör",
  toilet: "Tuvalet",
  parking: "Otopark",
  auto_door: "Otomatik kapı",
};

export function resultMessage(count: number): string {
  return count === 0 ? "Bu filtreye uygun nokta yok" : `${count} nokta gösteriliyor`;
}

type ChipProps = {
  label: string;
  accessibilityLabel: string;
  checked?: boolean;
  role?: "checkbox" | "button";
  hint?: string;
  icon?: ReactNode;
  floating?: boolean;
  onPress: () => void;
};

function Chip({
  label,
  accessibilityLabel,
  checked = false,
  role = "checkbox",
  hint,
  icon,
  floating = false,
  onPress,
}: ChipProps) {
  const { colors, radius, shadows, highContrast } = useTheme();
  const color = checked ? colors.onPrimary : colors.text;
  return (
    <AppPressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={role === "checkbox" ? { checked } : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={hint}
      style={({ pressed }) => ({
        minHeight: floating ? 40 : minTouchSize - 4,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 14,
        borderWidth: checked ? 0 : highContrast ? 1.5 : 1,
        borderRadius: radius.pill,
        borderColor: checked ? colors.primary : highContrast ? colors.border : colors.divider,
        backgroundColor: checked ? colors.primary : floating ? colors.background : colors.surface,
        ...(floating ? shadows.sm : {}),
        opacity: pressed ? 0.82 : 1,
      })}
    >
      {/* Seçili olduğu yalnızca dolgu rengiyle değil onay işaretiyle de belli olur */}
      {checked && <Ionicons name="checkmark" size={16} color={color} importantForAccessibility="no" />}
      {icon}
      <AppText variant="label" style={{ color, fontSize: 13 }}>
        {label}
      </AppText>
    </AppPressable>
  );
}

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

// Harita ve liste üstündeki ortak filtre: türler, "Sadece çalışanlar", favoriler, etkinse "Temizle"
export function FilterBar({
  header,
  trailing,
  floating = false,
  showCount = true,
}: {
  header?: ReactNode;
  trailing?: ReactNode;
  floating?: boolean;
  showCount?: boolean;
}) {
  const { colors, spacing, highContrast } = useTheme();
  const types = useFilterStore((s) => s.types);
  const onlyWorking = useFilterStore((s) => s.onlyWorking);
  const query = useFilterStore((s) => s.query);
  const onlyFavorites = useFilterStore((s) => s.onlyFavorites);
  const toggleType = useFilterStore((s) => s.toggleType);
  const setOnlyWorking = useFilterStore((s) => s.setOnlyWorking);
  const setOnlyFavorites = useFilterStore((s) => s.setOnlyFavorites);
  const clear = useFilterStore((s) => s.clear);
  const hasAnyFavorites = useFavoritesStore((s) => s.buildingIds.length > 0 || s.pointIds.length > 0);
  const count = useFilteredPoints().length;
  const message = resultMessage(count);
  const active = isFilterActive({ types, onlyWorking, query, onlyFavorites });

  // Sonuç yalnızca filtre değişince duyurulur; veri yenilenince ya da ilk açılışta değil
  const filterKey = `${[...types].sort().join(",")}|${onlyWorking}|${onlyFavorites}|${query.trim()}`;
  const announcedKey = useRef(filterKey);
  useEffect(() => {
    if (announcedKey.current === filterKey) return;
    announcedKey.current = filterKey;
    AccessibilityInfo.announceForAccessibility(message);
  }, [filterKey, message]);

  const icon = (name: IconName, checked: boolean) => (
    <MaterialCommunityIcons
      name={name}
      size={17}
      color={checked ? colors.onPrimary : colors.primary}
      importantForAccessibility="no"
    />
  );

  return (
    <View
      pointerEvents="box-none"
      style={
        floating
          ? { gap: spacing.xs + 2 }
          : {
              backgroundColor: colors.background,
              borderBottomWidth: 1,
              borderBottomColor: highContrast ? colors.border : colors.divider,
            }
      }
    >
      {header && <View style={{ paddingHorizontal: spacing.md, paddingTop: floating ? 0 : spacing.sm }}>{header}</View>}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="toolbar"
        accessibilityLabel="Filtreler"
        style={{ flexGrow: 0 }}
        contentContainerStyle={{
          gap: spacing.xs + 2,
          paddingHorizontal: spacing.md,
          paddingTop: floating ? 2 : spacing.sm,
          paddingBottom: floating ? 4 : showCount || trailing ? 6 : spacing.sm,
        }}
      >
        {(hasAnyFavorites || onlyFavorites) && (
          <Chip
            label="Favorilerim"
            accessibilityLabel="Favorilerim"
            hint="Yalnızca yıldızladığınız bina ve noktaları gösterir"
            checked={onlyFavorites}
            floating={floating}
            icon={icon("star", onlyFavorites)}
            onPress={() => setOnlyFavorites(!onlyFavorites)}
          />
        )}
        {pointTypeSchema.options.map((type) => {
          const checked = types.includes(type);
          return (
            <Chip
              key={type}
              label={chipLabel[type]}
              accessibilityLabel={pointTypeLabel[type]}
              checked={checked}
              floating={floating}
              icon={icon(pointTypeIcon[type], checked)}
              onPress={() => toggleType(type)}
            />
          );
        })}
        <Chip
          label="Sadece çalışanlar"
          accessibilityLabel="Sadece çalışanlar"
          hint="Arızalı noktaları gizler"
          checked={onlyWorking}
          floating={floating}
          icon={icon("check-decagram", onlyWorking)}
          onPress={() => setOnlyWorking(!onlyWorking)}
        />
        {active && (
          <Chip
            label="Temizle"
            accessibilityLabel="Filtreleri temizle"
            role="button"
            floating={floating}
            icon={icon("close", false)}
            onPress={clear}
          />
        )}
      </ScrollView>
      {(showCount || trailing) && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: spacing.sm,
            paddingHorizontal: spacing.md,
            paddingBottom: spacing.sm,
          }}
        >
          {showCount && (
            <AppText variant="caption" muted>
              {message}
            </AppText>
          )}
          {trailing}
        </View>
      )}
    </View>
  );
}
