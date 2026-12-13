import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Link } from "expo-router";
import { Linking, ScrollView, View } from "react-native";

import { LOW_ACCURACY_M } from "@/hooks/useLocation";
import { formatDistance } from "@/lib/format";
import { pointTypeIcon } from "@/lib/icons";
import { pointTypeLabel, pointTypePluralLabel } from "@/lib/labels";
import { nearbyAnnouncement, type Nearby, type NearbyResult } from "@/lib/nearby";
import { pointA11yLabel, pointSubtitle } from "@/lib/points";
import { pointTypeSchema, type PointType } from "@/lib/schemas";
import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppButton } from "./AppButton";
import { AppPressable } from "./AppPressable";
import { AppText } from "./AppText";

export type NearestState =
  | { step: "choose" }
  | { step: "result"; result: NearbyResult; accuracyM: number | null }
  | { step: "problem"; reason: "denied" | "unavailable" };

export function nearestProblemMessage(reason: "denied" | "unavailable"): string {
  return reason === "denied"
    ? "Konum izni verilmedi. En yakın noktayı bulmak için konum gerekir; konumunuz yalnızca telefonda kullanılır, sunucuya gönderilmez."
    : "Konumunuz alınamadı. Telefonun konum hizmetinin açık olduğundan emin olup tekrar deneyin.";
}

type Props = {
  state: NearestState;
  onChoose: (type: PointType) => void;
  onSelect: (point: Nearby) => void;
  onRetry: () => void;
  onClose: () => void;
};

function ResultRow({ point, index, onPress }: { point: Nearby; index: number; onPress: () => void }) {
  const { colors, spacing, radius } = useTheme();
  const buildingName = useDataStore((s) => s.buildings.find((b) => b.id === point.building_id)?.name);
  return (
    <AppPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${index + 1}. ${pointA11yLabel(point, buildingName)}, ${formatDistance(point.distance)}`}
      accessibilityHint="Haritada gösterir"
      style={({ pressed }) => ({
        minHeight: minTouchSize,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.sm + 2,
        borderRadius: radius.md,
        backgroundColor: index === 0 ? colors.primarySoft : colors.surface,
        opacity: pressed ? 0.78 : 1,
      })}
    >
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: index === 0 ? colors.primary : colors.background,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <AppText variant="label" style={{ color: index === 0 ? colors.onPrimary : colors.text, fontSize: 13 }}>
          {String(index + 1)}
        </AppText>
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="label">{point.name}</AppText>
        <AppText variant="caption" muted>
          {pointSubtitle(point, buildingName)}
        </AppText>
      </View>
      <View
        style={{
          paddingHorizontal: spacing.sm,
          paddingVertical: 3,
          borderRadius: radius.pill,
          backgroundColor: colors.background,
        }}
      >
        <AppText variant="label" style={{ color: colors.primary, fontSize: 13 }}>
          {formatDistance(point.distance, true)}
        </AppText>
      </View>
    </AppPressable>
  );
}

// "Bana en yakın" (#17): tür seçimi, en yakın sonuçlar ve konum sorunları (Bottom Sheet görünümü)
export function NearestPanel({ state, onChoose, onSelect, onRetry, onClose }: Props) {
  const { colors, spacing, radius, shadows, highContrast } = useTheme();
  const buildings = useDataStore((s) => s.buildings);
  const close = <AppButton label="Kapat" variant="secondary" onPress={onClose} />;

  let body;
  if (state.step === "choose") {
    body = (
      <>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
          <AppText variant="heading" style={{ flex: 1 }}>
            Hangi türü arıyorsunuz?
          </AppText>
          <AppPressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Vazgeç"
            style={({ pressed }) => ({
              width: minTouchSize - 4,
              height: minTouchSize - 4,
              borderRadius: radius.pill,
              backgroundColor: colors.surface,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Ionicons name="close" size={20} color={colors.text} importantForAccessibility="no" />
          </AppPressable>
        </View>
        <View style={{ gap: spacing.xs + 2 }}>
          {pointTypeSchema.options.map((type) => (
            <AppPressable
              key={type}
              onPress={() => onChoose(type)}
              accessibilityRole="button"
              accessibilityLabel={pointTypeLabel[type]}
              style={({ pressed }) => ({
                minHeight: minTouchSize,
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm + 4,
                paddingHorizontal: spacing.sm + 4,
                paddingVertical: spacing.sm,
                borderRadius: radius.md,
                borderWidth: highContrast ? 1.5 : 0,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: radius.sm,
                  backgroundColor: colors.primarySoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <MaterialCommunityIcons
                  name={pointTypeIcon[type]}
                  size={20}
                  color={colors.primary}
                  importantForAccessibility="no"
                />
              </View>
              <AppText variant="label" style={{ flex: 1, fontSize: 15 }}>
                {pointTypeLabel[type]}
              </AppText>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} importantForAccessibility="no" />
            </AppPressable>
          ))}
        </View>
      </>
    );
  } else if (state.step === "problem") {
    body =
      state.reason === "denied" ? (
        <>
          <AppText>{nearestProblemMessage("denied")}</AppText>
          <AppButton label="Ayarları aç" icon="settings-outline" onPress={() => void Linking.openSettings()} />
          <Link href="/liste" asChild>
            <AppButton label="Listeden bina seçerek devam et" variant="tonal" />
          </Link>
          {close}
        </>
      ) : (
        <>
          <AppText>{nearestProblemMessage("unavailable")}</AppText>
          <AppButton label="Tekrar dene" icon="refresh-outline" onPress={onRetry} />
          {close}
        </>
      );
  } else if (state.result.kind === "found") {
    const { result, accuracyM } = state;
    body = (
      <>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
          <AppText variant="heading" style={{ flex: 1 }}>
            {`En yakın ${pointTypePluralLabel[result.type].toLocaleLowerCase("tr-TR")}`}
          </AppText>
          <AppPressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Kapat"
            style={({ pressed }) => ({
              width: minTouchSize - 4,
              height: minTouchSize - 4,
              borderRadius: radius.pill,
              backgroundColor: colors.surface,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Ionicons name="close" size={20} color={colors.text} importantForAccessibility="no" />
          </AppPressable>
        </View>
        <AppText variant="caption" muted>
          Kuş uçuşu mesafe; arızalı olanlar gösterilmez.
        </AppText>
        {accuracyM !== null && accuracyM > LOW_ACCURACY_M && (
          <AppText variant="label">{`Konum hassasiyeti düşük (yaklaşık ${Math.round(accuracyM)} metre); mesafeler yaklaşıktır.`}</AppText>
        )}
        <View style={{ gap: spacing.xs + 2 }}>
          {result.items.map((point, index) => (
            <ResultRow key={point.id} point={point} index={index} onPress={() => onSelect(point)} />
          ))}
        </View>
      </>
    );
  } else {
    body = (
      <>
        <AppText>{nearbyAnnouncement(state.result, buildings)}</AppText>
        {close}
      </>
    );
  }

  return (
    <ScrollView
      style={{
        maxHeight: 400,
        flexGrow: 0,
        borderTopWidth: highContrast ? 2 : 1,
        borderLeftWidth: highContrast ? 2 : 0,
        borderRightWidth: highContrast ? 2 : 0,
        borderColor: highContrast ? colors.border : colors.divider,
        borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl,
        backgroundColor: colors.background,
        ...shadows.lg,
      }}
      contentContainerStyle={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.md, gap: spacing.sm }}
    >
      <View
        importantForAccessibility="no"
        style={{
          alignSelf: "center",
          width: 38,
          height: 4,
          borderRadius: 2,
          backgroundColor: colors.divider,
          marginBottom: 2,
        }}
      />
      {body}
    </ScrollView>
  );
}
