import type { Building, Point } from "./schemas";
import { matchesBuilding, matchesPoint, normalizeTr, quickSearch } from "./search";

const building = (id: string, name: string, score: Building["score"] = "green", summary = ""): Building => ({
  id,
  slug: id,
  name,
  summary,
  score,
  lat: 38.02,
  lng: 32.51,
  updated_at: "2026-10-20T10:00:00Z",
});

const point = (id: string, name: string, type: Point["type"] = "elevator", building_id: string | null = "b1"): Point =>
  ({
    id,
    building_id,
    type,
    name,
    status: "working",
    floor: 0,
    lat: 38.02,
    lng: 32.51,
    photo_path: null,
    verbal_directions: "Girişin sağında koridor sonunda",
    ramp_slope_pct: null,
    ramp_width_cm: null,
    ramp_has_handrail: null,
    has_tactile_paving: null,
    ts9111_compliant: null,
    updated_at: "2026-10-20T10:00:00Z",
  });

describe("search", () => {
  it("Türkçe İ/i ve I/ı dönüşümünü doğru yapar", () => {
    expect(normalizeTr("İLETİŞİM FAKÜLTESİ")).toBe("iletişim fakültesi");
    expect(normalizeTr("  IŞIKLI   GİRİŞ ")).toBe("ışıklı giriş");
  });

  it("bina adını ve özetini çoklu kelimeyle eşleştirir", () => {
    const iletisim = building("b1", "İletişim Fakültesi", "green", "Batı kapısında rampa bulunur");
    expect(matchesBuilding(iletisim, "iletişim")).toBe(true);
    expect(matchesBuilding(iletisim, "İLETİŞİM rampa")).toBe(true);
    expect(matchesBuilding(iletisim, "tıp")).toBe(false);
  });

  it("noktayı ad, tür, bina adı ve sözlü tarife göre bulur", () => {
    const elev = point("p1", "A Blok Asansörü", "elevator", "b1");
    expect(matchesPoint(elev, "Teknoloji Fakültesi", "teknoloji asansör")).toBe(true);
    expect(matchesPoint(elev, "Teknoloji Fakültesi", "koridor")).toBe(true);
    expect(matchesPoint(elev, "Teknoloji Fakültesi", "otopark")).toBe(false);
  });

  it("hızlı aramada ölçülmüş binaları ölçülmemişlerin önüne koyar ve sınırı aşmaz", () => {
    const b1 = building("b1", "Mühendislik Ek Bina", "unknown");
    const b2 = building("b2", "Mühendislik Fakültesi", "green");
    const p1 = point("p1", "Ana Asansör", "elevator", "b2");
    const results = quickSearch([b1, b2], [p1], "mühendislik", 2);
    expect(results).toHaveLength(2);
    expect(results[0]).toEqual({ kind: "building", building: b2 });
    expect(results[1]).toEqual({ kind: "building", building: b1 });
  });
});
