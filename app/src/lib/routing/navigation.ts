import type { LatLng } from "react-native-maps";

import { distanceMeters } from "../geo";
import type { RouteStep } from "./route";

// Hedefe bu mesafeden yakınsa varılmış sayılır. Daha büyük değer kısa rotada kapıya gelmeden "ulaştınız" dedirtir
export const ARRIVAL_THRESHOLD_M = 8;
// Önizlemede GPS sapması yok: çizginin sonuna kadar gidilir
export const SIM_ARRIVAL_THRESHOLD_M = 0.5;
// Rota çizgisinden bu mesafeden fazla uzaklaşılınca yeniden rota önerilir/hesaplanır
export const OFF_ROUTE_THRESHOLD_M = 30;

export interface NavigationProgress {
  snapped: LatLng;
  passedCoordinates: LatLng[];
  remainingCoordinates: LatLng[];
  passedDistanceM: number;
  remainingDistanceM: number;
  progressRatio: number;
  distanceFromRouteM: number;
  offRoute: boolean;
  arrived: boolean;
  // 0..steps.length - 1: yürürken aktif adım; steps.length: varış adımı
  activeStepIndex: number;
  stepRemainingM: number;
  bearingDeg: number;
}

const DEG_TO_RAD = Math.PI / 180;
const METERS_PER_DEG_LAT = 111_195;

// İki nokta arasındaki pusula yönü (0 = kuzey, 90 = doğu, 180 = güney, 270 = batı)
export function bearingDegrees(from: LatLng, to: LatLng): number {
  const dLng = (to.longitude - from.longitude) * Math.cos(((from.latitude + to.latitude) / 2) * DEG_TO_RAD);
  const dLat = to.latitude - from.latitude;
  if (Math.abs(dLat) < 1e-12 && Math.abs(dLng) < 1e-12) return 0;
  const deg = (Math.atan2(dLng, dLat) * 180) / Math.PI;
  return (deg + 360) % 360;
}

// Yerel düzlem izdüşümü: kampüs ölçeğinde (< 5 km) cm hassasiyetinde nokta-segment izdüşümü
function projectPointToSegment(p: LatLng, a: LatLng, b: LatLng): { point: LatLng; t: number; distM: number } {
  const cosLat = Math.cos(((a.latitude + b.latitude) / 2) * DEG_TO_RAD);
  const ax = 0;
  const ay = 0;
  const bx = (b.longitude - a.longitude) * METERS_PER_DEG_LAT * cosLat;
  const by = (b.latitude - a.latitude) * METERS_PER_DEG_LAT;
  const px = (p.longitude - a.longitude) * METERS_PER_DEG_LAT * cosLat;
  const py = (p.latitude - a.latitude) * METERS_PER_DEG_LAT;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq)) : 0;

  const point: LatLng = {
    latitude: a.latitude + (b.latitude - a.latitude) * t,
    longitude: a.longitude + (b.longitude - a.longitude) * t,
  };
  return { point, t, distM: distanceMeters(p, point) };
}

// Canlı kullanıcı konumunu rota çizgisi üstüne izdüşürür; kalan mesafe, aktif adım, sapma ve varışı hesaplar
export function evaluateProgress(
  coordinates: LatLng[],
  steps: RouteStep[],
  totalDistanceM: number,
  userPosition: LatLng,
  arrivalThresholdM: number = ARRIVAL_THRESHOLD_M,
): NavigationProgress {
  const dest = coordinates.at(-1) ?? userPosition;
  if (coordinates.length <= 1) {
    const dist = distanceMeters(userPosition, dest);
    return {
      snapped: dest,
      passedCoordinates: coordinates,
      remainingCoordinates: coordinates,
      passedDistanceM: 0,
      remainingDistanceM: dist,
      progressRatio: dist <= arrivalThresholdM ? 1 : 0,
      distanceFromRouteM: dist,
      offRoute: dist > OFF_ROUTE_THRESHOLD_M,
      arrived: dist <= arrivalThresholdM,
      activeStepIndex: steps.length,
      stepRemainingM: 0,
      bearingDeg: 0,
    };
  }

  // Her segmentin uzunluğunu ve kümülatif mesafesini çıkar
  const segLengths: number[] = [];
  let polyTotalM = 0;
  for (let i = 0; i < coordinates.length - 1; i++) {
    const len = distanceMeters(coordinates[i]!, coordinates[i + 1]!);
    segLengths.push(len);
    polyTotalM += len;
  }

  let bestSeg = 0;
  let bestProj = projectPointToSegment(userPosition, coordinates[0]!, coordinates[1]!);
  for (let i = 1; i < coordinates.length - 1; i++) {
    const proj = projectPointToSegment(userPosition, coordinates[i]!, coordinates[i + 1]!);
    if (proj.distM < bestProj.distM) {
      bestProj = proj;
      bestSeg = i;
    }
  }

  let passedPolyM = 0;
  for (let i = 0; i < bestSeg; i++) passedPolyM += segLengths[i]!;
  passedPolyM += segLengths[bestSeg]! * bestProj.t;

  const ratio = polyTotalM > 0 ? Math.max(0, Math.min(1, passedPolyM / polyTotalM)) : 1;
  const effectiveTotalM = totalDistanceM > 0 ? totalDistanceM : polyTotalM;
  const passedDistanceM = effectiveTotalM * ratio;
  const remainingDistanceM = Math.max(0, effectiveTotalM - passedDistanceM);

  const distToDest = distanceMeters(userPosition, dest);
  // Kuş uçuşu yakınlık tek başına yetmez: hedef duvarın öbür yanındayken önünde daha yol olabilir
  const arrived =
    remainingDistanceM <= arrivalThresholdM ||
    (distToDest <= arrivalThresholdM && remainingDistanceM <= arrivalThresholdM * 2);
  const offRoute = !arrived && bestProj.distM > OFF_ROUTE_THRESHOLD_M;

  const passedCoordinates = [...coordinates.slice(0, bestSeg + 1), bestProj.point];
  const remainingCoordinates = [bestProj.point, ...coordinates.slice(bestSeg + 1)];

  // Kümülatif adım uzunluklarına göre aktif adımı bul
  let activeStepIndex = steps.length;
  let stepRemainingM = 0;
  if (!arrived && steps.length > 0) {
    let acc = 0;
    for (let i = 0; i < steps.length; i++) {
      acc += steps[i]!.distanceM;
      if (passedDistanceM < acc - 3 || i === steps.length - 1) {
        activeStepIndex = i;
        stepRemainingM = Math.max(0, acc - passedDistanceM);
        break;
      }
    }
  }

  const bearingDeg = bearingDegrees(coordinates[bestSeg]!, coordinates[bestSeg + 1]!);

  return {
    snapped: bestProj.point,
    passedCoordinates,
    remainingCoordinates,
    passedDistanceM,
    remainingDistanceM: arrived ? 0 : remainingDistanceM,
    progressRatio: arrived ? 1 : ratio,
    distanceFromRouteM: bestProj.distM,
    offRoute,
    arrived,
    activeStepIndex,
    stepRemainingM: arrived ? 0 : stepRemainingM,
    bearingDeg,
  };
}

// Rota boyunca baştan d metre ilerideki koordinatı döner (iç mekan önizleme / simülasyon modu için)
export function interpolateAlongRoute(coordinates: LatLng[], distanceFromStartM: number): LatLng {
  if (coordinates.length === 0) return { latitude: 0, longitude: 0 };
  if (coordinates.length === 1 || distanceFromStartM <= 0) return coordinates[0]!;

  let traversed = 0;
  for (let i = 0; i < coordinates.length - 1; i++) {
    const a = coordinates[i]!;
    const b = coordinates[i + 1]!;
    const segLen = distanceMeters(a, b);
    if (traversed + segLen >= distanceFromStartM && segLen > 0) {
      const t = (distanceFromStartM - traversed) / segLen;
      return {
        latitude: a.latitude + (b.latitude - a.latitude) * t,
        longitude: a.longitude + (b.longitude - a.longitude) * t,
      };
    }
    traversed += segLen;
  }
  return coordinates.at(-1)!;
}
