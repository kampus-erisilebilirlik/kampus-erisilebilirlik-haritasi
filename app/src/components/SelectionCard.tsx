import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Image } from "expo-image";
import { Link } from "expo-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, ScrollView, View } from "react-native";

import { useLocation } from "@/hooks/useLocation";
import { formatDistance, formatNumber } from "@/lib/format";
import { distanceMeters } from "@/lib/geo";
import { pointTypeIcon } from "@/lib/icons";
import { photoUrl } from "@/lib/photos";
import { facilitySummary, pointSubtitle } from "@/lib/points";
import type { Building, Point } from "@/lib/schemas";
import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppButton } from "./AppButton";
import { AppPressable } from "./AppPressable";
import { AppText } from "./AppText";
import { FavoriteButton } from "./FavoriteButton";
import { BuildingRouteLink, RouteLink } from "./RouteLink";
import { ScoreBadge } from "./ScoreBadge";
import { StatusBadge } from "./StatusBadge";

export type SelectionTarget = { kind: "building"; building: Building } | { kind: "point"; point: Point };

type Props = {
  target: SelectionTarget;
  onClose: () => void;
  // Varsayılan "<ad> seçildi" yerine ekran okuyucuya okunacak metin
  announcement?: string;
  // Özetin altına eklenen içerik ve eylemler
  children?: ReactNode;
};

// Haritada seçilen bina veya noktanın alt çekmece (bottom sheet) kartı (sürükleme gerektirmez, WCAG 2.5.1 uyumlu)
export function SelectionCard({ target, onClose, announcement, children }: Props) {
  const { colors, spacing, radius, shadows, highContrast } = useTheme();
  const title = target.kind === "building" ? target.building.name : target.point.name;
  const targetId = target.kind === "building" ? target.building.id : target.point.id;
  const [slideAnim] = useState(() => new Animated.Value(24));
  const [fadeAnim] = useState(() => new Animated.Value(0.9));

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(announcement ?? `${title} seçildi`);
  }, [title, announcement]);

  useEffect(() => {
    let cancelled = false;
    slideAnim.setValue(24);
    fadeAnim.setValue(0.9);
    void AccessibilityInfo.isReduceMotionEnabled?.()
      .then((reduceMotion) => {
        if (cancelled) return;
        if (reduceMotion) {
          slideAnim.setValue(0);
          fadeAnim.setValue(1);
          return;
        }
        Animated.parallel([
          Animated.timing(slideAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
          Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
        ]).start();
      })
      .catch(() => {
        slideAnim.setValue(0);
        fadeAnim.setValue(1);
      });
    return () => {
      cancelled = true;
    };
  }, [targetId, slideAnim, fadeAnim]);

  return (
    <Animated.View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        // Büyük yazıda veya yatay ekranda kart haritayı aşmaz, içerik kayar (WCAG 1.4.4, 1.4.10)
        maxHeight: "68%",
        paddingHorizontal: spacing.md,
        paddingTop: spacing.sm,
        paddingBottom: spacing.md,
        gap: spacing.sm,
        borderTopWidth: highContrast ? 2 : 1,
        borderLeftWidth: highContrast ? 2 : 0,
        borderRightWidth: highContrast ? 2 : 0,
        borderColor: highContrast ? colors.border : colors.divider,
        borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl,
        backgroundColor: colors.background,
        ...shadows.lg,
        opacity: fadeAnim,
        transform: [{ translateY: slideAnim }],
      }}
    >
      {/* Görsel çekmece tutamağı */}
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

      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: radius.md,
            backgroundColor: colors.primarySoft,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 4,
          }}
        >
          <MaterialCommunityIcons
            name={target.kind === "point" ? pointTypeIcon[target.point.type] : "office-building"}
            size={22}
            color={colors.primary}
            importantForAccessibility="no"
          />
        </View>
        <AppText variant="heading" style={{ flex: 1 }}>
          {title}
        </AppText>
        <FavoriteButton kind={target.kind} id={targetId} name={title} />
        <AppPressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Kartı kapat"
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

      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm }}>
        {target.kind === "building" ? (
          <BuildingSummary building={target.building} />
        ) : (
          <PointSummary point={target.point} />
        )}
        {children}
      </ScrollView>
    </Animated.View>
  );
}

function BuildingSummary({ building }: { building: Building }) {
  const { colors, spacing, radius } = useTheme();
  const points = useDataStore((s) => s.points);
  const { last } = useLocation();
  const distanceM = useMemo(
    () => (last ? distanceMeters(last.position, { latitude: building.lat, longitude: building.lng }) : null),
    [last, building.lat, building.lng],
  );
  const facilities = useMemo(
    () => facilitySummary(points.filter((p) => p.building_id === building.id)),
    [points, building.id],
  );
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, flexWrap: "wrap" }}>
        <ScoreBadge score={building.score} />
        {distanceM !== null && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: spacing.sm,
              paddingVertical: 4,
              borderRadius: radius.pill,
              backgroundColor: colors.primarySoft,
            }}
          >
            <Ionicons name="walk-outline" size={14} color={colors.primary} importantForAccessibility="no" />
            <AppText variant="caption" style={{ color: colors.primary, fontWeight: "700" }}>
              {formatDistance(distanceM, true)}
            </AppText>
          </View>
        )}
      </View>
      {building.summary !== "" && <AppText numberOfLines={3}>{building.summary}</AppText>}
      <AppText variant="caption" muted>
        {facilities || "Bu binada kayıtlı erişilebilirlik noktası yok."}
      </AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2, paddingTop: 4 }}>
        <BuildingRouteLink building={building} style={{ flexGrow: 1, flexBasis: 150 }} />
        <Link href={{ pathname: "/bina/[slug]", params: { slug: building.slug } }} asChild>
          <AppButton
            label="Bina özeti"
            variant="tonal"
            icon="business-outline"
            style={{ flexGrow: 1, flexBasis: 130 }}
          />
        </Link>
      </View>
    </>
  );
}

function PointSummary({ point }: { point: Point }) {
  const { colors, spacing, radius } = useTheme();
  const buildingName = useDataStore((s) => s.buildings.find((b) => b.id === point.building_id)?.name);
  const { last } = useLocation();
  const distanceM = useMemo(
    () => (last ? distanceMeters(last.position, { latitude: point.lat, longitude: point.lng }) : null),
    [last, point.lat, point.lng],
  );
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
        {point.photo_path && (
          <Image
            source={photoUrl(point.photo_path)}
            contentFit="cover"
            importantForAccessibility="no"
            style={{
              width: 68,
              height: 68,
              borderRadius: radius.md,
              backgroundColor: colors.surface,
            }}
          />
        )}
        <View style={{ flex: 1, gap: spacing.xs }}>
          <AppText variant="caption" muted>
            {pointSubtitle(point, buildingName)}
          </AppText>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, flexWrap: "wrap" }}>
            <StatusBadge status={point.status} />
            {distanceM !== null && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 4,
                  borderRadius: radius.pill,
                  backgroundColor: colors.primarySoft,
                }}
              >
                <Ionicons name="walk-outline" size={14} color={colors.primary} importantForAccessibility="no" />
                <AppText variant="caption" style={{ color: colors.primary, fontWeight: "700" }}>
                  {formatDistance(distanceM, true)}
                </AppText>
              </View>
            )}
            {point.type === "ramp" && point.ramp_slope_pct !== null && (
              <View
                style={{
                  paddingHorizontal: spacing.sm + 2,
                  paddingVertical: 4,
                  borderRadius: radius.pill,
                  backgroundColor:
                    point.ts9111_compliant === false ? colors.statusSoft.broken : colors.surface,
                }}
              >
                <AppText
                  style={{
                    fontSize: 13,
                    lineHeight: 18,
                    fontWeight: "600",
                    color: point.ts9111_compliant === false ? colors.status.broken : colors.text,
                  }}
                >
                  {`Eğim: %${formatNumber(point.ramp_slope_pct)}`}
                </AppText>
              </View>
            )}
          </View>
        </View>
      </View>
      {point.verbal_directions !== "" && (
        <AppText numberOfLines={2} muted style={{ fontSize: 14, lineHeight: 20 }}>
          {point.verbal_directions}
        </AppText>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2, paddingTop: 4 }}>
        <RouteLink point={point} style={{ flexGrow: 1, flexBasis: 150 }} />
        <Link href={{ pathname: "/nokta/[id]", params: { id: point.id } }} asChild>
          <AppButton
            label="Detayı aç"
            variant="tonal"
            icon="information-circle-outline"
            style={{ flexGrow: 1, flexBasis: 130 }}
          />
        </Link>
      </View>
    </>
  );
}
