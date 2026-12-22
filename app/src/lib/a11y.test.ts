import { onboardingStepMessage, searchResultMessage, stepAccessibilityLabel } from "./a11y";

describe("searchResultMessage", () => {
  it("sonuç sayısını söyler", () => {
    expect(searchResultMessage(1, "Yok")).toBe("1 sonuç bulundu");
    expect(searchResultMessage(5, "Yok")).toBe("5 sonuç bulundu");
  });

  it("sonuç yoksa boş durum metnini verir", () => {
    expect(searchResultMessage(0, "Eşleşen bina veya nokta yok")).toBe("Eşleşen bina veya nokta yok");
  });
});

describe("stepAccessibilityLabel", () => {
  it("geçilen ve şu anki adımı metinle bildirir", () => {
    expect(stepAccessibilityLabel(1, "Yaya yolu, 40 metre", "done")).toBe("Adım 1: Yaya yolu, 40 metre, geçildi");
    expect(stepAccessibilityLabel(2, "Rampa, 10 metre", "active")).toBe("Adım 2: Rampa, 10 metre, şu anki adım");
    expect(stepAccessibilityLabel(3, "Varış: B Blok", "upcoming")).toBe("Adım 3: Varış: B Blok");
  });
});

describe("onboardingStepMessage", () => {
  it("adım sırasını ve başlığı verir", () => {
    expect(onboardingStepMessage(2, 3, "Uygulama İçi Canlı Rota")).toBe("Adım 2 / 3: Uygulama İçi Canlı Rota");
  });
});
