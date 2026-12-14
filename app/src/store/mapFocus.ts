import { create } from "zustand";

import type { MapSelection } from "@/lib/campus";

type MapFocusState = {
  selection: MapSelection | null;
  focusNonce: number;
  setSelection: (selection: MapSelection | null) => void;
  requestFocus: (target: MapSelection) => void;
};

// Harita seçimi ve detay/liste ekranlarından gelen "Kampüs haritasında göster" odaklama isteği
export const useMapFocusStore = create<MapFocusState>((set) => ({
  selection: null,
  focusNonce: 0,
  setSelection: (selection) => set({ selection }),
  requestFocus: (selection) => set((s) => ({ selection, focusNonce: s.focusNonce + 1 })),
}));
