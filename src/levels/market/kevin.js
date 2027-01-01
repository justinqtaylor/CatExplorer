import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth } from '../../core/util.js';
import { Kevin } from '../../entities/kevinBuddy.js';
import { sigh, sniffs, whimper } from '../../entities/kevinMoves.js';
import { Toy } from '../toy.js';
import { LIGHT } from './light.js';
import { stuff } from './matter.js';
import { spot } from './stalls.js';

// The town is letting off rockets tonight, and there is a dog who cannot bear it. He has crept under a table with jam, at the side of the candle hut, and shakes.
// She creeps in to him, but only while it is quiet: when a rocket goes up she has to keep still, or he shrinks back. Nose to nose he makes up his mind about her. Then she lies down beside him, and every time
// it bangs she can press close to him, until he has stopped shaking. After that it takes a quiet moment to lead him out. How far that has got is in the notes: kev_near, kev_calm.

const V = THREE.Vector3, tmp = new V(), tm2 = new V(), PI = Math.PI, rnd = (a, b) => a + (b - a) * Math.random(), M = { x: 65.9, y: 0, z: -31.1, yaw: -1.8 }, W = 0.85, D = 0.55, TOP = 0.9;
/** Places under the table, to the left and to the front of its middle. She comes from the open end */
const HIS = [-0.3, -0.14], ENTRY = [1.4, 0.2], HERS = [0.17, -0.06], TURN = 0.8, OUT = [-0.5, 2.85];

/** A trestle table with a linen cloth over it, and on it what somebody has cooked in autumn */
function table(level) {
  const g = new THREE.Group(), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; }, R = rng(11), wood = stuff(5, { color: 0xb98a55, gloss: 0.3, scale: 0.8 }), dark = stuff(6, { color: 0x6b4a30, gloss: 0.3, scale: 0.8 }), linen = stuff(13, { color: 0xe9dfca, gloss: 0, scale: 3.3, relief: 1.1 }), hem = stuff(13, { color: 0x8e2a22, gloss: 0, scale: 3.3, relief: 1.1 }); for (const m of [linen, hem]) { m.side = THREE.DoubleSide; m.defines = { ...m.defines, MK_CLOTH: '' }; }
  const beam = (a, b, w, m) => { const d = tm2.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), o = add(new THREE.BoxGeometry(w, l, w * 0.7), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.quaternion.setFromUnitVectors(tmp.set(0, 1, 0), d.divideScalar(l)); return o; };
  for (const s of [-1, 1]) { for (const e of [-1, 1]) beam([s * 0.62, 0, e * 0.45], [s * 0.62, TOP - 0.05, e * 0.2], 0.05, wood); beam([s * 0.62, 0.62, -0.3], [s * 0.62, 0.62, 0.3], 0.04, wood); } add(new THREE.BoxGeometry(W * 2, 0.035, D * 2), wood, 0, TOP - 0.02, 0);
  // The cloth: flat on top, then hanging in soft folds, round the corners as well. Long behind and at one end, short where people stand. path: [x, z] from corner to corner, r: round corners
  const cloth = (path, drop, more = 0, band = 0) => {
    const r = 0.035, P = []; path.forEach(([x, z], i) => { const a = path[i - 1], b = path[i + 1], dir = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }; if (!a || !b) { const d = a ? dir(a, path[i]) : dir(path[i], b); P.push([x, z, -d[1], d[0]]); return; } const u = dir(a, path[i]), w = dir(path[i], b); for (let j = 0; j <= 6; j++) { const t = (j / 6) * PI / 2, c = Math.cos(t), s = Math.sin(t), nx = -u[1] * c - w[1] * s, nz = u[0] * c + w[0] * s, ox = x + (u[1] + w[1]) * r, oz = z - (u[0] + w[0]) * r; P.push([ox + nx * r, oz + nz * r, nx, nz]); } });
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = L[L.length - 1], n = Math.round(len * 70), k = band ? 2 : 12, p = [], u = [], ix = []; let q = 0; for (let j = 0; j <= k; j++) { q = 0; for (let i = 0; i <= n; i++) { const s = (i / n) * len; while (q < P.length - 2 && L[q + 1] < s) q++; const f = clamp((s - L[q]) / (L[q + 1] - L[q])), A = P[q], B = P[q + 1], nx = lerp(A[2], B[2], f), nz = lerp(A[3], B[3], f), hem = drop - 0.012 * Math.cos(s * 15) * (drop < 0.5 ? 1 : 0.4), y = band ? hem - 0.026 - (1 - j / k) * band : (j / k) * hem, v = y / drop, w = (Math.sin(s * 15 + path[0][0]) * 0.7 + 0.55 * Math.sin(s * 24.7 + 2) + 0.3 * Math.sin(s * 41)) * (0.012 + 0.02 * drop) * v ** 0.7 + 0.006 + 0.02 * v + more; p.push(lerp(A[0], B[0], f) + nx * w, TOP + 0.004 - y, lerp(A[1], B[1], f) + nz * w); u.push(s, y); } }
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  const flatTop = new THREE.PlaneGeometry(W * 2 + 0.012, D * 2 + 0.012, 24, 12).rotateX(-PI / 2); { const a = flatTop.attributes; for (let i = 0; i < a.uv.count; i++) a.uv.setXY(i, a.position.getX(i), a.position.getZ(i)); } add(flatTop, linen, 0, TOP + 0.004, 0);
  const short = [[-W - 0.004, D], [W, D], [W, -D - 0.004]], long = [[W - 0.07, -D], [-W, -D], [-W, D - 0.05]]; add(cloth(long, 0.86), linen); add(cloth(short, 0.3, 0.004), linen); add(cloth(short, 0.3, 0.0065, 0.034), hem);
  // Two low steps with jars: plum, apricot, rose hip, sour cherry, quince
  for (const [z, h] of [[-0.36, 0.17], [-0.16, 0.085]]) add(new THREE.BoxGeometry(1.5, h, 0.2), dark, -0.04, TOP + h / 2 + 0.005, z); const V2 = (a) => a.map(([r, y]) => new THREE.Vector2(r, y)), jar = new THREE.LatheGeometry(V2([[0, 0], [0.036, 0], [0.041, 0.006], [0.042, 0.075], [0.038, 0.086], [0.032, 0.09]]), 22), lid = new THREE.LatheGeometry(V2([[0, 0.022], [0.03, 0.0215], [0.036, 0.016], [0.0375, 0.004], [0.036, 0], [0.047, -0.016], [0.05, -0.021]]), 26), label = new THREE.CylinderGeometry(0.0426, 0.0426, 0.036, 12, 1, true, -0.62, 1.24);
  { const q = lid.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < -0.01) { const a = Math.atan2(q.getX(i), q.getZ(i)), k = 1 + 0.07 * Math.sin(a * 9); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } lid.computeVertexNormals(); }
  const list = []; for (const [z, y, n] of [[-0.36, 0.175, 13], [-0.16, 0.09, 13]]) for (let i = 0; i < n; i++) if (R() > 0.1) list.push([-0.72 + i * 0.114 + (R() - 0.5) * 0.014, TOP + y, z + (R() - 0.5) * 0.02, (R() - 0.5) * 0.5, Math.floor(i / 2.7 + (y > 0.1 ? 0 : 2)) % 5]); for (let i = 0; i < 5; i++) list.push([-0.62 + (i % 3) * 0.105 + (i > 2 ? 0.05 : 0), TOP + 0.005, 0.1 + (i > 2 ? 0.1 : 0), R() - 0.5, 3]);
  const many = (geo, m, y, tint) => { const o = new THREE.InstancedMesh(geo, m, list.length), e = new THREE.Object3D(), k = new THREE.Color(); list.forEach(([x, h, z, a, s], i) => { e.position.set(x, h + y, z); e.rotation.y = a; e.updateMatrix(); o.setMatrixAt(i, e.matrix); if (tint) o.setColorAt(i, k.set(tint[s])); }); o.frustumCulled = false; g.add(o); };
  many(jar, new THREE.MeshStandardMaterial({ roughness: 0.07, envMapIntensity: 1.3 }), 0, [0x24081a, 0xa85a0c, 0x6a1408, 0x3c040e, 0x9a6a14]); many(lid, stuff(13, { color: 0xffffff, gloss: 0, scale: 0.6 }), 0.09, [0x9a2b24, 0xd9cdb2, 0x2f5a3a, 0xd9cdb2, 0x9a2b24]); many(label, new THREE.MeshStandardMaterial({ color: 0xe6dcc2, roughness: 0.9 }), 0.042);
  // A basket of apples, and a slate that says what it is
  const basket = new THREE.LatheGeometry(V2([[0, 0.008], [0.12, 0.008], [0.135, 0.02], [0.165, 0.1], [0.17, 0.112], [0.16, 0.112], [0.152, 0.1], [0.125, 0.03]]), 40); { const q = basket.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getX(i), q.getZ(i)), k = 1 + 0.025 * Math.sin(a * 20 + Math.floor(q.getY(i) * 60) * PI); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } basket.computeVertexNormals(); } add(basket, stuff(5, { color: 0x8f6234, gloss: 0.2, scale: 1.4, relief: 1.2 }), 0.5, TOP + 0.004, 0.2);
  const apple = new THREE.SphereGeometry(0.041, 20, 16); { const q = apple.attributes.position, col = []; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), r = Math.hypot(x, z) / 0.041; q.setY(i, y * 0.9 - (y > 0 ? 0.013 : -0.007) * Math.max(0, 1 - r * 2.2) ** 2); const s = clamp(0.5 + 0.5 * Math.sin(Math.atan2(x, z) + 0.4) + 0.12 * Math.sin(Math.atan2(x, z) * 23)); col.push(lerp(0.55, 0.36, s), lerp(0.36, 0.03, s), lerp(0.08, 0.03, s)); } apple.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); apple.computeVertexNormals(); } const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }), pile = new THREE.InstancedMesh(apple, skin, 13), e = new THREE.Object3D(); for (let i = 0; i < 13; i++) { const up = i > 8, a = up ? (i - 9) * 1.57 + 0.4 : i ? (i - 1) * 0.785 : 0, r = up ? 0.05 : i ? 0.108 : 0; e.position.set(0.5 + Math.sin(a) * r, TOP + (up ? 0.147 : 0.088), 0.2 + Math.cos(a) * r); e.rotation.set(R() * 1.2 - 0.6, R() * 6, R() * 1.2 - 0.6); e.updateMatrix(); pile.setMatrixAt(i, e.matrix); } g.add(pile);
  const s = document.createElement('canvas'); s.width = 256; s.height = 176; { const x = s.getContext('2d'); x.fillStyle = '#23262a'; x.fillRect(0, 0, 256, 176); x.fillStyle = '#e9e6dc'; x.textAlign = 'center'; x.font = 'italic 46px Georgia, serif'; x.fillText('Dulceață', 128, 74); x.font = '27px Georgia, serif'; x.fillText('prune · caise · gutui', 128, 124); } const face = new THREE.CanvasTexture(s); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 4; const slate = add(new THREE.BoxGeometry(0.25, 0.172, 0.01), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: face, roughness: 0.85 }), wood], 0.06, TOP + 0.088, 0.36); slate.rotation.x = -0.24;
  // Underneath it is dark, see roofed() in light.js
  LIGHT.uRoofA.value.set(M.x, M.z, Math.cos(M.yaw), Math.sin(M.yaw)); LIGHT.uRoofB.value.set(W, D, M.y + TOP - 0.03);
  g.position.set(M.x, M.y, M.z); g.rotation.y = M.yaw; level.scene.add(g); const ph = level.physics, box = (x, z, hx, hz, bottom, top) => { spot(M, x, 0, z, tmp); return ph.addBox({ x: tmp.x, z: tmp.z, hx, hz, yaw: M.yaw, bottom: M.y + bottom, top: M.y + top }); }; box(0, 0, W, D, TOP - 0.06, TOP + 0.004); box(-0.04, -0.26, 0.76, 0.2, TOP, TOP + 0.24); box(0.5, 0.2, 0.17, 0.17, TOP, TOP + 0.17); return g;
}

/** Rockets over the roofs behind the market. First they whistle, then there is a flash, and then the bang. */
class Rockets {
  constructor(level) { this.level = level; this.game = level.game; this.up = []; this.t = 26; this.left = 0; this.flash = new THREE.Color(); }
  /** One goes up. bang(): what happens then */
  fire(bang) {
    const a = rnd(-0.9, 0.35), r = rnd(62, 84); this.up.push({ t: 0, T: rnd(1.25, 1.55), x: M.x + Math.cos(a) * r, z: M.z + Math.sin(a) * r, y: rnd(40, 54), c: [[4.6, 2.7, 0.8], [4.4, 0.7, 0.45], [0.8, 3.6, 1.2], [3.2, 3.2, 4], [4.6, 1.5, 3]][Math.floor(rnd(0, 5))], bang }); const A = this.game.audio; if (A.ctx) { A.tone({ f: 620, f1: 1900, t: 1.25, g: 0.028, wet: 1, a: 0.12 }); A.hiss({ f0: 1500, f1: 3400, t: 1.2, g: 0.026, q: 1.4, wet: 1 }); }
  }
  get rising() { return this.up.length > 0; }
  update(dt) {
    const P = this.game.particles, A = this.game.audio; for (const k of this.up) { const was = k.t; k.t += dt; const u = k.t / k.T; if (u < 1) { const y = 12 + (k.y - 12) * (1 - (1 - u) ** 2); if (Math.floor(k.t * 40) !== Math.floor(was * 40)) P.emit({ x: k.x + rnd(-0.2, 0.2), y, z: k.z + rnd(-0.2, 0.2), vy: -2, drag: 1, life: 0.5, size: 0.7, r: 3, gr: 1.8, b: 0.8, a: 0.9 }); continue; }
      const [r, g, b] = k.c; for (let i = 0; i < 95; i++) { const h = rnd(-1, 1), w = rnd(0, 6.283), v = rnd(15, 19) * (i % 4 ? 1 : 0.55), q = Math.sqrt(1 - h * h); P.emit({ x: k.x, y: k.y, z: k.z, vx: Math.cos(w) * q * v, vy: h * v, vz: Math.sin(w) * q * v, g: -3.4, drag: 1.7, life: rnd(1.3, 2.2), size: rnd(0.55, 0.95), r, gr: g, b, a: 1 }); }
      this.flash.setRGB(r, g, b).multiplyScalar(0.034); k.done = true; const near = 0.75; A.tone({ f: 105, f1: 34, t: 0.62, g: 0.42 * near, wet: 1, a: 0.003 }); A.hiss({ f0: 520, f1: 130, t: 0.6, g: 0.34 * near, q: 0.5, wet: 1 }); for (let i = 0; i < 9; i++) A.hiss({ f0: rnd(1800, 3600), t: 0.03, g: 0.03, q: 1.2, delay: rnd(0.35, 1.1), wet: 1 }); k.bang?.(); this.game.buddies.noise(0.8); }
    if (this.up.some((k) => k.done)) this.up = this.up.filter((k) => !k.done); this.flash.multiplyScalar(Math.exp(-3.6 * dt)); LIGHT.uBurst.value.setRGB(this.flash.r, this.flash.g, this.flash.b);
  }
}

export class UnderTable extends Toy {
  exit = 'Climb out';
  constructor(level) {
    super(level, 'kevin'); const x = M.x, z = M.z; M.y = level.heightAt(x, z); this.table = table(level); this.rockets = new Rockets(level); this.quiet = 7; this.volley = 0; this.shake = this.game.noted('kev_calm') ? 0 : 1; this.fright = 0; this.lx = HIS[0]; this.at = (a, y = 0, out = new V()) => { spot(M, a[0], y, a[1], out); out.y = level.heightAt(out.x, out.z) + y; return out; }; this.mouth = this.at(ENTRY); this.mid = this.at([0.2, 0.3], 0.3); this.view = { yaw: M.yaw + 0.3, pitch: 0.05, dist: 2.35, dip: 0, look: this.at([0.2, 0.1], 0.36) }; this.face = new V(); this.nose = new V(); this.hers = new V(); this.how = {};
    const k = (this.k = this.game.kevin ||= new Kevin(this.game)); this.won = this.game.pockets.has('kevin'); if (!this.won) { k.held = true; k.group.visible = true; this.block = level.physics.addCylinder({ x: this.at(HIS).x, z: this.at(HIS).z, r: 0.45, bottom: M.y - 0.2, top: M.y + 0.6, tag: 'nocam' }); this.wait = 0; }
  }
  get stands() { return true; }
  get buddy() { return !this.won; }
  markers() { return this.won ? [] : [{ pos: this.mid, label: this.game.noted('kev_near') ? 'The dog under the table' : 'Somebody under the table' }]; }
  target(p) {
    if (this.won || this.lead || this.rest > 0) return null; const a = p.pos.distanceTo(this.mouth), b = p.pos.distanceTo(this.at([0.2, 0.9], 0, tmp)); if (Math.min(a, b) > 1.25 || p.pos.y > M.y + 0.5) return null; const near = this.game.noted('kev_near'); return { pos: this.mid, label: near ? 'Creep back under the table' : this.met ? 'Creep under the table' : 'Look under the table', range: 2.2, weight: -0.2, act: () => this.#in(p) };
  }
  #in(p) { this.level.errand.rest(p); this.met = true; this.from = p.pos.clone(); this.yaw0 = p.yaw; this.t = 0; this.phase = 'in'; this.back = 0; this.moved = 9; const G = this.game; this.x = ENTRY[0]; p.attach(this); G.hud.hush(); if (!G.noted('kev_near')) G.hud.hint('A dog, and he is shaking all over. Creep closer while it is quiet, and keep still when a rocket goes up', 7); }
  /** Nose to nose with him, at last */
  #touch(p) {
    const G = this.game; this.phase = 'nose'; this.t = 0; this.need = null; sniffs(G.audio, 1, 4); this.level.later(1.1, () => { if (p.host !== this) return; this.need = 2; this.tier = 1; this.k.dog.tiltTo = 0.3; G.audio.trill(); if (!G.noted('kev_near')) { G.note('kev_near'); this.earn(4, 'Nose to nose', this.mid); } this.t = 0; this.phase = 'turn'; });
  }
  #calm(p) { const G = this.game; this.phase = 'calm'; this.t = 0; this.shake = 0; G.note('kev_calm'); this.earn(4, 'He has stopped shaking', this.mid); sigh(G.audio, 1.4); G.hud.hint('He is calm now, so lead him out when it is quiet', 6); }
  /** Out she goes, and he comes after her if the moment is right. If it is not, he needs another one */
  #leadOut(p) {
    const late = this.rockets.rising || this.quiet < 2.5; this.lead = 'go'; this.tier = late ? 0 : 2; this.phase = 'out'; this.t = 0; this.from = p.pos.clone(); if (!late) this.quiet = Math.max(this.quiet, 14);
  }

  control(dt, p, input, mv) {
    const G = this.game, s = Math.sin(G.rig.yaw), c = Math.cos(G.rig.yaw); this.t += dt; const t = this.t, toward = M.yaw - PI / 2, ax = Math.cos(M.yaw), az = -Math.sin(M.yaw), left = mv.x * ax + mv.z * az, near = mv.x * s + mv.z * c; p.hostSpeed = 0; this.moved += dt; { const S = this.phase, e = 1 - Math.exp(-2.2 * dt), far = S === 'out' || S === 'wait'; this.view.look.lerp(this.at(far ? [-0.1, 1.75] : [['in', 'creep', 'nose'].includes(S) ? 0.42 : 0.12, 0.1], 0.36, tm2), e); this.view.dist = lerp(this.view.dist, far ? 3 : 2.35, e); }
    const leave = !['out', 'nose', 'wait'].includes(this.phase) && !this.lead && t > 0.9 && (input.hit('jump') || (this.back = left > 0.5 || (near > 0.7 && this.phase !== 'beside') || (mv.mag > 0.5 && ['beside', 'calm', 'turn'].includes(this.phase)) ? this.back + dt : 0) > 0.3); if (leave) return this.#off(p);
    if (this.phase === 'in') { const u = smooth(0, 0.8, t); this.at([this.x, ENTRY[1]], 0, tmp); p.pos.lerpVectors(this.from, tmp, u); p.yaw = dampAngle(p.yaw, toward, 7, dt); p.pose = u < 0.7 ? 'walk' : 'stalk'; p.hostSpeed = u < 1 ? 1 : 0; if (t > 0.9) { this.phase = G.noted('kev_near') ? 'turn' : 'creep'; this.t = 0; if (this.phase === 'turn') { this.need ??= 2; this.fast = true; } } return true; }
    if (this.phase === 'creep') {
      p.yaw = dampAngle(p.yaw, toward, 6, dt); p.pose = 'stalk'; const go = mv.mag > 0.3 && left < 0.5; if (go && this.fright < 0.5) { p.hostSpeed = 0.5; this.x -= 0.105 * dt; this.moved = 0; if ((this.pat = (this.pat || 0) - dt) < 0) { this.pat = 0.5; G.audio.step('snow'); } } if (this.slip > 0) { const k = Math.min(this.slip, dt * 0.5); this.slip -= k; this.x = Math.min(ENTRY[0], this.x + k); p.hostSpeed = 0.6; } this.at([this.x, ENTRY[1]], 0, p.pos); p.lookAt = null;
      const L = p.model.lookT; L.yaw = 0; if (this.x < 0.73) this.#touch(p); return true;
    }
    if (this.phase === 'nose') { p.pose = 'stalk'; p.yaw = dampAngle(p.yaw, toward, 6, dt); return true; }
    if (this.phase === 'turn') { const u = smooth(0.2, 1.7, t), x0 = this.fast ? ENTRY[0] : this.x; this.at([lerp(x0, HERS[0], u), lerp(ENTRY[1], HERS[1], u) + Math.sin(u * PI) * 0.24], 0, p.pos); p.yaw = dampAngle(p.yaw, u < 0.06 ? toward : M.yaw + 0.2, 5, dt); p.pose = u < 1 ? 'stalk' : 'loaf'; p.hostSpeed = u > 0 && u < 1 ? 0.6 : 0; if (t > 2.1) { this.t = 0; this.fast = false; if (this.shake <= 0) { this.phase = 'calm'; } else { this.phase = 'beside'; this.got = 0; this.full = this.need; G.hud.hint('Stay with him, and press close when it bangs', 5); } } return true; }
    this.at(HERS, 0, tmp); p.model.purr = damp(p.model.purr || 0, this.phase === 'out' ? 0 : 1, 1.2, dt);
    if (this.phase === 'beside' || this.phase === 'calm') { p.pos.x = damp(p.pos.x, tmp.x, 6, dt); p.pos.z = damp(p.pos.z, tmp.z, 6, dt); p.yaw = dampAngle(p.yaw, M.yaw + 0.2, 5, dt); p.pose = 'loaf'; }
    if (this.phase === 'beside') { this.close = Math.max(0, (this.close || 0) - dt); if (this.rockets.rising && !this.close) G.hud.prompt('Press close to him'); if (input.hit('act') && !this.close) { this.close = 2.6; G.audio.trill(); } if (this.shake <= 0.02 && t > 1) this.#calm(p); return true; }
    if (this.phase === 'calm') { if (!this.lead && t > 1.6) { G.hud.prompt('Lead him out'); if (input.hit('act')) this.#leadOut(p); } return true; }
    if (this.phase === 'out') { const u = clamp(t / 2.9), k = u < 0.32 ? u / 0.32 : (u - 0.32) / 0.68, a = this.at(u < 0.32 ? [0.5, 0.8] : OUT, 0, tmp); p.pos.lerpVectors(u < 0.32 ? this.from : this.at([0.5, 0.8], 0, tm2), a, k); p.pos.y = this.level.heightAt(p.pos.x, p.pos.z); p.yaw = dampAngle(p.yaw, Math.atan2(a.x - p.pos.x, a.z - p.pos.z), u < 0.98 ? 7 : 0, dt); p.pose = u < 0.3 ? 'stalk' : 'walk'; p.hostSpeed = 1.2; if (u < 1) return true; this.#comes(); return true; }
    // She stands there and looks round for him. If she would rather go on, he finds her
    if (this.phase === 'wait') { p.pose = t > 1.6 ? 'sit' : 'stand'; p.yaw = dampAngle(p.yaw, Math.atan2(this.k.pos.x - p.pos.x, this.k.pos.z - p.pos.z) + 0.5, 4, dt); if (!this.lead || (t > 0.5 && mv.mag > 0.4) || input.hit('jump')) { p.vel.set(0, 0, 0); return false; } return true; }
    return true;
  }
  #off(p) { const o = this.at([Math.max(0.9, this.x || 0.9), 1.15], 0, tmp); p.vel.set((o.x - p.pos.x) * 2.2, 2, (o.z - p.pos.z) * 2.2); return false; }
  released(p) { this.rest = 0.8; p.model.purr = 0; p.hostSpeed = 0; this.phase = null; if (this.lead === 'go') this.#comes(); this.need = this.need && Math.max(1, this.need); }

  // ---- And now he
  #comes() { this.phase = 'wait'; this.t = 0; this.lead = this.tier ? 'comes' : 'peeks'; this.c = 0; }
  /** What he does while she is not with him or on the way out. Gives back how he looks */
  update(dt) {
    const G = this.game, p = this.cat, k = this.k, L = this.level, play = G.state === 'play'; this.rest = Math.max(0, (this.rest || 0) - dt); this.rockets.update(dt); if (play) this.#sky(dt, p); if (this.won) { this.#home(dt, p); return; }
    const d = p.pos.distanceTo(this.mid); k.group.visible = d < 45 && G.state !== 'title'; if (d > 45) return; this.fright = Math.max(0, this.fright - dt * 0.42); const with_ = p.host === this, H = this.how, near = G.noted('kev_near'), sh = Math.max(this.shake * 0.75, this.fright);
    if (this.lead === 'comes' || this.lead === 'peeks') return this.#out(dt, p);
    // He can be heard before he can be seen, and from further off by somebody who is looking for him
    const looks = L.log.followed?.id === 'kevin', reach = looks ? 26 : 11; if (play) G.audio.hark(with_ ? 0 : smooth(reach * 0.55, reach, d));
    if (play && !with_ && (this.cry = (this.cry ?? 2) - dt) < 0) { this.cry = looks ? rnd(2.4, 4.2) : rnd(5, 9); const g = smooth(reach, 2, d); if (g > 0.03) G.audio.from(this.mid, () => whimper(G.audio, 0.25 + 0.65 * g)); }
    // Somebody comes running: he makes himself smaller still
    if (!with_ && !near && d < 2.6 && p.speed > 3.4 && this.fright < 0.4) { this.fright = 1; whimper(G.audio, 0.7); } if (!this.told && play && d < 8 && !p.host) { this.told = true; G.note('kev_heard'); G.hud.hint('Somebody is whimpering under the small table between the candles and the sleeping dog', 6); }
    this.lx = damp(this.lx, HIS[0] - 0.12 * this.fright * (with_ && this.phase !== 'beside' ? 1 : 0.3) + (this.phase === 'beside' && this.close ? 0.045 : 0), 7, dt); this.at([this.lx, HIS[1]], 0, k.pos); p.model.group.visible && p.model.noseWorld?.(this.face); const sees = with_ || (d < 3.5 && this.fright < 0.3), calm = this.shake <= 0;
    H.pose = calm ? (this.phase === 'calm' && this.t > 1.2 ? 'chin' : 'down') : 'cower'; H.lying = calm; H.look = sees && !(this.close > 0 && this.fright > 0.1) ? this.face : null; H.nose = this.phase === 'nose' && this.t > 0.3 ? this.nose.copy(this.face).lerp(k.pos, 0.07) : null; H.shiver = clamp(sh * 1.15); H.wag = calm ? 0.35 : this.tier > 1 && with_ ? 0.15 : 0; H.eyes = this.fright > 0.6 ? 0.25 : 1; H.quiet = !sees; H.pant = 0; H.speed = 0; k.put(dt, M.yaw + (calm && with_ ? 0.2 : TURN), H);
  }
  /** Out from under the table: at once, or in two goes */
  #out(dt, p) {
    const k = this.k, G = this.game, H = this.how, P = k.pos, t = (this.c += dt), edge = this.at([0.05, 0.42], 0, tmp).clone(), out = this.at([-0.1, 1.95], 0, tm2).clone(); H.shiver = 0; H.nose = null; H.quiet = false; H.eyes = 1; H.lying = false; H.look = this.face.copy(p.pos).setY(p.pos.y + 0.4); const go = (q, v, pose) => { const d = Math.hypot(q.x - P.x, q.z - P.z), s = Math.min(d, v * dt); if (d > 0.01) { P.x += ((q.x - P.x) / d) * s; P.z += ((q.z - P.z) / d) * s; } P.y = this.level.heightAt(P.x, P.z); H.pose = pose; H.speed = d > 0.02 ? v : 0; return d < 0.03; }, yaw = dampAngle(k.yaw, M.yaw + 0.1, 5, dt);
    if (this.lead === 'peeks') { // One more rocket, just when his nose was out
      if (t < 1.6) { go(edge, 0.45, 'creep'); H.wag = 0; if (t - dt < 0.35 && t >= 0.35) this.rockets.fire(() => { this.fright = 1; whimper(G.audio, 0.9); }); } else if (t < 6.5) { go(this.at(HIS, 0, tm2), 1.9, t < 2.2 ? 'creep' : 'cower'); H.shiver = smooth(6, 2, t); H.eyes = t < 3.4 ? 0.3 : 1; if (t - dt < 4 && t >= 4) G.hud.hint('Too soon, but wait for him and he will try again', 5); } else { this.lead = 'comes'; this.tier = 1; this.c = 0; } k.put(dt, yaw, H); return; }
    const bold = this.tier > 1, wait = bold ? 0.2 : 1.5; let done = false; if (t < wait) { go(edge, 0.5, 'creep'); H.wag = 0.2; } else if (!bold && t < wait + 1.1) { H.pose = 'creep'; H.speed = 0; H.wag = 0.3; } else { done = go(out, bold ? 3.2 : 1.3, bold || P.distanceTo(edge) > 0.6 ? 'stand' : 'creep'); H.wag = 0.6; } k.put(dt, yaw, H); if (done) this.#win(p);
  }
  #win(p) {
    const G = this.game, k = this.k; this.won = true; this.lead = null; k.held = false; k.follow(k.pos.clone(), k.yaw); this.block.t0 = this.block.t1 = -9; this.block.b0 = -10; G.audio.fanfare(); this.earn(7, 'Out from under the table', k.pos); this.quiet = 200; const card = () => (G.state !== 'play' ? this.level.later(1, card) : G.found({ icon: 'kevin', title: 'Kevin is coming with you!', text: 'That is what it says on the tag on his collar. He is a little bigger than you, and he is hardly ever still. With you there, the rockets do not frighten him any more. From now on he goes wherever you go. Press M and he answers.', then: () => G.keep('kevin') })); k.cheer(); this.level.later(7, card);
  }
  /** When he stays at home he lies beside the table, where he knows his way */
  #home(dt, p) {
    const G = this.game, k = this.k, q = this.at([1.25, -0.05], 0, tmp); if (!G.pockets.has('kevin')) return; if (k.on) { if (this.lies) { this.lies = false; } return; } if (k.bye) return; const d = p.pos.distanceTo(q); if (!this.lies) { if (d < 45 && !k.unseen(q)) return; this.lies = true; } k.group.visible = d < 45; if (d > 45) return; k.pos.copy(q); const H = this.how; Object.assign(H, { pose: d < 3 ? 'down' : 'chin', lying: true, look: d < 4 ? this.face.copy(p.pos).setY(p.pos.y + 0.4) : null, nose: null, shiver: 0, eyes: 1, wag: d < 3 ? 0.7 : 0.05, speed: 0, quiet: false, pant: 0 }); k.put(dt, M.yaw + 0.35, H);
  }
  /** When the rockets go up: again and again while she is trying to win him, and now and then otherwise */
  #sky(dt, p) {
    const busy = !this.won && p.pos.distanceTo(this.mid) < 9, R = this.rockets; if (busy && this.quiet > 11 && !this.lead && this.phase !== 'calm') this.quiet = 4; if (this.lead) return; if ((this.quiet -= dt) > 0) return;
    if (this.volley <= 0) this.volley = busy ? 1 + Math.floor(rnd(0, 2)) : 2; R.fire(() => this.#bang(p)); this.volley--; this.quiet = this.volley > 0 ? rnd(1.6, 2.2) : busy ? (this.phase === 'beside' ? rnd(5, 7) : rnd(7.5, 10.5)) : this.won ? rnd(150, 240) : rnd(45, 80);
  }
  #bang(p) {
    if (this.won) return; const G = this.game, d = p.pos.distanceTo(this.mid), here = p.host === this; if (this.shake <= 0) { this.fright = Math.max(this.fright, 0.3); return; }
    if (here && this.phase === 'creep') { if (this.moved < 0.3) { this.fright = 1; this.slip = 0.2; whimper(G.audio, 0.9); if (!this.warned) { this.warned = true; G.hud.hint('You moved, and he shrank back, so lie still until the bang is over', 5); } } else { this.fright = 0.55; if (!this.praised) { this.praised = true; G.hud.hint('You kept still, and he looks at you', 4); } } return; }
    if (here && this.phase === 'beside') { this.fright = this.close ? 0.45 : 1; this.got += this.close ? 1 : 0.5; this.shake = Math.max(0, 1 - this.got / this.full); if (this.shake < 0.02) this.shake = 0.01; if (this.close) this.close = Math.max(this.close, 1.2); else whimper(G.audio, 0.7); return; }
    this.fright = 1; if (d < 15) whimper(G.audio, smooth(16, 2, d));
  }
  /** What stands in the way of the light down there */
  shade(b) { const k = this.k; if (!k.group.visible || this.cat.pos.distanceTo(k.group.position) > 7) return; const B = k.dog.b; b.bone(B.body, 0.13); b.bone(B.hips, 0.13); }
}
