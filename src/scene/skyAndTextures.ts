import * as THREE from "three";

export function createGrassTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#8aa87c";
  ctx.fillRect(0, 0, size, size);

  let s = 1337;
  const rng = () => {
    s = (s * 1664525 + 1013904223) & 0x7fffffff;
    return s / 0x7fffffff;
  };

  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 2 + rng() * 8;
    const shade = rng();
    if (shade < 0.35) ctx.fillStyle = "rgba(255,255,255,0.045)";
    else if (shade < 0.7) ctx.fillStyle = "rgba(40,65,30,0.055)";
    else ctx.fillStyle = "rgba(180,205,130,0.04)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: { topColor: { value: THREE.Color }; bottomColor: { value: THREE.Color } };
} {
  const uniforms = {
    topColor: { value: new THREE.Color(0x5d9ad1) },
    bottomColor: { value: new THREE.Color(0xd9ecfa) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        float k = pow(max(h + 0.08, 0.0), 0.65);
        gl_FragColor = vec4(mix(bottomColor, topColor, k), 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 20), mat);
  mesh.name = "sky-dome";
  return { mesh, uniforms };
}

export function createCloudsGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = "clouds";

  let s = 9021;
  const rng = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };

  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0,
    transparent: true,
    opacity: 0.88,
  });

  for (let i = 0; i < 14; i++) {
    const c = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const r = 1.6 + rng() * 1.8;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      puff.position.set((p - puffs / 2) * 1.9, (rng() - 0.5) * 0.6, (rng() - 0.5) * 1.2);
      puff.scale.set(1.25, 0.65, 0.95);
      c.add(puff);
    }
    const angle = (i / 14) * Math.PI * 2 + rng() * 0.3;
    const dist = 35 + rng() * 75;
    c.position.set(Math.cos(angle) * dist, 24 + rng() * 14, Math.sin(angle) * dist);
    c.userData = { speed: 0.4 + rng() * 0.6 };
    group.add(c);
  }

  return group;
}

const COAT_COLORS = [0xe06c75, 0x61afef, 0xe5c07b, 0x98c379, 0xc678dd, 0x56b6c2, 0xf28482, 0xf6bd60];
const SKIN_TONES = [0xf5d0b5, 0xe0ac8b, 0xc6865c, 0x8d5524, 0xfbe2cc];
const HAIR_COLORS = [0x2b1d14, 0x5a3825, 0xd4a359, 0x1a1a1d, 0x7c3225];
const PANTS_COLORS = [0x233044, 0x2f3542, 0x4b5362, 0x3b2f2f];

export function buildPedestrian(
  seed: number,
  options?: { skin?: string; outfit?: string },
): THREE.Group {
  let s = seed || 1;
  const rng = () => {
    s = (s * 1664525 + 1013904223) & 0x7fffffff;
    return s / 0x7fffffff;
  };

  const g = new THREE.Group();
  const skin = options?.skin
    ? new THREE.Color(options.skin)
    : SKIN_TONES[Math.floor(rng() * SKIN_TONES.length)];
  const coat = options?.outfit
    ? new THREE.Color(options.outfit)
    : COAT_COLORS[Math.floor(rng() * COAT_COLORS.length)];
  const hair = HAIR_COLORS[Math.floor(rng() * HAIR_COLORS.length)];
  const pants = PANTS_COLORS[Math.floor(rng() * PANTS_COLORS.length)];

  const pantsMat = new THREE.MeshStandardMaterial({ color: pants, roughness: 0.85 });
  const coatMat = new THREE.MeshStandardMaterial({ color: coat, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.85 });

  // Legs (pivoted at hip)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(0, 0.34, -0.07);
  const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.11), pantsMat);
  lLegMesh.position.y = -0.17;
  lLegMesh.castShadow = true;
  leftLeg.add(lLegMesh);
  g.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0, 0.34, 0.07);
  const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.11), pantsMat);
  rLegMesh.position.y = -0.17;
  rLegMesh.castShadow = true;
  rightLeg.add(rLegMesh);
  g.add(rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.28), coatMat);
  torso.position.y = 0.52;
  torso.castShadow = true;
  g.add(torso);

  // Arms (pivoted at shoulder)
  const leftArm = new THREE.Group();
  leftArm.position.set(0, 0.67, -0.18);
  const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.09), coatMat);
  lArmMesh.position.y = -0.14;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0, 0.67, 0.18);
  const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.09), coatMat);
  rArmMesh.position.y = -0.14;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);
  g.add(rightArm);

  // Head & Hair
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), skinMat);
  head.position.y = 0.83;
  head.castShadow = true;
  g.add(head);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat,
  );
  hairCap.position.y = 0.84;
  g.add(hairCap);

  // Scale to friendly human scale relative to buildings
  g.scale.setScalar(0.88 + rng() * 0.16);
  g.userData.rig = { leftLeg, rightLeg, leftArm, rightArm };
  return g;
}
