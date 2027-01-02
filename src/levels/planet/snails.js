import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { Toy } from '../toy.js';
import { lit, world } from './air.js';
import { R, apart, at, heightTo } from './ball.js';
import { SUN } from './hours.js';
import { Shape, Spot, many } from './spot.js';

// Six snails that glow, on the slope above the lake where it is always night. Each has a color and a note of its own, and leaves a shining track.
// If somebody runs close by they pull in and go dark. Whoever comes slowly, or waits beside one, can touch noses with it: then it gets bright, plays its note, and is never afraid of her again. With the sixth they play a tune together.
// Noor has seen the lights from the ship and asks what they are. One shape drawn six times; the graphics card lets it crawl and pulls it in.

const V = THREE.Vector3, v = new V(), w = new V(), u = new V(), P2 = new Spot(new V(0, 1, 0)), M = new THREE.Matrix4(), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
export const SNAILS = { id: 'snails', name: 'Small lights', hint: 'Six small lights are moving above the lake where it\u2019s always night. They go dark when somebody runs, so walk up to them slowly', cap: 24 };
const HOME = at(1064, -34), SEEN = 95;
/** Where each of them lives, seen from the middle (meters ahead and to the left), how large it is, its color and its note. */
const ALL = [[-9, 4, 1.15, [0.10, 0.95, 0.80], 0], [-3, -7, 1.35, [0.25, 0.50, 1.0], 2], [2, 6, 1.0, [1.0, 0.55, 0.12], 4], [7, -3, 1.25, [0.70, 0.28, 1.0], 7], [12, 5, 1.1, [0.45, 1.0, 0.25], 9], [14, -9, 1.3, [1.0, 0.28, 0.50], 12]], N = ALL.length;
const NAMES = ['teal', 'blue', 'orange', 'purple', 'green', 'pink'];
const TUNE = [0, 2, 4, 3, 5, 4, 2, 1, 2, 0], BEAT = 0.42, POINTS = 3, LAST = 6;
/** The track: so many points, so far apart. */
const K = 70, GAP = 0.09, NOSE = 0.49, FRONT = 0.37;
const SAID = { ask: [['Noor', 'There are six small lights where it\u2019s always night, and they\u2019re moving.'], ['Noor', 'Could you find out what they are? I hope it\u2019s nothing we\u2019ve lost.']], first: [['Noor', 'Snails! Then nothing\u2019s missing.']], last: [['Noor', 'All six of them are bright now, I can see them from the window. Thank you!']] };

// ---- What they look like ----
/** `part`: 0 the shell, 1 the body, 2 an eye on its stalk, 3 a feeler. Then how far along, how far around, and which side. */
function shape() {
  const S = new Shape(), up = [0, 1, 0], turns = 3.1, C = [0, 0.212, -0.045], mid = (k) => { const r = 0.122 * Math.exp(-(1 - k) * 2.9), a = -0.95 - (1 - k) * turns * TAU; return { r, a, c: [-(0.122 - r) * 0.62, C[1] + Math.sin(a) * r, C[2] + Math.cos(a) * r] }; };
  S.grid(130, 20, (k, j) => { const { r, a, c } = mid(k), o = -j * TAU, wide = r * 0.60 * (1 + 0.022 * Math.sin(k * 150)) * (1 + 0.10 * smooth(0.975, 1, k)), n = [Math.sin(o) * 1.06, Math.cos(o) * Math.sin(a), Math.cos(o) * Math.cos(a)]; return S.put(c[0] + n[0] * wide, c[1] + n[1] * wide, c[2] + n[2] * wide, n, [0, k, j, 0]); });
  S.grid(44, 20, (i, j) => S.put(0, 0, 0, up, [1, i, -j * TAU, 0]));
  for (const s of [-1, 1]) { S.grid(10, 7, (i, j) => S.put(0, 0, 0, up, [2, i, j * TAU, s])); S.ball(0, 0, 0, 1, 10, 8, [4, 0, 0, s]); S.grid(5, 6, (i, j) => S.put(0, 0, 0, up, [3, i, j * TAU, s])); } return S.done(N);
}
/** `aDo`: how far it is pulled in, how far it bends to the side, how far it has crawled, how far it stretches up. `aMo`: a number of its own, how bright it is, where the wave of light is on its shell, which color. */
const HEAD = /* glsl */`
uniform float uTime; attribute vec4 part, aDo, aMo; varying vec4 vPart; varying vec3 vTint; varying float vGlow, vWave, vOwn; uniform vec3 uTints[${N}];
vec3 line(float s){ float up = smoothstep(.66, 1., s); return vec3(0., up*(.060 + .125*aDo.w), mix(-.345, .345 - .045*aDo.w, s)); }
vec3 curve(vec3 p){ float k = smoothstep(.02, .36, p.z)*aDo.y, c = cos(k), s = sin(k), z = p.z - .02; if (p.z < .02) return p; return vec3(p.x*c + z*s, p.y, .02 + z*c - p.x*s); }
vec3 skinAt(float s, float a){ vec3 m = line(s); float nose = clamp((s - .86)/.14, 0., 1.), end = sqrt(max(1. - nose*nose, 0.)), tail = smoothstep(0., .42, s), neck = smoothstep(.58, .74, s), c = cos(a), y = sin(a), ripple = sin(s*46. - aDo.z*62.)*.5 + .5, wide = mix(.012, .082, tail)*(1. - .28*neck)*end, high = mix(.012, .078, tail)*(1. - .08*neck)*end; float low = smoothstep(.1, -.35, y)*(1. - neck*.85);
  m.x += c*wide*(1. + low*(.22 + .07*ripple)); m.y += y > 0. ? y*high + .018 : mix(.018, .002 + .004*ripple, min(1., -y*2.))*(1. - neck) + neck*(y*high*.55 + .018); return curve(m); }
void live(inout vec3 p, inout vec3 n){ float k = aDo.x, in_ = smoothstep(.05, .95, k), s = part.y, a = part.z; vec3 hide = vec3(0., .15, -.03);
  if (part.x < .5) { float sway = .035*sin(aDo.z*16.)*(1. - k); p.x += (p.y - .1)*sway; }
  else if (part.x < 1.5) { float h = .006; vec3 x = skinAt(min(s + h, .9995), a) - skinAt(max(s - h, 0.), a), y = skinAt(s, a + .04) - skinAt(s, a - .04); p = skinAt(s, a); n = cross(y, x); n = length(n) > 1e-9 ? normalize(n) : vec3(0., 1., 0.); p = mix(p, hide + (p - hide)*.24, in_); }
  else { float side = part.w, out_ = 1. - smoothstep(0., .5, k), t = s, sw = sin(uTime*(.9 + aMo.x*.5) + side*1.7 + aMo.x*9.), sq = sin(uTime*1.7 + aMo.x*5.); vec3 b = line(.90) + vec3(side*.026, .066, -.006), o = part.x > 2.5 && part.x < 3.5 ? vec3(side*.030, -.030, .062) : vec3(side*(.050 + .012*sw), .118 + .008*sq, .050 + .016*sw); if (part.x > 2.5 && part.x < 3.5) b = line(.965) + vec3(side*.022, .030, .0);
    vec3 dir = normalize(o), e1 = normalize(cross(dir, vec3(0., .3, 1.))), e2 = cross(e1, dir); if (part.x > 3.5) { n = position; p = b + o*out_ + position*.0165*mix(.3, 1., out_); } else { n = e1*cos(a) + e2*sin(a); float thick = part.x > 2.5 ? mix(.0085, .0065, t)*(t > .99 ? 0. : 1.) : mix(.0120, .0070, t); p = b + o*t*out_ + n*thick; } p = curve(p); p = mix(p, hide + (p - hide)*.24, in_); }
  p.y -= .030*in_; }`;
const tints = { uTints: { value: ALL.map((a) => new V(...a[3])) } };
const skin = () => lit(new THREE.MeshStandardMaterial({ roughness: 0.34, side: THREE.DoubleSide }), 'snail', { uniforms: tints, vertHead: HEAD, norm: '{ vec3 p_ = position; live(p_, objectNormal); }', vert: '{ vec3 n_ = objectNormal; live(transformed, n_); } vPart = part; vGlow = aMo.y; vWave = aMo.z; vOwn = aMo.x; vTint = uTints[int(aMo.w + .5)];', head: 'varying vec4 vPart; varying vec3 vTint; varying float vGlow, vWave, vOwn; vec3 gGlow = vec3(0.);', after: 'gl_FragColor.rgb += gGlow;\n',
  color: `{ vec3 c, t = vTint; if (vPart.x < .5) { float s = vPart.y, a = abs(fract(vPart.z + .5) - .5)*2., n = texture2D(uNoise, vec2(s*9. + vOwn, vPart.z*1.5)).g, rib = .5 + .5*sin(s*150. + n*2.), band = smoothstep(.16, .06, abs(a - .52 + (n - .5)*.16)) + .8*smoothstep(.15, .04, abs(a - .12 - (n - .5)*.10)), dots = smoothstep(.62, .80, sin(s*96. + vOwn*7.)*.5 + .5)*smoothstep(.12, .03, abs(a - .33)); c = mix(vec3(.085,.075,.095), mix(vec3(.30,.26,.28), t*.5, .35), clamp(rib*.30 + n*.6, 0., 1.)); c *= .55 + .45*smoothstep(0., .25, s); float q = (s - vWave)*9., wave = exp(-q*q)*step(-.5, vWave); gGlow = t*((band*.95 + dots*1.1 + .11 + .05*rib)*vGlow*(.55 + .45*s) + wave*(1.3 + 1.2*band)); if (!gl_FrontFacing) { c *= .18; gGlow = t*(.10 + .22*smoothstep(.985, 1., s))*vGlow; } }
    else if (vPart.x < 1.5) { float n = texture2D(uNoise, vec2(vPart.y*3. + vOwn, vPart.z*.35)).b, low = smoothstep(.2, -.6, sin(vPart.z)); c = mix(vec3(.115,.105,.130), vec3(.235,.205,.225), n); c = mix(c, t*.34, .30); gGlow = t*vGlow*(.06 + .34*low + .55*smoothstep(.70, .82, n)*(1. - low)); }
    else if (vPart.x < 3.5) { c = mix(vec3(.19,.165,.19), t*.45, vPart.y); gGlow = t*vGlow*(.05 + .32*vPart.y); } else { c = vec3(.020,.018,.022); gGlow = t*vGlow*.25 + vec3(.9)*smoothstep(.90, .95, dot(normalize(vNO), normalize(vec3(.25,.75,.60)))); } diffuseColor.rgb = c; }`, rough: 'if (vPart.x > 3.5) roughnessFactor = .07; else if (vPart.x > .5) roughnessFactor = .28;' });
function shadow() { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, tints, { uTime: shared.uTime }); s.vertexShader = HEAD + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 n_ = vec3(0., 1., 0.); live(transformed, n_); }'); }; m.customProgramCacheKey = () => 'snailshadow'; return m; }

/** The light around each of them on the ground, and their tracks: both lie on the ground and only add to it. `aC`: color, and how bright. */
const LIGHT = { transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 };
const SEE = 'varying vec3 vB; uniform float uMirror; float seen(){ if (uMirror > .5 && dot(vB, vB) < 62490.) discard; return 1.; }';
function pools() {
  const J = 12, pos = new Float32Array(N * (J + 1) * (J + 1) * 3), uv = new Float32Array(N * (J + 1) * (J + 1) * 2), c = new Float32Array(N * (J + 1) * (J + 1) * 4), ix = []; for (let s = 0, e = 0; s < N; s++, e += (J + 1) * (J + 1)) for (let i = 0; i <= J; i++) for (let j = 0; j <= J; j++) { const k = e + i * (J + 1) + j; uv[k * 2] = (i / J) * 2 - 1; uv[k * 2 + 1] = (j / J) * 2 - 1; if (i < J && j < J) ix.push(k, k + J + 1, k + 1, k + 1, k + J + 1, k + J + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aC', new THREE.BufferAttribute(c, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uToBall: world.uToBall, uMirror: world.uMirror }, vertexShader: 'attribute vec4 aC; varying vec2 vU; varying vec4 vC; varying vec3 vB; uniform mat4 uToBall; void main(){ vU = uv; vC = aC; vB = (uToBall*modelMatrix*vec4(position, 1.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: `varying vec2 vU; varying vec4 vC; ${SEE} void main(){ float r = length(vU), k = max(1. - r, 0.); gl_FragColor = vec4(vC.rgb*vC.a*(k*k*.55 + .45*exp(-r*r*22.))*seen(), 1.); }` })); m.frustumCulled = false; m.renderOrder = 2; m.userData.noWall = true; return { m, J };
}
function tracks() {
  const n = N * K * 2, g = new THREE.BufferGeometry(), ix = []; for (let s = 0; s < N; s++) for (let i = 0; i < K - 1; i++) { const k = (s * K + i) * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); { const a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = i % 2 ? 1 : -1; a[i * 2 + 1] = (i >> 1) % K; } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); } g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uToBall: world.uToBall, uMirror: world.uMirror, uNoise: shared.uNoise }, vertexShader: 'attribute vec4 aC; varying vec2 vU; varying vec4 vC; varying vec3 vB; uniform mat4 uToBall; void main(){ vU = uv; vC = aC; vB = (uToBall*modelMatrix*vec4(position, 1.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: `varying vec2 vU; varying vec4 vC; uniform sampler2D uNoise; ${SEE} void main(){ vec4 n = texture2D(uNoise, vB.xz*.9 + vB.y*.7); float e = abs(vU.x) + (n.g - .5)*.5, k = smoothstep(1., .45, e), f = 1. - vU.y/${K - 1}.; gl_FragColor = vec4(vC.rgb*vC.a*k*f*(.35 + .9*smoothstep(.45, .75, n.b))*seen(), 1.); }` })); m.frustumCulled = false; m.renderOrder = 1; m.userData.noWall = true; return m;
}

// ---- What they do ----
class Snail {
  constructor(toy, i) { const [z, x, size, color, note] = ALL[i]; this.toy = toy; this.i = i; this.size = size; this.color = color; this.f = 293.7 * 2 ** (note / 12); const h = new Spot(HOME); this.home = h.ahead(z, x, new V()); this.s = new Spot(this.home, i * 2.1); this.knows = toy.game.noted('snl_' + i); this.k = 0; this.bend = 0; this.step = i; this.up = 0; this.glow = 0.3; this.wave = -9; this.fear = 0; this.t = i * 3.7; this.near = 99; this.way = 0; this.line = []; this.v = 0; for (let n = 0; n < K; n++) { this.#crawl(GAP); this.#mark(); } }
  /** So far ahead, in large loops around its home */
  #crawl(m) {
    this.t += m * 9; const far = apart(this.s.d, this.home); let a = (Math.sin(this.t * 0.21 + this.i) + 0.5 * Math.sin(this.t * 0.57 + this.i * 2)) * 0.34 * m; if (far > 2.6) a += clamp(this.s.to(this.home), -1, 1) * 0.55 * m; if (!this.toy.free(this.s.ahead(0.45, 0, v), this)) { this.way ||= this.toy.free(this.s.ahead(0.4, 0.4, w), this) ? 1 : -1; a += this.way * 5 * m; } else this.way = 0; this.s.turn(a); this.s.go(m); this.bend = damp(this.bend, clamp(a / m * 0.35, -0.5, 0.5), 2, m * 9); this.step += m;
  }
  #mark() { this.line.unshift({ d: this.s.ahead(-0.26 * this.size, 0, new V()).clone(), w: this.s.w.clone() }); if (this.line.length > K) this.line.pop(); this.gone = 0; this.fresh = true; }
  /** It shines, and its note is heard */
  rings(g = 1) { this.wave = 1.15; this.glow = 1.7; const A = this.toy.game.audio, f = this.f; A.from(this.toy.level.frame.here(this.s.at(0.3, v), new V()), () => { for (const [k, b, t] of [[1, 0.13, 1.5], [2, 0.045, 0.9], [3.01, 0.018, 0.5]]) A.tone({ f: f * k, t, g: b * g, type: k < 2 ? 'triangle' : 'sine', wet: 1, a: 0.01 }); }); }
  update(dt) {
    const T = this.toy, p = T.cat; this.near = apart(this.s.d, T.top); const held = T.with === this; if (!this.knows && !held && ((this.near < 5 && T.loud > 2.4) || (this.near < 2.2 && T.loud > 1.9))) { if (this.fear <= 0 && this.k < 0.3) { T.scared(this); } this.fear = rnd(1.3, 1.9); } this.fear -= dt; const hid = this.fear > 0;
    this.k = hid ? Math.min(1, this.k + dt * 5) : Math.max(0, this.k - dt * 0.9); if (!held) { this.v = damp(this.v, this.k > 0.02 || this.near < 1.5 ? 0 : 0.07, 3, dt); this.up = damp(this.up, this.near < 2.4 && !hid ? 0.45 : 0, 1.6, dt); if (this.v > 0.004) { const m = this.v * dt; this.#crawl(m); if ((this.gone += m) > GAP) this.#mark(); } else if (this.near < 2.4) this.bend = damp(this.bend, clamp(this.s.to(T.top), -0.9, 0.9), 1.6, dt); }
    this.wave = this.wave > -0.4 ? this.wave - dt * 1.05 : -9; const calm = (this.knows ? 0.95 : 0.42) * (0.88 + 0.12 * Math.sin(T.level.time * 1.3 + this.i * 2)); this.glow = damp(this.glow, hid ? 0.015 : calm * (1 - 0.9 * this.k), hid ? 9 : 1.3, dt);
  }
}

export class Snails extends Toy {
  exit = null; stands = true;
  constructor(level) {
    super(level, 'snails'); const G = this.game; this.top = new V(0, 1, 0); this.rest = this.loud = this.quiet = 0; this.with = null; this.list = []; for (let i = 0; i < N; i++) this.list.push(new Snail(this, i)); this.group = new THREE.Group(); this.g = shape(); this.mesh = many(this.g, skin(), N); this.mesh.castShadow = true; this.mesh.customDepthMaterial = shadow(); this.pool = pools(); this.track = tracks(); this.group.add(this.mesh, this.pool.m, this.track); this.group.visible = false; level.globe.add(this.group); level.prime(this.group).then(() => { this.on = true; }); if (G.noted('snails')) this.#listed();
    level.log.add({ id: 'planet:snails', title: SNAILS.name, get from() { return G.noted('snl_call') ? 'Noor' : 'The lake where it\u2019s always night'; }, act: 'snails', quiet: true, get about() { return G.noted('snl_call') ? 'Noor can see six small lights from the ship, where it\u2019s always night, and she\u2019d like to know what they are.' : 'Six snails live above the lake where it\u2019s always night, and each of them glows in a color of its own.'; }, begun: () => G.noted('snails'), done: () => this.n >= N, count: () => [this.n, N], next: () => (this.n ? 'Touch noses with the other snails. If one of them has gone dark, wait beside it until it comes out again' : 'Find the lights above the lake where it\u2019s always night. They go dark when somebody runs, so walk up to them slowly'), marks: () => this.markers().map(({ pos, label }) => ({ x: pos.x, y: pos.y, z: pos.z, near: this.n ? 3 : 12, label })) });
  }
  get n() { return this.list.reduce((n, a) => n + (a.knows ? 1 : 0), 0); }
  /** From now on it is in the list */
  #listed() { const L = this.level; this.game.note('snails'); if (!this.activity) { L.activities.push({ ...SNAILS, got: 0 }); L.log.all = null; } }
  markers() { if (!this.game.noted('snails') || this.n >= N) return []; const a = this.list.filter((b) => !b.knows).sort((b, c) => apart(b.s.d, this.top) - apart(c.s.d, this.top))[0], near = apart(HOME, this.top) < 40; return [near ? { pos: this.level.frame.here(a.s.at(0.75, v), new V()), label: 'A snail' } : { pos: this.level.compass.place(HOME, 1.6, 'snails', new V()), label: 'Small lights' }]; }
  /** Is there room for one of them? */
  free(d, who) { const h = heightTo(d.x, d.y, d.z); if (h < 0.5) return false; u.copy(d).multiplyScalar(R + h); const L = this.level.things.near(u); if (L) for (const o of L) if (o.r > 0.25 && o.p.distanceTo(u) < o.r * 0.8 + 0.4) return false; return !this.list.some((a) => a !== who && apart(a.s.d, d) < 0.9); }
  /** One of them has pulled in because of her: says once what to do about it */
  scared() { const A = this.game.audio; A.tone({ f: 330, f1: 150, t: 0.12, g: 0.05, type: 'triangle' }); if (this.told || this.n || this.game.state !== 'play') return; this.told = true; this.game.hud.hint('It went dark because you were too fast. Wait beside it until it comes out, or sneak up to it', 6); }

  target(p) {
    if (!this.group.visible || p.host || !p.grounded || this.rest > 0 || this.tune) return null; let a = null; for (const b of this.list) if (b.near < 1.45 && b.k < 0.35 && b.fear <= 0 && (!a || b.near + (b.knows ? 0.7 : 0) < a.near + (a.knows ? 0.7 : 0))) a = b; if (!a) return null; return { pos: this.level.frame.here(a.s.at(0.3, v), new V()), label: 'Touch noses', range: 1.6, act: () => { this.with = a; this.t = this.late = 0; this.rang = false; p.attach(this); } };
  }
  /** Both turn to each other, she takes the last step or one back, and then their noses meet */
  control(dt, p, input, mv) {
    const a = this.with, F = this.level.frame, m = p.model, q = F.here(a.s.at(0, v), w), x = q.x - p.pos.x, z = q.z - p.pos.z, d = Math.hypot(x, z) || 1, yaw = Math.atan2(x, z), off = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)); p.vel.set(0, 0, 0); p.yaw += off * (1 - Math.exp(-7 * dt)); if (!this.view) { const k = q.clone().lerp(p.pos, 0.45); k.y = Math.max(q.y, p.pos.y) + 0.24; const side = Math.sin(this.game.rig.yaw - yaw) < 0 ? -1 : 1; this.view = { yaw: yaw + side * 1.5, pitch: 0.2, dist: 1.75, look: k, fov: 46 }; } const want = NOSE + FRONT * a.size - 0.012, gap = d - want, turn = a.s.to(this.top); a.s.turn(clamp(turn, -dt * 1.5, dt * 1.5)); a.step += Math.abs(clamp(turn, -dt * 1.5, dt * 1.5)) * 0.12; a.bend = damp(a.bend, clamp(turn * 0.6, -0.7, 0.7) * (Math.abs(turn) > 0.05 ? 1 : 0), 4, dt); a.v = 0;
    if (!this.t) { const step = clamp(gap, -dt * 0.5, dt * 0.8); p.pos.x += (x / d) * step; p.pos.z += (z / d) * step; p.pos.y = this.level.physics.ground(p.pos.x, p.pos.z, p.pos.y + 0.35).y; const goes = Math.abs(gap) > 0.02; p.speed = p.hostSpeed = goes ? 0.6 : 0; p.pose = goes ? 'walk' : 'stand'; a.up = damp(a.up, 0.5, 3, dt); this.late += dt; if ((goes || Math.abs(turn) > 0.08) && this.late < 4) return !(this.late > 0.5 && (mv.mag > 0.4 || input.hit('jump'))); }
    const t = (this.t += dt); p.speed = p.hostSpeed = 0; p.pose = 'nose'; a.up = damp(a.up, t < 1.9 ? 1 : 0.4, 3, dt); m.noseWorld(u); F.here(a.s.ahead(0, 0, v).clone().multiplyScalar(R + a.s.high + (0.078 + 0.125 * a.up + 0.02) * a.size), v); m.dip = clamp((m.dip || 0) + (u.y - v.y) * 4 * dt, -0.5, 1); if (t > 1.05 && !this.rang) { this.rang = true; p.happy = 1.5; this.#met(a); } return t < 2.6;
  }
  released(p) { p.model.dip = 0; p.hostSpeed = 0; this.with = null; this.view = null; this.rest = 0.5; }
  #met(a) {
    const G = this.game, L = this.level; a.rings(); if (a.knows) return; a.knows = true; this.#listed(); G.note('snl_' + a.i); const n = this.n, pos = L.frame.here(a.s.at(0.6, v), new V()); this.earn(POINTS, n === 1 ? 'A snail that glows' : `The ${NAMES[a.i]} one`, pos); if (n < N) { if (n === 1) { if (!G.noted('snl_call')) L.log.began('planet:snails'); else L.log.moved('planet:snails'); if (G.noted('snl_call')) L.story.radio.say(1.6, ...SAID.first); } else L.log.moved('planet:snails'); return; } this.tune = { t: -2.4, i: 0 };
  }
  /** All six of them, one note after the other */
  #plays(dt) { const T = this.tune, G = this.game; if (!T) return; T.t += dt; while (T.i < TUNE.length && T.t > T.i * BEAT) this.list[TUNE[T.i++]].rings(1.2); if (T.i < TUNE.length || T.t < TUNE.length * BEAT + 0.6) return; if (!T.all) { T.all = true; for (const a of this.list) a.rings(0.6); T.t = TUNE.length * BEAT - 1.2; return; } this.tune = null; this.earn(LAST, 'All six of them', this.cat.pos); G.audio.gain(5); this.level.log.ended('planet:snails'); if (G.noted('snl_call')) this.level.story.radio.say(1.2, ...SAID.last); }
  /** Noor asks about the lights: once Matti is home, in a calm moment, and at the latest after a while */
  #calls(dt) {
    const G = this.game, L = this.level, S = L.story; if (G.noted('snl_call') || this.n || !S.matti.known || !G.noted('mat_home')) return; const busy = S.radio.busy || S.tell.on || G.hud.open || S.grave || G.state !== 'play' || L.landing.mode !== 'still' || L.cavern.in || !G.noted('map_on'); this.quiet = busy ? 0 : this.quiet + dt; if (this.quiet < (this.top.dot(SUN) < -0.25 ? 10 : 75)) return; G.note('snl_call'); this.#listed(); S.radio.say(...SAID.ask, () => L.log.began('planet:snails'));
  }
  update(dt) {
    const L = this.level, p = this.cat; dt = Math.min(dt, 0.05); this.rest -= dt; this.top.copy(L.top).normalize(); this.#calls(dt); const see = !!this.on && !L.cavern.in && apart(HOME, this.top) < SEEN; this.group.visible = see; if (!see) return; this.loud = p.host === this ? 0 : Math.max(p.speed, p.host ? p.hostSpeed || 0 : 0, p.grounded || p.host ? 0 : 3); this.#plays(dt); const D = this.g.do.array, O = this.g.mo.array;
    for (const a of this.list) { a.update(dt); const o = a.i * 4; D[o] = a.k; D[o + 1] = a.bend; D[o + 2] = a.step; D[o + 3] = a.up; O[o] = a.i * 0.37 + 0.1; O[o + 1] = a.glow; O[o + 2] = a.wave; O[o + 3] = a.i; this.mesh.setMatrixAt(a.i, a.s.matrix(M, { size: a.size })); this.#pool(a); this.#line(a); if (!p.host) this.#apart(a, p); } this.g.do.needsUpdate = this.g.mo.needsUpdate = this.mesh.instanceMatrix.needsUpdate = true; for (const m of [this.pool.m, this.track]) { m.geometry.attributes.position.needsUpdate = true; m.geometry.attributes.aC.needsUpdate = true; }
  }
  /** Its light on the ground, which follows every bump */
  #pool(a) { const J = this.pool.J, g = this.pool.m.geometry.attributes, n = (J + 1) * (J + 1), e = a.i * n, r = 1.5 * a.size, k = a.glow * 0.22; if (!a.laid || a.laid.distanceTo(a.s.d) * R > 0.05) { a.laid = (a.laid || new V()).copy(a.s.d); for (let q = e; q < e + n; q++) { a.s.ahead(g.uv.getY(q) * r, g.uv.getX(q) * r, v); v.multiplyScalar(R + heightTo(v.x, v.y, v.z) + 0.025); g.position.setXYZ(q, v.x, v.y, v.z); } } for (let q = e; q < e + n; q++) g.aC.setXYZW(q, ...a.color, k); }
  /** Its track, as wide as it is */
  #line(a) { const g = this.track.geometry.attributes, e = a.i * K * 2, side = 0.062 * a.size, put = (i, d, h) => { w.crossVectors(d, h).normalize(); const y = R + heightTo(d.x, d.y, d.z) + 0.018; for (const s of [-1, 1]) { const q = e + i * 2 + (s > 0 ? 1 : 0); g.position.setXYZ(q, d.x * y + w.x * side * s, d.y * y + w.y * side * s, d.z * y + w.z * side * s); } }; if (a.fresh) { a.fresh = false; a.line.forEach((l, i) => put(i, l.d, l.w)); } put(0, a.s.ahead(-0.2 * a.size, 0, u), a.s.w); const k = (a.knows ? 0.26 : 0.13); if (a.lit !== k) { a.lit = k; for (let q = e; q < e + K * 2; q++) g.aC.setXYZW(q, ...a.color, k); } }
  /** She can't walk through them */
  #apart(a, p) { const r = 0.34 * a.size; if (a.near > 1 || p.pos.y > this.level.heightAt(p.pos.x, p.pos.z) + 0.5) return; const q = this.level.frame.here(a.s.at(0, v), v), x = p.pos.x - q.x, z = p.pos.z - q.z, d = Math.hypot(x, z) || 1; if (d >= r) return; p.pos.x += (x / d) * (r - d); p.pos.z += (z / d) * (r - d); }
}
