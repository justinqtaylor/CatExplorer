import * as THREE from 'three';
import { photo } from './state.js';
import { brightAt, roomAt, lightEverything, loadLight, followSun } from './light.js';
import { PhotoPass, film } from './pass.js';
import * as plants from './plants.js';
import { loadBeasts } from './beasts.js';
import * as things from './things.js';
import { scanShore } from './shore.js';
import { rubbleFace } from './stones.js';
import { GLSL_UNDER, Under, under } from './under.js';
import { GLSL_SCAN, grainGlsl, groundGlsl, rockGlsl, townGlsl } from './surfaces.js';

// Everything the Photo picture needs beyond the normal game. See state.js.

const BASE = import.meta.env.BASE_URL + 'photo/';

/** A stack of scans in one texture, so that a whole street needs only two. */
async function stack(name, renderer) {
  const info = await (await fetch(BASE + name + '.json')).json(), S = info.size, n = info.names.length, make = async (kind, color) => {
    const data = new Uint8Array(S * S * 4 * n); await Promise.all(Array.from({ length: n }, async (_, i) => {
      const b = await createImageBitmap(await (await fetch(`${BASE}${name}${i}${kind}.avif`)).blob(), { colorSpaceConversion: 'none' }), c = new OffscreenCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true }); g.scale(1, -1); g.drawImage(b, 0, -S); b.close(); data.set(g.getImageData(0, 0, S, S).data, S * S * 4 * i); }));
    const t = new THREE.DataArrayTexture(data, S, S, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; renderer.initTexture(t); t.image.data = null; return t; };
  const [c, r] = await Promise.all([make('c', true), make('n', false)]); return { c, n: r, mean: info.mean, uniforms: { uPc: { value: c }, uPn: { value: r } } };
}

const D = new THREE.Vector3(), Q = new THREE.Vector3();
/** Can this browser do it at all? */
export const able = (renderer) => renderer.capabilities.isWebGL2 && 'DecompressionStream' in window && 'OffscreenCanvas' in window && renderer.capabilities.maxTextureSize >= 8192;
/** Steps to take, one at a time, while the picture does not run smoothly. Each is hardly seen; together they are worth about half the work. */
export const ease = [(g) => { g.photoRatio = 1.4; if (g.level.under) g.level.under.off = true; }, (g) => { g.airPass.light = true; g.photoRatio = 1.15; }, (g) => { g.photoRatio = 0.95; photo.shadows = 2048; }];
/** Called before a level is built. Fetches the scans and the light, and changes how materials are made from here on. */
export async function enter(game) {
  const r = game.renderer; lightEverything(); film(r); const [ground, town, , , beasts] = await Promise.all([stack('ground', r), stack('town', r), loadLight(BASE + 'light.bin'), plants.loadLeaves(Math.min(8, r.capabilities.getMaxAnisotropy())), loadBeasts(r).catch((e) => { console.warn('The big animals keep their simple bodies', e); return null; })]);
  Object.assign(photo, { on: true, beasts, mean: town.mean, scanShore, rubbleFace, means: town.mean.map((m) => m[0] * 0.21 + m[1] * 0.72 + m[2] * 0.07), ground: ground.uniforms, town: town.uniforms, glsl: { scan: GLSL_SCAN, sand: groundGlsl(ground.mean), rock: rockGlsl(ground.mean), grain: grainGlsl(ground.mean), town: townGlsl(town.mean) }, followSun, plants, things, Under, under: { glsl: GLSL_UNDER, uniforms: under }, pass: (cam) => new PhotoPass(cam), exposure: (cam, at) => { cam.getWorldDirection(D); let s = 0, n = 0; const home = roomAt(cam.position); for (const [d, w] of [[2, 0.35], [6, 0.4], [14, 0.25]]) { Q.copy(cam.position).addScaledVector(D, d); Q.y = Math.max(Q.y, at.y + 0.4); const k = home && roomAt(Q) !== home ? w * 0.12 : w; n += k; s += Math.log(brightAt(Q) + (home ? 0.01 : 0.05)) * k; if (k < w && d === 2) { /* close to a wall: what counts is this side of it */ Q.copy(cam.position).addScaledVector(D, 0.4); if (roomAt(Q) !== home) Q.copy(cam.position); n += 0.3; s += Math.log(brightAt(Q) + 0.01) * 0.3; } } const m = Math.exp(s / n); return 0.88 * Math.min(7.5, Math.max(0.95, (3.4 / m) ** 0.36 * Math.max(1, 0.9 / m) ** 0.3)); } });
  things.start(r); // comes in while the level is being built
}
