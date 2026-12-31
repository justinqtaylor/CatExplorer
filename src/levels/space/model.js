import * as THREE from 'three';
import { stack, unpack } from '../ship/world.js';
import FILE from './data/space.bin?url';

// The shapes from tools/space and how they are drawn. The surfaces are those of the ship (../ship/data), only the light is different out here: one hard sun with real shadows, and very little from everywhere else. How much of the sky every corner sees was worked out beforehand.

const LOOK = { uTc: { value: null }, uTn: { value: null }, uMean: { value: Array.from({ length: 21 }, () => new THREE.Vector3(1, 1, 1)) }, uPx: { value: 0.001 } };
const VARY = 'attribute vec4 more, tint; centroid varying vec3 vTint; centroid varying vec4 vMore; varying vec2 vU; flat varying int vLay;\n';
const HEAD = /* glsl */`precision highp sampler2DArray; uniform sampler2DArray uTc, uTn; uniform vec3 uMean[21]; uniform float uPx, uLit, uGlow; centroid varying vec3 vTint; centroid varying vec4 vMore; varying vec2 vU; flat varying int vLay; float own;
mat3 frameOf(vec3 N, vec3 p, vec2 u){ vec3 a = dFdx(p), b = dFdy(p); vec2 c = dFdx(u), d = dFdy(u); vec3 x = cross(b, N), y = cross(N, a), T = x*c.x + y*d.x, B = x*c.y + y*d.y; float k = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20)); return mat3(T*k, B*k, N); }
`;
const SKIN = /* glsl */`
  float L = float(vLay), dist = length(vViewPosition), wear = vMore.y, metal = vLay == 2 ? .82 : vLay == 13 ? .7 : 0., rough = clamp(.94 - vMore.x*.86, .06, 1.); vec4 c = texture(uTc, vec3(vU, L)), r = texture(uTn, vec3(vU, L)); vec3 al = vTint*c.rgb/uMean[vLay]; own = vMore.w;
  #ifdef INK
    float k = vLay == 11 ? smoothstep(-.6, .6, (r.b - .5)/max(fwidth(r.b), 1e-4)) : r.b*r.b*(3. - 2.*r.b)*.85; if (k < .01) discard; diffuseColor.a = k;
  #else
    if (vLay < 2) { float bend = length(fwidth(vNormal))/max(dist*uPx, 1e-5), edge = smoothstep(14., 90., bend)*smoothstep(9., 3., dist)*step(.01, wear), many = smoothstep(.45, .95, texture(uTn, vec3(vU*.137 + .31, L)).b), w = clamp(wear*(vLay == 0 ? wear*.40 : .72)*(.15 + many) + edge*(.16 + .34*wear)*(.5 + .7*many), 0., .9), s = smoothstep(1. - w, 1. - w + .05, r.b)*step(.01, wear), rim = smoothstep(1. - w - .07, 1. - w, r.b)*(1. - s)*step(.01, wear);
      vec3 bare = vLay == 0 ? vec3(.33, .33, .315) : vec3(.215, .218, .212); al = mix(al*(1. - .16*rim), bare*(.75 + .5*r.b), s*(vLay == 0 ? .9 : .62)); metal = s*(vLay == 0 ? .6 : .35); rough = mix(rough, vLay == 0 ? .42 : .40, s); }
    else if (vLay == 3 || vLay == 4) al *= .90 + .20*r.b;
  #endif
  diffuseColor.rgb = al;`;
const RELIEF = /* glsl */`
  #ifndef INK
    if (vLay < 10 || vLay > 12 && vLay < 19) normal = normalize(frameOf(normal, -vViewPosition, vU)*vec3((r.rg - .50196)*(vLay == 4 ? .8 : 1.7)*mix(.12, 1., smoothstep(32., 7., dist)), .8));
  #endif`;
/** `lit`: how brightly lamps and lit windows shine. `glow`: light that is simply there, for the cabin with its small lamps */
function skin(ink, lit, glow, dark) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1 }); if (ink) Object.assign(m, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, defines: { ...m.defines, INK: 1 } });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, LOOK, { uLit: lit, uGlow: glow }); s.vertexShader = s.vertexShader.replace('#include <common>', VARY + '#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint.rgb*tint.rgb; vMore = more; vU = uv; vLay = int(tint.w*255. + .5);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <map_fragment>', SKIN).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;').replace('#include <normal_fragment_maps>', RELIEF).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = al*uGlow*vMore.z*vMore.z; if (own > .004) { float f = max(dot(normal, normalize(vViewPosition)), 0.); totalEmissiveRadiance = vTint*own*uLit*(.72 + .28*f); diffuseColor.rgb *= .1; }')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vMore.z; reflectedLight.indirectSpecular *= clamp(vMore.z*vMore.z*1.2, 0., 1.);');
    if (dark) shut(s, dark);
  }; m.customProgramCacheKey = () => 'space' + (ink ? 'i' : '') + (dark ? 'd' : ''); return m;
}
/** For what lies inside of her: the sun and the planet don't get there, and the light that is simply there has the color of its lamps, `tone` */
export function shut(s, tone) { s.fragmentShader = s.fragmentShader.replace('#include <lights_pars_begin>', THREE.ShaderChunk.lights_pars_begin.replace('light.color = directionalLight.color;', 'light.color = vec3(0.);')).replace('al*uGlow*', `al*vec3(${tone})*uGlow*`); }
/** Fetches everything. `make(name)`: a new body made of one of the parts, or null. `more`: another file with shapes that use the same surfaces, once those are here */
export async function fetchModels(renderer, fine, more) {
  const { head, get } = await unpack(more || FILE); if (!more) { const [color, relief] = await stack(head.stack, fine ? 1024 : 512, renderer); LOOK.uTc.value = color; LOOK.uTn.value = relief; head.stack.mean.forEach((m, i) => LOOK.uMean.value[i].fromArray(m)); } const geo = {}, mats = {};
  const shape = (p) => {
    const a = get(p.pos), n = a.length / 3, pos = new Float32Array(n * 3); for (let i = 0; i < pos.length; i++) pos[i] = p.lo[i % 3] + (a[i] / 65535) * p.size[i % 3]; const N = get(p.nor), nor = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) nor[i * 4 + c] = N[i * 3 + c]; const index = get(p.index), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(get(p.uv), (v) => v / head.uv), 2)); g.setAttribute('tint', new THREE.BufferAttribute(get(p.tint), 4, true)); g.setAttribute('more', new THREE.BufferAttribute(get(p.more), 4, true)); g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(index) : index, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  };
  const NONE = { value: 0 }, LAMPS = { value: 1 }; const make = (name, { lit = LAMPS, glow = NONE, key = 'a', dark, both } = {}) => {
    const q = head.parts[name], o = new THREE.Group(); o.name = name; for (const [k, p] of Object.entries(q)) { const ink = k === 'ink', m = new THREE.Mesh((geo[name + k] ||= shape(p)), (mats[key + ink] ||= skin(ink, lit, glow, dark))); if (both && !ink) m.material.side = THREE.DoubleSide; /* the plates of a wall face away from the room, and one sees them from inside */ m.castShadow = !ink; m.receiveShadow = true; if (ink) m.renderOrder = 1; m.small = k === 'goods'; m.userData.noWall = true; o.add(m); } return o;
  }; make.size = (name) => { const b = new THREE.Box3(); for (const p of Object.values(head.parts[name])) { b.expandByPoint(new THREE.Vector3(...p.lo)); b.expandByPoint(new THREE.Vector3(...p.lo).add(new THREE.Vector3(...p.size))); } return b; }; return make;
}
/** How large one dot of the picture is, one meter away: worn edges are as wide near as far */
export const eye = (renderer, camera) => { LOOK.uPx.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / renderer.domElement.height; };
