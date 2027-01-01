import * as THREE from 'three';
import { clamp, noise2, smooth, TAU } from '../../../core/util.js';
import { CAT_SCALE } from '../../../entities/catModel.js';
import { TownKit } from '../town/parts.js';
import { Quest } from './quest.js';

// On the windward shore: pieces of a Lucayan bowl, red clay with crushed shell in it, in the sand where a storm has left them. They fit together. One piece is missing, and it stays missing.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random();
/** Where the pieces are, how they lie. The first four of the five pieces. */
const LIE = [[-925.6, 1483.2, 0.5, 0.4], [-946.6, 1479.4, -0.4, 2.1], [-918.4, 1471.0, 0.35, 3.6], [-940.2, 1494.6, -0.5, 5.2]];
/** A bowl for a whole family: the pieces have to be seen from where a cat stands */
const BIG = 1.32, R0 = 0.155, THICK = 0.0105, CUTS = [[0.35, 0.62], [1.62, 0.55], [2.95, 0.66], [4.15, 0.5], [5.35, 0.78]];

/** Half a ball, a little squashed, with a rim that is thicker and has notches pressed into it. u goes round, v from the bottom to the rim. */
const at = (u, v, out) => { const a = u * TAU, b = v * 1.36, w = 1 + 0.02 * Math.sin(a * 2 + 1) + 0.012 * (noise2(Math.cos(a) * 3 + 5, Math.sin(a) * 3 + v * 4) - 0.5), r = (R0 - (out ? 0 : THICK * (1 - 0.35 * smooth(0.86, 1, v)))) * w, notch = out ? 0.0022 * smooth(0.88, 0.94, v) * (0.5 + 0.5 * Math.sin(a * 58)) : 0; return [Math.sin(b) * (r - notch) * Math.cos(a), R0 * 0.86 - Math.cos(b) * (r - notch) * 0.86, Math.sin(b) * (r - notch) * Math.sin(a)]; };
/** Which piece this spot belongs to. The edges are as uneven as broken clay. */
const owner = (u, v) => { const j = (noise2(u * 26, v * 9 + 4, 26) - 0.5) * 0.35 + (noise2(u * 90, v * 30 + 9, 90) - 0.5) * 0.08; let best = 0, bd = 9; CUTS.forEach(([a, h], i) => { let d = Math.abs(u * TAU - a); d = Math.min(d, TAU - d) * Math.max(0.25, Math.sin(v * 1.36)); d = Math.hypot(d, (v - h) * 1.1) + j; if (d < bd) { bd = d; best = i; } }); return best; };
/** All five pieces, each with its middle at 0 and `mid`, where that is in the bowl. */
function pieces() {
  const N = 220, M = 60, own = []; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) own.push(owner((i + 0.5) / N, (j + 0.5) / M)); const who = (i, j) => (j < 0 || j >= M ? -1 : own[j * N + ((i + N) % N)]);
  return CUTS.map((_, q) => {
    const P = [], C = [], quad = (a, b, c, d, kind) => { for (const e of [a, b, c, a, c, d]) { P.push(...e); const s = noise2(e[0] * 300 + 9, e[2] * 300 + e[1] * 200 + 9), l = noise2(e[0] * 40 + 3, e[2] * 40 + e[1] * 30 + 3), shell = s > 0.76 ? 1 : 0, base = kind ? [0.36, 0.125, 0.062] : [0.42, 0.155, 0.078], k = (0.72 + l * 0.5) * (0.85 + s * 0.25); C.push(...base.map((v, i) => v * k * (1 - shell * 0.6) + [0.66, 0.58, 0.46][i] * shell * 0.6)); } };
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { if (who(i, j) !== q) continue; const u0 = i / N, u1 = (i + 1) / N, v0 = j / M, v1 = (j + 1) / M, o = [at(u0, v0, 1), at(u1, v0, 1), at(u1, v1, 1), at(u0, v1, 1)], n = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]; quad(o[0], o[3], o[2], o[1], 0); quad(n[0], n[1], n[2], n[3], 0); if (who(i, j + 1) !== q) quad(o[3], n[3], n[2], o[2], 1); if (j && who(i, j - 1) !== q) quad(o[0], o[1], n[1], n[0], 1); if (who(i - 1, j) !== q) quad(o[0], n[0], n[3], o[3], 1); if (who(i + 1, j) !== q) quad(o[1], o[2], n[2], n[1], 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); g.computeBoundingBox(); const mid = g.boundingBox.getCenter(new V()); g.translate(-mid.x, -mid.y, -mid.z); g.scale(BIG, BIG, BIG); return { g, mid: mid.multiplyScalar(BIG) };
  });
}

/** A slab of the island's limestone: straight breaks all round, a worn edge, a layer that has come off on one side. */
function slab() {
  const cut = [[0.2, 0.50], [1.05, 0.43], [1.9, 0.40], [2.75, 0.52], [3.7, 0.46], [4.5, 0.38], [5.45, 0.47]], N = 72, P = [], T = [], I = [], edge = (a) => { let r = 0.62; for (const [b, d] of cut) { const c = Math.cos(a - b); if (c > 0.2) r = Math.min(r, d / c); } return r * (1 + 0.10 * (noise2(Math.cos(a) * 4 + 7, Math.sin(a) * 4 + 3) - 0.5) + 0.05 * (noise2(Math.cos(a) * 13, Math.sin(a) * 13 + 9) - 0.5)); };
  const rings = [[0, 0.1, 0], [0.35, 0.1, 0], [0.7, 0.099, 0], [0.9, 0.096, 0], [0.965, 0.088, 0], [0.995, 0.070, 0.03], [1.0, 0.045, 0.06], [1.012, 0.022, 0.085], [1.035, 0.012, 0.10], [1.045, -0.02, 0.13], [1.06, -0.1, 0.21]];
  for (const [f, y, out] of rings) for (let j = 0; j <= N; j++) { const a = (j / N) * TAU, r = edge(j === N ? 0 : a), off = smooth(0.5, 0.9, Math.cos(a - 4.4)) * smooth(0.62, 0.7, f) * smooth(0.03, 0.09, y), x = Math.cos(a) * r * f * 1.12, z = Math.sin(a) * r * f; P.push(x, y - off * 0.045 + (noise2(x * 5 + 3, z * 5) - 0.5) * 0.024 * (y > 0 ? 1 : 0) + (noise2(x * 21, z * 21 + 4) - 0.5) * 0.007, z); if (out) T.push(a * 0.25, y / 2); else T.push(x / 2, z / 2); }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < N; j++) { const q = i * (N + 1) + j, w = q + N + 1; I.push(q, q + 1, w, q + 1, w + 1, w); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

export class Bowl extends Quest {
  constructor(level) {
    super(level, 'bowl'); const { x, z } = this.at, y = level.heightAt(x, z), k = new TownKit(level.physics, { x, y, z, yaw: 0.5 }), c = level.town.mats.c; k.add(c.ruinPale, slab(), 0, 0.06, 0); k.solid(0.92, 0.78, 0, 0, 0.155, -0.2, 0, 'nocam'); k.finish(level.scene); level.fade(k.group, 0, 160);
    this.stone = new V(x, y + 0.155, z); const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }); this.k = 0; this.list = pieces().slice(0, 4).map(({ g, mid }, i) => { const m = new THREE.Mesh(g, mat), [X, Z, tilt, yaw] = LIE[i], Y = level.heightAt(X, Z); m.castShadow = m.receiveShadow = true; level.scene.add(m); const o = { m, mid, i, state: 'sand', pos: new V(X, Y + 0.03, Z) }; m.position.copy(o.pos); m.rotation.set(1.15 + tilt * 0.4, yaw, tilt, 'YXZ'); return o; });
    // Side by side on the stone until all four are there
    this.list.forEach((o, i) => { const a = (i / 4) * TAU + 0.6; o.lay = new V(x + Math.cos(a) * 0.25, y + 0.155 + 0.046, z + Math.sin(a) * 0.21); o.layTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.35, a, 0.2, 'YXZ')); o.whole = new V(x, y + 0.155, z).add(o.mid); }); if (this.done) { this.k = 1; for (const o of this.list) { o.state = 'whole'; o.m.position.copy(o.whole); o.m.rotation.set(0, 0, 0); } }
  }
  get mine() { return this.list.find((o) => o.state === 'mouth'); }
  markers() { return this.done ? [] : [...this.list.filter((o) => o.state === 'sand').map((o) => ({ pos: o.pos, label: 'Red clay' })), ...(this.mine ? [{ pos: this.stone, label: 'A flat stone' }] : [])]; }
  target(p) {
    if (this.done || this.k) return null; const o = this.mine; if (o) return p.pos.distanceTo(this.stone) < 1.5 ? { pos: this.stone, label: 'Put it on the stone', range: 1.5, weight: -0.2, act: () => this.#lay(o, p) } : null;
    for (const q of this.list) if (q.state === 'sand' && p.pos.distanceTo(q.pos) < 1.1) return { pos: q.pos, label: 'Pick up the piece of clay', range: 1.1, act: () => this.#take(q, p) }; return null;
  }
  #take(o, p) { if (p.model.held) return; p.yaw = Math.atan2(o.pos.x - p.pos.x, o.pos.z - p.pos.z); o.state = 'mouth'; this.level.scene.remove(o.m); p.model.carry(o.m); o.m.scale.setScalar(1 / CAT_SCALE); o.m.rotation.set(-0.5, Math.PI / 2, 0); this.game.audio.hiss({ f0: 1500, f1: 700, t: 0.14, g: 0.1 }); this.game.audio.tone({ f: 1450, f1: 1380, t: 0.09, g: 0.05, type: 'triangle' }); this.level.prints.dent(o.pos.x, o.pos.z, 0.13, 0.13, 0, 0.8); if (!this.told) { this.told = true; this.game.hud.hint('A piece of a bowl, made by hand. There is a flat stone nearby', 5); } }
  #lay(o, p) {
    p.model.carry(null); o.m.scale.setScalar(1); this.level.scene.add(o.m); p.model.noseWorld(o.m.position); o.from = o.m.position.clone(); o.turn = o.m.quaternion.clone(); o.state = 'lay'; o.t = 0; this.game.audio.tone({ f: 1250, f1: 1190, t: 0.13, g: 0.07, type: 'triangle', delay: 0.3 }); const n = this.list.filter((q) => q.state === 'sand').length; if (n) this.earn(2, ['', 'Two of them belong together', 'It is a bowl', 'Red clay with shell in it'][n] || 'Red clay', this.stone);
  }
  update(dt) {
    if (this.done && this.k >= 1) return; this.greet(24, 'There is something red in the sand'); const p = this.cat, o = this.mine; if (o && this.far > 60) { p.model.carry(null); o.m.scale.setScalar(1); this.level.scene.add(o.m); o.state = 'sand'; o.m.position.copy(o.pos); o.m.rotation.set(1.3, o.i, 0.2, 'YXZ'); }
    for (const q of this.list) if (q.state === 'lay') { q.t = Math.min(1, q.t + dt / 0.4); q.m.position.lerpVectors(q.from, q.lay, smooth(0, 1, q.t)); q.m.position.y += Math.sin(q.t * Math.PI) * 0.12; q.m.quaternion.slerpQuaternions(q.turn, q.layTurn, smooth(0, 1, q.t)); if (q.t >= 1) q.state = 'there'; }
    if (this.list.every((q) => q.state === 'there')) { this.hold = (this.hold || 0) + dt; if (this.hold < 0.5) return; this.k = Math.min(1, this.k + dt / 1.6); const u = smooth(0, 1, this.k); for (const q of this.list) { q.m.position.lerpVectors(q.lay, q.whole, u); q.m.position.y += Math.sin(u * Math.PI) * 0.09; q.m.quaternion.slerpQuaternions(q.layTurn, ONE, u); } if (this.k >= 1) { for (const f of [1500, 1920]) this.game.audio.tone({ f, f1: f * 0.98, t: 0.3, g: 0.05, type: 'triangle', wet: 1 }); for (const q of this.list) q.state = 'whole'; this.finish('It fits, but one piece is missing', this.stone); } }
  }
}
const ONE = new THREE.Quaternion();
