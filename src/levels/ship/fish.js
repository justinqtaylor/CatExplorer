import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { Toy } from '../toy.js';
import { place } from './furnish.js';
import { watchers } from './pals.js';
import PLAN from './garden.json';

// Nine goldfish in the tank between the tomatoes and the window. The water of the tank feeds the salad beside it. They are curious: when she comes to the glass, some of them come to look, and swim along with her.
// She can put a paw on the glass. It moves with the mouse or with the usual keys, and whoever sees it for a while follows it. A tap on the glass, or a hasty paw, and they are gone behind the stones. They always come back. Nobody can reach them, and nobody wants to eat them.

const V = THREE.Vector3, PI = Math.PI, a = new V(), b = new V(), c = new V(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4(), rnd = (l, h) => l + (h - l) * Math.random();
const TANK = PLAN.things.find((o) => o.k === 'tank'), [W, , D] = TANK.size, AT = place(TANK.on, 'garden'), YAW = AT.yaw, FRONT = -D / 2; // told from the middle of the tank: x along the wall, y from the deck, z away from her
const X = W / 2 - 0.18, LOW = 0.56, HIGH = 1.38, NEAR = -0.40, DEEP = 0.29, STAND = FRONT - 0.37, N = 9, SEES = 0.85, reach = (y) => STAND + (y - 0.60) * 0.27; // how close she stands, so that the paw is on the glass however high it is, and the other one on the wooden rail in front of it
const world = (x, y, z, out = new V()) => { const s = Math.sin(YAW), k = Math.cos(YAW); return out.set(AT.x + k * x + s * z, AT.y + y, AT.z - s * x + k * z); };
const local = (p, out) => { const s = Math.sin(YAW), k = Math.cos(YAW), x = p.x - AT.x, z = p.z - AT.z; return out.set(k * x - s * z, p.y - AT.y, s * x + k * z); };
const SAY = { all: 'All nine fish followed you. They think you\u2019ve brought them something to eat.', late: 'The fish know you now. They come to the glass when you walk past, have you noticed?' };
export const CARD = () => ({ id: 'fish', name: 'Nine fish', hint: 'Get all nine fish to follow your paw. The big tank is in the garden, to the left of the tall window', cap: 6, got: 0 });

/** One fish of length 1 that looks along z. few: with fewer corners, for the setting Low. aFin: 0 for its body, and for a fin how far out on it a corner is; aRay: which way the rays of the fin run */
function shape(few) {
  const P = [], U = [], F = [], I = [], H = [[0, 0.010, 0.010], [0.03, 0.038, 0.030], [0.09, 0.074, 0.050], [0.17, 0.104, 0.066], [0.28, 0.130, 0.076], [0.40, 0.138, 0.076], [0.54, 0.124, 0.065], [0.68, 0.092, 0.046], [0.82, 0.058, 0.026], [0.93, 0.038, 0.014], [1, 0.036, 0.010]];
  const at = (s) => { let i = 1; while (i < H.length - 1 && H[i][0] < s) i++; const [s0, h0, w0] = H[i - 1], [s1, h1, w1] = H[i], u = clamp((s - s0) / (s1 - s0)), k = u * u * (3 - 2 * u) * 0.4 + u * 0.6; return [h0 + (h1 - h0) * k, w0 + (w1 - w0) * k]; }, len = 0.74, z = (s) => 0.5 - s * len, n = few ? 12 : 26, m = few ? 8 : 16, f = (k) => (few ? Math.ceil(k / 2) : k);
  for (let i = 0; i <= n; i++) { const s = (i / n) ** 1.15, [h, w] = at(s); for (let j = 0; j <= m; j++) { const t = (j / m) * 2 * PI, y = Math.cos(t); P.push(Math.sin(t) * w * (y < 0 ? 1.05 : 0.96), y * h * (y < 0 ? 0.96 : 1) - 0.006 * s, z(s)); U.push(s, j / m); F.push(0); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * (m + 1) + j; I.push(k, k + 1, k + m + 2, k, k + m + 2, k + m + 1); }
  /** A fin: f(u, v) gives a corner, u across the rays, v out along them */
  const fin = (nu, nv, at) => { const o = P.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(...at(i / nu, j / nv)); U.push(i / nu, j / nv); F.push(0.05 + 0.95 * (j / nv)); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const k = o + i * (nv + 1) + j; I.push(k, k + 1, k + nv + 2, k, k + nv + 2, k + nv + 1); } };
  fin(f(12), f(5), (u, v) => { const e = u * 2 - 1, q = Math.abs(e), L = 0.13 + 0.17 * q ** 1.4 - 0.05 * q ** 6; return [0.012 * Math.sin(e * 5) * v, e * (0.034 + 0.150 * v ** 0.85), z(0.985) - L * v]; }); // the tail
  fin(f(9), f(3), (u, v) => { const s = 0.30 + 0.42 * u, h = at(s)[0]; return [0, h * 0.94 + v * (0.115 - 0.075 * u) * Math.sin(Math.min(1, u * 5 + 0.15) * PI / 2), z(s) - v * (0.045 + 0.05 * u)]; }); // on its back
  fin(f(4), f(3), (u, v) => { const s = 0.74 + 0.09 * u, h = at(s)[0]; return [0, -h * 0.9 - v * (0.075 - 0.03 * u), z(s) - v * 0.07]; });
  for (const k of [-1, 1]) { fin(f(4), f(3), (u, v) => { const s = 0.235 + 0.03 * u; return [k * (0.058 + v * 0.085), -0.045 - 0.035 * u - v * (0.02 + 0.05 * u), z(s) - v * (0.085 - 0.03 * u)]; }); fin(f(4), f(3), (u, v) => { const s = 0.44 + 0.05 * u; return [k * (0.030 + v * 0.040), -0.112 - v * 0.060, z(s) - v * (0.075 - 0.02 * u)]; }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aFin', new THREE.Float32BufferAttribute(F, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** aSwim: where its tail is in the beat, how far it swings, how it bends round a curve, and which one it is (0 to 1) */
const HEAD = 'attribute float aFin; attribute vec4 aSwim; varying vec3 vO; varying vec2 vS; varying float vFin, vOne;\nfloat swing(float z, float fin){ float k = .5 - z; return aSwim.y*(.10 + k*k)*sin(aSwim.x - k*5.2 - fin*.5) - aSwim.z*(z - .15)*(z - .15)*sign(z - .15)*sign(z - .15); }\n';
const SKIN = /* glsl */`#include <color_fragment>
  { float s = vS.x, one = vOne; vec3 col; vec3 o = vO; float up = smoothstep(-.10, .10, o.y);
    float q = patch3(vec3(o.x*3., o.y*5., o.z*4.) + one*37.), kind = one*9.; vec3 red = mix(vec3(.86, .32, .055), vec3(.74, .115, .010), up), pale = mix(vec3(.80, .70, .58), vec3(.78, .72, .64), up), dark = mix(vec3(.33, .24, .12), vec3(.050, .048, .040), up);
    col = kind < 4.9 ? mix(red, mix(red, vec3(.80, .40, .06), .6), fract(kind*2.7)) : kind < 7.9 ? mix(pale, red, smoothstep(-.06, .06, q + (kind < 5.9 ? .12 : -.05))) : dark; col = mix(col, pale, (1. - smoothstep(-.125, -.055, o.y))*(kind < 7.9 ? .75 : .3));
    if (vFin > .02) { float ray = abs(fract(vS.x*13.) - .5)*2.; col = mix(col, kind < 7.9 ? vec3(.88, .50, .22) : vec3(.20, .17, .12), .45*vFin)*(.72 + .36*ray); diffuseColor.a = mix(.95, .42, smoothstep(.1, 1., vFin)) + .16*ray; }
    else { // scales, the edge of the gill, the eye, and the mouth
      vec2 g = vec2(s*30., vS.y*26.); g.y += .5*floor(mod(g.x, 2.)); vec2 e = fract(g) - vec2(.15, .5); float rim = smoothstep(.34, .60, length(e*vec2(.85, 1.))); col *= 1. - .30*rim*smoothstep(.20, .28, s)*smoothstep(1., .8, s); col *= 1. + .20*smoothstep(.30, .05, length(e))*smoothstep(.20, .28, s);
      float gill = length(vec2((o.z - .375)*1.1, o.y + .012)) - .092; col *= 1. - .45*smoothstep(.007, .0, abs(gill))*step(o.z, .37);
      float r = length(vec2(o.z - .424, o.y - .020)); col = mix(col, vec3(.62, .44, .16), smoothstep(.0245, .0215, r)); col = mix(col, vec3(.006), smoothstep(.0155, .0130, r)); col = mix(col, vec3(.9), smoothstep(.0045, .0030, length(vec2(o.z - .429, o.y - .026)))); col *= 1. - .5*smoothstep(.006, .001, abs(o.y + .016 - (.5 - o.z)*.25))*smoothstep(.462, .475, o.z);
    } diffuseColor.rgb = col; }`;
const paint = () => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.34, envMapIntensity: 0.6, side: THREE.DoubleSide, alphaToCoverage: true }); m.onBeforeCompile = (s) => {
  s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vS = uv; vFin = aFin; vOne = aSwim.w; transformed.x += swing(position.z, aFin);').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ float k = (swing(position.z + .02, aFin) - swing(position.z - .02, aFin))/.04; objectNormal = normalize(objectNormal + vec3(0., 0., -k*objectNormal.x)); }');
  s.fragmentShader = 'varying vec3 vO; varying vec2 vS; varying float vFin, vOne; float patch3(vec3 p){ return sin(p.x*1.3 + p.z*2.1)*sin(p.y*1.7 - p.z*1.1 + 1.)*.6 + sin(p.z*4.3 + p.y*2.9)*.22; }\n' + s.fragmentShader.replace('#include <color_fragment>', SKIN);
}; m.customProgramCacheKey = () => 'goldfish'; return m; };

export class Fish extends Toy {
  constructor(level) { super(level, 'fish'); this.done = this.game.noted('fish_done'); this.exit = 'Get down'; this.stands = true; this.rest = 0; this.list = []; this.paw = null; this.count = 0; this.view = { yaw: YAW + PI + 0.62, pitch: 0.16, dist: 2.05, fov: 48, dip: 0, look: world(0, 0.82, FRONT - 0.1) }; this.watch = [world(-1.2, 0, STAND - 0.55), world(-1.75, 0, STAND - 0.15)]; this.by = world(-0.6, 0, STAND - 1.3); }
  /** They come with the garden, see garden.js */
  join(group) {
    const g = shape(), few = shape(true), swim = (this.swim = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4)); swim.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSwim', swim); few.setAttribute('aSwim', swim); const m = (this.m = new THREE.InstancedMesh(g, paint(), N)); m.name = 'fish'; m.position.set(AT.x, AT.y, AT.z); m.rotation.y = YAW; m.userData.noWall = true; m.boundingSphere = new THREE.Sphere(new V(0, 1, 0), W / 2 + 0.4); this.low = (on) => { this.less = on; }; this.shapes = [g, few]; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < N; i++) this.list.push({ i, p: new V(rnd(-X, X), rnd(LOW, HIGH), rnd(NEAR, DEEP)), v: new V(), goal: new V(), wait: 0, yaw: rnd(0, 6), pitch: 0, roll: 0, turn: 0, ph: rnd(0, 6), k: 0, flee: 0, size: [0.23, 0.19, 0.21, 0.17, 0.20, 0.24, 0.18, 0.22, 0.26][i], lazy: rnd(0.8, 1.25) }); group.add(m); this.group = group; this.#swim(0.016);
  }
  /** Where the glass is in front of her, if she is close to it */
  #by(p) { const q = local(p.pos, c); return q.y > -0.3 && q.y < 0.5 && q.z < FRONT && q.z > FRONT - 1.35 && Math.abs(q.x) < W / 2 + 0.35 ? q : null; }

  target(p) { if (p.host || !this.m || this.rest > 0 || this.level.drift.phase !== 'way') return null; const q = this.#by(p); if (!q || q.z < FRONT - 1.05) return null; return { pos: world(clamp(q.x, -X, X), 0.7, FRONT, (this.at ||= new V())), label: 'Put a paw on the glass', range: 1.4, weight: 0.1, act: () => this.sit(p) }; }
  sit(p) { const q = local(p.pos, c); this.from = p.pos.clone(); this.x = clamp(q.x, -X + 0.1, X - 0.1); this.cur = new THREE.Vector2(this.x, 0.70); this.was = this.cur.clone(); this.fast = 0; this.t = 0; this.up = 0; this.full = 0; this.walks = false; p.attach(this); this.game.hud.hush(); this.paw = new V(this.x, 0.7, -0.33); for (const f of this.list) f.k = Math.min(f.k, 0.05); watchers(this.level, this.watch, this.by, () => p.host === this); if (!this.done) this.game.hud.hint('Move the paw with the mouse, and slowly, or they\u2019ll swim away', 6); }
  control(dt, p, input) {
    const G = this.game, m = p.model, t = (this.t += dt), C = this.cur, k = 0.0011 * G.settings.sens; if (t > 0.4) { C.x = clamp(C.x - input.lookX * k - input.move.x * dt * 0.55, -X, X); C.y = clamp(C.y - input.lookY * k * (G.settings.invert ? -1 : 1) + input.move.y * dt * 0.40, 0.60, 0.86); } input.lookX = input.lookY = 0; // the mouse is the paw here, and not the view
    this.fast = damp(this.fast, C.distanceTo(this.was) / Math.max(dt, 1e-3), 14, dt); this.was.copy(C); const far = C.x - this.x; if (Math.abs(far) > 0.24 || (this.walks && Math.abs(far) > 0.03)) { this.walks = true; this.x += Math.sign(far) * Math.min(Math.abs(far), 0.85 * dt * smooth(0.25, 0, this.up)); } else this.walks = false;
    this.up = damp(this.up, this.walks || t < 0.35 ? 0 : 1, 9, dt); this.z = damp(this.z ?? STAND, this.up > 0.5 ? reach(C.y) : STAND - 0.06, 9, dt); const side = far > 0 ? 1 : -1, u = smooth(0, 0.35, t); p.pos.lerpVectors(this.from, world(this.x, 0, this.z, b), u); p.hostSpeed = this.walks && this.up < 0.25 ? 0.85 : t < 0.35 ? 1 : 0; p.yaw = dampAngle(p.yaw, this.walks ? YAW + (side * PI) / 2 : YAW + clamp(far * 0.9, -0.3, 0.3), this.walks ? 9 : 7, dt); p.pose = t < 0.35 || this.up < 0.3 ? (p.hostSpeed ? 'walk' : 'stand') : 'ledge';
    if (input.hit('act') && this.up > 0.7) { m.swatSide = 1; m.swat = 1; this.tap = 0.12; } if (this.tap > 0 && (this.tap -= dt) <= 0) { G.audio.hiss({ f0: 2400, f1: 1300, t: 0.035, g: 0.16, q: 5 }); G.audio.tone({ f: 640, f1: 560, t: 0.12, g: 0.05 }); this.#scare(0.62); }
    m.press = (C.y + 0.01) / 1.3; if (this.up > 0.6) { if (!(m.swat > 0.55)) { m.swatSide = 1; m.swat = 0.5 + dt * 3.6; } } this.paw.set(clamp(this.walks ? this.x : C.x, -X, X), this.walks ? 0.62 : C.y, -0.33); if (this.fast > 1.25 && this.up > 0.6) this.#scare(0.40); (p.gaze ||= new V()).copy(world(C.x, C.y + 0.02, 0, a));
    const S = this.view; S.look.copy(world(this.x * 0.96 - 0.16, 0.80, FRONT - 0.12, a)); if (!this.done) this.#clock(dt); return !(t > 0.6 && input.hit('jump'));
  }
  released(p) { p.model.press = null; p.model.swat = Math.min(p.model.swat, 0.2); p.gaze = null; p.hostSpeed = 0; this.paw = null; this.rest = 0.8; this.game.hud.timer(null); p.vel.set(-Math.sin(YAW) * 1.2, 1.6, -Math.cos(YAW) * 1.2); }
  /** How many of them follow, and what happens when all of them do */
  #clock(dt) {
    const n = this.count, G = this.game; if (this.full || n === N) { this.full += dt; if (this.full > 0.8 && !this.done) { this.done = true; G.note('fish_done'); this.earn(6, 'All nine of them', world(this.cur.x, 0.95, FRONT)); G.hud.timer(0, 0, 'All nine follow her paw'); this.level.later(4, () => G.hud.timer(null)); const L = this.level, H = L.crew.hana; if (H) this.tell = true; } return; }
    G.hud.timer(Math.max(0.02, n / N), n, n === 1 ? 'fish follows her paw' : 'fish follow her paw');
  }
  #scare(r) { const P = this.paw; for (const f of this.list) { const d = f.p.distanceTo(P); if (d < r && f.flee <= 0) { f.flee = rnd(0.7, 1.3); f.k = 0; f.goal.copy(f.p).sub(P).setZ(Math.abs(f.p.z - P.z) + 0.2).normalize().multiplyScalar(rnd(0.6, 1.1)).add(f.p); f.goal.set(clamp(f.goal.x, -X, X), clamp(f.goal.y - 0.15, LOW, HIGH), clamp(f.goal.z, -0.1, DEEP)); f.wait = 1; } } }

  #swim(dt) {
    const { list, paw } = this, L = this.level, p = this.cat, w = L.drift.weight, loose = 1 - w, q = paw ? null : this.#by(p), t = shared.uTime.value, held = p.host === this && this.t > 0.7; let n = 0; for (const f of list) {
      f.flee -= dt; f.wait -= dt; let speed = 0.10 * f.lazy, near = false; const slot = f.i * 2.4, ring = 0.10 + 0.045 * (f.i % 4);
      if (held && f.flee <= 0) { const d = f.p.distanceTo(paw), calm = this.fast < 0.8; f.k = clamp(f.k + dt * (calm ? (d < SEES ? 0.045 + 0.13 * (SEES - d) + (this.fast > 0.03 ? 0.05 : 0) : 0.012) + 0.012 * this.count : -0.05)); } else if (!paw) f.k = Math.max(0, f.k - dt * 0.12);
      if (f.flee > 0) speed = 1.15; else if (paw && f.k > 0.3) { near = true; a.set(paw.x + Math.cos(slot + t * 0.12) * ring * 1.5, paw.y + 0.03 + Math.sin(slot + t * 0.12) * ring, paw.z + 0.05 + 0.055 * (f.i % 4)); f.goal.copy(a); speed = clamp(f.p.distanceTo(a) * 1.7, 0.015, 0.62); }
      else if (q && f.i % 9 < 5 && !loose) { near = true; f.goal.set(clamp(q.x + Math.cos(slot) * 0.32, -X, X), 0.74 + Math.sin(slot) * 0.14, NEAR + 0.05 + 0.05 * (f.i % 3)); speed = clamp(f.p.distanceTo(f.goal) * 0.9, 0.02, 0.42) * f.lazy; }
      else if (f.wait < 0 || f.p.distanceTo(f.goal) < 0.12) { f.goal.set(rnd(-X, X), rnd(LOW + 0.04, HIGH - 0.08), rnd(NEAR, DEEP)); f.wait = rnd(4, 11); } if (loose > 0.3) speed *= 1.7;
      f.goal.x = clamp(f.goal.x, -X, X); f.goal.y = clamp(f.goal.y, LOW, HIGH); f.goal.z = clamp(f.goal.z, NEAR, DEEP); a.copy(f.goal).sub(f.p); const far = a.length(); a.multiplyScalar(speed / Math.max(far, 0.05));
      for (const o of list) if (o !== f) { b.copy(f.p).sub(o.p); const d = b.length(), r = 0.13; if (d < r && d > 1e-4) a.addScaledVector(b, ((r - d) / r) * 0.35 / d); }
      f.v.lerp(a, 1 - Math.exp(-(f.flee > 0 ? 9 : 2.6) * dt)); f.p.addScaledVector(f.v, dt); f.p.x = clamp(f.p.x, -X, X); f.p.y = clamp(f.p.y, LOW, HIGH); f.p.z = clamp(f.p.z, NEAR, DEEP); const v = Math.hypot(f.v.x, f.v.z), all = f.v.length(); if (near && paw && f.p.distanceTo(paw) < 0.46) n++;
      const face = near && far < 0.09 ? Math.atan2((paw || q).x - f.p.x, FRONT - 0.1 - f.p.z) : v > 0.02 ? Math.atan2(f.v.x, f.v.z) : f.yaw, old = f.yaw; f.yaw = dampAngle(f.yaw, face, f.flee > 0 ? 12 : 3.4, dt); const bend = dt > 0 ? clamp(Math.atan2(Math.sin(f.yaw - old), Math.cos(f.yaw - old)) / dt, -4, 4) : 0; f.turn = damp(f.turn, bend, 8, dt);
      f.pitch = damp(f.pitch, clamp(-Math.atan2(f.v.y, Math.max(v, 0.05)) * 0.7, -0.6, 0.6) + loose * Math.sin(t * 0.7 + f.i) * 0.7, 4, dt); f.roll = damp(f.roll, loose * Math.sin(t * 0.43 + f.i * 1.9) * 2.4, 1.6, dt); // without weight there is no up and no down for them
      f.ph += dt * (3.2 + (all / f.size) * 5.5); const y = f.p.y + 0.004 * Math.sin(t * 1.3 + f.i * 2); M.compose(a.set(f.p.x, y, f.p.z), Q.setFromEuler(E.set(f.pitch, f.yaw, f.roll)), b.setScalar(f.size)); this.m.setMatrixAt(f.i, M); this.swim.setXYZW(f.i, f.ph, 0.055 + 0.26 * clamp(all / f.size / 2.4), clamp(f.turn * 0.10, -0.32, 0.32), (f.i + 0.4) / N);
    } this.m.instanceMatrix.needsUpdate = this.swim.needsUpdate = true; this.count = n;
  }
  update(dt) {
    this.rest -= dt; const C = this.level.crew, H = C.hana; if (this.tell && H && H.near < 7 && C.free && !this.cat.host && this.game.noted('met_hana')) { this.tell = false; C.remark('hana', C.grave ? SAY.late : SAY.all); } /* as soon as the cat has got down again */
    if (this.m && this.group.visible) this.m.geometry = this.shapes[+(this.less || this.game.camera.position.distanceTo(this.m.position) > 4.4)];
    if (this.m && this.group.visible) this.#swim(Math.min(dt, 0.05));
  }
  markers() { return this.done || !this.m ? [] : [this.level.lead(world(0, 1, FRONT), 'The tank with the fish, to the left of the tall window')]; }
}
