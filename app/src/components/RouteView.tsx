import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Stack } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, ScrollView, View, useWindowDimensions } from "react-native";

import { useLocation } from "@/hooks/useLocation";
import { formatDistance } from "@/lib/format";
import { pointTypeIcon } from "@/lib/icons";
import {
  FAR_MESSAGE,
  NO_BUILDING_ROUTE_MESSAGE,
  NO_ROUTE_MESSAGE,
  planRoute,
  routeHeadline,
  stepText,
  type RouteResult,
  type RouteStart,
} from "@/lib/routing/route";
import type { Building, Point } from "@/lib/schemas";
import { matchesBuilding } from "@/lib/search";
import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppButton } from "./AppButton";
import { AppPressable } from "./AppPressable";
import { AppText } from "./AppText";
import { DirectionsButton } from "./DirectionsButton";
import { RouteMap } from "./RouteMap";
import { ScoreBadge } from "./ScoreBadge";
import { SearchBar } from "./SearchBar";
import { SurfaceCard, useSafeBottomPadding } from "./SurfaceCard";
import { SyncStatus } from "./SyncStatus";

const DENIED_TEXT = "Konum izni verilmedi. Başlangıç için bulunduğunuz binayı seçin.";
const UNAVAILABLE_TEXT = "Konumunuz alınamadı. Başlangıç için bulunduğunuz binayı seçin ya da tekrar deneyin.";
const NO_START_TEXT = "Bu binanın girişi yol ağında kayıtlı değil. Başka bir bina seçin.";

export type RouteScreenTarget = { kind: "point"; point: Point } | { kind: "building"; building: Building };

// Nokta veya bina hedefli ortak basamaksız rota görünümü (#25)
export function RouteView({ target }: { target: RouteScreenTarget }) {
  const { colors, spacing, radius } = useTheme();
  const bottomPad = useSafeBottomPadding(spacing.xl);
  const buildings = useDataStore((s) => s.buildings);
  const nodes = useDataStore((s) => s.pathNodes);
  const edges = useDataStore((s) => s.pathEdges);
  const { locating, checkPermission, locate } = useLocation();

  const [start, setStart] = useState<RouteStart | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const noRouteMessage = target.kind === "building" ? NO_BUILDING_ROUTE_MESSAGE : NO_ROUTE_MESSAGE;

  const startFromLocation = async () => {
    setNotice(null);
    const fix = await locate();
    if (fix.ok) {
      setStart({ kind: "location", location: fix.position });
      setChoosing(false);
      return;
    }
    const text = fix.reason === "denied" ? DENIED_TEXT : UNAVAILABLE_TEXT;
    setNotice(text);
    setChoosing(true);
    AccessibilityInfo.announceForAccessibility(text);
  };

  // İzin önceden verildiyse konumdan başlanır; yoksa açılışta izin istenmez, kullanıcı bina seçer ya da konumu ister
  useEffect(() => {
    let active = true;
    void checkPermission().then((permission) => {
      if (!active) return;
      if (permission === "granted") void startFromLocation();
      else setChoosing(true);
    });
    return () => {
      active = false;
    };
    // Yalnızca açılışta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hesap telefonda ve senkron; birkaç yüz düğümde 100 ms'nin çok altında kalır
  const result = useMemo(
    () => (start ? planRoute(nodes, edges, target, start) : null),
    [target, start, nodes, edges],
  );

  // Başlangıç seçilebilecek binalar: yol ağında giriş düğümü olanlar
  const startBuildings = useMemo(() => {
    const ids = new Set(nodes.map((n) => n.building_id).filter(Boolean));
    return buildings.filter((b) => ids.has(b.id)).sort((a, b) => a.name.localeCompare(b.name, "tr"));
  }, [buildings, nodes]);

  useEffect(() => {
    if (!result) return;
    AccessibilityInfo.announceForAccessibility(resultAnnouncement(result, noRouteMessage));
  }, [result, noRouteMessage]);

  const startBuilding = start?.kind === "building" ? start.building : null;
  const showChooser = choosing || result?.kind === "far" || result?.kind === "no-start";
  const targetName = target.kind === "building" ? target.building.name : target.point.name;
  const targetLat = target.kind === "building" ? target.building.lat : target.point.lat;
  const targetLng = target.kind === "building" ? target.building.lng : target.point.lng;

  return (
    <ScrollView
      style={{ backgroundColor: colors.surface }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: bottomPad }}
    >
      <Stack.Screen options={{ title: "Basamaksız rota" }} />
      <SyncStatus />

      <SurfaceCard>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: radius.sm,
              backgroundColor: colors.primarySoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialCommunityIcons
              name={target.kind === "building" ? "office-building" : pointTypeIcon[target.point.type]}
              size={24}
              color={colors.primary}
              importantForAccessibility="no"
            />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="label" muted style={{ fontWeight: "500" }}>
              {target.kind === "building" ? "Hedef bina" : "Hedef nokta"}
            </AppText>
            <AppText variant="title">{targetName}</AppText>
          </View>
        </View>

        {target.kind === "building" && <ScoreBadge score={target.building.score} />}

        {target.kind === "point" && target.point.status === "broken" && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              padding: spacing.sm + 2,
              borderRadius: radius.md,
              backgroundColor: colors.statusSoft.broken,
            }}
          >
            <Ionicons name="warning" size={20} color={colors.status.broken} importantForAccessibility="no" />
            <AppText variant="label" style={{ flex: 1, color: colors.status.broken }}>
              Bu nokta arızalı olarak kayıtlı. Gitmeden önce durumunu teyit edin.
            </AppText>
          </View>
        )}

        {target.kind === "building" && target.building.score === "red" && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              padding: spacing.sm + 2,
              borderRadius: radius.md,
              backgroundColor: colors.statusSoft.broken,
            }}
          >
            <Ionicons name="warning" size={20} color={colors.status.broken} importantForAccessibility="no" />
            <AppText variant="label" style={{ flex: 1, color: colors.status.broken }}>
              Bu binada basamaksız giriş kayıtlı değil. Bina önündeki yola kadar rota gösterilir.
            </AppText>
          </View>
        )}

        {locating && (
          <AppText variant="label" muted accessibilityLiveRegion="polite">
            Konumunuz alınıyor…
          </AppText>
        )}
        {notice && <AppText variant="label">{notice}</AppText>}
      </SurfaceCard>

      {result && (
        <RouteBody
          result={result}
          targetName={targetName}
          startBuilding={startBuilding}
          noRouteMessage={noRouteMessage}
        />
      )}

      {showChooser && (
        <StartChooser
          buildings={startBuildings}
          selectedId={startBuilding?.id}
          locating={locating}
          onLocate={() => void startFromLocation()}
          onSelect={(building) => {
            setNotice(null);
            setStart({ kind: "building", building });
            setChoosing(false);
          }}
        />
      )}

      <SurfaceCard>
        {!showChooser && result && (
          <AppButton
            label="Başlangıcı değiştir"
            icon="swap-vertical-outline"
            variant="secondary"
            onPress={() => setChoosing(true)}
          />
        )}
        <DirectionsButton lat={targetLat} lng={targetLng} />
      </SurfaceCard>
    </ScrollView>
  );
}

function resultAnnouncement(result: RouteResult, noRouteMessage: string): string {
  switch (result.kind) {
    case "found":
      return `${routeHeadline(result.distanceM)}, ${result.steps.length} adım`;
    case "far":
      return FAR_MESSAGE;
    case "no-start":
      return NO_START_TEXT;
    case "no-route":
      return noRouteMessage;
  }
}

function RouteBody({
  result,
  targetName,
  startBuilding,
  noRouteMessage,
}: {
  result: RouteResult;
  targetName: string;
  startBuilding: Building | null;
  noRouteMessage: string;
}) {
  const { spacing } = useTheme();
  const { height } = useWindowDimensions();

  if (result.kind === "far") {
    return (
      <SurfaceCard>
        <AppText>{`${FAR_MESSAGE} En yakın yol ${formatDistance(result.distanceM)} uzakta.`}</AppText>
      </SurfaceCard>
    );
  }
  if (result.kind === "no-start") {
    return (
      <SurfaceCard>
        <AppText>{NO_START_TEXT}</AppText>
      </SurfaceCard>
    );
  }
  if (result.kind === "no-route") {
    return (
      <SurfaceCard>
        <AppText variant="heading">{noRouteMessage}</AppText>
        <AppText muted>Yol ağı saha ölçümüyle dolduruluyor. Bu eksiklik raporlanacak.</AppText>
      </SurfaceCard>
    );
  }

  const startText = startBuilding
    ? `Başlangıç: ${startBuilding.name} girişi`
    : result.startDistanceM < 15
      ? "Başlangıç: bulunduğunuz yer"
      : `Başlangıç: konumunuza en yakın yol, ${formatDistance(result.startDistanceM)} ötede`;

  return (
    <View style={{ gap: spacing.md }}>
      <SurfaceCard>
        <AppText variant="heading">{routeHeadline(result.distanceM)}</AppText>
        <AppText variant="label" muted style={{ fontWeight: "400" }}>
          {startText}
        </AppText>
        {/* Harita en fazla ekranın %40'ı; büyük yazıda liste sayfayla birlikte kayar */}
        <RouteMap
          coordinates={result.coordinates}
          height={Math.min(height * 0.36, 260)}
          showsUserLocation={!startBuilding}
        />
      </SurfaceCard>

      <SurfaceCard>
        <AppText variant="heading">Adımlar</AppText>
        <View accessibilityRole="list" style={{ gap: spacing.xs }}>
          {result.steps.map((step, index) => (
            <StepRow key={index} number={index + 1} text={stepText(step)} isLast={false} />
          ))}
          <StepRow number={result.steps.length + 1} text={`Varış: ${targetName}`} isLast />
        </View>
      </SurfaceCard>
    </View>
  );
}

function StepRow({ number, text, isLast }: { number: number; text: string; isLast: boolean }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`Adım ${number}: ${text}`}
      style={{ flexDirection: "row", alignItems: "stretch", gap: spacing.sm + 2 }}
    >
      <View style={{ alignItems: "center", width: 32 }}>
        {/* Numara dairesi yazıyla birlikte büyür (%200 yazı) */}
        <View
          style={{
            minWidth: 30,
            paddingHorizontal: 6,
            paddingVertical: 3,
            borderRadius: 999,
            backgroundColor: isLast ? colors.status.working : colors.primary,
            alignItems: "center",
          }}
        >
          <AppText variant="label" style={{ color: colors.onPrimary, fontSize: 13 }}>
            {String(number)}
          </AppText>
        </View>
        {!isLast && (
          <View
            importantForAccessibility="no"
            style={{ width: 2, flex: 1, minHeight: 14, backgroundColor: colors.divider, marginVertical: 2 }}
          />
        )}
      </View>
      <View style={{ flex: 1, paddingBottom: isLast ? 0 : spacing.sm }}>
        <AppText style={isLast ? { fontWeight: "700" } : undefined}>{text}</AppText>
      </View>
    </View>
  );
}

function StartChooser({
  buildings,
  selectedId,
  locating,
  onLocate,
  onSelect,
}: {
  buildings: Building[];
  selectedId: string | undefined;
  locating: boolean;
  onLocate: () => void;
  onSelect: (building: Building) => void;
}) {
  const { colors, spacing, radius, highContrast } = useTheme();
  const [filterText, setFilterText] = useState("");
  const visibleBuildings = useMemo(
    () => (filterText.trim() ? buildings.filter((b) => matchesBuilding(b, filterText)) : buildings),
    [buildings, filterText],
  );

  return (
    <SurfaceCard>
      <AppText variant="heading">Nereden başlıyorsunuz?</AppText>
      <AppButton
        label="Konumumu kullan"
        icon="locate-outline"
        disabled={locating}
        accessibilityHint="Konumunuz yalnızca telefonda kullanılır, sunucuya gönderilmez"
        onPress={onLocate}
      />
      {buildings.length > 0 ? (
        <View style={{ gap: spacing.xs + 2, paddingTop: spacing.xs }}>
          <AppText variant="label" muted style={{ fontWeight: "500" }}>
            ya da bulunduğunuz binayı seçin:
          </AppText>
          {buildings.length > 4 && (
            <SearchBar
              value={filterText}
              onChangeText={setFilterText}
              placeholder="Başlangıç binası ara…"
              accessibilityLabel="Başlangıç binası ara"
            />
          )}
          {visibleBuildings.length === 0 ? (
            <AppText muted>Aramanızla eşleşen başlangıç binası yok.</AppText>
          ) : (
            <View
              style={{
                borderRadius: radius.md,
                borderWidth: highContrast ? 1.5 : 1,
                borderColor: highContrast ? colors.border : colors.divider,
                overflow: "hidden",
                backgroundColor: colors.surface,
              }}
            >
              {visibleBuildings.map((building, index) => {
                const selected = building.id === selectedId;
                return (
                  <AppPressable
                    key={building.id}
                    onPress={() => onSelect(building)}
                    accessibilityRole="button"
                    accessibilityLabel={building.name}
                    accessibilityState={{ selected }}
                    accessibilityHint="Rota bu binanın girişinden başlar"
                    style={({ pressed }) => ({
                      minHeight: minTouchSize,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: spacing.sm + 2,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm,
                      borderTopWidth: index === 0 ? 0 : 1,
                      borderTopColor: colors.divider,
                      backgroundColor: selected ? colors.primarySoft : "transparent",
                      opacity: pressed ? 0.75 : 1,
                    })}
                  >
                    <MaterialCommunityIcons
                      name="office-building"
                      size={20}
                      color={selected ? colors.primary : colors.textMuted}
                      importantForAccessibility="no"
                    />
                    <AppText
                      style={{
                        flex: 1,
                        fontWeight: selected ? "700" : "500",
                        color: selected ? colors.primary : colors.text,
                      }}
                    >
                      {building.name}
                    </AppText>
                    <Ionicons
                      name={selected ? "checkmark-circle" : "chevron-forward"}
                      size={20}
                      color={selected ? colors.primary : colors.textMuted}
                      importantForAccessibility="no"
                    />
                  </AppPressable>
                );
              })}
            </View>
          )}
        </View>
      ) : (
        <AppText muted>Yol ağında kayıtlı bina girişi yok.</AppText>
      )}
    </SurfaceCard>
  );
}
