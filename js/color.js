"use strict";
/*
 * Color mixing model.
 *
 * Two paint-like approximations are blended:
 *
 * 1. A subtractive average: per channel, the geometric mean of a weighted
 *    geometric mean (complementary colors darken each other) and a weighted
 *    average in linear RGB (pastels stay reachable with white).
 * 2. A spectral Kubelka-Munk mix: each pigment gets an approximate
 *    reflectance curve built from its RGB values, the curves are mixed with
 *    the single-constant Kubelka-Munk equation, and the result is sampled
 *    back to RGB. This is what makes blue + yellow reflect green instead of
 *    turning into gray-brown mud, the way real paint behaves. The KM
 *    exponent is softened (0.45) so mixes stay lighter and more forgiving
 *    than real paint: this is a game for laypeople, not a paint simulator.
 *
 * The blend is 65% subtractive average, 35% spectral. Mixing a color with
 * itself still returns the same color.
 *
 * Scoring uses CIE76 Delta E over CIELAB, mapped generously: getting the
 * right family with a reasonable recipe should already feel rewarding.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ColorMix = factory();
})(typeof self !== "undefined" ? self : this, function () {
  function hexToRgb(hex) {
    const clean = String(hex).replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) throw new Error("invalid hex color: " + hex);
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }

  function rgbToHex(rgb) {
    const part = (v) =>
      Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
    return ("#" + part(rgb.r) + part(rgb.g) + part(rgb.b)).toUpperCase();
  }

  // drops: array of { hex, amount } with amount > 0.
  function mixSubtractive(usable, total) {
    const channel = (key) => {
      let logSum = 0;
      let linearSum = 0;
      for (const drop of usable) {
        const value = Math.max(hexToRgb(drop.hex)[key], 1) / 255;
        const weight = drop.amount / total;
        logSum += weight * Math.log(value);
        linearSum += weight * Math.pow(value, 2.2);
      }
      const subtractive = Math.exp(logSum);
      const linear = Math.pow(linearSum, 1 / 2.2);
      return Math.sqrt(subtractive * linear) * 255;
    };
    return { r: channel("r"), g: channel("g"), b: channel("b") };
  }

  // Approximate reflectance curve: RGB values act as reflectance nodes at
  // 450nm (blue), 540nm (green) and 650nm (red), cosine-interpolated.
  const BANDS = [];
  for (let wl = 400; wl <= 700; wl += 20) BANDS.push(wl);

  function reflectance(rgb) {
    const nodes = [[400, rgb.b], [450, rgb.b], [540, rgb.g], [650, rgb.r], [700, rgb.r]];
    return BANDS.map((wl) => {
      let i = 0;
      while (i < nodes.length - 2 && wl > nodes[i + 1][0]) i++;
      const [x0, y0] = nodes[i];
      const [x1, y1] = nodes[i + 1];
      let t = (wl - x0) / (x1 - x0);
      t = (1 - Math.cos(t * Math.PI)) / 2;
      return Math.max(0.015, Math.min(1, (y0 + (y1 - y0) * t) / 255));
    });
  }

  function sampleBand(curve, wl) {
    const i = BANDS.findIndex((b) => b >= wl);
    if (BANDS[i] === wl) return curve[i];
    const t = (wl - BANDS[i - 1]) / 20;
    return curve[i - 1] + (curve[i] - curve[i - 1]) * t;
  }

  const KM_POWER = 0.45;

  function mixSpectral(usable, total) {
    const ks = BANDS.map(() => 0);
    for (const drop of usable) {
      const curve = reflectance(hexToRgb(drop.hex));
      const weight = drop.amount / total;
      curve.forEach((r, i) => {
        ks[i] += weight * Math.pow(((1 - r) * (1 - r)) / (2 * r), KM_POWER);
      });
    }
    const curve = ks.map((k) => {
      const kk = Math.pow(k, 1 / KM_POWER);
      return 1 + kk - Math.sqrt(kk * kk + 2 * kk);
    });
    return {
      r: sampleBand(curve, 650) * 255,
      g: sampleBand(curve, 540) * 255,
      b: sampleBand(curve, 450) * 255,
    };
  }

  function mixPaints(drops) {
    const usable = (drops || []).filter((d) => d && d.amount > 0);
    if (usable.length === 0) return null;
    const total = usable.reduce((sum, d) => sum + d.amount, 0);
    const base = mixSubtractive(usable, total);
    const spectral = mixSpectral(usable, total);
    const t = 0.35;
    return {
      r: base.r + (spectral.r - base.r) * t,
      g: base.g + (spectral.g - base.g) * t,
      b: base.b + (spectral.b - base.b) * t,
    };
  }

  function rgbToLab(rgb) {
    const pivot = (v) => {
      const s = v / 255;
      return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    const r = pivot(rgb.r), g = pivot(rgb.g), b = pivot(rgb.b);
    let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
    let y = r * 0.2126 + g * 0.7152 + b * 0.0722;
    let z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    x = f(x); y = f(y); z = f(z);
    return { l: 116 * y - 16, a: 500 * (x - y), b: 200 * (y - z) };
  }

  function deltaE(rgbA, rgbB) {
    const a = rgbToLab(rgbA), b = rgbToLab(rgbB);
    return Math.sqrt((a.l - b.l) ** 2 + (a.a - b.a) ** 2 + (a.b - b.b) ** 2);
  }

  // 100 is a perfect match. The curve is generous on purpose: Delta E near
  // 9 (right family, slightly off) still scores about 80, and a wrong but
  // reasonable recipe lands around 30 instead of near zero.
  function scoreFor(delta) {
    return Math.max(0, Math.min(100, Math.round(100 * Math.exp(-delta / 40))));
  }

  function gradeFor(score) {
    if (score >= 90) return "Perfeita";
    if (score >= 80) return "Quase idêntica";
    if (score >= 65) return "Muito perto";
    if (score >= 48) return "No caminho";
    if (score >= 30) return "Longe ainda";
    return "Outra cor";
  }

  return { hexToRgb, rgbToHex, mixPaints, rgbToLab, deltaE, scoreFor, gradeFor };
});
