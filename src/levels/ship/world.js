import * as THREE from 'three';
import { pixels } from '../../photo/pixels.js';
import { grids } from './light.js';
import { DECK } from './plan.js';

// Fetches the ship: shapes, pictures and light, all made beforehand by tools/ship. While the level is a draft the files lie next to it and not in `public`, so that the website does not contain them.
const FILES = import.meta.glob('./data/*', { eager: true, query: '?url', import: 'default' }), url = (n) => FILES['./data/' + n], KIND = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, int32: Int32Array, uint32: Uint32Array };

/** Rows of numbers as pack.py wrote them: one column after the other, each split into its bytes */
function rows(src, [o, n, w, type]) {
  const T = KIND[type], out = new T(n * w), size = T.BYTES_PER_ELEMENT, b = new Uint8Array(out.buffer); let p = o; for (let c = 0; c < w; c++) for (let k = 0; k < size; k++) for (let i = 0, q = c * size + k; i < n; i++, q += w * size) b[q] = src[p++]; return out;
}
const wide = (a, w, W) => { const n = a.length / w, o = new a.constructor(n * W); for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) o[i * W + c] = a[i * w + c]; return o; };
export async function unpack(u) { const raw = await new Response((await fetch(u)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(raw).getUint32(0, true), body = new Uint8Array(raw, 4 + n); return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), get: (q) => rows(body, q) }; }
/** One part of the ship as pieces that can be left out when nobody sees them */
function pieces(p, get, uvk) {
  const pos = wide(get(p.pos), 3, 4), nor = wide(get(p.nor), 3, 4), uv = Float32Array.from(get(p.uv), (v) => v / uvk), tint = get(p.tint), more = wide(get(p.more), 3, 4), lit = p.lit && get(p.lit), day = p.day && get(p.day), uv1 = p.uv1 && get(p.uv1), index = get(p.index), at = new THREE.Vector3(); if (day) for (let i = 0; i < day.length; i++) more[i * 4 + 3] = day[i];
  return p.pieces.map(([a, n, i, m]) => {
    const g = new THREE.BufferGeometry(), set = (k, A, w, norm = true) => g.setAttribute(k, new THREE.BufferAttribute(A.slice(a * w, (a + n) * w), w, norm)); set('position', pos, 4); set('normal', nor, 4); set('uv', uv, 2, false); set('tint', tint, 4); set('more', more, 4); if (lit) set('lit', lit, 4); if (uv1) set('uv1', uv1, 2);
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(index.subarray(i, i + m)) : index.slice(i, i + m), 1)); const box = new THREE.Box3(), P = g.attributes.position; for (let k = 0; k < n; k++) box.expandByPoint(at.fromBufferAttribute(P, k)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius = at.fromArray(p.size).multiply(box.max.clone().sub(box.min)).length() / 2 / Math.max(...p.size); /* the shapes are stretched by p.size, and three would take the largest of the three for all of them: then nothing in the shaft is ever out of sight */ return g;
  });
}
const flat = (data, w, h, how) => { const t = new THREE.DataTexture(data, w, h); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.unpackAlignment = 1; Object.assign(t, how); t.needsUpdate = true; return t; };
/** The light on the large things: the lamps in red, green and blue, the lamps along the handrails in alpha */
async function sheet(area, S, renderer) { const [a, b] = await Promise.all(['light', 'rail'].map((k) => pixels(url(`${k}_${area}.avif`), { w: S, h: S, straight: true }))), d = new Uint8Array(a.d.buffer); for (let i = 0; i < d.length; i += 4) d[i + 3] = b.d[i]; const t = flat(d, a.W, a.H, {}); renderer.initTexture(t); t.image.data = null; return t; }
/** What the big window lights up while it shows its picture, in one color */
async function dayOf(p, S, renderer) { const { d, W, H } = await pixels(url(`day_${p.area}.avif`), { w: S, h: S, straight: true }), o = new Uint8Array(W * H); for (let i = 0; i < o.length; i++) o[i] = d[i * 4]; const t = flat(o, W, H, { format: THREE.RedFormat }); renderer.initTexture(t); t.image.data = null; return t; }
export async function stack(info, S, renderer, from = 0) {
  const n = info.names.length, aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return Promise.all(['c', 'n'].map(async (kind) => { const data = new Uint8Array(S * S * 4 * n); await Promise.all(info.names.map(async (_, i) => data.set((await pixels(url(`s${i + from}${kind}.avif`), { w: S, h: S, straight: true })).d, S * S * 4 * i))); const t = new THREE.DataArrayTexture(data, S, S, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (kind === 'c') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; renderer.initTexture(t); t.image.data = null; return t; }));
}
export { flat, pieces, sheet, url }; // for a room that is fetched later, see garden.js and later.js
/** `fine`: Photo, with sharper surfaces and sharper shadows */
export async function fetchShip(renderer, fine) {
  const files = await Promise.all(['ship', ...(DECK.bridge.open ? ['bridge'] : [])].map((n) => unpack(url(n + '.bin')))), { head } = files[0]; grids(files.flatMap((f) => f.head.grid.map((g) => ({ ...g, data: f.get(g.data) })))); const lit = files.flatMap((f) => f.head.parts.filter((p) => p.uv1)), areas = lit.map((p) => p.area), high = lit.find((p) => p.Kd), [[color, relief], day, ...maps] = await Promise.all([stack(head.stack, fine ? 1024 : 512, renderer), high && dayOf(high, fine ? 1024 : 512, renderer), ...lit.map((p) => sheet(p.area, Math.min(fine ? 4096 : 2048, p.area === 'shaft' ? 4096 : p.px), renderer))]);
  const all = files.flatMap((f) => f.head.parts.map((p) => ({ ...p, map: p.uv1 && maps[areas.indexOf(p.area)], day: p.uv1 && p.Kd && day, list: pieces(p, f.get, f.head.uv) }))), loose = {}; for (const p of all) if (p.kind === 'loose') { const s = p.list[0].boundingSphere = new THREE.Sphere(); s.center.fromArray(p.lo).addScaledVector(new THREE.Vector3(...p.size), 0.5); s.radius = Math.hypot(...p.size) / 2; loose[p.area] = p; }
  return { spots: files[1]?.head.spots, color, relief, mean: head.stack.mean, parts: all.filter((p) => p.kind !== 'loose'), loose };
}
