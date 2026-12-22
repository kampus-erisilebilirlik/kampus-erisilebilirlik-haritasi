import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Modal, Pressable, ScrollView, View } from "react-native";

import { accessScoreIcon, pointTypeIcon } from "@/lib/icons";
import { accessScoreLabel, accessScoreRule, pointTypeLabel } from "@/lib/labels";
import { accessScoreSchema, pointTypeSchema } from "@/lib/schemas";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppButton } from "./AppButton";
import { AppPressable } from "./AppPressable";
import { AppText } from "./AppText";

type Props = {
  visible: boolean;
  onClose: () => void;
};

// Haritadaki renk, şekil ve çizgilerin ne anlama geldiğini açıklayan erişilebilir rehber penceresi
export function MapLegendModal({ visible, onClose }: Props) {
  const { colors, spacing, radius, highContrast } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.5)",
          justifyContent: "center",
          padding: spacing.md,
        }}
      >
        <Pressable
          onPress={onClose}
          importantForAccessibility="no"
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        />
        <View
          accessibilityViewIsModal
          style={{
            maxHeight: "85%",
            borderRadius: radius.lg,
            borderWidth: highContrast ? 2 : 1,
            borderColor: highContrast ? colors.border : colors.divider,
            backgroundColor: colors.background,
            padding: spacing.md,
            gap: spacing.sm,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <AppText variant="title" style={{ flex: 1 }}>
              Harita rehberi
            </AppText>
            <AppPressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Rehberi kapat"
              style={{ width: minTouchSize, height: minTouchSize, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="close" size={24} color={colors.text} importantForAccessibility="no" />
            </AppPressable>
          </View>

          <ScrollView contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.xs }}>
            <View style={{ gap: spacing.xs + 2 }}>
              <AppText variant="heading">Bina işaretleri (kare)</AppText>
              {accessScoreSchema.options.map((score) => (
                <View key={score} style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
                  <View
                    importantForAccessibility="no-hide-descendants"
                    accessibilityElementsHidden
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 8,
                      borderWidth: 2.5,
                      borderColor: colors.score[score],
                      backgroundColor: colors.surface,
                      alignItems: "center",
                      justifyContent: "center",
                      marginTop: 2,
                    }}
                  >
                    <Ionicons name={accessScoreIcon[score]} size={18} color={colors.score[score]} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText variant="label">{accessScoreLabel[score]}</AppText>
                    <AppText variant="label" muted style={{ fontWeight: "400", fontSize: 13 }}>
                      {accessScoreRule[score]}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>

            <View style={{ gap: spacing.xs + 2, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm }}>
              <AppText variant="heading">Erişilebilirlik noktaları (daire)</AppText>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                {pointTypeSchema.options.map((type) => (
                  <View
                    key={type}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: spacing.xs,
                      paddingHorizontal: spacing.sm + 2,
                      paddingVertical: 6,
                      borderRadius: radius.pill,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.divider,
                    }}
                  >
                    <MaterialCommunityIcons
                      name={pointTypeIcon[type]}
                      size={18}
                      color={colors.primary}
                      importantForAccessibility="no"
                    />
                    <AppText variant="label">{pointTypeLabel[type]}</AppText>
                  </View>
                ))}
              </View>
              <AppText variant="label" muted style={{ fontWeight: "400" }}>
                Yeşil çerçeve çalışan noktayı, kırmızı çerçeve ve çarpı işareti arızalı noktayı gösterir.
              </AppText>
            </View>

            <View style={{ gap: spacing.xs, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm }}>
              <AppText variant="heading">Basamaksız güzergâh çizgileri</AppText>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <View
                  importantForAccessibility="no"
                  style={{ width: 34, height: 5, borderRadius: 3, backgroundColor: colors.primary }}
                />
                <AppText variant="label" muted style={{ flex: 1, fontWeight: "400" }}>
                  Basamaksız yürünebilir olarak kaydedilen yaya yollarını gösterir.
                </AppText>
              </View>
            </View>
          </ScrollView>

          <AppButton label="Anladım" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
