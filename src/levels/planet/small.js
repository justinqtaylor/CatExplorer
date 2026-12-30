import * as THREE from 'three';
import { clamp } from '../../core/util.js';
import { instantiate } from '../../world/creature.js';
import { Frame, heightTo } from './ball.js';
import { RoundPhysics } from './physics.js';
import { boned, grain, shells } from './coat.js';
import { fetchShapes } from './shapes.js';

// What all the smaller animals share: how their skin and hair look, a body with bones that stands on the ball, legs that reach the ground, and a life that is written down as one thing after another.
// The shapes come from tools/planet/small.py. tone: the color (its root, because dark colors need the finer steps) and how open a spot is. uv: how long the hair is there in centimeters, and how thin the part is (1 is an eye). lay: which way the hair lies.

const V = THREE.Vector3, Q = THREE.Quaternion, X = new V(1, 0, 0);
const HEAD = `varying vec3 vRest, vFl; varying vec4 vTone; varying vec2 vUse; uniform highp sampler3D uGrain; uniform vec4 uEyeAt; uniform float uShut, uSeed, uFine, uBars; float hairy, eyed; vec3 through; float cn(vec3 p){ vec3 i = floor(p), f = p - i; return textureLod(uGrain, (i + f*f*(3.-2.*f) + .5)/32., 0.).r; }`;
// Thin pale bars across the flanks of the tall ones, no two alike: too fine for the corners to carry
const BARS = `vec3 barred(vec3 c){ vec3 r = vRest; float h = cn(r*24. + uSeed) - .5, q = (r.z + .05*sin(r.y*4.5 + r.z*3. + uSeed) + h*.024)/.195 + uSeed, g = floor(q), k = abs(q - g - .5), t = 2.40 + .08*sin(g*3.7), b = 1.72 + .12*sin(g*5.1 + 1.), y = r.y + h*.10, in_ = smoothstep(t, t - .34, y)*smoothstep(b, b + .30, y), on = smoothstep(.62, .44, r.z)*smoothstep(-1.17, -1.04, r.z)*smoothstep(.05, .13, abs(r.x))*smoothstep(0., .25, in_), w = (.085 + .035*sin(g*2.4))*(.35 + .65*in_); c *= 1. - .36*on*smoothstep(w + .15, w + .03, k); return mix(c, vec3(.62,.54,.42), on*smoothstep(w + .02, w - .03, k)*.92); }`;
const COLOR = `{ hairy = smoothstep(.0, .35, vUse.x); eyed = step(.93, vUse.y); vec3 c = vTone.rgb*vTone.rgb; if (uBars > .5 && vUse.y < .1) c = barred(c); vec3 l = vFl/max(length(vFl), 1e-5), s = vRest + uSeed; s -= l*dot(s, l)*.86; float a = cn(s*330.*uFine)*.55 + cn(s*120.*uFine)*.45, b = cn(vRest*11.*uFine + uSeed*3.), far = smoothstep(.0008, .0045, max(length(dFdx(vRest)), length(dFdy(vRest)))); c *= mix(1., mix(mix(.62, 1.42, a), 1., far), hairy)*mix(.84, 1.16, b); c *= mix(1., .86 + .28*cn(vRest*420.*uFine), (1. - hairy)*(1. - eyed));
  if (eyed > .5) { float y = (vRest.y - uEyeAt.y)/uEyeAt.w; if (y > mix(.86, -1.2, uShut)) { c = vec3(.150,.098,.078); eyed = 0.; } } diffuseColor.rgb = max(c, vec3(.003)); through = c*vUse.y*(1. - eyed)*1.5; }`;
const AO = 'reflectedLight.indirectDiffuse *= pow(vec3(clamp(vTone.a, .05, 1.)), vec3(1.) - .3*diffuseColor.rgb); reflectedLight.indirectSpecular *= vTone.a*vTone.a*.5; reflectedLight.directDiffuse *= mix(.80, 1., vTone.a);';
const EDGE = '{ vec3 vv = normalize(vViewPosition); float lean = 1. - max(dot(normal, vv), 0.); gl_FragColor.rgb *= 1. + hairy*.55*pow(lean, 3.); if (eyed > .5) { vec3 up = normalize(vUpV), r = reflect(-vv, normal), side = normalize(cross(up, vv) + 1e-4); float day = dayAt(lE); gl_FragColor.rgb += (day*vec3(1.4,1.3,1.2) + .20)*(smoothstep(.955, .975, dot(r, normalize(up*.62 + vv*1.1 + side*.4))) + .05*pow(max(dot(r, up), 0.), 2.)); } }\n';
// Hairs one by one, in layers, as on the large animals (coat.js)
const LIFT = 'vShell = shell; vRN = normal; { float l = uv.x*.01; vHair = lay.xyz*l; transformed += (normal*l*.50 + vHair*.55*shell)*shell; }', STRANDS = `varying vec3 vHair, vRN; varying float vShell; vec3 h33(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); } const mat3 TURN = mat3(.6124,.5000,-.6124, -.0474,.7980,.6008, .7891,-.3389,.5123); vec3 hr;`;
const CUT = `{ float len = length(vHair); if (len < .0010 || vUse.y > .5) discard; float cs = .0027/uFine; vec3 q = TURN*(vRest - vHair*vShell*(.6 + .1*vShell))/cs, c = floor(q), N = normalize(vRN), ld = vHair/len; hr = h33(c); float hw = max(length(dFdx(vRest)), length(dFdy(vRest)))/cs; vec3 o = (q - c - .5 - (hr - .5)*.5)*TURN; o -= N*dot(o, N); o -= ld*dot(o, ld)*.86; float top = .55 + .45*hr.x, w = clamp(hw*.26, .06, .34), rad = mix(1.04, .42, smoothstep(.12, 1., vShell/top)), a = smoothstep(rad + w, rad - w, length(o))*(1. - smoothstep(top - .06, top + .02, vShell)); a = mix(a, step(.12 + .76*fract(hr.y*7. + hr.z*3. + vShell*9.7), a), smoothstep(.25, .75, hw)); if (a < .07) discard; diffuseColor.a = a; diffuseColor.rgb *= mix(.62, 1.16, smoothstep(0., .7, vShell))*(1. + (hr.y - .5)*.4); }`;

/** The bodies of all of them, fetched once. */
let bodies = null; export const smallOnes = () => (bodies ||= fetchShapes('planet_small.bin').then((o) => o.shapes));

/** What one animal wears. `eye`: where its eye is, to close it. */
function wear(eye, seed, fine, bars) {
  const U = { uGrain: { value: grain() }, uEyeAt: { value: new THREE.Vector4(...eye) }, uShut: { value: 0 }, uSeed: { value: seed }, uFine: { value: fine }, uBars: { value: bars ? 1 : 0 } }, vertHead = 'attribute vec4 tone, lay; varying vec3 vRest, vFl; varying vec4 vTone; varying vec2 vUse;', vert = 'vRest = position; vFl = lay.xyz; vTone = tone; vUse = uv;';
  const make = (hair) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: hair ? THREE.FrontSide : THREE.DoubleSide }); if (hair) m.alphaToCoverage = true; return boned(m, 'small' + (hair ? 'hair' : ''), { uniforms: U, vertHead: vertHead + (hair ? 'attribute float shell; varying float vShell; varying vec3 vHair, vRN;' : ''), vert: vert + (hair ? LIFT : ''), head: HEAD + BARS + (hair ? STRANDS : ''), color: COLOR + (hair ? CUT : ''), rough: 'roughnessFactor = mix(mix(.52, .92, hairy), .07, eyed);', ao: AO, thin: 'through', after: EDGE }); };
  return { skin: make(false), hair: make(true), U };
}

/** Only the triangles that have hair on them. */
function hairy(g) { const I = g.index.array, U = g.attributes.uv, out = [], o = new THREE.BufferGeometry(), on = (i) => U.getX(i) > 0.12 && U.getY(i) < 0.5; for (let i = 0; i < I.length; i += 3) if (on(I[i]) || on(I[i + 1]) || on(I[i + 2])) out.push(I[i], I[i + 1], I[i + 2]); for (const n in g.attributes) o.setAttribute(n, g.attributes[n]); o.setIndex(new THREE.BufferAttribute(new Uint16Array(out), 1)); o.boundingSphere = g.boundingSphere; return o; }

/** Its own flat world: only the ball itself, without the things on it, and never deeper than `wade`. */
const ground = (f, wade) => new RoundPhysics(f, { near: () => null, shut: [] }, (x, y, z) => Math.max(-wade, heightTo(x, y, z)));

export class Small {
  /** `shape`: one of planet_small.bin. `into`: the group it stands in, in the coordinates of the ball. `grain`: how many times finer its hair is than that of the large ones. `bars`: it has pale bars on its flanks. */
  constructor(shape, into, { size = 1, fine = false, seed = 0, wade = 0.5, grain = 1, layers = 5, bars = false } = {}) {
    const [near, far] = shape.levels, S = (this.wear = wear([...shape.eye.slice(0, 3), shape.eye[3]], seed, grain, bars)); this.size = size; for (const g of [near, far]) if (!g.boundingSphere) g.computeBoundingSphere(); const bones = Object.fromEntries(Object.entries(shape.bones).map(([k, [parent, pos]]) => [k, parent ? { parent, pos } : { pos }]));
    this.f = new Frame(); this.pos = new V(); this.yaw = this.v = this.bend = 0; this.ground = ground(this.f, wade); this.group = new THREE.Group(); this.hull = new THREE.Group(); this.group.add(this.hull); this.hull.scale.setScalar(size); into.add(this.group); const { mesh, bones: B, skeleton } = instantiate({ geo: near, bones }, S.skin); this.near = mesh; this.hull.add(mesh); const rig = new THREE.Group(); rig.add(skeleton.bones[0]); this.hull.add(rig); /* so that both bodies have them */ this.B = B; this.rest = Object.fromEntries(Object.entries(bones).map(([k, b]) => [k, new V(...b.pos)]));
    const twin = (g, m) => { const s = new THREE.SkinnedMesh(g, m); s.bind(skeleton, mesh.bindMatrix); s.castShadow = s.receiveShadow = true; s.boundingSphere = mesh.boundingSphere; this.hull.add(s); return s; }; this.far = twin(far, S.skin); if (fine) { this.hair = twin((shape.shells ||= shells(hairy(near), layers)), S.hair); this.hair.castShadow = false; } this.wink = 1 + Math.random() * 5; this.shut = 0; this.t = Math.random() * 50; this.d = new V(); this.tip = new V(...shape.tip);
  }
  /** Puts it down somewhere on the ball. */
  put(d, yaw = 0) { this.f.put(this.d.copy(d).normalize()); this.pos.set(0, this.ground.heightAt(0, 0), 0); this.yaw = yaw; this.v = 0; return this; }
  /** Goes on for one moment with `v` and `bend`. */
  roll(dt) { this.yaw += this.bend * dt; this.pos.x += Math.sin(this.yaw) * this.v * dt; this.pos.z += Math.cos(this.yaw) * this.v * dt; this.f.roll(this.pos); this.f.ball(this.pos.x, 0, this.pos.z, this.d).normalize(); }
  /** Where a place on the ball is for this one, and the other way around. */
  here(b, out) { return this.f.here(b, out); }
  /** Which of its bodies is drawn: `d` meters from the eye. */
  detail(d, low) { const near = d < (low ? 3 : 11); this.near.visible = near; this.far.visible = !near; this.near.castShadow = this.far.castShadow = !low; if (this.hair) this.hair.visible = near && !low && d < 5.5; }
  lay() { this.f.ball(0, 0, 0, this.group.position); this.group.quaternion.copy(this.f.q).invert(); }
  blink(dt, calm = 0) { if ((this.wink -= dt) < 0) this.wink = 2 + Math.random() * 5; const c = this.wink; this.shut = Math.max(c < 0.18 ? Math.sin((c / 0.18) * Math.PI) : 0, calm * 0.55); this.wear.U.uShut.value = this.shut; }
}

const d1 = new V(), d2 = new V(), pole = new V(), mid = new V(), qa = new Q(), qb = new Q(), qc = new Q();
/** A leg of two parts from `hip` to `foot`, both in the coordinates of the body: turns the bones so that it reaches, and bends toward `back`. `par`: how the bone it hangs on is turned. `lie`: how the foot lies. */
export function leg(L, par, hip, foot, lie, back) {
  const { a, b, up, low } = L; d1.subVectors(foot, hip); let d = d1.length(); d1.divideScalar(d || 1); d = clamp(d, Math.abs(a - b) + 0.01, (a + b) * 0.999); const w = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - w * w)); pole.copy(back).addScaledVector(d1, -back.dot(d1)).normalize(); mid.copy(hip).addScaledVector(d1, w).addScaledVector(pole, h);
  d2.subVectors(mid, hip).normalize(); qa.setFromUnitVectors(up, d2); L.B[0].quaternion.copy(qc.copy(par).invert()).multiply(qa); d2.copy(hip).addScaledVector(d1, d).sub(mid).normalize(); qb.setFromUnitVectors(low, d2); L.B[1].quaternion.copy(qa.invert()).multiply(qb); L.B[2].quaternion.copy(qb.invert()).multiply(lie);
}
/** The leg `n` (bl or br) of an animal, ready for `leg`. */
export const legOf = (S, n) => { const names = [n, n + '1', n + '2'], P = names.map((k) => S.rest[k]), up = P[1].clone().sub(P[0]), low = P[2].clone().sub(P[1]); return { B: names.map((k) => S.B[k]), hip: P[0], foot: P[2], a: up.length(), b: low.length(), up: up.normalize(), low: low.normalize(), at: new V(), from: new V(), here: new V(), down: false, yaw: 0, fromYaw: 0, tip: 0, lift: 0 }; };

/** A neck of three parts and a head that reach for a point: gives back how far each has to be turned forward. Everything in the plane of the neck, [ahead, up], from its root. */
export class Neck {
  constructor(joints, tip) { this.J = joints; this.n = joints.length; this.len = joints.slice(1).map((j, i) => Math.hypot(j[0] - joints[i][0], j[1] - joints[i][1])); const e = joints[this.n - 1]; this.head = Math.hypot(tip[0] - e[0], tip[1] - e[1]); this.rest = [...joints.slice(1).map((j, i) => Math.atan2(j[0] - joints[i][0], j[1] - joints[i][1])), Math.atan2(tip[0] - e[0], tip[1] - e[1])]; this.out = new Float64Array(this.n); this.P = joints.map((j) => [...j]); }
  /** `goal`: where the tip of the bill should be, `way`: how it points there, as an angle from straight up. */
  reach(goal, way) {
    const P = this.P, n = this.n, L = this.len, g = [goal[0] - Math.sin(way) * this.head, goal[1] - Math.cos(way) * this.head], r = this.J[0], span = Math.hypot(g[0] - r[0], g[1] - r[1]); P[0][0] = r[0]; P[0][1] = r[1]; /* it begins as a bow over the front, always the same, so that nothing can jump */ const ux = (g[0] - r[0]) / span, uy = (g[1] - r[1]) / span; for (let i = 1; i < n; i++) { const k = i / (n - 1), b = Math.sin(k * Math.PI * 0.9) * 0.16; P[i][0] = r[0] + (g[0] - r[0]) * k - uy * b; P[i][1] = r[1] + (g[1] - r[1]) * k + ux * b; }
    for (let k = 0; k < 7; k++) { P[n - 1][0] = g[0]; P[n - 1][1] = g[1]; for (let i = n - 2; i >= 0; i--) pull(P[i + 1], P[i], L[i]); P[0][0] = r[0]; P[0][1] = r[1]; for (let i = 1; i < n; i++) pull(P[i - 1], P[i], L[i - 1]); }
    let last = 0; for (let i = 0; i < n; i++) { const a = i < n - 1 ? Math.atan2(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) : way, t = turn(a - this.rest[i]); this.out[i] = t - last; last = t; } return this.out;
  }
}
const pull = (a, b, l) => { const x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y) || 1; b[0] = a[0] + (x / d) * l; b[1] = a[1] + (y / d) * l; }, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
