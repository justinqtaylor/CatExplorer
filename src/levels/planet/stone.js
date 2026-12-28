import * as THREE from 'three';
import { GLSL_SKY, lit } from './air.js';
import { maps } from './cover.js';
import { GLSL_TINT } from './ground.js';
import { N, W } from './ball.js';
import { GLSL_SKIN, skin, stack } from './skin.js';

// How stone looks: the scanned rocks, and the large shapes that were made for this place. Both know how high they are over the ground at every corner, so earth and moss creep up at their feet, and nothing looks as if it had been put down on top.

/** The height of the ground and what grows there, for the graphics card. */
export const land = { uHigh: { value: null }, uCover: { value: null } };
export function shareLand() { const m = maps(); land.uHigh.value = m.height; land.uCover.value = m.cover; }
/** The same as `heightTo` and `coverAt`, for shaders. */
export const GLSL_LAND = /* glsl */`
precision highp sampler2DArray; uniform highp sampler2DArray uHigh; uniform sampler2DArray uCover;
void cubeAt(vec3 d, out int s, out vec2 g){ vec3 a = abs(d); vec2 q; float n; if (a.x >= a.y && a.x >= a.z) { n = a.x; s = d.x > 0. ? 0 : 1; q = d.x > 0. ? d.yz : d.zy; } else if (a.y >= a.z) { n = a.y; s = d.y > 0. ? 2 : 3; q = d.y > 0. ? d.zx : d.xz; } else { n = a.z; s = d.z > 0. ? 4 : 5; q = d.z > 0. ? d.xy : d.yx; } g = (atan(q/n)*1.2732395 + 1.)*${(N / 2).toFixed(1)}; }
float highOf(int s, ivec2 p){ return texelFetch(uHigh, ivec3(p + 1, s), 0).r; }
float highIn(int s, vec2 g){ ivec2 i = ivec2(clamp(floor(g), 0., ${(N - 1).toFixed(1)})); vec2 p = g - vec2(i); return p.x + p.y <= 1. ? mix(mix(highOf(s, i), highOf(s, i + ivec2(1,0)), p.x), 0., 0.) + (highOf(s, i + ivec2(0,1)) - highOf(s, i))*p.y : highOf(s, i + 1) + (highOf(s, i + ivec2(0,1)) - highOf(s, i + 1))*(1. - p.x) + (highOf(s, i + ivec2(1,0)) - highOf(s, i + 1))*(1. - p.y); }
float groundAt(vec3 d){ int s; vec2 g; cubeAt(d, s, g); return highIn(s, g); }
vec4 coverOf(int s, vec2 g){ return texelFetch(uCover, ivec3(clamp(ivec2(g + 1.5), 0, ${W - 1}), s), 0); }`;

/** The rocks' own pictures, one layer for each scan. The shader needs their number before they are here. */
const SCANS = 12, rock = { uRc: { value: null }, uRn: { value: null }, uRmean: { value: Array.from({ length: SCANS }, () => new THREE.Vector3(1, 1, 1)) } };
export async function fetchRockSkins(renderer, head, fine) { rock.uRmean.value = head.mean.map((m) => new THREE.Vector3(...m)); const L = head.mean.map((_, i) => i), S = fine ? 1024 : 512; [rock.uRc.value, rock.uRn.value] = await Promise.all([stack(renderer, L.map((i) => `rock${i}c.avif`), S, { srgb: true, aniso: fine ? 8 : 4 }), stack(renderer, L.map((i) => `rock${i}n.avif`), S, { aniso: fine ? 8 : 4 })]); }

const VERT = 'attribute vec4 tone; varying vec4 vTone; varying float vFoot, vBig;', FOOT = '#ifdef USE_INSTANCING\nvBig = length(instanceMatrix[0].xyz);\n#else\nvBig = 1.;\n#endif\nvTone = tone; { vec3 q = (uToBall*toW*vec4(position, 1.)).xyz; float l = length(q); vFoot = l - RADIUS - groundAt(q/l); }';
const HEAD = `varying vec4 vTone; varying float vFoot, vBig; ${GLSL_SKIN}\n${GLSL_TINT}\nvec3 slopeB; float mossy; uniform float uMoss;`;
/** Shared by both: what grows on it. `base` is the bare stone, `slopeB` its relief. */
const GROW = /* glsl */`
  float up_ = dot(normalize(vNB), normalize(vB)), foot = smoothstep(.55*min(1., vBig), .0, vFoot + (n2.r - .5)*.9*min(1., vBig)), damp_ = r.y*.75 + night*.9 + r.z*.5 + r.w*.25 + r.x*.12; mossy = clamp(smoothstep(.45, .85, up_*.8 + (n2.g - .5)*1.5 + (n1.r - .5)*.9 + (1. - vTone.x)*.35)*damp_ + foot*uMoss*(.35 + damp_*.65)*smoothstep(-.2, .5, up_ + n2.b*.6), 0., 1.);
  vec3 mc, mg; float mh; coat3(0, sp, dx, dy, sw, 1., mc, mg, mh); mossy = smoothstep(.40, .60, mossy*1.15 + (mh - .5)*.45); vec3 grown = mix(mossT(r, n1.g), lowT(r, n1.b), smoothstep(.35, .65, n2.a))*mix(vec3(1.), mc, .8);
  vec4 n4 = tri(sp*11. + 7., sw); float crust = smoothstep(.565, .635, n2.b*.42 + n3.g*.30 + n4.g*.34)*(1. - mossy)*smoothstep(-.2, .5, up_)*.45; vec3 spots = mix(vec3(.42,.43,.36), mix(vec3(.50,.36,.10), vec3(.36,.40,.24), step(.5, n1.a)), smoothstep(.50, .58, n2.r*.7 + n4.r*.3))*(.55 + .45*(1. - night)); base = mix(base, spots*(.6 + n4.b*.8), crust);
  base = mix(base, base*vec3(.62,.56,.50), smoothstep(.9, .0, vFoot/min(1.2, .4 + vBig*.5))*.6); base *= mix(vec3(1.), vec3(.48), smoothstep(.12, -.02, length(vB) - RAD - .10*n2.r)); base = mix(base, grown, mossy); slopeB = mix(slopeB, mg*1.2, mossy); base *= mix(.42, 1., vTone.x); diffuseColor.rgb = max(base, vec3(.004));`;
const START = 'vec4 r = regionAt(hourAt(normalize(vB))); float night = 1. - r.x - r.y - r.z - r.w; vec3 sp = vP*vBig + vS*31., sw = sides(vNO), dx = dFdx(sp), dy = dFdy(sp); vec4 n1 = tri(sp*.11, sw), n2 = tri(sp*.47, sw), n3 = tri(sp*2.3, sw);';
const vertHead = (o) => `${VERT} ${GLSL_LAND}`, vert = FOOT.replace('RADIUS', '250.');
const common = { vertHead: vertHead(), vert, uniforms: { ...skin, ...land } };

/** A scanned rock. Its own colors, drawn a little towards those of the stone that lies all around it. */
export const rockMaterial = (layer) => lit(new THREE.MeshStandardMaterial({ roughness: 0.95 }), 'rock', { ...common, uniforms: { ...skin, ...land, ...rock, uLay: { value: layer }, uMoss: { value: 1 } }, vertHead: `${common.vertHead} varying vec2 vU;`, vert: `${vert} vU = uv;`,
  head: `${HEAD} varying vec2 vU; uniform sampler2DArray uRc, uRn; uniform vec3 uRmean[${SCANS}]; uniform int uLay; vec3 slopeT;
    mat3 frameOf(vec3 N, vec3 p, vec2 u){ vec3 a = dFdx(p), b = dFdy(p); vec2 c = dFdx(u), d = dFdy(u); vec3 x = cross(b, N), y = cross(N, a), T = x*c.x + y*d.x, B = x*c.y + y*d.y; float k = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20)); return mat3(T*k, B*k, N); }`,
  color: `${START} vec3 q = vec3(vU, float(uLay)), c = texture(uRc, q).rgb, rn = texture(uRn, q).rgb; slopeT = vec3(rn.rg*2. - 1.00392, 0.); float lum = dot(c, vec3(.3,.6,.1))/dot(uRmean[uLay], vec3(.3,.6,.1)); vec3 here = rockT(r, n1.g)*lum, base = mix(c, here, .55 + .25*night) * (.55 + .45*rn.b);
    { float close = smoothstep(9., 2., distance(vB, uEye))*smoothstep(.2, 1., vBig); if (close > .01) { vec3 a, g; float h; coat3(r.x + r.w + r.y > .5 ? 6 : 7, sp, dx, dy, sw, 1.7, a, g, h); base *= mix(vec3(1.), a, .55*close); slopeB = g*close*.8; } else slopeB = vec3(0.); } ${GROW}`,
  bump: '{ vec3 f = normalize(vNormal); mat3 K = frameOf(f, -vViewPosition, vU); vec2 s = slopeT.xy*(1. - mossy*.75); vec3 n = normalize(K*vec3(s, sqrt(max(1. - dot(s, s), .05)))); vec3 g = slopeB - vNO*dot(slopeB, vNO); normal = normalize(n + vTV*g/max(vBig, .001)); }',
});
/** One of the large shapes. `a` and `b` are its two colors, `l` the surface it is made of (skin.js), `k` how fine that is, `bands` how much its layers differ in color. */
export const shapeMaterial = ({ a, b, l, k = 1, bands = 0.6, deep = 1, moss = 1 }) => lit(new THREE.MeshStandardMaterial({ roughness: 0.95 }), 'shape', { ...common, uniforms: { ...skin, ...land, uA: { value: new THREE.Vector3(...a) }, uB: { value: new THREE.Vector3(...b) }, uL: { value: l }, uMoss: { value: moss }, uK: { value: new THREE.Vector3(k, bands, deep) } },
  head: `${HEAD} uniform vec3 uA, uB, uK; uniform int uL;`, color: `${START} vec3 ac, ag, bc, bg; float ah, bh; coat3(uL, sp, dx, dy, sw, uK.x, ac, ag, ah); coat3(uL, sp.zxy*.23 + 3., dx.zxy*.23, dy.zxy*.23, sw.zxy, uK.x, bc, bg, bh); slopeB = (ag + bg.yzx*.8)*uK.z; float t = clamp(.5 + (vTone.y - .5)*uK.y*1.6 + (n1.g - .5)*1.1 + (n2.r - .5)*.5, 0., 1.); vec3 base = mix(uA, uB, t)*mix(vec3(1.), ac, .85)*mix(vec3(1.), bc, .6)*(.82 + .36*n3.g); float run = texture2D(uNoise, vec2(dot(sp.xz, vec2(.9,.7)), sp.y*.05)).g; base *= mix(1., .66, smoothstep(.56, .74, run)*smoothstep(.5, .1, abs(dot(normalize(vNB), normalize(vB)))));
    ${GROW}`, bump: 'slopeB -= normalize(vNO)*dot(slopeB, normalize(vNO)); normal = leanN(-slopeB*1.15);' });
/** The flat stones between evening and night. `wet` 1: cold, dark and covered with dew. 0: it has stayed warm, so it is dry and pale. Moss only grows around their feet. */
export const bedMaterial = (wet) => lit(new THREE.MeshStandardMaterial({ roughness: 0.95 }), 'bed', { ...common, uniforms: { ...skin, ...land, uMoss: { value: 0.8 }, uWet: { value: wet } },
  head: `${HEAD}\n${GLSL_SKY} uniform float uWet; float wetB, dropB; vec2 leanD;
    /* drops: one in every little square, some large, some hardly there. Gives which way its surface leans, and whether there is one */
    vec3 dew(vec2 p, float much){ vec2 c = floor(p), f = p - c; vec3 h = fract(sin(vec3(dot(c, vec2(12.99,78.23)), dot(c, vec2(39.35,11.13)), dot(c, vec2(73.16,52.24))))*43758.55); vec2 d = f - .5 - (h.xy - .5)*.5; float r = mix(.10, .30, h.z*h.z), k = dot(d, d)/(r*r); return k < 1. && h.x*.6 + h.z*.4 < much ? vec3(d/r*.9, 1.) : vec3(0.); }`,
  color: `${START} vec3 ac, ag; float ah; coat3(6, sp*1.4, dx*1.4, dy*1.4, sw, 1., ac, ag, ah); slopeB = ag*.7; vec3 base = mix(vec3(.400,.318,.250), vec3(.610,.505,.405), clamp(.5 + (vTone.y - .5)*.9 + (n2.r - .5)*1.2, 0., 1.))*mix(vec3(1.), ac, .8)*(.84 + .32*n3.g);
    { float edge = vFoot + (n2.g - .5)*.10; vec4 keep = r; r *= smoothstep(.12, .03, edge); night *= smoothstep(.12, .03, edge); ${GROW.replace('damp_ = r.y', 'damp_ = 0.; damp_ = r.y')} r = keep; }
    wetB = uWet*smoothstep(.02, .10, vFoot + (n2.r - .5)*.06)*(1. - mossy); diffuseColor.rgb *= mix(1., .28, wetB); dropB = 0.; leanD = vec2(0.); float close = smoothstep(7., 2.5, distance(vB, uEye)); if (wetB*close > .02) { vec3 a = dew(sp.xz*46., .62), b = dew(sp.xz*92. + 9.3, .55); vec3 q = a.z > 0. ? a : b; dropB = q.z*wetB*close*smoothstep(.5, .8, abs(normalize(vNO).y)); leanD = q.xy; }`,
  bump: 'slopeB -= normalize(vNO)*dot(slopeB, normalize(vNO)); slopeB *= 1. - .55*wetB; normal = leanN(-slopeB*1.15); if (dropB > 0.) normal = normalize(normal + mat3(vTV)*vec3(leanD.x, 0., leanD.y)*dropB);', rough: 'roughnessFactor = mix(roughnessFactor, .30, wetB); roughnessFactor = mix(roughnessFactor, .08, dropB);',
  after: '{ /* the sky in the wet */ if (wetB > .02) { vec3 up = vB/lR, vv = normalize(uEye - vB), nn = normalize(transpose(mat3(viewMatrix))*normal); nn = normalize(mat3(uToBall)*nn); vec3 rr = reflect(-vv, nn); float f = .03 + .97*pow(1. - max(dot(nn, vv), 0.), 5.); vec3 s = dot(rr, up) > 0. ? min(skyFrom(vB, normalize(rr + up*.03)), vec3(6.)) : lowLight(lE)*.3; gl_FragColor.rgb += s*min(f, .5)*wetB*mix(.55, 1.3, dropB); } }\n' });
