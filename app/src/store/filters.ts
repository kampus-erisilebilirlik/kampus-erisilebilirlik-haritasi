import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMemo } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { pointTypeSchema, type Point, type PointType } from "@/lib/schemas";
import { matchesPoint } from "@/lib/search";
import { useDataStore } from "./data";
import { useFavoritesStore } from "./favorites";

export type Filters = {
  // Boş: tüm türler
  types: PointType[];
  // Arızalıları gizle
  onlyWorking: boolean;
  // Oturum içi metin araması ve favori süzgeci (kalıcı saklanmaz)
  query?: string;
  onlyFavorites?: boolean;
};

type FilterState = {
  types: PointType[];
  onlyWorking: boolean;
  query: string;
  onlyFavorites: boolean;
  toggleType: (type: PointType) => void;
  setOnlyWorking: (value: boolean) => void;
  setQuery: (value: string) => void;
  setOnlyFavorites: (value: boolean) => void;
  clear: () => void;
};

// Harita ve liste aynı filtreyi kullanır; tür ve durum seçimi uygulama kapanıp açılınca korunur
export const useFilterStore = create<FilterState>()(
  persist(
    (set) => ({
      types: [],
      onlyWorking: false,
      query: "",
      onlyFavorites: false,
      toggleType: (type) =>
        set((s) => ({ types: s.types.includes(type) ? s.types.filter((t) => t !== type) : [...s.types, type] })),
      setOnlyWorking: (onlyWorking) => set({ onlyWorking }),
      setQuery: (query) => set({ query }),
      setOnlyFavorites: (onlyFavorites) => set({ onlyFavorites }),
      clear: () => set({ types: [], onlyWorking: false, query: "", onlyFavorites: false }),
    }),
    {
      name: "filters-v1",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ types, onlyWorking }) => ({ types, onlyWorking }),
      // Kayıtlı veride artık geçerli olmayan tür varsa atılır
      merge: (persisted, current) => {
        const saved = persisted as Partial<Filters> | undefined;
        return {
          ...current,
          types: (saved?.types ?? []).filter((t) => pointTypeSchema.safeParse(t).success),
          onlyWorking: saved?.onlyWorking === true,
        };
      },
    },
  ),
);

export function filterPoints(
  points: Point[],
  { types, onlyWorking, query, onlyFavorites }: Filters,
  options?: { buildingNames?: Map<string, string>; favoritePointIds?: Set<string>; favoriteBuildingIds?: Set<string> },
): Point[] {
  const trimmed = query?.trim() ?? "";
  return points.filter((p) => {
    if (types.length > 0 && !types.includes(p.type)) return false;
    if (onlyWorking && p.status === "broken") return false;
    if (onlyFavorites) {
      const inPointFavs = options?.favoritePointIds?.has(p.id) ?? false;
      const inBuildingFavs = p.building_id ? (options?.favoriteBuildingIds?.has(p.building_id) ?? false) : false;
      if (!inPointFavs && !inBuildingFavs) return false;
    }
    if (trimmed) {
      const bName = p.building_id ? options?.buildingNames?.get(p.building_id) : undefined;
      if (!matchesPoint(p, bName, trimmed)) return false;
    }
    return true;
  });
}

export const isFilterActive = ({ types, onlyWorking, query, onlyFavorites }: Filters) =>
  types.length > 0 || onlyWorking || Boolean(query?.trim()) || Boolean(onlyFavorites);

// Harita ve liste filtrelenmiş noktaları buradan alır
export function useFilteredPoints(): Point[] {
  const points = useDataStore((s) => s.points);
  const buildings = useDataStore((s) => s.buildings);
  const types = useFilterStore((s) => s.types);
  const onlyWorking = useFilterStore((s) => s.onlyWorking);
  const query = useFilterStore((s) => s.query);
  const onlyFavorites = useFilterStore((s) => s.onlyFavorites);
  const favPointIds = useFavoritesStore((s) => s.pointIds);
  const favBuildingIds = useFavoritesStore((s) => s.buildingIds);

  return useMemo(() => {
    const buildingNames = new Map(buildings.map((b) => [b.id, b.name]));
    return filterPoints(
      points,
      { types, onlyWorking, query, onlyFavorites },
      {
        buildingNames,
        favoritePointIds: new Set(favPointIds),
        favoriteBuildingIds: new Set(favBuildingIds),
      },
    );
  }, [points, buildings, types, onlyWorking, query, onlyFavorites, favPointIds, favBuildingIds]);
}
