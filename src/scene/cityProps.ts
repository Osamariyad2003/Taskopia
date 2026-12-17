import * as THREE from "three";
import type { Road } from "./cityGrid";
import { STREET_W, BLOCK_STRIDE } from "./cityGrid";
import { buildPedestrian } from "./skyAndTextures";

const ROAD_COLOR = 0x2c3038;
const SIDEWALK_COLOR = 0x62666e;
const MARKING_COLOR = 0xe8d98a;
const LAMP_POST_COLOR = 0x6a717c;
const LAMP_GLOW = 0xffe9b5;
const BENCH_COLOR = 0x6e4729;
const TREE_TRUNK = 0x5c3c24;
const TREE_GREENS = [0x3d823b, 0x4f9442, 0x5da14a, 0x356e35];
const PLAZA_COLOR = 0x767980;
const FOUNTAIN_COLOR = 0x7ab8cc;
const MONUMENT_BASE = 0x555860;
const MONUMENT_GOLD = 0xd4aa40;

function mat(color: number, opts: { rough?: number; metal?: number; emissive?: number; emissiveI?: number } = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.8,
    metalness: opts.metal ?? 0,
    emissive: opts.emissive ?? 0,
    emissiveIntensity: opts.emissiveI ?? 0,
  });
}

export function buildRoads(roads: Road[]): THREE.Group {
  const group = new THREE.Group();
  group.name = "roads";

  for (const r of roads) {
    const w = r.vertical ? r.w : r.len;
    const d = r.vertical ? r.len : r.w;
    const geo = new THREE.BoxGeometry(w, 0.06, d);
    const mesh = new THREE.Mesh(geo, mat(ROAD_COLOR, { rough: 0.95 }));
    mesh.position.set(r.x, 0.03, r.z);
    mesh.receiveShadow = true;
    group.add(mesh);

    // dashed center line markings
    const dashCount = Math.max(2, Math.floor(r.len / 3.4));
    const step = r.len / dashCount;
    for (let dIdx = 0; dIdx < dashCount; dIdx++) {
      const offset = -r.len / 2 + step * (dIdx + 0.5);
      const dashGeo = new THREE.BoxGeometry(r.vertical ? 0.12 : 1.5, 0.008, r.vertical ? 1.5 : 0.12);
      const dash = new THREE.Mesh(dashGeo, new THREE.MeshBasicMaterial({ color: MARKING_COLOR, transparent: true, opacity: 0.6 }));
      dash.position.set(r.vertical ? r.x : r.x + offset, 0.065, r.vertical ? r.z + offset : r.z);
      group.add(dash);
    }

    // subtle crosswalk bars near road ends
    for (const endSign of [-1, 1]) {
      const edgeOffset = endSign * (r.len / 2 - 2.6);
      for (let sIdx = -2; sIdx <= 2; sIdx++) {
        const stripeGeo = new THREE.BoxGeometry(r.vertical ? 0.45 : 1.1, 0.008, r.vertical ? 1.1 : 0.45);
        const stripe = new THREE.Mesh(stripeGeo, new THREE.MeshBasicMaterial({ color: 0xeaf0f6, transparent: true, opacity: 0.45 }));
        stripe.position.set(
          r.vertical ? r.x + sIdx * 0.85 : r.x + edgeOffset,
          0.065,
          r.vertical ? r.z + edgeOffset : r.z + sIdx * 0.85,
        );
        group.add(stripe);
      }
    }

    // sidewalks on each side
    const swW = 0.9;
    for (const side of [-1, 1]) {
      let sx: number, sz: number, sWidth: number, sDepth: number;
      if (r.vertical) {
        sx = r.x + side * (r.w / 2 + swW / 2);
        sz = r.z;
        sWidth = swW;
        sDepth = r.len;
      } else {
        sx = r.x;
        sz = r.z + side * (r.w / 2 + swW / 2);
        sWidth = r.len;
        sDepth = swW;
      }
      const swGeo = new THREE.BoxGeometry(sWidth, 0.1, sDepth);
      const swMesh = new THREE.Mesh(swGeo, mat(SIDEWALK_COLOR, { rough: 0.9 }));
      swMesh.position.set(sx, 0.05, sz);
      swMesh.receiveShadow = true;
      group.add(swMesh);
    }
  }

  return group;
}

export function buildStreetLights(positions: { x: number; z: number }[]): THREE.Group {
  const group = new THREE.Group();
  group.name = "streetlights";

  for (const p of positions) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 3.5, 8),
      mat(LAMP_POST_COLOR, { rough: 0.6, metal: 0.3 })
    );
    post.position.set(p.x, 1.75, p.z);
    post.castShadow = true;
    group.add(post);

    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.06, 0.06),
      mat(LAMP_POST_COLOR, { rough: 0.6, metal: 0.3 })
    );
    arm.position.set(p.x + 0.5, 3.4, p.z);
    group.add(arm);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      mat(LAMP_GLOW, { rough: 0.3, emissive: LAMP_GLOW, emissiveI: 0.8 })
    );
    bulb.position.set(p.x + 1.0, 3.3, p.z);
    group.add(bulb);

    const light = new THREE.PointLight(LAMP_GLOW, 0.4, 12, 2);
    light.position.set(p.x + 1.0, 3.2, p.z);
    group.add(light);
  }

  return group;
}

export function buildTrees(positions: { x: number; z: number }[]): THREE.Group {
  const group = new THREE.Group();
  group.name = "trees";

  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const h = 1.9 + (i % 3) * 0.45;
    const tree = new THREE.Group();
    tree.position.set(p.x, 0, p.z);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.16, h, 8),
      mat(TREE_TRUNK, { rough: 0.95 })
    );
    trunk.position.y = h / 2;
    trunk.castShadow = true;
    tree.add(trunk);

    const mainGreen = TREE_GREENS[i % TREE_GREENS.length];
    const subGreen = TREE_GREENS[(i + 1) % TREE_GREENS.length];
    const mainR = 0.72 + (i % 2) * 0.22;
    const canopy1 = new THREE.Mesh(
      new THREE.SphereGeometry(mainR, 12, 10),
      mat(mainGreen, { rough: 0.92 })
    );
    canopy1.position.set(0, h + 0.35, 0);
    canopy1.castShadow = true;
    tree.add(canopy1);

    const canopy2 = new THREE.Mesh(
      new THREE.SphereGeometry(mainR * 0.7, 10, 8),
      mat(subGreen, { rough: 0.92 })
    );
    canopy2.position.set(0.35, h + 0.15, 0.22);
    canopy2.castShadow = true;
    tree.add(canopy2);

    const canopy3 = new THREE.Mesh(
      new THREE.SphereGeometry(mainR * 0.62, 10, 8),
      mat(mainGreen, { rough: 0.92 })
    );
    canopy3.position.set(-0.28, h + 0.2, -0.24);
    canopy3.castShadow = true;
    tree.add(canopy3);

    group.add(tree);
  }

  return group;
}

export function buildBenches(positions: { x: number; z: number }[]): THREE.Group {
  const group = new THREE.Group();
  group.name = "benches";

  for (const p of positions) {
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.08, 0.5),
      mat(BENCH_COLOR, { rough: 0.9 })
    );
    seat.position.set(p.x, 0.45, p.z);
    seat.castShadow = true;
    group.add(seat);

    for (const dx of [-0.5, 0.5]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.4, 0.4),
        mat(LAMP_POST_COLOR, { metal: 0.2 })
      );
      leg.position.set(p.x + dx, 0.2, p.z);
      group.add(leg);
    }

    const back = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.5, 0.06),
      mat(BENCH_COLOR, { rough: 0.9 })
    );
    back.position.set(p.x, 0.65, p.z - 0.22);
    back.castShadow = true;
    group.add(back);
  }

  return group;
}

export function buildCentralPlaza(): THREE.Group {
  const group = new THREE.Group();
  group.name = "plaza";

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(6, 48),
    mat(PLAZA_COLOR, { rough: 0.85 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.07;
  floor.receiveShadow = true;
  group.add(floor);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(6, 0.15, 8, 48),
    mat(SIDEWALK_COLOR, { rough: 0.7, metal: 0.1 })
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.15;
  group.add(rim);

  // fountain base
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.8, 2.0, 0.6, 24),
    mat(PLAZA_COLOR, { rough: 0.6, metal: 0.1 })
  );
  base.position.y = 0.37;
  base.castShadow = true;
  group.add(base);

  // water
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.6, 0.1, 24),
    mat(FOUNTAIN_COLOR, { rough: 0.1, metal: 0.2 })
  );
  water.position.y = 0.65;
  group.add(water);

  // central spout
  const spout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.18, 1.8, 12),
    mat(PLAZA_COLOR, { rough: 0.5, metal: 0.2 })
  );
  spout.position.y = 1.6;
  spout.castShadow = true;
  group.add(spout);

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 14, 10),
    mat(FOUNTAIN_COLOR, { rough: 0.2, metal: 0.3, emissive: FOUNTAIN_COLOR, emissiveI: 0.3 })
  );
  orb.position.y = 2.6;
  group.add(orb);

  // plaza benches in a circle
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r = 4.5;
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.1, 0.5),
      mat(BENCH_COLOR, { rough: 0.85 })
    );
    seat.position.set(Math.cos(a) * r, 0.4, Math.sin(a) * r);
    seat.rotation.y = a + Math.PI / 2;
    seat.castShadow = true;
    group.add(seat);
  }

  return group;
}

export function buildPark(): THREE.Group {
  const group = new THREE.Group();
  group.name = "park";

  const parkX = BLOCK_STRIDE * 1.5;
  const parkZ = BLOCK_STRIDE * 0.5;

  // grass area
  const grass = new THREE.Mesh(
    new THREE.BoxGeometry(BLOCK_STRIDE * 0.8, 0.08, BLOCK_STRIDE * 0.6),
    mat(0x4a7a3a, { rough: 1.0 })
  );
  grass.position.set(parkX, 0.04, parkZ);
  grass.receiveShadow = true;
  group.add(grass);

  // path through park
  const path = new THREE.Mesh(
    new THREE.BoxGeometry(BLOCK_STRIDE * 0.7, 0.05, 1.5),
    mat(0x9a8a6a, { rough: 0.9 })
  );
  path.position.set(parkX, 0.09, parkZ);
  path.receiveShadow = true;
  group.add(path);

  // park trees
  const treePositions = [
    { x: parkX - 5, z: parkZ - 3 }, { x: parkX + 4, z: parkZ - 2 },
    { x: parkX - 3, z: parkZ + 4 }, { x: parkX + 6, z: parkZ + 3 },
    { x: parkX, z: parkZ - 5 }, { x: parkX + 2, z: parkZ + 5 },
  ];
  for (let i = 0; i < treePositions.length; i++) {
    const tp = treePositions[i];
    const h = 2.5 + (i % 3) * 0.6;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, h, 8),
      mat(TREE_TRUNK, { rough: 0.95 })
    );
    trunk.position.set(tp.x, h / 2, tp.z);
    trunk.castShadow = true;
    group.add(trunk);

    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(1.0 + (i % 2) * 0.4, 12, 10),
      mat(0x3a7a2a + (i % 3) * 0x0a1000, { rough: 0.95 })
    );
    canopy.position.set(tp.x, h + 0.5, tp.z);
    canopy.castShadow = true;
    group.add(canopy);
  }

  // pond
  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(2.2, 24),
    mat(0x4a90aa, { rough: 0.1, metal: 0.1 })
  );
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(parkX + 3, 0.06, parkZ + 1);
  group.add(pond);

  return group;
}

export function buildMonument(): THREE.Group {
  const group = new THREE.Group();
  group.name = "monument";

  const mx = -BLOCK_STRIDE * 1.2;
  const mz = -BLOCK_STRIDE * 0.3;

  // base platform
  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(3.5, 4.0, 0.5, 6),
    mat(MONUMENT_BASE, { rough: 0.6, metal: 0.15 })
  );
  platform.position.set(mx, 0.25, mz);
  platform.castShadow = true;
  group.add(platform);

  // pillar
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.8, 6, 12),
    mat(MONUMENT_BASE, { rough: 0.4, metal: 0.2 })
  );
  pillar.position.set(mx, 3.5, mz);
  pillar.castShadow = true;
  group.add(pillar);

  // golden star on top
  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.8, 0),
    mat(MONUMENT_GOLD, { rough: 0.2, metal: 0.7, emissive: MONUMENT_GOLD, emissiveI: 0.5 })
  );
  star.position.set(mx, 7.0, mz);
  star.castShadow = true;
  group.add(star);

  // glow
  const glow = new THREE.PointLight(MONUMENT_GOLD, 0.6, 15, 2);
  glow.position.set(mx, 7.0, mz);
  group.add(glow);

  // steps
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(
      new THREE.CylinderGeometry(4.5 - i * 0.3, 4.8 - i * 0.3, 0.2, 6),
      mat(MONUMENT_BASE, { rough: 0.7 })
    );
    step.position.set(mx, 0.1 * i, mz);
    step.receiveShadow = true;
    group.add(step);
  }

  return group;
}

// ─── Ambient Cars on Streets ───
const CAR_COLORS = [0xe74c3c, 0x3498db, 0xf1c40f, 0x2ecc71, 0x9b59b6, 0xe67e22, 0xecf0f1, 0x2c3e50, 0xff6b6b, 0x48dbfb];

function buildOneCar(color: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = mat(color, { rough: 0.35, metal: 0.35 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 0.7), bodyMat);
  body.position.y = 0.37; body.castShadow = true; g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.65), bodyMat);
  cabin.position.set(-0.05, 0.72, 0); cabin.castShadow = true; g.add(cabin);
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x87ceeb, transparent: true, opacity: 0.65 });
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.25), glassMat);
  ws.position.set(0.28, 0.68, 0); ws.rotation.y = Math.PI / 2; g.add(ws);
  for (const [wx, wz] of [[-0.4, 0.37], [0.4, 0.37], [-0.4, -0.37], [0.4, -0.37]] as [number, number][]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 10), mat(0x1a1a1a));
    wheel.rotation.x = Math.PI / 2; wheel.position.set(wx, 0.12, wz); g.add(wheel);
  }
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), mat(0xffffaa, { emissive: 0xffffaa, emissiveI: 0.6 }));
  hl.position.set(0.7, 0.4, 0.22); g.add(hl);
  const hl2 = hl.clone(); hl2.position.z = -0.22; g.add(hl2);
  return g;
}

export function buildAmbientCars(roads: Road[], seed: number): THREE.Group {
  const group = new THREE.Group();
  group.name = "ambient-cars";
  let s = seed || 42;
  const rng = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };

  for (const road of roads) {
    if (rng() > 0.55) continue;
    const color = CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)];
    const car = buildOneCar(color);
    const dir = rng() > 0.5 ? 1 : -1;
    const laneOffset = dir * (STREET_W * 0.24);
    const span = Math.max(4, road.len * 0.42);
    const speed = 2.2 + rng() * 1.8;

    if (!road.vertical) {
      const startX = road.x + (rng() - 0.5) * span;
      car.position.set(startX, 0, road.z + laneOffset);
      car.rotation.y = dir > 0 ? 0 : Math.PI;
      car.userData.drive = { vertical: false, min: road.x - span, max: road.x + span, dir, speed };
    } else {
      const startZ = road.z + (rng() - 0.5) * span;
      car.position.set(road.x + laneOffset, 0, startZ);
      car.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      car.userData.drive = { vertical: true, min: road.z - span, max: road.z + span, dir, speed };
    }
    group.add(car);
  }
  return group;
}

export function buildPedestrians(roads: Road[], count: number): THREE.Group {
  const group = new THREE.Group();
  group.name = "pedestrians";
  let s = (count + 1) * 7919;
  const rng = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };

  const targetCount = Math.min(24, Math.max(4, count * 2));
  for (let i = 0; i < targetCount && roads.length > 0; i++) {
    const road = roads[i % roads.length];
    const ped = buildPedestrian(i * 137 + count * 31);
    const side = rng() > 0.5 ? 1 : -1;
    const dir = rng() > 0.5 ? 1 : -1;
    const swOffset = side * (STREET_W / 2 + 0.45);
    const span = Math.max(3, road.len * 0.44);
    const speed = 0.85 + rng() * 0.55;
    const phase = rng() * Math.PI * 2;

    if (!road.vertical) {
      const startX = road.x + (rng() - 0.5) * span;
      ped.position.set(startX, 0.1, road.z + swOffset);
      ped.rotation.y = dir > 0 ? 0 : Math.PI;
      ped.userData.walk = { vertical: false, min: road.x - span, max: road.x + span, dir, speed, phase };
    } else {
      const startZ = road.z + (rng() - 0.5) * span;
      ped.position.set(road.x + swOffset, 0.1, startZ);
      ped.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      ped.userData.walk = { vertical: true, min: road.z - span, max: road.z + span, dir, speed, phase };
    }
    group.add(ped);
  }
  return group;
}
