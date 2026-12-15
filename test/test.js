import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = [
  "js/config.js",
  "js/prng.js",
  "js/bitmask.js",
  "js/biomes.js",
  "js/render.js",
  "js/map.js",
  "js/seam.js",
  "js/export.js",
];

const sandbox = { console };
vm.createContext(sandbox);
for (const file of files) {
  const code = fs.readFileSync(path.join(root, file), "utf8");
  vm.runInContext(code, sandbox, { filename: file });
}
const PTF = sandbox.PTF;

let failed = 0;
function assert(cond, message) {
  if (!cond) {
    failed++;
    console.error("FAIL: " + message);
  }
}
function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    failed++;
    console.error("FAIL: " + message + " (got " + actual + ", expected " + expected + ")");
  }
}

function opts(extra) {
  return Object.assign({
    biome: "lush",
    seed: 12047,
    size: 16,
    detail: 48,
    border: 4,
  }, extra || {});
}

function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

console.log("bitmasks");
assertEqual(PTF.TILES.length, 47, "47 tiles");
assertEqual(new Set(PTF.TILES.map((t) => t.bitmask)).size, 47, "unique bitmasks");
const gated = new Set();
for (let m = 0; m < 256; m++) gated.add(PTF.gateMask(m));
assertEqual(gated.size, 47, "gating collapses to 47 canonical masks");
for (const tile of PTF.TILES) {
  assert(PTF.BY_MASK.get(tile.bitmask) === tile, "lookup " + tile.bitmask);
  assertEqual(PTF.gateMask(tile.bitmask), tile.bitmask, "tile mask is gated");
  assertEqual(tile.col, tile.index % 8, "col");
  assertEqual(tile.row, Math.floor(tile.index / 8), "row");
  const illegal = (tile.bitmask & PTF.BITS.NE) && !(tile.neighbors.top && tile.neighbors.right);
  assert(!illegal, "NE gating");
}
assert(PTF.BY_MASK.has(PTF.FULL_MASK), "full interior mask is a tile");
assertEqual(PTF.FULL_MASK, 255, "full mask is all 8 bits");

console.log("mask geometry");
function maskOpts(size) {
  return opts({ size: size, border: size === 32 ? 8 : 4, biome: "dungeon", detail: 0 });
}
for (const size of [16, 32]) {
  const o = maskOpts(size);
  const full = PTF.tileMask(PTF.FULL_MASK, o);
  let fullCount = 0;
  for (let i = 0; i < full.length; i++) fullCount += full[i];
  assertEqual(fullCount, size * size, "interior tile is solid " + size);

  const isolated = PTF.tileMask(0, o);
  assertEqual(isolated[(size / 2) * size + (size / 2)], 1, "isolated center filled");
  assertEqual(isolated[0], 0, "isolated corner empty");

  const north = PTF.gateMask(PTF.BITS.N);
  const northMask = PTF.tileMask(north, o);
  assertEqual(northMask[Math.floor(size / 2)], 1, "north connection reaches the top");
  assertEqual(northMask[(size - 1) * size + Math.floor(size / 2)], 0, "north-only does not reach the bottom");

  const corner = PTF.gateMask(PTF.BITS.N | PTF.BITS.E | PTF.BITS.NE);
  const open = PTF.gateMask(PTF.BITS.N | PTF.BITS.E);
  assertEqual(PTF.tileMask(corner, o)[size - 1], 1, "filled NE corner pixel");
  assertEqual(PTF.tileMask(open, o)[size - 1], 0, "inner corner bites the NE pixel");
}

console.log("determinism");
const biomes = PTF.BIOME_ORDER;
for (const biome of biomes) {
  for (const size of [16, 32]) {
    const o = opts({ biome: biome, size: size, border: size === 32 ? 8 : 4, seed: 12047 });
    const a = PTF.renderAtlas(o);
    const b = PTF.renderAtlas(o);
    assert(sameBytes(a.pixels, b.pixels), "byte-identical " + biome + " " + size);
    const c = PTF.renderAtlas(opts({ biome: biome, size: size, border: o.border, seed: 12048 }));
    assert(!sameBytes(a.pixels, c.pixels), "different seed differs " + biome + " " + size);
  }
}
const lush = PTF.renderTile(PTF.FULL_MASK, opts());
const desert = PTF.renderTile(PTF.FULL_MASK, opts({ biome: "desert" }));
assert(!sameBytes(lush, desert), "biomes differ");

console.log("palette-only pixels");
function paletteSet(palette) {
  const set = new Set();
  for (const key of Object.keys(palette)) {
    const rgb = PTF.hexToRgb(palette[key]);
    set.add(rgb[0] + "," + rgb[1] + "," + rgb[2]);
  }
  return set;
}
for (const biome of biomes) {
  const o = opts({ biome: biome, size: 16 });
  const allowed = paletteSet(PTF.BIOMES[biome].palette);
  for (const tile of [0, PTF.FULL_MASK, PTF.gateMask(PTF.BITS.N | PTF.BITS.E)]) {
    const pixels = PTF.renderTile(tile, o);
    for (let i = 0; i < pixels.length; i += 4) {
      assertEqual(pixels[i + 3], 255, "opaque");
      const key = pixels[i] + "," + pixels[i + 1] + "," + pixels[i + 2];
      if (!allowed.has(key)) {
        assert(false, biome + " stray color " + key);
        break;
      }
    }
  }
}

console.log("periodic noise");
for (let y = 0; y < 16; y++) {
  for (let x = 0; x < 16; x++) {
    const a = PTF.valueNoise((x + 0.5) / 4, (y + 0.5) / 4, 4, 99);
    const b = PTF.valueNoise((x + 16 + 0.5) / 4, (y + 16 + 0.5) / 4, 4, 99);
    assert(Math.abs(a - b) < 1e-12, "value noise period at " + x + "," + y);
  }
}

console.log("seams");
for (const biome of biomes) {
  for (const size of [16, 32]) {
    const o = opts({ biome: biome, size: size, border: size === 32 ? 8 : 4, detail: 48, seed: 12047 });
    const pixels = PTF.renderTile(PTF.FULL_MASK, o);
    const seam = PTF.analyzeSeams(pixels, size);
    assert(seam.score >= 98, biome + " " + size + " seam score " + seam.score
      + " wrapH " + seam.meanWrapH.toFixed(1) + " innerH " + seam.meanInnerH.toFixed(1)
      + " wrapV " + seam.meanWrapV.toFixed(1) + " innerV " + seam.meanInnerV.toFixed(1));
  }
}
const gradient = new Uint8ClampedArray(16 * 16 * 4);
for (let y = 0; y < 16; y++) {
  for (let x = 0; x < 16; x++) {
    const i = (y * 16 + x) * 4;
    const v = 30 + x * 8;
    gradient[i] = v;
    gradient[i + 1] = v;
    gradient[i + 2] = v;
    gradient[i + 3] = 255;
  }
}
const brokenSeam = PTF.analyzeSeams(gradient, 16);
assert(brokenSeam.score < 80, "non-periodic gradient should score low, got " + brokenSeam.score);
assert(brokenSeam.flagged > 8, "gradient flags the horizontal wrap");

console.log("map sample");
const cells = PTF.sampleCells(20, 14);
let painted = 0;
const seen = new Set();
for (let y = 0; y < 14; y++) {
  for (let x = 0; x < 20; x++) {
    if (!cells[y * 20 + x]) continue;
    painted++;
    seen.add(PTF.maskForCell(cells, 20, 14, x, y));
  }
}
assert(painted > 40, "sample island has terrain");
assert(seen.has(PTF.FULL_MASK), "sample includes interior");
assert(seen.size >= 8, "sample shows multiple autotile shapes");

console.log("exports");
const mapping = PTF.buildMapping(opts({ biome: "dungeon", seed: 99, size: 32, border: 8 }));
assertEqual(mapping.tiles.length, 47, "json tile count");
assertEqual(mapping.tileSize, 32, "json tile size");
assertEqual(mapping.biome, "dungeon", "json biome");
assertEqual(mapping.seed, 99, "json seed");
assertEqual(mapping.columns, 8, "json columns");
for (const tile of mapping.tiles) {
  assert(Number.isInteger(tile.col) && Number.isInteger(tile.row) && Number.isInteger(tile.bitmask), "json fields");
}

const tres = PTF.buildTres(opts());
assert(tres.includes('[gd_resource type="TileSet" format=3'), "tres header");
assert(tres.includes('ExtResource("Texture2D")'), "tres texture ref");
assert(tres.includes('type="Texture2D"'), "tres texture type");
assert(tres.includes("pixel_terrain_atlas.png"), "tres png name");
const extLine = tres.split("\n").find((l) => l.startsWith("[ext_resource"));
assertEqual(extLine, '[ext_resource type="Texture2D" path="pixel_terrain_atlas.png" id="Texture2D"]', "tres ext_resource line");
assert(!/uid=/.test(extLine), "tres ext_resource has no uid");
assert(!tres.includes("res://"), "tres texture path is relative");
function tresUid(text) {
  const m = text.match(/^\[gd_resource [^\n]*uid="(uid:\/\/[a-z0-9]{13})"\]$/m);
  return m ? m[1] : null;
}
assert(tresUid(tres) !== null, "tres resource uid format");
assertEqual(tresUid(PTF.buildTres(opts())), tresUid(tres), "tres uid deterministic");
assert(tresUid(PTF.buildTres(opts({ biome: "desert" }))) !== tresUid(tres), "tres uid differs by biome");
assert(tresUid(PTF.buildTres(opts({ size: 32, border: 8 }))) !== tresUid(tres), "tres uid differs by size");
assert(tres.includes("terrain_set_0/mode = 0"), "match corners and sides");
assert(tres.includes('sources/0 = SubResource("TileSetAtlasSource_ptf")'), "atlas source");
const tileHeaders = tres.match(/^\d+:\d+\/0 = 0$/gm);
assertEqual(tileHeaders.length, 47, "tres tile entries");
const peering = tres.match(/terrains_peering_bit\//g);
assertEqual(peering.length, 47 * 8, "all peering bits");
assert(tres.includes("terrain_set = 0"), "terrain set on tiles");
assert(tres.includes("/terrain = 0"), "terrain index");

const tsx = PTF.buildTsx(opts({ biome: "water" }));
assert(tsx.startsWith("<?xml"), "tsx xml");
assert(tsx.includes('type="mixed"'), "tsx mixed wangset");
assert(tsx.includes('tile="-1"'), "tsx wangset tile");
assert(tsx.includes("<wangsets>"), "tsx wangsets");
assert(tsx.includes("</tileset>"), "tsx close");
const wangtiles = tsx.match(/<wangtile /g);
assertEqual(wangtiles.length, 47, "47 wangtiles");
assert(tsx.includes("pixel_terrain_atlas.png"), "tsx image");
const ids = [...tsx.matchAll(/wangid="([^"]+)"/g)].map((m) => m[1]);
assertEqual(ids.length, 47, "wang ids");
for (const id of ids) assertEqual(id.split(",").length, 8, "wangid width " + id);
assertWellFormed(tsx);

const marked = new Uint8ClampedArray(lush);
PTF.applyWatermark(marked, 16, 16);
assert(!sameBytes(marked, lush), "watermark changes pixels");

console.log("full html build");
const build = spawnSync(process.execPath, ["build.js"], { cwd: root, encoding: "utf8" });
assertEqual(build.status, 0, "build.js exit " + build.stderr);
const fullPath = path.join(root, "release/pixel-terrain-forge-full.html");
const full = fs.readFileSync(fullPath, "utf8");
assert(full.includes('PTF.EDITION = "full"'), "full edition flag");
assert(!full.includes('PTF.EDITION = "demo"'), "demo flag removed");
assert(!/<script[^>]+src=/i.test(full), "no external scripts");
assert(!/<link[^>]+href=/i.test(full), "no external stylesheets");
assert(!/fonts\.google|cdn\.|unpkg|jsdelivr/i.test(full), "no cdn");
assert(full.includes("<style>"), "css inlined");
assert(full.includes("Pixel Terrain Forge"), "title retained");
assert(fs.existsSync(path.join(root, ".nojekyll")), ".nojekyll exists");
assert(fs.existsSync(path.join(root, "index.html")), "demo index");

function assertWellFormed(xml) {
  const tokens = xml.match(/<!--[\s\S]*?-->|<\/?[A-Za-z][^>]*?>/g) || [];
  const stack = [];
  for (const token of tokens) {
    if (token.startsWith("<!--") || token.endsWith("/>") || token.startsWith("<?")) continue;
    if (token.startsWith("</")) {
      const name = token.slice(2, -1).split(/\s/)[0];
      const open = stack.pop();
      if (open !== name) assert(false, "xml mismatch " + open + " vs " + name);
    } else {
      const name = token.slice(1, -1).split(/\s/)[0];
      stack.push(name);
    }
  }
  assertEqual(stack.length, 0, "xml stack empty");
}

if (failed) {
  console.error(failed + " assertion(s) failed");
  process.exit(1);
}
console.log("All tests passed");
