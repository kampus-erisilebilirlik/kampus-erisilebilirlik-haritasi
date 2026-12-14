import { useEffect, useRef } from "react";
import { Platform, StyleSheet, View } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE, type LatLng } from "react-native-maps";

import { CAMPUS_REGION } from "@/lib/campus";
import { darkMapStyle, highContrastMapStyle, lightMapStyle } from "@/lib/mapStyle";
import { useTheme } from "@/theme/ThemeProvider";

type Props = {
  value: LatLng | null;
  onChange: (value: LatLng) => void;
  height?: number;
};

// Yönetici formunda konum seçimi: haritaya dokunarak ya da işareti sürükleyerek.
// Ekran okuyucudan gizli; erişilebilir yol formdaki "Bulunduğum konumu kullan" düğmesi
export function LocationPicker({ value, onChange, height = 240 }: Props) {
  const theme = useTheme();
  const { colors } = theme;
  const mapRef = useRef<MapView>(null);
  const initialRegion = value ? { ...value, latitudeDelta: 0.004, longitudeDelta: 0.004 } : CAMPUS_REGION;

  // "Bulunduğum konumu kullan" gibi dışarıdan gelen konumda harita işarete kayar
  useEffect(() => {
    if (value) mapRef.current?.animateCamera({ center: value }, { duration: 300 });
  }, [value]);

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
        initialRegion={initialRegion}
        userInterfaceStyle={theme.isDark ? "dark" : "light"}
        customMapStyle={theme.highContrast ? highContrastMapStyle : theme.isDark ? darkMapStyle : lightMapStyle}
        onPress={(e) => onChange(e.nativeEvent.coordinate)}
        showsUserLocation
        showsMyLocationButton={false}
        toolbarEnabled={false}
      >
        {value && (
          <Marker
            coordinate={value}
            draggable
            onDragEnd={(e) => onChange(e.nativeEvent.coordinate)}
            pinColor={colors.primary}
          />
        )}
      </MapView>
    </View>
  );
}
