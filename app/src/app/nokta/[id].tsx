import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Link, Stack, useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";

import { AppButton } from "@/components/AppButton";
import { AppPressable } from "@/components/AppPressable";
import { AppText } from "@/components/AppText";
import { DirectionsButton } from "@/components/DirectionsButton";
import { FavoriteButton } from "@/components/FavoriteButton";
import { InfoRow } from "@/components/InfoRow";
import { PointPhoto } from "@/components/PointPhoto";
import { RouteLink } from "@/components/RouteLink";
import { ShowOnMapButton } from "@/components/ShowOnMapButton";
import { StatusBadge } from "@/components/StatusBadge";
import { SurfaceCard, useSafeBottomPadding } from "@/components/SurfaceCard";
import { SyncStatus } from "@/components/SyncStatus";
import { Ts9111Notice } from "@/components/Ts9111Notice";
import { formatDate, formatNumber, yesNo } from "@/lib/format";
import { pointTypeIcon } from "@/lib/icons";
import { pointTypeLabel } from "@/lib/labels";
import { floorLabel } from "@/lib/points";
import { rampViolations } from "@/lib/ramp";
import type { Building, Point } from "@/lib/schemas";
import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";

const handrailText: Record<number, string> = { 0: "Yok", 1: "Tek tarafta", 2: "İki tarafta" };

// Okuma sırası (#15): fotoğraf → başlık → durum → rampa / TS 9111 uyarısı → sözlü tarif → kılavuz iz → eylemler
export default function PointScreen() {
  const { colors, spacing, radius } = useTheme();
  const bottomPad = useSafeBottomPadding(spacing.xl);
  const { id } = useLocalSearchParams<{ id: string }>();
  const point = useDataStore((s) => s.points.find((p) => p.id === id));
  const building = useDataStore((s) =>
    point?.building_id ? s.buildings.find((b) => b.id === point.building_id) : undefined,
  );
  const status = useDataStore((s) => s.status);

  if (!point) {
    return (
      <ScrollView
        style={{ backgroundColor: colors.surface }}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: bottomPad }}
      >
        <Stack.Screen options={{ title: "Nokta" }} />
        <SyncStatus />
        {status !== "loading" && status !== "idle" && (
          <SurfaceCard>
            <AppText>Nokta bulunamadı. Silinmiş olabilir.</AppText>
          </SurfaceCard>
        )}
      </ScrollView>
    );
  }

  const floor = floorLabel(point.floor);

  return (
    <ScrollView
      style={{ backgroundColor: colors.surface }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: bottomPad }}
    >
      <Stack.Screen options={{ title: point.name }} />
      <SyncStatus />

      <SurfaceCard>
        <PointPhoto point={point} buildingName={building?.name} />
        <View style={{ gap: spacing.xs, paddingTop: spacing.xs }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.xs }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, flexWrap: "wrap", flex: 1 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: spacing.sm + 2,
                  paddingVertical: 4,
                  borderRadius: radius.pill,
                  backgroundColor: colors.primarySoft,
                }}
              >
                <MaterialCommunityIcons
                  name={pointTypeIcon[point.type]}
                  size={18}
                  color={colors.primary}
                  importantForAccessibility="no"
                />
                <AppText variant="label" style={{ color: colors.primary }}>
                  {pointTypeLabel[point.type]}
                </AppText>
              </View>
              {floor && (
                <View
                  style={{
                    paddingHorizontal: spacing.sm + 2,
                    paddingVertical: 4,
                    borderRadius: radius.pill,
                    backgroundColor: colors.surface,
                  }}
                >
                  <AppText variant="label" muted>
                    {floor}
                  </AppText>
                </View>
              )}
            </View>
            <FavoriteButton kind="point" id={point.id} name={point.name} />
          </View>
          <AppText variant="title">{point.name}</AppText>
          {building && <BuildingLink building={building} />}
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: spacing.sm,
            paddingTop: spacing.xs,
            borderTopWidth: 1,
            borderTopColor: colors.divider,
          }}
        >
          <StatusBadge status={point.status} />
          <AppText variant="label" muted style={{ fontWeight: "400" }}>
            {`Son güncelleme: ${formatDate(point.updated_at)}`}
          </AppText>
        </View>
      </SurfaceCard>

      {point.type === "ramp" ? (
        <RampSection point={point} />
      ) : (
        point.ts9111_compliant !== null && (
          <SurfaceCard>
            <Ts9111Notice compliant={point.ts9111_compliant} />
          </SurfaceCard>
        )
      )}

      <SurfaceCard>
        <AppText variant="heading">Sözlü tarif</AppText>
        <AppText style={{ fontSize: 17, lineHeight: 26 }}>
          {point.verbal_directions || "Bu nokta için sözlü tarif henüz eklenmedi."}
        </AppText>
        <View style={{ borderTopWidth: 1, borderTopColor: colors.divider, marginTop: spacing.xs }}>
          <InfoRow
            label="Kılavuz iz (hissedilebilir yüzey)"
            value={
              point.has_tactile_paving === null
                ? "Bilinmiyor"
                : point.has_tactile_paving
                  ? "Girişten itibaren var"
                  : "Yok"
            }
            last
          />
        </View>
      </SurfaceCard>

      <SurfaceCard>
        <AppText variant="heading">Ulaşım</AppText>
        <RouteLink point={point} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2 }}>
          <ShowOnMapButton
            target={{ kind: "point", id: point.id }}
            name={point.name}
            label="Haritada göster"
            variant="tonal"
            size="sm"
            style={{ flexGrow: 1, flexBasis: 140 }}
          />
          <DirectionsButton
            lat={point.lat}
            lng={point.lng}
            label="Google Haritalar"
            variant="secondary"
            size="sm"
            style={{ flexGrow: 1, flexBasis: 140 }}
          />
        </View>
      </SurfaceCard>

      <ReportLinks point={point} />
    </ScrollView>
  );
}

// Bina adına dokununca bina detayı açılır
function BuildingLink({ building }: { building: Building }) {
  const { colors, spacing, radius } = useTheme();
  return (
    <Link href={{ pathname: "/bina/[slug]", params: { slug: building.slug } }} asChild>
      <AppPressable
        accessibilityRole="link"
        accessibilityLabel={`Bina: ${building.name}`}
        accessibilityHint="Bina sayfasını açar"
        style={({ pressed }) => ({
          minHeight: minTouchSize,
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          paddingHorizontal: spacing.sm + 4,
          borderRadius: radius.md,
          backgroundColor: colors.surface,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <MaterialCommunityIcons
          name="office-building"
          size={20}
          color={colors.primary}
          importantForAccessibility="no"
        />
        <AppText style={{ flex: 1, color: colors.primary, fontWeight: "600" }}>{building.name}</AppText>
        <MaterialCommunityIcons name="chevron-right" size={22} color={colors.primary} importantForAccessibility="no" />
      </AppPressable>
    </Link>
  );
}

// Sorun bildir (#26); arızalı görünen noktada düzeldiğini bildirmek için ikinci düğme
function ReportLinks({ point }: { point: Point }) {
  return (
    <SurfaceCard>
      <AppText variant="label" muted style={{ fontWeight: "400" }}>
        Durum değiştiyse veya konum/tarif bilgisinde hata varsa anonim olarak bildirebilirsiniz.
      </AppText>
      <Link href={{ pathname: "/bildir/[pointId]", params: { pointId: point.id } }} asChild>
        <AppButton
          label="Sorun bildir"
          icon="flag-outline"
          variant="secondary"
          accessibilityHint="Anonim bildirim formunu açar"
        />
      </Link>
      {point.status === "broken" && (
        <Link href={{ pathname: "/bildir/[pointId]", params: { pointId: point.id, durum: "working" } }} asChild>
          <AppButton label="Bu nokta düzeldi mi? Bildirin" icon="checkmark-circle-outline" variant="secondary" />
        </Link>
      )}
    </SurfaceCard>
  );
}

function RampSection({ point }: { point: Point }) {
  const handrail =
    point.ramp_handrail_sides != null
      ? (handrailText[point.ramp_handrail_sides] ?? "Bilinmiyor")
      : yesNo(point.ramp_has_handrail);
  return (
    <SurfaceCard>
      <AppText variant="heading">Rampa ölçümleri</AppText>
      <View>
        <InfoRow
          label="Eğim"
          value={point.ramp_slope_pct === null ? "Ölçülmedi" : `%${formatNumber(point.ramp_slope_pct)}`}
        />
        <InfoRow label="Genişlik" value={point.ramp_width_cm === null ? "Ölçülmedi" : `${point.ramp_width_cm} cm`} />
        <InfoRow label="Korkuluk" value={handrail} last />
      </View>
      <Ts9111Notice compliant={point.ts9111_compliant} violations={rampViolations(point)} />
    </SurfaceCard>
  );
}
