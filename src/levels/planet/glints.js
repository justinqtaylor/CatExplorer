import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { lit, world } from './air.js';
import { R, apart, at, heightTo, lean } from './ball.js';
import { SUN } from './hours.js';
import { wildFind } from './waders.js';

// The clear ones. As long as a mouse, six soft legs, and one can see right through them. In the sun there is hardly anything to be seen of them. As soon as they walk into the shade, they shine.
// They go one behind the other, in and out of the shade of the trees. If somebody runs into the middle of them, they scatter and stand still. If she sits in the sun, they come and stand in her shadow.
// They are one shape drawn many times over. The graphics card asks the picture of the shadows itself whether they stand in the shade, so they shine wherever one sees a shadow, also in hers.

const V = THREE.Vector3, v = new V(), w = new V(), u = new V(), n = new V(), X = new V(), Y = new V(), Z = new V(), M = new THREE.Matrix4(), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
/** Where they live, and how many. */
const HOMES = [{ d: at(62, -36), n: 9 }, { d: at(476, 48), n: 8 }];
const SEEN = 55, GAP = 0.24, STEP = 0.05, PACE = 0.26, NEAR = 1.5;

// ---- What they look like ----
/** Body, from nose to tail: [z, how high, how thick]. In meters. */
const LINE = [[0.0600, 0.0660, 0.0010], [0.0585, 0.0665, 0.0070], [0.0530, 0.0690, 0.0128], [0.0430, 0.0730, 0.0172], [0.0320, 0.0740, 0.0165], [0.0225, 0.0705, 0.0125], [0.0140, 0.0670, 0.0118], [0.0040, 0.0640, 0.0142], [-0.0120, 0.0625, 0.0168], [-0.0290, 0.0635, 0.0178], [-0.0430, 0.0640, 0.0140], [-0.0530, 0.0650, 0.0080], [-0.0620, 0.0690, 0.0042], [-0.0720, 0.0760, 0.0030], [-0.0790, 0.0830, 0.0038], [-0.0835, 0.0865, 0.0034], [-0.0860, 0.0880, 0.0004]];
/** Where the legs begin, on the left; the first two reach ahead, the last two back. The feet stand under them. */
const HIPS = [[0.0085, 0.0580, 0.0100], [0.0100, 0.0560, -0.0110], [0.0095, 0.0580, -0.0330]], FEET = [[0.0185, 0.0230], [0.0225, -0.0100], [0.0185, -0.0430]], LONG = 0.066;

/** Corners and triangles. `part`: what it is (0 body, 1 leg, 2 feeler, 3 eye, 4 what is inside), how far along, how far around, and which one. */
class Shape {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  put(x, y, z, m, a) { this.p.push(x, y, z); this.n.push(...m); this.a.push(...a); return this.p.length / 3 - 1; }
  grid(I, J, f) { const o = []; for (let i = 0; i <= I; i++) for (let j = 0; j <= J; j++) o.push(f(i / I, j / J)); for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { const c = i * (J + 1) + j; this.i.push(o[c], o[c + J + 1], o[c + 1], o[c + 1], o[c + J + 1], o[c + J + 2]); } return this; }
  /** A tube along `list`, `k` times as thick. */
  tube(list, I, J, kind, k = 1, drop = 0) { const P = list.map((q) => new V(0, q[1], q[0])), C = new THREE.CatmullRomCurve3(P, false, 'centripetal'), N = list.length - 1; return this.grid(I, J, (i, j) => { const q = Math.min(N - 1, Math.floor(j * N)), f = j * N - q, s = f * f * (3 - 2 * f), r = lerp(list[q][2], list[q + 1][2], s) * k, c = C.getPoint(j), t = C.getTangent(j), a = i * TAU, x = Math.sin(a), y = Math.cos(a), slope = ((list[q + 1][2] - list[q][2]) / Math.max(1e-4, P[q].distanceTo(P[q + 1]))) * k; u.set(x, y * -t.z, y * t.y).addScaledVector(t, -clamp(slope, -3, 3)).normalize(); return this.put(x * r, c.y + y * r * -t.z - drop, c.z + y * r * t.y, [u.x, u.y, u.z], [kind, j, i, 0]); }); }
  ball(x, y, z, r, I, J, a) { return this.grid(I, J, (i, j) => { const b = j * Math.PI, s = Math.sin(b), m = [Math.sin(i * TAU) * s, Math.cos(b), Math.cos(i * TAU) * s]; return this.put(x + m[0] * r, y + m[1] * r, z + m[2] * r, m, a(j)); }); }
  done(N, own) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(this.a, 4)); g.setIndex(this.i); g.setAttribute('shade', new THREE.InstancedBufferAttribute(new Float32Array(N * 2).fill(1), 2)); for (const k in own) g.setAttribute(k, own[k]); g.boundingSphere = new THREE.Sphere(new V(), 1e4); return g; }
}
/** What one sees through: the skin, with legs and feelers. */
function skin(N, own) { const S = new Shape().tube(LINE, 14, 40, 0); for (let k = 0; k < 6; k++) S.grid(7, 12, (i, j) => S.put(Math.sin(i * TAU), Math.cos(i * TAU), j, [0, 1, 0], [1, j, i, k])); for (const s of [-1, 1]) S.grid(6, 12, (i, j) => S.put(Math.sin(i * TAU), Math.cos(i * TAU), j, [0, 1, 0], [2, j, i, s])); return S.done(N, own); }
/** What one sees in there: two dark eyes, a thread along the back, and something round that glimmers. */
function inside(N, own) { const S = new Shape().tube(LINE.slice(2, -2).map(([z, y, r]) => [z, y + r * 0.42, r]), 5, 26, 4, 0.075); S.ball(0, 0.0605, -0.022, 0.0056, 10, 8, () => [4, 2, 0, 0]); S.ball(0, 0.0625, 0.0005, 0.0032, 8, 6, () => [4, 2.4, 0, 0]); for (const s of [-1, 1]) S.ball(s * 0.0104, 0.0746, 0.0450, 0.0053, 12, 9, () => [3, 0, 0, s]); return S.done(N, own); }

/** `aDo`: how far it has walked, where its head looks (to the side, up), a number of its own. `f0` to `f5`: where its feet are. `inShade` counts from how many of nine points in and around it the sun can't be seen. */
const SHADE = /* glsl */`
#include <packing>
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform highp sampler2D directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
#endif
uniform vec3 uSunV; uniform float uKeyV;
float inShade(mat4 toW, float wide){ float k = 0.;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  for (int i = 0; i < 9; i++) { float a = float(i)*2.4, r = wide*sqrt(float(i)/8.); vec4 c = directionalShadowMatrix[0]*(toW*vec4(sin(a)*r, .055 + .02*sin(a*3.), cos(a)*r, 1.)); c.xyz /= c.w; if (c.x > 0. && c.x < 1. && c.y > 0. && c.y < 1. && c.z < 1.) k += step(unpackRGBAToDepth(textureLod(directionalShadowMap[0], c.xy, 0.)) + .0002, c.z); }
  #endif
  float e = dot(normalize((uToBall*toW*vec4(0.,0.,0.,1.)).xyz), uSunV); return max(smoothstep(.12, .75, k/9.)*(1. - uKeyV), smoothstep(.05, -.05, e)); }`;
/** Behind the place where three.js names the picture of the shadows. */
const shaded = (m) => { const first = m.onBeforeCompile; m.onBeforeCompile = (s) => { first(s); s.vertexShader = s.vertexShader.replace('#include <shadowmap_pars_vertex>', `#include <shadowmap_pars_vertex>\n${SHADE}`); }; return m; };
const HEAD = /* glsl */`
uniform float uTime; attribute vec4 part, aDo; attribute vec3 f0, f1, f2, f3, f4, f5; varying vec4 vPart; varying vec2 vDo; varying float vShade;
vec3 bow(vec3 a, vec3 b, vec3 c, float t){ return mix(mix(a, b, t), mix(b, c, t), t); }
/* a tube along a bow: p has the way around it in xy and the way along it in z */
void limb(vec3 a, vec3 b, vec3 c, float r, inout vec3 p, inout vec3 m){ float t = p.z; vec3 d = normalize(mix(b - a, c - b, t)), s = normalize(cross(d, vec3(.0, .25, 1.))), q = cross(s, d); m = s*p.x + q*p.y; p = bow(a, b, c, t) + m*r; }
void live(inout vec3 p, inout vec3 m){ float o = aDo.w*20.;
  if (part.x > .5 && part.x < 1.5) { float k = part.w, s = k < 2.5 ? 1. : -1., i = mod(k, 3.); vec3 hip = i < .5 ? vec3(${HIPS[0]}) : i < 1.5 ? vec3(${HIPS[1]}) : vec3(${HIPS[2]}), foot = k < .5 ? f0 : k < 1.5 ? f1 : k < 2.5 ? f2 : k < 3.5 ? f3 : k < 4.5 ? f4 : f5; hip.x *= s; float slack = max(${LONG.toFixed(3)} - length(foot - hip), 0.); vec3 way = normalize(vec3(s*.8, .35, i < .5 ? .9 : i < 1.5 ? .15 : -.9)), knee = mix(hip, foot, .46) + way*(.007 + sqrt(slack)*.13); float t = part.y, r = mix(.0062, .0025, smoothstep(0., .55, t)) + .0022*smoothstep(.80, .95, t)*sqrt(max(0., 1. - pow(max(t - .93, 0.)/.07, 2.))); r *= 1. - .92*smoothstep(.97, 1., t); foot.y += .0030; limb(hip, knee, foot, r, p, m); }
  else { float ahead = 0.; vec3 pin = vec3(0., .0670, .0180);
    if (part.x > 1.5 && part.x < 2.5) { float s = part.w, t = part.y, q = sin(uTime*1.7 + o + s)*.5 + sin(uTime*2.9 + o*1.7 - s*2.)*.3; vec3 a = vec3(s*.0062, .0880, .0380), b = vec3(s*.0125, .1080, .0400 + .003*q), c = vec3(s*(.0275 + .002*q), .1060 + .003*q, .0480 + .004*q); float r = mix(.0021, .0012, t) + .0026*smoothstep(.74, .90, t)*(1. - smoothstep(.93, 1., t)); r *= 1. - .9*smoothstep(.98, 1., t); limb(a, b, c, r, p, m); ahead = 1.; }
    else ahead = smoothstep(.014, .030, p.z);
    /* it breathes, its back sways, and its tail follows */ if (part.x < .5) p.x *= 1. + .035*sin(uTime*2.3 + o)*smoothstep(.02, -.02, p.z); float back = max(-p.z - .03, 0.); p.x += back*back*9.*sin(aDo.x*42. + o) + back*back*6.*sin(uTime*1.3 + o); p.y += .0014*sin(aDo.x*84. + o)*(1. - ahead*.5);
    if (ahead > 0.) { float a = aDo.y*ahead, b = -aDo.z*ahead; vec3 q = p - pin; mat3 T = mat3(cos(a),0.,-sin(a), 0.,1.,0., sin(a),0.,cos(a))*mat3(1.,0.,0., 0.,cos(b),sin(b), 0.,-sin(b),cos(b)); p = pin + T*q; m = T*m; } } }`;
const own = { uSunV: { value: SUN }, uKeyV: world.uKey }, NORM = '{ vec3 p_ = position; live(p_, objectNormal); }', VERT = `{ vec3 n_ = objectNormal; live(transformed, n_); } vPart = part; vDo = vec2(aDo.x, aDo.w); vShade = inShade(toW, .055);`, COMMON = `varying vec4 vPart; varying vec2 vDo; varying float vShade; float kg; vec3 glowOf(float own, float t){ return mix(mix(vec3(1.,.50,.16), vec3(1.,.26,.40), smoothstep(.15, .85, t)), vec3(.55,.42,1.), smoothstep(.75, 1.1, t + own*.2)); }`;
const clear = () => { const m = shaded(lit(new THREE.MeshStandardMaterial({ roughness: 0.13, transparent: true, side: THREE.FrontSide }), 'glint', { ice: true, uniforms: own, vertHead: HEAD, norm: NORM, vert: VERT, head: COMMON, color: 'diffuseColor.rgb = mix(vec3(.62,.80,.82), vec3(.78,.74,.88), vPart.y)*.55;',
  /* clear in the middle and bright toward the edge, like a drop. The light runs through it from the head to the tail */
  after: `{ vec3 vv = normalize(vViewPosition); float f = 1. - max(dot(normal, vv), 0.), rim = f*f*f, t = vPart.x < .5 ? vPart.y : vPart.x < 1.5 ? .35 + .65*vPart.y : 1.1*vPart.y, run = .72 + .28*sin(uTime*2.6 - t*7. + vDo.y*20.), band = vPart.x < .5 ? smoothstep(.62, 1., sin(vPart.y*70.))*.35 : 0.; float a = .13 + .75*rim + band*.12; vec3 c = gl_FragColor.rgb; float top = max(c.r, max(c.g, c.b)); a = max(a, min(1., top*.35)); vec3 g = glowOf(vDo.y, t)*vShade*run*(vPart.x < .5 ? .13 + 1.15*rim + band*.8 : vPart.x < 1.5 ? .35 + .9*rim + 1.6*smoothstep(.78, .95, vPart.y) : .30 + .5*rim + 3.*smoothstep(.72, .9, vPart.y)); gl_FragColor.rgb = c + g/max(a, .2); gl_FragColor.a = clamp(a + .24*vShade*(.15 + rim), 0., 1.); }\n` })); return m; };
const core = () => shaded(lit(new THREE.MeshStandardMaterial({ roughness: 0.25 }), 'glintcore', { ice: true, uniforms: own, vertHead: HEAD, norm: NORM, vert: VERT, head: COMMON, color: 'diffuseColor.rgb = vPart.x < 3.5 ? vec3(.012,.010,.016) : vPart.y > 1.5 ? vec3(.62,.36,.22) : vec3(.42,.52,.50);', rough: 'if (vPart.x < 3.5) roughnessFactor = .06;',
  after: '{ if (vPart.x > 3.5) { float t = vPart.y > 1.5 ? 0. : vPart.y, run = .6 + .4*sin(uTime*2.6 - t*7. + vDo.y*20.); gl_FragColor.rgb += glowOf(vDo.y, t)*vShade*run*(vPart.y > 1.5 ? 4.2 : 1.7); } else { vec3 vv = normalize(vViewPosition), r = reflect(-vv, normal), up = normalize(vUpV); gl_FragColor.rgb += (dayAt(lE)*1.2 + .25)*smoothstep(.93, .96, dot(r, normalize(up*.7 + vv))) + glowOf(vDo.y, .3)*vShade*.12*(1. - max(dot(normal, vv), 0.)); } }\n' }));
/** What they do to the light on the ground: in the sun a pale shadow with a bright spot in the middle, like that of a glass, and in the shade their own glow. */
const pool = () => { const m = shaded(lit(new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -900 }), 'glintpool', { ice: true, uniforms: own, vertHead: HEAD + 'varying vec3 vSun;', vert: 'vSun = normalize(transpose(mat3(uToBall)*mat3(toW))*uSunV); vPart = part; vDo = vec2(0., aDo.w); vShade = inShade(toW, .055);', head: COMMON + 'varying vec3 vSun;', color: 'diffuseColor.rgb = vec3(0.);', after: '{ float d = length(vP.xz)/.32, k = max(1. - d, 0.), lit_ = (1. - vShade)*smoothstep(.03, .2, vSun.y)*(1. - uKey); vec2 away = -vSun.xz/max(vSun.y, .25), q = vP.xz - away*.058; float l = max(length(away), 1e-3), sl = clamp(dot(q, away/l), -.02*l, .02*l); vec2 r = q - away/l*sl, r1 = r - vec2(0., clamp(r.y, -.045, .045)); float shade_ = smoothstep(.030, .006, length(r1))*.34, spot = smoothstep(.024, .004, length(r + vec2(0., .012))); vec3 g = mix(vec3(1.,.42,.22), vec3(1.,.55,.45), vDo.y)*k*k*vShade*.24*(.85 + .15*sin(uTime*2.6 + vDo.y*20.)); g += sunLight(lE)*vec3(.055,.053,.034)*spot*lit_; float a = clamp(max(shade_*lit_, max(g.r, max(g.g, g.b))*.22), 0., 1.); if (a < .004) discard; gl_FragColor = vec4(g/a, a); }\n' })); return m; };

// ---- How they live ----
/** One of them: a place on the ball `d`, the way it is heading, and six feet that stay where they were put down. */
class Glint {
  constructor(i) { this.i = i; this.d = new V(0, 1, 0); this.way = new V(0, 0, 1); this.up = new V(0, 1, 0); this.h = 0; this.v = 0; this.went = Math.random(); this.size = rnd(0.95, 1.25); this.own = Math.random(); this.off = rnd(-0.05, 0.05); this.yaw = this.nod = 0; this.want = null; this.still = 0; this.scare = 0; this.to = new V(); this.seat = null; this.feet = [0, 1, 2, 3, 4, 5].map((k) => ({ on: new V(), from: new V(), to: new V(), t: 1, k, s: k < 3 ? 1 : -1, i: k % 3 })); }
  put(d, way) { this.d.copy(d).normalize(); this.way.copy(way).addScaledVector(this.d, -way.dot(this.d)).normalize(); this.v = 0; this.#stand(1); for (const f of this.feet) { this.#home(f, 0, f.on); f.t = 1; } }
  #stand(k) { this.h = heightTo(this.d.x, this.d.y, this.d.z); lean(this.d, n, 0.25); this.up.lerp(n, k).normalize(); }
  /** Where a foot belongs, `m` meters farther on. */
  #home(f, m, out) { const F = FEET[f.i], s = this.size; X.crossVectors(this.d, this.way); out.copy(this.d).multiplyScalar(R).addScaledVector(X, F[0] * f.s * s).addScaledVector(this.way, F[1] * s + m).normalize(); return out.multiplyScalar(R + heightTo(out.x, out.y, out.z)); }
  /** One moment closer to `to`, as fast as `speed`. */
  go(dt, to, speed, turn = 6) {
    w.copy(to).addScaledVector(this.d, -to.dot(this.d)); const far = w.length() * R; let off = 0; if (far > 0.01 && speed > 0) { X.crossVectors(this.d, this.way); off = Math.atan2(w.dot(X), w.dot(this.way)); const a = clamp(off * 4, -turn, turn) * dt; this.way.multiplyScalar(Math.cos(a)).addScaledVector(X, Math.sin(a)); } const goal = speed * smooth(1.9, 0.5, Math.abs(off)) + (Math.abs(off) > 1.2 && speed > 0 ? 0.03 : 0); this.v = damp(this.v, goal, goal > this.v ? 5 : 9, dt); if (this.v < 0.004 && !speed) this.v = 0;
    const b = (this.v * dt) / R; w.copy(this.d); this.d.multiplyScalar(Math.cos(b)).addScaledVector(this.way, Math.sin(b)).normalize(); this.way.addScaledVector(this.d, -this.way.dot(this.d)).normalize(); this.went += this.v * dt; this.#stand(1 - Math.exp(-8 * dt)); return far;
  }
  /** Three feet at a time: the first and last on one side with the middle one on the other. A foot steps as soon as it has been left behind, and only while the other three stand. */
  step(dt) {
    const F = this.feet, near = 0.0115 * this.size, quick = clamp(0.13 - this.v * 0.10, 0.055, 0.13); const busy = [false, false]; for (const f of F) if (f.t < 1) busy[(f.i + (f.s > 0 ? 0 : 1)) % 2] = true; if (!busy[0] && !busy[1]) { const worst = [0, 0]; for (const f of F) { const g = (f.i + (f.s > 0 ? 0 : 1)) % 2; worst[g] = Math.max(worst[g], this.#home(f, 0, u).distanceTo(f.on)); } const g = worst[1] > worst[0] ? 1 : 0; if (worst[g] > near || (worst[g] > near * 0.45 && this.v < 0.02)) for (const f of F) if ((f.i + (f.s > 0 ? 0 : 1)) % 2 === g) { f.from.copy(f.on); f.t = 0; } }
    for (const f of F) if (f.t < 1) { f.t = Math.min(1, f.t + dt / quick); this.#home(f, this.v * quick * 0.9 + this.v * quick * (1 - f.t), f.to); f.on.lerpVectors(f.from, f.to, smooth(0, 1, f.t)); u.copy(this.d).multiplyScalar(Math.sin(f.t * Math.PI) * 0.012 * this.size); f.lift = u.clone(); } else f.lift = null;
  }
  /** Its head follows a place on the ball, or nothing. */
  look(dt, b) { let y = 0, p = 0.08 * Math.sin(this.went * 9 + this.own * 9); if (b) { X.crossVectors(this.d, this.way); u.copy(b).addScaledVector(this.d, -(R + this.h + 0.07)); const a = Math.atan2(u.dot(X), u.dot(this.way)); if (Math.abs(a) < 2) { y = clamp(a, -0.9, 0.9); p = clamp(Math.atan2(u.dot(this.d), Math.hypot(u.dot(X), u.dot(this.way))), -0.3, 0.8); } } this.yaw = damp(this.yaw, y, 5, dt); this.nod = damp(this.nod, p, 5, dt); }
}

/** A row of them, with a trail that the first one makes and the others follow. */
class Row {
  constructor(o, i0) { this.home = o.d; this.list = Array.from({ length: o.n }, (_, i) => new Glint(i0 + i)); this.trail = []; this.goal = new V(); this.pause = 0; this.live = false; this.spots = null; this.turn = 0; this.side = 0; }
}

export class Glints extends Toy {
  constructor(level) {
    super(level, 'wild'); let i = 0; this.rows = HOMES.map((o) => { const r = new Row(o, i); i += o.n; return r; }); /* the one that has lost the others (stray.js) */ this.stray = new Glint(i++); if (this.game.noted('stray_home')) this.rows[0].list.push(this.stray); const N = (this.count = i), D = (k) => new THREE.InstancedBufferAttribute(new Float32Array(N * k), k).setUsage(THREE.DynamicDrawUsage), own_ = { aDo: (this.do = D(4)) }; this.f = []; for (let k = 0; k < 6; k++) own_['f' + k] = this.f[k] = D(3); this.group = new THREE.Group(); this.eye = new V(); this.sat = this.told = this.tick = 0; this.ring = -9;
    const flat = new Shape(); flat.grid(1, 1, (a, b) => flat.put((a - 0.5) * 0.64, 0.016, (0.5 - b) * 0.64, [0, 1, 0], [9, 0, 0, 0])); this.meshes = [[flat.done(N, own_), pool()], [inside(N, own_), core()], [skin(N, own_), clear()]].map(([g, m], k) => { const o = new THREE.InstancedMesh(g, m, N); o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; o.renderOrder = k === 2 ? 3 : k ? 0 : 2; o.count = 0; this.group.add(o); return o; }); this.mat = this.meshes[0].instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (const o of this.meshes) o.instanceMatrix = this.mat; level.globe.add(this.group); level.prime(this.group);
  }
  /** Is there room for one of them? Only asked near her, and there is nothing to be seen of them elsewhere. */
  #free(d, r = 0.09) { const h = heightTo(d.x, d.y, d.z); if (h < 0.35 || this.level.meadow.beds?.some(([t, m]) => apart(t, d) < m + 0.15)) return false; this.level.frame.here(v.copy(d).multiplyScalar(R + h), n); const x = n.x, z = n.z; return !this.level.physics.resolve(n, r, 0.12, 0.05) || Math.hypot(n.x - x, n.z - z) < 0.004; }
  /** Places in the shade of what stands around there, and others in the sun between them. */
  #spots(row) {
    const c = row.home, S = [], L = this.level.things.list; n.copy(SUN).addScaledVector(c, -SUN.dot(c)); const e = Math.asin(clamp(SUN.dot(c), -1, 1)), flat = Math.max(0.2, Math.tan(Math.max(0.12, e))); n.normalize(); const away = n.clone().negate();
    for (const t of L) { const m = apart(t.dir, c); if (m > 15) continue; const tree = /sunleaf|parasol|tier|stilt|spire/.test(t.kind.name), k = t.r * 0.62; if (!tree && t.r < 0.7) continue; const far = Math.min(9, k / flat); const d = new V().copy(t.dir).addScaledVector(away, (tree ? far : t.r * 0.8) / R).normalize(); if (apart(d, c) < 16 && this.#free(d, 0.2)) S.push({ d, shade: true }); }
    for (let i = 0; i < 40 && S.length < 60; i++) { const a = i * 2.4, m = 2.2 * Math.sqrt(i), d = new V(c.y, c.z, -c.x).cross(c).normalize(); u.crossVectors(c, d); d.multiplyScalar(Math.cos(a) * m).addScaledVector(u, Math.sin(a) * m).divideScalar(R).add(c).normalize(); if (this.#free(d, 0.2) && !S.some((s) => apart(s.d, d) < 1.6)) S.push({ d, shade: false }); } return S;
  }
  #next(row) { const a = row.list[0].d, P = row.spots; row.turn ^= 1; let best = null, k = 1e9; for (const s of P) { const m = apart(a, s.d), c = Math.abs(m - 5) + Math.random() * 5 + (s.shade === !!row.turn ? 0 : 6) + (m < 2 ? 9 : 0); if (c < k) { k = c; best = s; } } if (best) row.goal.copy(best.d); }
  /** They stand somewhere along a trail, as if they had been on their way all the time. */
  #arrive(row) { row.spots ||= this.#spots(row); const lost = this.level.stray, c = lost?.waits && lost.row === row ? lost.den : row.spots.length ? row.spots[Math.floor(Math.random() * row.spots.length)].d : row.home; row.trail = []; X.set(c.y, c.z, -c.x).cross(c).normalize(); for (let i = 0; i < 90; i++) row.trail.push(new V().copy(c).addScaledVector(X, (-i * STEP) / R).normalize()); row.list.forEach((a, i) => { a.scare = a.still = 0; a.seat = null; a.put(row.trail[Math.round((i * GAP) / STEP)], X); }); row.pause = 0; this.#next(row); }
  /** The first one finds its own way around whatever stands there. */
  #lead(row, dt, to, speed) {
    const a = row.list[0]; w.copy(to).addScaledVector(a.d, -to.dot(a.d)); const far = w.length() * R; if (far > 1e-3) { w.normalize(); X.crossVectors(a.d, w); if ((row.look = (row.look || 0) - dt) < 0) { row.look = 0.25; row.side = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3].map((y) => y + 0).sort((p, q) => Math.abs(p - row.side * 0.6) - Math.abs(q - row.side * 0.6)).find((y) => [0.22, 0.5].every((m) => m > far + 0.2 || this.#free(u.copy(a.d).addScaledVector(w, (Math.cos(y) * m) / R).addScaledVector(X, (Math.sin(y) * m) / R).normalize()))) ?? 0; } /* it doesn't go straight, and it takes its time */ const y = row.side + 0.45 * Math.sin(a.went * 2.1); to = a.to.copy(a.d).addScaledVector(w, (Math.cos(y) * 0.6) / R).addScaledVector(X, (Math.sin(y) * 0.6) / R).normalize(); }
    a.go(dt, to, far < 0.12 ? 0 : speed); if (apart(a.d, row.trail[0]) > STEP) { row.trail.unshift(a.d.clone()); if (row.trail.length > 90) row.trail.pop(); } return far;
  }
  #shy(a, from, hard) { a.scare = rnd(1.6, 3.2); a.still = 0; a.seat = null; const y = rnd(-0.8, 0.8), m = rnd(0.5, 1.1) * (hard ? 1.3 : 0.7); w.copy(a.d).sub(from).addScaledVector(a.d, -a.d.dot(w)); if (w.lengthSq() < 1e-12) w.copy(a.way); w.normalize(); X.crossVectors(a.d, w); for (const k of [y, y + 0.9, y - 0.9, y + 1.8, y - 1.8]) { a.to.copy(a.d).addScaledVector(w, (Math.cos(k) * m) / R).addScaledVector(X, (Math.sin(k) * m) / R).normalize(); if (this.#free(a.to)) return; } a.to.copy(a.d); }
  /** A few soft high notes, like glass touched with a finger. */
  ting(a, k = 1) { const L = this.level, now = L.time; if (now - this.ring < 0.12 || L.cavern.in || L.story?.hush.on) return; this.ring = now; L.frame.here(v.copy(a.d).multiplyScalar(R + a.h), u); const d = u.distanceTo(this.cat.pos), g = (0.016 * k) / (1 + d * d * 0.05), A = this.game.audio, f = [1568, 1760, 2093, 2349, 2637][Math.floor(a.own * 5)]; if (g > 0.001) A.from(u.clone(), () => { A.tone({ f, t: 0.35, g, wet: 0.8, a: 0.004 }); A.tone({ f: f * 2.01, t: 0.18, g: g * 0.3, wet: 0.8, a: 0.004 }); }); }

  update(dt) {
    const L = this.level, p = this.cat, F = L.frame, top = L.top; if (dt <= 0) return; dt = Math.min(dt, 0.05); this.group.visible = !L.cavern.in; F.ball(p.pos.x, p.pos.y + 0.3, p.pos.z, this.eye); const calm = !p.host && p.grounded && p.speed < 0.25; this.sat = calm ? this.sat + dt : 0; const fast = p.host ? 3 : p.speed; let N = 0; this.tick++;
    for (const row of this.rows) {
      const far = apart(row.home, top), was = row.live; row.live = !L.cavern.in && L.high < 60 && far < (was ? SEEN + 10 : SEEN); if (!row.live) continue; if (!was) this.#arrive(row);
      const lost = this.level.stray?.row === row ? this.level.stray : null, ring = lost?.dance > 0; if (ring) lost.ring(dt); const A = row.list, lead = A[0], near = Math.min(...A.map((a) => apart(a.d, top))); /* she has been sitting there for a while: they come to her, and stand where her shadow is */
      const e = top.dot(SUN), come = this.sat > 2.5 && near < 11 && far < 22 && !ring && !lost?.waits; if (come && !row.come) { row.come = true; F.hereWay(SUN, n); const tan = e > 0.08 ? Math.min(2.2, 1 / Math.tan(Math.asin(e))) : 0, l = Math.hypot(n.x, n.z) || 1, sx = (-n.x / l) * tan, sz = (-n.z / l) * tan, y = p.yaw; /* there is room for five in her shadow, and the others stand around her */ const s0 = Math.sin(y), c0 = Math.cos(y), room = lerp(0.105, 0.15, smooth(0.6, 1.1, tan)); A.forEach((a, i) => { const in_ = tan && i < 5, k = ((i * 2) % 5) / 4, h = 0.08 + 0.055 * i, g = (i - 5) * 1.35 + 0.6; let x = in_ ? s0 * lerp(-0.17, 0.13, k) + sx * h : Math.sin(y + g) * 0.42, z = in_ ? c0 * lerp(-0.17, 0.13, k) + sz * h : Math.cos(y + g) * 0.42; /* not under her paws */ const b = clamp(x * s0 + z * c0, -0.2, 0.2), ox = x - s0 * b, oz = z - c0 * b, q = Math.hypot(ox, oz); if (q < room) { const m = (room + 0.04 * (i % 2)) / (q || 1); x = s0 * b + (q ? ox * m : c0 * room); z = c0 * b + (q ? oz * m : -s0 * room); } a.seat = F.ball(p.pos.x + x, p.pos.y, p.pos.z + z, new V()).normalize(); }); } if (!calm && row.come) { row.come = false; for (const a of A) a.seat = null; }
      if (lost?.waits) row.goal.copy(lost.den); if (lead.scare > 0 || row.come || ring) row.wait = 1.2; else if ((row.wait = (row.wait || 0) - dt) < 0) { if (row.pause > 0) { row.pause -= dt; lead.go(dt, lead.d, 0); if (row.pause <= 0) this.#next(row); } else if (this.#lead(row, dt, row.goal, PACE) < 0.3 || (row.since = (row.since || 0) + dt) > 45) { row.pause = rnd(2.5, 7); row.since = 0; } } else lead.go(dt, lead.d, 0);
      let there = 0; const card = (a) => { // Everything the graphics card needs
        const s = a.size; Y.copy(a.up); Z.copy(a.way).addScaledVector(Y, -a.way.dot(Y)).normalize(); X.crossVectors(Y, Z); v.copy(a.d).multiplyScalar(R + a.h); M.makeBasis(X, Y, Z).scale(w.set(s, s, s)).setPosition(v); M.toArray(this.mat.array, N * 16); this.do.setXYZW(N, a.went, a.yaw, a.nod, a.own); a.feet.forEach((f, k) => { u.copy(f.on); if (f.lift) u.add(f.lift); u.sub(v); this.f[k].setXYZ(N, u.dot(X) / s, u.dot(Y) / s, u.dot(Z) / s); }); N++; };
      if (lost && !lost.home) { const a = this.stray; lost.step(dt); if (!A.includes(a)) { a.step(dt); a.look(dt, apart(a.d, top) < 2.5 ? this.eye : null); card(a); } } A.forEach((a, i) => {
        const d = apart(a.d, top); if (d < NEAR * (fast > 3 ? 1.4 : fast > 1.2 ? 0.75 : 0.22) && fast > 0.3 && a.scare < 1.2) { this.#shy(a, top, fast > 1.2); this.ting(a); }
        /* the big ones may not even notice them */ if (!(a.scare > 0) && (a.i + this.tick) % 12 === 0) { const big = L.wander?.near?.(v.copy(a.d).multiplyScalar(R + a.h), 2.4)?.[0] ?? L.tripods?.near(v, 1.0)[0]; if (big) this.#shy(a, w.copy(big.on ?? big).normalize().clone(), false); }
        if (a.scare > 0) { a.scare -= dt; const m = a.go(dt, a.to, a.scare > 0.9 ? 0.95 : 0, 9); if (m < 0.06) a.to.copy(a.d); if (a.scare <= 0 && !i) { /* it begins a new trail from where it is */ row.trail.unshift(a.d.clone()); } }
        else if (a.seat) { const m = apart(a.d, a.seat); a.go(dt, a.seat, m < 0.035 ? 0 : clamp(m * (ring ? 2.4 : 1.2), 0.12, ring ? 1.1 : 0.5), ring ? 10 : 6); if (m < 0.12) { there++; if (!a.sits) { a.sits = true; this.ting(a, 0.8); } } }
        else if (i) { a.sits = false; const k = Math.min(row.trail.length - 1, Math.round((i * GAP) / STEP)), s = row.trail[k], q = row.trail[Math.max(0, k - 5)]; X.crossVectors(s, w.copy(q).sub(s)).normalize(); u.copy(k > 5 ? q : s).addScaledVector(X, a.off / R).normalize(); a.to.copy(u); const m = apart(a.d, s); /* it is behind if its place in the row lies ahead of it */ const ahead = w.copy(s).sub(a.d).dot(a.way) * R; a.go(dt, m > 0.5 ? s : a.to, lead.v < 0.02 && m < 0.10 ? 0 : clamp(lead.v + ahead * 1.1, 0, 0.7)); } else a.sits = false;
        a.step(dt); a.look(dt, d < 2.2 && (row.come || a.scare > 0 || Math.sin(L.time * 0.7 + a.own * 20) > 0.2) ? this.eye : null);
        card(a);
      });
      if (row.come && there >= Math.min(5, A.length - 1) && !this.told) { this.told = 1; p.happy = Math.max(p.happy, 0.8); wildFind(this, 'glint', 5, 'Good company', e > 0.08 ? 'They like the shade you make' : ''); this.game.fine?.(); }
    }
    for (const o of this.meshes) o.count = N; if (N) for (const b of [this.mat, this.do, ...this.f]) { b.clearUpdateRanges(); b.addUpdateRange(0, N * b.itemSize); b.needsUpdate = true; }
  }
}
