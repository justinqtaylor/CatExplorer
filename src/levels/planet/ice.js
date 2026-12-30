import * as THREE from 'three';
import { pixels } from '../../photo/pixels.js';
import { clamp, rng } from '../../core/util.js';
import { R, apart, heightTo, noise3, onIce } from './ball.js';
import { COLD, V3, coldAt, pond, shoreOf } from './forms.js';
import { GLSL_SKY, lit } from './air.js';
import { url } from './skin.js';
import { shared } from '../../world/materials.js';

// The pond in the coldest place, frozen as clear as glass. One looks down through it to the bottom. What is in the ice lies at its real depth: long cracks that go down like sheets of paper, and bubbles one above the other, which stopped there while it froze.
// The ground under it is real ground (`frozen` in forms.js), and the ice is what carries whoever walks there (`carry` in ball.js).

export const D = new THREE.Vector3(...COLD.d);
const V = THREE.Vector3, A = new V(...COLD.ahead), L = new V(...COLD.left), TILE = 9;
/** A place on the pond: meters ahead of its middle and to the left, `y` over the ice. */
export const onPond = (u, v, y, out) => out.copy(D).addScaledVector(A, u / R).addScaledVector(L, v / R).normalize().multiplyScalar(R + COLD.y + y);

function sheet() {
  const J = 72, I = 15, p = [], n = [], ix = [], c = new V(); for (let i = 0; i <= I; i++) for (let j = 0; j < J; j++) { const w = (j / J) * Math.PI * 2, m = (shoreOf(w) + 2.2) * (i / I) ** 0.85; onPond(Math.cos(w) * m, Math.sin(w) * m, 0, c); p.push(c.x, c.y, c.z); c.normalize(); n.push(c.x, c.y, c.z); }
  for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { const a = i * J + j, b = i * J + ((j + 1) % J); ix.push(a, a + J, b, b, a + J, b + J); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g;
}
const material = (photo, uniforms) => lit(new THREE.MeshStandardMaterial({ roughness: 0.08, transparent: true, depthWrite: false }), photo ? 'ice' : 'icePlain', { ice: true, uniforms,
  head: `${GLSL_SKY} uniform sampler2D uIce; uniform vec4 uPing[6]; vec3 see, flat0; float mu, dust, alpha, rings = 0.;`,
  color: `flat0 = normalize(vB); see = uEye - vB; float eyeD = length(see); see /= eyeD; mu = max(dot(see, flat0), .02); vec2 q = pondUV(flat0), sl = -vec2(dot(see, ${V3(COLD.ahead)}), dot(see, ${V3(COLD.left)}))/(1.31*sqrt(1. - (1. - mu*mu)/1.716)), t = q/${TILE.toFixed(1)}; float s = shoreAt(q), white = 0.;
    /* sl: how far a look moves sideways with every meter it goes down. A crack is seen at many depths at once, and so it becomes a sheet */
    float grain = texture2D(uNoise, q*2.3).g*.7 + texture2D(uNoise, q.yx*6.7).b*.5; for (int i = 0; i < ${photo ? 9 : 4}; i++) { float z = (float(i) + (i > 0 ? fract(grain*5.) : 0.))/${photo ? '9.' : '4.'}; white = max(white, texture2D(uIce, t + sl*z*.34/${TILE.toFixed(1)}, z*${photo ? '1.9' : '2.6'}).r*(1. + z*${photo ? '.9' : '1.3'})*(1. - z)*(1. - z*.45)); } vec3 top = texture2D(uIce, t).rgb; white = max(white*.80, top.g*.30); ${photo ? `white = max(white, texture2D(uIce, t*1.7 + .31 + sl*.05/${TILE.toFixed(1)}).g*.16);` : ''}
    for (int i = 0; i < ${photo ? 5 : 2}; i++) { float k = float(i); vec2 at = t + sl*(.05 + k*${photo ? '.075' : '.17'} + .03*sin(k*4. + t.x*9.))/${TILE.toFixed(1)}; float b = texture2D(uIce, at).b, e = .16 + .62*texture2D(uNoise, at*7. + k*.37).r*texture2D(uNoise, at*5. - k*.21).g*2., d = smoothstep(e, e + .07, b); white = max(white, d*(.55 + .30*smoothstep(e + .30, e + .05, b))*(1. - k*.16)); }
    /* frost that the wind has swept together, and a white edge where the ice is thin */
    float n1 = texture2D(uNoise, q*.021 + .3).r, n2 = texture2D(uNoise, q*.13).g, n3 = texture2D(uNoise, q*.9).b, n4 = mix(texture2D(uNoise, q*4.7).g, .5, smoothstep(5., 16., eyeD)); for (int i = 0; i < 6; i++) { float age = uTime - uPing[i].z, fast = floor(uPing[i].w)*.1, far = fast*age; if (age < 0. || age > 3.2) continue; float e = (length(q - uPing[i].xy) - far)/(.10 + .035*far); rings += exp(-e*e)*fract(uPing[i].w)*exp(-age*1.5)*(.25 + 2.2*white); }
    dust = smoothstep(.50, .74, n1*.52 + n2*.30 + n3*.12 + (n4 - .5)*.10 +  smoothstep(-3.2, .4, s)*.34 - .03)*(.80 + .30*(n4 - .5)); dust = clamp(dust*1.04, 0., 1.); alpha = max(max(white*.86, dust*.93), .13); diffuseColor = vec4(mix(mix(vec3(.010,.040,.052), vec3(.66,.78,.86), min(1., white*1.4)), vec3(.60,.70,.80)*(.8 + .4*n4), dust), alpha);`,
  bump: '{ vec2 q = pondUV(flat0), a = texture2D(uSlope, q*.045).rg - .5, b = texture2D(uSlope, q*.4).rg - .5; vec2 g = a*.030 + b*(.010 + dust*.16); normal = leanN(' + V3(COLD.ahead) + '*g.x + ' + V3(COLD.left) + '*g.y); }', rough: 'roughnessFactor = mix(.07, .9, dust);',
  after: `{ vec3 n = normalize(transpose(vTV)*normal), r = reflect(-see, n); r = normalize(r + flat0*max(0., .015 - dot(r, flat0))); float f = (.021 + .979*pow(1. - max(dot(n, see), 0.), 5.))*(1. - dust*.85), a = 1. - (1. - alpha)*(1. - f); gl_FragColor = vec4((gl_FragColor.rgb*alpha*(1. - f) + vec3(.30,.62,.66)*rings*.30 + min(skyFrom(vB + flat0*.02, r), vec3(6.))*f)/a, a); }\n` });

/** Broken ice: layers along the edges, white where it has split, and light that gets lost inside and comes out green. Its broken sides have hard edges */
const floeMaterial = () => lit(new THREE.MeshStandardMaterial({ roughness: 0.3 }), 'floe', { uniforms: { uIce }, head: `${GLSL_SKY} uniform sampler2D uIce; vec3 through; float rimeN;`,
  color: `{ vec3 n = normalize(vNO); float flat_ = smoothstep(.55, .85, abs(n.y)), y = vP.y*24. + texture2D(uNoise, vP.xz*.35 + vS*7.).r*2.5, layer = texture2D(uNoise, vec2(y*.13, vS*9.)).g; vec4 w = tri(vP*.9 + vS*5., sides3(n)); vec3 look = normalize(vViewPosition)*vTV; vec2 u = vP.xz*.16 + vS*3., in_ = -look.xz/max(abs(look.y), .35)*.16; float split = 0.; /* one looks into it as into the pond */ for (int i = 0; i < 6; i++) { float z = (float(i) + w.b)/6.; split = max(split, texture2D(uIce, u + in_*z*.26, z*1.6).r*(1. - z)*1.2); vec2 at = u*1.0 + in_*z*.24; split = max(split, smoothstep(.45, .6, texture2D(uIce, at).b)*(1. - z)*.8); } split = max(split, texture2D(uIce, u*1.9 + .4).g*.35); vec4 w2 = tri(vP*4.3 + vS*3., sides3(n)); frostK = .06 + .90*smoothstep(.34, .74, w.r*.50 + w.g*.26 + w2.g*.30 + n.y*.0);
    vec3 c = mix(mix(vec3(.045,.090,.115), vec3(.170,.265,.310), layer), mix(vec3(.016,.036,.050), vec3(.040,.080,.102), w.g), flat_); c = mix(c, vec3(.46,.58,.66), split*.7*flat_ + smoothstep(.60, .78, w.b)*.40); diffuseColor.rgb = c; through = mix(vec3(.09,.22,.27), vec3(.02,.06,.08), flat_); }`,
  bump: '{ vec3 f = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); f *= sign(dot(f, normal)); normal = normalize(mix(normal, f, .75)); }', rough: 'roughnessFactor = mix(.16, .85, frostN);', thin: 'through',
  after: '{ vec3 v = normalize(uEye - vB), n = normalize(transpose(mat3(viewMatrix)*mat3(transpose(uToBall)))*normal); vec3 r = reflect(-v, n); float f = (.03 + .97*pow(1. - max(dot(n, v), 0.), 5.))*(1. - frostN*.9); gl_FragColor.rgb += min(skyFrom(vB, normalize(r + normalize(vB)*max(0., .02 - dot(r, normalize(vB))))), vec3(3.))*f; }\n' });
const uIce = { value: null }, uPing = { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }; let pings = 0;
/** A ring of light that runs through the ice from a place on the pond: how bright, and how many meters in a second. */
export const ping = (u, v, bright, fast) => uPing.value[pings++ % 6].set(u, v, shared.uTime.value, bright + Math.floor(fast * 10));

/** What the pond has pushed up onto its far shore, some loose pieces on the ice, and feathers of frost. */
export function layIce(T, G, feather) {
  const r = rng(91), mat = floeMaterial(), c = new V(), up = new V(), in_ = new V(), side = new V(), n = new V(), z = new V(), M = new THREE.Matrix4(), WIDE = [1.35, 1.0, 0.62, 1.7]; for (const v of [0, 1, 2, 3]) { const L = G[`floe${v}_wood`].levels; T.kind('floe' + v, [{ near: L[0], far: L[1], mat }], { reach: 12, fine: 3, foot: 'ice' }); } for (const v of [0, 1, 2]) { const L = G[`feather${v}_leaf`].levels; T.kind('feather' + v, [{ near: L[0], far: L[1], mat: feather, solid: false, cast: false }], { reach: 9 }); }
  /** `w`: where on the shore, `out`: how far outside of it, `lean`: 0 lies flat, `turn`: how far it looks past the middle of the pond */
  const piece = (v, w, out, lean, turn, s) => { const m = shoreOf(w) + out; onPond(Math.cos(w) * m, Math.sin(w) * m, 0, c); up.copy(c).normalize(); in_.copy(D).addScaledVector(up, -D.dot(up)).normalize().applyAxisAngle(up, turn); n.copy(up).multiplyScalar(Math.cos(lean)).addScaledVector(in_, Math.sin(lean)); z.copy(in_).multiplyScalar(Math.cos(lean)).addScaledVector(up, -Math.sin(lean)); side.crossVectors(n, z); const t = T.put('floe' + v, up, { s }); t.grip = 0.3; t.move(c.clone().addScaledVector(up, Math.sin(lean) * WIDE[v] * s * 0.72 + (lean < 0.1 ? 0.10 * s : 0)), new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(side, n, z)).multiply(new THREE.Quaternion().setFromAxisAngle(n.set(0, 1, 0), r() * 6.283))); };
  for (let i = 0; i < 11; i++) piece([0, 3, 1][i % 3], -2.45 + i * 0.165 + (r() - 0.5) * 0.07, 0.2 + r() * 0.8, 0.30 + r() * 0.42, (r() - 0.5) * 0.9, 0.85 + r() * 0.5); for (let i = 0; i < 13; i++) piece([1, 2, 2][i % 3], -2.5 + i * 0.145 + r() * 0.08, -0.5 + r() * 2.4, 0.75 + r() * 0.65, (r() - 0.5) * 2.2, 0.55 + r() * 0.6); for (const [w, out, v, s] of [[-2.1, -2.6, 1, 0.9], [-1.5, -3.4, 2, 1.1], [-1.05, -2.2, 0, 0.7], [-0.6, -1.6, 2, 0.8], [-2.7, -1.5, 2, 0.9]]) piece(v, w, out, 0.03, r() * 6, s);
  const o = {}; for (let i = 0, k = 0; k < 230 && i < 9000; i++) { const w = r() * 6.283, m = 34 * Math.sqrt(r()); onPond(Math.cos(w) * m, Math.sin(w) * m, 0, c).normalize(); const h = heightTo(c.x, c.y, c.z), s = pond(c.x, c.y, c.z, o).s, on = h < COLD.y; if (s < -5 || noise3(c.x * 34, c.y * 34 + 6, c.z * 34) < (on ? 0.02 : 0.20) || coldAt(c.x, c.y, c.z) < 0.6) continue; T.put('feather' + (on ? [0, 2][k % 2] : k % 3), c.clone(), { yaw: r() * 6.283, s: 0.7 + r() ** 2 * (on ? 0.9 : 1.6), up: on ? COLD.y - h : -0.01 }); k++; }
}

export class Ice {
  constructor(level) {
    this.level = level; const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; uIce.value = t; this.u = { uIce, uPing }; this.last = null; this.cool = 0; this.m = new THREE.Mesh(sheet(), material(level.photo, this.u)); this.m.receiveShadow = true; this.m.renderOrder = 3; this.m.matrixAutoUpdate = false; this.group = new THREE.Group(); this.group.add(this.m); level.globe.add(this.group); this.ready = this.#fetch(t);
  }
  /** Its picture comes later: the pond is on the other side of the world. */
  async #fetch(old) { const S = this.level.photo ? 1024 : 512, { d } = await pixels(url('ice.avif'), { w: S, h: S, straight: true }), t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; this.u.uIce.value = t; old.dispose(); }
  /** Ice as thick as this sings when somebody jumps on it: the sound runs through it for a long way, the high part of it faster than the low one, and comes back from the shore. Says 'sings' when it does. */
  update(dt, p) {
    const T = this.level.top, near = apart(T, D); this.group.visible = near < 125 && !this.level.cavern.in; const hit = p.lastLanding, was = this.last; this.last = hit; this.cool -= dt; if (near > 30 || !hit || hit === was || hit.v < 4.6 || !onIce(T) || p.surface || p.host || this.cool > 0) return null;
    this.cool = 0.35; const k = clamp(hit.v / 9, 0.45, 1), k1 = R / T.dot(D), S = this.level.game.audio, at = (this.at ||= new V()).copy(p.pos); ping(T.dot(A) * k1, T.dot(L) * k1, 0.75 * k, 21); S.from(at, () => { S.tone({ f: 150, f1: 70, t: 0.16, g: 0.16 * k, a: 0.002 }); const f = 1900 + Math.random() * 900; for (const [t, g, m] of [[0.02, 1, 1], [0.30, 0.42, 0.93], [0.62, 0.20, 0.86], [1.05, 0.09, 0.8]]) { S.tone({ f: f * m, f1: 210 * m, t: 0.42, g: 0.085 * g * k, a: 0.002, delay: t, wet: 1 }); S.tone({ f: f * 0.51 * m, f1: 120, t: 0.60, g: 0.06 * g * k, a: 0.004, delay: t + 0.03, wet: 1 }); } }); return 'sings';
  }
}
