/* Pixel Terrain Forge — edition and export configuration.
   The public demo keeps EDITION = "demo". build.js rewrites it to "full". */
(function (PTF) {
  "use strict";

  PTF.EDITION = "demo";
  PTF.ITCH_URL = "https://jasonliao1126.itch.io/pixel-terrain-forge";
  PTF.ITCH_PRICE = "$7.99";

  PTF.ATLAS_COLS = 8;
  PTF.ATLAS_ROWS = 6;
  PTF.PNG_NAME = "pixel_terrain_atlas.png";
  PTF.JSON_NAME = "pixel_terrain_mapping.json";
  PTF.TRES_NAME = "pixel_terrain_tileset.tres";
  PTF.TSX_NAME = "pixel_terrain_tileset.tsx";

  PTF.DEFAULT_SEED = 12047;
  PTF.DEFAULT_BIOME = "lush";
  PTF.DEFAULT_SIZE = 16;
  PTF.DEFAULT_DETAIL = 48;

  PTF.MAP_COLS = 20;
  PTF.MAP_ROWS = 14;
})(globalThis.PTF = globalThis.PTF || {});
