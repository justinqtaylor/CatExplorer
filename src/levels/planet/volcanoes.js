import * as THREE from 'three';
import { clamp, rng, smooth } from '../../core/util.js';
import { CAT_SCALE } from '../../entities/catModel.js';
import { Toy } from '../toy.js';
import { lit } from './air.js';
import { R, apart, at, heightTo, noise3 } from './ball.js';
import { MIDDLE, GLSL_EMBER, Pips, ember, pebble } from './lavalings.js';
import { Shape, Spot, many } from './spot.js';

// Five volcanoes, none of them much higher than a cat, where it is always the first light of the day. One after the other they rumble, spit and run over, and the lava flows down a groove into a small basin. Small stone animals live between them (lavalings.js), who drink it while it is hot and then lie about until they have cooled down.
// One of them is smaller and slower than the others and always gets there when the basin is empty. She can pick it up and put it down beside the volcano that is about to erupt. After three drinks it is as large and as fast as the rest.
// The cones are shapes of their own, made here. What glows on them is worked out in their shader from four numbers: how high the lava stands in the vent, how far it has come down the groove, where it ends, and how full the basin is.

const V = THREE.Vector3, v = new V(), w = new V(), u = new V(), M = new THREE.Matrix4(), rnd = (a, b) => a + Math.random() * (b - a);
export const LAVA = { id: 'lava', name: 'The little one is too slow', hint: 'The small volcanoes erupt one after the other, and the little one never gets there in time. Carry it to the next one that starts to smoke', cap: 22 };
export const HOME = MIDDLE; const SEEN = 85, FIELD = 8.6, PERIOD = 75, N = 5, POINTS = [5, 6, 11], WORDS = ['Just in time', 'It\u2019s growing', 'As big as the others'];
/** Tomek can see from the ship that it gets hot there. He asks once, after the man is back on board, and as soon as she is there he knows what it is */
const SAID = { ask: [['Tomek', 'Something down there keeps getting hot and cooling off again, not far from the shuttle.'], ['Tomek', 'Could you find out what it is? Just watch your paws.']], seen: [['Tomek', 'Volcanoes, and they\u2019re hardly bigger than you are? Then I can stop worrying. Thank you!']] };
/** Where they stand around the middle: in which direction, how far out, how high, and how far the groove turns away from the middle. In which order they erupt. */
const CONES = [[0.35, 5.9, 0.62, 0.15], [1.62, 6.3, 0.42, -0.3], [2.85, 5.6, 0.54, 0.25], [4.1, 6.2, 0.70, -0.1], [5.25, 5.7, 0.46, 0.3]], ORDER = [0, 2, 4, 1, 3];
const POOL = 0.37;

/** One volcano. `s` is its place, heading down the groove to the basin. */
class Cone {
  constructor(i) {
    const [a, far, high, turn] = CONES[i]; this.i = i; this.H = high; this.rc = 0.085 + 0.05 * high; this.Rb = 0.30 + 1.15 * high; this.zb = this.Rb + 0.30; this.s = new Spot(HOME); this.s.turn(a).go(far); this.s.turn(Math.PI + turn); this.d = this.s.d.clone(); this.m = this.s.matrix(new THREE.Matrix4(), { slope: false }); this.back = this.m.clone().invert(); this.y0 = this.s.high; this.seed = i * 5.3 + 1;
    let top = -9; for (let k = 0; k < 30; k++) { const r = (POOL + 0.15) * Math.sqrt(k / 30); this.s.ahead(this.zb + r * Math.cos(k * 2.4), r * Math.sin(k * 2.4), v); top = Math.max(top, heightTo(v.x, v.y, v.z) - this.y0); } for (let k = 0; k < 30; k++) { const r = this.Rb * Math.sqrt(k / 30); this.s.ahead(r * Math.cos(k * 2.4), r * Math.sin(k * 2.4), v); top = Math.max(top, heightTo(v.x, v.y, v.z) - this.y0); } this.flat = top + 0.115; // the basin is dug into a low mound, or the ground would be seen in it
    this.basin = this.s.ahead(this.zb, 0, new V()).clone(); this.pool = this.basin.clone().multiplyScalar(R + this.y0 + this.flat); this.vent = this.d.clone().multiplyScalar(R + this.y0 + this.flat + this.H - 0.05); this.t = 0; this.L = { value: new THREE.Vector4(0, 0, 0, 0) }; this.hot = { value: 0 }; this.slots = [null, null, null, null, null]; this.build = 0;
  }
  /** How high it is above its own foot, `x` to the left and `z` down the groove, and what the shader wants to know */
  form(x, z, o = {}) {
    const { H, rc, Rb, zb } = this, r = Math.hypot(x, z), a = Math.atan2(x, z), n = noise3(Math.sin(a) * 2.2 + this.seed, Math.cos(a) * 2.2, r * 2.5 + this.seed), fine = noise3(x * 9 + this.seed, z * 9, this.seed), p = Math.hypot(x, z - zb) / POOL; let h = 0;
    if (r < rc) h = H - 0.17 * (1 - (r / rc) ** 2); else if (r < Rb * 1.15) { const t = clamp((r - rc) / (Rb - rc), 0, 1); h = H * (1 - t) ** 1.55 + (n * 0.20 + fine * 0.07) * H * smooth(0, 0.25, t) * smooth(1.1, 0.6, t); h += 0.018 * smooth(0.06, 0, t) * (1 + 2 * n); }
    const groove = z > 0 ? Math.exp(-((x - 0.05 * Math.sin(z * 5 + this.seed) * smooth(rc, rc + 0.2, z)) ** 2) / (0.052 + 0.014 * fine) ** 2) * smooth(0, rc, z) * smooth(zb - POOL * 0.3, zb - POOL * 0.8, z) : 0; h -= groove * (0.075 * smooth(0, rc * 1.1, z) + 0.03); const wall = Math.exp(-(((p - 1.16) / 0.17) ** 2)); h += wall * (0.046 + 0.020 * fine + 0.022 * Math.sin(Math.atan2(x, z - zb) * 8 + this.seed)) * (1 - groove) * smooth(-0.2, 0.4, Math.cos(Math.atan2(x, z - zb)) + 1); if (p < 1.1) h = Math.min(h, 0.03) * smooth(0.95, 1.1, p) - 0.105 * (1 - Math.min(1, p) ** 2.4) * (1 - 0.1 * fine);
    o.h = h; o.groove = groove; o.s = (z - rc * 0.6) / (zb - POOL * 0.8 - rc * 0.6); o.p = p; o.r = r / rc; return o;
  }
  /** How high the ground is here, if it is part of this one: a direction from the middle of the ball. Nothing if it isn't */
  lift(d) { v.copy(d).multiplyScalar(R + this.y0).applyMatrix4(this.back); const { x, z } = v; if (x * x + z * z > 12) return -9; return this.y0 + this.#foot(x, z, heightTo(d.x, d.y, d.z) - this.y0) + this.form(x, z, O).h; }
  /** The low mound: level under the cone and the basin, and then down into the ground around it */
  #edge(x, z) { const k = clamp(z, 0, this.zb), far = Math.hypot(x, z - k), wide = k > this.Rb ? POOL + 0.16 : Math.max(this.Rb * Math.sqrt(Math.max(0, 1 - (k / this.Rb) ** 2)), POOL + 0.16); return smooth(wide, wide + 1.15, far); }
  #foot(x, z, land) { const e = this.#edge(x, z); return this.flat * (1 - e) + (land + 0.030) * e; }
  shape(I, J, collide) {
    const pos = [], nor = [], part = [], edge = [], ix = [], far = this.zb + POOL + 1.5, o = {}, at2 = (i, j, out) => { const t = (i / I) * 2 - 1, a = Math.PI * (0.35 * t + 0.65 * t ** 3), q = j / J, r = far * (q < 0.25 ? (q / 0.25) * 0.2 * this.rc * 5 / far : 0) + (q >= 0.25 ? this.rc + (far - this.rc) * ((q - 0.25) / 0.75) ** 1.25 : 0); out.x = Math.sin(a) * r; out.z = Math.cos(a) * r; return out; };
    const y = (x, z) => { this.s.ahead(z, x, v); return this.#foot(x, z, heightTo(v.x, v.y, v.z) - this.y0) + this.form(x, z, o).h; }, c = {}; for (let i = 0; i <= I; i++) for (let j = 0; j <= J; j++) { at2(i, j, c); const q = 0.012, h = y(c.x, c.z); w.set(y(c.x - q, c.z) - y(c.x + q, c.z), 2 * q, y(c.x, c.z - q) - y(c.x, c.z + q)).normalize(); this.form(c.x, c.z, o); this.s.ahead(c.z, c.x, u).multiplyScalar(R + this.y0 + h).applyMatrix4(this.back); pos.push(u.x, u.y, u.z); nor.push(w.x, w.y, w.z); part.push(o.groove, o.s, o.p, o.r); edge.push(j === J ? 2 : this.#edge(c.x, c.z)); if (i < I && j < J) { const k = i * (J + 1) + j; ix.push(k, k + 1, k + J + 1, k + J + 1, k + 1, k + J + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); if (!collide) { g.setAttribute('part', new THREE.Float32BufferAttribute(part, 4)); g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1)); } g.setIndex(ix); return g;
  }
  /** The next eruption: how long until then, or how long since. Everything that can be seen of it follows from that. `quick`: a small one out of turn */
  time(T) { const p = (T + PERIOD - ORDER.indexOf(this.i) * (PERIOD / N)) % PERIOD; this.t = p > PERIOD - 9 ? p - PERIOD : p; const t = this.t, L = this.L.value; this.build = t < 0 ? smooth(-8.5, -0.5, t) : 0; L.x = t < 0 ? this.build * 0.55 : smooth(14, 5.5, t) * 0.9 + 0.1 * smooth(22, 10, t); L.y = smooth(0.5, 3.1, t) * (t < 0 ? 0 : 1.05); L.z = t < 0 ? 1 : smooth(5.2, 9.5, t) * 1.05; L.w = t < 0 ? 0 : smooth(2.2, 4.8, t) * smooth(13.5, 8.6, t); this.hot.value = t < 0 ? 0.10 + 0.9 * this.build : 0.10 + 0.9 * smooth(24, 5, t); this.warm = t < 0 ? 0 : smooth(2.4, 3.6, t) * smooth(20, 9, t); }
  get wet() { return this.t > 3.3 && this.t < 11; }
  /** Somebody wants to drink there: which place at the basin is free, on the side away from the cone */
  slot(who) { const order = who.small ? [2, 1, 3, 0, 4] : [1, 3, 0, 4, 2]; for (const k of order) if (!this.slots[k] && (who.small || k !== 2)) { this.slots[k] = who; return k; } return -1; }
  free(who) { this.slots.forEach((o, k) => { if (o === who) this.slots[k] = null; }); }
  place(k, size, out) { const a = (k - 2) * 0.74, r = POOL + 0.03 + 0.09 * size; return this.s.ahead(this.zb + Math.cos(a) * r, Math.sin(a) * r, out); }
}
const O = {};
/** The ash, the same on the ground and at the foot of the cones */
const GLSL_ASH = /* glsl */`vec3 ashAt(vec3 b, out float e){ vec3 n = sides3(normalize(b)); vec4 a = tri(b*.055, n), c = tri(b*.21, n), f = tri(b*.83, n), g = tri(b*2.3, n); e = (a.r - .5)*.40 + (c.g - .5)*.26 + (f.r - .5)*.12; vec3 k = mix(vec3(.100,.080,.074), vec3(.225,.180,.160), clamp(a.g*.7 + c.r*.7 - .30, 0., 1.)); k = mix(k, vec3(.285,.140,.088), smoothstep(.46, .70, c.b)*.55); return k*(.74 + .52*f.r)*(.84 + .32*g.r); }`;
const stone = (c) => lit(new THREE.MeshStandardMaterial({ roughness: 0.93 }), 'smallvolcano', { uniforms: { uL: c.L, uHot: c.hot, uTop: { value: new THREE.Vector2(c.H + c.flat, c.flat) }, ...ember }, vertHead: 'uniform vec4 uL; uniform vec2 uTop; attribute vec4 part; attribute float edge; varying vec4 vPart; varying float vDeep, vEdge;', norm: 'vDeep = -1.; { float in_ = part.w < .985 ? uTop.x - .17 + .135*uL.x : -9., pool = part.z < 1.3 ? uTop.y - .108 + .080*uL.w : -9., l = max(in_, pool); if (l > -5.) { vDeep = l - position.y; objectNormal = normalize(mix(objectNormal, vec3(0., 1., 0.), smoothstep(-.004, .010, vDeep))); } }', vert: 'vPart = part; vEdge = edge; if (vDeep > 0.) transformed.y += vDeep;',
  head: `varying vec4 vPart; varying float vDeep, vEdge; uniform vec4 uL; uniform vec2 uTop; uniform float uHot; ${GLSL_EMBER} ${GLSL_ASH} vec3 gHot = vec3(0.); float gWet = 0.;`, color: `{ vec3 wn = sides3(normalize(vNO + 1e-3)); vec4 a = tri(vP*.33 + uTop.x*7., wn), b = tri(vP*1.1, wn), f = tri(vP*3.3, wn); float up = vP.y - uTop.y, k = clamp(up/(uTop.x - uTop.y), 0., 1.);
    vec3 c = mix(vec3(.072,.062,.064), vec3(.235,.200,.185), clamp(a.r*.7 + b.g*.7 - .30, 0., 1.)); c = mix(c, vec3(.30,.155,.095), smoothstep(.50, .75, a.g*.7 + b.r*.35)*.65); c = mix(c, vec3(.46,.36,.13), smoothstep(.62, .96, k + (b.g - .5)*.5)*.55*step(.95, vPart.w)); c *= .62 + .75*f.g; float none; c = mix(c, ashAt(vB, none), smoothstep(.02, .6, vEdge)); if (vEdge > 1.06) discard;
    /* the groove is black and smooth from all that has run down there before */ float g = smoothstep(.30, .62, vPart.x + (b.b - .5)*.25), bowl = smoothstep(1.06, .92, vPart.z), vent = smoothstep(1.04, .9, vPart.w); c = mix(c, vec3(.040,.034,.038)*(.7 + .7*f.r), max(g, max(bowl, vent))*.88);
    float run = g*smoothstep(uL.y + .02, uL.y - .05, vPart.y + (b.r - .5)*.10)*smoothstep(uL.z - .05, uL.z + .12, vPart.y + (b.g - .5)*.2)*step(.001, uL.y), full = smoothstep(-.001, .007, vDeep)*max(vent*step(vPart.w, 1.), step(vPart.z, 1.3)*smoothstep(.03, .22, uL.w)), wet = clamp(max(run, full), 0., 1.);
    /* skin that forms on it, moves with it and breaks up again */ vec2 q = vPart.w < 1. ? vP.xz*.95 + uTime*vec2(.03,.05) : vPart.z < 1.15 ? vP.xz*.62 - vec2(0., uTime*.012) : vec2(vP.x*1.3, vPart.y*.42 - uTime*.16); float n = texture2D(uNoise, q).g, m = texture2D(uNoise, q*2.7 + n*.3 + uTime*.02).r, cool = vPart.z < 1.15 ? 1. - uL.w : vPart.w < 1. ? .55*(1. - uL.x) : smoothstep(.0, 1., uL.z)*.6, crack = 1. - smoothstep(.0, .085, abs(n - .5)), heat = clamp(1.12 - cool*.75 - smoothstep(.42, .66, m)*(.30 + .6*cool) + crack*.34, 0., 1.25);
    gHot = (vec3(.34,.030,.003)*smoothstep(.05, .45, heat) + vec3(.62,.19,.012)*smoothstep(.40, .85, heat) + vec3(.55,.42,.10)*smoothstep(.90, 1.25, heat))*wet; c = mix(c, vec3(.03,.022,.022), wet*.8); gWet = wet;
    /* what has just cooled still glows in its cracks, and so does the top of the cone before it erupts */ float veins = 1. - smoothstep(.0, .030 + .030*uHot, abs(tri(vP*.55 + 4., wn).g - .5)); gHot += vec3(.62,.12,.012)*veins*(1. - wet)*(max(g, bowl)*max(uHot - .12, 0.)*.9 + smoothstep(.45, 1., k)*max(uHot - .25, 0.)*.55)*step(.9, vPart.w); gHot += vec3(.55,.085,.008)*vent*(1. - wet)*(.25 + .75*uHot)*.7; diffuseColor.rgb = c; gHot += c*emberAt(vB, normalize(vNB))*(1. - wet); }`, rough: 'roughnessFactor = mix(roughnessFactor, .55, gWet);', after: 'gl_FragColor.rgb += gHot;\n' });
/** The ground between them: ash and small stones, where nothing grows */
function field() {
  const I = 72, J = 22, pos = [], nor = [], uv = [], ix = [], s = new Spot(HOME), m = s.matrix(new THREE.Matrix4(), { slope: false }), b = m.clone().invert(), put = (r, a, o) => { s.ahead(Math.cos(a) * r, Math.sin(a) * r, o); return o.multiplyScalar(R + heightTo(o.x, o.y, o.z) + 0.022).applyMatrix4(b); }; for (let i = 0; i <= I; i++) for (let j = 0; j <= J; j++) { const a = (i / I) * Math.PI * 2, r = (j / J) * FIELD; put(r, a, v); pos.push(v.x, v.y, v.z); const x = put(r, a, u).x, z = u.z, h = (X, Z) => put(Math.hypot(X, Z), Math.atan2(X, Z), w).y; w.set(h(x - 0.2, z) - h(x + 0.2, z), 0.4, 0); const nx = w.x; const nz = h(x, z - 0.2) - h(x, z + 0.2); w.set(nx, 0.4, nz).normalize(); nor.push(w.x, w.y, w.z); uv.push(j / J, 0); if (i < I && j < J) { const k = i * (J + 1) + j; ix.push(k, k + 1, k + J + 1, k + J + 1, k + 1, k + J + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const o = new THREE.Mesh(g, lit(new THREE.MeshStandardMaterial({ roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'ashfield', { uniforms: ember, vertHead: 'varying float vR;', vert: 'vR = uv.x;', head: `varying float vR; ${GLSL_EMBER} ${GLSL_ASH} vec3 gHot = vec3(0.);`, color: '{ float e; vec3 c = ashAt(vB, e); diffuseColor = vec4(c, smoothstep(.97, .74, e + vR)); gHot = c*emberAt(vB, normalize(vNB)); }', after: 'gl_FragColor.rgb += gHot;\n' })); o.matrixAutoUpdate = false; o.matrix.copy(m); o.receiveShadow = true; o.renderOrder = 1; o.userData.noWall = true; return o;
}

/** Stones that lie about in the ash */
function stones(cones) {
  const S = new Shape(), q = rng(9), n = 130; S.grid(9, 6, (i, j) => { const b = clamp(j, 0.01, 0.99) * Math.PI, a = i * Math.PI * 2, s = Math.sin(b), m = [Math.sin(a) * s, Math.cos(b), Math.cos(a) * s], r = pebble(...m); return S.put(m[0] * r, m[1] * r * 0.66, m[2] * r * 0.85, [m[0], m[1] * 1.3, m[2]], [0, 0, 0, 0]); }); const g = S.done(n), m = many(g, lit(new THREE.MeshStandardMaterial({ roughness: 0.9 }), 'ashstones', { uniforms: ember, head: `${GLSL_EMBER} vec3 gHot = vec3(0.);`, color: '{ vec3 wn = sides3(normalize(vNO + 1e-3)); vec4 a = tri(vP*.25 + vS*7., wn), b = tri(vP*.9 + vS, wn); vec3 c = mix(mix(vec3(.10,.085,.085), vec3(.17,.10,.075), vS), mix(vec3(.29,.25,.235), vec3(.36,.245,.19), fract(vS*3.3)), clamp(a.g*.8 + b.r*.5 - .2, 0., 1.)); diffuseColor.rgb = c; gHot = c*emberAt(vB, normalize(vNB)); }', after: 'gl_FragColor.rgb += gHot;\n' }), n); m.castShadow = true; const s = new Spot(HOME);
  for (let i = 0; i < n; i++) { let k = 0; do { s.d.copy(HOME); s.w.set(1, 0, 0); s.turn(0).turn(q() * 6.283).go(FIELD * 0.9 * Math.sqrt(q())); } while (k++ < 20 && cones.some((c) => apart(s.d, c.basin) < 0.85 || apart(s.d, c.d) < c.Rb + 0.1)); const size = 0.016 + 0.075 * q() ** 3.2; let h = s.high; for (const c of cones) h = Math.max(h, c.lift(s.d)); m.setMatrixAt(i, s.turn(q() * 6).matrix(M, { size, high: h, up: size * 0.25 })); } return m;
}

/** Everything that flies: smoke, drops of lava and sparks. The page only says where each of them starts, the graphics card does the rest. */
class Bits {
  constructor(n) {
    this.n = n; this.i = 0; const g = (this.g = new THREE.BufferGeometry()), own = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.p = own('position', 3); this.v = own('aV', 4); this.t = own('aT', 4); this.t.array.fill(-99); this.now = { value: 0 }; this.h = { value: 800 };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uNow: this.now, uH: this.h },
      vertexShader: /* glsl */`attribute vec4 aV, aT; uniform float uNow, uH; varying float vA, vK, vSeed, vIn; void main(){ float age = uNow - aT.x, life = aT.y, kind = aT.w, stay = kind > .5 && kind < 1.5 ? .7 : 0.; vK = kind; vSeed = aV.w; vIn = age; if (age < 0. || age > life + stay) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; } float t = min(age, life); vec3 up = normalize(position), p = position; vA = age/(life + stay); float size = aT.z;
        if (kind < .5) { float slow = (1. - exp(-t*1.1))/1.1; p += aV.xyz*slow + up*(.10*t) + vec3(sin(t*1.3 + aV.w*40.), cos(t*1.1 + aV.w*70.), sin(t*.9 + aV.w*20.))*.045*t; size *= .55 + 1.5*sqrt(vA); } else p += aV.xyz*t - up*(2.6*t*t);
        vec4 m = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*m; gl_PointSize = clamp(size*uH*.5*projectionMatrix[1][1]/max(.1, -m.z), 1.5, 400.); }`,
      fragmentShader: /* glsl */`varying float vA, vK, vSeed, vIn; void main(){ vec2 q = gl_PointCoord*2. - 1.; float r = dot(q, q); if (r > 1.) discard; if (vK < .5) { float n = .5 + .5*sin(q.x*3.1 + vSeed*30.)*sin(q.y*2.7 + vSeed*50.), a = pow(1. - r, 1.4)*(.55 + .5*n)*smoothstep(0., .12, vA)*pow(1. - vA, 1.3)*.50; vec3 c = mix(vec3(.15,.125,.145), vec3(.30,.24,.25), .5 - .5*q.y); c += vec3(.9,.25,.04)*exp(-vIn*2.6)*.6; gl_FragColor = vec4(c*a, a); }
        else { float k = vK > 1.5 ? pow(1. - vA, .8) : 1. - smoothstep(.35, 1., vA); vec3 hot = mix(vec3(.55,.035,.004), vec3(2.5,1.0,.16), k); hot += vec3(1.,.9,.5)*k*k*smoothstep(.45, 0., r); float a = smoothstep(1., .55, r); gl_FragColor = vec4(hot*a*(vK > 1.5 ? 1. : .35 + .65*k), vK > 1.5 ? 0. : a*.95); } }` })); this.m.frustumCulled = false; this.m.renderOrder = 4; this.m.userData.noWall = true;
  }
  /** kind: 0 smoke, 1 a drop of lava, 2 a spark */
  add(p, vel, life, size, kind) { const i = this.i; this.i = (i + 1) % this.n; this.p.setXYZ(i, p.x, p.y, p.z); this.v.setXYZW(i, vel.x, vel.y, vel.z, Math.random()); this.t.setXYZW(i, this.now.value, life, size, kind); this.dirty = true; }
  send(now, h) { this.now.value = now; this.h.value = h; if (this.dirty) { this.dirty = false; this.p.needsUpdate = this.v.needsUpdate = this.t.needsUpdate = true; } }
}

export class Volcanoes extends Toy {
  constructor(level) {
    super(level, 'lava'); const G = this.game, T = level.things; this.top = new V(0, 1, 0); this.rest = 0; this.clock = rnd(0, PERIOD); this.cones = CONES.map((_, i) => new Cone(i)); this.group = new THREE.Group(); this.group.visible = false; const p = new V(), q = new THREE.Quaternion();
    for (const c of this.cones) { c.mesh = new THREE.Mesh(c.shape(110, 64), stone(c)); c.mesh.matrixAutoUpdate = false; c.mesh.matrix.copy(c.m); c.mesh.castShadow = c.mesh.receiveShadow = true; c.mesh.userData.noWall = true; this.group.add(c.mesh); c.m.decompose(p, q, v); T.later('volcano' + c.i, c.shape(40, 24, true), null, [{ p: p.clone(), q: q.clone(), s: 1 }]); c.time(this.clock); }
    this.group.add((this.ash = field()), (this.grit = stones(this.cones))); this.bits = new Bits(620); this.group.add(this.bits.m); level.meadow.beds = [...level.meadow.beds, [HOME.clone().multiplyScalar(R + heightTo(HOME.x, HOME.y, HOME.z)), FIELD * 0.86]];
    this.pips = new Pips(this); this.group.add(this.pips.mesh); level.globe.add(this.group); this.holder = new THREE.Object3D(); this.holder.add(this.pips.one); this.pips.one.visible = true; this.group.add(this.pips.one); level.prime(this.group).then(() => { this.pips.one.visible = false; this.on = true; });
    if (G.noted('vol_on')) this.#listed(); else if (G.noted('vol_call')) this.#adds(); level.log.add({ id: 'planet:lava', get title() { return G.noted('vol_on') || G.noted('vol_seen') || !G.noted('vol_call') ? LAVA.name : 'Something hot'; }, get from() { return G.noted('vol_call') ? 'Tomek' : 'The small volcanoes'; }, act: 'lava', quiet: true, get about() { return G.noted('vol_call') && !G.noted('vol_seen') ? 'Tomek can see from the ship that something on Matti\u2019s World keeps getting hot and cooling off again. He\u2019d like to know what it is.' : 'The small stone animals drink the lava while it\u2019s hot. The little one is so slow that the basin is always empty when it gets there.'; }, begun: () => G.noted('vol_on') || G.noted('vol_call'), done: () => this.n >= 3, count: () => [this.n, 3], next: () => (G.noted('vol_call') && !G.noted('vol_seen') && !this.n ? 'Find out what keeps getting hot, not far from the shuttle' : this.held ? 'Put the little one down beside the volcano that\u2019s smoking' : G.noted('vol_on') ? 'Pick up the little one, and carry it to the next volcano that starts to smoke' : 'One of the small stone animals is slower than the others. Pick it up, and carry it to the next volcano that starts to smoke'), marks: () => this.markers().map(({ pos, label }) => ({ x: pos.x, y: pos.y, z: pos.z, near: 2, label })) });
  }
  /** How often the little one has had something to drink */
  get n() { return [1, 2, 3].reduce((n, k) => n + (this.game.noted('vol_' + k) ? 1 : 0), 0); }
  get little() { return this.pips.list[0]; }
  #listed() { this.game.note('vol_on'); this.#adds(); }
  /** From now on it counts as something that she can do here (story.js, what is left once the map is finished) */
  #adds() { const L = this.level; if (!this.activity) { L.activities.push({ ...LAVA, got: 0 }); L.log.all = null; } }
  /** The one that erupts next, or is about to run over */
  get next() { return this.cones.reduce((a, c) => { const k = (c) => (c.t < 4 ? c.t : c.t - PERIOD); return k(c) > k(a) ? c : a; }); }
  markers() { if (!(this.game.noted('vol_on') || this.game.noted('vol_call')) || this.n >= 3) return []; const F = this.level.frame; if (apart(HOME, this.top) > 30) return [{ pos: this.level.compass.place(HOME, 1.2, 'lava', new V()), label: this.game.noted('vol_seen') || this.game.noted('vol_on') ? 'The small volcanoes' : 'Something hot' }]; if (this.held) { const c = this.next; return [{ pos: F.here(v.copy(c.pool).setLength(c.pool.length() + 0.5), new V()), label: 'The next one' }]; } const a = this.little; return a.drinks ? [] : [{ pos: F.here(a.at(0.5, v), new V()), label: 'The little one' }]; }
  /** How high the ground is, with the cones on it */
  high(d) { let h = heightTo(d.x, d.y, d.z); for (const c of this.cones) h = Math.max(h, c.lift(d)); return h; }

  // ---- The little one, in her mouth ----
  target(p) {
    if (!this.group.visible || p.host || !p.grounded || this.rest > 0) return null; const a = this.little; if (this.held) { const pos = p.model.noseWorld(new V()); return { pos, label: 'Put it down', range: 1, weight: 0.6, act: () => this.#down(p) }; } if (this.n >= 3 || a.drinks || a.near > 1.15 || p.model.held) return null; return { pos: this.level.frame.here(a.at(0.15, v), new V()), label: 'Pick it up', range: 1.4, weight: -0.2, act: () => this.#up(p) };
  }
  #up(p) {
    const G = this.game, a = this.little, q = this.level.frame.here(a.at(0, v), v); p.yaw = Math.atan2(q.x - p.pos.x, q.z - p.pos.z); this.held = p.model; p.model.carry(this.holder); this.holder.add(this.pips.one); this.pips.one.visible = true; a.lifted(); this.rest = 0.35; a.says(1.25); const first = !G.noted('vol_on'); this.#listed(); if (first) { if (!G.noted('vol_call')) this.level.log.began('planet:lava'); G.hud.hint('Put it down beside the next volcano that starts to smoke', 6); }
  }
  #down(p) { const a = this.little, F = this.level.frame; this.#empty(); const x = p.pos.x + Math.sin(p.yaw) * 0.52, z = p.pos.z + Math.cos(p.yaw) * 0.52; F.ball(x, p.pos.y, z, v).normalize(); F.ballWay(Math.sin(p.yaw), 0, Math.cos(p.yaw), w); a.put(v, w); this.rest = 0.4; }
  #empty() { const a = this.held; if (a?.held === this.holder) a.carry(null); this.held = null; this.pips.one.visible = false; }
  /** It hangs from her mouth by its hat */
  #hangs() { const a = this.little, H = this.holder; H.scale.setScalar(a.size / CAT_SCALE); H.position.set(0, -0.016 - 0.221 * a.size, 0.125 + 0.03 * a.size); H.rotation.set(0, 0, 0); }
  /** It has had its drink, in time for once */
  fed(a) {
    const G = this.game, L = this.level, n = this.n; if (n >= 3) return; if (!G.noted('vol_on')) this.#listed(); G.note('vol_' + (n + 1)); this.earn(POINTS[n], WORDS[n], L.frame.here(a.at(0.5, v), new V())); if (n < 2) { L.log.moved('planet:lava'); return; } G.audio.gain(5); for (const b of this.pips.list) b.cheers(); this.party = 2.6; L.log.ended('planet:lava');
  }

  /** Over the radio: once, in a quiet moment after the man is back on board. And when she has got there */
  #calls(dt, far) {
    const G = this.game, L = this.level, S = L.story; if (!G.noted('vol_call')) {
      if (G.noted('vol_on') || this.n || !S.matti.known || !G.noted('mat_home') || far < 40) return; const busy = S.radio.busy || S.tell.on || G.hud.open || S.grave || G.state !== 'play' || L.landing.mode !== 'still' || L.cavern.in || !G.noted('map_on'); this.quiet = busy ? 0 : (this.quiet || 0) + dt; if (this.quiet < 35) return;
      G.note('vol_call'); this.#adds(); S.radio.say(...SAID.ask, () => L.log.began('planet:lava')); return;
    }
    if (G.noted('vol_seen') || far > 13) return; this.stood = S.radio.busy || G.state !== 'play' ? 0 : (this.stood || 0) + dt; if (this.stood < 4) return; G.note('vol_seen'); S.radio.say(...SAID.seen, () => { if (!G.noted('vol_on')) L.log.moved('planet:lava'); });
  }

  // ---- Eruptions ----
  #puff(p, out, k = 1, life = 2.6) { v.copy(p).normalize(); w.copy(v).multiplyScalar(rnd(0.35, 0.65) * k); w.x += rnd(-0.12, 0.12); w.y += rnd(-0.12, 0.12); w.z += rnd(-0.12, 0.12); if (out) w.addScaledVector(out, 0.25); this.bits.add(p, w, life * rnd(0.8, 1.2), 0.20 * k * rnd(0.8, 1.3), 0); }
  #drop(c, speed, wide) { const a = Math.random() * 6.283, s = c.s; v.crossVectors(s.d, s.w); u.copy(s.w).multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); w.copy(s.d).multiplyScalar(speed).addScaledVector(u, wide * Math.sqrt(Math.random())); const drop = c.H * 0.85; this.bits.add(c.vent, w, (speed + Math.sqrt(speed * speed + 4 * 2.6 * drop)) / 5.2, rnd(0.018, 0.046), 1); }
  #erupt(c, dt) {
    const A = this.game.audio, t = c.t, far = apart(c.d, this.top), g = 1 / (1 + (far / 7) ** 2), near = far < 34, F = this.level.frame, from = (f) => A.from(F.here(c.vent, u), f); c.puff = (c.puff || 0) - dt; c.spit = (c.spit || 0) - dt; c.beat = (c.beat || 0) - dt;
    if (t < 0 && t > -8.5) { if (c.puff < 0) { c.puff = 0.75 - 0.5 * c.build; this.#puff(c.vent, null, 0.6 + 0.7 * c.build); if (c.build > 0.4 && Math.random() < 0.5) this.#drop(c, rnd(0.8, 1.3), 0.3); } if (near && c.beat < 0) { c.beat = 0.30; from(() => { A.tone({ f: 46 + 14 * c.build + rnd(-3, 3), f1: 40, t: 0.5, g: (0.05 + 0.14 * c.build) * g, type: 'triangle', a: 0.12 }); A.hiss({ f0: 160 + 90 * c.build, f1: 110, t: 0.5, g: (0.05 + 0.13 * c.build) * g, q: 0.7, type: 'lowpass' }); }); } return; }
    if (t < 0 || t > 8) return; const k = smooth(0, 0.3, t) * smooth(5.6, 3.2, t); if (!c.burst) { c.burst = true; for (let i = 0; i < 26; i++) this.#drop(c, rnd(1.6, 3.0), 0.75); for (let i = 0; i < 5; i++) this.#puff(c.vent, null, 1.5, 3.4); if (near) from(() => A.whump(0.9 * g)); }
    if (k > 0.02 && c.spit < 0) { c.spit = 0.022 / (0.25 + k); this.#drop(c, rnd(1.3, 2.6) * (0.55 + 0.5 * k) * (1 + 0.2 * Math.sin(t * 7)), 0.55); } if (c.puff < 0 && t < 6) { c.puff = 0.3; this.#puff(c.vent, null, 1.2, 3); } if (near && c.beat < 0) { c.beat = rnd(0.09, 0.2); from(() => { A.tone({ f: rnd(90, 210), f1: rnd(50, 80), t: 0.1, g: 0.09 * g * (0.3 + k), type: 'triangle' }); if (k > 0.1) A.hiss({ f0: rnd(500, 1100), f1: 300, t: 0.22, g: 0.07 * g * k, q: 0.6 }); }); }
  }
  /** Too hot for paws: she hops back before she has touched anything */
  #hot(c, p) {
    if (p.host) return; const wet = c.L.value.w > 0.12 || (c.t > 0.5 && c.t < 9), on = c.t > -2 && c.t < 12; if (!wet && !on) return; let to = null, r = 0; if (wet && apart(c.basin, this.top) < POOL + 0.16) { to = c.pool; r = POOL + 0.10; } else if (on && apart(c.d, this.top) < c.rc + 0.42) { to = c.vent; r = c.rc + 0.30; } if (!to) return; const q = this.level.frame.here(to, u); if (p.pos.y > q.y + 0.75) return; let x = p.pos.x - q.x, z = p.pos.z - q.z, l = Math.hypot(x, z); if (l < 0.05) { x = -Math.sin(p.yaw); z = -Math.cos(p.yaw); l = 1; } /* not one step further, also if she keeps on running */ if (l < r) { const m = Math.min(r - l, 0.16); p.pos.x += (x / l) * m; p.pos.z += (z / l) * m; } if (!p.grounded || this.burn > 0) return; p.vel.set((x / l) * 2.9, 3.0, (z / l) * 2.9); p.grounded = false; p.flung = true; p.coyote = 0; p.peak = p.pos.y; this.burn = 0.5; const A = this.game.audio; A.hiss({ f0: 3200, f1: 1400, t: 0.22, g: 0.09 }); A.jump();
  }

  update(dt) {
    const L = this.level, p = this.cat; dt = Math.min(dt, 0.05); this.rest -= dt; this.burn = (this.burn || 0) - dt; this.top.copy(L.top).normalize(); this.clock = (this.clock + dt) % (PERIOD * 1000); const far = apart(HOME, this.top), see = !!this.on && !L.cavern.in && far < SEEN; this.group.visible = see; this.#calls(dt, far);
    if (this.held && (this.held !== p.model || this.held.held !== this.holder || p.host || far > 24 || !see)) { /* something else has happened to her, or she wants to take it away from here */ const away = far > 24 || !see; this.#empty(); if (away) this.little.returns(); else this.#land(p); } if (!see) return;
    for (const c of this.cones) { const was = c.t; c.time(this.clock); if (was > c.t) c.burst = false; if (was < -7.5 && c.t >= -7.5) this.pips.calls(c); this.#erupt(c, dt); this.#hot(c, p); const e = ember.uEmber.value[c.i], i = c.i; e.set(c.pool.x, c.pool.y, c.pool.z, c.warm * (0.92 + 0.08 * Math.sin(this.clock * 9 + i))); ember.uEmber.value[i + N].set(c.vent.x, c.vent.y, c.vent.z, (c.t < 0 ? 0.22 * c.build : smooth(0, 0.2, c.t) * smooth(8, 3.5, c.t)) * (0.85 + 0.15 * Math.sin(this.clock * 23 + i))); c.mesh.castShadow = !L.things.low && far < 40; } this.grit.castShadow = !L.things.low;
    if (this.party > 0) { this.party -= dt; if ((this.pop = (this.pop || 0) - dt) < 0) { this.pop = 0.05; this.#drop(this.cones[(Math.random() * N) | 0], rnd(1.6, 2.8), 0.5); } } if (this.held) this.#hangs(); this.pips.update(dt, far); this.bits.send(this.clock, this.game.renderer.domElement.height);
  }
  #land(p) { const F = this.level.frame; F.ball(p.pos.x + Math.sin(p.yaw) * 0.5, p.pos.y, p.pos.z + Math.cos(p.yaw) * 0.5, v).normalize(); F.ballWay(Math.sin(p.yaw), 0, Math.cos(p.yaw), w); this.little.put(v, w); }
}
