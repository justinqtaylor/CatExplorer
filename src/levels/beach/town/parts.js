import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, boxGeo } from '../../../world/kit.js';
import { GLSL_BUMP, patch, shared } from '../../../world/materials.js';
import { clamp, lerp, rng, TAU } from '../../../core/util.js';
import { photo } from '../../../photo/state.js';

// Walls, roofs, windows and paint for Balfour Town. Few materials, many colours: each part carries its own colour in its corners, so a whole house is five or six draw calls.

const WARM = new THREE.Color().setRGB(1.12, 0.98, 0.80); // light comes into a room off white sand
const HEAD = `varying vec3 vP; varying vec3 vO; varying vec2 vT; uniform sampler2D uNoise; ${GLSL_BUMP}
  vec4 tri(vec3 p, vec3 w){ return texture2D(uNoise, p.zy)*w.x + texture2D(uNoise, p.xz)*w.y + texture2D(uNoise, p.xy)*w.z; }
  float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); } float relief; float sheen; float iron;`;
/** `body` works out diffuseColor, relief (metres), sheen (roughness) and iron (metal). vColor.a is a setting of its own for each kind of surface. */
export function surface(key, o, body) {
  const scan = photo.on && photo.glsl.town[key]; if (scan) { body = scan; const { map, normalMap, normalScale, ...rest } = o; o = rest; }
  // Indoors a polished floor mirrors walls, not the sky
  const inside = !!o.envMap, m = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true, ...o });
  return patch(m, { key: 'town-' + key + (inside ? '-in' : ''), uniforms: { ...(scan ? photo.town : {}), uNoise: shared.uNoise }, vertHead: 'varying vec3 vP; varying vec3 vO; varying vec2 vT;', vert: { begin_vertex: 'vP = position; vO = normal; vT = uv;' }, fragHead: scan ? HEAD + photo.glsl.scan + ' vec2 pn; vec2 puv;' : HEAD,
    fragReplace: { color_fragment: `vec3 w = pow(abs(normalize(vO)), vec3(5.)); w /= w.x+w.y+w.z; relief = 0.; sheen = .9; iron = 0.; float k = vColor.a; ${body}` },
    frag: { ...(inside ? { lights_fragment_maps: photo.on ? 'radiance = vec3(1.04,1.,.92)*dot(radiance, vec3(.3,.6,.1));' : 'radiance *= vec3(.36,.29,.21);' } : {}), roughnessmap_fragment: 'roughnessFactor = clamp(sheen, .04, 1.);', metalnessmap_fragment: 'metalnessFactor = iron;', normal_fragment_maps: scan ? 'normal = bumpN(-vViewPosition, bent(-vViewPosition, normal, puv, pn), relief);' : 'normal = bumpN(-vViewPosition, normal, relief);' } });
}

// Limewash over coursed island stone. k: below 0.1 only weather, grey from the rain and sand from the ground; above that the plaster has come off too
const LIME = `
  vec2 m = vT*2.; vec4 A = tri(vP*.10, w), B = tri(vP*.47, w), C = tri(vP*2.1, w); float bad = clamp((k-.1)/.9, 0., 1.), t = k < .1 ? .92-k*1.9 : mix(.64,.30,bad); float bare = smoothstep(t, t+.045, A.g*.5 + B.r*.5 + (C.g-.5)*.12);
  float yy = (m.y+(texture2D(uNoise, m*.19).g-.5)*.20)/.235, row = floor(yy), wide = .30+.30*h1(vec2(row,3.)), xx = m.x/wide+h1(vec2(row,8.))*7.+(texture2D(uNoise, m*.23+.4).g-.5)*.9, id = h1(vec2(floor(xx),row)); vec2 q = vec2(fract(xx),fract(yy)); q = min(q,1.-q)*vec2(wide,.235);
  float fade = smoothstep(.30,.06,fwidth(yy)), block = mix(.75, smoothstep(.0,.034, min(q.x,q.y)+(C.g-.5)*.030), fade); vec3 stone = mix(vec3(.50,.40,.29), vec3(.66,.56,.43), mix(.5,id,fade)); stone = mix(stone, vec3(.40,.37,.33), smoothstep(.5,.72,B.g)*.55); stone *= (.62+.38*block)*(.72+C.g*.5);
  vec3 wash = vColor.rgb*(.92+.10*B.g+.10*(C.g-.5)); float grime = clamp(k*9., 0., 1.); float run = tri(vP*vec3(.17,.022,.17), w).g*.40 + A.r*.30 + B.r*.30; wash *= mix(vec3(1.), vec3(.70,.65,.57), smoothstep(.47,.64,run)*grime*.5); wash *= mix(vec3(1.), vec3(.60,.56,.51), smoothstep(.50,.68,B.g*.5+A.g*.25+C.r*.25)*grime*.55);
  wash = mix(wash, vec3(.60,.51,.39)*(.7+B.g*.5), smoothstep(.85,.0,vP.y + B.g*.8 - .30)*(1.-w.y)*.6*step(.03,k)); diffuseColor.rgb = mix(wash, stone, bare); relief = A.g*.010 + B.g*.006 + C.g*.0025 + bare*(block*.022*fade-.028); sheen = .93;`;
// Harbour walls: the same, wet and dark near the water
const QUAY = LIME.replace(/smoothstep\(\.85,\.0,vP\.y/, 'smoothstep(-9.,-10.,vP.y') + ` float wet = smoothstep(1.15,.35,vP.y+(B.g-.5)*.9); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*mix(vec3(.42,.36,.26), vec3(.26,.27,.17), smoothstep(.5,.1,vP.y)), wet); sheen = mix(sheen, .55, wet);`;
// Boards. k: 1 is bare wood in this colour, less is paint that has begun to flake
const WOOD = `
  float wl = dot(diffuseColor.rgb, vec3(.35,.5,.15))*8.2; vec4 B = tri(vP*.9, w), C = tri(vP*vec3(5.,5.,5.), w); float t = mix(.86,.30,k), off = k > .95 ? 1. : smoothstep(t, t+.05, B.g*.6+C.g*.4);
  vec3 raw = (k > .95 ? vColor.rgb : vec3(.30,.28,.25))*(.18+wl*.86); vec3 col = vColor.rgb*(.80+.22*min(wl,1.2))*(.9+B.r*.2); diffuseColor.rgb = mix(col, raw, off); relief = -off*.0015 + C.g*.0008; sheen = mix(.62,.95,off) + (C.r-.5)*.15;`;
// Anything painted, plain or made of metal. k: roughness, plus 2 for metal
const PAINT = `vec4 B = tri(vP*2.2, w), C = tri(vP*9., w); iron = step(1.5,k); sheen = k - 2.*iron + (B.g+C.r-1.)*.22; diffuseColor.rgb = vColor.rgb*(1.+((B.r-.5)*1.1+(C.g-.5)*.8)*.30); relief = (B.g*.5+C.g*.35)*.0010;`;
// Corrugated iron, 76 mm a wave, in sheets. k: rust
const TIN = `
  float u = vT.x*2./.076, f = smoothstep(.55,.12,fwidth(u)), wv = sin(u*6.2832); vec2 sh = vec2(vT.x*2./.80, vT.y*2./1.9); sh.y += h1(vec2(floor(sh.x),2.))*.12; float id = h1(floor(sh)); vec2 e = fract(sh); float seam = smoothstep(.02,.0,e.y)*.8 + smoothstep(.02,.0,e.x)*.4;
  vec4 A = texture2D(uNoise, vT*.33), B = texture2D(uNoise, vT*vec2(3.1,.42)), C = texture2D(uNoise, vT*3.7); float r = smoothstep(.62-k*.5, .74-k*.42, A.g*.4+B.g*.35+C.g*.25+(id-.5)*.16+seam*.10+smoothstep(.16,.0,e.y)*.07);
  vec3 rust = mix(vec3(.21,.062,.026), vec3(.40,.17,.075), C.g)*(.7+B.r*.6); rust = mix(rust, vec3(.115,.045,.03), smoothstep(.5,.7,A.r)); diffuseColor.rgb = mix(vColor.rgb*(.88+.22*B.g+(id-.5)*.10), rust, r*step(.001,k)); diffuseColor.rgb *= (1.-seam*.45)*(1.+wv*.14*f); relief = wv*.0075*f; sheen = mix(.42, .95, r) + (C.g-.5)*.2; iron = (1.-r)*.25;`;
// Wooden shingles in rows of 14 cm
const SHINGLE = `
  float f = smoothstep(.7,.2,fwidth(vT.y*2./.14)); float y = vT.y*2./.14, row = floor(y), fy = fract(y); float x = vT.x*2./.13 + h1(vec2(row,1.))*9. + sin(vT.x*31.+row*3.)*.22, col = floor(x), fx = fract(x); float id = h1(vec2(col,row)), len = h1(vec2(col,row+40.))*.16;
  float gap = smoothstep(.06,.0,min(fx,1.-fx)), lip = smoothstep(.16,.0,fy-len)*step(len,fy) ; vec4 A = texture2D(uNoise, vT*.3), G = texture2D(uNoise, vec2(vT.x*9., vT.y*.9)); vec3 c = vColor.rgb*mix(1., .66+id*.62, f)*(.72+G.g*.5)*(.8+A.g*.4); c = mix(c, vColor.rgb*vec3(1.35,1.32,1.25), smoothstep(.55,.75,A.r)*.35);
  diffuseColor.rgb = c*(1.-max(gap*.6, lip*.55)*f); relief = ((1.-fy)*.016 - gap*.008 + G.g*.003)*f; sheen = .95;`;
// Coarse salt, with a grain here and there that catches the sun
const SALT = `vec4 A = tri(vP*.35, w), B = tri(vP*2.6, w), C = tri(vP*9.5, w); diffuseColor.rgb = vColor.rgb*(.84+.20*B.g+.16*(C.g-.3)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.94,.91,.88), smoothstep(.5,.75,A.g)); relief = A.g*.05 + B.g*.030 + C.b*.010; sheen = .55 - .4*step(.93, h1(floor(vP.xz*70.)+floor(vP.y*70.)));`;

// Painted boards laid side by side in a room, the seams along u. k: how much paint has come off, first along the seams. From 1 on it is a floor: wider boards that end somewhere, k-1 is how far feet have worn them
const BOARDS = `
  vec2 m = vT*2.; float flo = step(1., k), wide = mix(.172, .205, flo), v = m.y/wide, row = floor(v), id = h1(vec2(row, 5.)), e = min(fract(v), 1.-fract(v))*wide, p = fwidth(m.y)*.5+.0005, u = m.x/3.4+id*5., q = min(fract(u), 1.-fract(u))*3.4, p2 = fwidth(m.x)*.5+.0005; id = mix(id, h1(vec2(row, floor(u)+9.)), flo);
  float gap = mix(.0016, .0026, flo), seam = clamp((gap+p-e)/(2.*p), 0., 1.)*min(1., gap/p); seam = max(seam, flo*clamp((.001+p2-q)/(2.*p2), 0., 1.)*min(1., .001/p2)); float near = smoothstep(.020, .004, p), fine = smoothstep(.005, .0012, p);
  vec4 A = tri(vP*.31, w), B = tri(vP*1.3, w), C = tri(vP*7., w); float G = texture2D(uNoise, vec2(m.x*.32+id*7., m.y*4.3)).g*.6 + texture2D(uNoise, vec2(m.x*.9+id*3., m.y*13.)).r*.4, L = texture2D(uNoise, vec2(m.x*1.3+id*3., m.y*5.1)).g*.6+C.g*.25+A.r*.35;
  float worn = smoothstep(.40, .66, A.g*.35+B.r*.35+G*.3)*clamp(k-1., 0., 1.)*flo, flake = (1.-flo)*smoothstep(0., .02, L+smoothstep(.035, .0, e)*.10*step(.02, k)-(1.02-k*.62)); vec3 c = vColor.rgb*(1.+(id-.5)*mix(.045, .34, flo))*(.94+(B.g-.5)*.10+(G-.5)*mix(.05, .75, flo)); c = mix(c, vColor.rgb*1.5+vec3(.045,.043,.040), worn*(.35+G*.8)); c = mix(c, vec3(.155,.115,.080)*(.6+G*.9), flake);
  diffuseColor.rgb = c*(1.-seam*mix(.52, .86, flo)); relief = -smoothstep(mix(.006,.005,flo), 0., e)*.0022*fine + (G*mix(.0002, .0011, flo) - flake*.0006)*near; sheen = mix(.66+(C.g-.5)*.12+flake*.2, mix(.42, .80, worn)+(G-.5)*.25, flo);`;
// Furniture wood with a polish on it, dull where the dust lies. k: 0 as good as new
const VARNISH = `float wl = dot(diffuseColor.rgb, vec3(.35,.5,.15))*8.2; vec4 B = tri(vP*1.7, w), C = tri(vP*6.5, w); float dust = clamp(normalize(vO).y, 0., 1.)*(.35+.65*B.r); diffuseColor.rgb = vColor.rgb*(.74+clamp(wl, .2, 1.6)*.28)*(.80+B.g*.42); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.38,.32), dust*.10*(.4+k)); relief = C.g*.0002; sheen = .24+k*.42+dust*.14+(C.g-.5)*.16;`;
// Cloth. k: 0 plain, 1 woven rug, 2 sprigs of flowers on it, 3 cane
const CLOTH = `
  vec2 m = vT*2.; vec4 B = tri(vP*1.2, w), C = tri(vP*13., w); vec3 c = vColor.rgb*(.90+B.g*.14+(C.g-.5)*.16); relief = C.g*.0011+B.g*.0016; sheen = .96;
  if (k > 2.5) { vec2 a = abs(fract(m/.0165)-.5), b = abs(fract(vec2(m.x+m.y, m.x-m.y)/.0233)-.5); float f = smoothstep(.55, .18, fwidth(m.x+m.y)/.0165), hole = smoothstep(.20, .13, max(a.x, a.y))*smoothstep(.47, .40, max(b.x, b.y)); c *= mix(.74, 1.12-hole*.92, f); relief = -hole*.0012*f; sheen = .6; }
  else if (k > 1.5) { for (int j = 0; j < 3; j++) { float J = float(j); vec2 s = vec2(.125, .165)*(1.-J*.22), g = m/s+vec2(J*.37, J*.61); g.y += .5*mod(floor(g.x), 2.); vec2 id = floor(g)+J*17., f = (fract(g)-.5)*s/.125; float r = h1(id), a0 = r*6.28; f -= (vec2(h1(id+3.), h1(id+7.))-.5)*.34; float d = length(f), a = atan(f.y, f.x), px = fwidth(m.x+m.y)*7.;
      for (int n = 0; n < 3; n++) { float t = a0+float(n)*2.1; vec2 l = f-vec2(cos(t), sin(t))*.20, q = vec2(l.x*cos(t)+l.y*sin(t), (l.y*cos(t)-l.x*sin(t))*2.5); c = mix(c, vec3(.17,.22,.13)*(1.2-J*.15), smoothstep(px, -px, length(q)-.115)*.72); }
      float R = (.150-J*.028)*(1.+.17*cos(a*5.+a0)); vec3 rose = mix(vec3(.42,.13,.12), J > .5 ? vec3(.36,.24,.33) : vec3(.55,.30,.22), h1(id+11.)); c = mix(c, rose*(.75+.6*smoothstep(0., R, d)), smoothstep(px, -px, d-R)*.80); c = mix(c, vec3(.52,.36,.12), smoothstep(px, -px, d-.035)*.7); } }
  else if (k > .5) { float f = smoothstep(.010, .002, fwidth(m.y)), rib = sin(m.y*448.); c *= 1.+rib*.07*f; c *= .92+.18*texture2D(uNoise, vec2(m.x*.12, m.y*2.1)).g; relief += rib*.0011*f; }
  diffuseColor.rgb = c;`;

// Square tiles of a cream glaze with grey joints between them, 36 cm from one to the next. k: how much dirt has been walked into them
const TILE = `
  vec2 m = vT*2./.36, id = floor(m), f = fract(m), q = min(f, 1.-f)*.36, p = fwidth(m)*.18+.0004; vec2 s2 = clamp((.0032+p-q)/(2.*p), 0., 1.)*min(vec2(1.), .0032/p); float seam = max(s2.x, s2.y), one = h1(id+3.); vec4 A = tri(vP*.29, w), B = tri(vP*1.7, w), C = tri(vP*8., w);
  float edge = smoothstep(.035, .0, min(q.x, q.y)), dirt = smoothstep(.46, .66, A.g*.4+B.r*.4+C.g*.2+edge*.07)*k; vec3 c = vColor.rgb*(.955+.06*one)*(.95+B.g*.09+(C.r-.5)*.04); c = mix(c, vec3(.47,.41,.32), dirt*.34); diffuseColor.rgb = mix(c, vec3(.19,.165,.135)*(.7+C.g*.7), seam*.9); relief = -max(smoothstep(.0048, .0022, q.x), smoothstep(.0048, .0022, q.y))*.0016 + (one-.5)*.0004*q.x; sheen = mix(.24+(C.g-.5)*.12+dirt*.35, .92, seam);`;

export function townMaterials(M, env) {
  const maps = (m) => ({ map: m.map, normalMap: m.normalMap, normalScale: m.normalScale }), dim = { envMap: env, envMapIntensity: 0.68 }, side = THREE.DoubleSide, T = {};
  const both = (name, o, body) => { for (const [n, extra] of [[name, {}], [name + 'In', dim]]) { const base = surface(name, { ...o, ...extra }, body), cache = new Map(); base.shadowSide = side; T[n] = (hex, k = 0) => { const id = hex + '|' + k; let p = cache.get(id); if (!p) { const c = new THREE.Color(hex); if (extra === dim) c.multiply(WARM); cache.set(id, (p = { base, rgba: [c.r, c.g, c.b, k], userData: { grain: name === 'wood' } })); } return p; }; } };
  both('lime', {}, LIME); both('quay', {}, QUAY); both('wood', photo.on ? {} : maps(M.wood), WOOD); both('paint', { side }, PAINT); both('tin', { side }, TIN); both('shingle', { side }, SHINGLE); both('salt', {}, SALT);
  both('boards', {}, BOARDS); both('varnish', photo.on ? {} : { map: M.wood.map }, VARNISH); both('cloth', { side }, CLOTH); both('tile', {}, TILE);
  const c = T.c = { white: T.lime(0xf6f4ec, 0.075), clean: T.lime(0xeceeef, 0.012), kerb: T.lime(0xf4f3ee, 0.035), roof: T.lime(0xe9e8e3, 0.045), tinWhite: T.tin(0xe6e6e2, 0.03), tinRed: T.tin(0xcc2a22, 0), tinFaded: T.tin(0xb23c32, 0), tinRust: T.tin(0x8a4a30, 0.9), tinOld: T.tin(0xb0705c, 0.35), pole: T.wood(0x6d6457, 1), wicker: T.wood(0x9a7a48, 1), tinGrey: T.tin(0x8d8f90, 0.3), shake: T.shingle(0x8d867c), shakeBrown: T.shingle(0x9a6e50), ruin: T.lime(0xc2b6a3, 0.5), coral: T.lime(0xc8b592, 1), trim: T.paint(0xf4f3ee, 0.62), green: T.paint(0x24473a, 0.6), greenDoor: T.wood(0x2c5a49, 0.16), red: T.paint(0x8c1f1a, 0.55), redWood: T.wood(0x8f1d18, 0.22), teal: T.wood(0x79b9bd, 0.40), post: T.paint(0x7d2019, 0.55), post4: T.wood(0xe6e2d6, 0.34), grey: T.wood(0x8b867d, 1), dark: T.wood(0x55504a, 1), board: T.wood(0xe9e8e1, 0.10), brown: T.wood(0x8a6038, 1), boardUp: T.wood(0xe6e4dc, 0.12), brownDark: T.wood(0x5f432c, 1), ply: T.wood(photo.on ? 0xa8916f : 0xc09a62, 1), weathered: T.wood(0x9a948b, 1), greenOld: T.wood(0x2b4a3a, 0.3), shed: T.lime(0xf4f2ee, 0.05), tank: T.paint(0x1f6a5c, 0.45), lilac: T.wood(0x9690d0, 0.18), lilacWall: T.lime(0xb9b2d8, 0.015), aqua: T.wood(0x6fc7bd, 0.2), yellow: T.paint(0xe6d24a, 0.6), conch: T.paint(0xb7a9d6, 0.4), pink: T.paint(0xe7b7a4, 0.4), tyre: T.paint(0x1c1c1d, 0.9), chrome: T.paint(0xb9bcbe, 2.3), seat: T.paint(0xcfc3a4, 0.6), cart: T.paint(0xf1f0ea, 0.3), cannon: T.paint(0x7e2f24, 0.75), pine: T.wood(0xb8995e, 1), sail: T.paint(0xc4201f, 0.5), glass: T.paint(0x141c22, 0.08), black: T.paint(0x17181a, 0.55), iron: T.paint(0x2a2b2d, 2.45), pot: T.paint(0x4d392d, 0.9), ruinPale: T.lime(0xcfc4b2, 0.32), sack: T.paint(0xa58d62, 1), boatWhite: T.paint(0xe9e6da, 0.55), boatTeal: T.paint(0x57a3ab, 0.6), boatRed: T.paint(0xa8362a, 0.55), rust: T.paint(0x7a3b22, 0.95), quay: T.quay(0xc9b796, 0.55), quayStone: T.quay(0xb9a684, 1), concrete: T.lime(0xb9b2a4, 0.05), tread: T.lime(0xd6d0c2, 0.03), rope: T.paint(0xb59a68, 1), salt: T.salt(0xf6f4f2) };
  T.i = { white: T.limeIn(0xeee9dd, 0.085), floor: T.limeIn(0xdccaae, 0.09), stone: T.limeIn(0xb9ad9a, 0.8), wood: T.woodIn(0x6f6456, 1), dark: T.woodIn(0x4a4038, 1), green: T.paintIn(0x24473a, 0.6), door: T.woodIn(0x2c5a49, 0.16), salt: T.saltIn(0xfff2e2), sack: T.paintIn(0xa58d62, 1), rope: T.paintIn(0xa08657, 1), iron: T.paintIn(0x2f2c2a, 2.6), wicker: T.woodIn(0x9a7a48, 1), black: T.paintIn(0x0d0d0e, 1) };
  // Salt throws back more light than anything else in the room
  T.i.salt.rgba = T.i.salt.rgba.map((v, i) => (i < 3 ? v * 1.5 : v)); T.all = c; return T;
}

const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();

/** A small flame or a bulb that is lit, and white glass or thin cloth with a light behind it. */
export const flame = () => { const m = new THREE.MeshStandardMaterial({ color: 0xffd8a0, emissive: 0xffb25c, emissiveIntensity: 2.6, roughness: 1 }); m.userData.noCast = true; return m; };
export const aglow = (color, k = 0.5) => { const m = new THREE.MeshStandardMaterial({ color, emissive: 0xffbe78, emissiveIntensity: k, roughness: 0.6, side: THREE.DoubleSide }); m.userData.noCast = true; return m; };
/** A Kit whose parts bring their own colour. */
export class TownKit extends Kit {
  constructor(physics, o = {}) { super(physics, { woodUv: 1, ...o }); }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (!mat.base) return super.add(mat, geo, x, y, z, rx, ry, rz); if (photo.on && mat.userData.grain && !geo.userData.wall) { const t = geo.attributes.uv, o = 1.32 * ((this.pieces = (this.pieces || 0) + 47) % 120); for (let i = 0; i < t.count; i++) t.setX(i, t.getX(i) + o); } /* every piece of wood from another place in the picture, see `wood` in surfaces.js */ geo.applyMatrix4(m4.compose(at.set(x, y, z), q4.setFromEuler(eu.set(rx, ry, rz)), one)); const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) c.set(mat.rgba, i * 4); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); if (!this.parts.has(mat.base)) this.parts.set(mat.base, []); this.parts.get(mat.base).push(g); return this;
  }
  /** A collider that sounds hard underfoot. */
  solid(...a) { const c = super.solid(...a); if (c) c.foot = 'hard'; return c; }
  /** A wall drawn from the front as an outline with holes, `t` thick, standing at x, z and turned by ry. */
  wall(mat, outline, holes, t, x, y, z, ry = 0) {
    const s = new THREE.Shape(outline.map((p) => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(...p)))); const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -t / 2); const uv = g.attributes.uv; if (mat.userData?.grain) { const P = g.attributes.position, N = g.attributes.normal, q = photo.on ? 1 : 0.5, o = photo.on ? 0.165 * (1200 + ((this.pieces = (this.pieces || 0) + 47) % 400)) : 0; g.userData.wall = true; /* boards stand upright, also at the ends */ for (let i = 0; i < uv.count; i++) { const front = Math.abs(N.getZ(i)) > 0.5, side = Math.abs(N.getX(i)) > 0.5; uv.setXY(i, (front ? P.getX(i) : P.getZ(i)) * q + o, (front || side ? P.getY(i) : P.getX(i)) * q); } } else for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5); return this.add(mat, g, x, y, z, 0, ry);
  }
}

export const rect = (x, y, w, h) => [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]];
/** Pointed window: straight sides, then two arcs that meet at the top. */
export const lancet = (x, y, w, h, n = 7) => { const r = w * 1.05, rise = Math.sqrt(r * r - (r - w / 2) ** 2), base = y + h - rise, p = [[x - w / 2, y], [x + w / 2, y]], a1 = Math.acos((r - w / 2) / r); for (let i = 0; i <= n; i++) { const a = (a1 * i) / n; p.push([x + w / 2 - r + Math.cos(a) * r, base + Math.sin(a) * r]); } for (let i = n - 1; i >= 0; i--) { const a = (a1 * i) / n; p.push([x - w / 2 + r - Math.cos(a) * r, base + Math.sin(a) * r]); } return p; };

/** Flat faces from corner points, with texture measured in metres: `up` is the way the pattern climbs. */
export function faces(list, uv = 0.5) {
  const P = [], N = [], U = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), s = new THREE.Vector3(), t = new THREE.Vector3(), v = new THREE.Vector3();
  for (const f of list) { const p = f.map((q) => (q.isVector3 ? q : new THREE.Vector3(...q))); n.crossVectors(a.subVectors(p[1], p[0]), b.subVectors(p[2], p[0])); if (n.lengthSq() < 1e-9 && p[3]) n.crossVectors(a.subVectors(p[2], p[0]), b.subVectors(p[3], p[0])); n.normalize(); s.set(0, 1, 0).cross(n); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize(); t.crossVectors(n, s);
    for (let i = 2; i < p.length; i++) for (const q of [p[0], p[i - 1], p[i]]) { P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); U.push(v.copy(q).dot(s) * uv, v.dot(t) * uv); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}

/**
 * Hipped roof over a rectangle: half width w along x, half depth d along z, eaves at y, rising by `rise` to a ridge along z that is `ridge` to each side of the middle (0 is a point).
 * `courses` lays it in steps, like the stone slate roofs of Bermuda. Walkable: strips follow the slopes.
 */
export function hipRoof(k, mat, { x = 0, z = 0, w, d, y, rise, ridge = 0, courses = 0, step = 0.035, thick = 0.12, under, walk = true, sheet = 0.5, tag, turn = false }) {
  if (turn) { const real = k; k = { physics: real.physics, add: (m, g, px, py, pz) => real.add(m, g.rotateY(Math.PI / 2), px, py, pz), solid: (sw, sd, px, pz, t, l, ry = 0, tg) => real.solid(sw, sd, x + (pz - z), z - (px - x), t, l, ry + Math.PI / 2, tg) }; }
  const ring = (t) => [w * (1 - t), lerp(d, ridge, t)], F = [], n = courses || 1; for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, [a, b] = ring(t0), [c, e] = ring(t1), y0 = y + rise * t0 + (courses ? step : 0), y1 = y + rise * t1, q = courses && i < n - 1 ? 0.03 : 0, C = c - 0, E = e - 0; F.push([[-a, y0, b], [a, y0, b], [C, y1, E], [-C, y1, E]], [[a, y0, -b], [-a, y0, -b], [-C, y1, -E], [C, y1, -E]], [[a, y0, b], [a, y0, -b], [C, y1, -E], [C, y1, E]], [[-a, y0, -b], [-a, y0, b], [-C, y1, E], [-C, y1, -E]]);
    if (courses && i) { const yb = y0 - step; F.push([[-a, yb, b], [a, yb, b], [a, y0, b], [-a, y0, b]], [[a, yb, -b], [-a, yb, -b], [-a, y0, -b], [a, y0, -b]], [[a, yb, b], [a, yb, -b], [a, y0, -b], [a, y0, b]], [[-a, yb, -b], [-a, yb, b], [-a, y0, b], [-a, y0, -b]]); } }
  k.add(mat, faces(F.map((f) => f.map((p) => new THREE.Vector3(...p)))), x, 0, z); if (thick) k.add(under || mat, boxGeo(w * 2, thick, d * 2, sheet), x, y - thick / 2 + (courses ? step : 0) - 0.004, z);
  if (walk) carpet(k, (px, pz) => { const u = Math.min((w - Math.abs(px - x)) / w, (d - Math.abs(pz - z)) / (d - ridge)); return u < -1e-6 ? null : y + rise * Math.min(1, Math.max(0, u)); }, x - w, x + w, z - d, z + d, { low: y - thick, tag });
  return k;
}
/** Makes any surface walkable: strips along z, cut wherever the slope changes. fn(x, z) is the height, or null where there is nothing. */
export function carpet(k, fn, x0, x1, z0, z1, { dw = 0.5, dz = 0.25, low, thick = 0.4, tag, foot } = {}) {
  if (!k.physics) return; const n = Math.max(1, Math.round((x1 - x0) / dw)), m = Math.max(1, Math.round((z1 - z0) / dz)), w = (x1 - x0) / n, l = (z1 - z0) / m;
  for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w; let from = null, a = 0, last = 0; const put = (j) => { if (from === null || j <= from) return; const c = k.solid(w, (j - from) * l, x, z0 + ((from + j) / 2) * l, [a, last], low ?? Math.min(a, last) - thick, 0, tag); if (foot) c.foot = foot; };
    for (let j = 0; j <= m; j++) { const h = fn(x, z0 + j * l); if (h === null) { put(j - 1); from = null; continue; } if (from === null) { from = j; a = last = h; continue; } if (j - from > 1 && Math.abs(h - last - (last - a) / (j - 1 - from)) > 0.012) { put(j - 1); from = j - 1; a = last; } last = h; } put(m); }
}

/** Louvred shutter, w by h, its middle bottom at x, y, z, facing ry. `open` swings it round its left (+1) or right (-1) edge. */
export function shutter(k, mat, w, h, x, y, z, ry = 0, { slats = Math.round(h / 0.085), tilt = 0.62, t = 0.035, back } = {}) {
  const c = Math.cos(ry), s = Math.sin(ry), put = (bw, bh, bd, lx, ly, lz, rx = 0) => k.add(mat, boxGeo(bw, bh, bd, 0.5).applyMatrix4(m4.makeRotationX(rx)), x + lx * c + lz * s, y + ly, z - lx * s + lz * c, 0, ry), f = 0.055;
  put(f, h, t, -w / 2 + f / 2, h / 2, 0); put(f, h, t, w / 2 - f / 2, h / 2, 0); for (const v of h > 1.1 ? [f / 2, h / 2, h - f / 2] : [f / 2, h - f / 2]) put(w - 2 * f, f, t, 0, v, 0); for (let i = 0; i < slats; i++) put(w - 2 * f, 0.075, 0.008, 0, f + ((h - 2 * f) * (i + 0.5)) / slats, 0, tilt); if (back) k.add(back, new THREE.PlaneGeometry(w - f, h - f), x - s * 0.02, y + h / 2, z - c * 0.02, 0, ry);
}
/** Sash window in a wall that faces ry: dark glass (or none, `glass: null`), white bars, a sill. cols by rows panes in each half. */
export function sash(k, T, w, h, x, y, z, ry = 0, { cols = 4, rows = 2, sill = true, glass = T.c.glass, trim = T.c.trim } = {}) {
  const c = Math.cos(ry), s = Math.sin(ry), put = (m, bw, bh, bd, lx, ly, lz) => k.add(m, boxGeo(bw, bh, bd, 0.5), x + lx * c + lz * s, y + ly, z - lx * s + lz * c, 0, ry), f = 0.05; if (glass) put(glass, w, h, 0.02, 0, h / 2, -0.05); for (const o of [-1, 1]) put(trim, f, h, 0.07, (o * (w - f)) / 2, h / 2, 0); for (const v of [f / 2, h - f / 2]) put(trim, w, f, 0.07, 0, v, 0);
  put(trim, w, 0.045, 0.05, 0, h / 2, -0.012); for (let i = 1; i < cols; i++) put(trim, 0.018, h, 0.022, -w / 2 + (w * i) / cols, h / 2, -0.028); for (let i = 1; i < rows * 2; i++) if (i !== rows) put(trim, w, 0.018, 0.022, 0, (h * i) / (rows * 2), -0.028); if (sill) put(trim, w + 0.16, 0.06, 0.16, 0, -0.03, 0.05);
}
/** One leaf of a boarded door, hinged at x, z. `swing` turns it outward from lying along ry. Solid. */
export function leaf(k, mat, w, h, x, y, z, ry, { t = 0.055, boards = Math.max(3, Math.round(w / 0.17)), battens = mat, side = 1, solid = true, iron } = {}) {
  const c = Math.cos(ry), s = Math.sin(ry), put = (m, bw, bh, bd, lx, ly, lz) => k.add(m, boxGeo(bw, bh, bd, 1, true), x + lx * c + lz * s, y + ly, z - lx * s + lz * c, 0, ry); for (let i = 0; i < boards; i++) put(mat, w / boards - 0.008, h - (i % 2) * 0.006, t * (0.9 + (i % 3) * 0.05), (side * w * (i + 0.5)) / boards, h / 2, 0);
  for (const v of [0.16, 0.5, 0.84]) put(battens, w * 0.94, 0.12, 0.03, (side * w) / 2, h * v, t * 0.6); if (iron) for (const v of [0.16, 0.84]) put(iron, w * 0.7, 0.045, 0.012, side * w * 0.36, h * v, t * 0.6 + 0.02); if (solid) k.solid(w, t + 0.03, x + ((side * w) / 2) * c, z - ((side * w) / 2) * s, y + h, y, ry);
}

/** Loose stones: rough boxes with their corners knocked off, n of them within a rectangle. Merged, no colliders. */
const STONES = [1, 2, 3, 4].map((seed) => { const g = new THREE.IcosahedronGeometry(0.5, 1), p = g.attributes.position, v = new THREE.Vector3(), R = rng(seed * 7), cut = Array.from({ length: 7 }, () => [new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), R.range(0.28, 0.44)]); cut.push([new THREE.Vector3(0, 1, 0), 0.3], [new THREE.Vector3(0, -1, 0), 0.3]); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cut) { const h = v.dot(n) - d; if (h > 0) v.addScaledVector(n, -h); } p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; });
export function rubble(k, mat, R, n, x, z, w, d, y, { min = 0.08, max = 0.34 } = {}) { for (let i = 0; i < n; i++) { const s = lerp(min, max, R() ** 1.4), g = STONES[(R() * 4) | 0].clone(); g.scale(s * R.range(1, 1.6), s * R.range(0.6, 1), s); const px = x + R.range(-w, w) / 2, pz = z + R.range(-d, d) / 2; k.add(mat, g, px, (typeof y === 'function' ? y(px, pz) : y) + s * 0.18, pz, R.range(-0.3, 0.3), R() * TAU, R.range(-0.3, 0.3)); } }

/** A broken wall from a to b (local x, z): its top comes and goes between lo and hi. Openings are [from, to, sill, lintel] in metres along it. Solid in pieces that follow the top. */
export function ruinWall(k, mat, a, b, { lo = 1.2, hi = 2.8, t = 0.45, seed = 1, open = [], piece = 0.42 } = {}) {
  const R = rng(seed), l = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.max(3, Math.round(l / piece)), H = [], ph = R() * 9; for (let i = 0; i <= n; i++) { const s = i / n; H.push(clamp(lerp(lo, hi, 0.5 + 0.38 * Math.sin(s * 5.1 + ph) + 0.2 * Math.sin(s * 13 + ph * 2) + R.range(-0.12, 0.12)), lo, hi)); }
  const rim = (d) => { const u = clamp(d / l) * n, i = Math.min(n - 1, u | 0); return lerp(H[i], H[i + 1], u - i); }, top = rim, least = (p, q) => Math.min(top(p), top(q), top((p + q) / 2)), spans = (s, e, cut) => { let r = [[s, e]]; for (const [p, q] of cut) r = r.flatMap(([a, b]) => (q <= a || p >= b ? [[a, b]] : [[a, p], [q, b]])); return r.filter(([a, b]) => b - a > 0.04); };
  // An opening under enough wall is a window or a door with a lintel. Where the wall above has fallen it is a gap
  const hole = open.filter(([p, q, , e]) => e < least(p, q) - 0.12), gap = open.filter((o) => !hole.includes(o)), put = (poly, hs = []) => k.wall(mat, poly, hs, t, a[0], 0, a[1], ry), box = ([p, y0], [q, y1]) => [[p, y0], [q, y0], [q, y1], [p, y1]];
  for (const [s, e] of spans(0, l, gap)) { const pts = [[s, -0.5], [e, -0.5]]; for (let i = n - 1; i >= 0; i--) { const x0 = Math.max(s, (l * i) / n), x1 = Math.min(e, (l * (i + 1)) / n); if (x1 - x0 > 0.01) pts.push([x1 - 0.003, rim(x1) - 0.03], [(x0 + x1) / 2 + 0.05, rim((x0 + x1) / 2) + ((i * 7) % 5) * 0.022], [x0 + 0.003, rim(x0)]); } put(pts, hole.filter((h) => h[0] > s && h[1] < e).map(([p, q, y0, y1]) => box([p, Math.max(y0, -0.3)], [q, y1]))); }
  for (const [p, q, y] of gap) if (y > 0.05) put(box([p, -0.5], [q, y]));
  if (k.physics) { const c = Math.cos(ry), sn = Math.sin(ry), solid = (s, e, y0, y1) => k.solid(e - s, t, a[0] + ((s + e) / 2) * c, a[1] - ((s + e) / 2) * sn, y1, y0, ry); for (let i = 0; i < n; i++) for (const [s, e] of spans((l * i) / n, (l * (i + 1)) / n, open)) solid(s, e, -0.6, rim((s + e) / 2)); for (const o of open) { const [p, q, y0, y1] = o; if (y0 > 0.05) solid(p, q, -0.6, y0); if (hole.includes(o)) solid(p, q, y1, least(p, q)); } }
  return top;
}
/** Post and rail between two points at height y: weathered deck railing. */
export function railing(k, mat, a, b, y, { h = 0.95, every = 0.14, post = 1.8, solid = true } = {}) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), p = (s) => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)], n = Math.max(1, Math.round(l / post)); for (let i = 0; i <= n; i++) { const [x, z] = p(i / n); k.box(mat, 0.09, h + 0.06, 0.09, x, y, z, { solid: false }); } for (const v of [0.1, h - 0.03]) k.beam(mat, [a[0], y + v, a[1]], [b[0], y + v, b[1]], v > 0.5 ? 0.09 : 0.05, 0.045); const m = Math.round(l / every); for (let i = 1; i < m; i++) { const [x, z] = p(i / m); k.box(mat, 0.032, h - 0.12, 0.032, x, y + 0.08, z, { solid: false }); }
  if (solid) k.solid(l, 0.08, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y + h + 0.02, y, -Math.atan2(b[1] - a[1], b[0] - a[0]), 'nocam');
}
export { boxGeo, mergeGeometries };
