import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE, Polyline, type LatLng } from "react-native-maps";

import { highContrastMapStyle } from "@/lib/mapStyle";
import { useTheme } from "@/theme/ThemeProvider";

const EDGE_PADDING = { top: 56, right: 56, bottom: 56, left: 56 };

type Props = {
  coordinates: LatLng[];
  height: number;
  // Konumdan başlarken kullanıcının yeri de gösterilir
  showsUserLocation: boolean;
};

// Rota çizgisi (#25). Ekran okuyucudan gizli: aynı bilgi adım listesinde var, liste ekran okuyucunun ana yolu
export function RouteMap({ coordinates, height, showsUserLocation }: Props) {
  const theme = useTheme();
  const { colors } = theme;
  const mapRef = useRef<MapView>(null);
  const start = coordinates[0];
  const end = coordinates.at(-1);
  const [ready, setReady] = useState(false);

  // Harita rotayı kapsayacak şekilde yakınlaşır; başlangıç değişince yeniden
  useEffect(() => {
    if (ready) mapRef.current?.fitToCoordinates(coordinates, { edgePadding: EDGE_PADDING, animated: true });
  }, [ready, coordinates]);

  return (
    <View
      style={{ height, borderRadius: theme.radius.md, overflow: "hidden", borderWidth: 1, borderColor: colors.border }}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
        initialRegion={start ? { ...start, latitudeDelta: 0.006, longitudeDelta: 0.006 } : undefined}
        userInterfaceStyle={theme.highContrast ? "dark" : "light"}
        customMapStyle={theme.highContrast ? highContrastMapStyle : []}
        onMapReady={() => setReady(true)}
        showsUserLocation={showsUserLocation}
        showsMyLocationButton={false}
        toolbarEnabled={false}
      >
        <Polyline
          coordinates={coordinates}
          strokeColor={colors.primary}
          strokeWidth={6}
          lineCap="round"
          lineJoin="round"
        />
        {start && (
          <Marker coordinate={start} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <View style={[styles.marker, { backgroundColor: colors.background, borderColor: colors.primary }]}>
              <MaterialCommunityIcons name="map-marker-account" size={20} color={colors.text} />
            </View>
          </Marker>
        )}
        {end && coordinates.length > 1 && (
          <Marker coordinate={end} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <View style={[styles.marker, { backgroundColor: colors.primary, borderColor: colors.background }]}>
              <MaterialCommunityIcons name="flag-checkered" size={20} color={colors.onPrimary} />
            </View>
          </Marker>
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  marker: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
});
