# Pixel Terrain Forge Complete Bundle — itch.io page copy

Paste the sections below into the itch.io project. Price: **$7.99**. Suggested title: **Pixel Terrain Forge Complete Bundle**.

## Tagline

An offline pixel-terrain generator plus 20 ready-made 47-tile blob autotile packs for Godot 4 and Tiled. Commercial use, no royalties.

## Short description

Pixel Terrain Forge Complete Bundle gives you two things in one download: an offline generator that builds seamless 16×16 and 32×32 pixel terrain from a seed, and 20 ready-to-use terrain packs you can drop straight into Godot 4 or Tiled. No install, no account, no internet connection needed.

**Try it free first:** [online demo](https://pigon2233.github.io/pixel-terrain-forge/)

## What you get (ZIP)

- **Offline generator** — `pixel-terrain-forge-full.html`, a single self-contained file. Generate unlimited terrain, edit palettes, paint a test map, and export clean files.
- **20 starter packs** — 5 biomes × 2 tile sizes (16×16, 32×32) × 2 seeds (classic `12047` and alternate `1337`).
  - Lush Grass & Dirt
  - Desert Sand & Sandstone
  - Deep Water & Shoreline
  - Dungeon Stone & Cobble
  - Snow & Frost Rock
- **Every starter pack includes 4 files:**
  - watermark-free PNG atlas (47-tile blob autotile, 8×6 grid)
  - Godot 4 `.tres` TileSet (format 3, Match Corners and Sides, peering bits on all 47 tiles)
  - Tiled `.tsx` tileset with a mixed wangset
  - JSON bitmask / coordinate lookup
- **Commercial license** — use the tiles in commercial and non-commercial games, royalty-free, no attribution required.
- **Quick-start guide** — 3-step import for Godot 4 and Tiled.

## Generator features

- Five biomes with hand-picked palettes, plus a custom hex palette editor
- Seeded generator: the same seed and settings always redraw the same pixels
- True 47-tile blob autotile (8 neighbors, diagonals only when both adjacent sides are filled)
- Tile sizes 16×16 and 32×32, nearest-neighbor, no blurred noise
- Toroidal interior texture so filled regions do not show a hard seam
- Paintable test map with live autotiling
- 3×3 wrap preview with a seam score and red marks on real discontinuities
- Detail / roughness and border thickness controls
- Clean exports: PNG atlas, JSON mapping, Godot 4 `.tres`, Tiled `.tsx`

## Godot 4 import

1. Copy the `starter-packs` folder into your Godot project folder.
2. Add a `TileMapLayer` and drag a pack's `.tres` into its **Tile Set** property.
3. Open the **Terrain** tab and paint. Godot selects the tile from the neighboring cells.

## Tiled import

1. Keep the pack's `.png` and `.tsx` in the same folder (they already are).
2. Choose **Map → Add External Tileset…** and pick the `.tsx`.
3. Paint with the terrain / wang brush. Outer edges, outer corners, and inner corners match the same 47-tile blob set used for Godot.

## FAQ

**What is the difference from the free demo?**
The [online demo](https://pigon2233.github.io/pixel-terrain-forge/) generates and previews every tile, but PNG exports carry a watermark and engine exports are locked. The bundle unlocks clean PNG, JSON, Godot 4, and Tiled export, works offline, and adds 20 ready-made packs.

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
Yes. Tiles you generate and the tiles in the starter packs can be used in commercial and non-commercial projects, royalty-free, with no attribution required. Please don't resell or redistribute the generator or the unmodified starter-pack files.

## Suggested itch.io tags

`pixel-art` `tileset` `tool` `godot` `tiled` `procedural` `autotile` `game-assets` `html5` `asset-pack`
