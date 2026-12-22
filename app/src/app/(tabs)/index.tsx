import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Keyboard, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { AppPressable } from "@/components/AppPressable";
import { AppText } from "@/components/AppText";
import { CampusMap, type CampusMapHandle } from "@/components/CampusMap";
import { FilterBar, resultMessage } from "@/components/FilterBar";
import { MapControls } from "@/components/MapControls";
import { MapLegendModal } from "@/components/MapLegendModal";
import { NearestPanel, nearestProblemMessage, type NearestState } from "@/components/NearestPanel";
import { OnboardingModal } from "@/components/OnboardingModal";
import { SearchBar } from "@/components/SearchBar";
import { SelectionCard, type SelectionTarget } from "@/components/SelectionCard";
import { SyncStatus } from "@/components/SyncStatus";
import { useLocation } from "@/hooks/useLocation";
import { useResultAnnouncement } from "@/hooks/useResultAnnouncement";
import { searchResultMessage } from "@/lib/a11y";
import { toLatLng, type MapSelection } from "@/lib/campus";
import { formatDistance } from "@/lib/format";
import { pointTypeIcon } from "@/lib/icons";
import { accessScoreLabel, pointTypePluralLabel } from "@/lib/labels";
import { findNearby, nearbyAnnouncement, typeName, type Nearby } from "@/lib/nearby";
import { pointSubtitle } from "@/lib/points";
import type { Building, Point, PointType } from "@/lib/schemas";
import { quickSearch, type QuickSearchItem } from "@/lib/search";
import { useDataStore } from "@/store/data";
import { useFavoritesStore } from "@/store/favorites";
import { isFilterActive, useFilteredPoints, useFilterStore } from "@/store/filters";
import { useMapFocusStore } from "@/store/mapFocus";
import { useSettingsStore } from "@/store/settings";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";

function resolve(selection: MapSelection | null, buildings: Building[], points: Point[]): SelectionTarget | null {
  if (selection?.kind === "building") {
    const building = buildings.find((b) => b.id === selection.id);
    return building ? { kind: "building", building } : null;
  }
  if (selection?.kind === "point") {
    const point = points.find((p) => p.id === selection.id);
    return point ? { kind: "point", point } : null;
  }
  return null;
}

export default function MapScreen() {
  const { colors, spacing, radius, shadows, highContrast } = useTheme();
  const insets = useContext(SafeAreaInsetsContext);
  const topInset = insets?.top ?? 0;

  const mapRef = useRef<CampusMapHandle>(null);
  const buildings = useDataStore((s) => s.buildings);
  const allPoints = useDataStore((s) => s.points);
  const pathNodes = useDataStore((s) => s.pathNodes);
  const pathEdges = useDataStore((s) => s.pathEdges);
  const filtered = useFilteredPoints();
  const types = useFilterStore((s) => s.types);
  const onlyWorking = useFilterStore((s) => s.onlyWorking);
  const onlyFavorites = useFilterStore((s) => s.onlyFavorites);
  const query = useFilterStore((s) => s.query);
  const setQuery = useFilterStore((s) => s.setQuery);
  const status = useDataStore((s) => s.status);
  const showPaths = useSettingsStore((s) => s.showPaths);
  const setShowPaths = useSettingsStore((s) => s.setShowPaths);
  const mapType = useSettingsStore((s) => s.mapType);
  const setMapType = useSettingsStore((s) => s.setMapType);
  const recentSearches = useSettingsStore((s) => s.recentSearches);
  const addRecentSearch = useSettingsStore((s) => s.addRecentSearch);
  const clearRecentSearches = useSettingsStore((s) => s.clearRecentSearches);
  const favBuildingIds = useFavoritesStore((s) => s.buildingIds);
  const selection = useMapFocusStore((s) => s.selection);
  const setSelection = useMapFocusStore((s) => s.setSelection);
  const focusNonce = useMapFocusStore((s) => s.focusNonce);
  const { permission, locating, checkPermission, locate } = useLocation();

  const [nearest, setNearest] = useState<NearestState | null>(null);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [lastType, setLastType] = useState<PointType | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const handledNonce = useRef(0);

  useEffect(() => {
    void checkPermission();
  }, [checkPermission]);

  // Detay ya da liste sayfasından "Kampüs haritasında göster" dendiğinde kamerayı ilgili hedefe odaklar
  useEffect(() => {
    if (focusNonce === 0 || handledNonce.current === focusNonce || !selection) return;
    handledNonce.current = focusNonce;
    const entity =
      selection.kind === "building"
        ? buildings.find((b) => b.id === selection.id)
        : allPoints.find((p) => p.id === selection.id);
    if (!entity) return;
    const timer = setTimeout(() => {
      setNearest(null);
      setPanelCollapsed(false);
      mapRef.current?.focus(toLatLng(entity));
    }, 80);
    return () => clearTimeout(timer);
  }, [focusNonce, selection, buildings, allPoints]);

  const found = nearest?.step === "result" && nearest.result.kind === "found" ? nearest.result : null;
  // Arama sonucu veya doğrudan seçilen nokta filtre dışında kalsa da haritada ve kartta gösterilir
  const mapPoints = useMemo(() => {
    const extra: Point[] = [];
    const ids = new Set(filtered.map((p) => p.id));
    if (found) {
      for (const p of found.items) {
        if (!ids.has(p.id)) {
          ids.add(p.id);
          extra.push(p);
        }
      }
    }
    if (selection?.kind === "point" && !ids.has(selection.id)) {
      const chosen = allPoints.find((p) => p.id === selection.id);
      if (chosen) extra.push(chosen);
    }
    return extra.length > 0 ? [...filtered, ...extra] : filtered;
  }, [filtered, found, selection, allPoints]);

  const target = resolve(selection, buildings, mapPoints);
  const nearby: Nearby | undefined =
    target?.kind === "point" ? found?.items.find((p) => p.id === target.point.id) : undefined;
  // Filtrede tek tür seçiliyse "en yakın" doğrudan o türü arar
  const singleType = types.length === 1 ? types[0]! : null;
  const filterActive = isFilterActive({ types, onlyWorking, query, onlyFavorites });

  const suggestions = useMemo(
    () => (query.trim().length > 0 ? quickSearch(buildings, allPoints, query, 5) : []),
    [buildings, allPoints, query],
  );
  const quickBuildings = useMemo(() => {
    const popularSlugs = [
      "teknoloji-fakultesi",
      "teknoloji-fakultesi-b-blok",
      "merkezi-kutuphane",
      "yemekhane",
      "tip-fakultesi-hastanesi",
    ];
    const favs = buildings.filter((b) => favBuildingIds.includes(b.id)).slice(0, 3);
    const favSet = new Set(favs.map((b) => b.id));
    const popular = popularSlugs
      .map((slug) => buildings.find((b) => b.slug === slug))
      .filter((b): b is Building => b !== undefined && !favSet.has(b.id))
      .slice(0, Math.max(0, 5 - favs.length));
    return [...favs, ...popular];
  }, [buildings, favBuildingIds]);
  const showSuggestions = searchFocused && query.trim().length > 0;
  useResultAnnouncement(showSuggestions ? query : "", searchResultMessage(suggestions.length, "Eşleşen bina veya nokta yok"));
  const showQuickAccess = searchFocused && query.trim().length === 0 && (quickBuildings.length > 0 || recentSearches.length > 0);

  async function search(type: PointType) {
    setLastType(type);
    const fix = await locate();
    if (!fix.ok) {
      setSelection(null);
      setPanelCollapsed(false);
      setNearest({ step: "problem", reason: fix.reason });
      AccessibilityInfo.announceForAccessibility(nearestProblemMessage(fix.reason));
      return;
    }
    const result = findNearby(allPoints, type, fix.position);
    setNearest({ step: "result", result, accuracyM: fix.accuracyM });
    if (result.kind === "found") {
      const first = result.items[0]!;
      // Harita üstünde iki kart aynı anda açılmaz: en yakın nokta seçilirken liste üstte dar şeride küçülür
      setPanelCollapsed(true);
      setSelection({ kind: "point", id: first.id });
      mapRef.current?.focus(toLatLng(first));
    } else {
      setPanelCollapsed(false);
      setSelection(null);
      AccessibilityInfo.announceForAccessibility(nearbyAnnouncement(result, buildings));
    }
  }

  async function centerOnUser() {
    const fix = await locate();
    if (!fix.ok) {
      setSelection(null);
      setPanelCollapsed(false);
      setNearest({ step: "problem", reason: fix.reason });
      AccessibilityInfo.announceForAccessibility(nearestProblemMessage(fix.reason));
      return;
    }
    mapRef.current?.focus(fix.position);
    AccessibilityInfo.announceForAccessibility("Harita konumunuza odaklandı");
  }

  function showOnMap(point: Nearby) {
    setPanelCollapsed(true);
    setSelection({ kind: "point", id: point.id });
    mapRef.current?.focus(toLatLng(point));
  }

  function pickSuggestion(item: QuickSearchItem) {
    Keyboard.dismiss();
    setSearchFocused(false);
    setNearest(null);
    setPanelCollapsed(false);
    if (item.kind === "building") {
      addRecentSearch(item.building.name);
      setSelection({ kind: "building", id: item.building.id });
      mapRef.current?.focus(toLatLng(item.building));
    } else {
      addRecentSearch(item.point.name);
      setSelection({ kind: "point", id: item.point.id });
      mapRef.current?.focus(toLatLng(item.point));
    }
  }

  function openNearest() {
    Keyboard.dismiss();
    if (singleType) {
      void search(singleType);
      return;
    }
    setSelection(null);
    setPanelCollapsed(false);
    setNearest({ step: "choose" });
  }

  function handleMapSelect(next: MapSelection | null) {
    Keyboard.dismiss();
    setSearchFocused(false);
    setSelection(next);
    if (next) {
      if (found) setPanelCollapsed(true);
      else setNearest(null);
    }
  }

  // İlk sonuç kartta tam cümleyle, diğerleri mesafesiyle duyurulur
  const announcement =
    nearby && found
      ? nearby.id === found.items[0]?.id
        ? nearbyAnnouncement(found, buildings)
        : `${nearby.name} seçildi, ${formatDistance(nearby.distance)}`
      : undefined;

  const showNearestSheet = nearest !== null && !panelCollapsed;
  const hasCollapsedBar = Boolean(found && panelCollapsed);
  const bottomSheetOpen = showNearestSheet || Boolean(target && !showSuggestions);

  // Yüzen üst arama + filtre bloğunun yaklaşık yüksekliği (harita kontrollerinin çakışmaması için)
  const overlayTopOffset = topInset + spacing.sm + 108 + (hasCollapsedBar ? 56 : 0) + (status !== "ready" ? 36 : 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      {/* Tam ekran harita */}
      <CampusMap
        ref={mapRef}
        buildings={buildings}
        points={mapPoints}
        pathNodes={pathNodes}
        pathEdges={pathEdges}
        showPaths={showPaths}
        mapType={mapType}
        selection={selection}
        onSelect={handleMapSelect}
        showsUserLocation={permission === "granted"}
      />

      {/* Yüzen üst arama + filtre şeridi */}
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          top: topInset + spacing.sm,
          left: 0,
          right: 0,
          zIndex: 20,
          gap: spacing.xs,
        }}
      >
        <FilterBar
          floating
          showCount={false}
          header={
            <SearchBar
              elevated
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                if (text.trim().length > 0) setSearchFocused(true);
              }}
              onFocusChange={setSearchFocused}
            />
          }
        />

        {status !== "ready" && (
          <View
            style={{
              marginHorizontal: spacing.md,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
              borderRadius: radius.pill,
              backgroundColor: colors.background,
              ...shadows.sm,
            }}
          >
            <SyncStatus />
          </View>
        )}

        {/* En yakın arama sonucu aktifken üstte tek satırlık özet çubuğu */}
        {found && panelCollapsed && !showSuggestions && (
          <View
            style={{
              marginHorizontal: spacing.md,
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.xs,
              paddingLeft: spacing.md,
              paddingRight: spacing.xs,
              borderRadius: radius.pill,
              backgroundColor: colors.background,
              borderWidth: highContrast ? 1.5 : 1,
              borderColor: highContrast ? colors.border : colors.divider,
              ...shadows.md,
            }}
          >
            <AppPressable
              onPress={() => {
                setSelection(null);
                setPanelCollapsed(false);
              }}
              accessibilityRole="button"
              accessibilityLabel={`En yakın ${found.items.length} ${pointTypePluralLabel[found.type].toLocaleLowerCase("tr-TR")} listesini göster`}
              style={{
                flex: 1,
                minHeight: minTouchSize,
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.xs,
              }}
            >
              <Ionicons name="list-outline" size={18} color={colors.primary} importantForAccessibility="no" />
              <AppText variant="label" style={{ color: colors.primary, flex: 1 }}>
                {`En yakın ${found.items.length} sonuç · Tümünü gör`}
              </AppText>
            </AppPressable>
            <AppPressable
              onPress={() => {
                setNearest(null);
                setPanelCollapsed(false);
              }}
              accessibilityRole="button"
              accessibilityLabel="Aramayı kapat"
              style={{ width: minTouchSize, height: minTouchSize, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="close" size={20} color={colors.textMuted} importantForAccessibility="no" />
            </AppPressable>
          </View>
        )}

        {/* Arama kutusuna dokununca henüz yazmadan favori, son arama ve popüler bina kısayolları */}
        {showQuickAccess && (
          <View
            style={{
              marginHorizontal: spacing.md,
              padding: spacing.md,
              gap: spacing.sm,
              borderRadius: radius.lg,
              borderWidth: highContrast ? 2 : 1,
              borderColor: highContrast ? colors.border : colors.divider,
              backgroundColor: colors.background,
              ...shadows.lg,
            }}
          >
            {recentSearches.length > 0 && (
              <View style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <AppText variant="caption" muted style={{ fontWeight: "700" }}>
                    Son aramalar
                  </AppText>
                  <AppPressable
                    onPress={clearRecentSearches}
                    accessibilityRole="button"
                    accessibilityLabel="Son aramaları temizle"
                    style={{ minHeight: minTouchSize, minWidth: minTouchSize, alignItems: "center", justifyContent: "center" }}
                  >
                    <AppText variant="caption" style={{ color: colors.primary, fontWeight: "600" }}>
                      Temizle
                    </AppText>
                  </AppPressable>
                </View>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                  {recentSearches.map((term) => (
                    <AppPressable
                      key={term}
                      onPress={() => setQuery(term)}
                      accessibilityRole="button"
                      accessibilityLabel={`Son arama: ${term}`}
                      style={({ pressed }) => ({
                        minHeight: minTouchSize,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 4,
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: radius.pill,
                        backgroundColor: colors.surface,
                        opacity: pressed ? 0.75 : 1,
                      })}
                    >
                      <Ionicons name="time-outline" size={14} color={colors.textMuted} importantForAccessibility="no" />
                      <AppText variant="caption" style={{ fontWeight: "600" }}>
                        {term}
                      </AppText>
                    </AppPressable>
                  ))}
                </View>
              </View>
            )}

            {quickBuildings.length > 0 && (
              <View style={{ gap: spacing.xs }}>
                <AppText variant="caption" muted style={{ fontWeight: "700" }}>
                  {favBuildingIds.length > 0 ? "Favoriler ve hızlı erişim" : "Hızlı erişim"}
                </AppText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                  {quickBuildings.map((b) => {
                    const isFav = favBuildingIds.includes(b.id);
                    return (
                      <AppPressable
                        key={b.id}
                        onPress={() => pickSuggestion({ kind: "building", building: b })}
                        accessibilityRole="button"
                        accessibilityLabel={`Hızlı erişim: ${b.name}`}
                        style={({ pressed }) => ({
                          minHeight: minTouchSize,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                          borderRadius: radius.pill,
                          backgroundColor: isFav ? colors.primarySoft : colors.surface,
                          opacity: pressed ? 0.75 : 1,
                        })}
                      >
                        <Ionicons
                          name={isFav ? "star" : "business-outline"}
                          size={14}
                          color={colors.primary}
                          importantForAccessibility="no"
                        />
                        <AppText variant="caption" style={{ color: isFav ? colors.primary : colors.text, fontWeight: "600" }}>
                          {b.name}
                        </AppText>
                      </AppPressable>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        )}

        {/* Arama kutusu aktifken eşleşen bina ve noktaları tek dokunuşla odaklamak için açılır liste */}
        {showSuggestions && (
          <View
            accessibilityRole="list"
            style={{
              marginHorizontal: spacing.md,
              borderRadius: radius.lg,
              borderWidth: highContrast ? 2 : 1,
              borderColor: highContrast ? colors.border : colors.divider,
              backgroundColor: colors.background,
              overflow: "hidden",
              ...shadows.lg,
            }}
          >
            {suggestions.length === 0 ? (
              <View style={{ padding: spacing.md }}>
                <AppText muted>{`"${query.trim()}" ile eşleşen bina veya nokta bulunamadı.`}</AppText>
              </View>
            ) : (
              suggestions.map((item, idx) => (
                <AppPressable
                  key={item.kind === "building" ? `sb-${item.building.id}` : `sp-${item.point.id}`}
                  onPress={() => pickSuggestion(item)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    item.kind === "building"
                      ? `Bina: ${item.building.name}, ${accessScoreLabel[item.building.score]}`
                      : `${item.point.name}, ${pointSubtitle(item.point, item.buildingName)}`
                  }
                  accessibilityHint="Haritada odaklar ve özet kartını açar"
                  style={({ pressed }) => ({
                    minHeight: minTouchSize,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.sm + 2,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs + 2,
                    borderTopWidth: idx === 0 ? 0 : 1,
                    borderTopColor: colors.divider,
                    backgroundColor: pressed ? colors.primarySoft : colors.background,
                  })}
                >
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: radius.sm,
                      backgroundColor: colors.primarySoft,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <MaterialCommunityIcons
                      name={item.kind === "building" ? "office-building" : pointTypeIcon[item.point.type]}
                      size={18}
                      color={colors.primary}
                      importantForAccessibility="no"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText variant="label">
                      {item.kind === "building" ? item.building.name : item.point.name}
                    </AppText>
                    <AppText variant="caption" muted>
                      {item.kind === "building"
                        ? `Bina · ${accessScoreLabel[item.building.score]}`
                        : pointSubtitle(item.point, item.buildingName)}
                    </AppText>
                  </View>
                  <Ionicons name="locate-outline" size={18} color={colors.primary} importantForAccessibility="no" />
                </AppPressable>
              ))
            )}
          </View>
        )}
      </View>

      {/* Sağ kenar harita kontrolleri */}
      {!showSuggestions && (
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            top: overlayTopOffset,
            right: 0,
            left: 0,
            bottom: 0,
          }}
        >
          <MapControls
            locating={locating}
            showPaths={showPaths}
            hasPaths={pathEdges.length > 0}
            isSatellite={mapType === "hybrid"}
            onCenterUser={() => void centerOnUser()}
            onFitCampus={() => mapRef.current?.resetCampus()}
            onToggleSatellite={() => {
              const next = mapType === "hybrid" ? "standard" : "hybrid";
              setMapType(next);
              AccessibilityInfo.announceForAccessibility(
                next === "hybrid" ? "Uydu harita görünümüne geçildi" : "Standart harita görünümüne geçildi",
              );
            }}
            onTogglePaths={() => {
              const next = !showPaths;
              setShowPaths(next);
              AccessibilityInfo.announceForAccessibility(
                next ? "Basamaksız yol çizgileri gösteriliyor" : "Basamaksız yol çizgileri gizlendi",
              );
            }}
            onOpenLegend={() => setLegendOpen(true)}
          />
        </View>
      )}

      {/* Alt yüzen alan: aktif filtre sonuç hapı (sol) ve "Bana en yakın" FAB (sağ) */}
      {!bottomSheetOpen && !showSuggestions && (
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: spacing.md,
            right: spacing.md,
            bottom: spacing.md,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: spacing.sm,
          }}
        >
          {filterActive ? (
            <View
              style={{
                paddingHorizontal: 14,
                paddingVertical: 10,
                borderRadius: radius.pill,
                backgroundColor: colors.background,
                borderWidth: highContrast ? 1.5 : 1,
                borderColor: highContrast ? colors.border : colors.divider,
                ...shadows.md,
              }}
            >
              <AppText variant="caption" style={{ fontWeight: "600", color: colors.text }}>
                {resultMessage(filtered.length)}
              </AppText>
            </View>
          ) : (
            <View />
          )}

          <AppPressable
            onPress={openNearest}
            disabled={locating}
            accessibilityRole="button"
            accessibilityLabel={
              locating ? "Konum alınıyor…" : singleType ? `En yakın ${typeName(singleType)}` : "Bana en yakın"
            }
            accessibilityState={{ disabled: locating, busy: locating }}
            accessibilityHint="Konumunuz yalnızca telefonda kullanılır, sunucuya gönderilmez"
            style={({ pressed }) => ({
              minHeight: minTouchSize + 2,
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.xs + 2,
              paddingHorizontal: 18,
              borderRadius: radius.pill,
              backgroundColor: colors.primary,
              ...shadows.lg,
              opacity: locating ? 0.65 : pressed ? 0.85 : 1,
              transform: [{ scale: pressed && !locating ? 0.97 : 1 }],
            })}
          >
            <Ionicons name="locate" size={19} color={colors.onPrimary} importantForAccessibility="no" />
            <AppText variant="label" style={{ color: colors.onPrimary }}>
              {locating ? "Konum alınıyor…" : singleType ? `En yakın ${typeName(singleType)}` : "Bana en yakın"}
            </AppText>
          </AppPressable>
        </View>
      )}

      {/* En yakın sonuçlar çekmecesi */}
      {showNearestSheet && (
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
          }}
        >
          <NearestPanel
            state={nearest}
            onChoose={(type) => void search(type)}
            onSelect={showOnMap}
            onRetry={() => lastType && void search(lastType)}
            onClose={() => {
              setNearest(null);
              setPanelCollapsed(false);
            }}
          />
        </View>
      )}

      {/* Seçilen bina veya nokta çekmecesi */}
      {target && !showNearestSheet && !showSuggestions && (
        <SelectionCard target={target} onClose={() => setSelection(null)} announcement={announcement}>
          {nearby && (
            <AppText variant="caption" muted>{`Konumunuza kuş uçuşu ${formatDistance(nearby.distance)}`}</AppText>
          )}
        </SelectionCard>
      )}

      <MapLegendModal visible={legendOpen} onClose={() => setLegendOpen(false)} />
      <OnboardingModal />
    </View>
  );
}
