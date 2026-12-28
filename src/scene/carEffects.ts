import * as THREE from "three";

export interface CarFxInput {
  posX: number;
  posZ: number;
  yaw: number;
  velAngle: number;
  speed: number; // abs m/s
  rpm: number; // 0..1
  throttle: number; // 0..1
  slip: number; // 0..1
  smoke: number; // 0..1 intensity
}

function makeSmokeTexture(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,0.9)");
  grad.addColorStop(0.5, "rgba(235,235,240,0.38)");
  grad.addColorStop(1, "rgba(235,235,240,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface SmokePuff {
  sprite: THREE.Sprite;
  life: number;
  max: number;
  vx: number;
  vy: number;
  vz: number;
  size0: number;
}

/**
 * Engine + tire-screech audio (WebAudio), drifting tire smoke, and skid marks for the drivable car.
 */
export class CarFx {
  private scene: THREE.Scene;
  private group = new THREE.Group();
  private smokeTex: THREE.Texture;
  private smoke: SmokePuff[] = [];
  private skids: THREE.Mesh[] = [];
  private skidMat: THREE.MeshBasicMaterial;
  private skidGeo: THREE.PlaneGeometry;
  private skidIdx = 0;
  private lastSkidX = [0, 0];
  private lastSkidZ = [0, 0];
  private smokeAcc = 0;

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private osc1: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private osc3: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private noiseSrc: AudioBufferSourceNode | null = null;
  private muted = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = "car-fx";
    scene.add(this.group);

    this.smokeTex = makeSmokeTexture();
    for (let i = 0; i < 46; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        color: 0xf2f2f5,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.smoke.push({ sprite, life: 0, max: 1, vx: 0, vy: 0, vz: 0, size0: 1 });
    }

    this.skidGeo = new THREE.PlaneGeometry(0.24, 0.75);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidMat = new THREE.MeshBasicMaterial({
      color: 0x0b0b0e,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    for (let i = 0; i < 220; i++) {
      const m = new THREE.Mesh(this.skidGeo, this.skidMat);
      m.visible = false;
      m.position.y = 0.045;
      this.group.add(m);
      this.skids.push(m);
    }

    this.initAudio();
  }

  private initAudio() {
    try {
      const AC: typeof AudioContext | undefined =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      const master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      this.master = master;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 700;
      filter.Q.value = 1.2;
      const engineGain = ctx.createGain();
      engineGain.gain.value = 0.04;
      filter.connect(engineGain);
      engineGain.connect(master);
      this.filter = filter;
      this.engineGain = engineGain;

      const o1 = ctx.createOscillator();
      o1.type = "sawtooth";
      o1.frequency.value = 50;
      const o2 = ctx.createOscillator();
      o2.type = "square";
      o2.frequency.value = 25;
      o2.detune.value = 7;
      const o3 = ctx.createOscillator();
      o3.type = "triangle";
      o3.frequency.value = 100;
      const g2 = ctx.createGain();
      g2.gain.value = 0.55;
      const g3 = ctx.createGain();
      g3.gain.value = 0.3;
      o1.connect(filter);
      o2.connect(g2);
      g2.connect(filter);
      o3.connect(g3);
      g3.connect(filter);
      o1.start();
      o2.start();
      o3.start();
      this.osc1 = o1;
      this.osc2 = o2;
      this.osc3 = o3;

      // Tire screech: filtered white noise
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = 1700;
      band.Q.value = 0.9;
      const screech = ctx.createGain();
      screech.gain.value = 0;
      noise.connect(band);
      band.connect(screech);
      screech.connect(master);
      noise.start();
      this.noiseSrc = noise;
      this.screechGain = screech;

      if (ctx.state === "suspended") void ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.03);
    }
  }

  isMuted() {
    return this.muted;
  }

  thump(strength = 1) {
    if (!this.ctx || !this.master || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(110, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.22);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.min(0.9, 0.35 + strength * 0.5), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.3);
    } catch {
      /* ignore */
    }
  }

  private spawnSmoke(x: number, z: number, vx: number, vz: number, strength: number) {
    const p = this.smoke.find((s) => s.life <= 0);
    if (!p) return;
    p.life = p.max = 0.9 + Math.random() * 0.7;
    p.size0 = 0.7 + Math.random() * 0.5;
    p.vx = vx * 0.12 + (Math.random() - 0.5) * 0.9;
    p.vz = vz * 0.12 + (Math.random() - 0.5) * 0.9;
    p.vy = 0.7 + Math.random() * 0.8;
    p.sprite.position.set(x, 0.25, z);
    p.sprite.scale.setScalar(p.size0);
    (p.sprite.material as THREE.SpriteMaterial).opacity = 0.34 * strength;
    p.sprite.visible = true;
  }

  private dropSkid(side: 0 | 1, x: number, z: number, angle: number) {
    const dx = x - this.lastSkidX[side];
    const dz = z - this.lastSkidZ[side];
    if (dx * dx + dz * dz < 0.36) return;
    this.lastSkidX[side] = x;
    this.lastSkidZ[side] = z;
    const m = this.skids[this.skidIdx];
    this.skidIdx = (this.skidIdx + 1) % this.skids.length;
    m.position.x = x;
    m.position.z = z;
    m.rotation.y = angle;
    m.visible = true;
  }

  update(dt: number, s: CarFxInput) {
    // Engine & tire audio
    if (this.ctx && this.osc1 && this.osc2 && this.osc3 && this.filter && this.engineGain && this.screechGain) {
      const t = this.ctx.currentTime;
      const base = 44 + s.rpm * 168;
      this.osc1.frequency.setTargetAtTime(base, t, 0.045);
      this.osc2.frequency.setTargetAtTime(base * 0.5, t, 0.045);
      this.osc3.frequency.setTargetAtTime(base * 2, t, 0.045);
      this.filter.frequency.setTargetAtTime(420 + s.rpm * 2300 + s.throttle * 520, t, 0.05);
      this.engineGain.gain.setTargetAtTime(0.032 + s.throttle * 0.05 + s.rpm * 0.02, t, 0.06);
      const screech = s.slip > 0.22 ? Math.min(0.2, (s.slip - 0.22) * 0.32) : 0;
      this.screechGain.gain.setTargetAtTime(this.muted ? 0 : screech, t, 0.05);
    }

    // Skid marks + smoke from rear wheels
    if (s.slip > 0.22 && s.speed > 2.5) {
      const fx = Math.sin(s.yaw);
      const fz = Math.cos(s.yaw);
      const lx = Math.cos(s.yaw);
      const lz = -Math.sin(s.yaw);
      for (const side of [0, 1] as const) {
        const off = side === 0 ? 0.86 : -0.86;
        const wx = s.posX + lx * off - fx * 1.12;
        const wz = s.posZ + lz * off - fz * 1.12;
        this.dropSkid(side, wx, wz, s.velAngle);
      }
    }

    const smokeStrength = Math.max(s.smoke, s.slip > 0.28 ? s.slip : 0);
    if (smokeStrength > 0.12) {
      this.smokeAcc += dt * (18 + smokeStrength * 40);
      const fx = Math.sin(s.yaw);
      const fz = Math.cos(s.yaw);
      const lx = Math.cos(s.yaw);
      const lz = -Math.sin(s.yaw);
      while (this.smokeAcc >= 1) {
        this.smokeAcc -= 1;
        const side = Math.random() < 0.5 ? 0.86 : -0.86;
        this.spawnSmoke(
          s.posX + lx * side - fx * 1.2,
          s.posZ + lz * side - fz * 1.2,
          Math.sin(s.velAngle) * s.speed,
          Math.cos(s.velAngle) * s.speed,
          Math.min(1, smokeStrength + 0.2),
        );
      }
    } else {
      this.smokeAcc = 0;
    }

    for (const p of this.smoke) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.visible = false;
        continue;
      }
      const k = 1 - p.life / p.max;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.sprite.scale.setScalar(p.size0 * (1 + k * 3.4));
      const mat = p.sprite.material as THREE.SpriteMaterial;
      mat.opacity = Math.max(0, mat.opacity - dt * 0.34);
    }
  }

  dispose() {
    this.scene.remove(this.group);
    for (const p of this.smoke) (p.sprite.material as THREE.SpriteMaterial).dispose();
    this.smokeTex.dispose();
    this.skidGeo.dispose();
    this.skidMat.dispose();
    try {
      this.osc1?.stop();
      this.osc2?.stop();
      this.osc3?.stop();
      this.noiseSrc?.stop();
    } catch {
      /* ignore */
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
    }
    this.ctx = null;
  }
}
