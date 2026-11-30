import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, ScrollView, View, useWindowDimensions } from "react-native";

import { AppButton } from "@/components/AppButton";
import { AppText } from "@/components/AppText";
import { DirectionsButton } from "@/components/DirectionsButton";
import { RouteMap } from "@/components/RouteMap";
import { SyncStatus } from "@/components/SyncStatus";
import { useLocation } from "@/hooks/useLocation";
import { formatDistance } from "@/lib/format";
import {
  FAR_MESSAGE,
  NO_ROUTE_MESSAGE,
  planRoute,
  routeHeadline,
  stepText,
  type RouteResult,
  type RouteStart,
} from "@/lib/routing/route";
import type { Building, Point } from "@/lib/schemas";
import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";

const DENIED_TEXT = "Konum izni verilmedi. Başlangıç için bulunduğunuz binayı seçin.";
const UNAVAILABLE_TEXT = "Konumunuz alınamadı. Başlangıç için bulunduğunuz binayı seçin ya da tekrar deneyin.";
const NO_START_TEXT = "Bu binanın girişi yol ağında kayıtlı değil. Başka bir bina seçin.";

// Basamaksız rota (#25). Okuma sırası: özet → adım listesi → (harita, ekran okuyucudan gizli) → eylemler
export default function RouteScreen() {
  const { spacing } = useTheme();
  const { pointId } = useLocalSearchParams<{ pointId: string }>();
  const point = useDataStore((s) => s.points.find((p) => p.id === pointId));
  const buildings = useDataStore((s) => s.buildings);
  const nodes = useDataStore((s) => s.pathNodes);
  const edges = useDataStore((s) => s.pathEdges);
  const status = useDataStore((s) => s.status);
  const { locating, checkPermission, locate } = useLocation();

  const [start, setStart] = useState<RouteStart | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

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
    () => (point && start ? planRoute(nodes, edges, point, start) : null),
    [point, start, nodes, edges],
  );

  // Başlangıç seçilebilecek binalar: yol ağında giriş düğümü olanlar
  const startBuildings = useMemo(() => {
    const ids = new Set(nodes.map((n) => n.building_id).filter(Boolean));
    return buildings.filter((b) => ids.has(b.id)).sort((a, b) => a.name.localeCompare(b.name, "tr"));
  }, [buildings, nodes]);

  useEffect(() => {
    if (!result) return;
    AccessibilityInfo.announceForAccessibility(resultAnnouncement(result));
  }, [result]);

  if (!point) {
    return (
      <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}>
        <SyncStatus />
        {status !== "loading" && status !== "idle" && <AppText>Nokta bulunamadı. Silinmiş olabilir.</AppText>}
      </ScrollView>
    );
  }

  const startBuilding = start?.kind === "building" ? start.building : null;
  const showChooser = choosing || result?.kind === "far" || result?.kind === "no-start";

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl }}>
      <Stack.Screen options={{ title: "Basamaksız rota" }} />
      <SyncStatus />
      <View style={{ gap: spacing.xs }}>
        <AppText variant="title">{point.name}</AppText>
        {point.status === "broken" && (
          <AppText variant="label">Bu nokta arızalı olarak kayıtlı. Gitmeden önce durumunu teyit edin.</AppText>
        )}
      </View>

      {locating && <AppText accessibilityLiveRegion="polite">Konumunuz alınıyor…</AppText>}
      {notice && <AppText>{notice}</AppText>}

      {result && <RouteBody result={result} point={point} startBuilding={startBuilding} />}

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
      {!showChooser && result && (
        <AppButton label="Başlangıcı değiştir" variant="secondary" onPress={() => setChoosing(true)} />
      )}

      <DirectionsButton lat={point.lat} lng={point.lng} />
    </ScrollView>
  );
}

function resultAnnouncement(result: RouteResult): string {
  switch (result.kind) {
    case "found":
      return `${routeHeadline(result.distanceM)}, ${result.steps.length} adım`;
    case "far":
      return FAR_MESSAGE;
    case "no-start":
      return NO_START_TEXT;
    case "no-route":
      return NO_ROUTE_MESSAGE;
  }
}

function RouteBody({
  result,
  point,
  startBuilding,
}: {
  result: RouteResult;
  point: Point;
  startBuilding: Building | null;
}) {
  const { spacing } = useTheme();
  const { height } = useWindowDimensions();

  if (result.kind === "far") {
    return <AppText>{`${FAR_MESSAGE} En yakın yol ${formatDistance(result.distanceM)} uzakta.`}</AppText>;
  }
  if (result.kind === "no-start") return <AppText>{NO_START_TEXT}</AppText>;
  if (result.kind === "no-route") {
    return (
      <View style={{ gap: spacing.xs }}>
        <AppText variant="heading">{NO_ROUTE_MESSAGE}</AppText>
        <AppText muted>Yol ağı saha ölçümüyle dolduruluyor. Bu eksiklik raporlanacak.</AppText>
      </View>
    );
  }

  const startText = startBuilding
    ? `Başlangıç: ${startBuilding.name} girişi`
    : result.startDistanceM < 15
      ? "Başlangıç: bulunduğunuz yer"
      : `Başlangıç: konumunuza en yakın yol, ${formatDistance(result.startDistanceM)} ötede`;

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.xs }}>
        <AppText variant="heading">{routeHeadline(result.distanceM)}</AppText>
        <AppText muted>{startText}</AppText>
      </View>
      {/* Harita en fazla ekranın %40'ı; büyük yazıda liste sayfayla birlikte kayar */}
      <RouteMap
        coordinates={result.coordinates}
        height={Math.min(height * 0.4, 320)}
        showsUserLocation={!startBuilding}
      />
      <AppText variant="heading">Adımlar</AppText>
      <View accessibilityRole="list" style={{ gap: spacing.sm }}>
        {result.steps.map((step, index) => (
          <StepRow key={index} number={index + 1} text={stepText(step)} />
        ))}
        <StepRow number={result.steps.length + 1} text={`Varış: ${point.name}`} />
      </View>
    </View>
  );
}

function StepRow({ number, text }: { number: number; text: string }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`Adım ${number}: ${text}`}
      style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}
    >
      {/* Numara dairesi yazıyla birlikte büyür (%200 yazı) */}
      <View
        style={{
          minWidth: 32,
          paddingHorizontal: 6,
          paddingVertical: 2,
          borderRadius: 999,
          backgroundColor: colors.primary,
          alignItems: "center",
        }}
      >
        <AppText variant="label" style={{ color: colors.onPrimary }}>
          {String(number)}
        </AppText>
      </View>
      <AppText style={{ flex: 1 }}>{text}</AppText>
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
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="heading">Nereden başlıyorsunuz?</AppText>
      <AppButton
        label="Konumumu kullan"
        disabled={locating}
        accessibilityHint="Konumunuz yalnızca telefonda kullanılır, sunucuya gönderilmez"
        onPress={onLocate}
      />
      {buildings.length > 0 ? (
        <>
          <AppText muted>ya da bulunduğunuz binayı seçin:</AppText>
          {buildings.map((building) => (
            <AppButton
              key={building.id}
              label={building.name}
              variant={building.id === selectedId ? "primary" : "secondary"}
              accessibilityState={{ selected: building.id === selectedId }}
              accessibilityHint="Rota bu binanın girişinden başlar"
              onPress={() => onSelect(building)}
            />
          ))}
        </>
      ) : (
        <AppText muted>Yol ağında kayıtlı bina girişi yok.</AppText>
      )}
    </View>
  );
}
