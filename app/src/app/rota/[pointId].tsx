import { useLocalSearchParams } from "expo-router";
import { ScrollView } from "react-native";

import { AppText } from "@/components/AppText";
import { RouteView } from "@/components/RouteView";
import { SurfaceCard, useSafeBottomPadding } from "@/components/SurfaceCard";
import { SyncStatus } from "@/components/SyncStatus";
import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";

// Noktaya basamaksız rota (#25)
export default function RouteScreen() {
  const { colors, spacing } = useTheme();
  const bottomPad = useSafeBottomPadding(spacing.xl);
  const { pointId } = useLocalSearchParams<{ pointId: string }>();
  const point = useDataStore((s) => s.points.find((p) => p.id === pointId));
  const status = useDataStore((s) => s.status);

  if (!point) {
    return (
      <ScrollView
        style={{ backgroundColor: colors.surface }}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: bottomPad }}
      >
        <SyncStatus />
        {status !== "loading" && status !== "idle" && (
          <SurfaceCard>
            <AppText>Nokta bulunamadı. Silinmiş olabilir.</AppText>
          </SurfaceCard>
        )}
      </ScrollView>
    );
  }

  return <RouteView target={{ kind: "point", point }} />;
}
