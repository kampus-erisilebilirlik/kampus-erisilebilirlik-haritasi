import type { LatLng } from "react-native-maps";

import { formatDistance } from "../format";
import { distanceMeters, nearest } from "../geo";
import type { Building, PathEdge, PathNode, Point } from "../schemas";
import { buildGraph, shortestPath, type Graph } from "./dijkstra";
import { pathLine } from "./edgeLine";

// Başlangıç düğümü bundan uzaksa kullanıcı yol ağının dışında sayılır
export const MAX_START_DISTANCE_M = 150;
// Ağa bağlanmamış hedef nokta/bina en yakın düğüme en fazla bu kadar uzak olabilir; yoksa rota hedefe varmaz
export const MAX_TARGET_DISTANCE_M = 50;

export const FAR_MESSAGE =
  "Kampüs yol ağından uzaktasınız. Uygulama içinde rotayı görmek için aşağıdan bir başlangıç binası seçebilirsiniz.";
export const NO_ROUTE_MESSAGE = "Bu noktaya kayıtlı basamaksız rota yok.";
export const NO_BUILDING_ROUTE_MESSAGE = "Bu binaya kayıtlı basamaksız rota yok.";

// Konum izni varsa konumdan, yoksa kullanıcının seçtiği yerden başlanır: bina girişi, kayıtlı nokta ya da haritadan seçilen yer
export type RouteStart =
  | { kind: "location"; location: LatLng }
  | { kind: "building"; building: Building }
  | { kind: "place"; name: string; location: LatLng; point?: Point };

// Geriye dönük uyumlu hedef: doğrudan Point ya da açıkça nokta/bina ayrımı
export type RouteDestination = Point | { kind: "point"; point: Point } | { kind: "building"; building: Building };

export interface RouteStep {
  note: string;
  distanceM: number;
}

export type RouteResult =
  // startDistanceM: konumdan başlangıç düğümüne kuş uçuşu (binadan başlarken girişin bina merkezine uzaklığı)
  // indoorTarget: hedef bina içinde (asansör, tuvalet); rota kapıdan buraya kadar düz çizgiyle uzatılır.
  // Koridor planı olmadığı için bu son bölüm yaklaşıktır, ayrıntı sözlü tarifte
  | {
      kind: "found";
      coordinates: LatLng[];
      distanceM: number;
      startDistanceM: number;
      steps: RouteStep[];
      indoorTarget?: LatLng;
    }
  | { kind: "far"; distanceM: number }
  | { kind: "no-start" }
  | { kind: "no-route" };

function normalizeDestination(
  dest: RouteDestination,
): { kind: "point"; point: Point } | { kind: "building"; building: Building } {
  if ("kind" in dest) return dest;
  return { kind: "point", point: dest };
}

function startNode(nodes: PathNode[], start: RouteStart): (PathNode & { distance: number }) | null {
  if (start.kind === "location") return nearest(start.location, nodes)[0] ?? null;
  if (start.kind === "place") {
    const candidates = start.point ? targetCandidates(nodes, { kind: "point", point: start.point }) : [];
    return nearest(start.location, candidates.length > 0 ? candidates : nodes)[0] ?? null;
  }
  const entrances = nodes.filter((n) => n.building_id === start.building.id);
  return nearest({ latitude: start.building.lat, longitude: start.building.lng }, entrances)[0] ?? null;
}

// Bina içinde bulunan olanaklar: yol ağı bina girişinde biter
const isIndoor = (point: Point) => point.type === "elevator" || point.type === "toilet";

// Hedef aday düğümleri: nokta için point_id, bina için tüm giriş düğümleri; yoksa <= 50 m en yakın düğüm
function targetCandidates(
  nodes: PathNode[],
  dest: { kind: "point"; point: Point } | { kind: "building"; building: Building },
): PathNode[] {
  if (dest.kind === "point") {
    const linked = nodes.find((n) => n.point_id === dest.point.id);
    if (linked) return [linked];
    // Duvarın arkasındaki en yakın yola değil, binanın kapısına gidilir
    const doors = isIndoor(dest.point)
      ? nodes.filter((n) => n.building_id && n.building_id === dest.point.building_id)
      : [];
    if (doors.length > 0) return doors;
    const closest = nearest({ latitude: dest.point.lat, longitude: dest.point.lng }, nodes)[0];
    return closest && closest.distance <= MAX_TARGET_DISTANCE_M ? [closest] : [];
  }

  const entrances = nodes.filter((n) => n.building_id === dest.building.id);
  if (entrances.length > 0) return entrances;
  const closest = nearest({ latitude: dest.building.lat, longitude: dest.building.lng }, nodes)[0];
  return closest && closest.distance <= MAX_TARGET_DISTANCE_M ? [closest] : [];
}

// Ardışık düğümler arasındaki kenarlardan adım listesi; aynı notlu ardışık kenarlar tek adımda birleşir
export function routeSteps(graph: Graph, path: string[]): RouteStep[] {
  const steps: RouteStep[] = [];
  for (let i = 1; i < path.length; i++) {
    const edge = (graph.get(path[i - 1]!) ?? [])
      .filter((e) => e.to === path[i])
      .sort((a, b) => a.lengthM - b.lengthM)[0];
    if (!edge) continue;
    const last = steps.at(-1);
    if (last && last.note === edge.note) last.distanceM += edge.lengthM;
    else steps.push({ note: edge.note, distanceM: edge.lengthM });
  }
  return steps;
}

// "Kütüphane önündeki yaya yolu boyunca, 120 metre"; notu girilmemiş kenar için genel ifade
export function stepText(step: RouteStep): string {
  return `${step.note.trim() || "Yol boyunca"}, ${formatDistance(step.distanceM)}`;
}

// "Basamaksız rota · 320 metre"; süre verilmez, tekerlekli sandalye hızı kişiden kişiye değişir (tasarım rehberi)
export function routeHeadline(distanceM: number): string {
  return `Basamaksız rota · ${formatDistance(distanceM)}`;
}

// En kısa merdivensiz rota (#25 + binaya rota). Hesap telefonda yapılır, konum sunucuya gitmez
export function planRoute(
  nodes: PathNode[],
  edges: PathEdge[],
  destination: RouteDestination,
  start: RouteStart,
): RouteResult {
  if (nodes.length === 0) return { kind: "no-route" };
  const dest = normalizeDestination(destination);
  const candidates = targetCandidates(nodes, dest);
  if (candidates.length === 0) return { kind: "no-route" };

  // no-start yalnızca seçilen binanın giriş düğümü yokken
  const from = startNode(nodes, start);
  if (!from) return { kind: "no-start" };
  if (start.kind !== "building" && from.distance > MAX_START_DISTANCE_M) {
    return { kind: "far", distanceM: from.distance };
  }

  const graph = buildGraph(
    // Zod default'u yalnızca sunucudan gelen veriye uygulanır; persist edilmiş eski önbellekte note yok
    edges.map((e) => ({ from: e.from_node, to: e.to_node, lengthM: e.length_m, note: e.note || "" })),
  );

  // Birden fazla bina girişi varsa başlangıçtan en kısa basamaksız yolu veren giriş seçilir
  const goal = dest.kind === "point" ? { latitude: dest.point.lat, longitude: dest.point.lng } : null;
  // Kapıdan bina içindeki hedefe kuş uçuşu; hedef bina içinde değilse ya da ağda kendi düğümü varsa 0
  const indoorDistance = (node: PathNode) =>
    goal && dest.kind === "point" && isIndoor(dest.point) && node.point_id !== dest.point.id
      ? distanceMeters({ latitude: node.lat, longitude: node.lng }, goal)
      : 0;
  let bestPath: { nodes: string[]; distanceM: number; indoorM: number } | null = null;
  for (const candidate of candidates) {
    const p = shortestPath(graph, from.id, candidate.id);
    const indoorM = indoorDistance(candidate);
    if (p && (!bestPath || p.distanceM + indoorM < bestPath.distanceM + bestPath.indoorM)) {
      bestPath = { ...p, indoorM };
    }
  }
  if (!bestPath) return { kind: "no-route" };

  const coordinates = pathLine(nodes, edges, bestPath.nodes);
  const steps = routeSteps(graph, bestPath.nodes);
  const indoorTarget = goal && bestPath.indoorM > 3 ? goal : undefined;
  if (indoorTarget && dest.kind === "point") {
    coordinates.push(indoorTarget);
    steps.push({ note: `Kapıdan girip bina içinde ${dest.point.name} yönünde`, distanceM: bestPath.indoorM });
  }

  return {
    kind: "found",
    coordinates,
    distanceM: bestPath.distanceM + (indoorTarget ? bestPath.indoorM : 0),
    startDistanceM: from.distance,
    steps,
    ...(indoorTarget ? { indoorTarget } : {}),
  };
}
