import { useEffect, useRef, useCallback } from "react";
import * as THREE from "three";
import { useStore } from "../store";
import { SIZE_SCALE } from "../constants";
import { getWorkspace, getSeason, clamp, rand } from "../utils";
import { buildObjectMesh } from "./builders";
import { buildCategoryMesh } from "./cityBuilders";
import {
  BLOCK_SIZE,
  BLOCK_STRIDE,
  STREET_W,
  CITY_SECTIONS,
  getEpicOriginBlock,
  getSectionForCategory,
  getRoadsForBlocks,
  getInfraConfig,
  getStreetPropPositionsForBlocks,
  getOccupiedBlocksFromBuildings,
  getAvailablePlotsForBuildings,
  hasBuildingCollision,
} from "./cityGrid";
import { buildRoads, buildStreetLights, buildTrees, buildBenches, buildCentralPlaza, buildPark, buildMonument, buildAmbientCars, buildPedestrians } from "./cityProps";
import { createSkyDome, createCloudsGroup, createGrassTexture } from "./skyAndTextures";
import { attachBuildingSignAndLabel } from "./buildingSign";
import type { BuiltTask, Workspace } from "../types";

function buildSectionPads(blocks: { bx: number; bz: number }[], built: BuiltTask[]): THREE.Group {
  const g = new THREE.Group();
  const epicBlockKeys = new Set<string>();

  for (const item of built) {
    if (item.size !== "epic") continue;
    const o = getEpicOriginBlock(item);
    for (const dx of [0, 1]) {
      for (const dz of [0, 1]) {
        epicBlockKeys.add(`${o.bx + dx},${o.bz + dz}`);
      }
    }
    const sec = getSectionForCategory(item.category || "office");
    const superSize = BLOCK_SIZE * 2 + STREET_W - 0.8;
    const cx = (o.bx + 0.5) * BLOCK_STRIDE;
    const cz = (o.bz + 0.5) * BLOCK_STRIDE;
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(superSize, superSize),
      new THREE.MeshStandardMaterial({ color: sec.groundTint, roughness: 0.92, metalness: 0.04 }),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(cx, 0.015, cz);
    pad.receiveShadow = true;
    g.add(pad);

    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(superSize + 0.1, superSize + 0.1)),
      new THREE.LineBasicMaterial({ color: 0xf5c674, transparent: true, opacity: 0.65 }),
    );
    border.rotation.x = -Math.PI / 2;
    border.position.set(cx, 0.025, cz);
    g.add(border);
  }

  for (const b of blocks) {
    if (epicBlockKeys.has(`${b.bx},${b.bz}`)) continue;
    const sec = CITY_SECTIONS.find((s) => s.blocks.some((sb) => sb.bx === b.bx && sb.bz === b.bz));
    if (!sec) continue;
    const cx = b.bx * BLOCK_STRIDE;
    const cz = b.bz * BLOCK_STRIDE;
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(BLOCK_SIZE - 0.8, BLOCK_SIZE - 0.8),
      new THREE.MeshStandardMaterial({ color: sec.groundTint, roughness: 0.92, metalness: 0.04 }),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(cx, 0.015, cz);
    pad.receiveShadow = true;
    g.add(pad);

    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(BLOCK_SIZE - 0.7, BLOCK_SIZE - 0.7)),
      new THREE.LineBasicMaterial({ color: sec.accentHex, transparent: true, opacity: 0.35 }),
    );
    border.rotation.x = -Math.PI / 2;
    border.position.set(cx, 0.025, cz);
    g.add(border);
  }
  return g;
}

function populateCityInfra(api: SceneAPI, built: BuiltTask[]) {
  const count = built.length;
  const roadCount = Math.max(1, count);
  const blocks = getOccupiedBlocksFromBuildings(built);
  const roads = getRoadsForBlocks(blocks, built);
  api.cityGroup.add(buildSectionPads(blocks, built));
  api.cityGroup.add(buildRoads(roads));
  api.cityGroup.add(buildPedestrians(roads, roadCount));
  if (count >= 2) api.cityGroup.add(buildAmbientCars(roads, count));

  const infra = getInfraConfig(Math.max(2, count));
  const propPos = getStreetPropPositionsForBlocks(blocks, roadCount, built);
  if (infra.streetlights) api.cityGroup.add(buildStreetLights(propPos.lights));
  if (infra.trees) api.cityGroup.add(buildTrees(propPos.trees));
  if (infra.benches) api.cityGroup.add(buildBenches(propPos.benches));
  if (count >= 4 && infra.centralPlaza && !hasBuildingCollision(0, 0, 6.5, built)) {
    api.cityGroup.add(buildCentralPlaza());
  }
  if (count >= 6 && infra.park && !hasBuildingCollision(BLOCK_STRIDE * 1.5, BLOCK_STRIDE * 0.5, 16, built)) {
    api.cityGroup.add(buildPark());
  }
  if (count >= 12 && infra.monument && !hasBuildingCollision(-BLOCK_STRIDE * 1.2, -BLOCK_STRIDE * 0.3, 6, built)) {
    api.cityGroup.add(buildMonument());
  }
}

function buildMeshForTask(b: BuiltTask, ws: Workspace, showLabels: boolean): THREE.Group {
  const g = (b.category && b.category !== "office")
    ? buildCategoryMesh(b.category, b.size, b.seed, b.custom)
    : buildObjectMesh(ws, b.size, b.seed, b.custom);
  attachBuildingSignAndLabel(g, b.text, b.category || "office", b.custom?.accentColor, showLabels);
  return g;
}

function taskSignature(b: BuiltTask, wsId: string): string {
  return `${wsId}|${b.text}|${b.size}|${b.category}|${Math.round(b.x * 10)},${Math.round(b.z * 10)}|${JSON.stringify(b.custom || {})}`;
}

export interface SceneAPI {
  worldGroup: THREE.Group;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  ctrls: { theta: number; phi: number; dist: number; target: THREE.Vector3 };
  groundMesh: THREE.Mesh;
  dirLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  particlesGroup: THREE.Group;
  cityGroup: THREE.Group;
  plotMarkersGroup: THREE.Group;
  enterPlacementMode: (onPlace: (x: number, z: number) => void) => void;
  exitPlacementMode: () => void;
  setAutoRotate: (enabled: boolean) => void;
  enterHumanView: (startX?: number, startZ?: number) => void;
  exitHumanView: () => void;
  stepHuman: (forward: number, strafe: number) => void;
  moveHuman: (dx: number, dz: number) => void;
  setLabelsVisible: (visible: boolean) => void;
  getHumanPos: () => { x: number; z: number } | null;
  placeAtNearest: () => boolean;
}

export function useSceneAPI() {
  return useRef<SceneAPI | null>(null);
}

export function panCameraTo(api: SceneAPI, x: number, z: number, reducedMotion: boolean) {
  if (reducedMotion) {
    api.ctrls.target.set(x * 0.55, 1.0, z * 0.55);
    api.ctrls.dist = clamp(20 + Math.sqrt(x * x + z * z) * 0.7, 22, 80);
    applyCam(api);
    return;
  }
  const t0 = performance.now();
  const startTarget = api.ctrls.target.clone();
  const startDist = api.ctrls.dist;
  const target = new THREE.Vector3(x * 0.55, 1.0, z * 0.55);
  const targetDist = clamp(20 + Math.sqrt(x * x + z * z) * 0.7, 22, 80);
  function step() {
    const k = clamp((performance.now() - t0) / 600, 0, 1);
    const eased = 1 - Math.pow(1 - k, 3);
    api.ctrls.target.lerpVectors(startTarget, target, eased);
    api.ctrls.dist = startDist + (targetDist - startDist) * eased;
    applyCam(api);
    if (k < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function applyCam(api: SceneAPI) {
  const r = api.ctrls.dist;
  const x = api.ctrls.target.x + r * Math.sin(api.ctrls.phi) * Math.cos(api.ctrls.theta);
  const y = api.ctrls.target.y + r * Math.cos(api.ctrls.phi);
  const z = api.ctrls.target.z + r * Math.sin(api.ctrls.phi) * Math.sin(api.ctrls.theta);
  api.camera.position.set(x, y, z);
  api.camera.lookAt(api.ctrls.target);
}

function applyHumanCam(camera: THREE.PerspectiveCamera, h: { pos: THREE.Vector3; yaw: number; pitch: number }) {
  const lookX = h.pos.x + Math.cos(h.yaw) * Math.cos(h.pitch);
  const lookY = h.pos.y + Math.sin(h.pitch);
  const lookZ = h.pos.z + Math.sin(h.yaw) * Math.cos(h.pitch);
  camera.position.copy(h.pos);
  camera.lookAt(lookX, lookY, lookZ);
}

export default function WorldScene({
  apiRef,
  onSelectBuilding,
  onHoverBuilding,
}: {
  apiRef: React.MutableRefObject<SceneAPI | null>;
  onSelectBuilding?: (task: BuiltTask) => void;
  onHoverBuilding?: (info: { task: BuiltTask; x: number; y: number } | null) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { state } = useStore();
  const sceneReadyRef = useRef(false);
  const placementRef = useRef<{ active: boolean; callback: ((x: number, z: number) => void) | null }>({ active: false, callback: null });
  const autoRotateRef = useRef(true);
  const labelsVisibleRef = useRef(true);
  const humanRef = useRef({
    active: false,
    pos: new THREE.Vector3(0, 1.65, 12.5),
    yaw: -Math.PI / 2,
    pitch: 0.04,
    bob: 0,
    keys: new Set<string>(),
  });
  const onSelectRef = useRef(onSelectBuilding);
  useEffect(() => {
    onSelectRef.current = onSelectBuilding;
  }, [onSelectBuilding]);
  const onHoverRef = useRef(onHoverBuilding);
  useEffect(() => {
    onHoverRef.current = onHoverBuilding;
  }, [onHoverBuilding]);
  const dragRef = useRef({ active: false, lx: 0, ly: 0, pointers: new Map<number, { x: number; y: number }>() });
  const particleSysRef = useRef<{ obj: THREE.Points; speeds: Float32Array; kind: string; t: number }[]>([]);
  const skyUniformsRef = useRef<{ topColor: { value: THREE.Color }; bottomColor: { value: THREE.Color } } | null>(null);
  const cloudsRef = useRef<THREE.Group | null>(null);
  const reducedMotionRef = useRef(state.settings.reducedMotion);
  useEffect(() => {
    reducedMotionRef.current = state.settings.reducedMotion;
  }, [state.settings.reducedMotion]);
  const animRef = useRef(0);
  const lastRef = useRef(performance.now());

  const initScene = useCallback(() => {
    const canvas = canvasRef.current!;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    const wrap = canvas.parentElement!;
    renderer.setSize(wrap.clientWidth, wrap.clientHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9bc6e0);
    scene.fog = new THREE.FogExp2(0xc8dde7, 0.0052);

    const sky = createSkyDome();
    scene.add(sky.mesh);
    skyUniformsRef.current = sky.uniforms;

    const clouds = createCloudsGroup();
    scene.add(clouds);
    cloudsRef.current = clouds;

    const camera = new THREE.PerspectiveCamera(46, wrap.clientWidth / wrap.clientHeight, 0.1, 450);
    const ctrls = { theta: Math.PI * 0.25, phi: Math.PI * 0.32, dist: 42, target: new THREE.Vector3(0, 1.2, 0) };

    const hemiLight = new THREE.HemisphereLight(0xd9edff, 0x4c4033, 0.72);
    scene.add(hemiLight);
    const ambLight = new THREE.AmbientLight(0x8fa3b8, 0.28); scene.add(ambLight);
    const dirLight = new THREE.DirectionalLight(0xfff0d4, 1.25);
    dirLight.position.set(28, 36, 22);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 1; dirLight.shadow.camera.far = 135;
    const sd = 65;
    dirLight.shadow.camera.left = -sd; dirLight.shadow.camera.right = sd;
    dirLight.shadow.camera.top = sd; dirLight.shadow.camera.bottom = -sd;
    dirLight.shadow.bias = -0.0004;
    scene.add(dirLight);

    // Subtle warm bounce/rim fill light from opposite horizon so shaded sides look natural
    const fillLight = new THREE.DirectionalLight(0xaad0f5, 0.32);
    fillLight.position.set(-24, 16, -20);
    scene.add(fillLight);

    const grassTex = createGrassTexture();
    const groundGeo = new THREE.CircleGeometry(140, 96);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x6b8759,
      map: grassTex,
      roughness: 0.94,
      metalness: 0,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // center marker removed — city grid provides structure

    // decorations
    const decoGroup = new THREE.Group(); scene.add(decoGroup);
    const decoRng = rand(8881);
    for (let i = 0; i < 48; i++) {
      const r2 = 30 + decoRng() * 60;
      const a = decoRng() * Math.PI * 2;
      const x = Math.cos(a) * r2, z = Math.sin(a) * r2;
      if (decoRng() < 0.45) {
        const g = new THREE.IcosahedronGeometry(0.4 + decoRng() * 0.7, 0);
        const m = new THREE.MeshStandardMaterial({ color: 0x6e7783, roughness: .95, metalness: 0, flatShading: true });
        const rock = new THREE.Mesh(g, m); rock.position.set(x, 0.18, z); rock.scale.set(1, 0.6 + decoRng() * 0.6, 1);
        rock.castShadow = true; rock.receiveShadow = true; decoGroup.add(rock);
      } else {
        const g = new THREE.ConeGeometry(0.18 + decoRng() * 0.18, 0.55 + decoRng() * 0.4, 5);
        const m = new THREE.MeshStandardMaterial({ color: 0x6ea24a, roughness: 1, metalness: 0, flatShading: true });
        const tuft = new THREE.Mesh(g, m); tuft.position.set(x, 0.25, z); tuft.castShadow = true; decoGroup.add(tuft);
      }
    }

    const worldGroup = new THREE.Group(); scene.add(worldGroup);
    const particlesGroup = new THREE.Group(); scene.add(particlesGroup);
    const cityGroup = new THREE.Group(); scene.add(cityGroup);
    const plotMarkersGroup = new THREE.Group(); scene.add(plotMarkersGroup);

    function showPlotMarkers() {
      while (plotMarkersGroup.children.length > 0) {
        const c = plotMarkersGroup.children[0];
        plotMarkersGroup.remove(c);
        c.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
      }
      const existing = worldGroup.children.map((c) => ({
        x: c.position.x,
        z: c.position.z,
        size: c.userData?.size,
      }));
      const plots = getAvailablePlotsForBuildings(existing, 16);
      for (const p of plots) {
        const plotGroup = new THREE.Group();
        plotGroup.position.set(p.x, 0.06, p.z);
        plotGroup.userData = { isPlot: true, plotX: p.x, plotZ: p.z };

        const geo = new THREE.PlaneGeometry(8, 8);
        const mat = new THREE.MeshBasicMaterial({
          color: 0x7ee0b1, transparent: true, opacity: 0.22,
          side: THREE.DoubleSide, depthWrite: false,
        });
        const plane = new THREE.Mesh(geo, mat);
        plane.rotation.x = -Math.PI / 2;
        plotGroup.add(plane);

        const edgeGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(8.4, 8.4));
        const edgeMat = new THREE.LineBasicMaterial({ color: 0x7ee0b1, transparent: true, opacity: 0.9, linewidth: 2 });
        const edges = new THREE.LineSegments(edgeGeo, edgeMat);
        edges.rotation.x = -Math.PI / 2;
        edges.position.y = 0.02;
        plotGroup.add(edges);

        const dashes = new THREE.EdgesGeometry(new THREE.PlaneGeometry(6, 6));
        const dashMat = new THREE.LineDashedMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, dashSize: 0.6, gapSize: 0.4 });
        const inner = new THREE.LineSegments(dashes, dashMat);
        inner.rotation.x = -Math.PI / 2;
        inner.position.y = 0.03;
        inner.computeLineDistances();
        plotGroup.add(inner);

        const plusGeo = new THREE.BufferGeometry();
        const pv = new Float32Array([
          -0.6, 0, 0,  0.6, 0, 0,
          0, 0, -0.6,  0, 0, 0.6,
        ]);
        plusGeo.setAttribute("position", new THREE.BufferAttribute(pv, 3));
        const plusMat = new THREE.LineBasicMaterial({ color: 0x7ee0b1, transparent: true, opacity: 0.7 });
        const plus = new THREE.LineSegments(plusGeo, plusMat);
        plus.position.y = 0.08;
        plotGroup.add(plus);

        const pillarGeo = new THREE.CylinderGeometry(0.12, 0.12, 4, 6);
        const pillarMat = new THREE.MeshBasicMaterial({ color: 0x7ee0b1, transparent: true, opacity: 0.25 });
        const corners = [[-3.8, -3.8], [3.8, -3.8], [-3.8, 3.8], [3.8, 3.8]];
        for (const [cx, cz] of corners) {
          const pillar = new THREE.Mesh(pillarGeo, pillarMat);
          pillar.position.set(cx, 2, cz);
          plotGroup.add(pillar);
        }

        const beaconGeo = new THREE.SphereGeometry(0.35, 8, 8);
        const beaconMat = new THREE.MeshBasicMaterial({ color: 0x7ee0b1, transparent: true, opacity: 0.6 });
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.y = 4.2;
        beacon.name = "plot-beacon";
        plotGroup.add(beacon);

        plotMarkersGroup.add(plotGroup);
      }
    }

    function clearPlotMarkers() {
      while (plotMarkersGroup.children.length > 0) {
        const c = plotMarkersGroup.children[0];
        plotMarkersGroup.remove(c);
        c.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
      }
    }

    const enterPlacementMode = (onPlace: (x: number, z: number) => void) => {
      placementRef.current = { active: true, callback: onPlace };
      const api = apiRef.current;
      if (api) {
        showPlotMarkers();
        const prevDist = ctrls.dist;
        const prevPhi = ctrls.phi;
        const targetDist = Math.max(prevDist, 48);
        const targetPhi = Math.min(prevPhi, Math.PI * 0.26);
        const t0 = performance.now();
        function zoomOut() {
          const k = Math.min((performance.now() - t0) / 500, 1);
          const e = 1 - Math.pow(1 - k, 3);
          ctrls.dist = prevDist + (targetDist - prevDist) * e;
          ctrls.phi = prevPhi + (targetPhi - prevPhi) * e;
          if (k < 1) requestAnimationFrame(zoomOut);
        }
        requestAnimationFrame(zoomOut);
      }
    };

    const exitPlacementMode = () => {
      placementRef.current = { active: false, callback: null };
      clearPlotMarkers();
    };

    const setAutoRotate = (enabled: boolean) => {
      autoRotateRef.current = enabled;
    };

    const _collisionBox = new THREE.Box3();
    const _playerMin = new THREE.Vector3();
    const _playerMax = new THREE.Vector3();
    const PLAYER_RADIUS = 0.45;

    const checkCollision = (nx: number, nz: number): boolean => {
      _playerMin.set(nx - PLAYER_RADIUS, 0, nz - PLAYER_RADIUS);
      _playerMax.set(nx + PLAYER_RADIUS, 1.8, nz + PLAYER_RADIUS);
      for (const child of worldGroup.children) {
        if (!child.visible) continue;
        _collisionBox.setFromObject(child);
        if (_collisionBox.isEmpty()) continue;
        if (
          _playerMax.x > _collisionBox.min.x &&
          _playerMin.x < _collisionBox.max.x &&
          _playerMax.z > _collisionBox.min.z &&
          _playerMin.z < _collisionBox.max.z
        ) {
          return true;
        }
      }
      return false;
    };

    const moveHuman = (dx: number, dz: number) => {
      const h = humanRef.current;
      const nx = clamp(h.pos.x + dx, -120, 120);
      const nz = clamp(h.pos.z + dz, -120, 120);
      if (!checkCollision(nx, nz)) {
        h.pos.x = nx;
        h.pos.z = nz;
      } else {
        const slideX = clamp(h.pos.x + dx, -120, 120);
        if (!checkCollision(slideX, h.pos.z)) {
          h.pos.x = slideX;
        }
        const slideZ = clamp(h.pos.z + dz, -120, 120);
        if (!checkCollision(h.pos.x, slideZ)) {
          h.pos.z = slideZ;
        }
      }
    };

    const enterHumanView = (startX?: number, startZ?: number) => {
      const h = humanRef.current;
      h.active = true;
      h.pos.set(startX ?? 0, 1.65, startZ ?? 12.5);
      h.yaw = -Math.PI / 2;
      h.pitch = 0.05;
      h.bob = 0;
      h.keys.clear();
      applyHumanCam(camera, h);
    };

    const exitHumanView = () => {
      const h = humanRef.current;
      if (!h.active) return;
      h.active = false;
      h.keys.clear();
      ctrls.target.set(clamp(h.pos.x, -40, 40), 1.2, clamp(h.pos.z - 6, -40, 40));
      ctrls.phi = Math.PI * 0.32;
      ctrls.dist = 36;
      applyCam({ worldGroup, scene, camera, renderer, ctrls, groundMesh, dirLight, hemiLight, particlesGroup, cityGroup, plotMarkersGroup, enterPlacementMode, exitPlacementMode, setAutoRotate, enterHumanView, exitHumanView, stepHuman, moveHuman, setLabelsVisible, getHumanPos, placeAtNearest });
    };

    const stepHuman = (forward: number, strafe: number) => {
      const h = humanRef.current;
      if (!h.active) return;
      const fx = Math.cos(h.yaw), fz = Math.sin(h.yaw);
      const rx = -fz, rz = fx;
      moveHuman((fx * forward + rx * strafe) * 1.8, (fz * forward + rz * strafe) * 1.8);
      applyHumanCam(camera, h);
    };

    const setLabelsVisible = (visible: boolean) => {
      labelsVisibleRef.current = visible;
      worldGroup.traverse((obj) => {
        if (obj.name === "building-label") obj.visible = visible;
      });
    };

    const getHumanPos = (): { x: number; z: number } | null => {
      if (!humanRef.current.active) return null;
      return { x: humanRef.current.pos.x, z: humanRef.current.pos.z };
    };

    const placeAtNearest = (): boolean => {
      if (!placementRef.current.active || !placementRef.current.callback) return false;
      const h = humanRef.current;
      const pos = h.active ? h.pos : camera.position;
      let best: { x: number; z: number; dist: number } | null = null;
      for (const plotGrp of plotMarkersGroup.children) {
        const px = plotGrp.userData.plotX as number;
        const pz = plotGrp.userData.plotZ as number;
        const dx = px - pos.x, dz = pz - pos.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (!best || dist < best.dist) best = { x: px, z: pz, dist };
      }
      if (best) {
        const cb = placementRef.current.callback;
        exitPlacementMode();
        cb(best.x, best.z);
        return true;
      }
      return false;
    };

    const api: SceneAPI = { worldGroup, scene, camera, renderer, ctrls, groundMesh, dirLight, hemiLight, particlesGroup, cityGroup, plotMarkersGroup, enterPlacementMode, exitPlacementMode, setAutoRotate, enterHumanView, exitHumanView, stepHuman, moveHuman, setLabelsVisible, getHumanPos, placeAtNearest };
    apiRef.current = api;

    applyCam(api);
    return api;
  }, [apiRef]);

  useEffect(() => {
    const api = initScene();
    sceneReadyRef.current = true;

    if (state.workspace) {
      const ws = getWorkspace(state.workspace);
      if (ws) {
        const sigMap = new Map<string, string>();
        for (const b of state.built) {
          const mesh = buildMeshForTask(b, ws, labelsVisibleRef.current);
          mesh.position.set(b.x, 0, b.z);
          mesh.scale.setScalar(SIZE_SCALE[b.size]);
          mesh.userData = { ...b, _taskId: b.id };
          api.worldGroup.add(mesh);
          sigMap.set(b.id, taskSignature(b, ws.id));
        }
        prevBuiltRef.current = state.built;
        prevSigRef.current = sigMap;
        prevCitySigRef.current = `${state.built.length}|${state.built.map((b) => `${Math.round(b.x)},${Math.round(b.z)}`).join(";")}`;
        populateCityInfra(api, state.built);
      }
    }
    const canvas = canvasRef.current!;

    // input
    const drag = dragRef.current;
    const raycaster = new THREE.Raycaster();
    let lastHoverAt = 0;
    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      drag.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      drag.active = true; drag.lx = e.clientX; drag.ly = e.clientY;
      onHoverRef.current?.(null);
    };
    const onMove = (e: PointerEvent) => {
      if (!drag.active || !drag.pointers.has(e.pointerId)) {
        if (!drag.active && !placementRef.current.active && !humanRef.current.active && onHoverRef.current) {
          const now = performance.now();
          if (now - lastHoverAt < 45) return;
          lastHoverAt = now;
          const rect = canvas.getBoundingClientRect();
          const mouse = new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1,
          );
          raycaster.setFromCamera(mouse, api.camera);
          const hits = raycaster.intersectObjects(api.worldGroup.children, true);
          if (hits.length > 0) {
            let obj: THREE.Object3D | null = hits[0].object;
            while (obj && !obj.userData?._taskId && !obj.userData?.id) obj = obj.parent;
            if (obj?.userData?.id) {
              canvas.style.cursor = "pointer";
              onHoverRef.current({
                task: obj.userData as BuiltTask,
                x: e.clientX - rect.left,
                y: e.clientY - rect.top,
              });
              return;
            }
          }
          canvas.style.cursor = "";
          onHoverRef.current(null);
        }
        return;
      }
      const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly;
      drag.lx = e.clientX; drag.ly = e.clientY;
      if (humanRef.current.active) {
        humanRef.current.yaw -= dx * 0.0045;
        humanRef.current.pitch = clamp(humanRef.current.pitch - dy * 0.0038, -0.7, 0.95);
        applyHumanCam(api.camera, humanRef.current);
        return;
      }
      api.ctrls.theta -= dx * 0.005;
      api.ctrls.phi = clamp(api.ctrls.phi - dy * 0.0035, 0.18, Math.PI * 0.49);
      applyCam(api);
    };
    const endDrag = (e: PointerEvent) => {
      drag.pointers.delete(e.pointerId);
      if (drag.pointers.size === 0) drag.active = false;
      if (e.type === "pointerleave") {
        canvas.style.cursor = "";
        onHoverRef.current?.(null);
      }
    };
    const clickStart = { x: 0, y: 0 };
    const onClickDown = (e: PointerEvent) => { clickStart.x = e.clientX; clickStart.y = e.clientY; };
    const onClick = (e: PointerEvent) => {
      const dx = e.clientX - clickStart.x, dy = e.clientY - clickStart.y;
      if (Math.sqrt(dx * dx + dy * dy) > 6) return;
      const rect = canvas.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(mouse, api.camera);

      if (placementRef.current.active && placementRef.current.callback) {
        const hits = raycaster.intersectObjects(api.plotMarkersGroup.children, true);
        if (hits.length > 0) {
          let obj: THREE.Object3D | null = hits[0].object;
          while (obj && !obj.userData?.isPlot) obj = obj.parent;
          if (obj?.userData?.isPlot) {
            const cb = placementRef.current.callback;
            api.exitPlacementMode();
            cb(obj.userData.plotX, obj.userData.plotZ);
          }
        }
        return;
      }

      if (onSelectRef.current) {
        const hits = raycaster.intersectObjects(api.worldGroup.children, true);
        if (hits.length > 0) {
          let obj: THREE.Object3D | null = hits[0].object;
          while (obj && !obj.userData?._taskId && !obj.userData?.id) obj = obj.parent;
          if (obj?.userData?.id) {
            onSelectRef.current(obj.userData as BuiltTask);
          }
        }
      }
    };
    canvas.addEventListener("pointerdown", onClickDown);
    canvas.addEventListener("pointerup", onClick);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (humanRef.current.active) {
        const dir = e.deltaY < 0 ? 1 : -1;
        api.stepHuman(dir * 1.1, 0);
        return;
      }
      api.ctrls.dist = clamp(api.ctrls.dist * Math.exp(e.deltaY * 0.001), 14, 150);
      applyCam(api);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!humanRef.current.active) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      humanRef.current.keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      humanRef.current.keys.delete(e.code);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("pointerleave", endDrag);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    const onResize = () => {
      const wrap = canvas.parentElement;
      if (!wrap) return;
      const w = wrap.clientWidth, h = wrap.clientHeight;
      if (w < 2 || h < 2) return;
      api.renderer.setSize(w, h, false);
      api.camera.aspect = w / h;
      api.camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", onResize);
    const ro = typeof ResizeObserver !== "undefined" && canvas.parentElement
      ? new ResizeObserver(onResize)
      : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    // animation loop
    function loop() {
      const now = performance.now();
      const dt = Math.min(0.066, (now - lastRef.current) / 1000);
      lastRef.current = now;

      // particles
      for (const s of particleSysRef.current) {
        const arr = (s.obj.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
        s.t += dt;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i] += s.speeds[i] * (s.kind === "firefly" ? Math.sin(s.t * 1.4 + i) * 0.6 : 1);
          arr[i + 1] += s.speeds[i + 1] * (s.kind === "firefly" ? 0.3 : 1);
          arr[i + 2] += s.speeds[i + 2];
          if (s.kind === "firefly") arr[i + 1] += Math.sin(s.t * 1.2 + i) * 0.005;
          if (arr[i + 1] < 0.2 || arr[i + 1] > 26) { arr[i] = (Math.random() - 0.5) * 100; arr[i + 1] = 22 + Math.random() * 4; arr[i + 2] = (Math.random() - 0.5) * 100; }
          if (Math.abs(arr[i]) > 55 || Math.abs(arr[i + 2]) > 55) { arr[i] = (Math.random() - 0.5) * 100; arr[i + 2] = (Math.random() - 0.5) * 100; }
        }
        s.obj.geometry.attributes.position.needsUpdate = true;
      }

      // pulse plot markers
      if (placementRef.current.active) {
        const pulse = 0.18 + Math.sin(now * 0.003) * 0.14;
        const edgePulse = 0.65 + Math.sin(now * 0.004) * 0.3;
        const bobY = Math.sin(now * 0.002) * 0.15;
        for (const plotGrp of api.plotMarkersGroup.children) {
          const kids = (plotGrp as THREE.Group).children;
          for (const kid of kids) {
            if ((kid as THREE.Mesh).isMesh && kid.position.y < 0.1) {
              ((kid as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = pulse;
            }
            if ((kid as THREE.LineSegments).isLineSegments && kid.position.y < 0.05) {
              ((kid as THREE.LineSegments).material as THREE.LineBasicMaterial).opacity = edgePulse;
            }
          }
          const plus = kids.find((k: any) => k.isLineSegments && k.position.y > 0.05 && k.position.y < 0.5);
          if (plus) plus.position.y = 0.08 + bobY;
          const beacon = kids.find((k: any) => k.name === "plot-beacon");
          if (beacon) {
            beacon.position.y = 4.2 + Math.sin(now * 0.003 + (plotGrp as THREE.Group).position.x) * 0.4;
            const bScale = 0.8 + Math.sin(now * 0.004 + (plotGrp as THREE.Group).position.z) * 0.3;
            beacon.scale.setScalar(bScale);
            ((beacon as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(now * 0.005) * 0.25;
          }
        }
      }

      // Animate living city details (clouds, walking citizens, cruising cars)
      if (!reducedMotionRef.current) {
        if (cloudsRef.current) {
          for (const c of cloudsRef.current.children) {
            c.position.x += (c.userData.speed || 0.5) * dt * 0.45;
            if (c.position.x > 110) c.position.x = -110;
          }
        }

        const peds = api.cityGroup.getObjectByName("pedestrians");
        if (peds) {
          const t = now * 0.006;
          for (const ped of peds.children) {
            const w = ped.userData.walk;
            if (!w) continue;
            if (!w.vertical) {
              ped.position.x += w.dir * w.speed * dt;
              if (ped.position.x > w.max) { ped.position.x = w.max; w.dir = -1; ped.rotation.y = Math.PI; }
              else if (ped.position.x < w.min) { ped.position.x = w.min; w.dir = 1; ped.rotation.y = 0; }
            } else {
              ped.position.z += w.dir * w.speed * dt;
              if (ped.position.z > w.max) { ped.position.z = w.max; w.dir = -1; ped.rotation.y = Math.PI / 2; }
              else if (ped.position.z < w.min) { ped.position.z = w.min; w.dir = 1; ped.rotation.y = -Math.PI / 2; }
            }
            const swing = Math.sin(t * w.speed + w.phase) * 0.55;
            const rig = ped.userData.rig;
            if (rig) {
              rig.leftLeg.rotation.z = swing;
              rig.rightLeg.rotation.z = -swing;
              rig.leftArm.rotation.z = -swing * 0.7;
              rig.rightArm.rotation.z = swing * 0.7;
            }
          }
        }

        const cars = api.cityGroup.getObjectByName("ambient-cars");
        if (cars) {
          for (const car of cars.children) {
            const d = car.userData.drive;
            if (!d) continue;
            if (!d.vertical) {
              car.position.x += d.dir * d.speed * dt;
              if (car.position.x > d.max) car.position.x = d.min;
              else if (car.position.x < d.min) car.position.x = d.max;
            } else {
              car.position.z += d.dir * d.speed * dt;
              if (car.position.z > d.max) car.position.z = d.min;
              else if (car.position.z < d.min) car.position.z = d.max;
            }
          }
        }
      }

      // Human View movement or gentle orbit drift
      if (humanRef.current.active) {
        const h = humanRef.current;
        let fwd = 0, str = 0;
        if (h.keys.has("KeyW") || h.keys.has("ArrowUp")) fwd += 1;
        if (h.keys.has("KeyS") || h.keys.has("ArrowDown")) fwd -= 1;
        if (h.keys.has("KeyD") || h.keys.has("ArrowRight")) str += 1;
        if (h.keys.has("KeyA") || h.keys.has("ArrowLeft")) str -= 1;

        if (fwd !== 0 || str !== 0) {
          const len = Math.hypot(fwd, str);
          fwd /= len; str /= len;
          const speed = (h.keys.has("ShiftLeft") || h.keys.has("ShiftRight")) ? 10 : 5.2;
          const fx = Math.cos(h.yaw), fz = Math.sin(h.yaw);
          const rx = -fz, rz = fx;
          api.moveHuman((fx * fwd + rx * str) * speed * dt, (fz * fwd + rz * str) * speed * dt);
          h.bob += dt * (speed > 7 ? 12 : 8);
          h.pos.y = reducedMotionRef.current ? 1.65 : 1.65 + Math.sin(h.bob) * 0.045;
          applyHumanCam(api.camera, h);
        } else if (h.pos.y !== 1.65) {
          h.pos.y = 1.65;
          applyHumanCam(api.camera, h);
        }
      } else if (!drag.active && autoRotateRef.current) {
        api.ctrls.theta += dt * 0.012;
        applyCam(api);
      }

      api.renderer.render(api.scene, api.camera);
      animRef.current = requestAnimationFrame(loop);
    }
    animRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animRef.current);
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", endDrag);
      canvas.removeEventListener("pointercancel", endDrag);
      canvas.removeEventListener("pointerleave", endDrag);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("pointerdown", onClickDown);
      canvas.removeEventListener("pointerup", onClick);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      api.exitPlacementMode();
      api.renderer.dispose();
    };
  }, [initScene]);

  // sync built objects to scene
  const prevBuiltRef = useRef<BuiltTask[]>([]);
  const prevSigRef = useRef<Map<string, string>>(new Map());
  const prevActiveCityIdRef = useRef<string | null>(state.activeCityId);
  useEffect(() => {
    const api = apiRef.current;
    if (!api || !state.workspace) return;
    const ws = getWorkspace(state.workspace);
    if (!ws) return;

    const citySwitched = prevActiveCityIdRef.current !== state.activeCityId;
    prevActiveCityIdRef.current = state.activeCityId;

    const prevIds = new Set(prevBuiltRef.current.map((b) => b.id));
    const curIds = new Set(state.built.map((b) => b.id));

    const disposeGroup = (child: THREE.Object3D) => {
      api.worldGroup.remove(child);
      child.traverse((o: any) => {
        o.geometry?.dispose?.();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m: any) => m.dispose());
          else o.material.dispose?.();
        }
      });
    };

    // remove deleted or modified (so modified can be re-added cleanly)
    const rebuiltIds = new Set<string>();
    for (const b of state.built) {
      const oldSig = prevSigRef.current.get(b.id);
      const newSig = taskSignature(b, ws.id);
      if (oldSig && oldSig !== newSig) {
        rebuiltIds.add(b.id);
      }
    }

    for (const child of [...api.worldGroup.children]) {
      const id = child.userData?.id;
      if (id && (!curIds.has(id) || rebuiltIds.has(id))) {
        disposeGroup(child);
      }
    }

    // add new or modified
    const nextSig = new Map<string, string>();
    for (const b of state.built) {
      const sig = taskSignature(b, ws.id);
      nextSig.set(b.id, sig);
      if (!prevIds.has(b.id) || rebuiltIds.has(b.id)) {
        const mesh = buildMeshForTask(b, ws, labelsVisibleRef.current);
        const target = SIZE_SCALE[b.size];
        mesh.position.set(b.x, 0, b.z);
        mesh.scale.setScalar(target);
        mesh.userData = { ...b, _taskId: b.id };
        api.worldGroup.add(mesh);

        if (!citySwitched && prevBuiltRef.current.length > 0 && !rebuiltIds.has(b.id)) {
          // animate growth for newly built items
          mesh.scale.setScalar(target * 0.05);
          const t0 = performance.now();
          function grow() {
            const k = clamp((performance.now() - t0) / 700, 0, 1);
            mesh.scale.setScalar(target * 0.05 + (target - target * 0.05) * (1 - Math.pow(1 - k, 3)));
            if (k < 1) requestAnimationFrame(grow);
          }
          requestAnimationFrame(grow);
          panCameraTo(api, b.x, b.z, state.settings.reducedMotion);
        }
      }
    }
    if (citySwitched) {
      panCameraTo(api, 0, 0, state.settings.reducedMotion);
    }
    prevBuiltRef.current = state.built;
    prevSigRef.current = nextSig;
  }, [state.built, state.workspace, state.activeCityId, apiRef, state.settings.reducedMotion]);

  // sync season look
  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    const s = getSeason(state.taskCount);
    const ws = getWorkspace(state.workspace);

    if (state.settings.night) {
      api.scene.background = new THREE.Color(0x070b14);
      api.scene.fog = new THREE.FogExp2(0x0a1424, 0.0068);
      api.dirLight.intensity = 0.65;
      api.dirLight.color = new THREE.Color(0x9fbce8);
      api.hemiLight.intensity = 0.38;
      api.hemiLight.color = new THREE.Color(0x3a527a);
      if (skyUniformsRef.current) {
        skyUniformsRef.current.topColor.value.set(0x050914);
        skyUniformsRef.current.bottomColor.value.set(0x13223a);
      }
      if (cloudsRef.current) cloudsRef.current.visible = false;
    } else {
      api.scene.background = new THREE.Color(s.sky);
      api.scene.fog = new THREE.FogExp2(s.fog, 0.0048);
      api.dirLight.color = new THREE.Color(s.light);
      api.dirLight.intensity = 1.25;
      api.hemiLight.color = new THREE.Color(s.ambient);
      api.hemiLight.intensity = 0.72;
      if (skyUniformsRef.current) {
        skyUniformsRef.current.topColor.value.set(s.sky);
        skyUniformsRef.current.bottomColor.value.set(s.fog);
      }
      if (cloudsRef.current) cloudsRef.current.visible = true;
    }

    const groundColor = new THREE.Color(ws ? ws.ground : 0x6b8759).lerp(new THREE.Color(s.ground), 0.62);
    (api.groundMesh.material as THREE.MeshStandardMaterial).color.copy(groundColor);

    // particles
    for (const ps of particleSysRef.current) {
      api.particlesGroup.remove(ps.obj);
      ps.obj.geometry.dispose();
      (ps.obj.material as THREE.Material).dispose();
    }
    particleSysRef.current = [];

    const cfg = s.particle;
    const count = cfg.count;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 100;
      positions[i * 3 + 1] = Math.random() * 22 + 1;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 100;
      speeds[i * 3] = (Math.random() - 0.5) * 0.04;
      speeds[i * 3 + 1] = -0.02 - Math.random() * 0.07;
      speeds[i * 3 + 2] = (Math.random() - 0.5) * 0.04;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const size = cfg.kind === "firefly" ? 0.18 : cfg.kind === "snow" ? 0.16 : cfg.kind === "leaf" ? 0.22 : 0.14;
    const mat = new THREE.PointsMaterial({ color: cfg.color, size, transparent: true, opacity: 0.9, depthWrite: false });
    const points = new THREE.Points(geo, mat);
    api.particlesGroup.add(points);
    particleSysRef.current.push({ obj: points, speeds, kind: cfg.kind, t: 0 });
  }, [state.taskCount, state.workspace, state.settings.night, apiRef]);

  // sync city infrastructure (roads, props, plazas, citizens)
  const prevCitySigRef = useRef("");
  useEffect(() => {
    const api = apiRef.current;
    if (!api || !state.workspace) return;
    const sig = `${state.activeCityId}|${state.built.length}|${state.built.map((b) => `${Math.round(b.x)},${Math.round(b.z)}`).join(";")}`;
    if (sig === prevCitySigRef.current) return;
    prevCitySigRef.current = sig;

    while (api.cityGroup.children.length > 0) {
      const child = api.cityGroup.children[0];
      api.cityGroup.remove(child);
      child.traverse((o: any) => {
        o.geometry?.dispose?.();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m: any) => m.dispose());
          else o.material.dispose?.();
        }
      });
    }

    populateCityInfra(api, state.built);
  }, [state.built, state.workspace, state.activeCityId, apiRef]);

  return <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", touchAction: "none" }} />;
}
