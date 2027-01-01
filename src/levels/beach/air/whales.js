import * as THREE from 'three';
import { clamp, lerp, smooth, TAU } from '../../../core/util.js';
import { GLSL_AIR } from '../sea.js';
import { SEA } from '../layout.js';

// Humpback whales, seen from the plane. In winter they come down from the north to have their calves, and swim along the edge of the bank where the bottom falls away. What is under water is drawn into a picture of its own
// first, dimmed and colored by as much water as is over it, and the sea in view.js looks at that picture through its waves. What is out of the water is a thing like all others.

const V = THREE.Vector3, V2 = THREE.Vector2, V4 = THREE.Vector4, HALF = Math.PI / 2, rnd = (a, b) => a + (b - a) * Math.random();

/** One whale, 13.8 m long, its nose toward +z: body, back fin, two long flippers and the tail, each a tube through a row of rings. aPart: which part, how far out on it, how white. */
function whaleShape() {
  const P = [], A = [], I = [], tube = (rows, ring, in_) => { const n = rows.length, at = P.length / 3; for (const r of rows) for (let k = 0; k < ring; k++) { const [p, a] = r((k / ring) * TAU); P.push(...p); A.push(...a); } for (let j = 0; j < n - 1; j++) for (let k = 0; k < ring; k++) { const a = at + j * ring + k, b = at + j * ring + ((k + 1) % ring), c = a + ring, d = b + ring; in_ ? I.push(a, b, c, b, d, c) : I.push(a, c, b, b, c, d); } };
  // z, half width, top, bottom
  const B = [[6.62, 0.03, -0.02, -0.06], [6.52, 0.36, 0.10, -0.34], [6.2, 0.66, 0.22, -0.66], [5.6, 0.92, 0.38, -0.98], [4.8, 1.10, 0.54, -1.20], [3.9, 1.24, 0.78, -1.36], [2.9, 1.38, 0.90, -1.48], [1.6, 1.48, 1.04, -1.52], [0.2, 1.42, 1.10, -1.42], [-1.2, 1.20, 1.12, -1.18], [-2.5, 0.90, 0.98, -0.90], [-3.8, 0.56, 0.70, -0.58], [-4.9, 0.30, 0.44, -0.38], [-5.7, 0.17, 0.26, -0.25], [-6.3, 0.10, 0.10, -0.10], [-6.5, 0.02, 0.02, -0.02]];
  const N = 52, cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), row = (u) => { const f = u * (B.length - 1), i = Math.min(B.length - 2, Math.floor(f)), g = (k) => B[clamp(k, 0, B.length - 1)]; return [0, 1, 2, 3].map((k) => cat(g(i - 1)[k], g(i)[k], g(i + 1)[k], g(i + 2)[k], f - i)); }, sp = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  tube(Array.from({ length: N }, (_, j) => { const [z, w, t, b] = row(j / (N - 1)); return (a) => { const c = Math.cos(a), s = Math.sin(a), y = c > 0 ? t * sp(c, 0.92) : -b * sp(c, 0.92); return [[Math.max(w, 0.02) * sp(s, 0.86), y, z], [0, 0, smooth(-0.05, -0.5, c) * smooth(-2.6, 0.5, z)]]; }; }), 30, true);
  tube(Array.from({ length: 7 }, (_, j) => { const k = j / 6; return (a) => [[Math.sin(a) * lerp(0.15, 0.02, k), 0.98 + k * 0.46, -1.75 - k * 0.45 - Math.cos(a) * lerp(0.62, 0.10, k ** 0.7) * (k > 0.99 ? 0.2 : 1)], [0, 0, 0]]; }), 10);
  for (const s of [1, -1]) {
    tube(Array.from({ length: 26 }, (_, j) => { const k = j / 25, L = k * 4.5, back = 0.42 + k * 0.42, w = (0.44 + 0.16 * Math.sin(Math.min(1, k * 1.9) * Math.PI * 0.75)) * (1 - k ** 3 * 0.55) * (k > 0.99 ? 0.12 : k > 0.95 ? 0.62 : 1), h = lerp(0.15, 0.035, k), x = 1.05 + Math.sin(HALF - back * 0.8) * L, y = -0.62 - L * 0.10, z = 2.9 - Math.sin(back * 0.8) * L; return (a) => { const c = Math.cos(a), lead = c > 0 ? 1 + 0.10 * Math.sin(k * 44) * smooth(0.12, 0.3, k) : 1, q = c * w * lead; return [[s * (x + q * Math.sin(back)), y + Math.sin(a) * h, z + q * Math.cos(back)], [s, k, 1]]; }; }), 12, s < 0);
    tube(Array.from({ length: 16 }, (_, j) => { const k = j / 15, w = lerp(0.74, 0.10, k ** 1.5) * (k > 0.99 ? 0.2 : 1), notch = 0.34 * Math.exp(-k * 9), x = 0.02 + 2.35 * k, z = -6.35 - 0.95 * k ** 1.25; return (a) => { const c = Math.cos(a), q = c > 0 ? c * w : c * (w - notch) * (1 + 0.05 * Math.sin(k * 60)); return [[s * x, 0.02 + Math.sin(a) * lerp(0.15, 0.02, k) + 0.10 * k * k, z + q], [2 * s, k, 0]]; }; }), 12, s < 0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

const SHAPE = /* glsl */`attribute vec3 aPart; uniform vec4 uAt, uTurn, uSwim; varying vec3 vW, vN, vL, vA;
vec2 rot(vec2 p, float a){ float s = sin(a), c = cos(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }
/** Flippers up and down, the wave that runs down to the tail, the back bent, and then the whole whale turned. */
void whale(){
  vec3 p = position, n = normal; vL = p; vA = aPart;
  if (abs(aPart.x) == 1.) { float sd = aPart.x, a = (sd > 0. ? uSwim.z : uSwim.w)*(.75 + .5*aPart.y)*sd; vec2 h = vec2(1.05*sd, -.62); p.xy = h + rot(p.xy - h, a); n.xy = rot(n.xy, a); }
  float t = clamp((2.4 - p.z)/9., 0., 1.2), k = uSwim.y*t*t; p.y += k*sin(uSwim.x - t*1.7); float e = k*.42*cos(uSwim.x - t*1.7); if (abs(aPart.x) == 2.) { vec2 h = vec2(-5.9, 0.); p.zy = h + rot(p.zy - h, -e*1.6); n.zy = rot(n.zy, -e*1.6); }
  float b = uTurn.w; if (abs(b) > .0005) { float R = 1./b, a = p.z*b; p = vec3(p.x, (R + p.y)*cos(a) - R, (R + p.y)*sin(a)); n.zy = rot(n.zy, -a); }
  p.xy = rot(p.xy, uTurn.z); n.xy = rot(n.xy, uTurn.z); p.zy = rot(p.zy, uTurn.y); n.zy = rot(n.zy, uTurn.y); float s = sin(uTurn.x), c = cos(uTurn.x); vN = vec3(n.x*c + n.z*s, n.y, n.z*c - n.x*s); vW = uAt.xyz + vec3(p.x*c + p.z*s, p.y, p.z*c - p.x*s)*uAt.w;
}`;
const SKIN = /* glsl */`uniform sampler2D uSpots; uniform float uTime, uLevel, uGain, uSeed; uniform vec4 uAt; varying vec3 vW, vN, vL, vA; ${GLSL_AIR}
/** Black above and white below, the flippers white on both sides, as they are in the Atlantic. */
vec3 skin(){
  vec3 t = texture2D(uSpots, vL.xz/7.3 + uSeed).rgb, u = texture2D(uSpots, vL.zy/3.1 + uSeed*1.7).rgb; float part = abs(vA.x); vec3 dark = mix(vec3(.060, .068, .076), vec3(.165, .180, .185), step(uAt.w, .6))*(.7 + .7*t.r), white = vec3(.72, .74, .72)*(.86 + .2*u.r); float w;
  if (part == 1.) w = .92 - .80*smoothstep(.56, .70, t.r*.8 + (1. - vA.y)*.22); else if (part == 2.) w = vN.y < 0. ? smoothstep(.40, .55, t.r + .12 - abs(vA.y - .5)*.2) : 0.; else { w = smoothstep(.35, .65, vA.z + (t.g - .5)*.5); w *= mix(1., .35, smoothstep(.2, .75, .5 + .5*sin(atan(vL.x, -vL.y)*30.))); w = max(w, .35*smoothstep(.70, .8, u.g)*smoothstep(3., 5.5, vL.z)); }
  return mix(dark, white, w); }`;
/** Under water: what is deep is dim and blue, white turns to turquoise. It is seen higher than it is, as in every pool. */
const underVS = /* glsl */`${SHAPE} uniform float uLevel; void main(){ whale(); vec3 w = vW; w.y = uLevel - (uLevel - w.y)*(w.y < uLevel ? .78 : 1.); gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); }`;
const underFS = /* glsl */`${SKIN} void main(){ float D = uLevel - vW.y; if (D < 0.) discard; vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(vec3(uSun.x*.75, .87, uSun.z*.75)); float cosT = sqrt(1. - (1. - V.y*V.y)*.5625), path = D*(.56 + .44/cosT), net = texture2D(uSpots, vW.xz/13. + vN.xz*.1).b*.5 + texture2D(uSpots, vW.xz/8.3 + uTime*.011).b*.5;
  vec3 c = skin()*(.30 + .22*N.y + .66*max(dot(N, L), 0.)*(1. + 1.1*smoothstep(.70, .98, net)*exp(-D*.12))); c = c*exp(-vec3(1.25, .150, .100)*path) + mix(vec3(.004, .078, .205), vec3(.004, .052, .175), smoothstep(12., 38., D))*(1. - exp(-vec3(.5, .28, .24)*D)); float a = 1. - smoothstep(15., 26., D); gl_FragColor = vec4(c*a, a); }`;
/** Out of it: wet and shining. */
const overVS = /* glsl */`${SHAPE} void main(){ whale(); gl_Position = projectionMatrix*viewMatrix*vec4(vW, 1.); }`;
const overFS = /* glsl */`${SKIN} void main(){ if (vW.y < uLevel - .35) discard; vec3 V = cameraPosition - vW, N = normalize(vN); float dist = length(V); V /= dist; vec3 H = normalize(V + uSun), R = reflect(-V, N); float nl = max(dot(N, uSun), 0.), f = .02 + .30*pow(1. - max(dot(N, V), 0.), 5.);
  vec3 c = skin()*(vec3(1.02, .96, .84)*nl + vec3(.24, .33, .42)*(.6 + .4*N.y)); c = mix(c, airAt(normalize(vec3(R.x, abs(R.y), R.z))), f*step(0., R.y + .3)) + vec3(1., .95, .85)*(pow(max(dot(N, H), 0.), 90.)*.9)*step(.01, nl); c *= uGain; c = mix(c, hazeAt(-V), 1. - exp(-dist*dist*1.15e-7)); gl_FragColor = vec4(c, 1.); }`;

/** The three places where whales are seen on the way round, in the world: the plane goes in a circle round the first, and passes the others. `by`: where the way comes by, `at`: how many metres before that it begins, `to`: how many after it ends. */
const PLACES = [{ x: -1700, z: -361, yaw: 0.5, by: [-1765, -300], at: 260, to: 600 }, { x: -1265, z: -372, yaw: 1.62, by: [-1265, -300], at: 170, to: 210 }, { x: -905, z: -350, yaw: 1.25, by: [-930, -282], at: 165, to: 230 }];
/** What there is to see, one row for each flight; after the last it begins again. */
const DAYS = [['rest', 'dive', 'breach'], ['side', 'breach', 'dive'], ['slap', 'rest', 'breach'], ['rest', 'breach', 'side']];
/** How many there are, what the pilot says, and what the points are for. */
const TOLD = {
  rest: { n: 2, say: 'Look on the left. That’s a mother and her calf, right under the surface.', got: 'A mother and her calf' },
  dive: { n: 2, say: 'There are two more on the left, side by side. When the tail goes up, they’re about to dive for a while.', got: 'Two whales side by side' },
  breach: { n: 1, say: 'Keep watching the water on the left, because there’s a big one coming up.', got: 'A whale jumped' },
  side: { n: 3, say: 'There are three of them on the left, swimming side by side.', got: 'Three whales side by side' },
  slap: { n: 1, say: 'See the one on the left? It’s lying on its side and slapping the water with its flipper.', got: 'A whale slapping the water' },
};
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

export class Whales {
  constructor(level, flight, view) {
    this.level = level; this.flight = flight; this.view = view; this.game = level.game; this.geo = whaleShape(); this.deep = new THREE.Scene(); this.deep.matrixWorldAutoUpdate = false; this.rt = null; this.cold = 2; this.list = []; this.act = null; this.next = 0; this.seen = 0; this.marks = Array.from({ length: 6 }, () => ({ x: 0, z: 0, r: 0, k: 0, grow: 0, fade: 1, slick: false })); this.eye = null; this.F = new THREE.Frustum(); this.M = new THREE.Matrix4(); this.size = new V2(); this.p = new V();
    const U = view.U; this.level0 = { value: SEA };
    for (let i = 0; i < 3; i++) {
      const u = { uAt: { value: new V4(0, 0, 0, 1) }, uTurn: { value: new V4() }, uSwim: { value: new V4() }, uSpots: U.uSpots, uTime: U.uTime, uSun: U.uSun, uNoise: U.uNoise, uGain: U.uGain, uLevel: this.level0, uSeed: { value: i * 0.37 } };
      const under = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: underVS, fragmentShader: underFS, side: THREE.DoubleSide, blending: THREE.NoBlending })), over = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: overVS, fragmentShader: overFS, side: THREE.DoubleSide }));
      for (const m of [under, over]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; } over.userData.order = 0; this.deep.add(under); view.group.add(over); this.list.push({ i, under, over, u, x: 0, y: -40, z: 0, yaw: 0, pitch: 0, roll: 0, bend: 0, ph: i * 2, amp: 0.2, fl: 0, fr: 0, k: 1, on: false, seen: 0 });
    }
  }
  /** The shaders before they are needed: asked for first, so that they are made beside the game. */
  ask(r, cam) { const old = r.getRenderTarget(); r.setRenderTarget((this.rt ||= this.#target())); const done = r.compileAsync(this.deep, cam); r.setRenderTarget(old); return done; }
  /** Then each of the two pictures is drawn once, with the lights of the island `S`: `cold` says how many are left. */
  warm(r, cam, S, small) { const under = this.cold-- > 1, l = this.list.map((w) => (under ? w.under : w.over)), all = S.children, old = r.getRenderTarget(); for (const m of l) m.visible = true; r.setRenderTarget(under ? this.rt : small); if (under) r.render(this.deep, cam); else { S.children = [...all, ...l]; r.render(S, cam); S.children = all; } r.setRenderTarget(old); for (const m of l) m.visible = false; }
  /** No more points than needed: on a screen with very fine ones it would take a lot of memory. */
  #fit() { const s = this.game.renderer.getDrawingBufferSize(this.size), k = Math.min(1, (this.view.low ? 1100 : 1700) / s.x); return s.set(Math.max(1, Math.round(s.x * k)), Math.max(1, Math.round(s.y * k))); }
  #target() { this.#fit(); return new THREE.WebGLRenderTarget(this.size.x, this.size.y, { type: THREE.HalfFloatType, samples: this.view.low ? 0 : 4 }); }
  /** A new flight: other whales. */
  #begin(n) { this.day = DAYS[n % DAYS.length]; this.next = 0; this.told = -1; this.seen = 0; this.act = null; this.eye = null; for (const w of this.list) this.#off(w); for (const m of this.marks) m.r = 0; }
  #off(w) { w.on = false; w.under.visible = w.over.visible = false; }
  /** For the end of the flight. */
  get count() { return this.seen; }
  get words() { return this.seen ? `We saw ${WORDS[this.seen] || this.seen} whale${this.seen > 1 ? 's' : ''}.` : ''; }

  /** Where the plane is on its way decides who comes. */
  update(dt) {
    const F = this.flight, W = F.way; if (F.trip !== this.trip) this.#begin((this.trip = F.trip)); if (F.name !== 'round' || !F.aboard || !this.day) { if (this.act) this.end(); return; }
    const far = this.level.afar?.whale; if (far?.state === 'down') far.t = Math.max(far.t, 10); /* the one that is seen from the shore is not drawn up here: it waits */
    this.spots ||= PLACES.map((p) => { const q = F.field(...p.by), s = W.near(q.x, q.z, W.lift, W.touch); return { ...p, s: s - p.at, end: s + p.to }; });
    const q = this.spots[this.next]; if (q && this.told !== this.next && F.s > q.s - 130 && F.s < q.s + 60) { this.told = this.next; F.speak(TOLD[this.day[this.next]].say); /* early, so that the box is gone when they are close */ }
    if (!this.act && this.next < 3) { const p = this.spots[this.next]; if (F.s > p.end - 100) this.next++; else if (F.s > p.s) this.#start(p, this.day[this.next++]); }
    if (this.act) { this.act.t += dt; this.#play(dt); } this.level0.value = SEA + this.level.tide.y; this.#mark(dt);
  }
  #start(p, kind) { const n = TOLD[kind].n; this.act = { ...p, kind, t: 0, n, got: false }; for (const w of this.list) { this.#off(w); Object.assign(w, { seen: 0, on: w.i < n, x: p.x, y: -30, z: p.z, yaw: p.yaw, pitch: 0, roll: 0, bend: 0, amp: 0.25, fl: 0, fr: 0, k: 1 }); } }
  end() { this.act = null; this.eye = null; for (const w of this.list) this.#off(w); }

  /** Breath of a whale: a bush of mist, taller than a house, that hangs in the air for a moment. */
  #blow(w, k = 1) {
    const L = this.level, y0 = this.level0.value, [x, z] = this.#on(w, 3.9), c = Math.sin(w.yaw), s = Math.cos(w.yaw); const j = Math.sqrt(k); this.game.particles.burst(Math.round(90 * j), this.p.set(x, y0 + 0.3, z), () => { const a = rnd(0, TAU), u = Math.random(), v = u * rnd(0.3, 1.5) * j; return { vx: Math.sin(a) * v + c, vy: (2 + 7.5 * u) * j, vz: Math.cos(a) * v + s, g: -3.6, drag: 1.1, life: rnd(1.4, 3.4), size: rnd(0.7, 1.7) * j, grow: 1.1 * j, r: 0.93, gr: 0.96, b: 1, a: 0.13 }; }); this.#foam(x, z, 1.9 * k, 0.5, 0.5, 0.25);
    const d = Math.hypot(x - this.game.camera.position.x, z - this.game.camera.position.z); L.later(d / 340, () => this.game.audio.hiss({ f0: 900, f1: 420, t: 1.1, g: 0.05 * smooth(420, 60, d), q: 0.5, wet: 1 }));
  }
  /** White water, all at once. */
  #white(x, z, n, wide, up, size) {
    const y0 = this.level0.value, P = this.game.particles; P.burst(Math.round(n * 0.5), this.p.set(x, y0, z), () => { const a = rnd(0, TAU), v = rnd(0, 0.75) * wide; return { x: x + Math.sin(a) * v * 0.7, z: z + Math.cos(a) * v * 0.7, vx: Math.sin(a) * v, vy: rnd(0.1, 0.8) * up, vz: Math.cos(a) * v, g: -7, drag: 0.6, life: rnd(1.4, 2.6), size: size * rnd(1.6, 3.2), grow: size * 1.5, r: 0.93, gr: 0.96, b: 1, a: 0.17 }; });
    n = Math.round(n * 1.5); size *= 0.30; P.burst(n, this.p.set(x, y0, z), () => { const a = rnd(0, TAU), v = Math.sqrt(rnd(0.01, 1)) * wide; return { x: x + Math.sin(a) * v * 0.6, z: z + Math.cos(a) * v * 0.6, vx: Math.sin(a) * v, vy: rnd(0.2, 1) * up, vz: Math.cos(a) * v, g: -9, drag: 0.25, life: rnd(1.2, 2.6), size: size * rnd(0.5, 1.3), grow: size * 0.4, r: 0.94, gr: 0.97, b: 1, a: 0.6 }; }); }
  #foam(x, z, r, k, grow = 0.3, fade = 0.08, slick = false) { const m = this.marks.find((q) => q.r <= 0) || this.marks.reduce((a, b) => (a.k < b.k ? a : b)); Object.assign(m, { x, z, r, k, grow, fade, slick }); }
  #mark(dt) { this.marks.forEach((m, i) => { if (m.r > 0) { m.r += m.grow * dt; m.k -= m.fade * dt; if (m.k <= 0) m.r = 0; } this.view.U.uMark.value[i].set(m.x, m.z, m.r, m.slick ? -m.k : m.k); }); }
  /** A place on the whale, so far in front of its middle. */
  #on(w, z) { return [w.x + Math.sin(w.yaw) * z * w.k, w.z + Math.cos(w.yaw) * z * w.k]; }
  #go(w, v, dt) { w.x += Math.sin(w.yaw) * v * dt; w.z += Math.cos(w.yaw) * v * dt; }

  #play(dt) {
    const A = this.act, L = this.list, t = A.t, sin = Math.sin; this[A.kind](A, t, dt);
    for (const w of L) { if (!w.on) continue; w.ph += dt * (w.beat || 1.1); w.u.uAt.value.set(w.x, this.level0.value + w.y, w.z, w.k); w.u.uTurn.value.set(w.yaw, w.pitch, w.roll, w.bend); w.u.uSwim.value.set(w.ph, w.amp, w.fl + 0.05 * sin(t * 0.8 + w.i), w.fr + 0.05 * sin(t * 0.7 + w.i * 2)); }
    // Where the view goes by itself, and whether they are really in the picture
    const c = this.game.camera, first = L[0]; this.eye = first.on && Math.hypot(first.x - c.position.x, first.z - c.position.z) < 330 ? { x: first.x, y: SEA, z: first.z } : null; this.F.setFromProjectionMatrix(this.M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    for (const w of L) { if (!w.on) continue; const d = this.p.set(w.x, this.level0.value + Math.max(w.y, -1), w.z).distanceTo(c.position); if (d < 300 && w.y > -4.5 && (A.kind !== 'breach' || w.y > 0) && this.F.containsPoint(this.p) && this.game.state === 'play') w.seen += dt; }
    const need = A.kind === 'breach' ? 0.5 : 1.6, n = L.filter((w) => w.on && w.seen > need).length; if (!A.got && n) { A.got = true; this.level.later(A.kind === 'breach' ? 0.9 : 0.6, () => { const far = this.level.afar, new_ = !far.count; far.count = (far.count || 0) + 1; this.game.fulfill('whale', new_ ? 12 : 4, TOLD[A.kind].got, this.game.player.pos); }); }
    if (A.got) { A.sum = Math.max(A.sum || 0, n); if (n > (A.had || 0)) { this.seen += n - (A.had || 0); A.had = n; } } if (this.flight.s > A.end) this.end();
  }

  // ---- What they do. `t` is the time since the plane has come near
  /** They hardly move, and the calf comes up more often than its mother. */
  rest(A, t, dt) {
    const [m, k] = this.list; m.yaw += 0.018 * dt; this.#go(m, 0.55, dt); m.amp = 0.16; m.beat = 0.8; const up = (w, every, off, deep, high) => { const q = ((t + off) % every) / every, b = smooth(0, 0.16, q) * smooth(0.40, 0.24, q); w.y = lerp(deep, high, b); w.pitch = 0.10 * (smooth(0, 0.08, q) - smooth(0.10, 0.2, q)) - 0.10 * (smooth(0.22, 0.30, q) - smooth(0.34, 0.44, q)); const n = Math.floor((t + off) / every); if (q > 0.15 && w.puff !== n) { w.puff = n; this.#blow(w, w.k); } };
    up(m, 17, 11, -2.5, -0.85); k.k = 0.37; k.yaw = m.yaw + 0.10 * Math.sin(t * 0.3); const [x, z] = this.#on(m, 1.6 + Math.sin(t * 0.21) * 1.3), e = 3.9 + 0.4 * Math.sin(t * 0.33); k.x = x + Math.cos(m.yaw) * e; k.z = z - Math.sin(m.yaw) * e; up(k, 6.5, 3, -1.5, -0.30); k.amp = 0.35; k.beat = 2.1; m.fl = -0.08; m.fr = -0.12;
  }
  /** Side by side along the edge, breathing one after the other. */
  side(A, t, dt) { for (const w of this.list) { if (!w.on) continue; if (t <= dt * 1.5) { w.x = A.x - Math.sin(A.yaw) * (26 + w.i * 2.5) + Math.cos(A.yaw) * (w.i - 1) * 5.4; w.z = A.z - Math.cos(A.yaw) * (26 + w.i * 2.5) - Math.sin(A.yaw) * (w.i - 1) * 5.4; } w.yaw = A.yaw + 0.03 * Math.sin(t * 0.3 + w.i); this.#go(w, 1.6 + 0.2 * Math.sin(t * 0.4 + w.i * 2), dt); w.amp = 0.55; w.beat = 1.5; w.fl = w.fr = 0.10 * Math.sin(t * 0.6 + w.i); const every = 13, q = ((t + 9 + w.i * 2.6) % every) / every, b = smooth(0, 0.16, q) * smooth(0.42, 0.26, q), n = Math.floor((t + 9 + w.i * 2.6) / every); w.y = lerp(-2.3 - w.i * 0.3, -0.8, b); w.pitch = 0.09 * smooth(0, 0.07, q) * smooth(0.2, 0.1, q) - 0.09 * smooth(0.24, 0.30, q) * smooth(0.45, 0.35, q); if (q > 0.15 && w.puff !== n) { w.puff = n; this.#blow(w, 1); } } }
  /** Two of them: they breathe, bend their backs, and the tails come up as they go down. */
  dive(A, t, dt) {
    for (const w of this.list) {
      if (!w.on) continue; if (t <= dt * 1.5) { w.x = A.x + (w.i ? 6.2 * Math.cos(A.yaw) - 5 * Math.sin(A.yaw) : 0); w.z = A.z + (w.i ? -6.2 * Math.sin(A.yaw) - 5 * Math.cos(A.yaw) : 0); w.puff = -1; } const u = t - w.i * 2.4, D = 7.2; w.yaw = A.yaw; w.amp = lerp(0.5, 0.12, smooth(D - 3, D, u)); w.beat = 1.5; this.#go(w, lerp(2.0, 1.2, smooth(D, D + 3, u)), dt);
      const a = smooth(D - 1.8, D + 0.6, u), b = smooth(D + 0.4, D + 3.2, u), c = smooth(D + 2.4, D + 5.4, u); w.bend = 0.085 * a * (1 - b * 0.9); w.pitch = -0.30 * a - 1.02 * b; w.y = lerp(-1.9, -0.75, smooth(0.6, 2.2, u) * smooth(4.6, 3.2, u) + a) - 4.35 * b - 7.5 * c; w.fl = w.fr = -0.5 * b;
      for (const [k, at] of [[0, 1.8], [1, D - 2.2]]) if (u > at && w.puff < k) { w.puff = k; this.#blow(w, 1); } if (u > D + 4.3 && w.puff < 2) { w.puff = 2; const [x, z] = this.#on(w, -1.5); this.#white(x, z, 18, 2.2, 1.6, 0.4); this.#foam(x, z, 3.6, 0.95, 0.42, 0.030, true); } if (u > D + 9) this.#off(w); }
  }
  /** Out of the water with the whole body, half round, and down on the back. And once more. */
  breach(A, t, dt) {
    const w = this.list[0], n = t < 7.8 ? 0 : 1, T = t - (n ? 9.2 : 2.6); if (w.turn !== n || t <= dt * 1.5) { w.turn = n; w.v = 14.8; w.h = -8.8; w.out = w.hit = false; w.bx = A.x + (n ? 16 : 0); w.bz = A.z + (n ? -9 : 0); w.yaw = A.yaw + 1.2 + n * 0.9; } if (T < 0) { w.y = -30; w.x = w.bx; w.z = w.bz; return; }
    if (w.h > -13) { w.v -= 9.3 * dt * (w.h > -3 ? 1 : 0.35); w.h += w.v * dt; } w.x = w.bx + Math.sin(w.yaw) * T * 3.4; w.z = w.bz + Math.cos(w.yaw) * T * 3.4; w.y = w.h; w.pitch = lerp(1.32, -0.10, smooth(0.9, 3.0, T)); w.roll = smooth(0.2, 3.1, T) * 2.6; w.fl = 0.9 * smooth(0.5, 1.4, T); w.fr = 0.7 * smooth(0.6, 1.6, T); w.bend = -0.03 * smooth(0.8, 2, T); w.amp = 0.1;
    if (!w.out && w.h > -3.5) { w.out = true; this.#white(w.x, w.z, 60, 4.5, 8, 0.9); this.#foam(w.x, w.z, 4, 0.9, 1.0, 0.10); } if (w.v > 0 && w.out && Math.random() < dt * 30) this.#white(w.x, w.z, 2, 3, 3, 0.7);
    if (!w.hit && w.v < 0 && w.h < 1.6) { w.hit = true; const [x, z] = this.#on(w, 2.6); this.#white(x, z, 170, 10, 14, 1.35); this.#white(x, z, 60, 5, 17, 1.0); this.#foam(x, z, 8, 1, 1.1, 0.045); const d = this.p.set(x, SEA, z).distanceTo(this.game.camera.position); this.level.later(d / 340, () => { const S = this.game.audio; S.tone({ f: 74, f1: 34, t: 1.1, g: 0.26, a: 0.02, wet: 1 }); S.hiss({ f0: 300, f1: 110, t: 1.6, g: 0.18, q: 0.6, type: 'lowpass', wet: 1 }); }); }
  }
  /** On its side, one long flipper in the air, and down with it. */
  slap(A, t, dt) {
    const w = this.list[0]; w.yaw = A.yaw + t * 0.012; this.#go(w, 0.35, dt); const in_ = smooth(0, 3, t); w.roll = 1.42 * in_; w.y = lerp(-2.4, -0.95, in_); w.amp = 0.12; const every = 4.2, q = ((t + 1) % every) / every, n = Math.floor((t + 1) / every), up = smooth(0.02, 0.45, q) * (1 - smooth(0.60, 0.74, q)); w.fl = lerp(-0.55, 0.62, up); w.fr = -0.2;
    if (q > 0.73 && w.puff !== n && t > 3) { w.puff = n; const c = Math.cos(w.yaw), s = Math.sin(w.yaw), x = w.x - c * 2.9 + s * 1.4, z = w.z + s * 2.9 + c * 1.4; this.#white(x, z, 40, 4, 5.5, 0.6); this.#foam(x, z, 2.8, 0.9, 0.6, 0.12); const d = Math.hypot(x - this.game.camera.position.x, z - this.game.camera.position.z); this.level.later(d / 340, () => this.game.audio.hiss({ f0: 700, f1: 200, t: 0.5, g: 0.10, q: 0.6, wet: 1 })); }
  }

  /** Before each picture: those under water into the picture of their own. */
  draw(cam) {
    const U = this.view.U, r = this.game.renderer, on = !!this.act && this.list.some((w) => w.on && w.y > -24 && Math.hypot(w.x - cam.position.x, w.z - cam.position.z) < 900); for (const w of this.list) { w.under.visible = w.on && w.y > -24; w.over.visible = w.on && w.y > -4; } U.uPods.value = on ? 1 : 0; if (!on && !this.marks.some((m) => m.r > 0)) { U.uMarks.value = 0; return; } U.uMarks.value = 1; if (!on) return;
    this.#fit(); if (!this.rt) this.rt = this.#target(); else if (this.rt.width !== this.size.x || this.rt.height !== this.size.y) this.rt.setSize(this.size.x, this.size.y); const old = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, a = r.getClearAlpha(), c = (this.clear ||= new THREE.Color()); r.getClearColor(c); r.shadowMap.autoUpdate = false; r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.clear(); r.render(this.deep, cam); r.setRenderTarget(old); r.setClearColor(c, a); r.shadowMap.autoUpdate = auto; U.uPod.value = this.rt.texture; U.uPV.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }
  dispose() { this.rt?.dispose(); this.geo.dispose(); for (const w of this.list) { w.under.material.dispose(); w.over.material.dispose(); w.over.removeFromParent(); } this.list = []; this.act = null; }
}
