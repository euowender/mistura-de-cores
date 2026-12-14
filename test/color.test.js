"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const CM = require("../js/color.js");
const { pigments, swatches } = require("../js/catalog.js");

test("hex round trip", () => {
  assert.deepEqual(CM.hexToRgb("#95C1C4"), { r: 149, g: 193, b: 196 });
  assert.equal(CM.rgbToHex({ r: 149, g: 193, b: 196 }), "#95C1C4");
  assert.throws(() => CM.hexToRgb("nope"));
});

test("mixing a color with itself returns the same color", () => {
  const mix = CM.mixPaints([{ hex: "#2A9D8F", amount: 3 }, { hex: "#2A9D8F", amount: 1 }]);
  assert.equal(CM.rgbToHex(mix), "#2A9D8F");
});

test("empty mix returns null", () => {
  assert.equal(CM.mixPaints([]), null);
  assert.equal(CM.mixPaints([{ hex: "#FFFFFF", amount: 0 }]), null);
});

test("white lightens and black darkens", () => {
  const base = CM.hexToRgb("#1D4ED8");
  const lighter = CM.mixPaints([{ hex: "#1D4ED8", amount: 1 }, { hex: "#FFFFFF", amount: 2 }]);
  const darker = CM.mixPaints([{ hex: "#1D4ED8", amount: 1 }, { hex: "#1A1A1A", amount: 1 }]);
  assert.ok(CM.rgbToLab(lighter).l > CM.rgbToLab(base).l);
  assert.ok(CM.rgbToLab(darker).l < CM.rgbToLab(base).l);
});

test("subtractive mix darkens complementary colors", () => {
  const mix = CM.mixPaints([{ hex: "#D62828", amount: 1 }, { hex: "#12A5B4", amount: 1 }]);
  const averageL = (CM.rgbToLab(CM.hexToRgb("#D62828")).l +
    CM.rgbToLab(CM.hexToRgb("#12A5B4")).l) / 2;
  assert.ok(CM.rgbToLab(mix).l < averageL);
});

test("more drops pull the mix toward that pigment", () => {
  const few = CM.mixPaints([{ hex: "#D62828", amount: 1 }, { hex: "#FFFFFF", amount: 1 }]);
  const many = CM.mixPaints([{ hex: "#D62828", amount: 5 }, { hex: "#FFFFFF", amount: 1 }]);
  const red = CM.hexToRgb("#D62828");
  assert.ok(CM.deltaE(many, red) < CM.deltaE(few, red));
});

test("deltaE is zero for equal colors and symmetric", () => {
  const a = CM.hexToRgb("#95C1C4"), b = CM.hexToRgb("#C1663E");
  assert.equal(CM.deltaE(a, a), 0);
  assert.ok(Math.abs(CM.deltaE(a, b) - CM.deltaE(b, a)) < 1e-9);
  assert.ok(CM.deltaE(a, b) > 20);
});

test("score is 100 for a perfect match and decreases with distance", () => {
  assert.equal(CM.scoreFor(0), 100);
  assert.ok(CM.scoreFor(2) > CM.scoreFor(10));
  assert.ok(CM.scoreFor(10) > CM.scoreFor(40));
  assert.ok(CM.scoreFor(500) >= 0);
});

test("catalog is well formed", () => {
  assert.equal(pigments.length, 8);
  assert.ok(swatches.length >= 30);
  const seen = new Set();
  for (const s of swatches) {
    assert.match(s.hex, /^#[0-9A-F]{6}$/);
    assert.ok(!seen.has(s.hex), "duplicate hex " + s.hex);
    seen.add(s.hex);
    assert.ok(s.name.length > 2 && s.category.length > 2);
  }
});

test("every catalog color can reach a strong score", () => {
  // Hill climbing over continuous pigment weights, seeded for stability.
  let seed = 42;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (const swatch of swatches) {
    const target = CM.hexToRgb(swatch.hex);
    let amounts = pigments.map(() => rand() * 4);
    let bestDelta = Infinity;
    for (let iter = 0; iter < 4000; iter++) {
      const trial = amounts.map((x) => Math.max(0, x + (rand() - 0.5) * 1.2));
      const mix = CM.mixPaints(pigments.map((p, j) => ({ hex: p.hex, amount: trial[j] })));
      const delta = CM.deltaE(mix, target);
      if (delta < bestDelta) { bestDelta = delta; amounts = trial; }
    }
    assert.ok(CM.scoreFor(bestDelta) >= 85,
      swatch.name + " only reached score " + CM.scoreFor(bestDelta));
  }
});

test("blue plus yellow makes green, like real paint", () => {
  const byId = Object.fromEntries(pigments.map((p) => [p.id, p.hex]));
  const mix = CM.mixPaints([
    { hex: byId.azul, amount: 1 },
    { hex: byId.amarelo, amount: 2 },
  ]);
  assert.ok(mix.g > mix.r && mix.g > mix.b, "expected greenish, got " + CM.rgbToHex(mix));
  const lime = swatches.find((s) => s.name === "Verde Limão");
  assert.ok(CM.scoreFor(CM.deltaE(mix, CM.hexToRgb(lime.hex))) >= 65);
});

test("intuitive recipes score well and scoring is forgiving", () => {
  const byId = Object.fromEntries(pigments.map((p) => [p.id, p.hex]));
  const score = (recipe, targetName) => {
    const mix = CM.mixPaints(recipe.map(([id, n]) => ({ hex: byId[id], amount: n })));
    const target = swatches.find((s) => s.name === targetName);
    return CM.scoreFor(CM.deltaE(mix, CM.hexToRgb(target.hex)));
  };
  assert.ok(score([["verde", 2], ["amarelo", 2]], "Verde Limão") >= 65);
  assert.ok(score([["vermelho", 1], ["amarelo", 1]], "Laranja Vivo") >= 80);
  assert.ok(score([["magenta", 1], ["branco", 4]], "Rosa Algodão") >= 80);
  // A wrong but reasonable recipe should not be crushed to near zero.
  assert.ok(score([["vermelho", 1], ["azul", 2], ["amarelo", 2]], "Verde Limão") >= 28);
  assert.ok(CM.scoreFor(9) >= 75);
  assert.ok(CM.scoreFor(46) >= 28);
});
