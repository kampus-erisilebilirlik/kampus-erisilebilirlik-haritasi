import Ionicons from "@expo/vector-icons/Ionicons";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppPressable } from "./AppPressable";

type Props = {
  locating: boolean;
  showPaths: boolean;
  hasPaths: boolean;
  isSatellite?: boolean;
  onCenterUser: () => void;
  onFitCampus: () => void;
  onTogglePaths: () => void;
  onToggleSatellite?: () => void;
  onOpenLegend: () => void;
};

// Harita sağ kenarındaki hızlı erişim düğmeleri: Konumum, Tüm kampüs, Uydu, Basamaksız yol katmanı ve Rehber
export function MapControls({
  locating,
  showPaths,
  hasPaths,
  isSatellite = false,
  onCenterUser,
  onFitCampus,
  onTogglePaths,
  onToggleSatellite,
  onOpenLegend,
}: Props) {
  const { colors, spacing, radius, shadows, highContrast } = useTheme();

  const btnStyle = (active = false) => ({
    width: minTouchSize - 2,
    height: minTouchSize - 2,
    borderRadius: radius.pill,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    backgroundColor: active ? colors.primary : colors.background,
    borderWidth: highContrast ? 2 : 1,
    borderColor: active ? colors.primary : highContrast ? colors.border : colors.divider,
    ...shadows.md,
  });

  return (
    <View
      accessibilityRole="toolbar"
      accessibilityLabel="Harita görünüm kontrolleri"
      style={{
        position: "absolute",
        right: spacing.md,
        top: spacing.sm,
        gap: spacing.sm,
      }}
    >
      <AppPressable
        onPress={onCenterUser}
        disabled={locating}
        accessibilityRole="button"
        accessibilityState={{ disabled: locating, busy: locating }}
        accessibilityLabel={locating ? "Konum alınıyor" : "Konumuma odakla"}
        style={({ pressed }) => ({ ...btnStyle(false), opacity: locating ? 0.55 : pressed ? 0.8 : 1 })}
      >
        <Ionicons name="locate" size={21} color={colors.primary} importantForAccessibility="no" />
      </AppPressable>

      <AppPressable
        onPress={onFitCampus}
        accessibilityRole="button"
        accessibilityLabel="Tüm kampüsü ekrana sığdır"
        style={({ pressed }) => ({ ...btnStyle(false), opacity: pressed ? 0.8 : 1 })}
      >
        <Ionicons name="scan-outline" size={20} color={colors.text} importantForAccessibility="no" />
      </AppPressable>

      {onToggleSatellite && (
        <AppPressable
          onPress={onToggleSatellite}
          accessibilityRole="switch"
          accessibilityState={{ checked: isSatellite }}
          accessibilityLabel={isSatellite ? "Standart harita görünümüne geç" : "Uydu harita görünümüne geç"}
          style={({ pressed }) => ({ ...btnStyle(isSatellite), opacity: pressed ? 0.8 : 1 })}
        >
          <Ionicons
            name={isSatellite ? "layers" : "layers-outline"}
            size={20}
            color={isSatellite ? colors.onPrimary : colors.text}
            importantForAccessibility="no"
          />
        </AppPressable>
      )}

      {hasPaths && (
        <AppPressable
          onPress={onTogglePaths}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: showPaths }}
          accessibilityLabel="Basamaksız güzergâh çizgilerini göster"
          style={({ pressed }) => ({ ...btnStyle(showPaths), opacity: pressed ? 0.8 : 1 })}
        >
          <Ionicons
            name="git-network-outline"
            size={20}
            color={showPaths ? colors.onPrimary : colors.text}
            importantForAccessibility="no"
          />
          {showPaths && (
            <View
              importantForAccessibility="no"
              style={{
                position: "absolute",
                top: -2,
                right: -2,
                width: 16,
                height: 16,
                borderRadius: 8,
                backgroundColor: colors.background,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
            </View>
          )}
        </AppPressable>
      )}

      <AppPressable
        onPress={onOpenLegend}
        accessibilityRole="button"
        accessibilityLabel="Harita simge ve renk rehberini aç"
        style={({ pressed }) => ({ ...btnStyle(false), opacity: pressed ? 0.8 : 1 })}
      >
        <Ionicons name="help-circle-outline" size={22} color={colors.text} importantForAccessibility="no" />
      </AppPressable>
    </View>
  );
}
