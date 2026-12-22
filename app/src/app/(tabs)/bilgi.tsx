import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Link } from "expo-router";
import { useEffect } from "react";
import { ScrollView, Switch, View } from "react-native";

import { AppButton } from "@/components/AppButton";
import { AppPressable } from "@/components/AppPressable";
import { AppText } from "@/components/AppText";
import { InfoSections } from "@/components/InfoSections";
import { SurfaceCard } from "@/components/SurfaceCard";
import { VersionFooter } from "@/components/VersionFooter";
import { useAdminStore } from "@/lib/admin";
import { teamToolsEnabled } from "@/lib/featureFlags";
import { useSettingsStore, type AccessibilityProfile, type ThemeMode } from "@/store/settings";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: React.ComponentProps<typeof Ionicons>["name"] }[] = [
  { value: "system", label: "Sistem", icon: "phone-portrait-outline" },
  { value: "light", label: "Açık", icon: "sunny-outline" },
  { value: "dark", label: "Koyu", icon: "moon-outline" },
];

const PROFILE_OPTIONS: {
  value: AccessibilityProfile;
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
}[] = [
  { value: "standard", label: "Standart", icon: "compass-outline" },
  { value: "wheelchair", label: "Tekerlekli sandalye", icon: "wheelchair-accessibility" },
  { value: "low_vision", label: "Az gören", icon: "eye-outline" },
];

// Üstte birim, hizmetler, haklar, uygulama hakkında ve gizlilik; altta görünüm ayarları ve sürüm
export default function InfoScreen() {
  const { colors, spacing, radius, highContrast } = useTheme();
  const themeMode = useSettingsStore((s) => s.themeMode);
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);
  const setHighContrast = useSettingsStore((s) => s.setHighContrast);
  const showPaths = useSettingsStore((s) => s.showPaths);
  const setShowPaths = useSettingsStore((s) => s.setShowPaths);
  const voiceGuidance = useSettingsStore((s) => s.voiceGuidance);
  const setVoiceGuidance = useSettingsStore((s) => s.setVoiceGuidance);
  const profile = useSettingsStore((s) => s.profile);
  const applyProfile = useSettingsStore((s) => s.applyProfile);
  const isAdmin = useAdminStore((s) => s.isAdmin);
  const refreshSession = useAdminStore((s) => s.refreshSession);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  return (
    <ScrollView
      style={{ backgroundColor: colors.surface }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl }}
    >
      <InfoSections />

      <SurfaceCard>
        <AppText variant="heading">Erişilebilirlik ve Görünüm</AppText>
        <AppText variant="caption" muted>
          Yazı boyutunu telefonunuzun Ayarlar → Ekran bölümünden büyütebilirsiniz.
        </AppText>

        {/* Tek dokunuşla erişilebilirlik profili */}
        <View style={{ gap: spacing.xs, paddingTop: spacing.xs }}>
          <AppText variant="label">Kullanım profili</AppText>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Kullanım profili seçimi"
            style={{
              flexDirection: "row",
              gap: 4,
              padding: 4,
              borderRadius: radius.md,
              backgroundColor: colors.surface,
              borderWidth: highContrast ? 1.5 : 1,
              borderColor: highContrast ? colors.border : colors.divider,
            }}
          >
            {PROFILE_OPTIONS.map((opt) => {
              const selected = profile === opt.value;
              return (
                <AppPressable
                  key={opt.value}
                  onPress={() => applyProfile(opt.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={`${opt.label} profili`}
                  style={({ pressed }) => ({
                    flex: 1,
                    minHeight: minTouchSize,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 4,
                    paddingHorizontal: 4,
                    borderRadius: radius.sm,
                    backgroundColor: selected ? colors.primary : "transparent",
                    opacity: pressed ? 0.8 : 1,
                  })}
                >
                  <MaterialCommunityIcons
                    name={opt.icon}
                    size={16}
                    color={selected ? colors.onPrimary : colors.textMuted}
                    importantForAccessibility="no"
                  />
                  <AppText
                    variant="caption"
                    style={{
                      flexShrink: 1,
                      textAlign: "center",
                      fontWeight: "700",
                      color: selected ? colors.onPrimary : colors.text,
                    }}
                  >
                    {opt.label}
                  </AppText>
                </AppPressable>
              );
            })}
          </View>
        </View>

        {/* Tema modu seçici: Sistem / Açık / Koyu */}
        <View style={{ gap: spacing.xs, paddingTop: spacing.xs }}>
          <AppText variant="label" style={{ opacity: highContrast ? 0.6 : 1 }}>
            Tema
          </AppText>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Tema seçimi"
            style={{
              flexDirection: "row",
              gap: 4,
              padding: 4,
              borderRadius: radius.md,
              backgroundColor: colors.surface,
              borderWidth: highContrast ? 1.5 : 1,
              borderColor: highContrast ? colors.border : colors.divider,
              opacity: highContrast ? 0.55 : 1,
            }}
          >
            {THEME_OPTIONS.map((opt) => {
              const selected = !highContrast && themeMode === opt.value;
              return (
                <AppPressable
                  key={opt.value}
                  disabled={highContrast}
                  onPress={() => setThemeMode(opt.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected, disabled: highContrast }}
                  accessibilityLabel={`${opt.label} tema`}
                  style={({ pressed }) => ({
                    flex: 1,
                    minHeight: minTouchSize,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    borderRadius: radius.sm,
                    backgroundColor: selected ? colors.primary : "transparent",
                    opacity: pressed ? 0.8 : 1,
                  })}
                >
                  <Ionicons
                    name={opt.icon}
                    size={16}
                    color={selected ? colors.onPrimary : colors.textMuted}
                    importantForAccessibility="no"
                  />
                  <AppText variant="label" style={{ fontSize: 13, color: selected ? colors.onPrimary : colors.text }}>
                    {opt.label}
                  </AppText>
                </AppPressable>
              );
            })}
          </View>
          {highContrast && (
            <AppText variant="caption" muted>
              Yüksek kontrast açıkken standart tema seçimi devre dışıdır.
            </AppText>
          )}
        </View>

        <View
          style={{
            minHeight: minTouchSize,
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm + 4,
            borderTopWidth: 1,
            borderTopColor: colors.divider,
            paddingTop: spacing.sm,
          }}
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
            <Ionicons name="contrast-outline" size={20} color={colors.primary} importantForAccessibility="no" />
          </View>
          <AppText style={{ flex: 1, fontWeight: "600" }} importantForAccessibility="no" accessibilityElementsHidden>
            Yüksek kontrast
          </AppText>
          <Switch
            value={highContrast}
            onValueChange={setHighContrast}
            accessibilityLabel="Yüksek kontrast"
            trackColor={{ true: colors.primary, false: colors.border }}
          />
        </View>

        <View
          style={{
            minHeight: minTouchSize,
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm + 4,
            borderTopWidth: 1,
            borderTopColor: colors.divider,
            paddingTop: spacing.sm,
          }}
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
            <Ionicons name="git-network-outline" size={20} color={colors.primary} importantForAccessibility="no" />
          </View>
          <AppText style={{ flex: 1, fontWeight: "600" }} importantForAccessibility="no" accessibilityElementsHidden>
            Basamaksız yolları haritada göster
          </AppText>
          <Switch
            value={showPaths}
            onValueChange={setShowPaths}
            accessibilityLabel="Basamaksız yolları haritada göster"
            trackColor={{ true: colors.primary, false: colors.border }}
          />
        </View>

        <View
          style={{
            minHeight: minTouchSize,
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm + 4,
            borderTopWidth: 1,
            borderTopColor: colors.divider,
            paddingTop: spacing.sm,
          }}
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
            <Ionicons name="volume-high-outline" size={20} color={colors.primary} importantForAccessibility="no" />
          </View>
          <AppText style={{ flex: 1, fontWeight: "600" }} importantForAccessibility="no" accessibilityElementsHidden>
            Canlı rotada sesli yönlendirme
          </AppText>
          <Switch
            value={voiceGuidance}
            onValueChange={setVoiceGuidance}
            accessibilityLabel="Canlı rotada sesli yönlendirme"
            trackColor={{ true: colors.primary, false: colors.border }}
          />
        </View>
      </SurfaceCard>

      {isAdmin && (
        <Link href="/admin" asChild>
          <AppButton label="Yönetici paneli" icon="shield-outline" />
        </Link>
      )}

      {(teamToolsEnabled || isAdmin) && (
        <Link href="/olcum" asChild>
          <AppButton label="Eğim ölçer (ekip)" icon="speedometer-outline" variant="tonal" />
        </Link>
      )}
      <VersionFooter />
    </ScrollView>
  );
}
