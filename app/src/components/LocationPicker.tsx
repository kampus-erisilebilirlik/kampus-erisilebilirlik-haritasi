import Ionicons from "@expo/vector-icons/Ionicons";
import { useContext, useEffect, useRef, useState } from "react";
import { Modal, Platform, StyleSheet, View } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE, type LatLng, type Region } from "react-native-maps";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { CAMPUS_REGION } from "@/lib/campus";
import { darkMapStyle, highContrastMapStyle, lightMapStyle } from "@/lib/mapStyle";
import { useSettingsStore } from "@/store/settings";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppButton } from "./AppButton";
import { AppPressable } from "./AppPressable";
import { AppText } from "./AppText";

type Props = {
  value: LatLng | null;
  onChange: (value: LatLng) => void;
  height?: number;
  // "button": önizleme haritası yerine yalnızca düğme (rota başlangıcı seçimi)
  variant?: "preview" | "button";
};

// Yönetici formunda konum seçimi: ScrollView ile çakışmaması için tam ekran etkileşimli harita modalı açar
export function LocationPicker({ value, onChange, height = 220, variant = "preview" }: Props) {
  const theme = useTheme();
  const { colors, spacing, radius, shadows, highContrast } = theme;
  const insets = useContext(SafeAreaInsetsContext) ?? { top: 0, bottom: 0, left: 0, right: 0 };
  const globalMapType = useSettingsStore((s) => s.mapType);

  const previewRef = useRef<MapView>(null);
  const modalMapRef = useRef<MapView>(null);

  const [open, setOpen] = useState(false);
  const [mapType, setMapType] = useState<"standard" | "hybrid">(globalMapType);
  const [center, setCenter] = useState<LatLng>(
    value ?? { latitude: CAMPUS_REGION.latitude, longitude: CAMPUS_REGION.longitude },
  );

  const lat = value?.latitude;
  const lng = value?.longitude;

  // Dışarıdan konum gelince ("Bulunduğum konumu kullan") önizleme haritası o noktaya kayar
  useEffect(() => {
    if (lat !== undefined && lng !== undefined) {
      previewRef.current?.animateCamera({ center: { latitude: lat, longitude: lng } }, { duration: 250 });
    }
  }, [lat, lng]);

  const openModal = () => {
    setMapType(globalMapType);
    setCenter(value ?? { latitude: CAMPUS_REGION.latitude, longitude: CAMPUS_REGION.longitude });
    setOpen(true);
  };

  const confirm = () => {
    onChange(center);
    setOpen(false);
  };

  const previewRegion: Region =
    lat !== undefined && lng !== undefined
      ? { latitude: lat, longitude: lng, latitudeDelta: 0.0022, longitudeDelta: 0.0022 }
      : CAMPUS_REGION;

  const modalRegion: Region = {
    latitude: center.latitude,
    longitude: center.longitude,
    latitudeDelta: 0.0018,
    longitudeDelta: 0.0018,
  };

  const mapStyle =
    mapType === "hybrid"
      ? undefined
      : theme.highContrast
        ? highContrastMapStyle
        : theme.isDark
          ? darkMapStyle
          : lightMapStyle;

  return (
    <View style={{ gap: spacing.xs + 2 }}>
      {variant === "button" ? (
        <AppButton
          label="Haritadan seç"
          icon="map-outline"
          variant="tonal"
          accessibilityHint="Listede olmayan bir yeri haritada işaretlersiniz"
          onPress={openModal}
        />
      ) : (
        <View
          style={{
            height,
            borderRadius: radius.md,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: highContrast ? colors.border : colors.divider,
          }}
        >
          <View
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            <MapView
              ref={previewRef}
              style={StyleSheet.absoluteFill}
              provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
              mapType={globalMapType}
              initialRegion={previewRegion}
              userInterfaceStyle={theme.isDark ? "dark" : "light"}
              customMapStyle={
                globalMapType === "hybrid"
                  ? undefined
                  : theme.highContrast
                    ? highContrastMapStyle
                    : theme.isDark
                      ? darkMapStyle
                      : lightMapStyle
              }
              scrollEnabled={false}
              zoomEnabled={false}
              rotateEnabled={false}
              pitchEnabled={false}
              showsUserLocation
              showsMyLocationButton={false}
              toolbarEnabled={false}
            >
              {value && <Marker coordinate={value} pinColor={colors.primary} />}
            </MapView>
          </View>

          {/* Önizleme haritasına dokununca doğrudan tam ekran seçici açılır */}
          <AppPressable
            onPress={openModal}
            accessibilityRole="button"
            accessibilityLabel="Haritadan tam ekran konum seç"
            style={({ pressed }) => ({
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              justifyContent: "flex-end",
              alignItems: "flex-end",
              padding: spacing.sm,
              backgroundColor: pressed ? "rgba(0,0,0,0.08)" : "transparent",
            })}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: radius.pill,
                backgroundColor: colors.background,
                borderWidth: 1,
                borderColor: colors.divider,
                ...shadows.md,
              }}
            >
              <Ionicons name="expand-outline" size={16} color={colors.primary} importantForAccessibility="no" />
              <AppText variant="caption" style={{ color: colors.primary, fontWeight: "700" }}>
                Haritada konum seç
              </AppText>
            </View>
          </AppPressable>
        </View>
      )}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.surface }}>
          <MapView
            ref={modalMapRef}
            style={StyleSheet.absoluteFill}
            provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
            mapType={mapType}
            initialRegion={modalRegion}
            userInterfaceStyle={theme.isDark ? "dark" : "light"}
            customMapStyle={mapStyle}
            onRegionChangeComplete={(reg) => setCenter({ latitude: reg.latitude, longitude: reg.longitude })}
            onPress={(e) => {
              const coord = e.nativeEvent.coordinate;
              setCenter(coord);
              modalMapRef.current?.animateCamera({ center: coord }, { duration: 250 });
            }}
            showsUserLocation
            showsMyLocationButton={false}
            toolbarEnabled={false}
          />

          {/* Ortadaki sabit hedef işaretçisi — haritayı kaydırarak tam kapı/rampa üstüne getirilir */}
          <View
            pointerEvents="none"
            style={styles.crosshairWrap}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            <View
              style={[
                styles.crosshairPin,
                { backgroundColor: colors.primary, borderColor: colors.background, ...shadows.lg },
              ]}
            >
              <Ionicons name="location" size={22} color={colors.onPrimary} />
            </View>
            <View style={[styles.crosshairDot, { backgroundColor: colors.primary }]} />
          </View>

          {/* Üst bilgi ve kapatma çubuğu */}
          <View
            style={{
              position: "absolute",
              top: insets.top + spacing.sm,
              left: spacing.md,
              right: spacing.md,
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              padding: spacing.sm + 2,
              borderRadius: radius.lg,
              backgroundColor: colors.background,
              borderWidth: highContrast ? 2 : 1,
              borderColor: highContrast ? colors.border : colors.divider,
              ...shadows.md,
            }}
          >
            <AppPressable
              onPress={() => setOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Konum seçiminden vazgeç"
              style={({ pressed }) => ({
                width: minTouchSize,
                height: minTouchSize,
                borderRadius: radius.pill,
                backgroundColor: colors.surface,
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Ionicons name="close" size={22} color={colors.text} importantForAccessibility="no" />
            </AppPressable>
            <View style={{ flex: 1 }}>
              <AppText variant="label">Haritayı kaydırın veya dokunun</AppText>
              <AppText variant="caption" muted>
                {`${center.latitude.toFixed(6)}, ${center.longitude.toFixed(6)}`}
              </AppText>
            </View>
            <AppPressable
              onPress={() => setMapType((m) => (m === "hybrid" ? "standard" : "hybrid"))}
              accessibilityRole="switch"
              accessibilityState={{ checked: mapType === "hybrid" }}
              accessibilityLabel="Uydu görünümü"
              style={({ pressed }) => ({
                width: minTouchSize,
                height: minTouchSize,
                borderRadius: radius.pill,
                backgroundColor: mapType === "hybrid" ? colors.primary : colors.surface,
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Ionicons
                name={mapType === "hybrid" ? "layers" : "layers-outline"}
                size={20}
                color={mapType === "hybrid" ? colors.onPrimary : colors.text}
                importantForAccessibility="no"
              />
            </AppPressable>
          </View>

          {/* Alt onay düğmesi */}
          <View
            style={{
              position: "absolute",
              left: spacing.md,
              right: spacing.md,
              bottom: insets.bottom + spacing.md,
            }}
          >
            <AppButton label="Bu konumu seç" icon="checkmark-circle" onPress={confirm} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  crosshairWrap: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 26,
  },
  crosshairPin: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  crosshairDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 4,
  },
});
