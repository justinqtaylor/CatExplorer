import * as THREE from 'three';
import { pixels } from '../../photo/pixels.js';
import { shared } from '../../world/materials.js';

// The scanned surfaces of the town and the photographed sky (tools/town/scans.py; everything CC0). They are used in every setting; on Low they are half as sharp.
const BASE = import.meta.env.BASE_URL + 'town/';
export const L = { shingle: 0, board: 1, peel: 2, roof: 3, brick: 4, paver: 5, asphalt: 6, concrete: 7, stone: 8, plank: 9, lawn: 10, soil: 11, sand: 12, bark: 13 };
/** uPc, uPn: colors and reliefs. uGh: how high the ground is, uGr: the part of the map that is in it. uSky: the sky, from the horizon (bottom) to the top; uSkyA: what to multiply by, how far it is turned */
export const SCAN = { uPc: { value: null }, uPn: { value: null }, uGh: { value: null }, uGr: { value: new THREE.Vector4() }, uPw: { value: null }, uSky: { value: null }, uSkyA: { value: new THREE.Vector2(6, 0) } };
let info = null; const v3 = (m) => `vec3(${m.map((v) => v.toFixed(4)).join(',')})`;

export async function loadScans(renderer, low) {
  info ||= await (await fetch(BASE + 'stack.json')).json(); const S = low ? 512 : info.size, n = info.names.length;
  const stack = async (kind, color) => {
    const d = new Uint8Array(S * S * 4 * n); await Promise.all(info.names.map(async (_, i) => d.set((await pixels(`${BASE}s${i}${kind}.avif`, { w: S, h: S })).d, S * S * 4 * i)));
    const t = new THREE.DataArrayTexture(d, S, S, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(low ? 2 : 8, renderer.capabilities.getMaxAnisotropy()); if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; renderer.initTexture(t); t.image.data = null; return t;
  };
  const shops = async () => { const Z = low ? 512 : 1024, d = new Uint8Array(Z * Z * 4 * 8); await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(async (i) => d.set((await pixels(`${BASE}w${i}.avif`, { w: Z, h: Z })).d, Z * Z * 4 * i))); const t = new THREE.DataArrayTexture(d, Z, Z, 8); t.format = THREE.RGBAFormat; t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; renderer.initTexture(t); t.image.data = null; return (SCAN.uPw.value = t); };
  const [c, r, sky] = await Promise.all([stack('c', true), stack('n', false), new THREE.TextureLoader().loadAsync(BASE + 'sky.avif'), shops()]); SCAN.uPc.value = c; SCAN.uPn.value = r;
  sky.wrapS = THREE.RepeatWrapping; sky.generateMipmaps = false; sky.minFilter = THREE.LinearFilter; sky.needsUpdate = true; SCAN.uSky.value = sky; return info;
}
/** Turns the sky so that its sun stands where the sun of the level is seen from above, and says how high it stands. */
export function setSky(sun, yaw) { const [az, el] = info.sky.sun, h = (el * Math.PI) / 180; sun.set(Math.sin(yaw) * Math.cos(h), Math.sin(h), Math.cos(yaw) * Math.cos(h)); SCAN.uSkyA.value.set(info.sky.max, az - yaw / (Math.PI * 2)); }

export const GLSL_SCANS = () => /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray uPc, uPn; uniform highp sampler2D uGh; uniform vec4 uGr;
struct Scan { vec3 c; vec2 n; float h; }; // c: color around 1, n: slope, h: height
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
const vec3 MEAN[${info.mean.length}] = vec3[${info.mean.length}](${info.mean.map(v3).join(',')});
Scan scanG(vec2 uv, int l, vec2 gx, vec2 gy){ vec4 q = textureGrad(uPn, vec3(uv, float(l)), gx, gy); return Scan(textureGrad(uPc, vec3(uv, float(l)), gx, gy).rgb/MEAN[l], (q.xy-.50196)*2., q.z); }
Scan scan(vec2 uv, int l){ return scanG(uv, l, dFdx(uv), dFdy(uv)); }
/** Without the repeat: k (0 to 1, a slow noise) moves the picture about and fades from one place in it to the next. */
Scan scanX(vec2 uv, int l, float k){ vec2 gx = dFdx(uv), gy = dFdy(uv); float i = k*8., f = fract(i); i = floor(i); Scan a = scanG(uv + sin(vec2(3.,7.)*i)*3.1, l, gx, gy), b = scanG(uv + sin(vec2(3.,7.)*(i+1.))*3.1, l, gx, gy); float m = smoothstep(.25, .75, f + (b.h-a.h)*.35); return Scan(mix(a.c, b.c, m), mix(a.n, b.n, m), mix(a.h, b.h, m)); }
/** Bends a normal by a slope measured along uv. */
vec3 bent(vec3 eye, vec3 N, vec2 uv, vec2 d){ vec3 q0 = dFdx(eye), q1 = dFdy(eye); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 a = cross(q1, N), b = cross(N, q0), T = a*s0.x + b*s1.x, B = a*s0.y + b*s1.y; float m = max(dot(T,T), dot(B,B)), k = m == 0. ? 0. : inversesqrt(m); return normalize(T*(d.x*k) + B*(d.y*k) + N); }
float groundAt(vec2 p){ return texture2D(uGh, (p-uGr.xy)/uGr.zw).r; }`;

export const GLSL_PHOTOSKY = /* glsl */`
uniform sampler2D uSky; uniform vec2 uSkyA;
vec3 skyPhoto(vec3 d){ vec2 u = vec2(atan(d.x, d.z)*.15915494 + uSkyA.y, clamp(asin(clamp(d.y, -1., 1.))*.63661977, .0008, .9995)); vec3 c = textureLod(uSky, u, 0.).rgb; return pow(c, vec3(2.4))*uSkyA.x; }`;

/** The dome. Below the horizon it takes the color of the haze, or that of the land when the light of the sky is worked out from it (`land`). */
export function photoSky(fog) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uSky: SCAN.uSky, uSkyA: SCAN.uSkyA, uFog: { value: fog }, uSun: shared.uSun, uSunDisc: { value: 1 }, uLand: { value: new THREE.Vector4(0, 0, 0, 0) } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uFog, uSun; uniform float uSunDisc; uniform vec4 uLand; ${GLSL_PHOTOSKY}
      void main(){ vec3 d = normalize(vD), c = skyPhoto(d); float s = max(dot(d, uSun), 0.); c = mix(uFog, c, smoothstep(-.005, .10, d.y)); c += vec3(1.,.93,.80)*smoothstep(.99955,.99975,s)*28.*uSunDisc; if (uLand.w > 0.) c = mix(c, uLand.rgb, smoothstep(.01, -.05, d.y)); gl_FragColor = vec4(min(c, vec3(uLand.w > 0. ? 5. : 60.)), 1.); }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}
export function photoEnvironment(renderer, sky, land) {
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), m = new THREE.Mesh(sky.geometry, sky.material.clone()), U = m.material.uniforms; U.uSky = SCAN.uSky; U.uSkyA = SCAN.uSkyA; U.uFog = sky.material.uniforms.uFog; U.uSun = shared.uSun; U.uSunDisc = { value: 0 }; U.uLand = { value: new THREE.Vector4(...land, 1) }; m.frustumCulled = false; s.add(m); const env = pm.fromScene(s, 0, 0.1, 10).texture; pm.dispose(); return env;
}
