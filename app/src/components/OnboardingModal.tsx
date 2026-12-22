import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useState } from "react";
import { AccessibilityInfo, Modal, View } from "react-native";

import { onboardingStepMessage } from "@/lib/a11y";
import { useSettingsStore, type AccessibilityProfile } from "@/store/settings";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppButton } from "./AppButton";
import { AppPressable } from "./AppPressable";
import { AppText } from "./AppText";

const PROFILES: {
  id: AccessibilityProfile;
  title: string;
  desc: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
}[] = [
  {
    id: "standard",
    title: "Standart görünüm",
    desc: "Dengeli harita, canlı basamaksız rota ve sesli yönlendirme.",
    icon: "compass-outline",
  },
  {
    id: "wheelchair",
    title: "Tekerlekli sandalye",
    desc: "Basamaksız yol ağı açık, rampa eğimleri ve girişler öncelikli.",
    icon: "wheelchair-accessibility",
  },
  {
    id: "low_vision",
    title: "Az gören / Görme engelli",
    desc: "Yüksek kontrast tema, sesli adım yönlendirmesi ve kılavuz iz odağı.",
    icon: "eye-outline",
  },
];

const STEP_TITLES = ["Kampüs Erişilebilirlik Haritası", "Uygulama İçi Canlı Rota", "Kullanım profilinizi seçin"] as const;

// İlk açılışta bir kez gösterilen 3 adımlık karşılama ve profil seçimi
export function OnboardingModal() {
  const { colors, spacing, radius, shadows, highContrast } = useTheme();
  const onboardingDone = useSettingsStore((s) => s.onboardingDone);
  const setOnboardingDone = useSettingsStore((s) => s.setOnboardingDone);
  const profile = useSettingsStore((s) => s.profile);
  const applyProfile = useSettingsStore((s) => s.applyProfile);

  const [step, setStep] = useState(0);

  if (onboardingDone) return null;

  const finish = () => setOnboardingDone(true);

  // Adım değişince odak "Devam"da kalır; yeni adımın başlığı ekran okuyucuya duyurulur
  const goTo = (next: number) => {
    setStep(next);
    AccessibilityInfo.announceForAccessibility(onboardingStepMessage(next + 1, STEP_TITLES.length, STEP_TITLES[next]!));
  };

  return (
    <Modal visible animationType="fade" transparent statusBarTranslucent onRequestClose={finish}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.55)",
          justifyContent: "center",
          padding: spacing.md,
        }}
      >
        <View
          style={{
            borderRadius: radius.xl,
            padding: spacing.lg,
            gap: spacing.md,
            backgroundColor: colors.background,
            borderWidth: highContrast ? 2 : 1,
            borderColor: highContrast ? colors.border : colors.divider,
            ...shadows.lg,
          }}
        >
          {/* Üst adım göstergesi ve Atla */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View
              accessible
              accessibilityLabel={`Adım ${step + 1} / ${STEP_TITLES.length}`}
              style={{ flexDirection: "row", gap: 6 }}
            >
              {[0, 1, 2].map((idx) => (
                <View
                  key={idx}
                  style={{
                    width: step === idx ? 22 : 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: step === idx ? colors.primary : colors.divider,
                  }}
                />
              ))}
            </View>
            <AppPressable
              onPress={finish}
              accessibilityRole="button"
              accessibilityLabel="Rehberi atla"
              style={{
                minHeight: minTouchSize,
                minWidth: minTouchSize,
                paddingHorizontal: spacing.xs,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AppText variant="label" muted>
                Atla
              </AppText>
            </AppPressable>
          </View>

          {step === 0 && (
            <View style={{ alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm }}>
              <View
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: radius.pill,
                  backgroundColor: colors.primarySoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="map" size={34} color={colors.primary} importantForAccessibility="no" />
              </View>
              <AppText variant="title" style={{ textAlign: "center" }}>
                {STEP_TITLES[0]}
              </AppText>
              <AppText muted style={{ textAlign: "center" }}>
                Selçuk Üniversitesi Alaeddin Keykubat Kampüsü&apos;ndeki binaların rampa, asansör, engelli tuvaleti ve
                otopark durumlarını haritada ve listede anında görün.
              </AppText>
            </View>
          )}

          {step === 1 && (
            <View style={{ alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm }}>
              <View
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: radius.pill,
                  backgroundColor: colors.primarySoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="navigate" size={34} color={colors.primary} importantForAccessibility="no" />
              </View>
              <AppText variant="title" style={{ textAlign: "center" }}>
                {STEP_TITLES[1]}
              </AppText>
              <AppText muted style={{ textAlign: "center" }}>
                Başka uygulamaya çıkmadan basamaksız rotanızı canlı GPS, Türkçe sesli yönlendirme ve adım adım takip
                ekranıyla güvenle tamamlayın.
              </AppText>
            </View>
          )}

          {step === 2 && (
            <View style={{ gap: spacing.sm }}>
              <AppText variant="title">{STEP_TITLES[2]}</AppText>
              <AppText variant="caption" muted>
                İstediğiniz zaman Bilgi sekmesinden değiştirebilirsiniz.
              </AppText>
              <View accessibilityRole="radiogroup" accessibilityLabel="Kullanım profili" style={{ gap: spacing.xs + 2 }}>
                {PROFILES.map((item) => {
                  const selected = profile === item.id;
                  return (
                    <AppPressable
                      key={item.id}
                      onPress={() => applyProfile(item.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      accessibilityLabel={item.title}
                      style={({ pressed }) => ({
                        minHeight: minTouchSize,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: spacing.sm + 2,
                        padding: spacing.sm + 4,
                        borderRadius: radius.md,
                        borderWidth: selected ? 2 : 1,
                        borderColor: selected ? colors.primary : colors.divider,
                        backgroundColor: selected ? colors.primarySoft : colors.surface,
                        opacity: pressed ? 0.8 : 1,
                      })}
                    >
                      <MaterialCommunityIcons
                        name={item.icon}
                        size={24}
                        color={selected ? colors.primary : colors.textMuted}
                        importantForAccessibility="no"
                      />
                      <View style={{ flex: 1 }}>
                        <AppText variant="label" style={{ color: selected ? colors.primary : colors.text }}>
                          {item.title}
                        </AppText>
                        <AppText variant="caption" muted>
                          {item.desc}
                        </AppText>
                      </View>
                      <Ionicons
                        name={selected ? "checkmark-circle" : "ellipse-outline"}
                        size={20}
                        color={selected ? colors.primary : colors.textMuted}
                        importantForAccessibility="no"
                      />
                    </AppPressable>
                  );
                })}
              </View>
            </View>
          )}

          <View style={{ flexDirection: "row", gap: spacing.sm, paddingTop: spacing.xs }}>
            {step > 0 && (
              <AppButton label="Geri" variant="secondary" style={{ flex: 1 }} onPress={() => goTo(step - 1)} />
            )}
            {step < 2 ? (
              <AppButton label="Devam" icon="arrow-forward" style={{ flex: 2 }} onPress={() => goTo(step + 1)} />
            ) : (
              <AppButton label="Başla" icon="checkmark" style={{ flex: 2 }} onPress={finish} />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
