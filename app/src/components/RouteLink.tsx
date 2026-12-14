import { Link } from "expo-router";
import type { StyleProp, ViewStyle } from "react-native";

import type { Building, Point } from "@/lib/schemas";
import { AppButton } from "./AppButton";

// Nokta detayı ve harita kartından basamaksız rota ekranına (#25)
export function RouteLink({ point, style }: { point: Point; style?: StyleProp<ViewStyle> }) {
  return (
    <Link href={{ pathname: "/rota/[pointId]", params: { pointId: point.id } }} asChild>
      <AppButton
        label="Basamaksız rota"
        icon="navigate-outline"
        style={style}
        accessibilityHint="Kayıtlı basamaksız yollar üzerinden rotayı ve adımları gösterir"
      />
    </Link>
  );
}

// Bina özet kartı ve bina detay sayfasından doğrudan binaya basamaksız rota ekranına
export function BuildingRouteLink({ building, style }: { building: Building; style?: StyleProp<ViewStyle> }) {
  return (
    <Link href={{ pathname: "/rota/bina/[slug]", params: { slug: building.slug } }} asChild>
      <AppButton
        label="Basamaksız rota"
        icon="navigate-outline"
        style={style}
        accessibilityLabel={`${building.name} için basamaksız rota`}
        accessibilityHint="Bu binanın girişine kayıtlı basamaksız yollar üzerinden rotayı gösterir"
      />
    </Link>
  );
}
