import * as THREE from "three";
import type { BuildingCustom } from "../types";

export function enhanceBuildingShine(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !object.material) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const enhanced = materials.map((material) => {
      if (!(material instanceof THREE.MeshStandardMaterial) || material instanceof THREE.MeshPhysicalMaterial) {
        if (material instanceof THREE.MeshPhysicalMaterial) {
          material.clearcoat = Math.max(material.clearcoat, 0.2);
          material.clearcoatRoughness = Math.max(material.clearcoatRoughness, 0.24);
          material.roughness = Math.max(material.roughness, 0.42);
        }
        return material;
      }
      const physical = new THREE.MeshPhysicalMaterial({
        color: material.color?.clone(),
        map: material.map,
        normalMap: material.normalMap,
        normalScale: material.normalScale?.clone(),
        roughnessMap: material.roughnessMap,
        metalnessMap: material.metalnessMap,
        aoMap: material.aoMap,
        emissive: material.emissive?.clone(),
        emissiveMap: material.emissiveMap,
        emissiveIntensity: material.emissiveIntensity,
        transparent: material.transparent,
        opacity: material.opacity,
        side: material.side,
        alphaMap: material.alphaMap,
        alphaTest: material.alphaTest,
        depthWrite: material.depthWrite,
        depthTest: material.depthTest,
        wireframe: material.wireframe,
        visible: material.visible,
      });
      physical.roughness = Math.max(physical.roughness * 0.88, 0.42);
      physical.metalness = Math.min(0.65, physical.metalness + 0.06);
      physical.clearcoat = 0.18;
      physical.clearcoatRoughness = 0.28;
      return physical;
    });
    object.material = Array.isArray(object.material) ? enhanced : enhanced[0];
  });
}

export interface DecorBounds {
  footW: number;
  footD: number;
  roofY: number;
  accentColor: THREE.Color;
  windowColor: THREE.Color;
}

function stdBox(w: number, h: number, d: number, color: THREE.Color | number, opts: { rough?: number; metal?: number; emissive?: number; emissiveI?: number } = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.6,
    metalness: opts.metal ?? 0.15,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveI ?? 0,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function stdCyl(rT: number, rB: number, h: number, seg: number, color: THREE.Color | number, opts: { rough?: number; metal?: number } = {}) {
  const g = new THREE.CylinderGeometry(rT, rB, h, seg);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.6,
    metalness: opts.metal ?? 0.2,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function applyBuildingCustom(group: THREE.Group, custom: BuildingCustom | undefined, bounds: DecorBounds): void {
  if (!custom) return;

  const { footW, footD, accentColor, windowColor } = bounds;
  let roofY = bounds.roofY;
  const span = Math.min(footW, footD);

  // Add custom roof silhouette if requested (when not "auto")
  if (custom.roofStyle && custom.roofStyle !== "auto") {
    if (custom.roofStyle === "flat") {
      const parapet = stdBox(footW * 1.04, 0.14, footD * 1.04, accentColor, { rough: 0.45, metal: 0.3 });
      parapet.position.y = roofY + 0.07;
      group.add(parapet);
      roofY += 0.14;
    } else if (custom.roofStyle === "gable") {
      const rh = Math.max(0.6, span * 0.48);
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(footW, footD) * 0.74, rh, 4),
        new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.75, metalness: 0.08, flatShading: true }),
      );
      cone.position.y = roofY + rh / 2;
      cone.rotation.y = Math.PI / 4;
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);
      roofY += rh * 0.72;
    } else if (custom.roofStyle === "dome") {
      const r = span * 0.44;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(r, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.3, metalness: 0.35 }),
      );
      dome.position.y = roofY;
      dome.castShadow = true;
      group.add(dome);
      roofY += r;
    } else if (custom.roofStyle === "spire") {
      const tier = stdBox(footW * 0.7, 0.45, footD * 0.7, accentColor, { metal: 0.35 });
      tier.position.y = roofY + 0.225;
      group.add(tier);
      const spireH = Math.max(1.0, span * 0.75);
      const spire = stdCyl(0.04, span * 0.22, spireH, 8, accentColor, { metal: 0.4 });
      spire.position.y = roofY + 0.45 + spireH / 2;
      group.add(spire);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 10),
        new THREE.MeshStandardMaterial({
          color: windowColor,
          emissive: windowColor.getHex(),
          emissiveIntensity: custom.glowing === false ? 0.1 : 1.2,
        }),
      );
      beacon.position.y = roofY + 0.45 + spireH + 0.1;
      group.add(beacon);
      roofY += 0.45 + spireH;
    }
  }

  // Rooftop feature
  if (custom.rooftop && custom.rooftop !== "none") {
    const glowI = custom.glowing === false ? 0.15 : 1.1;
    if (custom.rooftop === "antenna") {
      const mast = stdCyl(0.03, 0.05, 1.25, 8, 0xcfd8e3, { metal: 0.6 });
      mast.position.set(footW * 0.18, roofY + 0.62, -footD * 0.15);
      group.add(mast);
      const dish = stdCyl(0.24, 0.06, 0.12, 14, accentColor, { metal: 0.4 });
      dish.position.set(footW * 0.18, roofY + 0.85, -footD * 0.15);
      dish.rotation.x = 0.4;
      group.add(dish);
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 10, 8),
        new THREE.MeshStandardMaterial({ color: windowColor, emissive: windowColor.getHex(), emissiveIntensity: glowI }),
      );
      orb.position.set(footW * 0.18, roofY + 1.28, -footD * 0.15);
      group.add(orb);
    } else if (custom.rooftop === "garden") {
      const deck = stdBox(footW * 0.78, 0.08, footD * 0.78, 0x3b7a42, { rough: 0.95 });
      deck.position.y = roofY + 0.04;
      group.add(deck);
      const offsets = [
        [-footW * 0.22, -footD * 0.2],
        [footW * 0.22, footD * 0.18],
        [-footW * 0.16, footD * 0.2],
      ];
      for (const [bx, bz] of offsets) {
        const bush = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 10, 8),
          new THREE.MeshStandardMaterial({ color: 0x4caf50, roughness: 0.88 }),
        );
        bush.position.set(bx, roofY + 0.24, bz);
        bush.castShadow = true;
        group.add(bush);
      }
    } else if (custom.rooftop === "helipad") {
      const pad = stdCyl(span * 0.36, span * 0.38, 0.08, 20, 0x2b323c, { rough: 0.7 });
      pad.position.y = roofY + 0.04;
      group.add(pad);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(span * 0.24, span * 0.3, 24),
        new THREE.MeshBasicMaterial({ color: accentColor, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = roofY + 0.09;
      group.add(ring);
      const hBar1 = stdBox(0.06, 0.02, span * 0.24, 0xffffff);
      hBar1.position.set(-span * 0.07, roofY + 0.09, 0);
      group.add(hBar1);
      const hBar2 = stdBox(0.06, 0.02, span * 0.24, 0xffffff);
      hBar2.position.set(span * 0.07, roofY + 0.09, 0);
      group.add(hBar2);
      const hCross = stdBox(span * 0.14, 0.02, 0.06, 0xffffff);
      hCross.position.set(0, roofY + 0.09, 0);
      group.add(hCross);
    } else if (custom.rooftop === "chimney") {
      const stack = stdBox(0.32, 0.75, 0.32, 0x7a3b2e, { rough: 0.85 });
      stack.position.set(footW * 0.24, roofY + 0.35, -footD * 0.18);
      group.add(stack);
      const cap = stdBox(0.4, 0.08, 0.4, 0x3b261d, { rough: 0.8 });
      cap.position.set(footW * 0.24, roofY + 0.75, -footD * 0.18);
      group.add(cap);
    } else if (custom.rooftop === "sign") {
      const postL = stdCyl(0.04, 0.04, 0.5, 8, 0x8899aa);
      postL.position.set(-footW * 0.22, roofY + 0.25, footD * 0.25);
      group.add(postL);
      const postR = stdCyl(0.04, 0.04, 0.5, 8, 0x8899aa);
      postR.position.set(footW * 0.22, roofY + 0.25, footD * 0.25);
      group.add(postR);
      const board = stdBox(footW * 0.65, 0.34, 0.08, accentColor, {
        emissive: accentColor.getHex(),
        emissiveI: glowI * 0.75,
        rough: 0.3,
      });
      board.position.set(0, roofY + 0.52, footD * 0.25);
      group.add(board);
    }
  }

  // Glowing / dim windows adjustment
  if (custom.glowing === false) {
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.material && !Array.isArray(mesh.material)) {
        if (mesh.material instanceof THREE.MeshBasicMaterial && mesh.geometry instanceof THREE.PlaneGeometry) {
          mesh.material.opacity = 0.28;
        }
      }
    });
  }

  // Proportions & orientation
  const wScale = custom.widthScale ?? 1;
  const hScale = custom.heightScale ?? 1;
  if (wScale !== 1 || hScale !== 1) {
    group.scale.set(wScale, hScale, wScale);
  }
  if (custom.rotation) {
    group.rotation.y = (custom.rotation * Math.PI) / 180;
  }
}
