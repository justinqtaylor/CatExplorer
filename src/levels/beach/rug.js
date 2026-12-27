import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth } from '../../core/util.js';
import { canvasTexture } from '../../world/textures.js';
import { Toy } from '../toy.js';

// The long rug in the hall of the Brown House. The boards under it are polished, so a cat who lands on it at a run goes for a ride. Where it stops, it lies in folds.

const V = THREE.Vector3, L = 3.1, W = 0.92, NU = 72, NW = 6, WAVE = 0.44, tmp = new V();

/** Woven stripes and diamonds in dark blue, rust and cream. */
const pattern = () => canvasTexture(256, 1024, (g) => {
  const R = rng(12), band = (y, h, c) => { g.fillStyle = c; g.fillRect(0, y, 256, h); }; g.fillStyle = '#27344a'; g.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 8; i++) { const y = i * 128; band(y, 10, '#d9cdb2'); band(y + 14, 5, '#8d3b2a'); band(y + 112, 5, '#8d3b2a'); for (let j = 0; j < 4; j++) { const x = 32 + j * 64, m = y + 66; for (const [r, c] of [[36, '#d9cdb2'], [28, '#8d3b2a'], [18, '#27344a'], [8, '#d9cdb2']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x, m - r); g.lineTo(x + r * 0.8, m); g.lineTo(x, m + r); g.lineTo(x - r * 0.8, m); g.fill(); } } }
  for (const x of [0, 246]) { g.fillStyle = '#d9cdb2'; g.fillRect(x, 0, 10, 1024); } for (let y = 0; y < 1024; y += 3) { g.fillStyle = `rgba(0,0,0,${0.05 + R() * 0.16})`; g.fillRect(0, y, 256, 1); } for (let x = 0; x < 256; x += 3) { g.fillStyle = `rgba(255,245,220,${R() * 0.07})`; g.fillRect(x, 0, 1, 1024); }
}, { srgb: true });

/** `hall`: { x, y, z0, z1 }: the middle line of the hall, its floor and its two ends. */
export class HallRug extends Toy {
  exit = 'Hop off';
  constructor(level, hall) {
    super(level, 'rug'); this.hall = hall; this.b = 0.75; this.fold = -1; this.v = 0; this.rest = 0; this.end = hall.arch + 5.2; // the end without folds, by the road
    const pos = new Float32Array((NU + 1) * (NW + 1) * 3), uv = [], ix = []; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NW; j++) { uv.push(j / NW, i / NU); if (i < NU && j < NW) { const a = i * (NW + 1) + j, c = a + NW + 1; ix.push(a, a + 1, c, a + 1, c + 1, c); } }
    const g = (this.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const map = pattern(); map.anisotropy = 8;
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide, envMap: level.env, envMapIntensity: 0.6 })); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; level.scene.add(this.mesh); this.#lay();
  }
  /** How long it lies there, folds and all. */
  get length() { return L * (1 - 0.46 * 0.62 * this.b); }
  /** Puts the cloth where it is now. The far part of it stands up in waves, the more the shorter it gets. */
  #lay() {
    const { x, y } = this.hall, P = this.geo.attributes.position, du = L / NU, a = this.fold; let z = 0; this.lies = `${this.end.toFixed(4)}|${this.b.toFixed(3)}|${a}`;
    for (let i = 0; i <= NU; i++) { const u = i / NU, k = smooth(0.42, 0.62, u) * this.b, m = 1.75 * Math.sqrt(k * 0.62), A = (m * WAVE) / (2 * Math.PI), s = ((i * du) / WAVE) * 2 * Math.PI, tail = smooth(1, 0.93, u); if (i) z += du * (1 - 0.62 * smooth(0.42, 0.62, u) * this.b); for (let j = 0; j <= NW; j++) { const w = (j / NW - 0.5) * W, skew = k * 0.10 * Math.sin(w * 3 + i * 0.16); P.setXYZ(i * (NW + 1) + j, x + w + k * 0.05 * Math.sin(i * 0.31), y + 0.012 + A * (1 - Math.cos(s + w * 1.3)) * tail * (0.8 + 0.25 * Math.sin(i * 0.23 + w * 2)), this.end + a * (z + skew)); } }
    P.needsUpdate = true; this.geo.computeVertexNormals();
  }
  get mid() { return tmp.set(this.hall.x, this.hall.y + 0.2, this.end + this.fold * this.length * 0.5); }
  markers() { return [{ pos: this.mid.clone(), label: 'Rug' }]; }
  /** Is this place on the rug? */
  on(p) { const s = (p.pos.z - this.end) * this.fold; return Math.abs(p.pos.x - this.hall.x) < W * 0.52 && s > -0.1 && s < this.length + 0.1 && Math.abs(p.pos.y - this.hall.y) < 0.16; }
  #start(p, way) { this.way = way; this.v = clamp(Math.abs(p.vel.z) * 1.12 + 0.7, 4.2, 9.5); this.from = p.pos.z; this.t = 0; this.x = p.pos.x; this.hit = false; p.attach(this); const A = this.game.audio; A.hiss({ f0: 700, f1: 1500, t: 0.3, g: 0.12, q: 0.6 }); A.land(0.5); }
  control(dt, p, input) {
    const A = this.game.audio, H = this.hall, t = (this.t += dt), way = this.way; this.v = Math.max(0, this.v - (1.9 + 0.16 * this.v) * dt);
    // Folds left over from the last time are pulled flat first
    if (this.fold !== way) { this.b = Math.max(0, this.b - dt * (0.8 + this.v * 0.5)); if (!this.b) { this.end += this.fold * L; this.fold = way; } } else if (this.v > 2.2 && !this.hit) this.b = Math.max(0, this.b - dt * 2);
    let step = way * this.v * dt; const tip = (way > 0 ? Math.max(this.end, this.end + this.fold * this.length) : Math.min(this.end, this.end + this.fold * this.length)) + step; if (way > 0 ? tip > H.z1 : tip < H.z0) { step = 0; if (!this.hit) { this.hit = true; A.thud(); this.fold === way || ((this.end += this.fold * L), (this.fold = way), (this.b = 0)); } this.v = Math.max(0, this.v - 22 * dt); }
    this.end += step; p.pos.z += step; if (this.fold === way) { this.b = Math.max(this.b, clamp(Math.abs(p.pos.z - this.from) / 5 + 0.25) * smooth(2.4, 0.2, this.v)); const back = (p.pos.z - this.end) * way; if (back > L * 0.36) p.pos.z -= way * (back - L * 0.36) * (1 - Math.exp(-5 * dt)); }
    p.pos.x = damp(p.pos.x, H.x + clamp(this.x - H.x, -0.2, 0.2), 4, dt); p.pos.y = H.y + 0.014; p.yaw = dampAngle(p.yaw, way > 0 ? 0.12 : Math.PI - 0.12, 7, dt); p.pose = 'stalk'; p.hostSpeed = 0; p.grounded = true; p.happy = 1;
    if ((this.swish = (this.swish || 0) - dt) < 0 && this.v > 0.8) { this.swish = 0.09; A.hiss({ f0: 380 + this.v * 90, f1: 300, t: 0.14, g: 0.012 + this.v * 0.007, q: 0.7 }); }
    if (t > 0.12 && input.hit('jump')) { p.vel.set(0, 6.2, way * this.v); A.jump(); this.#pay(p); return false; } if (this.v > 0.15) return true; p.vel.set(0, 0, 0); this.#pay(p); return false;
  }
  #pay(p) { const far = Math.abs(p.pos.z - this.from); if (far > 1.5) this.earn(clamp(Math.round(far * 0.8), 2, 7), `${far.toFixed(1)} meters on a rug`, p.pos); }
  released() { this.rest = 0.7; }
  update(dt) {
    const p = this.cat, near = Math.hypot(p.pos.x - this.hall.x, p.pos.z - this.hall.arch) < 45; this.mesh.visible = near; if (!near) return; this.rest = Math.max(0, this.rest - dt);
    if (this.game.state === 'play' && !p.host && !this.rest && p.grounded && Math.abs(p.vel.z) > 3.3 && Math.abs(p.vel.x) < Math.abs(p.vel.z) * 0.8 && this.on(p)) { const way = Math.sign(p.vel.z), room = way > 0 ? this.hall.z1 - p.pos.z : p.pos.z - this.hall.z0; if (room > 1.6) this.#start(p, way); }
    if (p.host !== this && this.v > 0) { this.v = Math.max(0, this.v - 9 * dt); const e = this.end + this.fold * this.length + this.fold * this.v * dt; if (e > this.hall.z0 && e < this.hall.z1) this.end += this.fold * this.v * dt; }
    if (this.lies !== `${this.end.toFixed(4)}|${this.b.toFixed(3)}|${this.fold}`) this.#lay();
  }
}
