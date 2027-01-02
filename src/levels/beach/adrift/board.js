import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../../../core/util.js';
import { canvasTexture } from '../../../world/textures.js';
import { Toy } from '../../toy.js';
import { SEA } from '../layout.js';

// A paddleboard at the edge of the calm water behind the breakwater. She paddles it with her front paws, and it is the only way for a cat without an air bubble to get out on the sea. It comes ashore wherever the ground is flat enough, and goes back to its place once nobody is near.

const V = THREE.Vector3, tmp = new V(), LONG = 1.55, WIDE = 0.41, DECK = 0.085, HOP = 0.45, PUSH = 2.5, FAST = 3.5;
/** Its place on the beach, how far it may go, and where it touches the ground or a wall first: along, across */
const HOME = 10, AREA = { x0: -124, x1: 104, z0: -124 }, FEEL = [[1.45, 0], [0.8, 0.36], [0.8, -0.36], [-0.7, 0.36], [-0.7, -0.36], [-1.4, 0]];

const paint = () => canvasTexture(256, 1024, (g) => {
  g.fillStyle = '#f4efe2'; g.fillRect(0, 0, 256, 1024); g.fillStyle = '#1f9aa6'; g.fillRect(0, 0, 256, 250); g.fillStyle = '#e8b04a'; g.fillRect(0, 250, 256, 16); g.fillStyle = '#1f9aa6'; g.fillRect(0, 940, 256, 84); g.fillStyle = '#e8b04a'; g.fillRect(0, 926, 256, 14);
  g.fillStyle = '#b98a55'; g.fillRect(121, 0, 14, 1024); g.strokeStyle = 'rgba(70,40,15,.35)'; g.lineWidth = 1; for (const x of [121, 128, 135]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
  g.fillStyle = '#56646a'; g.beginPath(); g.roundRect(44, 330, 168, 480, 26); g.fill(); g.fillStyle = 'rgba(255,255,255,.07)'; for (let y = 340; y < 800; y += 11) g.fillRect(52, y, 152, 4); // the soft mat one stands on
});
/** Flat and long, pointed in front, with round edges, and the nose bent up a little. The nose is at +z. */
function shape() {
  const N = 44, M = 16, P = [], U = [], ix = []; for (let i = 0; i <= N; i++) { const t = -1 + (2 * i) / N, a = Math.abs(t), w = WIDE * Math.pow(Math.max(0, 1 - Math.pow(a, t > 0 ? 2.3 : 3.6)), 0.52) + 0.002, y = 0.13 * Math.max(0, t) ** 3.2 + 0.035 * Math.max(0, -t) ** 3, h = 0.058 * (1 - 0.55 * a ** 6);
    for (let j = 0; j < M; j++) { const b = (j / M) * Math.PI * 2, c = Math.cos(b), s = Math.sin(b), x = w * Math.sign(c) * Math.pow(Math.abs(c), 0.55); P.push(x, DECK - 0.058 + y + h * Math.sign(s) * Math.pow(Math.abs(s), 0.6), t * LONG); U.push(0.5 + x / (2 * WIDE), 0.5 + t * 0.5); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + ((j + 1) % M); ix.push(a, b, a + M, b, b + M, a + M); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export class Board extends Toy {
  exit = 'Get off'; free = true;
  constructor(level) {
    super(level, 'board'); const g = (this.g = new THREE.Group()), add = (geo, color, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.7 })); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
    const body = new THREE.Mesh(shape(), new THREE.MeshStandardMaterial({ map: paint(), roughness: 0.34 })); body.castShadow = body.receiveShadow = true; g.add(body); add(new THREE.BoxGeometry(0.012, 0.13, 0.17), 0x2b2f33, 0, -0.03, -1.2, 0.3); for (const r of [0.07, 0.085]) add(new THREE.TorusGeometry(r, 0.006, 6, 26), 0x2b2f33, 0.08, DECK + 0.012, -1.02, Math.PI / 2); // its line, rolled up
    g.rotation.order = 'YXZ'; level.scene.add(g); this.pos = new V(HOME, 0, -20); this.yaw = Math.PI; this.v = this.w = this.tip = this.list = this.beat = this.stuck = 0; this.home = true; this.#home();
  }
  /** Where the water begins at the beach, with the tail on the side of the sand and the nose out to sea */
  #home() { const L = this.level; for (let z = -15.5; z > -24; z -= 0.1) if (L.heightAt(HOME, z) - SEA < L.tide.y - 0.3) { this.pos.set(HOME, this.pos.y, z - 0.7); break; } this.yaw = Math.PI - 0.12; this.home = true; }
  markers() { return [{ pos: this.pos, label: 'A paddleboard' }]; }
  target(p) { const d = this.from_(p.pos); return d < 2.9 && p.grounded && p.pos.y - this.pos.y < 1.6 ? { pos: this.near_(p.pos), label: 'Hop on the paddleboard', range: 4, act: () => this.#board(p) } : null; }
  /** The nearest point of its middle line */
  near_(q) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), t = clamp((q.x - this.pos.x) * s + (q.z - this.pos.z) * c, -1.3, 1.3); return new V(this.pos.x + s * t, this.pos.y + 0.2, this.pos.z + c * t); }
  /** How far something is from there */
  from_(q) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), dx = q.x - this.pos.x, dz = q.z - this.pos.z, t = clamp(dx * s + dz * c, -1.3, 1.3); return Math.hypot(dx - s * t, dz - c * t); }
  #board(p) { this.from = p.pos.clone(); this.t = 0; this.off = null; this.home = false; this.order = p.model.group.rotation.order; p.attach(this); this.game.audio.jump(); if (!this.told) { this.told = true; this.game.hud.hint('She paddles with her front paws. Space to get off', 4.5); } }
  /** Height of the water here, in the world */
  water(x, z) { return SEA + this.level.tide.surf(x, z, this.level.heightAt(x, z) - SEA); }
  seat(out) { return this.g.localToWorld(out.set(0, DECK, 0.55)); }

  control(dt, p, input, mv) {
    const L = this.level, G = this.game, A = G.audio; this.t += dt; p.grounded = true; p.speed = this.v; p.hostSpeed = 0; if (this.off) return this.#leap(dt, p); const u = smooth(0, HOP, this.t);
    if (u >= 1) {
      if (!this.sat) { this.sat = true; this.tip += 0.08; L.water.ripple(this.pos.x, this.pos.z, 1); A.hiss({ f0: 700, f1: 260, t: 0.35, g: 0.10, q: 0.7 }); }
      const go = mv.mag > 0.1, want = go ? Math.atan2(mv.x, mv.z) : this.yaw, d = wrapAngle(want - this.yaw); this.w = damp(this.w, go ? clamp(d * 2.2, -1.9, 1.9) : 0, 3.2, dt); this.v = damp(this.v, go ? (input.is('sprint') ? FAST : PUSH) * mv.mag * smooth(0.1, 0.9, Math.cos(d)) : 0, go ? (Math.cos(d) < 0.6 ? 2.4 : 1.1) : 0.55, dt);
      // One paw on the left, then one on the right, each a little push
      if (go) { this.beat += dt * (input.is('sprint') ? 2.7 : 2); if (this.beat > 1) { this.beat -= 1; p.model.startSwat(); this.side = p.model.swatSide; this.v += 0.22; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), k = this.side * 0.40; tmp.set(this.pos.x + s * 0.95 + c * k, this.pos.y + 0.03, this.pos.z + c * 0.95 - s * k); G.particles.splash(tmp, 5); L.water.ripple(tmp.x, tmp.z, 0.45); A.hiss({ f0: 900, f1: 1900, t: 0.16, g: 0.06, q: 0.7 }); } } else this.beat = 0.9;
      this.lean = damp(this.lean || 0, go ? (this.side || 0) * 0.5 : 0, 7, dt); this.still = go || this.v > 0.5 ? 0 : (this.still || 0) + dt; p.pose = go ? 'stalk' : this.still > 7 ? 'loaf' : this.still > 1.2 ? 'sit' : 'stand'; p.happy = Math.max(p.happy, 0.3); this.#sail(dt);
      if (this.warn > 0) this.warn -= dt; if (this.t > HOP + 0.3 && input.hit('jump')) { const to = this.#ashore(mv); if (to) { this.off = { from: p.pos.clone(), to, t: 0 }; A.jump(); } else if (this.warn > 0) { this.warn = 0; p.vel.set(mv.x * 1.5, 3.4, mv.z * 1.5); return false; } else { this.warn = 3; G.hud.hint('There is only water here. Space again to jump in anyway', 3); } }
    }
    this.#float(dt); this.seat(tmp); p.pos.copy(tmp); if (u < 1) { p.pos.lerpVectors(this.from, tmp, u); p.pos.y += Math.sin(u * Math.PI) * 0.4; p.pose = 'rise'; } p.yaw = dampAngle(p.yaw, this.yaw + (this.lean || 0), 9, dt); const R = p.model.group.rotation; R.order = 'YXZ'; R.x = this.g.rotation.x * u; R.z = this.g.rotation.z * u; return true;
  }
  #leap(dt, p) { const o = this.off, u = Math.min(1, (o.t += dt) / 0.5), R = p.model.group.rotation; this.v = damp(this.v, 0, 2, dt); this.#float(dt); p.pos.lerpVectors(o.from, o.to, u); p.pos.y += Math.sin(u * Math.PI) * (0.35 + Math.max(0, o.to.y - o.from.y) * 0.3); p.yaw = dampAngle(p.yaw, Math.atan2(o.to.x - o.from.x, o.to.z - o.from.z), 12, dt); p.pose = u < 0.5 ? 'rise' : 'fall'; R.x *= 0.8; R.z *= 0.8; if (u < 1) return true; p.vel.set(0, 0, 0); p.safe.copy(o.to); return false; }
  /** The nearest spot to jump to, dry or hardly wet, and first of all the one she looks at */
  #ashore(mv) {
    const L = this.level, ph = L.physics, a0 = mv.mag > 0.1 ? Math.atan2(mv.x, mv.z) : this.yaw; this.seat(tmp); const { x, y, z } = tmp; for (const r of [1.1, 1.6, 2.2, 2.8, 3.4]) for (let i = 0; i < 16; i++) { const a = a0 + ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI) / 8, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, g = ph.ground(X, Z, 1e4).y; if (g - y > 2.9 || g < this.water(X, Z) - 0.07 || g < SEA + L.tide.y - 0.02 || ph.resolve(new V(X, g, Z), 0.2, 0.5, 0.3)) continue; if (g - L.heightAt(X, Z) < 0.15 && L.terrain.slopeAt(X, Z) > 0.8) continue; return new V(X, g, Z); } return null;
  }
  /** Where it goes. The ground, the stones and the docks push it back where they touch it */
  #sail(dt) {
    const P = this.pos, L = this.level, s = Math.sin((this.yaw += this.w * dt)), c = Math.cos(this.yaw), far = P.x < AREA.x0 || P.x > AREA.x1 || P.z < AREA.z0; P.x += s * this.v * dt; P.z += c * this.v * dt; if (far) { P.x = clamp(P.x, AREA.x0 - 1, AREA.x1 + 1); P.z = Math.max(P.z, AREA.z0 - 1); this.v = damp(this.v, 0.3, 4, dt); if (!(this.tugT > L.time)) { this.tugT = L.time + 12; this.game.hud.hint('The current is too strong out here', 3); } }
    let hit = 0; for (const [a, b] of FEEL) { const x = P.x + s * a + c * b, z = P.z + c * a - s * b; if (this.level.physics.ground(x, z, 1e4).y < SEA + L.tide.y - 0.07) continue; const l = Math.hypot(a, b), k = Math.min(1, dt * 9) * 0.2; P.x -= ((s * a + c * b) / l) * k; P.z -= ((c * a - s * b) / l) * k; if (Math.abs(a) < 1) this.w += -Math.sign(b) * Math.sign(a) * dt; hit = 1; } if (hit) { this.v = damp(this.v, 0, 7, dt); if (!this.stuck) this.game.audio.hiss({ f0: 500, f1: 240, t: 0.22, g: 0.07, q: 1.2 }); } this.stuck = hit;
  }
  /** Up and down with the water, the nose over every wave */
  #float(dt) {
    const P = this.pos, s = Math.sin(this.yaw), c = Math.cos(this.yaw), h = Math.max(this.water(P.x, P.z), this.level.heightAt(P.x, P.z) + 0.02), f = this.water(P.x + s * 1.3, P.z + c * 1.3), b = this.water(P.x - s * 1.3, P.z - c * 1.3), t = this.level.time; this.y = damp(this.y ?? h, h, 7, dt); P.y = this.y; this.tip = damp(this.tip, clamp(-Math.atan2(f - b, 2.6), -0.3, 0.3) - this.v * 0.008, 4, dt); this.list = damp(this.list, (this.lean || 0) * 0.07 + this.w * 0.05, 5, dt); const k = this.home ? 0.4 : 1;
    this.g.position.copy(P).y -= 0.035; this.g.rotation.set(this.tip + Math.sin(t * 1.1) * 0.012 * k, this.yaw, this.list + Math.sin(t * 0.83 + 1) * 0.02 * k); this.g.updateMatrixWorld(true); this.wake = (this.wake || 0) - dt * this.v; if (this.wake < 0) { this.wake = 1.5; this.level.water.ripple(P.x - s * 1.5, P.z - c * 1.5, 0.3); }
  }
  released(p) { const R = p.model.group.rotation; R.x = R.z = 0; R.order = this.order; this.off = null; this.sat = false; this.lean = 0; }
  update(dt) {
    if (this.cat.host === this) return; const p = this.cat.pos, cam = this.game.camera.position, d = Math.hypot(this.pos.x - p.x, this.pos.z - p.z), e = Math.hypot(this.pos.x - cam.x, this.pos.z - cam.z); this.g.visible = e < 220; this.v = damp(this.v, 0, 1, dt); this.w = damp(this.w, 0, 2, dt);
    if (!this.home && d > 45 && e > 45 && Math.hypot(p.x - HOME, p.z + 20) > 30) this.#home(); if (e > 120) return; if (this.home) { if ((this.look = (this.look || 0) - dt) < 0) { this.look = 0.4; this.#home(); } } else if (this.v > 0.02) this.#sail(dt); this.#float(dt);
  }
}
