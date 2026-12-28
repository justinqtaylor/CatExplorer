import * as THREE from 'three';

// The light of the market. All of it comes from lamps, and it was traced beforehand (tools/market/bake.py). Two grids of points say how much of it arrives at a place, and mostly from where:
// a fine one round the finished corner, and a coarse one for the whole square. Whatever moves reads its light there, so that a cat stands in the same light as the wall beside her.
// Light is written as the brightness of a white wall that it falls on: E(n) = A * (1 + D.n)

const v2 = () => [new THREE.Vector3(), new THREE.Vector3()], M = new THREE.Vector3();
/** uGA, uGB: all of the light, fine and coarse. uHA, uHB: only how strong and from where, for walls that have their own light already. uBody: round shapes that stand in the way of light, x, y, z and radius. uGlow: a lamp that flickers, uGlowC its color. uTree: the tree of the corner, which is lit later on; w is how bright. uBurst: a rocket over the roofs, uRoofA, uRoofB: the table that the dog lies under, its place, how it is turned, half its size and how high; see kevin.js */
export const LIGHT = { uGA: { value: null }, uGB: { value: null }, uHA: { value: null }, uHB: { value: null }, uGo: { value: v2() }, uGs: { value: v2() }, uGn: { value: v2() }, uGk: { value: new THREE.Vector2() }, uBody: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -99, 0, 0.01)) }, uBodies: { value: 0 }, uGlow: { value: new THREE.Vector4(0, -50, 0, 0) }, uGlowC: { value: new THREE.Color(1, 0.36, 0.08) }, uTree: { value: new THREE.Vector4(0, -50, 0, 0) }, uHaze: { value: new THREE.Vector4(0.0085, 0.0075, 0.0085, 0.0045) }, uBurst: { value: new THREE.Color(0, 0, 0) }, uRoofA: { value: new THREE.Vector4(0, -500, 1, 0) }, uRoofB: { value: new THREE.Vector3(1, 1, 0) } };
const boxes = [];

export const GLSL_GRID = /* glsl */`
uniform highp sampler3D uGA, uGB; uniform vec3 uGo[2], uGs[2], uGn[2]; uniform vec2 uGk;
vec4 gTap(int i, vec3 c, float b){ vec3 n = uGn[i]; vec3 q = vec3(clamp(c.x, 0., n.x-1.) + .5, clamp(c.y, 0., n.y-1.) + b*n.y + .5, clamp(c.z, 0., n.z-1.) + .5)/vec3(n.x, n.y*4., n.z); return i == 0 ? texture(uGA, q) : texture(uGB, q); }
float gFine(vec3 p){ vec3 c = (p - uGo[0])/uGs[0], e = min(c, uGn[0]-1.-c); return clamp(min(min(e.x, e.z), e.y + 1.)*.5, 0., 1.); }
/** Light at p: a is the even part, the rows of d say how it grows toward x, y and z */
void gridAt(vec3 p, out vec3 a, out mat3 d){ float w = gFine(p); a = vec3(0.); d = mat3(0.); for (int i = 0; i < 2; i++) { float k = i == 0 ? w : 1.-w; if (k < .004) continue; vec3 c = (p - uGo[i])/uGs[i], A = gTap(i, c, 0.).rgb; a += k*A*A*(i == 0 ? uGk.x : uGk.y); d[0] += k*(gTap(i, c, 1.).rgb-.5)*6.4; d[1] += k*(gTap(i, c, 2.).rgb-.5)*6.4; d[2] += k*(gTap(i, c, 3.).rgb-.5)*6.4; } }`;
/** How much light is left under the table. Its cloth hangs down to the ground behind it and on its left */
const UNDER = /* glsl */`uniform vec4 uRoofA; uniform vec3 uRoofB; float roofed(vec3 p){ vec2 d = p.xz - uRoofA.xy, q = vec2(d.x*uRoofA.z - d.y*uRoofA.w, d.x*uRoofA.w + d.y*uRoofA.z), a = uRoofB.xy - q, b = uRoofB.xy + q; if (p.y > uRoofB.z || min(b.x, b.y) < -.08) return 1.; return 1. - .62*smoothstep(-.16, .6, min(min(a.x, a.y), min(b.x, b.y) + .3)); }`;
export const GLSL_WAY = /* glsl */`${UNDER}
uniform highp sampler3D uHA, uHB; uniform vec3 uGo[2], uGs[2], uGn[2]; uniform vec4 uBody[12]; uniform int uBodies; uniform vec4 uGlow, uTree; uniform vec3 uGlowC, uBurst; uniform vec4 uHaze;
/** xyz: from where most of the light comes, and how much more it is than from elsewhere (3: all of it). w: how bright it is there */
vec4 wayAt(vec3 p){ vec3 c = (p - uGo[0])/uGs[0], e = min(c, uGn[0]-1.-c); float w = clamp(min(min(e.x, e.z), e.y + 1.)*.5, 0., 1.); vec4 h = vec4(0.); if (w > .004) h += w*texture(uHA, (clamp(c, vec3(0.), uGn[0]-1.) + .5)/uGn[0]); if (w < .996) { c = (p - uGo[1])/uGs[1]; h += (1.-w)*texture(uHB, (clamp(c, vec3(0.), uGn[1]-1.) + .5)/uGn[1]); } return vec4((h.xyz-.5)*6.4, h.w*h.w); }
/** How much of the light is left beside a cat: a soft dark all round, and a softer shadow on the side away from the lamps */
float standIn(vec3 p, vec3 n, vec3 way, float m){ float a = 1., s = 1.; for (int i = 0; i < 12; i++) { if (i >= uBodies) break; vec3 v = uBody[i].xyz - p; float r = uBody[i].w, d2 = dot(v, v); if (d2 > r*r*160.) continue; float d = sqrt(d2), q = min(r/max(d, r*.5), 1.); vec3 w = v/max(d, 1e-4); float c = dot(n, w);
  a *= 1. - clamp(c*.85+.15, 0., 1.)*q*q*.85; float t = acos(clamp(dot(w, way), -1., 1.)), h = asin(q); s *= 1. - smoothstep(h + .42, h - .34, t)*min(1., q*2.6)*.8; } return a*mix(1., s, m)*roofed(p); }
vec3 glowAt(vec3 p, vec3 n){ vec3 v = uGlow.xyz - p, t = uTree.xyz - p; float d2 = dot(v, v), e2 = dot(t, t); return uGlowC*uGlow.w*max(dot(n, v)*inversesqrt(d2)*.8+.2, 0.)/(d2 + .06) + vec3(1., .62, .30)*uTree.w*max(dot(n, t)*inversesqrt(e2)*.7+.3, 0.)/(e2 + 1.4)*mix(.16, 1., smoothstep(.5, 2.2, e2)) + uBurst*max(dot(n, vec3(.74, .64, -.2))*.8+.2, 0.); }
vec3 hazed(vec3 c, float d){ return mix(uHaze.rgb, c, exp(-d*uHaze.w)); }`;

const VERT = '\nvarying vec3 vMkP;\n', VMAIN = `
  { vec4 q = vec4(transformed, 1.);
  #ifdef USE_BATCHING
    q = batchingMatrix*q;
  #endif
  #ifdef USE_INSTANCING
    q = instanceMatrix*q;
  #endif
  vMkP = (modelMatrix*q).xyz; }`;
// MK_FILL: what the side turned away from the lamps still gets, thrown back by snow, wet stones and wooden walls.
// Out in the wide part (z > -8) there is snow on all sides, and it throws more light back than the coarse grid there knows of. The visitors have their own share of that (MK_OWN_SNOW, see crowd.js).
// In front of everything: where the light comes from here. The one directional light of the level takes that way and that color, in every pixel anew, so that fur, skin and glaze get their proper lit side
const FRAG = /* glsl */`
#ifndef MK_FILL
#define MK_FILL .26
#endif
varying vec3 vMkP; ${GLSL_GRID} ${UNDER} uniform vec4 uGlow, uTree; uniform vec3 uGlowC, uBurst; vec3 mkA, mkDir, mkKey; mat3 mkD;
void mkLight(){ gridAt(vMkP, mkA, mkD);
#ifndef MK_OWN_SNOW
{ float k = smoothstep(-10., -6., vMkP.z)*smoothstep(-1., -.4, vMkP.y); mkA += k*(mkA*1.15 + vec3(.010, .011, .013)); }
#endif
mkA += uGlowC*uGlow.w*.3/(dot(uGlow.xyz-vMkP, uGlow.xyz-vMkP) + .1) + vec3(1., .62, .30)*uTree.w*.6/(dot(uTree.xyz-vMkP, uTree.xyz-vMkP) + 1.4) + uBurst*.4; 
#ifdef MK_CLOTH
if (!gl_FrontFacing)
#endif
mkA *= roofed(vMkP); const vec3 L = vec3(.3, .6, .1); vec3 w = vec3(dot(mkD[0]*mkA, L), dot(mkD[1]*mkA, L), dot(mkD[2]*mkA, L)); float l = max(length(w), 1e-5); mkDir = w/l; mkKey = max((mkD[0]*mkDir.x + mkD[1]*mkDir.y + mkD[2]*mkDir.z)*mkA, 0.)*1.5; }`;
const FMAIN = /* glsl */`
#if defined( RE_IndirectDiffuse )
  { vec3 q = inverseTransformDirection(normal, viewMatrix); vec3 e = mkA*(1. + (mkD[0]*q.x + mkD[1]*q.y + mkD[2]*q.z)*.55) - mkKey*.10; irradiance = max(e, mkA*MK_FILL)*PI*1.05; iblIrradiance = vec3(0.); float l = dot(mkA, vec3(.3,.6,.1)); radiance *= clamp(l*3.2, .01, 1.4);
    #ifdef SOFT_GLOW
      totalEmissiveRadiance *= clamp(l*1.6, 0., 1.);
    #endif
  }
#endif
`;
function lit(s) {
  if (s.uniforms.uGA || !/#include <lights_fragment_end>/.test(s.fragmentShader)) return; for (const k of ['uGA', 'uGB', 'uGo', 'uGs', 'uGn', 'uGk', 'uGlow', 'uGlowC', 'uTree', 'uBurst', 'uRoofA', 'uRoofB']) s.uniforms[k] = LIGHT[k];
  s.vertexShader = VERT + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + VMAIN);
  s.fragmentShader = FRAG + '\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', 'mkLight();\n#define getDirectionalLightInfo(a, b) { b.color = mkKey*PI; b.direction = normalize((viewMatrix*vec4(mkDir, 0.)).xyz); b.visible = true; }\n#include <lights_fragment_begin>\n#undef getDirectionalLightInfo').replace('#include <lights_fragment_end>', FMAIN + '#include <lights_fragment_end>').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = min(max(gl_FragColor.rgb, vec3(0.)), vec3(400.)); // one pixel that is not a number would become a black square in the glow');
}
/** Every standard material made from now on is lit by the grids, whatever else it does to its shader. */
export function lightEverything() {
  const P = THREE.MeshStandardMaterial.prototype; if (P.isMarketLit) return; P.isMarketLit = true;
  Object.defineProperty(P, 'onBeforeCompile', { configurable: true, get() { const own = this._shape; return (s, r) => { own?.call(this, s, r); lit(s); }; }, set(f) { this._shape = f; } });
  Object.defineProperty(P, 'customProgramCacheKey', { configurable: true, get() { const own = this._key; return () => 'market|' + (own ? own.call(this) : this._shape ? this._shape.toString() : ''); }, set(f) { this._key = f; } });
}

const tex3 = (data, x, y, z) => { const t = new THREE.Data3DTexture(data, x, y, z); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
/** A point of the coarse grid that lies inside something solid, a heap of snow say, got no light at all, and it would drag everything beside it into the dark. It takes the light of the points around it. */
function mend({ n: [nx, ny, nz], data: d }) {
  const was = d.slice(), at = (x, y, z, k) => ((z * ny * 4 + y + k * ny) * nx + x) * 4, L = (o) => was[o] * 0.3 + was[o + 1] * 0.6 + was[o + 2] * 0.1, R = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [a, b])).filter(([a, b]) => a || b);
  for (let z = 1; z < nz - 1; z++) for (let y = 0; y < ny; y++) for (let x = 1; x < nx - 1; x++) {
    const own = L(at(x, y, z, 0)), by = R.map(([a, b]) => [x + a, z + b, L(at(x + a, y, z + b, 0))]), mid = by.map((q) => q[2]).sort((a, b) => a - b)[4]; if (mid < 12 || own > mid * 0.62) continue; const good = by.filter((q) => q[2] >= mid * 0.9);
    for (let k = 0; k < 4; k++) for (let c = 0; c < 3; c++) d[at(x, y, z, k) + c] = Math.round(good.reduce((s, q) => s + was[at(q[0], y, q[1], k) + c], 0) / good.length);
  }
}
/** grids: as they come out of world.bin, see world.js */
export function setGrids(grids) {
  grids.forEach((g, i) => {
    if (i) mend(g);
    const [nx, ny, nz] = g.n, d = g.data, h = new Uint8Array(nx * ny * nz * 4), L = (o) => d[o] * 0.3 + d[o + 1] * 0.6 + d[o + 2] * 0.1; LIGHT[i ? 'uGB' : 'uGA'].value = tex3(d, nx, ny * 4, nz); LIGHT.uGo.value[i].fromArray(g.o); LIGHT.uGs.value[i].fromArray(Array.isArray(g.s) ? g.s : [g.s, g.s, g.s]); LIGHT.uGn.value[i].fromArray(g.n); LIGHT.uGk.value.setComponent(i, g.K);
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const o = ((z * ny + y) * nx + x) * 4, at = (b) => ((z * ny * 4 + y + b * ny) * nx + x) * 4; for (let k = 0; k < 3; k++) h[o + k] = Math.round(L(at(k + 1))); h[o + 3] = Math.min(255, Math.round(Math.sqrt(g.K) * L(at(0)))); }
    LIGHT[i ? 'uHB' : 'uHA'].value = tex3(h, nx, ny, nz); boxes[i] = { ...g, s: LIGHT.uGs.value[i].toArray() };
  });
}
/** How bright it is at a place, for the eye to get used to, and into `way` from where the light comes. */
export function brightAt(p, way) {
  const g = boxes[0], q = (b) => ['x', 'y', 'z'].map((k, i) => (p[k] - b.o[i]) / b.s[i]), a = q(g), b = a[0] >= 0 && a[2] >= 0 && a[0] <= g.n[0] - 1 && a[2] <= g.n[2] - 1 ? g : boxes[1], c = q(b).map((v, i) => Math.round(Math.max(0, Math.min(b.n[i] - 1, v)))), [nx, ny] = b.n, at = (k) => ((c[2] * ny * 4 + c[1] + k * ny) * nx + c[0]) * 4, L = (o) => (b.data[o] * 0.3 + b.data[o + 1] * 0.6 + b.data[o + 2] * 0.1) / 255, l = L(at(0)) ** 2 * b.K;
  if (way) way.set(L(at(1)) - 0.5, L(at(2)) - 0.5, L(at(3)) - 0.5).multiplyScalar(6.4); return l;
}
/** Things that stand in the way of the light, new in every picture: a list of [x, y, z, radius]. */
export const bodies = { n: 0, start() { this.n = 0; }, add(x, y, z, r) { if (this.n < 12) LIGHT.uBody.value[this.n++].set(x, y, z, r); }, bone(b, r, o = M.set(0, 0, 0)) { b.localToWorld(M.copy(o)); this.add(M.x, M.y, M.z, r); }, end() { LIGHT.uBodies.value = this.n; } };
