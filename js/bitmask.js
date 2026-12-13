/* 47-tile blob autotile.
   Bits, clockwise from the top edge: N, NE, E, SE, S, SW, W, NW.
   A diagonal bit is kept only when both adjacent cardinals are set. */
(function (PTF) {
  "use strict";

  const N = 1;
  const NE = 2;
  const E = 4;
  const SE = 8;
  const S = 16;
  const SW = 32;
  const W = 64;
  const NW = 128;

  const BITS = { N: N, NE: NE, E: E, SE: SE, S: S, SW: SW, W: W, NW: NW };

  function gateMask(mask) {
    let m = mask & (N | E | S | W);
    if ((m & N) && (m & E) && (mask & NE)) m |= NE;
    if ((m & E) && (m & S) && (mask & SE)) m |= SE;
    if ((m & S) && (m & W) && (mask & SW)) m |= SW;
    if ((m & W) && (m & N) && (mask & NW)) m |= NW;
    return m;
  }

  function enumerateMasks() {
    const masks = [];
    for (let card = 0; card < 16; card++) {
      const n = card & 1;
      const e = card & 2;
      const s = card & 4;
      const w = card & 8;
      let base = 0;
      if (n) base |= N;
      if (e) base |= E;
      if (s) base |= S;
      if (w) base |= W;
      const corners = [];
      if (n && e) corners.push(NE);
      if (e && s) corners.push(SE);
      if (s && w) corners.push(SW);
      if (w && n) corners.push(NW);
      const count = 1 << corners.length;
      for (let i = 0; i < count; i++) {
        let m = base;
        for (let b = 0; b < corners.length; b++) {
          if (i & (1 << b)) m |= corners[b];
        }
        masks.push(m);
      }
    }
    return masks;
  }

  function cardCount(mask) {
    return (mask & N ? 1 : 0) + (mask & E ? 1 : 0) + (mask & S ? 1 : 0) + (mask & W ? 1 : 0);
  }

  function cornerCount(mask) {
    return (mask & NE ? 1 : 0) + (mask & SE ? 1 : 0) + (mask & SW ? 1 : 0) + (mask & NW ? 1 : 0);
  }

  function decode(mask) {
    return {
      top: !!(mask & N),
      topRight: !!(mask & NE),
      right: !!(mask & E),
      bottomRight: !!(mask & SE),
      bottom: !!(mask & S),
      bottomLeft: !!(mask & SW),
      left: !!(mask & W),
      topLeft: !!(mask & NW),
    };
  }

  const masks = enumerateMasks().sort(function (a, b) {
    return cardCount(b) - cardCount(a) || cornerCount(b) - cornerCount(a) || a - b;
  });

  const TILES = masks.map(function (bitmask, index) {
    return {
      index: index,
      col: index % PTF.ATLAS_COLS,
      row: Math.floor(index / PTF.ATLAS_COLS),
      bitmask: bitmask,
      neighbors: decode(bitmask),
    };
  });

  const BY_MASK = new Map(TILES.map(function (tile) {
    return [tile.bitmask, tile];
  }));

  const FULL_MASK = gateMask(N | NE | E | SE | S | SW | W | NW);

  /* Godot 4 Match Corners and Sides peering-bit property names. */
  const GODOT_PEERS = [
    ["right_side", "right"],
    ["bottom_right_corner", "bottomRight"],
    ["bottom_side", "bottom"],
    ["bottom_left_corner", "bottomLeft"],
    ["left_side", "left"],
    ["top_left_corner", "topLeft"],
    ["top_side", "top"],
    ["top_right_corner", "topRight"],
  ];

  /* Tiled mixed wangset, clockwise from the top edge. */
  const WANG_ORDER = [
    "top",
    "topRight",
    "right",
    "bottomRight",
    "bottom",
    "bottomLeft",
    "left",
    "topLeft",
  ];

  PTF.BITS = BITS;
  PTF.gateMask = gateMask;
  PTF.TILES = TILES;
  PTF.BY_MASK = BY_MASK;
  PTF.FULL_MASK = FULL_MASK;
  PTF.decodeMask = decode;
  PTF.GODOT_PEERS = GODOT_PEERS;
  PTF.WANG_ORDER = WANG_ORDER;
  PTF.cardCount = cardCount;
})(globalThis.PTF = globalThis.PTF || {});
