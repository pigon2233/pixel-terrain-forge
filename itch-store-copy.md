# Pixel Terrain Forge — itch.io page copy

Paste the sections below into the itch.io project. Price: **$7.99**. Suggested title: **Pixel Terrain Forge**.

## Tagline

A procedural pixel-terrain studio that exports a seamless 47-tile blob autotile for Godot 4 and Tiled.

## Short description

Pixel Terrain Forge builds crisp 16×16 and 32×32 blob autotiles from a seed. Paint a test map, inspect the 47-tile atlas, and check that the interior tile wraps cleanly. The offline edition exports a watermark-free PNG atlas, a JSON bitmask map, a Godot 4 TileSet, and a Tiled wangset. No install, no account, no network: it is one HTML file.

## Feature list

- Five biomes with hand-picked palettes: Lush Grass & Dirt, Desert Sand & Sandstone, Deep Water & Shoreline, Dungeon Stone & Cobble, Snow & Frost Rock
- Custom hex palette editor
- Seeded generator: the same seed and settings always redraw the same pixels
- True 47-tile blob autotile (8 neighbors, diagonals only when both adjacent sides are filled)
- Tile sizes 16×16 and 32×32, nearest-neighbor, no blurred noise
- Toroidal interior texture so filled regions do not show a hard seam
- Paintable test map with live autotiling
- 47-tile atlas with optional grid and bitmask labels
- 3×3 wrap preview with a seam score and red marks on real discontinuities
- Detail / roughness and border thickness controls
- **PNG atlas** — 8×6 sheet, 47 tiles used
- **JSON mapping** — tile size, grid, biome, seed, and `(col, row, bitmask)` for every tile
- **Godot 4 `.tres` TileSet** — Match Corners and Sides, peering bits on all 47 tiles, texture pointed at `pixel_terrain_atlas.png`
- **Tiled `.tsx` wangset** — `type="mixed"`, one `<wangtile>` per blob tile
- Single self-contained HTML file. Nothing to install.

## Godot 4 import

1. Download the PNG atlas and the `.tres` from the app (Export PNG and Godot 4 .tres).
2. Copy both into your Godot project. The TileSet looks for the image at `res://pixel_terrain_atlas.png`. Move the PNG and edit that path if you keep it somewhere else.
3. The resource is a Godot 4 `TileSet` (`format=3`) with `terrain_set_0/mode = 0` (Match Corners and Sides). Each of the 47 tiles sets `terrain_set = 0`, `terrain = 0`, and all eight `terrains_peering_bit` values. `0` means this terrain. `-1` means empty.
4. Add a `TileMapLayer`, assign the TileSet, open the Terrain palette, and paint. Godot selects the tile from the neighboring cells.

## Tiled import

1. Download the PNG and the `.tsx`. Leave them in the same folder. The tileset references `pixel_terrain_atlas.png`.
2. In Tiled, choose **Map → Add External Tileset…** and pick the `.tsx`.
3. Open the terrain / wang tools. The set is a mixed wangset (edges and corners). Wang ids run clockwise from the top edge: top, top-right, right, bottom-right, bottom, bottom-left, left, top-left. `1` is the terrain, `0` is empty.
4. Paint with the wang brush. Outer edges, outer corners, and inner corners match the same 47-tile blob set used for Godot.

## FAQ

**Does the web demo include the Godot and Tiled files?**
The public demo generates and previews every tile. Clean PNG, JSON, Godot, and Tiled downloads are in this offline edition. Demo PNG exports are watermarked.

**Does it need a server or an internet connection?**
No. Open the HTML file in a current browser. Generation and export stay on your machine.

**Will the same seed match later?**
Yes. Pixels come from a deterministic hash. The same biome, seed, tile size, detail, border, and palette produce the same atlas.

**What is the empty cell on the sheet?**
The atlas is an 8×6 grid (48 slots). Forty-seven slots are blob tiles. The last cell is unused.

**Can I recolor a biome?**
Yes. The palette editor writes the colors used for that export. Reset palette restores the preset.

**Which Godot and Tiled versions?**
Godot 4 (TileSet format 3, Match Corners and Sides). Tiled 1.9+ mixed wangsets (the file is marked 1.10 / 1.11).

**Can I use the tiles in a commercial game?**
Yes. The tiles you export are yours to use in your game, including commercial projects. Don’t redistribute the generator itself.

## Suggested itch.io tags

`pixel-art` `tileset` `tool` `godot` `tiled` `procedural` `autotile` `game-assets` `html5`
