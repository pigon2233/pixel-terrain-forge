import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const game = fileURLToPath(new URL("../game/", import.meta.url));
const read = file => fs.readFileSync(path.join(game, file), "utf8");
const art = {};
for (const file of fs.readdirSync(path.join(game, "art"))) {
  if (!file.endsWith(".png")) continue;
  const png = fs.readFileSync(path.join(game, "art", file));
  art[path.basename(file, ".png")] = `data:image/png;base64,${png.toString("base64")}`;
}
const html = read("index.html")
  .replace('<link rel="stylesheet" href="game.css">', () =>
    `<style>${read("game.css")}</style>\n<script>window.ashenArt = ${JSON.stringify(art)};</script>`)
  .replace(/<script src="([\w-]+\.js)"><\/script>/g, (_, file) => `<script>${read(file)}</script>`);
const out = process.argv[2] || path.join(game, "../release/ashen-vow.html");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`Wrote ${out}`);
