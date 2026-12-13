import Ionicons from "@expo/vector-icons/Ionicons";
import { View } from "react-native";

import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";
import { AppButton } from "./AppButton";
import { AppText } from "./AppText";

const formatter = new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" });

// Bağlantı yokken önbellekteki verinin ne zamana ait olduğunu gösterir
export function SyncStatus() {
  const { colors, spacing, radius, highContrast } = useTheme();
  const status = useDataStore((s) => s.status);
  const lastSyncedAt = useDataStore((s) => s.lastSyncedAt);
  const load = useDataStore((s) => s.load);

  if (status === "ready") return null;
  if (status === "loading" || status === "idle") {
    return (
      <View
        accessibilityLiveRegion="polite"
        style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingVertical: spacing.xs }}
      >
        <Ionicons name="sync-outline" size={18} color={colors.textMuted} importantForAccessibility="no" />
        <AppText variant="label" muted>
          Veriler güncelleniyor…
        </AppText>
      </View>
    );
  }
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radius.md,
        backgroundColor: colors.background,
        borderWidth: highContrast ? 1.5 : 1,
        borderColor: colors.border,
      }}
    >
      <AppText>
        {lastSyncedAt
          ? `Bağlantı kurulamadı. ${formatter.format(new Date(lastSyncedAt))} tarihli kayıtlı veriler gösteriliyor.`
          : "Bağlantı kurulamadı ve kayıtlı veri yok. İnternet bağlantınızı kontrol edin."}
      </AppText>
      <AppButton label="Tekrar dene" icon="refresh-outline" variant="secondary" onPress={() => void load()} />
    </View>
  );
}
