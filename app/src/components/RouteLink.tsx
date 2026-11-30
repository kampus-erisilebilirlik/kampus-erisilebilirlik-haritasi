import { Link } from "expo-router";

import type { Point } from "@/lib/schemas";
import { AppButton } from "./AppButton";

// Nokta detayı ve harita kartından basamaksız rota ekranına (#25)
export function RouteLink({ point }: { point: Point }) {
  return (
    <Link href={{ pathname: "/rota/[pointId]", params: { pointId: point.id } }} asChild>
      <AppButton
        label="Basamaksız rota"
        accessibilityHint="Kayıtlı basamaksız yollar üzerinden rotayı ve adımları gösterir"
      />
    </Link>
  );
}
