// The old rooms under the hut with the honey: the trapdoor, the way down, and how it is drawn and lit. What there is to find in them is in secrets.js, where everything stands in plan.js, and the stones and their light are made beforehand by tools/market/tomb.mjs.
// Nothing of it is fetched before she comes near the hut, nothing is drawn as long as the trapdoor is shut, and while she is below, the square is not drawn.
import * as THREE from 'three';
import { Follower } from '../../../entities/follower.js';
import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { LIGHT, brightAt } from '../light.js';
import { LOOK, stuff } from '../matter.js';
import { PLANKS } from './finds.js';
import { CELL, CX, FLAMES, HATCH, HUT, NICHES, ROOMS, RISE, RUN, S0, S1, SLAB, SOFT, STEPS, STONE, WARM, WICKS, YA, YP } from './plan.js';
import { secrets } from './secrets.js';
import { pixels } from '../../../photo/pixels.js';
import { GLSL_LAMP, knows } from '../../../world/lamp.js';
import { Spelled } from '../../spells.js';

const V = THREE.Vector3, tmp = new V(), tm2 = new V(), PI = Math.PI, BASE = import.meta.env.BASE_URL + 'photo/market/', FACE = new THREE.Frustum(), M4 = new THREE.Matrix4(), BALL = new THREE.Sphere(new V(), 0.75);
/** What can be seen while the square is hidden: the camera looks at this layer only */
const LOW = 7;

/** Cuts the trapdoor out of the boards of the hut, along with whatever lies below them, and gives back the piece: the same boards in the same light, so that the lid cannot be told from the floor as long as it is shut */
function cut(level, T) {
  const lid = []; let mat = null; for (const [name, list] of [['near', level.mesh.near], ['ground', level.mesh.ground]]) for (const o of list) {
    const g = o.geometry, P = g.attributes.position, I = g.index.array, names = Object.keys(g.attributes), q = new V(), at = (i) => { q.set(P.getX(i), P.getY(i), P.getZ(i)).multiply(o.scale).add(o.position); return T.inn(q, new V()); }, keep = [], extra = [], base = P.count; let hit = false; if (T.inn(q.copy(o.position).addScaledVector(o.scale, 0.5), new V()).setY(0).length() > Math.hypot(o.scale.x, o.scale.z) / 2 + 2) continue;
    const row = (i) => names.map((n) => { const a = g.attributes[n], r = []; for (let c = 0; c < a.itemSize; c++) r.push(a.array[i * a.itemSize + c]); return r; }), mix = (a, b, k) => ({ p: a.p.clone().lerp(b.p, k), r: a.r.map((r, i) => r.map((v, c) => lerp(v, b.r[i][c], k))) }), part = (poly, axis, v, s) => { const out = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], da = (a.p[axis] - v) * s, db = (b.p[axis] - v) * s; if (da >= 0) out.push(a); if (da * db < 0) out.push(mix(a, b, da / (da - db))); }); return out; };
    for (let t = 0; t < I.length; t += 3) {
      const a = at(I[t]), b = at(I[t + 1]), c = at(I[t + 2]), x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z), top = Math.max(a.y, b.y, c.y), low = Math.min(a.y, b.y, c.y); if (x1 < HATCH.x0 + 1e-3 || x0 > HATCH.x1 - 1e-3 || z1 < HATCH.z0 + 1e-3 || z0 > HATCH.z1 - 1e-3 || top > 0.1 || low < -0.05 || top - low > 0.02) { keep.push(I[t], I[t + 1], I[t + 2]); continue; }
      hit = true; if (name === 'ground') continue; // nobody can see the paving below the boards
      let rest = [0, 1, 2].map((k) => ({ p: [a, b, c][k], r: row(I[t + k]) })); const out = []; for (const [axis, v, s] of [['x', HATCH.x0, 1], ['x', HATCH.x1, -1], ['z', HATCH.z0, 1], ['z', HATCH.z1, -1]]) { if (rest.length < 3) break; out.push(part(rest, axis, v, -s)); rest = part(rest, axis, v, s); }
      for (const poly of out) for (let i = 1; i + 1 < poly.length; i++) { for (const v of [poly[0], poly[i], poly[i + 1]]) { keep.push(base + extra.length); extra.push(v.r); } } if (top > 0.05) { mat = o.material; for (let i = 1; i + 1 < rest.length; i++) lid.push(rest[0], rest[i], rest[i + 1]); lid.names = names; lid.src = g; }
    }
    if (!hit) continue; const n = new THREE.BufferGeometry(); names.forEach((k, i) => { const a = g.attributes[k], arr = new a.array.constructor(a.array.length + extra.length * a.itemSize); arr.set(a.array); extra.forEach((r, j) => { for (let c = 0; c < a.itemSize; c++) arr[a.array.length + j * a.itemSize + c] = Math.round(r[i][c]); }); n.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize, a.normalized)); }); n.setIndex(new THREE.BufferAttribute(base + extra.length > 65535 ? Uint32Array.from(keep) : new I.constructor(keep), 1)); n.boundingBox = g.boundingBox; n.boundingSphere = g.boundingSphere;
    level.scene.traverse((k) => { if (k.isMesh && k.geometry === g) k.geometry = n; }); g.dispose(); // the camera has its own copy of the walls
  }
  if (!lid.length) return null; const g = new THREE.BufferGeometry(), S = lid.src; lid.names.forEach((k, i) => { const a = S.attributes[k]; if (k === 'position') { g.setAttribute(k, new THREE.BufferAttribute(Float32Array.from(lid.flatMap((v) => [v.p.x - HATCH.x1, v.p.y - PLANKS, v.p.z])), 3)); return; } const arr = new a.array.constructor(lid.length * a.itemSize); lid.forEach((v, j) => { for (let c = 0; c < a.itemSize; c++) arr[j * a.itemSize + c] = Math.round(v.r[i][c]); }); g.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize, a.normalized)); }); const m = new THREE.Mesh(g, mat); m.renderOrder = -3; return m;
}

const GLSL = /* glsl */`precision highp sampler2DArray; uniform sampler2DArray uTc, uTn, uUc, uUn; uniform vec3 uMean[29], uUm[3], uWarm, uDay; uniform vec4 uFire[4], uFl, uBody[12]; uniform int uBodies; uniform float uLk, uSoft; varying vec3 vP, vN, vTint; varying vec4 vVis, vLit; varying vec2 vU; flat varying int vK;
mat3 frameOf(vec3 N, vec3 p, vec2 u){ vec3 a = dFdx(p), b = dFdy(p); vec2 c = dFdx(u), d = dFdy(u); vec3 x = cross(b, N), y = cross(N, a), T = x*c.x + y*d.x, B = x*c.y + y*d.y; float k = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20)); return mat3(T*k, B*k, N); }
float hash(vec2 p){ vec3 q = fract(p.xyx*vec3(.1031, .1030, .0973)); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
#ifdef LAMP
${GLSL_LAMP}
uniform sampler2D uPic; uniform mat4 uPicM[4]; uniform vec4 uPicS[4]; uniform float uPicOn;
// Plaster that has stayed on the wall, and what is painted on it: hardly to be seen, except close to the orb. uPicM: from the world to the field. uPicS: how wide and how high it is, and how much of the dust is off. See painting.js
void painted(vec3 p, vec3 N, float lit, inout vec3 al, inout vec3 n, inout float hole){
  vec3 dx = dFdx(p), dy = dFdy(p); for (int i = 0; i < 4; i++) {
    vec3 q = (uPicM[i]*vec4(p, 1.)).xyz; vec4 s = uPicS[i]; vec2 e = min(q.xy, s.xy - q.xy) + .06; float d = min(e.x, e.y), f = float(i)*8.3 + 2.; if (d < 0. || abs(q.z) > .08) continue;
    float a = noise(q.xy*7. + f), b = noise(q.xy*27. + f), c = noise(q.xy*110.), m = smoothstep(.0, .008, d - .075*a - .022*b)*smoothstep(.16, .20, noise(q.xy*5.3 + f + 40.)*.8 + b*.2);
    float f1 = 9., f2 = 9.; { vec2 w = q.xy*4.6 + f + .35*vec2(a, b), g = floor(w); for (int j = 0; j < 9; j++) { vec2 o = g + vec2(float(j % 3), float(j/3)) - 1.; vec2 r = o + vec2(hash(o), hash(o + 17.3)) - w; float l = dot(r, r); if (l < f1) { f2 = f1; f1 = l; } else f2 = min(f2, l); } }
    float crack = (1. - smoothstep(.004, .022, sqrt(f2) - sqrt(f1) + .02*(c - .5)))*smoothstep(.42, .60, noise(q.xy*3.1 + f + 5.)), gone = smoothstep(.60, .72, noise(q.xy*15. + f + 70.)*.6 + b*.25 + c*.15), off = smoothstep(-.05, .06, s.z*1.35 - .1 - q.x/s.x - .16*(a - .5));
    vec4 t = textureGrad(uPic, (vec2(float(i % 2), float(1 - i/2)) + q.xy/s.xy)*.5, (mat3(uPicM[i])*dx).xy/s.xy*.5, (mat3(uPicM[i])*dy).xy/s.xy*.5); if (any(lessThan(q.xy, vec2(0.))) || any(greaterThan(q.xy, s.xy))) t = vec4(0.);
    float see = mix(lit*.34, mix(.42, .96, lit), off)*(1. - .85*gone); vec3 w = vec3(.40, .355, .28)*(.80 + .26*a + .14*c)*mix(.66, 1., off); vec3 k = mix(w, w*(1. - min(t.a*1.2, 1.)) + t.rgb*(.42 + .36*c), see)*(1. - .5*crack)*(1. - .5*lit); /* so close to the light it would all be white */
    al = mix(al, k, m*uPicOn); n = normalize(mix(n, normalize(N + .12*(vec3(a, b, c) - .5)), .8*m*uPicOn)); hole = mix(hole, .96, m*uPicOn); }
}
#endif
void main(){
  vec3 v = cameraPosition - vP; float dist = length(v); v /= dist; vec3 N = normalize(vN); vec2 gx = dFdx(vU), gy = dFdy(vU); mat3 T = frameOf(N, vP, vU); bool mine = vK >= 100; int k = mine ? vK - 100 : vK; vec4 c, r; vec3 mean; if (mine) { c = textureGrad(uUc, vec3(vU, float(k)), gx, gy); r = textureGrad(uUn, vec3(vU, float(k)), gx, gy); mean = uUm[k]; } else { c = textureGrad(uTc, vec3(vU, float(k)), gx, gy); r = textureGrad(uTn, vec3(vU, float(k)), gx, gy); mean = uMean[k]; }
  // Some places have been damp for longer than others
  vec2 p = abs(N.y) > .6 ? vP.xz : vec2(abs(N.x) > abs(N.z) ? vP.z : vP.x, vP.y); float big = noise(p*1.15 + 3.), mid = noise(p*4.3), damp = mine ? smoothstep(.52, .82, big*.75 + mid*.25) : 0.; vec3 al = vTint*(mine && k == 2 ? mix(vec3(1.), c.rgb/mean, .55) : c.rgb/mean)*(.84 + .22*big + .14*mid)*(1. - .34*damp);
  bool lime = mine && k == 2; if (lime) al = mix(al, vTint*dot(al/vTint, vec3(.33)), .55); float bump = lime ? 1.1 : mine ? 1.8 : 1.25, hole = lime ? mix(.74, 1., smoothstep(.0, .55, r.b)) : mine ? mix(.5, 1., smoothstep(.02, .5, r.b)) : mix(.75, 1., r.b); vec3 n = normalize(T*vec3((r.rg - .50196)*bump, .8));
  #ifdef LAMP
    if (uPicOn > 0. && vK == 100) painted(vP, N, smoothstep(1.0, 1.7, lampTo(uLamp.xyz - vP)), al, n, hole);
  #endif
  vec3 L = vec3(0.), S = vec3(0.), way = vec3(0., 1., 0.); float most = 0., all = 1e-4, gloss = mine ? .10 + .5*damp : .10;
  for (int i = 0; i < 4; i++) { vec3 d = uFire[i].xyz - vP; float d2 = dot(d, d); if (vVis[i] < .004) continue; vec3 w = d*inversesqrt(d2); float e = uFire[i].w*vVis[i]*uFl[i]/(d2 + uSoft), g = dot(N, w), a = e*clamp(dot(n, w), 0., 1.)*smoothstep(-.12, .12, g); L += a; vec3 h = normalize(w + v); S += e*gloss*pow(max(dot(n, h), 0.), 22.)*smoothstep(0., .2, g)*(.35 + .65*pow(1. - max(dot(v, h), 0.), 4.)); float q = e*max(g, 0.); all += q; if (q > most) { most = q; way = w; } }
  // Beside a cat it is darker, and she throws a soft shadow away from the strongest flame
  float round_ = 1., shade = 1.; for (int i = 0; i < 12; i++) { if (i >= uBodies) break; vec3 b = uBody[i].xyz - vP; float q = uBody[i].w, d2 = dot(b, b); if (d2 > q*q*160.) continue; float d = sqrt(d2), s = min(q/max(d, q*.5), 1.); vec3 w = b/max(d, 1e-4); round_ *= 1. - clamp(dot(N, w)*.85 + .15, 0., 1.)*s*s*.85; float t = acos(clamp(dot(w, way), -1., 1.)), h = asin(s); shade *= 1. - smoothstep(h + .30, h - .22, t)*min(1., s*3.2)*.9; }
  L *= mix(1., shade, most/all); S *= mix(1., shade, most/all); float mean4 = dot(uFl, vec4(.25)); vec3 E = L*uWarm + vLit.rgb*vLit.rgb*uLk*mean4*(.8 + .2*dot(n, N)) + vLit.a*vLit.a*uDay*clamp(.35 + .65*dot(n, N) + .35*(n.y - N.y), 0., 1.3);
  #ifdef LAMP
    E += lampAt(vP, n); // the orb, see entities/orb.js
  #endif
  gl_FragColor = vec4(al*E*round_*hole + S*uWarm*round_*hole, 1.); }`;
const VERT = /* glsl */`attribute vec4 tint, vis, lit; varying vec3 vP, vN, vTint; varying vec4 vVis, vLit; varying vec2 vU; flat varying int vK; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix)*normal; vTint = tint.rgb*tint.rgb; vK = int(tint.w*255. + .5); vVis = vis; vLit = lit; vU = uv; gl_Position = projectionMatrix*viewMatrix*w; }`;
/** Small flames of oil, and the air that glows round them. at: the wick; w: 0 for the flame, 1 for the glow */
function flames(list) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap((p, i) => [p.x, p.y, p.z, i, p.x, p.y, p.z, i + 10])), 4)); g.instanceCount = list.length * 2;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uFl: { value: new THREE.Vector4(1, 1, 1, 1) }, uTime: LOOK.uTime }, vertexShader: /* glsl */`attribute vec4 at; varying vec3 vQ; varying float vF; uniform vec4 uFl; uniform float uTime; void main(){ bool halo = at.w > 9.; int i = int(at.w + .5) - (halo ? 10 : 0); float f = uFl[i], t = uTime + at.x*7.; vF = f; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = halo ? vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) : vec3(0., 1., 0.); vec2 s = halo ? vec2(.27)*(.9 + .1*f) : vec2(.011, .0235*(.55 + .5*f)); float sway = halo ? 0. : (sin(t*7.3)*.6 + sin(t*12.1 + 1.)*.4)*.0016*(position.y + 1.)*(1. + 9.*max(0., 1. - f)); vec3 p = at.xyz + r*(position.x*s.x + sway) + u*(halo ? position.y*s.y + .02 : (position.y + .86)*s.y); vQ = vec3(position.xy, halo ? 1. : 0.); gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
    fragmentShader: /* glsl */`varying vec3 vQ; varying float vF; void main(){ if (vQ.z > .5) { float d = length(vQ.xy), a = pow(max(0., 1. - d), 3.2); gl_FragColor = vec4(vec3(1., .46, .13)*a*.085*vF, 1.); return; } float y = vQ.y*.5 + .5, w = .92*sqrt(clamp(y*2.6, 0., 1.))*pow(clamp(1. - y, 0., 1.), .72)*1.25, e = abs(vQ.x)/max(w, .001), a = smoothstep(1., .45, e)*smoothstep(0., .07, y); vec3 c = mix(vec3(1., .42, .09), vec3(1., .78, .42), smoothstep(.95, .1, e)*smoothstep(.95, .3, y)); c = mix(c, vec3(.12, .16, .5), smoothstep(.20, .02, y)*.8); gl_FragColor = vec4(c*a*(2.2 + 6.*smoothstep(.12, .45, y))*vF, 1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}
/** Rows of numbers as tomb.mjs wrote them: differences from one to the next, low and high bytes apart */
const rows = (src, [at, n, w, b], A) => { const o = new A(n * w); let p = at; for (let k = 0; k < w; k++) { let v = 0; for (let i = 0; i < n; i++) { let d = 0; for (let j = 0; j < b; j++) d |= src[p + j * n + i] << (8 * j); v = (v + d) | 0; o[i * w + k] = v; } p += n * b; } return o; };
/** Lets a frame go by, so that nothing stands still while all this is unpacked */
const rest = () => new Promise((f) => setTimeout(f, 12));
/** The three surfaces of its own: rubble, bricks and tooled stone */
async function skins(big, renderer) {
  const S = big ? 1024 : 512, aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), one = async (url, into, at) => into.set((await pixels(url, { w: S, h: S, straight: true })).d, at);
  const both = []; for (const kind of ['c', 'n']) { const d = new Uint8Array(S * S * 12); for (const i of [0, 1, 2]) { await one(`${BASE}${big ? 'u' : 'mu'}${i}${kind}.avif`, d, S * S * 4 * i); await rest(); } const t = new THREE.DataArrayTexture(d, S, S, 3); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (kind === 'c') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; renderer.initTexture(t); t.image.data = null; both.push(t); await rest(); } return both;
}
const MEAN = [[0.254, 0.1929, 0.1304], [0.2313, 0.1333, 0.0864], [0.2997, 0.231, 0.1746]];

export class Tomb extends Toy {
  constructor(level) {
    super(level, 'tomb'); level.tomb = this; const [x, z, yaw, w, d] = level.world.mark.huts.honey; this.m = { x, y: 0, z, yaw }; this.hut = { w: w / 2, d: d / 2 }; this.cos = Math.cos(yaw); this.sin = Math.sin(yaw); this.k = 0; this.below = false; this.deep = 0; this.t = 0; this.fl = [1, 1, 1, 1]; this.n = new V(0, 1, 0); this.own = { uTc: { value: null }, uTn: { value: null }, uMean: { value: Array.from({ length: 29 }, (_, i) => new V(...(MEAN[i] || [1, 1, 1]))) } };
    this.group = new THREE.Group(); this.group.position.set(x, 0, z); this.group.rotation.y = yaw; this.group.visible = false; level.scene.add(this.group); this.things = new THREE.Group(); this.group.add(this.things); this.#door(); this.#walls(); this.list = [this, ...secrets(this), new Spelled(level, 'orb', () => (this.below ? this.to(CX, YA, -7.5) : null), 9, () => import('./painting.js'), () => ['vine', 'partridge', 'peacock', 'cat'].some((k) => this.game.noted('sp_' + k)))]; this.mid = this.to((HATCH.x0 + HATCH.x1) / 2, 0, (HATCH.z0 + HATCH.z1) / 2);
    this.up = { uGA: LIGHT.uGA.value, uHA: LIGHT.uHA.value, o: LIGHT.uGo.value[0].clone(), s: LIGHT.uGs.value[0].clone(), n: LIGHT.uGn.value[0].clone(), k: LIGHT.uGk.value.x }; this.day = this.#color(this.to(0.6, 0.45, -0.3));
  }
  /** From the frame of the hut to the world, and back */
  to(x, y, z, out = new V()) { return out.set(this.m.x + x * this.cos + z * this.sin, y, this.m.z - x * this.sin + z * this.cos); }
  inn(p, out = tm2) { const dx = p.x - this.m.x, dz = p.z - this.m.z; return out.set(dx * this.cos - dz * this.sin, p.y, dx * this.sin + dz * this.cos); }
  get open() { return this.k > 0.55; }
  /** Is she in the hut, or right at it? */
  near(p, r = 0) { const q = this.inn(p); return Math.abs(q.x) < this.hut.w + r && Math.abs(q.z) < this.hut.d + r && q.y < 0.8 && q.y > -0.4; }

  // ---- The trapdoor
  #door() {
    const lid = (this.lid = new THREE.Group()), top = cut(this.level, this); lid.position.copy(this.to(HATCH.x1, PLANKS, 0)); lid.rotation.set(0, this.m.yaw, 0, 'YXZ'); this.level.scene.add(lid); this.flap = new THREE.Group(); lid.add(this.flap); if (top) this.flap.add(top);
    // Seen from below: five boards, two battens across, and straps of iron with their nails
    const wood = stuff(6, { color: 0x8a6a48, gloss: 0.05, scale: 1.1 }), iron = stuff(15, { color: 0x3a3330, gloss: 0.25, scale: 2 }), box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; }, back = (this.back = new THREE.Group()), W = HATCH.x1 - HATCH.x0, D = HATCH.z1 - HATCH.z0, zm = (HATCH.z0 + HATCH.z1) / 2, R = rng(5); this.flap.add(back);
    for (let i = 0; i < 5; i++) { const b = box(W - 0.006, 0.026, D / 5 - 0.004, wood, -W / 2, -0.015, HATCH.z0 + (D * (i + 0.5)) / 5), u = b.geometry.attributes.uv, o = R(); for (let k = 0; k < u.count; k++) u.setXY(k, u.getY(k) * 0.15 + o * 3, u.getX(k) * 0.7 + o); back.add(b); } for (const x of [-0.16, -W + 0.16]) back.add(box(0.075, 0.022, D - 0.08, wood, x, -0.039, zm)); for (const z of [HATCH.z0 + 0.13, HATCH.z1 - 0.13]) { back.add(box(0.34, 0.005, 0.036, iron, -0.17, -0.0525, z)); const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.075, 10).rotateX(PI / 2), iron); pin.position.set(0, -0.026, z); back.add(pin); for (const x of [-0.05, -0.16, -0.29]) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 5), iron); n.position.set(x, -0.055, z); n.scale.y = 0.5; back.add(n); } }
    this.#swing();
  }
  #swing() { this.flap.rotation.z = -this.k * (PI / 2 + 0.095); this.back.visible = this.k > 0; }
  /** Boards round the opening, the lid, and walls of stone. All of them are boxes that end below the paving, so nobody up there notices */
  #walls() {
    const ph = this.level.physics, F = this.level.counters.floors.honey, box = (x0, x1, z0, z1, top, bottom, tag) => { const q = this.to((x0 + x1) / 2, 0, (z0 + z1) / 2, tmp), c = ph.addBox({ x: q.x, z: q.z, hx: Math.abs(x1 - x0) / 2, hz: Math.abs(z1 - z0) / 2, yaw: this.m.yaw, top, bottom, tag }); c.foot = 'hard'; return c; }, { w, d } = this.hut, H = HATCH, top = -0.02, deep = -3.4, wall = (x0, x1, z0, z1, a = top, b = deep) => box(x0, x1, z0, z1, a, b, 'nocam') /* where the camera may be, solid() says */; F.on = false;
    for (const [a, b, c, e] of [[-w, H.x0, -d, d], [H.x1, w, -d, d], [H.x0, H.x1, -d, H.z0], [H.x0, H.x1, H.z1, d]]) box(a, b, c, e, PLANKS, 0); this.shut = box(H.x0, H.x1, H.z0, H.z1, PLANKS, 0); this.leaf = box(H.x1 - 0.01, w, H.z0, H.z1, 0.88, 0.05, 'nocam');
    const { stairs: S, way: W, door: D, hall: A, gap: G, cell: C } = ROOMS, n = NICHES.seat, n0 = n.z - n.w / 2, n1 = n.z + n.w / 2; wall(S.x0 - 0.4, S.x0, S1, S0 + 0.3); wall(S.x1, S.x1 + 0.4, S1, S0 + 0.3); wall(S.x0, S.x1, S0, S0 + 0.3); wall(W.x0 - 0.4, W.x0, W.z0, S1); wall(W.x1, W.x1 + 0.4, W.z0, S1); wall(A.x0 - 0.4, D.x0, D.z0, D.z1); wall(D.x1, A.x1 + 0.4, D.z0, D.z1);
    wall(A.x0 - 0.6, A.x0, A.z0 - 0.4, n0); wall(A.x0 - 0.6, A.x0, n1, A.z1 + 0.2); wall(A.x0 - 0.6, A.x0, n0, n1, YA + n.y); wall(A.x0 - 0.6, A.x0, n0, n1, top, YA + n.y + n.h + n.w / 2 - 0.05); wall(A.x0 - n.d - 0.3, A.x0 - n.d, n0, n1); wall(A.x1, A.x1 + 0.4, A.z0 - 0.4, A.z1 + 0.2); wall(C.x0 - 0.4, G.x0, G.z0, G.z1); wall(G.x1, A.x1 + 0.4, G.z0, G.z1); wall(G.x0, G.x1, G.z0, G.z1, top, G.roof()); wall(C.x0 - 0.4, C.x0, C.z0, C.z1); wall(C.x1, C.x1 + 0.4, C.z0, C.z1); wall(C.x0, C.x1, C.z0 - 0.4, C.z0);
    // The coffin, the slab beside the door, broken bricks, pots
    const y = (h) => YA + h, T = STONE, zm = (T.z0 + T.z1) / 2, hz = (T.z1 - T.z0) / 2; box(T.x - T.hx - 0.07, T.x + T.hx + 0.07, T.z0 - 0.07, T.z1 + 0.07, y(T.foot), deep, 'nocam'); box(T.x - T.hx, T.x + T.hx, T.z0, T.z1, y(T.eave), y(T.foot), 'nocam'); for (const s of [-1, 1]) { const q = this.to(T.x + s * (T.hx + 0.03) / 2, 0, zm, tmp); ph.addBox({ x: q.x, z: q.z, hx: hz, hz: (T.hx + 0.03) / 2, yaw: this.m.yaw + s * PI / 2, top: [y(T.top), y(T.lid)], bottom: [y(T.eave), y(T.eave)], tag: 'nocam' }).foot = 'hard'; for (const e of [-1, 1]) box(T.x + s * (T.hx + 0.03), T.x + s * (T.hx - 0.17), zm + e * (hz + 0.03), zm + e * (hz - 0.2), y(T.top) + 0.02, y(T.eave), 'nocam'); }
    box(W.x0, W.x0 + 0.27, SLAB.z0, SLAB.z1, YP + SLAB.h, YP - 0.1, 'nocam'); const e = CELL - 1.61; wall(1.09 + e, 1.31 + e, -9.27, -9.08, y(0.09)); wall(1.91 + e, 2.14 + e, -9.28, -9.1, y(0.09)); for (const [a, b, r, h] of [[2.02, -5.8, 0.12, 0.08], [CELL - 0.68, -11.3, 0.11, 0.32], [CELL - 0.44, -11.36, 0.085, 0.24], [CELL + 0.69, -11.24, 0.085, 0.06]]) { const q = this.to(a, 0, b, tmp); ph.addCylinder({ x: q.x, z: q.z, r, top: y(h), bottom: deep }).foot = 'hard'; } ph.under = this; this.#shutter();
  }
  #shutter() { this.shut.on = !this.open; this.leaf.on = this.open; }

  // ---- What Physics asks a cave
  #plan(q, r = 0) { for (const n in ROOMS) { const R = ROOMS[n]; if (q.x > R.x0 - r && q.x < R.x1 + r && q.z > R.z0 - 0.01 && q.z < R.z1 + 0.01) return R; } const s = NICHES.seat; return q.z > s.z - s.w / 2 && q.z < s.z + s.w / 2 && q.x > ROOMS.hall.x0 - s.d && q.x < ROOMS.hall.x0 + 0.01 ? SEAT : null; }
  /** Steps with their edges taken off, so that she goes down them and does not drop from one to the next */
  #floor(R, q) { if (R !== ROOMS.stairs) return R.floor(q.x, q.z); const u = clamp((HATCH.z1 - q.z) / RUN, 0, STEPS), i = Math.min(STEPS - 1, Math.floor(u)), f = u - i; return Math.max(YP, -0.16 - RISE * (i + (u < STEPS ? smooth(i ? 0.62 : 0.9, 1, f) : 1))); }
  #hole(q, r = 0) { return q.x > HATCH.x0 - r && q.x < HATCH.x1 + r && q.z > HATCH.z0 - r && q.z < HATCH.z1 + r; }
  ground(x, z, maxY) { if (!this.open) return null; const q = this.inn(tmp.set(x, 0, z)), hole = this.#hole(q); if (!hole && maxY > -0.02) return null; const R = hole ? ROOMS.stairs : this.#plan(q, 0.05); if (!R) return maxY < -0.05 ? { y: -9, col: null } : null; const y = this.#floor(R, q); return hole || y <= maxY + 0.4 ? { y, col: null } : { y: -9, col: null }; }
  ceiling(x, z, minY) { if (!this.open || minY > -0.02) return Infinity; const q = this.inn(tmp.set(x, 0, z)); if (this.#hole(q)) return Infinity; const R = this.#plan(q, 0.05), y = R ? R.roof(q.x, q.z) : Infinity; return y > minY ? y : Infinity; }
  resolve() { return false; }
  normal(p, n) { return p.y < -0.05 && this.open ? n.set(0, 1, 0) : null; }
  /** true: stone, false: air, nothing: not down here */
  solid(x, y, z, pad) {
    if (!this.open || y > 0.3) return undefined; if (this.below && this.cat.host?.T === this) return false; /* a view that has been chosen by hand */ const q = this.inn(tmp.set(x, y, z)); if (y > -0.14 && this.#hole(q, -Math.min(pad, 0.3))) return false; if (y > -0.02) return undefined; if (!this.#plan(q, 1.2)) return undefined;
    for (const n in ROOMS) { const R = ROOMS[n], o = n === 'door' || n === 'gap' ? 0.16 : n === 'stairs' ? 0.16 : 0, a = n === 'stairs' ? pad : n === 'way' ? 0 : pad; if (q.x < R.x0 + pad || q.x > R.x1 - pad || q.z < R.z0 + (o ? -o : n === 'way' ? pad * 0.5 : pad) || q.z > R.z1 - (o && n !== 'stairs' ? -o : a)) continue; if (y > this.#floor(R, q) + pad * 0.8 - (n === 'stairs' && this.uphill ? 0.25 : 0) && y < R.roof(q.x, q.z) - pad) return n === 'hall' ? Math.abs(q.x - STONE.x) < STONE.hx + 0.05 + pad && q.z > STONE.z0 - 0.05 - pad && q.z < STONE.z1 + 0.05 + pad && y < YA + STONE.top + 0.05 + pad || q.x < R.x0 + 1.02 + pad && q.z > R.z1 - 0.36 - pad && y < YA + 0.58 + pad /* the fallen stones */ : n === 'way' && q.x < R.x0 + 0.27 + pad && q.z > SLAB.z0 - pad && q.z < SLAB.z1 + pad && y < YP + SLAB.h + pad; } return true;
  }
  /** Is this place in the old rooms? */
  inside(x, y, z) { return y < -0.1 && this.open && !!this.#plan(this.inn(tmp.set(x, y, z)), 0.3); }

  // ---- Fetched when she comes near
  async fetch() {
    if (this.asked) return this.asked; return (this.asked = (async () => {
      const r = this.game.renderer, big = !!this.level.photo, [raw, [uUc, uUn]] = await Promise.all([fetch(BASE + 'tomb.bin').then((a) => new Response(a.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), skins(big, r)]), n = new DataView(raw).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), src = new Uint8Array(raw, 4 + n), get = async (k, A) => { await rest(); return rows(src, h.parts[k], A); }, g = new THREE.BufferGeometry(), at = await get('at', Uint16Array), uv = await get('uv', Uint16Array), nor = await get('nor', Uint8Array), N = new Int8Array(h.n * 4), P = new Float32Array(h.n * 3), U = new Float32Array(h.n * 2);
      for (let i = 0; i < h.n; i++) { for (let c = 0; c < 3; c++) { P[i * 3 + c] = h.lo[c] + (at[i * 3 + c] / 65535) * (h.hi[c] - h.lo[c]); N[i * 4 + c] = nor[i * 3 + c] - 128; } for (let c = 0; c < 2; c++) U[i * 2 + c] = h.uv[c][0] + (uv[i * 2 + c] / 65535) * (h.uv[c][1] - h.uv[c][0]); }
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); for (const k of ['tint', 'vis', 'lit']) g.setAttribute(k, new THREE.BufferAttribute(await get(k, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(await get('index', Uint32Array), 1)); g.computeBoundingSphere(); this.first = h.first; this.all = h.tris * 3; const lamp = FLAMES.map(([x, y, z, k]) => { const q = this.to(x, y, z); return new THREE.Vector4(q.x, q.y, q.z, k); });
      const m = (this.mat = knows(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: GLSL, uniforms: { uTc: LOOK.uTc, uTn: LOOK.uTn, uMean: LOOK.uMean, uUc: { value: uUc }, uUn: { value: uUn }, uUm: { value: MEAN.map((c) => new V(...c)) }, uWarm: { value: new V(...WARM) }, uDay: { value: new V(...HUT) }, uFire: { value: lamp }, uFl: { value: new THREE.Vector4(1, 1, 1, 1) }, uLk: { value: h.LK }, uSoft: { value: SOFT }, uBody: LIGHT.uBody, uBodies: LIGHT.uBodies } }))); if (m.defines?.LAMP) Object.assign(m.uniforms, { uPic: { value: null }, uPicM: { value: [0, 1, 2, 3].map(() => new THREE.Matrix4()) }, uPicS: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(1, 1, 0, 0)) }, uPicOn: { value: 0 } }); this.own.uTc.value = uUc; this.own.uTn.value = uUn; this.stones = new THREE.Mesh(g, m); this.flames = flames(WICKS.map((w) => new V(...w))); this.group.add(this.stones); this.things.add(this.flames); await this.#grid(h.grid, await get('grid', Uint8Array)); for (const k of ['uGA', 'uHA']) { await rest(); r.initTexture(this.low[k]); }
      const t = r.getRenderTarget(), was = this.group.visible; this.group.visible = this.things.visible = true; r.setRenderTarget(this.game.composer?.renderTarget1 ?? null); const wait = r.compileAsync(this.group, this.game.camera, this.level.scene); r.setRenderTarget(t); this.group.visible = was; await Promise.race([wait, new Promise((f) => setTimeout(f, 4000))]);
      // Once onto a picture that nobody gets to see, so that the stones are on the graphics card before the lid opens
      g.setDrawRange(0, 3); await rest(); { const to = r.getRenderTarget(); r.setRenderTarget(this.game.composer?.renderTarget1 ?? null); this.stones.updateWorldMatrix(true, false); r.render(this.stones, this.game.camera); r.setRenderTarget(to); } this.ready = true; if (this.game.noted('tomb_open')) this.raise(1);
    })().catch((e) => { console.warn('The old rooms could not be loaded', e); this.asked = null; this.failed = (this.failed || 0) + 1; }));
  }
  /** The light for whoever goes down there: points in the frame of the hut become points in the frame of the world, which is how light.js wants them */
  async #grid(G, d) {
    const [nx, ny, nz] = G.n, s = G.s, C = []; for (const i of [0, nx - 1]) for (const k of [0, nz - 1]) C.push(this.to(G.o[0] + i * s, 0, G.o[2] + k * s)); const x0 = Math.min(...C.map((c) => c.x)), z0 = Math.min(...C.map((c) => c.z)), X = Math.ceil((Math.max(...C.map((c) => c.x)) - x0) / s) + 1, Z = Math.ceil((Math.max(...C.map((c) => c.z)) - z0) / s) + 1, A = new Uint8Array(X * ny * 4 * Z * 4), H = new Uint8Array(X * ny * Z * 4), v = new Float32Array(12), q = new V(), c = this.cos, e = this.sin, put = (f) => Math.round(clamp(f) * 255);
    for (let z = 0; z < Z; z++) { if (z % 12 === 11) await rest(); for (let x = 0; x < X; x++) { this.inn(tmp.set(x0 + x * s, 0, z0 + z * s), q); const u = clamp((q.x - G.o[0]) / s, 0, nx - 1.001), w = clamp((q.z - G.o[2]) / s, 0, nz - 1.001), i = Math.floor(u), k = Math.floor(w), fu = u - i, fw = w - k; for (let y = 0; y < ny; y++) {
      v.fill(0); let sum = 0; for (const [a, b, f] of [[i, k, (1 - fu) * (1 - fw)], [i + 1, k, fu * (1 - fw)], [i, k + 1, (1 - fu) * fw], [i + 1, k + 1, fu * fw]]) { const o = ((b * ny + y) * nx + a) * 12; sum += f; for (let r = 0; r < 3; r++) { const l = (d[o + r] / 255) ** 2 * f; v[r] += l; for (let j = 0; j < 3; j++) v[3 + j * 3 + r] += l * (d[o + 3 + j * 3 + r] / 255 - 0.5); } }
      const at = (b) => ((z * ny * 4 + y + b * ny) * X + x) * 4, o = [0, 1, 2, 3].map(at); for (let r = 0; r < 3; r++) { const l = Math.max(v[r], 1e-9), a = v[3 + r] / l, b = v[6 + r] / l, f = v[9 + r] / l; A[o[0] + r] = put(Math.sqrt(v[r] / sum)); A[o[1] + r] = put(a * c + f * e + 0.5); A[o[2] + r] = put(b + 0.5); A[o[3] + r] = put(f * c - a * e + 0.5); } const L = (p) => A[p] * 0.3 + A[p + 1] * 0.6 + A[p + 2] * 0.1, h = ((z * ny + y) * X + x) * 4; for (let j = 0; j < 3; j++) H[h + j] = Math.round(L(o[j + 1])); H[h + 3] = Math.min(255, Math.round(Math.sqrt(G.K) * L(o[0]))); } } }
    const tex = (a, y) => { const t = new THREE.Data3DTexture(a, X, y, Z); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }; this.low = { uGA: tex(A, ny * 4), uHA: tex(H, ny), o: new V(x0, G.o[1], z0), s: new V(s, s, s), n: new V(X, ny, Z), k: G.K };
  }
  /** Which light the cat reads: that of the square, or that of the lamps down here */
  #light(low) { const g = low ? this.low : this.up; if (!g) return; LIGHT.uGA.value = g.uGA; LIGHT.uHA.value = g.uHA; LIGHT.uGo.value[0].copy(g.o); LIGHT.uGs.value[0].copy(g.s); LIGHT.uGn.value[0].copy(g.n); LIGHT.uGk.value.x = g.k; }
  /** The color of the light at a place, out of the grid that is in use */
  #color(p, g = { a: LIGHT.uGA.value, o: LIGHT.uGo.value[0], s: LIGHT.uGs.value[0], n: LIGHT.uGn.value[0], k: LIGHT.uGk.value.x }, h = { a: LIGHT.uGB.value, o: LIGHT.uGo.value[1], s: LIGHT.uGs.value[1], n: LIGHT.uGn.value[1], k: LIGHT.uGk.value.y }) { const c = tmp.copy(p).sub(g.o).divide(g.s); if (h && (c.x < 0 || c.z < 0 || c.x > g.n.x - 1 || c.z > g.n.z - 1)) return this.#color(p, h, null); const i = (v, n) => clamp(Math.round(v), 0, n - 1), o = ((i(c.z, g.n.z) * g.n.y * 4 + i(c.y, g.n.y)) * g.n.x + i(c.x, g.n.x)) * 4, d = g.a.image.data; return new V((d[o] / 255) ** 2, (d[o + 1] / 255) ** 2, (d[o + 2] / 255) ** 2).multiplyScalar(g.k); }

  // ---- Every frame
  update(dt) {
    this.t += dt; const G = this.game, p = this.cat, cam = G.camera, t = this.t, d = p.pos.distanceTo(this.mid), q = this.inn(p.pos, this.q ||= new V()); if (d < (G.noted('tomb_open') ? 14 : 8) && !this.asked && (this.failed || 0) < 3 && G.state === 'play') this.fetch();
    const was = this.below; this.below = this.open && !!this.ready && q.y < (was ? -0.1 : -0.3) && !!this.#plan(q, 0.3); if (this.below !== was) this.#light(this.below); this.deep = damp(this.deep, this.below ? smooth(-0.3, -1.6, q.y) : 0, 2.5, dt);
    // Small flames never stand quite still. The last one stands in a draft
    for (let i = 0; i < 4; i++) { const a = t * (1 + i * 0.13) + i * 9; this.fl[i] = 1 + 0.045 * Math.sin(a * 2.1) * Math.sin(a * 0.7) + 0.035 * Math.sin(a * 11.3) * Math.sin(a * 1.9) - (i === 3 ? 0.22 * Math.max(0, Math.sin(a * 0.9) * Math.sin(a * 2.3 + 1)) ** 2 : 0); } if (this.mat) { this.mat.uniforms.uFl.value.fromArray(this.fl); const D = this.mat.uniforms.uDay.value, u = Math.max(this.deep, this.below ? 0.25 : 0); D.set(lerp(this.day.x * 1.7, HUT[0], u), lerp(this.day.y * 1.7, HUT[1], u), lerp(this.day.z * 1.7, HUT[2], u)); this.flames.material.uniforms.uFl.value.fromArray(this.fl); } if (this.below) { LIGHT.uGk.value.x = this.low.k * (this.fl[0] + this.fl[1] + this.fl[2] + this.fl[3]) / 4; LIGHT.uBurst.value.setRGB(0, 0, 0); }
    // What has to be drawn: nothing while the lid is shut, only the steps from above, and nothing of the square from below unless the opening can be seen
    const c = this.inn(cam.position, this.c ||= new V()), under = this.open && c.y < -0.1 && !!this.#plan(c, 0.25), show = !!this.ready && this.k > 0 && (this.below || under || cam.position.distanceTo(this.mid) < 9); this.group.visible = show; this.things.visible = show && (this.below || under); if (show) this.stones.geometry.setDrawRange(0, under || this.below ? this.all : this.first); this.lid.visible = cam.position.distanceTo(this.mid) < 26;
    let alone = false; if (under) { alone = c.z < -5; if (!alone) { cam.updateMatrixWorld(); FACE.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); BALL.center.copy(this.mid); alone = !FACE.intersectsSphere(BALL); } } if (alone !== this.alone) { this.alone = alone; cam.layers.set(alone ? LOW : 0); } this.level.toys = this.below ? this.list : this.level.every; this.level.snow.mesh.visible = !under; if ((this.below || under) && (this.mark = (this.mark || 0) - dt) < 0) { this.mark = 0.5; this.#mark(); }
    // Whoever goes with her comes down too. Below the paving everybody on four legs takes it for water, except here
    for (const n of G.buddies.all) { const b = G[n]; if (b?.trail && !b.deepens) { b.deepens = true; const wet = Follower.prototype.wet; b.wet = (x, y, z) => (this.inside(x, y, z) || (this.open && y < 0 && this.#hole(this.inn(tmp.set(x, y, z)), 0.05)) ? false : wet.call(b, x, y, z)); } }
    if (this.below) { this.#calm(dt, p, q); this.#air(dt, q); } else if (this.tilted) { const c = G.rig; if (c.idle < 0.1 || p.host || c.pitch < 0.32) this.tilted = false; /* up again: the view comes back from over her */ else c.pitch = damp(c.pitch, 0.28, 1.6, dt); } const M = G.audio.score; if (M && 'quiet' in M && (this.deep > 0.5 || this.muted)) { this.muted = this.deep > 0.5; if (this.muted) M.quiet = true; }
  }
  /** On the steps the view leans along with them, and in the rooms it comes back. Only while nobody is steering it */
  #calm(dt, p, q) { if (!p.host && p.grounded) { const v = Math.hypot(p.vel.x, p.vel.z), top = (q.z > S1 - 0.1 ? 1.75 : 2.3) * (this.game.input.is('sprint') ? 1.45 : 1); if (v > top) { p.vel.x *= top / v; p.vel.z *= top / v; } } const c = this.game.rig, f = -Math.cos(c.yaw - this.m.yaw); this.uphill = f < -0.3; /* the view looks down at her from further up: then it goes along the steps, and does not have to keep its distance from them */ if (p.host || c.idle < 0.35 || p.speed < 0.5) { this.swing = 0; return; }
    // Where it is narrow there is no room beside her: a view from the side turns until it looks along the passage.
    const tight = q.z > -5.35 || (q.z < -9.2 && q.z > -10.1), a = wrapAngle(c.yaw - this.m.yaw), near = Math.abs(Math.cos(a)) > 0.3 ? a - Math.round(a / Math.PI) * Math.PI : wrapAngle(c.yaw - (Math.cos(p.yaw - this.m.yaw) > 0 ? this.m.yaw + Math.PI : this.m.yaw)), off = tight ? Math.max(0, Math.abs(near) - 0.15) * Math.sign(near) : 0;
    this.swing = damp(this.swing || 0, clamp(-off * 2.6, -1.7, 1.7) * smooth(0.35, 0.8, c.idle), 6, dt); c.yaw += this.swing * dt; const s = smooth(S1 - 0.5, S1 + 0.3, q.z); const top = f > 0 ? smooth(-1.3, -0.75, q.z) : 0; /* coming out of the floor with the view behind her: over her back, because the floor is in the way below */ c.pitch = damp(c.pitch, lerp(lerp(0.2, f < 0 ? 0.24 - 0.44 * f : 0.1 - 0.4 * f, s), 0.85, top), top ? 5 : 3.2, dt); this.tilted = top > 0; }
  /** Dust hangs in the light, and now and then a drop falls somewhere */
  #air(dt, q) {
    const E = this.game.particles, r = () => Math.random() - 0.5; if (Math.random() < dt * 9) { const cell = q.z < -9.5, day = q.z > -4.4, P = cell ? this.to(CELL + r() * 1.5, YA + 0.3 + Math.random() * 1.0, -10.7 + r() * 1.3) : day ? this.to(CX + r() * 0.7, -0.4 - Math.random() * 1.6, -1.6 + r() * 1.8) : this.to(CX + r() * 2.3, YA + 0.5 + Math.random() * 1.4, -7.3 + r() * 3.4); if (P.distanceTo(this.game.camera.position) > 0.6) E.emit({ x: P.x, y: P.y, z: P.z, vx: r() * 0.03 + (cell ? -this.sin * -0.05 : 0), vy: r() * 0.02 - 0.004, vz: r() * 0.03 + (cell ? 0.05 * this.cos : 0), life: 5 + Math.random() * 3, size: 0.004 + Math.random() * 0.004, r: 0.5, gr: 0.36, b: 0.2, a: 0.34 }); }
    if ((this.drop = (this.drop ?? 5) - dt) < 0) { this.drop = 7 + Math.random() * 12; this.game.audio.drip(0.55); }
  }
  /** Everything that can be seen down here gets the layer that the camera looks at */
  #mark() { const G = this.game, on = (o) => o.layers.enable(LOW); this.group.traverse(on); this.lid.traverse(on); this.cat.model.group.traverse(on); G.particles.points.layers.enable(LOW); G.orb?.mesh.layers.enable(LOW); G.thread?.group.traverse(on); this.level.key.layers.enable(LOW); for (const n of G.buddies.all) G[n]?.group?.traverse(on); }
  /** For the eye of the camera, which gets used to the dark: how open it wants to be. Nothing while she is up there */
  get eye() { return this.below ? this.cat.host?.iris ?? 2.75 : null; }
  /** The lid goes up. k: how far */
  raise(k) { this.k = clamp(k); this.#swing(); this.#shutter(); }
  /** What is heard down here of the square: hardly anything */
  hear(a) { const k = this.deep; if (k < 0.01) return a; return { ...a, wind: a.wind * (1 - 0.75 * k), fire: a.fire * (1 - k), indoor: Math.max(a.indoor, k) }; }
}
const SEAT = { floor: () => YA + NICHES.seat.y, roof: () => YA + NICHES.seat.y + NICHES.seat.h + NICHES.seat.w / 2 };
