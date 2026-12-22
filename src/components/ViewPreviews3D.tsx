import { useEffect, useRef } from "react";
import * as THREE from "three";
import { buildPlayerCar } from "../scene/playerCar";
import { buildPedestrian } from "../scene/skyAndTextures";

interface PreviewProps {
  height?: number;
}

function usePreviewScene(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  buildModel: (scene: THREE.Scene) => THREE.Object3D,
  height: number,
) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const wrap = canvas.parentElement;
    if (!wrap) return;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
    renderer.shadowMap.enabled = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x263238, 1.8));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(5, 8, 7);
    key.castShadow = false;
    scene.add(key);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(2.5, 2.8, 0.18, 32),
      new THREE.MeshStandardMaterial({ color: 0x243244, roughness: 0.75, metalness: 0.12 }),
    );
    pedestal.position.y = -0.12;
    pedestal.receiveShadow = false;
    scene.add(pedestal);

    const model = buildModel(scene);
    scene.add(model);

    let theta = Math.PI * 0.18;
    let phi = Math.PI * 0.34;
    let dist = 8;
    let drag = false;
    let lx = 0;
    let ly = 0;

    const resize = () => {
      const w = Math.max(180, wrap.clientWidth);
      const h = Math.max(170, wrap.clientHeight || height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    const visibilityObserver = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { rootMargin: "100px" })
      : null;
    visibilityObserver?.observe(wrap);

    const down = (event: PointerEvent) => {
      drag = true;
      lx = event.clientX;
      ly = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!drag) return;
      theta -= (event.clientX - lx) * 0.009;
      phi = Math.max(0.22, Math.min(Math.PI * 0.48, phi - (event.clientY - ly) * 0.006));
      lx = event.clientX;
      ly = event.clientY;
    };
    const up = () => { drag = false; };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);

    let raf = 0;
    let visible = true;
    let lastRender = 0;
    const tick = () => {
      const now = performance.now();
      if (!visible || document.hidden || now - lastRender < 32) {
        raf = requestAnimationFrame(tick);
        return;
      }
      lastRender = now;
      if (!drag) theta += 0.006;
      camera.position.set(
        dist * Math.sin(phi) * Math.cos(theta),
        dist * Math.cos(phi) + 1.2,
        dist * Math.sin(phi) * Math.sin(theta),
      );
      camera.lookAt(0, 1.15, 0);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      visibilityObserver?.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose?.();
        if (Array.isArray(mesh.material)) mesh.material.forEach((material) => material.dispose());
        else mesh.material?.dispose?.();
      });
      renderer.dispose();
    };
  }, [canvasRef, buildModel, height]);
}

export interface CarPreviewProps extends PreviewProps {
  color: string;
  accent: string;
  size: "compact" | "standard" | "large";
  style: "sleek" | "classic" | "sport";
}

export function CarPreview3D({ color, accent, size, style, height = 330 }: CarPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scale = size === "compact" ? 0.82 : size === "large" ? 1.18 : 1;
  const buildModel = useRef((scene: THREE.Scene) => {
    void scene;
    const rig = buildPlayerCar(color);
    rig.setAccent(accent);
    rig.setStyle(style);
    rig.root.scale.setScalar(scale);
    rig.root.position.y = 0.08;
    return rig.root;
  });
  buildModel.current = () => {
    const rig = buildPlayerCar(color);
    rig.setAccent(accent);
    rig.setStyle(style);
    rig.root.scale.setScalar(scale);
    rig.root.position.y = 0.08;
    return rig.root;
  };
  usePreviewScene(canvasRef, buildModel.current, height);

  return (
    <div className="view-preview-3d" style={{ height }}>
      <canvas ref={canvasRef} />
      <span className="preview3d-hint">Drag to rotate</span>
    </div>
  );
}

export interface HumanPreviewProps extends PreviewProps {
  outfit: string;
  skin: string;
  heightSetting: "short" | "standard" | "tall";
}

export function HumanPreview3D({ outfit, skin, heightSetting, height = 330 }: HumanPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scale = heightSetting === "short" ? 0.88 : heightSetting === "tall" ? 1.12 : 1;
  const buildModel = useRef((scene: THREE.Scene) => {
    void scene;
    const rig = buildPedestrian(77, { skin, outfit });
    rig.scale.setScalar(scale);
    rig.position.y = 0.02;
    return rig;
  });
  buildModel.current = () => {
    const rig = buildPedestrian(77, { skin, outfit });
    rig.scale.setScalar(scale);
    rig.position.y = 0.02;
    return rig;
  };
  usePreviewScene(canvasRef, buildModel.current, height);

  return (
    <div className="view-preview-3d" style={{ height }}>
      <canvas ref={canvasRef} />
      <span className="preview3d-hint">Drag to rotate</span>
    </div>
  );
}
