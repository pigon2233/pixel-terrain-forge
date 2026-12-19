# Pixel Terrain Forge

Procedural pixel terrain and a seamless **47-tile blob autotile** generator for indie games. It runs entirely in the browser: no build step is required to use the demo, and the paid edition is one offline HTML file.

**Live demo:** [https://pigon2233.github.io/pixel-terrain-forge/](https://pigon2233.github.io/pixel-terrain-forge/)

## 灰燼誓約 · Ashen Vow

Open [game/index.html](game/index.html) in a browser to play the standalone 2D action game in Traditional Chinese. No install or network connection is required. Alternatively, `npm start` serves just the game on port 8000 with Python 3. `npm run build:game` packs the game and its original artwork into `release/ashen-vow.html`, separately from the terrain editor.

穿越殘月古橋，擊敗終鐘聖壇的守鐘者。用 **A / D** 或方向鍵移動，**L** 喝藥，**Esc** 暫停，**M** 切換音效。手機可用畫面上的按鈕，建議橫向遊玩。

- **Space** 輕按小跳，長按高跳。即使剛跑出平台邊緣，仍可起跳。
- **J** 按住或連按使出三連斬。跳到敵人正上方再出刀，會向下斬擊並借力反彈。
- **K** 朝移動方向衝刺，短暫無敵。空中可用一次，落地或下斬反彈後可再用。
- **F**（或 **I**）在敵人刀尖閃金光時格擋，成功後按 **J** 反擊。揮刀後可立即接格擋或衝刺，不必等收刀。守鐘者的地面火浪要跳過或衝刺穿越。

靠近篝火按 **E** 可設定重生點、補給並讓敵人復活，按 **U** 花費魂火強化，再按 **E** 離開。死亡會掉落身上的魂火；再次死亡前回到原處即可拾回。進度只保留到關閉或重新整理頁面為止。

## Terrain editor

The demo includes the full generator, a paintable test map, the 47-tile atlas, and the seam checker. PNG downloads from the demo carry a small `PIXEL TERRAIN FORGE DEMO` watermark. Watermark-free PNG atlases, the JSON bitmask map, the Godot 4 TileSet, and the Tiled wangset are part of the [Full Offline Edition](https://itch.io) ($7.99). Change the store link in `js/config.js` (`ITCH_URL`) before you publish.

![Painted autotile test map](docs/screenshots/test-map.png)

Lush grass and dungeon stone, the two ends of the set. Both sheets are the full 47-tile blob atlas.

![Lush grass atlas](docs/screenshots/atlas-lush.png)

![Dungeon stone atlas](docs/screenshots/atlas-dungeon.png)

## What it generates

Five biomes, each with a hand-picked palette you can recolor:

1. **Lush Grass & Dirt** — scalloped grass lip, blade highlights, dark outline over textured dirt
2. **Desert Sand & Sandstone** — dune ripples and a crisp beveled edge
3. **Deep Water & Shoreline** — depth bands, a broken foam rim, wet shore
4. **Dungeon Stone & Cobble** — beveled blocks, mortar, short cracks
5. **Snow & Frost Rock** — snowdrift overhang and a cool icy rim

Tiles are **16×16** or **32×32**, drawn with nearest-neighbor pixels. The same seed and settings always produce the same pixels (Mulberry32 / integer hashes). Interior tiles repeat on a torus, so a filled region has no hard seam. Edges, outer corners, and inner corners come from the 8-neighbor blob bitmask; a diagonal bit applies only when both adjacent sides are filled (the standard 47-tile set).

## Use the demo

Open `index.html` (or the GitHub Pages link). Paint with the left button, erase with the right button or Shift, and switch among the test map, the atlas (optional grid and bitmask labels), and the 3×3 seam preview. The seam score compares wrap-around steps with the texture’s own interior contrast and marks real discontinuities in red.

## Build the Full Offline Edition

Requires Node.js 18 or newer. There are no runtime dependencies.

```bash
node test/test.js
node build.js
```

`build.js` writes `release/pixel-terrain-forge-full.html`. That file inlines the CSS and JavaScript, sets the edition to `full`, and does not request scripts, stylesheets, or fonts from the network. Upload it to itch.io as an HTML project.

In the full edition, **Export PNG** is watermark-free. **JSON mapping**, **Godot 4 .tres**, and **Tiled .tsx** download beside the atlas. All three text formats point at `pixel_terrain_atlas.png`, so keep that PNG next to them (or update the path).

## Import into Godot 4

1. Export the PNG atlas and the `.tres` TileSet from the full edition.
2. Put both files together in the same folder anywhere in the Godot project. The resource references the texture by the relative path `pixel_terrain_atlas.png`, so it resolves next to the `.tres`. If you put the PNG somewhere else, change the `ext_resource` path in the `.tres`.
3. The TileSet uses `terrain_set_0/mode = 0` (Match Corners and Sides) and one terrain. Every atlas cell used by the 47-tile set has `terrain_set = 0`, `terrain = 0`, and all eight `terrains_peering_bit/*` values (`0` = this terrain, `-1` = empty).
4. Instance a `TileMapLayer`, assign the TileSet, and paint with the Terrain tab. Godot picks the blob tile from the peering bits.

## Import into Tiled

1. Export the PNG and the `.tsx`. Keep them in the same folder. The tileset image source is `pixel_terrain_atlas.png`.
2. In Tiled, use **Map → Add External Tileset…** and choose the `.tsx` (or open it and embed a copy).
3. The file contains one `<wangset type="mixed">`. Its `<wangtile>` entries use Tiled’s 8-value wang id, clockwise from the top edge: `top, top-right, right, bottom-right, bottom, bottom-left, left, top-left`. `1` is the terrain color, `0` is empty.
4. Select the wang brush for that set and paint. Corners and sides match the same 47-tile blob rules as Godot.

## Project layout

| Path | Role |
| --- | --- |
| `index.html`, `css/`, `js/` | Public demo served from the repo root (`.nojekyll` is included for GitHub Pages) |
| `js/config.js` | `EDITION`, `ITCH_URL`, export filenames |
| `build.js` | Inlines the demo into `release/pixel-terrain-forge-full.html` |
| `test/test.js` | Determinism, the 47 masks, seams, and export checks |
| `itch-store-copy.md` | itch.io page copy |
| `game/`, `test/game.js`, `scripts/build-game.js` | Ashen Vow game, combat tests and single-file packer |

## Tests

```bash
npm test
```

The game tests cover stamina, combo buffering, jump height and grace, aerial dashes and rebounds, parry and riposte timing, healing, platform pickups, checkpoint recovery and a full combat run through the boss's second phase.

The suite checks that one seed is byte-identical across two runs and that a different seed changes the pixels, that all 47 canonical blob masks exist and corner bits are gated, that the interior tile’s wrap stays within the texture’s own contrast, and that the `.tres`, `.tsx`, JSON, and single-file build are structurally valid.
