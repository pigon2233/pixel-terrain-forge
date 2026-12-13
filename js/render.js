/* Tile renderer.
   1. Build a crisp blob mask from the 8-neighbor bitmask (rounded outer
      corners, circular inner-corner bites, corner-gated diagonals).
   2. Scallop organic biomes with a periodic wave so the silhouette reads
      as grass, snow, or shoreline instead of a geometric blob.
   3. Fill with palette-only colors. Interior texture is toroidal, so the
      fully surrounded tile repeats with no hard seam. */
(function (PTF) {
  "use strict";

  function normalize(options) {
    const size = options.size === 32 ? 32 : 16;
    const biome = PTF.BIOMES[options.biome] ? options.biome : "lush";
    const seed = (options.seed >>> 0);
    let detail = options.detail | 0;
    if (detail < 0) detail = 0;
    if (detail > 100) detail = 100;
    const maxB = size >> 2;
    let border = options.border | 0;
    if (!border) border = maxB;
    if (border < 2) border = 2;
    if (border > maxB) border = maxB;
    const palette = options.palette || PTF.BIOMES[biome].palette;
    return { size: size, biome: biome, seed: seed, detail: detail, border: border, palette: palette };
  }

  function hexToRgb(hex) {
    const h = hex.charAt(0) === "#" ? hex.slice(1) : hex;
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }

  function paletteRgb(palette) {
    const rgb = {};
    const keys = PTF.PALETTE_KEYS;
    for (let i = 0; i < keys.length; i++) {
      rgb[keys[i][0]] = hexToRgb(palette[keys[i][0]]);
    }
    return rgb;
  }

  function clamp01(v) {
    if (v < 0) return 0;
    if (v > 1) return 1;
    return v;
  }

  function ramp(t, x, y, colors) {
    const n = colors.length;
    /* Tiny hash grain, not ordered dither — Bayer grids read as a checkerboard. */
    const grain = (PTF.hash01(x, y, 0x51f00d) - 0.5) * 0.06;
    let v = t + grain;
    if (v < 0) v = 0;
    if (v > 0.999) v = 0.999;
    return colors[(v * n) | 0];
  }

  function flagsFromMask(mask) {
    const g = PTF.gateMask(mask);
    const n = PTF.decodeMask(g);
    return {
      mask: g,
      n: n.top,
      ne: n.topRight,
      e: n.right,
      se: n.bottomRight,
      s: n.bottom,
      sw: n.bottomLeft,
      w: n.left,
      nw: n.topLeft,
    };
  }

  function dist2(x, y, cx, cy) {
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    return dx * dx + dy * dy;
  }

  function keepOuterCorner(x, y, S, B, f) {
    const r = B;
    const r2 = r * r;
    const px = x + 0.5;
    const py = y + 0.5;

    if (!f.n && !f.e) {
      const ax = S - 2 * B;
      const ay = 2 * B;
      if (px > ax && py < ay) {
        const dx = px - ax;
        const dy = py - ay;
        if (dx * dx + dy * dy > r2) return false;
      }
    }
    if (!f.n && !f.w) {
      const ax = 2 * B;
      const ay = 2 * B;
      if (px < ax && py < ay) {
        const dx = px - ax;
        const dy = py - ay;
        if (dx * dx + dy * dy > r2) return false;
      }
    }
    if (!f.s && !f.e) {
      const ax = S - 2 * B;
      const ay = S - 2 * B;
      if (px > ax && py > ay) {
        const dx = px - ax;
        const dy = py - ay;
        if (dx * dx + dy * dy > r2) return false;
      }
    }
    if (!f.s && !f.w) {
      const ax = 2 * B;
      const ay = S - 2 * B;
      if (px < ax && py > ay) {
        const dx = px - ax;
        const dy = py - ay;
        if (dx * dx + dy * dy > r2) return false;
      }
    }
    return true;
  }

  function baseInside(x, y, S, B, f) {
    const lx = x < B;
    const rx = x >= S - B;
    const ty = y < B;
    const by = y >= S - B;
    let filled = true;
    if (ty && !f.n) filled = false;
    if (by && !f.s) filled = false;
    if (lx && !f.w) filled = false;
    if (rx && !f.e) filled = false;
    if (!filled) return false;

    const r2 = B * B;
    if (ty && rx && f.n && f.e && !f.ne && dist2(x, y, S, 0) < r2) return false;
    if (by && rx && f.s && f.e && !f.se && dist2(x, y, S, S) < r2) return false;
    if (by && lx && f.s && f.w && !f.sw && dist2(x, y, 0, S) < r2) return false;
    if (ty && lx && f.n && f.w && !f.nw && dist2(x, y, 0, 0) < r2) return false;
    return keepOuterCorner(x, y, S, B, f);
  }

  function sampleSrc(src, x, y, S, f) {
    if (x >= 0 && y >= 0 && x < S && y < S) return src[y * S + x] === 1;
    if (x < 0) return f.w;
    if (x >= S) return f.e;
    if (y < 0) return f.n;
    if (y >= S) return f.s;
    return false;
  }

  function frozenEdge(x, y, S, f) {
    if (y === 0 && f.n) return true;
    if (y === S - 1 && f.s) return true;
    if (x === 0 && f.w) return true;
    if (x === S - 1 && f.e) return true;
    return false;
  }

  function isBoundary(src, x, y, S, f) {
    const here = sampleSrc(src, x, y, S, f);
    return sampleSrc(src, x - 1, y, S, f) !== here
      || sampleSrc(src, x + 1, y, S, f) !== here
      || sampleSrc(src, x, y - 1, S, f) !== here
      || sampleSrc(src, x, y + 1, S, f) !== here;
  }

  function waveAt(x, y, S, seed) {
    const phase1 = PTF.hash01(1, 7, seed + 17) * Math.PI * 2;
    const phase2 = PTF.hash01(3, 11, seed + 29) * Math.PI * 2;
    const s1 = Math.sin((x / S) * Math.PI * 4 + phase1);
    const s2 = Math.sin((y / S) * Math.PI * 6 + phase2);
    return s1 * 0.65 + s2 * 0.35;
  }

  function scallop(inside, S, B, f, seed, detail, biome) {
    if (detail < 6) return;
    const src = inside.slice();
    const organicTop = biome === "lush" || biome === "snow";
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        if (frozenEdge(x, y, S, f)) continue;
        if (x > B + 1 && y > B + 1 && x < S - B - 2 && y < S - B - 2) continue;
        if (!isBoundary(src, x, y, S, f)) continue;
        const i = y * S + x;
        const w = waveAt(x, y, S, seed);
        const here = src[i] === 1;
        const topFacing = here && !sampleSrc(src, x, y - 1, S, f);
        let thresh = biome === "water" ? 0.62 : 0.5;
        if (organicTop && topFacing) thresh = 0.28;
        if (here && w < -thresh) inside[i] = 0;
        else if (!here && w > thresh && (
          sampleSrc(src, x - 1, y, S, f) || sampleSrc(src, x + 1, y, S, f)
          || sampleSrc(src, x, y - 1, S, f) || sampleSrc(src, x, y + 1, S, f)
        )) inside[i] = 1;
      }
    }
    if (S < 32 || detail < 35) return;
    const mid = inside.slice();
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        if (frozenEdge(x, y, S, f)) continue;
        if (!isBoundary(mid, x, y, S, f)) continue;
        const i = y * S + x;
        const w = waveAt(x + 2, y + 1, S, seed + 4);
        const here = mid[i] === 1;
        if (here && w < -0.72) inside[i] = 0;
        else if (!here && w > 0.72) inside[i] = 1;
      }
    }
  }

  function addTufts(inside, tuft, S, B, f, seed, detail, biome) {
    const density = 0.1 + (detail / 100) * 0.28;
    if (biome === "lush" && !f.n) {
      for (let x = 0; x < S; x++) {
        if (PTF.hash01(x, 3, seed + 77) > density) continue;
        let top = -1;
        for (let y = 0; y < S; y++) {
          if (inside[y * S + x]) { top = y; break; }
        }
        if (top <= 0) continue;
        const y1 = top - 1;
        if (frozenEdge(x, y1, S, f) || inside[y1 * S + x]) continue;
        const tall = y1 > 0 && PTF.hash01(x, 9, seed + 79) < 0.62 && !frozenEdge(x, y1 - 1, S, f);
        if (tall && !inside[(y1 - 1) * S + x]) {
          inside[y1 * S + x] = 1;
          tuft[y1 * S + x] = 1;
          inside[(y1 - 1) * S + x] = 1;
          tuft[(y1 - 1) * S + x] = 2;
        } else {
          inside[y1 * S + x] = 1;
          tuft[y1 * S + x] = 2;
        }
      }
    }
    if (biome === "lush" && detail > 20) {
      growSideTufts(inside, tuft, S, f, seed, density * 0.45, !f.w, true);
      growSideTufts(inside, tuft, S, f, seed + 13, density * 0.45, !f.e, false);
    }
    if (biome === "snow" && !f.s) {
      for (let x = 0; x < S; x++) {
        if (PTF.hash01(x, 5, seed + 81) > density * 0.85) continue;
        let bottom = -1;
        for (let y = S - 1; y >= 0; y--) {
          if (inside[y * S + x]) { bottom = y; break; }
        }
        if (bottom < 0 || bottom >= S - 1) continue;
        const y1 = bottom + 1;
        if (frozenEdge(x, y1, S, f) || inside[y1 * S + x]) continue;
        inside[y1 * S + x] = 1;
        tuft[y1 * S + x] = 1;
        if (y1 + 1 < S && PTF.hash01(x, 6, seed + 82) < 0.4 && !frozenEdge(x, y1 + 1, S, f) && !inside[(y1 + 1) * S + x]) {
          inside[(y1 + 1) * S + x] = 1;
          tuft[(y1 + 1) * S + x] = 2;
        }
      }
    }
  }

  function growSideTufts(inside, tuft, S, f, seed, density, active, left) {
    if (!active) return;
    for (let y = 0; y < S; y++) {
      if (PTF.hash01(left ? 1 : 2, y, seed) > density) continue;
      let edge = -1;
      if (left) {
        for (let x = 0; x < S; x++) {
          if (inside[y * S + x]) { edge = x; break; }
        }
        if (edge <= 0) continue;
        const x1 = edge - 1;
        if (frozenEdge(x1, y, S, f) || inside[y * S + x1]) continue;
        inside[y * S + x1] = 1;
        tuft[y * S + x1] = 2;
      } else {
        for (let x = S - 1; x >= 0; x--) {
          if (inside[y * S + x]) { edge = x; break; }
        }
        if (edge < 0 || edge >= S - 1) continue;
        const x1 = edge + 1;
        if (frozenEdge(x1, y, S, f) || inside[y * S + x1]) continue;
        inside[y * S + x1] = 1;
        tuft[y * S + x1] = 2;
      }
    }
  }

  function buildMasks(opt, mask) {
    const S = opt.size;
    const B = opt.border;
    const f = flagsFromMask(mask);
    const inside = new Uint8Array(S * S);
    const tuft = new Uint8Array(S * S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        inside[y * S + x] = baseInside(x, y, S, B, f) ? 1 : 0;
      }
    }
    if (opt.biome === "lush" || opt.biome === "snow" || opt.biome === "water") {
      scallop(inside, S, B, f, opt.seed, opt.detail, opt.biome);
    }
    if (opt.biome === "lush" || opt.biome === "snow") {
      addTufts(inside, tuft, S, B, f, opt.seed, opt.detail, opt.biome);
    }
    return { inside: inside, tuft: tuft, flags: f };
  }

  function sampleInside(inside, x, y, S, f) {
    if (x >= 0 && y >= 0 && x < S && y < S) return inside[y * S + x] === 1;
    if (x < 0) return f.w;
    if (x >= S) return f.e;
    if (y < 0) return f.n;
    if (y >= S) return f.s;
    return false;
  }

  function fieldSand(x, y, S, seed, detail) {
    const phase = PTF.hash01(4, 1, seed) * Math.PI * 2;
    const ripples = Math.sin((y / S) * Math.PI * 8 + Math.sin((x / S) * Math.PI * 2 + phase) * 1.15);
    const grain = PTF.hash01(x, y, seed + 33);
    let n = 0.48 + ripples * 0.4 + (grain - 0.5) * (0.06 + detail / 800);
    if (grain > 0.97) n -= 0.28;
    if (grain < 0.025) n += 0.22;
    return clamp01(n);
  }

  function fieldSandstone(x, y, S, seed) {
    const strata = Math.sin((y / S) * Math.PI * 4 + 0.4);
    const grain = PTF.hash01(x, y, seed + 44);
    let n = 0.4 + strata * 0.32 + (grain - 0.5) * 0.14;
    if (grain > 0.97) n -= 0.22;
    return clamp01(n);
  }

  function fieldWater(x, y, S, seed, detail) {
    const phase = PTF.hash01(8, 2, seed) * Math.PI * 2;
    const wave = Math.sin((y / S) * Math.PI * 6 + Math.sin((x / S) * Math.PI * 2 + phase) * 0.7);
    const depth = 0.5 + 0.5 * Math.sin((y / S) * Math.PI * 4 + phase * 0.15);
    const grain = PTF.hash01(x, y, seed + 60);
    let n = 0.2 + depth * 0.34 + wave * 0.16 + (grain - 0.5) * (0.05 + detail / 700);
    if (grain > 0.992) n = 0.96;
    return clamp01(n);
  }

  function fieldShore(x, y, S, seed) {
    let n = PTF.fbm(x, y, S, seed + 66);
    n = 0.4 + n * 0.4;
    if (PTF.hash01(x, y, seed + 67) > 0.94) n += 0.35;
    if (PTF.hash01(x >> 1, y >> 1, seed + 68) > 0.9) n -= 0.25;
    return clamp01(n);
  }

  function fieldRock(x, y, S, seed) {
    const n = PTF.fbm(x, y, S, seed + 70);
    const vein = PTF.fbm(x, y, S, seed + 80);
    if (vein < 0.16) return 0.02;
    return 0.25 + n * 0.6;
  }

  function fieldSnow(x, y, S, seed, detail) {
    const dune = Math.sin((x / S) * Math.PI * 2 + PTF.hash01(5, 5, seed) * 0.01);
    const n = PTF.fbm(x, y, S, seed + 21);
    const h = PTF.hash01(x, y, seed + 22);
    let t = 0.18 + n * (0.55 + detail / 500) + dune * 0.14 + (h - 0.5) * 0.1;
    if (h > 0.988) t = 1;
    if (h < 0.018) t = 0.04;
    return clamp01(t);
  }

  function brickColor(x, y, S, seed, detail, rgb) {
    const unit = S >= 32 ? 16 : 8;
    const row = Math.floor(y / unit);
    const shift = (row & 1) ? (unit >> 1) : 0;
    const mx = (x + shift) % unit;
    const my = y % unit;
    if (my === 0 || mx === 0) {
      const n = PTF.hash01(x, y, seed + 12);
      if (n > 0.82) return rgb.accent;
      if (n < 0.2) return rgb.outline;
      return rgb.shadow;
    }
    const brickX = Math.floor(((x + shift) % S) / unit);
    const variation = PTF.hash01(brickX, row, seed + 7);
    let body = rgb.mid;
    if (variation > 0.72) body = rgb.light;
    else if (variation < 0.28) body = rgb.shadow;
    if (mx === 1 || my === 1) body = variation > 0.5 ? rgb.highlight : rgb.light;
    if (mx === unit - 1 || my === unit - 1) body = rgb.shadow;
    if (detail > 12 && mx > 2 && my > 2 && mx < unit - 2 && my < unit - 2) {
      if (PTF.hash01(brickX, row, seed + 21) > 0.8) {
        const cx = 2 + Math.floor(PTF.hash01(brickX, row, seed + 22) * (unit - 4));
        const y0 = 2 + Math.floor(PTF.hash01(brickX, row, seed + 26) * (unit - 5));
        const len = PTF.hash01(brickX, row, seed + 25) > 0.5 ? 3 : 2;
        if (mx === cx && my >= y0 && my < y0 + len) return rgb.outline;
      }
    }
    if (PTF.hash01(x, y, seed + 4) > 0.96) return rgb.shadow;
    if (mx === unit - 2 && my === unit - 2 && variation > 0.8) return rgb.accent;
    return body;
  }

  const ROLE_FILL = 0;
  const ROLE_OUTLINE = 1;
  const ROLE_SUN = 2;
  const ROLE_SHADE = 3;
  const ROLE_BEVEL_L = 4;
  const ROLE_BEVEL_R = 5;

  function roleAt(inside, tuft, x, y, S, f) {
    const i = y * S + x;
    if (tuft[i] === 2) return "tip";
    if (tuft[i] === 1) return "tuft";
    if (!inside[i]) return "out";
    const up = sampleInside(inside, x, y - 1, S, f);
    const down = sampleInside(inside, x, y + 1, S, f);
    const left = sampleInside(inside, x - 1, y, S, f);
    const right = sampleInside(inside, x + 1, y, S, f);
    if (!up || !down || !left || !right) return ROLE_OUTLINE;
    function isOutline(nx, ny) {
      if (!sampleInside(inside, nx, ny, S, f)) return false;
      return !sampleInside(inside, nx, ny - 1, S, f)
        || !sampleInside(inside, nx, ny + 1, S, f)
        || !sampleInside(inside, nx - 1, ny, S, f)
        || !sampleInside(inside, nx + 1, ny, S, f);
    }
    if (isOutline(x, y - 1)) return ROLE_SUN;
    if (isOutline(x, y + 1)) return ROLE_SHADE;
    if (isOutline(x - 1, y)) return ROLE_BEVEL_L;
    if (isOutline(x + 1, y)) return ROLE_BEVEL_R;
    return ROLE_FILL;
  }

  function grassColors(role, x, y, opt, rgb) {
    if (role === "tip") return rgb.accent;
    if (role === "tuft") return rgb.highlight;
    if (role === ROLE_OUTLINE) return rgb.outline;
    if (role === ROLE_SUN) return rgb.accent;
    if (role === ROLE_SHADE) return rgb.shadow;
    if (role === ROLE_BEVEL_L) return rgb.light;
    if (role === ROLE_BEVEL_R) return rgb.shadow;
    const S = opt.size;
    const h = PTF.hash01(x, y, opt.seed + 3);
    const clump = PTF.fineNoise(x, y, S, opt.seed);
    if (PTF.hash01(x, 2, opt.seed + 5) > 0.9) {
      const by = Math.floor(PTF.hash01(x, 4, opt.seed + 6) * S);
      if (y === by) return rgb.accent;
      if (y === (by + 1) % S) return rgb.highlight;
    }
    if (h > 0.965) return rgb.highlight;
    if (h < 0.045) return rgb.shadow;
    if (clump > 0.66) return h > 0.45 ? rgb.light : rgb.mid;
    if (clump < 0.34) return h < 0.55 ? rgb.shadow : rgb.mid;
    if (h > 0.8) return rgb.light;
    return rgb.mid;
  }

  function dirtColors(x, y, opt, rgb) {
    const h = PTF.hash01(x, y, opt.seed + 51);
    const clump = PTF.fineNoise(x, y, opt.size, opt.seed + 50);
    if (h > 0.975) return rgb.speck;
    if (h < 0.03) return rgb.secondaryLight;
    if (clump > 0.68) return rgb.secondaryLight;
    if (clump < 0.3 || h < 0.14) return rgb.secondaryDark;
    return rgb.secondaryMid;
  }

  function sandColors(role, x, y, opt, rgb) {
    if (role === ROLE_OUTLINE) return rgb.outline;
    if (role === ROLE_SUN || role === ROLE_BEVEL_L) return rgb.highlight;
    if (role === ROLE_SHADE || role === ROLE_BEVEL_R) return rgb.shadow;
    const t = fieldSand(x, y, opt.size, opt.seed, opt.detail);
    if (t > 0.9) return rgb.accent;
    return ramp(t, x, y, [rgb.shadow, rgb.mid, rgb.light, rgb.highlight]);
  }

  function sandstoneColors(x, y, opt, rgb) {
    const t = fieldSandstone(x, y, opt.size, opt.seed);
    if (t < 0.18) return rgb.speck;
    return ramp(t, x, y, [rgb.secondaryDark, rgb.secondaryMid, rgb.secondaryLight]);
  }

  function adjacentInside(inside, x, y, S, f) {
    return sampleInside(inside, x - 1, y, S, f)
      || sampleInside(inside, x + 1, y, S, f)
      || sampleInside(inside, x, y - 1, S, f)
      || sampleInside(inside, x, y + 1, S, f);
  }

  function nearInside(inside, x, y, S, f) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== 2) continue;
        if (sampleInside(inside, x + dx, y + dy, S, f)) return true;
      }
    }
    return false;
  }

  function waterEdgeColor(x, y, seed, rgb) {
    const h = PTF.hash01(x, y, seed + 99);
    if (h > 0.78) return rgb.accent;
    if (h > 0.5) return rgb.highlight;
    if (h > 0.28) return rgb.light;
    return rgb.mid;
  }

  function waterColors(role, inside, x, y, opt, rgb, f) {
    const S = opt.size;
    if (role === "out") {
      if (adjacentInside(inside, x, y, S, f)) {
        const h = PTF.hash01(x, y, opt.seed + 100);
        if (h > 0.62) return rgb.accent;
        if (h > 0.38) return rgb.highlight;
      } else if (nearInside(inside, x, y, S, f) && PTF.hash01(x, y, opt.seed + 101) > 0.86) {
        return rgb.highlight;
      }
      return shoreOrSand(x, y, opt, rgb);
    }
    if (role === ROLE_OUTLINE || role === "tip" || role === "tuft") return waterEdgeColor(x, y, opt.seed, rgb);
    if (role === ROLE_SUN) return rgb.light;
    const t = fieldWater(x, y, S, opt.seed, opt.detail);
    if (PTF.hash01(x, y, opt.seed + 61) > 0.992) return rgb.highlight;
    return ramp(t, x, y, [rgb.shadow, rgb.mid, rgb.light]);
  }

  function shoreOrSand(x, y, opt, rgb) {
    const t = fieldShore(x, y, opt.size, opt.seed);
    if (PTF.hash01(x, y, opt.seed + 67) > 0.96) return rgb.speck;
    return ramp(t, x, y, [rgb.secondaryDark, rgb.secondaryMid, rgb.secondaryLight]);
  }

  function stoneColors(role, x, y, opt, rgb) {
    if (role === ROLE_OUTLINE) return rgb.outline;
    if (role === ROLE_SUN || role === ROLE_BEVEL_L) return rgb.light;
    if (role === ROLE_SHADE || role === ROLE_BEVEL_R) return rgb.shadow;
    if (role === "tip" || role === "tuft") return rgb.light;
    return brickColor(x, y, opt.size, opt.seed, opt.detail, rgb);
  }

  function voidColors(x, y, opt, rgb) {
    const h = PTF.hash01(x, y, opt.seed + 70);
    if (h > 0.985) return rgb.secondaryLight;
    if (h > 0.93) return rgb.secondaryMid;
    if (h < 0.06) return rgb.speck;
    return rgb.secondaryDark;
  }

  function snowColors(role, x, y, opt, rgb, inside, f) {
    if (role === "tip") return rgb.highlight;
    if (role === "tuft") return rgb.light;
    if (role === ROLE_OUTLINE) {
      const S = opt.size;
      if (!sampleInside(inside, x, y + 1, S, f)) return rgb.accent;
      if (!sampleInside(inside, x, y - 1, S, f)) return rgb.highlight;
      return rgb.outline;
    }
    if (role === ROLE_SUN || role === ROLE_BEVEL_L) return rgb.highlight;
    if (role === ROLE_SHADE) return rgb.accent;
    if (role === ROLE_BEVEL_R) return rgb.shadow;
    const t = fieldSnow(x, y, opt.size, opt.seed, opt.detail);
    if (t > 0.97) return rgb.highlight;
    return ramp(t, x, y, [rgb.shadow, rgb.mid, rgb.light, rgb.highlight]);
  }

  function frostColors(x, y, opt, rgb) {
    const t = fieldRock(x, y, opt.size, opt.seed + 90);
    if (t < 0.1) return rgb.speck;
    return ramp(t, x, y, [rgb.secondaryDark, rgb.secondaryMid, rgb.secondaryLight]);
  }

  function colorAt(biome, role, inside, x, y, opt, rgb, f) {
    if (biome === "lush") {
      if (role === "out") return dirtColors(x, y, opt, rgb);
      return grassColors(role, x, y, opt, rgb);
    }
    if (biome === "desert") {
      if (role === "out") return sandstoneColors(x, y, opt, rgb);
      return sandColors(role, x, y, opt, rgb);
    }
    if (biome === "water") return waterColors(role, inside, x, y, opt, rgb, f);
    if (biome === "dungeon") {
      if (role === "out") return voidColors(x, y, opt, rgb);
      return stoneColors(role, x, y, opt, rgb);
    }
    if (role === "out") return frostColors(x, y, opt, rgb);
    return snowColors(role, x, y, opt, rgb, inside, f);
  }

  function paint(opt, mask, groundOnly) {
    const built = groundOnly
      ? { inside: new Uint8Array(opt.size * opt.size), tuft: new Uint8Array(opt.size * opt.size), flags: flagsFromMask(0) }
      : buildMasks(opt, mask);
    const S = opt.size;
    const rgb = paletteRgb(opt.palette);
    const img = new Uint8ClampedArray(S * S * 4);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const role = groundOnly ? "out" : roleAt(built.inside, built.tuft, x, y, S, built.flags);
        const c = colorAt(opt.biome, role, built.inside, x, y, opt, rgb, built.flags);
        const i = (y * S + x) * 4;
        img[i] = c[0];
        img[i + 1] = c[1];
        img[i + 2] = c[2];
        img[i + 3] = 255;
      }
    }
    return { pixels: img, inside: built.inside, tuft: built.tuft };
  }

  function renderTile(mask, options) {
    return paint(normalize(options), mask, false).pixels;
  }

  function renderGround(options) {
    return paint(normalize(options), 0, true).pixels;
  }

  function tileMask(mask, options) {
    const opt = normalize(options);
    const built = buildMasks(opt, mask);
    return built.inside;
  }

  function renderAtlas(options) {
    const opt = normalize(options);
    const cols = PTF.ATLAS_COLS;
    const rows = PTF.ATLAS_ROWS;
    const S = opt.size;
    const width = cols * S;
    const height = rows * S;
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = 12;
      pixels[i + 1] = 12;
      pixels[i + 2] = 16;
      pixels[i + 3] = 255;
    }
    for (let t = 0; t < PTF.TILES.length; t++) {
      const tile = PTF.TILES[t];
      const src = renderTile(tile.bitmask, opt);
      const ox = tile.col * S;
      const oy = tile.row * S;
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const si = (y * S + x) * 4;
          const di = ((oy + y) * width + (ox + x)) * 4;
          pixels[di] = src[si];
          pixels[di + 1] = src[si + 1];
          pixels[di + 2] = src[si + 2];
          pixels[di + 3] = 255;
        }
      }
    }
    return { width: width, height: height, pixels: pixels, tileSize: S };
  }

  function blit(dst, dstW, dx, dy, src, srcW, srcH) {
    for (let y = 0; y < srcH; y++) {
      for (let x = 0; x < srcW; x++) {
        const si = (y * srcW + x) * 4;
        const di = ((dy + y) * dstW + (dx + x)) * 4;
        dst[di] = src[si];
        dst[di + 1] = src[si + 1];
        dst[di + 2] = src[si + 2];
        dst[di + 3] = src[si + 3];
      }
    }
  }

  PTF.normalizeOptions = normalize;
  PTF.hexToRgb = hexToRgb;
  PTF.renderTile = renderTile;
  PTF.renderGround = renderGround;
  PTF.tileMask = tileMask;
  PTF.renderAtlas = renderAtlas;
  PTF.blit = blit;
})(globalThis.PTF = globalThis.PTF || {});
