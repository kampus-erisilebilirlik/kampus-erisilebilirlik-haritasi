// Bina girişi etiketi (#28): A5 dikey, QR okutulmadan da binanın durumunu anlatır

export type Score = "green" | "yellow" | "red" | "unknown";
export type PointType = "ramp" | "elevator" | "toilet" | "parking" | "auto_door";
export type Status = "working" | "broken" | "unknown";

export interface Building {
  id: string;
  slug: string;
  name: string;
  score: Score;
}

export interface Point {
  building_id: string | null;
  type: PointType;
  status: Status;
  floor: number | null;
}

// QR sayfasının adresi (#27). Etiket basıldıktan sonra değiştirilemez; &q=1 yalnızca QR ziyaretlerini saydırır
export const PAGES_URL = "https://kampus-erisilebilirlik.github.io/kampus-erisilebilirlik-haritasi/";
export const qrUrl = (slug: string) => `${PAGES_URL}b/?s=${encodeURIComponent(slug)}&q=1`;
// Etikette QR'ın altında elle yazılabilecek adres: şema ve sayaç parametresi olmadan
export const printedUrl = (slug: string) => `${PAGES_URL.replace(/^https:\/\//, "")}b/?s=${slug}`;

// Uygulama ve QR sayfasıyla aynı metinler (app/src/lib/labels.ts)
export const SCORE: Record<Score, { label: string; icon: string }> = {
  green: { label: "Erişilebilir", icon: "✓" },
  yellow: { label: "Kısmen erişilebilir", icon: "!" },
  red: { label: "Erişilebilir değil", icon: "✕" },
  unknown: { label: "Henüz ölçülmedi", icon: "?" },
};

// Etikette sıra: önce binaya girişi belirleyenler. Otopark etikette yer almaz (bina girişinde işe yaramaz)
const LABEL_TYPES: [PointType, string][] = [
  ["ramp", "Rampa"],
  ["elevator", "Asansör"],
  ["toilet", "Engelli tuvaleti"],
  ["auto_door", "Otomatik kapı"],
];

export function floorText(floor: number): string {
  if (floor === 0) return "zemin kat";
  if (floor < 0) return `bodrum ${-floor}`;
  return `${floor}. kat`;
}

export interface FacilityLine {
  ok: boolean;
  text: string;
}

// "Asansör: 2, 1'i arızalı" gibi satırlar; olmayan tür de yazılır, eksiklik de bir bilgidir
export function facilityLines(points: Point[]): FacilityLine[] {
  return LABEL_TYPES.map(([type, label]) => {
    const ofType = points.filter((p) => p.type === type);
    if (ofType.length === 0) return { ok: false, text: `${label}: yok` };

    const working = ofType.filter((p) => p.status !== "broken");
    const broken = ofType.length - working.length;
    const floors = [...new Set(working.map((p) => p.floor).filter((f): f is number => f !== null))]
      .sort((a, b) => a - b)
      .map(floorText);

    if (working.length === 0) return { ok: false, text: `${label}: arızalı` };
    const parts = [type === "ramp" || type === "auto_door" ? "var" : `${working.length}`];
    if (type === "toilet" && floors.length > 0) parts.push(floors.join(", "));
    if (broken > 0) parts.push(`${broken} tanesi arızalı`);
    return { ok: true, text: `${label}: ${parts.join(", ")}` };
  });
}

// Bu uzunluktan sonra ad 3 satıra taşıp etiketi A5'ten taşırıyor; başlık 40 pt'ye iner
const LONG_NAME = 24;

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Tek etiket; qrSvg qrcode paketinin ürettiği SVG metni
export function labelHtml(building: Building, points: Point[], qrSvg: string, measuredOn: string): string {
  const score = SCORE[building.score];
  const lines = facilityLines(points)
    .map(
      (l) =>
        `<li class="${l.ok ? "ok" : "no"}"><span class="mark" aria-hidden="true">${l.ok ? "✓" : "✕"}</span>${escape(l.text)}</li>`,
    )
    .join("\n        ");
  return `<section class="label">
      <h1${building.name.length > LONG_NAME ? ' class="long"' : ""}>${escape(building.name)}</h1>
      <p class="score score-${building.score}"><span class="mark" aria-hidden="true">${score.icon}</span>${score.label}</p>
      <ul class="facilities">
        ${lines}
      </ul>
      <div class="qr-block">
        <p class="qr-title">Detaylı bilgi ve uygulama için okutun</p>
        <div class="qr">${qrSvg}</div>
        <p class="url">${escape(printedUrl(building.slug))}</p>
      </div>
      <footer>
        <p>Engelli Öğrenci Birimi · 0332 223 25 34 · engelsizyasam@selcuk.edu.tr</p>
        <p>Kampüs Erişilebilirlik Haritası · Bilgiler ${escape(measuredOn)} tarihli saha ölçümüne dayanır</p>
      </footer>
    </section>`;
}

// Tüm etiketler tek dosyada, her biri ayrı A5 sayfa; tarayıcıda Yazdır → PDF olarak kaydet
export function labelsDocument(labels: string[]): string {
  return `<!doctype html>
<html lang="tr">
  <head>
    <meta charset="utf-8" />
    <title>Bina etiketleri · Kampüs Erişilebilirlik Haritası</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap" rel="stylesheet" />
    <style>
      @page { size: A5 portrait; margin: 0; }
      * { box-sizing: border-box; }
      body { margin: 0; font-family: "Atkinson Hyperlegible", Arial, sans-serif; color: #000; background: #fff; }
      .label { width: 148mm; height: 210mm; padding: 8mm 10mm 6mm; display: flex; flex-direction: column;
               page-break-after: always; break-after: page; overflow: hidden; }
      h1 { font-size: 48pt; line-height: 1.05; margin: 0 0 3mm; hyphens: auto; overflow-wrap: anywhere; }
      h1.long { font-size: 40pt; }
      .score { display: inline-flex; align-self: flex-start; align-items: center; gap: 3mm; margin: 0 0 4mm;
               padding: 1.5mm 5mm; border: 1.2mm solid; border-radius: 4mm; font-size: 26pt; font-weight: 700; }
      .score .mark { font-size: 28pt; }
      .score-green { color: #1b6e33; } .score-yellow { color: #8a5300; }
      .score-red { color: #b3261e; } .score-unknown { color: #4a5058; }
      .facilities { list-style: none; padding: 0; margin: 0 0 4mm; font-size: 24pt; line-height: 1.2; }
      .facilities li { display: flex; gap: 3mm; }
      .facilities .mark { width: 8mm; flex: none; font-weight: 700; }
      .facilities .ok .mark { color: #1b6e33; } .facilities .no .mark { color: #b3261e; }
      .qr-block { margin-top: auto; text-align: center; }
      .qr-title { font-size: 16pt; font-weight: 700; margin: 0 0 1mm; }
      .qr svg { display: block; margin: 0 auto; width: 44mm; height: 44mm; }
      .url { font-size: 10pt; margin: 0; word-break: break-all; }
      footer { border-top: 0.4mm solid #000; margin-top: 2mm; padding-top: 1.5mm; font-size: 9pt; }
      footer p { margin: 0.5mm 0; }
    </style>
  </head>
  <body>
    ${labels.join("\n    ")}
  </body>
</html>
`;
}
