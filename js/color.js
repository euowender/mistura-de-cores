"use strict";
/*
 * Color mixing model.
 *
 * Paint mixing is subtractive: each pigment absorbs part of the light, so
 * mixing two paints rarely gives the plain average of their RGB values.
 * We approximate it per channel as the geometric mean of two averages:
 * a weighted geometric mean (the subtractive part, complementary colors
 * darken each other) and a weighted average in linear RGB (the part that
 * keeps pastels reachable with white). Mixing a color with itself still
 * returns the same color.
 *
 * Scoring uses CIE76 Delta E over CIELAB, so equal score steps feel like
 * equal visual steps to the eye.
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
  function mixPaints(drops) {
    const usable = (drops || []).filter((d) => d && d.amount > 0);
    if (usable.length === 0) return null;
    const total = usable.reduce((sum, d) => sum + d.amount, 0);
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

  // 100 is a perfect match. Delta E near 2 is barely visible, near 10 is
  // clearly off, near 30 is a different color family.
  function scoreFor(delta) {
    return Math.max(0, Math.min(100, Math.round(100 * Math.exp(-delta / 26))));
  }

  function gradeFor(score) {
    if (score >= 95) return "Perfeita";
    if (score >= 88) return "Quase idêntica";
    if (score >= 75) return "Muito perto";
    if (score >= 58) return "No caminho";
    if (score >= 38) return "Longe ainda";
    return "Outra cor";
  }

  return { hexToRgb, rgbToHex, mixPaints, rgbToLab, deltaE, scoreFor, gradeFor };
});
