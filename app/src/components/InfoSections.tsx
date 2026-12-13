import Ionicons from "@expo/vector-icons/Ionicons";
import { Link } from "expo-router";
import type { ComponentProps } from "react";
import { Linking, View } from "react-native";

import { about, repoUrl, rights, unitContact, unitServices } from "@/lib/info";
import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppButton } from "./AppButton";
import { AppPressable } from "./AppPressable";
import { AppText } from "./AppText";
import { SurfaceCard } from "./SurfaceCard";

type IconName = ComponentProps<typeof Ionicons>["name"];

const syncFormatter = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeStyle: "short" });

// Dış bağlantı: telefonu, e-postayı, haritayı veya tarayıcıyı açar; etiket nereye gidildiğini söyler
function ExternalLink({ icon, text, label, url }: { icon: IconName; text: string; label: string; url: string }) {
  const { colors, spacing, radius } = useTheme();
  return (
    <AppPressable
      onPress={() => void Linking.openURL(url)}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        minHeight: minTouchSize,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm + 2,
        paddingHorizontal: spacing.sm + 4,
        paddingVertical: spacing.xs + 2,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Ionicons name={icon} size={20} color={colors.primary} importantForAccessibility="no" />
      <AppText style={{ flex: 1, color: colors.primary, fontWeight: "600" }}>{text}</AppText>
      <Ionicons name="open-outline" size={16} color={colors.textMuted} importantForAccessibility="no" />
    </AppPressable>
  );
}

function BulletList({ items }: { items: string[] }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {items.map((item) => (
        <View key={item} style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
          <View
            importantForAccessibility="no"
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: colors.primary,
              marginTop: 9,
            }}
          />
          <AppText style={{ flex: 1 }}>{item}</AppText>
        </View>
      ))}
    </View>
  );
}

// Bilgi sekmesinin içeriği (#19): birim, hizmetler, haklar, uygulama hakkında ve gizlilik özeti
export function InfoSections() {
  const { colors, spacing } = useTheme();
  const lastSyncedAt = useDataStore((s) => s.lastSyncedAt);
  return (
    <>
      <SurfaceCard>
        <AppText variant="heading">{unitContact.name}</AppText>
        <AppText variant="label" muted style={{ fontWeight: "400" }}>
          {unitContact.address}
        </AppText>
        <View style={{ gap: spacing.xs, paddingTop: spacing.xs }}>
          {unitContact.phones.map((phone) => (
            <ExternalLink
              key={phone}
              icon="call-outline"
              text={phone}
              label={`Ara: ${phone}, telefon veya faks`}
              url={`tel:${phone.replace(/\s/g, "")}`}
            />
          ))}
          <ExternalLink
            icon="mail-outline"
            text={unitContact.email}
            label={`E-posta gönder: ${unitContact.email}`}
            url={`mailto:${unitContact.email}`}
          />
          <ExternalLink
            icon="map-outline"
            text="Haritada göster"
            label="Birimi haritada göster, Google Haritalar açılır"
            url={unitContact.mapsUrl}
          />
          <ExternalLink
            icon="globe-outline"
            text="Birimin web sayfası"
            label="Birimin web sayfası, tarayıcıda açılır"
            url={unitContact.web}
          />
        </View>
      </SurfaceCard>

      <SurfaceCard>
        <AppText variant="heading">Birimin hizmetleri</AppText>
        <BulletList items={unitServices} />
        <AppText variant="label" muted style={{ fontWeight: "400" }}>
          Başvuru ve talep formları birimin web sayfasındadır.
        </AppText>
      </SurfaceCard>

      <SurfaceCard>
        <AppText variant="heading">Haklarınız</AppText>
        {rights.map((right, index) => (
          <View
            key={right.source}
            style={{
              gap: spacing.xs,
              paddingTop: index === 0 ? 0 : spacing.sm,
              borderTopWidth: index === 0 ? 0 : 1,
              borderTopColor: colors.divider,
            }}
          >
            <AppText>{right.text}</AppText>
            {right.url ? (
              <ExternalLink
                icon="document-text-outline"
                text={`Kaynak: ${right.source}`}
                label={`Kaynak: ${right.source}, tarayıcıda açılır`}
                url={right.url}
              />
            ) : (
              <AppText variant="label" muted style={{ fontWeight: "400" }}>
                {`Kaynak: ${right.source}`}
              </AppText>
            )}
          </View>
        ))}
      </SurfaceCard>

      <SurfaceCard>
        <AppText variant="heading">Bu uygulama hakkında</AppText>
        <AppText>{about.project}</AppText>
        <AppText>{`Ekip: ${about.team}`}</AppText>
        <AppText>{`Danışman: ${about.advisor}`}</AppText>
        <AppText>{about.measurements}</AppText>
        <AppText>{about.score}</AppText>
        <AppText variant="label" muted style={{ fontWeight: "400" }}>
          {lastSyncedAt
            ? `Veriler en son ${syncFormatter.format(new Date(lastSyncedAt))} tarihinde güncellendi.`
            : "Veriler henüz indirilmedi."}
        </AppText>
        <ExternalLink
          icon="logo-github"
          text="Kaynak kod: GitHub"
          label="Kaynak kod GitHub'da, tarayıcıda açılır"
          url={repoUrl}
        />
      </SurfaceCard>

      <SurfaceCard>
        <AppText variant="heading">Gizlilik</AppText>
        <AppText>
          Uygulama üyelik istemez ve kişisel veri toplamaz. Konumunuz yalnızca telefonda kullanılır, sunucuya
          gönderilmez. Sorun bildirimleri anonimdir.
        </AppText>
        <Link href="/kvkk" asChild>
          <AppButton label="KVKK aydınlatma metni" icon="shield-checkmark-outline" variant="secondary" />
        </Link>
      </SurfaceCard>
    </>
  );
}
