import { Link, Stack, useLocalSearchParams } from "expo-router";
import { ScrollView } from "react-native";

import { AppButton } from "@/components/AppButton";
import { AppText } from "@/components/AppText";
import { RouteView } from "@/components/RouteView";
import { SurfaceCard, useSafeBottomPadding } from "@/components/SurfaceCard";
import { SyncStatus } from "@/components/SyncStatus";
import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";

// Doğrudan binaya basamaksız rota
export default function BuildingRouteScreen() {
  const { colors, spacing } = useTheme();
  const bottomPad = useSafeBottomPadding(spacing.xl);
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const building = useDataStore((s) => s.buildings.find((b) => b.slug === slug));
  const status = useDataStore((s) => s.status);

  if (!building) {
    return (
      <ScrollView
        style={{ backgroundColor: colors.surface }}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: bottomPad }}
      >
        <Stack.Screen options={{ title: "Basamaksız rota" }} />
        <SyncStatus />
        {status !== "loading" && status !== "idle" && (
          <SurfaceCard>
            <AppText>Bina bulunamadı.</AppText>
            <Link href="/" asChild>
              <AppButton label="Haritaya dön" icon="map-outline" />
            </Link>
          </SurfaceCard>
        )}
      </ScrollView>
    );
  }

  return <RouteView target={{ kind: "building", building }} />;
}
