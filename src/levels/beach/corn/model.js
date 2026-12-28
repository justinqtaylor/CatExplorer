import * as THREE from 'three';
import { photo } from '../../../photo/state.js';
import { patch, shared } from '../../../world/materials.js';
import { makeFoal } from '../../../entities/island.js';
import { clamp, damp, lerp, rng, smooth, TAU } from '../../../core/util.js';

// A donkey with one horn. The body, the way it walks and what it does with its ears are those of the foals in entities/island.js, a good deal bigger. New are the coat, the horn, the long mane and the tail, and how it runs when it is really fast.

/** How much bigger than a foal it is. */
export const SIZE = 1.22;
const V = THREE.Vector3;

/** Its coat in the simple picture, and in Photo. The numbers mean the same as those of the other donkeys, see COATS in entities/island.js and WOOL in photo/beasts.js. */
const PLAIN = { c: [0.55, 0.55, 0.585], dark: [0.36, 0.36, 0.42], pale: [0.68, 0.66, 0.66], cross: 0, leg: 0.25 };
const REAL = { name: 'pearl', base: 'pearl', look: [5.2, 0, 0, 0.8], ink: [0.62, 0.61, 0.635], dark: [0.44, 0.44, 0.50], pale: [0.67, 0.64, 0.635], gloss: 0.45, sky: 0.7, long: [0.74, 0.74, 0.78], lid: [0.42, 0.38, 0.39] };

// ---- Horn
/** Slender, with a ridge that winds round it to the tip. */
function hornGeo() {
  const L = 0.262, N = 110, A = 28, P = [], C = [], ix = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= A; i++) {
    const t = j / N, a = (i / A) * TAU, w = a / TAU + t * 7.5 - 0.35 * t * t, g = Math.abs((((w * 1) % 1) + 1) % 1 - 0.5) * 2, dent = Math.pow(g, 3.2), r = (0.0162 * Math.pow(1 - t, 0.86) + 0.0011) * (1 - 0.24 * dent) * (1 + 0.32 * smooth(0.05, 0, t)); P.push(Math.cos(a) * r, t * L, Math.sin(a) * r); C.push(1 - dent, t, 0); if (i && j) { const q = j * (A + 1) + i, o = q - A - 1; ix.push(o - 1, q - 1, q, o - 1, q, o); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('ridge', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Mother-of-pearl: pale, smooth, and the color changes with the angle one looks from. */
const nacre = () => patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.27, metalness: 0, envMapIntensity: 0.95 }), { key: 'corn-horn', vertHead: 'attribute vec3 ridge; varying vec3 vRidge;', vert: { begin_vertex: 'vRidge = ridge;' }, fragHead: 'varying vec3 vRidge;',
  frag: { map_fragment: 'diffuseColor.rgb = mix(vec3(.60,.55,.545), vec3(.90,.875,.85), smoothstep(0., .8, vRidge.x))*mix(.90, 1.04, vRidge.y);', emissivemap_fragment: `{ float nv = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.); vec3 f = .5 + .5*cos(6.28318*(vec3(0., .33, .67) + (1. - nv)*1.25 + vRidge.y*1.3 + vRidge.x*.14)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*(.62 + .72*f), .30 + .38*(1. - nv)); totalEmissiveRadiance += diffuseColor.rgb*f*.035; }` } });

/** For Photo, where all the other animals have dark, still eyes: the same ones, with the light of the sky as a small window in them. In the simple picture every eye has its glint already. */
const eye = () => patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, envMapIntensity: 1.1 }), { key: 'corn-eye', vertHead: 'varying vec3 vEye, vAxis;', vert: { begin_vertex: 'vEye = position; vAxis = normalMatrix*vec3(1., 0., 0.);' }, fragHead: 'varying vec3 vEye, vAxis;',
  frag: { map_fragment: 'vec3 e = normalize(vEye); float ir = length(e.yz), pu = length(e.yz*vec2(1.9, 1.)); vec3 iris = mix(vec3(.034,.020,.022), vec3(.012,.007,.008), smoothstep(.45,.80,ir)); diffuseColor.rgb = mix(vec3(.0025), iris, smoothstep(.42,.50,pu)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.045,.030,.026), smoothstep(.86,.95,ir));',
    // It lies between where she looks and where one looks from, so that the lids do not hide it, and it moves a little when one goes round her
    lights_fragment_end: '{ vec3 n = normalize(vNormal), m = normalize(normalize(vAxis) + normalize(vViewPosition)*.55 + vec3(-.05, .34, 0.)), l = normalize(m + vec3(.10, -.52, 0.)); float a = smoothstep(.976, .990, dot(n, m)) + .20*smoothstep(.985, .998, dot(n, l)); reflectedLight.directSpecular += a*(irradiance + iblIrradiance)*.6; }' } });

// ---- Mane and tail
/** Which bones hair grows from. Each of them has its own idea of where down is, see hang(). */
const ROOTS = ['neck', 'neck2', 'head', 'tail', 'tail2'], STEPS = 12;
/** Every lock is a ribbon that starts at its root, leaves the skin in one direction and then falls, or streams, wherever the air and its weight take it. */
const LOCK = /* glsl */`
attribute vec3 grow; attribute vec4 lock; attribute vec3 lockb; uniform vec3 uHang[5]; uniform float uTime, uGust; varying vec4 vLock; vec3 lockN, lockD;
vec3 lockAt(){
  float t = lock.x, L = lock.z, sd = lock.w; vec3 F = uHang[int(lockb.y + .5)], o = normalize(grow), p = position, d = o, r = vec3(sin(sd*91.), sin(sd*57.), sin(sd*133.));
  for (int i = 0; i < 7; i++) { float s = (float(i) + .5)/7.*t, a = uTime*(2.1 + uGust*8.) + sd*9. - s*5.; vec3 w = F + o*(lockb.z + .20*r.x) + r*vec3(.20,.10,.26) + vec3(sin(a), sin(a*.83 + 2.)*.6, cos(a*.9 + sd*4.))*(.045 + uGust*.20)*s; d = normalize(mix(o, normalize(w), smoothstep(-.10, .42, s))); p += d*L*t/7.; }
  vec3 e = normalize(cross(normalize(d + vec3(0., -1., -.15)*(1.02 - t)), o) + 1e-4); { float tw = r.y*1.15 + r.z*1.1*t; e = normalize(e*cos(tw) + cross(d, e)*sin(tw)); } p += e*lock.y*lockb.x*(.40 + .60*smoothstep(0., .30, t))*(1. - .93*t*t*t); lockN = normalize(cross(e, d)); if (dot(lockN, o) < 0.) lockN = -lockN; lockN = normalize(lockN + e*lock.y*1.1); lockD = d; vLock = vec4(lock.xy, sd, lockb.x*40.); return p; }`;
function hairGeo(crest) {
  const R = rng(417), P = [], G = [], K = [], B = [], SI = [], SW = [], ix = [], names = crest.names, add = (root, grow, len, wide, bone, out, w = [bone, 1, bone, 0]) => { const o = P.length / 3, seed = R(), hang = ROOTS.indexOf(names[bone]); for (let j = 0; j <= STEPS; j++) for (const s of [-1, 1]) { P.push(...root); G.push(...grow); K.push(Math.pow(j / STEPS, 1.55), s, len, seed); B.push(wide / 2, hang, out); SI.push(w[0], w[2], 0, 0); SW.push(w[1], w[3], 0, 0); } for (let j = 0; j < STEPS; j++) { const q = o + j * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } };
  const id = (n) => names.indexOf(n), at = (t) => { const L = crest.line, u = t * (L.length - 1), i = Math.min(L.length - 2, Math.floor(u)), f = u - i; return L[i].map((v, k) => lerp(v, L[i + 1][k], f)); };
  // Along the neck: most of it falls to the right, some to the left, and where the neck bends each lock belongs a little to both bones
  for (let i = 0, n = 460; i < n; i++) { const t = ((i * 0.618034) % 1) * 0.99 + R() * 0.01, [y, z] = at(t), under = i < n * 0.45, side = R() < (under ? 0.6 : 0.8) ? -1 : 1, k = smooth(crest.bend - 0.07, crest.bend + 0.07, z), a = id('neck'), b = id('neck2'); add([side * R.range(0.002, 0.012), y - (under ? 0.020 : 0.010) + R.range(-0.006, 0.006), z + R.range(-0.012, 0.012)], [side * R.range(0.5, 1), under ? R.range(0.05, 0.4) : R.range(0.45, 0.9), R.range(-0.5, 0.15)], R.range(0.19, 0.33) * (under ? 0.85 : 1) * lerp(0.62, 1, smooth(0, 0.35, t)), R.range(0.015, 0.030), k > 0.5 ? b : a, under ? 0.16 : 0.27, [a, 1 - k, b, k]); }
  // Between the ears and over the forehead, to both sides of the horn
  for (let i = 0; i < 34; i++) { const side = i % 2 ? 1 : -1, t = R(); add([side * R.range(0.002, 0.018), crest.poll[0] - t * 0.012, crest.poll[1] + t * 0.030], [side * R.range(0.35, 0.9), 0.35, R.range(0.5, 1)], R.range(0.085, 0.165), R.range(0.016, 0.028), id('head'), 0.20); }
  // The tail: from its root down, the longest at the end
  for (let i = 0; i < 280; i++) { const t = i / 280, low = t > 0.42, a = R() * TAU, [y, z] = low ? [lerp(crest.tail[1][0], crest.tail[2][0], (t - 0.42) / 0.58), lerp(crest.tail[1][1], crest.tail[2][1], (t - 0.42) / 0.58)] : [lerp(crest.tail[0][0], crest.tail[1][0], t / 0.42), lerp(crest.tail[0][1], crest.tail[1][1], t / 0.42)]; add([Math.cos(a) * 0.010, y, z + Math.sin(a) * 0.010], [Math.cos(a), R.range(-0.3, 0.25), Math.sin(a) * 0.7 - 0.45], R.range(0.34, 0.54) * lerp(0.66, 1.1, t), R.range(0.014, 0.028), id(low ? 'tail2' : 'tail'), 0.10); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length).fill(0.577), 3)); g.setAttribute('grow', new THREE.Float32BufferAttribute(G, 3)); g.setAttribute('lock', new THREE.Float32BufferAttribute(K, 4)); g.setAttribute('lockb', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setIndex(ix); return g;
}
const STRAND = `float lu = vLock.y*.5 + .5, n1 = floor(5. + vLock.z*4.), u1 = lu*n1, k1 = floor(u1), rr = fract(sin(k1*12.9 + vLock.z*471.7)*43758.5), w1 = fwidth(u1), e1 = abs(fract(u1) - .5)*2., wd = mix(.86, .16, smoothstep(.10, 1., vLock.x/(.60 + .40*rr))), al = mix(1. - smoothstep(wd - .25, wd + .1, e1), 1. - .55*smoothstep(.3, 1., vLock.x), smoothstep(.35, 1., w1))*step(vLock.x, .60 + .40*rr + smoothstep(.35, 1., w1));`;
function hair(uniforms, low) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.46, envMapIntensity: 0.55, side: THREE.DoubleSide }); if (low) m.alphaTest = 0.45; else m.alphaToCoverage = true;
  return patch(m, { key: 'corn-hair' + low, uniforms, vertHead: LOCK + ' varying vec3 vWay;', vert: { beginnormal_vertex: 'vec3 lockP = lockAt(); objectNormal = lockN;', skinnormal_vertex: 'vWay = (modelViewMatrix*skinMatrix*vec4(lockD, 0.)).xyz;' }, vertReplace: { begin_vertex: 'vec3 transformed = lockP;' }, fragHead: 'varying vec4 vLock; varying vec3 vWay; float strand;',
    // Silver white, a little darker at the root, with a trace of color that runs through it as it moves
    frag: { map_fragment: `{ ${STRAND} if (al < .1) discard; diffuseColor.a = al; strand = rr; float nv = abs(dot(normalize(vNormal), normalize(vViewPosition))); vec3 f = .5 + .5*cos(6.28318*(vec3(0., .33, .67) + nv*.85 + vLock.x*.75 + vLock.z*.35)); vec3 c = mix(vec3(.47,.47,.54), vec3(.95,.935,.95), smoothstep(-.08, .52, vLock.x))*(.62 + .44*rr)*(.84 + .24*fract(vLock.z*37.)); diffuseColor.rgb = mix(c, c*(.66 + .68*f), .36); }`, normal_fragment_begin: 'normal = normalize(vNormal); nonPerturbedNormal = normal;',
      lights_fragment_begin: `
#if NUM_DIR_LIGHTS > 0
  { vec3 h = normalize(directLight.direction + geometryViewDir), n = nonPerturbedNormal, t = normalize(vWay + n*(strand - .5)*.4); float s1 = dot(t, h), g = smoothstep(-.3, .5, dot(n, directLight.direction)); reflectedLight.directSpecular += directLight.color*g*(pow(max(0., 1. - s1*s1), 60.)*.05 + pow(max(0., 1. - s1*s1), 12.)*diffuseColor.rgb*.16); }
#endif` } });
}
function hairShade(uniforms) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms); s.vertexShader = LOCK + '\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = lockAt();'); s.fragmentShader = 'varying vec4 vLock;\n' + s.fragmentShader.replace('#include <map_fragment>', `{ ${STRAND} if (al < .5) discard; }`); }; m.customProgramCacheKey = () => 'corn-hairshade'; return m;
}

/** Where the mane and the tail begin on each of the two bodies: [height, how far forward]. */
const CREST = { bend: 0.375, line: [[0.922, 0.165], [0.985, 0.225], [1.046, 0.285], [1.108, 0.340], [1.168, 0.392], [1.214, 0.440]], poll: [1.222, 0.500], tail: [[0.862, -0.372], [0.690, -0.434], [0.500, -0.430]] };
const FOREHEAD = [0, 1.176, 0.548];

const Q = new THREE.Quaternion(), T = new V();
/** Makes one. What it can do is what a foal can do, see Foal: pose(dt, speed, s), detail(d), b, lean. */
export function makeCorn(low) {
  const a = photo.beasts?.pearl ? photo.beasts.pearl(REAL) : makeFoal(0, PLAIN, 'pearl'), U = { uHang: { value: ROOTS.map(() => new V(0, -1, 0)) }, uGust: { value: 0 }, uTime: shared.uTime }, head = a.b.head, names = a.mesh.skeleton.bones.map((b) => b.name); a.group.scale.setScalar(SIZE);
  const horn = (a.horn = new THREE.Mesh(hornGeo(), nacre())), rest = new V(0, 1.118, 0.488); horn.position.set(...FOREHEAD).sub(rest); horn.rotation.x = 0.66; horn.castShadow = horn.receiveShadow = true; head.add(horn);
  if (a.eyes?.balls) { const m = eye(); for (const e of a.eyes.balls) e.material = m; }
  const mane = (a.mane = new THREE.SkinnedMesh(hairGeo({ ...CREST, names }), hair(U, low))); mane.bind(a.mesh.skeleton, a.mesh.bindMatrix); mane.boundingSphere = a.mesh.boundingSphere; mane.customDepthMaterial = hairShade(U); mane.castShadow = mane.receiveShadow = true; a.mesh.add(mane);
  const detail = a.detail.bind(a), pose = a.pose.bind(a); a.detail = (d) => { detail(d); mane.visible = d < 90; mane.castShadow = d < 40; if (a.locks) a.locks.visible = false; };
  a.wind = new V(); a.air0 = new V(0, -1, 0); a.airV = new V(); a.squat = 0;
  /** `v`: how fast it is, in metres a second, however fast that may be. `vel`: which way it moves. */
  a.move = (dt, v, s, vel) => {
    const w = v / SIZE, fast = smooth(15, 40, w); pose(dt, w < 17 ? w : 17 + 5.5 * smooth(17, 52, w), s); const b = a.b, k = fast * (1 - a.air);
    // Really fast: it gets longer and lower, reaches further, and holds its neck out in front
    if (k > 0.001) { for (const n of ['fl', 'fr', 'bl', 'br']) b[n].rotation.x *= 1 + 0.20 * k; b.body.position.y -= 0.045 * k; b.neck.rotation.x += 0.26 * k; b.neck2.rotation.x += 0.10 * k; b.head.rotation.x -= 0.24 * k; }
    // In a long leap the neck goes up first, and the legs stay folded until the ground comes near
    if (a.air > 0.01 && s.high > 0) { const h = s.high * a.air; for (const n of ['fl', 'fr']) { b[n].rotation.x = lerp(b[n].rotation.x, -1.05, h); b[n + '2'].rotation.x = lerp(b[n + '2'].rotation.x, 1.35, h); } for (const n of ['bl', 'br']) { b[n].rotation.x = lerp(b[n].rotation.x, 0.80, h); b[n + '2'].rotation.x = lerp(b[n + '2'].rotation.x, -0.55, h); } b.neck.rotation.x -= 0.10 * h; }
    if (a.squat > 0.001) { a.squat = damp(a.squat, 0, 7, dt); const q = a.squat; b.body.position.y -= 0.12 * q; for (const n of ['fl', 'fr']) { b[n].rotation.x -= 0.34 * q; b[n + '2'].rotation.x += 0.72 * q; } for (const n of ['bl', 'br']) { b[n].rotation.x += 0.30 * q; b[n + '2'].rotation.x -= 0.62 * q; } b.neck.rotation.x += 0.25 * q; }
    a.hang(dt, vel, v);
  };
  /** Where the hair hangs or blows to: its weight, the air that comes at it, and a little swing of its own. */
  a.hang = (dt, vel, v) => {
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, k = 1 / (1 + v * 0.018), t = a.clock; a.wind.set(Math.sin(t * 0.7) * 0.05 - vel.x * 0.10 * k, -1 - clamp(vel.y, -14, 14) * 0.055 - (a.rise || 0) * 3 * smooth(3, 8, v), Math.cos(t * 0.53) * 0.05 - vel.z * 0.10 * k); for (let i = 0; i < n; i++) { a.airV.addScaledVector(T.copy(a.wind).sub(a.air0), 120 * h).multiplyScalar(Math.exp(-9 * h)); a.air0.addScaledVector(a.airV, h); }
    U.uGust.value = damp(U.uGust.value, smooth(2, 34, v), 3, dt); a.group.updateMatrixWorld(true); ROOTS.forEach((r, i) => { a.b[r].getWorldQuaternion(Q).invert(); U.uHang.value[i].copy(a.air0).applyQuaternion(Q); });
  };
  a.hang(0.1, new V(), 0); return a;
}
/** The tip of its horn, in the world. */
export const tip = (a, out) => a.horn.localToWorld(out.set(0, 0.262, 0));
