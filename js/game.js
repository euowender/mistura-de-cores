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

  function drawPalette() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (drops.length === 0) return;
    const mix = currentMix();
    const mixHex = CM.rgbToHex(mix);
    // Base pool of mixed paint.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(360, 270, 300, 205, 0, 0, Math.PI * 2);
    ctx.fillStyle = mixHex;
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.restore();
    // Strokes of each drop, swirling toward the mix.
    drops.forEach((drop, i) => {
      const rand = mulberry(drop.seed);
      ctx.save();
      ctx.strokeStyle = drop.hex;
      ctx.globalAlpha = 0.18;
      ctx.lineCap = "round";
      for (let s = 0; s < 3; s++) {
        ctx.lineWidth = 10 + rand() * 16;
        ctx.beginPath();
        const cx = drop.x + (rand() - 0.5) * 120;
        const cy = drop.y + (rand() - 0.5) * 90;
        ctx.moveTo(cx - 90 + rand() * 60, cy + 40 - rand() * 80);
        ctx.quadraticCurveTo(cx, cy - 70 + rand() * 60, cx + 90 - rand() * 60, cy + 30 - rand() * 60);
        ctx.stroke();
      }
      ctx.restore();
      void i;
    });
    // Gloss.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(255, 165, 150, 52, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.20)";
    ctx.fill();
    ctx.restore();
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
    drops.push({
      pigmentId: pigment.id,
      hex: pigment.hex,
      x: 170 + Math.random() * 380,
      y: 150 + Math.random() * 240,
      seed: Math.floor(Math.random() * 1e9),
    });
    render();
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
    btn.querySelector(".blob").style.background = pigment.hex;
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
    $("result").hidden = false;
    render();
    $("result").scrollIntoView({ behavior: "smooth", block: "nearest" });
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
