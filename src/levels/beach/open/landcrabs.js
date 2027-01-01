import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { makeHeron } from '../../../entities/herons.js';
import { makeCrab } from '../../../entities/shore.js';
import { nearShade } from '../../../entities/plume.js';
import { site } from '../sites.js';
import { V, Wild, bird, flat, fly, hole, patch, rnd, toward } from './base.js';

// Blue land crabs. They dig deep holes in the mud near the ponds, sit in front of them and run in as soon as something big comes near. What they like best is a fresh leaf, and they pull it down into the hole behind them.
// A leaf still sticks out of some of the holes, and somebody holds on to the other end. A crab has two claws: whenever it lets go with one to take a better hold, the leaf is loose for a moment. That is the time to pull.

export const CRABS = ['crabsE', 'crabsS'];
const tmp = new V(), HOLES = 9, LEAVES = 3, SIZE = 1.12, LONG = 0.105;
/** A sea grape leaf: round, thick as leather, with red veins, and a little bent. The stem is at +z. */
const leafGeo = () => {
  const P = [], C = [], ix = [], N = 44, R = 14; for (let i = 0; i <= R; i++) for (let j = 0; j <= N; j++) { const r = i / R, a = (j / N) * TAU, k = 1 - 0.20 * Math.exp(-((wrapAngle(a) / 0.24) ** 2)) + 0.012 * Math.sin(a * 9), x = Math.sin(a) * r * LONG * k, z = Math.cos(a) * r * LONG * k, side = Math.abs(x); let vein = Math.exp(-((side / 0.0026) ** 2)); for (let v = 0; v < 6; v++) { const z0 = 0.070 - v * 0.028, d = Math.abs(z - z0 + side * 0.62); vein = Math.max(vein, Math.exp(-((d / 0.0017) ** 2)) * 0.8 * smooth(0, 0.004, side)); } const y = 0.020 * (r * r) * Math.cos(2 * a) * 0.6 + side * 0.10 + 0.003 * Math.sin(z * 60) - vein * 0.0012, s = 0.85 + 0.3 * noise2(x * 60 + 5, z * 60), old = smooth(0.80, 1, r + noise2(x * 30, z * 30 + 9) * 0.25); P.push(x, y, z); const g = [0.115 * s, 0.215 * s, 0.050 * s], c = g.map((q, n) => lerp(lerp(q, [0.42, 0.13, 0.085][n], vein * 0.85), [0.34, 0.23, 0.07][n], old * 0.7)); C.push(...c); if (i && j) { const q = i * (N + 1) + j, o = q - N - 1; ix.push(o - 1, q - 1, q, o - 1, q, o); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); g.computeVertexNormals(); const st = new THREE.CylinderGeometry(0.0028, 0.0040, 0.035, 8).rotateX(Math.PI / 2).translate(0, 0.004, LONG * 0.80 + 0.015), c = []; for (let i = 0; i < st.attributes.position.count; i++) c.push(0.40, 0.14, 0.07); st.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); st.deleteAttribute('uv'); return mergeGeometries([g, st]);
};
/** What has been carried up: a wall of gray lumps round one side of the hole. */
function clods(level, list, R) {
  const parts = []; for (const { x, z, r, face } of list) for (let i = 0; i < 34; i++) { const a = face + Math.PI + (R() + R() - 1) * 2.1, d = r * (1.25 + 1.3 * R() * R()), s = r * R.range(0.12, 0.34) * (1.25 - (d / r - 1.25) * 0.45), g = new THREE.SphereGeometry(1, 12, 9), P = g.attributes.position, e = R() * 90, C = [], X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d; for (let k = 0; k < P.count; k++) { const u = P.getX(k), v = P.getY(k), w = P.getZ(k), n = 0.72 + 0.55 * noise2(u * 1.7 + e, w * 1.7 + v * 2.3 + e); P.setXYZ(k, u * n, v * n * 0.8, w * n); const q = 0.75 + 0.5 * noise2(u * 5 + e, v * 5 + w * 3); C.push(0.30 * q, 0.255 * q, 0.195 * q); } g.rotateY(R() * TAU).scale(s * R.range(0.8, 1.25), s, s).translate(X, level.heightAt(X, Z) + s * R.range(0.15, 0.4) + Math.max(0, 0.5 - (d / r - 1.25)) * r * 0.22 * R(), Z); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.deleteAttribute('uv'); parts.push(g); }
  const g = mergeGeometries(parts); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = nearShade(); level.scene.add(m); level.fade(m, 0, 110); return m;
}

export class LandCrabs extends Wild {
  exit = 'Stop';
  constructor(level, i) { const S = site(CRABS[i]); super(level, 'scrub', S.x, S.z, 160); this.i = i; this.tug = null; this.free = true; this.mark = [{ pos: this.at.clone().setY(this.at.y + 1), label: 'Holes in the ground, with somebody in them' }]; }
  has(k) { return this.game.noted('lc' + this.i + k); }
  markers() { return this.mark; }
  make() {
    const L = this.level, S = L.scene, Q = rng(520 + this.i), { x, z } = this.at; this.holes = []; for (let i = 0; i < HOLES; i++) { let hx, hz, n = 0; do { const a = Q() * TAU, r = i < LEAVES ? 0.5 + Q() * 1.7 : 1 + 3.2 * Math.sqrt(Q()); hx = x + Math.sin(a) * r; hz = z + Math.cos(a) * r; } while (n++ < 90 && this.holes.some((h) => Math.hypot(h.x - hx, h.z - hz) < 1.45)); const r = Q.range(0.115, 0.145), h = { i, x: hx, z: hz, r, face: Q() * TAU, pos: new V(hx, this.floor(hx, hz), hz) }; hole(L, hx, hz, r); this.holes.push(h); }
    patch(L, x, z, 5.4, (r, a, X, Z) => { let near = 9; for (const h of this.holes) near = Math.min(near, Math.hypot(h.x - X, h.z - Z)); const n = noise2(X * 2.3, Z * 2.3), v = 0.8 + 0.4 * noise2(X * 7, Z * 7); return [0.30 * v, 0.255 * v, 0.19 * v, clamp(smooth(1, 0.55, r) * (0.18 + 0.34 * n) + smooth(1.0, 0.2, near) * 0.35) * 0.8]; }, { rings: 34, around: 90 }); clods(L, this.holes, Q);
    this.crabs = this.holes.slice(0, 6).map((h, i) => { const c = Object.assign(makeCrab(2), { i, h, pos: h.pos.clone(), yaw: h.face, state: 'in', t: 1 + i * 0.6, v: 0, up: 0, raise: 0 }); c.group.scale.setScalar(SIZE * (1 - i * 0.045)); S.add(c.group); return c; });
    const g = leafGeo(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide }); this.leaves = this.holes.slice(0, LEAVES).map((h) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = nearShade(); S.add(m); return { m, h, state: 'in', u: 0, t: 0, pos: m.position }; });
    const w = (this.white = bird(makeHeron('great'), this.#stand())); w.state = 'stand'; w.t = 0; w.neck = 'tall'; S.add(w.group);
  }
  /** Where the white bird stands: at the edge of the holes. When she comes it is still in the air over the place, white and large, to be seen from far away. */
  #stand() { const a = this.i ? 2.2 : 0.4, x = this.at.x + Math.sin(a) * 4.3, z = this.at.z + Math.cos(a) * 4.3; return new V(x, this.floor(x, z), z); }
  wake() { for (const c of this.crabs) { c.state = 'in'; c.t = rnd(0, 2); c.up = 0; c.pos.copy(c.h.pos); } for (const l of this.leaves) { l.state = 'in'; l.u = 0; l.m.visible = true; } const w = this.white; w.group.visible = true; w.state = 'away'; w.t = 0; w.R = 18; w.a = rnd(0, TAU); w.pos.set(this.at.x + Math.sin(w.a) * 18, this.at.y + 7, this.at.z + Math.cos(w.a) * 18); w.v.set(0, 0, 0); w.yaw = w.a + 1.57; w.bank = w.nose = 0; }
  sleep() { for (const c of this.crabs) c.group.visible = false; for (const l of this.leaves) l.m.visible = false; this.white.group.visible = false; }
  target(p) { if (p.host || this.rest > 0 || !this.on || !p.grounded) return null; let best = null, bd = 1.25; for (const l of this.leaves) { if (l.state !== 'in') continue; const d = flat(p.pos, l.h.pos); if (d < bd) { bd = d; best = l; } } return best && { pos: best.h.pos.clone().setY(best.h.pos.y + 0.08), label: 'Pull at the leaf', range: 1.6, act: () => this.#take(p, best) }; }

  // ---- The tug of war ----
  #take(p, l) { const c = this.crabs[l.h.i], a = toward(l.h.pos, p.pos); c.state = 'hold'; c.pos.copy(l.h.pos); c.yaw = a; c.t = 0; this.tug = { l, c, a, t: 0, u: 0.12, show: 0.12, slack: false, w: 1.3, jerk: 0, n: 0 }; this.from = p.pos.clone(); this.to = new V(l.h.pos.x + Math.sin(a) * 0.45, 0, l.h.pos.z + Math.cos(a) * 0.45); this.to.y = this.floor(this.to.x, this.to.z); p.attach(this); this.view = { yaw: a + 1.15, pitch: 0.24, dist: 1.55, look: l.h.pos.clone().add(tmp.set(Math.sin(a) * 0.2, 0.12, Math.cos(a) * 0.2)) }; if ((this.told = (this.told || 0) + 1) < 3) this.game.hud.hint('Somebody is holding on to it. Click to pull when the leaf comes loose', 6); }
  control(dt, p, input, mv) {
    const g = this.tug, A = this.game.audio; if (!g) return false; const t = (g.t += dt), u = smooth(0, 0.45, t), back = clamp(g.show) * 0.13; p.pos.lerpVectors(this.from, this.to, u); p.pos.x += Math.sin(g.a) * back; p.pos.z += Math.cos(g.a) * back; p.pos.y = this.floor(p.pos.x, p.pos.z); p.yaw = dampAngle(p.yaw, g.a + Math.PI, 12, dt); p.pose = u < 1 ? 'walk' : 'stalk'; p.hostSpeed = u < 1 ? 1 : 0; p.gaze = g.l.h.pos; if (u < 1) return true;
    // The crab: holds tight, and now and then takes a new hold
    g.w -= dt; if (g.w < 0) { g.slack = !g.slack; g.w = g.slack ? rnd(0.62, 0.78) : rnd(0.9, 2.0); if (g.slack) { A.tone({ f: 2100, f1: 1500, t: 0.03, g: 0.06, type: 'square' }); A.tone({ f: 1700, f1: 1200, t: 0.03, g: 0.05, type: 'square', delay: 0.09 }); } else if (g.u > 0.02) { g.u -= 0.04; A.hiss({ f0: 1400, f1: 900, t: 0.12, g: 0.05 }); } }
    if (!g.slack) g.u -= dt * 0.035; g.jerk = damp(g.jerk, 0, 7, dt);
    if (input.hit('act') && t > 0.6) { A.hiss({ f0: 1900, f1: 3200, t: 0.10, g: 0.08, q: 1.2 }); g.jerk = 1; if (g.slack) { g.u += 0.27; g.n++; g.slack = false; g.w = rnd(0.8, 1.7); this.game.particles.dust(tmp.copy(g.l.h.pos), 3, [0.34, 0.29, 0.22]); } else { g.u -= 0.13; g.miss = (g.miss || 0) + 1; if (g.miss === 2) this.game.hud.hint('It holds tight now, so wait until the leaf trembles', 4); } }
    g.show = damp(g.show, g.u, 11, dt); if (g.u >= 1) { this.#won(p, g); return false; } if (g.u < -0.42) { this.#lost(g); return false; }
    const m = p.model.group; m.rotation.order = 'YXZ'; m.rotation.x = damp(m.rotation.x, 0.13 - g.jerk * 0.26, 14, dt); p.model.lookT.pitch = 0.3; return !(mv.mag > 0.5 && t > 0.9 && this.#let(g)) && !(input.hit('jump') && this.#let(g));
  }
  #let(g) { g.l.state = 'in'; g.l.u = 0; this.tug = null; return true; }
  #won(p, g) {
    const l = g.l, n = [0, 1, 2].filter((k) => this.has(k)).length; this.tug = null; l.state = 'out'; l.t = 0; l.v = new V(Math.sin(g.a) * 1.5, 2.1, Math.cos(g.a) * 1.5); p.vel.set(Math.sin(g.a) * 2.4, 1.9, Math.cos(g.a) * 2.4); this.game.audio.pop?.(); this.game.audio.tone({ f: 300, f1: 760, t: 0.09, g: 0.12, type: 'triangle' }); const c = g.c; c.state = 'angry'; c.t = 2.6; c.pos.copy(l.h.pos); if (n < 2 && !this.has(l.h.i)) { this.game.note('lc' + this.i + l.h.i); this.earn(n ? 3 : 4, n ? 'Another one' : 'The leaf is hers', l.m.position.clone().setY(l.m.position.y + 0.3)); } p.happy = 2;
  }
  #lost(g) { const l = g.l; this.tug = null; l.state = 'gone'; l.t = 0; l.m.visible = false; this.game.audio.hiss({ f0: 900, f1: 300, t: 0.25, g: 0.10 }); this.game.hud.hint('It has gone down the hole, leaf and all', 3.5); }
  released(p) { for (const k of [p.model, ...Object.values(this.game.cats || {})]) k.group.rotation.x = k.group.rotation.z = 0; p.gaze = null; p.hostSpeed = 0; this.rest = 0.7; if (this.tug) this.#let(this.tug); }

  live(dt, d) {
    const p = this.cat, C = this.game.camera.position; this.time = (this.time || 0) + dt; const loud = p.host && p.host !== this ? 11 : p.host === this ? 0 : p.stalking ? 1.7 : p.speed > 5 ? 7 : p.speed > 0.6 ? 4.6 : this.still > 2.5 ? 0.9 : 2.6; let ran = 0;
    for (const c of this.crabs) ran += this.#crab(c, dt, p, loud, C); if (ran && d < 30) { for (let i = 0; i < 5; i++) this.game.audio.hiss({ f0: 2600 + rnd(-300, 600), t: 0.025, g: 0.05 * this.ear(this.at, 26), q: 3, delay: i * 0.05 }); } for (const l of this.leaves) this.#leaf(l, dt, p); this.#bird(dt, d, p, C);
    if (d < 11 && !p.host && this.game.state === 'play' && !this.said) { this.said = true; this.game.hud.hint('A leaf is sticking out of one of the holes. It moves', 4.5); }
  }
  #crab(c, dt, p, loud, C) {
    const h = c.h, dc = flat(c.pos, p.pos), leaf = this.leaves[c.i], busy = c.state === 'hold' || c.state === 'angry'; c.t -= dt; let v = 0, goal = null, raise = 0.15, snip = 0, up = 1, ran = 0;
    if (!busy && c.state !== 'in' && c.state !== 'dash' && dc < loud) { c.state = 'dash'; ran = 1; }
    if (c.state === 'in') { up = 0; if (c.t < 0 && flat(h.pos, p.pos) > loud + 0.5) { c.state = 'out'; c.t = rnd(2.5, 6); c.pos.copy(h.pos); } }
    else if (c.state === 'out') { raise = 0.75; if (c.t < 0) { const a = h.face + rnd(-1.1, 1.1), r = rnd(0.5, 1.15); c.to = new V(h.x + Math.sin(a) * r, 0, h.z + Math.cos(a) * r); c.state = Math.random() < 0.7 ? 'walk' : 'out'; c.t = c.state === 'walk' ? 6 : rnd(2, 5); } }
    else if (c.state === 'walk') { goal = c.to; v = 0.35; if (flat(c.pos, goal) < 0.05 || c.t < 0) { c.state = 'eat'; c.t = rnd(3, 8); } }
    else if (c.state === 'eat') { snip = Math.sin(this.time * 5 + c.i) > 0 ? 1 : 0; raise = 0.3 + 0.15 * Math.sin(this.time * 2.5 + c.i); if (c.t < 0) { c.state = 'walk'; c.to = h.pos; c.t = 6; c.home = true; } if (c.home && flat(c.pos, h.pos) < 0.1) { c.home = false; c.state = 'out'; c.t = rnd(2, 5); } }
    else if (c.state === 'dash') { goal = h.pos; v = 2.7; if (flat(c.pos, h.pos) < 0.07) { c.state = 'in'; c.t = rnd(3, 7); up = 0; } }
    else if (c.state === 'hold') { const g = this.tug; if (!g) { c.state = 'in'; c.t = rnd(4, 7); } else { up = clamp(0.25 + g.show * 0.8); c.yaw = dampAngle(c.yaw, g.a, 8, dt); c.pos.set(h.x + Math.sin(g.a) * 0.05 * g.show, 0, h.z + Math.cos(g.a) * 0.05 * g.show); raise = 0.9; snip = g.slack ? (Math.sin(this.time * 34) > 0 ? 1 : 0) : 1; } }
    else if (c.state === 'angry') { raise = 1; snip = Math.sin(this.time * 9) > 0 ? 1 : 0; c.yaw = dampAngle(c.yaw, toward(c.pos, p.pos), 7, dt); if (c.t < 0) { c.state = 'in'; c.t = 9; } }
    if (goal) { const a = toward(c.pos, goal), l = flat(c.pos, goal); c.yaw = dampAngle(c.yaw, a + Math.PI / 2, v > 1 ? 14 : 5, dt); v = Math.min(v, l * 9); c.pos.x += Math.sin(a) * v * dt; c.pos.z += Math.cos(a) * v * dt; } else if (c.state === 'out' || c.state === 'eat') c.yaw = dampAngle(c.yaw, dc < 9 ? toward(c.pos, p.pos) : h.face, 2.5, dt);
    c.up = damp(c.up, up, up > c.up ? 4 : 12, dt); const near = flat(c.pos, h.pos), deep = (1 - c.up) * 0.20; c.group.visible = c.up > 0.04; if (!c.group.visible) return ran; c.pos.y = this.floor(c.pos.x, c.pos.z); c.group.position.set(c.pos.x, c.pos.y - (near < 0.16 ? deep : 0), c.pos.z); c.group.rotation.set(near < 0.16 ? (1 - c.up) * -0.5 : 0, c.yaw, 0, 'YXZ'); if (C.distanceTo(c.pos) < 40) c.pose(dt, { v: goal ? -v : 0, raise, snip }); return ran;
  }
  #leaf(l, dt, p) {
    const h = l.h, m = l.m, g = this.tug?.l === l ? this.tug : null; l.t += dt; if (l.state === 'gone') { if (l.t > 14 && flat(p.pos, h.pos) > 3) { l.state = 'in'; m.visible = true; } return; }
    if (l.state === 'out') { // it falls beside her, and there it lies
      if (l.v) { l.v.y -= 9 * dt; l.v.multiplyScalar(Math.exp(-1.4 * dt)); m.position.addScaledVector(l.v, dt); m.rotation.x += dt * 4; const y = this.floor(m.position.x, m.position.z) + 0.012; if (m.position.y < y) { m.position.y = y; m.rotation.set(0, m.rotation.y, 0); l.v = null; l.t = 0; } } else if (l.t > 45 && flat(p.pos, m.position) > 8) { l.state = 'in'; } return;
    }
    const a = g ? g.a : h.face, u = g ? g.show : 0.10 + 0.03 * Math.sin(this.time * 0.9 + h.i * 2) + (Math.sin(this.time * 0.7 + h.i * 3) > 0.93 ? 0.10 * Math.sin(this.time * 30) : 0), loose = g?.slack ? 1 : 0, out = -0.045 + (g ? clamp(u, -0.5, 1) * 0.17 : u * 0.2) + (g ? g.jerk * 0.02 : 0), rise = lerp(0.95, 0.36, clamp(u)), wob = loose ? Math.sin(this.time * 41) * 0.16 : g ? Math.sin(this.time * 63) * 0.02 : 0; m.position.set(h.x + Math.sin(a) * (out + 0.05), h.pos.y + 0.045 + Math.max(-0.12, out) * 0.75 + (loose ? 0.008 : 0), h.z + Math.cos(a) * (out + 0.05)); m.rotation.set(-rise + wob * 0.5, a, wob + 0.12 * Math.sin(h.i * 4), 'YXZ');
  }
  /** It eats what the crabs leave, and flies up when somebody comes. */
  #bird(dt, d, p, C) {
    const w = this.white, dw = flat(w.pos, p.pos), g = this.floor(w.pos.x, w.pos.z); w.t -= dt; if (w.state === 'stand') {
      if (dw < (p.host && p.host !== this ? 19 : p.stalking ? 5 : 9.5)) { w.state = 'fly'; w.t = 0; w.go = new V(w.pos.x + Math.sin(toward(p.pos, w.pos)) * 48, 0, w.pos.z + Math.cos(toward(p.pos, w.pos)) * 48); w.go.y = this.floor(w.go.x, w.go.z) + 11; w.R = 55; w.v.set(0, 2.2, 0); this.game.audio.squawk?.('kra', 240, 0.4 * this.ear(w.pos, 40)); return; } if (w.t < 0) { w.t = rnd(2, 6); w.neck = ['tall', 'rest', 'peer', 'tall'][(Math.random() * 4) | 0]; w.look = rnd(-0.8, 0.8); w.step = Math.random() < 0.35 ? 1 : 0; w.turn = rnd(-1, 1); }
      const v = w.step && flat(w.pos, this.at) < 5.5 ? 0.35 : 0; if (w.step && !v) w.yaw = dampAngle(w.yaw, toward(w.pos, this.at), 1.5, dt), w.pos.x += Math.sin(w.yaw) * 0.3 * dt, w.pos.z += Math.cos(w.yaw) * 0.3 * dt; else if (v) { w.yaw += w.turn * 0.4 * dt; w.pos.x += Math.sin(w.yaw) * v * dt; w.pos.z += Math.cos(w.yaw) * v * dt; } w.pos.y = g; w.group.position.copy(w.pos); w.group.rotation.set(0, w.yaw, 0); if (C.distanceTo(w.pos) < 130) w.pose(dt, { v: w.step ? 0.35 : 0, neck: w.neck, yaw: w.look }); return;
    }
    if (w.state === 'fly') { w.t += 2 * dt; const l = fly(w, w.go, 9, dt, { k: 1.4, level: true, stop: 3 }); w.pos.y = Math.max(w.pos.y, g + 0.3); w.pose(dt, { v: 0, wings: 1, beat: 1, fly: 1, neck: 'fly' }); if (l < 6 || w.t > 12) { w.state = 'away'; w.t = 0; const a = rnd(0, TAU); w.a = a; } }
    else if (w.state === 'away') { w.t += 2 * dt; w.a += dt * (w.R > 40 ? 0.22 : 0.34); const back = (d > 30 || this.still > 25) && w.t > 14; if (back) tmp.copy(this.#stand()); else tmp.set(this.at.x + Math.sin(w.a) * w.R, this.at.y + (w.R > 40 ? 13 : 7), this.at.z + Math.cos(w.a) * w.R); const l = flat(w.pos, tmp); if (back) tmp.y += clamp(l * 0.28 - 0.1, 0, 13); fly(w, tmp, back ? clamp(l * 1.2, 1.2, 9) : 8, dt, { k: 1.6, level: true, stop: back ? 0.4 : 3 }); w.pos.y = Math.max(w.pos.y, g); w.pose(dt, { v: 0, wings: 1, beat: 1, fly: back && l < 3 ? 0 : 1, neck: 'fly' }); if (back && l < 0.4 && w.pos.y - g < 0.25) { w.state = 'stand'; w.t = 3; w.neck = 'tall'; w.look = 0; w.step = 0; } }
  }
}
