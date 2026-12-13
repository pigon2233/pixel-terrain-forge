/* Five hand-picked palettes. Roles are stable so the renderer and the
   palette editor stay in sync. Hex colors only — the renderer never blends. */
(function (PTF) {
  "use strict";

  const PALETTE_KEYS = [
    ["outline", "Outline"],
    ["shadow", "Shadow"],
    ["mid", "Base"],
    ["light", "Light"],
    ["highlight", "Highlight"],
    ["accent", "Accent"],
    ["secondaryDark", "Ground Dark"],
    ["secondaryMid", "Ground"],
    ["secondaryLight", "Ground Light"],
    ["speck", "Speck"],
  ];

  function clonePalette(palette) {
    const copy = {};
    for (let i = 0; i < PALETTE_KEYS.length; i++) {
      const key = PALETTE_KEYS[i][0];
      copy[key] = palette[key];
    }
    return copy;
  }

  const BIOMES = {
    lush: {
      id: "lush",
      name: "Lush Grass & Dirt",
      palette: {
        outline: "#14210c",
        shadow: "#243e16",
        mid: "#3d6b26",
        light: "#5c9436",
        highlight: "#86bc48",
        accent: "#d2e86a",
        secondaryDark: "#3a2616",
        secondaryMid: "#6b4630",
        secondaryLight: "#8d5e3c",
        speck: "#24160e",
      },
    },
    desert: {
      id: "desert",
      name: "Desert Sand & Sandstone",
      palette: {
        outline: "#6e4c28",
        shadow: "#a07840",
        mid: "#d0a85e",
        light: "#e6c584",
        highlight: "#f6e2b4",
        accent: "#fff6d8",
        secondaryDark: "#6a442c",
        secondaryMid: "#8d6240",
        secondaryLight: "#b48458",
        speck: "#4a3018",
      },
    },
    water: {
      id: "water",
      name: "Deep Water & Shoreline",
      palette: {
        outline: "#06243c",
        shadow: "#0a3c64",
        mid: "#0f5e92",
        light: "#1a86b4",
        highlight: "#d4f2fa",
        accent: "#f7fdff",
        secondaryDark: "#3e4a38",
        secondaryMid: "#6d7050",
        secondaryLight: "#a89b70",
        speck: "#d9d0ac",
      },
    },
    dungeon: {
      id: "dungeon",
      name: "Dungeon Stone & Cobble",
      palette: {
        outline: "#100e12",
        shadow: "#2c2a32",
        mid: "#4e4a56",
        light: "#726e7c",
        highlight: "#a29eac",
        accent: "#7a6554",
        secondaryDark: "#0c0a0e",
        secondaryMid: "#1a181e",
        secondaryLight: "#3a3642",
        speck: "#060508",
      },
    },
    snow: {
      id: "snow",
      name: "Snow & Frost Rock",
      palette: {
        outline: "#3e5262",
        shadow: "#9eb6c8",
        mid: "#e4f0f6",
        light: "#f4fafc",
        highlight: "#ffffff",
        accent: "#8ec8e6",
        secondaryDark: "#2a323a",
        secondaryMid: "#46525c",
        secondaryLight: "#6c7a86",
        speck: "#1a2026",
      },
    },
  };

  const BIOME_ORDER = ["lush", "desert", "water", "dungeon", "snow"];

  PTF.PALETTE_KEYS = PALETTE_KEYS;
  PTF.BIOMES = BIOMES;
  PTF.BIOME_ORDER = BIOME_ORDER;
  PTF.clonePalette = clonePalette;
})(globalThis.PTF = globalThis.PTF || {});
