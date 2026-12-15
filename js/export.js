/* PNG watermark plus JSON, Godot 4 TileSet, and Tiled wangset writers.
   String exports are pure so tests can validate them without a browser. */
(function (PTF) {
  "use strict";

  const FONT = {
    A: [0b0110, 0b1001, 0b1111, 0b1001, 0b1001],
    C: [0b0111, 0b1000, 0b1000, 0b1000, 0b0111],
    D: [0b1110, 0b1001, 0b1001, 0b1001, 0b1110],
    E: [0b1111, 0b1000, 0b1110, 0b1000, 0b1111],
    F: [0b1111, 0b1000, 0b1110, 0b1000, 0b1000],
    G: [0b0111, 0b1000, 0b1011, 0b1001, 0b0111],
    I: [0b1110, 0b0100, 0b0100, 0b0100, 0b1110],
    L: [0b1000, 0b1000, 0b1000, 0b1000, 0b1111],
    M: [0b1001, 0b1111, 0b1111, 0b1001, 0b1001],
    N: [0b1001, 0b1101, 0b1011, 0b1001, 0b1001],
    O: [0b0110, 0b1001, 0b1001, 0b1001, 0b0110],
    P: [0b1110, 0b1001, 0b1110, 0b1000, 0b1000],
    R: [0b1110, 0b1001, 0b1110, 0b1010, 0b1001],
    T: [0b1111, 0b0100, 0b0100, 0b0100, 0b0100],
    X: [0b1001, 0b1001, 0b0110, 0b1001, 0b1001],
    " ": [0, 0, 0, 0, 0],
  };

  const WATERMARK = "PIXEL TERRAIN FORGE DEMO";

  function blend(pixels, w, h, x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    const t = a / 255;
    pixels[i] = Math.round(pixels[i] * (1 - t) + r * t);
    pixels[i + 1] = Math.round(pixels[i + 1] * (1 - t) + g * t);
    pixels[i + 2] = Math.round(pixels[i + 2] * (1 - t) + b * t);
    pixels[i + 3] = 255;
  }

  function drawText(pixels, w, h, text, x0, y0, r, g, b, a) {
    let x = x0 | 0;
    const y = y0 | 0;
    for (let c = 0; c < text.length; c++) {
      const glyph = FONT[text.charAt(c)] || FONT[" "];
      for (let row = 0; row < 5; row++) {
        const bits = glyph[row];
        for (let col = 0; col < 4; col++) {
          if (bits & (1 << (3 - col))) blend(pixels, w, h, x + col, y + row, r, g, b, a);
        }
      }
      x += 5;
    }
  }

  function applyWatermark(pixels, w, h) {
    const text = WATERMARK;
    const tw = text.length * 5;
    const y = h - 7;
    const x = Math.max(1, w - tw - 2);
    drawText(pixels, w, h, text, x + 1, y + 1, 0, 0, 0, 160);
    drawText(pixels, w, h, text, x, y, 255, 248, 230, 210);
    const step = Math.max(28, Math.floor(h / 4));
    for (let k = -8; k < 14; k++) {
      drawText(pixels, w, h, text, -8 + k * 18, -12 + k * step, 255, 255, 255, 46);
    }
  }

  function xmlEscape(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildMapping(options) {
    const opt = PTF.normalizeOptions(options);
    const biome = PTF.BIOMES[opt.biome];
    return {
      generator: "Pixel Terrain Forge",
      version: 1,
      tileSize: opt.size,
      columns: PTF.ATLAS_COLS,
      rows: PTF.ATLAS_ROWS,
      biome: opt.biome,
      biomeName: biome.name,
      seed: opt.seed,
      detail: opt.detail,
      border: opt.border,
      palette: PTF.clonePalette(opt.palette),
      tiles: PTF.TILES.map(function (tile) {
        return {
          index: tile.index,
          col: tile.col,
          row: tile.row,
          bitmask: tile.bitmask,
          neighbors: {
            top: tile.neighbors.top,
            topRight: tile.neighbors.topRight,
            right: tile.neighbors.right,
            bottomRight: tile.neighbors.bottomRight,
            bottom: tile.neighbors.bottom,
            bottomLeft: tile.neighbors.bottomLeft,
            left: tile.neighbors.left,
            topLeft: tile.neighbors.topLeft,
          },
        };
      }),
    };
  }

  function colorLiteral(hex) {
    const rgb = PTF.hexToRgb(hex);
    function f(c) { return (c / 255).toFixed(6); }
    return "Color(" + f(rgb[0]) + ", " + f(rgb[1]) + ", " + f(rgb[2]) + ", 1)";
  }

  function fnv1a(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  function uid(biome, size, seed) {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let x = fnv1a(biome + "|" + size + "|" + seed);
    let s = "uid://";
    for (let i = 0; i < 13; i++) {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      s += chars[x % 36];
    }
    return s;
  }

  function buildTres(options) {
    const opt = PTF.normalizeOptions(options);
    const biome = PTF.BIOMES[opt.biome];
    const lines = [];
    lines.push('[gd_resource type="TileSet" format=3 load_steps=3 uid="' + uid(opt.biome, opt.size, opt.seed) + '"]');
    lines.push("");
    lines.push('[ext_resource type="Texture2D" path="' + PTF.PNG_NAME + '" id="Texture2D"]');
    lines.push("");
    lines.push('[sub_resource type="TileSetAtlasSource" id="TileSetAtlasSource_ptf"]');
    lines.push('texture = ExtResource("Texture2D")');
    lines.push("texture_region_size = Vector2i(" + opt.size + ", " + opt.size + ")");
    for (let i = 0; i < PTF.TILES.length; i++) {
      const tile = PTF.TILES[i];
      const key = tile.col + ":" + tile.row + "/0";
      lines.push(key + " = 0");
      lines.push(key + "/terrain_set = 0");
      lines.push(key + "/terrain = 0");
      for (let p = 0; p < PTF.GODOT_PEERS.length; p++) {
        const prop = PTF.GODOT_PEERS[p][0];
        const neighbor = PTF.GODOT_PEERS[p][1];
        const value = tile.neighbors[neighbor] ? 0 : -1;
        lines.push(key + "/terrains_peering_bit/" + prop + " = " + value);
      }
    }
    lines.push("");
    lines.push("[resource]");
    lines.push("tile_size = Vector2i(" + opt.size + ", " + opt.size + ")");
    lines.push("terrain_set_0/mode = 0");
    lines.push('terrain_set_0/terrain_0/name = "' + biome.name.replace(/"/g, "") + '"');
    lines.push("terrain_set_0/terrain_0/color = " + colorLiteral(opt.palette.mid));
    lines.push('sources/0 = SubResource("TileSetAtlasSource_ptf")');
    lines.push("");
    return lines.join("\n");
  }

  function buildTsx(options) {
    const opt = PTF.normalizeOptions(options);
    const biome = PTF.BIOMES[opt.biome];
    const cols = PTF.ATLAS_COLS;
    const rows = PTF.ATLAS_ROWS;
    const count = cols * rows;
    const width = cols * opt.size;
    const height = rows * opt.size;
    const lines = [];
    lines.push('<?xml version="1.0" encoding="UTF-8"?>');
    lines.push(
      '<tileset version="1.10" tiledversion="1.11.2" name="' + xmlEscape(biome.name) +
      '" tilewidth="' + opt.size + '" tileheight="' + opt.size +
      '" tilecount="' + count + '" columns="' + cols + '">'
    );
    lines.push(
      ' <image source="' + PTF.PNG_NAME + '" width="' + width + '" height="' + height + '"/>'
    );
    lines.push(" <wangsets>");
    lines.push(
      '  <wangset name="' + xmlEscape(biome.name) + '" type="mixed" tile="-1">'
    );
    lines.push(
      '   <wangcolor name="' + xmlEscape(biome.name) + '" color="' + opt.palette.mid +
      '" tile="-1" probability="1"/>'
    );
    for (let i = 0; i < PTF.TILES.length; i++) {
      const tile = PTF.TILES[i];
      const wang = PTF.WANG_ORDER.map(function (key) {
        return tile.neighbors[key] ? "1" : "0";
      }).join(",");
      const tileid = tile.row * cols + tile.col;
      lines.push('   <wangtile tileid="' + tileid + '" wangid="' + wang + '"/>');
    }
    lines.push("  </wangset>");
    lines.push(" </wangsets>");
    lines.push("</tileset>");
    lines.push("");
    return lines.join("\n");
  }

  function isFullEdition() {
    return PTF.EDITION === "full";
  }

  PTF.WATERMARK_TEXT = WATERMARK;
  PTF.applyWatermark = applyWatermark;
  PTF.buildMapping = buildMapping;
  PTF.buildTres = buildTres;
  PTF.buildTsx = buildTsx;
  PTF.isFullEdition = isFullEdition;
})(globalThis.PTF = globalThis.PTF || {});
