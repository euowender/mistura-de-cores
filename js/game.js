"use strict";
(function () {
  const { pigments, swatches } = window.ColorCatalog;
  const CM = window.ColorMix;
  const $ = (id) => document.getElementById(id);

  const store = {
    read(key, fallback) {
      try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
      catch { return fallback; }
    },
    write(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    },
  };

  const storedBest = store.read("mistura-best", {});
  let best = storedBest && typeof storedBest === "object" && !Array.isArray(storedBest) ? storedBest : {};
  const storedRounds = store.read("mistura-rounds", 0);
  let rounds = Number.isFinite(storedRounds) ? storedRounds : 0;
  let target = swatches[0];
  let drops = []; // { pigmentId, hex, x, y, seed }
  let submitted = false;

  const canvas = $("canvas");
  const ctx = canvas.getContext("2d");

  function counts() {
    const map = {};
    for (const d of drops) map[d.pigmentId] = (map[d.pigmentId] || 0) + 1;
    return map;
  }

  function currentMix() {
    const map = counts();
    return CM.mixPaints(
      pigments.filter((p) => map[p.id]).map((p) => ({ hex: p.hex, amount: map[p.id] }))
    );
  }

  // Organic paint pool: a wobbly blob, smaller than the card, with the
  // mixed color flat and clear to judge, subtle swirls and droplets of
  // each pigment around the edge.
  const POOL_WOBBLE = [1.02, 0.92, 1.07, 0.95, 1.05, 0.91, 1.08, 0.96, 1.03, 0.93, 1.06, 0.97];

  function poolPath(cx, cy, rx, ry) {
    const pts = POOL_WOBBLE.map((w, i) => {
      const a = (i / POOL_WOBBLE.length) * Math.PI * 2;
      return [cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w];
    });
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const [nx, ny] = pts[(i + 1) % pts.length];
      const mx = (x + nx) / 2, my = (y + ny) / 2;
      if (i === 0) ctx.moveTo(mx, my);
      else {
        const [px, py] = pts[i];
        ctx.quadraticCurveTo(px, py, mx, my);
      }
    });
    const [fx, fy] = pts[0];
    const [lx, ly] = pts[pts.length - 1];
    ctx.quadraticCurveTo(fx, fy, (fx + pts[1][0]) / 2, (fy + pts[1][1]) / 2);
    void lx; void ly;
    ctx.closePath();
  }

  function drawPalette() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cx = canvas.width / 2, cy = canvas.height / 2;
    if (drops.length === 0) {
      ctx.save();
      poolPath(cx, cy, 205, 118);
      ctx.strokeStyle = "rgba(111,106,94,0.35)";
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 9]);
      ctx.stroke();
      ctx.restore();
      return;
    }
    const mix = currentMix();
    const mixHex = CM.rgbToHex(mix);
    const grow = Math.min(1, drops.length / 14);
    const rx = 182 + grow * 40, ry = 112 + grow * 24;
    // Soft shadow under the pool.
    ctx.save();
    poolPath(cx, cy + 12, rx, ry);
    ctx.fillStyle = "rgba(60,45,20,0.16)";
    ctx.fill();
    ctx.restore();
    // The pool itself: flat mixed color, easy to judge against the target.
    ctx.save();
    poolPath(cx, cy, rx, ry);
    ctx.fillStyle = mixHex;
    ctx.fill();
    ctx.clip();
    // Gentle swirls, light and dark, like paint still being stirred.
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.strokeStyle = i % 2 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
      ctx.lineWidth = 30 - i * 6;
      ctx.lineCap = "round";
      const yy = cy - ry * 0.45 + i * ry * 0.45;
      ctx.moveTo(cx - rx * 0.75, yy + 16);
      ctx.bezierCurveTo(cx - rx * 0.25, yy - 26, cx + rx * 0.25, yy + 26, cx + rx * 0.75, yy - 14);
      ctx.stroke();
    }
    // Gloss.
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.38, cy - ry * 0.52, rx * 0.34, ry * 0.20, -0.45, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.20)";
    ctx.fill();
    ctx.restore();
    // Droplets of each pigment around the pool.
    drops.forEach((drop) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, drop.r, 0, Math.PI * 2);
      ctx.fillStyle = drop.hex;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(drop.x - drop.r * 0.3, drop.y - drop.r * 0.35, drop.r * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fill();
      ctx.restore();
    });
  }

  function mulberry(seed) {
    let t = seed >>> 0;
    return function () {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function render() {
    $("target-swatch").style.background = target.hex;
    $("target-name").textContent = target.name;
    $("target-hex").textContent = target.hex;
    const b = best[target.hex];
    $("target-best").textContent = b ? "Melhor: " + b + " pts" : "Melhor: ainda não";
    $("rounds").textContent = rounds;

    const map = counts();
    document.querySelectorAll(".pigment").forEach((el) => {
      el.disabled = submitted;
      const n = map[el.dataset.id] || 0;
      el.classList.toggle("has", n > 0);
      el.querySelector(".count").textContent = n;
    });

    const mix = currentMix();
    $("palette-empty").hidden = drops.length > 0;
    $("current").hidden = !mix;
    if (mix) {
      const hex = CM.rgbToHex(mix);
      $("current-dot").style.background = hex;
      $("current-hex").textContent = hex;
      $("drops-count").textContent = drops.length + (drops.length === 1 ? " gota" : " gotas");
    }
    $("pigments").hidden = submitted;
    document.querySelector(".actions").hidden = submitted;
    $("undo").disabled = drops.length === 0 || submitted;
    $("clear").disabled = drops.length === 0 || submitted;
    $("submit").disabled = drops.length === 0 || submitted;
    drawPalette();
  }

  function newRound(swatch) {
    target = swatch || swatches[Math.floor(Math.random() * swatches.length)];
    drops = [];
    submitted = false;
    $("result").hidden = true;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function addDrop(pigment) {
    if (submitted) return;
    const angle = Math.random() * Math.PI * 2;
    const dist = 0.98 + Math.random() * 0.14;
    drops.push({
      pigmentId: pigment.id,
      hex: pigment.hex,
      x: canvas.width / 2 + Math.cos(angle) * 248 * dist,
      y: canvas.height / 2 + Math.sin(angle) * 148 * dist,
      r: 8 + Math.random() * 5,
    });
    render();
  }


  // One friendly hint after submitting, based on how the mix missed.
  function hintFor(mix, score) {
    if (score >= 80) return "Mandou bem. Essa receita fica guardada no seu recorde.";
    const mine = CM.rgbToLab(mix);
    const goal = CM.rgbToLab(CM.hexToRgb(target.hex));
    const map = counts();
    const hue = (lab) => Math.atan2(lab.b, lab.a) * 180 / Math.PI;
    const goalHue = hue(goal), myHue = hue(mine);
    const goalChroma = Math.hypot(goal.a, goal.b);
    if (goalChroma > 18 && goalHue > 100 && goalHue < 175 && map.vermelho) {
      return "Dica: verde nasce de azul + amarelo, ou verde + amarelo. Vermelho suja o verde.";
    }
    if (mine.l < goal.l - 14) return "Dica: ficou escura. Pinga branco para clarear sem mudar a cor.";
    if (mine.l > goal.l + 14) return "Dica: ficou clara demais. Mais pigmento, ou uma gota de preto.";
    let diff = goalHue - myHue;
    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;
    if (goalChroma > 15 && Math.abs(diff) > 35) {
      const names = { vermelho: 40, amarelo: 95, verde: 140, ciano: -165, azul: -60, magenta: -20 };
      let bestId = null, bestDist = 1e9;
      for (const [id, h] of Object.entries(names)) {
        let d = Math.abs(h - goalHue); if (d > 180) d = 360 - d;
        if (d < bestDist) { bestDist = d; bestId = id; }
      }
      const pigment = pigments.find((p) => p.id === bestId);
      return "Dica: puxa mais para " + pigment.name.toLowerCase() + ". Pinga mais " + pigment.name.toLowerCase() + " na próxima.";
    }
    if (Math.hypot(mine.a, mine.b) < goalChroma - 14) {
      return "Dica: ficou apagada. Mais pigmento vivo e menos branco ou preto.";
    }
    return "Dica: você está na família certa. Ajusta uma gota por vez.";
  }

  // Pigment buttons.
  const pigmentBox = $("pigments");
  for (const pigment of pigments) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pigment";
    btn.dataset.id = pigment.id;
    btn.setAttribute("aria-label", "Pingar " + pigment.name);
    btn.innerHTML =
      '<span class="count">0</span><span class="blob"></span><span class="pname"></span>';
    btn.style.setProperty("--pigment", pigment.hex);
    btn.querySelector(".pname").textContent = pigment.name;
    btn.addEventListener("click", () => addDrop(pigment));
    pigmentBox.appendChild(btn);
  }

  $("undo").addEventListener("click", () => { drops.pop(); render(); });
  $("clear").addEventListener("click", () => { drops = []; render(); });
  $("skip").addEventListener("click", () => {
    let next = target;
    while (next === target) next = swatches[Math.floor(Math.random() * swatches.length)];
    newRound(next);
  });

  $("submit").addEventListener("click", () => {
    const mix = currentMix();
    if (!mix) return;
    submitted = true;
    rounds += 1;
    store.write("mistura-rounds", rounds);
    const delta = CM.deltaE(mix, CM.hexToRgb(target.hex));
    const score = CM.scoreFor(delta);
    const isBest = !best[target.hex] || score > best[target.hex];
    if (isBest) {
      best[target.hex] = score;
      store.write("mistura-best", best);
    }
    $("result-points").textContent = score;
    $("result-grade").textContent = CM.gradeFor(score);
    $("result-detail").textContent =
      "Distância de cor " + delta.toFixed(1) + " (0 é idêntica)" +
      (isBest ? ". Novo recorde nesta cor." : ". Seu melhor: " + best[target.hex] + " pts.");
    $("compare-target").style.background = target.hex;
    $("compare-target-hex").textContent = target.hex;
    $("compare-mine").style.background = CM.rgbToHex(mix);
    $("compare-mine-hex").textContent = CM.rgbToHex(mix);
    const map = counts();
    $("result-recipe").textContent =
      "Receita: " +
      pigments.filter((p) => map[p.id]).map((p) => map[p.id] + "x " + p.name).join(", ");
    $("result-dica").textContent = hintFor(mix, score);
    $("result").hidden = false;
    render();
    $("result-grade").focus({ preventScroll: true });
  });

  $("retry").addEventListener("click", () => newRound(target));
  $("next").addEventListener("click", () => {
    let next = target;
    while (next === target) next = swatches[Math.floor(Math.random() * swatches.length)];
    newRound(next);
  });

  // Swatch book.
  const categories = ["Todas", ...new Set(swatches.map((s) => s.category))];
  let activeFilter = "Todas";
  const filtersBox = $("filters");
  for (const category of categories) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "filter" + (category === activeFilter ? " active" : "");
    btn.setAttribute("aria-pressed", category === activeFilter ? "true" : "false");
    btn.textContent = category;
    btn.addEventListener("click", () => {
      activeFilter = category;
      filtersBox.querySelectorAll(".filter").forEach((el) => {
        el.classList.toggle("active", el.textContent === category);
        el.setAttribute("aria-pressed", el.textContent === category ? "true" : "false");
      });
      renderBook();
    });
    filtersBox.appendChild(btn);
  }

  function renderBook() {
    const grid = $("swatch-grid");
    grid.innerHTML = "";
    for (const swatch of swatches) {
      if (activeFilter !== "Todas" && swatch.category !== activeFilter) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch";
      btn.innerHTML =
        '<span class="chip"></span><span class="sname"></span>' +
        '<span class="smeta"></span><span class="sbest"></span>';
      btn.querySelector(".chip").style.background = swatch.hex;
      btn.querySelector(".sname").textContent = swatch.name;
      btn.querySelector(".smeta").textContent = swatch.hex + " · " + swatch.category;
      btn.querySelector(".sbest").textContent = best[swatch.hex]
        ? "Melhor: " + best[swatch.hex] + " pts"
        : "Ainda não jogada";
      btn.addEventListener("click", () => { closeBook(); newRound(swatch); });
      grid.appendChild(btn);
    }
  }

  function openBook() {
    renderBook();
    $("book").hidden = false;
    $("sheet-backdrop").hidden = false;
    document.body.style.overflow = "hidden";
    $("close-book").focus();
  }
  function closeBook() {
    $("book").hidden = true;
    $("sheet-backdrop").hidden = true;
    document.body.style.overflow = "";
    $("open-book").focus();
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("book").hidden) closeBook();
  });
  $("open-book").addEventListener("click", openBook);
  $("close-book").addEventListener("click", closeBook);
  $("sheet-backdrop").addEventListener("click", closeBook);

  // Deep links used by screenshots and sharing: ?cor=HEX&gotas=azul:2,branco:3&enviar=1&catalogo=1
  const params = new URLSearchParams(location.search);
  const wanted = (params.get("cor") || "").toUpperCase().replace(/^#?/, "#");
  const byHex = swatches.find((s) => s.hex === wanted);
  newRound(byHex || swatches[Math.floor(Math.random() * swatches.length)]);
  const recipe = params.get("gotas");
  if (recipe) {
    let budget = 100;
    for (const part of recipe.split(",")) {
      const [id, n] = part.split(":");
      const pigment = pigments.find((p) => p.id === id);
      if (!pigment) continue;
      const count = Math.min(Number(n) || 1, 30, budget);
      for (let i = 0; i < count; i++) addDrop(pigment);
      budget -= count;
      if (budget <= 0) break;
    }
  }
  if (params.get("enviar") === "1" && drops.length) $("submit").click();
  if (params.get("catalogo") === "1") openBook();
})();
