import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type FavoritesData = {
  buildingIds: string[];
  pointIds: string[];
};

type FavoritesState = FavoritesData & {
  toggleBuilding: (id: string) => void;
  togglePoint: (id: string) => void;
  clearFavorites: () => void;
};

function toggleList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

// KVKK uyumlu yerel favoriler: yalnızca cihazda AsyncStorage içinde tutulur, sunucuya gönderilmez
export const useFavoritesStore = create<FavoritesState>()(
  persist(
    (set) => ({
      buildingIds: [],
      pointIds: [],
      toggleBuilding: (id) => set((s) => ({ buildingIds: toggleList(s.buildingIds, id) })),
      togglePoint: (id) => set((s) => ({ pointIds: toggleList(s.pointIds, id) })),
      clearFavorites: () => set({ buildingIds: [], pointIds: [] }),
    }),
    {
      name: "favorites-v1",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ buildingIds, pointIds }) => ({ buildingIds, pointIds }),
      merge: (persisted, current) => {
        const saved = persisted as Partial<FavoritesData> | undefined;
        return {
          ...current,
          buildingIds: Array.isArray(saved?.buildingIds)
            ? saved.buildingIds.filter((x): x is string => typeof x === "string")
            : [],
          pointIds: Array.isArray(saved?.pointIds)
            ? saved.pointIds.filter((x): x is string => typeof x === "string")
            : [],
        };
      },
    },
  ),
);
