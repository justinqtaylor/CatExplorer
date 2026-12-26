import * as THREE from 'three';
import { buildFine, gridLines, shellInstances } from '../world/creature.js';
import { photo } from '../photo/state.js';
import { patch } from '../world/materials.js';
import { Grazer, once } from './animals.js';
import { Young } from './babies.js';
import { damp, rng, smooth } from '../core/util.js';

// Friesian cattle: a sleek coat worked out for every pixel, so the edges of the patches are as sharp as hair, over a body with bones in it.

const both = (o) => [o, { ...o, a: [-o.a[0], o.a[1], o.a[2]], b: o.b && [-o.b[0], o.b[1], o.b[2]], bone: o.boneR || o.bone }];
/** Two claws at the end of a leg that comes down at x, z and points forward. */
const hoof = (x, z, s, bone, boneR) => [-1, 1].flatMap((q) => both({ a: [x + q * 0.021 * s, 0.04 * s, z], b: [x + q * 0.019 * s, 0.026 * s, z + 0.055 * s], r: 0.031 * s, r2: 0.022 * s, sq: [0.8, 1, 1], bone, boneR, k: 0.006 }));

/** What each of them looks like: seed of the patches, how much is dark, how wide the white on the face is, and the two colours. */
const BLACK = [0.017, 0.0135, 0.012], RED = [0.17, 0.052, 0.018], PALE = [0.71, 0.655, 0.56], LOOKS = [
  { seed: 3.1, dark: 0.05, blaze: 0.034 }, { seed: 8.4, dark: -0.05, blaze: 0.05 }, { seed: 1.7, dark: 0.13, blaze: 0.02 }, { seed: 12.6, dark: 0.02, blaze: 0.03, ink: RED }, { seed: 5.2, dark: 0.08, blaze: 0.0 }, { seed: 6.9, dark: 0.0, blaze: 0.042 },
];

const HEAD = `varying vec3 vRest; varying vec4 vPart; uniform vec4 uLook; uniform float uFront; uniform vec3 uInk, uPale, uEye, uNose;
  // Smooth noise from a small block of random numbers. Working it out from formulas looks the same, but takes the graphics driver a second to prepare
  uniform highp sampler3D uGrain; float cn(vec3 p){ vec3 i = floor(p), f = p - i; return textureLod(uGrain, (i + f*f*(3.-2.*f) + .5)/32., 0.).r; }
  float strands(vec3 p, vec2 d, float n){ return cn(vec3(p.x*n, (p.y*d.y-p.z*d.x)*n, (p.z*d.y+p.y*d.x)*n*.11)); }
  // Which way the hair lies: back and down on the body, down on the legs, toward the nose on the face
  float lay(vec3 r, float leg, float head, float n){ float a = 0.; if (head < .99) { if (leg < .99) a = strands(r, vec2(.57,.82), n); if (leg > .01) a = mix(a, strands(r, vec2(1.,0.), n), leg); } if (head > .01) a = mix(a, strands(r, vec2(-.6,.8), n), head); return a; }
  float hairs, tuft, seen, bare, claw, wet, legs, face;`;
const COAT = `
  { vec3 r = vRest, p = r*uLook.w; seen = smoothstep(.0052, .0014, length(fwidth(r))); face = smoothstep(.3, .7, vPart.z); legs = smoothstep(.72, .55, p.y); claw = smoothstep(.4, .6, vPart.w); hairs = lay(r, legs, face, 300.); tuft = lay(r, legs, 0., 95.); bare = smoothstep(.35, .65, vPart.x + (tuft-.5)*.5*step(p.y, 1.));
  vec3 q = p + (hairs-.5)*.012 + (tuft-.5)*.018; float m = cn(q*vec3(2.0,2.5,2.6)+uLook.x*vec3(3.1,1.7,2.3))*.68 + cn(q*vec3(4.6,5.2,5.)+uLook.x*5.)*.24 + cn(q*13.+uLook.x)*.08;
  float edge = .5 - uLook.y - uFront*smoothstep(.12,.30,p.z) + .30*smoothstep(.95,.42,p.y) - .20*smoothstep(.72,1.05,p.z) + .6*step(p.z,-.93)*smoothstep(.92,.78,p.y); float ink = smoothstep(edge-.006, edge+.006, m);
  float w = uLook.z*(.75 + .9*smoothstep(.10,.0,abs(p.y-1.39)) + .5*smoothstep(1.28,1.15,p.y)); ink = mix(ink, smoothstep(-.004, .004, abs(q.x + (cn(q*9.)-.5)*.03) - w), face);
  float worn = cn(p*3.3+4.); vec3 dark = mix(uInk, uInk*vec3(3.0,2.0,1.5), worn*worn*.6), pale = uPale*(.86+.2*cn(p*5.+9.));
  // Dust and mud, most of it low down and on the side she lies on
  float mud = smoothstep(.66,.04,p.y)*(.25+.75*smoothstep(.3,.7,cn(p*vec3(11.,6.,11.)))) + smoothstep(.45,.75,cn(p*vec3(3.4,2.4,3.4)+31.)*.7+cn(p*17.+3.)*.3)*smoothstep(1.2,.72,p.y)*smoothstep(.6,-.5,p.z)*.8 + .10*cn(p*6.+17.); pale = mix(pale, vec3(.25,.165,.085), clamp(mud*.72,0.,.66)); dark = mix(dark, vec3(.085,.056,.032), clamp(mud,0.,.8)*.5);
  vec3 c = mix(pale, dark, ink); c *= mix(1., .5+1.*hairs, seen*mix(.42,.85,ink)); c *= .8+.4*mix(.5, tuft, smoothstep(.02,.006,length(fwidth(r)))); c = mix(c, c*vec3(1.02,.86,.78), (1.-ink)*.45*cn(p*7.+2.));
  // Bare skin: the nose, the udder and the inside of the ears
  float spots = smoothstep(.46,.54,cn(p*24.+uLook.x)*.6+ink*.32+.06); vec3 sk = p.y > 1.0 ? mix(vec3(.43,.235,.2), vec3(.045,.037,.036), spots) : vec3(.52,.30,.245)*(.85+.25*cn(p*14.)); wet = bare*step(1.0,p.y)*face;
  c = mix(c, sk, bare); c = mix(c, vec3(.075,.06,.048)*(.7+.6*cn(vec3(p.xz*6.,p.y*150.))), claw);
  vec3 e = vec3(abs(r.x), r.yz); c = mix(c, vec3(.014,.011,.01), smoothstep(uLook.w > 1.2 ? .031 : .042, uLook.w > 1.2 ? .024 : .031, distance(e, uEye))); c *= mix(.06, 1., smoothstep(.010/uLook.w, .019/uLook.w, distance(e, uNose)));
  vec3 u = (r - vec3(0., uNose.yz))*uLook.w; float lip = u.z*.57 - u.y*.82; c *= 1. - .8*face*smoothstep(.0045,.0015,abs(lip-.062-.02*smoothstep(0.,-.12,u.z)))*smoothstep(-.17,-.13,u.z);
  diffuseColor.rgb = c*mix(.38, 1., vPart.y); bare *= 1.-claw; ink *= 1.-bare; wet += ink*.25; }`;
const BUMP = `
  { vec3 r = vRest*uLook.w; float rib = sin((r.z*1.1 + (r.y-1.)*.42)*58.)*smoothstep(-.42,-.2,r.z)*smoothstep(.34,.12,r.z)*smoothstep(1.24,1.12,r.y)*smoothstep(.72,.86,r.y);
  vec3 dx = dFdx(vRest), dy = dFdy(vRest); vec2 hgt = vec2(dFdx(rib), dFdy(rib))*.0006; if (seen > 0.) { float t0 = lay(vRest, legs, 0., 95.), sm = seen*(1.-bare);
    hgt += sm*(.0013*vec2(lay(vRest+dx, legs, face, 300.) - hairs, lay(vRest+dy, legs, face, 300.) - hairs) + .0030*vec2(lay(vRest+dx, legs, 0., 95.) - t0, lay(vRest+dy, legs, 0., 95.) - t0)) + bare*seen*.0014*vec2(cn(r*110.+dx*110.) - cn(r*110.), cn(r*110.+dy*110.) - cn(r*110.)); }
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 grad = sign(det)*(hgt.x*r1 + hgt.y*r2); normal = normalize(abs(det)*normal - grad); }`;

const grain = () => once('grain', () => { const R = rng(41), t = new THREE.Data3DTexture(Uint8Array.from({ length: 32 ** 3 }, () => R() * 256), 32, 32, 32); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; });
/** The coat. `size`: how much smaller than a grown cow the animal is. */
function hide(look, size, eye, nose, hair) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, envMapIntensity: 0.62 }); const paint = photo.on ? COAT.replace('c = mix(c, sk, bare);', 'float ear = smoothstep(.10, .125, abs(p.x))*face; sk = mix(sk, mix(vec3(.26,.14,.115), dark, .5 + .3*tuft), ear); wet *= 1. - ear; c = mix(c, vec3(dot(c, vec3(.4,.45,.15))), .14*ink); c = mix(c, sk, bare);').replace('.031 : .042', '.027 : .034').replace('.024 : .031', '.022 : .026') : COAT; // a narrower rim round the eye
  return patch(m, { key: 'cattle' + (hair ? 'hair' : '') + photo.on, uniforms: { uSize: { value: size }, uGrain: { value: grain() }, uFront: { value: look.front || 0 }, uLook: { value: new THREE.Vector4(look.seed, look.dark, look.blaze, size) }, uInk: { value: new THREE.Vector3(...(look.ink || BLACK)) }, uPale: { value: new THREE.Vector3(...PALE) }, uEye: { value: new THREE.Vector3(...eye) }, uNose: { value: new THREE.Vector3(...nose) } },
    vertHead: 'attribute vec4 part; varying vec3 vRest; varying vec4 vPart; uniform float uSize;' + (hair ? HAIRS.vertHead : ''), vert: { begin_vertex: 'vRest = position; vPart = part;' + (hair ? HAIRS.vert : '') }, fragHead: HEAD + (hair ? HAIRS.head : ''),
    frag: { color_fragment: hair ? HAIRS.test + paint.replace('vec3 r = vRest,', 'vec3 r = hairAt,') + '{ float lum = dot(diffuseColor.rgb, vec3(.3,.55,.15)); diffuseColor.rgb *= mix(mix(.6, .9, smoothstep(.1, .45, lum)), 1.04, smoothstep(0., .7, vSh))*(1. + (hr.y - .5)*mix(.4, .22, smoothstep(.1, .45, lum))*near); }' : photo.on ? paint + 'diffuseColor.rgb *= mix(.8, 1., max(bare, claw));' : COAT, normal_fragment_maps: hair ? 'normal = normalize(normal + (viewMatrix*vec4(hr - .5, 0.)).xyz*.36*near);' : BUMP, roughnessmap_fragment: 'roughnessFactor = mix(mix(.82, .62, smoothstep(0.,.25,wet)), .3, smoothstep(.6,1.,wet)); roughnessFactor = mix(roughnessFactor, .5, claw);' } });
}

// For the Photo picture: a short coat of real hairs over it, in layers. Each layer keeps only the spots where a hair passes through, in the colour of the place it grows from
const HAIRS = { vertHead: `attribute float shell; varying float vSh; varying vec3 vFl, vRN; vec3 fall(vec3 p, vec4 k, vec3 n){ vec3 f = mix(mix(vec3(0.,-.57,-.82), vec3(0.,-1.,0.), smoothstep(.72,.55,p.y)), vec3(0.,-.6,.8), smoothstep(.3,.7,k.z)); f -= n*dot(f, n); return f/max(length(f), .05); }`,
  vert: 'vSh = shell; vRN = normal; { float grows = 1. - max(part.x, part.w); vFl = fall(position*uSize, part, normal)*.015*grows/uSize; transformed += (normal*.0062*grows/uSize + vFl*.5*shell)*shell; }',
  head: `varying float vSh; varying vec3 vFl, vRN; vec3 h33(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
    const mat3 STRAND = mat3(.6124,.5000,-.6124, -.0474,.7980,.6008, .7891,-.3389,.5123); vec3 hairAt, hr; float near;`,
  test: `{ if (max(vPart.x, vPart.w) > .6) discard; const float cs = .0021; hairAt = vRest - vFl*vSh*(.6+.1*vSh); vec3 q = STRAND*hairAt/cs, c = floor(q), N = normalize(vRN), ld = normalize(vFl); hr = h33(c); float hw = max(length(dFdx(vRest)), length(dFdy(vRest)))/cs;
    vec3 o = (q - c - .5 - (hr-.5)*.5)*STRAND; o -= N*dot(o, N); o -= ld*dot(o, ld)*.86; near = 1. - smoothstep(.3, 1.3, hw); float top = .62 + .38*hr.x, w = clamp(hw*.26, .06, .34), rad = mix(1.02, .42, smoothstep(.12, 1., vSh/top));
    float a = smoothstep(rad + w, rad - w, length(o))*(1. - smoothstep(top - .06, top + .02, vSh)); a = mix(a, step(.12 + .76*fract(hr.y*7. + hr.z*3. + vSh*9.7), a), smoothstep(.25, .75, hw)); if (a < .07) discard; diffuseColor.a = a; }` };
const hairs = (look, size, eye, nose) => { const m = hide(look, size, eye, nose, true); m.alphaToCoverage = true; return m; }, LAYERS = 8;

/** Adds what the shader has to know about every spot: bare skin, how open it is, how much it belongs to the head, hoof. */
function parts(m, bare, hoofTop) {
  const names = Object.keys(m.bones), H = ['head', 'el', 'er'].map((n) => names.indexOf(n)), g = m.geo, P = g.attributes.position, N = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, a = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) { let h = 0, e = 0; for (let j = 0; j < 4; j++) { const b = si.getComponent(i, j), w = sw.getComponent(i, j); if (H.includes(b)) h += w; if (b === H[1] || b === H[2]) e += w; } a.set([Math.max(bare(P.getX(i), P.getY(i), P.getZ(i)), e > 0.6 ? 0.75 * smooth(0.35, 0.7, N.getZ(i)) : 0), m.ao[i], h, smooth(hoofTop * 1.12, hoofTop * 0.94, P.getY(i))], i * 4); }
  g.setAttribute('part', new THREE.BufferAttribute(a, 4)); return m;
}
const inside = (c, r, soft = 0.12) => (x, y, z) => smooth(1 + soft, 1 - soft, Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]));

/** Every animal in Ireland wears two of these. */
function tag(bone, x, y, z, s) {
  const g = once('eartag', () => { const w = 0.026, h = 0.03, r = 0.007, o = new THREE.Shape(); o.moveTo(-w + r, -h); o.lineTo(w - r, -h); o.quadraticCurveTo(w, -h, w, -h + r); o.lineTo(w, h * 0.45); o.lineTo(w * 0.35, h); o.lineTo(-w * 0.35, h); o.lineTo(-w, h * 0.45); o.lineTo(-w, -h + r); o.quadraticCurveTo(-w, -h, -w + r, -h); return new THREE.ExtrudeGeometry(o, { depth: 0.002, bevelEnabled: false }); });
  const m = new THREE.Mesh(g, once('eartagmat', () => new THREE.MeshStandardMaterial({ color: 0xf2b60a, roughness: 0.45 }))); m.position.set(x, y, z); m.rotation.set(-0.12, 0, 0); m.scale.setScalar(s); m.castShadow = true; bone.add(m); return m;
}

const furred = (geo) => (photo.on ? { geo, shell: shellInstances(geo.geo, LAYERS) } : { geo });
const EYE = [0.09, 1.345, 1.212], NOSE = [0.037, 1.168, 1.512];
function cowModel() {
  const bones = { body: { pos: [0, 1.05, 0] }, neck: { parent: 'body', pos: [0, 1.05, 0.58] }, neck2: { parent: 'neck', pos: [0, 1.21, 0.84] }, head: { parent: 'neck2', pos: [0, 1.37, 1.1] }, el: { parent: 'head', pos: [0.085, 1.41, 1.09] }, er: { parent: 'head', pos: [-0.085, 1.41, 1.09] }, tail: { parent: 'body', pos: [0, 1.27, -0.97] }, tail2: { parent: 'tail', pos: [0, 0.86, -1.02] } };
  for (const [n, s] of [['l', 1], ['r', -1]]) Object.assign(bones, { ['f' + n]: { parent: 'body', pos: [0.19 * s, 0.98, 0.47] }, ['f' + n + '2']: { parent: 'f' + n, pos: [0.187 * s, 0.47, 0.5] }, ['b' + n]: { parent: 'body', pos: [0.17 * s, 1.0, -0.66] }, ['b' + n + '2']: { parent: 'b' + n, pos: [0.165 * s, 0.53, -0.85] } });
  const leg = (o, n) => both({ ...o, bone: n, boneR: n.replace('l', 'r') }), prims = [
    // The barrel, deeper toward the back, the chest, and the line of the spine
    { a: [0, 0.99, 0.28], b: [0, 0.965, -0.2], r: 0.355, r2: 0.385, sq: [0.79, 1, 1], bone: 'body' }, { a: [0, 0.88, 0.55], b: [0, 0.9, 0.3], r: 0.2, r2: 0.29, sq: [0.85, 1, 1], bone: 'body' }, { a: [0, 1.325, 0.38], b: [0, 1.33, -0.6], r: 0.052, bone: 'body', k: 0.07 }, { a: [0, 1.305, 0.44], r: 0.06, bone: 'body', k: 0.12 },
    // Hips and pin bones, which stick out on every dairy cow
    { a: [0, 1.16, -0.5], b: [0, 1.15, -0.8], r: 0.2, r2: 0.15, sq: [1.1, 1, 1], bone: 'body' }, ...both({ a: [0.12, 1.295, -0.5], b: [0.205, 1.265, -0.515], r: 0.05, r2: 0.036, bone: 'body', k: 0.12 }), ...both({ a: [0.2, 1.26, -0.52], b: [0.115, 1.2, -0.88], r: 0.05, r2: 0.045, bone: 'body', k: 0.1 }), { a: [0, 1.31, -0.68], b: [0, 1.285, -0.95], r: 0.048, r2: 0.036, bone: 'body', k: 0.06 },
    ...leg({ a: [0.16, 1.12, 0.46], b: [0.2, 0.84, 0.54], r: 0.15, r2: 0.11, sq: [0.75, 1, 1], k: 0.09 }, 'fl'), ...leg({ a: [0.192, 0.86, 0.505], b: [0.187, 0.5, 0.5], r: 0.086, r2: 0.05, k: 0.05 }, 'fl'), ...leg({ a: [0.187, 0.47, 0.507], r: 0.057, sq: [0.9, 1, 1], k: 0.025 }, 'fl2'), ...leg({ a: [0.187, 0.45, 0.5], b: [0.187, 0.15, 0.495], r: 0.037, r2: 0.032, k: 0.02 }, 'fl2'), ...leg({ a: [0.187, 0.137, 0.497], r: 0.043, k: 0.02 }, 'fl2'), ...leg({ a: [0.187, 0.12, 0.505], b: [0.187, 0.06, 0.53], r: 0.036, r2: 0.04, k: 0.012 }, 'fl2'), ...hoof(0.187, 0.525, 1.1, 'fl2', 'fr2'),
    ...leg({ a: [0.155, 1.05, -0.69], b: [0.175, 0.76, -0.7], r: 0.2, r2: 0.12, sq: [0.66, 1, 1.05], k: 0.08 }, 'bl'), ...leg({ a: [0.175, 0.78, -0.68], b: [0.166, 0.56, -0.84], r: 0.098, r2: 0.05, sq: [0.8, 1, 1], k: 0.05 }, 'bl'), ...leg({ a: [0.165, 0.545, -0.865], r: 0.052, sq: [0.8, 1, 1], k: 0.03 }, 'bl2'), ...leg({ a: [0.165, 0.52, -0.848], b: [0.165, 0.15, -0.79], r: 0.041, r2: 0.034, k: 0.02 }, 'bl2'), ...leg({ a: [0.165, 0.137, -0.787], r: 0.045, k: 0.02 }, 'bl2'), ...leg({ a: [0.165, 0.12, -0.778], b: [0.165, 0.06, -0.755], r: 0.037, r2: 0.041, k: 0.012 }, 'bl2'), ...hoof(0.165, -0.76, 1.1, 'bl2', 'br2'),
    { a: [0, 0.635, -0.44], r: 0.172, sq: [0.92, 0.84, 1.2], bone: 'body', k: 0.07 }, ...both({ a: [0.06, 0.565, -0.44], r: 0.085, sq: [1, 0.9, 1.5], bone: 'body', k: 0.03 }), ...[-0.375, -0.525].flatMap((z) => both({ a: [0.072, 0.5, z], b: [0.075, 0.425, z], r: 0.019, r2: 0.012, bone: 'body', k: 0.014 })),
    // Neck, dewlap and head
    { a: [0, 1.3, 0.46], b: [0, 1.34, 0.98], r: 0.046, r2: 0.04, bone: 'neck', k: 0.09 }, { a: [0, 1.12, 0.54], b: [0, 1.22, 0.84], r: 0.205, r2: 0.155, sq: [0.6, 1, 1], bone: 'neck', k: 0.09 }, { a: [0, 1.22, 0.84], b: [0, 1.335, 1.07], r: 0.155, r2: 0.115, sq: [0.66, 1, 1], bone: 'neck2', k: 0.05 }, { a: [0, 0.84, 0.68], b: [0, 1.04, 0.94], r: 0.07, r2: 0.034, sq: [0.34, 1, 1], bone: 'neck', k: 0.06 }, { a: [0, 1.04, 0.94], b: [0, 1.2, 1.09], r: 0.034, r2: 0.04, sq: [0.5, 1, 1], bone: 'neck2', k: 0.05 },
    { a: [0, 1.415, 1.115], r: 0.082, sq: [1.08, 0.86, 1], bone: 'head', k: 0.04 }, { a: [0, 1.372, 1.15], b: [0, 1.18, 1.42], r: 0.096, r2: 0.062, sq: [0.96, 1, 1], bone: 'head', k: 0.04 }, ...both({ a: [0.05, 1.28, 1.15], b: [0.036, 1.19, 1.31], r: 0.062, r2: 0.036, bone: 'head', k: 0.035 }), ...both({ a: [0.074, 1.386, 1.206], r: 0.031, bone: 'head', k: 0.03 }), { a: [0, 1.152, 1.455], r: 0.071, sq: [1.16, 0.9, 0.84], bone: 'head', k: 0.035 }, { a: [0, 1.1, 1.415], r: 0.04, sq: [1.15, 0.8, 1.15], bone: 'head', k: 0.022 },
    ...both({ a: [0.088, 1.412, 1.09], b: [0.175, 1.418, 1.066], r: 0.022, r2: 0.052, sq: [1, 1, 0.36], bone: 'el', boneR: 'er', k: 0.014 }), ...both({ a: [0.175, 1.418, 1.066], b: [0.285, 1.392, 1.04], r: 0.052, r2: 0.012, sq: [1, 1, 0.36], bone: 'el', boneR: 'er', k: 0.01 }),
    { a: [0, 1.275, -0.965], b: [0, 1.1, -1.025], r: 0.032, r2: 0.022, bone: 'tail', k: 0.03 }, { a: [0, 1.1, -1.025], b: [0, 0.84, -1.025], r: 0.021, r2: 0.015, bone: 'tail', k: 0.01 }, { a: [0, 0.86, -1.025], b: [0, 0.72, -1.022], r: 0.015, r2: 0.024, bone: 'tail2', k: 0.01 }, { a: [0, 0.7, -1.022], b: [0, 0.52, -1.012], r: 0.036, r2: 0.034, sq: [1, 1, 0.8], bone: 'tail2', k: 0.02 }, { a: [0, 0.52, -1.012], b: [0, 0.4, -1.005], r: 0.033, r2: 0.007, bone: 'tail2', k: 0.01 },
  ];
  const X = gridLines(-0.33, 0.33, (x) => (Math.abs(x) < 0.12 ? 0.0135 : 0.018)), Y = gridLines(-0.02, 1.53, (y) => (y < 0.15 ? 0.0145 : y > 1.06 ? 0.0135 : 0.026)), Z = gridLines(-1.1, 1.56, (z) => (z > 1.03 ? 0.0135 : 0.026));
  const m = buildFine({ prims, bones, grid: [X, Y, Z], k: 0.1, carve: [...both({ a: EYE, r: 0.024, k: 0.008 }), ...both({ a: NOSE, r: 0.014, k: 0.008 })] }), nose = inside([0, 1.142, 1.468], [0.098, 0.068, 0.07]), bag = inside([0, 0.575, -0.45], [0.22, 0.16, 0.25]);
  return parts(m, (x, y, z) => (z > 1 ? nose(x, y, z) : y < 0.72 ? bag(x, y, z) : 0), 0.066);
}

export class Cow extends Grazer {
  constructor(look) {
    const m = once('cowbody' + photo.on, () => furred(cowModel())); super(m, photo.on ? [hide(look, 1, EYE, NOSE), hairs(look, 1, EYE, NOSE)] : [hide(look, 1, EYE, NOSE)], 1, 1.05, [EYE, 0.0235, 0.13]); const b = this.b; this.tags = [tag(b.el, 0.082, -0.03, 0.006, 1), tag(b.er, -0.082, -0.03, 0.006, 1)]; this.swish = 2;
  }
  animate(dt, speed, down) {
    super.animate(dt, speed, down); const b = this.b, t = this.clock, g = this.graze, A = Math.min(0.6, speed * 0.42), p = this.phase * Math.PI * 2;
    // Down to the grass with the whole neck; the head comes up again last
    b.body.rotation.x = g * 0.085; b.neck.rotation.x = g * 1.34 + Math.sin(t * 0.7) * 0.03 * (1 - g) + Math.sin(p * 2) * A * 0.09; b.neck2.rotation.x = g * 0.5; b.neck2.rotation.y = b.neck.rotation.y * 0.8; b.neck.rotation.y *= 0.6; b.head.rotation.x = -g * 0.55 + g * Math.sin(t * 5.2) * 0.06; b.head.rotation.z = Math.sin(t * 0.37) * 0.07 + (1 - g) * Math.sin(t * 4.4) * 0.018;
    for (const n of ['bl', 'br']) b[n + '2'].rotation.x *= -0.55;
    // Flies: the tail swings round now and then, and the ears are never quite still
    if ((this.swish -= dt) < -1.6) this.swish = 1.5 + Math.random() * 5; const s = this.swish < 0 ? Math.sin(-this.swish * 5.6) * smooth(0, -0.25, this.swish) * smooth(-1.6, -1.2, this.swish) : 0; this.sw = damp(this.sw || 0, s, 9, dt); b.tail.rotation.z = this.sw * 0.55 + Math.sin(t * 1.1) * 0.05; b.tail.rotation.x = -Math.abs(this.sw) * 0.12; b.tail2.rotation.z = damp(b.tail2.rotation.z, this.sw * 1.0, 6, dt);
    const flick = (o) => Math.max(0, Math.sin(t * 0.83 + o) - 0.93) * 6 * Math.sin(t * 31); b.el.rotation.z = -0.1 - g * 0.12 + flick(0); b.er.rotation.z = 0.1 + g * 0.12 - flick(2.1); b.el.rotation.y = Math.sin(t * 0.5) * 0.22; b.er.rotation.y = -Math.sin(t * 0.61 + 1) * 0.22;
  }
}
/** `kind` picks one of six coats. */
export const makeCow = (kind = 0) => new Cow(LOOKS[kind % LOOKS.length]);

const CEYE = [0.079, 1.02, 0.522], CNOSE = [0.026, 0.945, 0.7];
function calfModel() {
  const bones = { body: { pos: [0, 0.71, 0] }, neck: { parent: 'body', pos: [0, 0.79, 0.25] }, head: { parent: 'neck', pos: [0, 0.965, 0.42] }, el: { parent: 'head', pos: [0.082, 1.045, 0.41] }, er: { parent: 'head', pos: [-0.082, 1.045, 0.41] }, tail: { parent: 'body', pos: [0, 0.83, -0.38] } };
  for (const [n, s] of [['l', 1], ['r', -1]]) Object.assign(bones, { ['f' + n]: { parent: 'body', pos: [0.1 * s, 0.56, 0.24] }, ['f' + n + '2']: { parent: 'f' + n, pos: [0.1 * s, 0.28, 0.25] }, ['b' + n]: { parent: 'body', pos: [0.1 * s, 0.56, -0.27] }, ['b' + n + '2']: { parent: 'b' + n, pos: [0.1 * s, 0.31, -0.32] } });
  const leg = (o, n) => both({ ...o, bone: n, boneR: n.replace('l', 'r') }), prims = [
    { a: [0, 0.72, 0.2], b: [0, 0.72, -0.24], r: 0.165, r2: 0.16, bone: 'body', sq: [0.8, 1, 1] }, { a: [0, 0.69, -0.02], r: 0.165, bone: 'body', sq: [0.9, 1, 1.35] }, { a: [0, 0.865, 0.2], b: [0, 0.865, -0.26], r: 0.024, bone: 'body', k: 0.05 }, ...both({ a: [0.05, 0.85, -0.24], b: [0.088, 0.83, -0.255], r: 0.026, r2: 0.02, bone: 'body', k: 0.06 }), ...both({ a: [0.045, 0.8, -0.38], r: 0.028, bone: 'body', k: 0.05 }),
    { a: [0, 0.78, 0.25], b: [0, 0.95, 0.42], r: 0.118, r2: 0.088, bone: 'neck', sq: [0.72, 1, 1] }, { a: [0, 1.005, 0.45], r: 0.102, bone: 'head', sq: [0.96, 1, 1], k: 0.05 }, { a: [0, 0.985, 0.5], b: [0, 0.925, 0.64], r: 0.079, r2: 0.055, bone: 'head', k: 0.045, sq: [1.02, 1, 1] }, { a: [0, 0.918, 0.662], r: 0.053, bone: 'head', sq: [1.16, 0.88, 0.8], k: 0.025 }, { a: [0, 0.885, 0.638], r: 0.03, bone: 'head', sq: [1.15, 0.8, 1.1], k: 0.018 }, ...both({ a: [0.058, 1.055, 0.505], r: 0.026, bone: 'head', k: 0.03 }),
    ...both({ a: [0.085, 1.045, 0.41], b: [0.16, 1.045, 0.395], r: 0.018, r2: 0.045, bone: 'el', boneR: 'er', sq: [1, 1, 0.36], k: 0.012 }), ...both({ a: [0.16, 1.045, 0.395], b: [0.25, 1.018, 0.378], r: 0.045, r2: 0.012, bone: 'el', boneR: 'er', sq: [1, 1, 0.36], k: 0.008 }),
    { a: [0, 0.83, -0.385], b: [0, 0.52, -0.45], r: 0.022, r2: 0.013, bone: 'tail', k: 0.025 }, { a: [0, 0.51, -0.452], b: [0, 0.4, -0.455], r: 0.024, r2: 0.009, bone: 'tail', k: 0.01 },
    ...leg({ a: [0.088, 0.7, 0.21], b: [0.1, 0.54, 0.245], r: 0.075, r2: 0.05, sq: [0.75, 1, 1], k: 0.05 }, 'fl'), ...leg({ a: [0.1, 0.55, 0.245], b: [0.1, 0.3, 0.25], r: 0.047, r2: 0.03, k: 0.03 }, 'fl'), ...leg({ a: [0.1, 0.285, 0.255], r: 0.037, k: 0.02 }, 'fl2'), ...leg({ a: [0.1, 0.27, 0.25], b: [0.1, 0.09, 0.245], r: 0.024, r2: 0.021, k: 0.015 }, 'fl2'), ...leg({ a: [0.1, 0.085, 0.248], b: [0.1, 0.04, 0.262], r: 0.028, r2: 0.026, k: 0.012 }, 'fl2'), ...hoof(0.1, 0.256, 0.72, 'fl2', 'fr2'),
    ...leg({ a: [0.085, 0.67, -0.25], b: [0.1, 0.5, -0.265], r: 0.1, r2: 0.058, sq: [0.7, 1, 1], k: 0.06 }, 'bl'), ...leg({ a: [0.1, 0.5, -0.26], b: [0.1, 0.33, -0.32], r: 0.052, r2: 0.031, sq: [0.85, 1, 1], k: 0.03 }, 'bl'), ...leg({ a: [0.1, 0.315, -0.328], r: 0.033, k: 0.02 }, 'bl2'), ...leg({ a: [0.1, 0.3, -0.32], b: [0.1, 0.09, -0.29], r: 0.026, r2: 0.022, k: 0.015 }, 'bl2'), ...leg({ a: [0.1, 0.085, -0.287], b: [0.1, 0.04, -0.272], r: 0.029, r2: 0.027, k: 0.012 }, 'bl2'), ...hoof(0.1, -0.277, 0.72, 'bl2', 'br2'),
  ];
  const X = gridLines(-0.28, 0.28, () => 0.0112), Y = gridLines(-0.015, 1.13, (y) => (y < 0.12 || y > 0.84 ? 0.0112 : 0.018)), Z = gridLines(-0.5, 0.74, (z) => (z > 0.36 ? 0.0112 : 0.018));
  const m = buildFine({ prims, bones, grid: [X, Y, Z], k: 0.07, carve: [...both({ a: CEYE, r: 0.0205, k: 0.007 }), ...both({ a: CNOSE, r: 0.01, k: 0.006 })] }), nose = inside([0, 0.912, 0.672], [0.072, 0.05, 0.05]);
  return parts(m, (x, y, z) => (z > 0.5 ? nose(x, y, z) : 0), 0.044);
}
/** A calf in its mother's colours, with very long legs. `look` changes the coat: { seed, dark, blaze, ink, front: 0..1, a dark neck and chest }. */
export function makeCalf(kind, look) {
  const L = { ...LOOKS[kind % LOOKS.length], blaze: 0.045, ...look }, c = new Young(once('calfbody' + photo.on, () => furred(calfModel())), photo.on ? [hide(L, 1.47, CEYE, CNOSE), hairs(L, 1.47, CEYE, CNOSE)] : [hide(L, 1.47, CEYE, CNOSE)], 0.71, [CEYE, 0.02, 0.17], 0.21, 1.15); c.tags = [tag(c.b.el, 0.076, -0.028, 0.006, 0.86), tag(c.b.er, -0.076, -0.028, 0.006, 0.86)]; return c;
}
