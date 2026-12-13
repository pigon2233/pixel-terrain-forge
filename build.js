/* Inline css/app.css and the js modules into one offline HTML file.
   Rewrites the edition flag so clean exports are unlocked and the PNG
   watermark stays off. No external script or stylesheet remains. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const jsOrder = [
  "js/config.js",
  "js/prng.js",
  "js/bitmask.js",
  "js/biomes.js",
  "js/render.js",
  "js/map.js",
  "js/seam.js",
  "js/export.js",
  "js/main.js",
];

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/app.css"), "utf8");
let js = jsOrder.map((file) => fs.readFileSync(path.join(root, file), "utf8")).join("\n");
if (!js.includes('PTF.EDITION = "demo"')) {
  throw new Error("Expected PTF.EDITION = \"demo\" in config.js");
}
js = js.replace('PTF.EDITION = "demo"', 'PTF.EDITION = "full"');

const cssBlock = html.match(/<!-- PTF:CSS -->[\s\S]*?<!-- \/PTF:CSS -->/);
const jsBlock = html.match(/<!-- PTF:JS -->[\s\S]*?<!-- \/PTF:JS -->/);
if (!cssBlock || !jsBlock) throw new Error("index.html is missing PTF build markers");

let full = html.replace(cssBlock[0], "<style>\n" + css + "\n</style>");
full = full.replace(jsBlock[0], "<script>\n" + js + "\n</script>");
full = full.replace("<title>Pixel Terrain Forge</title>", "<title>Pixel Terrain Forge — Full Edition</title>");

const outDir = path.join(root, "release");
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "pixel-terrain-forge-full.html");
fs.writeFileSync(outPath, full);
console.log("Wrote " + path.relative(root, outPath) + " (" + full.length + " bytes)");
