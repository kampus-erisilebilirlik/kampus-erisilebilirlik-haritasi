import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { facilityLines, floorText, labelHtml, printedUrl, qrUrl, type Point } from "./label";

const point = (type: Point["type"], status: Point["status"] = "working", floor: number | null = 0): Point => ({
  building_id: "b1",
  type,
  status,
  floor,
});

describe("qrUrl", () => {
  it("QR sayfasına slug ve sayaç parametresiyle gider", () => {
    assert.equal(
      qrUrl("teknoloji-fakultesi"),
      "https://kampus-erisilebilirlik.github.io/kampus-erisilebilirlik-haritasi/b/?s=teknoloji-fakultesi&q=1",
    );
  });

  it("etikete basılan adreste şema ve q=1 yok", () => {
    assert.equal(
      printedUrl("rektorluk"),
      "kampus-erisilebilirlik.github.io/kampus-erisilebilirlik-haritasi/b/?s=rektorluk",
    );
  });
});

describe("facilityLines", () => {
  it("olmayan türü yok diye yazar, otoparkı etikete koymaz", () => {
    const lines = facilityLines([point("parking")]);
    assert.deepEqual(
      lines.map((l) => l.text),
      ["Rampa: yok", "Asansör: yok", "Engelli tuvaleti: yok", "Otomatik kapı: yok"],
    );
    assert.ok(lines.every((l) => !l.ok));
  });

  it("asansör sayısını ve arızalıyı, tuvaletin katlarını yazar", () => {
    const lines = facilityLines([
      point("elevator"),
      point("elevator", "broken"),
      point("toilet", "working", 2),
      point("toilet", "unknown", 0),
      point("ramp"),
    ]);
    assert.deepEqual(lines[0], { ok: true, text: "Rampa: var" });
    assert.deepEqual(lines[1], { ok: true, text: "Asansör: 1, 1 tanesi arızalı" });
    assert.deepEqual(lines[2], { ok: true, text: "Engelli tuvaleti: 2, zemin kat, 2. kat" });
  });

  it("hepsi arızalıysa olumsuz satır", () => {
    assert.deepEqual(facilityLines([point("elevator", "broken")])[1], { ok: false, text: "Asansör: arızalı" });
  });
});

describe("floorText", () => {
  it("zemin, bodrum ve üst katlar", () => {
    assert.equal(floorText(0), "zemin kat");
    assert.equal(floorText(-1), "bodrum 1");
    assert.equal(floorText(3), "3. kat");
  });
});

describe("labelHtml", () => {
  it("bina adını kaçışlar, puanı ikon ve metinle yazar", () => {
    const html = labelHtml({ id: "b1", slug: "x", name: "A & B <Blok>", score: "yellow" }, [], "<svg/>", "Aralık 2026");
    assert.match(html, /<h1>A &amp; B &lt;Blok&gt;<\/h1>/);
    assert.match(html, /score-yellow/);
    assert.match(html, /Kısmen erişilebilir/);
    assert.match(html, /Aralık 2026 tarihli/);
  });
});
