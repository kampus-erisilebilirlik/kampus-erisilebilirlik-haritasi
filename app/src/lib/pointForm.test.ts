import { draftFromPoint, emptyDraft, parsePointDraft, type PointDraft } from "./pointForm";
import type { Point } from "./schemas";

const ramp: Point = {
  id: "p1",
  building_id: "b1",
  type: "ramp",
  name: "Giriş rampası",
  status: "working",
  floor: 0,
  lat: 38.02,
  lng: 32.51,
  photo_path: null,
  verbal_directions: "Ana kapının solunda",
  ramp_slope_pct: 6.5,
  ramp_width_cm: 120,
  ramp_has_handrail: true,
  has_tactile_paving: false,
  ts9111_compliant: null,
  updated_at: "2026-10-25T09:00:00Z",
  ramp_length_cm: 400,
  ramp_rise_cm: 26,
  ramp_handrail_sides: 2,
};

const validDraft = (over: Partial<PointDraft> = {}): PointDraft => ({
  ...emptyDraft({ lat: 38, lng: 32.5 }),
  name: "Yeni rampa",
  ...over,
});

describe("nokta formu", () => {
  it("var olan noktayı forma çevirir; ondalık virgülle gösterilir", () => {
    const draft = draftFromPoint(ramp);
    expect(draft.rampSlopePct).toBe("6,5");
    expect(draft.floor).toBe("0");
    expect(draft.rampHandrail).toBe("2");
    expect(draft.tactilePaving).toBe("no");
    expect(draft.ts9111Compliant).toBe("unknown");
  });

  it("formdan geri çevrilince aynı değerler RPC argümanına gider", () => {
    const res = parsePointDraft(draftFromPoint(ramp), "p1");
    expect(res).toEqual({
      ok: true,
      args: {
        p_id: "p1",
        p_building_id: "b1",
        p_type: "ramp",
        p_name: "Giriş rampası",
        p_lat: 38.02,
        p_lng: 32.51,
        p_floor: 0,
        p_status: "working",
        p_verbal_directions: "Ana kapının solunda",
        p_has_tactile_paving: false,
        p_ramp_slope_pct: 6.5,
        p_ramp_width_cm: 120,
        p_ramp_length_cm: 400,
        p_ramp_rise_cm: 26,
        p_ramp_handrail_sides: 2,
        p_ts9111_compliant: null,
      },
    });
  });

  it("boş ad, eksik konum ve hatalı sayıları alan alan bildirir", () => {
    const res = parsePointDraft(
      { ...emptyDraft(), name: "  ", floor: "1,5", rampSlopePct: "abc", rampWidthCm: "0" },
      null,
    );
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.errors).toEqual({
      name: "Nokta adı boş olamaz.",
      lat: "Haritada konum seçin.",
      floor: "Kat tam sayı olmalı.",
      rampSlopePct: "Eğim sayı olmalı.",
      rampWidthCm: "Genişlik 1 ile 2000 arasında olmalı.",
    });
  });

  it("boş sayı alanı null olur, eksi kat kabul edilir", () => {
    const res = parsePointDraft(validDraft({ floor: "-1", rampSlopePct: " 8,3 " }), null);
    expect(res.ok && res.args.p_floor).toBe(-1);
    expect(res.ok && res.args.p_ramp_slope_pct).toBe(8.3);
    expect(res.ok && res.args.p_ramp_width_cm).toBeNull();
    expect(res.ok && res.args.p_ramp_handrail_sides).toBeNull();
  });

  it("rampa dışı türde rampa alanları gönderilmez ve doğrulanmaz", () => {
    const res = parsePointDraft(
      validDraft({ type: "elevator", rampSlopePct: "abc", rampHandrail: "2", ts9111Compliant: "yes" }),
      null,
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.args.p_type).toBe("elevator");
    expect(res.args.p_ramp_slope_pct).toBeNull();
    expect(res.args.p_ramp_handrail_sides).toBeNull();
    expect(res.args.p_ts9111_compliant).toBeNull();
  });
});
