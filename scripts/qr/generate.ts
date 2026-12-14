// QR kodları ve basılacak bina etiketleri (#28)
//   pnpm generate                         puanı olan (ölçülmüş) tüm binalar
//   pnpm generate --slugs a,b             yalnızca bu binalar
//   pnpm generate --all                   "Henüz ölçülmedi" olanlar dahil tüm binalar
// Çıktı: docs/qr/<slug>.svg ve docs/qr/etiketler.html (tarayıcıda Yazdır → PDF, A5, kenar boşluğu yok)
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import QRCode from "qrcode";

import { labelHtml, labelsDocument, qrUrl, type Building, type Point } from "./src/label";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");

const { values: args } = parseArgs({
  options: {
    slugs: { type: "string" },
    all: { type: "boolean", default: false },
    out: { type: "string", default: join(root, "docs", "qr") },
  },
});

try {
  process.loadEnvFile(join(here, ".env"));
} catch {
  // .env yoksa ortam değişkenleri kullanılır
}
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL ve SUPABASE_ANON_KEY gerekli (scripts/qr/.env)");
  process.exit(1);
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key!, Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

const buildings = await get<Building[]>("v_buildings?select=id,slug,name,score&order=name");
const points = await get<Point[]>("v_points?select=building_id,type,status,floor");

const wanted =
  args.slugs?.split(",").map((s) => s.trim()) ??
  buildings.filter((b) => args.all || b.score !== "unknown").map((b) => b.slug);
const bySlug = new Map(buildings.map((b) => [b.slug, b]));

const missing = wanted.filter((s) => !bySlug.has(s));
if (missing.length > 0) {
  console.error(`Veritabanında olmayan slug'lar: ${missing.join(", ")}`);
  process.exit(1);
}

mkdirSync(args.out, { recursive: true });
const measuredOn = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" }).format(new Date());
const labels: string[] = [];
const warnings: string[] = [];

for (const slug of wanted) {
  const building = bySlug.get(slug)!;
  // H: %30 hata düzeltme, etiket kirlense ya da çizilse de okunur
  const svg = await QRCode.toString(qrUrl(slug), { type: "svg", errorCorrectionLevel: "H", margin: 2 });
  writeFileSync(join(args.out, `${slug}.svg`), svg);
  labels.push(
    labelHtml(
      building,
      points.filter((p) => p.building_id === building.id),
      svg,
      measuredOn,
    ),
  );
  if (building.score === "unknown") warnings.push(`${building.name}: henüz ölçülmedi, etiketi basmayın`);
}

writeFileSync(join(args.out, "etiketler.html"), labelsDocument(labels));
console.log(`${labels.length} etiket ve QR yazıldı: ${args.out}`);
for (const w of warnings) console.warn(`UYARI ${w}`);
