/* Seam checker. Compares wrap-around steps on the interior tile to the
   texture's own interior steps. A periodic pattern scores 100. A hard
   edge that exists only on the wrap is flagged in red. */
(function (PTF) {
  "use strict";

  function colorDist(pixels, size, x0, y0, x1, y1) {
    const i0 = (y0 * size + x0) * 4;
    const i1 = (y1 * size + x1) * 4;
    const dr = pixels[i0] - pixels[i1];
    const dg = pixels[i0 + 1] - pixels[i1 + 1];
    const db = pixels[i0 + 2] - pixels[i1 + 2];
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }

  function percentile(values, p) {
    const sorted = values.slice().sort(function (a, b) { return a - b; });
    const i = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))));
    return sorted[i];
  }

  function mean(values) {
    let s = 0;
    for (let i = 0; i < values.length; i++) s += values[i];
    return s / values.length;
  }

  function analyzeSeams(pixels, size) {
    /* Reference steps stay off the outer pixel so a bad edge cannot set
       its own threshold. Wrap steps are flagged when they jump harder
       than that interior contrast. */
    const horiz = [];
    const vert = [];
    const wrapH = new Array(size);
    const wrapV = new Array(size);
    const x0 = 1;
    const x1 = size - 3;
    const y0 = 1;
    const y1 = size - 3;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) horiz.push(colorDist(pixels, size, x, y, x + 1, y));
    }
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) vert.push(colorDist(pixels, size, x, y, x, y + 1));
    }
    for (let y = 0; y < size; y++) wrapH[y] = colorDist(pixels, size, size - 1, y, 0, y);
    for (let x = 0; x < size; x++) wrapV[x] = colorDist(pixels, size, x, size - 1, x, 0);
    /* p99 covers legitimate specks and brick edges. Only a wrap step
       clearly harder than those counts as a seam. */
    const pH = percentile(horiz, 0.99);
    const pV = percentile(vert, 0.99);
    const threshH = Math.max(pH * 1.35, pH + 14);
    const threshV = Math.max(pV * 1.35, pV + 14);
    const mask = new Uint8Array(size * size);
    let flagged = 0;
    for (let y = 0; y < size; y++) {
      if (wrapH[y] > threshH) {
        flagged++;
        mask[y * size + (size - 1)] = 1;
        mask[y * size] = 1;
      }
    }
    for (let x = 0; x < size; x++) {
      if (wrapV[x] > threshV) {
        flagged++;
        mask[(size - 1) * size + x] = 1;
        mask[x] = 1;
      }
    }
    const total = size * 2;
    const score = Math.round(100 * (1 - flagged / total));
    return {
      score: score,
      flagged: flagged,
      total: total,
      mask: mask,
      meanWrapH: mean(wrapH),
      meanWrapV: mean(wrapV),
      meanInnerH: mean(horiz),
      meanInnerV: mean(vert),
    };
  }

  function renderSeamPreview(tilePixels, size, seam) {
    const w = size * 3;
    const h = size * 3;
    const out = new Uint8ClampedArray(w * h * 4);
    for (let ty = 0; ty < 3; ty++) {
      for (let tx = 0; tx < 3; tx++) {
        PTF.blit(out, w, tx * size, ty * size, tilePixels, size, size);
      }
    }
    for (let ty = 0; ty < 3; ty++) {
      for (let tx = 0; tx < 3; tx++) {
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            if (!seam.mask[y * size + x]) continue;
            const di = ((ty * size + y) * w + (tx * size + x)) * 4;
            out[di] = 255;
            out[di + 1] = 48;
            out[di + 2] = 64;
            out[di + 3] = 255;
          }
        }
      }
    }
    return { width: w, height: h, pixels: out };
  }

  PTF.analyzeSeams = analyzeSeams;
  PTF.renderSeamPreview = renderSeamPreview;
})(globalThis.PTF = globalThis.PTF || {});
