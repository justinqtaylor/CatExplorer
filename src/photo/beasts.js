import * as THREE from 'three';
import { instantiate } from '../world/creature.js';
import { patch, shared } from '../world/materials.js';
import { once } from '../entities/animals.js';
import { Donkey, Foal, nearShade } from '../entities/island.js';
import { clamp, damp, lerp, smooth } from '../core/util.js';

// Real cattle and donkeys for Salt Cay, in place of the ones made of soft shapes in entities/island.js, and with the same outside. The bodies, their pictures and their bones are made by tools/animals.

const V = THREE.Vector3, TAU = Math.PI * 2, BASE = import.meta.env.BASE_URL + 'photo/animals/', stock = {};

// ---- Loading
const KINDS = { u8: Uint8Array, i8: Int8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array };
const get = async (name) => { const r = await fetch(BASE + name); if (!r.ok) throw new Error(`${name} (${r.status})`); return r; };
async function picture(name, color, renderer) {
  const b = await createImageBitmap(await (await get(name + '.avif')).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = new THREE.Texture(b); t.flipY = false; t.premultiplyAlpha = false; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; renderer.initTexture(t); return t;
}
/** One body: a fine one for near, a simple one for far away, and the bones both hang on. */
async function body(name) {
  const raw = await new Response((await get(name + '.bin')).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(raw).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), at = 4 + n, arr = (r) => new KINDS[r.t](raw, at + r.at, r.n);
  const bones = Object.fromEntries(Object.entries(h.bones).map(([k, [parent, pos]]) => [k, parent ? { parent, pos } : { pos }]));
  const mesh = (l) => {
    const g = new THREE.BufferGeometry(), q = arr(l.position), p = new Float32Array(l.count * 3); for (let i = 0; i < l.count; i++) for (let j = 0; j < 3; j++) p[i * 3 + j] = (q[i * 4 + j] / 32767) * l.box[j];
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); for (const [k, size, norm] of [['normal', 4, true], ['uv', 2, true], ['skinIndex', 4, false], ['skinWeight', 4, true], ['lay', 4, true], ['open', 4, true]]) g.setAttribute(k, new THREE.BufferAttribute(arr(l[k]), size, norm)); g.setIndex(new THREE.BufferAttribute(arr(l.index), 1)); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.5; return g; };
  return { bones, levels: h.levels.map(mesh), locks: h.locks && mesh(h.locks), eye: h.eye };
}
/** Everything the big animals need. Called before the level is built. */
export async function loadBeasts(renderer, names = ['cow', 'calf', 'donkey', 'foal']) {
  await Promise.all(names.map(async (n) => { const [b, nor, col] = await Promise.all([body(n), picture(n + '_n', false, renderer), picture(n + '_c', true, renderer)]); stock[n] = { ...b, nor, col }; }));
  return { cow: (kind) => new RangeCow(kind), calf: () => new RangeCalf(), donkey: (kind) => new RealDonkey(kind), foal: (kind) => new RealFoal(kind), pearl: (look) => new RealFoal(look) };
}

// ---- Coat
// One picture holds the slope of the surface (red, green), how high each hair stands (blue) and how much of the sky a spot sees (alpha). The other holds the colour: with hair on it (alpha 1) only its lighter and darker tones, otherwise bare skin, horn and hoof as they are.
const NOISE = `uniform highp sampler3D uGrain; float cn(vec3 p){ vec3 i = floor(p), f = p - i; return textureLod(uGrain, (i + f*f*(3.-2.*f) + .5)/32., 0.).r; }`;
let grains = null; const grain = () => (grains ||= (() => { let s = 41; const t = new THREE.Data3DTexture(Uint8Array.from({ length: 32 ** 3 }, () => (s = (s * 48271) % 2147483647) >> 8), 32, 32, 32); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; })());

/** Colours of the coats, from where a hair grows. r: place on the animal as it stands, m; h: how high the hair stands. toneAt: lighter and darker hairs. bareAt: skin, horn and hoof. */
const CATTLE = 'vec3 toneAt(){ return tC.rgb*2.; } vec3 bareAt(){ return tC.rgb; }';
const COATS = {
  // The picture says where it is pale (red) and dark (green), and how light each hair is, or the skin (blue). uLook: seed, how strong the cross is, lower legs paler (above 0) or darker, size beside a grown donkey
  donkey: `uniform vec3 uDark, uPale; vec3 toneAt(){ return vec3(tC.b*2.2); } vec3 bareAt(){ return tC.b*vec3(1.,.94,.90); }
  vec3 coatAt(vec3 r, float h){
    vec3 q = r/uLook.w; float big = cn(r*vec3(3.,5.,1.6) + uLook.x)*.6 + cn(r*vec3(9.,14.,5.) + uLook.x)*.4, rag = (h - .5)*.016 + (cn(r*42.) - .5)*.024; vec3 c = uInk*mix(vec3(.80,.77,.75), vec3(1.16,1.19,1.21), smoothstep(.15,.85,big)); c = mix(c, c*vec3(1.5,1.55,1.6) + .012, smoothstep(.45,.9,h)*.5); c = mix(c, uDark*1.5 + c*.25, smoothstep(.18,.42, q.z + (big - .5)*.5)*smoothstep(.55,.8,q.y)*.55);
    float cross = smoothstep(.028,.010, abs(q.z - .245 - (1.05 - q.y)*.10 + rag))*smoothstep(.78,.95,q.y)*smoothstep(1.16,1.10,q.y)*uLook.y, low = smoothstep(.66,.40,q.y + rag*2.); c = mix(c, uLook.z > 0. ? uPale*.72 : uDark*1.3, low*abs(uLook.z)); return mix(mix(c, uDark*(.7 + .6*big), max(tC.g, cross)*.9), uPale*(.84 + .24*big), tC.r*mix(1., uLook.z > 0. || uLook.w < 1. ? 1. : .3, smoothstep(.80,.76,q.y)*step(q.z,.55))); }
  float dustAt(vec3 r){ vec3 q = r/uLook.w; return smoothstep(.40,.04,q.y)*(.12 + .4*smoothstep(.35,.7,cn(r*vec3(17.,8.,17.)))) + .16*smoothstep(.52,.8, cn(r*vec3(4.,3.,4.) + 31.)*.65 + cn(r*21.)*.35)*step(.5,q.y) + .05*cn(r*9.); }`,
  // Pearl white, silver toward the hoofs, with a trace of color that changes from place to place, and always clean. See levels/beach/corn/
  pearl: `uniform vec3 uDark, uPale; vec3 toneAt(){ return vec3(mix(1., tC.b*2.2, .16)); } vec3 bareAt(){ return mix(vec3(.40,.345,.35), tC.b*vec3(1.7,1.6,1.62), .45); }
  vec3 coatAt(vec3 r, float h){ vec3 q = r/uLook.w; float big = cn(r*vec3(3.,5.,1.6) + uLook.x)*.6 + cn(r*vec3(9.,14.,5.) + uLook.x)*.4; vec3 c = uInk*mix(.90, 1.07, big); c = mix(c, uDark, smoothstep(.40,.08,q.y + (big - .5)*.12)*.55); c = mix(c, uDark, tC.g*.16); c = mix(c, uPale, tC.r*.6); return c*(1. + .045*cos(6.28318*(vec3(0.,.33,.67) + q.y*1.1 + q.z*.7 + big*.8))); }
  float dustAt(vec3 r){ return 0.; }`,
  cow: CATTLE + `vec3 coatAt(vec3 r, float h){
    vec3 q = r + (vec3(cn(r*6. + 2.), cn(r*6. + 13.), cn(r*6. + 24.)) - .5)*.16 + (vec3(cn(r*17. + 5.), cn(r*17. + 16.), cn(r*17.)) - .5)*.05 + (cn(r*vec3(90.,30.,30.)) - .5)*.022 + (h - .5)*.016;
    // Black, burnt brown by the sun along the back and on the ribs, thinner and paler on the inside of the legs
    float burnt = smoothstep(.30,.75, cn(r*vec3(2.6,3.4,2.2) + 7.) + .25*smoothstep(.95,1.25,r.y) - .1), inner = smoothstep(.80,.35,r.y); vec3 c = mix(uInk, uInk*vec3(3.2,2.3,1.8) + vec3(.008,.004,.002), burnt*.62 + inner*.35);
    // White, with torn edges: over the rump, down one thigh, a fleck between the horns, a little under the belly
    float white = 0.; if (uLook.y > 1.5) { /* nothing but a star on the forehead, wide at the top and with a point below */ float up = (r.y - 1.225)/.155 + (cn(r*55.) - .5)*.22, wide = .074*smoothstep(0., .62, up)*smoothstep(1.12, .92, up); white = smoothstep(.004, -.004, abs(r.x + .003) - wide + (cn(r*vec3(70.,40.,70.) + 9.) - .5)*.020 + (h - .5)*.006)*step(.98, r.z); } else if (uLook.y > .5) { float a = length((q - vec3(-.06,1.26,-.73))/vec3(.13,.13,.12)), b = length((q - vec3(-.17,.94,-.64))/vec3(.14,.15,.070)), d = length((q - vec3(-.15,.77,-.60))/vec3(.12,.13,.12)), e = length((r - vec3(.012 + (cn(r*60.) - .5)*.05,1.35,1.09))/vec3(.014,.04,.05)), f = length((q - vec3(.02,.58,-.10))/vec3(.16,.06,.24)), g = length((q - vec3(.17,.62,-.62))/vec3(.12,.10,.10));
      white = 1. - min(min(min(a, min(b, d)), g), f); float freckle = smoothstep(.64,.70, cn(r*52. + 3.)); white = smoothstep(-.03,.03,white)*(1. - .85*freckle*smoothstep(1.2,.6,r.y)); white = max(white, .4*smoothstep(1.35, .5, e)*smoothstep(.55, .85, h + .35*cn(r*260.) - .1)); }
    else white = .55*smoothstep(.02,.10, .60 - q.y)*smoothstep(-.5,-.3,r.z)*smoothstep(.45,.3,r.z);
    return mix(c, vec3(.64,.585,.50)*(.86 + .2*cn(r*8.)), white); }
  /** Sand and dried mud: on the lower legs, and where she lay */
  float dustAt(vec3 r){ return smoothstep(.60,.05,r.y)*(.22 + .55*smoothstep(.35,.7,cn(r*vec3(13.,6.,13.)))) + .55*smoothstep(.48,.78, cn(r*vec3(4.,3.,4.) + 31.)*.65 + cn(r*19.)*.35)*smoothstep(1.15,.70,r.y)*smoothstep(-.02,.10,abs(r.x)) + .07*cn(r*7.); }`,
  // White, with a dark brown front and a patch or two
  calf: CATTLE + `vec3 coatAt(vec3 r, float h){
    vec3 q = r + (vec3(cn(r*8. + 2.), cn(r*8. + 13.), cn(r*8. + 24.)) - .5)*.13 + (vec3(cn(r*24. + 5.), cn(r*24. + 16.), cn(r*24.)) - .5)*.035 + (cn(r*vec3(90.,34.,34.)) - .5)*.022 + (h - .5)*.018;
    float front = (q.z - .10 + (q.y - .7)*.10)*9., a = 1. - length((q - vec3(.03,.93,-.22))/vec3(.10,.10,.13)), b = 1. - length((q - vec3(.11,.62,-.33))/vec3(.12,.11,.10)), d = 1. - length((q - vec3(-.13,.80,-.33))/vec3(.10,.09,.11)), e = 1. - length((q - vec3(-.12,.66,-.08))/vec3(.08,.06,.07)), dark = max(max(front, max(a, b)), max(d, e));
    dark = min(dark, max((q.y - .20)*8., .30 - q.z)); dark = min(dark, 40.*(length(vec2(r.x + (cn(r*30.) - .5)*.02, max(0., abs(r.y - 1.02) - .035)*.6)) - .013*step(.48, r.z)*smoothstep(.84,.90,r.y)) + step(r.z, .48)*9. + (h - .5)*.25); dark = smoothstep(-.03, .03, dark);
    vec3 c = mix(uInk, uInk*vec3(2.1,1.75,1.45), smoothstep(.3,.8, cn(r*vec3(4.,5.,4.) + 7.))*.8 + .25*smoothstep(.55,.25,r.y)); return mix(vec3(.66,.60,.50)*(.86 + .2*cn(r*11.)), c, dark); }
  float dustAt(vec3 r){ return smoothstep(.42,.04,r.y)*(.18 + .5*smoothstep(.35,.7,cn(r*vec3(17.,8.,17.)))) + .35*smoothstep(.5,.8, cn(r*vec3(5.,4.,5.) + 31.)*.65 + cn(r*23.)*.35)*smoothstep(.85,.55,r.y) + .06*cn(r*9.); }`,
};
const HEAD = (kind) => `varying vec3 vRest, vLay, vFace; varying vec2 vFur; uniform vec4 uLook; uniform vec3 uInk; ${NOISE}\nvec4 tN, tC;\n${COATS[kind]}\nfloat hair, sky, fluff, dirt; vec3 lum;`;
const LOOKUP = 'tC = texture2D(map, vMapUv); tN = texture2D(normalMap, vNormalMapUv);', PAINT = ` hair = tN.b; sky = max(0., tN.a - .4)/.6; fluff = max(0., tC.a - .4)/.6; { vec3 c = coatAt(vRest, hair); float pale = smoothstep(.08, .4, dot(c, vec3(.3,.55,.15))); c *= toneAt(); c *= mix(mix(.50, .80, pale), mix(1.55, 1.18, pale), hair); dirt = dustAt(vRest); dirt = clamp(dirt*(.55 + .9*hair), 0., .85); c = mix(c, vec3(.36,.275,.185)*(.7 + .5*hair), dirt*mix(.42, .62, pale)); diffuseColor.rgb = mix(bareAt(), c, fluff); lum = c; }`;
const BEND = `vLay = (modelViewMatrix*skinMatrix*vec4(lay.xyz, 0.)).xyz;`;
/** Two streaks of light that run across the hairs, as on any combed coat; the second takes the colour of the hair. */
const SHINE = `
#if NUM_DIR_LIGHTS > 0
  { vec3 h = normalize(directLight.direction + geometryViewDir), n = nonPerturbedNormal, t = normalize(vLay - n*dot(vLay, n) + 1e-5), b = cross(n, t); t = normalize(t + (hair - .5)*.55*n + (tN.r - .5)*.5*b); float g = smoothstep(-.05, .45, dot(n, directLight.direction))*fluff*(1. - dirt*.8), s1 = dot(normalize(t + n*.10), h), s2 = dot(normalize(t - n*.14), h);
    reflectedLight.directSpecular += directLight.color*g*mix(.25, 1., hair)*(pow(max(0., 1. - s1*s1), 48.)*vec3(.030)*uGloss + pow(max(0., 1. - s2*s2), 12.)*(lum*.42 + .004)*uGloss); }
#endif`;
const made = new Map();
/** The baby donkeys are shaggy: long hair that hangs together in locks over neck, shoulders and forehead, and is short on the nose and the legs. In the measures of the foal as it stands. `rust`: where the sun has turned it red, on the forehead and the cheeks. */
const SHAG = `float shagAt(vec3 p){ vec3 d = p - vec3(0.,1.12,.49); float s = d.z*.714 - d.y*.7, u = d.y*.714 + d.z*.7, nose = smoothstep(.09,.17,s)*smoothstep(-.22,-.15,u), ear = smoothstep(1.21,1.25,p.y); return mix(mix(mix(1., 2.5, smoothstep(.46,.66,p.y)), 1., nose), 1.7, ear); }
  float rustAt(vec3 p){ vec3 d = p - vec3(0.,1.12,.49); float s = d.z*.714 - d.y*.7, u = d.y*.714 + d.z*.7; return smoothstep(-.06,-.01,s)*smoothstep(.17,.10,s)*max(smoothstep(.02,.06,u), smoothstep(-.03,-.07,u)*smoothstep(-.20,-.14,u)*smoothstep(.01,.05,s)*.8)*smoothstep(1.26,1.21,p.y); }`;
function coat(kind, look, layer) {
  const key = kind + look.name + layer, base = look.base || (kind === 'foal' ? 'donkey' : kind), shag = !!look.shag; if (made.has(key)) return made.get(key); const S = stock[kind], m = new THREE.MeshStandardMaterial({ map: S.col, normalMap: S.nor, roughness: 0.62, envMapIntensity: look.sky ?? 0.5 }); if (layer) { m.alphaToCoverage = true; m.shadowSide = THREE.BackSide; }
  made.set(key, patch(m, { key: 'beast' + base + layer + shag, uniforms: { uGrain: { value: grain() }, uLook: { value: new THREE.Vector4(...look.look) }, uInk: { value: new V(...look.ink) }, uGloss: { value: look.gloss ?? 1 }, uDark: { value: new V(...(look.dark || look.ink)) }, uPale: { value: new V(...(look.pale || [0.6, 0.55, 0.47])) } },
    vertHead: 'attribute vec4 lay, open; varying vec3 vRest, vLay, vFace; varying vec2 vFur;' + (layer ? 'attribute float shell; varying float vShell; varying vec3 vFl, vRN;' + (shag ? SHAG : '') : ''),
    vert: { skinnormal_vertex: BEND, begin_vertex: 'vRest = position; vFace = normal; vFur = vec2(lay.w*.05, open.x);' + (layer ? (shag ? HANG : LIFT) : '') }, fragHead: 'uniform float uGloss;' + HEAD(base) + (shag ? SHAG : '') + (layer ? STRANDS + (shag ? 'float lock;' : '') : ''),
    fragReplace: { map_fragment: LOOKUP + (layer ? (shag ? LOCKS : CUT) : '') + PAINT + (shag ? RUST : '') + (layer ? (shag ? ENDS : TIPS) : ''), normal_fragment_maps: `vec3 mN = vec3(tN.xy*2. - 1., 0.); mN.xy *= normalScale; mN.z = sqrt(max(.04, 1. - dot(mN.xy, mN.xy))); normal = normalize(tbn*mN); roughnessFactor = mix(mix(.42, .60, hair), mix(.74, .56, hair), fluff); roughnessFactor = mix(roughnessFactor, .92, dirt*fluff);` + (layer ? 'normal = normalize(normal + (viewMatrix*vec4(hr - .5, 0.)).xyz*.55*near);' : '') },
    frag: { lights_fragment_begin: SHINE, aomap_fragment: 'reflectedLight.indirectDiffuse *= mix(vec3(1.), pow(vec3(clamp(sky*mix(.7, 1., vFur.y), .03, 1.)), vec3(1.) - .3*diffuseColor.rgb), .95); reflectedLight.indirectSpecular *= sky*sky*mix(.35, 1., vFur.y); reflectedLight.directDiffuse *= mix(.72, 1., sky);' } })); return m;
}

// Near by, real hairs stand on it, in layers: each layer keeps only the spots where a hair passes through, in the colour of the place it grows from
const LIFT = 'vShell = shell; vRN = normal; { float l = lay.w*.05; vFl = lay.xyz*l; transformed += (normal*l*.42 + vFl*.5*shell)*shell; }', STRANDS = `varying vec3 vFl, vRN; varying float vShell; vec3 h33(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  const mat3 TURN = mat3(.6124,.5000,-.6124, -.0474,.7980,.6008, .7891,-.3389,.5123); vec3 hr; float near, top;`;
const CUT = `{ float len = length(vFl); if (len < .0015) discard; float full = mix(.62, 1.08, tN.b); const float cs = .0021; vec3 at = vRest - vFl*vShell*(.6 + .1*vShell), q = TURN*at/cs, c = floor(q), N = normalize(vRN), ld = vFl/len; hr = h33(c); float hw = max(length(dFdx(vRest)), length(dFdy(vRest)))/cs;
  vec3 o = (q - c - .5 - (hr - .5)*.5)*TURN; o -= N*dot(o, N); o -= ld*dot(o, ld)*.86; near = 1. - smoothstep(.3, 1.3, hw); top = (.55 + .45*hr.x)*full; float w = clamp(hw*.26, .06, .34), rad = mix(1.02, .40, smoothstep(.12, 1., vShell/top)), a = smoothstep(rad + w, rad - w, length(o))*(1. - smoothstep(top - .06, top + .02, vShell)); a = mix(a, step(.12 + .76*fract(hr.y*7. + hr.z*3. + vShell*9.7), a), smoothstep(.25, .75, hw)); if (a < .07) discard; diffuseColor.a = a; }`;
const TIPS = 'if (fluff < .5) discard; diffuseColor.rgb *= mix(.62, 1.12, smoothstep(0., .7, vShell))*(1. + (hr.y - .5)*.45*near); sky = mix(sky, 1., vShell*.5);';
// The same for long hair. It hangs, and a lock is a patch of hairs that come together toward their ends, with a gap between it and the next one
const HANG = LIFT.replace('float l = lay.w*.05; vFl = lay.xyz*l;', 'float l = lay.w*.05*shagAt(position); vFl = normalize(lay.xyz + vec3(0., -.35*smoothstep(1., 2.4, shagAt(position)), 0.))*l;'), LOCKS = CUT.replace('c = floor(q), N = normalize(vRN), ld = vFl/len;', `c, N = normalize(vRN), ld = vFl/len; { float s2 = vShell*vShell, much = smoothstep(.02, .034, len); const float cl = .021; vec3 g = TURN*at.zxy/cl + (vec3(cn(at*31.), cn(at*31. + 9.), cn(at*31. + 18.)) - .5)*.9, k = floor(g), e = h33(k + 17.); vec3 d = (g - k - .5)*TURN; d -= N*dot(d, N); d -= ld*dot(d, ld)*.7; float narrow = 1. - .62*s2*much; if (length(d)/narrow > mix(9., .74, much*smoothstep(0., .3, vShell))) discard; lock = mix(.5, e.y, much); at += (d/narrow - d)*cl; at += cross(N, ld)*(e.x - .5)*.020*s2*much; q = TURN*at/cs; full *= mix(1., .72 + .38*e.z, much); } c = floor(q);`);
const RUST = '{ float k = rustAt(vRest)*fluff; diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.4,.5,.1))*vec3(1.95,1.0,.62) + vec3(.012,.004,.001), k*.85); }', ENDS = 'if (fluff < .5) discard; { float b = smoothstep(0., .8, vShell); diffuseColor.rgb *= mix(vec3(.42), vec3(1.42,1.26,1.12), b)*(1. + (hr.y - .5)*.4*near)*(.78 + .44*lock); } sky = mix(sky, 1., vShell*.5)*mix(.7, 1., vShell);';
const LAYERS = 7, LONG = 13;
function shells(g, n = LAYERS) { const key = 'shells' + n; if (g[key]) return g[key]; const s = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) s.setAttribute(k, g.attributes[k]); s.setIndex(g.index); s.instanceCount = n; s.setAttribute('shell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (n - i) / n), 1)); s.boundingSphere = g.boundingSphere; return (g[key] = s); }

// ---- Long hair: ribbons that are cut into strands
const long = (kind, look) => { const key = kind + look.name + 'long'; if (made.has(key)) return made.get(key); const m = new THREE.MeshStandardMaterial({ roughness: 0.55, envMapIntensity: 0.4, side: THREE.DoubleSide }); m.alphaToCoverage = true; made.set(key, patch(m, { key: 'beastlong', uniforms: { uHair: { value: new V(...(look.long || look.ink)) }, uWhite: { value: new V(...(look.pale || look.ink)) }, uTime: shared.uTime },
  vertHead: 'attribute vec4 lay, open; varying vec3 vLay; varying vec4 vL; uniform float uTime;', vert: { skinnormal_vertex: 'vLay = (modelViewMatrix*skinMatrix*vec4(lay.xyz, 0.)).xyz;', begin_vertex: 'vL = vec4(uv, open.x*2., position.x*37. + position.z*61. + floor(open.x*255.)); transformed += vec3(sin(uTime*2.1 + position.y*9.), 0., cos(uTime*1.7 + position.z*7.))*.0035*uv.y*uv.y;' }, fragHead: 'varying vec3 vLay; varying vec4 vL; uniform vec3 uHair, uWhite; float streak;',
  frag: { map_fragment: '{ float u = vL.x*5., k = floor(u), r = fract(sin(k*12.9 + floor(vL.z*127.5 + .5)*4.7)*43758.5), w = fwidth(u), e = abs(fract(u) - .5)*2., wide = mix(1.05, .25, smoothstep(.2, 1., vL.y/(.62 + .38*r))); float a = mix(1. - smoothstep(wide - .25, wide + .1, e), 1. - smoothstep(.75, 1., vL.y), smoothstep(.35, 1., w))*step(vL.y, .62 + .38*r + smoothstep(.35, 1., w)); if (a < .1) discard; diffuseColor.a = a; streak = r; diffuseColor.rgb = (vL.z > 1.55 ? uWhite*.95 : uHair*vL.z)*(.6 + .8*r)*mix(.55, 1.1, smoothstep(0., .5, vL.y)); }', normal_fragment_begin: 'normal = normalize(vNormal); nonPerturbedNormal = normal;',
    lights_fragment_begin: `
#if NUM_DIR_LIGHTS > 0
  { vec3 h = normalize(directLight.direction + geometryViewDir), n = nonPerturbedNormal, t = normalize(vLay + n*(streak - .5)*.4); float s1 = dot(t, h), g = smoothstep(-.3, .5, dot(n, directLight.direction)); reflectedLight.directSpecular += directLight.color*g*(pow(max(0., 1. - s1*s1), 40.)*.035 + pow(max(0., 1. - s1*s1), 10.)*diffuseColor.rgb*.4); }
#endif` } })); return made.get(key); };

// ---- Eyes: dark, wet, with a wide pupil that lies flat
const BALL = new THREE.SphereGeometry(1, 28, 20), LID = new THREE.SphereGeometry(1, 28, 40); let eyeCoat = null; { const p = LID.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(Math.abs(p.getY(i) + 0.30 + p.getZ(i) * 0.05) < 0.07 ? 0.06 : 1, i * 3, i * 3 + 3); LID.setAttribute('color', new THREE.BufferAttribute(c, 3)); }  // the dark line is where the lids meet
const eyes = () => (eyeCoat ||= patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, envMapIntensity: 0.9 }), { key: 'beast-eye', vertHead: 'varying vec3 vEye;', vert: { begin_vertex: 'vEye = position;' }, fragHead: 'varying vec3 vEye;',
  frag: { map_fragment: 'vec3 e = normalize(vEye); float ir = length(e.yz), pu = length(e.yz*vec2(1.9, 1.)); vec3 brown = mix(vec3(.024,.012,.006), vec3(.011,.006,.004), smoothstep(.45,.80,ir)); diffuseColor.rgb = mix(vec3(.0025), brown, smoothstep(.42,.50,pu)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.045,.030,.024), smoothstep(.86,.95,ir));' } }));

const lids = new Map(), lid = (look) => { if (!lids.has(look)) lids.set(look, new THREE.MeshStandardMaterial({ color: new THREE.Color(...(look.lid || look.ink)), roughness: 0.8, envMapIntensity: 0.3, vertexColors: true })); return lids.get(look); };
/** Two eyes and the lids that close over them. Closing them is done as on the simple animals: by making them flat. */
class Eyes {
  constructor(S, head, look) {
    const [c, r] = S.eye, hp = S.bones.head.pos; this.balls = []; this.lids = []; this.scale = this; for (const q of [1, -1]) for (const [g, k, m, l] of [[BALL, 1, eyes(), this.balls], [LID, 1.045, lid(look), this.lids]]) { const e = new THREE.Mesh(g, m); e.position.set(c[0] * q - hp[0], c[1] - hp[1], c[2] - hp[2]); e.scale.setScalar(r * k); e.rotation.set(0, q > 0 ? -0.22 : Math.PI + 0.22, 0); e.receiveShadow = true; head.add(e); l.push(e); }
    this.near = true; this.y = 1;
  }
  #show() { for (const e of this.balls) e.visible = this.near && this.open; for (const e of this.lids) e.visible = this.near && !this.open; }
  set y(v) { const o = v > 0.5; if (o !== this.open) { this.open = o; this.#show(); } }
  get y() { return this.open ? 1 : 0; }
  set visible(v) { if (v !== this.near) { this.near = v; this.#show(); } }
}
/** Gives an animal its real eyes and long hair, and a way to be simpler from far away. */
function dress(a, kind, look) {
  const S = stock[kind], m = a.mesh; m.customDepthMaterial = nearShade(); a.eyes?.removeFromParent?.(); a.eyes = new Eyes(S, a.b.head, look); a.locks = null; if (S.locks) { const l = (a.locks = new THREE.SkinnedMesh(S.locks, long(kind, look))); l.bind(m.skeleton, m.bindMatrix); l.boundingSphere = m.boundingSphere; l.castShadow = l.receiveShadow = true; m.add(l); }
  a.detail = (d) => { const g = S.levels[d < 13 ? 0 : 1]; if (m.geometry !== g) m.geometry = g; a.coat.visible = d < 7.5; a.eyes.visible = d < 30; if (a.locks) a.locks.visible = d < 40; }; a.detail(0); return a;
}
const model = (kind, n) => ({ geo: { geo: stock[kind].levels[0], bones: stock[kind].bones }, shell: shells(stock[kind].levels[0], n) }), skins = (kind, look) => [coat(kind, look, 0), coat(kind, look, 1)];
class Beast {
  constructor(kind, look) {
    const S = (this.S = stock[kind]), { mesh, bones, skeleton } = instantiate(model(kind).geo, coat(kind, look, 0)), f = (this.coat = new THREE.SkinnedMesh(shells(S.levels[0]), coat(kind, look, 1))); this.b = bones; this.mesh = mesh; f.bind(skeleton, mesh.bindMatrix); f.receiveShadow = true; f.boundingSphere = mesh.boundingSphere; mesh.add(f); this.group = new THREE.Group(); this.group.add(mesh); this.clock = Math.random() * 20; dress(this, kind, look);
  }
}

// ---- Legs
/** A leg as a chain of bones in the plane it swings in. `bend`: how much each joint takes part when the leg folds. It is told where the fetlock has to be, and finds the angles. */
class Leg {
  constructor(S, b, names, bend) {
    this.bones = names.map((n) => b[n]); this.bend = bend; const p = names.map((n) => S.bones[n].pos); this.at = p[0]; this.foot = p[p.length - 1]; const R = this.seg = p.slice(1).map((q, i) => [q[1] - p[i][1], q[2] - p[i][2]]); this.table = [];
    for (let i = 0; i <= 48; i++) { const f = -0.35 + (i / 48) * 2.0; let a = 0, y = 0, z = 0; R.forEach(([dy, dz], k) => { if (k) a += bend[k - 1] * f; y += dy * Math.cos(a) - dz * Math.sin(a); z += dy * Math.sin(a) + dz * Math.cos(a); }); this.table.push([f, Math.hypot(y, z), Math.atan2(-z, -y)]); }
    let m = 0; this.table.forEach((t, i) => { if (t[1] > this.table[m][1]) m = i; }); this.table = this.table.slice(m); this.long = this.table[0][1];
  }
  /** dy, dz: the fetlock seen from the top of the leg; tilt: how far the body leans; toe: how far the hoof is tipped back. */
  set(dy, dz, tilt, toe) {
    const T = this.table, d = Math.min(Math.hypot(dy, dz), this.long); let i = 1; while (i < T.length - 1 && T[i][1] > d) i++; const a = T[i - 1], c = T[i], k = clamp((a[1] - d) / Math.max(1e-6, a[1] - c[1])), f = lerp(a[0], c[0], k), turn = Math.atan2(-dz, -dy) - lerp(a[2], c[2], k); let sum = turn;
    this.bones[0].rotation.x = turn - tilt; this.bend.forEach((q, j) => { this.bones[j + 1].rotation.x = q * f; sum += q * f; }); this.bones[this.bones.length - 1].rotation.x = toe - sum;
  }
}

/** Walks on its own four feet: each hoof stays where it was put down until it is lifted again. */
class Walker extends Beast {
  constructor(kind, look, o) {
    super(kind, look); this.o = o; const S = this.S; this.legs = four(S, this.b, o.wide);
    this.high = S.bones.body.pos[1]; this.beat = Math.random(); this.gait = 0; this.graze = this.turn = this.ear = this.up = 0; this.swish = 2; this.sw = 0;
  }
  step(dt, v) { this.wink = (this.wink ?? Math.random() * 5) - dt; if (this.wink < -0.14) this.wink = 2 + Math.random() * 6; this.eyes.y = this.wink < 0 ? 0 : 1; const o = this.o, D = 0.64, reach = o.reach * clamp(Math.sqrt(v / 1.1), 0.35, 1); this.gait = damp(this.gait, clamp(v * 4), 7, dt); if (v > 0.03) this.beat += (dt * v * D) / (2 * reach); tread(this, D, reach, o.lift); }
}
/** Puts the four hoofs where they belong at this moment of the stride. D: how much of it a hoof is on the ground. */
function tread(a, D, reach, high) {
  const g = a.gait, B = a.b.body, tilt = B.rotation.x, cy = Math.cos(tilt), sy = Math.sin(tilt), by = B.position.y, h = a.high;
  for (const L of a.legs) {
    const u = (((a.beat + L.off) % 1) + 1) % 1, w = (u - D) / (1 - D), down = u < D, q = down ? lerp(1, -1, u / D) : lerp(-1, 1, smooth(0, 1, w)), air = down ? 0 : Math.sin(w * Math.PI), late = down ? smooth(0.78, 1, u / D) : 1 - smooth(0, 0.3, w);
    const y0 = L.at[1] - h, z0 = L.at[2], ty = by + y0 * cy - z0 * sy, tz = y0 * sy + z0 * cy, foot = L.foot[2] + lerp(L.rest + (L.back ? 0 : L.wide * a.graze), q * reach, g), lift = (air * (L.back ? high * 0.8 : high) + late * 0.030) * g;
    L.set(L.foot[1] + lift - ty, foot - tz, tilt, g * (late * 0.55 + (down ? 0 : Math.sin(Math.min(1, w * 1.25) * Math.PI) * (L.back ? 0.75 : 1.0) * smooth(0, 0.2, w)) - (down ? smooth(0.10, 0, u / D) * 0.10 : smooth(0.8, 1, w) * 0.12)));
  }
}
const four = (S, b, wide) => [['bl', 0], ['fl', 0.25], ['br', 0.5], ['fr', 0.75]].map(([n, off]) => { const back = n[0] === 'b'; return Object.assign(new Leg(S, b, back ? [n, n + '1', n + '2', n + '3'] : [n, n + '2', n + '3'], back ? [0.8, -1] : [1]), { off, back, rest: (Math.random() - 0.5) * (back ? 0.16 : 0.09), wide: back ? 0 : n === 'fl' ? wide : -wide }); });

class RangeCow extends Walker {
  constructor(kind) { super('cow', LOOKS[kind % LOOKS.length], { reach: 0.29, lift: 0.075, wide: Math.random() < 0.5 ? 0.17 : -0.17 }); this.group.scale.setScalar(1.03); this.joints = ['neck2', 'head'].map((n) => [this.b[n], this.b[n].position.clone()]); }
  /** s: { down, ears, yaw, raise } */
  pose(dt, v, s) {
    this.clock += dt; const b = this.b, t = this.clock; this.graze = damp(this.graze, s.down ? 1 : 0, 1.6, dt); this.turn = damp(this.turn, clamp(s.yaw || 0, -1, 1), 2, dt); this.ear = damp(this.ear, s.ears || 0, 6, dt); this.up = damp(this.up, s.raise || 0, 3, dt); const g = smooth(0, 1, this.graze), k = 1 - g, w = this.gait, c = Math.cos(this.beat * TAU * 2 + 0.5), look = this.turn * k + Math.sin(t * 0.31) * 0.12 * k * (1 - Math.min(1, Math.abs(this.turn) * 3));
    b.body.rotation.set(g * 0.03 + c * 0.006 * w, 0, Math.sin(this.beat * TAU) * 0.016 * w); b.body.position.y = this.high - g * 0.012 + c * 0.006 * w + Math.sin(t * 1.35) * 0.0012; b.body.position.x = 0; this.step(dt, v);
    // Down to the grass with the whole neck; the head comes up again last
    for (const [o, p] of this.joints) o.position.copy(p).multiplyScalar(1 + 0.18 * g); b.neck.rotation.set(0.08 * w + g * 1.34 + Math.sin(t * 0.7) * 0.02 * k + c * 0.045 * w, look * 0.42 + Math.sin(t * 0.23) * 0.16 * g, 0, 'YXZ'); b.neck2.rotation.set(g * 0.25 - this.up * 0.12, look * 0.34, 0, 'YXZ'); b.head.rotation.set(-g * 0.80 - this.up * 0.3 + g * Math.sin(t * 5.2) * 0.045 - c * 0.03 * w + k * 0.05, look * 0.22, Math.sin(t * 0.37) * 0.05 * k, 'YXZ');
    // Flies: the tail swings round now and then, and the ears are never quite still
    if ((this.swish -= dt) < -1.6) this.swish = 1.5 + Math.random() * 5; const q = this.swish < 0 ? Math.sin(-this.swish * 5.6) * smooth(0, -0.25, this.swish) * smooth(-1.6, -1.2, this.swish) : 0; this.sw = damp(this.sw, q, 9, dt); b.tail.rotation.set(-Math.abs(this.sw) * 0.14 + g * -0.05, 0, this.sw * 0.6 + Math.sin(t * 1.1) * 0.04 + Math.sin(this.beat * TAU) * 0.05 * w); b.tail2.rotation.z = damp(b.tail2.rotation.z, this.sw * 1.1, 6, dt);
    const flick = (o) => Math.max(0, Math.sin(t * 0.83 + o) - 0.94) * 7 * Math.sin(t * 31); b.el.rotation.set(0, Math.sin(t * 0.5) * 0.18 - this.ear * 0.3, -0.06 - g * 0.2 + this.ear * 0.14 + flick(0)); b.er.rotation.set(0, -Math.sin(t * 0.61 + 1) * 0.18 + this.ear * 0.3, 0.06 + g * 0.2 - this.ear * 0.14 - flick(2.1));
    this.detail(shared.uCat.value.distanceTo(this.group.position));
  }
}
class RangeCalf extends Walker {
  constructor() { super('calf', { name: '', look: [9.3, 0, 0, 0], ink: [0.062, 0.030, 0.0185], long: [0.42, 0.37, 0.30], gloss: 0.8 }, { reach: 0.20, lift: 0.075, wide: Math.random() < 0.5 ? 0.17 : -0.17 }); this.lie = 0; this.sniff = 0; this.joints = ['neck2', 'head'].map((n) => [this.b[n], this.b[n].position.clone()]); }
  /** s: { down, ears, yaw, reach: stretching to sniff } */
  pose(dt, v, s) {
    this.clock += dt; const b = this.b, t = this.clock; this.graze = damp(this.graze, s.down ? 1 : 0, 2, dt); this.turn = damp(this.turn, clamp(s.yaw || 0, -1, 1), 3, dt); this.ear = damp(this.ear, s.ears || 0, 6, dt); this.sniff = damp(this.sniff, s.reach || 0, 4, dt); const g = smooth(0, 1, this.graze) * (1 - this.sniff), n = this.sniff, k = 1 - g, w = this.gait, c = Math.cos(this.beat * TAU * 2 + 0.5), look = this.turn * k + Math.sin(t * 0.43) * 0.15 * k * (1 - Math.min(1, Math.abs(this.turn) * 3));
    b.body.rotation.set((g * 1.9 + n * 0.6) * 0.035 + c * 0.008 * w, 0, Math.sin(this.beat * TAU) * 0.02 * w); b.body.position.y = this.high - (g * 2 + n * 0.6) * 0.012 + c * 0.007 * w + Math.sin(t * 1.8) * 0.001; this.step(dt, v);
    for (const [o, p] of this.joints) o.position.copy(p).multiplyScalar(1 + 0.34 * g + 0.10 * n); b.neck.rotation.set(0.05 * w + g * 1.50 + n * 0.72 + Math.sin(t * 0.7) * 0.02 * k + c * 0.05 * w, look * 0.42, 0, 'YXZ'); b.neck2.rotation.set(g * 0.25 + n * 0.10, look * 0.34, 0, 'YXZ'); b.head.rotation.set(-g * 0.95 - n * 0.62 + g * Math.sin(t * 6) * 0.05 + n * Math.sin(t * 11) * 0.03 - c * 0.04 * w + k * 0.04, look * 0.22, Math.sin(t * 0.43) * 0.10 * k, 'YXZ');
    if ((this.swish -= dt) < -1.3) this.swish = 1 + Math.random() * 4; const q = this.swish < 0 ? Math.sin(-this.swish * 8) * smooth(0, -0.2, this.swish) * smooth(-1.3, -1, this.swish) : 0; this.sw = damp(this.sw, q, 11, dt); b.tail.rotation.set(-Math.abs(this.sw) * 0.2, 0, this.sw * 0.7 + Math.sin(t * 1.3) * 0.05); b.tail2.rotation.z = damp(b.tail2.rotation.z, this.sw, 8, dt);
    const flick = (o) => Math.max(0, Math.sin(t * 0.9 + o) - 0.93) * 6 * Math.sin(t * 34); b.el.rotation.set(0, Math.sin(t * 0.6) * 0.2 - this.ear * 0.35, -0.12 - g * 0.15 + this.ear * 0.22 + flick(0)); b.er.rotation.set(0, -Math.sin(t * 0.71 + 1) * 0.2 + this.ear * 0.35, 0.12 + g * 0.15 - this.ear * 0.22 - flick(2)); this.detail(shared.uCat.value.distanceTo(this.group.position));
  }
}
/** 0: black with white over the rump, like the one below the sea wall. 1: dark brown, pale under the belly. */
const LOOKS = [{ name: 'a', look: [8.4, 1, 0, 0], ink: [0.0135, 0.0105, 0.0095], gloss: 3.4 }, { name: 'b', look: [4.3, 0, 0, 0], ink: [0.046, 0.0235, 0.0145], long: [0.022, 0.012, 0.008], gloss: 1.8 }, { name: 'c', look: [2.7, 2, 0, 0], ink: [0.0125, 0.0105, 0.0100], gloss: 3.0 }];

// ---- Donkeys
/** They think and move as the simple ones do. Only the legs are better: each hoof stays where it stands. */
const WOOL = [
  { name: '0', look: [1.3, 1, 0.55, 1], ink: [0.215, 0.122, 0.069], dark: [0.052, 0.029, 0.020], pale: [0.62, 0.575, 0.51] }, { name: '1', look: [4.7, 0.8, -0.3, 1], ink: [0.125, 0.064, 0.035], dark: [0.032, 0.018, 0.013], pale: [0.60, 0.55, 0.48] }, { name: '2', look: [8.1, 0.25, -0.15, 1], ink: [0.072, 0.037, 0.021], dark: [0.018, 0.011, 0.009], pale: [0.60, 0.56, 0.50] },
  { name: '3', look: [2.9, 1, 0.5, 1], ink: [0.170, 0.125, 0.090], dark: [0.042, 0.031, 0.026], pale: [0.60, 0.575, 0.535] }, { name: '4', look: [6.4, 0.9, 0.45, 1], ink: [0.320, 0.212, 0.128], dark: [0.095, 0.055, 0.034], pale: [0.68, 0.635, 0.56] }].map((l) => ({ gloss: 0.75, long: l.dark.map((v, i) => v * 0.7 + l.ink[i] * 0.3), lid: l.ink.map((v) => v * 0.6), ...l }));
const DOWN = WOOL.map((l, i) => ({ ...l, name: 'f' + i, look: [l.look[0] + 3, l.look[1] * 0.7, [-0.45, -0.5, -0.6, -0.4, 0.3][i], 0.8], shag: true, ink: l.ink.map((v, j) => v * [0.62, 0.70, 0.95, 0.8, 0.9][i] + [0.006, 0.004, 0.003][j]), gloss: 0.5 }));
/** The lips lie on each other, a little closer than they were made. */
const shut = (a) => { const J = a.b.jaw.rotation, open = J.x > 0.05 && a.eyes.near; if (J.x < 0.03) J.x -= 0.03 - J.x; else if (open) J.x *= 0.88; if (open !== a.gape) { a.gape = open; for (const o of a.teeth) o.visible = open; } };
/** Teeth and tongue, to be seen when it brays. k: size, at: root of the head, long: how long it is. */
function mouth(a, k, at, long) {
  const D = new V(0, -0.7, 0.714).normalize(), U = new V(0, 0.714, 0.7).normalize(), hp = new V(...stock[k < 1 ? 'foal' : 'donkey'].bones.head.pos), jp = new V(...stock[k < 1 ? 'foal' : 'donkey'].bones.jaw.pos), put = (s, u) => new V(...at).addScaledVector(D, s * long).addScaledVector(U, u * k), white = once('beastteeth', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(0.50, 0.42, 0.28), roughness: 0.35 })), pink = once('beasttongue', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(0.28, 0.11, 0.10), roughness: 0.45 })), tooth = once('beasttooth', () => new THREE.CapsuleGeometry(0.0052, 0.008, 3, 8)), out = [];
  for (const [up, bone, p, u] of [[1, 'head', hp, -0.040], [0, 'jaw', jp, -0.040]]) { const rows = new THREE.InstancedMesh(tooth, white, 6), m = new THREE.Matrix4(), B = new THREE.Matrix4().makeBasis(new V(1, 0, 0), U, D); for (let i = 0; i < 6; i++) { const w = (i - 2.5) * 0.36, q = put(0.456 - 0.034 * (1 - Math.cos(w)), u + (up ? -0.001 : 0.001)); m.copy(B).scale(new V(k * 1.12, k * 1.15, k * 0.8)).setPosition(q.x + Math.sin(w) * 0.032 * k - p.x, q.y - p.y, q.z - p.z); rows.setMatrixAt(i, m); } a.b[bone].add(rows); out.push(rows); }
  const t = new THREE.Mesh(BALL, pink), q = put(0.405, -0.046); t.position.copy(q).sub(jp); t.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(1, 0, 0), U, D)); t.scale.set(0.021 * k, 0.006 * k, 0.040 * k); a.b.jaw.add(t); out.push(t); return out;
}
class RealDonkey extends Donkey {
  constructor(kind) { const L = WOOL[kind]; super(model('donkey'), skins('donkey', L)); this.coat = this.shell; dress(this, 'donkey', L); this.legs = four(stock.donkey, this.b, Math.random() < 0.5 ? 0.14 : -0.14); this.high = 0.86; this.teeth = mouth(this, 1, [0, 1.372, 0.706], 0.97); }
  animate(dt, v, down) { super.animate(dt, v, down); this.b.body.rotation.x = this.graze * 0.02; if (this.legs) tread(this, 0.62, 0.78 * Math.sin(Math.max(0.12, 0.36 * Math.min(1, Math.sqrt(v / 1.1)))), 0.075); }
  pose(dt, v, s) { super.pose(dt, v, s); shut(this); const b = this.b, t = this.clock * 0.05 + this.side * 2, k = (1 - this.graze) * (1 - this.lie) * (1 - Math.min(1, Math.max(0, this.nod))) * (0.16 + 0.34 * smooth(-0.3, 0.7, Math.sin(t * 2.3) + 0.6 * Math.sin(t * 5.1)) * (1 - Math.max(0, this.ear)) + 0.24 * this.gait); b.neck.rotation.x += k; b.neck2.rotation.x += k * 0.25; b.head.rotation.x -= k * 0.35; const up = 1 - this.lie; for (const n of ['bl1', 'br1', 'bl3', 'br3', 'fl3', 'fr3']) b[n].rotation.x *= up; }
}
class RealFoal extends Foal {
  constructor(kind) { const L = DOWN[kind] || kind; super(model('foal', L.shag ? LONG : LAYERS), skins('foal', L)); this.coat = this.shell; dress(this, 'foal', L); this.teeth = mouth(this, 0.78, [0, 1.16, 0.5], 0.735); }
  /** The hoofs lie flat on the ground and fold back in the air. */
  pose(dt, v, s) { super.pose(dt, v, s); shut(this); const b = this.b, k = (1 - (this.graze || 0)) * (1 - (this.lie || 0)) * (1 - clamp(this.nod || 0)) * (1 - Math.max(0, this.ear || 0) * 0.6) * (0.14 + 0.12 * Math.sin(this.clock * 0.21) + 0.20 * this.gait * smooth(4, 1.5, v)); b.neck.rotation.x += k; b.head.rotation.x -= k * 0.4; ['bl', 'fl', 'br', 'fr'].forEach((n, j) => { const on = this.down & (1 << j) && this.air < 0.5, fold = b[n + '2'].rotation.x, sum = b.body.rotation.x + b[n].rotation.x + fold, want = this.lie > 0.5 ? 0 : on ? clamp(-sum, -0.45, 0.45) : Math.min(0.9, Math.abs(fold) * 0.7); b[n + '3'].rotation.x = damp(b[n + '3'].rotation.x, want, 30, dt); }); }
}
