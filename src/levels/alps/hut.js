import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, boxGeo } from '../../world/kit.js';
import { rng, fbm, noise2, lerp, smooth, clamp, TAU } from '../../core/util.js';
import { patch, detail, shared, GLSL_BUMP } from '../../world/materials.js';
import { canvasTexture, softDot } from '../../world/textures.js';
import { moundTop } from '../../core/physics.js';
import { pillow, halo } from '../farm/cottage.js';

// The mountain hut, outside and in. Local space: +z is the front with the door, y = 0 is the snow outside, x runs along the ridge.
// The tiled stove is in the back left corner (-x, -z), the bunk back right, the table front right.
export const HUT = {
  ix: 3.25, iz: 2.5,                     // half the room: it is 6.5 m by 5 m from wall to wall
  X: 3.55, F: 2.8,                       // half the outside, to the face of the logs. Logs cross and stick out 0.2 more
  floor: 0.2,                            // one low step up from the snow
  door: [-0.6, 0.6, 2.3],                // opening in the +Z wall: x from, x to, top. Walk in along -z at x = 0
  windows: [[-2.6, -1.7], [1.75, 2.65]], side: [0.95, 1.7], sill: 1.05, head: 1.8, // two in front, one in the +X wall (z from, to)
  base: 0.55, log: 0.25, top: 3.05,      // granite, then ten courses of logs
  ridge: 4.4, pitch: 0.5, slab: 0.2, eave: 3.62, verge: 4.1, snow: 0.42, // underside of the roof is ridge - pitch * |z|
  tieY: 2.9, highY: 3.08, bellY: 2.45, ties: [-1.55, 1.3], bellZ: 0.85, // tops of the beams
  stove: { x0: -3.25, x1: -1.85, z0: -2.5, z1: -1.2, ledge: 1.3, ux: -2.2, uz: -1.5, top: 2.0, fire: [0.785, -1.633] },
  bench: { y: 0.65, d: 0.5 }, seat: { x: -0.75, z: -1.8, yaw: 0.17 }, table: { x: 2.1, z: 1.4, w: 1.2, d: 0.8, y: 0.96 },
  bunk: { x0: 1.15, z1: -1.5, y: 0.75 }, shelfY: 1.72, rack: { z0: -1.2, z1: 0.25, x: 2.9, y: 1.58 }, chimney: { x: -2.75, z: -1.95, y: 5.6 },
  pile: { x0: 3.62, x1: 4.62, z0: -3.3, z1: -1.1, y: 1.5 }, lamp: [0.35, 2.3, 0],
};
/** A stone is missing in the foundation, on the side with the wood: its middle, how wide and how high. See under.js */
export const GAP = { z: 0.3, w: 0.46, h: 0.53 };
const H = HUT, TILT = Math.atan(H.pitch), V2 = (p) => new THREE.Vector2(...p);
/** Height of the underside of the roof above local z. */
export const roofUnder = (z) => H.ridge - H.pitch * Math.abs(z);
/** Snow heaped against the walls: x, z, radius, height. The one behind on the left is high enough to reach the roof from. */
const DRIFTS = [[-4.75, -4.05, 2.2, 1.58], [-2.3, -3.95, 1.5, 0.72], [0.2, -4.0, 1.5, 0.6], [2.2, -3.95, 1.45, 0.66], [5.3, -2.3, 1.1, 0.55], [4.7, 1.3, 1.25, 0.42], [4.5, 3.6, 1.65, 0.62], [2.3, 4.0, 1.05, 0.24], [-4.5, 0.1, 1.2, 0.5], [-4.75, 1.9, 1.35, 0.42], [-4.4, 3.7, 1.6, 0.6], [-1.75, 4.25, 0.9, 0.24], [1.0, -4.7, 1.3, 0.5]];

// ---- Shapes ----

let serial = 0; const piece = () => (++serial % 128) * 4; // kept small, or the graphics card runs out of decimals
/** A timber with softened edges, lying along x. Texture coordinates are metres along and across the grain, plus 4 per piece so that no two look alike. */
function stick(len, h, d, c = 0.01, wob = 0) {
  const id = piece(), nx = wob ? Math.max(2, Math.round(len / 0.45)) : 1, prof = [], pos = [], nor = [], uv = [], ix = []; c = Math.min(c, h / 2, d / 2);
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sz, sy], q) => { for (let j = 0; j < 3; j++) { const a = ((q + j / 2) * Math.PI) / 2, ny = Math.sin(a), nz = Math.cos(a); prof.push([sy * (h / 2 - c) + ny * c, sz * (d / 2 - c) + nz * c, ny, nz]); } }); prof.push(prof[0]);
  const np = prof.length, off = (x, k) => (wob ? (noise2(x * 1.4 + id * 3.7 + 200, k * 9 + 5) - 0.5) * wob : 0);
  for (let i = 0; i <= nx; i++) { const x = (i / nx - 0.5) * len; let run = 0; prof.forEach(([y, z, ny, nz], j) => { if (j) run += Math.hypot(y - prof[j - 1][0], z - prof[j - 1][1]); pos.push(x, y + off(x, 1), z + off(x, 2)); nor.push(0, ny, nz); uv.push(x, run + id); }); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + np; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  for (const s of [-1, 1]) { const o = pos.length / 3, x = (s * len) / 2; pos.push(x, off(x, 1), off(x, 2)); nor.push(s, 0, 0); uv.push(0, id); prof.forEach(([y, z]) => { pos.push(x, y + off(x, 1), z + off(x, 2)); nor.push(s, 0, 0); uv.push(y * 0.5, z + id + 0.5); }); for (let j = 1; j < np; j++) s > 0 ? ix.push(o, o + j + 1, o + j) : ix.push(o, o + j, o + j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
/** Like Kit.box, but with soft edges and grain along the longest side. Not solid unless asked. */
function bar(k, mat, w, h, d, x, y, z, { c, wob, solid, tag, rx = 0, ry = 0, rz = 0 } = {}) {
  const g = w >= h && w >= d ? stick(w, h, d, c, wob) : h >= d ? stick(h, w, d, c, wob).rotateZ(Math.PI / 2) : stick(d, h, w, c, wob).rotateY(Math.PI / 2);
  k.add(mat, g, x, y + h / 2, z, rx, ry, rz); if (solid) k.solid(w, d, x, z, y + h, y, ry, tag);
}
const qt = new THREE.Quaternion(), EX = new THREE.Vector3(1, 0, 0), IN = (v) => new THREE.Vector3(...v);
/** Timber between two points. */
function spar(k, mat, a, b, w, d = w, c = 0.008) { const A = IN(a), B = IN(b), dir = B.clone().sub(A), g = stick(dir.length(), w, d, c); g.applyQuaternion(qt.setFromUnitVectors(EX, dir.normalize())); k.add(mat, g, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); }
const lathe = (pts, n = 20) => new THREE.LatheGeometry(pts.map(V2), n), ball = (r, sx = 1, sy = 1, sz = 1, n = 16) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)).scale(sx, sy, sz);
/** Rope, wire or antler along a smooth path. `r1` is the radius at the far end. */
function tube(pts, r0, r1 = r0, n = 14, m = 7) {
  const cv = new THREE.CatmullRomCurve3(pts.map(IN)), g = new THREE.TubeGeometry(cv, n, 1, m), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { cv.getPointAt(i / n, c); for (let j = 0; j <= m; j++) { const q = i * (m + 1) + j; v.fromBufferAttribute(p, q).sub(c).multiplyScalar(lerp(r0, r1, i / n)).add(c); p.setXYZ(q, v.x, v.y, v.z); } } return g;
}
const heart = (x, y, s) => Array.from({ length: 26 }, (_, i) => { const t = (-i / 26) * TAU; return new THREE.Vector2(x + (s / 32) * 16 * Math.sin(t) ** 3, y + (s / 32) * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))); });
/** Flat board cut from an outline, with heart-shaped holes. Lies in the x-y plane, `up` runs the grain upwards. */
function cutout(outline, hearts, depth, { up = false, uv = 1 } = {}) {
  const s = new THREE.Shape(outline.map(V2)); for (const h of hearts) s.holes.push(new THREE.Path(heart(...h)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), t = g.attributes.uv, id = piece(); g.translate(0, 0, -depth / 2);
  for (let i = 0; i < t.count; i++) up ? t.setXY(i, t.getY(i) * uv, t.getX(i) * uv + (uv === 1 ? id + 1 : 0)) : t.setXY(i, t.getX(i) * uv, t.getY(i) * uv + (uv === 1 ? id + 1 : 0)); return g;
}
const rect = (w, h, y = 0) => [[-w / 2, y], [w / 2, y], [w / 2, y + h], [-w / 2, y + h]];
/** Rough rounded stone. */
function boulder(w, h, d, seed, n = 3, sq = 4.5) {
  let g = new THREE.BoxGeometry(1, 1, 1, n, n, n); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g); const p = g.attributes.position, o = seed * 13.7 + 60;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = 0.5 / (Math.abs(x) ** sq + Math.abs(y) ** sq + Math.abs(z) ** sq) ** (1 / sq), k = l * (1 + (noise2(x * 2.6 + o, y * 2.6 + z * 1.9 + o) - 0.5) * 0.3); p.setXYZ(i, x * k * w * 1.04, y * k * h * 1.04, z * k * d * 1.04); }
  g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2)); return g;
}
/** Soft pillow of snow lying on something flat. Origin at the middle of its underside. */
function snowCap(w, d, h, seed = 1) {
  const nx = Math.max(6, Math.ceil(w / 0.08)), nz = Math.max(5, Math.ceil(d / 0.08)), g = new THREE.PlaneGeometry(2, 2, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position, sp = (t) => Math.sin(t * Math.PI / 2) * 0.55 + t * 0.45;
  for (let i = 0; i < p.count; i++) { const u = sp(p.getX(i)), v = sp(p.getZ(i)), e = Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 5) * Math.max(0, 1 - Math.abs(v) ** 5)), x = u * w / 2, z = v * d / 2, n = fbm(x * 2.2 + seed * 7 + 40, z * 2.2 + 40, 3); const q = 1 + (n - 0.5) * 0.22 * (1 - e); p.setXYZ(i, x * q, h * Math.sqrt(e) * (0.62 + n * 0.76) - (1 - e) * 0.03, z * q); }
  g.computeVertexNormals(); return g;
}
/** Build something in its own space, then set it down turned and tilted. */
function put(k, [x, y, z], [rx, ry, rz], fn) { const s = new Kit(null), m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)); fn(s); s.parts.forEach((l, mat) => l.forEach((g) => k.add(mat, g.applyMatrix4(m)))); }

/** A sledge from Davos: ash runners that curl up in front, slatted seat. It points along +z and stands on y = 0. */
export function sledge(k, W, M) {
  const s = { add: (mat, g, x = 0, y = 0, z = 0) => k.add(mat, g.translate(x, y, z).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, 0.022, -0.52)) }; // drawn standing on its tail
  for (const q of [-1, 1]) { const c = [[q * 0.17, 0, 0.0], [q * 0.17, 0.5, -0.002], [q * 0.17, 0.92, 0.0], [q * 0.15, 1.12, 0.1], [q * 0.14, 1.17, 0.22]]; s.add(W.split, tube(c, 0.021, 0.017, 22, 8)); s.add(M.metal, tube(c.map(([a, b, d]) => [a, b, d - 0.018]), 0.008, 0.008, 20, 5)); for (const y of [0.2, 0.52, 0.84]) spar(s, W.split, [q * 0.17, y, 0], [q * 0.13, y, 0.2], 0.026); }
  for (const y of [0.2, 0.52, 0.84]) spar(s, W.split, [-0.17, y, 0.2], [0.17, y, 0.2], 0.03); for (let i = 0; i < 6; i++) s.add(W.split, stick(0.92, 0.042, 0.014, 0.005).rotateZ(Math.PI / 2), -0.145 + i * 0.058, 0.54, 0.222);
  s.add(W.rope, tube([[-0.15, 1.12, 0.12], [-0.16, 0.9, 0.26], [0, 0.62, 0.25], [0.15, 0.86, 0.26], [0.15, 1.12, 0.12]], 0.007, 0.007, 26, 5));
}
export { spar, bar, tube, snowCap, sock };

// ---- Materials ----

/** Real timber worked out per pixel: grain, growth rings, knots and long drying cracks. `weather` silvers it. */
function timber(color, { env, k = 0.4, tone = 0.3, weather = 0, relief = 2.2, crack = 0.6, rough = 0.8 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough }); if (env) { m.envMap = env; m.envMapIntensity = k; }
  return patch(m, {
    key: 'timber', uniforms: { uNoise: shared.uNoise, uWood: { value: new THREE.Vector4(tone, weather, relief * 0.001, crack) } }, vertHead: 'varying vec2 vTU;', vert: { begin_vertex: 'vTU = uv;' },
    fragHead: 'varying vec2 vTU; uniform sampler2D uNoise; uniform vec4 uWood;' + GLSL_BUMP,
    frag: {
      color_fragment: `
        float wid = floor(vTU.y*.25); vec2 wg = vec2(vTU.x, vTU.y - wid*4.), wo = fract(vec2(wid*.377, wid*.619));
        vec4 wA = texture2D(uNoise, vec2(wg.x*.09, wg.y*1.3)+wo), wB = texture2D(uNoise, vec2(wg.x*.28, wg.y*5.)+wo.yx), wC = texture2D(uNoise, vec2(wg.x*1.2, wg.y*17.)+wo);
        float kn = texture2D(uNoise, vec2(wg.x*.085, wg.y*.21)+wo.yx).b, knot = smoothstep(.13,.05,kn)*smoothstep(.60,.66,texture2D(uNoise, vec2(wg.x*.05, wg.y*.12)+wo).g);
        float ring = .5+.5*sin((wg.y*30. + wA.r*9. + wB.r*1.4 + smoothstep(.5,.0,kn)*1.2)*6.2832), check = smoothstep(.022,.004,abs(wB.r-.5))*smoothstep(.47,.60,wA.g)*uWood.w;
        diffuseColor.rgb *= (.68 + wB.g*.30 + ring*.12 + wC.g*.18) * (1. + (fract(wid*.7548)-.5)*uWood.x*1.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27,.255,.235)*(.55+wB.g*.6+wC.g*.4), uWood.y*smoothstep(.32,.68,wA.r*.62+wB.g*.2+fract(wid*.317)*.18));
        diffuseColor.rgb *= (1.-check*.66)*(1.-knot*.55);
        float woodH = wB.g*.45 + ring*.16 + wC.g*.3 - check*1.4 + knot*.25;`,
      roughnessmap_fragment: 'roughnessFactor = clamp(roughnessFactor + (wC.g-.5)*.3 + check*.2, .05, 1.);',
      normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, woodH*uWood.z*smoothstep(16.,4.,length(vViewPosition)));',
    },
  });
}
/** Speckled mountain granite. `dust` is how much snow has settled on its upper faces. */
function granite(color, dust) {
  return patch(new THREE.MeshStandardMaterial({ color, roughness: 0.92 }), {
    key: 'granite', uniforms: { uNoise: shared.uNoise, uDust: { value: dust } }, vertHead: 'varying vec3 vWP; varying vec3 vWN;', vert: { begin_vertex: 'vWP = (modelMatrix*vec4(position,1.)).xyz; vWN = normalize(mat3(modelMatrix)*normal);' },
    fragHead: 'varying vec3 vWP; varying vec3 vWN; uniform sampler2D uNoise; uniform float uDust;' + GLSL_BUMP + 'vec4 gTri(vec3 p, vec3 w){ return texture2D(uNoise, p.zy)*w.x + texture2D(uNoise, p.xz)*w.y + texture2D(uNoise, p.xy)*w.z; }',
    frag: {
      color_fragment: `
        vec3 gw = pow(abs(vWN), vec3(4.)); gw /= gw.x+gw.y+gw.z; vec4 gA = gTri(vWP*.45, gw), gB = gTri(vWP*1.9, gw), gC = gTri(vWP*.8+.4, gw);
        diffuseColor.rgb *= .50 + gA.r*.42 + gB.g*.44; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05,.05,.055), smoothstep(.62,.80,gB.a)*.34); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62,.58,.54), smoothstep(.34,.18,gB.a)*.22);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.50,.36,.10), smoothstep(.60,.68,gC.r*.55+gB.r*.45)*.5);
        float gd = smoothstep(.58,.92, vWN.y + (gB.g-.5)*.8)*uDust; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.90,.97), gd); float gh = (gA.g*.5 + gB.g*.35)*(1.-gd*.5) + gd*.2;`,
      normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, gh*.022);',
    },
  });
}
/** Glazed stove tile. Each tile fired a little differently, darker where the glaze ran into the hollow. */
function glaze(color, env) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.2, envMap: env, envMapIntensity: 0.75 });
  return patch(m, { key: 'glaze', uniforms: { uNoise: shared.uNoise }, vertHead: 'varying vec2 vTU;', vert: { begin_vertex: 'vTU = uv;' }, fragHead: 'varying vec2 vTU; uniform sampler2D uNoise;' + GLSL_BUMP,
    frag: { color_fragment: 'vec2 ti = floor(vTU), tf = fract(vTU)-.5; float tt = fract(sin(dot(ti, vec2(12.9898,78.233)))*43758.5453); vec4 tn = texture2D(uNoise, vTU*.13); diffuseColor.rgb *= (.74+tt*.5)*(.74+tn.g*.5); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.55,1.4,1.2)+.02, smoothstep(.40,.47,max(abs(tf.x),abs(tf.y)))*.55);', roughnessmap_fragment: 'roughnessFactor += tn.r*.16-.06;', normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, tn.r*.004);' } });
}
/** Fresh snow: faint blue hollows, soft lumps and a few glints. */
function snowMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xf1f5fc, roughness: 0.88 });
  return patch(m, { key: 'hutsnow', uniforms: { uNoise: shared.uNoise }, vertHead: 'varying vec3 vWP;', vert: { begin_vertex: 'vWP = (modelMatrix*vec4(position,1.)).xyz;' }, fragHead: 'varying vec3 vWP; uniform sampler2D uNoise;' + GLSL_BUMP,
    frag: { color_fragment: 'vec4 sA = texture2D(uNoise, vWP.xz*.22+vWP.y*.13), sB = texture2D(uNoise, vWP.xz*1.7+vWP.y*.9); diffuseColor.rgb *= mix(vec3(.86,.91,1.), vec3(1.), smoothstep(.3,.6,sA.g*.6+sB.g*.4));', normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, sA.g*.03+sB.g*.006);',
      lights_fragment_end: 'vec3 sc = floor(vWP*150.); float sh = fract(sin(dot(sc, vec3(12.99,78.23,37.72)))*43758.5453); float sg = smoothstep(.94,1.,fract(sh*7.+dot(normalize(vViewPosition), vec3(3.1,5.3,2.7))))*step(.93,sh)*smoothstep(9.,1.5,length(vViewPosition)); reflectedLight.directSpecular += reflectedLight.directDiffuse*sg*2.2;' } });
}

/** One picture sheet for everything painted, so that it is a single material: painting, clock dial, chest front, door lintel, bell strap. */
const ART = { painting: [0, 0, 512, 340], dial: [520, 0, 768, 248], chest: [0, 350, 768, 670], lintel: [0, 690, 768, 800], strap: [784, 0, 912, 1024] };
function artTexture() {
  return canvasTexture(1024, 1024, (g) => {
    const R = rng(5), at = (n, fn) => { const [x0, y0, x1, y1] = ART[n]; g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.translate(x0, y0); fn(x1 - x0, y1 - y0); g.restore(); };
    const poly = (c, p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.fill(); };
    const flower = (x, y, s, petal, core, n = 8) => { for (let i = 0; i < n; i++) { g.save(); g.translate(x, y); g.rotate((i / n) * TAU + 0.2); g.fillStyle = petal; g.beginPath(); g.moveTo(0, -s * 0.18); g.quadraticCurveTo(s * 0.7, -s * 0.34, s * (i % 2 ? 1 : 0.86), 0); g.quadraticCurveTo(s * 0.7, s * 0.34, 0, s * 0.18); g.fill(); g.restore(); } g.fillStyle = core; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + Math.cos(i) * s * 0.17, y + Math.sin(i * 1.05) * s * 0.17, s * 0.13, 0, TAU); g.fill(); } };
    const heartAt = (x, y, s, c) => { g.fillStyle = c; g.beginPath(); heart(0, 0, s).forEach((p) => g.lineTo(x + p.x, y - p.y)); g.fill(); };
    at('painting', (W, Hh) => {
      const sky = g.createLinearGradient(0, 0, 0, Hh * 0.75); [[0, '#3f74ad'], [0.6, '#a9c7da'], [1, '#f4d9b4']].forEach(([k, c]) => sky.addColorStop(k, c)); g.fillStyle = sky; g.fillRect(0, 0, W, Hh);
      poly('#93a9bf', [[0, 215], [60, 170], [120, 200], [190, 160], [260, 205], [350, 165], [430, 200], [512, 150], [512, 260], [0, 260]]);
      poly('#dfe8f0', [[120, 250], [205, 128], [236, 60], [262, 28], [286, 58], [300, 96], [352, 158], [420, 250]]); poly('#7f93aa', [[262, 28], [268, 90], [252, 130], [262, 178], [240, 250], [420, 250], [352, 158], [300, 96], [286, 58]]); poly('#e9f0f5', [[262, 28], [286, 58], [300, 96], [286, 104], [272, 82]]); poly('#e4ecf3', [[300, 128], [352, 158], [420, 250], [330, 250], [312, 190]]);
      for (let i = 0; i < 90; i++) { const x = R.range(150, 380), y = R.range(80, 245); g.strokeStyle = `rgba(${R() < 0.5 ? '255,255,255' : '70,86,110'},.25)`; g.lineWidth = R.range(1, 3); g.beginPath(); g.moveTo(x, y); g.lineTo(x + R.range(6, 18), y + R.range(8, 26)); g.stroke(); }
      poly('#5e7f45', [[0, 240], [140, 226], [300, 250], [512, 222], [512, 340], [0, 340]]); poly('#7ea04f', [[0, 278], [200, 262], [512, 292], [512, 340], [0, 340]]); for (let i = 0; i < 46; i++) { const x = R.range(0, 512), y = R.range(228, 268), h = R.range(12, 30); poly(R() < 0.5 ? '#2f4a33' : '#3d5b3a', [[x - h * 0.3, y], [x, y - h], [x + h * 0.3, y]]); }
      poly('#6b4327', [[330, 300], [330, 274], [386, 274], [386, 300]]); poly('#3d2a1e', [[320, 278], [358, 254], [396, 278]]); g.fillStyle = '#ffdf8a'; g.fillRect(344, 282, 9, 9); g.fillRect(364, 282, 9, 9); for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${R.pick(['255,250,230', '30,30,30', '235,220,120'])},.09)`; g.fillRect(R() * W, R() * Hh, R.range(3, 10), 1.6); }
    });
    at('dial', (W) => { g.fillStyle = '#4a2c18'; g.fillRect(0, 0, W, W); g.fillStyle = '#2c1a0e'; g.beginPath(); g.arc(124, 124, 112, 0, TAU); g.fill(); g.strokeStyle = '#d9b271'; g.lineWidth = 5; g.beginPath(); g.arc(124, 124, 108, 0, TAU); g.stroke(); g.fillStyle = '#f3e8cf'; g.font = 'bold 21px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { g.save(); g.translate(124, 124); g.rotate((i / 12) * TAU); g.fillText(t, 0, -84); g.restore(); }); g.strokeStyle = '#f6ecd6'; g.lineCap = 'round'; for (const [a, l, w] of [[2.2, 46, 9], [-0.7, 70, 6]]) { g.lineWidth = w; g.beginPath(); g.moveTo(124, 124); g.lineTo(124 + Math.sin(a) * l, 124 - Math.cos(a) * l); g.stroke(); } });
    at('chest', (W, Hh) => { g.fillStyle = '#2f5a55'; g.fillRect(0, 0, W, Hh); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '10,30,30' : '150,190,170'},.07)`; g.fillRect(R() * W, R() * Hh, R.range(20, 90), 1.5); } g.strokeStyle = '#b5432f'; g.lineWidth = 12; g.strokeRect(10, 10, W - 20, Hh - 20); for (const x of [40, 400]) { g.fillStyle = '#e6d6ae'; g.fillRect(x, 40, 328, Hh - 80); g.strokeStyle = '#b5432f'; g.lineWidth = 5; g.strokeRect(x + 8, 48, 312, Hh - 96); const cx = x + 164; g.strokeStyle = '#4d7040'; g.lineWidth = 6; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx, 262); g.quadraticCurveTo(cx + s * 30, 190, cx + s * 96, 120); g.stroke(); g.beginPath(); g.moveTo(cx, 240); g.quadraticCurveTo(cx + s * 80, 250, cx + s * 112, 208); g.stroke(); for (const [q, w] of [[60, 178], [88, 226]]) { g.fillStyle = '#5c8449'; g.beginPath(); g.ellipse(cx + s * q, w, 20, 8, -s * 0.7, 0, TAU); g.fill(); } flower(cx + s * 98, 112, 34, '#c23f36', '#f0c34e', 6); flower(cx + s * 114, 206, 22, '#3f68a5', '#f0c34e', 6); } g.beginPath(); g.moveTo(cx, 262); g.lineTo(cx, 120); g.stroke(); flower(cx, 112, 46, '#fbf6ea', '#e0ae3d', 8); heartAt(cx, 250, 44, '#b5342b'); } });
    at('lintel', (W, Hh) => { g.fillStyle = '#94683d'; g.fillRect(0, 0, W, Hh); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${R() < 0.6 ? '30,16,8' : '190,140,90'},.12)`; g.fillRect(R() * W, R() * Hh, R.range(40, 200), R.range(1, 2.5)); } const cut = (dx, c) => { g.save(); g.translate(dx, dx); g.fillStyle = g.strokeStyle = c; g.font = 'bold 84px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('19', 268, 58); g.fillText('12', 500, 58); g.lineWidth = 4; for (const s of [-1, 1]) for (const q of [208, 268, 328]) { g.beginPath(); g.moveTo(384 + s * q, 55 - 26); g.lineTo(384 + s * (q + 26), 55); g.lineTo(384 + s * q, 55 + 26); g.lineTo(384 + s * (q - 26), 55); g.closePath(); g.stroke(); } g.restore(); }; cut(3, 'rgba(245,205,150,.6)'); cut(0, '#1d0f08'); heartAt(387, 58, 74, 'rgba(245,205,150,.6)'); heartAt(384, 55, 74, '#c22c22'); });
    at('strap', (W, Hh) => { g.fillStyle = '#2a1a12'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#7c1f1c'; g.fillRect(14, 0, W - 28, Hh); for (let y = 0; y < Hh; y += 16) { g.fillStyle = '#efe0bd'; for (const x of [16, W - 28]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 12, y + 8); g.lineTo(x, y + 16); g.fill(); } } for (let i = 0; i < 8; i++) { const y = 64 + i * 128; if (i % 2) heartAt(64, y, 46, '#f1cf6a'); else flower(64, y, 34, '#fbf7ec', '#e8b53d', 8); g.fillStyle = '#6f9a5b'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(64 + s * 16, y + 62, 13, 5, s * 0.6, 0, TAU); g.fill(); } } });
  });
}
/** Point a 0..1 texture at one part of the picture sheet. */
const art = (geo, n) => { const [x0, y0, x1, y1] = ART[n], uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, lerp(x0 + 2, x1 - 2, uv.getX(i)) / 1024, 1 - lerp(y1 - 2, y0 + 2, uv.getY(i)) / 1024); return geo; };

/** Cut ends of logs: fresh on the left half, weathered on the right. */
const endTexture = () => { const t = canvasTexture(512, 256, (g) => { const R = rng(12); for (const [ox, a, b, c] of [[0, '#d9ac74', '#8d5a30', '60,32,14'], [256, '#7a6048', '#3b2a1e', '24,14,8']]) { g.save(); g.translate(ox, 0); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); g.fillStyle = a; g.fillRect(0, 0, 256, 256); const cx = 122, cy = 134; for (let r = 4, i = 0; r < 190; r += R.range(3, 7), i++) { g.strokeStyle = i % 4 ? `rgba(${c},.28)` : b; g.globalAlpha = 0.55; g.lineWidth = R.range(1, 2.6); g.beginPath(); for (let k = 0; k <= 40; k++) { const t = (k / 40) * TAU, q = r * (1 + (noise2(Math.cos(t) * 1.5 + 9, Math.sin(t) * 1.5 + 9 + r * 0.01) - 0.5) * 0.22); g.lineTo(cx + Math.cos(t) * q, cy + Math.sin(t) * q); } g.stroke(); } g.globalAlpha = 1; for (let i = 0; i < 6; i++) { const t = i * 1.1 + R(), l = R.range(40, 105); g.strokeStyle = `rgba(${c},.75)`; g.lineWidth = R.range(1.5, 3.5); g.beginPath(); g.moveTo(cx + Math.cos(t) * 8, cy + Math.sin(t) * 8); g.lineTo(cx + Math.cos(t + 0.06) * l, cy + Math.sin(t + 0.06) * l); g.stroke(); } g.restore(); } }); t.wrapS = THREE.RepeatWrapping; return t; };
/** Checked bed linen, red on white, with fine lines between the big squares. */
const linenTexture = () => { const t = canvasTexture(256, 256, (g) => { g.fillStyle = '#f5efe3'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#b3262b'; for (const [a, w, o] of [[0, 52, 0.62], [128, 52, 0.62], [70, 6, 0.55], [84, 6, 0.55], [100, 6, 0.55], [198, 6, 0.55], [212, 6, 0.55], [228, 6, 0.55]]) { g.globalAlpha = o; g.fillRect(a, 0, w, 256); g.fillRect(0, a, 256, w); } g.globalAlpha = 0.1; g.fillStyle = '#fff'; for (let i = 0; i < 256; i += 4) { g.fillRect(i, 0, 2, 256); g.fillRect(0, i, 256, 2); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
/** Rag rug woven from old shirts. */
const ragTexture = () => canvasTexture(1024, 512, (g, W, Hh) => { const R = rng(33), cols = ['#8f2f2c', '#e2d3b0', '#3d5a73', '#b98a4c', '#54704d', '#e9dfc8', '#6b3442', '#2f3f4d']; let x = 0, i = 0; while (x < W) { const w = R.pick([18, 26, 40, 58]), c = cols[(i++ * 5 + (i >> 1)) % cols.length]; for (let q = x; q < x + w; q += 9) for (let y = 0; y < Hh; y += 17) { g.fillStyle = c; g.fillRect(q, y, 9, 17); g.fillStyle = `rgba(${R() < 0.5 ? '255,245,220' : '10,5,5'},${R.range(0.05, 0.26)})`; g.beginPath(); g.ellipse(q + 4.5, y + 8.5, 4, 8, 0.25, 0, TAU); g.fill(); g.fillStyle = 'rgba(12,6,4,.2)'; g.fillRect(q, y + ((q / 9 | 0) % 2) * 8 + 7, 9, 2.6); g.fillStyle = 'rgba(12,6,4,.12)'; g.fillRect(q + 8, y, 1.2, 17); } x += w; } });
/** Lamplight behind curtains, as seen from outside. */
const lightTexture = () => canvasTexture(256, 256, (g) => { const b = g.createRadialGradient(128, 150, 10, 128, 140, 190); [[0, '#ffe0a0'], [0.4, '#ffb75c'], [1, '#c8621e']].forEach(([k, c]) => b.addColorStop(k, c)); g.fillStyle = b; g.fillRect(0, 0, 256, 256); for (const s of [0, 1]) { g.save(); if (s) { g.translate(256, 0); g.scale(-1, 1); } g.fillStyle = 'rgba(150,38,22,.62)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(118, 0); g.quadraticCurveTo(96, 120, 34, 160); g.quadraticCurveTo(46, 210, 58, 256); g.lineTo(0, 256); g.fill(); g.strokeStyle = 'rgba(80,14,8,.35)'; g.lineWidth = 5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(12 + i * 18, 0); g.quadraticCurveTo(10 + i * 14, 110, 5 + i * 6, 160); g.stroke(); } g.restore(); } });

/** Everything the hut needs that the farm did not. */
function hutMaterials(M, env, snow) {
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o }), room = (o, k = 0.4) => std({ envMap: env, envMapIntensity: k, ...o });
  const glow = (o, base) => { const m = std({ emissive: 0xffffff, emissiveIntensity: base, ...o }); m.userData.base = base; return m; }, end = endTexture(), linen = linenTexture();
  const m = {
    log: timber(0x6e4529, { tone: 0.42, weather: 0.5, relief: 4.5, crack: 1, rough: 0.88 }), shingle: timber(0x6d6258, { tone: 0.6, weather: 0.8, relief: 4, crack: 0.8, rough: 0.95 }), split: timber(0xd29a5c, { tone: 0.5, relief: 3.5 }),
    wall: timber(0xc4a47a, { env, k: 0.36, tone: 0.22, relief: 1.5, crack: 0.35 }), beam: timber(0x5e4431, { env, k: 0.42, tone: 0.3, relief: 3, crack: 0.5 }), floor: timber(0x9a7c58, { env, k: 0.5, tone: 0.42, relief: 1.8, crack: 0.6, rough: 0.6 }), door: timber(0x9a6a3e, { tone: 0.3, relief: 2.5, crack: 0.7 }), bark: timber(0x55402f, { tone: 0.5, relief: 9, crack: 1, weather: 0.35, rough: 1 }), pine: timber(0xcf9c62, { env, k: 0.42, tone: 0.2, relief: 1.2, crack: 0.3, rough: 0.6 }),
    granite: granite(0x9da0a4, 0.85), hearth: granite(0x6b6865, 0), mortar: detail(std({ color: 0x4d4a48, roughness: 1 }), { scale: 4, amount: 0.5, relief: 4 }), snow: snow || snowMaterial(), red: M.red.clone(), trim: detail(std({ color: 0xe8dfca, roughness: 0.6 }), { scale: 3, amount: 0.2, relief: 0.6 }),
    tile: glaze(0x2c5b41, env), bronze: detail(room({ color: 0x6a4a2c, roughness: 0.42, metalness: 0.75 }, 0.9), { scale: 6, amount: 0.6, relief: 1.6 }), art: room({ map: artTexture(), roughness: 0.55, side: THREE.DoubleSide }), end: patch(std({ map: end, bumpMap: end, bumpScale: 1.4 }), { key: 'logend', vertHead: 'varying vec2 vTU;', vert: { begin_vertex: 'vTU = uv;' }, fragHead: 'varying vec2 vTU;', frag: { map_fragment: 'float et = fract(sin(floor(vTU.x)*12.9898)*43758.5453), eu = fract(et*7.31); diffuseColor.rgb *= mix(vec3(.50,.44,.40), vec3(1.05,1.,.95), et)*mix(vec3(1.), vec3(1.,.86,.70), eu);' } }), linen: room({ map: linen, roughness: 1, side: THREE.DoubleSide }, 0.5), rag: room({ map: ragTexture(), roughness: 1 }), 
    rind: detail(room({ color: 0xc58a3c, roughness: 0.6 }, 0.45), { scale: 5, amount: 0.5, relief: 1.6 }), cheese: detail(room({ color: 0xf2d27a, roughness: 0.55 }, 0.5), { scale: 4, amount: 0.12, relief: 0.8 }), crust: detail(room({ color: 0xb06a2c, roughness: 0.75 }), { scale: 7, amount: 0.7, relief: 3 }), bone: detail(room({ color: 0xcdb999, roughness: 0.55 }), { scale: 6, amount: 0.45, relief: 1.5 }),
    leather: detail(room({ color: 0x5a3520, roughness: 0.55 }, 0.5), { scale: 5, amount: 0.4, relief: 1 }), loden: M.cloth(0x46583f, M.weaveMaps.map), grey: M.cloth(0x7b7d80, M.weaveMaps.map), enamel: room({ color: 0x2f5d8f, roughness: 0.22 }, 0.8), iron: detail(room({ color: 0x232326, roughness: 0.55, metalness: 0.4 }, 0.6), { scale: 4, amount: 0.5, relief: 0.8 }), rope: std({ color: 0xa48a60, roughness: 1 }),
    windows: glow({ color: 0x1c0f06, roughness: 0.25, emissiveMap: lightTexture(), transparent: true, opacity: 0.86 }, 1.5), lantern: glow({ color: 0x3a1c08, emissive: 0xffa23e }, 5), fire: glow({ color: 0x120806, emissive: 0xff7a26 }, 3),
  };
  m.red.color.set(0xe8301f); m.windows.userData.noCast = m.lantern.userData.noCast = true; for (const n of ['windows', 'lantern', 'fire']) m[n].emissiveIntensity = m[n].userData.base;
  patch(m.fire, { key: 'hutfire', uniforms: { uTime: shared.uTime, uNoise: shared.uNoise }, vertHead: 'varying vec2 vTU;', vert: { begin_vertex: 'vTU = uv;' }, fragHead: 'varying vec2 vTU; uniform sampler2D uNoise; uniform float uTime;', frag: { emissivemap_fragment: 'float fn = texture2D(uNoise, vec2(vTU.x*.20, vTU.y*.13-uTime*.17)).r*.6 + texture2D(uNoise, vec2(vTU.x*.46+.3, vTU.y*.30-uTime*.33)).g*.4, fb = smoothstep(.28,.72, fn*1.25-.32*vTU.y*vTU.y + .12-abs(vTU.x-.5)*.35); totalEmissiveRadiance *= mix(vec3(.10,.03,.01), vec3(1.,1.15,1.4), fb*fb) + vec3(.35,.12,.02)*smoothstep(.35,.0,vTU.y);' } });
  return m;
}

// ---- The hut ----

/**
 * Adds the hut to level.scene and its colliders to level.physics, and returns the Kit with the handles listed at the end.
 * `snow` is optional: the material of the level's own snow, so that roof and drifts match the ground.
 */
export function buildHut(level, M, { x, y, z, yaw = 0, snow }) {
  const k = new Kit(level.physics, { x, y, z, yaw }), W = hutMaterials(M, level.env, snow), R = rng(1912);
  walls(k, W, R); base(k, W, R); openings(k, W, M); const roof = roofs(k, W, R); chimney(k, W, R);
  yard(k, W, M, R); stove(k, W, M, R); furniture(k, W, M, R); onWalls(k, W, M); beams(k, W, M);
  k.finish(level.scene); door(k, W); bells(k, W, M); clock(k, W, M); soften(k); drifts(k, W);

  // Handles for the level. The leaf opens inwards with a negative angle (-1.75 is wide open); bells swing about their group's local x.
  const at = (v) => k.world(...v), S = H.stove, B = H.bench;
  k.doorAt = k.world(0, H.floor + 0.35, H.F + 0.1); k.seat = { pos: k.world(H.seat.x, H.floor, H.seat.z), yaw: yaw + H.seat.yaw };
  k.bench = k.world(-2.45, B.y + 0.04, S.z1 + B.d / 2); k.warm = [{ pos: k.bench.clone(), r: 0.95 }, { pos: k.world(S.x1 + 0.35, H.floor, S.fire[1] + 0.15), r: 1.0 }, { pos: k.world(-2.7, S.top, -1.9), r: 0.9 }, { pos: k.world(-1.9, H.floor, -0.35), r: 0.9 }];
  k.woods = W; k.glow = [W.windows, W.lantern, W.fire].map((mat) => ({ mat, base: mat.userData.base })); k.fire = k.world(S.x1 + 0.08, S.fire[0], S.fire[1]); k.lamp = k.world(H.lamp[0], H.lamp[1] - 0.12, H.lamp[2]);
  halo(level, at(H.lamp), 0.9); halo(level, k.world(-0.98, 2.0, H.F + 0.2), 0.7);
  k.chimney = k.world(H.chimney.x, H.chimney.y, H.chimney.z); k.saucer = k.world(-1.28, H.floor + 0.02, -0.42);
  // Under the snow lip, over the bench, the woodpiles and the big drift. The last four are round the sides.
  k.eaves = [[-3.35, 1], [-2.75, 1], [-2.2, 1], [-1.6, 1], [-1.0, 1], [0.98, 1], [1.55, 1], [2.15, 1], [2.75, 1], [3.35, 1], [3.75, -1], [3.1, -1], [-3.75, -1], [-3.05, -1]].map(([lx, s]) => { const p = roof.lip(lx, s); return k.world(lx, p.y, p.z); });
  k.inside = (p) => { const dx = p.x - x, dz = p.z - z, c = Math.cos(yaw), s = Math.sin(yaw), lx = dx * c - dz * s, lz = dx * s + dz * c, ly = p.y - y; return ly > -0.5 && ly < roofUnder(lz) + 0.1 ? smooth(-0.3, 0.45, Math.min(H.ix - Math.abs(lx), H.iz - Math.abs(lz))) : 0; };
  return k;
}

/** Courses of squared logs with crossed corners, a lining of boards inside, and one box collider per solid stretch of wall. */
function walls(k, W, R) {
  const { X, F, ix, iz, base: y0, log: lh, top, sill, head, door: [d0, d1, dh], windows: [wa, wb], side } = H, th = 0.27, N = Math.round((top - y0) / lh);
  const front = [[d0, d1, 0, dh], [...wa, sill, head], [...wb, sill, head]], right = [[-side[1], -side[0], sill, head]]; // along the +X wall the run is mirrored: it goes from +z to -z
  // `run` lays one course between two points of a wall, broken by the openings
  const run = (half, holes, y) => { let segs = [[-half, half]]; for (const [a, b, lo, hi] of holes) if (y + lh / 2 > lo && y + lh / 2 < hi) segs = segs.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]])); return segs.filter(([p, q]) => q - p > 0.02); };
  const face = [[0, F, X, front, 0], [0, -F, X, [], Math.PI], [X, 0, F, right, Math.PI / 2], [-X, 0, F, [], -Math.PI / 2]];
  for (const [fx, fz, half, holes, ry] of face) {
    const ux = Math.cos(ry), uz = -Math.sin(ry), nx = Math.sin(ry), nz = Math.cos(ry), gable = !!fx, lay = (mat, geo, u, y, inset) => k.add(mat, geo, fx + ux * u - nx * inset, y, fz + uz * u - nz * inset, 0, ry, 0);
    for (let i = 0; i < N + (gable ? 6 : 0); i++) {
      const y = y0 + i * lh, up = i >= N, reach = up ? Math.min(half, (H.ridge - y) / H.pitch) : half + 0.17 + (i % 2) * 0.035 + R() * 0.02; if (reach < 0.15) continue;
      for (const [p, q] of run(reach, holes, y)) { lay(W.log, stick(q - p, lh + 0.012, th, 0.05, 0.02), (p + q) / 2, y + lh / 2, th / 2 + R.range(-0.008, 0.008)); if (!up) for (const [s, e] of [[-1, p], [1, q]]) if (Math.abs(e) > half) { const c = new THREE.PlaneGeometry(th - 0.03, lh - 0.035), uv = c.attributes.uv; for (let n = 0; n < 4; n++) uv.setXY(n, (serial % 61) + 0.53 + uv.getX(n) * 0.44, 0.06 + uv.getY(n) * 0.88); c.rotateY((s * Math.PI) / 2); lay(W.end, c, e + s * 0.004, y + lh / 2, th / 2); } }
    }
    // Lining: broad honey-coloured boards, level with the logs outside
    const hin = gable ? iz : ix, off = gable ? X - ix : F - iz; for (let y = y0 - 2 * lh; y < H.ridge; y += lh) { const reach = gable ? Math.min(hin, (H.ridge - y) / H.pitch) : hin; if (!gable && y > top + 0.1) break; if (reach < 0.1) continue; for (const [p, q] of run(reach, holes, y)) lay(W.wall, stick(q - p, lh, 0.03, 0.013), (p + q) / 2, y + lh / 2, off + 0.005); }
    // Colliders: whole columns between the openings, then the bits above and below them
    let a = -half; const solid = (p, q, lo, hi) => { if (q - p < 0.01) return; const u = (p + q) / 2, m = 0.15; k.solid(gable ? 0.3 : q - p, gable ? q - p : 0.3, fx + ux * u - nx * m, fz + uz * u - nz * m, hi, lo); };
    for (const [p, q, lo, hi] of [...holes].sort((m, n) => m[0] - n[0])) { solid(a, p, -0.6, top); if (lo > 0) solid(p, q, -0.6, lo); solid(p, q, hi, top); a = q; } solid(a, half, -0.6, top);
    if (gable) for (const s of [-1, 1]) k.solid(0.3, F, fx - nx * 0.15, (s * F) / 2, s > 0 ? [H.ridge, 3.0] : [3.0, H.ridge], top - 0.1);
  }
}

/** Knee-high granite in rough courses, the floor, and a slab for a doorstep. */
function base(k, W, R) {
  const { X, F, base: y1, floor: fl } = H, hw = 0.68; let seed = 1;
  for (const [a, b, c, d] of [[-X, X, -F, -F + 0.24], [-X, -hw, F - 0.24, F], [hw, X, F - 0.24, F], [-X, -X + 0.24, -F, F], [X - 0.24, X, -F, GAP.z - GAP.w / 2], [X - 0.24, X, GAP.z + GAP.w / 2, F]]) k.add(W.mortar, boxGeo(b - a, y1 + 0.58, d - c), (a + b) / 2, (y1 - 0.62) / 2, (c + d) / 2);
  for (const [ax, az, bx, bz] of [[-X, F, -hw + 0.04, F], [hw - 0.04, F, X, F], [X, F, X, -F], [X, -F, -X, -F], [-X, -F, -X, F]]) {
    const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, ry = Math.atan2(-dz, dx);
    for (let c = az === bz && az > 0 ? 0 : 1; c < 3; c++) for (let t = c % 2 ? -0.1 : 0.04; t < L - 0.12;) {
      const w = Math.min(R.range(0.32, 0.62), L - t + 0.08), h = [0.3, 0.25, 0.22][c]; let m = t + w / 2, v = w; if (c > 0 && ax === X && bx === X) { /* beside the gap the stones are shorter */ const a = az + dz * m - w / 2, b = a + w, g0 = GAP.z - GAP.w / 2, g1 = GAP.z + GAP.w / 2; if (b > g0 && a < g1) { const p = g0 - a, q = b - g1, z = p > q ? a + p / 2 : b - q / 2; v = Math.max(p, q) + 0.02; m = (z - az) / dz; } }
      const at = [ax + dx * m + dz * -0.02, [-0.02, 0.24, 0.455][c] + R.range(-0.01, 0.01), az + dz * m, R.range(-0.05, 0.05), ry + R.range(-0.05, 0.05), R.range(-0.04, 0.04)]; if (v > 0.07) k.add(W.granite, boulder(v, h, 0.26, seed), ...at); seed++; t += w * 0.96;
    }
  }
  k.add(W.mortar, boxGeo(0.24, y1 + 0.02 - GAP.h, GAP.w + 0.02), X - 0.12, (y1 + GAP.h) / 2, GAP.z); k.add(W.dark ||= new THREE.MeshBasicMaterial({ color: 0x0b0705 }), boxGeo(0.01, GAP.h + 0.3, GAP.w + 0.02), X - 0.225, GAP.h / 2 - 0.14, GAP.z);
  k.solid(H.ix * 2 + 0.4, H.iz * 2 + 0.4, 0, 0, fl, -0.6); k.add(W.mortar, boxGeo(H.ix * 2, 0.04, H.iz * 2), 0, fl - 0.065, 0); for (let i = 0; i < 25; i++) { const z = -2.4 + i * 0.2, cut = R.range(-1.6, 1.8); for (const [a, b] of [[-H.ix, cut], [cut + 0.004, H.ix]]) bar(k, W.floor, b - a, 0.05, 0.196, (a + b) / 2, fl - 0.05, z, { c: 0.005 }); }
  k.box(W.beam, 1.24, 0.16, 0.36, 0, fl - 0.16, 2.67, { solid: false }); k.solid(1.24, 0.5, 0, 2.7, fl, -0.6); k.add(W.granite, boulder(1.75, 0.24, 0.66, 77, 6, 7), 0, 0.0, 3.16, 0, 0.03, 0); k.solid(1.62, 0.6, 0, 3.16, 0.11, -0.4);
  for (const [a, b, c, d] of [[-3.25, -0.62, 2.46, 2.5], [0.62, 3.25, 2.46, 2.5], [-3.25, 3.25, -2.5, -2.46]]) bar(k, W.beam, b - a, 0.1, 0.04, (a + b) / 2, fl, (c + d) / 2); for (const s of [-1, 1]) bar(k, W.beam, 0.04, 0.1, 5, s * 3.23, fl, 0);
}

/** One window, seen from outside with its middle at x = 0, sill at y = 0, and the face of the logs at z = 0. The inside is at z = -0.3. */
function window_(k, W, M, w, h) {
  const z = -0.13, o = { solid: false }; for (const s of [-1, 1]) { bar(k, W.trim, 0.06, h, 0.06, s * (w / 2 - 0.03), 0, z); bar(k, W.trim, 0.03, h, 0.26, s * (w / 2 - 0.012), 0, -0.165); bar(k, W.trim, 0.07, h + 0.12, 0.035, s * (w / 2 + 0.03), -0.05, 0.012); }
  for (const y of [0, h - 0.06]) bar(k, W.trim, w, 0.06, 0.06, 0, y, z); bar(k, W.trim, w + 0.13, 0.07, 0.04, 0, h - 0.005, 0.014); bar(k, W.trim, w, 0.03, 0.26, 0, h - 0.018, -0.165); bar(k, W.trim, 0.035, h, 0.04, 0, 0, z); bar(k, W.trim, w, 0.03, 0.035, 0, h * 0.6, z);
  bar(k, W.log, w + 0.24, 0.05, 0.2, 0, -0.05, 0.06); k.add(W.snow, snowCap(w + 0.16, 0.17, 0.085, w * 10), 0, 0, 0.075); bar(k, W.pine, w + 0.12, 0.035, 0.22, 0, -0.02, -0.26); k.add(W.windows, new THREE.PlaneGeometry(w - 0.1, h - 0.1), 0, h / 2, z - 0.012); k.add(M.pane, new THREE.PlaneGeometry(w - 0.1, h - 0.1), 0, h / 2, z - 0.02, 0, Math.PI, 0);
  for (const s of [-1, 1]) shutter(k, W, M, s * (w / 2 + 0.285), h, s);
  // Checked curtains, tied back
  k.beam(M.brass, [-w / 2 - 0.12, h + 0.06, -0.37], [w / 2 + 0.12, h + 0.06, -0.37], 0.016); for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(0.36, h + 0.02, 20, 8), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = Math.exp(-(((y + 0.13) / 0.2) ** 2)), x = p.getX(i) - s * 0.18; uv.setXY(i, uv.getX(i) * 1.3, uv.getY(i) * 2.2); p.setXYZ(i, x * (1 - 0.5 * t), y, Math.sin(p.getX(i) * 62) * (0.018 + 0.01 * t)); } g.computeVertexNormals(); k.add(W.linen, g, s * (w / 2 + 0.06), h / 2 + 0.05, -0.36, 0, Math.PI); }
  k.add(W.linen, (() => { const g = new THREE.PlaneGeometry(w + 0.16, 0.16, 40, 1), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { p.setZ(i, Math.sin(p.getX(i) * 48) * 0.014); uv.setXY(i, uv.getX(i) * 3.4, uv.getY(i) * 0.5); } g.computeVertexNormals(); return g; })(), 0, h - 0.02, -0.385, 0, Math.PI, 0);
}
/** Red shutter with a heart. */
function shutter(k, W, M, x, h, s, z = 0.035) {
  const w = 0.42, H2 = h + 0.04; k.add(W.red, cutout(rect(w, H2, -0.02), [[0, h * 0.7, 0.17]], 0.028, { uv: 1.55 }), x, 0, z); for (const y of [0.06, h - 0.13]) k.box(W.red, w - 0.04, 0.07, 0.022, x, y, z + 0.022, { solid: false, uv: 1.55 }); k.add(W.mortar, new THREE.PlaneGeometry(0.2, 0.2), x, h * 0.7, z - 0.02);
  for (const y of [0.09, h - 0.1]) k.box(M.black, 0.2, 0.022, 0.008, x - s * (w / 2 - 0.08), y, z + 0.036, { solid: false });
}

function openings(k, W, M) {
  const h = H.head - H.sill, [d0, d1, dh] = H.door, fl = H.floor; for (const [a, b] of H.windows) { put(k, [(a + b) / 2, H.sill, H.F], [0, 0, 0], (s) => window_(s, W, M, b - a, h)); k.solid(b - a, 0.08, (a + b) / 2, H.F - 0.14, H.head, H.sill, 0, 'nocam'); }
  const [a, b] = H.side; put(k, [H.X, H.sill, (a + b) / 2], [0, Math.PI / 2, 0], (s) => window_(s, W, M, b - a, h)); k.solid(0.08, b - a, H.X - 0.14, (a + b) / 2, H.head, H.sill, 0, 'nocam');
  // At the back the shutters are closed for the winter. Light shows through the hearts.
  put(k, [0.7, H.sill, -H.F], [0, Math.PI, 0], (s) => { for (const q of [-1, 1]) { shutter(s, W, M, q * 0.215, h, q, 0.045); s.add(W.windows, new THREE.PlaneGeometry(0.2, 0.2), q * 0.215, h * 0.7, 0.028); } for (const q of [-1, 1]) bar(s, W.trim, 0.07, h + 0.12, 0.06, q * 0.47, -0.05, 0.02); bar(s, W.trim, 1.0, 0.07, 0.06, 0, h + 0.03, 0.02); bar(s, W.log, 1.12, 0.05, 0.16, 0, -0.08, 0.06); s.add(W.snow, snowCap(1.04, 0.15, 0.08, 4), 0, -0.03, 0.075); });
  // Door frame, and a lintel with the year it was built
  for (const s of [-1, 1]) { bar(k, W.beam, 0.07, dh - fl, 0.34, s * (d1 - 0.03), fl, 2.66); bar(k, W.log, 0.13, dh - 0.02, 0.05, s * (d1 + 0.06), 0.06, H.F + 0.015, { c: 0.015 }); } bar(k, W.beam, d1 - d0, 0.07, 0.34, 0, dh - 0.06, 2.66); bar(k, W.log, 1.6, 0.24, 0.07, 0, dh - 0.02, H.F + 0.02, { c: 0.02 }); k.add(W.art, art(new THREE.PlaneGeometry(1.42, 0.19), 'lintel'), 0, dh + 0.1, H.F + 0.058);
}

/** The door leaf hangs on its own hinge on the right-hand side, so that the stove is in view as it opens. It is not part of the merged walls. */
function door(k, W) {
  const g = new THREE.Group(), l = new Kit(null), [d0, d1, dh] = H.door, w = d1 - d0 - 0.1, h = dh - H.floor - 0.08, n = 5, pw = w / n, o = { solid: false }, knob = [[0, 0.05], [0.026, 0.045], [0.03, 0.02], [0.012, 0.01], [0.012, 0]];
  for (let i = 0; i < n; i++) if (i !== 2) bar(l, W.door, pw - 0.004, h, 0.05, -(i + 0.5) * pw, 0, 0, { c: 0.008 }); l.add(W.door, cutout(rect(pw - 0.004, h), [[0, h * 0.74, 0.17]], 0.05, { up: true }), -2.5 * pw, 0, 0); l.add(W.windows, new THREE.PlaneGeometry(0.2, 0.2), -2.5 * pw, h * 0.74, -0.012); l.add(W.beam, new THREE.PlaneGeometry(0.2, 0.2), -2.5 * pw, h * 0.74, -0.02, 0, Math.PI, 0);
  for (const y of [0.22, h - 0.36]) { bar(l, W.beam, w - 0.08, 0.12, 0.03, -w / 2, y, -0.04); l.box(W.iron, w * 0.72, 0.045, 0.01, -w * 0.37, y + 0.04, 0.03, o); l.add(W.iron, new THREE.CircleGeometry(0.05, 14), -w * 0.73, y + 0.062, 0.036); } spar(l, W.beam, [-0.12, 0.36, -0.04], [-w + 0.14, h - 0.36, -0.04], 0.11, 0.028);
  for (const s of [-1, 1]) l.add(W.iron, lathe(knob, 14), -w + 0.1, 0.98, s * 0.025, (s * Math.PI) / 2); l.box(W.iron, 0.07, 0.2, 0.008, -w + 0.1, 0.88, 0.028, o);
  l.finish(g); g.position.set(d1 - 0.05, H.floor + 0.012, H.iz + 0.03); k.group.add(g); k.leaf = g; k.doorCol = k.solid(d1 - d0, 0.14, 0, H.iz + 0.03, dh, -0.2);
}

/** Boards, rafters, shingles held down with poles and stones, and one thick soft sheet of snow that hangs over the eaves. */
function roofs(k, W, R) {
  const { ridge, pitch, slab, eave: ze, verge: xe, snow: T0, ix, iz, X, F, chimney: C } = H, L = Math.hypot(1, pitch), rt = (z) => ridge + slab - pitch * Math.abs(z);
  // A bar lying on the slope: `run` is measured down the slope, `lift` straight up from the underside of the roof
  const on = (mat, w, th, run, x, s, z, lift, o = {}) => bar(k, mat, w, th, run, x, roofUnder(z) + lift - th / 2, s * z, { ...o, rx: s * TILT });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 20; i++) on(W.log, xe * 2 - 0.06, 0.03, 0.2, 0, s, 0.1 + i * 0.1825, 0.03); for (let i = 0; i < 14; i++) on(W.wall, ix * 2 + 0.06, 0.02, 0.197, 0, s, 0.09 + i * 0.1785, 0.0);
    k.add(W.mortar, boxGeo(xe * 2 - 0.12, 0.1, (ze - 0.03) * L), 0, roofUnder(ze / 2) + 0.1, (s * ze) / 2, s * TILT);
    for (let i = 0; i <= 8; i++) { const x = -3.8 + i * 0.95; on(W.log, 0.1, 0.13, (ze - F + 0.16) * L, x, s, (ze + F) / 2 - 0.09, -0.06, { c: 0.015 }); if (Math.abs(x) < ix) on(W.beam, 0.1, 0.13, (iz - 0.02) * L, x, s, iz / 2, -0.09, { c: 0.015 }); }
    bar(k, W.log, xe * 2 - 0.1, 0.2, 0.2, 0, 2.8, s * (F - 0.12), { c: 0.02 }); for (const e of [-1, 1]) for (const z of [s * 1.35, s * 0.001 || 0]) bar(k, W.log, 0.6, 0.18, 0.18, e * (X + 0.22), roofUnder(z) - 0.2, z, { c: 0.02 });
    // Shingles where the snow does not reach: two layers along the eaves, and up both gable edges
    for (let l = 0; l < 2; l++) for (let x = -xe; x < xe - 0.05;) { const w = R.range(0.14, 0.26); on(W.shingle, w - 0.008, 0.026, 0.5, x + w / 2, s, ze - 0.17 - l * 0.05 + R.range(-0.012, 0.012), 0.155 + l * 0.032, { c: 0.004 }); x += w; }
    for (const e of [-1, 1]) for (let i = 0; i < 17; i++) for (let j = 0; j < 3; j++) on(W.shingle, 0.172, 0.022, 0.36, e * (xe - 0.09 - j * 0.18) + R.range(-0.006, 0.006), s, 0.12 + i * 0.21, 0.185 + R.range(-0.006, 0.006) - (i % 2) * 0.004, { c: 0.004 });
    for (const e of [-1, 1]) { on(W.log, 0.045, 0.26, ze * L, e * (xe + 0.01), s, ze / 2, 0.06, { c: 0.012 }); on(W.shingle, 0.09, 0.08, (ze - 0.25) * L, e * (xe - 0.2), s, ze / 2 + 0.05, 0.25, { c: 0.035 }); }
  }
  // The undersides are set a little into the boards, which leaves a jumping cat some headroom
  for (const s of [-1, 1]) {
    const sl = (w, x, a, b, ta, tb) => { const u = [roofUnder(a) + 0.12, roofUnder(b) + 0.12], t = [ta, tb]; k.solid(w, b - a, x, (s * (a + b)) / 2, s > 0 ? t : t.reverse(), s > 0 ? u : u.reverse()); };
    sl(xe * 2 - 0.6, 0, 0, 0.7, rt(0) + 0.29, rt(0.7) + 0.405); sl(xe * 2 - 0.6, 0, 0.7, 3.3, rt(0.7) + 0.405, rt(3.3) + 0.44); sl(xe * 2 - 0.6, 0, 3.3, ze + 0.18, rt(3.3) + 0.44, rt(ze) + 0.29); for (const e of [-1, 1]) { sl(0.2, e * (xe - 0.08), 0, ze, rt(0) + 0.05, rt(ze) + 0.05); sl(0.16, e * (xe - 0.24), 0, ze, rt(0) + 0.2, rt(ze) + 0.2); }
  }
  // Stones: a row up each gable edge, and a few poking out of the snow
  const stones = []; let seed = 300; for (const e of [-1, 1]) for (const z of [-3.15, -2.3, -1.45, -0.6, 0.65, 1.5, 2.35, 3.2]) stones.push([e * (xe - 0.24) + R.range(-0.04, 0.04), z + R.range(-0.1, 0.1), R.range(0.24, 0.34), 0]); for (const [a, b] of [[-1.7, 2.7], [0.3, 1.9], [2.2, 2.35], [2.6, -2.5], [0.9, -2.8]]) stones.push([a, b, 0.4, 0.2]);
  for (const [a, b, w, up] of stones) { const s = Math.sign(b); k.add(W.granite, boulder(w, w * 0.62, w * 1.15, seed++, 4, 3), a, rt(b) + 0.08 + up, b, s * TILT, R.range(-0.5, 0.5), 0); k.add(W.snow, snowCap(w * 0.86, w * 0.95, 0.09, seed), a, rt(b) + 0.08 + w * 0.27 + up, b, s * TILT * 0.8); }

  // The snow. It thins out along a wavy line near the gable edges, sags round the stones and melts back from the chimney.
  const edge = (e, z) => xe - 0.2 - 0.3 * noise2(z * 1.15 + e * 20 + 40, 3), thick = (x, z) => {
    const d = edge(Math.sign(x), z) - Math.abs(x), f = Math.sqrt(Math.max(0, 1 - (1 - clamp(d / 0.4)) ** 2)), c = Math.max(Math.abs(x - C.x), Math.abs(z - C.z)) - 0.36; let t = T0 * (0.76 + 0.5 * fbm(x * 0.75 + 9, z * 0.75 + 9, 3)) * lerp(0.2, 1, smooth(0.0, 0.5, c));
    for (const [a, b, , up] of stones) if (up) t -= 0.12 * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / 0.05); return t * f;
  };
  const LIP = 7, lipAt = (x, s, j) => { const t = thick(x, s * ze), f = clamp(t / 0.2), a = lerp(Math.PI / 2, -Math.PI / 2, j / LIP), out = 0.23 + 0.08 * noise2(x * 1.7 + 60 + s, 8); return { y: rt(ze) + t / 2 + (t / 2 + 0.035 * f) * Math.sin(a) - 0.07 * f * Math.cos(a), z: s * (ze + out * f * Math.cos(a)) }; };
  const nu = 96, ns = 64, prof = [], pos = [], uv = [], idx = []; prof.push((x) => [rt(ze) - 0.02, -ze + 0.16]); for (let j = LIP; j > 0; j--) prof.push((x) => { const p = lipAt(x, -1, j); return [p.y, p.z]; }); for (let j = 0; j <= ns; j++) { const z = lerp(-ze, ze, j / ns); prof.push((x) => [ridge + slab - pitch * (Math.sqrt(z * z + 0.1) - 0.02) + thick(x, z), z]); } for (let j = 1; j <= LIP; j++) prof.push((x) => { const p = lipAt(x, 1, j); return [p.y, p.z]; }); prof.push(() => [rt(ze) - 0.02, ze - 0.16]);
  const np = prof.length; for (let i = 0; i <= nu; i++) { const q = i / nu, u = Math.sin((q - 0.5) * Math.PI) * 0.6 + (q * 2 - 1) * 0.4; prof.forEach((fn) => { const z0 = fn(0)[1], x = u * edge(Math.sign(u) || 1, z0), [y, z] = fn(x); pos.push(x, y, z); uv.push(0, 0); }); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + np; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); k.add(W.snow, g);
  return { lip: (x, s) => { const p = lipAt(x, s, LIP - 1); return { y: p.y - 0.01, z: p.z }; } };
}

function chimney(k, W, R) {
  const { x, z, y: top } = H.chimney, r = 0.33, y0 = roofUnder(Math.abs(z) - 0.38) + 0.03, ye = top - 0.32; let seed = 500; k.add(W.mortar, boxGeo(r * 2 - 0.06, ye - y0, r * 2 - 0.06), x, (y0 + ye) / 2, z);
  for (let c = 0, y = y0; y < ye - 0.05; c++) { const h = R.range(0.16, 0.22); for (let q = 0; q < 4; q++) { const a = (q * Math.PI) / 2, off = c % 2 ? 0.09 : -0.09; for (const [u, w] of [[-r / 2 + off / 2 - 0.02, r + off + 0.02], [r / 2 + off / 2 + 0.02, r - off + 0.02]]) k.add(W.granite, boulder(w, h * 1.08, 0.2, seed++, 3, 5), x + Math.cos(a) * u + Math.sin(a) * (r - 0.07), y + h / 2, z - Math.sin(a) * u + Math.cos(a) * (r - 0.07), 0, a, R.range(-0.03, 0.03)); } y += h; }
  k.add(W.granite, boulder(0.86, 0.1, 0.86, 9, 5, 8), x, ye + 0.03, z); for (const a of [-1, 1]) for (const b of [-1, 1]) k.add(W.granite, boulder(0.17, 0.22, 0.17, seed++), x + a * 0.25, ye + 0.17, z + b * 0.25); k.add(W.mortar, boxGeo(0.4, 0.2, 0.4), x, ye + 0.12, z); k.add(W.granite, boulder(0.98, 0.09, 0.98, 21, 5, 8), x, top - 0.02, z); k.add(W.snow, snowCap(0.92, 0.92, 0.24, 6), x, top + 0.01, z);
  k.solid(r * 2 + 0.06, r * 2 + 0.06, x, z, top + 0.12, y0);
}

/** Split logs stacked with their ends showing. They lie along local z and fill x0..x1 by y0..y1. Each end is one cell of a jittered honeycomb, so they pack as tightly as real ones. */
function woodpile(k, W, R, x0, x1, y0, y1, depth) {
  const s = 0.15, ps = []; k.add(W.mortar, boxGeo(x1 - x0 - 0.16, y1 - y0 - 0.12, depth - 0.2), (x0 + x1) / 2, (y0 + y1) / 2 - 0.05, -depth / 2);
  for (let j = 0, y = y0 + s * 0.45; y < y1 - s * 0.2; j++, y += s * 0.87) for (let x = x0 + s * (j % 2 ? 0.95 : 0.45); x < x1 - s * 0.2; x += s) ps.push([x + R.range(-0.034, 0.034), y + R.range(-0.028, 0.028)]);
  const geo = (p, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
  for (const [x, y] of ps) {
    let c = [[Math.max(x0, x - s), Math.max(y0, y - s * 0.7)], [Math.min(x1, x + s), Math.max(y0, y - s * 0.7)], [Math.min(x1, x + s), y + s * 0.62], [Math.max(x0, x - s), y + s * 0.62]];
    for (const [a, b] of ps) { const dx = a - x, dy = b - y, l = Math.hypot(dx, dy); if (l < 1e-6 || l > s * 2.4) continue; const nx = dx / l, ny = dy / l, lim = l / 2 - 0.006, f = ([u, v]) => (u - x) * nx + (v - y) * ny - lim, o = []; c.forEach((p, i) => { const q = c[(i + 1) % c.length], fp = f(p), fq = f(q); if (fp <= 0) o.push(p); if (fp * fq < 0) { const t = fp / (fp - fq); o.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); } }); c = o; }
    if (c.length < 3) continue; let r = 1; c.forEach((p, i) => { const q = c[(i + 1) % c.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; r = Math.min(r, Math.abs((q[0] - p[0]) * (p[1] - y) - (p[0] - x) * (q[1] - p[1])) / l); });
    const round = R() < 0.2, dir = R() * TAU, dx = Math.cos(dir), dy = Math.sin(dir), front = R.range(-0.05, 0.025); if (round) c = Array.from({ length: 11 }, (_, i) => [x + Math.cos((i / 11) * TAU) * r * 1.06, y + Math.sin((i / 11) * TAU) * r * 1.06]);
    const lists = { bark: [[], []], split: [[], []] }, id = piece(), len = depth - 0.05; let run = 0;
    c.forEach((p, i) => { const q = c[(i + 1) % c.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-6, [P, U] = lists[round || ((q[1] - p[1]) * dx - (q[0] - p[0]) * dy) / l > 0.4 ? 'bark' : 'split']; for (const [e, z, u, v] of [[p, front, 0, 0], [p, -len, len, 0], [q, front, 0, l], [q, front, 0, l], [p, -len, len, 0], [q, -len, len, l]]) { P.push(e[0], e[1], z); U.push(u, run + v + id); } run += l; }); for (const n in lists) if (lists[n][0].length) k.add(W[n], geo(...lists[n]));
    // Rings are centred on the heart of the tree, which for a split log lies at the edge away from the bark
    const px = round ? x : x - dx * r * 1.1, py = round ? y : y - dy * r * 1.1, z = round ? r * 1.1 : r * 2.7, tone = serial % 211, P = [], U = []; c.forEach((p, i) => { for (const [a, b] of [[x, y], p, c[(i + 1) % c.length]]) { P.push(a, b, front); U.push(tone + clamp(0.24 + ((a - px) / z) * 0.23, 0.01, 0.48), clamp(0.5 + ((b - py) / z) * 0.46, 0.02, 0.98)); } }); k.add(W.end, geo(P, U));
  }
}

function lantern(k, W, M, x, y, z, lit = true) {
  k.add(W.iron, lathe([[0, 0], [0.075, 0], [0.08, 0.02], [0.05, 0.045], [0.05, 0.05], [0, 0.05]]), x, y - 0.13, z); k.add(W.iron, lathe([[0.062, 0], [0.066, 0.012], [0.035, 0.055], [0.03, 0.08], [0, 0.085]]), x, y + 0.08, z); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; k.beam(W.iron, [x + Math.cos(a) * 0.066, y - 0.1, z + Math.sin(a) * 0.066], [x + Math.cos(a) * 0.06, y + 0.09, z + Math.sin(a) * 0.06], 0.007); }
  k.add(M.pane, new THREE.CylinderGeometry(0.045, 0.045, 0.16, 16, 1, true), x, y, z); k.add(lit ? W.lantern : W.trim, ball(0.022, 1, lit ? 1.9 : 2.4, 1, 10), x, y - 0.03, z); k.add(W.iron, new THREE.TorusGeometry(0.05, 0.005, 6, 18, Math.PI), x, y + 0.155, z);
}

/** Everything leaning on or lying about the outside: bench, firewood, skis, shovel, door bell. */
function yard(k, W, M, R) {
  const { F, X, pile: P } = H, art0 = { solid: false };
  // Bench: half a log on two stumps, swept clean at one end
  bar(k, W.split, 1.5, 0.1, 0.4, -2.2, 0.36, F + 0.36, { c: 0.045, wob: 0.02 }); for (const x of [-2.72, -1.68]) { k.add(W.bark, new THREE.CylinderGeometry(0.13, 0.15, 0.4, 14, 1, true), x, 0.17, F + 0.36); } k.solid(1.5, 0.42, -2.2, F + 0.36, 0.46, 0); k.add(W.snow, snowCap(0.62, 0.38, 0.11, 8), -2.66, 0.45, F + 0.36);
  // Firewood under the right-hand window, and the big stack at the gable end that leads up to the roof
  put(k, [0, 0, F + 0.5], [0, 0, 0], (s) => woodpile(s, W, R, 1.12, 3.02, -0.04, 0.8, 0.44)); for (const x of [1.07, 3.07]) spar(k, W.log, [x, -0.1, F + 0.3], [x + 0.01, 0.98, F + 0.28], 0.07); k.solid(2.0, 0.44, 2.07, F + 0.28, 0.87, -0.2); k.add(W.snow, snowCap(1.98, 0.5, 0.12, 2), 2.07, 0.76, F + 0.29);
  const cz = (P.z0 + P.z1) / 2, hz = (P.z1 - P.z0) / 2; put(k, [P.x1, 0, cz], [0, Math.PI / 2, 0], (s) => woodpile(s, W, R, -hz, hz, -0.05, P.y - 0.03, P.x1 - P.x0)); for (const s of [-1, 1]) for (const x of [P.x0 + 0.12, P.x1 - 0.1]) spar(k, W.log, [x, -0.1, cz + s * (hz + 0.05)], [x, P.y + 0.16, cz + s * (hz + 0.04)], 0.085);
  k.solid(P.x1 - P.x0, hz * 2 + 0.1, (P.x0 + P.x1) / 2, cz, P.y + 0.06, -0.2); k.add(W.snow, snowCap(P.x1 - P.x0 + 0.04, hz * 2, 0.13, 3), (P.x0 + P.x1) / 2, P.y - 0.05, cz);
  // Chopping block with the axe in it
  k.add(W.bark, new THREE.CylinderGeometry(0.24, 0.27, 0.6, 18, 1, true), 4.9, 0.22, -0.45); const ct = new THREE.CircleGeometry(0.24, 18), cu = ct.attributes.uv; for (let i = 0; i < cu.count; i++) cu.setXY(i, 0.03 + cu.getX(i) * 0.43, cu.getY(i)); k.add(W.end, ct, 4.9, 0.52, -0.45, -Math.PI / 2); k.cylinder(4.9, -0.45, 0.25, 0.52, -0.3); put(k, [4.93, 0.53, -0.42], [0.1, 0.7, -0.75], (s) => { bar(s, W.split, 0.028, 0.62, 0.04, 0, 0, 0, { c: 0.012 }); s.add(W.iron, cutout([[-0.13, -0.05], [-0.02, -0.03], [0.05, -0.03], [0.05, 0.03], [-0.02, 0.03], [-0.13, 0.06]], [], 0.03), 0, 0.03, 0); });
  // Skis and poles, stuck in the snow
  for (const [x, a, c] of [[3.24, 0.03, 0], [3.38, -0.02, 1]]) put(k, [x, -0.05, F + 0.36], [-0.13, a * 2, a], (s) => { const g = new THREE.BoxGeometry(0.085, 1.95, 0.016, 1, 30, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 1.95 + 0.5, e = Math.max(0, (t - 0.88) / 0.12); p.setXYZ(i, p.getX(i) * (1 - 0.92 * e ** 3) * (1 - 0.12 * Math.sin(t * Math.PI)), p.getY(i), p.getZ(i) + e * e * 0.12); } const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 1.95, uv.getX(i) * 0.085 + 4 * (900 + c)); g.computeVertexNormals(); s.add(W.pine, g, 0, 0.975, 0); s.box(W.red, 0.087, 0.05, 0.019, 0, 1.55, 0, art0); s.box(W.red, 0.087, 0.02, 0.019, 0, 1.63, 0, art0); s.box(W.leather, 0.075, 0.2, 0.03, 0, 0.8, 0.016, art0); });
  for (const x of [3.14, 3.47]) { spar(k, W.pine, [x, -0.05, F + 0.42], [x + 0.03, 1.35, F + 0.08], 0.02); k.add(W.leather, new THREE.TorusGeometry(0.055, 0.007, 6, 18), x + 0.003, 0.1, F + 0.385, Math.PI / 2 - 0.25); k.add(W.leather, new THREE.TorusGeometry(0.04, 0.006, 6, 14), x + 0.03, 1.32, F + 0.1); } k.solid(0.4, 0.3, 3.3, F + 0.26, 1.7, 0, 0, 'nocam');
  // Snow shovel by the door
  put(k, [-1.25, 0.0, F + 0.3], [-0.15, 0.1, -0.05], (s) => { spar(s, W.split, [0, 0.36, 0], [0, 1.4, 0], 0.032); const b = new THREE.BoxGeometry(0.34, 0.4, 0.014, 8, 1, 1), p = b.attributes.position, uv = b.attributes.uv; for (let i = 0; i < p.count; i++) { p.setZ(i, p.getZ(i) + (p.getX(i) / 0.17) ** 2 * 0.045); uv.setXY(i, uv.getY(i) * 0.4, uv.getX(i) * 0.34 + 4 * 950); } b.computeVertexNormals(); s.add(W.pine, b, 0, 0.2, 0); s.box(M.metal, 0.33, 0.035, 0.02, 0, 0, 0.012, art0); bar(s, W.split, 0.15, 0.03, 0.03, 0, 1.4, 0, { c: 0.012 }); });
  // Lantern on a bracket to the left of the door
  k.beam(W.iron, [-0.98, 2.24, F], [-0.98, 2.24, F + 0.24], 0.016); k.beam(W.iron, [-0.98, 2.06, F + 0.01], [-0.98, 2.23, F + 0.16], 0.012); k.box(W.iron, 0.05, 0.26, 0.012, -0.98, 2.02, F + 0.01, art0); lantern(k, W, M, -0.98, 2.02, F + 0.2);
  // Ladder hung along the back wall under the eaves
  for (const y of [2.12, 2.44]) spar(k, W.split, [-3.0, y, -F - 0.1], [-0.4, y + 0.02, -F - 0.1], 0.055); for (let i = 0; i < 9; i++) spar(k, W.split, [-2.85 + i * 0.29, 2.12, -F - 0.1], [-2.85 + i * 0.29, 2.46, -F - 0.1], 0.03); for (const x of [-2.6, -0.8]) spar(k, W.beam, [x, 2.09, -F + 0.02], [x, 2.12, -F - 0.17], 0.04);
}

/** One face of glazed tiles, each a shallow dish with a rounded rim. Stands in the x-y plane, facing +z. */
function tiles(k, mat, w, h, at, ry, skip) {
  const nx = Math.max(1, Math.round(w / 0.215)), ny = Math.max(1, Math.round(h / 0.215)), tw = w / nx, th = h / ny, st = [0, 0.04, 0.11, 0.24, 0.4, 0.6, 0.76, 0.89, 0.96, 1], n = st.length;
  const pos = [], uv = [], ix = [], ht = (u, v) => { const a = Math.abs(u * 2 - 1), b = Math.abs(v * 2 - 1), m = Math.max(a, b), r = Math.min(1, Math.hypot(a, b) / 0.78); return 0.016 * Math.sqrt(1 - Math.max(0, (m - 0.86) / 0.14) ** 2) - 0.017 * (1 - r * r) ** 0.8; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const cx = -w / 2 + (i + 0.5) * tw, cy = (j + 0.5) * th; if (skip && Math.abs(cx - skip[0]) < skip[2] && Math.abs(cy - skip[1]) < skip[3]) continue; const o = pos.length / 3, id = ++serial % 97; for (const v of st) for (const u of st) { pos.push(cx + (u - 0.5) * (tw - 0.006), cy + (v - 0.5) * (th - 0.006), ht(u, v)); uv.push(id + 0.02 + u * 0.96, j + 0.02 + v * 0.96); } for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) { const q = o + b * n + a; ix.push(q, q + 1, q + n + 1, q, q + n + 1, q + n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); k.add(mat, g, ...at, 0, ry, 0);
}

/** Tiled stove in two tiers, with a warm bench along its front and down the side wall. */
function stove(k, W, M, R) {
  const S = H.stove, B = H.bench, fl = H.floor, art0 = { solid: false }, [fy, fz] = S.fire, w = S.x1 - S.x0, d = S.z1 - S.z0, mx = (S.x0 + S.x1) / 2, mz = (S.z0 + S.z1) / 2, uw = S.ux - S.x0, ud = S.uz - S.z0, ux = (S.x0 + S.ux) / 2, uz = (S.z0 + S.uz) / 2, y0 = fl + 0.14, y1 = S.ledge - 0.07, y2 = S.ledge + 0.05, y3 = S.top - 0.09;
  bar(k, W.hearth, w + 0.03, 0.15, d + 0.03, S.x0 + (w + 0.03) / 2, fl, S.z0 + (d + 0.03) / 2, { c: 0.02 }); bar(k, W.hearth, 0.62, 0.02, 0.7, S.x1 + 0.3, fl, fz, { c: 0.008 }); k.box(W.hearth, w - 0.05, y1 - y0, d - 0.05, mx, y0, mz, art0); k.box(W.hearth, uw - 0.05, y3 - S.ledge, ud - 0.05, ux, S.ledge, uz, art0);
  tiles(k, W.tile, w, y1 - y0, [mx, y0, S.z1 - 0.02], 0); tiles(k, W.tile, d, y1 - y0, [S.x1 - 0.02, y0, mz], Math.PI / 2, [mz - fz, fy - y0, 0.2, 0.2]); tiles(k, W.tile, uw, y3 - y2, [ux, y2, S.uz - 0.02], 0); tiles(k, W.tile, ud, y3 - y2, [S.ux - 0.02, y2, uz], Math.PI / 2);
  // Mouldings, and the two warm shelves on top
  const mould = (x1, z1, y, h, out) => { const W_ = x1 - S.x0 + out, D = z1 - S.z0 + out; bar(k, W.tile, W_, h, D, S.x0 + W_ / 2, y, S.z0 + D / 2, { c: h * 0.42 }); }; mould(S.x1, S.z1, y1, 0.07, 0.035); mould(S.ux, S.uz, S.ledge - 0.005, 0.06, 0.03); mould(S.ux, S.uz, y3, 0.09, 0.045); mould(S.x1, S.z1, y0 - 0.03, 0.05, 0.025);
  k.solid(w, d, mx, mz, S.ledge, 0); k.solid(uw, ud, ux, uz, S.top, S.ledge); k.cylinder(-2.9, -2.2, 0.17, 3.4, S.top); k.add(W.trim, new THREE.CylinderGeometry(0.15, 0.15, 1.5, 22), -2.9, S.top + 0.73, -2.2); k.add(W.trim, new THREE.TorusGeometry(0.15, 0.025, 8, 24), -2.9, S.top + 0.03, -2.2, Math.PI / 2);
  // Fire door: iron frame, a small barred window with the fire behind it, damper below
  const X = S.x1; k.box(W.iron, 0.06, 0.47, 0.46, X, fy - 0.235, fz, art0); k.add(W.fire, new THREE.PlaneGeometry(0.27, 0.23), X + 0.034, fy + 0.02, fz, 0, Math.PI / 2, 0); for (const [y, h, z, q] of [[fy - 0.13, 0.03, 0, 0.33], [fy + 0.135, 0.03, 0, 0.33], [fy - 0.13, 0.295, -0.15, 0.03], [fy - 0.13, 0.295, 0.15, 0.03], [fy - 0.1, 0.24, -0.05, 0.012], [fy - 0.1, 0.24, 0.05, 0.012], [fy + 0.014, 0.012, 0, 0.28]]) k.box(W.iron, 0.03, h, q, X + 0.045, y, fz + z, art0);
  k.add(M.brass, ball(0.018), X + 0.085, fy, fz + 0.165); k.beam(W.iron, [X + 0.03, fy, fz + 0.165], [X + 0.08, fy, fz + 0.165], 0.012); k.box(W.iron, 0.03, 0.06, 0.2, X + 0.03, fy - 0.215, fz, art0); k.add(M.brass, ball(0.014), X + 0.055, fy - 0.185, fz); for (const y of [fy - 0.08, fy + 0.1]) k.add(W.iron, new THREE.CylinderGeometry(0.012, 0.012, 0.06, 10), X + 0.045, y, fz - 0.18);
  // Bench: thick boards on turned legs, firewood drying underneath
  const bx1 = X + 0.12, L = bx1 - S.x0, bz = S.z1 + B.d / 2, sz0 = S.z1 + B.d, sz1 = 0.55; for (const o of [-0.125, 0.125]) bar(k, W.pine, L, 0.055, 0.245, S.x0 + L / 2, B.y - 0.055, bz + o, { c: 0.018 }); for (const o of [0.12, 0.35]) bar(k, W.pine, 0.225, 0.055, sz1 - sz0 - 0.006, S.x0 + o, B.y - 0.055, (sz0 + sz1) / 2, { c: 0.018 }); k.solid(L, B.d, S.x0 + L / 2, bz, B.y, 0); k.solid(0.47, sz1 - sz0, S.x0 + 0.235, (sz0 + sz1) / 2, B.y, 0);
  bar(k, W.beam, L - 0.1, 0.09, 0.03, S.x0 + L / 2, B.y - 0.145, sz0 - 0.05); bar(k, W.beam, 0.03, 0.09, sz1 - sz0, S.x0 + 0.41, B.y - 0.145, (sz0 + sz1) / 2); for (const [x, z] of [[bx1 - 0.09, sz0 - 0.07], [bx1 - 0.09, S.z1 + 0.08], [S.x0 + 0.4, sz1 - 0.08], [S.x0 + 0.4, sz0 - 0.07]]) k.add(W.beam, lathe([[0.028, 0], [0.034, 0.05], [0.022, 0.1], [0.036, 0.24], [0.026, 0.36], [0.034, 0.4]], 12), x, fl, z);
  put(k, [0, 0, sz0 - 0.1], [0, 0, 0], (s) => woodpile(s, W, R, S.x0 + 0.5, bx1 - 0.2, fl, fl + 0.3, 0.36));
  // Sheepskin and a cushion to nap on
  const fg = new THREE.SphereGeometry(1, 44, 22), p = fg.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = 1 + 0.13 * Math.cos(a * 4 + 0.6) + 0.08 * Math.sin(a * 3) + (noise2(Math.cos(a) * 5 + 9, Math.sin(a) * 5 + 9) - 0.5) * 0.18, x = p.getX(i) * r * 0.42, z = p.getZ(i) * r * 0.235, y = p.getY(i); p.setXYZ(i, x, y * 0.045 + (y > 0 ? (fbm(x * 26 + 30, z * 26 + 30, 3) - 0.3) * 0.06 * Math.sqrt(y) : 0), z); } fg.computeVertexNormals(); k.add(M.cream, fg, -2.45, B.y + 0.012, bz, 0, 0.06, 0); k.add(W.linen, pillow(0.36, 0.13, 0.34, 3), -3.02, B.y + 0.14, bz + 0.03, 0, 0.1, 1.1);
  // Log basket and poker between the stove and the chair
  k.add(M.wicker, lathe([[0, 0.02], [0.15, 0], [0.19, 0.22], [0.205, 0.23], [0.18, 0.24], [0.14, 0.03]]), -1.58, fl, -2.24); k.cylinder(-1.58, -2.24, 0.2, fl + 0.26, 0, 'nocam'); for (let i = 0; i < 5; i++) { const a = i * 1.35; k.add(i % 2 ? W.bark : W.split, stick(0.4, 0.075, 0.07, 0.03).rotateZ(Math.PI / 2), -1.58 + Math.cos(a) * 0.075, fl + 0.24, -2.24 + Math.sin(a) * 0.075, Math.sin(a) * 0.16, a, -Math.cos(a) * 0.16); } k.beam(W.iron, [-1.79, fl, -1.98], [-1.83, fl + 0.72, -2.03], 0.012);
}

function furniture(k, W, M, R) {
  const { ix, iz, floor: fl, table: T, bunk: K, rack: Q, shelfY } = H, art0 = { solid: false };
  // Corner bench: seats along both walls, back boards with hearts, a red cushion
  const by = fl + 0.45; bar(k, W.pine, ix - 1.45, 0.05, 0.45, (ix + 1.45) / 2, by - 0.05, iz - 0.225, { c: 0.015 }); bar(k, W.pine, 0.45, 0.05, 1.45, ix - 0.225, by - 0.05, 1.325, { c: 0.015 }); k.solid(ix - 1.45, 0.45, (ix + 1.45) / 2, iz - 0.225, by, 0); k.solid(0.45, 1.45, ix - 0.225, 1.325, by, 0);
  bar(k, W.beam, ix - 1.5, 0.38, 0.03, (ix + 1.5) / 2, fl + 0.02, iz - 0.4); bar(k, W.beam, 0.03, 0.38, 1.4, ix - 0.4, fl + 0.02, 1.32); k.add(W.pine, cutout(rect(ix - 1.45, 0.34), [-0.55, 0, 0.55].map((q) => [q, 0.18, 0.13]), 0.025), (ix + 1.45) / 2, by + 0.03, iz - 0.045); k.add(W.pine, cutout(rect(1.45, 0.34), [-0.42, 0, 0.42].map((q) => [q, 0.18, 0.13]), 0.025), ix - 0.045, by + 0.03, 1.325, 0, -Math.PI / 2, 0); bar(k, W.beam, 0.05, 0.8, 0.45, 1.44, fl, iz - 0.225, { c: 0.02 });
  for (const [q, r] of [[-0.55, 0], [0, 0], [0.55, 0], [-0.42, 1], [0, 1], [0.42, 1]]) k.add(W.red, new THREE.PlaneGeometry(0.17, 0.17), r ? ix - 0.028 : (ix + 1.45) / 2 + q, by + 0.21, r ? 1.325 + q : iz - 0.028, 0, r ? -Math.PI / 2 : Math.PI, 0);
  bar(k, W.beam, ix - 1.45, 0.04, 0.05, (ix + 1.45) / 2, by + 0.36, iz - 0.05, { c: 0.012 }); bar(k, W.beam, 0.05, 0.04, 1.45, ix - 0.05, by + 0.36, 1.325, { c: 0.012 }); k.add(M.seat, pillow(0.38, 0.09, 0.82), ix - 0.24, by + 0.04, 1.3); k.add(M.seat, pillow(0.8, 0.09, 0.38), 2.2, by + 0.04, iz - 0.25); k.add(W.linen, pillow(0.36, 0.12, 0.34, 3), 2.86, by + 0.2, iz - 0.16, 1.15, 0.2, 0);
  // Table on crossed legs, with a checked cloth, bread and cheese
  for (let i = 0; i < 3; i++) bar(k, W.pine, T.w, 0.045, T.d / 3 - 0.004, T.x, T.y - 0.045, T.z + (i - 1) * (T.d / 3), { c: 0.012 }); k.solid(T.w, T.d, T.x, T.z, T.y, T.y - 0.09); for (const s of [-1, 1]) { const x = T.x + s * 0.42; for (const q of [-1, 1]) spar(k, W.beam, [x + q * 0.012, fl, T.z - q * 0.3], [x + q * 0.012, T.y - 0.05, T.z + q * 0.26], 0.07, 0.045, 0.01); } bar(k, W.beam, 0.9, 0.07, 0.035, T.x, fl + 0.34, T.z);
  const cx = T.x + 0.1, cw = 0.78; k.box(M.gingham, cw, 0.008, T.d + 0.02, cx, T.y, T.z, { ...art0, uv: 2.2 }); for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(cw, 0.2, 26, 4), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i) / 0.2; p.setZ(i, Math.sin(p.getX(i) * 26 + s) * 0.016 * t + 0.01 * t); uv.setXY(i, uv.getX(i) * cw * 2.2, uv.getY(i) * 0.44); } g.computeVertexNormals(); k.add(M.gingham, g, cx, T.y - 0.094, T.z + s * (T.d / 2 + 0.012), 0, s > 0 ? 0 : Math.PI, 0); }
  const y = T.y + 0.008; bar(k, W.split, 0.36, 0.022, 0.24, 2.34, y, 1.56, { c: 0.01, ry: 0.25 }); const loaf = ball(0.12, 1.15, 0.72, 0.85, 22), lp = loaf.attributes.position; for (let i = 0; i < lp.count; i++) { const u = lp.getX(i), v = lp.getZ(i), up = lp.getY(i) > 0.02; if (up) lp.setY(i, lp.getY(i) - 0.012 * (Math.abs(Math.sin((u + v * 0.4) * 34)) < 0.35 ? 1 : 0)); else lp.setY(i, Math.max(-0.05, lp.getY(i))); } loaf.computeVertexNormals(); k.add(W.crust, loaf, 2.3, y + 0.07, 1.57, 0, 0.35, 0); k.cylinder(2.3, 1.57, 0.12, y + 0.14, y, 'nocam');
  for (let i = 0; i < 2; i++) { k.add(W.crust, new THREE.CylinderGeometry(0.066, 0.066, 0.017, 20).scale(1, 1, 0.8), 2.44, y + 0.03 + i * 0.018, 1.66 - i * 0.03, 0.05 * i, 0, 0.06); k.add(W.trim, new THREE.CylinderGeometry(0.058, 0.058, 0.018, 20).scale(1, 1, 0.78), 2.44, y + 0.0308 + i * 0.018, 1.66 - i * 0.03, 0.05 * i, 0, 0.06); } k.box(M.metal, 0.17, 0.004, 0.024, 2.2, y + 0.022, 1.72, { ...art0, ry: 0.2 }); bar(k, W.beam, 0.1, 0.016, 0.022, 2.08, y + 0.018, 1.745, { c: 0.006, ry: 0.2 });
  cheese(k, W, 2.44, y, 1.24, 0.14, 0.095, -1.7, 1.15); k.cylinder(2.44, 1.24, 0.13, y + 0.095, y, 'nocam');
  // Stabelle chair with a heart in its carved back
  put(k, [1.92, fl, 0.6], [0, 0.18, 0], (s) => { bar(s, W.pine, 0.4, 0.035, 0.38, 0, 0.42, 0, { c: 0.014 }); for (const a of [-1, 1]) for (const b of [-1, 1]) spar(s, W.beam, [a * 0.13, 0.43, b * 0.12], [a * 0.19, 0, b * 0.18], 0.036, 0.036, 0.014); const o = []; for (let i = 0; i <= 24; i++) { const t = i / 24, w = 0.09 + 0.085 * Math.sin(t * Math.PI * 0.86 + 0.25) + 0.018 * Math.sin(t * 13); o.push([w, t * 0.46]); } s.add(W.pine, cutout([...o, ...o.map(([a, b]) => [-a, b]).reverse()], [[0, 0.29, 0.14]], 0.026, { up: true }), 0, 0.44, -0.18, -0.2); }); k.cylinder(1.92, 0.6, 0.2, fl + 0.455, 0, 'nocam');

  // Bunk: a deep wooden box with a fat checked quilt
  const bw = ix - K.x0, bd = K.z1 + iz, bx = (ix + K.x0) / 2, bz = (K.z1 - iz) / 2; bar(k, W.pine, bw, 0.3, 0.05, bx, fl + 0.14, K.z1 - 0.025, { c: 0.015 }); for (const [x, h] of [[K.x0 + 0.03, 0.86], [ix - 0.03, 1.02]]) { bar(k, W.pine, 0.05, h - 0.1, bd, x, fl + 0.06, bz, { c: 0.015 }); bar(k, W.beam, 0.08, 0.05, bd + 0.04, x, fl + h - 0.05, bz, { c: 0.018 }); } for (const x of [K.x0 + 0.04, ix - 0.05]) bar(k, W.beam, 0.09, x > 2 ? 1.08 : 0.92, 0.09, x, fl, K.z1 - 0.03, { c: 0.02 });
  k.add(W.beam, cutout(rect(0.34, 0.2), [[0, 0.1, 0.12]], 0.02), bx, fl + 0.2, K.z1 + 0.012); k.box(W.trim, bw - 0.1, 0.18, bd - 0.1, bx, fl + 0.3, bz - 0.01, art0); k.solid(bw - 0.1, bd - 0.04, bx, bz, K.y + 0.03, 0); k.solid(0.09, bd, K.x0 + 0.03, bz, fl + 0.86, 0);
  const q = new THREE.BoxGeometry(1.42, 0.2, 1.08, 34, 4, 28), qp = q.attributes.position, qu = q.attributes.uv; for (let i = 0; i < qp.count; i++) { const a = qp.getX(i) / 0.71, b = qp.getZ(i) / 0.54, e = Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 6) * Math.max(0, 1 - Math.abs(b) ** 6)), n = fbm(a * 1.6 + 9, b * 1.4 + 9, 3); qu.setXY(i, a * 1.35 + 0.2, b * 0.95 + qp.getY(i) * 3); qp.setXYZ(i, qp.getX(i) * (0.95 + 0.05 * e), qp.getY(i) * (0.25 + 0.75 * e) + (qp.getY(i) > -0.02 ? (n - 0.45) * 0.13 * e : 0), qp.getZ(i) * (0.95 + 0.05 * e)); if (b > 0.72) qp.setY(i, qp.getY(i) - (b - 0.72) * 0.45); } q.computeVertexNormals(); k.add(W.linen, q, 1.96, K.y - 0.03, bz + 0.055, 0, 0.02, 0);
  k.add(M.cream, pillow(0.5, 0.2, 0.74, 3.4), 2.9, K.y + 0.03, bz, 0, 0.05, 0.16); k.add(M.wool, pillow(0.5, 0.06, 0.7, 8), 1.52, K.y + 0.1, bz - 0.02, 0.0, 0.1, 0.02);

  // Shelf over the bunk. Its right-hand half is left clear for a cat. What stands on it and on the table is in huttoys.js
  const sx0 = 1.2, sx1 = ix - 0.03; bar(k, W.pine, sx1 - sx0, 0.04, 0.32, (sx0 + sx1) / 2, shelfY - 0.04, -iz + 0.17, { c: 0.01 }); k.solid(sx1 - sx0, 0.32, (sx0 + sx1) / 2, -iz + 0.17, shelfY, shelfY - 0.05, 0, 'nocam'); for (const x of [sx0 + 0.12, (sx0 + sx1) / 2, sx1 - 0.12]) { bar(k, W.beam, 0.04, 0.24, 0.035, x, shelfY - 0.28, -iz + 0.03); spar(k, W.beam, [x, shelfY - 0.26, -iz + 0.04], [x, shelfY - 0.05, -iz + 0.26], 0.032); }
  bar(k, W.beam, sx1 - sx0, 0.03, 0.02, (sx0 + sx1) / 2, shelfY + 0.0, -iz + 0.32); lantern(k, W, M, 1.38, shelfY + 0.13, -iz + 0.16, false);
  k.solid(0.2, 0.2, 1.38, -iz + 0.16, shelfY + 0.26, shelfY, 0, 'nocam');

  // Cheese rack: three boards of wheels, brown and gold
  const qz = (Q.z0 + Q.z1) / 2, ql = Q.z1 - Q.z0, qx = (Q.x + ix) / 2 - 0.01, qd = ix - Q.x - 0.02; for (const z of [Q.z0 + 0.03, Q.z1 - 0.03]) for (const x of [Q.x + 0.03, ix - 0.05]) bar(k, W.beam, 0.05, Q.y - fl - 0.03, 0.05, x, fl, z, { c: 0.012 }); const ys = [fl + 0.12, fl + 0.55, fl + 0.96]; for (const y of [...ys, Q.y - 0.04]) bar(k, W.pine, qd, 0.04, ql, qx, y, qz, { c: 0.01 }); k.solid(qd, ql, qx, qz, Q.y, 0);
  for (const [z, l, r, h, cut] of [[-0.98, 0, 0.155, 0.12], [-0.98, 0, 0.15, 0.11, 1], [-0.62, 0, 0.16, 0.13], [-0.25, 0, 0.15, 0.1], [-0.25, 0, 0.145, 0.1, 1], [0.06, 0, 0.13, 0.12], [-0.98, 1, 0.15, 0.1], [-0.98, 1, 0.14, 0.1, 1], [-0.6, 1, 0.155, 0.12], [0.02, 1, 0.15, 0.11], [-0.96, 2, 0.15, 0.11], [-0.96, 2, 0.13, 0.09, 1], [0.03, 2, 0.14, 0.1]]) cheese(k, W, qx + 0.0, ys[l] + 0.04 + (cut ? 0.125 : 0), z, r, h, R() * 6, 0); cheese(k, W, qx, ys[1] + 0.04, -0.27, 0.15, 0.1, -0.9, 1.1); cheese(k, W, qx, ys[2] + 0.04, -0.5, 0.15, 0.11, -0.2, 2.6);
  cheese(k, W, qx, Q.y, Q.z0 + 0.24, 0.16, 0.12, 1, 0); k.cylinder(qx, Q.z0 + 0.24, 0.155, Q.y + 0.12, Q.y, 'nocam'); // the one on top of it rolls, see huttoys.js

  // Painted chest under the left-hand window
  const hx = -2.17, hw = 1.1, hz = iz - 0.25; k.box(W.beam, hw - 0.02, 0.4, 0.42, hx, fl + 0.05, hz, art0); bar(k, W.beam, hw + 0.05, 0.045, 0.48, hx, fl + 0.45, hz, { c: 0.015 }); bar(k, W.beam, hw + 0.03, 0.06, 0.46, hx, fl, hz, { c: 0.015 }); k.add(W.art, art(new THREE.PlaneGeometry(hw - 0.03, 0.385), 'chest'), hx, fl + 0.253, hz - 0.215, 0, Math.PI, 0); k.solid(hw + 0.05, 0.48, hx, hz, fl + 0.495, 0); k.box(W.iron, 0.05, 0.07, 0.01, hx, fl + 0.37, hz - 0.22, art0);
  // Butter churn and a broom beside the bunk
  k.add(W.split, lathe([[0, 0], [0.13, 0], [0.095, 0.55], [0.1, 0.56], [0.1, 0.58], [0, 0.58]], 20), 0.82, fl, -2.22); for (const [y, r] of [[0.08, 0.128], [0.28, 0.116], [0.48, 0.103]]) k.add(W.iron, new THREE.CylinderGeometry(r, r + 0.004, 0.03, 22, 1, true), 0.82, fl + y, -2.22); spar(k, W.pine, [0.82, fl + 0.5, -2.22], [0.82, fl + 0.98, -2.22], 0.024); k.cylinder(0.82, -2.22, 0.13, fl + 0.6, 0, 'nocam');
  // Rag rug, saucer
  const rug = new THREE.PlaneGeometry(2.1, 1.15, 30, 14).rotateX(-Math.PI / 2), rp = rug.attributes.position; for (let i = 0; i < rp.count; i++) rp.setY(i, (noise2(rp.getX(i) * 2.2 + 50, rp.getZ(i) * 2.2 + 50) - 0.4) * 0.016); rug.computeVertexNormals(); k.add(W.rag, rug, 0.05, fl + 0.016, 0.3, 0, 0.06, 0);
  k.add(M.china, lathe([[0, 0.004], [0.05, 0], [0.055, 0.006], [0.098, 0.028], [0.1, 0.031], [0.095, 0.031], [0.05, 0.012], [0, 0.011]], 30), -1.28, fl, -0.42); k.add(W.enamel, new THREE.TorusGeometry(0.0975, 0.0035, 6, 34), -1.28, fl + 0.031, -0.42, Math.PI / 2);
}

/** A wheel of cheese. `gap` is the angle of the piece already eaten. */
export function cheese(k, W, x, y, z, r, h, turn = 0, gap = 0) {
  const g = new THREE.LatheGeometry([[0, 0], [r * 0.94, 0], [r, h * 0.2], [r * 1.015, h * 0.5], [r, h * 0.8], [r * 0.94, h], [0, h]].map(V2), Math.round(26 * (1 - gap / TAU)), turn, TAU - gap); k.add(W.rind, g, x, y, z);
  if (gap) for (const a of [turn, turn + TAU - gap]) { const f = new THREE.PlaneGeometry(r * 0.985, h * 0.97), s = a === turn ? -1 : 1; f.translate(r * 0.49, 0, 0); k.add(W.cheese, s > 0 ? f.rotateY(Math.PI).translate(r * 0.985, 0, 0) : f, x, y + h / 2, z, 0, a - Math.PI / 2, 0); }
}
/** Enamel coffee pot, blue, with a black knob on its lid. */
export function coffeePot(k, W, M) {
  k.add(W.enamel, lathe([[0, 0], [0.075, 0], [0.078, 0.02], [0.06, 0.13], [0.045, 0.165], [0.04, 0.17], [0, 0.185]])); k.add(W.enamel, tube([[0.06, 0.05, 0], [0.115, 0.1, 0], [0.13, 0.155, 0]], 0.015, 0.008, 8, 8)); k.add(W.enamel, new THREE.TorusGeometry(0.045, 0.007, 8, 18, Math.PI), -0.067, 0.09, 0, 0, 0, Math.PI / 2); k.add(M.black, ball(0.012), 0, 0.195, 0);
}
/** Enamel mug: white with a blue rim. */
export function mug(k, W, M, x, y, z, turn = 0) { k.add(M.china, lathe([[0, 0.004], [0.036, 0], [0.04, 0.006], [0.041, 0.082], [0.037, 0.08], [0.036, 0.01], [0, 0.01]], 20), x, y, z); k.add(W.enamel, new THREE.TorusGeometry(0.04, 0.003, 6, 24), x, y + 0.082, z, Math.PI / 2); k.add(M.china, new THREE.TorusGeometry(0.024, 0.005, 7, 16, Math.PI), x + Math.cos(turn) * 0.04, y + 0.043, z - Math.sin(turn) * 0.04, 0, turn, -Math.PI / 2); }

function onWalls(k, W, M) {
  const { ix, iz, floor: fl } = H, art0 = { solid: false };
  // Antlers over the chair
  put(k, [-0.75, 2.12, -iz + 0.02], [0, 0, 0], (s) => { const o = Array.from({ length: 18 }, (_, i) => { const t = (i / 18) * TAU; return [Math.sin(t) * 0.1 * (1 - 0.25 * Math.cos(t * 1)), -Math.cos(t) * 0.15]; }); s.add(W.beam, cutout(o.map(([a, b]) => [a, b]), [], 0.03, { up: true }), 0, 0, 0.015); s.add(W.bone, ball(0.05, 1, 1.25, 0.8), 0, 0.03, 0.045); for (const q of [-1, 1]) { const m = (l) => l.map(([a, b, c]) => [q * a, b, c]); s.add(W.bone, tube(m([[0.025, 0.05, 0.05], [0.1, 0.12, 0.09], [0.23, 0.2, 0.12], [0.3, 0.36, 0.11], [0.27, 0.52, 0.06]]), 0.021, 0.006, 22, 8)); s.add(W.bone, tube(m([[0.05, 0.075, 0.06], [0.08, 0.14, 0.16], [0.09, 0.23, 0.19]]), 0.013, 0.003, 10, 7)); s.add(W.bone, tube(m([[0.2, 0.18, 0.115], [0.21, 0.27, 0.19], [0.2, 0.36, 0.2]]), 0.013, 0.003, 10, 7)); s.add(W.bone, tube(m([[0.3, 0.34, 0.112], [0.38, 0.41, 0.13], [0.41, 0.5, 0.1]]), 0.012, 0.003, 10, 7)); } });
  // The Matterhorn, above the bench
  put(k, [-ix + 0.02, 1.88, 0.0], [0, Math.PI / 2, 0], (s) => { s.add(W.art, art(new THREE.PlaneGeometry(0.66, 0.44), 'painting'), 0, 0, 0.02); for (const q of [-1, 1]) { bar(s, W.beam, 0.76, 0.055, 0.04, 0, q * 0.235 - 0.0275, 0.02, { c: 0.016 }); bar(s, W.beam, 0.055, 0.5, 0.04, q * 0.35, -0.25, 0.02, { c: 0.016 }); } });
  // Coat, hat, scarf and rucksack on a row of pegs, boots beneath
  put(k, [-ix + 0.02, 1.95, 1.42], [0, Math.PI / 2, 0], (s) => {
    bar(s, W.beam, 1.3, 0.12, 0.03, 0, -0.03, 0.015, { c: 0.01 }); for (const x of [-0.5, -0.17, 0.17, 0.5]) { spar(s, W.pine, [x, 0.02, 0.02], [x, 0.05, 0.12], 0.024, 0.024, 0.01); }
    const coat = (mat, x, w, h) => { const nx = 28, ny = 12, g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i), a = (p.getX(i) + 0.5) * Math.PI, sh = smooth(0, 0.14, t), rx = lerp(0.045, w, sh ** 0.7) * (1 + t * 0.12), rz = lerp(0.05, 0.11, sh) * (1 + 0.16 * Math.sin(a * 9 + 1) * t); p.setXYZ(i, -Math.cos(a) * rx, -t * h - sh * 0.02, 0.03 + Math.sin(a) * rz); } g.computeVertexNormals(); s.add(mat, g, x, 0.05, 0); for (const q of [-1, 1]) { s.add(mat, tube([[x + q * w * 0.75, -0.07, 0.09], [x + q * w * 1.05, -0.3, 0.12], [x + q * w * 1.0, -0.6, 0.13]], 0.062, 0.05, 12, 10)); } for (let i = 0; i < 4; i++) s.add(W.bone, ball(0.012, 1, 1, 0.5, 8), x + 0.012, -0.2 - i * 0.16, 0.148 + i * 0.004); };
    W.loden.side = THREE.DoubleSide; coat(W.loden, -0.17, 0.19, 0.95); s.add(M.seat, tube([[0.17, -0.42, 0.09], [0.15, -0.1, 0.09], [0.17, 0.075, 0.075], [0.2, -0.1, 0.1], [0.19, -0.56, 0.1]], 0.032, 0.034, 26, 8)); for (let i = 0; i < 5; i++) s.beam(M.seat, [0.165 + i * 0.013, -0.56, 0.1], [0.162 + i * 0.015, -0.63, 0.1], 0.007);
    s.add(W.grey, lathe([[0, 0.12], [0.05, 0.125], [0.085, 0.1], [0.098, 0.01], [0.16, -0.012], [0.165, -0.005], [0.1, 0.02], [0.095, 0.0]], 24), -0.5, 0.0, 0.13, 1.2, 0, 0.1); s.add(M.seat, new THREE.TorusGeometry(0.098, 0.009, 6, 24), -0.5, 0.008, 0.145, 1.2 - Math.PI / 2, 0, 0.1); s.add(W.trim, ball(0.012, 0.6, 5, 1.6, 10), -0.42, 0.07, 0.19, 0.5, 0, -0.4);
    s.add(M.sack, pillow(0.34, 0.2, 0.42, 5).rotateX(Math.PI / 2), 0.5, -0.36, 0.11); s.add(W.leather, pillow(0.35, 0.21, 0.2, 5).rotateX(Math.PI / 2), 0.5, -0.235, 0.115); for (const q of [-0.08, 0.08]) { s.box(W.leather, 0.022, 0.24, 0.012, 0.5 + q, -0.5, 0.212, art0); s.box(M.brass, 0.03, 0.03, 0.012, 0.5 + q, -0.38, 0.218, art0); } s.add(W.leather, tube([[0.44, -0.18, 0.06], [0.47, 0.03, 0.07], [0.53, 0.03, 0.07], [0.56, -0.18, 0.06]], 0.011, 0.011, 14, 6)); s.add(M.seat, new THREE.CylinderGeometry(0.06, 0.06, 0.36, 16), 0.5, -0.115, 0.1, 0, 0, Math.PI / 2);
  });
  for (const [z, a] of [[1.2, 0.1], [1.36, -0.12]]) put(k, [-ix + 0.2, fl, z], [0, Math.PI / 2 + a, 0], (s) => { s.add(W.leather, lathe([[0.05, 0.03], [0.053, 0.12], [0.056, 0.25], [0.062, 0.27], [0.056, 0.275], [0.045, 0.2]], 16).scale(1, 1, 1.15), 0, 0, -0.03); s.add(W.leather, ball(0.057, 0.95, 0.95, 1.9), 0, 0.055, 0.045); s.box(M.black, 0.1, 0.022, 0.27, 0, 0, 0.03, art0); s.add(W.grey, new THREE.TorusGeometry(0.056, 0.014, 7, 18).scale(1, 1, 1), 0, 0.272, -0.03, Math.PI / 2); for (let i = 0; i < 3; i++) s.add(M.seat, tube([[-0.03, 0.11 + i * 0.035, 0.028 - i * 0.002], [0, 0.115 + i * 0.035, 0.036 - i * 0.002], [0.03, 0.11 + i * 0.035, 0.028 - i * 0.002]], 0.005, 0.005, 6, 5)); });
  k.solid(0.3, 0.36, -ix + 0.2, 1.28, fl + 0.26, 0, 0, 'nocam');
  // Row of mugs over the cheese rack
  bar(k, W.beam, 0.025, 0.09, 1.1, ix - 0.03, 1.98, -0.48, { c: 0.01 }); for (let i = 0; i < 4; i++) { const z = -0.88 + i * 0.27; spar(k, W.pine, [ix - 0.04, 2.01, z], [ix - 0.11, 2.035, z], 0.014, 0.014, 0.006); put(k, [ix - 0.09, 1.965, z], [0, 0, 0.12], (s) => mug(s, W, M, 0, -0.082, 0, Math.PI / 2)); }
  // Socks drying on a line over the stove bench
  const a = [-ix + 0.03, 2.36, -0.62], b = [-1.6, 2.5, -0.62], n = 5, at = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - 0.1 * Math.sin(t * Math.PI), a[2]]; k.add(W.rope, tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.006, 0.006, 24, 5));
  for (let i = 0; i < n; i++) sock(k, W, M, at(0.16 + i * 0.17), [['grey', 'seat'], ['grey', 'seat'], ['cream', 'wool'], ['cream', 'wool'], ['loden', 'cream']][i], i);
}
/** Thick woollen sock with a different heel, toe and cuff, pegged by its cuff. */
function sock(k, W, M, [x, y, z], [main, trim], i) {
  const m = (n) => W[n] && n !== 'trim' ? W[n] : M[n]; put(k, [x, y, z], [0.05, 0.35 + (i % 3) * 0.22, (i % 2 ? 1 : -1) * 0.05], (s) => {
    const sq = (g) => g.scale(1, 1, 0.55); s.add(m(main), sq(tube([[0, -0.03, 0], [0, -0.14, 0], [0.003, -0.25, 0], [0.02, -0.315, 0], [0.07, -0.345, 0], [0.13, -0.355, 0]], 0.047, 0.044, 22, 12))); s.add(m(trim), sq(tube([[0, -0.005, 0], [0, -0.065, 0]], 0.053, 0.053, 4, 12))); s.add(m(trim), ball(0.0475, 1.1, 0.95, 0.56), 0.135, -0.355, 0); s.add(m(trim), ball(0.047, 1, 1, 0.56), 0.0, -0.3, 0); s.add(m(trim), sq(tube([[0, -0.1, 0], [0, -0.12, 0]], 0.0495, 0.0495, 2, 12))); bar(s, W.split, 0.014, 0.075, 0.02, 0, -0.03, 0.034, { c: 0.004 });
  });
}

/** Cuckoo clock on the back wall, drawn a third larger than life. Its doors, its bird, the two weights and the pendulum move, see huttoys.js. */
function clock(k, W, M) {
  const g = new THREE.Group(), art0 = { solid: false }, part = (x, y, z, fn) => { const q = new THREE.Group(), b = new Kit(null); fn(b); b.finish(q); q.position.set(x, y, z); g.add(q); return q; }, s = new Kit(null);
  s.box(W.beam, 0.24, 0.3, 0.14, 0, 0.02, 0.07, art0); s.add(W.beam, cutout([[-0.13, 0], [0.13, 0], [0, 0.14]], [], 0.13), 0, 0.31, 0.07); for (const q of [-1, 1]) bar(s, W.pine, 0.24, 0.022, 0.2, q * 0.085, 0.375, 0.085, { c: 0.006, rz: -q * 0.83 }); s.add(W.art, art(new THREE.PlaneGeometry(0.17, 0.17), 'dial'), 0, 0.14, 0.142);
  for (const q of [-1, 1]) { for (let i = 0; i < 6; i++) s.add(i % 2 ? W.pine : W.loden, ball(0.035, 0.55, 1.15, 0.3, 10), q * (0.12 + (i % 2) * 0.016), 0.04 + i * 0.055, 0.135, 0, 0, q * (0.7 + (i % 3) * 0.4)); s.add(W.bone, tube([[0, 0.46, 0.12], [q * 0.05, 0.5, 0.13], [q * 0.085, 0.57, 0.12]], 0.008, 0.002, 10, 6)); }
  s.box(W.beam, 0.27, 0.03, 0.17, 0, 0, 0.075, art0); s.add(W.beam, new THREE.TorusGeometry(0.047, 0.007, 6, 18, Math.PI), 0, 0.415, 0.137); s.box(new THREE.MeshBasicMaterial({ color: 0x0b0604 }), 0.068, 0.076, 0.004, 0, 0.334, 0.134, art0); s.finish(g);
  const doors = [-1, 1].map((q) => part(q * 0.034, 0.335, 0.139, (b) => b.box(W.red, 0.033, 0.075, 0.008, -q * 0.017, 0, 0, { ...art0, uv: 2 })));
  const weights = [[-0.06, 0.42], [0.06, 0.6]].map(([x, l]) => part(x, 0, 0.07, (b) => { b.beam(M.brass, [0, 0, 0], [0, -l, 0], 0.004); b.add(W.leather, ball(0.026, 1, 1.9, 1, 12), 0, -l - 0.05, 0); for (let i = 0; i < 4; i++) b.add(W.leather, new THREE.TorusGeometry(0.022 + 0.005 * Math.sin((i + 0.5) * 0.8), 0.006, 5, 9), 0, -l - 0.018 - i * 0.02, 0, Math.PI / 2); }));
  const pendulum = part(0, 0, 0.04, (b) => { b.beam(W.pine, [0, 0, 0], [0, -0.26, 0], 0.008); b.add(W.pine, new THREE.CylinderGeometry(0.034, 0.034, 0.008, 18), 0, -0.27, 0.002, Math.PI / 2); });
  // The bird looks along +z. Its spring is one metre long and is squeezed to fit
  const bird = part(0, 0.366, 0.12, (b) => { b.add(W.enamel, ball(0.023, 1, 0.95, 1.4)); b.add(W.trim, ball(0.0205, 0.92, 0.92, 1.3), 0, -0.0072, 0.005); b.add(W.enamel, ball(0.018), 0, 0.019, 0.024); b.add(W.cheese, new THREE.ConeGeometry(0.0065, 0.022, 8), 0, 0.018, 0.049, Math.PI / 2); b.box(W.enamel, 0.02, 0.005, 0.045, 0, 0.004, -0.045, { ...art0, rx: 0.25 }); for (const q of [-1, 1]) { b.add(M.black, ball(0.0034, 1, 1, 1, 8), q * 0.0125, 0.024, 0.034); b.add(W.red, ball(0.018, 0.3, 0.7, 1.25, 10), q * 0.0215, 0.001, -0.006, 0.2, 0, 0); } });
  const coil = new THREE.Mesh(tube(Array.from({ length: 145 }, (_, i) => [Math.cos(i * 0.7854) * 0.011, Math.sin(i * 0.7854) * 0.011, i / 144]), 0.0016, 0.0016, 290, 5), M.brass); coil.position.set(0, 0.366, 0.12); g.add(coil);
  g.position.set(0.5, 1.84, -H.iz + 0.02); g.scale.setScalar(1.3); k.group.add(g); k.cuckoo = { group: g, doors, weights, pendulum, bird, coil };
}

/** Tie beams, the long high beam, and the low beam for the cowbells, all walkable. */
function beams(k, W, M) {
  const { ix, iz, tieY, highY, bellY, ties, bellZ, lamp } = H; for (const x of ties) { bar(k, W.beam, 0.2, 0.2, iz * 2 + 0.06, x, tieY - 0.2, 0, { c: 0.025, wob: 0.02, solid: true }); for (const s of [-1, 1]) spar(k, W.beam, [x, 2.2, s * (iz - 0.02)], [x, tieY - 0.12, s * (iz - 0.52)], 0.1, 0.1, 0.015); bar(k, W.beam, 0.12, roofUnder(0) - highY - 0.1, 0.12, x, highY, 0, { c: 0.015 }); k.solid(0.12, 0.12, x, 0, 4.2, highY, 0, 'nocam'); }
  bar(k, W.beam, ix * 2 + 0.06, 0.18, 0.18, 0, highY - 0.18, 0, { c: 0.025, wob: 0.02 }); k.solid(ix * 2, 0.2, 0, 0, highY, highY - 0.18); bar(k, W.beam, ix * 2 + 0.06, 0.18, 0.14, 0, roofUnder(0) - 0.24, 0, { c: 0.02 });
  const x0 = ties[1] - 0.1; bar(k, W.beam, ix - x0, 0.17, 0.18, (x0 + ix) / 2, bellY - 0.17, bellZ, { c: 0.025, wob: 0.015 }); k.solid(ix - x0, 0.2, (x0 + ix) / 2, bellZ, bellY, bellY - 0.17, 0, 'nocam'); bar(k, W.beam, 0.1, tieY - bellY, 0.1, ties[1], bellY - 0.02, bellZ, { c: 0.015 }); k.box(W.iron, 0.13, 0.2, 0.2, ties[1], bellY - 0.185, bellZ, { solid: false });
  k.beam(W.iron, [lamp[0], highY - 0.17, 0], [lamp[0], lamp[1] + 0.2, 0], 0.008); lantern(k, W, M, ...lamp);
}

/** Cowbells on embroidered straps. Each hangs in a group that turns about local x to swing. */
function bells(k, W, M) {
  const brass = M.brass, hang = (lx, ly, lz, r, L, flat, parent = k.group) => {
    const g = new THREE.Group(), b = new Kit(null), h = r * 1.75, y0 = -L, dark = flat ? W.bronze : brass;
    // Strap: a flat loop from the peg down through the bell's staple
    const n = 26, w = r * 0.42, pos = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, a = t * TAU, y = -L / 2 + (Math.cos(a) * L) / 2, z = Math.sin(a) * r * 0.36 * (1 - 0.35 * Math.cos(a)); for (const s of [-1, 1]) { pos.push((s * w) / 2, y, z); uv.push(s < 0 ? 0 : 1, (t * 2) % 1.0001); } } for (let i = 0; i < n; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const st = new THREE.BufferGeometry(); st.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); st.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); st.setIndex(ix); st.computeVertexNormals(); b.add(W.art, art(st, 'strap')); b.box(brass, w * 1.15, r * 0.3, 0.008, 0, -L * 0.62, r * 0.4, { solid: false });
    b.add(dark, new THREE.TorusGeometry(r * 0.24, r * 0.05, 8, 16), 0, y0 - r * 0.02, 0, 0, Math.PI / 2);
    // Cast bell, or the wide-bellied hammered sort
    const prof = flat ? [[0, 0], [0.42, -0.02], [0.72, -0.16], [0.92, -0.5], [1.0, -0.95], [0.95, -1.35], [0.8, -1.7], [0.76, -1.7], [0.9, -1.3], [0.94, -0.9], [0.6, -0.2]] : [[0, 0], [0.38, -0.02], [0.56, -0.12], [0.62, -0.45], [0.7, -0.9], [0.84, -1.35], [1.0, -1.62], [1.02, -1.72], [0.94, -1.72], [0.78, -1.35], [0.62, -0.8], [0.5, -0.2]];
    b.add(dark, lathe(new THREE.SplineCurve(prof.map(V2)).getPoints(40).map((p) => [Math.max(0, p.x) * r, p.y * r]), 36).scale(1, 1, flat ? 0.72 : 1), 0, y0 - r * 0.22, 0); for (const [c, q] of flat ? [] : [[-0.5, 0.645], [-1.3, 0.835], [-1.6, 0.995]]) b.add(brass, new THREE.TorusGeometry(q * r, r * 0.022, 6, 30), 0, y0 - r * 0.22 + c * r, 0, Math.PI / 2); b.beam(W.iron, [0, y0 - r * 0.6, 0], [0, y0 - r * 1.9, 0], r * 0.09); b.add(W.iron, ball(r * 0.17), 0, y0 - r * 1.93, 0);
    b.finish(g); g.position.set(lx, ly, lz); parent.add(g); return { group: g, pos: k.world(lx, ly - L - h * 0.6, lz) };
  }, y = H.bellY - 0.165, z = H.bellZ;
  k.bells = [[1.58, 0.15, 0.36, true, 1], [2.0, 0.12, 0.3, false, 0.66], [2.36, 0.095, 0.26, true, 0.36], [2.66, 0.07, 0.22, false, 0]].map(([x, r, L, flat, size]) => ({ ...hang(x, y, z, r, L, flat), size }));
  // The bell the man rings when the weather turns: on an iron bracket to the right of the door
  const bx = 0.98, by = 2.2, bz = H.F + 0.24, br = new Kit(null); br.box(W.iron, 0.05, 0.3, 0.012, bx, by - 0.24, H.F + 0.008, { solid: false }); br.beam(W.iron, [bx, by + 0.01, H.F], [bx, by + 0.01, bz + 0.05], 0.018); br.add(W.iron, tube([[bx, by - 0.2, H.F + 0.01], [bx, by - 0.16, H.F + 0.13], [bx, by, bz - 0.04]], 0.007, 0.007, 12, 6)); br.finish(k.group);
  k.doorBell = hang(bx, by, bz, 0.085, 0.1, false); const cord = new THREE.Mesh(tube([[0, -0.26, 0], [0.01, -0.45, 0.01], [0, -0.7, 0]], 0.006, 0.006, 8, 5), W.rope); cord.add(new THREE.Mesh(ball(0.02, 1, 1.5, 1, 10).translate(0, -0.72, 0), W.rope)); k.doorBell.group.add(cord);
}

/** Soft shadows where furniture meets the floor. The room has no light that would make them. */
function soften(k) {
  const y = H.floor, list = [[-2.5, -1.8, 2.0, 2.0], [-2.45, -0.85, 2.0, 0.95], [-3.0, 0.0, 0.8, 1.5], [2.1, 1.4, 1.7, 1.25], [2.35, 2.3, 2.3, 0.9], [3.05, 1.3, 0.9, 2.0], [1.92, 0.6, 0.65, 0.65], [2.2, -2.0, 2.7, 1.5], [3.05, -0.48, 0.9, 1.9], [-2.17, 2.25, 1.6, 0.85], [0.82, -2.22, 0.5, 0.5], [-1.58, -2.24, 0.62, 0.62], [-3.05, 1.28, 0.6, 0.6], [-1.28, -0.42, 0.3, 0.3], [H.seat.x, H.seat.z, 1.25, 1.2]];
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), list.length), o = new THREE.Object3D(); list.forEach(([x, z, sx, sz], i) => { o.position.set(x, y + 0.004 + i * 0.0004, z); o.scale.set(sx, 1, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.renderOrder = 1; k.group.add(m);
}

/** Drifts against the walls: one soft surface, with the same domes as colliders. */
function drifts(k, W) {
  const s = 0.15, nx = 100, nz = 92, g = new THREE.PlaneGeometry(nx * s, nz * s, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position, idx = [], bank = (x, z) => { const dx = Math.max(0, Math.abs(x) - H.X), dz = Math.max(0, Math.abs(z) - H.F), h = dz && z > 0 ? 0.16 * smooth(0.9, 1.6, Math.abs(x)) : z < 0 && dz ? 0.5 : 0.34; return h * Math.exp(-((dx * dx + dz * dz) / 0.45)); }, up = (x, z) => { let a = 0; for (const [cx, cz, r, h] of DRIFTS) { const d = Math.hypot(x - cx, z - cz); if (d < r) { const t = moundTop({ r, h, y: 0 }, d); a = Math.max(a, t) + 0.12 * Math.min(a, t); } } return Math.max(a, bank(x, z)) * (0.9 + 0.2 * fbm(x * 1.1 + 50, z * 1.1 + 50, 3)); };
  // Blurred a little, so that the heaps run together and fade out into the flat snow
  let h = Float32Array.from({ length: p.count }, (_, i) => up(p.getX(i), p.getZ(i))); for (let n = 0; n < 3; n++) for (const o of [1, nx + 1]) h = h.map((v, i) => 0.4 * v + 0.22 * ((h[i - o] ?? v) + (h[i + o] ?? v)) + 0.08 * ((h[i - 2 * o] ?? v) + (h[i + 2 * o] ?? v))); for (let i = 0; i < p.count; i++) p.setY(i, h[i] - 0.025);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1, mx = p.getX(a) + s / 2, mz = p.getZ(a) + s / 2; if (Math.max(p.getY(a), p.getY(a + 1), p.getY(b), p.getY(b + 1)) < -0.015 || (Math.abs(mx) < H.X - 0.12 && Math.abs(mz) < H.F - 0.12)) continue; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  // How high the drift is at a place in the world, or nothing where there is none: whoever walks there walks on it
  const cs = Math.cos(k.yaw), sn = Math.sin(k.yaw), top = (i, j) => p.getY(j * (nx + 1) + i);
  k.drift = (X, Z) => { const dx = X - k.o.x, dz = Z - k.o.z, x = dx * cs - dz * sn, z = dx * sn + dz * cs, u = x / s + nx / 2, v = z / s + nz / 2; if (u < 0 || v < 0 || u >= nx || v >= nz || (Math.abs(x) < H.X - 0.05 && Math.abs(z) < H.F - 0.05)) return -Infinity; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, y = lerp(lerp(top(i, j), top(i + 1, j), a), lerp(top(i, j + 1), top(i + 1, j + 1), a), b); return y > -0.015 ? k.o.y + y : -Infinity; };
  g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, W.snow); m.receiveShadow = true; k.group.add(m); k.drifts = DRIFTS.map(([x, z, r, h]) => { const q = k.world(x, 0, z); return k.physics.addMound({ x: q.x, z: q.z, r, h, y: k.o.y }); });
}
