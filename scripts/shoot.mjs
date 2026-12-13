/* Local UI screenshots. Needs `npm install playwright` and Chrome at
   /usr/local/bin/google-chrome. Not required to run the generator. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const outDir = path.join(root, "docs/screenshots");
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/usr/local/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (err) => errors.push(String(err)));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});

await page.goto("file://" + path.join(root, "index.html"), { waitUntil: "load" });
await page.waitForSelector("#map-canvas");
await page.waitForTimeout(200);

const mapBox = await page.locator("#map-canvas").boundingBox();
if (!mapBox || mapBox.width < 200) throw new Error("map canvas did not lay out: " + JSON.stringify(mapBox));

await page.screenshot({ path: path.join(outDir, "test-map.png") });

const paint = await page.locator("#map-canvas").boundingBox();
await page.mouse.move(paint.x + 40, paint.y + 40);
await page.mouse.down();
await page.mouse.move(paint.x + 120, paint.y + 70, { steps: 6 });
await page.mouse.up();

await page.click("#tool-erase");
await page.mouse.click(paint.x + paint.width * 0.55, paint.y + paint.height * 0.48);
await page.screenshot({ path: path.join(outDir, "test-map-painted.png") });

await page.click('button[data-tab="atlas"]');
await page.waitForTimeout(100);
await page.screenshot({ path: path.join(outDir, "atlas-lush.png") });

await page.selectOption("#biome", "dungeon");
await page.waitForTimeout(150);
await page.screenshot({ path: path.join(outDir, "atlas-dungeon.png") });

await page.click('button[data-tab="seam"]');
await page.waitForTimeout(100);
const score = await page.locator("#seam-score").innerText();
if (!score.startsWith("100")) throw new Error("expected seamless dungeon score, got " + score);
await page.screenshot({ path: path.join(outDir, "seam-dungeon.png") });

await page.selectOption("#biome", "lush");
await page.click('button[data-tab="map"]');
await page.click("#export-json");
await page.waitForSelector("#upgrade.open");
const lead = await page.locator("#upgrade-lead").innerText();
if (!/JSON/i.test(lead)) throw new Error("upgrade modal did not mention JSON: " + lead);
await page.screenshot({ path: path.join(outDir, "upgrade-prompt.png") });
await page.click("#upgrade-close");

if (errors.length) {
  console.error(errors.join("\n"));
  throw new Error("page errors");
}
console.log("screenshots ok, seam score", score);
await browser.close();
