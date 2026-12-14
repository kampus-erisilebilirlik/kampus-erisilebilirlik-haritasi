import type { PathEdge, PathNode } from "../schemas";
import { edgeLine, parseLineString, pathLine } from "./edgeLine";

// Canlıdaki path_edges kaydından (Amfitiyatro giriş bağlantı yolu)
const LIVE_HEX = "0102000020E610000002000000C043AC59C240404036DF2D35E7024340FA97A432C540404053E9279CDD024340";

function lineHex(coords: [number, number][]): string {
  const view = new DataView(new ArrayBuffer(13 + coords.length * 16));
  view.setUint8(0, 1);
  view.setUint32(1, 0x20000002, true);
  view.setUint32(5, 4326, true);
  view.setUint32(9, coords.length, true);
  coords.forEach(([lng, lat], i) => {
    view.setFloat64(13 + i * 16, lng, true);
    view.setFloat64(21 + i * 16, lat, true);
  });
  return Array.from({ length: view.byteLength }, (_, i) => view.getUint8(i).toString(16).padStart(2, "0")).join("");
}

const node = (id: string, lng: number, lat: number): PathNode => ({ id, lng, lat, building_id: null, point_id: null });
const a = node("a", 32.5, 38);
const b = node("b", 32.502, 38);
const c = node("c", 32.503, 38);
const curved: PathEdge = {
  id: "ab",
  from_node: "a",
  to_node: "b",
  length_m: 200,
  note: "",
  geometry: lineHex([
    [32.5, 38],
    [32.5005, 38.001],
    [32.501, 38.002],
    [32.502, 38],
  ]),
};
const straight: PathEdge = { id: "cb", from_node: "c", to_node: "b", length_m: 90, note: "" };

describe("parseLineString", () => {
  it("canlıdaki EWKB hex'i okur", () => {
    const line = parseLineString(LIVE_HEX);
    expect(line).toHaveLength(2);
    expect(line?.[0]?.latitude).toBeCloseTo(38.0226809, 6);
    expect(line?.[0]?.longitude).toBeCloseTo(32.5059311, 6);
  });

  it.each([null, undefined, "", "zz", "0102", LIVE_HEX.slice(0, -2), LIVE_HEX.replace("01020000", "01010000")])(
    "bozuk değerde null döner: %s",
    (hex) => expect(parseLineString(hex)).toBeNull(),
  );
});

describe("edgeLine / pathLine", () => {
  it("geometri yoksa iki düğüm arası düz çizgi", () => {
    expect(edgeLine(straight, c, b)).toHaveLength(2);
  });

  it("rota yolun kıvrımını izler, düğüm tekrarlanmaz", () => {
    const line = pathLine([a, b, c], [curved, straight], ["a", "b", "c"]);
    expect(line.map((p) => p.longitude)).toEqual([32.5, 32.5005, 32.501, 32.502, 32.503]);
  });

  it("kenar ters yönde yürünürse çizgi de ters döner", () => {
    const line = pathLine([a, b, c], [curved, straight], ["c", "b", "a"]);
    expect(line.map((p) => p.longitude)).toEqual([32.503, 32.502, 32.501, 32.5005, 32.5]);
  });
});
