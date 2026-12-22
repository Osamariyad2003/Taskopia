import * as THREE from "three";
import type { Size, BuildCategory, BuildingCustom } from "../types";
import { rand } from "../utils";
import { applyBuildingCustom } from "./customDecor";

function box(w: number, h: number, d: number, color: number | THREE.Color, opts: any = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: opts.rough ?? 0.55, metalness: opts.metal ?? 0.12,
    clearcoat: opts.clearcoat ?? 0.16, clearcoatRoughness: opts.clearcoatRoughness ?? 0.22,
    emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.emissiveI ?? 0,
  });
  const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; return x;
}
function cyl(rT: number, rB: number, h: number, seg: number, color: number | THREE.Color, opts: any = {}) {
  const g = new THREE.CylinderGeometry(rT, rB, h, seg);
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: opts.rough ?? 0.55, metalness: opts.metal ?? 0.14,
    clearcoat: opts.clearcoat ?? 0.16, clearcoatRoughness: opts.clearcoatRoughness ?? 0.22,
  });
  const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; return x;
}
function cone(r: number, h: number, seg: number, color: number | THREE.Color) {
  const g = new THREE.ConeGeometry(r, h, seg);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true });
  const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; return x;
}
function sphere(r: number, color: number | THREE.Color, opts: any = {}) {
  const g = new THREE.SphereGeometry(r, 16, 12);
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: opts.rough ?? 0.45, metalness: opts.metal ?? 0.12,
    clearcoat: opts.clearcoat ?? 0.22, clearcoatRoughness: opts.clearcoatRoughness ?? 0.18,
    emissive: opts.emissive ?? 0, emissiveIntensity: opts.emissiveI ?? 0,
  });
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

// ─── Library ───
function buildLibrary(size: Size, _rng: () => number, custom?: BuildingCustom): THREE.Group {
  const g = new THREE.Group();
  const s = { small: { w: 2.0, h: 1.6, d: 1.8 }, medium: { w: 2.8, h: 2.4, d: 2.4 }, large: { w: 3.6, h: 3.2, d: 3.0 }, epic: { w: 4.4, h: 4.0, d: 3.6 } }[size];
  const wallColor = custom?.primaryColor ? new THREE.Color(custom.primaryColor) : 0xd4c9a8;
  const roofColor = custom?.accentColor ? new THREE.Color(custom.accentColor) : 0x6b5b4f;
  const body = box(s.w, s.h, s.d, wallColor, { rough: 0.85 }); body.position.y = s.h / 2; g.add(body);
  // flat classical roof with pediment
  const roof = box(s.w * 1.08, 0.2, s.d * 1.08, roofColor, { rough: 0.6 }); roof.position.y = s.h + 0.1; g.add(roof);
  // columns along the front
  const colCount = size === "small" ? 3 : size === "medium" ? 4 : size === "large" ? 5 : 6;
  for (let i = 0; i < colCount; i++) {
    const cx = -s.w / 2 + 0.3 + i * (s.w - 0.6) / (colCount - 1);
    const col = cyl(0.1, 0.12, s.h * 0.9, 12, 0xf0ead6); col.position.set(cx, s.h * 0.45, s.d / 2 + 0.15); g.add(col);
  }
  // large windows
  const winColor = custom?.windowColor ? new THREE.Color(custom.windowColor) : 0xfff8dc;
  for (let i = 0; i < colCount - 1; i++) {
    const wx = -s.w / 2 + 0.3 + (i + 0.5) * (s.w - 0.6) / (colCount - 1);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.4, s.h * 0.5), new THREE.MeshBasicMaterial({ color: winColor, transparent: true, opacity: 0.85 }));
    win.position.set(wx, s.h * 0.55, s.d / 2 + 0.01); g.add(win);
  }
  // triangular pediment for large+
  if (size === "large" || size === "epic") {
    const pediment = cone(s.w * 0.55, 0.9, 3, roofColor);
    pediment.position.y = s.h + 0.65; pediment.rotation.x = 0; pediment.rotation.z = 0;
    pediment.rotation.y = Math.PI / 6; g.add(pediment);
  }
  if (custom) applyBuildingCustom(g, custom, { footW: s.w, footD: s.d, roofY: s.h, accentColor: new THREE.Color(custom?.accentColor ?? 0x6b5b4f), windowColor: new THREE.Color(custom?.windowColor ?? 0xfff8dc) });
  return g;
}

// ─── Studio (Design/Art) ───
function buildStudio(size: Size, _rng: () => number, custom?: BuildingCustom): THREE.Group {
  const g = new THREE.Group();
  const s = { small: { w: 1.6, h: 1.2, d: 1.6 }, medium: { w: 2.2, h: 2.0, d: 2.0 }, large: { w: 3.0, h: 2.8, d: 2.6 }, epic: { w: 3.8, h: 3.6, d: 3.4 } }[size];
  const wallColor = custom?.primaryColor ? new THREE.Color(custom.primaryColor) : 0xf0f0f0;
  const accentColor = custom?.accentColor ? new THREE.Color(custom.accentColor) : 0xff69b4;
  // clean modern body
  const body = box(s.w, s.h, s.d, wallColor, { rough: 0.3, metal: 0.1 }); body.position.y = s.h / 2; g.add(body);
  // large glass front wall
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(s.w * 0.9, s.h * 0.75), new THREE.MeshBasicMaterial({ color: 0x9ad6ee, transparent: true, opacity: 0.7 }));
  glass.position.set(0, s.h * 0.5, s.d / 2 + 0.01); g.add(glass);
  // accent stripe
  const stripe = box(s.w * 1.02, 0.12, s.d * 1.02, accentColor, { metal: 0.3 }); stripe.position.y = s.h * 0.3; g.add(stripe);
  // rooftop sculpture — varies by size
  if (size === "small") {
    const orb = sphere(0.3, accentColor, { metal: 0.4 }); orb.position.y = s.h + 0.3; g.add(orb);
  } else if (size === "medium") {
    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.3, metalness: 0.5 }));
    prism.position.y = s.h + 0.5; prism.castShadow = true; g.add(prism);
  } else if (size === "large") {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.12, 16, 32), new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.3, metalness: 0.5 }));
    ring.position.y = s.h + 0.7; ring.rotation.x = Math.PI / 4; ring.castShadow = true; g.add(ring);
  } else {
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.5, 0.15, 80, 12), new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.3, metalness: 0.5 }));
    knot.position.y = s.h + 0.9; knot.castShadow = true; g.add(knot);
  }
  // colored panels on side wall
  for (let i = 0; i < 3; i++) {
    const panelColor = [0xff69b4, 0x69b4ff, 0xb4ff69][i];
    const panel = box(0.04, s.h * 0.2, s.d * 0.2, panelColor, { emissive: panelColor, emissiveI: 0.3 });
    panel.position.set(s.w / 2 + 0.02, s.h * (0.3 + i * 0.25), (i - 1) * s.d * 0.3); g.add(panel);
  }
  if (custom) applyBuildingCustom(g, custom, { footW: s.w, footD: s.d, roofY: s.h, accentColor: new THREE.Color(custom?.accentColor ?? 0xff69b4), windowColor: new THREE.Color(custom?.windowColor ?? 0x9ad6ee) });
  return g;
}

// ─── School ───
function buildSchool(size: Size, rng: () => number, custom?: BuildingCustom): THREE.Group {
  const g = new THREE.Group();
  const s = { small: { w: 2.2, h: 1.4, d: 1.8 }, medium: { w: 3.0, h: 2.0, d: 2.4 }, large: { w: 3.8, h: 2.8, d: 3.0 }, epic: { w: 4.6, h: 3.6, d: 3.6 } }[size];
  const wallColor = custom?.primaryColor ? new THREE.Color(custom.primaryColor) : 0xc8b896;
  const roofColor = custom?.accentColor ? new THREE.Color(custom.accentColor) : 0x8b4513;
  const body = box(s.w, s.h, s.d, wallColor, { rough: 0.8 }); body.position.y = s.h / 2; g.add(body);
  // pitched roof
  const roofH = s.h * 0.35;
  const roof = cone(Math.max(s.w, s.d) * 0.72, roofH, 4, roofColor);
  roof.position.y = s.h + roofH / 2; roof.rotation.y = Math.PI / 4; g.add(roof);
  // clock tower in center
  const towerH = size === "small" ? 0.8 : size === "medium" ? 1.2 : size === "large" ? 1.6 : 2.2;
  const tw = box(0.6, towerH, 0.6, wallColor, { rough: 0.75 }); tw.position.y = s.h + towerH / 2; g.add(tw);
  const towerRoof = cone(0.5, 0.6, 4, roofColor); towerRoof.position.y = s.h + towerH + 0.3; towerRoof.rotation.y = Math.PI / 4; g.add(towerRoof);
  // clock face
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  clock.position.set(0, s.h + towerH * 0.65, 0.31); g.add(clock);
  // windows grid
  const winColor = custom?.windowColor ? new THREE.Color(custom.windowColor) : 0xfff8dc;
  const cols = Math.max(3, Math.floor(s.w / 0.7));
  const rows = Math.max(1, Math.floor(s.h / 1.0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (rng() < 0.1) continue;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4), new THREE.MeshBasicMaterial({ color: winColor, transparent: true, opacity: 0.85 }));
      win.position.set(-s.w / 2 + 0.4 + c * ((s.w - 0.8) / (cols - 1)), 0.5 + r * 0.9, s.d / 2 + 0.01); g.add(win);
    }
  }
  // door
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.0), new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.8 }));
  door.position.set(0, 0.5, s.d / 2 + 0.01); g.add(door);
  if (custom) applyBuildingCustom(g, custom, { footW: s.w, footD: s.d, roofY: s.h, accentColor: new THREE.Color(custom?.accentColor ?? 0x8b4513), windowColor: new THREE.Color(custom?.windowColor ?? 0xfff8dc) });
  return g;
}

// ─── Gym / Arena ───
function buildGym(size: Size, _rng: () => number, custom?: BuildingCustom): THREE.Group {
  const g = new THREE.Group();
  const s = { small: { w: 2.0, h: 1.0, d: 1.8 }, medium: { w: 2.8, h: 1.4, d: 2.4 }, large: { w: 3.6, h: 1.8, d: 3.0 }, epic: { w: 4.6, h: 2.4, d: 3.8 } }[size];
  const wallColor = custom?.primaryColor ? new THREE.Color(custom.primaryColor) : 0x4a5568;
  const accentColor = custom?.accentColor ? new THREE.Color(custom.accentColor) : 0x48bb78;
  // wide, low building
  const body = box(s.w, s.h, s.d, wallColor, { rough: 0.6, metal: 0.15 }); body.position.y = s.h / 2; g.add(body);
  // curved roof (half-cylinder via squished sphere)
  const roofGeo = new THREE.SphereGeometry(s.w * 0.52, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x718096, roughness: 0.5, metalness: 0.2 });
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.scale.set(1, 0.35, s.d / s.w); roofMesh.position.y = s.h; roofMesh.castShadow = true; g.add(roofMesh);
  // accent stripe along base
  const stripe = box(s.w * 1.02, 0.15, s.d * 1.02, accentColor, { metal: 0.3, emissive: (accentColor instanceof THREE.Color ? accentColor : new THREE.Color(accentColor)).getHex(), emissiveI: 0.3 });
  stripe.position.y = 0.08; g.add(stripe);
  // entrance
  const door = new THREE.Mesh(new THREE.PlaneGeometry(s.w * 0.3, s.h * 0.65), new THREE.MeshBasicMaterial({ color: 0x9ad6ee, transparent: true, opacity: 0.7 }));
  door.position.set(0, s.h * 0.35, s.d / 2 + 0.01); g.add(door);
  // flag poles at corners
  if (size !== "small") {
    for (const sx of [-1, 1]) {
      const pole = cyl(0.04, 0.04, s.h + 1.5, 8, 0xcccccc);
      pole.position.set(sx * s.w * 0.55, (s.h + 1.5) / 2, s.d / 2 + 0.3); g.add(pole);
      const flag = box(0.6, 0.35, 0.02, accentColor);
      flag.position.set(sx * s.w * 0.55 + 0.3, s.h + 1.2, s.d / 2 + 0.3); g.add(flag);
    }
  }
  if (custom) applyBuildingCustom(g, custom, { footW: s.w, footD: s.d, roofY: s.h, accentColor: new THREE.Color(custom?.accentColor ?? 0x48bb78), windowColor: new THREE.Color(custom?.windowColor ?? 0x9ad6ee) });
  return g;
}

// ─── Tower (Founder/Finance tall building) ───
function buildTower(size: Size, rng: () => number, custom?: BuildingCustom): THREE.Group {
  const g = new THREE.Group();
  const s = { small: { w: 1.4, h: 2.0, d: 1.4 }, medium: { w: 1.8, h: 4.0, d: 1.8 }, large: { w: 2.2, h: 7.0, d: 2.2 }, epic: { w: 2.8, h: 11.0, d: 2.8 } }[size];
  const wallColor = custom?.primaryColor ? new THREE.Color(custom.primaryColor) : 0x2d3748;
  const accentColor = custom?.accentColor ? new THREE.Color(custom.accentColor) : 0x63b3ed;
  const winColor = custom?.windowColor ? new THREE.Color(custom.windowColor) : 0x90cdf4;
  // sleek tapered body
  const bodyGeo = new THREE.CylinderGeometry(s.w * 0.4, s.w * 0.5, s.h, 6);
  const bodyMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.2, metalness: 0.6 });
  const body = new THREE.Mesh(bodyGeo, bodyMat); body.position.y = s.h / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);
  // floor bands
  const floors = Math.max(2, Math.floor(s.h / 0.8));
  for (let i = 1; i < floors; i++) {
    const band = cyl(s.w * 0.42, s.w * 0.42, 0.06, 6, accentColor, { metal: 0.4 });
    band.position.y = (i / floors) * s.h; g.add(band);
  }
  // window strips
  for (let f = 0; f < 6; f++) {
    const angle = (f / 6) * Math.PI * 2;
    for (let i = 0; i < floors - 1; i++) {
      if (rng() < 0.15) continue;
      const wy = (i + 0.5) / floors * s.h;
      const radius = s.w * 0.41 + 0.01;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.35), new THREE.MeshBasicMaterial({ color: winColor, transparent: true, opacity: 0.8 }));
      win.position.set(Math.cos(angle) * radius, wy, Math.sin(angle) * radius);
      win.rotation.y = -angle + Math.PI / 2; g.add(win);
    }
  }
  // spire on top
  const spire = cyl(0.03, s.w * 0.15, s.h * 0.2, 6, accentColor, { metal: 0.5 });
  spire.position.y = s.h + s.h * 0.1; g.add(spire);
  if (size === "large" || size === "epic") {
    const orb = sphere(0.15, accentColor, { emissive: (accentColor instanceof THREE.Color ? accentColor : new THREE.Color(accentColor)).getHex(), emissiveI: 1.2 });
    orb.position.y = s.h + s.h * 0.22; g.add(orb);
  }
  if (custom) applyBuildingCustom(g, custom, { footW: s.w, footD: s.d, roofY: s.h, accentColor: new THREE.Color(custom?.accentColor ?? 0x63b3ed), windowColor: new THREE.Color(custom?.windowColor ?? 0x90cdf4) });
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
  library:    { label: "Library",    icon: "📚", desc: "Classical library with columns" },
  studio:     { label: "Studio",     icon: "🎨", desc: "Modern design studio" },
  school:     { label: "School",     icon: "🏫", desc: "School with clock tower" },
  gym:        { label: "Gym",        icon: "🏋️", desc: "Sports facility & arena" },
  tower:      { label: "Tower",      icon: "🗼", desc: "Sleek skyscraper tower" },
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
    case "library": return buildLibrary(size, rng, custom);
    case "studio": return buildStudio(size, rng, custom);
    case "school": return buildSchool(size, rng, custom);
    case "gym": return buildGym(size, rng, custom);
    case "tower": return buildTower(size, rng, custom);
    default: return new THREE.Group();
  }
}
