import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { Platform, StyleSheet, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, type LatLng, type Region } from "react-native-maps";

import { CAMPUS_MIN_ZOOM, CAMPUS_REGION, mapBounds, toLatLng, type MapSelection } from "@/lib/campus";
import { accessScoreIcon, pointTypeIcon } from "@/lib/icons";
import { accessScoreLabel } from "@/lib/labels";
import { darkMapStyle, highContrastMapStyle, lightMapStyle } from "@/lib/mapStyle";
import { pointA11yLabel } from "@/lib/points";
import { edgeLine } from "@/lib/routing/edgeLine";
import type { Building, PathEdge, PathNode, Point } from "@/lib/schemas";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText } from "./AppText";

export type CampusMapHandle = {
  focus: (coordinate: LatLng) => void;
  fit: (coordinates: LatLng[]) => void;
  resetCampus: () => void;
};

type Props = {
  ref?: Ref<CampusMapHandle>;
  buildings: Building[];
  points: Point[];
  pathNodes?: PathNode[];
  pathEdges?: PathEdge[];
  showPaths?: boolean;
  mapType?: "standard" | "hybrid";
  selection: MapSelection | null;
  onSelect: (selection: MapSelection | null) => void;
  showsUserLocation?: boolean;
  // Ek katmanlar
  children?: ReactNode;
};

// Daire içinde kullanılan dolgusuz puan simgeleri
const scoreGlyph = {
  green: "checkmark",
  yellow: "alert",
  red: "close",
  unknown: "help",
} as const;

const EDGE_PADDING = { top: 48, right: 64, bottom: 48, left: 48 };
// Yalnızca tam aynı noktada çakışan (< 2 m) işaretçileri hafifçe ayır; gerçek bina içi/dışı konumları bozma
const COINCIDE_DEG = 0.000018;
const OFFSET_RADIUS_DEG = 0.000028;
const LABEL_ZOOM_DELTA = 0.009;

// Aynı koordinatta bina ve nokta işaretçisi üst üste binmesin diye çakışan noktaları küçük bir çemberde ayırır
function computePointDisplayCoords(buildings: Building[], points: Point[]): Map<string, LatLng> {
  const result = new Map<string, LatLng>();
  const clusterCount = new Map<string, number>();

  for (const point of points) {
    const nearBuilding = buildings.find(
      (b) => Math.abs(b.lat - point.lat) < COINCIDE_DEG && Math.abs(b.lng - point.lng) < COINCIDE_DEG,
    );
    if (!nearBuilding) {
      result.set(point.id, { latitude: point.lat, longitude: point.lng });
      continue;
    }
    const idx = clusterCount.get(nearBuilding.id) ?? 0;
    clusterCount.set(nearBuilding.id, idx + 1);
    const angle = (idx * (2 * Math.PI)) / 5 + Math.PI / 6;
    result.set(point.id, {
      latitude: point.lat + Math.sin(angle) * OFFSET_RADIUS_DEG,
      longitude: point.lng + Math.cos(angle) * OFFSET_RADIUS_DEG,
    });
  }
  return result;
}

// Android Fabric'te özel Marker görünümü yerleşmeden tracksViewChanges kapatılırsa veya View katlanırsa
// varsayılan kırmızı Google Maps pini çizilir; collapsable={false} + onLayout sonrası sabitleme bunu engeller
function StableMarker({
  coordinate,
  anchor,
  zIndex,
  onPress,
  accessibilityLabel,
  visualKey,
  children,
}: {
  coordinate: LatLng;
  anchor: { x: number; y: number };
  zIndex: number;
  onPress: () => void;
  accessibilityLabel: string;
  visualKey: string;
  children: ReactNode;
}) {
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleSettle = (key: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setSettledKey(key), 600);
  };

  useEffect(() => {
    scheduleSettle(visualKey);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [visualKey]);

  return (
    <Marker
      coordinate={coordinate}
      anchor={anchor}
      zIndex={zIndex}
      onPress={onPress}
      stopPropagation
      tracksViewChanges={settledKey !== visualKey}
      accessibilityLabel={accessibilityLabel}
    >
      <View collapsable={false} onLayout={() => scheduleSettle(visualKey)} style={styles.hitPad}>
        {children}
      </View>
    </Marker>
  );
}

// #RRGGBB rengine saydamlık ekler; başka biçimde renk olduğu gibi döner
function withAlpha(color: string, alpha: string): string {
  return /^#[0-9a-f]{6}$/i.test(color) ? `${color}${alpha}` : color;
}

export function CampusMap({
  ref,
  buildings,
  points,
  pathNodes = [],
  pathEdges = [],
  showPaths = false,
  mapType = "standard",
  selection,
  onSelect,
  showsUserLocation,
  children,
}: Props) {
  const theme = useTheme();
  const { colors } = theme;
  const mapRef = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const [zoomedIn, setZoomedIn] = useState(false);
  const fitted = useRef(false);

  useImperativeHandle(ref, () => ({
    focus: (coordinate) =>
      mapRef.current?.animateToRegion({ ...coordinate, latitudeDelta: 0.0032, longitudeDelta: 0.0032 }, 400),
    fit: (coordinates) => mapRef.current?.fitToCoordinates(coordinates, { edgePadding: EDGE_PADDING, animated: true }),
    resetCampus: () => {
      const coordinates = [...buildings, ...points].map(toLatLng);
      if (coordinates.length > 0) {
        mapRef.current?.fitToCoordinates(coordinates, { edgePadding: EDGE_PADDING, animated: true });
      } else {
        mapRef.current?.animateToRegion(CAMPUS_REGION, 400);
      }
    },
  }));

  // İlk veri geldiğinde harita tüm kayıtları gösterecek şekilde yakınlaşır
  useEffect(() => {
    if (!ready || fitted.current) return;
    const coordinates = [...buildings, ...points].map(toLatLng);
    if (coordinates.length === 0) return;
    mapRef.current?.fitToCoordinates(coordinates, { edgePadding: EDGE_PADDING, animated: false });
    fitted.current = true;
  }, [ready, buildings, points]);

  // Harita kampüsten uzağa kaydırılamaz; sınır yalnızca Google haritasında (Android) uygulanabiliyor
  const bounds = useMemo(() => mapBounds([...buildings, ...points].map(toLatLng)), [buildings, points]);
  useEffect(() => {
    if (!ready || Platform.OS !== "android") return;
    mapRef.current?.setMapBoundaries(bounds.northEast, bounds.southWest);
  }, [ready, bounds]);

  const buildingNames = useMemo(() => new Map(buildings.map((b) => [b.id, b.name])), [buildings]);
  const activeBuildingIds = useMemo(
    () => new Set(points.map((p) => p.building_id).filter((id): id is string => Boolean(id))),
    [points],
  );
  const pointCoords = useMemo(() => computePointDisplayCoords(buildings, points), [buildings, points]);

  const pathSegments = useMemo(() => {
    if (!showPaths || pathEdges.length === 0 || pathNodes.length === 0) return [];
    const nodeById = new Map(pathNodes.map((n) => [n.id, n]));
    return pathEdges
      .map((edge) => {
        const from = nodeById.get(edge.from_node);
        const to = nodeById.get(edge.to_node);
        if (!from || !to) return null;
        return { id: edge.id, coordinates: edgeLine(edge, from, to) };
      })
      .filter((seg): seg is { id: string; coordinates: LatLng[] } => seg !== null);
  }, [showPaths, pathEdges, pathNodes]);

  const handleRegionChangeComplete = (region: Region) => {
    const nextZoomed = region.latitudeDelta < LABEL_ZOOM_DELTA;
    if (nextZoomed !== zoomedIn) setZoomedIn(nextZoomed);
  };

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
      mapType={mapType}
      initialRegion={CAMPUS_REGION}
      minZoomLevel={CAMPUS_MIN_ZOOM}
      userInterfaceStyle={theme.isDark ? "dark" : "light"}
      customMapStyle={
        mapType === "hybrid"
          ? undefined
          : theme.highContrast
            ? highContrastMapStyle
            : theme.isDark
              ? darkMapStyle
              : lightMapStyle
      }
      onMapReady={() => setReady(true)}
      onRegionChangeComplete={handleRegionChangeComplete}
      onPress={() => onSelect(null)}
      showsUserLocation={showsUserLocation}
      showsMyLocationButton={false}
      toolbarEnabled={false}
      accessibilityLabel="Kampüs haritası"
      accessibilityHint="Tüm noktaları liste olarak görmek için Liste sekmesini kullanın"
    >
      {pathSegments.map((seg) => (
        <Polyline
          key={`edge-${seg.id}`}
          coordinates={seg.coordinates}
          strokeColor={zoomedIn ? colors.primary : withAlpha(colors.primary, "99")}
          strokeWidth={zoomedIn ? 4 : 2}
          lineCap="round"
          lineJoin="round"
        />
      ))}

      {/* Özel işaretçiler: seçilince yerel balon yerine alt çekmece (SelectionCard) açılır */}
      {buildings.map((building) => {
        const selected = selection?.kind === "building" && selection.id === building.id;
        const measured = building.score !== "unknown" || activeBuildingIds.has(building.id);
        const prominent = measured || selected;
        const scoreColor = colors.score[building.score];
        const showNamePill = (zoomedIn && measured) || selected;
        return (
          <StableMarker
            key={`b-${building.id}`}
            coordinate={toLatLng(building)}
            anchor={{ x: 0.5, y: showNamePill ? 0.36 : 0.5 }}
            zIndex={selected ? 20 : measured ? 4 : 1}
            onPress={() => onSelect({ kind: "building", id: building.id })}
            accessibilityLabel={`Bina: ${building.name}, ${accessScoreLabel[building.score]}`}
            visualKey={`${selected}-${zoomedIn}-${measured}-${building.score}-${theme.isDark}-${theme.highContrast}`}
          >
            {measured && !zoomedIn && !selected ? (
              // Kampüs görünümü: puan renginde küçük daire, içinde puan simgesi (renk tek başına bilgi taşımaz)
              <View
                style={[
                  styles.buildingDot,
                  { backgroundColor: scoreColor, borderColor: colors.background },
                ]}
              >
                <Ionicons name={scoreGlyph[building.score]} size={14} color={colors.background} />
              </View>
            ) : prominent ? (
              <View
                style={[
                  styles.buildingProminent,
                  {
                    backgroundColor: selected ? colors.primarySoft : colors.background,
                    borderColor: selected ? colors.primary : scoreColor,
                    borderWidth: selected ? 3.5 : 2.5,
                  },
                ]}
              >
                <Ionicons name={accessScoreIcon[building.score]} size={24} color={scoreColor} />
              </View>
            ) : (
              <View
                style={[
                  styles.buildingCompact,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <MaterialCommunityIcons name="office-building-outline" size={14} color={colors.textMuted} />
              </View>
            )}
            {showNamePill && (
              <View
                importantForAccessibility="no"
                style={[
                  styles.namePill,
                  {
                    backgroundColor: colors.background,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <AppText
                  numberOfLines={1}
                  style={{
                    fontSize: 11,
                    lineHeight: 14,
                    fontWeight: "600",
                    color: colors.text,
                  }}
                >
                  {building.name}
                </AppText>
              </View>
            )}
          </StableMarker>
        );
      })}
      {points.map((point) => {
        const selected = selection?.kind === "point" && selection.id === point.id;
        // Kampüs görünümünde yalnızca binalar; noktalar yakınlaşınca (ya da seçiliyse) çizilir
        if (!zoomedIn && !selected) return null;
        const buildingName = point.building_id ? buildingNames.get(point.building_id) : undefined;
        const statusColor = colors.status[point.status];
        return (
          <StableMarker
            key={`p-${point.id}`}
            coordinate={pointCoords.get(point.id) ?? toLatLng(point)}
            anchor={{ x: 0.5, y: 0.5 }}
            zIndex={selected ? 25 : 10}
            onPress={() => onSelect({ kind: "point", id: point.id })}
            accessibilityLabel={pointA11yLabel(point, buildingName)}
            visualKey={`${selected}-${point.status}-${point.type}-${theme.isDark}-${theme.highContrast}`}
          >
            <View
              style={[
                styles.pointPin,
                {
                  backgroundColor: selected ? colors.primary : colors.background,
                  borderColor: selected ? colors.background : statusColor,
                  borderWidth: selected ? 3 : 2.5,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={pointTypeIcon[point.type]}
                size={18}
                color={selected ? colors.onPrimary : colors.text}
              />
              {/* Arıza yalnızca kenarlık rengiyle değil ek simgeyle de belli olur */}
              {point.status === "broken" && (
                <View style={[styles.cornerWrap, { backgroundColor: colors.background }]}>
                  <Ionicons name="close-circle" size={15} color={colors.status.broken} />
                </View>
              )}
            </View>
          </StableMarker>
        );
      })}
      {children}
    </MapView>
  );
}

const styles = StyleSheet.create({
  hitPad: { padding: 6, alignItems: "center", justifyContent: "center" },
  buildingProminent: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  buildingDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  buildingCompact: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  namePill: {
    marginTop: 3,
    maxWidth: 120,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  pointPin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  cornerWrap: {
    position: "absolute",
    top: -6,
    right: -6,
    borderRadius: 9,
    padding: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
