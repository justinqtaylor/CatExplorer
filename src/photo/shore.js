import { GLSL_BUMP, patch, shared } from '../world/materials.js';
import { photo } from './state.js';

// Scanned surfaces for what stands at the water: concrete, cut stone, grey planks, rust and rope. In the other settings the same materials have a painted noise on them (shoreMaterials in levels/beach/build.js).
// The layers are those of the town (public/photo/town.json): 2 and 3 coral stone, 5 grain of wood, 6 rusted tin, 7 concrete.

const HEAD = () => `varying vec3 vP; varying vec3 vO; varying vec2 vT; uniform sampler2D uNoise; uniform vec4 uKind; uniform vec3 uTone; ${GLSL_BUMP}${photo.glsl.scan}
  vec4 tri(vec3 p, vec3 w){ return texture2D(uNoise, p.zy)*w.x + texture2D(uNoise, p.xz)*w.y + texture2D(uNoise, p.xy)*w.z; } vec2 pn, puv; float relief, sheen;`;
/** Laid on from three sides; the relief follows the side that counts most. S: meters that one picture covers. */
const ROUND = `vec3 w = pow(abs(normalize(vO)), vec3(6.)); w /= w.x+w.y+w.z; vec4 A = tri(vP*.10, w), B = tri(vP*.47, w), C = tri(vP*2.1, w); puv = w.x > .5 ? vP.zy : w.y > .5 ? vP.xz : vP.xy; relief = 0.; vec3 base = diffuseColor.rgb;
  #define LAY(L, S, K) scanX(puv/S, L, K)
`;
/** Where the tide comes and goes: green and black below, wet above it, a pale edge of salt over that. Only for things that stand still, measured from the middle water. */
const TIDE = `if (uKind.x > .5) { float y = vP.y + (B.g-.5)*.7; float wet = smoothstep(.95, .25, y), weed = smoothstep(.45, -.15, y); diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.50,.45,.36), vec3(.20,.21,.13), weed), wet); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60,.58,.53), smoothstep(.25, .0, abs(y-1.15))*.18*(1.-w.y)); sheen = mix(sheen, .42, wet); }`;
const BODY = {
  // Poured by hand: worn down to the gravel where people walk, stains of rust and rain
  concrete: (m) => `${ROUND} Scan a = LAY(7., 2.1, A.r), f = LAY(3., .85, B.r); vec3 rc = a.c/${m(7)}, rf = f.c/${m(3)}; float worn = smoothstep(.50, .62, A.g*.45 + B.r*.40 + (f.h-.5)*.35); diffuseColor.rgb = base*mix(vec3(1.), rc, .85)*(.84+.30*B.g); diffuseColor.rgb = mix(diffuseColor.rgb, base*rf*vec3(.86,.83,.78), worn*.62); diffuseColor.rgb *= 1. - smoothstep(.58, .72, B.b*.6+A.b*.4)*.28; pn = a.n*1.15 + f.n*worn*.8; sheen = .93; ${TIDE}`,
  // Blocks of island stone
  stone: (m) => `${ROUND} Scan a = LAY(2., 1.15, A.b), f = LAY(3., 1.4, B.b); float q = smoothstep(.42, .60, A.b*.6+B.g*.4); vec3 rc = mix(a.c/${m(2)}, f.c/${m(3)}, q); diffuseColor.rgb = base*mix(vec3(dot(rc, vec3(.3,.6,.1))), rc, .5)*(.80+.40*B.g); pn = mix(a.n, f.n, q)*1.5; sheen = .95; ${TIDE}`,
  // Planks and posts that the sun has turned grey. The grain runs along the second direction of the picture
  wood: (m) => `${ROUND} vec2 g = vec2(vT.x + floor(vP.x*3.1+vP.z*2.3)*.137, vT.y*.5)/.50; Scan a = scan(g, 5.), f = scan(g*vec2(2.3,1.9)+.37, 5.); vec3 rc = mix(a.c, f.c, .35)/${m(5)}; float G = lum(rc); diffuseColor.rgb = uTone*mix(vec3(G), rc, .45)*(.72+.36*B.g+.20*C.r); diffuseColor.rgb *= mix(1., .45, smoothstep(.42, .16, a.h)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.44,.43,.40)*G, smoothstep(.5, .7, A.g*.5+B.b*.5)*.35); puv = vT; pn = a.n*1.05 + f.n*.4; sheen = .9; ${TIDE}`,
  rust: (m) => `${ROUND} Scan a = LAY(6., .8, B.r); diffuseColor.rgb = mix(a.c/${m(6)}, vec3(1.), .25)*uTone*(.70+.55*C.g); pn = a.n*1.3; relief = (C.g*.6+B.g*.4)*.004; sheen = .88; ${TIDE}`,
};
/** m: the material as it was made; kind: one of BODY; tide: it stands in the sea; tone: the mean color, for what had a picture of its own. */
export function scanShore(m, kind, { tide = 0, tone = [1, 1, 1] } = {}) {
  const mean = (i) => `vec3(${photo.mean[i].map((v) => v.toFixed(4)).join(',')})`; m.map = m.normalMap = m.roughnessMap = null;
  return patch(m, { key: 'shore-' + kind, uniforms: { ...photo.town, uNoise: shared.uNoise, uKind: { value: { x: tide, y: 0, z: 0, w: 0 } }, uTone: { value: { x: tone[0], y: tone[1], z: tone[2] } } }, vertHead: 'varying vec3 vP; varying vec3 vO; varying vec2 vT;', vert: { begin_vertex: 'vP = position; vO = normal; vT = uv;' }, fragHead: HEAD(),
    frag: { color_fragment: BODY[kind](mean), roughnessmap_fragment: 'roughnessFactor = clamp(sheen, .05, 1.);', normal_fragment_maps: 'normal = bumpN(-vViewPosition, bent(-vViewPosition, normal, puv, pn), relief);' } });
}
