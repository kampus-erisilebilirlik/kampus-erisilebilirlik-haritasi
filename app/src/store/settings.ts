import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type ThemeMode = "system" | "light" | "dark";
export type MapLayerType = "standard" | "hybrid";
export type AccessibilityProfile = "standard" | "wheelchair" | "low_vision";

type SettingsState = {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  highContrast: boolean;
  setHighContrast: (value: boolean) => void;
  // Ana harita üzerinde kayıtlı basamaksız güzergâh çizgilerini gösterme
  showPaths: boolean;
  setShowPaths: (value: boolean) => void;
  // Harita altlığı: standart vektör veya uydu (hibrit)
  mapType: MapLayerType;
  setMapType: (value: MapLayerType) => void;
  // Canlı rota takibinde Türkçe sesli yönlendirme
  voiceGuidance: boolean;
  setVoiceGuidance: (value: boolean) => void;
  // Tek dokunuşla erişilebilirlik profili
  profile: AccessibilityProfile;
  applyProfile: (profile: AccessibilityProfile) => void;
  // İlk açılış hoş geldiniz rehberi tamamlandı mı
  onboardingDone: boolean;
  setOnboardingDone: (done: boolean) => void;
  // Harita aramasında hızlı erişim için son aramalar (yalnızca cihazda, en fazla 5 kayıt)
  recentSearches: string[];
  addRecentSearch: (term: string) => void;
  clearRecentSearches: () => void;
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
      mapType: "standard",
      setMapType: (mapType) => set({ mapType }),
      voiceGuidance: true,
      setVoiceGuidance: (voiceGuidance) => set({ voiceGuidance }),
      profile: "standard",
      applyProfile: (profile) =>
        set({
          profile,
          highContrast: profile === "low_vision",
          showPaths: true,
          voiceGuidance: true,
        }),
      onboardingDone: false,
      setOnboardingDone: (onboardingDone) => set({ onboardingDone }),
      recentSearches: [],
      addRecentSearch: (term) => {
        const clean = term.trim();
        if (clean.length < 2) return;
        set((state) => ({
          recentSearches: [clean, ...state.recentSearches.filter((x) => x.toLocaleLowerCase("tr-TR") !== clean.toLocaleLowerCase("tr-TR"))].slice(0, 5),
        }));
      },
      clearRecentSearches: () => set({ recentSearches: [] }),
    }),
    {
      name: "settings-v1",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
