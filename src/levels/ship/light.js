import * as THREE from 'three';
import { LIGHT, GLSL_GRID, setGrids } from '../market/light.js';
import { DECK, P } from './plan.js';
import { DAWN, GLSL_DAWN } from './haze.js';

// The light of the ship. All of it was worked out beforehand (tools/ship/bake.py), as in the market, whose grids of points are used here as well: whatever moves reads its light out of them.
// New is a second light in the alpha of the same grids: the small lamps along the handrails, which are white under way and turn amber before the engines rest. uMain: how bright everything else is. uRail: the color of those lamps, uRailK: how much one step in the alpha of each grid is.

export { LIGHT, GLSL_WAY, bodies, brightAt } from '../market/light.js';
export const RAIL = { uMain: { value: 1 }, uRail: { value: new THREE.Color(1, 1, 1) }, uRailK: { value: new THREE.Vector2() }, /* the lamp in the lift: where it is, and how bright */ uCar: { value: new THREE.Vector4() }, /* and the small one on the captain's chair */ uBook: { value: new THREE.Vector4() }, /* what the big window sends into the bridge while it shows its picture, see rain.js */ uDay: { value: new THREE.Color(0, 0, 0) }, /* and what comes in through the round window for a few seconds, once, see tern.js */ uStar: { value: new THREE.Vector4(0, 0, 1, 0) } };
export const WHITE = new THREE.Color(1, 0.95, 0.86), AMBER = new THREE.Color(6.4, 2.6, 0.36);

const Y = DECK.bridge.y.toFixed(2);
/** The one moment in which light comes in through the round window. Gives back what gets here straight from out there, and in `way` where the bright pane itself stands, with how much of its glow arrives. uStar: which way the light is, and how bright */
export const GLSL_STAR = /* glsl */`uniform vec4 uStar; float starAt(vec3 p, out vec4 way){ way = vec4(0., 0., 1., 0.); if (uStar.w <= 0. || abs(p.y - ${(DECK.commons.y + 1.6).toFixed(2)}) > 1.85) return 0.; const vec3 O = vec3(0., ${(DECK.commons.y + P.window.y).toFixed(2)}, ${(P.hull + 0.38).toFixed(2)}); vec3 w = O - p; float q = dot(w, w), t = max(w.z, 0.)/max(uStar.z, .2), in_ = smoothstep(2.5, 4.6, p.z); way.xyz = w*inversesqrt(q + .01); way.w = uStar.w*.55*smoothstep(-.05, .45, way.z)/(1. + .11*q)*in_; vec2 c = p.xy + uStar.xy*t - O.xy; return uStar.w*smoothstep(1.22, .88, length(c))*in_; }`;
/** For the shader of the ship: the light at p on something that moves. a: the even part, d: how it grows, r: from the handrails */
export const GLSL_HERE = /* glsl */`${GLSL_GRID} ${GLSL_STAR} uniform vec2 uRailK; uniform vec4 uCar, uBook; uniform vec3 uDay;
void hereAt(vec3 p, out vec3 a, out mat3 d, out float r){ gridAt(p, a, d); { vec3 v = uCar.xyz - p; float q = dot(v, v), k = uCar.w/(q + .5)*smoothstep(1.6, .7, length(v.xz)), o = k/(k + dot(a, vec3(.3, .6, .1)) + 1e-4); a += k*vec3(1., .92, .78); d[1] = mix(d[1], vec3(.7*sign(v.y)), o); } { vec3 v = uBook.xyz - p; float q = dot(v, v); if (q < 2.2) { float k = uBook.w/(q + .16)*smoothstep(1.45, .3, sqrt(q)), o = k/(k + dot(a, vec3(.3, .6, .1)) + 1e-4); v *= .75*inversesqrt(q + .004); a += k*vec3(1., .84, .62); d[0] = mix(d[0], vec3(v.x), o); d[1] = mix(d[1], vec3(v.y), o); d[2] = mix(d[2], vec3(v.z), o); } } if (uDay.g > 0. && p.y > ${Y} - .3) { float q = max(11.3 - length(p.xz), .5), y0 = ${Y} + .6 - p.y, y1 = y0 + 3.1, o = (atan(y1/q) - atan(y0/q))*.18*smoothstep(-2., 5., p.z), g = o*uDay.g, k = g/(g + dot(a, vec3(.3, .6, .1)) + 1e-4); vec3 v = 1.3*normalize(vec3(-p.x*.15, (y0 + y1)*.5, q)); a += (o + .02)*uDay; d[0] = mix(d[0], vec3(v.x), k); d[1] = mix(d[1], vec3(v.y), k); d[2] = mix(d[2], vec3(v.z), k); } { vec4 s; float q = starAt(p, s)*.6, k = q + s.w*.9; if (k > 0.) { float o = k/(k + dot(a, vec3(.3, .6, .1)) + 1e-4); vec3 v = (uStar.xyz*q + s.xyz*s.w*.9)/k; a += k*vec3(1., .97, .92); d[0] = mix(d[0], vec3(v.x), o); d[1] = mix(d[1], vec3(v.y), o); d[2] = mix(d[2], vec3(v.z), o); } } float w = gFine(p); r = 0.; if (w > .004) { float q = gTap(0, (p - uGo[0])/uGs[0], 0.).a; r += w*q*q*uRailK.x; } if (w < .996) { float q = gTap(1, (p - uGo[1])/uGs[1], 0.).a; r += (1.-w)*q*q*uRailK.y; } }`;

const VERT = '\nvarying vec3 vMkP;\n', VMAIN = `
  { vec4 q = vec4(transformed, 1.);
  #ifdef USE_BATCHING
    q = batchingMatrix*q;
  #endif
  #ifdef USE_INSTANCING
    q = instanceMatrix*q;
  #endif
  vMkP = (modelMatrix*q).xyz; }`;
// The one directional light of the level takes the way and the color of the light that is here, in every pixel anew, so that fur, skin and glaze get their proper lit side
const FRAG = /* glsl */`
varying vec3 vMkP; ${GLSL_HERE} ${GLSL_DAWN} uniform float uMain; uniform vec3 uRail; vec3 mkA, mkDir, mkKey; mat3 mkD;
void mkLight(){ float r; hereAt(vMkP, mkA, mkD, r); mkA = mkA*uMain + r*uRail; skyAt(vMkP, mkA, mkD); const vec3 L = vec3(.3, .6, .1); vec3 d = vec3(dot(mkD[0]*mkA, L), dot(mkD[1]*mkA, L), dot(mkD[2]*mkA, L)); float l = max(length(d), 1e-5); mkDir = d/l; mkKey = max((mkD[0]*mkDir.x + mkD[1]*mkDir.y + mkD[2]*mkDir.z)*mkA, 0.)*1.5; }`;
const FMAIN = /* glsl */`
#if defined( RE_IndirectDiffuse )
  { vec3 q = inverseTransformDirection(normal, viewMatrix); vec3 e = mkA*(1. + (mkD[0]*q.x + mkD[1]*q.y + mkD[2]*q.z)*.55) - mkKey*.10; irradiance = max(e, mkA*.26)*PI*1.05; iblIrradiance = vec3(0.); radiance *= clamp(dot(mkA, vec3(.3,.6,.1))*3.2, .01, 1.4); }
#endif
`;
// Right under a lamp a forehead gets too much: what is very bright comes closer to the rest, and what is in the shade stays as it is
const KNEE = /* glsl */`
#ifdef KNEE
  { const vec3 L = vec3(.3, .6, .1); float b = dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, L)/max(dot(diffuseColor.rgb, L), 1e-3), k = b - KNEE.x; if (k > 0.) { k = (KNEE.x + k/(1. + k*KNEE.y))/b; reflectedLight.directDiffuse *= k; reflectedLight.indirectDiffuse *= k; reflectedLight.directSpecular *= k; } }
#endif
`;
function lit(s) {
  if (s.uniforms.uRail || !/#include <lights_fragment_end>/.test(s.fragmentShader)) return; for (const k of ['uGA', 'uGB', 'uGo', 'uGs', 'uGn', 'uGk']) s.uniforms[k] = LIGHT[k]; Object.assign(s.uniforms, RAIL, DAWN);
  s.vertexShader = VERT + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + VMAIN);
  s.fragmentShader = FRAG + '\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', 'mkLight();\n#define getDirectionalLightInfo(a, b) { b.color = mkKey*PI; b.direction = normalize((viewMatrix*vec4(mkDir, 0.)).xyz); b.visible = true; }\n#include <lights_fragment_begin>\n#undef getDirectionalLightInfo').replace('#include <lights_fragment_end>', FMAIN + '#include <lights_fragment_end>' + KNEE).replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = dawnAt(min(max(gl_FragColor.rgb, vec3(0.)), vec3(400.)), vMkP, 1.);');
}
/** Every standard material made from now on is lit by the grids, whatever else it does to its shader. Going to another level loads the page again, so this ends with the ship. */
export function lightEverything() {
  const P = THREE.MeshStandardMaterial.prototype; if (P.isShipLit) return; P.isShipLit = true;
  Object.defineProperty(P, 'onBeforeCompile', { configurable: true, get() { const own = this._shape; return (s, r) => { own?.call(this, s, r); lit(s); }; }, set(f) { this._shape = f; } });
  Object.defineProperty(P, 'customProgramCacheKey', { configurable: true, get() { const own = this._key; return () => 'ship|' + (own ? own.call(this) : this._shape ? this._shape.toString() : ''); }, set(f) { this._key = f; } });
}
/** The grids: a fine one for every finished deck, and a coarse one for the whole ship. Only one of the fine ones is in use, the one of the deck where the camera is */
const FINE = {}; let used = null;
export function grids(list) {
  const all = list.find((g) => g.name === 'all'), hold = list.find((g) => g.name === 'hold'), own = (g) => ({ ...g, data: g.data.slice() });
  for (const g of [...list.filter((g) => g !== all && g !== hold), hold]) { const k = g.name; LIGHT.uGB.value?.dispose(); LIGHT.uHB.value?.dispose(); setGrids([own(g), own(all)]); FINE[k] = { A: LIGHT.uGA.value, H: LIGHT.uHA.value, o: LIGHT.uGo.value[0].clone(), s: LIGHT.uGs.value[0].clone(), n: LIGHT.uGn.value[0].clone(), k: g.K, r: g.Kr }; } used = 'hold'; RAIL.uRailK.value.set(hold.Kr, all.Kr);
}
/** In the shaft between the decks neither of them reaches her, so nobody sees the change */
export function fine(k) { if (k === used) return; const g = FINE[(used = k)]; LIGHT.uGA.value = g.A; LIGHT.uHA.value = g.H; LIGHT.uGo.value[0].copy(g.o); LIGHT.uGs.value[0].copy(g.s); LIGHT.uGn.value[0].copy(g.n); LIGHT.uGk.value.x = g.k; RAIL.uRailK.value.x = g.r; }
/** One more fine grid, for a room that is fetched later, see garden.js */
export const addFine = (k, g) => { FINE[k] = g; };
