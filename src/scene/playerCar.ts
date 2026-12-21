import * as THREE from "three";

export const CAR_COLORS: Array<{ name: string; hex: string }> = [
  { name: "Emerald", hex: "#009e5c" },
  { name: "Crimson", hex: "#dc2626" },
  { name: "Cobalt", hex: "#2563eb" },
  { name: "Amber", hex: "#e59217" },
  { name: "Midnight", hex: "#1f2937" },
  { name: "Pearl", hex: "#f1f5f9" },
];

export interface PlayerCarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  wheels: THREE.Object3D[];
  setColor: (hex: string) => void;
  setAccent: (hex: string) => void;
  setStyle: (style: "sleek" | "classic" | "sport") => void;
  setBraking: (braking: boolean) => void;
  setNightLights: (night: boolean) => void;
}

function makeBlobShadowTexture(): THREE.Texture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(0,0,0,0.62)");
  grad.addColorStop(0.65, "rgba(0,0,0,0.3)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makePlateTexture(text: string): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#f8f8f2";
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = "#1c2a5a";
  g.lineWidth = 8;
  g.strokeRect(6, 6, 244, 116);
  g.fillStyle = "#1c2a5a";
  g.font = "bold 62px Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 128, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Extrudes a 2D side silhouette (x = car length, y = height) into a body with the given width. Faces +Z (front). */
function extrudeSide(
  pts: Array<[number, number]>,
  width: number,
  bevel: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, width - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 4,
  });
  geo.translate(0, 0, -(width - bevel * 2) / 2);
  geo.rotateY(-Math.PI / 2); // length (x) -> forward (+z), depth (z) -> width (x)
  return geo;
}

/**
 * Builds a detailed low-poly sports coupe facing +Z (forward). Wheel spin axis is local X.
 */
export function buildPlayerCar(initialHex = "#009e5c"): PlayerCarRig {
  const root = new THREE.Group();
  root.name = "player-car";

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialHex),
    roughness: 0.26,
    metalness: 0.45,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.72, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcfd3da, roughness: 0.2, metalness: 0.9 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x142536,
    roughness: 0.08,
    metalness: 0.7,
    transparent: true,
    opacity: 0.9,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfffbe8,
    emissive: 0xffe9a3,
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x8b1111,
    emissive: 0xff2a1a,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.9 });

  // Lower painted body (side silhouette, extruded + beveled for rounded edges)
  const bodyGeo = extrudeSide(
    [
      [-1.8, 0.34], [1.78, 0.34], [1.9, 0.5], [1.84, 0.7],
      [0.72, 0.88], [-1.3, 0.9], [-1.76, 0.82], [-1.9, 0.58],
    ],
    1.78,
    0.1,
  );
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  bodyGroup.add(body);

  // Glass greenhouse (windshield, side windows, rear window)
  const cabinGeo = extrudeSide(
    [[0.62, 0.86], [0.1, 1.32], [-0.74, 1.32], [-1.34, 0.88]],
    1.5,
    0.04,
  );
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // Painted roof panel
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.07, 0.86), bodyMat);
  roof.position.set(0, 1.345, -0.32);
  roof.castShadow = true;
  bodyGroup.add(roof);

  // Interior hint (seats + dash)
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.3), interiorMat);
  dash.position.set(0, 0.99, 0.38);
  bodyGroup.add(dash);
  for (const sx of [-0.36, 0.36]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.2), interiorMat);
    seat.position.set(sx, 1.02, -0.5);
    bodyGroup.add(seat);
  }

  // Door seams, handles, side skirts
  for (const sx of [-0.895, 0.895]) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.42, 0.014), trimMat);
    seam.position.set(sx, 0.64, 0.45);
    bodyGroup.add(seam);
    const seam2 = seam.clone();
    seam2.position.z = -0.95;
    bodyGroup.add(seam2);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.2), chromeMat);
    handle.position.set(sx, 0.78, 0.05);
    bodyGroup.add(handle);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 1.7), trimMat);
    skirt.position.set(sx * 0.98, 0.4, -0.05);
    bodyGroup.add(skirt);
  }

  // Side mirrors
  for (const sx of [-0.98, 0.98]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.05), trimMat);
    arm.position.set(sx * 0.95, 0.98, 0.52);
    bodyGroup.add(arm);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.11), bodyMat);
    mirror.position.set(sx, 1.0, 0.5);
    bodyGroup.add(mirror);
  }

  // Front: grille, splitter, headlights, DRL strips
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.17, 0.06), trimMat);
  grille.position.set(0, 0.52, 1.93);
  bodyGroup.add(grille);
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.012, 0.07), chromeMat);
    slat.position.set(0, 0.47 + i * 0.045, 1.935);
    bodyGroup.add(slat);
  }
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.05, 0.3), trimMat);
  splitter.position.set(0, 0.35, 1.84);
  bodyGroup.add(splitter);
  for (const hx of [-0.6, 0.6]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.07), headMat);
    hl.position.set(hx, 0.68, 1.88);
    hl.rotation.x = -0.18;
    bodyGroup.add(hl);
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.025, 0.07), headMat);
    drl.position.set(hx, 0.56, 1.92);
    bodyGroup.add(drl);
  }

  // Rear: tail light bar, plate, diffuser, exhausts, spoiler
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.1, 0.06), tailMat);
  tailBar.position.set(0, 0.72, -1.93);
  bodyGroup.add(tailBar);
  for (const tx of [-0.62, 0.62]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.07), tailMat);
    tl.position.set(tx, 0.7, -1.92);
    bodyGroup.add(tl);
  }
  const plateTex = makePlateTexture("TASK-01");
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.23),
    new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5 }),
  );
  plate.position.set(0, 0.58, -1.95);
  plate.rotation.y = Math.PI;
  bodyGroup.add(plate);
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.3), trimMat);
  diffuser.position.set(0, 0.36, -1.8);
  bodyGroup.add(diffuser);
  for (const ex of [-0.5, 0.5]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.38, -1.92);
    bodyGroup.add(pipe);
  }
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.05, 0.3), trimMat);
  wing.position.set(0, 1.1, -1.7);
  wing.castShadow = true;
  bodyGroup.add(wing);
  const wingParts: THREE.Object3D[] = [wing];
  for (const sx of [-0.55, 0.55]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.1), trimMat);
    strut.position.set(sx, 0.97, -1.68);
    bodyGroup.add(strut);
    wingParts.push(strut);
  }

  // Real headlight beams (visible at night)
  const spotLights: THREE.SpotLight[] = [];
  for (const hx of [-0.6, 0.6]) {
    const spot = new THREE.SpotLight(0xfff1c2, 0, 55, 0.5, 0.65, 1.2);
    spot.position.set(hx, 0.7, 1.9);
    const tgt = new THREE.Object3D();
    tgt.position.set(hx * 0.6, 0.2, 12);
    bodyGroup.add(spot, tgt);
    spot.target = tgt;
    spotLights.push(spot);
  }

  // Wheels: tire, dished rim, 5 spokes, brake disc
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.95 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.28, metalness: 0.85 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x6c7077, roughness: 0.4, metalness: 0.8 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.5 });
  const tireGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.3, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.255, 0.255, 0.31, 16);
  rimGeo.rotateZ(Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16);
  discGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.03, 0.46, 0.06);
  const capGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10);
  capGeo.rotateZ(Math.PI / 2);

  const makeWheel = (side: 1 | -1) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    wg.add(tire);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wg.add(rim);
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.x = -side * 0.04;
    wg.add(disc);
    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(spokeGeo, trimMat);
      spoke.rotation.x = (i * Math.PI * 2) / 5;
      spoke.position.x = side * 0.15;
      wg.add(spoke);
    }
    const cap = new THREE.Mesh(capGeo, chromeMat);
    cap.position.x = side * 0.16;
    wg.add(cap);
    return wg;
  };

  const wheelX = 0.86;
  const frontZ = 1.2;
  const rearZ = -1.2;

  // Dark wheel-arch cutouts (drawn behind the tires)
  const archGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.42, 20);
  archGeo.rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) {
    for (const z of [frontZ, rearZ]) {
      const arch = new THREE.Mesh(archGeo, trimMat);
      arch.position.set(sx * 0.74, 0.37, z);
      bodyGroup.add(arch);
      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.16), caliperMat);
      caliper.position.set(sx * 0.77, 0.37, z - 0.2);
      bodyGroup.add(caliper);
    }
  }

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(wheelX, 0.37, frontZ);
  const flWheel = makeWheel(1);
  frontLeftPivot.add(flWheel);
  root.add(frontLeftPivot);

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(-wheelX, 0.37, frontZ);
  const frWheel = makeWheel(-1);
  frontRightPivot.add(frWheel);
  root.add(frontRightPivot);

  const rlWheel = makeWheel(1);
  rlWheel.position.set(wheelX, 0.37, rearZ);
  root.add(rlWheel);

  const rrWheel = makeWheel(-1);
  rrWheel.position.set(-wheelX, 0.37, rearZ);
  root.add(rrWheel);

  const wheels = [flWheel, frWheel, rlWheel, rrWheel];

  // Soft contact shadow so the car feels grounded
  const shadowTex = makeBlobShadowTexture();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 5.3),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.035;
  root.add(shadow);

  return {
    root,
    bodyGroup,
    bodyMat,
    frontLeftPivot,
    frontRightPivot,
    wheels,
    setColor(hex: string) {
      bodyMat.color.set(hex);
    },
    setAccent(hex: string) {
      trimMat.color.set(hex);
    },
    setStyle(style: "sleek" | "classic" | "sport") {
      const visible = style !== "classic";
      for (const part of wingParts) part.visible = visible;
      wing.scale.y = style === "sport" ? 1.35 : style === "sleek" ? 0.72 : 1;
    },
    setBraking(braking: boolean) {
      tailMat.emissiveIntensity = braking ? 2.6 : 0.55;
    },
    setNightLights(night: boolean) {
      headMat.emissiveIntensity = night ? 2.4 : 0.9;
      for (const s of spotLights) s.intensity = night ? 160 : 0;
    },
  };
}
