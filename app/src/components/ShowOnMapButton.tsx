import { useRouter } from "expo-router";
import type { StyleProp, ViewStyle } from "react-native";

import type { MapSelection } from "@/lib/campus";
import { useMapFocusStore } from "@/store/mapFocus";
import { AppButton } from "./AppButton";

type Props = {
  target: MapSelection;
  name: string;
  label?: string;
  variant?: "primary" | "secondary" | "tonal" | "ghost";
  size?: "md" | "sm";
  style?: StyleProp<ViewStyle>;
};

// Detay veya liste ekranından tek dokunuşla Harita sekmesine geçip ilgili bina/noktayı odaklar
export function ShowOnMapButton({
  target,
  name,
  label = "Kampüs haritasında göster",
  variant = "tonal",
  size = "md",
  style,
}: Props) {
  const router = useRouter();
  const requestFocus = useMapFocusStore((s) => s.requestFocus);

  return (
    <AppButton
      label={label}
      icon="map-outline"
      variant={variant}
      size={size}
      style={style}
      accessibilityLabel={`${name}: Kampüs haritasında göster`}
      accessibilityHint="Harita sekmesini açar ve bu konuma odaklanır"
      onPress={() => {
        requestFocus(target);
        if ("navigate" in router && typeof router.navigate === "function") {
          router.navigate("/");
        } else {
          router.replace("/");
        }
      }}
    />
  );
}
