import * as THREE from 'three';
import { SCAN } from './scan.js';
import { GLSL_ROOMS, ROOMS, roomOf } from './rooms.js';

// Light that was traced through the town beforehand (tools/town/bake.py): what arrives from the sky, and from walls and streets that the sun shines on. Two grids of points follow the ground, a fine one round the middle of the town and a coarse one for all of it.
// Every lit material reads it in place of the even light it had before, the cat and everything that moves as well, so that they stand in the same light as the wall beside them. The sun itself still comes from the lamp of the level; where its shadow map ends, the grid says whether the sun gets there.
const g4 = () => [new THREE.Vector4(), new THREE.Vector4()], U = { uTL0: { value: null }, uTL1: { value: null }, uTLa: { value: g4() }, uTLn: { value: [new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 1, 1)] }, uTLm: { value: 8 }, uTLs: { value: new THREE.Vector3() }, uPast: { value: 0 }, uLamp: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, -999, 0, 0)) }, uGh: SCAN.uGh, uGr: SCAN.uGr, ...ROOMS.u }, grids = [];
export const shadowAt = U.uTLs.value;
/** The day in October 1937 that the fog brings (fog.js): how much of it there is, and where its street lamps burn: x, y, z, how bright */
export const PAST = { k: U.uPast, lamps: U.uLamp.value };

const VERT = '\nvarying vec3 vTLp;\n', VMAIN = `
  { vec4 q = vec4(transformed, 1.);
  #ifdef USE_BATCHING
    q = batchingMatrix*q;
  #endif
  #ifdef USE_INSTANCING
    q = instanceMatrix*q;
  #endif
  vTLp = (modelMatrix*q).xyz; }`;
const FRAG = /* glsl */`
varying vec3 vTLp; uniform highp sampler3D uTL0, uTL1; uniform vec4 uTLa[2]; uniform vec3 uTLn[2]; uniform float uTLm; uniform vec3 uTLs; uniform float uPast; uniform vec4 uLamp[10]; vec4 tlA; vec3 tlD, tlR; float tlK;
${GLSL_ROOMS}
#ifndef TOWN_GROUND
uniform highp sampler2D uGh; uniform vec4 uGr;
#endif
void townLight(vec3 n){ vec3 p = vTLp + n*.35; float h = 2.*log2(max(p.y - texture2D(uGh, (p.xz-uGr.xy)/uGr.zw).r - .15, 0.) + 1.); vec2 c = (p.xz-uTLa[0].xy)/uTLa[0].z, e = min(c, uTLn[0].xz-1.-c); float w = clamp(min(e.x, e.y)*.25, 0., 1.); vec4 a = vec4(0.), b = vec4(0.);
  if (w > 0.) { vec3 N = uTLn[0]; vec3 q = vec3(clamp(c.x,0.,N.x-1.)+.5, clamp(h,0.,N.y-1.)+.5, clamp(c.y,0.,N.z-1.)+.5)/vec3(N.x, N.y*2., N.z); a = texture(uTL0, q)*w; b = texture(uTL0, q + vec3(0.,.5,0.))*w; }
  if (w < 1.) { vec3 N = uTLn[1]; c = (p.xz-uTLa[1].xy)/uTLa[1].z; vec3 q = vec3(clamp(c.x,0.,N.x-1.)+.5, clamp(h,0.,N.y-1.)+.5, clamp(c.y,0.,N.z-1.)+.5)/vec3(N.x, N.y*2., N.z); a += texture(uTL1, q)*(1.-w); b += texture(uTL1, q + vec3(0.,.5,0.))*(1.-w); }
  tlA = vec4(a.rgb*a.rgb*uTLm, a.a); { float l = dot(tlA.rgb, vec3(.3,.6,.1)); tlA.rgb += vec3(.62,.68,.46)*smoothstep(1.1, 0., l); } /* what comes through the leaves, which the tracing takes for solid */ tlD = (b.xyz-.50196)*4.; vec2 s = abs(vTLp.xz-uTLs.xy); tlK = mix(1., a.a, smoothstep(uTLs.z-9., uTLs.z-2., max(s.x, s.y))); tlR = roomAt(vTLp + n*.04); }`;
const FMAIN = /* glsl */`
#if defined( RE_IndirectDiffuse )
  { vec3 q = inverseTransformDirection(normal, viewMatrix); float k = 1. + dot(tlD, q); irradiance = tlA.rgb*max(k, .12)*mix(vec3(1.04,1.,.94), vec3(.97,1.,1.05), q.y*.5+.5); vec3 lamps = max(tlR, 0.)*(.80+.30*q.y); irradiance += lamps; if (uPast > .001) { irradiance = mix(irradiance, dot(tlA.rgb, vec3(.3,.6,.1))*max(.55+.45*q.y, .2)*vec3(.50,.57,.64)*.62, uPast); for (int i = 0; i < 10; i++) { vec3 d = uLamp[i].xyz - vTLp; float l = length(d); if (l < 15.) irradiance += vec3(4.2,2.35,.95)*uLamp[i].w*uPast*(.3+.7*max(dot(q, d/l), 0.))*smoothstep(15., 2., l)/(1.+l*l*.09); } } iblIrradiance = vec3(0.); radiance *= (1.-.7*uPast)*clamp(dot(tlA.rgb, vec3(.3,.6,.1))*.62, .04, 1.)*(tlR.x < 0. ? 1. : .45); }
#endif
`;
function lit(s) {
  if (s.uniforms.uTL0 || !/#include <lights_fragment_end>/.test(s.fragmentShader)) return; const has = s.fragmentShader.includes('sampler2D uGh'); Object.assign(s.uniforms, U);
  s.vertexShader = VERT + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + VMAIN);
  s.fragmentShader = (has ? '#define TOWN_GROUND\nuniform highp sampler2D uGh; uniform vec4 uGr;\n' : '') + s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG).replace('#include <lights_fragment_begin>', 'townLight(inverseTransformDirection(normalize(vNormal), viewMatrix)*(gl_FrontFacing ? 1. : -1.));\n#define getDirectionalLightInfo(a, b) { b.color = a.color*tlK; b.direction = a.direction; b.visible = true; }\n#include <lights_fragment_begin>\n#undef getDirectionalLightInfo').replace('#include <lights_fragment_end>', FMAIN + '#include <lights_fragment_end>');
  if (has) s.fragmentShader = s.fragmentShader.replace('uniform sampler2DArray uPc, uPn; uniform highp sampler2D uGh; uniform vec4 uGr;', 'uniform sampler2DArray uPc, uPn;');
}
/** Every standard material made from now on reads the grids, whatever else it does to its shader. */
export function lightEverything() {
  const P = THREE.MeshStandardMaterial.prototype; if (P.isTownLit) return; P.isTownLit = true;
  Object.defineProperty(P, 'onBeforeCompile', { configurable: true, get() { const own = this._shape; return (s, r) => { own?.call(this, s, r); lit(s); s.fragmentShader = s.fragmentShader.replace('#include <tonemapping_fragment>', SOUND); }; }, set(f) { this._shape = f; } });
  Object.defineProperty(P, 'customProgramCacheKey', { configurable: true, get() { const own = this._key; return () => 'town|' + (own ? own.call(this) : this._shape ? this._shape.toString() : ''); }, set(f) { this._key = f; } });
}
/** On slivers thinner than a pixel a direction can come out as no number at all. Such a point would glow and spread, so it is made dull instead */
const SOUND = '{ uvec3 q = floatBitsToUint(gl_FragColor.rgb) & 0x7f800000u; if (q.r == 0x7f800000u || q.g == 0x7f800000u || q.b == 0x7f800000u) gl_FragColor.rgb = vec3(.05); else gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(12.)); }\n#include <tonemapping_fragment>';
export async function loadLight() {
  const z = await fetch(import.meta.env.BASE_URL + 'town/light.bin'), head = new Uint8Array(await z.arrayBuffer()), plain = head[0] === 0x1f && head[1] === 0x8b ? new Uint8Array(await new Response(new Blob([head]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : head; // some servers unpack it on the way
  const n = new DataView(plain.buffer).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(plain.subarray(4, 4 + n))); let at = 4 + n; U.uTLm.value = info.max;
  info.grids.forEach((g, i) => { const [x, y, d] = g.n, size = x * y * 2 * d * 4, data = plain.slice(at, at + size); at += size; const t = new THREE.Data3DTexture(data, x, y * 2, d); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; U[i ? 'uTL1' : 'uTL0'].value = t; U.uTLa.value[i].set(g.o[0], g.o[1], g.s, 0); U.uTLn.value[i].set(x, y, d); grids[i] = { ...g, data, max: info.max }; });
}
/** How much light there is at a place, `h` meters over the ground, with the sun if it gets there: for the eye to get used to. */
export function brightAt(x, z, h) {
  const f = grids[0], ins = x > f.o[0] && z > f.o[1] && x < f.o[0] + f.s * (f.n[0] - 1) && z < f.o[1] + f.s * (f.n[2] - 1), g = ins ? f : grids[1], [nx, ny, nz] = g.n, c = (v, m) => Math.max(0, Math.min(m - 1, Math.round(v))), i = c((x - g.o[0]) / g.s, nx), k = c((z - g.o[1]) / g.s, nz), j = c(2 * Math.log2(Math.max(0, h - 0.15) + 1), ny), o = ((k * ny * 2 + j) * nx + i) * 4, d = g.data, l = ((d[o] / 255) ** 2 * 0.3 + (d[o + 1] / 255) ** 2 * 0.6 + (d[o + 2] / 255) ** 2 * 0.1) * g.max, r = roomOf(x, z, null, 0); return l + (d[o + 3] / 255) * 2.6 + (r ? r.light[1] : 0);
}
/** A place under the open sky, where nothing was traced beforehand: the same light everywhere, a little warmer from below where the sand throws it back */
export function openLight() {
  U.uTLm.value = 8; const one = (rgb, dir) => { const d = new Uint8Array(2 * 4 * 2 * 4); for (let z = 0; z < 2; z++) for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) d.set(y < 2 ? [...rgb, 255] : [...dir, 255], ((z * 4 + y) * 2 + x) * 4); const t = new THREE.Data3DTexture(d, 2, 4, 2); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  for (const k of ['uTL0', 'uTL1']) U[k].value = one([125, 131, 143], [132, 141, 138]); U.uTLa.value[0].set(1e6, 1e6, 1, 0); U.uTLa.value[1].set(-3000, -3000, 6000, 0); U.uTLn.value[0].set(2, 2, 2); U.uTLn.value[1].set(2, 2, 2);
}
