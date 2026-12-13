/* Studio UI. Generation stays in the pure modules; this file only wires
   controls, painting, and downloads. */
(function (PTF) {
  "use strict";

  const $ = function (id) { return document.getElementById(id); };

  const state = {
    biome: PTF.DEFAULT_BIOME,
    seed: PTF.DEFAULT_SEED,
    size: PTF.DEFAULT_SIZE,
    detail: PTF.DEFAULT_DETAIL,
    border: 4,
    palette: PTF.clonePalette(PTF.BIOMES[PTF.DEFAULT_BIOME].palette),
    tool: "paint",
    cols: PTF.MAP_COLS,
    rows: PTF.MAP_ROWS,
    cells: null,
    cache: null,
    painting: false,
    erase: false,
  };

  function borderRange(size) {
    return size === 32 ? { min: 2, max: 8, def: 8 } : { min: 2, max: 4, def: 4 };
  }

  function options() {
    return {
      biome: state.biome,
      seed: state.seed >>> 0,
      size: state.size,
      detail: state.detail,
      border: state.border,
      palette: state.palette,
    };
  }

  function setStatus(text) {
    $("status").textContent = text;
  }

  function fitScale(pxW, pxH, maxW, maxH, cap) {
    const s = Math.floor(Math.min(maxW / pxW, maxH / pxH));
    return Math.max(1, Math.min(cap, s));
  }

  function applyCanvasScale(canvas, scale) {
    canvas.style.width = (canvas.width * scale) + "px";
    canvas.style.height = (canvas.height * scale) + "px";
  }

  function put(canvas, pixels, w, h) {
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels), w, h), 0, 0);
  }

  function sizeGrid(overlay, canvas, cols, rows) {
    const rect = canvas.getBoundingClientRect();
    overlay.style.width = canvas.style.width;
    overlay.style.height = canvas.style.height;
    overlay.style.backgroundSize = (rect.width / cols) + "px " + (rect.height / rows) + "px";
  }

  function rebuildCache() {
    state.cache = PTF.buildCache(options());
  }

  function drawSwatch() {
    const pixels = PTF.renderTile(PTF.FULL_MASK, options());
    const canvas = $("swatch");
    put(canvas, pixels, state.size, state.size);
    canvas.style.width = "48px";
    canvas.style.height = "48px";
  }

  function drawMap() {
    const map = PTF.renderMap(state.cells, state.cols, state.rows, state.cache);
    const canvas = $("map-canvas");
    put(canvas, map.pixels, map.width, map.height);
    const scale = fitScale(map.width, map.height, 1040, 680, 6);
    applyCanvasScale(canvas, scale);
    sizeGrid($("map-grid-overlay"), canvas, state.cols, state.rows);
  }

  function redrawCellNeighborhood(cx, cy) {
    const S = state.cache.size;
    const canvas = $("map-canvas");
    const ctx = canvas.getContext("2d");
    for (let y = cy - 1; y <= cy + 1; y++) {
      for (let x = cx - 1; x <= cx + 1; x++) {
        if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) continue;
        let src;
        if (!state.cells[y * state.cols + x]) src = state.cache.ground;
        else src = state.cache.cache.get(PTF.maskForCell(state.cells, state.cols, state.rows, x, y));
        const img = new ImageData(new Uint8ClampedArray(src), S, S);
        ctx.putImageData(img, x * S, y * S);
      }
    }
  }

  function drawAtlas() {
    const atlas = PTF.renderAtlas(options());
    const canvas = $("atlas-canvas");
    put(canvas, atlas.pixels, atlas.width, atlas.height);
    const scale = state.size === 16 ? 6 : 4;
    applyCanvasScale(canvas, scale);
    sizeGrid($("atlas-grid-overlay"), canvas, PTF.ATLAS_COLS, PTF.ATLAS_ROWS);
    const labels = $("atlas-labels-grid");
    labels.style.width = canvas.style.width;
    labels.innerHTML = "";
    for (let i = 0; i < PTF.ATLAS_COLS * PTF.ATLAS_ROWS; i++) {
      const div = document.createElement("div");
      const tile = PTF.TILES[i];
      div.textContent = tile ? tile.bitmask.toString(16).toUpperCase().padStart(2, "0") : "";
      labels.appendChild(div);
    }
  }

  function drawSeam() {
    const pixels = PTF.renderTile(PTF.FULL_MASK, options());
    const seam = PTF.analyzeSeams(pixels, state.size);
    const preview = PTF.renderSeamPreview(pixels, state.size, seam);
    const canvas = $("seam-canvas");
    put(canvas, preview.pixels, preview.width, preview.height);
    const scale = state.size === 16 ? 8 : 5;
    applyCanvasScale(canvas, scale);
    const score = $("seam-score");
    score.textContent = seam.score + "/100";
    score.className = seam.score >= 90 ? "good" : seam.score >= 70 ? "warn" : "bad";
    $("seam-detail").textContent = seam.flagged === 0
      ? "No wrap discontinuities. The interior tile is seamless."
      : seam.flagged + " of " + seam.total + " wrap edges flagged.";
  }

  function refresh() {
    rebuildCache();
    drawSwatch();
    drawMap();
    drawAtlas();
    drawSeam();
    const opt = PTF.normalizeOptions(options());
    setStatus(PTF.BIOMES[opt.biome].name + " · seed " + opt.seed + " · " + opt.size + "×" + opt.size + " · " + PTF.TILES.length + " tiles");
  }

  function paintAt(event) {
    const canvas = $("map-canvas");
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * canvas.width / state.cache.size);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * canvas.height / state.cache.size);
    if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) return;
    const i = y * state.cols + x;
    const value = state.erase ? 0 : 1;
    if (state.cells[i] === value) return;
    state.cells[i] = value;
    redrawCellNeighborhood(x, y);
  }

  function buildPalette() {
    const root = $("palette");
    root.innerHTML = "";
    const keys = PTF.PALETTE_KEYS;
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i][0];
      const label = keys[i][1];
      const wrap = document.createElement("label");
      wrap.className = "swatch";
      const input = document.createElement("input");
      input.type = "color";
      input.value = state.palette[key];
      input.setAttribute("aria-label", label);
      input.addEventListener("input", function () {
        state.palette[key] = input.value;
        refresh();
      });
      const span = document.createElement("span");
      span.className = "swatch-label";
      span.textContent = label;
      wrap.appendChild(input);
      wrap.appendChild(span);
      root.appendChild(wrap);
    }
  }

  function syncBorderControl() {
    const range = borderRange(state.size);
    const input = $("border");
    input.min = String(range.min);
    input.max = String(range.max);
    if (state.border < range.min || state.border > range.max) state.border = range.def;
    input.value = String(state.border);
    $("border-val").textContent = String(state.border);
  }

  function loadBiome(id) {
    state.biome = id;
    state.palette = PTF.clonePalette(PTF.BIOMES[id].palette);
    buildPalette();
    refresh();
  }

  function downloadBlob(blob, filename) {
    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function downloadText(text, filename, mime) {
    downloadBlob(new Blob([text], { type: mime }), filename);
  }

  function downloadPixels(pixels, w, h, filename, watermark) {
    const copy = new Uint8ClampedArray(pixels);
    if (watermark) PTF.applyWatermark(copy, w, h);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").putImageData(new ImageData(copy, w, h), 0, 0);
    canvas.toBlob(function (blob) {
      downloadBlob(blob, filename);
    });
  }

  function openUpgrade(feature) {
    $("upgrade-lead").textContent = feature + " is included in the Full Offline Edition.";
    $("upgrade").classList.add("open");
  }

  function requireFull(feature) {
    if (PTF.isFullEdition()) return true;
    openUpgrade(feature);
    return false;
  }

  function bindEdition() {
    const full = PTF.isFullEdition();
    const badge = $("edition-badge");
    badge.textContent = full ? "Full Edition" : "Demo";
    badge.classList.toggle("full", full);
    $("demo-banner").hidden = full;
    $("export-clean").hidden = full;
    $("export-png").textContent = full ? "Export PNG" : "Export watermarked PNG";
    const price = PTF.ITCH_PRICE;
    $("demo-banner").innerHTML = full ? "" :
      'Demo build. PNG export carries a subtle watermark. Clean PNG, JSON, Godot 4, and Tiled export ship in the <a data-itch href="#">Full Offline Edition</a> (' + price + ').';
    document.querySelectorAll("[data-itch]").forEach(function (node) {
      node.href = PTF.ITCH_URL;
      node.target = "_blank";
      node.rel = "noopener";
    });
    $("upgrade-price").textContent = price + " on itch.io";
    $("footer-note").innerHTML = full
      ? "Pixel Terrain Forge — Full Offline Edition. Exports reference <code>pixel_terrain_atlas.png</code>."
      : 'Pixel Terrain Forge demo. <a data-itch href="#">Full Offline Edition</a> · ' + price;
    document.querySelectorAll("[data-itch]").forEach(function (node) {
      node.href = PTF.ITCH_URL;
      node.target = "_blank";
      node.rel = "noopener";
    });
  }

  function initBiomes() {
    const select = $("biome");
    PTF.BIOME_ORDER.forEach(function (id) {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = PTF.BIOMES[id].name;
      select.appendChild(option);
    });
    select.value = state.biome;
    select.addEventListener("change", function () { loadBiome(select.value); });
  }

  function init() {
    state.cells = PTF.sampleCells(state.cols, state.rows);
    bindEdition();
    initBiomes();
    buildPalette();
    syncBorderControl();

    $("seed").addEventListener("change", function () {
      const n = Number($("seed").value);
      state.seed = (Number.isFinite(n) ? n : 0) >>> 0;
      $("seed").value = String(state.seed);
      refresh();
    });
    $("randomize").addEventListener("click", function () {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      state.seed = buf[0];
      $("seed").value = String(state.seed);
      refresh();
    });
    $("detail").addEventListener("input", function () {
      state.detail = Number($("detail").value);
      $("detail-val").textContent = String(state.detail);
      refresh();
    });
    $("border").addEventListener("input", function () {
      state.border = Number($("border").value);
      $("border-val").textContent = String(state.border);
      refresh();
    });
    function setSize(size) {
      state.size = size;
      $("size-16").classList.toggle("active", size === 16);
      $("size-32").classList.toggle("active", size === 32);
      $("size-16").setAttribute("aria-pressed", size === 16 ? "true" : "false");
      $("size-32").setAttribute("aria-pressed", size === 32 ? "true" : "false");
      syncBorderControl();
      refresh();
    }
    $("size-16").addEventListener("click", function () { setSize(16); });
    $("size-32").addEventListener("click", function () { setSize(32); });
    $("reset-palette").addEventListener("click", function () { loadBiome(state.biome); });
    $("reset-map").addEventListener("click", function () {
      state.cells = PTF.sampleCells(state.cols, state.rows);
      drawMap();
      setStatus("Sample island restored");
    });
    $("clear-map").addEventListener("click", function () {
      state.cells = new Uint8Array(state.cols * state.rows);
      drawMap();
      setStatus("Map cleared");
    });

    function setTool(tool) {
      state.tool = tool;
      $("tool-paint").classList.toggle("active", tool === "paint");
      $("tool-erase").classList.toggle("active", tool === "erase");
      $("tool-paint").setAttribute("aria-pressed", tool === "paint" ? "true" : "false");
      $("tool-erase").setAttribute("aria-pressed", tool === "erase" ? "true" : "false");
    }
    $("tool-paint").addEventListener("click", function () { setTool("paint"); });
    $("tool-erase").addEventListener("click", function () { setTool("erase"); });

    const map = $("map-canvas");
    map.addEventListener("contextmenu", function (event) { event.preventDefault(); });
    map.addEventListener("pointerdown", function (event) {
      state.painting = true;
      state.erase = event.button === 2 || event.shiftKey || state.tool === "erase";
      map.setPointerCapture(event.pointerId);
      paintAt(event);
    });
    map.addEventListener("pointermove", function (event) {
      if (!state.painting) return;
      paintAt(event);
    });
    map.addEventListener("pointerup", function () { state.painting = false; });
    map.addEventListener("pointercancel", function () { state.painting = false; });

    $("map-grid").addEventListener("change", function () {
      $("map-grid-overlay").hidden = !$("map-grid").checked;
    });
    $("atlas-grid").addEventListener("change", function () {
      $("atlas-grid-overlay").hidden = !$("atlas-grid").checked;
    });
    $("atlas-labels").addEventListener("change", function () {
      $("atlas-labels-grid").hidden = !$("atlas-labels").checked;
    });

    document.querySelectorAll(".tabs button").forEach(function (button) {
      button.addEventListener("click", function () {
        const tab = button.getAttribute("data-tab");
        document.querySelectorAll(".tabs button").forEach(function (other) {
          const on = other === button;
          other.classList.toggle("active", on);
          other.setAttribute("aria-selected", on ? "true" : "false");
        });
        document.querySelectorAll(".view").forEach(function (view) {
          view.classList.toggle("active", view.id === "view-" + tab);
        });
        if (tab === "atlas") sizeGrid($("atlas-grid-overlay"), $("atlas-canvas"), PTF.ATLAS_COLS, PTF.ATLAS_ROWS);
        if (tab === "map") sizeGrid($("map-grid-overlay"), $("map-canvas"), state.cols, state.rows);
      });
    });

    $("export-png").addEventListener("click", function () {
      const atlas = PTF.renderAtlas(options());
      const watermark = !PTF.isFullEdition();
      downloadPixels(atlas.pixels, atlas.width, atlas.height, PTF.PNG_NAME, watermark);
      setStatus(watermark ? "Downloaded watermarked " + PTF.PNG_NAME : "Downloaded " + PTF.PNG_NAME);
    });
    $("export-clean").addEventListener("click", function () {
      if (!requireFull("A watermark-free PNG atlas")) return;
      const atlas = PTF.renderAtlas(options());
      downloadPixels(atlas.pixels, atlas.width, atlas.height, PTF.PNG_NAME, false);
    });
    $("export-json").addEventListener("click", function () {
      if (!requireFull("The JSON bitmask mapping")) return;
      downloadText(JSON.stringify(PTF.buildMapping(options()), null, 2), PTF.JSON_NAME, "application/json");
      setStatus("Downloaded " + PTF.JSON_NAME);
    });
    $("export-tres").addEventListener("click", function () {
      if (!requireFull("The Godot 4 TileSet")) return;
      downloadText(PTF.buildTres(options()), PTF.TRES_NAME, "text/plain");
      setStatus("Downloaded " + PTF.TRES_NAME);
    });
    $("export-tsx").addEventListener("click", function () {
      if (!requireFull("The Tiled wangset")) return;
      downloadText(PTF.buildTsx(options()), PTF.TSX_NAME, "text/xml");
      setStatus("Downloaded " + PTF.TSX_NAME);
    });

    $("upgrade-close").addEventListener("click", function () {
      $("upgrade").classList.remove("open");
    });
    $("upgrade").addEventListener("click", function (event) {
      if (event.target === $("upgrade")) $("upgrade").classList.remove("open");
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") $("upgrade").classList.remove("open");
      if (event.key === "r" && event.target.tagName !== "INPUT" && event.target.tagName !== "SELECT") {
        $("randomize").click();
      }
    });

    refresh();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(globalThis.PTF = globalThis.PTF || {});
