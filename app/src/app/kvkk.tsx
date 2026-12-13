import { Stack } from "expo-router";
import { ScrollView } from "react-native";

import { AppText } from "@/components/AppText";
import { SurfaceCard, useSafeBottomPadding } from "@/components/SurfaceCard";
import { privacySections } from "@/lib/info";
import { useTheme } from "@/theme/ThemeProvider";

// KVKK aydınlatma metni; başlıklar ekran okuyucuda bölüm bölüm gezilebilir
export default function KvkkScreen() {
  const { colors, spacing } = useTheme();
  const bottomPad = useSafeBottomPadding(spacing.xl);
  return (
    <ScrollView
      style={{ backgroundColor: colors.surface }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: bottomPad }}
    >
      <Stack.Screen options={{ title: "KVKK aydınlatma metni" }} />
      {privacySections.map((section) => (
        <SurfaceCard key={section.title}>
          <AppText variant="heading">{section.title}</AppText>
          <AppText>{section.body}</AppText>
        </SurfaceCard>
      ))}
    </ScrollView>
  );
}
