import Ionicons from "@expo/vector-icons/Ionicons";
import { AccessibilityInfo } from "react-native";

import { useFavoritesStore } from "@/store/favorites";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppPressable } from "./AppPressable";

type Props = {
  kind: "building" | "point";
  id: string;
  name: string;
};

// Bina veya noktayı yerel favorilere ekler/çıkarır; durum hem simge doluluğuyla hem etiketle verilir
export function FavoriteButton({ kind, id, name }: Props) {
  const { colors, radius, highContrast } = useTheme();
  const isFavorite = useFavoritesStore((s) =>
    kind === "building" ? s.buildingIds.includes(id) : s.pointIds.includes(id),
  );
  const toggleBuilding = useFavoritesStore((s) => s.toggleBuilding);
  const togglePoint = useFavoritesStore((s) => s.togglePoint);

  const handlePress = () => {
    if (kind === "building") toggleBuilding(id);
    else togglePoint(id);
    AccessibilityInfo.announceForAccessibility(
      isFavorite ? `${name} favorilerden çıkarıldı` : `${name} favorilere eklendi`,
    );
  };

  return (
    <AppPressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityState={{ selected: isFavorite }}
      accessibilityLabel={isFavorite ? `${name}: Favorilerden çıkar` : `${name}: Favorilere ekle`}
      style={({ pressed }) => ({
        width: minTouchSize,
        height: minTouchSize,
        borderRadius: radius.pill,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: isFavorite ? colors.primarySoft : "transparent",
        borderWidth: isFavorite && highContrast ? 1.5 : 0,
        borderColor: colors.primary,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Ionicons
        name={isFavorite ? "star" : "star-outline"}
        size={22}
        color={isFavorite ? colors.primary : colors.textMuted}
        importantForAccessibility="no"
      />
    </AppPressable>
  );
}
