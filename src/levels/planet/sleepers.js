import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { shared } from '../../world/materials.js';
import { lit } from './air.js';
import { R, apart, at, heightTo } from './ball.js';
import { Shape, Spot, many } from './spot.js';

// Something asleep. Matti wrote that next to the round stones on his map, with a question mark. Most of them are stones. Five are not: they are animals that have rolled themselves up, with a back of nine plates, seven pairs of short legs and two feelers.
// If she taps one it unrolls and has a look at her. From then on it rolls along when she runs by, and can be pushed like a ball. When all five are awake they roll around her once, all together.
// One shape drawn five times. The graphics card rolls it up: `curl` in its shader.

const V = THREE.Vector3, v2 = new V(), v3 = new V(), P2 = new Spot(new V(0, 1, 0)), v = new V(), w = new V(), M = new THREE.Matrix4(), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
export const ASLEEP = { id: 'asleep', name: 'Something asleep', hint: 'Matti wrote \u201casleep?\u201d next to the round stones. Tap them, because some of them aren\u2019t stones', cap: 20 };
const HOME = at(1290, -26), N = 5, BALL = 0.42, SEEN = 75;
/** Where they lie between the stones: so far from the middle, and in which direction. */
const BEDS = [[4.4, 0.6], [7.2, 2.5], [9.6, 4.1], [12.2, 5.6], [13.4, 1.5]];

// ---- What they look like ----
/** `part`: 0 a plate, 1 the belly, 2 a leg, 3 a feeler, 4 an eye, 5 the face, and the same at the other end. Then for the back how far along and how far around, for the rest what the shader needs. */
function shape() {
  const S = new Shape(), up = [0, 1, 0]; S.grid(54, 16, (i, j) => S.put(0, 0, 0, up, [0, i, (j - 0.5) * Math.PI, 0])); S.grid(18, 2, (i, j) => S.put(0, 0, 0, up, [1, i, 1 - j * 2, 0]));
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) S.grid(5, 4, (i, j) => S.put(Math.sin(i * TAU), Math.cos(i * TAU), 0, up, [2, s * (0.17 + 0.11 * k), j, k]));
  for (const s of [-1, 1]) S.grid(5, 9, (i, j) => S.put(Math.sin(i * TAU), Math.cos(i * TAU), 0, up, [3, s, j, 0]));
  for (const s of [-1, 1]) S.ball(0, 0, 0, 1, 10, 8, [4, s, 0, 0]); for (const e of [0, 1]) S.grid(3, 14, (i, j) => S.put(0, 0, 0, up, [5, e, (j - 0.5) * Math.PI, i])); return S.done(N);
}
/** `aDo`: how far it is rolled up, how far it has rolled, how far it has walked, how lively its feelers are. */
const HEAD = /* glsl */`
uniform float uTime; attribute vec4 part, aDo, aMo; varying vec4 vPart; varying vec3 vQ; varying float vCurl, vOwn, vGlow;
const float LONG = .80, HIGH = .295, WIDE = .335, CORE = .1273;
vec3 spine(float s, float k, out vec3 up){ float c = max(k, .002)*6.2832/LONG, f = (.5 - s)*LONG*c, r = 1./c; up = vec3(0., cos(f), sin(f)); return vec3(0., r*(cos(f) - 1.), r*sin(f)); }
float ends(float s, float k){ return mix(pow(max(sin(3.1416*(.055 + .89*clamp(s, 0., 1.))), 0.), .52), 1., k*k); }
vec3 curl(float s, float a, float k){ vec3 up, p = spine(s, k, up); float e = ends(s, k)*(1. - .060*fract(s*9. + .0005)*(1. - .25*k)), sa = sin(a); p += up*(HIGH*e*pow(max(cos(a), 0.), .82) - CORE*k*pow(abs(sa), 7.)); p.x += sa*WIDE*e; return p; }
vec3 laid(vec3 p, float k){ p.y += mix(.115, .547, k) - .42; float c = cos(aDo.y), s = sin(aDo.y); p = vec3(p.x, p.y*c - p.z*s, p.z*c + p.y*s); p.y += .42; return p; }
vec3 turned(vec3 n){ float c = cos(aDo.y), s = sin(aDo.y); return vec3(n.x, n.y*c - n.z*s, n.z*c + n.y*s); }
void live(inout vec3 p, inout vec3 n){ float k = aDo.x, out_ = 1. - smoothstep(.10, .62, k), s = part.y; vec3 up;
  if (part.x < .5) { p = curl(s, part.z, k); float h = .008; vec3 a = curl(s + h, part.z, k) - curl(s - h, part.z, k), b = curl(s, part.z + .03, k) - curl(s, part.z - .03, k); n = cross(b, a); n = length(n) > 1e-9 ? normalize(n) : vec3(0., 1., 0.); }
  else if (part.x < 1.5) { p = spine(s, k, up); p.x = part.z*WIDE*.93*ends(s, k); p -= up*CORE*k*.98; n = -up; }
  else if (part.x < 2.5) { float side = sign(s), o = abs(s), t = part.z, e = ends(o, k), g = aDo.z + part.w*1.15 + side*.8; vec3 hip = spine(o, k, up), foot; hip.x = side*.20*e; foot = hip + vec3(side*.085, -.118 + .035*max(0., cos(g)), .052*sin(g)); vec3 knee = mix(hip, foot, .45) + vec3(side*.055, .035, 0.), q = mix(mix(hip, knee, t), mix(knee, foot, t), t); n = vec3(position.x, 0., position.y); p = mix(hip, q + n*mix(.022, .009, t), out_); }
  else if (part.x < 3.5) { float t = part.z, o = s*1.7 + aDo.z*.3, q = (sin(uTime*2.1 + o) + .6*sin(uTime*5.3 + o*2.))*(.25 + .75*aDo.w); vec3 a = spine(.015, k, up) + vec3(s*.055, .085, .005), b = a + vec3(s*.05, .075, .11), c = a + vec3(s*(.10 + .025*q), .085 + .035*q, .235); n = normalize(vec3(position.x, position.y, 0.)); p = mix(a, mix(mix(a, b, t), mix(b, c, t), t) + n*(mix(.0095, .0042, t) + .0075*smoothstep(.86, .95, t)*(1. - smoothstep(.97, 1.01, t))), out_); }
  else if (part.x > 4.5) { vec3 mid = spine(s, k, up), q = curl(s, part.z, k); float e = 1. - 2.*s; mid -= up*CORE*.4; p = mix(mid, q, part.w*.985); vec3 fore = normalize(cross(vec3(1., 0., 0.), up))*e; p += fore*(.050*(1. - part.w*part.w) - .012)*out_; n = normalize(fore + (q - mid)*part.w*1.6); }
  else { vec3 a = spine(.035, k, up) + vec3(s*.098, .055, .034); n = position; p = a + position*.030*out_; }
  p = laid(p, k); n = turned(n); }`;
const skin = () => lit(new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.DoubleSide }), 'sleeper', { vertHead: HEAD, norm: '{ vec3 p_ = position; live(p_, objectNormal); }', vert: '{ vec3 n_ = objectNormal; live(transformed, n_); } vPart = part; vCurl = aDo.x; vGlow = aMo.y; { float f = part.y*6.2832; vQ = vec3(sin(part.z)*.335, cos(part.z)*cos(f)*.42, cos(part.z)*sin(f)*.42); vOwn = aMo.x*3.7; }', head: 'varying vec4 vPart; varying vec3 vQ; varying float vCurl, vOwn, vGlow; float gGlow = 0.;', after: 'gl_FragColor.rgb += vec3(1., .47, .13)*gGlow;\n',
  color: `{ vec3 c; if (vPart.x < .5) { vec3 w = sides3(normalize(vQ + 1e-3)); vec4 a = tri(vQ*.55 + vOwn, w), b = tri(vQ*2.6 + 3. + vOwn, w); float s = vPart.y*9., f = fract(s), e = fwidth(s), edge = smoothstep(.80, .93, f), gap = smoothstep(.10 + e, .02, f); c = mix(vec3(.300,.265,.225), vec3(.560,.520,.455), clamp(a.r*.8 + b.g*.6 - .25, 0., 1.)); c *= .78 + .44*b.r; c = mix(c, vec3(.50,.435,.355), edge*.55); c = mix(c, mix(vec3(.44,.19,.10), vec3(.060,.042,.034), smoothstep(.3, .9, vCurl)), gap*.9);
      /* moss has grown on them while they slept, the same as on the stones */ float moss = smoothstep(.50, .62, a.g*.8 + b.b*.25)*(1. - gap)*(.35 + .65*vCurl); c = mix(c, mix(vec3(.050,.105,.075), vec3(.10,.19,.135), b.g), moss*.9); gGlow = (gap*.8 + .10*smoothstep(.32, 0., f))*vGlow; }
    else if (vPart.x < 1.5) c = vec3(.155,.085,.060); else if (vPart.x < 2.5) c = mix(vec3(.33,.19,.125), vec3(.11,.060,.046), vPart.z); else if (vPart.x < 3.5) { float tip = smoothstep(.8, .9, vPart.z); c = mix(vec3(.26,.14,.090), vec3(.58,.37,.20), tip); gGlow = tip*1.6*vGlow; } else if (vPart.x > 4.5) c = mix(vec3(.30,.165,.105), vec3(.13,.070,.050), smoothstep(.55, 1., vPart.w)); else { c = vec3(.010,.009,.011); gGlow = .9*smoothstep(.90, .95, dot(normalize(vNO), normalize(vec3(.25,.62,.75)))); } diffuseColor.rgb = c; }`, rough: 'if (vPart.x > 3.5 && vPart.x < 4.5) roughnessFactor = .06; else if (vPart.x < .5) roughnessFactor = .74;' });
/** For the shadow it has to roll itself up as well. */
function shadow() { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.uTime = shared.uTime; s.vertexShader = HEAD + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 n_ = vec3(0., 1., 0.); live(transformed, n_); }'); }; m.customProgramCacheKey = () => 'sleepershadow'; return m; }

// ---- What they do ----
class Sleeper {
  constructor(toy, i) { const [m, a] = BEDS[i]; this.toy = toy; this.i = i; this.own = i * 0.37 + 0.2; const h = new Spot(HOME); h.turn(a); h.go(m); this.home = h.d.clone(); this.s = new Spot(this.home, rnd(0, 6)); this.k = 1; this.roll = rnd(-0.5, 0.5); this.step = 0; this.feel = 0; this.v = 0; this.t = rnd(0, 9); this.awake = toy.game.noted('slp_' + i); this.run = null; this.near = 99; this.push = 0; this.glow = 0; if (this.awake) this.roll = 0; }
  /** Awake for the first time. */
  *wakes() {
    this.waking = true; const c = this.toy.top; let t = 0; while ((t += yield) < 0.7) this.roll += Math.sin(t * 24) * 0.022 * (1 - t / 0.7); this.toy.game.audio.creak?.(); yield* this.opens(0.9); this.feel = 1; t = 0; while ((t += yield) < 1.6) this.s.face(c, this.dt * 2.2); while (apart(this.s.d, c) > 1.05 && t < 6) { t += yield; this.s.face(c, this.dt * 2.5); this.v = 0.5; } this.v = 0; t = 0; while ((t += yield) < 1.4) this.s.face(c, this.dt * 2); this.toy.found(this);
  }
  /** It moves a little in its sleep. */
  *stirs() { const from = this.roll; let t = 0; this.toy.game.audio.creak?.(); while ((t += yield) < 1.1) { this.roll = from + Math.sin(t * 17) * 0.05 * Math.sin((t / 1.1) * Math.PI); this.glow = Math.max(this.glow, 0.16 * Math.sin((t / 1.1) * Math.PI)); } this.roll = from; }
  /** It unrolls, as soon as its legs are at the bottom. */
  *opens(secs = 0.55) { const to = Math.round(this.roll / TAU) * TAU; while (Math.abs(to - this.roll) > 0.02) { yield; this.roll = damp(this.roll, to, 7, this.dt); } this.roll = 0; let t = 0; while (this.k > 0) { t += yield; this.k = 1 - smooth(0, secs, t); } }
  *shuts(secs = 0.32) { let t = 0; const from = this.k; while (this.k < 1) { t += yield; this.k = Math.min(1, from + smooth(0, secs, t)); if (t > secs) this.k = 1; } }
  /** Walks about, and never far. */
  *strolls() {
    const c = this.toy.top; for (let n = 0; n < 99; n++) { const far = apart(this.s.d, this.home) > 16, goal = far ? this.home.clone() : new Spot(this.s.d, 0).turn(rnd(0, TAU)).ahead(rnd(1.5, 4), 0, new V()); let t = 0; while (apart(this.s.d, goal) > 0.3 && t < (far ? 60 : 7)) { t += yield; this.s.face(goal, this.dt * 1.6); this.v = far ? 0.9 : 0.34; if (this.stuck) break; } this.v = 0; t = 0; const rest = rnd(1.5, 5); while ((t += yield) < rest) if (this.near < 3) { this.feel = 1; this.s.face(c, this.dt * 1.5); } }
  }
  /** She is running: it rolls along beside her. */
  *along() {
    const T = this.toy, side = (this.i % 2 ? 1 : -1) * (1.1 + (this.i >> 1) * 0.75); yield* this.shuts(); let still = 0, t = 0; while (still < 0.7 && t < 90 && apart(this.home, T.top) < 130) { t += yield; const fast = T.fast; still = fast < 2 && !this.push ? still + this.dt : 0; T.way.ahead(3.4 - (this.i % 3) * 1.5, side, w); const d = apart(this.s.d, w), a = this.s.face(w, this.dt * 5); this.v = damp(this.v, fast < 2 ? 0 : clamp(fast + (d - 1) * 1.6, 0, 14) * (1 - 0.8 * smooth(0.5, 2.6, a)), 4, this.dt); } while (this.v > 0.25) { yield; this.v = damp(this.v, 0, 2.5, this.dt); } this.v = 0; yield* this.opens();
  }
  /** Somebody has pushed it. */
  *pushed(speed) { yield* this.shuts(0.16); this.v = speed; let t = 0; while (this.v > 0.35 && t < 9) { t += yield; this.v = Math.max(0, this.v - (0.9 + this.v * 0.28) * this.dt - this.hill * this.dt * 3.2); } this.v = 0; t = 0; while ((t += yield) < 0.5); yield* this.opens(); }
  /** All of them, once around her. */
  *ring(c) { yield* this.shuts(); const turn = this.i * TAU / N, mid = new Spot(c); let t = 0; while ((t += yield) < 7.5) { const a = turn + t * 1.5, r = 2.3 + 0.5 * Math.sin(t * 1.5); new Spot(mid.d).turn(a + 0.35).ahead(r, 0, w); const d = apart(this.s.d, w); this.s.face(w, this.dt * 7); this.v = damp(this.v, clamp(d * 4, 0, 7), 6, this.dt); } while (this.v > 0.2) { yield; this.v = damp(this.v, 0, 3, this.dt); } this.v = 0; yield* this.opens(); }
  /** How far to turn so that the way is free, straight ahead if possible, and if not, to the side it has already begun with. Nothing if there is no way at all. */
  #way() { const s = this.side || (this.i % 2 ? 1 : -1), far = 0.7 + this.v * 0.14; for (const a of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2]) { P2.d.copy(this.s.d); P2.w.copy(this.s.w); P2.turn(a * s).ahead(far, 0, v); if (heightTo(v.x, v.y, v.z) > 0.35 && !this.toy.blocked(v, this) && (far < 1 || !this.toy.blocked(P2.ahead(far * 0.55, 0, v3), this))) return a * s; } return null; }
  does(run) { this.run = run; run.next(); }
  update(dt) {
    this.dt = dt; this.t += dt; const T = this.toy; this.near = apart(this.s.d, T.top); this.feel = damp(this.feel, 0.15, 0.5, dt); this.glow = damp(this.glow, this.awake ? 0.62 + this.feel * 0.3 : this.run ? 0.5 : 0.012 + 0.012 * Math.sin(this.t * 1.1), 2, dt); if (this.run) { if (this.run.next(dt).done) this.run = null; } else if (this.awake) { this.does(this.strolls()); this.calm = true; } if (this.calm && T.fast > 4.5 && this.near < 24 && this.awake) { this.calm = false; this.does(this.along()); }
    const h0 = this.s.high; this.stuck = false; this.hill = 0; if (this.v > 0.01) { const m = this.v * dt, side = this.#way(); this.hill = clamp((heightTo(v.x, v.y, v.z) - h0) / 0.7, -1, 1); if (side === null) { this.s.turn(1.9 + Math.random()); this.v *= 0.55; this.stuck = true; } else { if (side) { this.s.turn(side * Math.min(1, dt * (3 + this.v * 1.6))); this.side = Math.sign(side); } else this.side = 0; this.s.go(m); if (this.k > 0.9) this.roll += m / BALL; else this.step += m * 21; } }
  }
}

export class Sleepers extends Toy {
  constructor(level) {
    super(level, 'asleep'); const G = this.game; this.top = new V(0, 1, 0); this.way = new Spot(this.top); this.fast = 0; this.rest = 0; this.g = shape(); this.mesh = many(this.g, skin(), N); this.mesh.castShadow = true; this.mesh.customDepthMaterial = shadow(); this.mesh.visible = false; level.globe.add(this.mesh); this.list = BEDS.map((_, i) => new Sleeper(this, i)); this.on = false; level.prime(this.mesh).then(() => { this.on = true; });
    level.log.add({ id: 'planet:asleep', title: ASLEEP.name, from: 'Matti\u2019s map', act: 'asleep', quiet: true, about: 'Matti wrote \u201casleep?\u201d next to the round stones on his map. Most of them really are stones, but not all of them.', begun: () => this.n > 0, done: () => this.n >= N, count: () => [this.n, N], next: () => 'Tap the round stones, and find the ones that are asleep', marks: () => this.markers().map(({ pos, label }) => ({ x: pos.x, y: pos.y, z: pos.z, near: 15, label })) });
  }
  get n() { return this.list.filter((a) => a.awake).length; }
  markers() { return this.n ? [{ pos: this.level.compass.place(HOME, 2, 'asleep', new V()), label: 'The round stones' }] : []; }
  /** Is there something in the way that is larger than it? */
  blocked(d, who) { v2.copy(d).multiplyScalar(R + heightTo(d.x, d.y, d.z)); const L = this.level.things.near(v2); if (L) for (const o of L) if (o.r > 0.35 && o.p.distanceTo(v2) < o.r * 0.72 + 0.25) return true; return this.list.some((a) => a !== who && apart(a.s.d, d) < 0.62); }
  target(p) {
    if (!this.mesh.visible || p.host || !p.grounded || this.rest > 0) return null; let a = null; for (const b of this.list) if (b.near < 1.7 && (!a || b.near - (b.awake ? 0 : 0.6) < a.near - (a.awake ? 0 : 0.6)) && (b.awake ? b.calm || !b.run : !b.waking)) a = b; if (!a) return null; const pos = this.level.frame.here(a.s.at(0.35, v), new V());
    return { pos, label: a.awake ? 'Give it a push' : 'Tap it', range: 1.9, act: () => { p.swat(); this.rest = 0.5; const A = this.game.audio; A.tone({ f: a.awake ? 190 : 150, f1: 90, t: 0.09, g: 0.13, type: 'triangle' }); if (a.awake) { this.level.frame.ballWay(pos.x - p.pos.x, 0, pos.z - p.pos.z, w).normalize(); a.s.w.copy(w); a.s.turn(0); a.calm = false; a.does(a.pushed(6.5)); } else a.does(a.wakes()); } };
  }
  /** One more that she has woken up. */
  found(a) {
    if (a.awake) return; const G = this.game, L = this.level; a.awake = true; G.note('slp_' + a.i); if (!this.activity) { G.note('asleep'); L.activities.push({ ...ASLEEP, got: 0 }); L.log.all = null; } const n = this.n, first = n === 1; this.earn(3, first ? 'That wasn\u2019t a stone' : 'Another one', L.frame.here(a.s.at(0.6, v), new V()));
    if (n < N) { if (first) L.log.began('planet:asleep'); else L.log.moved('planet:asleep'); return; } for (const b of this.list) { b.calm = false; b.does(b.ring(this.top.clone())); } this.earn(5, 'All five are awake'); G.audio.gain(5); L.log.ended('planet:asleep'); if (L.story.matti.known) L.story.radio.say(4, ['Matti', 'So some of them really were asleep? I\u2019ll take the question mark off my map.']);
  }
  update(dt) {
    const L = this.level, p = this.cat; dt = Math.min(dt, 0.05); this.rest -= dt; this.top.copy(L.top).normalize(); const see = this.on && !L.cavern.k && (apart(this.top, HOME) < SEEN + 30 || this.list.some((a) => a.awake && apart(a.s.d, this.top) < SEEN)); this.mesh.visible = see; if (!see) { if (this.away !== true) { this.away = true; for (const a of this.list) if (a.awake && apart(a.s.d, a.home) > 25) { a.s = new Spot(a.home, 1); a.run = null; a.k = 0; a.v = a.roll = 0; } } return; } this.away = false;
    if (this.n < N && !p.host && (this.next = (this.next ?? 2) - dt) < 0) { let a = null; for (const b of this.list) if (!b.awake && !b.run && b.near < 14 && (!a || b.near < a.near)) a = b; this.next = a ? rnd(5, 8) : 1; if (a) { a.does(a.stirs()); if (!this.n && !this.game.noted('slp_hint') && this.game.state === 'play') { this.game.note('slp_hint'); this.game.hud.hint('\u201cSomething asleep?\u201d it says here on Matti\u2019s map, and one of the stones just moved', 6); } } }
    this.fast = p.speed; L.frame.ballWay(Math.sin(p.yaw), 0, Math.cos(p.yaw), w); this.way.d.copy(this.top); this.way.w.copy(w); this.way.turn(0);
    const D = this.g.do.array, O = this.g.mo.array; for (const a of this.list) { a.update(dt); const o = a.i * 4; D[o] = a.k; D[o + 1] = a.roll; D[o + 2] = a.step; D[o + 3] = a.feel; O[o] = a.own; O[o + 1] = a.glow; this.mesh.setMatrixAt(a.i, a.s.matrix(M, { size: 1 + (a.awake ? 0 : 0.012 * Math.sin(a.t * 1.1)), up: a.awake ? 0 : -0.06, slope: a.k < 0.5 })); if (!p.host) this.#apart(a, p); } this.g.do.needsUpdate = this.g.mo.needsUpdate = this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** She can't walk through them. What is rolled up and awake gives way like a ball. */
  #apart(a, p) { if (a.near > 0.75 || p.pos.y > this.level.heightAt(p.pos.x, p.pos.z) + 0.6) return; const q = this.level.frame.here(a.s.at(0, v), v), x = p.pos.x - q.x, z = p.pos.z - q.z, d = Math.hypot(x, z) || 1, r = 0.62; if (d >= r) return; if (a.awake && a.k > 0.8 && this.fast > 1.5) { a.s.turn(a.s.to(this.way.ahead(3, 0, w))); a.v = Math.max(a.v, this.fast * 1.15); return; } p.pos.x += (x / d) * (r - d); p.pos.z += (z / d) * (r - d); }
}

