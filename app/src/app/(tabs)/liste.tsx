import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Link } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, FlatList, ScrollView, SectionList, View } from "react-native";

import { AppButton } from "@/components/AppButton";
import { AppPressable } from "@/components/AppPressable";
import { AppText } from "@/components/AppText";
import { FavoriteButton } from "@/components/FavoriteButton";
import { FilterBar } from "@/components/FilterBar";
import { nearestProblemMessage } from "@/components/NearestPanel";
import { PointRow } from "@/components/PointRow";
import { BuildingRouteLink } from "@/components/RouteLink";
import { ScoreBadge } from "@/components/ScoreBadge";
import { SearchBar } from "@/components/SearchBar";
import { ShowOnMapButton } from "@/components/ShowOnMapButton";
import { SurfaceCard } from "@/components/SurfaceCard";
import { SyncStatus } from "@/components/SyncStatus";
import { useLocation, useLocationStore } from "@/hooks/useLocation";
import { formatDistance } from "@/lib/format";
import { distanceMeters, nearest } from "@/lib/geo";
import { facilitySummary, groupByBuilding, sortPoints, type BuildingSection } from "@/lib/points";
import type { AccessScore, Building, Point } from "@/lib/schemas";
import { matchesBuilding } from "@/lib/search";
import { useDataStore } from "@/store/data";
import { useFavoritesStore } from "@/store/favorites";
import { isFilterActive, useFilteredPoints, useFilterStore } from "@/store/filters";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";

const DISTANCE_KEY = "mesafe";
const DENIED_TEXT = "Konum izni verilmediği için liste bina adına göre sıralı.";
const collator = new Intl.Collator("tr-TR");

type ListMode = "points" | "buildings" | "favorites";

// Haritayı kullanamayanlar ve kampüsü hızlı taramak isteyenler için Noktalar / Binalar / Favoriler görünümü
export default function ListScreen() {
  const { colors, spacing, radius, shadows, highContrast } = useTheme();
  const buildings = useDataStore((s) => s.buildings);
  const allPoints = useDataStore((s) => s.points);
  const points = useFilteredPoints();
  const types = useFilterStore((s) => s.types);
  const onlyWorking = useFilterStore((s) => s.onlyWorking);
  const query = useFilterStore((s) => s.query);
  const onlyFavorites = useFilterStore((s) => s.onlyFavorites);
  const setQuery = useFilterStore((s) => s.setQuery);
  const clear = useFilterStore((s) => s.clear);
  const favBuildingIds = useFavoritesStore((s) => s.buildingIds);
  const favPointIds = useFavoritesStore((s) => s.pointIds);
  const status = useDataStore((s) => s.status);
  const load = useDataStore((s) => s.load);
  const { permission, locating, last, checkPermission, locate } = useLocation();

  const [mode, setMode] = useState<ListMode>("points");
  const [scoreFilter, setScoreFilter] = useState<AccessScore | "all">("all");
  const [byName, setByName] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [showUnmeasured, setShowUnmeasured] = useState(false);

  const active = isFilterActive({ types, onlyWorking, query, onlyFavorites });
  const favCount = favBuildingIds.length + favPointIds.length;

  // Her basışta yeni konum alınır: kullanıcı yürüdükten sonra liste eski konuma göre kalmasın.
  // Alınamazsa eski konumla sıralamak yerine bina adına dönülür ve nedeni söylenir
  const sortByLocation = async () => {
    setByName(false);
    setUnavailable(false);
    const fix = await locate();
    if (fix.ok) return;
    setByName(true);
    setUnavailable(fix.reason === "unavailable");
    AccessibilityInfo.announceForAccessibility(
      fix.reason === "unavailable" ? nearestProblemMessage("unavailable") : DENIED_TEXT,
    );
  };

  // İzin önceden verildiyse açılışta bir kez sormadan konum alır; açılışta izin istenmez.
  useEffect(() => {
    void checkPermission().then((current) => {
      if (current === "granted" && !useLocationStore.getState().last) void locate();
    });
  }, [checkPermission, locate]);

  // Konum varsa yakından uzağa tek liste, yoksa bina adına göre bölümler
  const distances = useMemo(
    () => (last && !byName ? nearest(last.position, points, points.length) : null),
    [last, byName, points],
  );

  // Ölçülmüş / noktası olan binalar üstte açık gösterilir; hiç noktası olmayan ölçülmemiş binalar altta daraltılır
  const { sections, unmeasuredBuildings } = useMemo(() => {
    if (distances) {
      return {
        sections: distances.length > 0 ? [{ key: DISTANCE_KEY, building: null, data: distances }] : [],
        unmeasuredBuildings: [] as Building[],
      };
    }
    const all = groupByBuilding(buildings, points);
    if (active) {
      return {
        sections: all.filter(
          (s) => s.data.length > 0 || (Boolean(query.trim()) && s.building && matchesBuilding(s.building, query)),
        ),
        unmeasuredBuildings: [] as Building[],
      };
    }
    const primary: BuildingSection[] = [];
    const unmeasured: Building[] = [];
    for (const sec of all) {
      if (sec.data.length > 0 || (sec.building && sec.building.score !== "unknown")) {
        primary.push(sec);
      } else if (sec.building) {
        unmeasured.push(sec.building);
      }
    }
    return { sections: primary, unmeasuredBuildings: unmeasured };
  }, [distances, buildings, points, active, query]);

  const distanceOf = useMemo(() => new Map(distances?.map((p) => [p.id, p.distance])), [distances]);

  // Binalar görünümü için filtrelenmiş ve sıralanmış bina listesi
  const filteredBuildings = useMemo(() => {
    const matched = buildings.filter((b) => {
      if (!matchesBuilding(b, query)) {
        // Binadaki herhangi bir nokta aramayla eşleşiyorsa binayı da tut
        const hasPointMatch = points.some((p) => p.building_id === b.id);
        if (!hasPointMatch) return false;
      }
      if (scoreFilter !== "all" && b.score !== scoreFilter) return false;
      return true;
    });

    if (last && !byName) {
      return [...matched].sort(
        (a, b) =>
          distanceMeters(last.position, { latitude: a.lat, longitude: a.lng }) -
          distanceMeters(last.position, { latitude: b.lat, longitude: b.lng }),
      );
    }
    return [...matched].sort((a, b) => {
      const aMeasured = a.score !== "unknown" ? 0 : 1;
      const bMeasured = b.score !== "unknown" ? 0 : 1;
      return aMeasured - bMeasured || collator.compare(a.name, b.name);
    });
  }, [buildings, points, query, scoreFilter, last, byName]);

  const modeSwitcher = (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 4,
        padding: 4,
        borderRadius: radius.lg,
        borderWidth: highContrast ? 1.5 : 1,
        borderColor: highContrast ? colors.border : colors.divider,
        backgroundColor: colors.background,
        ...shadows.sm,
      }}
    >
      {(
        [
          { key: "points", label: "Noktalar", icon: "location-outline" },
          { key: "buildings", label: `Binalar (${buildings.length})`, icon: "business-outline" },
          { key: "favorites", label: favCount > 0 ? `Favoriler (${favCount})` : "Favoriler", icon: "star-outline" },
        ] as const
      ).map((tab) => {
        const selected = mode === tab.key;
        return (
          <AppPressable
            key={tab.key}
            onPress={() => setMode(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={tab.label}
            style={({ pressed }) => ({
              flex: 1,
              minWidth: 96,
              minHeight: minTouchSize - 6,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              paddingHorizontal: spacing.sm,
              borderRadius: radius.md,
              backgroundColor: selected ? colors.primary : "transparent",
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Ionicons
              name={tab.icon}
              size={16}
              color={selected ? colors.onPrimary : colors.textMuted}
              importantForAccessibility="no"
            />
            <AppText
              variant="label"
              style={{ fontSize: 13, color: selected ? colors.onPrimary : colors.text }}
            >
              {tab.label}
            </AppText>
          </AppPressable>
        );
      })}
    </View>
  );

  // Kompakt sıralama şeridi: koca bir kart yerine tek satırda bilgi ve geçiş düğmesi
  const sortBar = (
    <View style={{ gap: spacing.sm, marginBottom: spacing.xs }}>
      {modeSwitcher}
      <View style={{ gap: spacing.xs }}>
        <SyncStatus />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: spacing.sm,
            paddingHorizontal: spacing.xs,
          }}
        >
          <AppText variant="caption" muted style={{ flex: 1, minWidth: 160 }}>
            {distances ? "Konumunuza göre yakından uzağa sıralandı (kuş uçuşu)." : "Bina adına göre sıralandı."}
          </AppText>
          {distances ? (
            <AppButton
              label="Bina adına göre sırala"
              icon="business-outline"
              variant="tonal"
              size="sm"
              onPress={() => setByName(true)}
            />
          ) : (
            <AppButton
              label={locating ? "Konum alınıyor…" : "Konumuma göre sırala"}
              icon="locate-outline"
              variant="tonal"
              size="sm"
              disabled={locating}
              accessibilityState={{ disabled: locating, busy: locating }}
              accessibilityHint="Konumunuz yalnızca telefonda kullanılır, sunucuya gönderilmez"
              onPress={() => void sortByLocation()}
            />
          )}
        </View>
        {permission === "denied" && !distances && (
          <AppText variant="caption" muted style={{ paddingHorizontal: spacing.xs }}>
            {DENIED_TEXT}
          </AppText>
        )}
        {unavailable && !distances && (
          <AppText variant="caption" style={{ paddingHorizontal: spacing.xs, color: colors.status.broken }}>
            {nearestProblemMessage("unavailable")}
          </AppText>
        )}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <FilterBar header={<SearchBar value={query} onChangeText={setQuery} />} />

      {mode === "points" && (
        <SectionList
          sections={sections}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xl }}
          stickySectionHeadersEnabled={false}
          refreshing={status === "loading"}
          onRefresh={() => void load()}
          ListHeaderComponent={sortBar}
          ListEmptyComponent={
            active ? (
              <EmptyStateCard
                icon="filter-outline"
                title="Eşleşen nokta bulunamadı"
                description="Bu filtreye uygun nokta yok."
                action={<AppButton label="Filtreleri temizle" variant="tonal" onPress={clear} />}
              />
            ) : unmeasuredBuildings.length === 0 ? (
              <EmptyStateCard
                icon="location-outline"
                title="Henüz kayıtlı nokta yok"
                description="Saha ölçümleri eklendikçe erişilebilirlik noktaları burada görünecek."
              />
            ) : undefined
          }
          renderSectionHeader={({ section }) =>
            section.key === DISTANCE_KEY ? null : <SectionHeader section={section} />
          }
          renderSectionFooter={({ section }) =>
            section.data.length === 0 ? (
              <AppText variant="caption" muted style={{ paddingHorizontal: spacing.xs }}>
                Bu binada kayıtlı erişilebilirlik noktası yok.
              </AppText>
            ) : null
          }
          renderItem={({ item }) => <PointRow point={item} distance={distanceOf.get(item.id)} />}
          ListFooterComponent={
            unmeasuredBuildings.length > 0 ? (
              <UnmeasuredBuildingsSection
                buildings={unmeasuredBuildings}
                expanded={showUnmeasured}
                onToggle={() => setShowUnmeasured((v) => !v)}
              />
            ) : undefined
          }
        />
      )}

      {mode === "buildings" && (
        <FlatList
          data={filteredBuildings}
          keyExtractor={(b) => b.id}
          refreshing={status === "loading"}
          onRefresh={() => void load()}
          contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xl }}
          ListHeaderComponent={
            <View style={{ gap: spacing.sm, marginBottom: spacing.xs }}>
              {sortBar}
              <CampusStatsBar buildings={buildings} current={scoreFilter} onSelect={setScoreFilter} />
              <ScoreFilterBar current={scoreFilter} onSelect={setScoreFilter} />
            </View>
          }
          ListEmptyComponent={
            <EmptyStateCard
              icon="business-outline"
              title="Bina bulunamadı"
              description="Aramanıza veya puan filtresine uygun bina bulunamadı."
              action={
                <AppButton
                  label="Filtreleri sıfırla"
                  variant="tonal"
                  onPress={() => {
                    setScoreFilter("all");
                    clear();
                  }}
                />
              }
            />
          }
          renderItem={({ item }) => (
            <BuildingCard
              building={item}
              points={allPoints.filter((p) => p.building_id === item.id)}
              distance={
                last && !byName ? distanceMeters(last.position, { latitude: item.lat, longitude: item.lng }) : undefined
              }
            />
          )}
        />
      )}

      {mode === "favorites" && (
        <FavoritesView
          header={modeSwitcher}
          buildings={buildings.filter((b) => favBuildingIds.includes(b.id))}
          points={allPoints.filter((p) => favPointIds.includes(p.id))}
        />
      )}
    </View>
  );
}

function EmptyStateCard({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <SurfaceCard style={{ alignItems: "center", paddingVertical: spacing.lg, gap: spacing.sm }}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: radius.pill,
          backgroundColor: colors.primarySoft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={26} color={colors.primary} importantForAccessibility="no" />
      </View>
      <AppText variant="heading" style={{ textAlign: "center" }}>
        {title}
      </AppText>
      <AppText muted style={{ textAlign: "center" }}>
        {description}
      </AppText>
      {action && <View style={{ paddingTop: spacing.xs, width: "100%" }}>{action}</View>}
    </SurfaceCard>
  );
}

function CampusStatsBar({
  buildings,
  current,
  onSelect,
}: {
  buildings: Building[];
  current: AccessScore | "all";
  onSelect: (value: AccessScore | "all") => void;
}) {
  const { colors, spacing, radius, highContrast } = useTheme();
  const counts = useMemo(
    () => ({
      green: buildings.filter((b) => b.score === "green").length,
      yellow: buildings.filter((b) => b.score === "yellow").length,
      red: buildings.filter((b) => b.score === "red").length,
    }),
    [buildings],
  );
  if (buildings.length === 0) return null;

  const tiles: { score: AccessScore; label: string; count: number; icon: React.ComponentProps<typeof Ionicons>["name"] }[] = [
    { score: "green", label: "Erişilebilir", count: counts.green, icon: "checkmark-circle" },
    { score: "yellow", label: "Kısmen", count: counts.yellow, icon: "alert-circle" },
    { score: "red", label: "Uygun değil", count: counts.red, icon: "close-circle" },
  ];

  return (
    <View style={{ flexDirection: "row", gap: spacing.xs + 2 }}>
      {tiles.map((t) => {
        const active = current === t.score;
        return (
          <AppPressable
            key={t.score}
            onPress={() => onSelect(active ? "all" : t.score)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${t.label}: ${t.count} bina`}
            style={({ pressed }) => ({
              flex: 1,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.sm,
              borderRadius: radius.md,
              backgroundColor: active ? colors.score[t.score] : colors.scoreSoft[t.score],
              borderWidth: active || highContrast ? 1.5 : 0,
              borderColor: colors.score[t.score],
              alignItems: "center",
              gap: 2,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Ionicons
                name={t.icon}
                size={16}
                color={active ? colors.onPrimary : colors.score[t.score]}
                importantForAccessibility="no"
              />
              <AppText variant="heading" style={{ color: active ? colors.onPrimary : colors.score[t.score] }}>
                {String(t.count)}
              </AppText>
            </View>
            <AppText
              variant="caption"
              numberOfLines={1}
              style={{ color: active ? colors.onPrimary : colors.text, fontWeight: "600" }}
            >
              {t.label}
            </AppText>
          </AppPressable>
        );
      })}
    </View>
  );
}

function ScoreFilterBar({
  current,
  onSelect,
}: {
  current: AccessScore | "all";
  onSelect: (value: AccessScore | "all") => void;
}) {
  const { colors, spacing, radius, highContrast } = useTheme();
  const options: { value: AccessScore | "all"; label: string }[] = [
    { value: "all", label: "Tüm binalar" },
    { value: "green", label: "Erişilebilir" },
    { value: "yellow", label: "Kısmen erişilebilir" },
    { value: "red", label: "Erişilebilir değil" },
  ];

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs + 2 }}>
      {options.map((opt) => {
        const selected = current === opt.value;
        return (
          <AppPressable
            key={opt.value}
            onPress={() => onSelect(opt.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={opt.label}
            style={({ pressed }) => ({
              minHeight: minTouchSize - 6,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingHorizontal: 14,
              borderRadius: radius.pill,
              borderWidth: selected ? 0 : highContrast ? 1.5 : 1,
              borderColor: selected ? colors.primary : highContrast ? colors.border : colors.divider,
              backgroundColor: selected ? colors.primary : colors.background,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            {selected && <Ionicons name="checkmark" size={16} color={colors.onPrimary} importantForAccessibility="no" />}
            <AppText variant="label" style={{ fontSize: 13, color: selected ? colors.onPrimary : colors.text }}>
              {opt.label}
            </AppText>
          </AppPressable>
        );
      })}
    </ScrollView>
  );
}

function BuildingCard({
  building,
  points,
  distance,
}: {
  building: Building;
  points: Point[];
  distance?: number;
}) {
  const { colors, spacing, radius } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const sorted = useMemo(() => sortPoints(points), [points]);
  const summaryText = useMemo(() => facilitySummary(sorted), [sorted]);

  return (
    <SurfaceCard style={{ gap: spacing.sm }}>
      {/* Üst bölüm tıklanınca doğrudan bina özeti sayfasına gider */}
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
        <Link href={{ pathname: "/bina/[slug]", params: { slug: building.slug } }} asChild>
          <AppPressable
            accessibilityRole="link"
            accessibilityLabel={`${building.name}: Bina özetini aç`}
            style={({ pressed }) => ({
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm + 2,
              opacity: pressed ? 0.78 : 1,
            })}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: radius.md,
                backgroundColor: colors.scoreSoft[building.score],
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <MaterialCommunityIcons
                name="office-building"
                size={22}
                color={colors.score[building.score]}
                importantForAccessibility="no"
              />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <AppText variant="heading">{building.name}</AppText>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, flexWrap: "wrap" }}>
                <ScoreBadge score={building.score} />
                {distance !== undefined && (
                  <View
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 3,
                      borderRadius: radius.pill,
                      backgroundColor: colors.primarySoft,
                    }}
                  >
                    <AppText variant="caption" style={{ color: colors.primary, fontWeight: "700" }}>
                      {formatDistance(distance, true)}
                    </AppText>
                  </View>
                )}
              </View>
            </View>
          </AppPressable>
        </Link>
        <FavoriteButton kind="building" id={building.id} name={building.name} />
      </View>

      {building.summary !== "" && <AppText numberOfLines={2}>{building.summary}</AppText>}
      <AppText variant="caption" muted>
        {summaryText || "Kayıtlı erişilebilirlik noktası yok."}
      </AppText>

      {sorted.length > 0 && (
        <AppPressable
          onPress={() => setExpanded((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={`${building.name}: Kayıtlı noktaları ${expanded ? "gizle" : "göster"} (${sorted.length})`}
          style={({ pressed }) => ({
            minHeight: minTouchSize - 6,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: spacing.sm + 4,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <AppText variant="label" style={{ fontSize: 13 }}>{`Kayıtlı noktalar (${sorted.length})`}</AppText>
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={18}
            color={colors.textMuted}
            importantForAccessibility="no"
          />
        </AppPressable>
      )}

      {expanded && (
        <View style={{ gap: spacing.xs + 2 }}>
          {sorted.map((p) => (
            <PointRow key={p.id} point={p} />
          ))}
        </View>
      )}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2, paddingTop: 2 }}>
        <BuildingRouteLink building={building} style={{ flexGrow: 1, flexBasis: 144 }} />
        <ShowOnMapButton
          target={{ kind: "building", id: building.id }}
          name={building.name}
          label="Haritada gör"
          variant="tonal"
          size="sm"
          style={{ flexGrow: 1, flexBasis: 124 }}
        />
      </View>
    </SurfaceCard>
  );
}

function FavoritesView({
  header,
  buildings,
  points,
}: {
  header: React.ReactNode;
  buildings: Building[];
  points: Point[];
}) {
  const { spacing } = useTheme();
  const allPoints = useDataStore((s) => s.points);
  const empty = buildings.length === 0 && points.length === 0;

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl }}>
      {header}
      {empty ? (
        <EmptyStateCard
          icon="star-outline"
          title="Henüz favoriniz yok"
          description="Sık kullandığınız binaları veya asansör, rampa ve tuvaletleri yıldız simgesine dokunarak buraya ekleyebilirsiniz. Favorileriniz yalnızca telefonunuzda saklanır."
        />
      ) : (
        <>
          {buildings.length > 0 && (
            <View style={{ gap: spacing.sm }}>
              <AppText variant="heading">{`Favori binalar (${buildings.length})`}</AppText>
              {buildings.map((building) => (
                <BuildingCard
                  key={building.id}
                  building={building}
                  points={allPoints.filter((p) => p.building_id === building.id)}
                />
              ))}
            </View>
          )}
          {points.length > 0 && (
            <View style={{ gap: spacing.sm }}>
              <AppText variant="heading">{`Favori noktalar (${points.length})`}</AppText>
              {points.map((point) => (
                <PointRow key={point.id} point={point} />
              ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

function SectionHeader({ section }: { section: BuildingSection }) {
  const { colors, spacing, radius } = useTheme();
  const { building } = section;
  if (!building) {
    return (
      <View style={{ paddingTop: spacing.md, paddingBottom: spacing.xs }}>
        <AppText variant="heading">Bina dışı noktalar</AppText>
      </View>
    );
  }
  return (
    <View
      style={{
        marginTop: spacing.sm,
        paddingHorizontal: spacing.xs,
        paddingVertical: spacing.xs,
        gap: spacing.xs,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: spacing.sm,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, flex: 1, minWidth: 180 }}>
          <MaterialCommunityIcons
            name="office-building"
            size={20}
            color={colors.primary}
            importantForAccessibility="no"
          />
          <AppText variant="heading" style={{ flex: 1 }}>
            {building.name}
          </AppText>
        </View>
        <Link href={{ pathname: "/bina/[slug]", params: { slug: building.slug } }} asChild>
          <AppPressable
            accessibilityRole="button"
            accessibilityLabel={`${building.name}: Bina sayfasını aç`}
            style={({ pressed }) => ({
              minHeight: minTouchSize - 6,
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: spacing.sm + 4,
              borderRadius: radius.pill,
              backgroundColor: colors.primarySoft,
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <AppText variant="label" style={{ fontSize: 13, color: colors.primary }}>
              Bina sayfası
            </AppText>
            <Ionicons name="chevron-forward" size={15} color={colors.primary} importantForAccessibility="no" />
          </AppPressable>
        </Link>
      </View>
      <ScoreBadge score={building.score} />
    </View>
  );
}

function UnmeasuredBuildingsSection({
  buildings,
  expanded,
  onToggle,
}: {
  buildings: Building[];
  expanded: boolean;
  onToggle: () => void;
}) {
  const { colors, spacing } = useTheme();
  return (
    <SurfaceCard style={{ marginTop: spacing.md, paddingVertical: spacing.xs }}>
      <AppPressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`Henüz ölçülmemiş binalar (${buildings.length})`}
        style={({ pressed }) => ({
          minHeight: minTouchSize,
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <MaterialCommunityIcons
          name="office-building-outline"
          size={22}
          color={colors.textMuted}
          importantForAccessibility="no"
        />
        <View style={{ flex: 1 }}>
          <AppText variant="label" style={{ fontSize: 15 }}>
            {`Henüz ölçülmemiş binalar (${buildings.length})`}
          </AppText>
          <AppText variant="caption" muted>
            Saha ölçümü tamamlandıkça yukarıdaki listeye eklenir
          </AppText>
        </View>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={20}
          color={colors.textMuted}
          importantForAccessibility="no"
        />
      </AppPressable>
      {expanded && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.divider }}>
          {buildings.map((building, index) => (
            <Link key={building.id} href={{ pathname: "/bina/[slug]", params: { slug: building.slug } }} asChild>
              <AppPressable
                accessibilityRole="link"
                accessibilityLabel={`${building.name}, Henüz ölçülmedi`}
                accessibilityHint="Bina sayfasını açar"
                style={({ pressed }) => ({
                  minHeight: minTouchSize,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.sm,
                  paddingVertical: spacing.xs + 2,
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: colors.divider,
                  opacity: pressed ? 0.75 : 1,
                })}
              >
                <AppText style={{ flex: 1, fontSize: 15 }}>{building.name}</AppText>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} importantForAccessibility="no" />
              </AppPressable>
            </Link>
          ))}
        </View>
      )}
    </SurfaceCard>
  );
}
