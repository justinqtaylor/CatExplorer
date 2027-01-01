import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DECK, deckAt, walled, where } from './plan.js';

// Juno's paper stars. She has folded twenty-four of them and painted them with glow paint, and then she left the jar open. Under way they lie under and behind things, and nobody sees them. When the engines rest some of them float out, wherever the cat is, and she catches them with her mouth.
// What she has caught hangs on a string across the round window of the commons. When all of them hang there Juno folds new ones, so there is always something to chase.

const V = THREE.Vector3, v = new V(), w = new V(), a = new V(), b = new V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), q = new THREE.Quaternion(), S = new V(), N = 24, OUT = 8;
/** After how many of them there are points, and how many */
const PAY = { 1: 3, 6: 3, 12: 4, 18: 4, 24: 6 };
const PAINT = [[0.42, 1.0, 0.40], [0.30, 0.74, 1.0], [1.0, 0.74, 0.24]];
const SAY = {
  jar: 'I folded twenty-four paper stars, but I left the jar open. Now they float around whenever the engines rest.', some: (n) => (n === 1 ? 'You\u2019ve caught one! I hung it up in the round window.' : `You\u2019ve caught ${n} of them. They\u2019re hanging in the round window.`),
  all: 'That\u2019s all twenty-four! They\u2019re hanging in the round window, and I\u2019m folding some new ones.', over: 'I\u2019ve folded some new ones, so there are always a few around.',
  late: 'That\u2019s all twenty-four. I\u2019ve hung them up in the round window.', grave: 'There were twenty-four paper stars in there. I left the jar open.',
};
export const CARD = { id: 'stars', name: 'Juno\u2019s paper stars', hint: 'They float out while the engines rest, wherever you are on the ship. What you catch hangs in the round window of the commons', cap: 20, got: 0, again: true };

/** A star folded out of a strip of paper: five blunt points and a plump middle. Its facets are a little lighter or darker, because nothing else lights it */
function star() {
  const P = [], C = [], n = new V(), up = new V(0.3, 0.55, 0.78).normalize(), at = (k) => { const e = (k / 10) * Math.PI * 2, r = k % 2 ? 0.53 : 1; return [Math.sin(e) * r, Math.cos(e) * r]; };
  const tri = (x, y, z) => { n.crossVectors(a.fromArray(y).sub(v.fromArray(x)), b.fromArray(z).sub(v)).normalize(); const l = 0.48 + 0.52 * clamp(n.dot(up) * 0.5 + 0.5); for (const p of [x, y, z]) { P.push(...p); C.push(l, l, l); } };
  for (const s of [1, -1]) for (let k = 0; k < 10; k++) { const [x0, y0] = at(k), [x1, y1] = at(k + 1), m = [0, 0, 0.50 * s], p = [x0, y0, 0.10 * s], r = [x1, y1, 0.10 * s]; if (s > 0) tri(m, r, p); else { tri(m, p, r); } if (s > 0) { tri(p, r, [x0, y0, -0.10]); tri(r, [x1, y1, -0.10], [x0, y0, -0.10]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
function glow() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.25, 'rgba(255,255,255,.26)'); g.addColorStop(0.6, 'rgba(255,255,255,.06)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

export class Stars extends Toy {
  constructor(level) {
    super(level, 'stars'); const G = this.game, sc = level.scene, geo = star(), paper = () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.n = Number([...G.progress.notes].find((k) => /^str\d+$/.test(k))?.slice(3) || 0); this.girl = level.crew.juno;
    const mesh = (n) => { const m = new THREE.InstancedMesh(geo, paper(), n); m.frustumCulled = false; m.userData.noWall = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sc.add(m); return m; }; this.air = mesh(OUT); this.air.visible = false; this.air.name = 'paper stars';
    const halo = (this.tex = glow()); this.list = Array.from({ length: OUT }, (_, i) => { const c = new THREE.Color(...PAINT[i % 3]), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.visible = false; s.userData.noWall = true; sc.add(s); this.air.setColorAt(i, c.clone().multiplyScalar(1.25)); return { i, s, pos: new V(), v: new V(), turn: new THREE.Quaternion(), axis: new V(), size: 0, on: false, wait: 0, gone: true, k: i * 1.7 }; });
    // The string in the window: where each of them hangs
    const y = DECK.commons.y + 1.56, z = 12.36, X = 1.36, sag = 0.46, top = y + 1.25, bow = (x) => top - sag * (1 - (x / X) ** 2), pts = Array.from({ length: 25 }, (_, i) => { const x = -X + (i / 24) * 2 * X; return new V(x, bow(x), z); }); this.line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.0022, 5), new THREE.MeshStandardMaterial({ color: 0xcfc6ae, roughness: 0.9 })); this.line.userData.noWall = true; sc.add(this.line); for (const s of [-1, 1]) { const pin = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 8), new THREE.MeshStandardMaterial({ color: 0xb4542c, roughness: 0.5 })); pin.position.set(s * X, top, z + 0.005); pin.userData.noWall = true; this.line.add(pin); }
    this.hung = mesh(N); this.hangs = Array.from({ length: N }, (_, i) => { /* from the middle outward, in turn to both sides */ const j = Math.ceil(i / 2) * (i % 2 ? -1 : 1), x = (j / 12.6) * X + 0.05, p = new V(x, bow(x) - 0.052, z + 0.012); this.hung.setColorAt(i, new THREE.Color(1, 1, 1)); return { p, k: i * 2.1, tilt: ((i * 0.618) % 1) * 1.2 - 0.6 }; }); this.lit = 0; this.#string(0);
    this.haze = this.hangs.filter((_, i) => i % 3 === 0).map((h, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: new THREE.Color(...PAINT[i % 3]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.position.copy(h.p).z -= 0.03; s.scale.setScalar(0.5); s.visible = false; s.userData.noWall = true; sc.add(s); return s; });
    this.#jar(level); level.drift.on.drift.push(() => { this.left = OUT; for (const o of this.list) { o.gone = true; o.on = false; o.wait = 1.2 + o.i * 0.5; } });
  }
  /** The jar they come from stands next to her, open and nearly empty */
  #jar(level) {
    const g = (this.jar = new THREE.Group()), glass = new THREE.MeshStandardMaterial({ color: 0xcfe3e0, transparent: true, opacity: 0.22, roughness: 0.06, depthWrite: false, side: THREE.DoubleSide }), rim = new THREE.MeshStandardMaterial({ color: 0xd9ded8, transparent: true, opacity: 0.5, roughness: 0.1 }), lid = new THREE.MeshStandardMaterial({ color: 0x9c3a24, roughness: 0.5 }), paper = new THREE.MeshStandardMaterial({ color: 0xe9e2cf, roughness: 0.95 });
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.userData.noWall = true; g.add(o); return o; }; add(new THREE.LatheGeometry([[0, 0.004], [0.060, 0.004], [0.068, 0.014], [0.068, 0.125], [0.052, 0.145], [0.052, 0.160]].map(([x, y]) => new THREE.Vector2(x, y)), 26), glass, 0, 0, 0).renderOrder = 3; add(new THREE.TorusGeometry(0.052, 0.003, 7, 26).rotateX(Math.PI / 2), rim, 0, 0.160, 0).renderOrder = 3;
    add(new THREE.CylinderGeometry(0.055, 0.055, 0.016, 26), lid, 0.13, 0.0085, 0.05); add(new THREE.CylinderGeometry(0.0688, 0.0688, 0.045, 14, 1, true, -0.55, 1.1), paper, 0, 0.07, 0); g.position.copy(this.girl.f.world(new V(0.60, 0, 0.36))); g.rotation.y = this.girl.f.yaw; level.scene.add(g); level.physics.addCylinder({ x: g.position.x, z: g.position.z, r: 0.07, top: g.position.y + 0.16, bottom: g.position.y, tag: 'nocam' }); this.at = g.position.clone().setY(g.position.y + 0.12);
  }
  /** Is there nothing else going on that she has to listen to, carry or hurry for? */
  get calm() { const L = this.level; return L.game.state === 'play' && !L.asking && !L.parting && !L.farewell?.on && !L.home?.up && !L.dinner?.has && !L.lint?.has && !L.cabins?.has && !L.love?.has && !L.game.hud.open; }
  /** A place in the open air, with a clear way to it from where she is */
  #finds(o, from) {
    const L = this.level, ph = L.physics; for (let n = 0; n < 24; n++) {
      a.copy(from); let bad = false; for (let leg = 1 + Math.floor(Math.random() * 2.99); leg > 0; leg--) { const e = (Math.random() - 0.5) * (where(a.x, a.y, a.z) === 'shaft' ? 2.4 : 1.1), y = Math.random() * 6.283, far = 1 + Math.random() * 3; w.set(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e)).multiplyScalar(0.16); for (let s = 0; s < far; s += 0.16) { b.copy(a).add(w); bad = !where(b.x, b.y, b.z, -0.3); if (!bad) ph.touch(b.x, b.y, b.z, 0.3, () => { bad = true; }); if (bad) break; a.copy(b); } }
      const d = a.distanceTo(from); if (d < 1.5 || d > 6.5 || this.list.some((k) => k !== o && !k.gone && k.pos.distanceTo(a) < 1.1)) continue; if (L.crew.list.some((s) => !s.away && Math.abs(a.y - s.f.pos.y - 0.9) < 1.2 && Math.hypot(s.f.pos.x - a.x, s.f.pos.z - a.z) < 0.75)) continue; o.pos.copy(a); return true;
    } return false;
  }
  #comes(o) { const c = this.level.drift.paddler.c; if (!this.#finds(o, c)) { o.wait = 0.4; return; } o.gone = false; o.on = true; o.size = 0; o.bye = false; o.v.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5).multiplyScalar(0.07); o.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); o.turn.setFromAxisAngle(w.set(0, 1, 0), Math.random() * 6); }
  #catch(o) {
    const G = this.game, A = G.audio, L = this.level, p = this.cat, pd = L.drift.paddler; o.gone = true; o.on = false; o.size = 0; o.wait = 1e9; this.left--; if (pd.goal?.at === o.pos) pd.goal = null; p.happy = 1.5; G.particles.sparkle(o.pos, 7, PAINT[o.i % 3].map((k) => k * 1.6), 0.25); A.hiss({ f0: 2400, f1: 1500, t: 0.07, g: 0.03, q: 1.2 }); const k = [0, 2, 4, 7, 9, 12, 14, 16][(OUT - this.left - 1) % 8]; A.tone({ f: 587 * 2 ** (k / 12), t: 0.5, g: 0.045, type: 'triangle', wet: 0.8 });
    if (this.n >= N) { G.hud.pop(0, 'A paper star', o.pos); return; } G.progress.notes.delete('str' + this.n); this.n++; G.note('str' + this.n); const pay = PAY[this.n]; if (pay) this.earn(pay, this.n === 1 ? 'A paper star' : `${this.n} of ${N}`, o.pos.clone()); else G.hud.pop(0, `${this.n} of ${N}`, o.pos); this.#string(0);
    if (this.n < N) return; [659, 784, 1047, 1319].forEach((f, i) => A.tone({ f, t: 0.7, g: 0.045, type: 'triangle', wet: 0.9, delay: 0.25 + i * 0.13 })); const s = this.girl, C = L.crew, t = C.grave ? SAY.late : SAY.all; if (!s.away && C.free && s.near < 9 && deckAt(p.pos.y + 0.3) === deckAt(s.floor)) C.remark('juno', t, true); else C.minds(s, [['juno', t]]);
  }
  /** The string with what she has caught */
  #string(t) {
    const on = this.n > 0, m = this.hung, c = this.col || (this.col = new THREE.Color()); this.line.visible = m.visible = on; if (!on) return; for (let i = 0; i < N; i++) { const h = this.hangs[i], has = i < this.n; Q.setFromAxisAngle(w.set(0, 0, 1), h.tilt * 0.5 + Math.sin(t * 0.7 + h.k) * 0.05 * this.lit).multiply(q.setFromAxisAngle(w.set(0, 1, 0), h.tilt + Math.sin(t * 0.45 + h.k) * 0.18 * this.lit)); m.setMatrixAt(i, M.compose(h.p, Q, S.setScalar(has ? 0.046 : 0))); const g = 0.50 + 0.12 * (this.level.drift?.amber || 0) + this.lit * (0.72 + 0.22 * Math.sin(t * 1.3 + h.k)); c.setRGB(...PAINT[i % 3]).multiplyScalar(g); m.setColorAt(i, c); } m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
  target(p) {
    const D = this.level.drift, fly = p.host === D.paddler; if (p.host && !fly) return null; if (fly && D.weight < 0.4) { /* the one she looks at comes before the nearest one, and before whoever floats next to it */ let best = null, m = 9, seen = false; const cam = this.game.camera; cam.getWorldDirection(w); for (const o of this.list) { if (!o.on || o.bye || walled(o.pos, D.paddler.c)) continue; const d = o.pos.distanceTo(D.paddler.c), eye = v.copy(o.pos).sub(cam.position).normalize().dot(w) > 0.95; if (d < 2.6 && d - (eye ? 2 : 0) < m) { m = d - (eye ? 2 : 0); best = o; seen = eye; } } if (best) return { pos: best.pos, label: 'Catch the star', range: 2.6, weight: seen ? -2.6 : -0.5, act: () => { D.paddler.goal = { at: best.pos, t: 5, near: 0, on: () => best.on }; } }; return null; }
    if (fly || Math.abs(p.pos.y - this.jar.position.y) > 0.5 || Math.hypot(p.pos.x - this.at.x, p.pos.z - this.at.z) > 0.95 || this.level.time < (this.rest || 0)) return null; return { pos: this.at, label: 'Look into the jar', range: 1, weight: -0.1, act: () => this.#looks() };
  }
  #looks() { const L = this.level, C = L.crew, s = this.girl, near = !s.away && !L.parting && C.free && s.near < 4; this.rest = L.time + 5; this.game.audio.tone({ f: 1180, t: 0.1, g: 0.025, wet: 1 }); this.cat.swat(); if (!near) { this.game.hud.hint('An open jar. The label says: 24 paper stars', 5); return; } const k = this.n; C.remark('juno', k >= N ? SAY.over : k ? SAY.some(k) : C.grave ? SAY.grave : SAY.jar, true); }
  update(dt) {
    const L = this.level, D = L.drift, p = this.cat, t = L.time, G = this.game, air = D.phase === 'drift' && D.weight < 0.35 && D.left > 1, go = air && p.host === D.paddler && this.calm; let any = false;
    this.lit = damp(this.lit, this.n >= N ? 1 : 0, 0.8, dt); if (this.hung.visible && deckAt(p.pos.y + 0.3).key === 'commons') { this.#string(t); for (const [i, s] of this.haze.entries()) { s.visible = this.lit > 0.02; s.material.opacity = this.lit * (0.34 + 0.08 * Math.sin(t * 1.3 + i)); } }
    for (const o of this.list) {
      if (o.gone) { if (go && D.left > 9 && o.wait < 99 && (o.wait -= dt) < 0) this.#comes(o); if (o.gone) continue; } any = true; const d = o.pos.distanceTo(D.paddler.c); if (!go || o.bye) { o.on = go; o.size = Math.max(0, o.size - dt * (D.phase === 'drift' ? 1.6 : 0.8)); if (D.phase === 'back') o.v.y -= 2.4 * D.weight * dt; if (o.size <= 0) { o.gone = true; o.on = o.bye = false; o.wait = 0.2; continue; } } else { o.size = Math.min(1, o.size + dt * 1.1); /* she has gone somewhere else: this one goes out, and comes out again near her */ if (d > 8 || walled(o.pos, D.paddler.c)) { if ((o.lost = (o.lost || 0) + dt) > 2.5) { o.bye = true; o.lost = 0; } } else o.lost = 0; }
      let hit = false; b.copy(o.pos).addScaledVector(o.v, dt); L.physics.touch(b.x, b.y, b.z, 0.12, (x, y, z) => { hit = true; const s = o.v.x * x + o.v.y * y + o.v.z * z; if (s < 0) { o.v.x -= 1.7 * s * x; o.v.y -= 1.7 * s * y; o.v.z -= 1.7 * s * z; } }); if (!hit && where(b.x, b.y, b.z)) o.pos.copy(b); else if (!hit) o.v.multiplyScalar(-1);
      if (o.on && o.size > 0.5) { D.paddler.mouth(v); const m = o.pos.distanceTo(v), mine = D.paddler.goal?.at === o.pos; if (mine && m < 0.45) D.paddler.goal.near += dt; if (m < (mine && D.paddler.goal.near > 0.6 ? 0.45 : 0.2)) { this.#catch(o); continue; } }
    }
    this.air.visible = any; for (const o of this.list) { const k = o.gone ? 0 : smooth(0, 1, o.size) * smooth(0.35, 1.3, o.pos.distanceTo(this.game.camera.position)) /* not right in front of the lens */, y = Math.sin(t * 0.6 + o.k) * 0.05; Q.setFromAxisAngle(o.axis, t * 0.5 + o.k).multiply(o.turn); w.copy(o.pos); if (D.phase === 'drift') w.y += y; this.air.setMatrixAt(o.i, M.compose(w, Q, S.setScalar(0.074 * k))); o.s.visible = k > 0.01; if (k > 0.01) { o.s.position.copy(w); o.s.scale.setScalar(0.62 * k); o.s.material.opacity = k * (0.5 + 0.1 * Math.sin(t * 1.6 + o.k)); } } this.air.instanceMatrix.needsUpdate = any;
    if (any && go && !G.noted('str_seen') && D.t > (D.count === 1 ? 10 : 4)) { G.note('str_seen'); G.hud.hint('Juno\u2019s paper stars are floating about. Fly to one and click to catch it', 7); }
  }
  markers() { const f = this.list.filter((o) => o.on); return f.length ? f.map((o) => ({ pos: o.pos, label: 'A paper star' })) : this.n < N ? [this.level.lead(this.at, 'The jar of paper stars, next to Juno')] : []; }
}
