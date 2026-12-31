import * as THREE from 'three';
import { patch, shared } from '../world/materials.js';

// Scanned and modeled things in place of those made by the code: the generator in the cellar, tires, shells, driftwood. The files come over the network while the level is being built and after it.
// Until one is there, and in the other settings, the thing made by the code stands in its place; it also keeps its walls and whatever one can do with it. Built by tools/things, sources in public/photo/things/LICENSE.txt.

const BASE = import.meta.env.BASE_URL + 'photo/things/', stock = new Map(), waiting = new Map(), mats = new Map(), UP = new THREE.Vector3(0, 1, 0);
/** What there is, the most seen first. */
const NAMES = ['turk0', 'turk1', 'pear0', 'pear1', 'cart', 'parked', 'conch', 'tyre', 'rope', 'basket', 'cooler', 'drift', 'root', 'generator', 'crate', 'wicker', 'coconut', 'half', 'motor', 'drum', 'cannon', 'buoy', 'ledge0', 'ledge1', 'ledge2', 'ledge3', 'ledge4'];

/** Those that wear the pictures of another one. */
const SAME = { parked: 'cart', turk1: 'turk0', pear1: 'pear0', ledge1: 'ledge0', ledge2: 'ledge0', ledge3: 'ledge0', ledge4: 'ledge0' }, pics = new Map();

const get = async (name) => { const r = await fetch(BASE + name, { priority: 'low' }); if (!r.ok || /html/.test(r.headers.get('content-type'))) throw new Error(`${name} (${r.status})`); return r; };
/** The meshes of a file: short numbers, every row on its own and as steps from the vertex before. See save() in tools/things/pack.py. */
function unpack(buf) {
  const n = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let at = 4 + n;
  const rows = (T, v, k) => { const a = new T(buf, at, v * k), out = new T(v * k); at += v * k * T.BYTES_PER_ELEMENT; for (let j = 0; j < k; j++) for (let i = 0, s = 0; i < v; i++) { s += a[j * v + i]; out[i * k + j] = s; } return out; };
  head.lods = head.lods.map(({ v, i, lo, e, ul, ue }) => {
    const p = rows(Uint16Array, v, 3), t = rows(Uint16Array, v, 2), q = rows(Uint8Array, v, 3), b = new Uint8Array(buf, at, i * 4), ix = new (v > 65535 ? Uint32Array : Uint16Array)(i), P = new Float32Array(v * 3), T = new Float32Array(v * 2), N = new Int8Array(v * 4); at += i * 4; at += -(at - 4 - n) & 3;
    for (let k = 0, s = 0; k < i; k++) { s = (s + (b[k] | b[i + k] << 8 | b[2 * i + k] << 16 | b[3 * i + k] << 24)) | 0; ix[k] = s; }
    for (let k = 0; k < v; k++) { for (let j = 0; j < 3; j++) { P[k * 3 + j] = lo[j] + p[k * 3 + j] / 65535 * e[j]; N[k * 4 + j] = q[k * 3 + j]; } for (let j = 0; j < 2; j++) T[k * 2 + j] = ul[j] + t[k * 2 + j] / 65535 * ue[j]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); return g; });
  return head;
}
let line = Promise.resolve(); const rest = () => new Promise((ok) => setTimeout(ok, 30));
async function picture(name, color, renderer) {
  const t = new THREE.Texture(await createImageBitmap(await (await get(name + '.avif')).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  await (line = line.catch(() => {}).then(() => { renderer.initTexture(t); return rest(); })); return t;
}
async function fetchOne(name, renderer) {
  const of = SAME[name] || name, pic = (k, c) => { if (!pics.has(k)) pics.set(k, picture(k, c, renderer)); return pics.get(k); }, [head, map, normalMap] = await Promise.all([get(name + '.bin').then((r) => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).then(unpack), pic(of + '_c', true), pic(of + '_n', false)]);
  stock.set(name, { ...head, map, normalMap }); for (const f of waiting.get(name) || []) f(); waiting.delete(name);
}
/** One of them alone, for a place that has no use for the others */
export async function model(name, renderer) { if (!stock.has(name)) await fetchOne(name, renderer); return stock.get(name); }
/** Gets everything, three files at a time. Whatever does not come keeps its old look. */
export async function start(renderer) { const l = [...NAMES], one = async () => { for (let n; (n = l.shift());) if (!stock.has(n)) await fetchOne(n, renderer).catch((e) => console.warn('A thing keeps its old look:', e.message)); }; await Promise.all([one(), one(), one()]); }

/** The picture holds the relief in red and green and the roughness in blue. The other settings: `color` over everything, `pale`: how far the sun has bleached it, no two alike and the pink inside of a shell last, `paint`: another color for what is painted blue, `dust`: up to that height there is sand on it, below zero: all over. */
function material(name, env, { color = 0xffffff, pale = 0, dust = 0, paint, side = THREE.FrontSide, metal = 0, env: k = 0.55 } = {}) {
  const key = [name, color, pale, dust, paint, side, metal].join('|'), T = stock.get(name); if (!mats.has(key)) mats.set(key, patch(new THREE.MeshStandardMaterial({ map: T.map, normalMap: T.normalMap, normalScale: new THREE.Vector2(1, -1), color, roughness: 1, metalness: metal, envMap: env, envMapIntensity: k, side, shadowSide: THREE.DoubleSide }), {
    key: 'thing', uniforms: { uPale: { value: pale }, uDust: { value: dust }, uPaint: { value: new THREE.Color(paint ?? 0) }, uPainted: { value: paint === undefined ? 0 : 1 }, uNoise: shared.uNoise }, vertHead: 'varying vec4 vTP;', vert: { begin_vertex: 'vTP = vec4(position, .5);\n#ifdef USE_INSTANCING\n vTP.w = fract(sin(dot(instanceMatrix[3].xz, vec2(12.99,78.23)))*4375.85);\n#endif' }, fragHead: 'uniform float uPale, uDust, uPainted; uniform vec3 uPaint; uniform sampler2D uNoise; varying vec4 vTP;', frag: { map_fragment: 'if (uPainted > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, uPaint*(dot(diffuseColor.rgb, vec3(.3,.6,.1))/.095), smoothstep(.0, .05, diffuseColor.b - diffuseColor.r)); if (uDust != 0.) { vec3 dn = texture2D(uNoise, vTP.xz*.9).rgb*.5 + texture2D(uNoise, vTP.zy*.8).rgb*.5; float dk = uDust < 0. ? -uDust*(.45 + .55*smoothstep(.2, .8, dn.g)) : smoothstep(uDust*(.55+dn.g*.9), 0., vTP.y)*.55 + smoothstep(.50, .72, dn.r)*.10; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.56,.49,.39)*(.8+dn.b*.4), dk); } diffuseColor.rgb = mix(diffuseColor.rgb, diffuse*(vec3(.66,.62,.555) + .85*dot(diffuseColor.rgb, vec3(.3,.6,.1)))*(.86 + .22*vTP.w), uPale*(1. - (.35 + .4*vTP.w)*smoothstep(.10, .34, diffuseColor.r - diffuseColor.g)));' },
    fragReplace: { normal_fragment_maps: 'vec4 tN = texture2D(normalMap, vNormalMapUv); vec3 mN = vec3((tN.xy*2. - 1.)*normalScale, 0.); mN.z = sqrt(max(.05, 1. - dot(mN.xy, mN.xy))); normal = normalize(tbn*mN); roughnessFactor = clamp(roughness*tN.b, .05, 1.);' } })); return mats.get(key);
}
const own = new Map(), made = (make, T, env) => { if (!own.has(T.map)) own.set(T.map, make(T, env)); return own.get(T.map); };
/** A place: [x, y, z, turn, size], or a matrix. */
export const spot = (p) => (p.isMatrix4 ? p : new THREE.Matrix4().compose(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Quaternion().setFromAxisAngle(UP, p[3] || 0), new THREE.Vector3(1, 1, 1).multiplyScalar(p[4] || 1)));
/** The same, but lying on its side (tip: how far it is turned from standing), its middle at x, y, z; mid: how high its middle is when it stands. */
export const flat = (x, y, z, turn, s, mid, tip = Math.PI / 2) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tip, tip === Math.PI / 2 ? 0 : turn, tip === Math.PI / 2 ? turn : 0))).multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(0, -mid, 0));
const E = new THREE.Euler(), Q = new THREE.Quaternion(), A = new THREE.Vector3();
/** The places of a scatter list ({ x, y, z, s, rx, ry, rz }, see world/plants.js) as matrices, in tiles of so many meters. */
export function tiles(items, tile) { const t = new Map(); for (const i of items) { const k = Math.floor(i.x / tile) + ',' + Math.floor(i.z / tile); if (!t.has(k)) t.set(k, []); t.get(k).push(new THREE.Matrix4().compose(new THREE.Vector3(i.x, i.y, i.z), Q.setFromEuler(E.set(i.rx || 0, i.ry || 0, i.rz || 0)), new THREE.Vector3(i.s * (i.sx || 1), i.s * (i.sy || 1), i.s * (i.sz || 1)))); } return [...t.values()]; }
/** A place on sloping ground for something long: H(x, z) is the height, half: how far to both sides it lies on. */
export function onGround(H, x, z, yaw, s, half) { const c = Math.cos(yaw), n = Math.sin(yaw), a = new THREE.Vector3(2 * half * c, H(x + half * c, z - half * n) - H(x - half * c, z + half * n), -2 * half * n).normalize(), w = 0.3, b = new THREE.Vector3(2 * w * n, H(x + w * n, z + w * c) - H(x - w * n, z - w * c), 2 * w * c), up = b.cross(a).normalize(), m = new THREE.Matrix4().makeBasis(a, up, new THREE.Vector3().crossVectors(a, up)); return m.scale(new THREE.Vector3(s, s, s)).setPosition(x, H(x, z), z); }
/** Lifts or lowers it until its lowest corner is `deep` (times its size) below the place it was given. */
function settle(g, m, deep) { const p = g.attributes.position, e = m.elements; let y = 1e9; for (let i = 0; i < p.count; i++) y = Math.min(y, e[1] * p.getX(i) + e[5] * p.getY(i) + e[9] * p.getZ(i)); m = m.clone(); m.elements[13] -= y + deep * A.setFromMatrixColumn(m, 0).length(); return m; }
/** Takes something made by the code out of the level for good. */
export function drop(level, old) { const gone = new Set(); old.traverse((m) => gone.add(m)); for (let i = level.fades.length; i--;) if (gone.has(level.fades[i].m)) level.fades.splice(i, 1); old.removeFromParent(); old.traverse((m) => { m.geometry?.dispose(); }); }
/** Puts `name` at every place in `list`, as soon as it has arrived, and takes `old` away. near: up to there with all its triangles; to: up to there at all; sit: see settle; parent: something that moves, and the list is in its measures. */
export function put(level, name, list, old, { near = 16, to = 90, parent, sit, cast = true, ...look } = {}) {
  const show = () => {
    const T = stock.get(name), mat = material(name, level.env, look), at = list.map(spot).map((m) => (sit === undefined ? m : settle(T.lods[T.lods.length - 1], m, sit))), made = T.lods.map((g) => { let m; if (at.length > 1) { m = new THREE.InstancedMesh(g, mat, at.length); at.forEach((q, i) => m.setMatrixAt(i, q)); } else { m = new THREE.Mesh(g, mat); at[0].decompose(m.position, m.quaternion, m.scale); } m.castShadow = cast; m.receiveShadow = true; return m; });
    for (const o of [old].flat()) if (o) drop(level, o); if (parent) { parent.add(made[0]); return; } made.forEach((m, i) => { level.scene.add(m); level.fade(m, i ? near : 0, i === made.length - 1 ? to : near); }); };
  if (stock.has(name)) show(); else { if (!waiting.has(name)) waiting.set(name, []); waiting.get(name).push(show); }
}
/** For a thing in several pieces that move by themselves: piece i goes into the group homes[i] (or into each of several), with looks[i], and everything that hung in `g` before goes away. then(T) can put the groups right. to: for what stands still, how far off it is seen. */
export function pieces(level, name, g, homes, then, looks = [], to = 0) {
  const old = []; g.traverse((m) => m.isMesh && old.push(m)); const show = () => { const T = stock.get(name); for (const m of old) { m.removeFromParent(); m.geometry.dispose(); } T.lods.forEach((q, i) => { for (const h of [homes[i] || []].flat()) { const m = new THREE.Mesh(q, material(name, level.env, looks[i])); m.castShadow = m.receiveShadow = true; h.add(m); } }); if (to) level.fade(g, 0, to); then?.(T); }; if (stock.has(name)) show(); else { if (!waiting.has(name)) waiting.set(name, []); waiting.get(name).push(show); }
}
/** The same for a scatter list, in tiles. */
export const strew = (level, name, items, tile, old, o) => tiles(items, tile).forEach((l, i) => put(level, name, l, i ? null : old, o));
/** The same for a part of a Kit: `build` makes the old one, in a Kit of its own, and `list` is in the measures of that Kit. */
export function inKit(level, k, name, list, build, o = {}) {
  const q = new k.constructor(k.physics, { ...k.o, yaw: k.yaw, woodUv: k.woodUv }); build(q); q.finish(level.scene); q.group.updateMatrixWorld(true); level.fade(q.group, 0, o.to || 90); put(level, name, list.map((p) => spot(p).clone().premultiply(q.group.matrixWorld)), q.group, o);
}
/** The same shape as in a mirror. */
function mirror(g) { const o = g.clone(), P = o.attributes.position.array, N = o.attributes.normal.array, I = o.index.array; for (let i = 0; i < P.length; i += 3) P[i] *= -1; for (let i = 0; i < N.length; i += o.attributes.normal.itemSize) N[i] *= -1; for (let i = 0; i < I.length; i += 3) { const a = I[i]; I[i] = I[i + 1]; I[i + 1] = a; } o.computeBoundingSphere(); return o; }
/** The same for a plant of the island (KIND, see levels/beach/grown.js): its shapes go, those of `name` come. upto: how far each of them is seen. flip: as in a mirror; make: gives it a material of its own. */
export function grow(level, kind, name, upto, { flip, make, ...look } = {}) {
  const show = () => { const T = stock.get(name), mat = make ? made(make, T, level.env) : material(name, level.env, look); level.flora.change(kind, T.lods.map((geo, i) => ({ geo: flip ? mirror(geo) : geo, mat, cast: i < 2, from: i ? upto[i - 1] : 0, to: upto[i] }))); };
  if (stock.has(name)) show(); else { if (!waiting.has(name)) waiting.set(name, []); waiting.get(name).push(show); }
}
/** One mesh that is moved by the game takes the shape of the thing, its middle in the middle, `size` meters long. */
export function wear(level, name, mesh, size, look) {
  const show = () => { const g = stock.get(name).lods[0].clone(); g.center(); g.computeBoundingBox(); const b = g.boundingBox.getSize(new THREE.Vector3()), s = size / Math.max(b.x, b.y, b.z); g.scale(s, s, s); mesh.geometry.dispose(); mesh.geometry = g; mesh.material = material(name, level.env, look); }; if (stock.has(name)) show(); else { if (!waiting.has(name)) waiting.set(name, []); waiting.get(name).push(show); }
}
export const ready = () => NAMES.filter((n) => stock.has(n)).length === NAMES.length;
