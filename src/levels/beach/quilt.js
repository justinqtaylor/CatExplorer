import * as THREE from 'three';
import { clamp, damp, dampAngle, noise2, rng, smooth } from '../../core/util.js';
import { canvasTexture } from '../../world/textures.js';
import { Toy } from '../toy.js';

// The bed upstairs in the Brown House. A cat can crawl in under the quilt at the pillows. From then on she is a lump that goes where she goes.

const V = THREE.Vector3, NX = 60, NZ = 38, FLAT = 0.73, HANG = 0.3, HEAD = -0.275, FOOT = 0.93, tmp = new V();
/** How far she can get under there, and the way in and out, at the pillows. */
const IN = { x: 0.52, z0: HEAD + 0.3, z1: FOOT - 0.3 }, EDGE = HEAD - 0.2, START = -0.8;

/** Washed out patches, sewn together by hand. bump: only the padding, light where it is thick. */
const patches = (bump) => canvasTexture(1024, 640, (g) => {
  const R = rng(41), n = 12, m = 7, w = 1024 / n, h = 640 / m, C = ['#8fa9b8', '#e9e2d0', '#5f7f96', '#c9d2d0', '#b9c6c4', '#efe9da', '#7894a4', '#d8cdb4'];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const x = i * w, y = j * h, c = C[(i * 3 + j * 5 + ((i * j) % 3)) % C.length]; if (bump) { const q = g.createRadialGradient(x + w / 2, y + h / 2, 6, x + w / 2, y + h / 2, w * 0.62); q.addColorStop(0, '#fff'); q.addColorStop(0.7, '#b8b8b8'); q.addColorStop(1, '#303030'); g.fillStyle = q; g.fillRect(x, y, w, h); continue; }
    g.fillStyle = c; g.fillRect(x, y, w, h); const kind = (i + j * 2) % 4; g.fillStyle = kind % 2 ? 'rgba(255,255,255,.22)' : 'rgba(40,60,80,.14)'; if (kind < 2) for (let k = 4; k < w; k += 11) kind ? g.fillRect(x + k, y, 4, h) : g.fillRect(x, y + k, w, 4); else if (kind === 2) for (let k = 0; k < 26; k++) g.fillRect(x + ((k * 23) % w), y + ((k * 37) % h), 4, 4);
    g.strokeStyle = 'rgba(70,70,70,.28)'; g.lineWidth = 2; g.strokeRect(x, y, w, h); g.setLineDash([6, 5]); g.strokeStyle = 'rgba(255,252,240,.55)'; g.strokeRect(x + 7, y + 7, w - 14, h - 14); g.setLineDash([]);
  }
  if (!bump) for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,250,235' : '50,60,70'},.05)`; g.fillRect(R() * 1024, R() * 640, 2, 2); }
}, { srgb: !bump });

/** `bed`: { x, y, z }: its middle, and the top of the mattress. Its head is to the sea (-z). */
export class Covers extends Toy {
  exit = 'Climb out';
  constructor(level, bed) {
    super(level, 'quilt'); this.bed = bed; this.h = 0; this.x = 0; this.z = 0; this.yaw = 0; this.rough = 0; this.t = 0; this.seen = new Set(); this.pos = new V(bed.x, bed.y + 0.15, bed.z);
    const g = (this.geo = new THREE.PlaneGeometry(1, 1, NX, NZ)); this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: patches(false), bumpMap: patches(true), bumpScale: 2.2, roughness: 1, side: THREE.DoubleSide, envMap: level.env, envMapIntensity: 0.55 })); this.mesh.position.set(bed.x, bed.y, bed.z); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.material.shadowSide = THREE.DoubleSide; level.scene.add(this.mesh); this.#lay(); g.computeBoundingSphere(); g.boundingSphere.radius += 0.4;
  }
  /** The cloth: flat on the bed, down over both sides, and up over whoever is under it. */
  #lay() {
    const P = this.geo.attributes.position, { h, x: X, yaw, rough } = this, Z = this.z + (this.ahead || 0), s = Math.sin(yaw), c = Math.cos(yaw), sway = Math.sin(this.t * 2.6) * 0.09;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const u = (i / NX) * 2 - 1, a = Math.abs(u) * (FLAT + HANG), side = Math.sign(u), z = HEAD + ((FOOT - HEAD) * j) / NZ, k = Math.max(0, a - FLAT), drop = Math.max(0, k - 0.03); let x = side * (k ? FLAT + 0.075 * (1 - Math.exp(-k / 0.035)) + 0.014 * Math.sin(z * 21 + side) * smooth(0.04, 0.3, k) : a), y = 0.035 + (noise2(x * 3 + 7, z * 3) - 0.5) * 0.022 - drop;
      if (h > 0.001) {
        const dx = x - X, dz = z - Z, l = dx * s + dz * c, w = dx * c - dz * s, d = Math.hypot(l / 0.36, w / 0.2), up = smooth(1.7, 0.6, d) * h, tail = Math.exp(-(((l + 0.46) / 0.07) ** 2 + ((w - sway) / 0.05) ** 2)) * 0.05 * smooth(0.1, 0.24, h), ring = smooth(0.8, 1.3, d) * smooth(2.9, 1.4, d), a2 = Math.atan2(w, l); y += up * (k ? smooth(0.25, 0, k) : 1) + (k ? 0 : tail) + ring * h * 0.075 * Math.sin(a2 * 7 + noise2(x * 4, z * 4) * 5); const pull = ring * h * 0.10; x -= (dx / (d + 0.5)) * pull;
      }
      if (rough > 0.001 && !k) y += rough * (0.016 * Math.abs(Math.sin(x * 9 + z * 13 + noise2(x * 2.5, z * 2.5) * 6)) + 0.02 * noise2(x * 6, z * 6 + 3)); P.setXYZ(j * (NX + 1) + i, x, y, z);
    }
    P.needsUpdate = true; this.geo.computeVertexNormals();
  }
  markers() { return [{ pos: this.pos, label: 'Quilt' }]; }
  target(p) { return !p.host && Math.abs(p.pos.y - this.bed.y) < 1 && p.pos.distanceTo(this.pos) < 1.9 ? { pos: this.pos, label: 'Crawl under the quilt', range: 2, act: () => { this.t0 = 0; this.at = 'go'; this.from = p.pos.clone(); this.x = clamp(p.pos.x - this.bed.x, -0.35, 0.35); this.seen.clear(); p.attach(this); this.game.audio.jump(); } } : null; }
  #rustle(g) { this.game.audio.hiss({ f0: 900 + Math.random() * 500, f1: 600, t: 0.2, g, q: 0.6 }); }
  /** Her place from her place on the bed; `low` how far down she presses herself. */
  #put(p, x, z) { p.pos.set(this.bed.x + x, this.bed.y + 0.02, this.bed.z + z); }
  control(dt, p, input, mv) {
    const t = (this.t0 += dt), G = this.game, M = p.model.group; p.hostSpeed = 0; p.grounded = true; p.happy = 1;
    if (this.at === 'go') { // up to the pillows, and in
      const u = smooth(0, 0.5, t); tmp.set(this.bed.x + this.x, this.bed.y + 0.04, this.bed.z + START); p.pos.lerpVectors(this.from, tmp, u); p.pos.y += Math.sin(u * Math.PI) * 0.4; p.yaw = dampAngle(p.yaw, 0, 12, dt); p.pose = u < 1 ? 'rise' : 'stalk'; if (u >= 1) { this.at = 'in'; this.z = START; this.ahead = 0.2; this.#rustle(0.08); } return true;
    }
    if (this.at === 'in') { this.z += dt * 0.75; this.yaw = dampAngle(this.yaw, 0, 9, dt); p.yaw = this.yaw; p.pose = 'stalk'; p.hostSpeed = 0.7; this.#put(p, this.x, this.z); this.h = 0.33 * smooth(START, START + 0.24, this.z); this.ahead = 0.2 * smooth(IN.z0, IN.z0 - 0.3, this.z); { const k = smooth(START, EDGE, this.z); M.scale.set(1 - 0.35 * k, 1 - 0.27 * k, 1 - 0.1 * k); } if (this.z >= IN.z0) { this.at = 'under'; G.hud.hint('W, A, S and D to crawl. Space to come out', 4); } return true; }
    if (this.at === 'under') {
      M.scale.setScalar(0.001); const goes = mv.mag > 0.1; this.v = damp(this.v || 0, goes ? 1.05 : 0, 8, dt); if (goes) this.yaw = dampAngle(this.yaw, Math.atan2(mv.x, mv.z), 6, dt); const x = this.x + Math.sin(this.yaw) * this.v * dt, z = this.z + Math.cos(this.yaw) * this.v * dt; this.x = clamp(x, -IN.x, IN.x); this.z = clamp(z, IN.z0, IN.z1); this.h = damp(this.h, 0.27 + 0.018 * Math.sin(t * 13) * Math.min(1, this.v), 9, dt); p.yaw = this.yaw; p.pose = 'loaf'; this.#put(p, this.x, this.z);
      if (this.v > 0.4 && (this.step = (this.step || 0) - dt) < 0) { this.step = 0.24; this.#rustle(0.035); } const cell = `${this.x > 0 ? 1 : 0}${Math.floor(clamp((this.z - IN.z0) / (IN.z1 - IN.z0), 0, 0.99) * 3)}`; if (this.v > 0.3 && !this.seen.has(cell)) { this.seen.add(cell); const n = this.seen.size; if (n % 2 === 0) this.earn(2, ['Warm in here', 'Somebody has moved the way out', 'Every corner of it'][n / 2 - 1], this.pos); }
      if (input.hit('jump') || input.hit('act')) { this.at = 'out'; this.t0 = 0; this.#rustle(0.1); } return true;
    }
    // Out again at the pillows, the quickest way
    this.yaw = dampAngle(this.yaw, Math.PI, 14, dt); this.z -= dt * 2.6; if (this.z < IN.z0 - 0.05) M.scale.setScalar(1); this.h = 0.33 * smooth(EDGE - 0.25, IN.z0 - 0.15, this.z); p.yaw = this.yaw; p.pose = 'stalk'; p.hostSpeed = 2; this.#put(p, this.x, this.z); if (this.z > EDGE - 0.1) return true;
    this.earn(2, 'Out of the covers', p.pos); p.vel.set(0, 2.4, -0.4); G.audio.trill(); return false;
  }
  released(p) { p.model.group.scale.setScalar(1); this.at = null; this.v = 0; this.rough = 1; this.last = 0; }
  update(dt) {
    const near = this.cat.pos.distanceTo(this.pos) < 40; this.mesh.visible = near; if (!near) return; this.t += dt; const on = this.cat.host === this; if (on) this.rough = damp(this.rough, 1, 0.8, dt); else { this.h = damp(this.h, 0, 7, dt); this.rough = Math.max(0, this.rough - dt * 0.05); }
    if (on || this.h > 0.002 || this.rough > 0) { this.#lay(); this.flat = false; } else if (!this.flat) { this.flat = true; this.h = 0; this.#lay(); }
  }
}
