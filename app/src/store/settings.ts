import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type ThemeMode = "system" | "light" | "dark";

type SettingsState = {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  highContrast: boolean;
  setHighContrast: (value: boolean) => void;
  // Ana harita üzerinde kayıtlı basamaksız güzergâh çizgilerini gösterme
  showPaths: boolean;
  setShowPaths: (value: boolean) => void;
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      themeMode: "system",
      setThemeMode: (themeMode) => set({ themeMode }),
      highContrast: false,
      setHighContrast: (highContrast) => set({ highContrast }),
      showPaths: true,
      setShowPaths: (showPaths) => set({ showPaths }),
    }),
    {
      name: "settings-v1",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
