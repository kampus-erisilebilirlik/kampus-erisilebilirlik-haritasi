import {
  ARRIVAL_THRESHOLD_M,
  bearingDegrees,
  evaluateProgress,
  interpolateAlongRoute,
  OFF_ROUTE_THRESHOLD_M,
  SIM_ARRIVAL_THRESHOLD_M,
} from "./navigation";
import type { RouteStep } from "./route";

const north = (m: number) => 38.02 + m / 111_195;
const east = (m: number) => 32.51 + m / (111_195 * Math.cos((38.02 * Math.PI) / 180));

const coords = [
  { latitude: north(0), longitude: east(0) },
  { latitude: north(120), longitude: east(0) },
  { latitude: north(200), longitude: east(0) },
];

const steps: RouteStep[] = [
  { note: "Kütüphane önündeki yaya yolu boyunca", distanceM: 120 },
  { note: "Ana giriş rampasına", distanceM: 80 },
];

describe("evaluateProgress", () => {
  it("başlangıç noktasında ilk adımı ve toplam kalan mesafeyi verir", () => {
    const p = evaluateProgress(coords, steps, 200, coords[0]!);
    expect(p.activeStepIndex).toBe(0);
    expect(p.remainingDistanceM).toBeCloseTo(200, 0);
    expect(p.stepRemainingM).toBeCloseTo(120, 0);
    expect(p.arrived).toBe(false);
    expect(p.offRoute).toBe(false);
    expect(p.progressRatio).toBeCloseTo(0, 2);
  });

  it("ikinci adıma geçince aktif adımı ve kalan mesafeyi günceller", () => {
    const pos = { latitude: north(150), longitude: east(2) };
    const p = evaluateProgress(coords, steps, 200, pos);
    expect(p.activeStepIndex).toBe(1);
    expect(p.remainingDistanceM).toBeCloseTo(50, 0);
    expect(p.stepRemainingM).toBeCloseTo(50, 0);
    expect(p.progressRatio).toBeCloseTo(0.75, 2);
    expect(p.passedCoordinates.length).toBeGreaterThanOrEqual(3);
    expect(p.remainingCoordinates).toHaveLength(2);
  });

  it("hedefe eşik mesafeden yakınsa varış durumunu işaretler", () => {
    const nearDest = { latitude: north(200 - ARRIVAL_THRESHOLD_M + 3), longitude: east(0) };
    const p = evaluateProgress(coords, steps, 200, nearDest);
    expect(p.arrived).toBe(true);
    expect(p.remainingDistanceM).toBe(0);
    expect(p.progressRatio).toBe(1);
    expect(p.activeStepIndex).toBe(steps.length);
  });

  it("hedefe 14 m kala vardınız demez, önizlemede çizginin sonunu bekler", () => {
    expect(evaluateProgress(coords, steps, 200, { latitude: north(186), longitude: east(0) }).arrived).toBe(false);
    const nearEnd = { latitude: north(197), longitude: east(0) };
    expect(evaluateProgress(coords, steps, 200, nearEnd, SIM_ARRIVAL_THRESHOLD_M).arrived).toBe(false);
    expect(evaluateProgress(coords, steps, 200, coords[2]!, SIM_ARRIVAL_THRESHOLD_M).arrived).toBe(true);
  });

  it("hedef kuş uçuşu yakın ama önünde yol varsa varmış saymaz", () => {
    // Duvarın çevresinden dolaşan U biçimli rota: başlangıç hedefe 5 m
    const around = [
      coords[0]!,
      { latitude: north(40), longitude: east(0) },
      { latitude: north(40), longitude: east(5) },
      { latitude: north(0), longitude: east(5) },
    ];
    expect(evaluateProgress(around, [{ note: "", distanceM: 85 }], 85, around[0]!).arrived).toBe(false);
  });

  it("rotadan eşik mesafeden fazla uzaklaşınca offRoute döner", () => {
    const farSide = { latitude: north(80), longitude: east(OFF_ROUTE_THRESHOLD_M + 15) };
    const p = evaluateProgress(coords, steps, 200, farSide);
    expect(p.offRoute).toBe(true);
    expect(p.arrived).toBe(false);
    expect(p.distanceFromRouteM).toBeGreaterThan(OFF_ROUTE_THRESHOLD_M);
  });
});

describe("interpolateAlongRoute ve bearingDegrees", () => {
  it("rota üstünde belirli mesafedeki noktayı hesaplar", () => {
    const mid = interpolateAlongRoute(coords, 100);
    expect(mid.latitude).toBeCloseTo(north(100), 5);
    expect(mid.longitude).toBeCloseTo(east(0), 5);

    const end = interpolateAlongRoute(coords, 500);
    expect(end).toEqual(coords[2]);
  });

  it("kuzeye ve doğuya doğru pusula açısını doğru verir", () => {
    expect(bearingDegrees(coords[0]!, coords[1]!)).toBeCloseTo(0, 0);
    expect(
      bearingDegrees({ latitude: north(0), longitude: east(0) }, { latitude: north(0), longitude: east(50) }),
    ).toBeCloseTo(90, 0);
  });
});
