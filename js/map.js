/* Test-map autotiling. Empty cells show the secondary ground so coastlines
   meet a continuous material instead of a void. */
(function (PTF) {
  "use strict";

  const SAMPLE_ROWS = [
    "....................",
    "....................",
    "......########......",
    "....############....",
    "...##############...",
    "...#####....#####...",
    "..######....######..",
    "..#####......#####..",
    "..######....######..",
    "...#####....#####...",
    "....############....",
    "......##########..#.",
    "........######......",
    "....................",
  ];

  function sampleCells(cols, rows) {
    const cells = new Uint8Array(cols * rows);
    for (let y = 0; y < SAMPLE_ROWS.length && y < rows; y++) {
      const row = SAMPLE_ROWS[y];
      for (let x = 0; x < row.length && x < cols; x++) {
        if (row.charAt(x) === "#") cells[y * cols + x] = 1;
      }
    }
    return cells;
  }

  function cellOn(cells, cols, rows, x, y) {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
    return cells[y * cols + x] === 1;
  }

  function maskForCell(cells, cols, rows, x, y) {
    const B = PTF.BITS;
    let m = 0;
    if (cellOn(cells, cols, rows, x, y - 1)) m |= B.N;
    if (cellOn(cells, cols, rows, x + 1, y - 1)) m |= B.NE;
    if (cellOn(cells, cols, rows, x + 1, y)) m |= B.E;
    if (cellOn(cells, cols, rows, x + 1, y + 1)) m |= B.SE;
    if (cellOn(cells, cols, rows, x, y + 1)) m |= B.S;
    if (cellOn(cells, cols, rows, x - 1, y + 1)) m |= B.SW;
    if (cellOn(cells, cols, rows, x - 1, y)) m |= B.W;
    if (cellOn(cells, cols, rows, x - 1, y - 1)) m |= B.NW;
    return PTF.gateMask(m);
  }

  function buildCache(options) {
    const cache = new Map();
    for (let i = 0; i < PTF.TILES.length; i++) {
      const tile = PTF.TILES[i];
      cache.set(tile.bitmask, PTF.renderTile(tile.bitmask, options));
    }
    return { cache: cache, ground: PTF.renderGround(options), size: PTF.normalizeOptions(options).size };
  }

  function renderMap(cells, cols, rows, cache) {
    const S = cache.size;
    const width = cols * S;
    const height = rows * S;
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let src;
        if (!cells[y * cols + x]) src = cache.ground;
        else src = cache.cache.get(maskForCell(cells, cols, rows, x, y));
        PTF.blit(pixels, width, x * S, y * S, src, S, S);
      }
    }
    return { width: width, height: height, pixels: pixels };
  }

  PTF.SAMPLE_ROWS = SAMPLE_ROWS;
  PTF.sampleCells = sampleCells;
  PTF.maskForCell = maskForCell;
  PTF.buildCache = buildCache;
  PTF.renderMap = renderMap;
})(globalThis.PTF = globalThis.PTF || {});
