import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useStore } from "../store";
import { getWorkspace } from "../utils";
import { SIZE_SCALE } from "../constants";
import { buildObjectMesh } from "../scene/builders";
import { buildCategoryMesh } from "../scene/cityBuilders";
import { buildPedestrian } from "../scene/skyAndTextures";
import type { BuildCategory, BuildingCustom, Size } from "../types";

interface Props {
  category: BuildCategory;
  size: Size;
  custom?: BuildingCustom;
  seed?: number;
  height?: number;
  workspaceId?: string;
}

export default function BuildingPreview3D({ category, size, custom, seed = 42, height = 240, workspaceId }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { state } = useStore();
  const groupRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    ctrls: { theta: number; phi: number; dist: number; targetY: number };
    drag: { active: boolean; lx: number; ly: number };
  } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const wrap = canvas.parentElement!;
    const w = Math.max(200, wrap.clientWidth);
    const h = Math.max(140, wrap.clientHeight || height);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);

    const hemi = new THREE.HemisphereLight(0xcbe2f0, 0x1b2432, 0.75);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xfff4d6, 1.25);
    dir.position.set(8, 14, 10);
    dir.castShadow = false;
    scene.add(dir);
    const rim = new THREE.DirectionalLight(0x7ee0b1, 0.35);
    rim.position.set(-8, 6, -8);
    scene.add(rim);

    // Pedestal base
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.4, 0.25, 32),
      new THREE.MeshStandardMaterial({ color: 0x1a2536, roughness: 0.75, metalness: 0.15 }),
    );
    base.position.y = -0.125;
    base.receiveShadow = false;
    scene.add(base);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.1, 4.25, 32),
      new THREE.MeshBasicMaterial({ color: 0x7ee0b1, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    // Human-scale citizen next to the building so proportions feel grounded
    const scalePerson = buildPedestrian(77);
    scalePerson.position.set(2.8, 0, 2.3);
    scalePerson.rotation.y = -Math.PI * 0.35;
    scene.add(scalePerson);

    const ctrls = { theta: Math.PI * 0.25, phi: Math.PI * 0.34, dist: 12, targetY: 2 };
    const drag = { active: false, lx: 0, ly: 0 };
    sceneRef.current = { scene, camera, renderer, ctrls, drag };

    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      drag.active = true;
      drag.lx = e.clientX;
      drag.ly = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!drag.active) return;
      ctrls.theta -= (e.clientX - drag.lx) * 0.01;
      ctrls.phi = Math.max(0.25, Math.min(Math.PI * 0.48, ctrls.phi - (e.clientY - drag.ly) * 0.008));
      drag.lx = e.clientX;
      drag.ly = e.clientY;
    };
    const onUp = () => { drag.active = false; };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    let raf = 0;
    let last = performance.now();
    let visible = true;
    let lastRender = 0;
    const tick = () => {
      const now = performance.now();
      if (!visible || document.hidden) {
        raf = 0;
        last = now;
        return;
      }
      if (now - lastRender < 32) {
        raf = requestAnimationFrame(tick);
        return;
      }
      lastRender = now;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!drag.active) ctrls.theta += dt * 0.45;
      camera.position.set(
        ctrls.dist * Math.sin(ctrls.phi) * Math.cos(ctrls.theta),
        ctrls.targetY + ctrls.dist * Math.cos(ctrls.phi),
        ctrls.dist * Math.sin(ctrls.phi) * Math.sin(ctrls.theta),
      );
      camera.lookAt(0, ctrls.targetY, 0);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (visible && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    raf = document.hidden ? 0 : requestAnimationFrame(tick);

    const onResize = () => {
      const nw = Math.max(200, wrap.clientWidth);
      const nh = Math.max(140, wrap.clientHeight || height);
      renderer.setSize(nw, nh, false);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", onResize);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    ro?.observe(wrap);
    const visibilityObserver = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(([entry]) => {
          visible = Boolean(entry?.isIntersecting);
          if (!visible) {
            cancelAnimationFrame(raf);
            raf = 0;
          } else if (!document.hidden && !raf) {
            last = performance.now();
            raf = requestAnimationFrame(tick);
          }
        }, { rootMargin: "100px" })
      : null;
    visibilityObserver?.observe(wrap);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      visibilityObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      renderer.dispose();
      sceneRef.current = null;
    };
  }, [height]);

  useEffect(() => {
    const ctx = sceneRef.current;
    const ws = getWorkspace(workspaceId ?? state.workspace);
    if (!ctx || !ws) return;

    if (groupRef.current) {
      ctx.scene.remove(groupRef.current);
      groupRef.current.traverse((o: any) => {
        o.geometry?.dispose?.();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m: any) => m.dispose());
          else o.material.dispose?.();
        }
      });
    }

    const mesh = category === "office"
      ? buildObjectMesh(ws, size, seed, custom)
      : buildCategoryMesh(category, size, seed, custom);
    mesh.scale.multiplyScalar(SIZE_SCALE[size]);
    ctx.scene.add(mesh);
    groupRef.current = mesh;

    const box3 = new THREE.Box3().setFromObject(mesh);
    const sz = new THREE.Vector3();
    const center = new THREE.Vector3();
    box3.getSize(sz);
    box3.getCenter(center);
    const maxDim = Math.max(sz.x, sz.y, sz.z, 2.5);
    ctx.ctrls.targetY = Math.max(0.8, center.y * 0.9);
    ctx.ctrls.dist = Math.max(7.5, maxDim * 2.15);
  }, [category, size, custom, seed, state.workspace, workspaceId]);

  return (
    <div className="preview3d-wrap" style={{ height }}>
      <canvas ref={canvasRef} />
      <span className="preview3d-hint">Drag to rotate</span>
    </div>
  );
}
