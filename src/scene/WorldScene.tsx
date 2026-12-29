import { useEffect, useRef, useCallback, useMemo } from "react";
import * as THREE from "three";
import { useStore } from "../store";
import { SIZE_SCALE } from "../constants";
import { getWorkspace, getSeason, clamp } from "../utils";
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
  getAvailableEpicPlotsForBuildings,
  hasBuildingCollision,
} from "./cityGrid";
import { buildRoads, buildStreetLights, buildBenches, buildCentralPlaza, buildPark, buildMonument, buildAmbientCars, buildPedestrians } from "./cityProps";
import { createSkyDome, createCloudsGroup, createGrassTexture, buildPedestrian } from "./skyAndTextures";
import { attachBuildingSignAndLabel } from "./buildingSign";
import { buildPlayerCar, type PlayerCarRig } from "./playerCar";
import { CarFx } from "./carEffects";
import type { BuiltTask, Size, Workspace } from "../types";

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

export interface PlacementOptions {
  excludeId?: string;
  size?: Size;
}

export interface CarControlInput {
  throttle: number;
  steer: number;
  brake: boolean;
  boost: boolean;
}

export interface CarTelemetry {
  speedKmh: number;
  gear: "P" | "D" | "R";
  camMode: "chase" | "hood";
  rpm?: number;
  gearNum?: number;
  drifting?: boolean;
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
  enterPlacementMode: (onPlace: (x: number, z: number) => void, opts?: PlacementOptions) => void;
  exitPlacementMode: () => void;
  setAutoRotate: (enabled: boolean) => void;
  resetCamera: (preset?: "iso" | "top" | "street" | "reset") => void;
  zoomCamera: (factor: number) => void;
  enterHumanView: (startX?: number, startZ?: number) => void;
  exitHumanView: () => void;
  stepHuman: (forward: number, strafe: number) => void;
  moveHuman: (dx: number, dz: number) => void;
  enterCarView: (startX?: number, startZ?: number, colorHex?: string) => void;
  focusCarOnBuilding: (x: number, z: number) => void;
  exitCarView: () => void;
  setCarControl: (ctrl: Partial<CarControlInput>) => void;
  setCarCameraMode: (mode: "chase" | "hood") => void;
  setCarColor: (hex: string) => void;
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

function applyHumanCam(
  camera: THREE.PerspectiveCamera,
  h: { pos: THREE.Vector3; yaw: number; pitch: number },
  mode: "hood" | "follow" | "chase" = "chase",
) {
  if (mode === "chase") {
    const fx = Math.cos(h.yaw);
    const fz = Math.sin(h.yaw);
    camera.position.set(h.pos.x - fx * 5.2, h.pos.y + 2.4, h.pos.z - fz * 5.2);
    camera.lookAt(h.pos.x + fx * 3.2, h.pos.y + 0.2, h.pos.z + fz * 3.2);
    return;
  }
  if (mode === "follow") {
    const fx = Math.cos(h.yaw);
    const fz = Math.sin(h.yaw);
    camera.position.set(h.pos.x - fx * 3.8, h.pos.y + 1.25, h.pos.z - fz * 3.8);
    camera.lookAt(h.pos.x + fx * 2.5, h.pos.y + 0.15, h.pos.z + fz * 2.5);
    return;
  }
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
  onCarTelemetry,
  visitBuilt,
  visitWorkspace,
}: {
  apiRef: React.MutableRefObject<SceneAPI | null>;
  onSelectBuilding?: (task: BuiltTask) => void;
  onHoverBuilding?: (info: { task: BuiltTask; x: number; y: number } | null) => void;
  onCarTelemetry?: (info: CarTelemetry) => void;
  visitBuilt?: BuiltTask[];
  visitWorkspace?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { state: storeState } = useStore();
  const state = useMemo(() => visitBuilt
    ? {
        ...storeState,
        workspace: visitWorkspace || storeState.workspace,
        activeCityId: "visited-city",
        built: visitBuilt,
        taskCount: visitBuilt.length,
      }
    : storeState, [storeState, visitBuilt, visitWorkspace]);
  const sceneReadyRef = useRef(false);
  const placementRef = useRef<{ active: boolean; callback: ((x: number, z: number) => void) | null }>({ active: false, callback: null });
  const autoRotateRef = useRef(true);
  const labelsVisibleRef = useRef(true);
  const nightRef = useRef(Boolean(state.settings.night));
  const humanRef = useRef({
    active: false,
    pos: new THREE.Vector3(0, 1.65, 12.5),
    yaw: -Math.PI / 2,
    pitch: 0.04,
    bob: 0,
    keys: new Set<string>(),
  });
  const humanModelRef = useRef<THREE.Group | null>(null);
  const carRef = useRef<{
    active: boolean;
    rig: PlayerCarRig | null;
    pos: THREE.Vector3;
    yaw: number;
    speed: number;
    steerAngle: number;
    camMode: "chase" | "hood";
    camPos: THREE.Vector3;
    camLook: THREE.Vector3;
    camOffsetYaw: number;
    camOffsetPitch: number;
    keys: Set<string>;
    touch: CarControlInput;
    lastTelemetryAt: number;
    vx: number;
    vz: number;
    rpm: number;
    shake: number;
    fx: CarFx | null;
    baseFov: number;
  }>({
    active: false,
    rig: null,
    pos: new THREE.Vector3(0, 0, 12.5),
    yaw: Math.PI,
    speed: 0,
    steerAngle: 0,
    camMode: "chase",
    camPos: new THREE.Vector3(0, 4, 21),
    camLook: new THREE.Vector3(0, 1, 10),
    camOffsetYaw: 0,
    camOffsetPitch: 0,
    keys: new Set<string>(),
    touch: { throttle: 0, steer: 0, brake: false, boost: false },
    lastTelemetryAt: 0,
    vx: 0,
    vz: 0,
    rpm: 0.15,
    shake: 0,
    fx: null,
    baseFov: 46,
  });
  const onSelectRef = useRef(onSelectBuilding);
  useEffect(() => {
    onSelectRef.current = onSelectBuilding;
  }, [onSelectBuilding]);
  const onHoverRef = useRef(onHoverBuilding);
  useEffect(() => {
    onHoverRef.current = onHoverBuilding;
  }, [onHoverBuilding]);
  const onCarTelemetryRef = useRef(onCarTelemetry);
  useEffect(() => {
    onCarTelemetryRef.current = onCarTelemetry;
  }, [onCarTelemetry]);
  useEffect(() => {
    nightRef.current = Boolean(state.settings.night);
    carRef.current.rig?.setNightLights(nightRef.current);
  }, [state.settings.night]);
  useEffect(() => {
    carRef.current.rig?.setAccent(state.settings.carAccent);
  }, [state.settings.carAccent]);
  useEffect(() => {
    carRef.current.rig?.setStyle(state.settings.carStyle);
  }, [state.settings.carStyle]);
  useEffect(() => {
    carRef.current.fx?.setMuted(!state.settings.carSound);
  }, [state.settings.carSound]);
  const humanProfileRef = useRef({
    height: state.settings.humanHeight,
    speed: state.settings.humanSpeed,
    camera: state.settings.humanCamera,
    outfit: state.settings.humanOutfit,
    skin: state.settings.humanSkin,
  });
  useEffect(() => {
    humanProfileRef.current = {
      height: state.settings.humanHeight,
      speed: state.settings.humanSpeed,
      camera: state.settings.humanCamera,
      outfit: state.settings.humanOutfit,
      skin: state.settings.humanSkin,
    };
  }, [
    state.settings.humanHeight,
    state.settings.humanSpeed,
    state.settings.humanCamera,
    state.settings.humanOutfit,
    state.settings.humanSkin,
  ]);
  useEffect(() => {
    if (humanModelRef.current) {
      humanModelRef.current.visible = state.settings.humanCamera !== "hood";
    }
  }, [state.settings.humanCamera]);
  const carProfileRef = useRef({
    size: state.settings.carSize,
    speed: state.settings.carSpeed,
  });
  useEffect(() => {
    carProfileRef.current = {
      size: state.settings.carSize,
      speed: state.settings.carSpeed,
    };
  }, [state.settings.carSize, state.settings.carSpeed]);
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
  const lastRenderRef = useRef(0);

  const initScene = useCallback(() => {
    const canvas = canvasRef.current!;
    const isSmallScreen = window.matchMedia("(max-width: 900px)").matches;
    const lowPowerDevice = (navigator.hardwareConcurrency || 8) <= 4;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSmallScreen,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio || 1,
        isSmallScreen ? 1 : lowPowerDevice ? 1 : 1.25,
      ),
    );
    const wrap = canvas.parentElement!;
    renderer.setSize(wrap.clientWidth, wrap.clientHeight, false);
    renderer.shadowMap.enabled = !isSmallScreen;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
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
    const worldGroup = new THREE.Group(); scene.add(worldGroup);
    const particlesGroup = new THREE.Group(); scene.add(particlesGroup);
    const cityGroup = new THREE.Group(); scene.add(cityGroup);
    const plotMarkersGroup = new THREE.Group(); scene.add(plotMarkersGroup);

    function showPlotMarkers(opts?: PlacementOptions) {
      while (plotMarkersGroup.children.length > 0) {
        const c = plotMarkersGroup.children[0];
        plotMarkersGroup.remove(c);
        c.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
      }
      const existing = worldGroup.children
        .filter((c) => !opts?.excludeId || c.userData?.id !== opts.excludeId)
        .map((c) => ({
          x: c.position.x,
          z: c.position.z,
          size: c.userData?.size as Size | undefined,
        }));
      const isEpic = opts?.size === "epic";
      const plots = isEpic
        ? getAvailableEpicPlotsForBuildings(existing, 12)
        : getAvailablePlotsForBuildings(existing, 20);
      const padSize = isEpic ? 15 : 8;
      const edgeSize = isEpic ? 15.6 : 8.4;
      const innerSize = isEpic ? 12 : 6;
      const cornerOff = isEpic ? 7.2 : 3.8;
      const markerColor = isEpic ? 0xf5c674 : 0x7ee0b1;

      for (const p of plots) {
        const plotGroup = new THREE.Group();
        plotGroup.position.set(p.x, 0.06, p.z);
        plotGroup.userData = { isPlot: true, plotX: p.x, plotZ: p.z };

        const geo = new THREE.PlaneGeometry(padSize, padSize);
        const mat = new THREE.MeshBasicMaterial({
          color: markerColor, transparent: true, opacity: 0.22,
          side: THREE.DoubleSide, depthWrite: false,
        });
        const plane = new THREE.Mesh(geo, mat);
        plane.rotation.x = -Math.PI / 2;
        plotGroup.add(plane);

        const edgeGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(edgeSize, edgeSize));
        const edgeMat = new THREE.LineBasicMaterial({ color: markerColor, transparent: true, opacity: 0.9, linewidth: 2 });
        const edges = new THREE.LineSegments(edgeGeo, edgeMat);
        edges.rotation.x = -Math.PI / 2;
        edges.position.y = 0.02;
        plotGroup.add(edges);

        const dashes = new THREE.EdgesGeometry(new THREE.PlaneGeometry(innerSize, innerSize));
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
        const plusMat = new THREE.LineBasicMaterial({ color: markerColor, transparent: true, opacity: 0.7 });
        const plus = new THREE.LineSegments(plusGeo, plusMat);
        plus.position.y = 0.08;
        plotGroup.add(plus);

        const pillarGeo = new THREE.CylinderGeometry(0.12, 0.12, 4, 6);
        const pillarMat = new THREE.MeshBasicMaterial({ color: markerColor, transparent: true, opacity: 0.25 });
        const corners = [[-cornerOff, -cornerOff], [cornerOff, -cornerOff], [-cornerOff, cornerOff], [cornerOff, cornerOff]];
        for (const [cx, cz] of corners) {
          const pillar = new THREE.Mesh(pillarGeo, pillarMat);
          pillar.position.set(cx, 2, cz);
          plotGroup.add(pillar);
        }

        const beaconGeo = new THREE.SphereGeometry(0.35, 8, 8);
        const beaconMat = new THREE.MeshBasicMaterial({ color: markerColor, transparent: true, opacity: 0.6 });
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

    const enterPlacementMode = (onPlace: (x: number, z: number) => void, opts?: PlacementOptions) => {
      placementRef.current = { active: true, callback: onPlace };
      const api = apiRef.current;
      if (api) {
        showPlotMarkers(opts);
        const prevDist = ctrls.dist;
        const prevPhi = ctrls.phi;
        const targetDist = Math.max(prevDist, opts?.size === "epic" ? 60 : 48);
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

    const resetCamera = (preset: "iso" | "top" | "street" | "reset" = "reset") => {
      if (preset === "top") {
        ctrls.theta = Math.PI * 0.25;
        ctrls.phi = 0.22;
        ctrls.dist = 68;
        ctrls.target.set(0, 0, 0);
      } else if (preset === "street") {
        ctrls.theta = Math.PI * 0.25;
        ctrls.phi = Math.PI * 0.44;
        ctrls.dist = 28;
        ctrls.target.set(0, 1.8, 0);
      } else {
        ctrls.theta = Math.PI * 0.25;
        ctrls.phi = Math.PI * 0.32;
        ctrls.dist = 48;
        ctrls.target.set(0, 1.2, 0);
      }
      applyCam(apiRef.current!);
    };

    const zoomCamera = (factor: number) => {
      ctrls.dist = clamp(ctrls.dist * factor, 14, 150);
      applyCam(apiRef.current!);
    };

    const _collisionBox = new THREE.Box3();
    const _playerMin = new THREE.Vector3();
    const _playerMax = new THREE.Vector3();
    const PLAYER_RADIUS = 0.45;

    const checkCollision = (nx: number, nz: number, radius = PLAYER_RADIUS): boolean => {
      _playerMin.set(nx - radius, 0, nz - radius);
      _playerMax.set(nx + radius, 1.8, nz + radius);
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

    const disposeCarRig = () => {
      const c = carRef.current;
      if (c.fx) {
        c.fx.dispose();
        c.fx = null;
      }
      if (c.rig) {
        scene.remove(c.rig.root);
        c.rig.root.traverse((o: any) => {
          o.geometry?.dispose?.();
          if (o.material) {
            if (Array.isArray(o.material)) o.material.forEach((m: any) => m.dispose());
            else o.material.dispose?.();
          }
        });
        c.rig = null;
      }
    };

    const findClearCarSpawn = (sx: number, sz: number): { x: number; z: number } => {
      const offsets: Array<[number, number]> = [
        [0, 0], [0, 8], [0, -8], [8, 0], [-8, 0],
        [12, 12], [-12, 12], [12, -12], [-12, -12],
        [0, 18], [18, 0], [-18, 0], [0, -18],
      ];
      for (const [ox, oz] of offsets) {
        const tx = clamp(sx + ox, -100, 100);
        const tz = clamp(sz + oz, -100, 100);
        if (!checkCollision(tx, tz, 1.45)) return { x: tx, z: tz };
      }
      return { x: 0, z: 14 };
    };

    const enterCarView = (startX?: number, startZ?: number, colorHex?: string) => {
      if (humanRef.current.active) {
        humanRef.current.active = false;
        humanRef.current.keys.clear();
      }
      disposeCarRig();
      const c = carRef.current;
      const rig = buildPlayerCar(colorHex || "#009e5c");
      rig.setAccent(state.settings.carAccent);
      rig.setStyle(state.settings.carStyle);
      const sizeScale = carProfileRef.current.size === "compact"
        ? 0.82
        : carProfileRef.current.size === "large"
          ? 1.18
          : 1;
      rig.root.scale.setScalar(sizeScale);
      rig.setNightLights(nightRef.current);
      const spawn = findClearCarSpawn(startX ?? 0, startZ ?? 14);
      c.rig = rig;
      c.active = true;
      c.pos.set(spawn.x, 0, spawn.z);
      c.yaw = Math.PI;
      c.speed = 0;
      c.steerAngle = 0;
      c.camMode = "chase";
      c.camOffsetYaw = 0;
      c.camOffsetPitch = 0;
      c.keys.clear();
      c.touch = { throttle: 0, steer: 0, brake: false, boost: false };
      c.vx = 0;
      c.vz = 0;
      c.rpm = 0.15;
      c.shake = 0;
      c.baseFov = 46;
      c.fx = new CarFx(scene);
      c.fx.setMuted(!state.settings.carSound);

      rig.root.position.copy(c.pos);
      rig.root.rotation.y = c.yaw;
      scene.add(rig.root);

      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      c.camPos.set(c.pos.x - fx * 9, 4.1, c.pos.z - fz * 9);
      c.camLook.set(c.pos.x + fx * 4, 1.3, c.pos.z + fz * 4);
      camera.position.copy(c.camPos);
      camera.lookAt(c.camLook);
      onCarTelemetryRef.current?.({ speedKmh: 0, gear: "P", camMode: "chase" });
    };

    const focusCarOnBuilding = (x: number, z: number) => {
      const c = carRef.current;
      if (!c.active || !c.rig) return;
      const spawn = findClearCarSpawn(x + 9, z + 9);
      c.pos.set(spawn.x, 0, spawn.z);
      c.yaw = Math.atan2(x - spawn.x, z - spawn.z);
      c.speed = 0;
      c.vx = 0;
      c.vz = 0;
      c.steerAngle = 0;
      c.rig.root.position.copy(c.pos);
      c.rig.root.rotation.y = c.yaw;
      c.camPos.set(spawn.x - Math.sin(c.yaw) * 9, 4.1, spawn.z - Math.cos(c.yaw) * 9);
      c.camLook.set(x, 1.3, z);
      apiRef.current!.camera.position.copy(c.camPos);
      apiRef.current!.camera.lookAt(c.camLook);
    };

    const exitCarView = () => {
      const c = carRef.current;
      if (!c.active) return;
      c.active = false;
      c.keys.clear();
      c.touch = { throttle: 0, steer: 0, brake: false, boost: false };
      c.speed = 0;
      c.vx = 0;
      c.vz = 0;
      c.rpm = 0.15;
      c.shake = 0;
      disposeCarRig();
      ctrls.target.set(clamp(c.pos.x, -40, 40), 1.2, clamp(c.pos.z, -40, 40));
      ctrls.phi = Math.PI * 0.32;
      ctrls.dist = 38;
      if (apiRef.current) applyCam(apiRef.current);
    };

    const setCarControl = (ctrl: Partial<CarControlInput>) => {
      carRef.current.touch = { ...carRef.current.touch, ...ctrl };
    };

    const setCarCameraMode = (mode: "chase" | "hood") => {
      carRef.current.camMode = mode;
      carRef.current.camOffsetYaw = 0;
      carRef.current.camOffsetPitch = 0;
      onCarTelemetryRef.current?.({
        speedKmh: Math.round(Math.abs(carRef.current.speed) * 3.6),
        gear: Math.abs(carRef.current.speed) < 0.3 ? "P" : carRef.current.speed > 0 ? "D" : "R",
        camMode: mode,
      });
    };

    const setCarColor = (hex: string) => {
      carRef.current.rig?.setColor(hex);
    };

    const enterHumanView = (startX?: number, startZ?: number) => {
      if (carRef.current.active) exitCarView();
      const h = humanRef.current;
      h.active = true;
      const height = humanProfileRef.current.height === "short"
        ? 1.48
        : humanProfileRef.current.height === "tall"
          ? 1.82
          : 1.65;
      h.pos.set(startX ?? 0, height, startZ ?? 12.5);
      h.yaw = -Math.PI / 2;
      h.pitch = 0.05;
      h.bob = 0;
      h.keys.clear();
      if (humanModelRef.current) {
        scene.remove(humanModelRef.current);
        humanModelRef.current.traverse((object) => {
          const mesh = object as THREE.Mesh;
          mesh.geometry?.dispose?.();
          if (Array.isArray(mesh.material)) mesh.material.forEach((material) => material.dispose());
          else mesh.material?.dispose?.();
        });
      }
      const outfitHex: Record<string, string> = {
        green: "#10b981",
        blue: "#3b82f6",
        amber: "#f59e0b",
        violet: "#8b5cf6",
      };
      const skinHex: Record<string, string> = {
        fair: "#f1d2b6",
        tan: "#c9956d",
        brown: "#8d5b45",
        deep: "#553426",
      };
      const model = buildPedestrian(77, {
        outfit: outfitHex[humanProfileRef.current.outfit] || outfitHex.green,
        skin: skinHex[humanProfileRef.current.skin] || skinHex.tan,
      });
      const modelScale = humanProfileRef.current.height === "short"
        ? 0.88
        : humanProfileRef.current.height === "tall"
          ? 1.12
          : 1;
      model.scale.setScalar(modelScale);
      model.position.set(h.pos.x, 0, h.pos.z);
      model.rotation.y = h.yaw + Math.PI / 2;
      model.visible = humanProfileRef.current.camera !== "hood";
      scene.add(model);
      humanModelRef.current = model;
      applyHumanCam(camera, h, humanProfileRef.current.camera);
    };

    const exitHumanView = () => {
      const h = humanRef.current;
      if (!h.active) return;
      h.active = false;
      h.keys.clear();
      if (humanModelRef.current) {
        scene.remove(humanModelRef.current);
        humanModelRef.current.traverse((object) => {
          const mesh = object as THREE.Mesh;
          mesh.geometry?.dispose?.();
          if (Array.isArray(mesh.material)) mesh.material.forEach((material) => material.dispose());
          else mesh.material?.dispose?.();
        });
        humanModelRef.current = null;
      }
      ctrls.target.set(clamp(h.pos.x, -40, 40), 1.2, clamp(h.pos.z - 6, -40, 40));
      ctrls.phi = Math.PI * 0.32;
      ctrls.dist = 36;
      if (apiRef.current) applyCam(apiRef.current);
    };

    const stepHuman = (forward: number, strafe: number) => {
      const h = humanRef.current;
      if (!h.active) return;
      const fx = Math.cos(h.yaw), fz = Math.sin(h.yaw);
      const rx = -fz, rz = fx;
      moveHuman((fx * forward + rx * strafe) * 1.8, (fz * forward + rz * strafe) * 1.8);
      applyHumanCam(camera, h, humanProfileRef.current.camera);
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

    const api: SceneAPI = { worldGroup, scene, camera, renderer, ctrls, groundMesh, dirLight, hemiLight, particlesGroup, cityGroup, plotMarkersGroup, enterPlacementMode, exitPlacementMode, setAutoRotate, resetCamera, zoomCamera, enterHumanView, exitHumanView, stepHuman, moveHuman, enterCarView, focusCarOnBuilding, exitCarView, setCarControl, setCarCameraMode, setCarColor, setLabelsVisible, getHumanPos, placeAtNearest };
    apiRef.current = api;

    applyCam(api);
    return api;
  }, [apiRef]);

  useEffect(() => {
    const api = initScene();
    sceneReadyRef.current = true;
    let initialBuildFrame = 0;

    if (state.workspace) {
      const ws = getWorkspace(state.workspace);
      if (ws) {
        const sigMap = new Map<string, string>();
        let buildIndex = 0;
        const addBuildingChunk = () => {
          const chunkEnd = Math.min(buildIndex + 6, state.built.length);
          for (; buildIndex < chunkEnd; buildIndex += 1) {
            const b = state.built[buildIndex];
            const mesh = buildMeshForTask(b, ws, labelsVisibleRef.current);
            mesh.position.set(b.x, 0, b.z);
            mesh.scale.setScalar(SIZE_SCALE[b.size]);
            mesh.userData = { ...b, _taskId: b.id };
            api.worldGroup.add(mesh);
            sigMap.set(b.id, taskSignature(b, ws.id));
          }
          if (buildIndex < state.built.length) {
            initialBuildFrame = requestAnimationFrame(addBuildingChunk);
          } else {
            api.renderer.shadowMap.needsUpdate = true;
          }
        };
        addBuildingChunk();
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
        if (!drag.active && !placementRef.current.active && !humanRef.current.active && !carRef.current.active && onHoverRef.current) {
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
        applyHumanCam(api.camera, humanRef.current, humanProfileRef.current.camera);
        return;
      }
      if (carRef.current.active) {
        carRef.current.camOffsetYaw = clamp(carRef.current.camOffsetYaw - dx * 0.005, -2.2, 2.2);
        carRef.current.camOffsetPitch = clamp(carRef.current.camOffsetPitch + dy * 0.003, -0.25, 0.55);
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
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (carRef.current.active) {
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
          e.preventDefault();
        }
        if (e.code === "KeyC" && !e.repeat) {
          const nextMode = carRef.current.camMode === "chase" ? "hood" : "chase";
          api.setCarCameraMode(nextMode);
          return;
        }
        carRef.current.keys.add(e.code);
        return;
      }
      if (!humanRef.current.active) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      humanRef.current.keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      humanRef.current.keys.delete(e.code);
      carRef.current.keys.delete(e.code);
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
      if (document.hidden) {
        animRef.current = 0;
        lastRef.current = now;
        return;
      }
      if (now - lastRenderRef.current < 32) {
        animRef.current = requestAnimationFrame(loop);
        return;
      }
      lastRenderRef.current = now;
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

      // Car View driving physics, Human View walking, or gentle orbit drift
      if (carRef.current.active && carRef.current.rig) {
        const c = carRef.current;
        const rig = c.rig!;
        const speedProfile = carProfileRef.current.speed;
        const profileMax = speedProfile === "cruise" ? 24 : speedProfile === "turbo" ? 48 : 36;
        const profileAccel = speedProfile === "cruise" ? 17 : speedProfile === "turbo" ? 28 : 22;
        const sizeRadius = carProfileRef.current.size === "compact" ? 0.95 : carProfileRef.current.size === "large" ? 1.35 : 1.15;
        const k = c.keys;
        const kbThrottle = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
        const kbSteer = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
        const throttle = clamp(kbThrottle + c.touch.throttle, -1, 1);
        const steerInput = clamp(kbSteer + c.touch.steer, -1, 1);
        const handbrake = k.has("Space") || c.touch.brake;
        const boost = k.has("ShiftLeft") || k.has("ShiftRight") || c.touch.boost;

        // --- 1) Steering + yaw (bicycle model) using forward speed from the current heading
        let sinY = Math.sin(c.yaw);
        let cosY = Math.cos(c.yaw);
        let fwdV = c.vx * sinY + c.vz * cosY;
        const steerMax = 0.58 / (1 + Math.abs(fwdV) / 11);
        // Positive steering is right, negative steering is left. Steering
        // yaw also reverses naturally with negative forward velocity.
        const targetSteer = steerInput * steerMax;
        c.steerAngle += (targetSteer - c.steerAngle) * Math.min(1, dt * 9);
        let yawRate = (fwdV * Math.tan(c.steerAngle)) / 2.3;
        if (handbrake && Math.abs(fwdV) > 5) yawRate *= 1.8;
        yawRate = clamp(yawRate, -2.7, 2.7);
        c.yaw += yawRate * dt;

        // --- 2) Re-project the (unchanged) world velocity into the new heading: this is what makes the car drift
        sinY = Math.sin(c.yaw);
        cosY = Math.cos(c.yaw);
        fwdV = c.vx * sinY + c.vz * cosY;
        let latV = c.vx * cosY - c.vz * sinY;

        // --- 3) Engine, brakes, drag and tire grip
        const maxFwd = boost ? profileMax * 1.12 : profileMax;
        const maxRev = -9;
        const accel = boost ? profileAccel * 1.35 : profileAccel;
        if (handbrake) {
          fwdV *= Math.exp(-dt * 1.5);
        } else if (throttle > 0.05) {
          if (fwdV < -0.5) {
            fwdV += 36 * dt;
          } else {
            const room = Math.max(0, 1 - fwdV / maxFwd);
            fwdV = Math.min(maxFwd, fwdV + accel * (0.22 + 0.78 * room) * throttle * dt);
          }
        } else if (throttle < -0.05) {
          if (fwdV > 0.8) fwdV = Math.max(0, fwdV + 38 * throttle * dt);
          else fwdV = Math.max(maxRev, fwdV + 12 * throttle * dt);
        } else {
          fwdV *= Math.exp(-dt * 0.32);
          const roll = 1.5 * dt;
          fwdV = Math.abs(fwdV) <= roll ? 0 : fwdV - Math.sign(fwdV) * roll;
        }
        const slideGrip = handbrake ? 1.0 : (boost ? 6.2 : 8.6) - Math.min(3.6, Math.abs(fwdV) / 9);
        latV *= Math.exp(-slideGrip * dt);

        c.vx = sinY * fwdV + cosY * latV;
        c.vz = cosY * fwdV - sinY * latV;

        // --- 4) Move with building collision (slide along walls, bounce on head-on hits)
        const carHits = (tx: number, tz: number) => {
          const minX = tx - sizeRadius, maxX = tx + sizeRadius;
          const minZ = tz - sizeRadius, maxZ = tz + sizeRadius;
          const box = new THREE.Box3();
          for (const child of api.worldGroup.children) {
            if (!child.visible) continue;
            box.setFromObject(child);
            if (box.isEmpty()) continue;
            if (maxX > box.min.x && minX < box.max.x && maxZ > box.min.z && minZ < box.max.z) {
              return true;
            }
          }
          return false;
        };
        const nextX = clamp(c.pos.x + c.vx * dt, -118, 118);
        const nextZ = clamp(c.pos.z + c.vz * dt, -118, 118);
        let impact = 0;
        if (!carHits(nextX, nextZ)) {
          c.pos.x = nextX;
          c.pos.z = nextZ;
        } else if (!carHits(nextX, c.pos.z)) {
          c.pos.x = nextX;
          impact = Math.abs(c.vz);
          c.vz *= -0.2;
          c.vx *= 0.92;
        } else if (!carHits(c.pos.x, nextZ)) {
          c.pos.z = nextZ;
          impact = Math.abs(c.vx);
          c.vx *= -0.2;
          c.vz *= 0.92;
        } else {
          impact = Math.hypot(c.vx, c.vz);
          c.vx *= -0.3;
          c.vz *= -0.3;
        }
        if (impact > 3.5) {
          c.shake = Math.min(1, Math.max(c.shake, impact / 20));
          c.fx?.thump(Math.min(1, impact / 18));
        }

        const realFwd = c.vx * sinY + c.vz * cosY;
        const realLat = c.vx * cosY - c.vz * sinY;
        c.speed = realFwd;
        const speedAbs = Math.abs(realFwd);
        const speedNorm = Math.min(1, speedAbs / 40);

        // --- 5) Gearbox / RPM
        const gear = clamp(Math.floor(speedAbs / 7) + 1, 1, 6);
        const gearFrac = clamp((speedAbs - (gear - 1) * 7) / 7, 0, 1);
        const rpmTarget = clamp(0.16 + gearFrac * 0.72 + Math.max(0, throttle) * 0.1, 0.12, 1);
        c.rpm += (rpmTarget - c.rpm) * Math.min(1, dt * 9);

        // --- 6) Slip (drifting) & tire smoke
        let slip = clamp((Math.abs(realLat) - 2.2) / 6, 0, 1);
        if (handbrake && speedAbs > 5) slip = Math.max(slip, 0.75);
        const launchSmoke = throttle > 0.9 && realFwd > 0.5 && realFwd < 6 ? 0.45 : 0;
        const velAngle = Math.hypot(c.vx, c.vz) > 0.5 ? Math.atan2(c.vx, c.vz) : c.yaw;
        c.fx?.update(dt, {
          posX: c.pos.x,
          posZ: c.pos.z,
          yaw: c.yaw,
          velAngle,
          speed: speedAbs,
          rpm: c.rpm,
          throttle: Math.max(0, throttle),
          slip,
          smoke: launchSmoke,
        });

        // --- 7) Car mesh pose: heading, wheel steer/spin, body roll & pitch, idle engine shake
        rig.root.position.set(c.pos.x, 0, c.pos.z);
        rig.root.rotation.y = c.yaw;
        rig.frontLeftPivot.rotation.y = c.steerAngle;
        rig.frontRightPivot.rotation.y = c.steerAngle;
        const wheelSpin = (realFwd * dt) / 0.37;
        for (const w of rig.wheels) w.rotation.x += wheelSpin;

        const isBraking = handbrake || (throttle < -0.1 && realFwd > 0.5) || realFwd < -0.2;
        rig.setBraking(isBraking);

        const targetRoll = -steerInput * Math.min(1, speedAbs / 14) * 0.06 + realLat * 0.008;
        const targetPitch = throttle > 0.1 && !isBraking ? -0.03 : isBraking ? 0.045 : 0;
        rig.bodyGroup.rotation.z += (targetRoll - rig.bodyGroup.rotation.z) * Math.min(1, dt * 8);
        rig.bodyGroup.rotation.x += (targetPitch - rig.bodyGroup.rotation.x) * Math.min(1, dt * 8);
        rig.bodyGroup.position.y = Math.sin(now * 0.048) * 0.004 * (1 - speedNorm) + Math.sin(now * 0.02) * 0.003 * speedNorm;

        if (!drag.active && speedAbs > 1.5) {
          c.camOffsetYaw *= Math.exp(-dt * 2.4);
          c.camOffsetPitch *= Math.exp(-dt * 2.4);
        }

        // --- 8) Cameras: speed-based FOV, drift-aware chase cam, collision shake
        const fxDir = Math.sin(c.yaw);
        const fzDir = Math.cos(c.yaw);
        if (c.camMode === "hood") {
          api.camera.position.set(c.pos.x + fxDir * 0.35, 1.2, c.pos.z + fzDir * 0.35);
          api.camera.lookAt(c.pos.x + fxDir * 18, 1.1 + rig.bodyGroup.rotation.x * -4, c.pos.z + fzDir * 18);
        } else {
          const camYaw = c.yaw + c.camOffsetYaw;
          const cfx = Math.sin(camYaw);
          const cfz = Math.cos(camYaw);
          const dynamicDist = 8.2 + speedNorm * 3.2;
          const desiredCam = new THREE.Vector3(
            c.pos.x - cfx * dynamicDist,
            3.7 + c.camOffsetPitch * 4.5 + speedNorm * 0.5,
            c.pos.z - cfz * dynamicDist,
          );
          const desiredLook = new THREE.Vector3(c.pos.x + fxDir * 5 + Math.sin(velAngle) * 1.5 * slip, 1.3, c.pos.z + fzDir * 5 + Math.cos(velAngle) * 1.5 * slip);
          const lerpAmt = reducedMotionRef.current ? 1 : Math.min(1, dt * 7.5);
          c.camPos.lerp(desiredCam, lerpAmt);
          c.camLook.lerp(desiredLook, lerpAmt);
          api.camera.position.copy(c.camPos);
          api.camera.lookAt(c.camLook);
        }

        if (!reducedMotionRef.current) {
          if (c.shake > 0.01) {
            api.camera.position.x += (Math.random() - 0.5) * c.shake * 0.5;
            api.camera.position.y += (Math.random() - 0.5) * c.shake * 0.4;
            api.camera.position.z += (Math.random() - 0.5) * c.shake * 0.5;
            c.shake *= Math.exp(-dt * 5.5);
          }
          const targetFov = c.baseFov + speedNorm * 15 + (boost && speedAbs > 22 ? 4 : 0);
          if (Math.abs(api.camera.fov - targetFov) > 0.05) {
            api.camera.fov += (targetFov - api.camera.fov) * Math.min(1, dt * 4);
            api.camera.updateProjectionMatrix();
          }
        } else {
          c.shake = 0;
        }

        if (now - c.lastTelemetryAt > 85) {
          c.lastTelemetryAt = now;
          onCarTelemetryRef.current?.({
            speedKmh: Math.round(speedAbs * 3.6),
            gear: speedAbs < 0.35 ? "P" : realFwd > 0 ? "D" : "R",
            camMode: c.camMode,
            rpm: c.rpm,
            gearNum: realFwd > 0.35 ? gear : 0,
            drifting: slip > 0.3,
          });
        }
      } else if (humanRef.current.active) {
        const h = humanRef.current;
        if (humanModelRef.current) {
          humanModelRef.current.visible = humanProfileRef.current.camera !== "hood";
          humanModelRef.current.position.set(h.pos.x, 0, h.pos.z);
          humanModelRef.current.rotation.y = h.yaw + Math.PI / 2;
          const rig = humanModelRef.current.userData.rig as
            | { leftLeg: THREE.Group; rightLeg: THREE.Group; leftArm: THREE.Group; rightArm: THREE.Group }
            | undefined;
          if (rig) {
            const moving = h.keys.size > 0;
            const swing = moving
              ? Math.sin(h.bob) * 0.55
              : 0;
            rig.leftLeg.rotation.z = swing;
            rig.rightLeg.rotation.z = -swing;
            rig.leftArm.rotation.z = -swing * 0.7;
            rig.rightArm.rotation.z = swing * 0.7;
          }
        }
        const baseHumanHeight = humanProfileRef.current.height === "short"
          ? 1.48
          : humanProfileRef.current.height === "tall"
            ? 1.82
            : 1.65;
        let fwd = 0, str = 0;
        if (h.keys.has("KeyW") || h.keys.has("ArrowUp")) fwd += 1;
        if (h.keys.has("KeyS") || h.keys.has("ArrowDown")) fwd -= 1;
        if (h.keys.has("KeyD") || h.keys.has("ArrowRight")) str += 1;
        if (h.keys.has("KeyA") || h.keys.has("ArrowLeft")) str -= 1;

        if (fwd !== 0 || str !== 0) {
          const len = Math.hypot(fwd, str);
          fwd /= len; str /= len;
          const baseSpeed = humanProfileRef.current.speed === "walk"
            ? 3.8
            : humanProfileRef.current.speed === "run"
              ? 8.2
              : 5.2;
          const speed = (h.keys.has("ShiftLeft") || h.keys.has("ShiftRight")) ? baseSpeed * 1.7 : baseSpeed;
          const fx = Math.cos(h.yaw), fz = Math.sin(h.yaw);
          const rx = -fz, rz = fx;
          api.moveHuman((fx * fwd + rx * str) * speed * dt, (fz * fwd + rz * str) * speed * dt);
          h.bob += dt * (speed > 7 ? 12 : 8);
          h.pos.y = reducedMotionRef.current ? baseHumanHeight : baseHumanHeight + Math.sin(h.bob) * 0.045;
          applyHumanCam(api.camera, h, humanProfileRef.current.camera);
        } else if (h.pos.y !== baseHumanHeight) {
          h.pos.y = baseHumanHeight;
          applyHumanCam(api.camera, h, humanProfileRef.current.camera);
        }
      } else if (!drag.active && autoRotateRef.current) {
        api.ctrls.theta += dt * 0.012;
        applyCam(api);
      }

      api.renderer.render(api.scene, api.camera);
      animRef.current = requestAnimationFrame(loop);
    }
    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(animRef.current);
        animRef.current = 0;
        return;
      }
      lastRef.current = performance.now();
      lastRenderRef.current = 0;
      if (!animRef.current) animRef.current = requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    if (!document.hidden) animRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animRef.current);
      if (initialBuildFrame) cancelAnimationFrame(initialBuildFrame);
      document.removeEventListener("visibilitychange", onVisibilityChange);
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
      api.exitCarView();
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
