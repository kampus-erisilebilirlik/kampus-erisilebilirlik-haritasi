import Ionicons from "@expo/vector-icons/Ionicons";
import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, ScrollView, View } from "react-native";

import { AppButton } from "@/components/AppButton";
import { AppPressable } from "@/components/AppPressable";
import { AppText } from "@/components/AppText";
import { InfoRow } from "@/components/InfoRow";
import { SearchBar } from "@/components/SearchBar";
import { StatusBadge } from "@/components/StatusBadge";
import { SurfaceCard, useSafeBottomPadding } from "@/components/SurfaceCard";
import {
  approveReport,
  fetchPendingReports,
  fetchUsageStats,
  STATS_DAYS,
  type AdminStats,
  rejectReport,
  signOutAdmin,
  updatePointStatus,
  useAdminStore,
  type DailyOpenRow,
  type PendingReport,
  type QrVisitRow,
} from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { pointStatusLabel } from "@/lib/labels";
import { pointSubtitle, sortPoints } from "@/lib/points";
import { pointStatusSchema, type Point, type PointStatus } from "@/lib/schemas";
import { matchesPoint } from "@/lib/search";
import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";

type AdminTab = "reports" | "points" | "usage";

const dateTimeFormatter = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeStyle: "short" });

// Yönetici paneli (#5): Bildirimler, Noktalar ve Kullanım sekmeleri
export default function AdminPanelScreen() {
  const { colors, spacing, radius, highContrast } = useTheme();
  const bottomPad = useSafeBottomPadding(spacing.xl);
  const router = useRouter();
  const isAdmin = useAdminStore((s) => s.isAdmin);
  const refreshSession = useAdminStore((s) => s.refreshSession);
  const buildings = useDataStore((s) => s.buildings);
  const points = useDataStore((s) => s.points);

  const [authReady, setAuthReady] = useState(false);
  const [tab, setTab] = useState<AdminTab>("reports");
  const [reports, setReports] = useState<PendingReport[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [opens, setOpens] = useState<DailyOpenRow[]>([]);
  const [qrVisits, setQrVisits] = useState<QrVisitRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pointQuery, setPointQuery] = useState("");

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pending, usage] = await Promise.all([fetchPendingReports(), fetchUsageStats()]);
      setReports(pending);
      setStats(usage.stats);
      setOpens(usage.opens);
      setQrVisits(usage.qrVisits);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Yönetici verileri yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void refreshSession().then((ok) => {
      if (!active) return;
      if (!ok) {
        router.replace("/admin/giris");
        return;
      }
      setAuthReady(true);
      void loadAdminData();
    });
    return () => {
      active = false;
    };
    // Yalnızca ekran açılışında yetki ve başlangıç verisi yüklenir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const buildingNames = useMemo(() => new Map(buildings.map((b) => [b.id, b.name])), [buildings]);
  const buildingBySlug = useMemo(() => new Map(buildings.map((b) => [b.slug, b.name])), [buildings]);
  const pointById = useMemo(() => new Map(points.map((p) => [p.id, p])), [points]);

  const filteredPoints = useMemo(() => {
    const sorted = sortPoints(points);
    if (!pointQuery.trim()) return sorted;
    return sorted.filter((p) =>
      matchesPoint(p, p.building_id ? buildingNames.get(p.building_id) : undefined, pointQuery),
    );
  }, [points, pointQuery, buildingNames]);

  const handleSignOut = async () => {
    await signOutAdmin();
    AccessibilityInfo.announceForAccessibility("Yönetici oturumu kapatıldı");
    router.replace("/");
  };

  const handleApprove = async (report: PendingReport) => {
    setBusyId(report.id);
    setError(null);
    try {
      await approveReport(report);
      setReports((prev) => prev.filter((r) => r.id !== report.id));
      setConfirmingId(null);
      AccessibilityInfo.announceForAccessibility("Bildirim onaylandı ve nokta durumu güncellendi");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Onaylama başarısız oldu.";
      setError(msg);
      AccessibilityInfo.announceForAccessibility(msg);
      if (msg.startsWith("Bu bildirim zaten işlenmiş")) {
        setReports((prev) => prev.filter((r) => r.id !== report.id));
        setConfirmingId(null);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (report: PendingReport) => {
    setBusyId(report.id);
    setError(null);
    try {
      await rejectReport(report.id);
      setReports((prev) => prev.filter((r) => r.id !== report.id));
      setConfirmingId(null);
      AccessibilityInfo.announceForAccessibility("Bildirim reddedildi, nokta durumu değiştirilmedi");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Reddetme başarısız oldu.";
      setError(msg);
      AccessibilityInfo.announceForAccessibility(msg);
      if (msg.startsWith("Bu bildirim zaten işlenmiş")) {
        setReports((prev) => prev.filter((r) => r.id !== report.id));
        setConfirmingId(null);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleManualStatus = async (point: Point, nextStatus: PointStatus) => {
    if (point.status === nextStatus) return;
    setBusyId(point.id);
    setError(null);
    try {
      await updatePointStatus(point.id, nextStatus);
      AccessibilityInfo.announceForAccessibility(
        `${point.name} durumu ${pointStatusLabel[nextStatus]} olarak güncellendi`,
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Durum güncellenemedi.";
      setError(msg);
      AccessibilityInfo.announceForAccessibility(msg);
    } finally {
      setBusyId(null);
    }
  };

  if (!authReady && !isAdmin) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, padding: spacing.md }}>
        <Stack.Screen options={{ title: "Yönetici" }} />
        <AppText muted>Yetki kontrol ediliyor…</AppText>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.surface }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: bottomPad }}
    >
      <Stack.Screen
        options={{
          title: "Yönetici",
          headerRight: () => (
            <AppPressable
              onPress={() => void handleSignOut()}
              accessibilityRole="button"
              accessibilityLabel="Yönetici oturumundan çıkış yap"
              style={{
                minWidth: minTouchSize,
                minHeight: minTouchSize,
                paddingHorizontal: spacing.sm,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AppText variant="label" style={{ color: colors.primary }}>
                Çıkış
              </AppText>
            </AppPressable>
          ),
        }}
      />

      {/* %200 yazıda yan yana sığmazsa alt alta dizilir (tasarım rehberi #5) */}
      <View
        accessibilityRole="tablist"
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: spacing.xs + 2,
        }}
      >
        {(
          [
            { key: "reports", label: `Bildirimler (${reports.length})` },
            { key: "points", label: "Noktalar" },
            { key: "usage", label: "Kullanım" },
          ] as const
        ).map((item) => {
          const selected = tab === item.key;
          return (
            <AppPressable
              key={item.key}
              onPress={() => setTab(item.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={item.label}
              style={({ pressed }) => ({
                flexGrow: 1,
                minWidth: 100,
                minHeight: minTouchSize,
                paddingHorizontal: spacing.sm + 4,
                borderRadius: radius.md,
                borderWidth: highContrast ? 2 : 1.5,
                borderColor: selected ? colors.primary : colors.border,
                backgroundColor: selected ? colors.primary : colors.background,
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <AppText variant="label" style={{ color: selected ? colors.onPrimary : colors.text }}>
                {item.label}
              </AppText>
            </AppPressable>
          );
        })}
      </View>

      {error && (
        <SurfaceCard>
          <AppText variant="label" style={{ color: colors.status.broken }}>
            {error}
          </AppText>
          <AppButton label="Yenile" icon="refresh-outline" variant="secondary" onPress={() => void loadAdminData()} />
        </SurfaceCard>
      )}

      {tab === "reports" && (
        <View style={{ gap: spacing.md }}>
          {loading ? (
            <SurfaceCard>
              <AppText muted>Bekleyen bildirimler yükleniyor…</AppText>
            </SurfaceCard>
          ) : reports.length === 0 ? (
            <SurfaceCard>
              <AppText variant="heading">Bekleyen bildirim yok</AppText>
              <AppText muted>Kullanıcılardan gelen yeni sorun bildirimleri burada listelenir.</AppText>
              <AppButton
                label="Yenile"
                icon="refresh-outline"
                variant="secondary"
                onPress={() => void loadAdminData()}
              />
            </SurfaceCard>
          ) : (
            reports.map((report) => {
              const point = pointById.get(report.point_id);
              const buildingName = point?.building_id ? buildingNames.get(point.building_id) : undefined;
              const pointTitle = point?.name ?? "Silinmiş nokta";
              const confirming = confirmingId === report.id;
              const isBusy = busyId === report.id;
              const reportedColor = colors.status[report.reported_status];

              return (
                <SurfaceCard key={report.id}>
                  <AppText variant="heading">{pointTitle}</AppText>
                  {point && (
                    <AppText variant="label" muted style={{ fontWeight: "400" }}>
                      {pointSubtitle(point, buildingName)}
                    </AppText>
                  )}

                  <View
                    accessible
                    accessibilityLabel={`Bildirilen durum: ${pointStatusLabel[report.reported_status]}`}
                    style={{
                      alignSelf: "flex-start",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      paddingHorizontal: spacing.sm + 2,
                      paddingVertical: 4,
                      borderRadius: radius.sm,
                      borderWidth: 1.5,
                      borderColor: reportedColor,
                    }}
                  >
                    <Ionicons
                      name={
                        report.reported_status === "working"
                          ? "checkmark-circle"
                          : report.reported_status === "broken"
                            ? "close-circle"
                            : "help-circle"
                      }
                      size={16}
                      color={reportedColor}
                      importantForAccessibility="no"
                    />
                    <AppText variant="label" style={{ color: reportedColor }}>
                      {`Bildirilen: ${pointStatusLabel[report.reported_status]}`}
                    </AppText>
                  </View>

                  {report.description.trim() !== "" && <AppText>{`"${report.description.trim()}"`}</AppText>}

                  <AppText variant="label" muted style={{ fontWeight: "400" }}>
                    {dateTimeFormatter.format(new Date(report.created_at))}
                  </AppText>

                  {report.recent_count > 1 && (
                    <AppText variant="label">
                      {`Bu noktaya son 7 günde ${report.recent_count} bildirim geldi`}
                    </AppText>
                  )}

                  {confirming ? (
                    <View
                      style={{
                        gap: spacing.sm,
                        padding: spacing.sm + 4,
                        borderRadius: radius.md,
                        borderWidth: 1.5,
                        borderColor: colors.border,
                        backgroundColor: colors.surface,
                      }}
                    >
                      <AppText style={{ fontWeight: "600" }}>
                        {`Onaylarsanız "${pointTitle}" noktasının durumu "${pointStatusLabel[report.reported_status]}" olur ve uygulamada görünür.`}
                      </AppText>
                      <AppText variant="label" muted style={{ fontWeight: "400" }}>
                        Onaylanmayan bildirim nokta durumunu değiştirmez.
                      </AppText>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                        <AppButton
                          label={isBusy ? "Onaylanıyor…" : "Evet, onayla"}
                          disabled={isBusy}
                          onPress={() => void handleApprove(report)}
                          style={{ flexGrow: 1, flexBasis: 140 }}
                        />
                        <AppButton
                          label="Vazgeç"
                          variant="secondary"
                          disabled={isBusy}
                          onPress={() => setConfirmingId(null)}
                          style={{ flexGrow: 1, flexBasis: 120 }}
                        />
                      </View>
                    </View>
                  ) : (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingTop: 2 }}>
                      <AppButton
                        label="Onayla"
                        disabled={isBusy}
                        accessibilityLabel={`${pointTitle} bildirimini onayla`}
                        onPress={() => setConfirmingId(report.id)}
                        style={{ flexGrow: 1, flexBasis: 136 }}
                      />
                      <AppButton
                        label={isBusy ? "Reddediliyor…" : "Reddet"}
                        variant="secondary"
                        disabled={isBusy}
                        accessibilityLabel={`${pointTitle} bildirimini reddet`}
                        onPress={() => void handleReject(report)}
                        style={{ flexGrow: 1, flexBasis: 136 }}
                      />
                    </View>
                  )}
                </SurfaceCard>
              );
            })
          )}
        </View>
      )}

      {tab === "points" && (
        <View style={{ gap: spacing.sm }}>
          <AppButton
            label="Yeni nokta ekle"
            icon="add-circle-outline"
            onPress={() => router.push("/admin/nokta")}
          />
          <SearchBar
            value={pointQuery}
            onChangeText={setPointQuery}
            placeholder="Düzenlenecek noktayı ara…"
            accessibilityLabel="Nokta ara"
          />
          {filteredPoints.map((point) => {
            const buildingName = point.building_id ? buildingNames.get(point.building_id) : undefined;
            const isBusy = busyId === point.id;
            return (
              <SurfaceCard key={point.id}>
                <AppText variant="heading">{point.name}</AppText>
                <AppText variant="label" muted style={{ fontWeight: "400" }}>
                  {pointSubtitle(point, buildingName)}
                </AppText>
                <StatusBadge status={point.status} />
                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel={`${point.name} durumu`}
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2, paddingTop: 4 }}
                >
                  {pointStatusSchema.options.map((st) => {
                    const checked = point.status === st;
                    return (
                      <AppPressable
                        key={st}
                        disabled={isBusy}
                        onPress={() => void handleManualStatus(point, st)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked, disabled: isBusy }}
                        accessibilityLabel={pointStatusLabel[st]}
                        style={({ pressed }) => ({
                          minHeight: minTouchSize - 4,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          paddingHorizontal: 12,
                          borderRadius: radius.pill,
                          borderWidth: 1.5,
                          borderColor: checked ? colors.primary : colors.border,
                          backgroundColor: checked ? colors.primary : colors.surface,
                          opacity: isBusy ? 0.55 : pressed ? 0.8 : 1,
                        })}
                      >
                        {checked && (
                          <Ionicons name="checkmark" size={16} color={colors.onPrimary} importantForAccessibility="no" />
                        )}
                        <AppText variant="label" style={{ color: checked ? colors.onPrimary : colors.text }}>
                          {pointStatusLabel[st]}
                        </AppText>
                      </AppPressable>
                    );
                  })}
                </View>
                <AppButton
                  label="Düzenle"
                  icon="create-outline"
                  variant="secondary"
                  size="sm"
                  accessibilityLabel={`${point.name} noktasını düzenle`}
                  onPress={() => router.push({ pathname: "/admin/nokta", params: { id: point.id } })}
                />
              </SurfaceCard>
            );
          })}
        </View>
      )}

      {tab === "usage" && (
        <View style={{ gap: spacing.md }}>
          <SurfaceCard>
            <AppText variant="heading">{`Son ${STATS_DAYS} gün`}</AppText>
            {stats === null ? (
              <AppText muted>Özet alınamadı.</AppText>
            ) : (
              <View>
                <InfoRow label="Uygulama açılışı" value={`${stats.opens}`} />
                <InfoRow label="Bekleyen bildirim" value={`${stats.pending}`} />
                <InfoRow label="Onaylanan bildirim" value={`${stats.approved}`} />
                <InfoRow label="Reddedilen bildirim" value={`${stats.rejected}`} last />
              </View>
            )}
          </SurfaceCard>

          <SurfaceCard>
            <AppText variant="heading">Günlük uygulama açılışları</AppText>
            <AppText variant="label" muted style={{ fontWeight: "400" }}>
              Anonim sayaçtır; cihaz veya kullanıcı bilgisi tutulmaz.
            </AppText>
            {opens.length === 0 ? (
              <AppText muted>Henüz açılış kaydı yok.</AppText>
            ) : (
              <View>
                {opens.map((row, idx) => (
                  <InfoRow
                    key={row.day}
                    label={formatDate(row.day)}
                    value={`${row.count} açılış`}
                    last={idx === opens.length - 1}
                  />
                ))}
              </View>
            )}
          </SurfaceCard>

          <SurfaceCard>
            <AppText variant="heading">QR etiket ziyaretleri</AppText>
            {qrVisits.length === 0 ? (
              <AppText muted>Henüz QR ziyaret kaydı yok.</AppText>
            ) : (
              <View>
                {qrVisits.map((row, idx) => (
                  <InfoRow
                    key={`${row.day}-${row.slug}`}
                    label={`${buildingBySlug.get(row.slug) ?? row.slug} (${formatDate(row.day)})`}
                    value={`${row.count} ziyaret`}
                    last={idx === qrVisits.length - 1}
                  />
                ))}
              </View>
            )}
          </SurfaceCard>
        </View>
      )}
    </ScrollView>
  );
}
