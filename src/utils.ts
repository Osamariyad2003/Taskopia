import type { AppState, Level, Season, Workspace } from "./types";
import { LEVELS, SCHEMA_VERSION, SEASONS, WORKSPACES } from "./constants";

export function rand(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

export function fibonacciPos(i: number) {
  const phi = Math.PI * (3 - Math.sqrt(5));
  const r = Math.sqrt(i + 1) * 2.1;
  const angle = i * phi;
  return { x: Math.cos(angle) * r, z: Math.sin(angle) * r };
}

export function getWorkspace(id: string | null): Workspace | undefined {
  return WORKSPACES.find((w) => w.id === id);
}

export function getSeason(taskCount: number): Season {
  for (const s of SEASONS) {
    if (taskCount >= s.min && taskCount <= s.max) return s;
  }
  return SEASONS[SEASONS.length - 1];
}

export function getLevel(taskCount: number): Level {
  let cur = LEVELS[0];
  for (const l of LEVELS) {
    if (taskCount >= l.min) cur = l;
  }
  return cur;
}

export function formatTime(t: number): string {
  const d = Date.now() - t;
  if (d < 60_000) return "just now";
  if (d < 3_600_000) return Math.floor(d / 60_000) + "m ago";
  if (d < 86_400_000) return Math.floor(d / 3_600_000) + "h ago";
  return new Date(t).toLocaleDateString();
}

export function formatTimer(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

export function getActiveCity(state: Pick<AppState, "cities" | "activeCityId">) {
  return state.cities.find((c) => c.id === state.activeCityId) || state.cities[0] || undefined;
}

export function defaultState(): AppState {
  return {
    schema_version: SCHEMA_VERSION,
    workspace: null,
    activeCityId: null,
    cities: [],
    taskCount: 0,
    level: 1,
    season: "spring",
    score: 0,
    co2: 0,
    dailyGoal: 5,
    built: [],
    log: [],
    todos: [],
    blueprints: [
      {
        id: "bp_starter_tower",
        name: "Eco Glass Tower",
        category: "office",
        size: "medium",
        custom: {
          primaryColor: "#1d3557",
          accentColor: "#7ee0b1",
          windowColor: "#bce3ff",
          roofStyle: "flat",
          rooftop: "garden",
          heightScale: 1.15,
          widthScale: 1.0,
          rotation: 0,
          glowing: true,
        },
        createdAt: Date.now(),
      },
      {
        id: "bp_cozy_cafe",
        name: "Corner Espresso",
        category: "cafe",
        size: "small",
        custom: {
          primaryColor: "#b86b4b",
          accentColor: "#f5c674",
          windowColor: "#ffe4b5",
          roofStyle: "flat",
          rooftop: "sign",
          heightScale: 1.0,
          widthScale: 1.05,
          rotation: 0,
          glowing: true,
        },
        createdAt: Date.now(),
      },
    ],
    notionPages: [],
    syncedNotionIds: [],
    lastSyncAt: null,
    createdAt: Date.now(),
    lastActiveAt: Date.now(),
    settings: {
      reducedMotion: false,
      night: false,
      onboarded: false,
      carColor: "#009e5c",
      carCamera: "chase",
      carSize: "standard",
      carSpeed: "sport",
      carAccent: "#d8e0e8",
      carStyle: "sleek",
      carSound: true,
      humanOutfit: "green",
      humanSkin: "tan",
      humanHeight: "standard",
      humanSpeed: "brisk",
      humanCamera: "chase",
    },
    focusSessions: [],
  };
}
