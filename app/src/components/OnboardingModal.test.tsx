import { fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet } from "react-native";

import { useSettingsStore } from "@/store/settings";
import { minTouchSize } from "@/theme/tokens";
import { OnboardingModal } from "./OnboardingModal";

beforeEach(() => {
  jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockClear()
    .mockImplementation(() => undefined);
  useSettingsStore.setState({ onboardingDone: false, profile: "standard" });
});

describe("OnboardingModal", () => {
  it("adım sırasını okur ve yeni adımın başlığını duyurur", async () => {
    await render(<OnboardingModal />);
    expect(screen.getByLabelText("Adım 1 / 3")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Devam" }));
    expect(screen.getByLabelText("Adım 2 / 3")).toBeOnTheScreen();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith(
      "Adım 2 / 3: Uygulama İçi Canlı Rota",
    );

    await fireEvent.press(screen.getByRole("button", { name: "Geri" }));
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith(
      "Adım 1 / 3: Kampüs Erişilebilirlik Haritası",
    );
  });

  it("profiller adı olan bir seçenek grubunda, seçili olan işaretli", async () => {
    await render(<OnboardingModal />);
    await fireEvent.press(screen.getByRole("button", { name: "Devam" }));
    await fireEvent.press(screen.getByRole("button", { name: "Devam" }));

    // Grup kapsayıcısı odaklanmaz; TalkBack seçeneklerde grubun adını ve "3 öğeden 1." bilgisini verir
    expect(screen.getByLabelText("Kullanım profili").props.accessibilityRole).toBe("radiogroup");
    expect(screen.getByRole("radio", { name: "Standart görünüm" })).toBeChecked();

    await fireEvent.press(screen.getByRole("radio", { name: "Tekerlekli sandalye" }));
    expect(screen.getByRole("radio", { name: "Tekerlekli sandalye" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Standart görünüm" })).not.toBeChecked();
  });

  it("Atla düğmesinin dokunma alanı en az 48dp", async () => {
    await render(<OnboardingModal />);
    const skip = screen.getByRole("button", { name: "Rehberi atla" });
    const style = StyleSheet.flatten(skip.props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(minTouchSize);
    expect(style.minWidth).toBeGreaterThanOrEqual(minTouchSize);

    await fireEvent.press(skip);
    expect(useSettingsStore.getState().onboardingDone).toBe(true);
  });
});
