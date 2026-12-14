import type { Point, PointStatus, PointType } from "./schemas";

// Evet/Hayır/Bilinmiyor seçimleri; null veritabanında "ölçülmedi" demektir
export type TriState = "yes" | "no" | "unknown";
// Korkuluk taraf sayısı ("0" | "1" | "2") ya da bilinmiyor
export type HandrailChoice = "0" | "1" | "2" | "unknown";

// Form alanları kullanıcının yazdığı haliyle (metin) tutulur; kaydederken sayıya çevrilir
export type PointDraft = {
  type: PointType;
  name: string;
  buildingId: string | null;
  lat: number | null;
  lng: number | null;
  floor: string;
  status: PointStatus;
  verbalDirections: string;
  tactilePaving: TriState;
  rampSlopePct: string;
  rampWidthCm: string;
  rampLengthCm: string;
  rampRiseCm: string;
  rampHandrail: HandrailChoice;
  ts9111Compliant: TriState;
};

export type PointDraftField = keyof PointDraft;

export type SavePointArgs = {
  p_id: string | null;
  p_building_id: string | null;
  p_type: PointType;
  p_name: string;
  p_lat: number;
  p_lng: number;
  p_floor: number | null;
  p_status: PointStatus;
  p_verbal_directions: string;
  p_has_tactile_paving: boolean | null;
  p_ramp_slope_pct: number | null;
  p_ramp_width_cm: number | null;
  p_ramp_length_cm: number | null;
  p_ramp_rise_cm: number | null;
  p_ramp_handrail_sides: number | null;
  p_ts9111_compliant: boolean | null;
};

export type ParseResult =
  | { ok: true; args: SavePointArgs }
  | { ok: false; errors: Partial<Record<PointDraftField, string>> };

const triFromBool = (v: boolean | null | undefined): TriState => (v == null ? "unknown" : v ? "yes" : "no");
const boolFromTri = (v: TriState): boolean | null => (v === "unknown" ? null : v === "yes");
const numText = (v: number | null | undefined): string =>
  v == null ? "" : v.toLocaleString("tr-TR", { maximumFractionDigits: 1, useGrouping: false });

export function emptyDraft(init: { buildingId?: string | null; lat?: number; lng?: number } = {}): PointDraft {
  return {
    type: "ramp",
    name: "",
    buildingId: init.buildingId ?? null,
    lat: init.lat ?? null,
    lng: init.lng ?? null,
    floor: "",
    status: "unknown",
    verbalDirections: "",
    tactilePaving: "unknown",
    rampSlopePct: "",
    rampWidthCm: "",
    rampLengthCm: "",
    rampRiseCm: "",
    rampHandrail: "unknown",
    ts9111Compliant: "unknown",
  };
}

export function draftFromPoint(point: Point): PointDraft {
  const sides = point.ramp_handrail_sides;
  return {
    type: point.type,
    name: point.name,
    buildingId: point.building_id,
    lat: point.lat,
    lng: point.lng,
    floor: point.floor == null ? "" : String(point.floor),
    status: point.status,
    verbalDirections: point.verbal_directions,
    tactilePaving: triFromBool(point.has_tactile_paving),
    rampSlopePct: numText(point.ramp_slope_pct),
    rampWidthCm: numText(point.ramp_width_cm),
    rampLengthCm: numText(point.ramp_length_cm),
    rampRiseCm: numText(point.ramp_rise_cm),
    rampHandrail: sides === 0 || sides === 1 || sides === 2 ? (String(sides) as HandrailChoice) : "unknown",
    ts9111Compliant: triFromBool(point.ts9111_compliant),
  };
}

type NumberRule = { min: number; max: number; integer: boolean; label: string };

// Boş alan null döner; Türkçe ondalık virgülü kabul edilir
function parseNumber(text: string, rule: NumberRule): { value: number | null } | { error: string } {
  const trimmed = text.trim().replace(",", ".");
  if (trimmed === "") return { value: null };
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return { error: `${rule.label} sayı olmalı.` };
  const value = Number(trimmed);
  if (rule.integer && !Number.isInteger(value)) return { error: `${rule.label} tam sayı olmalı.` };
  if (value < rule.min || value > rule.max) {
    return { error: `${rule.label} ${rule.min} ile ${rule.max} arasında olmalı.` };
  }
  return { value };
}

// Sınırlar veritabanı kolon tiplerinden: numeric(4,1) en fazla 999,9; smallint 32767
const rules = {
  floor: { min: -5, max: 50, integer: true, label: "Kat" },
  rampSlopePct: { min: 0, max: 100, integer: false, label: "Eğim" },
  rampWidthCm: { min: 1, max: 2000, integer: true, label: "Genişlik" },
  rampLengthCm: { min: 1, max: 30000, integer: true, label: "Uzunluk" },
  rampRiseCm: { min: 0, max: 2000, integer: true, label: "Yükselme" },
} satisfies Partial<Record<PointDraftField, NumberRule>>;

export const NAME_MAX = 120;
export const DIRECTIONS_MAX = 500;

export function parsePointDraft(draft: PointDraft, id: string | null): ParseResult {
  const errors: Partial<Record<PointDraftField, string>> = {};
  const name = draft.name.trim();
  if (name === "") errors.name = "Nokta adı boş olamaz.";
  else if (name.length > NAME_MAX) errors.name = `Nokta adı en fazla ${NAME_MAX} karakter olabilir.`;
  if (draft.verbalDirections.trim().length > DIRECTIONS_MAX) {
    errors.verbalDirections = `Tarif en fazla ${DIRECTIONS_MAX} karakter olabilir.`;
  }
  if (draft.lat === null || draft.lng === null) errors.lat = "Haritada konum seçin.";

  const numbers: Partial<Record<keyof typeof rules, number | null>> = {};
  const isRamp = draft.type === "ramp";
  for (const field of Object.keys(rules) as (keyof typeof rules)[]) {
    if (field !== "floor" && !isRamp) continue;
    const res = parseNumber(draft[field], rules[field]);
    if ("error" in res) errors[field] = res.error;
    else numbers[field] = res.value;
  }

  if (Object.keys(errors).length > 0 || draft.lat === null || draft.lng === null) return { ok: false, errors };

  return {
    ok: true,
    args: {
      p_id: id,
      p_building_id: draft.buildingId,
      p_type: draft.type,
      p_name: name,
      p_lat: draft.lat,
      p_lng: draft.lng,
      p_floor: numbers.floor ?? null,
      p_status: draft.status,
      p_verbal_directions: draft.verbalDirections.trim(),
      p_has_tactile_paving: boolFromTri(draft.tactilePaving),
      p_ramp_slope_pct: isRamp ? (numbers.rampSlopePct ?? null) : null,
      p_ramp_width_cm: isRamp ? (numbers.rampWidthCm ?? null) : null,
      p_ramp_length_cm: isRamp ? (numbers.rampLengthCm ?? null) : null,
      p_ramp_rise_cm: isRamp ? (numbers.rampRiseCm ?? null) : null,
      p_ramp_handrail_sides: isRamp && draft.rampHandrail !== "unknown" ? Number(draft.rampHandrail) : null,
      p_ts9111_compliant: isRamp ? boolFromTri(draft.ts9111Compliant) : null,
    },
  };
}
