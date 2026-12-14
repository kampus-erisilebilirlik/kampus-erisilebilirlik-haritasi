import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { AppText } from "@/components/AppText";
import { envResult } from "@/lib/env";
import { getSupabase } from "@/lib/supabase";
import { useDataStore } from "@/store/data";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";

// QR/deep link ile doğrudan bina veya nokta açılırsa geri tuşu sekmelere döner
export const unstable_settings = { anchor: "(tabs)" };

function EnvError({ message }: { message: string }) {
  const { colors, spacing } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, padding: spacing.lg, gap: spacing.md }}>
      <AppText variant="title">Yapılandırma hatası</AppText>
      <AppText>{message}</AppText>
    </SafeAreaView>
  );
}

function useInitialSync() {
  useEffect(() => {
    // Önbellek yüklenmeden çekilen veri, geç gelen önbellek tarafından ezilmesin
    const start = () => {
      void useDataStore.getState().load();
      getSupabase()
        .rpc("log_app_open")
        .then(
          () => undefined,
          () => undefined,
        );
    };
    if (useDataStore.persist.hasHydrated()) {
      start();
      return;
    }
    return useDataStore.persist.onFinishHydration(start);
  }, []);
}

function AppStack() {
  const { colors, isDark } = useTheme();
  useInitialSync();
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: "700", fontSize: 18 },
          headerShadowVisible: false,
          // iOS geri düğmesi yoksa rota grubunun adını ("(tabs)") yazar ve VoiceOver onu okur
          headerBackTitle: "Geri",
          contentStyle: { backgroundColor: colors.surface },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="nokta/[id]" options={{ title: "Nokta detayı" }} />
        <Stack.Screen name="bina/[slug]" options={{ title: "Bina özeti" }} />
        <Stack.Screen name="rota/[pointId]" options={{ title: "Basamaksız rota" }} />
        <Stack.Screen name="rota/bina/[slug]" options={{ title: "Basamaksız rota" }} />
        <Stack.Screen name="bildir/[pointId]" options={{ title: "Sorun bildir" }} />
        <Stack.Screen name="kvkk" options={{ title: "KVKK aydınlatma metni" }} />
        <Stack.Screen name="olcum" options={{ title: "Eğim ölçer" }} />
        <Stack.Screen name="admin/giris" options={{ title: "Yönetici girişi" }} />
        <Stack.Screen name="admin/index" options={{ title: "Yönetici" }} />
        <Stack.Screen name="admin/nokta" options={{ title: "Nokta" }} />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>{envResult.ok ? <AppStack /> : <EnvError message={envResult.message} />}</ThemeProvider>
    </SafeAreaProvider>
  );
}
