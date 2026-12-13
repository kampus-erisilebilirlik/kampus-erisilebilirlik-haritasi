import { pointTypeLabel } from "./labels";
import type { Building, Point } from "./schemas";

// Türkçe büyük/küçük harf ("İletişim" ↔ "iletişim", "Işık" ↔ "ışık") duyarlı normalleştirme
export function normalizeTr(text: string): string {
  return text.trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " ");
}

export function matchesBuilding(building: Building, rawQuery: string): boolean {
  const q = normalizeTr(rawQuery);
  if (!q) return true;
  const haystack = normalizeTr(`${building.name} ${building.summary}`);
  return q.split(" ").every((word) => haystack.includes(word));
}

export function matchesPoint(point: Point, buildingName: string | undefined, rawQuery: string): boolean {
  const q = normalizeTr(rawQuery);
  if (!q) return true;
  const haystack = normalizeTr(
    [point.name, pointTypeLabel[point.type], buildingName ?? "", point.verbal_directions].join(" "),
  );
  return q.split(" ").every((word) => haystack.includes(word));
}

export type QuickSearchItem =
  | { kind: "building"; building: Building }
  | { kind: "point"; point: Point; buildingName?: string };

const collator = new Intl.Collator("tr-TR");

// Harita üstü hızlı arama önerileri: önce eşleşen binalar (ölçülmüşler önde), ardından noktalar
export function quickSearch(buildings: Building[], points: Point[], rawQuery: string, limit = 6): QuickSearchItem[] {
  const q = normalizeTr(rawQuery);
  if (!q) return [];

  const buildingNames = new Map(buildings.map((b) => [b.id, b.name]));

  const matchedBuildings = buildings
    .filter((b) => matchesBuilding(b, q))
    .sort((a, b) => {
      const aMeasured = a.score !== "unknown" ? 0 : 1;
      const bMeasured = b.score !== "unknown" ? 0 : 1;
      return aMeasured - bMeasured || collator.compare(a.name, b.name);
    });

  const matchedPoints = points
    .filter((p) => matchesPoint(p, p.building_id ? buildingNames.get(p.building_id) : undefined, q))
    .sort((a, b) => collator.compare(a.name, b.name));

  const results: QuickSearchItem[] = [];
  for (const building of matchedBuildings) {
    if (results.length >= limit) break;
    results.push({ kind: "building", building });
  }
  for (const point of matchedPoints) {
    if (results.length >= limit) break;
    results.push({
      kind: "point",
      point,
      buildingName: point.building_id ? buildingNames.get(point.building_id) : undefined,
    });
  }
  return results;
}
