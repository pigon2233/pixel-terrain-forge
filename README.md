# Pixel Terrain Forge

Procedural pixel terrain and a seamless **47-tile blob autotile** generator for indie games. It runs entirely in the browser: no build step is required to use the demo, and the paid edition is one offline HTML file.

**Live demo:** [https://pigon2233.github.io/pixel-terrain-forge/](https://pigon2233.github.io/pixel-terrain-forge/)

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

## Tests

```bash
node test/test.js
```

The suite checks that one seed is byte-identical across two runs and that a different seed changes the pixels, that all 47 canonical blob masks exist and corner bits are gated, that the interior tile’s wrap stays within the texture’s own contrast, and that the `.tres`, `.tsx`, JSON, and single-file build are structurally valid.
