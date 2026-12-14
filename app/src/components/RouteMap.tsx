import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Platform, StyleSheet, View } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE, Polyline, type LatLng } from "react-native-maps";

import { darkMapStyle, highContrastMapStyle, lightMapStyle } from "@/lib/mapStyle";
import { useSettingsStore } from "@/store/settings";
import { useTheme } from "@/theme/ThemeProvider";

const EDGE_PADDING = { top: 64, right: 56, bottom: 64, left: 56 };
const LIVE_EDGE_PADDING = { top: 140, right: 56, bottom: 180, left: 56 };

export type RouteMapHandle = {
  fitRoute: () => void;
  focusPosition: (position: LatLng) => void;
};

type Props = {
  ref?: Ref<RouteMapHandle>;
  coordinates: LatLng[];
  passedCoordinates?: LatLng[];
  remainingCoordinates?: LatLng[];
  livePosition?: LatLng | null;
  headingDeg?: number | null;
  followUser?: boolean;
  onUserPan?: () => void;
  height?: number;
  fullScreen?: boolean;
  // Konumdan başlarken kullanıcının yeri de gösterilir
  showsUserLocation: boolean;
};

// Rota çizgisi ve canlı konum takibi (#25). Ekran okuyucudan gizli: aynı bilgi adım listesinde ve yönlendirme kartında var
export function RouteMap({
  ref,
  coordinates,
  passedCoordinates,
  remainingCoordinates,
  livePosition,
  headingDeg,
  followUser = false,
  onUserPan,
  height = 260,
  fullScreen = false,
  showsUserLocation,
}: Props) {
  const theme = useTheme();
  const { colors } = theme;
  const mapType = useSettingsStore((s) => s.mapType);
  const mapRef = useRef<MapView>(null);
  const start = coordinates[0];
  const end = coordinates.at(-1);
  const [ready, setReady] = useState(false);

  useImperativeHandle(ref, () => ({
    fitRoute: () => {
      if (coordinates.length > 0) {
        mapRef.current?.fitToCoordinates(coordinates, {
          edgePadding: fullScreen ? LIVE_EDGE_PADDING : EDGE_PADDING,
          animated: true,
        });
      }
    },
    focusPosition: (position) => {
      mapRef.current?.animateToRegion({ ...position, latitudeDelta: 0.0018, longitudeDelta: 0.0018 }, 350);
    },
  }));

  // Harita rotayı kapsayacak şekilde yakınlaşır; başlangıç değişince yeniden
  useEffect(() => {
    if (!ready || followUser) return;
    if (coordinates.length > 0) {
      mapRef.current?.fitToCoordinates(coordinates, {
        edgePadding: fullScreen ? LIVE_EDGE_PADDING : EDGE_PADDING,
        animated: true,
      });
    }
  }, [ready, coordinates, fullScreen, followUser]);

  // Canlı takipte kamera kullanıcıyı yumuşakça izler
  useEffect(() => {
    if (!ready || !followUser || !livePosition) return;
    mapRef.current?.animateToRegion({ ...livePosition, latitudeDelta: 0.0016, longitudeDelta: 0.0016 }, 450);
  }, [ready, followUser, livePosition]);

  const activeLine = remainingCoordinates && remainingCoordinates.length > 1 ? remainingCoordinates : coordinates;
  const hasPassed = Boolean(passedCoordinates && passedCoordinates.length > 1);

  return (
    <View
      style={
        fullScreen
          ? StyleSheet.absoluteFill
          : {
              height,
              borderRadius: theme.radius.md,
              overflow: "hidden",
              borderWidth: 1,
              borderColor: theme.highContrast ? colors.border : colors.divider,
            }
      }
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
        mapType={mapType}
        initialRegion={start ? { ...start, latitudeDelta: 0.005, longitudeDelta: 0.005 } : undefined}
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
        onPanDrag={() => onUserPan?.()}
        showsUserLocation={showsUserLocation}
        showsMyLocationButton={false}
        toolbarEnabled={false}
      >
        {/* Geçilmiş rota bölümü (soluk) */}
        {hasPassed && passedCoordinates && (
          <Polyline
            coordinates={passedCoordinates}
            strokeColor={colors.textMuted}
            strokeWidth={5}
            lineDashPattern={[6, 6]}
            lineCap="round"
            lineJoin="round"
          />
        )}

        {/* Kalan rota dış çerçevesi (harita üstünde kontrastı artırır) */}
        {activeLine.length > 1 && (
          <Polyline
            coordinates={activeLine}
            strokeColor={colors.background}
            strokeWidth={10}
            lineCap="round"
            lineJoin="round"
          />
        )}

        {/* Kalan rota ana çizgisi */}
        {activeLine.length > 1 && (
          <Polyline
            coordinates={activeLine}
            strokeColor={colors.primary}
            strokeWidth={6}
            lineCap="round"
            lineJoin="round"
          />
        )}

        {start && (
          <Marker coordinate={start} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges>
            <View
              collapsable={false}
              style={[styles.marker, { backgroundColor: colors.background, borderColor: colors.primary }]}
            >
              <MaterialCommunityIcons name="map-marker-account" size={18} color={colors.text} />
            </View>
          </Marker>
        )}

        {end && coordinates.length > 1 && (
          <Marker coordinate={end} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges>
            <View
              collapsable={false}
              style={[styles.marker, { backgroundColor: colors.status.working, borderColor: colors.background }]}
            >
              <MaterialCommunityIcons name="flag-checkered" size={18} color={colors.onPrimary} />
            </View>
          </Marker>
        )}

        {/* Canlı konum işaretçisi + pusula yön oku (hem GPS hem simülasyon modunda net görünür) */}
        {livePosition && (
          <Marker coordinate={livePosition} anchor={{ x: 0.5, y: 0.5 }} zIndex={30} tracksViewChanges>
            <View collapsable={false} style={[styles.liveHalo, { backgroundColor: `${colors.primary}33` }]}>
              <View
                style={[
                  styles.liveDot,
                  {
                    backgroundColor: colors.primary,
                    borderColor: colors.background,
                    transform: [{ rotate: `${Math.round(headingDeg ?? 0)}deg` }],
                  },
                ]}
              >
                {headingDeg != null && <Ionicons name="arrow-up" size={11} color={colors.onPrimary} />}
              </View>
            </View>
          </Marker>
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  marker: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  liveHalo: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  liveDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
  },
});
