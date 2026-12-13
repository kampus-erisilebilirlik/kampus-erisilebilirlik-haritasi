import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { AccessibilityInfo, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from "react-native";

import { AppButton } from "@/components/AppButton";
import { AppPressable } from "@/components/AppPressable";
import { AppText } from "@/components/AppText";
import { SurfaceCard, useSafeBottomPadding } from "@/components/SurfaceCard";
import { signInAdmin, useAdminStore } from "@/lib/admin";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";

// Gizli yönetici giriş ekranı (#5): Bilgi sekmesinde sürüm satırına 5 dokunuşla açılır
export default function AdminLoginScreen() {
  const { colors, spacing, radius, highContrast } = useTheme();
  const bottomPad = useSafeBottomPadding(spacing.xl);
  const router = useRouter();
  const refreshSession = useAdminStore((s) => s.refreshSession);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void refreshSession().then((ok) => {
      if (active && ok) router.replace("/admin");
    });
    return () => {
      active = false;
    };
    // Yalnızca ekran açılışında oturum kontrol edilir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async () => {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    const res = await signInAdmin(email, password);
    setSubmitting(false);
    if (res.ok) {
      AccessibilityInfo.announceForAccessibility("Yönetici girişi başarılı");
      router.replace("/admin");
      return;
    }
    setError(res.message);
    AccessibilityInfo.announceForAccessibility(res.message);
  };

  const inputBoxStyle = {
    minHeight: minTouchSize,
    borderWidth: highContrast ? 2 : 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontSize: 16,
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.surface }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Stack.Screen options={{ title: "Yönetici girişi" }} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: bottomPad }}
      >
        <SurfaceCard>
          <AppText>Yalnızca Engelli Öğrenci Birimi yetkilileri içindir.</AppText>

          <View style={{ gap: spacing.xs }}>
            <AppText variant="label" style={{ color: colors.textMuted }}>
              E-posta
            </AppText>
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              accessibilityLabel="E-posta"
              placeholder="ornek@selcuk.edu.tr"
              placeholderTextColor={colors.textMuted}
              style={inputBoxStyle}
            />
          </View>

          <View style={{ gap: spacing.xs }}>
            <AppText variant="label" style={{ color: colors.textMuted }}>
              Şifre
            </AppText>
            <View
              style={{
                minHeight: minTouchSize,
                flexDirection: "row",
                alignItems: "center",
                borderWidth: highContrast ? 2 : 1.5,
                borderColor: colors.border,
                borderRadius: radius.md,
                backgroundColor: colors.background,
                paddingLeft: spacing.md,
                paddingRight: spacing.xs,
              }}
            >
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Şifre"
                placeholder="••••••••"
                placeholderTextColor={colors.textMuted}
                onSubmitEditing={() => void handleSubmit()}
                style={{ flex: 1, minHeight: minTouchSize - 4, color: colors.text, fontSize: 16 }}
              />
              <AppPressable
                onPress={() => setShowPassword((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                style={{
                  minWidth: minTouchSize,
                  minHeight: minTouchSize - 4,
                  paddingHorizontal: spacing.sm,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AppText variant="label" style={{ color: colors.primary }}>
                  {showPassword ? "Gizle" : "Göster"}
                </AppText>
              </AppPressable>
            </View>
          </View>

          {error && (
            <View
              accessibilityLiveRegion="assertive"
              style={{
                padding: spacing.sm + 4,
                borderRadius: radius.md,
                borderWidth: 1.5,
                borderColor: colors.status.broken,
                backgroundColor: colors.surface,
              }}
            >
              <AppText variant="label" style={{ color: colors.status.broken }}>
                {error}
              </AppText>
            </View>
          )}

          <AppButton
            label={submitting ? "Giriş yapılıyor…" : "Giriş yap"}
            disabled={submitting}
            accessibilityState={{ disabled: submitting, busy: submitting }}
            onPress={() => void handleSubmit()}
          />
        </SurfaceCard>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
