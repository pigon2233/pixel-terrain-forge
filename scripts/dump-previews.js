import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { encodePNG, scaleNearest } from "../test/png.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = [
  "js/config.js", "js/prng.js", "js/bitmask.js", "js/biomes.js",
  "js/render.js", "js/map.js", "js/seam.js", "js/export.js",
];
const sandbox = { console };
vm.createContext(sandbox);
for (const file of files) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox, { filename: file });
}
const PTF = sandbox.PTF;
const out = "/tmp/ptf";
fs.mkdirSync(out, { recursive: true });

function write(name, pixels, w, h, scale) {
  const scaled = scaleNearest(pixels, w, h, scale);
  fs.writeFileSync(path.join(out, name), encodePNG(scaled.rgba, scaled.width, scaled.height));
}

const base = { seed: 12047, detail: 48, size: 16, border: 4 };
for (const biome of PTF.BIOME_ORDER) {
  const atlas = PTF.renderAtlas(Object.assign({ biome: biome }, base));
  write("atlas-" + biome + ".png", atlas.pixels, atlas.width, atlas.height, 4);
  const tile = PTF.renderTile(PTF.FULL_MASK, Object.assign({ biome: biome }, base));
  const seam = PTF.analyzeSeams(tile, 16);
  const preview = PTF.renderSeamPreview(tile, 16, seam);
  write("seam-" + biome + ".png", preview.pixels, preview.width, preview.height, 4);
  console.log(biome, "seam", seam.score, "wrapH", seam.meanWrapH.toFixed(1), "innerH", seam.meanInnerH.toFixed(1));
}

const masks = new Uint8ClampedArray(8 * 16 * 6 * 16 * 4);
for (const tile of PTF.TILES) {
  const inside = PTF.tileMask(tile.bitmask, base);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const on = inside[y * 16 + x];
      const di = ((tile.row * 16 + y) * (8 * 16) + (tile.col * 16 + x)) * 4;
      masks[di] = on ? 230 : 20;
      masks[di + 1] = on ? 210 : 16;
      masks[di + 2] = on ? 120 : 24;
      masks[di + 3] = 255;
    }
  }
}
write("masks.png", masks, 128, 96, 4);

const cells = PTF.sampleCells(20, 14);
const cache = PTF.buildCache(Object.assign({ biome: "lush" }, base));
const map = PTF.renderMap(cells, 20, 14, cache);
write("map-lush.png", map.pixels, map.width, map.height, 3);
const cacheStone = PTF.buildCache(Object.assign({ biome: "dungeon" }, base));
const mapStone = PTF.renderMap(cells, 20, 14, cacheStone);
write("map-dungeon.png", mapStone.pixels, mapStone.width, mapStone.height, 3);

const atlas32 = PTF.renderAtlas({ biome: "lush", seed: 12047, detail: 48, size: 32, border: 8 });
write("atlas-lush-32.png", atlas32.pixels, atlas32.width, atlas32.height, 2);
console.log("wrote", out);
