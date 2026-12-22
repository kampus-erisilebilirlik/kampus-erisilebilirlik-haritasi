import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import * as Location from "expo-location";
import { Stack } from "expo-router";
import * as Speech from "expo-speech";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type ComponentRef } from "react";
import { AccessibilityInfo, ScrollView, Vibration, View, useWindowDimensions } from "react-native";
import type { LatLng } from "react-native-maps";

import { useLocation } from "@/hooks/useLocation";
import { useResultAnnouncement } from "@/hooks/useResultAnnouncement";
import { useScreenReaderEnabled } from "@/hooks/useScreenReaderEnabled";
import { searchResultMessage, stepAccessibilityLabel, type StepState } from "@/lib/a11y";
import { formatDistance } from "@/lib/format";
import { distanceMeters } from "@/lib/geo";
import { pointTypeIcon } from "@/lib/icons";
import {
  evaluateProgress,
  SIM_ARRIVAL_THRESHOLD_M,
  interpolateAlongRoute,
  OFF_ROUTE_THRESHOLD_M,
  type NavigationProgress,
} from "@/lib/routing/navigation";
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
import { pointSubtitle } from "@/lib/points";
import { matchesBuilding, matchesPoint } from "@/lib/search";
import { useDataStore } from "@/store/data";
import { useSettingsStore } from "@/store/settings";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppButton } from "./AppButton";
import { AppPressable } from "./AppPressable";
import { AppText } from "./AppText";
import { LocationPicker } from "./LocationPicker";
import { RouteMap, type RouteMapHandle } from "./RouteMap";
import { ScoreBadge } from "./ScoreBadge";
import { SearchBar } from "./SearchBar";
import { SurfaceCard, useSafeBottomPadding } from "./SurfaceCard";
import { SyncStatus } from "./SyncStatus";

const DENIED_TEXT = "Konum izni verilmedi. Başlangıç için bulunduğunuz binayı seçin.";
const UNAVAILABLE_TEXT = "Konumunuz alınamadı. Başlangıç için bulunduğunuz binayı seçin ya da tekrar deneyin.";
const NO_START_TEXT = "Bu binanın girişi yol ağında kayıtlı değil. Başka bir bina seçin.";
const REROUTE_COOLDOWN_MS = 8000;
const OFF_ROUTE_ANNOUNCE_DELAY_MS = 4000;
const SIM_SPEED_MPS = 4; // Simülasyonda hızlı ve akıcı önizleme (saniyede ~4 m)

export type RouteScreenTarget = { kind: "point"; point: Point } | { kind: "building"; building: Building };

type TrackingMode = null | "gps" | "sim";

// Nokta veya bina hedefli ortak basamaksız rota görünümü ve uygulama içi canlı takip (#25)
export function RouteView({ target }: { target: RouteScreenTarget }) {
  const { colors, spacing, radius } = useTheme();
  const bottomPad = useSafeBottomPadding(spacing.xl);
  const buildings = useDataStore((s) => s.buildings);
  const points = useDataStore((s) => s.points);
  const { height: windowHeight } = useWindowDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const chooserYRef = useRef(0);
  const [searching, setSearching] = useState(false);
  const nodes = useDataStore((s) => s.pathNodes);
  const edges = useDataStore((s) => s.pathEdges);
  const voiceGuidance = useSettingsStore((s) => s.voiceGuidance);
  const setVoiceGuidance = useSettingsStore((s) => s.setVoiceGuidance);
  const { locating, checkPermission, locate, watch } = useLocation();
  const screenReader = useScreenReaderEnabled();

  const [start, setStart] = useState<RouteStart | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Canlı rota takibi durumu
  const [trackingMode, setTrackingMode] = useState<TrackingMode>(null);
  const [livePosition, setLivePosition] = useState<LatLng | null>(null);
  const [headingDeg, setHeadingDeg] = useState<number | null>(null);
  const [followUser, setFollowUser] = useState(true);
  const [stepsExpanded, setStepsExpanded] = useState(false);
  const [simPaused, setSimPaused] = useState(false);
  // Seçilen binadan başlayan takipte kullanıcı henüz rotaya varmadıysa başlangıca uzaklığı (m)
  const [toStartM, setToStartM] = useState<number | null>(null);

  const simDistanceRef = useRef(0);
  const stopWatchRef = useRef<(() => void) | null>(null);
  const stopHeadingRef = useRef<(() => void) | null>(null);
  const lastRerouteAtRef = useRef(0);
  // Kullanıcı rotaya girmeden "rotadan çıktı" sayılmaz; yoksa seçtiği başlangıç GPS konumuyla ezilir
  const joinedRouteRef = useRef(true);
  const lastAnnouncedStepRef = useRef<number | null>(null);
  const arrivedAnnouncedRef = useRef(false);
  const activeRouteRef = useRef<Extract<RouteResult, { kind: "found" }> | null>(null);

  // TalkBack / VoiceOver açıksa aynı cümleyi ekran okuyucu zaten söylüyor; iki ses üst üste binmesin
  const speak = useCallback(
    (text: string) => {
      if (!voiceGuidance || screenReader) return;
      try {
        Speech.stop();
        Speech.speak(text, { language: "tr-TR", rate: 0.98 });
      } catch {
        // Ses motoru desteklenmeyen ortamda sessizce geç
      }
    },
    [voiceGuidance, screenReader],
  );

  const noRouteMessage = target.kind === "building" ? NO_BUILDING_ROUTE_MESSAGE : NO_ROUTE_MESSAGE;

  const stopTracking = useCallback(() => {
    stopWatchRef.current?.();
    stopWatchRef.current = null;
    stopHeadingRef.current?.();
    stopHeadingRef.current = null;
    try {
      Speech.stop();
    } catch {
      // yoksay
    }
    setTrackingMode(null);
    setLivePosition(null);
    setHeadingDeg(null);
    setFollowUser(true);
    setStepsExpanded(false);
    setSimPaused(false);
    setToStartM(null);
    simDistanceRef.current = 0;
    lastAnnouncedStepRef.current = null;
    arrivedAnnouncedRef.current = false;
  }, []);

  useEffect(() => {
    return () => {
      stopWatchRef.current?.();
      stopWatchRef.current = null;
      stopHeadingRef.current?.();
      stopHeadingRef.current = null;
      try {
        Speech.stop();
      } catch {
        // yoksay
      }
    };
  }, []);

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
  const result = useMemo(() => (start ? planRoute(nodes, edges, target, start) : null), [target, start, nodes, edges]);

  // Başlangıç seçilebilecek binalar: yol ağında giriş düğümü olanlar
  const startBuildings = useMemo(() => {
    const ids = new Set(nodes.map((n) => n.building_id).filter(Boolean));
    return buildings.filter((b) => ids.has(b.id)).sort((a, b) => a.name.localeCompare(b.name, "tr"));
  }, [buildings, nodes]);

  useEffect(() => {
    if (!result || trackingMode) return;
    AccessibilityInfo.announceForAccessibility(resultAnnouncement(result, noRouteMessage));
  }, [result, noRouteMessage, trackingMode]);

  const foundRoute = result?.kind === "found" ? result : null;
  useEffect(() => {
    activeRouteRef.current = foundRoute;
  }, [foundRoute]);

  const progress = useMemo<NavigationProgress | null>(() => {
    if (!foundRoute || !trackingMode) return null;
    const pos = livePosition ?? foundRoute.coordinates[0];
    if (!pos) return null;
    return evaluateProgress(
      foundRoute.coordinates,
      foundRoute.steps,
      foundRoute.distanceM,
      pos,
      trackingMode === "sim" ? SIM_ARRIVAL_THRESHOLD_M : undefined,
    );
  }, [foundRoute, trackingMode, livePosition]);

  // Adım geçişleri ve varış ekran okuyucuya + sesli yönlendirmeye + titreşime aktarılır
  useEffect(() => {
    if (!trackingMode || !progress || !foundRoute) return;
    if (progress.arrived && !arrivedAnnouncedRef.current) {
      arrivedAnnouncedRef.current = true;
      const indoor = foundRoute.indoorTarget && target.kind === "point" ? indoorText(target.point) : null;
      const msg = indoor
        ? `Hedefe ulaştınız. ${indoor}`
        : `Hedefe ulaştınız: ${target.kind === "building" ? target.building.name : target.point.name}.`;
      AccessibilityInfo.announceForAccessibility(msg);
      speak(msg);
      Vibration.vibrate?.([0, 70, 60, 110]);
      return;
    }
    if (!progress.arrived && progress.activeStepIndex !== lastAnnouncedStepRef.current) {
      const firstStep = lastAnnouncedStepRef.current === null;
      lastAnnouncedStepRef.current = progress.activeStepIndex;
      const step = foundRoute.steps[progress.activeStepIndex];
      if (step) {
        const msg = `Adım ${progress.activeStepIndex + 1}: ${step.note.trim() || "Yol boyunca"}, ${formatDistance(progress.stepRemainingM)}`;
        AccessibilityInfo.announceForAccessibility(msg);
        speak(msg);
        if (!firstStep) Vibration.vibrate?.(35);
      }
    }
  }, [trackingMode, progress, foundRoute, speak, target]);

  // Rotadan çıkma bir süre sürerse duyurulur; bu arada rota yeniden hesaplanırsa onun duyurusu yeterli
  const offRoute = trackingMode === "gps" && !!progress?.offRoute;
  const offRouteDistanceRef = useRef(0);
  useEffect(() => {
    offRouteDistanceRef.current = progress?.distanceFromRouteM ?? 0;
  }, [progress]);
  useEffect(() => {
    if (!offRoute) return;
    const timer = setTimeout(() => {
      AccessibilityInfo.announceForAccessibility(
        `Rotadan çıktınız. Rota çizgisinden ${formatDistance(offRouteDistanceRef.current)} uzaktasınız.`,
      );
    }, OFF_ROUTE_ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [offRoute]);

  // Canlı GPS takibinde pusula yönünü dinle
  useEffect(() => {
    if (trackingMode !== "gps") return;
    let active = true;
    void (async () => {
      try {
        if (typeof Location.watchHeadingAsync !== "function") return;
        const sub = await Location.watchHeadingAsync((h) => {
          if (!active) return;
          const deg = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
          if (Number.isFinite(deg)) setHeadingDeg(deg);
        });
        if (!active) {
          sub.remove();
        } else {
          stopHeadingRef.current = () => sub.remove();
        }
      } catch {
        // Pusula sensörü olmayan cihazlarda rota yönü kullanılır
      }
    })();
    return () => {
      active = false;
      stopHeadingRef.current?.();
      stopHeadingRef.current = null;
    };
  }, [trackingMode]);

  // İç mekan önizleme / simülasyon zamanlayıcısı
  useEffect(() => {
    if (trackingMode !== "sim" || simPaused || !foundRoute) return;
    const timer = setInterval(() => {
      const next = Math.min(foundRoute.distanceM, simDistanceRef.current + SIM_SPEED_MPS * 0.5);
      simDistanceRef.current = next;
      // Kenar uzunlukları çizgiden birkaç metre sapabilir; sonda tam hedefe oturur
      const end = foundRoute.coordinates.at(-1)!;
      setLivePosition(next >= foundRoute.distanceM ? end : interpolateAlongRoute(foundRoute.coordinates, next));
    }, 500);
    return () => clearInterval(timer);
  }, [trackingMode, simPaused, foundRoute]);

  const startLiveGpsTracking = async () => {
    if (!foundRoute) return;
    setNotice(null);
    stopWatchRef.current?.();
    joinedRouteRef.current = start?.kind === "location";
    setToStartM(null);
    setLivePosition(start?.kind === "location" ? start.location : (foundRoute.coordinates[0] ?? null));
    const res = await watch((fix) => {
      const current = activeRouteRef.current;
      if (!current) return;
      const liveProg = evaluateProgress(current.coordinates, current.steps, current.distanceM, fix.position);
      if (!joinedRouteRef.current) {
        // Hedefin yanındayken uzaktaki bir başlangıç seçildiyse "ulaştınız" denmesin
        if (liveProg.arrived || liveProg.distanceFromRouteM > OFF_ROUTE_THRESHOLD_M) {
          setToStartM(distanceMeters(fix.position, current.coordinates[0]!));
          return;
        }
        joinedRouteRef.current = true;
        setToStartM(null);
      }
      setLivePosition(fix.position);
      if (liveProg.offRoute) {
        const now = Date.now();
        if (now - lastRerouteAtRef.current >= REROUTE_COOLDOWN_MS) {
          const candidate = planRoute(nodes, edges, target, { kind: "location", location: fix.position });
          if (candidate.kind === "found") {
            lastRerouteAtRef.current = now;
            setStart({ kind: "location", location: fix.position });
            AccessibilityInfo.announceForAccessibility("Rotadan çıkıldı, rota konumunuza göre yeniden hesaplandı.");
            speak("Rotadan çıkıldı, rota konumunuza göre yeniden hesaplandı.");
            Vibration.vibrate?.(60);
          }
        }
      }
    });
    if (!res.ok) {
      setLivePosition(null);
      const text = res.reason === "denied" ? DENIED_TEXT : UNAVAILABLE_TEXT;
      setNotice(text);
      AccessibilityInfo.announceForAccessibility(text);
      return;
    }
    stopWatchRef.current = res.stop;
    setFollowUser(true);
    setStepsExpanded(false);
    setTrackingMode("gps");
    AccessibilityInfo.announceForAccessibility("Canlı rota takibi başladı.");
  };

  const startSimulation = () => {
    if (!foundRoute) return;
    setNotice(null);
    stopWatchRef.current?.();
    stopWatchRef.current = null;
    simDistanceRef.current = 0;
    setSimPaused(false);
    setLivePosition(foundRoute.coordinates[0] ?? null);
    setFollowUser(true);
    setStepsExpanded(false);
    setTrackingMode("sim");
    AccessibilityInfo.announceForAccessibility("Rota simülasyonu başladı.");
  };

  const startBuilding = start?.kind === "building" ? start.building : null;
  // Kullanıcının elle seçtiği başlangıç; null ise konumdan başlanır
  const startName = startBuilding ? `${startBuilding.name} girişi` : start?.kind === "place" ? start.name : null;
  const targetPosition: LatLng =
    target.kind === "building"
      ? { latitude: target.building.lat, longitude: target.building.lng }
      : { latitude: target.point.lat, longitude: target.point.lng };
  const indoorNote = foundRoute?.indoorTarget && target.kind === "point" ? indoorText(target.point) : null;
  const chooseStart = (next: RouteStart) => {
    setNotice(null);
    setSearching(false);
    setStart(next);
    setChoosing(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };
  const showChooser = choosing || result?.kind === "far" || result?.kind === "no-start";
  const targetName = target.kind === "building" ? target.building.name : target.point.name;

  // Tam ekran canlı rota takibi görünümü
  if (trackingMode && foundRoute && progress) {
    return (
      <LiveNavigationView
        targetName={targetName}
        indoorNote={indoorNote}
        route={foundRoute}
        progress={progress}
        livePosition={livePosition}
        headingDeg={trackingMode === "gps" ? (headingDeg ?? progress.bearingDeg) : progress.bearingDeg}
        mode={trackingMode}
        followUser={followUser}
        stepsExpanded={stepsExpanded}
        simPaused={simPaused}
        toStartM={trackingMode === "gps" ? toStartM : null}
        voiceGuidance={voiceGuidance}
        onToggleVoice={() => {
          const next = !voiceGuidance;
          setVoiceGuidance(next);
          if (!next) {
            try {
              Speech.stop();
            } catch {
              // yoksay
            }
          }
          AccessibilityInfo.announceForAccessibility(next ? "Sesli yönlendirme açıldı" : "Sesli yönlendirme kapatıldı");
        }}
        onUserPan={() => setFollowUser(false)}
        onResumeFollow={() => setFollowUser(true)}
        onToggleSteps={() => setStepsExpanded((v) => !v)}
        onToggleSimPause={() => setSimPaused((v) => !v)}
        onRecalculate={() => {
          if (livePosition) setStart({ kind: "location", location: livePosition });
        }}
        onStop={stopTracking}
      />
    );
  }

  return (
    <ScrollView
      ref={scrollRef}
      style={{ backgroundColor: colors.surface }}
      keyboardShouldPersistTaps="handled"
      // Aramada altta klavye kadar boşluk: arama kutusu az sonuçta da ekranın üstüne kaydırılabilir
      contentContainerStyle={{
        padding: spacing.md,
        gap: spacing.md,
        paddingBottom: searching ? windowHeight * 0.8 : bottomPad,
      }}
    >
      <Stack.Screen options={{ title: "Basamaksız rota" }} />
      <SyncStatus />

      {/* Başlangıç → Hedef özet kartı */}
      <SurfaceCard>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: radius.md,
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
            <AppText variant="caption" muted>
              {target.kind === "building" ? "Hedef bina" : "Hedef nokta"}
            </AppText>
            <AppText variant="title">{targetName}</AppText>
          </View>
        </View>

        {start && !showChooser && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: spacing.sm,
              paddingTop: spacing.xs,
              borderTopWidth: 1,
              borderTopColor: colors.divider,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, flex: 1 }}>
              <Ionicons name="radio-button-on" size={16} color={colors.primary} importantForAccessibility="no" />
              <AppText variant="label" style={{ flex: 1, fontWeight: "500" }}>
                {startName ?? "Konumunuz"}
              </AppText>
            </View>
            <AppButton
              label="Değiştir"
              icon="swap-vertical-outline"
              variant="tonal"
              size="sm"
              accessibilityLabel="Başlangıç noktasını değiştir"
              onPress={() => setChoosing(true)}
            />
          </View>
        )}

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
          indoorNote={indoorNote}
          startName={startName}
          noRouteMessage={noRouteMessage}
          onStartLive={() => void startLiveGpsTracking()}
          onStartSim={startSimulation}
        />
      )}

      {showChooser && (
        <View
          onLayout={(e) => {
            chooserYRef.current = e.nativeEvent.layout.y;
          }}
        >
          <StartChooser
            buildings={startBuildings}
            points={points}
            mapCenter={targetPosition}
            selectedId={startBuilding?.id}
            locating={locating}
            onLocate={() => void startFromLocation()}
            onSelect={chooseStart}
            onSearchFocus={(focused, searchY) => {
              if (!focused) return;
              setSearching(true);
              // Klavye açılırken yeni boşluğun yerleşmesi beklenir
              setTimeout(
                () => scrollRef.current?.scrollTo({ y: chooserYRef.current + searchY - spacing.sm, animated: true }),
                120,
              );
            }}
          />
        </View>
      )}
    </ScrollView>
  );
}

function LiveNavigationView({
  targetName,
  indoorNote,
  route,
  progress,
  livePosition,
  headingDeg,
  mode,
  followUser,
  stepsExpanded,
  simPaused,
  toStartM,
  voiceGuidance,
  onToggleVoice,
  onUserPan,
  onResumeFollow,
  onToggleSteps,
  onToggleSimPause,
  onRecalculate,
  onStop,
}: {
  targetName: string;
  indoorNote: string | null;
  route: Extract<RouteResult, { kind: "found" }>;
  progress: NavigationProgress;
  livePosition: LatLng | null;
  headingDeg: number | null;
  mode: "gps" | "sim";
  followUser: boolean;
  stepsExpanded: boolean;
  simPaused: boolean;
  toStartM: number | null;
  voiceGuidance: boolean;
  onToggleVoice: () => void;
  onUserPan: () => void;
  onResumeFollow: () => void;
  onToggleSteps: () => void;
  onToggleSimPause: () => void;
  onRecalculate: () => void;
  onStop: () => void;
}) {
  const { colors, spacing, radius, shadows, highContrast } = useTheme();
  const bottomPad = useSafeBottomPadding(spacing.md);
  const mapRef = useRef<RouteMapHandle>(null);

  const currentStep = route.steps[progress.activeStepIndex];
  const nextStep = route.steps[progress.activeStepIndex + 1];
  const totalStepCount = route.steps.length + 1;
  const displayStepNum = Math.min(progress.activeStepIndex + 1, totalStepCount);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Stack.Screen options={{ title: mode === "sim" ? "Canlı rota önizleme" : "Canlı rota takibi" }} />

      {/* Tam ekran canlı rota haritası */}
      <RouteMap
        ref={mapRef}
        fullScreen
        coordinates={route.coordinates}
        passedCoordinates={progress.passedCoordinates}
        remainingCoordinates={progress.remainingCoordinates}
        livePosition={livePosition}
        headingDeg={headingDeg}
        followUser={followUser}
        onUserPan={onUserPan}
        showsUserLocation={mode === "gps"}
      />

      {/* Üst yönlendirme kartı */}
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          top: spacing.sm,
          left: spacing.md,
          right: spacing.md,
          zIndex: 20,
        }}
      >
        <View
          style={{
            padding: spacing.md,
            borderRadius: radius.lg,
            backgroundColor: progress.arrived
              ? colors.status.working
              : progress.offRoute
                ? colors.status.broken
                : colors.primary,
            borderWidth: highContrast ? 2 : 0,
            borderColor: colors.border,
            gap: spacing.xs,
            ...shadows.lg,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: radius.md,
                backgroundColor: "rgba(255,255,255,0.18)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons
                name={progress.arrived ? "flag" : progress.offRoute ? "warning" : "navigate"}
                size={22}
                color={colors.onPrimary}
                importantForAccessibility="no"
              />
            </View>
            <View style={{ flex: 1 }}>
              {progress.arrived ? (
                <>
                  <AppText variant="heading" style={{ color: colors.onPrimary }}>
                    Hedefe ulaştınız
                  </AppText>
                  <AppText variant="label" style={{ color: colors.onPrimary, opacity: 0.92 }}>
                    {indoorNote ?? targetName}
                  </AppText>
                </>
              ) : progress.offRoute ? (
                <>
                  <AppText variant="heading" style={{ color: colors.onPrimary }}>
                    Rotadan çıktınız
                  </AppText>
                  <AppText variant="label" style={{ color: colors.onPrimary, opacity: 0.92 }}>
                    {`Rota çizgisinden ${formatDistance(progress.distanceFromRouteM)} uzaktasınız`}
                  </AppText>
                </>
              ) : (
                <>
                  <AppText variant="caption" style={{ color: colors.onPrimary, opacity: 0.9 }}>
                    {`${formatDistance(progress.stepRemainingM)} · Adım ${displayStepNum}/${totalStepCount}`}
                  </AppText>
                  <AppText variant="heading" style={{ color: colors.onPrimary }}>
                    {currentStep ? currentStep.note.trim() || "Yol boyunca ilerleyin" : `Varış: ${targetName}`}
                  </AppText>
                </>
              )}
            </View>
          </View>

          {!progress.arrived && !progress.offRoute && (
            <AppText variant="caption" style={{ color: colors.onPrimary, opacity: 0.9 }}>
              {nextStep
                ? `Sonraki: ${nextStep.note.trim() || "Yol boyunca"} (${formatDistance(nextStep.distanceM)})`
                : `Sonraki: Varış · ${targetName}`}
            </AppText>
          )}

          {toStartM !== null && (
            <AppText variant="label" style={{ color: colors.onPrimary }}>
              {`Başlangıç noktasına ${formatDistance(toStartM)} uzaktasınız. Takip rotaya vardığınızda ilerler.`}
            </AppText>
          )}

          {progress.offRoute && mode === "gps" && (
            <AppButton
              label="Rotayı konumuma göre yenile"
              icon="refresh-outline"
              variant="secondary"
              size="sm"
              onPress={onRecalculate}
            />
          )}
        </View>
      </View>

      {/* Sağ kenar harita takip kontrolleri */}
      <View
        style={{
          position: "absolute",
          right: spacing.md,
          top: 156,
          gap: spacing.sm,
          zIndex: 15,
        }}
      >
        <AppPressable
          onPress={() => {
            onResumeFollow();
            if (livePosition) mapRef.current?.focusPosition(livePosition);
          }}
          accessibilityRole="button"
          accessibilityLabel="Konumumu takip et"
          style={({ pressed }) => ({
            width: minTouchSize,
            height: minTouchSize,
            borderRadius: radius.pill,
            backgroundColor: followUser ? colors.primary : colors.background,
            borderWidth: highContrast ? 2 : 1,
            borderColor: followUser ? colors.primary : colors.divider,
            alignItems: "center",
            justifyContent: "center",
            ...shadows.md,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Ionicons
            name="locate"
            size={22}
            color={followUser ? colors.onPrimary : colors.primary}
            importantForAccessibility="no"
          />
        </AppPressable>

        <AppPressable
          onPress={() => {
            onUserPan();
            mapRef.current?.fitRoute();
          }}
          accessibilityRole="button"
          accessibilityLabel="Tüm rotayı göster"
          style={({ pressed }) => ({
            width: minTouchSize,
            height: minTouchSize,
            borderRadius: radius.pill,
            backgroundColor: colors.background,
            borderWidth: highContrast ? 2 : 1,
            borderColor: highContrast ? colors.border : colors.divider,
            alignItems: "center",
            justifyContent: "center",
            ...shadows.md,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Ionicons name="scan-outline" size={20} color={colors.text} importantForAccessibility="no" />
        </AppPressable>

        <AppPressable
          onPress={onToggleVoice}
          accessibilityRole="switch"
          accessibilityState={{ checked: voiceGuidance }}
          accessibilityLabel="Sesli yönlendirme"
          style={({ pressed }) => ({
            width: minTouchSize,
            height: minTouchSize,
            borderRadius: radius.pill,
            backgroundColor: voiceGuidance ? colors.primary : colors.background,
            borderWidth: highContrast ? 2 : 1,
            borderColor: voiceGuidance ? colors.primary : highContrast ? colors.border : colors.divider,
            alignItems: "center",
            justifyContent: "center",
            ...shadows.md,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Ionicons
            name={voiceGuidance ? "volume-high" : "volume-mute-outline"}
            size={21}
            color={voiceGuidance ? colors.onPrimary : colors.text}
            importantForAccessibility="no"
          />
        </AppPressable>

        {mode === "sim" && !progress.arrived && (
          <AppPressable
            onPress={onToggleSimPause}
            accessibilityRole="button"
            accessibilityLabel={simPaused ? "Simülasyonu devam ettir" : "Simülasyonu duraklat"}
            style={({ pressed }) => ({
              width: minTouchSize,
              height: minTouchSize,
              borderRadius: radius.pill,
              backgroundColor: colors.background,
              borderWidth: highContrast ? 2 : 1,
              borderColor: highContrast ? colors.border : colors.divider,
              alignItems: "center",
              justifyContent: "center",
              ...shadows.md,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Ionicons
              name={simPaused ? "play" : "pause"}
              size={20}
              color={colors.primary}
              importantForAccessibility="no"
            />
          </AppPressable>
        )}
      </View>

      {/* Alt canlı takip paneli */}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          maxHeight: "58%",
          paddingHorizontal: spacing.md,
          paddingTop: spacing.sm + 4,
          paddingBottom: bottomPad,
          gap: spacing.sm,
          borderTopLeftRadius: radius.xl,
          borderTopRightRadius: radius.xl,
          backgroundColor: colors.background,
          borderTopWidth: highContrast ? 2 : 1,
          borderColor: highContrast ? colors.border : colors.divider,
          ...shadows.lg,
        }}
      >
        {/* İlerleme çubuğu */}
        <View
          importantForAccessibility="no"
          style={{
            height: 6,
            borderRadius: radius.pill,
            backgroundColor: colors.surface,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: "100%",
              width: `${Math.round(progress.progressRatio * 100)}%`,
              borderRadius: radius.pill,
              backgroundColor: progress.arrived ? colors.status.working : colors.primary,
            }}
          />
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <AppText variant="heading">
              {progress.arrived ? "Varış tamamlandı" : `${formatDistance(progress.remainingDistanceM)} kaldı`}
            </AppText>
            <AppText variant="caption" muted>
              {mode === "sim" ? `Simülasyon · ${targetName}` : `Canlı GPS takibi · ${targetName}`}
            </AppText>
          </View>
          <AppButton
            label={stepsExpanded ? "Gizle" : "Adımlar"}
            icon={stepsExpanded ? "chevron-down" : "list-outline"}
            variant="tonal"
            size="sm"
            accessibilityLabel={stepsExpanded ? "Adım listesini gizle" : "Tüm rota adımlarını göster"}
            onPress={onToggleSteps}
          />
        </View>

        {stepsExpanded && (
          <ScrollView
            style={{ maxHeight: 220 }}
            contentContainerStyle={{ gap: spacing.xs, paddingVertical: spacing.xs }}
          >
            {route.steps.map((step, index) => (
              <StepRow
                key={index}
                number={index + 1}
                text={stepText(step)}
                isLast={false}
                state={
                  index < progress.activeStepIndex
                    ? "done"
                    : index === progress.activeStepIndex && !progress.arrived
                      ? "active"
                      : "upcoming"
                }
              />
            ))}
            <StepRow
              number={route.steps.length + 1}
              text={indoorNote ? `Varış: ${indoorNote}` : `Varış: ${targetName}`}
              isLast
              state={progress.arrived ? "done" : "upcoming"}
            />
          </ScrollView>
        )}

        <AppButton
          label={progress.arrived ? "Tamamla" : "Takibi bitir"}
          icon={progress.arrived ? "checkmark-circle-outline" : "close-circle-outline"}
          variant={progress.arrived ? "primary" : "secondary"}
          onPress={onStop}
        />
      </View>
    </View>
  );
}

// "B Blok Asansörü bina içinde. Giriş holünden 12 metre içeride sağ koridordadır."
function indoorText(point: Point): string {
  return `${point.name} bina içinde. ${point.verbal_directions.trim()}`.trim();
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
  indoorNote,
  startName,
  noRouteMessage,
  onStartLive,
  onStartSim,
}: {
  result: RouteResult;
  targetName: string;
  indoorNote: string | null;
  startName: string | null;
  noRouteMessage: string;
  onStartLive: () => void;
  onStartSim: () => void;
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

  const startText = startName
    ? `Başlangıç: ${startName}`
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
        {/* Önizleme haritası; büyük yazıda liste sayfayla birlikte kayar */}
        <RouteMap
          coordinates={result.coordinates}
          height={Math.min(height * 0.4, 300)}
          showsUserLocation={!startName}
        />
        <View style={{ gap: spacing.xs + 2, paddingTop: spacing.xs }}>
          <AppButton
            label="Canlı takibi başlat"
            icon="navigate"
            accessibilityHint="Uygulama içinde tam ekran canlı GPS yönlendirmesini başlatır"
            onPress={onStartLive}
          />
          {result.distanceM > 0 && (
            <AppButton
              label="Rotayı canlı önizle (simülasyon)"
              icon="play-circle-outline"
              variant="tonal"
              size="sm"
              accessibilityHint="Konum hareketi olmadan rota adımlarını haritada canlı izletir"
              onPress={onStartSim}
            />
          )}
        </View>
      </SurfaceCard>

      <SurfaceCard>
        <AppText variant="heading">Adımlar</AppText>
        <View accessibilityRole="list" style={{ gap: spacing.xs }}>
          {result.steps.map((step, index) => (
            <StepRow key={index} number={index + 1} text={stepText(step)} isLast={false} />
          ))}
          <StepRow
            number={result.steps.length + 1}
            text={indoorNote ? `Varış: ${indoorNote}` : `Varış: ${targetName}`}
            isLast
          />
        </View>
      </SurfaceCard>
    </View>
  );
}

function StepRow({
  number,
  text,
  isLast,
  state = "upcoming",
}: {
  number: number;
  text: string;
  isLast: boolean;
  state?: StepState;
}) {
  const { colors, spacing, radius } = useTheme();
  const badgeBg =
    state === "done" || isLast ? colors.status.working : state === "active" ? colors.primary : colors.primary;

  return (
    <View
      accessible
      accessibilityLabel={stepAccessibilityLabel(number, text, state)}
      style={{
        flexDirection: "row",
        alignItems: "stretch",
        gap: spacing.sm + 2,
        paddingHorizontal: state === "active" ? spacing.sm : 0,
        paddingVertical: state === "active" ? spacing.xs : 0,
        borderRadius: state === "active" ? radius.md : 0,
        backgroundColor: state === "active" ? colors.primarySoft : "transparent",
      }}
    >
      <View style={{ alignItems: "center", width: 32 }}>
        {/* Numara dairesi yazıyla birlikte büyür (%200 yazı) */}
        <View
          style={{
            minWidth: 30,
            paddingHorizontal: 6,
            paddingVertical: 3,
            borderRadius: 999,
            backgroundColor: badgeBg,
            alignItems: "center",
          }}
        >
          {state === "done" ? (
            <Ionicons name="checkmark" size={15} color={colors.onPrimary} importantForAccessibility="no" />
          ) : (
            <AppText variant="label" style={{ color: colors.onPrimary, fontSize: 13 }}>
              {String(number)}
            </AppText>
          )}
        </View>
        {!isLast && (
          <View
            importantForAccessibility="no"
            style={{ width: 2, flex: 1, minHeight: 14, backgroundColor: colors.divider, marginVertical: 2 }}
          />
        )}
      </View>
      <View style={{ flex: 1, paddingBottom: isLast ? 0 : spacing.sm }}>
        <AppText muted={state === "done"} style={isLast || state === "active" ? { fontWeight: "700" } : undefined}>
          {text}
        </AppText>
      </View>
    </View>
  );
}

function StartChooser({
  buildings,
  points,
  mapCenter,
  selectedId,
  locating,
  onLocate,
  onSelect,
  onSearchFocus,
}: {
  buildings: Building[];
  points: Point[];
  mapCenter: LatLng;
  selectedId: string | undefined;
  locating: boolean;
  onLocate: () => void;
  onSelect: (start: RouteStart) => void;
  onSearchFocus: (focused: boolean, searchY: number) => void;
}) {
  const { colors, spacing, radius, highContrast } = useTheme();
  const [filterText, setFilterText] = useState("");
  const listYRef = useRef(0);
  const searchYRef = useRef(0);
  const buildingNames = useMemo(() => new Map(buildings.map((b) => [b.id, b.name])), [buildings]);
  // Noktalar (asansör, otopark…) yalnızca aranınca listelenir; yoksa bina listesi yüzlerce satır uzar
  const visiblePoints = useMemo(() => {
    if (!filterText.trim()) return [];
    const nameOf = (p: Point) => (p.building_id ? buildingNames.get(p.building_id) : undefined);
    return points.filter((p) => matchesPoint(p, nameOf(p), filterText)).slice(0, 12);
  }, [points, buildingNames, filterText]);
  const rows: {
    id: string;
    name: string;
    subtitle?: string;
    icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
    start: RouteStart;
  }[] = [];
  const visibleBuildings = useMemo(
    () => (filterText.trim() ? buildings.filter((b) => matchesBuilding(b, filterText)) : buildings),
    [buildings, filterText],
  );

  for (const b of visibleBuildings)
    rows.push({ id: b.id, name: b.name, icon: "office-building", start: { kind: "building", building: b } });
  for (const p of visiblePoints) {
    const buildingName = p.building_id ? buildingNames.get(p.building_id) : undefined;
    rows.push({
      id: p.id,
      name: p.name,
      subtitle: pointSubtitle(p, buildingName),
      icon: pointTypeIcon[p.type],
      start: {
        kind: "place",
        name: buildingName ? `${p.name}, ${buildingName}` : p.name,
        location: { latitude: p.lat, longitude: p.lng },
        point: p,
      },
    });
  }
  useResultAnnouncement(filterText, searchResultMessage(rows.length, "Eşleşen kayıt yok"));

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
      <LocationPicker
        variant="button"
        value={mapCenter}
        onChange={(location) => onSelect({ kind: "place", name: "Haritada seçilen yer", location })}
      />
      {buildings.length > 0 ? (
        <View
          onLayout={(e) => {
            listYRef.current = e.nativeEvent.layout.y;
          }}
          style={{ gap: spacing.xs + 2, paddingTop: spacing.xs }}
        >
          <AppText variant="label" muted style={{ fontWeight: "500" }}>
            ya da bina veya nokta seçin:
          </AppText>
          {buildings.length > 4 && (
            <View
              onLayout={(e) => {
                searchYRef.current = e.nativeEvent.layout.y;
              }}
            >
              <SearchBar
                onFocusChange={(focused) => onSearchFocus(focused, listYRef.current + searchYRef.current)}
                value={filterText}
                onChangeText={setFilterText}
                placeholder="Bina, asansör, otopark ara…"
                accessibilityLabel="Başlangıç yeri ara"
              />
            </View>
          )}
          {rows.length === 0 ? (
            <AppText muted>
              Eşleşen kayıt yok. Yukarıdaki “Haritadan seç” ile yeri haritada işaretleyebilirsiniz.
            </AppText>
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
              {rows.map((row, index) => {
                const selected = row.id === selectedId;
                return (
                  <AppPressable
                    key={row.id}
                    onPress={() => onSelect(row.start)}
                    accessibilityRole="button"
                    accessibilityLabel={row.subtitle ? `${row.name}, ${row.subtitle}` : row.name}
                    accessibilityState={{ selected }}
                    accessibilityHint="Rota buradan başlar"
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
                      name={row.icon}
                      size={20}
                      color={selected ? colors.primary : colors.textMuted}
                      importantForAccessibility="no"
                    />
                    <View style={{ flex: 1 }}>
                      <AppText
                        style={{ fontWeight: selected ? "700" : "500", color: selected ? colors.primary : colors.text }}
                      >
                        {row.name}
                      </AppText>
                      {row.subtitle && (
                        <AppText variant="caption" muted>
                          {row.subtitle}
                        </AppText>
                      )}
                    </View>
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
