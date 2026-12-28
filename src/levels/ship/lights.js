import * as THREE from 'three';
import { clamp, dampAngle, rng, smooth } from '../../core/util.js';
import { sniffs } from '../../entities/kevinMoves.js';
import { DECK, STEP } from './plan.js';
import { place } from './furnish.js';
import { shade } from './keeps.js';

// The lights for a Christmas eleven years ago. The crate with them stands on top of a gray container in the hold, where nobody has looked since. The pup smells that there is something in it, and Kevin gets the lid open.
// Whoever is down there takes them up, and as soon as she has left the hold they hang in the commons, from beam to beam. co_crate the crate is open, co_lights she has seen them hanging. The scene is in the list of company.js.

const V = THREE.Vector3, PI = Math.PI, v = new V(), w = new V(), m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(), c1 = new THREE.Color(), flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), to = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);
/** Has this moment of a scene just come? */
const now = (s, t, at) => t >= at && t - s.dt < at;
// The crate: where it stands on the container, and its measures. Its front looks to the middle of the ship
const TOP = 2.3, ON = [2, 11.72, 1.4], W = 0.62, H = 0.33, D = 0.42, T = 0.018, OPEN = 1.85, crate = (x, z, y = 0) => { const p = place([ON[0], ON[1] + z, ON[2] + x], 'hold', TOP + y); return new V(p.x, p.y, p.z); };
/** Colored bulbs as there used to be: red, amber, green, blue, and a warm white */
const COLORS = [[1, 0.09, 0.045], [1, 0.50, 0.07], [0.10, 0.72, 0.20], [0.10, 0.27, 1], [1, 0.74, 0.40]];
// From beam to beam, across the whole room except for the galley
const HOOKS = [-1.5, -0.5, 0.5, 1.5, 2.5].map((k) => new V(Math.sin(k * STEP) * 10.4, DECK.commons.y + 2.80, Math.cos(k * STEP) * 10.4)), SAG = 0.52, EACH = 13, RINGS = 36;

const wood = (seed) => {
  const c = document.createElement('canvas'), w = (c.width = 512), h = (c.height = 256), x = c.getContext('2d'), R = rng(seed), r = (a, b) => a + (b - a) * R(); for (let k = 0; k < 3; k++) { const y = (k * h) / 3, b = r(-10, 10); x.fillStyle = `rgb(${150 + b},${112 + b},${72 + b * 0.7})`; x.fillRect(0, y, w, h / 3); for (let i = 0; i < 46; i++) { x.strokeStyle = `rgba(${R() < 0.6 ? '78,50,26' : '196,158,110'},${r(0.06, 0.26)})`; x.lineWidth = r(0.6, 2.4); const l = y + r(3, h / 3 - 3); x.beginPath(); x.moveTo(0, l); x.bezierCurveTo(w * 0.3, l + r(-5, 5), w * 0.7, l + r(-5, 5), w, l + r(-3, 3)); x.stroke(); } x.fillStyle = 'rgba(30,18,8,.8)'; x.fillRect(0, y - 1.5, w, 3); for (const e of [14, w - 14]) for (const d of [22, 62]) { x.fillStyle = '#3b3a38'; x.beginPath(); x.arc(e, y + d, 3.4, 0, 7); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
/** The light close over the container was taken from inside it, where it is dark (light.js). What stands on it takes the light a little further up */
const above = (m) => { m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMkP.y += .40;'); }; return m; };
const bulbShape = () => new THREE.LatheGeometry([[0, -0.056], [0.005, -0.0545], [0.0125, -0.045], [0.0165, -0.032], [0.0145, -0.018], [0.0085, -0.008]].map((p) => new THREE.Vector2(...p)), 14), capShape = () => new THREE.CylinderGeometry(0.0085, 0.0095, 0.021, 10).translate(0, 0.0005, 0);
let dot = null; const round = () => { if (dot) return dot; const n = 64, d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = Math.min(1, Math.hypot(i + 0.5 - n / 2, j + 0.5 - n / 2) / (n / 2)), q = (j * n + i) * 4; d.fill(255 * (0.75 * (1 - r) ** 3 + 0.25 * (1 - r * r) ** 2 * (1 - r)), q, q + 3); d[q + 3] = 255; } dot = new THREE.DataTexture(d, n, n); dot.magFilter = dot.minFilter = THREE.LinearFilter; dot.needsUpdate = true; return dot; };

/** A string of n bulbs: the bulbs, what they are screwed into, and the shine around each of them. set(i, where, how it hangs, how bright) */
class String_ {
  constructor(n, near, dark, size = 1) {
    this.n = n; this.size = new V(size, size, size); const g = (this.group = new THREE.Group()); this.on = new Float32Array(n).fill(1); this.bulbs = new THREE.InstancedMesh(bulbShape(), new THREE.MeshBasicMaterial(), n); this.caps = new THREE.InstancedMesh(capShape(), new THREE.MeshStandardMaterial({ color: 0x16301f, roughness: 0.6, envMapIntensity: 0.4 }), n);
    const G = new THREE.BufferGeometry(); this.at = new Float32Array(n * 3); this.col = new Float32Array(n * 3); G.setAttribute('position', new THREE.BufferAttribute(this.at, 3)); G.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); this.glow = new THREE.Points(G, new THREE.PointsMaterial({ size: near, map: round(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: dark })); this.glow.renderOrder = 4; for (const o of [this.bulbs, this.caps, this.glow]) { o.frustumCulled = false; o.userData.noWall = true; g.add(o); } for (let i = 0; i < n; i++) this.light(i, 1);
  }
  color(i) { return COLORS[(i * 2 + (i % 7 === 3 ? 1 : 0)) % 5]; }
  light(i, k) { this.on[i] = k; const c = this.color(i), l = 0.045 + 1.15 * k; this.bulbs.setColorAt(i, c1.setRGB(c[0] * l + 0.02 * k, c[1] * l + 0.02 * k, c[2] * l + 0.02 * k)); this.col.set(c.map((q) => q * k), i * 3); this.bulbs.instanceColor.needsUpdate = this.glow.geometry.attributes.color.needsUpdate = true; }
  place(i, p, q) { m4.compose(p, q, this.size); this.bulbs.setMatrixAt(i, m4); this.caps.setMatrixAt(i, m4); v.set(0, -0.034 * this.size.x, 0).applyQuaternion(q).add(p); this.at.set([v.x, v.y, v.z], i * 3); this.bulbs.instanceMatrix.needsUpdate = this.caps.instanceMatrix.needsUpdate = this.glow.geometry.attributes.position.needsUpdate = true; }
}

const onTop = (p) => Math.abs(p.pos.y - DECK.hold.y - TOP) < 0.25 && p.grounded && p.speed < 4;
/** One of them finds it, the other one gets it open */
const lid = {
  id: 'co_crate', who: 'kevin', far: 4, leash: 6, apart: 1.6, rest: 30,
  ready(C, p, K) {
    const G = C.game, P = G.pup, mid = crate(0, 0); if (G.noted('co_crate') || !C.free('pup') || !onTop(p) || flat(p.pos, mid) > 2.2 || !C.calm(40) || K.unseen(mid)) return null; const S = [C.crew.rack, C.crew.bench].find((k) => C.listens(k, 17)); if (!S) return null; const pup = crate(-0.17, -0.42), dog = crate(0.33, -0.55); for (const [f, q] of [[P, pup], [K, dog]]) { if (Math.abs(f.pos.y - q.y) > 0.3 || f.footing(q.x, q.z, q.y) === null || flat(q, p.pos) < 0.42 || flat(f.pos, q) > 3) return null; } if (flat(mid, p.pos) < 0.55) return null; return { pos: mid, S, pup, dog };
  },
  *play(s, at, C) {
    const { kevin, p } = s, G = C.game, A = s.A, X = C.lights, { S } = at, two = new s.constructor(G, ['pup'], function* () {}), pup = two.pup, f = pup.f, front = crate(0, -D / 2, H - 0.01), low = crate(-0.1, -D / 2 - 0.01, H * 0.55), edge = crate(0.2, -D / 2 - 0.015, H - 0.015), into = crate(0, 0, H * 0.7); f.leash = 6; f.apart = 1.6; s.mate = f; let eye = front, tock = 0;
    s.each = (dt) => { two.dt = dt; C.guard(s); if (!f.on || !f.group.visible || f.fear > 0 || f.job !== pup.job) s.quit = true; s.see(eye); }; s.ends.push(() => { two.over = true; if (!G.noted('co_crate')) X.shut(); });
    // There is something in there
    yield* s.wait(1.1, (t) => { pup.turn(front, 5); pup.is({ look: front }); kevin.turn(f.pos, 4); kevin.is({ look: t > 0.5 ? two.eyeOf(pup)() : null, wag: 0.3 }); if (now(s, t, 0.3)) sniffs(A, 0.9, 3); }); let here = false; yield* s.with(two.go(pup, at.pup, 1.5, { look: front, near: 0.06, secs: 6 }), () => { kevin.turn(f.pos, 4); kevin.is({ look: two.eyeOf(pup)(), wag: 0.4 }); here = flat(f.pos, at.pup) < 0.12; }); if (!here) return;
    const watch = () => { kevin.turn(front, 5); kevin.is({ look: two.eyeOf(pup)(), wag: 0.5 }); }; yield* s.wait(1.3, (t) => { pup.turn(low, 9); pup.is({ pose: t > 0.7 ? 'crouch' : 'stand', look: low }); watch(); if (now(s, t, 0.2) || now(s, t, 0.8)) sniffs(A, 1, 3); }); f.yip(0.5);
    // He jumps against the lid, but he is too light for it
    for (const k of [0, 1]) { yield* s.wait(0.34, (t, u) => { pup.turn(front, 9); pup.is({ pose: f.air, free: true, up: Math.sin(u * PI) * 0.17, look: front }); watch(); if (now(s, t, 0.17)) { X.push(0.09 + 0.03 * k); C.dust(front, 2, to(crate(0, 0), front)); } }); yield* s.wait(0.42, (t) => { pup.is({ look: front }); watch(); }); } A.thud(); f.whine(0.6); yield* s.wait(1.0, () => { pup.turn(kevin.pos, 6); pup.is({ pose: 'sit', look: s.eyeOf(kevin)() }); watch(); });
    // The other one has a longer nose
    here = false; yield* s.with(s.go(kevin, at.dog, 1.6, { look: front, near: 0.07, wag: 0.6, secs: 6 }), () => { pup.is({ pose: 'sit', look: s.eyeOf(kevin)() }); here = flat(kevin.pos, at.dog) < 0.14; }); if (!here) return; const looks = () => { pup.turn(front, 5); pup.is({ pose: 'sit', look: front }); };
    yield* s.wait(1.2, (t) => { kevin.turn(edge, 7); kevin.is({ nose: edge, wag: 0.6 }); looks(); if (now(s, t, 0.4)) sniffs(A, 1.1, 4); }); yield* s.wait(0.7, (t, u) => { kevin.turn(edge, 7); X.hold(0.16 * Math.sin(u * PI)); w.copy(edge); w.y += 0.05 * Math.sin(u * PI); kevin.is({ nose: w, wag: 0.4 }); looks(); }); A.thud(); yield* s.wait(0.5, () => { kevin.is({ look: front, cock: 0.42, wag: 0.4 }); looks(); });
    A.creak(); yield* s.wait(0.5, (t, u) => { kevin.turn(edge, 7); X.hold(0.75 * u * u); w.copy(edge); w.y += 0.2 * u * u; kevin.is({ nose: w, wag: 0.7 }); looks(); }); X.fling(); C.dust(crate(0, 0.1, H + 0.05), 7, to(front, crate(0, 0))); A.hiss({ f0: 700, f1: 420, t: 0.25, g: 0.07, q: 0.8 }); eye = into;
    // Dark. And then one of them after the other
    yield* s.wait(1.0, (t) => { kevin.turn(into, 6); kevin.is({ look: into, wag: 0.3 }); pup.turn(into, 6); pup.is({ look: into }); if (now(s, t, 0.35)) A.clang(); }); X.wake(); const back = crate(-0.2, -0.62); if (f.footing(back.x, back.z, back.y) !== null && flat(back, p.pos) > 0.35) yield* s.with(two.leap(pup, back, 0.26, 0.1, 'pounce', { back: true, look: into }), () => kevin.is({ look: into, wag: 0 }));
    yield* s.wait(1.9, (t) => { pup.turn(into, 6); pup.is({ pose: t < 1.1 ? 'crouch' : 'stand', look: into }); kevin.is({ look: into, wag: smooth(0.6, 1.5, t), cock: t > 0.5 && t < 1.5 ? -0.42 : 0 }); if ((tock -= s.dt) < 0) { tock = 0.27; A.tone({ f: [587, 740, 880, 988, 1175][Math.floor(Math.random() * 5)], t: 0.7, g: 0.018, wet: 1, a: 0.005 }); } });
    C.won(2, 'Lights for Christmas', into); C.level.log.began('ship:lights'); G.hud.hint('Lights for a Christmas eleven years ago. They still work', 5); yield* s.all(s.hop(kevin, 0.1, 0.3, into), two.hop(pup, 0.16, 0.32, into));
    // It can be seen from down there
    const both = () => { pup.turn(into, 4); pup.is({ pose: 'sit', look: into }); kevin.turn(into, 4); kevin.is({ pose: 'sit', look: into, wag: 0.7 }); }; for (let t = 0; t < 5 && C.crew.list.some((k) => k.word > 0); t += s.dt) { both(); yield; } const t = S.say(C.words.lights[S.who]); X.by = S.who; C.crew.quiet = t + 6; C.crew.next = null; Object.assign(S, { gaze: t + 2 }); yield* s.wait(t + 1.5, both);
  },
};
export const LIGHTS = [lid];

export class Lights {
  constructor(C) {
    const L = (this.level = C.level), G = (this.game = C.game), g = (this.box = new THREE.Group()), tint = (seed, k = 1) => above(new THREE.MeshStandardMaterial({ map: wood(seed), color: new THREE.Color(k, k, k), roughness: 0.85, envMapIntensity: 0.45 })), side = tint(5, 0.82), dark = tint(6, 0.35), iron = above(new THREE.MeshStandardMaterial({ color: 0x3a3c3e, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.5 })), add = (w_, h, d, x, y, z, m, on = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w_, h, d), m); o.position.set(x, y, z); o.userData.noWall = true; on.add(o); return o; }; this.C = C;
    const p = crate(0, 0); g.position.copy(p); g.rotation.y = place(ON, 'hold').yaw; const h = H - T; for (const s of [-1, 1]) { add(W, h, T, 0, h / 2, s * (D / 2 - T / 2), side); add(T, h, D - 2 * T, s * (W / 2 - T / 2), h / 2, 0, side); add(W - 2 * T, h - 0.004, 0.002, 0, h / 2, s * (D / 2 - T - 0.001), dark); add(0.002, h - 0.004, D - 2 * T, s * (W / 2 - T - 0.001), h / 2, 0, dark); for (const e of [-1, 1]) add(0.034, h, 0.034, s * (W / 2 - 0.015), h / 2, e * (D / 2 - 0.015), iron).scale.set(1, 1.001, 1); } add(W - 2 * T, 0.01, D - 2 * T, 0, 0.008, 0, dark);
    this.lid = new THREE.Group(); this.lid.position.set(0, h, D / 2); g.add(this.lid); add(W + 0.012, T, D + 0.012, 0, T / 2, -D / 2, side, this.lid); for (const s of [-1, 1]) add(0.05, 0.012, D, s * (W / 2 - 0.1), T + 0.005, -D / 2, tint(9, 0.85), this.lid); const f = shade(W / 2, D / 2, 0.22, 0.7); f.rotation.x = -PI / 2; f.position.y = 0.006; g.add(f); L.scene.add(g); this.wall = L.physics.addBox({ x: p.x, z: p.z, hx: W / 2, hz: D / 2, yaw: g.rotation.y, bottom: p.y, top: p.y + H, tag: 'nocam' });
    // In there they lie in a heap, with their cable around them
    const R = rng(23), n = 26, heap = (this.heap = new String_(n, 0.24, 0.45)), P = []; for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / n); w.set(Math.cos(a) * r * (W / 2 - 0.07), 0.175 + 0.09 * (1 - r * r) + R() * 0.03, Math.sin(a) * r * (D / 2 - 0.065)); q1.setFromEuler(e1.set(R() * 2.6 - 1.3, R() * 6, R() * 2.6 - 1.3)); heap.place(i, w, q1); P.push(w.clone().add(v.set(R() * 0.05 - 0.025, 0.012 + R() * 0.02, R() * 0.05 - 0.025))); }
    const cable = new THREE.MeshStandardMaterial({ color: 0x142a1b, roughness: 0.7, envMapIntensity: 0.35 }); { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 220, 0.0036, 6), cable); o.userData.noWall = true; heap.group.add(o); } g.add(heap.group); heap.group.visible = false;
    this.shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: round(), color: new THREE.Color(1, 0.62, 0.30), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); this.shine.scale.setScalar(1.3); this.shine.position.set(0, 0.34, 0); this.shine.userData.noWall = true; g.add(this.shine);
    // And up there, one arc after the other
    const hung = (this.hung = new String_(EACH * (HOOKS.length - 1), 0.62, 0.42, 1.6)), m = (HOOKS.length - 1) * RINGS; this.line = new THREE.BufferGeometry(); this.line.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 4 * 3), 3)); const ix = []; for (let k = 0; k < HOOKS.length - 1; k++) for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < 4; j++) { const a = (k * RINGS + i) * 4 + j, b = (k * RINGS + i) * 4 + ((j + 1) % 4); ix.push(a, b, a + 4, b, b + 4, a + 4); } this.line.setIndex(ix); { const o = new THREE.Mesh(this.line, new THREE.MeshBasicMaterial({ color: 0x0b140d })); o.frustumCulled = false; o.userData.noWall = true; hung.group.add(o); } this.#hang(1, 0); L.scene.add(hung.group); hung.group.visible = false;
    this.a = this.v = this.t = 0; this.state = 'shut'; this.up = G.noted('co_crate'); this.seen = 0; if (this.up) { this.state = 'open'; this.a = OPEN; } this.lid.rotation.x = this.a;
  }
  /** The arcs from hook to hook. g: how much weight there is. Without any they drift about like weed under water */
  #hang(g, t) {
    const at = (k, u, out) => { const p = HOOKS[k], q = HOOKS[k + 1], n = Math.sin(u * PI); out.lerpVectors(p, q, u); out.y += -4 * SAG * u * (1 - u) * g + (1 - g) * n * (0.05 * Math.sin(u * 9 + t * 0.7 + k) - 0.09); const s = (1 - g) * n * 0.17 * Math.sin(u * 7 - t * 0.5 + k * 2); out.x -= Math.sin((k - 1) * STEP) * s; out.z -= Math.cos((k - 1) * STEP) * s; return out; };
    const P = this.line.attributes.position.array, r = 0.0055; let i = 0; for (let k = 0; k < HOOKS.length - 1; k++) { const yaw = (k - 1) * STEP, s = Math.sin(yaw) * r, c = Math.cos(yaw) * r; for (let j = 0; j < RINGS; j++) { at(k, j / (RINGS - 1), w); P.set([w.x, w.y + r, w.z, w.x + s, w.y, w.z + c, w.x, w.y - r, w.z, w.x - s, w.y, w.z - c], i); i += 12; } for (let j = 0; j < EACH; j++) { const n = k * EACH + j, u = (j + 0.5) / EACH; at(k, u, w); w.y -= 0.018; q1.setFromEuler(e1.set((1 - g) * 2.4 * Math.sin(n * 1.7 + t * 0.2) + 0.12 * Math.sin(n * 2.3), n, (1 - g) * 1.6 * Math.sin(n * 2.9 + t * 0.17) + 0.1 * Math.sin(n * 3.7))); this.hung.place(n, w, q1); } } this.line.attributes.position.needsUpdate = true;
  }
  // ---- The lid
  /** From below, but not far enough */
  push(k) { this.v = 0; this.a = k; this.game.audio.tone({ f: 260, f1: 190, t: 0.07, g: 0.09, type: 'triangle' }); }
  hold(k) { this.a = k; this.v = 0; this.held = 2; }
  fling() { this.state = 'open'; this.v = 5; }
  shut() { this.state = 'shut'; this.heap.group.visible = false; this.t = 0; }
  /** One bulb after the other */
  wake() { this.t = 0.001; }
  update(dt) {
    const L = this.level, G = this.game, p = this.C.cat, y = p.pos.y, up = Math.abs(y - DECK.commons.y) < 4, down = Math.abs(y - DECK.hold.y) < 6.5; this.box.visible = down; this.held = Math.max(0, (this.held || 0) - 1);
    if (this.state === 'open') { if (this.a < OPEN || this.v < 0) { this.v += 3 * dt * Math.sin(this.a); this.a += this.v * dt; if (this.a > OPEN) { this.a = OPEN; if (Math.abs(this.v) > 0.8) G.audio.thud(); this.v = Math.abs(this.v) > 0.8 ? -this.v * 0.2 : 0; } } } else if (!this.held && this.a > 0) { this.v -= 22 * dt; this.a = Math.max(0, this.a + this.v * dt); if (!this.a) { G.audio.tone({ f: 210, f1: 150, t: 0.06, g: 0.1, type: 'triangle' }); this.v = 0; } } this.lid.rotation.x = this.a;
    // As long as she is in the hold they are still in there
    if (G.noted('co_crate') && !this.up && !down) this.up = true; const H_ = this.heap; H_.group.visible = down && this.state === 'open' && !this.up; if (H_.group.visible) { const t = this.t > 0 ? (this.t += dt) : 0; if (t < 4 || !this.lit) { this.lit = t >= 4; for (let i = 0; i < H_.n; i++) { const k = t - ((i * 7) % H_.n) * 0.062; H_.light(i, t > 0 ? clamp(k / 0.12) * (k > 0.12 && k < 0.24 ? 0.35 : 1) : 0); } } } else this.lit = false; this.shine.material.opacity = H_.group.visible && this.t > 0 ? 0.30 * smooth(0.1, 2, this.t) : 0;
    const F = this.hung; F.group.visible = this.up && up; if (!F.group.visible) return; const g = L.drift.weight, late = this.C.crew.grave ? 0.55 : 1; if (g < 0.999 || !this.rests) { this.#hang(smooth(0, 1, g), L.time || 0); this.rests = g >= 0.999; } if (this.late !== late) { this.late = late; for (let i = 0; i < F.n; i++) F.light(i, late); }
    if (!G.noted('co_lights') && G.state === 'play' && this.C.calm(5) && Math.abs(y - DECK.commons.y) < 0.5 && Math.hypot(p.pos.x, p.pos.z) > 4.2) { if ((this.seen += dt) > 2.5) { G.note('co_lights'); G.said.add('co_lights'); G.treat(2, 'The lights are up', w.copy(p.pos).setY(y + 0.8).clone()); L.log.ended('ship:lights'); } }
  }
}
