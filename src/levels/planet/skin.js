import * as THREE from 'three';
import { pixels } from '../../photo/pixels.js';

// The surfaces: twelve scans of real moss, gravel, stone and bark (tools/planet/surfaces.py), as one stack of pictures for colors and one for relief. Every color is divided by its average, so that whoever uses a surface gives it its own.

const FILES = import.meta.glob('./data/*.*', { eager: true, query: '?url', import: 'default' });
export const url = (n) => FILES['./data/' + n];
export const LAYERS = ['moss', 'tundra', 'gravel', 'pebbles', 'sand', 'salt', 'pale', 'dark', 'red', 'lichen', 'bark', 'scaly'];
export const skin = { uTc: { value: null }, uTn: { value: null }, uMean: { value: LAYERS.map(() => new THREE.Vector3(1, 1, 1)) }, uSize: { value: new Float32Array(LAYERS.length).fill(2) } };

/** One stack out of many pictures. */
export async function stack(renderer, names, S, { srgb = false, aniso = 8, clamp = false } = {}) {
  const data = new Uint8Array(S * S * 4 * names.length); await Promise.all(names.map(async (n, i) => data.set((await pixels(url(n), { w: S, h: S, straight: true })).d, S * S * 4 * i))); const t = new THREE.DataArrayTexture(data, S, S, names.length); t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(aniso, renderer.capabilities.getMaxAnisotropy()); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; renderer.initTexture(t); t.image.data = null; return t;
}
export async function fetchSkin(renderer, fine) {
  const info = await (await fetch(url('soil.json'))).json(), S = fine ? 1024 : 512, L = info.names.map((_, i) => i); [skin.uTc.value, skin.uTn.value] = await Promise.all([stack(renderer, L.map((i) => `soil${i}c.avif`), S, { srgb: true, aniso: fine ? 8 : 4 }), stack(renderer, L.map((i) => `soil${i}n.avif`), S, { aniso: fine ? 8 : 4 })]); info.mean.forEach((m, i) => skin.uMean.value[i].fromArray(m)); skin.uSize.value.set(info.size);
}

/** What a shader needs to use them. `Coat`: color (around 1), relief (to the two sides) and height of one surface at one spot. */
export const GLSL_SKIN = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray uTc, uTn; uniform vec3 uMean[${LAYERS.length}]; uniform float uSize[${LAYERS.length}];
struct Coat { vec3 c; vec2 g; float h; };
Coat coat(int l, vec2 u, vec2 dx, vec2 dy, float k){ float s = k/uSize[l]; vec3 q = vec3(u*s, float(l)); vec3 c = textureGrad(uTc, q, dx*s, dy*s).rgb/uMean[l], n = textureGrad(uTn, q, dx*s, dy*s).rgb; return Coat(c, n.rg*2. - 1.00392, n.b); }
/* near it is as fine as the scan; further away it is the same surface seen larger, turned, so that the rows of repeats do not show */
Coat coatAt(int l, vec2 u, vec2 dx, vec2 dy, float far){ const mat2 T = mat2(.7986, -.6018, .6018, .7986); Coat a = Coat(vec3(0.), vec2(0.), 0.); if (far < .98) { a = coat(l, u, dx, dy, 1.); a.c *= 1. - far; a.g *= 1. - far; a.h *= 1. - far; } if (far > .02) { Coat b = coat(l, T*u, T*dx, T*dy, .19); a.c += b.c*far; a.g += (b.g*T)*far; a.h += b.h*far; } return a; }
/* the same around any shape: from three sides, weighed by w. The relief comes out as a slope in space */
void coat3(int l, vec3 p, vec3 dx, vec3 dy, vec3 w, float k, out vec3 c, out vec3 g, out float h){ c = g = vec3(0.); h = 0.;
  if (w.x > .02) { Coat a = coat(l, p.zy, dx.zy, dy.zy, k); c += a.c*w.x; g += vec3(0., a.g.y, a.g.x)*w.x; h += a.h*w.x; } if (w.y > .02) { Coat a = coat(l, p.xz, dx.xz, dy.xz, k); c += a.c*w.y; g += vec3(a.g.x, 0., a.g.y)*w.y; h += a.h*w.y; } if (w.z > .02) { Coat a = coat(l, p.xy, dx.xy, dy.xy, k); c += a.c*w.z; g += vec3(a.g, 0.)*w.z; h += a.h*w.z; } }
vec3 sides(vec3 n){ vec3 w = pow(abs(n), vec3(5.)); w = max(w - .02, 0.); return w/(w.x + w.y + w.z); }`;

