import * as THREE from 'three';
import { clamp, damp, rng, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { lit } from './air.js';
import { R, apart, at } from './ball.js';
import { Shape, Spot, many } from './spot.js';

// The small stone animals between the volcanoes (volcanoes.js): a round stone on two short feet, with two stumps for arms and a flat pebble on its head. As soon as one of the cones rumbles the thirsty ones run there with their arms up, stand around the basin, bend down and drink the lava. Then their bellies glow, they waddle off, fall over and lie about until they have cooled down. Now and then one has the hiccups, and a spark comes out.
// One shape drawn eleven times. The graphics card moves the feet, the arms and the hat; the page says what each of them is doing.

const V = THREE.Vector3, v = new V(), w = new V(), u = new V(), M = new THREE.Matrix4(), P2 = new Spot(new V(0, 1, 0)), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
export const MIDDLE = at(1454, -78);
const N = 11, RUN = 1.6, WALK = 0.50, SLOW = 0.20, SMALL = [0.60, 0.72, 0.85, 1.0];
/** The light of the lava: the five basins and the five vents, and how bright each of them is */
export const ember = { uEmber: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 250, 0, 0)) } };
export const GLSL_EMBER = /* glsl */`uniform vec4 uEmber[10];
vec3 emberAt(vec3 b, vec3 n){ float s = 0.; vec3 up = normalize(b); for (int i = 0; i < 10; i++) { if (uEmber[i].w < .01) continue; vec3 d = uEmber[i].xyz + up*.10 - b; float q = dot(d, d); s += uEmber[i].w*(.10 + .90*max(dot(n, d)/sqrt(q + 1e-4), 0.))/(.16 + q)*smoothstep(6., 1., q); } return vec3(2.6,.78,.17)*s/(1. + .22*s)*.30; }`;

// ---- What they look like ----
const BODY = [0.126, 0.132, 0.116];
/** A round stone that a brook has lain on for a long time: flat here and there, with soft edges. The face stays smooth */
const planes = (() => { const q = rng(31), L = []; for (let i = 0; i < 15; i++) { const y = 1 - 2 * (i + 0.5) / 15, a = i * 2.39996 + q.range(-0.3, 0.3), r = Math.sqrt(1 - y * y); L.push([Math.sin(a) * r, y, Math.cos(a) * r, q.range(0.83, 1.0)]); } L.push([0, 0.12, 1, 0.965], [0, -1, 0, 0.84], [0.5, -0.8, 0.25, 0.95], [-0.5, -0.8, 0.25, 0.95]); return L; })();
export function pebble(x, y, z, list = planes, p = 15) { let s = 0; for (const [a, b, c, d] of list) { const k = (x * a + y * b + z * c) / (d * Math.hypot(a, b, c)); if (k > 0) s += k ** p; } return s ** (-1 / p); }
/** `part`: 0 the body, 1 a foot, 2 an arm, 3 an eye, 4 the hat. Then which side, and for the eyes nothing else. */
function shape(n) {
  const S = new Shape(), stone = (I, J, size, part, side, turn = 0) => { const at3 = (i, j) => { const b = j * Math.PI, s = Math.sin(b), a = i * TAU, x = Math.sin(a) * s, y = Math.cos(b), z = Math.cos(a) * s, c = Math.cos(turn), d = Math.sin(turn), r = pebble(x * c + z * d, y, z * c - x * d); return [x * r * size[0], y * r * size[1], z * r * size[2]]; }; S.grid(I, J, (i, j) => { const e = 0.004, jj = clamp(j, 0.004, 0.996), p = at3(i, j), a = at3(i + e, jj), b = at3(i - e, jj), c = at3(i, jj + e), d = at3(i, jj - e), X = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], Y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]; let m = [Y[1] * X[2] - Y[2] * X[1], Y[2] * X[0] - Y[0] * X[2], Y[0] * X[1] - Y[1] * X[0]]; const l = Math.hypot(...m) || 1; m = m.map((q) => q / l); if (m[0] * p[0] + m[1] * p[1] + m[2] * p[2] < 0) m = m.map((q) => -q); return S.put(p[0], p[1], p[2], m, [part, side, 0, 0]); }); };
  stone(44, 30, BODY, 0, 0); for (const s of [-1, 1]) { stone(14, 9, [0.041, 0.026, 0.052], 1, s, 1 + s); stone(12, 9, [0.023, 0.044, 0.025], 2, s, 2 + s); S.ball(0, 0, 0, 0.0285, 18, 14, [3, s, 0, 0]); } stone(24, 12, [0.072, 0.026, 0.064], 4, 0, 2.2); for (let k = 0; k < S.i.length; k += 3) { const a = S.i[k], b = S.i[k + 1], c = S.i[k + 2], P = S.p, q = (i, j) => P[i * 3 + j], X = [0, 1, 2].map((j) => q(b, j) - q(a, j)), Y = [0, 1, 2].map((j) => q(c, j) - q(a, j)), m = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]]; /* an eye has all its corners in one place and only its normals tell */ if (S.a[a * 4] === 3 || m[0] * S.n[a * 3] + m[1] * S.n[a * 3 + 1] + m[2] * S.n[a * 3 + 2] < 0) { S.i[k + 1] = c; S.i[k + 2] = b; } } const g = S.done(n); g.ex = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aEx', g.ex); return g;
}
/** `aDo`: how far along in its step, how much it walks, how far it has rolled to the side, how far it bends down (less than 0: backward). `aMo`: a number of its own, how hot it is, how far its eyes are shut, how far its mouth is open. `aEx`: how high its arms are, how full its belly is, how it kicks, how high the hat has hopped. */
const HEAD = /* glsl */`
uniform float uTime; attribute vec4 part, aDo, aMo, aEx; varying vec4 vPart, vMo; varying vec3 vQ; varying float vFull;
mat3 tilt(float r, float p){ float a = cos(r), b = sin(r), c = cos(p), d = sin(p); return mat3(1.,0.,0., 0.,c,d, 0.,-d,c)*mat3(a,b,0., -b,a,0., 0.,0.,1.); }
void live(inout vec3 p, inout vec3 n){ float side = part.y, walk = aDo.y, lies = smoothstep(.45, 1.15, max(abs(aDo.z), -aDo.w)), a = aDo.x; vQ = p;
  mat3 T = tilt(aDo.z + .17*walk*sin(a)*(1. - lies), aDo.w + .10*walk*(1. - lies)); vec3 piv = mix(vec3(0., -.118, .01), vec3(0.), lies), mid = vec3(0., mix(.158, .118, lies) + .020*walk*abs(sin(a)), 0.);
  if (part.x < .5) { p *= 1. + aEx.y*vec3(.15, -.03, .17)*smoothstep(.45, -.55, p.y/.132); p = T*(p - piv) + piv + mid; n = T*n; }
  else if (part.x < 1.5) { float g = a + side*1.5708; vec3 stand = vec3(side*.057, .024 + .045*walk*max(cos(g), 0.), .016 + .060*walk*sin(g)), lie = T*(vec3(side*.060, -.128, .030 + .022*sin(aEx.z*7. + side*1.6)*step(.01, aEx.z)) - piv) + piv + mid; mat3 F = tilt(0., -.5*walk*sin(g)*(1. - lies)); vec3 up = T*p; n = normalize(mix(F*n, T*n, lies)); p = mix(stand + F*p, lie + up, lies); }
  else if (part.x < 2.5) { float r = side*(mix(.55, 2.55, aEx.x) + .28*walk*sin(a*2. + side) + .05*sin(uTime*1.7 + aMo.x*9.)), c = cos(r), s = sin(r); mat3 A = mat3(c,s,0., -s,c,0., 0.,0.,1.); p.y -= .034; p = A*p + vec3(side*.112, mix(.005, .030, aEx.x), .022); n = A*n; p = T*(p - piv) + piv + mid; n = T*n; }
  else if (part.x < 3.5) { vec3 q = n; p = q*.0285*vec3(1., 1.08, .72) + vec3(side*.046, .033, .0865); vQ = q; p = T*(p - piv) + piv + mid; n = T*normalize(q*vec3(1., .93, 1.38)); }
  else { float r = .13*sin(aMo.x*17.) + .5*aEx.w*sin(aMo.x*5.), c = cos(r), s = sin(r); mat3 A = mat3(c,s,0., -s,c,0., 0.,0.,1.); p = A*p + vec3(.012*sin(aMo.x*23.), .129 + aEx.w*.075, -.012); n = A*n; p = T*(p - piv) + piv + mid; n = T*n; } }`;
const skin = () => lit(new THREE.MeshStandardMaterial({ roughness: 0.84 }), 'lavaling', { uniforms: ember, vertHead: HEAD, norm: '{ vec3 p_ = position; live(p_, objectNormal); }', vert: '{ vec3 n_ = normal; live(transformed, n_); } vPart = part; vMo = aMo; vFull = aEx.y;', head: `varying vec4 vPart, vMo; varying vec3 vQ; varying float vFull; ${GLSL_EMBER} vec3 gHot = vec3(0.);`, after: 'gl_FragColor.rgb += gHot;\n',
  color: `{ float own = vMo.x, heat = vMo.y, part = vPart.x; vec3 wn = sides3(normalize(vQ + 1e-4)); vec4 a = tri(vQ*.9 + own*3.1, wn), b = tri(vQ*2.3 + own, wn), f = tri(vQ*5.1, wn); vec3 warm = vec3(1.55,.42,.045), bright = vec3(1.5,1.05,.35);
    vec3 dark = mix(vec3(.120,.108,.118), vec3(.155,.115,.098), fract(own*3.7)), pale = mix(vec3(.335,.305,.315), vec3(.375,.305,.255), fract(own*3.7)), c = mix(dark, pale, clamp(a.r*.75 + b.g*.65 - .22, 0., 1.)); c *= .66 + .68*f.g;
    if (part > 3.5) { /* the hat is another stone than the rest, and no two are alike */ vec3 h = fract(own*5.3) < .34 ? vec3(.43,.25,.19) : fract(own*5.3) < .67 ? vec3(.44,.41,.36) : vec3(.27,.31,.33); if (own < .05) h = vec3(.52,.20,.14); c = h*(.62 + .5*b.g + .35*f.r); gHot = warm*heat*.05; }
    else if (part > 2.5) { /* big dark eyes, and lids of stone that close from above and a little from below */ vec3 d = normalize(vQ); float y = d.y, lid = vMo.z, over = max(step(1.02 - 1.45*lid, y - .12*d.x*vPart.y), step(y, -1.02 + .62*lid)); vec3 eye = vec3(.014,.010,.012); float shine = smoothstep(.88, .93, dot(d, normalize(vec3(.30,.48,.82)))) + .45*smoothstep(.955, .98, dot(d, normalize(vec3(-.38,-.34,.86)))); gHot = (vec3(.85)*shine + vec3(.07,.026,.010)*smoothstep(-.05, -.9, d.y)*(.4 + heat))*(1. - over); float rim = smoothstep(.17, .05, abs(y - .12*d.x*vPart.y - (1.02 - 1.45*lid) - .05))*smoothstep(.3, .9, lid); c = mix(eye, c*(1.15 - .95*rim), over); }
    else if (part > .5) { c *= .88; gHot = warm*heat*.10*smoothstep(.02, -.02, vQ.y); }
    else { vec2 q = vec2(vQ.x, vQ.y + .012); float front = smoothstep(.02, .07, vQ.z), open = vMo.w; /* the belly is thin, and what is in there shines through */ float e = length(vec2(vQ.x*.92, (vQ.y + .066)*1.15)), belly = front*smoothstep(.088, .012, e); c = mix(c, c*1.18 + vec3(.03,.016,.006), front*smoothstep(.095, .05, e)*.6); float crack = (1. - smoothstep(.0, .024, abs(tri(vQ*.62 + own*1.7, wn).b - .5)))*smoothstep(.40, .58, tri(vQ*.50 + own*5.3, wn).g), pulse = .88 + .12*sin(uTime*2.1 + own*20.); c = mix(c, c*.45, crack*.8*(1. - front)); gHot = warm*heat*pulse*(crack*1.15*(1. - front) + belly*belly*1.25) + bright*belly*belly*belly*heat*heat*.65*pulse;
      /* cheeks, and a mouth: a small line, or round when it is open */ float cheek = front*smoothstep(.021, .006, length(vec2(abs(vQ.x) - .073, vQ.y - .000))); c = mix(c, vec3(.46,.17,.12), cheek*.55); gHot += warm*cheek*heat*.25; float line = smoothstep(.0042, .0022, abs(q.y - q.x*q.x*13. + .010))*smoothstep(.024, .019, abs(q.x))*(1. - smoothstep(.05, .2, open)), hole = smoothstep(1.06, .90, length(vec2(q.x/(.010 + .011*open), (q.y + .014)/(.003 + .020*open))))*smoothstep(.05, .2, open); c = mix(c, vec3(.022,.013,.014), max(line, hole)*front); gHot = mix(gHot, warm*heat*.55, hole*front); gHot *= 1. - .8*line*front; }
    diffuseColor.rgb = c; gHot += c*emberAt(vB, normalize(vNB)); }`, rough: 'if (vPart.x > 2.5 && vPart.x < 3.5 && vQ.y < 1.02 - 1.45*vMo.z) roughnessFactor = .08;' });
function shadow() { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = (s) => { s.uniforms.uTime = shared.uTime; s.vertexShader = HEAD + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 n_ = normal; live(transformed, n_); }'); }; m.customProgramCacheKey = () => 'lavalingshadow'; return m; }

// ---- What they do ----
class Pip {
  constructor(flock, i) {
    this.flock = flock; this.toy = flock.toy; this.i = i; this.own = i ? 0.1 + i * 0.083 : 0.02; const a = i * 2.4 + 0.6, h = new Spot(MIDDLE); h.turn(a); if (i) h.go(1.0 + 0.27 * i); this.home = h.d.clone(); this.s = new Spot(this.home, rnd(0, 6)); const n = i ? 3 : this.toy.n; this.small = !i && n < 3; this.size = this.full = i ? 0.90 + 0.05 * ((i * 5) % 7) : SMALL[n];
    this.phase = rnd(0, 6); this.stride = 0; this.roll = this.pitch = 0; this.heat = i ? rnd(0.1, 0.8) : 0.04; this.lid = 0; this.mouth = 0; this.arms = 0; this.belly = i ? this.heat : 0; this.kick = 0; this.hat = 0; this.hatV = 0; this.up = 0; this.upV = 0; this.v = 0; this.near = 99; this.want = {}; this.t = rnd(0, 9); this.blink = rnd(0, 4); this.does(this.lazes());
  }
  get drinks() { return !!this.sips; }
  /** Where it is, `up` above its feet, from the middle of the ball */
  at(up, out) { return out.copy(this.s.d).multiplyScalar(R + this.high + up); }
  does(run) { this.cone?.free(this); this.cone = null; this.sips = false; this.want = {}; this.v = 0; this.run = run; run.next(); }
  says(k = 1, down = false) { if (this.near > 16) return; const A = this.toy.game.audio, f = (this.small ? 620 : 380 + 30 * (this.i % 5)) * k, g = 0.055 / (1 + (this.near / 5) ** 2); A.from(this.toy.level.frame.here(this.at(0.2, v), new V()), () => { A.tone({ f, f1: f * (down ? 0.6 : 1.45), t: 0.11, g, type: 'triangle', a: 0.01 }); A.tone({ f: f * 2.02, f1: f * (down ? 1.2 : 2.9), t: 0.08, g: g * 0.3, a: 0.01 }); }); }
  hop(k = 1) { if (this.up <= 0.001) this.upV = 1.25 * k; this.hatV = 1.1 * k; }
  /** Waits, and keeps looking at something */
  *waits(secs, b) { let t = 0; while ((t += yield) < secs) if (b) this.s.face(b, this.dt * 4); }
  /** On its feet again */
  *stands(secs = 0.35) { this.want.roll = this.want.pitch = 0; this.want.lid = 0; this.want.kick = 0; this.quick = 11; let t = 0; while ((t += yield) < secs || Math.abs(this.roll) > 0.12 || this.pitch < -0.12) if (t > 2) break; this.quick = 0; }
  /** To a place, around whatever is in the way. Says whether it got there */
  *goes(to, speed, near = 0.05, most = 40) { let t = 0, d = 9; while (t < most) { t += yield; d = apart(this.s.d, to); if (d < near) break; const a = this.#around(to, d); this.s.turn(clamp(a, -this.dt * 5.5, this.dt * 5.5)); const ahead = smooth(1.7, 0.4, Math.abs(a)); this.v = damp(this.v, Math.min(speed, 0.16 + d * 3.2) * (0.15 + 0.85 * ahead), 9, this.dt); } this.v = 0; return d < near * 2; }
  /** Which way to turn so that no cone, no hot basin and no cat is in the way */
  #around(to, d) { let a = this.s.to(to); const B = this.toy.cones, look = (b, r) => { const m = apart(this.s.d, b); if (m > r + 0.9 || m > d + r * 0.5 || m < 0.02) return; const side = this.s.to(b), clear = Math.asin(Math.min(1, (r + 0.03) / m)), off = Math.atan2(Math.sin(a - side), Math.cos(a - side)); if (Math.abs(off) < clear) a = side + (off < 0 ? -1 : 1) * (clear + 0.05); if (m < r) a = side + (off < 0 ? -1 : 1) * 1.75; }; for (const c of B) { look(c.d, c.Rb * 0.92 + 0.12 * this.size); look(c.basin, 0.37 + 0.13 * this.size); } if (!this.toy.cat.host) look(this.toy.top, 0.34); return Math.atan2(Math.sin(a), Math.cos(a)); }

  /** Somewhere not too near the others */
  #bed() { let best = null, bd = -1; for (let i = 0; i < 9; i++) { P2.d.copy(MIDDLE); P2.w.set(1, 0, 0); P2.turn(0); P2.turn(rnd(0, TAU)).go(this.small ? rnd(0.1, 0.6) : rnd(0.9, 3.5)); let m = 9; for (const c of this.toy.cones) m = Math.min(m, (apart(P2.d, c.basin) - 0.85) * 1.5, apart(P2.d, c.d) - c.Rb - 0.3); for (const o of this.flock.list) if (o !== this) m = Math.min(m, apart(P2.d, o.bed || o.s.d) - 0.35); m -= apart(P2.d, this.s.d) * 0.06; if (m > bd) { bd = m; best = P2.d.clone(); } } return (this.bed = best || this.home.clone()); }
  /** Falls over and lies about: on one side, on the other, or on its back with its feet in the air */
  *lazes() {
    const T = this.toy; if (this.small) { yield* this.pines(); return; } let way = (Math.random() * 3) | 0, t = 0; this.want.arms = 0; yield* this.waits(rnd(0.1, 0.8)); this.says(0.7, true); const lie = () => { this.want.roll = way === 0 ? 1.42 : way === 1 ? -1.42 : 0; this.want.pitch = way === 2 ? -1.45 : 0; this.quick = 5.5; }; lie(); yield* this.waits(0.38); this.#thud(); yield* this.waits(0.5); this.quick = 0; this.want.arms = way === 2 ? 0.55 : 0.2; this.want.lid = 0.5; let hic = rnd(2.5, 6), puff = rnd(1, 3), turn = rnd(14, 26), kick = rnd(2, 7);
    for (;;) {
      t += yield; if (t > 1.8) this.want.lid = 1; if ((kick -= this.dt) < 0) { kick = rnd(4, 10); this.want.kick = 1; } if (kick < 3.2) this.want.kick = 0; if ((hic -= this.dt) < 0) { hic = rnd(4.5, 9); if (this.heat > 0.3) yield* this.hiccup(); } if ((puff -= this.dt) < 0) { puff = rnd(2.2, 4); if (this.heat > 0.12) this.#smoke(0.4 + 0.3 * this.heat); } if ((turn -= this.dt) < 0) { turn = rnd(16, 30); way = (way + 1 + (Math.random() * 2 | 0)) % 3; lie(); yield* this.waits(0.9); this.quick = 0; }
      if (this.near < 1.1 && T.loud < 2 && !T.cat.host) { /* somebody is standing there: one eye, and it goes on sleeping */ this.want.lid = 0.45; yield* this.waits(1.2); this.want.lid = 1; yield* this.waits(3); }
    }
  }
  *hiccup() { this.want.mouth = 1; this.mouth = 1; this.want.lid = 0; this.hop(0.55); this.says(1.7); this.#smoke(0.5); for (let i = 0; i < 3; i++) this.#spark(); yield* this.waits(0.22); this.want.mouth = 0; yield* this.waits(0.9); this.want.lid = 1; }
  #mouth(out) { const s = this.size, r = this.roll, p = this.pitch, lies = smooth(0.45, 1.15, Math.max(Math.abs(r), -p)), z = Math.cos(p) * 0.13, y = (0.158 - 0.04 * lies) - Math.sin(p) * 0.13; this.s.ahead(z * s, 0, out); return out.multiplyScalar(R + this.high + y * s); }
  #smoke(k) { if (this.near > 30) return; this.#mouth(v); w.copy(this.s.d).multiplyScalar(0.22).addScaledVector(this.s.w, 0.10 * Math.cos(this.pitch)); this.toy.bits.add(v, w, rnd(1.1, 1.7), 0.10 * k * 1.6, 0); }
  #spark() { this.#mouth(v); w.copy(this.s.d).multiplyScalar(rnd(0.9, 1.6)).addScaledVector(this.s.w, rnd(-0.1, 0.6)); w.x += rnd(-0.3, 0.3); w.z += rnd(-0.3, 0.3); this.toy.bits.add(v, w, rnd(0.35, 0.6), 0.026, 2); }
  #thud() { if (this.near > 9) return; const A = this.toy.game.audio; A.from(this.toy.level.frame.here(this.at(0, v), new V()), () => A.tone({ f: 210, f1: 110, t: 0.06, g: 0.05 / (1 + this.near * 0.4), type: 'triangle' })); }

  /** One of the cones rumbles: it runs there, waits, drinks, and comes away with a warm belly */
  *drinksAt(c) {
    const k = c.slot(this); if (k < 0) return yield* this.lazes(); this.cone = c; const to = c.place(k, this.size, new V()).clone(); yield* this.waits(rnd(0, 0.5)); this.want.lid = 0; this.want.mouth = 0; if (Math.abs(this.roll) > 0.3 || this.pitch < -0.3) yield* this.stands(); this.hop(0.8); this.says(1.15); yield* this.waits(0.35, c.d); this.bed = null; this.want.arms = 1; yield* this.goes(to, RUN * (0.9 + 0.25 * this.own), 0.05, 14); this.want.arms = 0.25; let t = 0; while (c.t < 3.3 && (t += yield) < 14) { this.s.face(c.basin, this.dt * 6); if (Math.random() < this.dt * 0.9) this.hop(0.45); } yield* this.sipsAt(c); this.cone?.free(this); this.cone = null; yield* this.hiccup(); this.want.lid = 0.15; yield* this.goes(this.#bed(), WALK, 0.12, 14); yield* this.lazes();
  }
  /** Bent over the edge, and it gets warmer with every mouthful. Says whether there was enough */
  *sipsAt(c) {
    let t = 0, gulp = 0, got = 0; if (!c.wet) return false; this.sips = true; while (c.wet && got < 1) { t += yield; this.s.face(c.basin, this.dt * 6); this.want.pitch = 0.80; this.want.arms = 0.12; if (t < 0.35) continue; gulp += this.dt; const g = Math.sin(gulp * 9); this.want.mouth = 0.55 + 0.45 * g; this.want.pitch = 0.80 + 0.06 * g; got += this.dt / 3.2; this.heat = Math.max(this.heat, Math.min(1, got * 1.05)); this.belly = Math.max(this.belly, got); this.want.lid = 0.25; if ((this.lap = (this.lap || 0) - this.dt) < 0) { this.lap = 0.7; if (this.near < 12) { const A = this.toy.game.audio, q = 1 / (1 + this.near * 0.25); A.from(this.toy.level.frame.here(this.at(0.1, v), new V()), () => A.tone({ f: 300, f1: 560, t: 0.07, g: 0.045 * q, a: 0.01 })); } } }
    this.want.pitch = 0; this.want.mouth = 0; this.want.lid = 0; yield* this.waits(0.3); this.sips = false; return got > (this.small ? 0.06 : 0.3);
  }

  // ---- The little one ----
  /** In the middle, on its feet: it looks from one cone to the next and waits for its chance */
  *pines() { this.want.arms = 0; this.want.lid = 0.12; for (;;) { const c = this.toy.cones[(Math.random() * 5) | 0]; yield* this.waits(rnd(1.5, 3.5), c.d); if (Math.random() < 0.4) this.hop(0.4); if (apart(this.s.d, MIDDLE) > 1.3) yield* this.goes(this.#bed(), SLOW, 0.12, 30); } }
  /** It hurries as much as the others, with its arms up, but its legs are so short. Then it stands there and looks into the empty basin */
  *late(c) {
    const k = c.slot(this); this.cone = c; const to = c.place(Math.max(k, 0), this.size, new V()).clone(); this.want.lid = 0; this.hop(0.9); this.says(1.2); yield* this.waits(0.5, c.d); this.want.arms = 1; yield* this.goes(to, SLOW, 0.05, 34); this.want.arms = 0; yield* this.waits(0.4, c.basin); if (c.wet && (yield* this.sipsAt(c))) return yield* this.grows(); this.want.pitch = 0.42; yield* this.waits(1.3, c.basin); this.want.pitch = 0.12; this.want.lid = 0.45; this.says(0.9, true); yield* this.waits(0.3); this.says(0.7, true); this.#missed(); yield* this.waits(2.2); this.cone?.free(this); this.cone = null; this.want.pitch = 0; yield* this.goes(this.#bed(), SLOW, 0.12, 40); yield* this.pines();
  }
  /** The first time that she sees it: one line about it, and nothing more */
  #missed() { const T = this.toy, G = T.game; if (T.told || G.noted('vol_on') || this.near > 9 || G.state !== 'play') return; T.told = true; G.hud.hint('The little one was too slow again. Maybe you could carry it', 6); }
  lifted() { this.does(this.hangs()); this.stride = 0; this.roll = this.pitch = 0; }
  *hangs() { this.held = true; this.want.lid = 0; this.want.arms = 0.75; for (;;) { yield; this.stride = 0.55; this.phase += this.dt * 8; } }
  /** Back at home, while nobody is looking */
  returns() { this.held = false; this.s = new Spot(this.home); this.does(this.lazes()); }
  /** She has put it down: if there is a basin close by, it goes to its edge and waits there */
  put(d, way) { this.held = false; this.s.d.copy(d); this.s.w.copy(way); this.s.turn(0); this.up = 0.1; this.upV = 0; const c = this.toy.cones.slice().sort((a, b) => apart(a.basin, d) - apart(b.basin, d))[0]; this.does(apart(c.basin, d) < 2.1 ? this.ready(c) : this.pines()); this.hatV = 0.6; }
  *ready(c) {
    const k = c.slot(this); if (k < 0) return yield* this.pines(); this.cone = c; const to = c.place(k, this.size, new V()).clone(); this.want.arms = 0.6; yield* this.goes(to, 0.9, 0.05, 6); this.want.arms = 0.2; let t = 0; const soon = () => c.t > -16 && c.t < 11; while (!c.wet && (t += yield) < (soon() ? 30 : 5)) { this.s.face(c.basin, this.dt * 5); if (Math.random() < this.dt * 0.7) this.hop(0.5); }
    if (yield* this.sipsAt(c)) return yield* this.grows(); this.cone?.free(this); this.cone = null; this.says(0.8, true); yield* this.pines();
  }
  /** In time for once */
  *grows() { const T = this.toy; this.sips = true; this.cone?.free(this); this.cone = null; this.want.lid = 0; this.want.arms = 1; this.says(1.5); this.hop(1); const n = Math.min(3, T.n + 1); T.fed(this); this.full = SMALL[n]; let t = 0, hop = 0; while ((t += yield) < 1.9) if ((hop -= this.dt) < 0) { hop = 0.42; this.hop(0.9); } this.want.arms = 0.1; if (n >= 3) { this.small = false; yield* this.cheering(); return; } this.sips = false; yield* this.goes(this.#bed(), SLOW * 1.6, 0.12, 14); this.cool = 0.16; yield* this.pines(); }
  cheers() { if (this.run && this !== this.toy.little) this.does(this.cheering(rnd(0, 0.4))); }
  *cheering(wait = 0) { yield* this.waits(wait); this.want.lid = 0; if (Math.abs(this.roll) > 0.3 || this.pitch < -0.3) yield* this.stands(0.3); this.want.arms = 1; let t = 0, hop = 0; while ((t += yield) < 3.4) { this.s.face(this.toy.little === this ? this.toy.top : this.toy.little.s.d, this.dt * 5); if ((hop -= this.dt) < 0) { hop = rnd(0.34, 0.46); this.hop(rnd(0.8, 1.1)); if (Math.random() < 0.3) this.says(rnd(1, 1.6)); } } this.sips = false; this.want.arms = 0; yield* this.goes(this.#bed(), WALK, 0.12, 14); yield* this.lazes(); }

  update(dt) {
    this.dt = dt; this.t += dt; const T = this.toy, W = this.want; this.near = this.held ? 0 : apart(this.s.d, T.top); if (this.run.next(dt).done) this.does(this.lazes()); const q = this.quick || 7, to = (k, r) => { this[k] = damp(this[k], W[k] || 0, r, dt); }; to('roll', q); to('pitch', q); to('mouth', 16); to('arms', 8); to('kick', 6); this.blink -= dt; if (this.blink < -0.13) this.blink = rnd(1.8, 5); this.lid = damp(this.lid, this.blink < 0 && !(W.lid > 0.8) ? 1 : W.lid || 0, this.blink < 0 ? 40 : 9, dt);
    if (!this.sips) { this.heat = Math.max(0.03, this.heat - dt * (this.cool || 0.020)); this.belly = damp(this.belly, this.heat * 0.9, 0.5, dt); } if (this.heat < 0.06) this.cool = 0; this.size = damp(this.size, this.full, 2.2, dt); this.high = this.held ? 0 : T.high(this.s.d); if (this.held) return;
    if (this.v > 0.01) { this.s.go(this.v * dt); this.phase += (this.v * dt * 25) / this.size * (this.small ? 1.5 : 1) / (1 + this.v * 0.35); } this.stride = damp(this.stride, this.v > 0.02 ? clamp(0.45 + this.v * 0.9, 0, 1.15) : 0, 12, dt); this.upV -= 7.5 * dt; this.up = Math.max(0, this.up + this.upV * dt); if (!this.up) this.upV = 0; this.hatV -= 9 * dt; this.hat += this.hatV * dt; if (this.hat < 0) { this.hat = 0; this.hatV = this.hatV < -0.5 ? -this.hatV * 0.3 : 0; } const lying = Math.abs(this.roll) > 0.6 || this.pitch < -0.6, breath = Math.sin(this.t * 1.9 + this.own * 9) * (W.lid > 0.8 ? 0.16 : 0.05); this.puffed = this.belly + breath; this.lying = lying;
  }
  /** What the graphics card has to know */
  write(g, i) { const D = g.do.array, O = g.mo.array, E = g.ex.array, o = i * 4; D[o] = this.phase; D[o + 1] = this.stride; D[o + 2] = this.roll; D[o + 3] = this.pitch; O[o] = this.own; O[o + 1] = this.heat; O[o + 2] = clamp(this.lid, 0, 1); O[o + 3] = clamp(this.mouth, 0, 1); E[o] = clamp(this.arms, 0, 1); E[o + 1] = this.puffed || 0; E[o + 2] = this.kick * (1 + this.t % 90); E[o + 3] = Math.max(0, this.hat) * 9; for (const a of [g.do, g.mo, g.ex]) a.needsUpdate = true; }
}

export class Pips {
  constructor(toy) { this.toy = toy; const mat = skin(), make = (n) => { const g = shape(n), m = many(g, mat, n); m.customDepthMaterial = this.dark ||= shadow(); m.castShadow = true; return m; }; this.mesh = make(N); this.one = make(1); this.one.setMatrixAt(0, M.identity()); this.list = []; for (let i = 0; i < N; i++) this.list.push(new Pip(this, i)); }
  /** One of the cones has begun to rumble: who is thirsty? */
  calls(c) { const L = this.list, free = (a) => !a.held && !a.cone && !a.sips; L.slice(1).filter((a) => free(a) && a.heat < 0.36).sort((a, b) => a.heat - b.heat).slice(0, 4).forEach((a) => a.does(a.drinksAt(c))); const a = L[0]; if (!free(a)) return; if (a.small) a.does(a.late(c)); else if (a.heat < 0.36) a.does(a.drinksAt(c)); }
  update(dt) {
    const T = this.toy, L = T.level, p = T.cat; T.loud = p.speed; for (const a of this.list) a.update(dt);
    for (const a of this.list) { if (a.held) continue; for (const b of this.list) { if (b === a || b.held) continue; const r = 0.13 * (a.size + b.size), m = apart(a.s.d, b.s.d); if (m < r && m > 1e-3 && !a.sips && !a.lying) this.#off(a, b.s.d, (r - m) * 0.5); } if (!p.host && a.near < 0.42 && p.pos.y < L.heightAt(p.pos.x, p.pos.z) + 0.5) { const r = 0.20 + 0.13 * a.size; if (a.near < r) { if (a.lying || a.sips) { const q = L.frame.here(a.at(0, v), v), x = p.pos.x - q.x, z = p.pos.z - q.z, l = Math.hypot(x, z) || 1; p.pos.x += (x / l) * (r - l) * 0.8; p.pos.z += (z / l) * (r - l) * 0.8; } else this.#off(a, T.top, r - a.near); } } }
    const g = this.mesh.geometry; for (const a of this.list) { a.write(g, a.i); this.mesh.setMatrixAt(a.i, a.held ? M.makeScale(0, 0, 0) : a.s.matrix(M, { size: a.size, slope: false, high: a.high, up: a.up })); } this.mesh.instanceMatrix.needsUpdate = true; this.mesh.castShadow = this.one.castShadow = !L.things.low; if (T.held) this.list[0].write(this.one.geometry, 0);
  }
  /** Moves one of them a little away from a place */
  #off(a, b, m) { const s = P2; s.d.copy(a.s.d); s.w.copy(a.s.w); s.turn(s.to(b) + Math.PI); s.go(m); a.s.d.copy(s.d); a.s.turn(0); }
}
