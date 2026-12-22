// Ekran okuyucuya giden kısa metinler (WCAG 1.3.1, 4.1.3)

// Arama sonucu sayısı: "3 sonuç bulundu"; sonuç yoksa ekranda görünen boş durum metni
export function searchResultMessage(count: number, emptyText: string): string {
  return count === 0 ? emptyText : `${count} sonuç bulundu`;
}

export type StepState = "done" | "active" | "upcoming";

// Adım listesinde geçilen ve şu anki adım yalnızca renk ve onay işaretiyle değil, adıyla da okunur
export function stepAccessibilityLabel(number: number, text: string, state: StepState): string {
  const suffix = state === "done" ? ", geçildi" : state === "active" ? ", şu anki adım" : "";
  return `Adım ${number}: ${text}${suffix}`;
}

// Açılış rehberinin adımı: "Adım 2 / 3: Uygulama İçi Canlı Rota"
export function onboardingStepMessage(step: number, total: number, title: string): string {
  return `Adım ${step} / ${total}: ${title}`;
}
