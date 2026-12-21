import type { BuildCategory, BuiltTask, Size } from "../types";

export const PLOT_SIZE = 14;
export const BLOCK_SIDE = 2;
export const STREET_W = 5;
export const BLOCK_SIZE = BLOCK_SIDE * PLOT_SIZE;
export const BLOCK_STRIDE = BLOCK_SIZE + STREET_W;
export const PLOTS_PER_BLOCK = BLOCK_SIDE * BLOCK_SIDE;

export const SIZE_CLEARANCE_RADIUS: Record<Size, number> = {
  small: 3.5,
  medium: 5.0,
  large: 6.8,
  epic: 16.0,
};

export interface BlockCoord {
  bx: number;
  bz: number;
}

export interface CitySection {
  id: "downtown" | "residential" | "bistro" | "greenbelt" | "transit" | "campus" | "artdistrict" | "sportscomplex";
  label: string;
  subtitle: string;
  categories: BuildCategory[];
  groundTint: number;
  accentHex: number;
  blocks: BlockCoord[];
}

export const CITY_SECTIONS: CitySection[] = [
  {
    id: "downtown",
    label: "Downtown Core",
    subtitle: "Offices & Headquarters",
    categories: ["office", "tower"],
    groundTint: 0x24364a,
    accentHex: 0x56b3ff,
    blocks: [
      { bx: 0, bz: 0 },
      { bx: 0, bz: -1 },
      { bx: 1, bz: -1 },
      { bx: 0, bz: -2 },
      { bx: 1, bz: -2 },
      { bx: 0, bz: -3 },
      { bx: 1, bz: -3 },
    ],
  },
  {
    id: "residential",
    label: "Residential Hills",
    subtitle: "Homes & Neighborhoods",
    categories: ["house"],
    groundTint: 0x3b4d38,
    accentHex: 0x9bd089,
    blocks: [
      { bx: -1, bz: 0 },
      { bx: -2, bz: 0 },
      { bx: -1, bz: 1 },
      { bx: -2, bz: 1 },
      { bx: -3, bz: 0 },
      { bx: -3, bz: 1 },
    ],
  },
  {
    id: "bistro",
    label: "Bistro Quarter",
    subtitle: "Cafes & Dining",
    categories: ["cafe", "restaurant"],
    groundTint: 0x4d352a,
    accentHex: 0xf5c674,
    blocks: [
      { bx: 1, bz: 0 },
      { bx: 2, bz: 0 },
      { bx: 1, bz: 1 },
      { bx: 2, bz: 1 },
      { bx: 3, bz: 0 },
      { bx: 3, bz: 1 },
    ],
  },
  {
    id: "greenbelt",
    label: "Botanical Greenbelt",
    subtitle: "Parks & Groves",
    categories: ["park", "tree"],
    groundTint: 0x274d38,
    accentHex: 0x7ee0b1,
    blocks: [
      { bx: 0, bz: 1 },
      { bx: 0, bz: 2 },
      { bx: 1, bz: 2 },
      { bx: 0, bz: 3 },
      { bx: 1, bz: 3 },
      { bx: -1, bz: 2 },
      { bx: -1, bz: 3 },
    ],
  },
  {
    id: "transit",
    label: "Transit Hub",
    subtitle: "Mobility & Boulevards",
    categories: ["car"],
    groundTint: 0x343c48,
    accentHex: 0xff7a7a,
    blocks: [
      { bx: -1, bz: -1 },
      { bx: -2, bz: -1 },
      { bx: -1, bz: -2 },
      { bx: -2, bz: -2 },
      { bx: -3, bz: -1 },
      { bx: -3, bz: -2 },
    ],
  },
  {
    id: "campus",
    label: "Campus Town",
    subtitle: "Schools & Libraries",
    categories: ["school", "library"],
    groundTint: 0x3a3652,
    accentHex: 0xc4a0ff,
    blocks: [
      { bx: 2, bz: -1 },
      { bx: 3, bz: -1 },
      { bx: 2, bz: -2 },
      { bx: 3, bz: -2 },
    ],
  },
  {
    id: "artdistrict",
    label: "Art District",
    subtitle: "Studios & Galleries",
    categories: ["studio"],
    groundTint: 0x4a2d4a,
    accentHex: 0xff8fd4,
    blocks: [
      { bx: -2, bz: 2 },
      { bx: -3, bz: 2 },
      { bx: -2, bz: 3 },
      { bx: -3, bz: 3 },
    ],
  },
  {
    id: "sportscomplex",
    label: "Sports Complex",
    subtitle: "Gyms & Arenas",
    categories: ["gym"],
    groundTint: 0x2d4a3a,
    accentHex: 0x7aff9a,
    blocks: [
      { bx: 2, bz: 2 },
      { bx: 3, bz: 2 },
      { bx: 2, bz: 3 },
      { bx: 3, bz: 3 },
    ],
  },
];

const PLOT_OFFSETS = [
  { x: -PLOT_SIZE / 2, z: -PLOT_SIZE / 2 },
  { x: PLOT_SIZE / 2, z: -PLOT_SIZE / 2 },
  { x: -PLOT_SIZE / 2, z: PLOT_SIZE / 2 },
  { x: PLOT_SIZE / 2, z: PLOT_SIZE / 2 },
];

function blockSpiral(count: number): BlockCoord[] {
  const out: BlockCoord[] = [{ bx: 0, bz: 0 }];
  let ring = 1;
  while (out.length < count) {
    for (let x = -ring; x <= ring && out.length < count; x++) out.push({ bx: x, bz: -ring });
    for (let z = -ring + 1; z <= ring && out.length < count; z++) out.push({ bx: ring, bz: z });
    for (let x = ring - 1; x >= -ring && out.length < count; x--) out.push({ bx: x, bz: ring });
    for (let z = ring - 1; z >= -ring + 1 && out.length < count; z--) out.push({ bx: -ring, bz: z });
    ring++;
  }
  return out;
}

export function getTaskClearanceRadius(size: Size = "medium"): number {
  return SIZE_CLEARANCE_RADIUS[size] ?? SIZE_CLEARANCE_RADIUS.medium;
}

export function getEpicOriginBlock(b: { x: number; z: number }): BlockCoord {
  return {
    bx: Math.floor(b.x / BLOCK_STRIDE),
    bz: Math.floor(b.z / BLOCK_STRIDE),
  };
}

export function getBuildingBlocks(b: { x: number; z: number; size?: Size }): BlockCoord[] {
  if (b.size === "epic") {
    const o = getEpicOriginBlock(b);
    return [
      { bx: o.bx, bz: o.bz },
      { bx: o.bx + 1, bz: o.bz },
      { bx: o.bx, bz: o.bz + 1 },
      { bx: o.bx + 1, bz: o.bz + 1 },
    ];
  }
  return [{ bx: Math.round(b.x / BLOCK_STRIDE), bz: Math.round(b.z / BLOCK_STRIDE) }];
}

export function isOnEpicSuperblockCenter(b: { x: number; z: number }): boolean {
  const o = getEpicOriginBlock(b);
  const cx = (o.bx + 0.5) * BLOCK_STRIDE;
  const cz = (o.bz + 0.5) * BLOCK_STRIDE;
  return Math.abs(b.x - cx) < 1.5 && Math.abs(b.z - cz) < 1.5;
}

function getOccupiedBlockKeys(existingBuilt: { x: number; z: number; size?: Size }[]): Set<string> {
  const set = new Set<string>();
  for (const item of existingBuilt) {
    for (const blk of getBuildingBlocks(item)) {
      set.add(`${blk.bx},${blk.bz}`);
    }
  }
  return set;
}

function getEpicBlockOwnerMap(existingBuilt: { x: number; z: number; size?: Size }[]): Map<string, number> {
  const map = new Map<string, number>();
  existingBuilt.forEach((item, idx) => {
    if (item.size !== "epic") return;
    for (const blk of getBuildingBlocks(item)) {
      map.set(`${blk.bx},${blk.bz}`, idx);
    }
  });
  return map;
}

export function hasBuildingCollision(
  x: number,
  z: number,
  radius: number,
  existingBuilt: { x: number; z: number; size?: Size }[],
): boolean {
  for (const b of existingBuilt) {
    const otherR = getTaskClearanceRadius(b.size || "medium");
    const minDist = radius + otherR + 1.0;
    const dx = b.x - x;
    const dz = b.z - z;
    if (dx * dx + dz * dz < minDist * minDist) {
      return true;
    }
  }
  return false;
}

export function getSectionForCategory(category: BuildCategory = "office"): CitySection {
  return CITY_SECTIONS.find((s) => s.categories.includes(category)) || CITY_SECTIONS[0];
}

export function getSectionCenter(section: CitySection): { x: number; z: number } {
  const b = section.blocks[0];
  return { x: b.bx * BLOCK_STRIDE, z: b.bz * BLOCK_STRIDE };
}

export function getCityPlotPosition(taskIndex: number): { x: number; z: number } {
  const bi = Math.floor(taskIndex / PLOTS_PER_BLOCK);
  const pi = taskIndex % PLOTS_PER_BLOCK;
  const blocks = blockSpiral(bi + 1);
  const b = blocks[bi];
  const o = PLOT_OFFSETS[pi];
  return { x: b.bx * BLOCK_STRIDE + o.x, z: b.bz * BLOCK_STRIDE + o.z };
}

export function getSectionPlotPosition(
  category: BuildCategory = "office",
  size: Size = "medium",
  existingBuilt: { x: number; z: number; size?: Size }[] = [],
): { x: number; z: number } {
  const section = getSectionForCategory(category);
  const radius = getTaskClearanceRadius(size);

  const seen = new Set<string>();
  const candidateBlocks: BlockCoord[] = [];
  for (const b of [...section.blocks, ...blockSpiral(49)]) {
    const key = `${b.bx},${b.bz}`;
    if (!seen.has(key)) {
      seen.add(key);
      candidateBlocks.push(b);
    }
  }

  const occupiedBlockKeys = getOccupiedBlockKeys(existingBuilt);
  const epicOwners = getEpicBlockOwnerMap(existingBuilt);

  // Epic landmarks claim a dedicated 2x2 superblock (4 blocks) with zero neighbors
  if (size === "epic") {
    for (const b of candidateBlocks) {
      const footprint = [
        `${b.bx},${b.bz}`,
        `${b.bx + 1},${b.bz}`,
        `${b.bx},${b.bz + 1}`,
        `${b.bx + 1},${b.bz + 1}`,
      ];
      if (footprint.some((k) => occupiedBlockKeys.has(k))) continue;
      const cx = (b.bx + 0.5) * BLOCK_STRIDE;
      const cz = (b.bz + 0.5) * BLOCK_STRIDE;
      if (!hasBuildingCollision(cx, cz, radius, existingBuilt)) {
        return { x: cx, z: cz };
      }
    }
  }

  for (const b of candidateBlocks) {
    if (epicOwners.has(`${b.bx},${b.bz}`)) continue;
    for (const o of PLOT_OFFSETS) {
      const px = b.bx * BLOCK_STRIDE + o.x;
      const pz = b.bz * BLOCK_STRIDE + o.z;
      if (!hasBuildingCollision(px, pz, radius, existingBuilt)) {
        return { x: px, z: pz };
      }
    }
  }

  return getCityPlotPosition(existingBuilt.length);
}

export function resolveCityCollisions(built: BuiltTask[]): BuiltTask[] {
  const accepted: BuiltTask[] = [];
  let changed = false;

  for (const b of built) {
    const radius = getTaskClearanceRadius(b.size);
    const epicOwners = getEpicBlockOwnerMap(accepted);
    const myBlocks = getBuildingBlocks(b);
    const sharesEpicBlock = myBlocks.some((blk) => epicOwners.has(`${blk.bx},${blk.bz}`));
    const epicMisplaced = b.size === "epic" && !isOnEpicSuperblockCenter(b);
    const epicHitsOccupied =
      b.size === "epic" &&
      myBlocks.some((blk) => getOccupiedBlockKeys(accepted).has(`${blk.bx},${blk.bz}`));

    if (!sharesEpicBlock && !epicMisplaced && !epicHitsOccupied && !hasBuildingCollision(b.x, b.z, radius, accepted)) {
      accepted.push(b);
    } else {
      const pos = getSectionPlotPosition(b.category || "office", b.size, accepted);
      accepted.push({ ...b, x: pos.x, z: pos.z });
      changed = true;
    }
  }

  return changed ? accepted : built;
}

export function getOccupiedBlocks(taskCount: number): BlockCoord[] {
  if (taskCount <= 0) return [];
  return blockSpiral(Math.ceil(taskCount / PLOTS_PER_BLOCK));
}

export function getOccupiedBlocksFromBuildings(built: { x: number; z: number; size?: Size }[]): BlockCoord[] {
  if (built.length === 0) return [{ bx: 0, bz: 0 }];
  const map = new Map<string, BlockCoord>();
  for (const b of built) {
    for (const blk of getBuildingBlocks(b)) {
      const key = `${blk.bx},${blk.bz}`;
      if (!map.has(key)) map.set(key, blk);
    }
  }
  return Array.from(map.values());
}

export function getAvailableEpicPlotsForBuildings(
  built: { x: number; z: number; size?: Size }[],
  maxPlots: number = 12,
): { x: number; z: number }[] {
  const occupiedKeys = getOccupiedBlockKeys(built);
  const candidates: BlockCoord[] = [];
  const seen = new Set<string>();

  for (const sec of CITY_SECTIONS) {
    for (const b of sec.blocks) {
      const key = `${b.bx},${b.bz}`;
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push(b);
      }
    }
  }
  for (const b of blockSpiral(60)) {
    const key = `${b.bx},${b.bz}`;
    if (!seen.has(key)) {
      seen.add(key);
      candidates.push(b);
    }
  }

  const radius = getTaskClearanceRadius("epic");
  const out: { x: number; z: number }[] = [];
  for (const b of candidates) {
    if (out.length >= maxPlots) break;
    const footprint = [
      `${b.bx},${b.bz}`,
      `${b.bx + 1},${b.bz}`,
      `${b.bx},${b.bz + 1}`,
      `${b.bx + 1},${b.bz + 1}`,
    ];
    if (footprint.some((k) => occupiedKeys.has(k))) continue;
    const cx = (b.bx + 0.5) * BLOCK_STRIDE;
    const cz = (b.bz + 0.5) * BLOCK_STRIDE;
    if (!hasBuildingCollision(cx, cz, radius, built)) {
      out.push({ x: cx, z: cz });
    }
  }
  return out;
}

export function getAvailablePlotsForBuildings(
  built: { x: number; z: number; size?: Size }[],
  extraSlots: number = 12,
): { x: number; z: number; bi: number; pi: number }[] {
  const blocks = getOccupiedBlocksFromBuildings(built);
  const seenBlocks = new Set(blocks.map((b) => `${b.bx},${b.bz}`));
  for (const sec of CITY_SECTIONS) {
    for (const sb of sec.blocks.slice(0, 2)) {
      const key = `${sb.bx},${sb.bz}`;
      if (!seenBlocks.has(key)) {
        blocks.push(sb);
        seenBlocks.add(key);
      }
    }
  }

  const epicOwners = getEpicBlockOwnerMap(built);
  const out: { x: number; z: number; bi: number; pi: number }[] = [];
  for (let bi = 0; bi < blocks.length; bi++) {
    const b = blocks[bi];
    if (epicOwners.has(`${b.bx},${b.bz}`)) continue;

    for (let pi = 0; pi < PLOTS_PER_BLOCK; pi++) {
      const o = PLOT_OFFSETS[pi];
      const px = b.bx * BLOCK_STRIDE + o.x;
      const pz = b.bz * BLOCK_STRIDE + o.z;
      if (!hasBuildingCollision(px, pz, SIZE_CLEARANCE_RADIUS.medium, built)) {
        out.push({ x: px, z: pz, bi, pi });
        if (out.length >= extraSlots) return out;
      }
    }
  }
  return out;
}

export function getAvailablePlots(occupiedCount: number, extraSlots: number = 8): { x: number; z: number; bi: number; pi: number }[] {
  const totalNeeded = occupiedCount + extraSlots;
  const totalBlocks = Math.ceil(totalNeeded / PLOTS_PER_BLOCK);
  const blocks = blockSpiral(Math.max(totalBlocks, 1));
  const out: { x: number; z: number; bi: number; pi: number }[] = [];

  for (let bi = 0; bi < blocks.length; bi++) {
    for (let pi = 0; pi < PLOTS_PER_BLOCK; pi++) {
      const globalIdx = bi * PLOTS_PER_BLOCK + pi;
      if (globalIdx < occupiedCount) continue;
      const b = blocks[bi];
      const o = PLOT_OFFSETS[pi];
      out.push({ x: b.bx * BLOCK_STRIDE + o.x, z: b.bz * BLOCK_STRIDE + o.z, bi, pi });
    }
  }
  return out;
}

export interface Road { x: number; z: number; w: number; len: number; vertical: boolean }

function mergeCollinearSegments(map: Map<number, { min: number; max: number }[]>, vertical: boolean): Road[] {
  const out: Road[] = [];
  for (const [coord, segs] of map) {
    segs.sort((a, b) => a.min - b.min);
    const merged: { min: number; max: number }[] = [];
    for (const s of segs) {
      const last = merged[merged.length - 1];
      if (last && s.min <= last.max + 0.5) {
        last.max = Math.max(last.max, s.max);
      } else {
        merged.push({ ...s });
      }
    }
    for (const m of merged) {
      const mid = (m.min + m.max) / 2;
      const len = m.max - m.min;
      out.push(vertical ? { x: coord, z: mid, w: STREET_W, len, vertical: true } : { x: mid, z: coord, w: STREET_W, len, vertical: false });
    }
  }
  return out;
}

export function getRoadsForBlocks(
  blocks: BlockCoord[],
  built: { x: number; z: number; size?: Size }[] = [],
): Road[] {
  if (blocks.length === 0) return [];
  const halfB = BLOCK_SIZE / 2;
  const halfS = STREET_W / 2;
  const epicOwners = getEpicBlockOwnerMap(built);

  const hSegs = new Map<number, { min: number; max: number }[]>();
  const vSegs = new Map<number, { min: number; max: number }[]>();

  const pushSeg = (map: Map<number, { min: number; max: number }[]>, key: number, min: number, max: number) => {
    const arr = map.get(key) || [];
    arr.push({ min, max });
    map.set(key, arr);
  };

  for (const b of blocks) {
    const cx = b.bx * BLOCK_STRIDE;
    const cz = b.bz * BLOCK_STRIDE;
    const myEpic = epicOwners.get(`${b.bx},${b.bz}`);

    for (const dz of [-1, 1]) {
      const neighborEpic = epicOwners.get(`${b.bx},${b.bz + dz}`);
      if (myEpic !== undefined && myEpic === neighborEpic) continue;
      const rz = cz + dz * (halfB + halfS);
      pushSeg(hSegs, rz, cx - halfB - halfS, cx + halfB + halfS);
    }

    for (const dx of [-1, 1]) {
      const neighborEpic = epicOwners.get(`${b.bx + dx},${b.bz}`);
      if (myEpic !== undefined && myEpic === neighborEpic) continue;
      const rx = cx + dx * (halfB + halfS);
      pushSeg(vSegs, rx, cz - halfB - halfS, cz + halfB + halfS);
    }
  }

  return [...mergeCollinearSegments(hSegs, false), ...mergeCollinearSegments(vSegs, true)];
}

export function getRoads(taskCount: number): Road[] {
  if (taskCount <= 0) return [];
  return getRoadsForBlocks(getOccupiedBlocks(taskCount));
}

export interface InfraConfig {
  streetlights: boolean;
  trees: boolean;
  centralPlaza: boolean;
  benches: boolean;
  park: boolean;
  monument: boolean;
}

export function getInfraConfig(taskCount: number): InfraConfig {
  return {
    streetlights: taskCount >= 5,
    trees: taskCount >= 10,
    centralPlaza: taskCount >= 15,
    benches: taskCount >= 25,
    park: taskCount >= 35,
    monument: taskCount >= 50,
  };
}

export function getStreetPropPositionsForBlocks(
  blocks: BlockCoord[],
  taskCount: number,
  built: { x: number; z: number; size?: Size }[] = [],
): { lights: { x: number; z: number; axis: "x" | "z" }[]; trees: { x: number; z: number }[]; benches: { x: number; z: number }[] } {
  const halfB = BLOCK_SIZE / 2;
  const epicOwners = getEpicBlockOwnerMap(built);
  const lights: { x: number; z: number; axis: "x" | "z" }[] = [];
  const trees: { x: number; z: number }[] = [];
  const benches: { x: number; z: number }[] = [];
  const lightKeys = new Set<string>();

  const addLight = (x: number, z: number, axis: "x" | "z") => {
    const key = `${Math.round(x * 10)}:${Math.round(z * 10)}:${axis}`;
    if (lightKeys.has(key)) return;
    lightKeys.add(key);
    lights.push({ x, z, axis });
  };

  for (const b of blocks) {
    const cx = b.bx * BLOCK_STRIDE;
    const cz = b.bz * BLOCK_STRIDE;
    const sw = halfB + STREET_W + 0.8;
    const myEpic = epicOwners.get(`${b.bx},${b.bz}`);

    addLight(cx, cz - sw, "z");
    addLight(cx, cz + sw, "z");
    addLight(cx - sw, cz, "x");
    addLight(cx + sw, cz, "x");

    for (const side of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nEpic = epicOwners.get(`${b.bx + side[0]},${b.bz + side[1]}`);
      if (myEpic !== undefined && myEpic === nEpic) continue;
      trees.push({ x: cx + side[0] * (halfB + STREET_W / 2), z: cz + side[1] * (halfB + STREET_W / 2) });
    }

    if (taskCount >= 25 && myEpic === undefined) {
      benches.push({ x: cx + sw * 0.6, z: cz + sw });
      benches.push({ x: cx - sw * 0.6, z: cz - sw });
    }
  }

  return { lights, trees, benches };
}

export function getStreetPropPositions(taskCount: number) {
  return getStreetPropPositionsForBlocks(getOccupiedBlocks(taskCount), taskCount);
}
