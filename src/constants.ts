import type { Workspace, Season, Level, Size, BuildingCustom, BuildCategory } from "./types";

export const STORAGE_KEY = "workspace_world_v1";
export const SCHEMA_VERSION = 1;

export const SIZES: Size[] = ["small", "medium", "large", "epic"];
export const CATEGORIES: BuildCategory[] = ["office", "house", "cafe", "restaurant", "park", "tree", "car"];
export const SIZE_SCORE: Record<Size, number> = { small: 10, medium: 25, large: 60, epic: 150 };
export const SIZE_CO2: Record<Size, number> = { small: 3, medium: 8, large: 15, epic: 25 };
export const SIZE_SCALE: Record<Size, number> = { small: 0.7, medium: 1.05, large: 1.55, epic: 2.25 };

export interface BuildingPreset {
  id: string;
  name: string;
  desc: string;
  custom: BuildingCustom;
}

export const BUILDING_PRESETS: BuildingPreset[] = [
  {
    id: "cyber-neon",
    name: "Cyber Neon",
    desc: "Midnight slate & electric mint",
    custom: {
      primaryColor: "#142033",
      accentColor: "#7ee0b1",
      windowColor: "#56b3ff",
      roofStyle: "flat",
      rooftop: "antenna",
      heightScale: 1.15,
      widthScale: 1.0,
      glowing: true,
    },
  },
  {
    id: "warm-brick",
    name: "Warm Brick",
    desc: "Classic terracotta & amber glow",
    custom: {
      primaryColor: "#8b3f2b",
      accentColor: "#d9a066",
      windowColor: "#ffe29a",
      roofStyle: "gable",
      rooftop: "chimney",
      heightScale: 1.0,
      widthScale: 1.05,
      glowing: true,
    },
  },
  {
    id: "minimal-glass",
    name: "Minimal Glass",
    desc: "Crisp gallery white & sky blue",
    custom: {
      primaryColor: "#e8eef5",
      accentColor: "#63b3ed",
      windowColor: "#bce3ff",
      roofStyle: "dome",
      rooftop: "none",
      heightScale: 1.1,
      widthScale: 1.0,
      glowing: true,
    },
  },
  {
    id: "solar-eco",
    name: "Solar Eco",
    desc: "Forest sage with rooftop garden",
    custom: {
      primaryColor: "#2e4d3b",
      accentColor: "#7ee0b1",
      windowColor: "#fff0b3",
      roofStyle: "flat",
      rooftop: "garden",
      heightScale: 1.0,
      widthScale: 1.05,
      glowing: true,
    },
  },
  {
    id: "gold-luxury",
    name: "Gold Crest",
    desc: "Obsidian tower & champagne gold",
    custom: {
      primaryColor: "#181924",
      accentColor: "#f5c674",
      windowColor: "#ffe6a7",
      roofStyle: "spire",
      rooftop: "helipad",
      heightScale: 1.25,
      widthScale: 0.95,
      glowing: true,
    },
  },
  {
    id: "bistro-pop",
    name: "Bistro Pop",
    desc: "Coral facade & glowing neon sign",
    custom: {
      primaryColor: "#c95b4b",
      accentColor: "#f5c674",
      windowColor: "#ffd89b",
      roofStyle: "flat",
      rooftop: "sign",
      heightScale: 0.95,
      widthScale: 1.1,
      glowing: true,
    },
  },
];

export const COLOR_SWATCHES = [
  "#142033", "#263859", "#3d5a80", "#8b3f2b", "#c95b4b",
  "#2e4d3b", "#4a6fa5", "#e8eef5", "#d9c2a3", "#181924",
  "#7ee0b1", "#56b3ff", "#f5c674", "#ff7a7a", "#c084fc",
];

export const LEVELS: Level[] = [
  { lvl: 1, min: 0, name: "Foundling" },
  { lvl: 2, min: 5, name: "Builder" },
  { lvl: 3, min: 15, name: "Architect" },
  { lvl: 4, min: 30, name: "Visionary" },
  { lvl: 5, min: 55, name: "Mythmaker" },
];

export const SEASONS: Season[] = [
  {
    id: "spring", min: 0, max: 4, name: "Spring",
    sky: 0x9bc6e0, fog: 0xc8dde7, ground: 0x57704c,
    light: 0xfff2d6, ambient: 0x9fb6c2,
    particle: { kind: "petal", color: 0xc8e9b7, count: 90 },
  },
  {
    id: "summer", min: 5, max: 11, name: "Summer",
    sky: 0x6ab1d0, fog: 0xb3d7e8, ground: 0x6c854a,
    light: 0xfff4cb, ambient: 0xb6c8d2,
    particle: { kind: "firefly", color: 0xfff1a8, count: 55 },
  },
  {
    id: "autumn", min: 12, max: 21, name: "Autumn",
    sky: 0xc28b5c, fog: 0xd4a376, ground: 0x76573a,
    light: 0xffd6a1, ambient: 0xa9907c,
    particle: { kind: "leaf", color: 0xd07a3a, count: 120 },
  },
  {
    id: "winter", min: 22, max: Infinity, name: "Winter",
    sky: 0x8da3b8, fog: 0xc7d0d8, ground: 0x6e7a86,
    light: 0xeaf2ff, ambient: 0x8da3b8,
    particle: { kind: "snow", color: 0xffffff, count: 160 },
  },
];

export const WORKSPACE_SECTIONS: { id: Workspace["section"]; label: string; desc: string }[] = [
  { id: "work", label: "Work & Tech", desc: "High-focus engineering, startups, and analytical hubs" },
  { id: "creative", label: "Creative & Study", desc: "Studios, libraries, and academic campuses" },
  { id: "lifestyle", label: "Health & Lifestyle", desc: "Arenas, bistros, and tranquil mindfulness villages" },
  { id: "nature", label: "Nature & Exploration", desc: "Eco sanctuaries, coastal harbors, and observatories" },
];

export const WORKSPACES: Workspace[] = [
  {
    id: "developer", section: "work", role: "Developer", city: "Tech City",
    desc: "Dark glass towers, neon stripes, glowing windows.",
    palette: ["#0d1726", "#1a2a40", "#7ee0b1", "#56b3ff", "#f5c674"],
    ground: 0x2a3f55,
    objects: { small: "Debug Station", medium: "Code Tower", large: "Feature Highrise", epic: "HQ Skyscraper" },
  },
  {
    id: "founder", section: "work", role: "Founder", city: "Startup Ecosystem",
    desc: "Modern glass, cranes, offices, startup signage.",
    palette: ["#0c1322", "#152238", "#85f0c1", "#65a4ff", "#f5c674"],
    ground: 0x33405a,
    objects: { small: "Idea Garage", medium: "Product Studio", large: "VC Tower", epic: "Unicorn HQ" },
  },
  {
    id: "finance", section: "work", role: "Analyst", city: "Finance Harbor",
    desc: "Marble & brass towers, exchange halls, golden spires.",
    palette: ["#1b2430", "#2f3d4f", "#f5c674", "#9ad1ed", "#e8eef5"],
    ground: 0x2d3744,
    objects: { small: "Ledger Kiosk", medium: "Trade Pavilion", large: "Exchange Tower", epic: "Reserve Citadel" },
  },
  {
    id: "writer", section: "creative", role: "Writer", city: "Library Town",
    desc: "Warm brick, chimneys, arched windows, candle lights.",
    palette: ["#3a1f12", "#7a3b22", "#d2a26b", "#efce8b", "#ffba7a"],
    ground: 0x3d2c1c,
    objects: { small: "Writer Cottage", medium: "Gazette Office", large: "Library Wing", epic: "Grand Archive" },
  },
  {
    id: "designer", section: "creative", role: "Designer", city: "Art District",
    desc: "White galleries, colorful accents, abstract sculptures.",
    palette: ["#f5f5f5", "#e8e8ee", "#ff7a7a", "#7ad6ff", "#f5c674"],
    ground: 0x6b6b78,
    objects: { small: "Sketch Studio", medium: "Design Workshop", large: "Gallery Tower", epic: "Design Museum" },
  },
  {
    id: "student", section: "creative", role: "Student", city: "Campus Town",
    desc: "Red brick, ivy, columns, clock towers.",
    palette: ["#5b1a1a", "#8b2e2e", "#dcc28a", "#1f3552", "#9bd089"],
    ground: 0x3e2a22,
    objects: { small: "Study Dorm", medium: "Lecture Hall", large: "Faculty Building", epic: "Grand Library" },
  },
  {
    id: "athlete", section: "lifestyle", role: "Athlete", city: "Sports Complex",
    desc: "Arenas, tracks, torches, scoreboards.",
    palette: ["#102017", "#234b34", "#d2b06a", "#ff7a7a", "#7ee0b1"],
    ground: 0x2e4a35,
    objects: { small: "Yoga Pavilion", medium: "Training Center", large: "Athletics Stadium", epic: "Olympic Colosseum" },
  },
  {
    id: "culinary", section: "lifestyle", role: "Hospitality", city: "Cafe Quarter",
    desc: "Terracotta bistros, striped awnings, warm lantern patios.",
    palette: ["#8f4330", "#c95b4b", "#f5c674", "#ffe4b5", "#7ee0b1"],
    ground: 0x4c3629,
    objects: { small: "Espresso Stand", medium: "Corner Bistro", large: "Roastery Hall", epic: "Grand Market" },
  },
  {
    id: "wellness", section: "lifestyle", role: "Mindfulness", city: "Zen Village",
    desc: "Cedar pagodas, stone lanterns, serene courtyard gardens.",
    palette: ["#3a2d24", "#6e523e", "#9bd089", "#ffe29a", "#d9c2a3"],
    ground: 0x3b4938,
    objects: { small: "Tea Hut", medium: "Meditation Hall", large: "Cedar Pagoda", epic: "Sanctuary Temple" },
  },
  {
    id: "eco", section: "nature", role: "Sustainability", city: "Solar Sanctuary",
    desc: "Timber biomes, solar canopies, lush rooftop gardens.",
    palette: ["#254032", "#3e6b52", "#7ee0b1", "#bce3ff", "#d4b483"],
    ground: 0x2d4a39,
    objects: { small: "Solar Pod", medium: "Greenhouse Lab", large: "Bio Dome", epic: "Eden Conservatory" },
  },
  {
    id: "travel", section: "nature", role: "Explorer", city: "Harbor Port",
    desc: "Coastal stone piers, dockside lofts, glowing lighthouses.",
    palette: ["#22384f", "#3d5a80", "#f5c674", "#ff7a7a", "#e8eef5"],
    ground: 0x2b3e52,
    objects: { small: "Pier Boathouse", medium: "Harbor Master", large: "Maritime Depot", epic: "Beacon Lighthouse" },
  },
  {
    id: "cosmos", section: "nature", role: "Researcher", city: "Space Observatory",
    desc: "Sleek white domes, radar dishes, starlight beacons.",
    palette: ["#1e2638", "#e8eef5", "#7ad6ff", "#c084fc", "#f5c674"],
    ground: 0x232b3d,
    objects: { small: "Relay Dish", medium: "Telemetry Lab", large: "Starlight Dome", epic: "Orbital Array" },
  },
];

export const FEATURED_WORKSPACES = WORKSPACES.filter((workspace) =>
  ["developer", "founder", "writer", "designer", "wellness", "eco"].includes(workspace.id),
);
