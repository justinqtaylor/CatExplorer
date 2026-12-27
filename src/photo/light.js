import * as THREE from 'three';
import { photo } from './state.js';

// Light that was traced through the island beforehand (tools/light). For a grid of points it says how much light arrives from the sky, the sand and the walls, and from where.
// Every lit material reads it in place of the even light it had before. Cats and carts read the same grid, so they stand in the same light as the walls beside them.
// There are many grids in one texture: one for every room, fine ones where the buildings are, coarse ones for the villages. The shader knows the nearest few; the first of them that holds a place is the one that counts.

const BOXES = 8, four = () => Array.from({ length: BOXES }, () => new THREE.Vector4());
/** uGIa: corner in the world, points per metre across. uGIb: how many points each way, points per metre upward. uGIg: where the grid begins in the texture. uGIr: for a room its turn, and how fast its ceiling falls to both sides; below zero for a piece of the open island. uGIopen: light in the open, where no grid reaches. */
const U = { uGI: { value: null }, uGIc: { value: 0 }, uGIa: { value: four() }, uGIb: { value: four() }, uGIg: { value: four() }, uGIr: { value: four() }, uGIt: { value: new THREE.Vector3(1, 1, 1) }, uGIopen: { value: new THREE.Vector3(1, 1, 1) }, uGIsun: { value: new THREE.Matrix4() }, uGIk: { value: new THREE.Vector4(1.35, 1, 1, 0) } };

const VERT = '\nvarying vec3 vGIp;\n', VMAIN = `
  { vec4 giW = vec4(transformed, 1.);
  #ifdef USE_BATCHING
    giW = batchingMatrix*giW;
  #endif
  #ifdef USE_INSTANCING
    giW = instanceMatrix*giW;
  #endif
  vGIp = (modelMatrix*giW).xyz; }`;
const FRAG = /* glsl */`
varying vec3 vGIp; uniform highp sampler3D uGI; uniform int uGIc; uniform vec4 uGIa[${BOXES}], uGIb[${BOXES}], uGIg[${BOXES}], uGIr[${BOXES}]; uniform vec3 uGIt, uGIopen; uniform mat4 uGIsun; uniform vec4 uGIk;
vec4 giTap(int i, vec3 c, float b){ vec3 n = uGIb[i].xyz; return texture(uGI, (uGIg[i].xyz + vec3(clamp(c.x, 0., n.x-1.), clamp(c.y, 0., n.y-1.) + b*n.y, clamp(c.z, 0., n.z-1.)) + .5)/uGIt); }
/** Light from everywhere but the sun itself, on a surface at p that faces n. sun: how much of the sun gets here, for places too far off for a live shadow. */
vec3 giAt(vec3 p, vec3 n, vec3 face, out float sun){
  float left = 1.; vec3 E = vec3(0.); sun = 0.; p += face*.42; p.y -= .42*smoothstep(.45, .9, -face.y); // under a thin roof: far enough from the daylight on top of it
  for (int i = 0; i < ${BOXES}; i++) {
    if (i >= uGIc || left < .004) break; vec4 r = uGIr[i]; vec3 q = p - uGIa[i].xyz, c; float w;
    if (r.w < 0.) { c = q*vec3(uGIa[i].w, uGIb[i].w, uGIg[i].w); vec2 e = min(c.xz, uGIb[i].xz - 1. - c.xz); w = clamp(min(e.x, e.y)*.33, 0., 1.); }
    else { // a room, turned any way: it ends at its walls and at its ceiling, a little above it if that is steep, because p may have gone sideways. Below its floor it goes on a little, for the belly of a cat
      q = vec3(q.x*r.x - q.z*r.y, q.y, q.x*r.y + q.z*r.x); vec3 s = vec3(uGIa[i].w, uGIb[i].w, uGIg[i].w), h = (uGIb[i].xyz - 1.)*.5/s, d = h + .12 - abs(q - h);
      w = step(-1., q.y)*step(r.w*abs(q.z - h.z), 2.*h.y + .14 + r.w*.32 - q.y)*smoothstep(-.12, .04, min(d.x, d.z)); c = q*s; }
    w = min(left, w); if (w < .004) continue;
    vec4 a = giTap(i, c, 0.); vec3 A = a.rgb*a.rgb*6., k = 1. + vec3(dot((giTap(i, c, 1.).xyz-.5)*4., n), dot((giTap(i, c, 2.).xyz-.5)*4., n), dot((giTap(i, c, 3.).xyz-.5)*4., n)); if (r.w >= 0.) k = max(mix(k, vec3((k.r+k.g+k.b)/3.), .8), vec3(.3)); // indoors the walls throw light at each other, also at the side away from the window
    E += w*A*max(k, vec3(.06)); sun += w*a.a; left -= w;
  }
  if (left > .004) { E += left*uGIopen*(1. + n.y*vec3(-.42,-.32,.0)); sun += left; } return E;
}`;
// Just before the ambient light is used: throw the even light away, put the traced light in its place
const FMAIN = /* glsl */`
#if defined( RE_IndirectDiffuse )
  { vec3 giN = inverseTransformDirection(normal, viewMatrix), giF = inverseTransformDirection(nonPerturbedNormal, viewMatrix); float giSun;
    #ifdef PHOTO_LEAF
      giN *= .35; // light reaches both sides of a leaf
    #endif
    vec3 giE = giAt(vGIp, giN, giF, giSun)*uGIk.x;
    irradiance = giE; iblIrradiance = vec3(0.);
    float giL = dot(giE, vec3(.3,.6,.1)); radiance *= clamp(giL*.95, .02, 1.15);
    #ifdef SOFT_GLOW
      totalEmissiveRadiance *= clamp(giL*.7, 0., 1.); // light that comes through thin hairs: none in the dark
    #endif
    // Past the edge of the live shadow the traced one takes over, and on whiskers and the like, which have no live one
    vec4 q = uGIsun*vec4(vGIp, 1.); vec2 e = abs(q.xy/q.w - .5); float far = receiveShadow ? smoothstep(.43, .49, max(e.x, e.y)) : 1.; float s = mix(1., giSun, far); reflectedLight.directDiffuse *= s; reflectedLight.directSpecular *= s; }
#endif
`;

function lit(s) {
  if (s.uniforms.uGI || !/#include <lights_fragment_end>/.test(s.fragmentShader)) return; Object.assign(s.uniforms, U);
  s.vertexShader = VERT + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + VMAIN);
  s.fragmentShader = FRAG + '\n' + s.fragmentShader.replace('#include <lights_fragment_end>', FMAIN + '#include <lights_fragment_end>');
}

/** Every standard material made from now on, whatever else it does to its shader, is lit by the grid as well. */
export function lightEverything() {
  const P = THREE.MeshStandardMaterial.prototype; if (P.isPhotoLit) return; P.isPhotoLit = true;
  Object.defineProperty(P, 'onBeforeCompile', { configurable: true, get() { const own = this._shape; return (s, r) => { own?.call(this, s, r); lit(s); }; }, set(f) { this._shape = f; } });
  Object.defineProperty(P, 'customProgramCacheKey', { configurable: true, get() { const own = this._key; return () => 'photo|' + (own ? own.call(this) : this._shape ? this._shape.toString() : ''); }, set(f) { this._key = f; } });
}

export async function loadLight(url) {
  const res = await fetch(url), raw = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(raw.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), at = 4 + n + ((4 - (n % 4)) % 4);
  const boxes = h.boxes || [{ n: h.n, o: h.o, s: h.s, at: [0, 0, 0] }], size = h.size || [h.n[0], h.n[1] * 4, h.n[2]], t = new THREE.Data3DTexture(raw.subarray(at), ...size); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.needsUpdate = true;
  U.uGI.value = t; U.uGIt.value.fromArray(size); boxes.sort((a, b) => (b.room || 0) - (a.room || 0)); for (const q of boxes) { const [c, s] = q.turn || [1, 0], w = (q.n[0] - 1) * q.s[0] / 2, d = (q.n[2] - 1) * q.s[2] / 2; q.x = q.o[0] + w * c + d * s; q.z = q.o[2] - w * s + d * c; q.r = Math.hypot(w, d); q.far = q.room ? 80 : q.s[0] < 2 ? 320 : 1500; } seen = null; U.uGIopen.value.fromArray(h.open || [0.88, 1.02, 1.07]); photo.light = { U, texture: t, data: raw.subarray(at), size, boxes }; return t;
}
let seen = null;
/** The grids that matter round a place, as many as the shader has room for. */
function choose(x, z) {
  const g = photo.light; if (!g || (seen && Math.hypot(x - seen[0], z - seen[1]) < 4)) return; seen = [x, z]; const l = g.boxes.map((q, i) => [Math.max(0, Math.hypot(q.x - x, q.z - z) - q.r), i, q]).filter((e) => e[0] < e[2].far).sort((a, b) => a[0] / a[2].far - b[0] / b[2].far).slice(0, BOXES).sort((a, b) => a[1] - b[1]);
  U.uGIc.value = l.length; l.forEach(([, , q], i) => { U.uGIa.value[i].set(...q.o, 1 / q.s[0]); U.uGIb.value[i].set(...q.n, 1 / q.s[1]); U.uGIg.value[i].set(...q.at, 1 / q.s[2]); U.uGIr.value[i].set(...(q.turn || [1, 0]), 0, q.room ? q.pitch : -1); });
}
/** A place counted from the corner of a grid, or nothing if it lies outside of it. */
function within(b, p) {
  let x = p.x - b.o[0], z = p.z - b.o[2]; const y = p.y - b.o[1]; if (b.turn) [x, z] = [x * b.turn[0] - z * b.turn[1], x * b.turn[1] + z * b.turn[0]]; if (b.room && (y < -0.5 || y > (b.n[1] - 1) * b.s[1] + 0.14 - b.pitch * Math.abs(z - ((b.n[2] - 1) * b.s[2]) / 2))) return null;
  const i = Math.round(x / b.s[0]), j = Math.round(z / b.s[2]); return i < 0 || i >= b.n[0] || j < 0 || j >= b.n[2] ? null : [x, y, z];
}
/** The room a place is in, if it is in one. */
export const roomAt = (p) => photo.light?.boxes.find((b) => b.room && within(b, p));
/** How bright it is at a place, for the eye to get used to: light from all round, and whether the sun reaches it. */
export function brightAt(p) {
  const g = photo.light; if (!g) return 3; for (const b of g.boxes) {
    const q0 = within(b, p); if (!q0) continue; const [x, y, z] = q0, c = [Math.round(x / b.s[0]), Math.round(z / b.s[2])], h = Math.max(0, Math.min(b.n[1] - 1, Math.round(y / b.s[1]))), i = (((c[1] + b.at[2]) * g.size[1] + h + b.at[1]) * g.size[0] + c[0] + b.at[0]) * 4, d = g.data, q = (v) => (v / 255) ** 2 * 6;
    return (q(d[i]) * 0.25 + q(d[i + 1]) * 0.65 + q(d[i + 2]) * 0.1) * U.uGIk.value.x + (d[i + 3] / 255) * 2.8; } return 3.4;
}
/** Where the live shadow of the sun reaches, and with it what lies near. */
export const followSun = (light) => { U.uGIsun.value.copy(light.shadow.matrix); const p = light.target.position; choose(p.x, p.z); };
