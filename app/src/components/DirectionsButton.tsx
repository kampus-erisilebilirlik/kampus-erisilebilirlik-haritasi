import type { StyleProp, ViewStyle } from "react-native";

import { openDirections } from "@/lib/directions";
import { AppButton } from "./AppButton";

type Props = {
  lat: number;
  lng: number;
  label?: string;
  variant?: "primary" | "secondary" | "tonal" | "ghost";
  size?: "md" | "sm";
  style?: StyleProp<ViewStyle>;
};

// Etiket uygulamadan çıkılacağını söyler (#17)
export function DirectionsButton({
  lat,
  lng,
  label = "Google Haritalar'da yol tarifi al",
  variant = "secondary",
  size = "md",
  style,
}: Props) {
  return (
    <AppButton
      label={label}
      icon="open-outline"
      variant={variant}
      size={size}
      style={style}
      accessibilityLabel="Google Haritalar'da yol tarifi al (uygulama dışına çıkar)"
      accessibilityHint="Yürüyüş yol tarifini Google Haritalar'da açar"
      onPress={() => void openDirections(lat, lng)}
    />
  );
}
