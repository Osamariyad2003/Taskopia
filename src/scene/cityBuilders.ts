import * as THREE from "three";
import type { Size, BuildCategory, BuildingCustom } from "../types";
import { rand } from "../utils";
import { applyBuildingCustom } from "./customDecor";

function box(w: number, h: number, d: number, color: number | THREE.Color, opts: any = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.MeshStandardMaterial({
    color, roughness: opts.rough ?? 0.65, metalness: opts.metal ?? 0.08,
    emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.emissiveI ?? 0,
  });
  const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; return x;
}
function cyl(rT: number, rB: number, h: number, seg: number, color: number | THREE.Color, opts: any = {}) {
  const g = new THREE.CylinderGeometry(rT, rB, h, seg);
  const m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.65, metalness: opts.metal ?? 0.1 });
  const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; return x;
}
function cone(r: number, h: number, seg: number, color: number | THREE.Color) {
  const g = new THREE.ConeGeometry(r, h, seg);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true });
  const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; return x;
}
function sphere(r: number, color: number | THREE.Color, opts: any = {}) {
  const g = new THREE.SphereGeometry(r, 16, 12);
  const m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.55, metalness: opts.metal ?? 0, emissive: opts.emissive ?? 0, emissiveIntensity: opts.emissiveI ?? 0 });
  const x = new THREE.Mesh(g, m); x.castShadow = true; return x;
}

// ─── House ───
function buildHouse(size: Size, rng: () => number, custom?: BuildingCustom): THREE.Group {
  const g = new THREE.Group();
  const s = { small: { w: 1.8, h: 1.4, d: 1.6 }, medium: { w: 2.4, h: 1.8, d: 2.0 }, large: { w: 3.2, h: 2.4, d: 2.6 }, epic: { w: 4.0, h: 3.0, d: 3.2 } }[size];
  const wallColor = custom?.primaryColor ? new THREE.Color(custom.primaryColor) : [0xd4a574, 0xc9b896, 0xe8d5b7, 0xb8956a][Math.floor(rng() * 4)];
  const roofColor = custom?.accentColor ? new THREE.Color(custom.accentColor) : [0x8b4513, 0xa0522d, 0x6b3410, 0x954535][Math.floor(rng() * 4)];
  const winColor = custom?.windowColor ? new THREE.Color(custom.windowColor) : 0xfff8dc;

  const body = box(s.w, s.h, s.d, wallColor, { rough: 0.9 }); body.position.y = s.h / 2; g.add(body);
  let roofY = s.h;
  if (!custom?.roofStyle || custom.roofStyle === "auto") {
    const roof = cone(Math.max(s.w, s.d) * 0.75, s.h * 0.6, 4, roofColor);
    roof.position.y = s.h + s.h * 0.3; roof.rotation.y = Math.PI / 4; g.add(roof);
    roofY = s.h + s.h * 0.5;
  }

  // door
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.9), new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.8 }));
  door.position.set(0, 0.45, s.d / 2 + 0.01); g.add(door);

  // windows
  const winCount = size === "small" ? 2 : size === "medium" ? 3 : 4;
  for (let i = 0; i < winCount; i++) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.4), new THREE.MeshBasicMaterial({ color: winColor, transparent: true, opacity: 0.85 }));
    const wx = -s.w / 2 + 0.4 + i * (s.w - 0.8) / Math.max(1, winCount - 1);
    win.position.set(wx, s.h * 0.6, s.d / 2 + 0.01); g.add(win);
  }

  // chimney (only if auto rooftop or explicitly none not chosen)
  if (!custom?.rooftop || custom.rooftop === "none") {
    const chimney = box(0.3, 0.8, 0.3, 0x8b4513); chimney.position.set(s.w * 0.25, s.h + s.h * 0.4, 0); g.add(chimney);
  }

  // small garden fence
  if (size !== "small") {
    for (let i = 0; i < 4; i++) {
      const post = box(0.06, 0.4, 0.06, 0x8b6914);
      const angle = (i / 4) * Math.PI * 2;
      post.position.set(Math.cos(angle) * (s.w * 0.7), 0.2, Math.sin(angle) * (s.d * 0.7)); g.add(post);
    }
  }

  applyBuildingCustom(g, custom, {
    footW: s.w,
    footD: s.d,
    roofY,
    accentColor: new THREE.Color(roofColor),
    windowColor: new THREE.Color(winColor),
  });
  return g;
}

// ─── Cafe ───
function buildCafe(size: Size, rng: () => number, custom?: BuildingCustom): THREE.Group {
  const g = new THREE.Group();
  const s = { small: { w: 2.0, h: 1.2, d: 1.8 }, medium: { w: 2.6, h: 1.6, d: 2.2 }, large: { w: 3.4, h: 2.0, d: 2.8 }, epic: { w: 4.2, h: 2.4, d: 3.4 } }[size];
  const cafeColors = [0xc4785c, 0xb06040, 0xa0522d, 0xd4956a];
  const awningColors = [0xe74c3c, 0x2ecc71, 0x3498db, 0xf39c12];
  const wallColor = custom?.primaryColor ? new THREE.Color(custom.primaryColor) : cafeColors[Math.floor(rng() * 4)];
  const awningColor = custom?.accentColor ? new THREE.Color(custom.accentColor) : awningColors[Math.floor(rng() * 4)];
  const winColor = custom?.windowColor ? new THREE.Color(custom.windowColor) : 0xffe4b5;

  const body = box(s.w, s.h, s.d, wallColor, { rough: 0.75 }); body.position.y = s.h / 2; g.add(body);

  // flat roof
  const roof = box(s.w + 0.2, 0.1, s.d + 0.2, 0x4a3728); roof.position.y = s.h + 0.05; g.add(roof);

  // big front window
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(s.w * 0.7, s.h * 0.5), new THREE.MeshBasicMaterial({ color: winColor, transparent: true, opacity: 0.8 }));
  glass.position.set(0, s.h * 0.55, s.d / 2 + 0.01); g.add(glass);

  // awning
  const awning = box(s.w * 0.85, 0.06, 0.6, awningColor); awning.position.set(0, s.h * 0.82, s.d / 2 + 0.3); g.add(awning);

  // door
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.85), new THREE.MeshStandardMaterial({ color: 0x3a200d }));
  door.position.set(s.w * 0.35, 0.42, s.d / 2 + 0.01); g.add(door);

  // outdoor tables
  const tableCount = size === "small" ? 1 : size === "medium" ? 2 : 3;
  for (let i = 0; i < tableCount; i++) {
    const tx = -s.w * 0.4 + i * 1.4;
    const tableTop = cyl(0.3, 0.3, 0.04, 12, 0xdeb887); tableTop.position.set(tx, 0.55, s.d / 2 + 1.0); g.add(tableTop);
    const tableLeg = cyl(0.04, 0.04, 0.55, 8, 0x666666); tableLeg.position.set(tx, 0.275, s.d / 2 + 1.0); g.add(tableLeg);
    // chairs
    for (let c = -1; c <= 1; c += 2) {
      const chair = box(0.2, 0.35, 0.2, 0x8b6914); chair.position.set(tx + c * 0.4, 0.175, s.d / 2 + 1.0); g.add(chair);
    }
  }

  // coffee cup sign on roof (if no custom rooftop)
  if (!custom?.rooftop || custom.rooftop === "none") {
    const cup = cyl(0.15, 0.12, 0.25, 12, 0xffffff); cup.position.set(0, s.h + 0.25, 0); g.add(cup);
    const steam = sphere(0.08, 0xcccccc, { emissive: 0xcccccc, emissiveI: 0.5 }); steam.position.set(0.05, s.h + 0.5, 0); g.add(steam);
  }

  applyBuildingCustom(g, custom, {
    footW: s.w,
    footD: s.d,
    roofY: s.h + 0.1,
    accentColor: new THREE.Color(awningColor),
    windowColor: new THREE.Color(winColor),
  });

  return g;
}

// ─── Restaurant ───
function buildRestaurant(size: Size, rng: () => number, custom?: BuildingCustom): THREE.Group {
  const g = new THREE.Group();
  const s = { small: { w: 2.2, h: 1.4, d: 2.0 }, medium: { w: 2.8, h: 1.8, d: 2.4 }, large: { w: 3.6, h: 2.2, d: 3.0 }, epic: { w: 4.4, h: 2.8, d: 3.6 } }[size];
  const colors = [0x8b0000, 0x2f4f4f, 0x191970, 0x4a0e4e];
  const wallColor = custom?.primaryColor ? new THREE.Color(custom.primaryColor) : colors[Math.floor(rng() * 4)];
  const trimColor = custom?.accentColor ? new THREE.Color(custom.accentColor) : 0xdaa520;
  const winColor = custom?.windowColor ? new THREE.Color(custom.windowColor) : 0xffa500;

  const body = box(s.w, s.h, s.d, wallColor, { rough: 0.6, metal: 0.15 }); body.position.y = s.h / 2; g.add(body);

  // decorative top trim
  const trim = box(s.w + 0.1, 0.15, s.d + 0.1, trimColor, { metal: 0.4 }); trim.position.y = s.h; g.add(trim);
  const roof = box(s.w + 0.3, 0.08, s.d + 0.3, 0x2a2a2a); roof.position.y = s.h + 0.15; g.add(roof);

  // large windows with warm glow
  for (let side = -1; side <= 1; side += 2) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(s.w * 0.35, s.h * 0.5), new THREE.MeshBasicMaterial({ color: winColor, transparent: true, opacity: 0.75 }));
    win.position.set(side * s.w * 0.22, s.h * 0.5, s.d / 2 + 0.01); g.add(win);
  }

  // entrance with columns
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.95), new THREE.MeshStandardMaterial({ color: 0x1a0a05 }));
  door.position.set(0, 0.47, s.d / 2 + 0.01); g.add(door);
  for (let side = -1; side <= 1; side += 2) {
    const col = cyl(0.08, 0.08, s.h * 0.9, 12, trimColor, { metal: 0.3 });
    col.position.set(side * 0.45, s.h * 0.45, s.d / 2 + 0.1); g.add(col);
  }

  // neon sign on top
  if (!custom?.rooftop || custom.rooftop === "none") {
    const sign = box(s.w * 0.5, 0.3, 0.08, trimColor, { emissive: new THREE.Color(trimColor).getHex(), emissiveI: 0.8 });
    sign.position.set(0, s.h + 0.35, s.d / 2 + 0.1); g.add(sign);
  }

  // outdoor dining area (larger sizes)
  if (size !== "small") {
    const patio = box(s.w * 0.8, 0.04, 1.2, 0x8b7355); patio.position.set(0, 0.02, s.d / 2 + 0.9); g.add(patio);
    const umbrellaCount = size === "medium" ? 1 : 2;
    for (let i = 0; i < umbrellaCount; i++) {
      const ux = i === 0 ? -s.w * 0.2 : s.w * 0.2;
      const pole = cyl(0.03, 0.03, 1.2, 8, 0x666666); pole.position.set(ux, 0.6, s.d / 2 + 0.9); g.add(pole);
      const umbrella = cone(0.5, 0.3, 8, custom?.accentColor ? trimColor : [0xe74c3c, 0x2ecc71, 0xf1c40f][Math.floor(rng() * 3)]);
      umbrella.position.set(ux, 1.25, s.d / 2 + 0.9); g.add(umbrella);
    }
  }

  applyBuildingCustom(g, custom, {
    footW: s.w,
    footD: s.d,
    roofY: s.h + 0.19,
    accentColor: new THREE.Color(trimColor),
    windowColor: new THREE.Color(winColor),
  });

  return g;
}

// ─── Park ───
function buildPark(size: Size, rng: () => number, custom?: BuildingCustom): THREE.Group {
  const g = new THREE.Group();
  const s = { small: { r: 2.0 }, medium: { r: 3.0 }, large: { r: 4.0 }, epic: { r: 5.5 } }[size];

  // grass platform
  const grassColor = custom?.primaryColor ? new THREE.Color(custom.primaryColor) : 0x4a8c3f;
  const grass = cyl(s.r, s.r, 0.12, 24, grassColor, { rough: 1.0 });
  grass.position.y = 0.06; grass.receiveShadow = true; g.add(grass);

  // path through the park
  const path = box(s.r * 1.6, 0.02, 0.5, 0xc4a882);
  path.position.y = 0.13; g.add(path);

  // trees
  const treeCount = size === "small" ? 2 : size === "medium" ? 4 : size === "large" ? 6 : 8;
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + rng() * 0.4;
    const dist = s.r * 0.5 + rng() * s.r * 0.3;
    const treeH = 0.8 + rng() * 1.2;
    const trunk = cyl(0.06, 0.08, treeH, 8, 0x5c3a1e);
    trunk.position.set(Math.cos(angle) * dist, treeH / 2 + 0.12, Math.sin(angle) * dist); g.add(trunk);
    const foliage = sphere(0.35 + rng() * 0.25, [0x2d8a4e, 0x3aa55c, 0x228b22, 0x4caf50][Math.floor(rng() * 4)]);
    foliage.position.set(Math.cos(angle) * dist, treeH + 0.3, Math.sin(angle) * dist); g.add(foliage);
  }

  // benches
  const benchCount = size === "small" ? 1 : size === "medium" ? 2 : 3;
  for (let i = 0; i < benchCount; i++) {
    const angle = (i / benchCount) * Math.PI * 2 + 0.5;
    const dist = s.r * 0.35;
    const bench = box(0.8, 0.25, 0.3, 0x8b6914);
    bench.position.set(Math.cos(angle) * dist, 0.25, Math.sin(angle) * dist); g.add(bench);
    const backrest = box(0.8, 0.2, 0.06, 0x8b6914);
    backrest.position.set(Math.cos(angle) * dist, 0.4, Math.sin(angle) * dist - 0.12); g.add(backrest);
  }

  // fountain (medium+)
  if (size !== "small") {
    const basin = cyl(0.5, 0.6, 0.3, 16, 0x8899aa, { metal: 0.3 });
    basin.position.y = 0.27; g.add(basin);
    const water = cyl(0.45, 0.45, 0.05, 16, 0x4499cc, { rough: 0.2 });
    water.position.y = 0.4; g.add(water);
    const spout = cyl(0.06, 0.06, 0.6, 8, 0x8899aa);
    spout.position.y = 0.6; g.add(spout);
    const topWater = sphere(0.12, 0x66bbee, { emissive: 0x2288aa, emissiveI: 0.3 });
    topWater.position.y = 0.95; g.add(topWater);
  }

  // flowers (large+)
  if (size === "large" || size === "epic") {
    const flowerColors = [0xff69b4, 0xff4500, 0xffd700, 0x9370db, 0xff6347];
    for (let i = 0; i < 12; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = s.r * 0.2 + rng() * s.r * 0.5;
      const flower = sphere(0.08, custom?.accentColor ? new THREE.Color(custom.accentColor) : flowerColors[Math.floor(rng() * flowerColors.length)]);
      flower.position.set(Math.cos(angle) * dist, 0.2 + rng() * 0.1, Math.sin(angle) * dist); g.add(flower);
    }
  }

  if (custom?.widthScale) g.scale.set(custom.widthScale, custom.heightScale ?? 1, custom.widthScale);
  else if (custom?.heightScale) g.scale.set(1, custom.heightScale, 1);
  if (custom?.rotation) g.rotation.y = (custom.rotation * Math.PI) / 180;

  return g;
}

// ─── Single Tree ───
function buildTree(size: Size, rng: () => number, custom?: BuildingCustom): THREE.Group {
  const g = new THREE.Group();
  const treeType = Math.floor(rng() * 3);
  const heights = { small: 1.5, medium: 2.5, large: 3.5, epic: 5.0 };
  const h = heights[size];

  const trunkColor = custom?.accentColor ? new THREE.Color(custom.accentColor) : 0x5c3a1e;
  const leafColor = custom?.primaryColor ? new THREE.Color(custom.primaryColor) : 0x2d8a4e;

  const trunk = cyl(0.08 + h * 0.02, 0.1 + h * 0.025, h * 0.6, 8, trunkColor, { rough: 0.9 });
  trunk.position.y = h * 0.3; g.add(trunk);

  if (treeType === 0) {
    // round tree
    const foliage = sphere(h * 0.3, leafColor, { rough: 0.9 });
    foliage.position.y = h * 0.65; g.add(foliage);
    if (size !== "small") {
      const f2 = sphere(h * 0.22, custom?.primaryColor ? leafColor : 0x3aa55c, { rough: 0.9 });
      f2.position.set(h * 0.12, h * 0.75, h * 0.08); g.add(f2);
    }
  } else if (treeType === 1) {
    // pine/cone tree
    for (let i = 0; i < 3; i++) {
      const layerR = h * 0.25 * (1 - i * 0.2);
      const layerH = h * 0.25;
      const layer = cone(layerR, layerH, 8, custom?.primaryColor ? leafColor : [0x1a6b3a, 0x228b22, 0x2e7d32][i % 3]);
      layer.position.y = h * 0.45 + i * h * 0.18; g.add(layer);
    }
  } else {
    // bushy tree
    const bushCount = size === "small" ? 2 : 4;
    for (let i = 0; i < bushCount; i++) {
      const bx = (rng() - 0.5) * h * 0.3;
      const bz = (rng() - 0.5) * h * 0.3;
      const f = sphere(h * 0.18 + rng() * h * 0.1, custom?.primaryColor ? leafColor : [0x4caf50, 0x388e3c, 0x2e7d32][Math.floor(rng() * 3)]);
      f.position.set(bx, h * 0.6 + rng() * h * 0.15, bz); g.add(f);
    }
  }

  if (custom?.widthScale || custom?.heightScale) {
    g.scale.set(custom.widthScale ?? 1, custom.heightScale ?? 1, custom.widthScale ?? 1);
  }
  if (custom?.rotation) g.rotation.y = (custom.rotation * Math.PI) / 180;

  return g;
}

// ─── Car ───
function buildCar(_size: Size, rng: () => number, custom?: BuildingCustom): THREE.Group {
  const g = new THREE.Group();
  const carColors = [0xe74c3c, 0x3498db, 0xf1c40f, 0x2ecc71, 0x9b59b6, 0xe67e22, 0xecf0f1, 0x2c3e50];
  const bodyColor = custom?.primaryColor ? new THREE.Color(custom.primaryColor) : carColors[Math.floor(rng() * carColors.length)];
  const cabinColor = custom?.accentColor ? new THREE.Color(custom.accentColor) : bodyColor;
  const isVan = rng() > 0.7;

  if (isVan) {
    const body = box(2.0, 0.7, 0.9, bodyColor, { rough: 0.4, metal: 0.3 }); body.position.y = 0.55; g.add(body);
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.5), new THREE.MeshBasicMaterial({ color: custom?.windowColor ? new THREE.Color(custom.windowColor) : 0x87ceeb, transparent: true, opacity: 0.7 }));
    windshield.position.set(1.0, 0.65, 0); windshield.rotation.y = Math.PI / 2; g.add(windshield);
  } else {
    const body = box(1.6, 0.4, 0.8, bodyColor, { rough: 0.35, metal: 0.35 }); body.position.y = 0.4; g.add(body);
    const cabin = box(0.8, 0.35, 0.75, cabinColor, { rough: 0.35, metal: 0.35 }); cabin.position.set(-0.1, 0.8, 0); g.add(cabin);
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.3), new THREE.MeshBasicMaterial({ color: custom?.windowColor ? new THREE.Color(custom.windowColor) : 0x87ceeb, transparent: true, opacity: 0.7 }));
    windshield.position.set(0.3, 0.75, 0); windshield.rotation.y = Math.PI / 2; g.add(windshield);
  }

  // wheels
  const wheelPositions = isVan ? [[-0.65, 0], [0.65, 0]] : [[-0.5, 0], [0.5, 0]];
  for (const [wx] of wheelPositions) {
    for (const side of [-1, 1]) {
      const wheel = cyl(0.15, 0.15, 0.08, 12, 0x1a1a1a);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.15, side * (isVan ? 0.5 : 0.42)); g.add(wheel);
    }
  }

  // headlights
  const headlight = sphere(0.05, 0xffffaa, { emissive: 0xffffaa, emissiveI: 0.8 });
  headlight.position.set(isVan ? 1.0 : 0.8, 0.45, 0.3); g.add(headlight);
  const h2 = headlight.clone(); h2.position.z = -0.3; g.add(h2);

  // taillights
  const taillight = sphere(0.04, 0xff0000, { emissive: 0xff0000, emissiveI: 0.6 });
  taillight.position.set(isVan ? -1.0 : -0.8, 0.45, 0.3); g.add(taillight);
  const t2 = taillight.clone(); t2.position.z = -0.3; g.add(t2);

  // rotation
  g.rotation.y = custom?.rotation !== undefined
    ? (custom.rotation * Math.PI) / 180
    : Math.floor(rng() * 4) * (Math.PI / 2);

  if (custom?.widthScale || custom?.heightScale) {
    g.scale.set(custom.widthScale ?? 1, custom.heightScale ?? 1, custom.widthScale ?? 1);
  }

  return g;
}

export const CATEGORY_INFO: Record<BuildCategory, { label: string; icon: string; desc: string }> = {
  office:     { label: "Office",     icon: "🏢", desc: "Workspace building" },
  house:      { label: "House",      icon: "🏠", desc: "Residential home" },
  cafe:       { label: "Cafe",       icon: "☕", desc: "Coffee shop with outdoor seating" },
  restaurant: { label: "Restaurant", icon: "🍽️", desc: "Fine dining spot" },
  park:       { label: "Park",       icon: "🌳", desc: "Green space with trees & benches" },
  tree:       { label: "Tree",       icon: "🌲", desc: "Decorative tree" },
  car:        { label: "Car",        icon: "🚗", desc: "Parked vehicle" },
};

export function buildCategoryMesh(category: BuildCategory, size: Size, seed: number, custom?: BuildingCustom): THREE.Group {
  const rng = rand(seed || 1);
  switch (category) {
    case "house": return buildHouse(size, rng, custom);
    case "cafe": return buildCafe(size, rng, custom);
    case "restaurant": return buildRestaurant(size, rng, custom);
    case "park": return buildPark(size, rng, custom);
    case "tree": return buildTree(size, rng, custom);
    case "car": return buildCar(size, rng, custom);
    default: return new THREE.Group();
  }
}
