import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Link, Stack, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { ScrollView, Share, View } from "react-native";

import { AppButton } from "@/components/AppButton";
import { AppPressable } from "@/components/AppPressable";
import { AppText } from "@/components/AppText";
import { FavoriteButton } from "@/components/FavoriteButton";
import { PointRow } from "@/components/PointRow";
import { BuildingRouteLink } from "@/components/RouteLink";
import { ScoreBadge } from "@/components/ScoreBadge";
import { ScoreExplanation } from "@/components/ScoreExplanation";
import { ShowOnMapButton } from "@/components/ShowOnMapButton";
import { SurfaceCard, useSafeBottomPadding } from "@/components/SurfaceCard";
import { SyncStatus } from "@/components/SyncStatus";
import { formatDate } from "@/lib/format";
import { pointTypeIcon } from "@/lib/icons";
import { accessScoreLabel, pointTypeLabel, pointTypePluralLabel } from "@/lib/labels";
import { sortPoints } from "@/lib/points";
import { pointTypeSchema } from "@/lib/schemas";
import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";

// Bina özeti. QR sayfası (#27) uygulama yüklüyse kampuserisim://bina/<slug> ile buraya açar
export default function BuildingScreen() {
  const { colors, spacing, radius, highContrast } = useTheme();
  const bottomPad = useSafeBottomPadding(spacing.xl);
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const building = useDataStore((s) => s.buildings.find((b) => b.slug === slug));
  const points = useDataStore((s) => s.points);
  const status = useDataStore((s) => s.status);

  // Her tür için noktalar; olmayan tür de listelenir, eksiklik de bir bilgidir
  const groups = useMemo(() => {
    const inBuilding = building ? sortPoints(points.filter((p) => p.building_id === building.id)) : [];
    return pointTypeSchema.options.map((type) => ({ type, points: inBuilding.filter((p) => p.type === type) }));
  }, [points, building]);

  if (!building) {
    return (
      <ScrollView
        style={{ backgroundColor: colors.surface }}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: bottomPad }}
      >
        <Stack.Screen options={{ title: "Bina" }} />
        <SyncStatus />
        {status !== "loading" && status !== "idle" && (
          <SurfaceCard>
            <AppText>Bina bulunamadı.</AppText>
            <Link href="/" asChild>
              <AppButton label="Haritaya dön" icon="map-outline" />
            </Link>
          </SurfaceCard>
        )}
      </ScrollView>
    );
  }

  const present = groups.filter((g) => g.points.length > 0);

  return (
    <ScrollView
      style={{ backgroundColor: colors.surface }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: bottomPad }}
    >
      <Stack.Screen options={{ title: building.name }} />
      <SyncStatus />

      <SurfaceCard>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.xs }}>
          <AppText variant="title" style={{ flex: 1 }}>
            {building.name}
          </AppText>
          <AppPressable
            onPress={() =>
              void Share.share({
                message: `${building.name} — ${accessScoreLabel[building.score]}\n${building.summary || "Selçuk Üniversitesi Kampüs Erişilebilirlik Haritası"}`,
              })
            }
            accessibilityRole="button"
            accessibilityLabel={`${building.name}: Paylaş`}
            style={({ pressed }) => ({
              width: minTouchSize - 4,
              height: minTouchSize - 4,
              borderRadius: radius.pill,
              backgroundColor: colors.surface,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Ionicons name="share-social-outline" size={20} color={colors.text} importantForAccessibility="no" />
          </AppPressable>
          <FavoriteButton kind="building" id={building.id} name={building.name} />
        </View>
        <ScoreBadge score={building.score} large />
        {building.summary !== "" && <AppText>{building.summary}</AppText>}
        <ScoreExplanation current={building.score} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2, paddingTop: 4 }}>
          <BuildingRouteLink building={building} style={{ flexGrow: 1, flexBasis: 150 }} />
          <ShowOnMapButton
            target={{ kind: "building", id: building.id }}
            name={building.name}
            label="Haritada göster"
            variant="tonal"
            style={{ flexGrow: 1, flexBasis: 140 }}
          />
        </View>
      </SurfaceCard>

      {/* 2 sütunlu taranabilir olanak özeti ızgarası */}
      <SurfaceCard>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
          <AppText variant="heading">Olanak özeti</AppText>
          <AppText variant="caption" muted>
            {formatDate(building.updated_at)}
          </AppText>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          {groups.map(({ type, points: group }) => {
            const broken = group.filter((p) => p.status === "broken").length;
            const empty = group.length === 0;
            const value = empty ? "Bulunmuyor" : broken > 0 ? `${group.length} (${broken} arızalı)` : `${group.length}`;
            const accentColor = empty
              ? colors.textMuted
              : broken > 0
                ? colors.status.broken
                : colors.status.working;
            const tileBg = empty
              ? colors.surface
              : broken > 0
                ? colors.statusSoft.broken
                : colors.statusSoft.working;
            return (
              <View
                key={type}
                accessible
                accessibilityLabel={`${pointTypeLabel[type]}: ${value}`}
                style={{
                  flexGrow: 1,
                  flexBasis: "45%",
                  minWidth: 138,
                  padding: spacing.sm + 4,
                  borderRadius: radius.md,
                  backgroundColor: tileBg,
                  borderWidth: highContrast ? 1.5 : 0,
                  borderColor: accentColor,
                  gap: 6,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <MaterialCommunityIcons
                    name={pointTypeIcon[type]}
                    size={20}
                    color={accentColor}
                    importantForAccessibility="no"
                  />
                  <AppText variant="label" style={{ color: accentColor, fontSize: 13 }}>
                    {value}
                  </AppText>
                </View>
                <AppText variant="caption" style={{ color: colors.text, fontWeight: "600" }}>
                  {pointTypeLabel[type]}
                </AppText>
              </View>
            );
          })}
        </View>
      </SurfaceCard>

      {present.map(({ type, points: group }) => (
        <View key={type} style={{ gap: spacing.sm }}>
          <AppText variant="heading" style={{ paddingHorizontal: spacing.xs }}>
            {`${pointTypePluralLabel[type]} (${group.length})`}
          </AppText>
          {group.map((point) => (
            <PointRow key={point.id} point={point} />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}
