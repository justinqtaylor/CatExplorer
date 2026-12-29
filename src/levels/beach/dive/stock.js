import * as THREE from 'three';
import { rest } from './pace.js';
import { wet } from './water.js';

// The corals, sponges and animals: small files made by tools/dive, in the same format as those of photo/things.js. Sources: data/LICENSE.txt.

const FILES = import.meta.glob('./data/*.*', { eager: true, query: '?url', import: 'default' }), got = new Map();
const get = async (name) => { const r = await fetch(FILES['./data/' + name]); if (!r.ok || /html/.test(r.headers.get('content-type'))) throw new Error(`${name} (${r.status})`); return r; };
/** The meshes of a file: short numbers, every row on its own and as steps from the vertex before. See save() in tools/things/pack.py. */
async function unpack(buf) {
  const n = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let at = 4 + n;
  const rows = async (T, v, k) => { const a = new T(buf, at, v * k), o = new T(v * k); at += v * k * T.BYTES_PER_ELEMENT; for (let j = 0; j < k; j++) { await rest(); for (let i = 0, s = 0; i < v; i++) { s += a[j * v + i]; o[i * k + j] = s; } } return o; }, out = [];
  for (const { v, i, lo, e, ul, ue } of head.lods) {
    const p = await rows(Uint16Array, v, 3), t = await rows(Uint16Array, v, 2), q = await rows(Uint8Array, v, 3), b = new Uint8Array(buf, at, i * 4), ix = new (v > 65535 ? Uint32Array : Uint16Array)(i), P = new Float32Array(v * 3), T = new Float32Array(v * 2), N = new Int8Array(v * 4); at += i * 4; at += -(at - 4 - n) & 3;
    for (let k = 0, s = 0; k < i; k++) { if (k % 20000 === 0) await rest(); s = (s + (b[k] | b[i + k] << 8 | b[2 * i + k] << 16 | b[3 * i + k] << 24)) | 0; ix[k] = s; }
    for (let k = 0; k < v; k++) { if (k % 8000 === 0) await rest(); for (let j = 0; j < 3; j++) { P[k * 3 + j] = lo[j] + p[k * 3 + j] / 65535 * e[j]; N[k * 4 + j] = q[k * 3 + j]; } for (let j = 0; j < 2; j++) T[k * 2 + j] = ul[j] + t[k * 2 + j] / 65535 * ue[j]; }
    await rest(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); out.push(g);
  } return out;
}
async function picture(name, color) {
  const t = new THREE.Texture(await createImageBitmap(await (await get(name + '.avif')).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = /reef|crust/.test(name) ? 8 : 4; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
const keep = (key, f) => { if (!got.has(key)) got.set(key, f().catch((e) => { got.delete(key); throw e; })); return got.get(key); };
export const pic = (name) => keep('p ' + name, () => picture(name, !/_n$/.test(name)));
export const mesh = (name) => keep('m ' + name, async () => unpack(await new Response((await get(name + '.bin')).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
export const data = (name) => keep('j ' + name, async () => (await get(name + '.json')).json());
/** Things to be there, all at once: { name: { lods, map, relief } } */
export async function fetchAll(names) { const o = {}; await Promise.all(names.map(async (n) => { const [lods, map, relief] = await Promise.all([mesh(n), pic(n + '_c'), pic(n + '_n')]); o[n] = { lods, map, relief }; })); return o; }

/** The picture holds the relief in red and green and the roughness in blue. `o.bump`: GLSL on mN, the relief before it is turned; `o.turned`: GLSL on the finished normal. */
export function skin(T, { color = 0xffffff, key = '', side = THREE.FrontSide, relief = 1, ...o } = {}) {
  const m = wet(new THREE.MeshStandardMaterial({ map: T.map, normalMap: T.relief, normalScale: new THREE.Vector2(relief, -relief), color, roughness: 1, side }), { key: 's' + key, ...o }), f = m.onBeforeCompile;
  Object.defineProperty(m, 'onBeforeCompile', { value: (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'vec4 tN = texture2D(normalMap, vNormalMapUv); vec3 mN = vec3((tN.xy*2. - 1.)*normalScale, 0.); ' + (o.bump || '') + ' mN.z = sqrt(max(.05, 1. - dot(mN.xy, mN.xy))); normal = whole(tbn*mN, whole(nonPerturbedNormal, vec3(0.,0.,1.))); roughnessFactor = clamp(roughness*tN.b, .05, 1.); ' + (o.turned || '')); }, configurable: true, writable: true }); return m;
}

const S = new THREE.Sphere(), F = new THREE.Frustum(), M = new THREE.Matrix4();
/** Many of one thing, in finer and coarser meshes: near the camera the fine ones. What is out of sight, or lost in the haze, is not drawn. */
export class Crowd {
  /** places: matrices. steps: up to how many meters each mesh is good for. */
  constructor(scene, geos, material, places, { steps = [10, 24, 64], cast = true, tint, wide = 1, name } = {}) {
    this.name = name; for (const k of geos) if (!k.boundingSphere) k.computeBoundingSphere(); this.steps = steps; this.list = places.map((m, i) => { const g = geos[0].boundingSphere, c = g.center.clone().applyMatrix4(m); return { m, x: c.x, y: c.y, z: c.z, r: g.radius * m.getMaxScaleOnAxis() * wide, c: tint?.[i], lod: -1 }; });
    this.sets = steps.map((_, i) => { const o = new THREE.InstancedMesh(geos[Math.min(i, geos.length - 1)], material, places.length); o.count = 0; o.frustumCulled = false; o.castShadow = cast && i < 2; o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (tint) { o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(places.length * 3), 3); } scene.add(o); return o; });
  }
  update(cam) {
    const n = this.sets.map(() => 0), p = cam.position; for (const k of this.list) {
      const d = Math.hypot(k.x - p.x, k.y - p.y, k.z - p.z) - k.r; if (d > 9) { S.center.set(k.x, k.y, k.z); S.radius = k.r + 0.5; if (!F.intersectsSphere(S)) continue; }
      let l = 0; while (l < this.steps.length && d > this.steps[l] * (l === k.lod ? 1.08 : 1)) l++; if (l >= this.steps.length) continue; k.lod = l; const o = this.sets[l], i = n[l]++; k.m.toArray(o.instanceMatrix.array, i * 16); if (k.c) k.c.toArray(o.instanceColor.array, i * 3);
    }
    this.sets.forEach((o, l) => { o.count = n[l]; o.visible = n[l] > 0; if (n[l]) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; } });
  }
  static look(cam) { cam.updateMatrixWorld(); F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
}
