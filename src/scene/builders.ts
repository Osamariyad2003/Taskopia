import * as THREE from "three";
import type { Workspace, Size, BuildingCustom } from "../types";
import { rand } from "../utils";
import { applyBuildingCustom } from "./customDecor";

function hexToColor(h: string) { return new THREE.Color(h); }
function pickPalette(ws: Workspace) { return ws.palette.map(hexToColor); }

function makeBox(w: number, h: number, d: number, color: THREE.Color, opts: any = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: opts.rough ?? .55, metalness: opts.metal ?? .12,
    clearcoat: opts.clearcoat ?? .16, clearcoatRoughness: opts.clearcoatRoughness ?? .22,
    emissive: opts.emissive || 0x000000, emissiveIntensity: opts.emissiveI ?? 0,
  });
  const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; return x;
}
function makeCyl(rT: number, rB: number, h: number, seg: number, color: THREE.Color, opts: any = {}) {
  const g = new THREE.CylinderGeometry(rT, rB, h, seg);
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: opts.rough ?? .55, metalness: opts.metal ?? .14,
    clearcoat: opts.clearcoat ?? .16, clearcoatRoughness: opts.clearcoatRoughness ?? .22,
  });
  const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; return x;
}
function makeCone(r: number, h: number, seg: number, color: THREE.Color) {
  const g = new THREE.ConeGeometry(r, h, seg);
  const m = new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, flatShading: true });
  const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; return x;
}
function makeSphere(r: number, color: THREE.Color, opts: any = {}) {
  const g = new THREE.SphereGeometry(r, 18, 14);
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: opts.rough ?? .45, metalness: opts.metal ?? .12,
    clearcoat: opts.clearcoat ?? .22, clearcoatRoughness: opts.clearcoatRoughness ?? .18,
    emissive: opts.emissive || 0, emissiveIntensity: opts.emissiveI ?? 0,
  });
  const x = new THREE.Mesh(g, m); x.castShadow = true; return x;
}

function genericBuilding(group: THREE.Group, w: number, h: number, d: number, baseColor: THREE.Color, accent: THREE.Color, glow: THREE.Color, rng: () => number) {
  const body = makeBox(w, h, d, baseColor, { rough: .55, metal: .12 });
  body.position.y = h / 2; group.add(body);
  const stepY = 0.6, marginY = 0.5;
  const cols = Math.max(1, Math.floor((w - 0.6) / 0.55));
  const rows = Math.max(1, Math.floor((h - marginY * 2) / stepY));
  for (let f = 0; f < 4; f++) {
    const span = (f === 0 || f === 2) ? d : w;
    const stepX = (span - 0.6) / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rng() < 0.18) continue;
        const wm = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.36), new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: .85 }));
        const u = -span / 2 + 0.3 + c * stepX + rng() * 0.05;
        const yy = marginY + r * stepY + 0.3;
        if (f === 0) { wm.position.set(w / 2 + 0.01, yy, u); wm.rotation.y = Math.PI / 2; }
        if (f === 2) { wm.position.set(-w / 2 - 0.01, yy, u); wm.rotation.y = -Math.PI / 2; }
        if (f === 1) { wm.position.set(u, yy, d / 2 + 0.01); }
        if (f === 3) { wm.position.set(u, yy, -d / 2 - 0.01); wm.rotation.y = Math.PI; }
        group.add(wm);
      }
    }
  }
  const stripe = makeBox(w * 1.01, 0.12, d * 1.01, accent, { rough: .4, metal: .5 });
  stripe.position.y = h * 0.65; group.add(stripe);
}

function buildDeveloper(size: Size, rng: () => number, p: THREE.Color[]) {
  const g = new THREE.Group();
  const base = makeBox(3.4, 0.3, 3.4, new THREE.Color(0x1a2a40), { rough: .7 });
  base.position.y = 0.15; g.add(base);
  const heights: Record<Size, number> = { small: 1.4, medium: 3.5, large: 6, epic: 10 };
  const h = heights[size];
  const w = size === "small" ? 1.4 : size === "medium" ? 1.9 : size === "large" ? 2.4 : 3.0;
  const d = w;
  genericBuilding(g, w, h, d, p[0].clone(), p[2].clone(), p[3].clone(), rng);
  if (size === "small") {
    const dish = makeCyl(0.5, 0.5, 0.05, 18, p[3]); dish.position.y = h + 0.1; g.add(dish);
    const ant = makeCyl(0.03, 0.03, 0.6, 8, p[2]); ant.position.y = h + 0.45; g.add(ant);
  } else if (size === "medium") {
    const cap = makeBox(w * 0.8, 0.4, d * 0.8, p[1]); cap.position.y = h + 0.2; g.add(cap);
    const ant = makeCyl(0.04, 0.04, 1.2, 8, p[2]); ant.position.y = h + 1; g.add(ant);
  } else if (size === "large") {
    const cap = makeBox(w * 0.95, 0.6, d * 0.95, p[1]); cap.position.y = h + 0.3; g.add(cap);
    const ant = makeCyl(0.04, 0.04, 1.8, 8, p[2]); ant.position.y = h + 1.5; g.add(ant);
    const orb = makeSphere(0.16, p[2], { emissive: p[2].getHex(), emissiveI: 1.2 }); orb.position.y = h + 2.4; g.add(orb);
  } else {
    const tier = makeBox(w * 0.85, h * 0.18, d * 0.85, p[0].clone()); tier.position.y = h + h * 0.09; g.add(tier);
    const tip = makeCyl(0.05, 0.4, 1.6, 8, p[1]); tip.position.y = h + h * 0.18 + 0.8; g.add(tip);
    const orb = makeSphere(0.22, p[2], { emissive: p[2].getHex(), emissiveI: 1.4 }); orb.position.y = h + h * 0.18 + 1.8; g.add(orb);
  }
  return g;
}

function buildWriter(size: Size, rng: () => number, p: THREE.Color[]) {
  const g = new THREE.Group();
  const params: Record<Size, { w: number; h: number; d: number; rh: number }> = {
    small: { w: 1.6, h: 1.3, d: 1.6, rh: 0.9 }, medium: { w: 2.2, h: 2.0, d: 2.0, rh: 1.0 },
    large: { w: 3.0, h: 2.6, d: 2.4, rh: 1.2 }, epic: { w: 3.8, h: 3.4, d: 3.2, rh: 1.5 },
  };
  const { w, h, d, rh } = params[size];
  const body = makeBox(w, h, d, p[0], { rough: .85 }); body.position.y = h / 2; g.add(body);
  const roof = makeCone(Math.max(w, d) * 0.78, rh, 4, p[1]);
  roof.position.y = h + rh / 2; roof.rotation.y = Math.PI / 4; g.add(roof);
  const chim = makeBox(0.3, 0.6 + rh * .4, 0.3, p[0]); chim.position.set(w * 0.3, h + rh * 0.3, -d * 0.2); g.add(chim);
  if (size !== "small") {
    const chim2 = makeBox(0.3, 0.45 + rh * .3, 0.3, p[0]); chim2.position.set(-w * 0.3, h + rh * 0.2, d * 0.2); g.add(chim2);
  }
  const winRows = size === "small" ? 1 : size === "medium" ? 2 : size === "large" ? 2 : 3;
  const winCols = Math.max(2, Math.floor(w * 1.4));
  for (let r = 0; r < winRows; r++) {
    for (let c = 0; c < winCols; c++) {
      if (rng() < 0.1) continue;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.5), new THREE.MeshBasicMaterial({ color: p[3], transparent: true, opacity: .9 }));
      win.position.set(-w / 2 + (c + 0.5) * (w / winCols), 0.4 + r * 0.7, d / 2 + 0.001); g.add(win);
    }
  }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.85), new THREE.MeshBasicMaterial({ color: 0x3a200d }));
  door.position.set(0, 0.45, d / 2 + 0.001); g.add(door);
  const stripe = makeBox(w * 1.02, 0.08, d * 1.02, p[2], { metal: .2 }); stripe.position.y = h * 0.62; g.add(stripe);
  if (size === "epic") {
    for (let i = -1; i <= 1; i += 2) {
      const col = makeCyl(0.18, 0.22, h * 1.05, 16, p[2]); col.position.set(i * (w * 0.55), h * 0.525, d / 2 + 0.18); g.add(col);
    }
  }
  return g;
}

function buildDesigner(size: Size, _rng: () => number, p: THREE.Color[]) {
  const g = new THREE.Group();
  const white = p[0];
  const params: Record<Size, { w: number; h: number; d: number }> = {
    small: { w: 1.4, h: 1.1, d: 1.4 }, medium: { w: 2.0, h: 1.8, d: 2.0 },
    large: { w: 2.6, h: 3.0, d: 2.6 }, epic: { w: 3.4, h: 3.6, d: 3.4 },
  };
  const { w, h, d } = params[size];
  const body = makeBox(w, h, d, white, { rough: .4, metal: .08 }); body.position.y = h / 2; g.add(body);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.85, h * 0.7), new THREE.MeshBasicMaterial({ color: 0x9ad6ee, transparent: true, opacity: .75 }));
  glass.position.set(0, h * 0.5, d / 2 + 0.01); g.add(glass);
  const ac = makeBox(w * 0.35, h * 0.25, d * 0.35, p[2], { metal: .3 }); ac.position.set(-w * 0.2, h + h * 0.125, d * 0.2); g.add(ac);
  const sc = new THREE.Group();
  if (size === "small") { sc.add(makeSphere(0.28, p[3], { metal: .2 })); }
  else if (size === "medium") { const t = makeCone(0.36, 0.9, 4, p[3]); t.position.y = 0.45; sc.add(t); }
  else if (size === "large") { const t = makeCyl(0.24, 0.32, 1.4, 16, p[2]); t.position.y = 0.7; sc.add(t); }
  else {
    const r1 = new THREE.Mesh(new THREE.TorusKnotGeometry(0.45, 0.14, 80, 12), new THREE.MeshStandardMaterial({ color: p[3], roughness: .35, metalness: .5 }));
    r1.position.y = 1.1; sc.add(r1);
  }
  sc.position.set(w * 0.42, h, -d * 0.2); g.add(sc);
  return g;
}

function buildStudent(size: Size, rng: () => number, p: THREE.Color[]) {
  const g = new THREE.Group();
  const params: Record<Size, { w: number; h: number; d: number }> = {
    small: { w: 1.7, h: 1.5, d: 1.7 }, medium: { w: 2.4, h: 2.4, d: 2.2 },
    large: { w: 3.2, h: 2.8, d: 2.6 }, epic: { w: 4.0, h: 3.4, d: 3.2 },
  };
  const { w, h, d } = params[size];
  const body = makeBox(w, h, d, p[0], { rough: .9 }); body.position.y = h / 2; g.add(body);
  const r = makeCone(Math.max(w, d) * 0.7, h * 0.45, 4, p[1]); r.position.y = h + h * 0.225; r.rotation.y = Math.PI / 4; g.add(r);
  const cN = size === "small" ? 2 : size === "medium" ? 3 : size === "large" ? 4 : 5;
  for (let i = 0; i < cN; i++) {
    const t = (i / (cN - 1) - 0.5) * (w * 0.85);
    const col = makeCyl(0.10, 0.12, h * 0.95, 12, p[2]); col.position.set(t, h * 0.475, d / 2 + 0.18); g.add(col);
  }
  for (let i = 0; i < 6; i++) {
    const iv = makeBox(0.5 + rng() * 0.4, 0.7 + rng() * 0.6, 0.04, p[4]);
    iv.position.set(-w / 2 - 0.001, h * 0.4 + rng() * h * 0.4, -d / 2 + rng() * d);
    iv.rotation.y = Math.PI / 2; g.add(iv);
  }
  if (size === "epic") {
    const tower = makeBox(0.9, 2.6, 0.9, p[0]); tower.position.set(w * 0.2, h + 1.3, 0); g.add(tower);
    const top = makeCone(0.7, 0.8, 4, p[1]); top.position.set(w * 0.2, h + 2.7, 0); top.rotation.y = Math.PI / 4; g.add(top);
  }
  return g;
}

function buildFounder(size: Size, _rng: () => number, p: THREE.Color[]) {
  const g = new THREE.Group();
  const params: Record<Size, { w: number; h: number; d: number }> = {
    small: { w: 1.6, h: 1.4, d: 1.6 }, medium: { w: 2.2, h: 3.2, d: 2.2 },
    large: { w: 2.6, h: 5.6, d: 2.6 }, epic: { w: 3.2, h: 9, d: 3.2 },
  };
  const { w, h, d } = params[size];
  const body = makeBox(w, h, d, p[1], { rough: .18, metal: .6 }); body.position.y = h / 2; g.add(body);
  const trim = makeBox(w * 1.02, 0.1, d * 1.02, p[0]); trim.position.y = h; g.add(trim);
  const floors = Math.max(1, Math.floor(h * 1.2));
  for (let i = 1; i < floors; i++) {
    const ln = makeBox(w * 1.005, 0.04, d * 1.005, p[0], { metal: .4 }); ln.position.y = (i / floors) * h; g.add(ln);
  }
  if (size === "large" || size === "epic") {
    const sign = makeBox(w * 0.7, 0.4, 0.06, p[2], { emissive: p[2].getHex(), emissiveI: 0.9 });
    sign.position.set(0, h * 0.78, d / 2 + 0.05); g.add(sign);
  }
  if (size !== "small") {
    const mast = makeCyl(0.05, 0.06, h + 1.5, 8, p[3]); mast.position.set(w * 0.7 + 0.4, (h + 1.5) / 2, -d * 0.5); g.add(mast);
    const arm = makeBox(2.2, 0.08, 0.08, p[3]); arm.position.set(w * 0.7 + 0.4 + 0.8, h + 1.3, -d * 0.5); g.add(arm);
  }
  if (size === "epic") {
    const ant = makeCyl(0.04, 0.04, 1.8, 8, p[0]); ant.position.y = h + 0.9; g.add(ant);
    const orb = makeSphere(0.18, p[2], { emissive: p[2].getHex(), emissiveI: 1.4 }); orb.position.y = h + 1.9; g.add(orb);
  }
  return g;
}

function buildAthlete(size: Size, _rng: () => number, p: THREE.Color[]) {
  const g = new THREE.Group();
  const params: Record<Size, { w: number; h: number; d: number }> = {
    small: { w: 1.6, h: 0.8, d: 1.6 }, medium: { w: 2.4, h: 1.0, d: 2.2 },
    large: { w: 3.6, h: 1.4, d: 2.8 }, epic: { w: 4.6, h: 1.9, d: 3.6 },
  };
  const { w, h, d } = params[size];
  if (size === "small") {
    const plat = makeCyl(1.1, 1.2, 0.25, 24, p[0]); plat.position.y = 0.125; g.add(plat);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: p[2], roughness: .7, metalness: .1 }));
    dome.position.y = 0.25; dome.castShadow = true; g.add(dome);
  } else {
    const bowlOuter = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.92, w, h, 32), new THREE.MeshStandardMaterial({ color: p[0], roughness: .85 }));
    bowlOuter.scale.z = d / w; bowlOuter.position.y = h / 2; bowlOuter.castShadow = true; g.add(bowlOuter);
    const bowlInner = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.74, w * 0.78, h * 1.05, 32), new THREE.MeshStandardMaterial({ color: p[1], roughness: 1 }));
    bowlInner.scale.z = d / w; bowlInner.position.y = h * 0.55; g.add(bowlInner);
    const torchN = size === "medium" ? 4 : size === "large" ? 6 : 8;
    const gold = p[4] || p[2];
    const flame = p[3];
    for (let i = 0; i < torchN; i++) {
      const a = i * Math.PI * 2 / torchN;
      const post = makeCyl(0.06, 0.08, 1.2 + h, 8, gold); post.position.set(Math.cos(a) * w * 0.95, (1.2 + h) / 2, Math.sin(a) * d * 0.92); g.add(post);
      const fire = makeSphere(0.16, flame, { emissive: flame.getHex(), emissiveI: 1.4 }); fire.position.set(Math.cos(a) * w * 0.95, 1.2 + h, Math.sin(a) * d * 0.92); g.add(fire);
    }
  }
  return g;
}

function buildFinance(size: Size, rng: () => number, p: THREE.Color[]) {
  const g = new THREE.Group();
  const heights: Record<Size, number> = { small: 1.6, medium: 3.4, large: 5.8, epic: 9.2 };
  const h = heights[size];
  const w = size === "small" ? 1.5 : size === "medium" ? 2.1 : size === "large" ? 2.6 : 3.1;
  const plinth = makeBox(w * 1.25, 0.35, w * 1.25, p[4] || p[1], { rough: 0.4, metal: 0.2 });
  plinth.position.y = 0.175; g.add(plinth);
  genericBuilding(g, w, h, w, p[0].clone(), p[2].clone(), p[3].clone(), rng);
  const crown = makeBox(w * 0.72, h * 0.16, w * 0.72, p[1], { metal: 0.4 });
  crown.position.y = h + h * 0.08; g.add(crown);
  if (size === "large" || size === "epic") {
    const spire = makeCyl(0.04, 0.22, 1.8, 8, p[2]);
    spire.position.y = h + h * 0.16 + 0.9; g.add(spire);
  }
  return g;
}

function buildCulinary(size: Size, _rng: () => number, p: THREE.Color[]) {
  const g = new THREE.Group();
  const params: Record<Size, { w: number; h: number; d: number }> = {
    small: { w: 1.7, h: 1.3, d: 1.6 }, medium: { w: 2.3, h: 1.9, d: 2.1 },
    large: { w: 3.0, h: 2.6, d: 2.6 }, epic: { w: 3.8, h: 3.2, d: 3.1 },
  };
  const { w, h, d } = params[size];
  const body = makeBox(w, h, d, p[0], { rough: 0.75 });
  body.position.y = h / 2; g.add(body);
  const awning = makeBox(w * 1.06, 0.18, 0.75, p[1]);
  awning.position.set(0, h * 0.45, d / 2 + 0.34); awning.rotation.x = 0.22; g.add(awning);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.72, h * 0.42), new THREE.MeshBasicMaterial({ color: p[3], transparent: true, opacity: 0.9 }));
  win.position.set(0, h * 0.68, d / 2 + 0.01); g.add(win);
  const sign = makeBox(w * 0.55, 0.32, 0.12, p[2], { emissive: p[2].getHex(), emissiveI: 0.6 });
  sign.position.set(0, h + 0.25, 0); g.add(sign);
  return g;
}

function buildWellness(size: Size, _rng: () => number, p: THREE.Color[]) {
  const g = new THREE.Group();
  const tiers = size === "small" ? 1 : size === "medium" ? 2 : size === "large" ? 3 : 4;
  const baseW = size === "small" ? 1.8 : size === "medium" ? 2.4 : size === "large" ? 3.0 : 3.6;
  const deck = makeBox(baseW * 1.2, 0.25, baseW * 1.2, p[4] || p[1], { rough: 0.85 });
  deck.position.y = 0.125; g.add(deck);
  let y = 0.25;
  for (let i = 0; i < tiers; i++) {
    const scale = 1 - i * 0.18;
    const tw = baseW * scale;
    const th = 0.95;
    const tier = makeBox(tw * 0.82, th, tw * 0.82, p[0], { rough: 0.8 });
    tier.position.y = y + th / 2; g.add(tier);
    const eave = makeCone(tw * 0.78, 0.42, 4, p[1]);
    eave.position.y = y + th + 0.18; eave.rotation.y = Math.PI / 4; g.add(eave);
    y += th + 0.22;
  }
  const lantern = makeSphere(0.16, p[3], { emissive: p[3].getHex(), emissiveI: 1.1 });
  lantern.position.y = y + 0.25; g.add(lantern);
  return g;
}

function buildEco(size: Size, _rng: () => number, p: THREE.Color[]) {
  const g = new THREE.Group();
  const params: Record<Size, { r: number; h: number }> = {
    small: { r: 1.0, h: 1.1 }, medium: { r: 1.4, h: 1.8 },
    large: { r: 1.9, h: 2.6 }, epic: { r: 2.4, h: 3.4 },
  };
  const { r, h } = params[size];
  const base = makeCyl(r, r * 1.08, h * 0.65, 12, p[0], { rough: 0.6 });
  base.position.y = h * 0.325; g.add(base);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.92, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: p[3], transparent: true, opacity: 0.75, roughness: 0.18, metalness: 0.2 }),
  );
  dome.position.y = h * 0.65; dome.castShadow = true; g.add(dome);
  const treeTop = makeSphere(r * 0.45, p[2]);
  treeTop.position.set(0, h * 0.85, 0); g.add(treeTop);
  if (size === "large" || size === "epic") {
    const mast = makeCyl(0.05, 0.08, h + 1.4, 8, p[4] || p[1]);
    mast.position.set(r * 0.8, (h + 1.4) / 2, -r * 0.5); g.add(mast);
  }
  return g;
}

function buildTravel(size: Size, _rng: () => number, p: THREE.Color[]) {
  const g = new THREE.Group();
  const params: Record<Size, { r: number; h: number }> = {
    small: { r: 0.75, h: 2.0 }, medium: { r: 0.95, h: 3.4 },
    large: { r: 1.2, h: 5.0 }, epic: { r: 1.45, h: 7.2 },
  };
  const { r, h } = params[size];
  const pier = makeBox(r * 3.0, 0.32, r * 2.6, p[0], { rough: 0.8 });
  pier.position.y = 0.16; g.add(pier);
  const tower = makeCyl(r * 0.62, r * 0.95, h, 14, p[4] || p[1], { rough: 0.55 });
  tower.position.y = 0.32 + h / 2; g.add(tower);
  const stripe = makeCyl(r * 0.76, r * 0.82, h * 0.22, 14, p[3]);
  stripe.position.y = 0.32 + h * 0.55; g.add(stripe);
  const beacon = makeSphere(r * 0.46, p[2], { emissive: p[2].getHex(), emissiveI: 1.5 });
  beacon.position.y = 0.32 + h + r * 0.35; g.add(beacon);
  const cap = makeCone(r * 0.72, 0.65, 14, p[1]);
  cap.position.y = 0.32 + h + r * 0.75; g.add(cap);
  return g;
}

function buildCosmos(size: Size, _rng: () => number, p: THREE.Color[]) {
  const g = new THREE.Group();
  const params: Record<Size, { r: number; h: number }> = {
    small: { r: 0.95, h: 1.2 }, medium: { r: 1.35, h: 1.9 },
    large: { r: 1.85, h: 2.8 }, epic: { r: 2.35, h: 3.8 },
  };
  const { r, h } = params[size];
  const base = makeCyl(r, r * 1.1, h * 0.55, 16, p[0], { rough: 0.45, metal: 0.3 });
  base.position.y = h * 0.275; g.add(base);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.92, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: p[1], roughness: 0.25, metalness: 0.25 }),
  );
  dome.position.y = h * 0.55; dome.castShadow = true; g.add(dome);
  const scope = makeCyl(0.18, 0.22, r * 1.3, 12, p[2]);
  scope.position.set(r * 0.35, h * 0.55 + r * 0.55, r * 0.2);
  scope.rotation.z = -0.65; scope.rotation.x = 0.35; g.add(scope);
  const orb = makeSphere(0.16, p[3], { emissive: p[3].getHex(), emissiveI: 1.3 });
  orb.position.set(0, h * 0.55 + r * 0.98, 0); g.add(orb);
  return g;
}

export function buildObjectMesh(ws: Workspace, size: Size, seed: number, custom?: BuildingCustom): THREE.Group {
  const rng = rand(seed || 1);
  const p = pickPalette(ws);
  if (custom?.primaryColor) {
    p[0] = new THREE.Color(custom.primaryColor);
    p[1] = p[0].clone().offsetHSL(0, 0, -0.08);
  }
  if (custom?.accentColor) {
    p[2] = new THREE.Color(custom.accentColor);
  }
  if (custom?.windowColor) {
    p[3] = new THREE.Color(custom.windowColor);
  }

  let g = new THREE.Group();
  switch (ws.id) {
    case "developer": g = buildDeveloper(size, rng, p); break;
    case "writer": g = buildWriter(size, rng, p); break;
    case "designer": g = buildDesigner(size, rng, p); break;
    case "student": g = buildStudent(size, rng, p); break;
    case "founder": g = buildFounder(size, rng, p); break;
    case "athlete": g = buildAthlete(size, rng, p); break;
    case "finance": g = buildFinance(size, rng, p); break;
    case "culinary": g = buildCulinary(size, rng, p); break;
    case "wellness": g = buildWellness(size, rng, p); break;
    case "eco": g = buildEco(size, rng, p); break;
    case "travel": g = buildTravel(size, rng, p); break;
    case "cosmos": g = buildCosmos(size, rng, p); break;
    default: g = buildDeveloper(size, rng, p); break;
  }

  if (custom) {
    const box3 = new THREE.Box3().setFromObject(g);
    const sz = new THREE.Vector3();
    box3.getSize(sz);
    applyBuildingCustom(g, custom, {
      footW: Math.max(1.2, sz.x * 0.72),
      footD: Math.max(1.2, sz.z * 0.72),
      roofY: Math.max(0.8, box3.max.y),
      accentColor: p[2],
      windowColor: p[3],
    });
  }
  return g;
}

