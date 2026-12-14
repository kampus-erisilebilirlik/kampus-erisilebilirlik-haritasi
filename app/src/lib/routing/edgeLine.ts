import type { LatLng } from "react-native-maps";

import type { PathEdge, PathNode } from "../schemas";

const toLatLng = (node: PathNode): LatLng => ({ latitude: node.lat, longitude: node.lng });

// Supabase `geography(LineString)` kolonunu EWKB hex olarak döner: bayt sırası, tür, SRID, nokta sayısı, [boylam, enlem]...
// Beklenmeyen biçimde null: çağıran düz çizgiye döner
export function parseLineString(hex: string | null | undefined): LatLng[] | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const view = new DataView(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < view.byteLength; i++) view.setUint8(i, parseInt(hex.slice(i * 2, i * 2 + 2), 16));
  if (view.byteLength < 9) return null;

  const little = view.getUint8(0) === 1;
  const type = view.getUint32(1, little);
  const hasSrid = (type & 0x20000000) !== 0;
  // Yalnızca iki boyutlu LineString
  if ((type & ~0x20000000) !== 2) return null;
  const header = hasSrid ? 13 : 9;
  if (view.byteLength < header) return null;
  const count = view.getUint32(header - 4, little);
  if (count < 2 || view.byteLength !== header + count * 16) return null;

  return Array.from({ length: count }, (_, i) => ({
    longitude: view.getFloat64(header + i * 16, little),
    latitude: view.getFloat64(header + i * 16 + 8, little),
  }));
}

// Kenarın from_node → to_node yönündeki çizgisi. Uçlar düğüme oturtulur (içe aktarma 3 m içindeki uçları birleştirir),
// böylece ardışık kenarlar arasında boşluk kalmaz. Geometri yoksa (eski önbellek) düz çizgi
export function edgeLine(edge: PathEdge, from: PathNode, to: PathNode): LatLng[] {
  const inner = parseLineString(edge.geometry)?.slice(1, -1) ?? [];
  return [toLatLng(from), ...inner, toLatLng(to)];
}

// Düğüm zincirinin yol şeklini izleyen çizgisi; iki düğüm arasında birden çok kenar varsa en kısası (routeSteps ile aynı)
export function pathLine(nodes: PathNode[], edges: PathEdge[], path: string[]): LatLng[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const line: LatLng[] = path.length > 0 ? [toLatLng(byId.get(path[0]!)!)] : [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const edge = edges
      .filter((e) => (e.from_node === a && e.to_node === b) || (e.from_node === b && e.to_node === a))
      .sort((x, y) => x.length_m - y.length_m)[0];
    if (!edge) continue;
    const coords = edgeLine(edge, byId.get(edge.from_node)!, byId.get(edge.to_node)!);
    if (edge.from_node !== a) coords.reverse();
    line.push(...coords.slice(1));
  }
  return line;
}
