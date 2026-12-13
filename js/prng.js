/* Deterministic hash and periodic value noise. Same seed + coordinates
   always produce the same float. No Math.random on the generation path. */
(function (PTF) {
  "use strict";

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash32(x, y, seed) {
    let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177);
    n = (n ^ (n >>> 16)) >>> 0;
    return n >>> 0;
  }

  function hash01(x, y, seed) {
    return hash32(x, y, seed) / 4294967296;
  }

  /* Value noise periodic in lattice space with integer period `period`. */
  function valueNoise(x, y, period, seed) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const tx = x - x0;
    const ty = y - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const p = period | 0;

    function h(ix, iy) {
      let wx = ix % p;
      let wy = iy % p;
      if (wx < 0) wx += p;
      if (wy < 0) wy += p;
      return hash01(wx, wy, seed);
    }

    const a = h(x0, y0);
    const b = h(x0 + 1, y0);
    const c = h(x0, y0 + 1);
    const d = h(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }

  /* Higher-frequency periodic noise. Avoids one blob the size of the whole tile. */
  function fineNoise(px, py, size, seed) {
    const a = valueNoise(px / 4, py / 4, size / 4, seed);
    const b = valueNoise(px / 2, py / 2, size / 2, (seed + 101) >>> 0);
    return a * 0.42 + b * 0.58;
  }

  /* Pixel-space fBm. Repeats exactly every `size` pixels (size divisible by 8). */
  function fbm(px, py, size, seed) {
    const octaves = [
      [8, 0.56],
      [4, 0.29],
      [2, 0.15],
    ];
    let sum = 0;
    let norm = 0;
    for (let i = 0; i < octaves.length; i++) {
      const cell = octaves[i][0];
      const amp = octaves[i][1];
      sum += amp * valueNoise(px / cell, py / cell, size / cell, (seed + i * 101) >>> 0);
      norm += amp;
    }
    return sum / norm;
  }

  PTF.mulberry32 = mulberry32;
  PTF.hash32 = hash32;
  PTF.hash01 = hash01;
  PTF.valueNoise = valueNoise;
  PTF.fbm = fbm;
  PTF.fineNoise = fineNoise;
})(globalThis.PTF = globalThis.PTF || {});
