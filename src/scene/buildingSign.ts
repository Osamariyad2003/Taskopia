import * as THREE from "three";
import type { BuildCategory } from "../types";
import { CATEGORY_INFO } from "./cityBuilders";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, startSize: number, minSize: number): number {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `700 ${size}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  }
  return minSize;
}

export function createStorefrontSignMesh(
  label: string,
  category: BuildCategory,
  accentHex?: string,
): THREE.Group {
  const g = new THREE.Group();
  const display = (label || CATEGORY_INFO[category]?.label || "Building").trim().slice(0, 28);

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext("2d")!;

  const palettes: Record<string, { bg: string; border: string; fg: string; sub: string; tag: string }> = {
    cafe:       { bg: "#2b1912", border: accentHex || "#f5c674", fg: "#fff5e6", sub: "#f5c674", tag: "CAFE" },
    restaurant: { bg: "#1c0d14", border: accentHex || "#ff9e7d", fg: "#ffffff", sub: "#ffd08a", tag: "RESTAURANT" },
    house:      { bg: "#f4ebd9", border: accentHex || "#6b4423", fg: "#2a1b10", sub: "#7a5230", tag: "RESIDENCE" },
    office:     { bg: "#101a2a", border: accentHex || "#7ee0b1", fg: "#eef6ff", sub: "#7ee0b1", tag: "OFFICE" },
  };
  const pal = palettes[category] || palettes.office;

  // Background plaque
  ctx.fillStyle = pal.bg;
  drawRoundedRect(ctx, 8, 8, 496, 128, 18);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = pal.border;
  drawRoundedRect(ctx, 8, 8, 496, 128, 18);
  ctx.stroke();

  // Category tag
  ctx.fillStyle = pal.sub;
  ctx.font = `700 22px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pal.tag, 256, 38);

  // Main building name
  const fontSize = fitText(ctx, display, 450, 44, 24);
  ctx.fillStyle = pal.fg;
  ctx.font = `800 ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillText(display, 256, 90);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const signW = category === "house" ? 1.15 : 1.7;
  const signH = category === "house" ? 0.34 : 0.48;

  // Wooden/metal board backing
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(signW + 0.08, signH + 0.08, 0.08),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.border), roughness: 0.45, metalness: 0.25 }),
  );
  board.castShadow = true;
  g.add(board);

  // Sign face
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(signW, signH),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  face.position.z = 0.045;
  g.add(face);

  // Back face so it's readable from behind too if mounted on post
  const backFace = new THREE.Mesh(
    new THREE.PlaneGeometry(signW, signH),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  backFace.position.z = -0.045;
  backFace.rotation.y = Math.PI;
  g.add(backFace);

  return g;
}

export function attachBuildingSignAndLabel(
  group: THREE.Group,
  name: string,
  category: BuildCategory,
  accentHex?: string,
  showFloatingLabel = true,
): void {
  const display = (name || CATEGORY_INFO[category]?.label || "Building").trim().slice(0, 30);

  // Measure unscaled mesh bounds
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Attach physical 3D storefront/yard sign for buildings (especially cafe, restaurant, house, office)
  if (category === "cafe" || category === "restaurant" || category === "house" || category === "office") {
    const sign = createStorefrontSignMesh(display, category, accentHex);

    if (category === "house") {
      // Yard nameplate on wooden posts in front of the house
      const postL = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.04, 0.72, 8),
        new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.85 }),
      );
      postL.position.set(-0.42, -0.36, 0);
      sign.add(postL);
      const postR = postL.clone();
      postR.position.x = 0.42;
      sign.add(postR);
      sign.position.set(0.55, 0.72, box.max.z + 0.35);
    } else if (category === "cafe") {
      // Mounted clearly on front facade above awning
      sign.position.set(0, Math.max(1.1, size.y * 0.74), box.max.z + 0.08);
    } else if (category === "restaurant") {
      // Marquee sign above front entrance
      sign.position.set(0, Math.max(1.2, size.y * 0.78), box.max.z + 0.08);
    } else {
      // Office lobby header sign
      sign.position.set(0, Math.min(size.y * 0.42, 1.35), box.max.z + 0.08);
    }
    group.add(sign);
  }

  // Floating pill nameplate above the building (visible in both Orbit and Human View)
  const labelSprite = createFloatingNameSprite(display, category, accentHex);
  labelSprite.name = "building-label";
  labelSprite.visible = showFloatingLabel;
  labelSprite.position.set(center.x, box.max.y + 0.85, center.z);
  group.add(labelSprite);
}

export function createFloatingNameSprite(
  name: string,
  category: BuildCategory,
  accentHex?: string,
): THREE.Sprite {
  const icon = CATEGORY_INFO[category]?.icon || "🏢";
  const text = `${icon} ${name}`.slice(0, 32);

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d")!;

  ctx.font = `700 32px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  const textW = ctx.measureText(text).width;
  const pillW = Math.min(492, Math.max(180, textW + 64));
  const pillX = (512 - pillW) / 2;

  ctx.fillStyle = "rgba(10, 15, 24, 0.86)";
  drawRoundedRect(ctx, pillX, 16, pillW, 76, 38);
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = accentHex || "rgba(126, 224, 177, 0.75)";
  drawRoundedRect(ctx, pillX, 16, pillW, 76, 38);
  ctx.stroke();

  ctx.fillStyle = "#f2f7fc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 55, pillW - 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.8, 0.84, 1);
  return sprite;
}
