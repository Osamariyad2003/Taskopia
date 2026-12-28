import type { BuiltTask } from "./types";

export interface SharedCity {
  id: string;
  code?: string;
  name: string;
  owner: string;
  workspace: string;
  level: number;
  built: BuiltTask[];
  createdAt: number;
}

export const FOLLOW_KEY = "taskopia_social_follows";
export const PUBLISHED_KEY = "taskopia_social_published";

export const featuredCities: SharedCity[] = [
  { id: "featured-cedar", name: "Cedar Commons", owner: "Maya", workspace: "zen", level: 12, createdAt: 1735689600000, built: [
    { id: "c1", text: "Morning garden", size: "large", category: "park", ws: "zen", t: 1735689600000, seed: 14, x: 0, z: 0, source: "manual" },
    { id: "c2", text: "Community studio", size: "medium", category: "studio", ws: "zen", t: 1735689600000, seed: 31, x: 8, z: 3, source: "manual" },
    { id: "c3", text: "Reading hall", size: "large", category: "library", ws: "zen", t: 1735689600000, seed: 42, x: -7, z: 8, source: "manual" },
  ] },
  { id: "featured-neon", name: "Neon Quarter", owner: "Alex", workspace: "developer", level: 18, createdAt: 1735776000000, built: [
    { id: "n1", text: "Launch tower", size: "epic", category: "tower", ws: "developer", t: 1735776000000, seed: 72, x: 0, z: 0, source: "manual" },
    { id: "n2", text: "Product cafe", size: "medium", category: "cafe", ws: "developer", t: 1735776000000, seed: 18, x: 9, z: 4, source: "manual" },
    { id: "n3", text: "Design school", size: "large", category: "school", ws: "developer", t: 1735776000000, seed: 54, x: -8, z: 7, source: "manual" },
  ] },
  { id: "featured-solar", name: "Solar Sanctuary", owner: "Sam", workspace: "eco", level: 9, createdAt: 1735862400000, built: [
    { id: "s1", text: "Bio dome", size: "epic", category: "tower", ws: "eco", t: 1735862400000, seed: 23, x: 0, z: 0, source: "manual" },
    { id: "s2", text: "Green gym", size: "medium", category: "gym", ws: "eco", t: 1735862400000, seed: 88, x: 8, z: 5, source: "manual" },
    { id: "s3", text: "Courtyard", size: "small", category: "park", ws: "eco", t: 1735862400000, seed: 65, x: -7, z: 6, source: "manual" },
  ] },
];

export function readSocialJson<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

export function encodeSharedCity(city: SharedCity) {
  const bytes = new TextEncoder().encode(JSON.stringify(city));
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeSharedCity(value: string): SharedCity | null {
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const city = JSON.parse(new TextDecoder().decode(bytes)) as SharedCity;
    return city && typeof city.id === "string" && typeof city.name === "string" ? city : null;
  } catch {
    return null;
  }
}

export function createCityCode(city: SharedCity): string {
  if (city.code) return city.code;
  const text = `${city.id}:${city.name}:${city.createdAt}`;
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36).toUpperCase().padStart(7, "0").slice(-7);
}
