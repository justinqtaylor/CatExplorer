import * as THREE from 'three';
import { lerp, smooth } from '../../core/util.js';
import { R, SIDES, heightTo } from './ball.js';
import { coverAt } from './cover.js';
import { lit } from './air.js';
import { GLSL_HOURS, hour, regions } from './hours.js';
import { dunesAt } from './forms.js';
import { GLSL_BLOOM, GLSL_SAND, GLSL_TINT } from './ground.js';
import { GLSL_LAND, land } from './stone.js';
import { sparse } from './things.js';

// The low plants, tens of thousands of them, only round about the eye. The graphics card finds a place for each one by itself: it knows the height of the ground and what grows where (cover.js), so nothing has to be prepared, and the same plant stands at the same place whenever one comes back.
// The ball is divided into patches of 8 by 8 meters, and close by into quarters of those. A patch is drawn with as many plants as its distance deserves, and the last ones in the list go first. A few steps away the same plants stand there with a third of the triangles, and farther off with a tenth and then a twentieth, which one cannot tell from near ones at that distance.

const V = THREE.Vector3, C = 8, M = 384 / C, eyeN = new V(), dir = new V(), TOP = 128, /* closer than this in quarters */ SPLIT = 15, /* and from here on every second leaf, and that one wider */ FEW = 19;
/** What grows there. `n`: how many for each patch, `reach`: how far away the last ones stand, `where`: noon, morning, first light, evening, night. `on`: 0 moss and grass, where it is soft; 1 flowers, where there are many; 2 on bare ground; 3 low flowers, close together, where there are many; 4 where it is soft, but only low down by the water. `size`: from, to. `up`: how much their light is that of the ground. `clump`: how much they keep together. `near`: how close a patch must be for the full shape. */
const KINDS = {
  moss: { n: 680, near: 0.6, reach: 18, where: [0.06, 0.95, 0.75, 0.5, 1], on: 0, size: [0.7, 1.5], up: 0.75, clump: 0.2 },
  grass: { n: 430, near: 0.8, reach: 29, where: [0.16, 0.95, 0.45, 0.65, 0.60], on: 0, size: [0.7, 1.6], up: 0.7, clump: 0.6 },
  carpet: { n: 820, near: 0.6, reach: 17, where: [0.30, 1, 0.8, 0.7, 0.8], on: 3, size: [0.75, 1.5], up: 0.6, clump: 0.15 },
  star: { n: 190, near: 1.6, reach: 23, where: [0.3, 0.9, 0.5, 0.55, 0.8], on: 1, size: [0.7, 1.35], up: 0.45, clump: 0.6 },
  cup: { n: 130, near: 2.2, reach: 33, where: [0.55, 1, 0.55, 0.35, 0], on: 1, size: [0.8, 1.5], up: 0.4, clump: 0.75 },
  bell: { n: 62, near: 2, reach: 40, where: [0.12, 0.7, 0.45, 0.3, 0.75], on: 1, size: [0.8, 1.7], up: 0.35, clump: 0.95 },
  cotton: { n: 60, near: 2, reach: 40, where: [0, 0.4, 0.1, 0.9, 0.3], on: 0, size: [0.8, 1.6], up: 0.35, clump: 1 },
  plume: { n: 68, near: 1.5, reach: 42, where: [0.25, 0, 1, 0.5, 0], on: 0, size: [0.7, 1.5], up: 0.35, clump: 0.95 },
  rosette: { n: 60, near: 2, reach: 28, where: [0.9, 0, 1, 0.3, 0], on: 2, size: [0.5, 1.7], up: 0.2, clump: 0.7 },
  fern: { n: 17, near: 5, reach: 40, where: [0, 0.35, 0, 0, 1], on: 0, size: [0.6, 1.35], up: 0.3, clump: 0.9 },
  straw: { n: 190, near: 1, reach: 44, where: [1, 0, 0, 0, 0], on: 0, size: [0.7, 1.45], up: 0.5, clump: 0.5 },
  thorn: { n: 70, near: 1.4, reach: 34, where: [1, 0, 0, 0, 0], on: 2, size: [0.6, 2.1], up: 0.25, clump: 0.65 },
  whisk: { n: 120, near: 1.1, reach: 34, where: [0, 1, 0, 0, 0], on: 4, size: [0.6, 1.5], up: 0.4, clump: 0.7 },
  pebble: { n: 260, near: 0.8, reach: 22, where: [1, 0.5, 0.8, 0.8, 0.7], on: 2, size: [0.012, 0.085], up: 0, clump: 0.8 },
};
/** Everything that is decided for a plant as a whole, before any of its corners is placed. One program for all kinds: what makes them different comes in as numbers (see `sizes`) */
const PLANT = /* glsl */`
  int sideP = int(spot.x), per = int(spot.w); float most = fract(spot.x)*1.02; int num = gl_InstanceID - (gl_InstanceID/per)*per, qu = int(fract(spot.z)*8.); /* every fourth plant of a patch stands in the same quarter of it; 0: all four are drawn */ if (qu > 0) num = num*4 + qu - 1; uint sd = uint(spot.y)*7919u + uint(spot.z)*104729u + uint(sideP)*1299709u + uint(num)*15485863u + uint(uKind*7 + 1); vec4 rd = rand4(sd), re = rand4(sd + 77777u);
  vec2 g2 = (floor(spot.yz) + (vec2(num & 1, (num >> 1) & 1) + rd.xy)*.5)*${C.toFixed(1)}; vec4 cv = coverOf(sideP, g2); vec3 dn = outOf(sideP, g2); vec3 an = abs(dn); vec2 uvN = an.x >= an.y && an.x >= an.z ? atan(dn.yz/dn.x) : an.y >= an.z ? atan(dn.zx/dn.y) : atan(dn.xy/dn.z); uvN *= RAD; vec4 a1 = textureLod(uNoise, uvN*.0052, 0.), a2 = textureLod(uNoise, uvN*.031, 0.), a3 = textureLod(uNoise, uvN*.17 + float(uKind)*.37, 0.);
  vec4 r = regionAt(hourAt(dn) + (a1.r - .5)*22. + (a2.g - .5)*9.); float night = 1. - r.x - r.y - r.z - r.w, want = dot(r, uWhere) + night*uForm.x; float cl = smoothstep(.34, .66, a3.g*.72 + textureLod(uNoise, uvN*.047 + float(uKind)*.61, 0.).b*.36); int on = int(uForm.z); want *= mix(1., cl*1.35, uForm.y)*(on == 0 || on == 4 ? smoothstep(.30, .85, cv.x) : on == 1 ? smoothstep(.12, .7, cv.y)*1.15 + .05*smoothstep(.5, .9, cv.x) : on == 2 ? 1. - smoothstep(.35, .8, cv.x) : smoothstep(.25, .75, cv.y)); if (on == 2) want *= 1. - r.x*sandAt(dn, a1.g, a2.r)*.985;
  vec3 pB = vec3(0.), nB = dn; float sizeP = 0.; if (rd.z*most < want) { vec3 slope; float gh = heightIn(sideP, g2, slope); nB = normalize(dn - slope); float d = distance(dn*(RAD + gh), uEye), rank = float(num)/(uSizes.w*most), reach = uSizes.z*uReach, thick = mix(1., .10, smoothstep(reach*.12, reach*.75, d)); sizeP = mix(uSizes.x, uSizes.y, re.x*re.x)*smoothstep(0., .16, thick*smoothstep(reach, reach*.72, d) - rank*.86)*(on == 2 ? smoothstep(-.05, .1, gh) : on == 4 ? smoothstep(.10, .30, gh)*smoothstep(2.3, 1.1, gh) : smoothstep(.30, .62, gh))*smoothstep(.72, .86, dot(nB, dn))*mix(.25, 1., smoothstep(.35, 1.1, length(cross(uEye, dn)))); pB = dn*(RAD + gh - .006); for (int i = 0; i < uBare; i++) if (distance(pB, uFlat[i].xyz) < uFlat[i].w) sizeP = 0.; /* not through a flat stone */ }
  float yaw = rd.w*6.2832; vec3 tx = normalize(cross(vec3(.31,.2,.93), nB)), tz = cross(tx, nB); mat3 rot = mat3(tx*cos(yaw) + tz*sin(yaw), normalize(mix(nB, dn, .5)), tz*cos(yaw) - tx*sin(yaw)); vCov = cv; vR = r; vPick = vec3(a2.a, re.yz);`;
const FIND = /* glsl */`
attribute vec4 spot, tone; varying vec4 vTone, vCov, vR; varying vec3 vPick; varying vec2 vU; uniform sampler2D uNoise; uniform vec3 uEye, uCatB, uCatW; uniform float uTime, uReach; uniform int uKind; uniform vec4 uWhere, uForm, uSizes, uFlat[FLAT]; uniform int uBare; ${GLSL_LAND}
uvec4 pcg(uvec4 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.w; v.y += v.z*v.x; v.z += v.x*v.y; v.w += v.y*v.z; v ^= v >> 16u; v.x += v.y*v.w; v.y += v.z*v.x; v.z += v.x*v.y; v.w += v.y*v.z; return v; }
vec4 rand4(uint s){ return vec4(pcg(uvec4(s, s*3u + 1u, s ^ 0x9e3779b9u, s*7u + 5u)) >> 8u)/16777216.; }
vec3 outOf(int s, vec2 g){ vec2 t = tan((g/384.*2. - 1.)*.78539816); return normalize(s == 0 ? vec3(1., t.x, t.y) : s == 1 ? vec3(-1., t.y, t.x) : s == 2 ? vec3(t.y, 1., t.x) : s == 3 ? vec3(t.x, -1., t.y) : s == 4 ? vec3(t.x, t.y, 1.) : vec3(t.y, t.x, -1.)); }
vec3 alongU(int s){ return s == 0 ? vec3(0.,1.,0.) : s == 1 ? vec3(0.,0.,1.) : s == 2 ? vec3(0.,0.,1.) : s == 3 ? vec3(1.,0.,0.) : s == 4 ? vec3(1.,0.,0.) : vec3(0.,1.,0.); }
vec3 alongV(int s){ return s == 0 ? vec3(0.,0.,1.) : s == 1 ? vec3(0.,1.,0.) : s == 2 ? vec3(1.,0.,0.) : s == 3 ? vec3(0.,0.,1.) : s == 4 ? vec3(0.,1.,0.) : vec3(1.,0.,0.); }
/* the height, and which way the ground leans there, from the same three corners */
float heightIn(int s, vec2 g, out vec3 slope){ ivec2 i = ivec2(clamp(floor(g), 0., 383.)); vec2 p = g - vec2(i), q; float h; float b = highOf(s, i + ivec2(1,0)), c = highOf(s, i + ivec2(0,1)); if (p.x + p.y <= 1.) { float a = highOf(s, i); q = vec2(b - a, c - a); h = a + dot(q, p); } else { float e = highOf(s, i + 1); q = vec2(e - c, e - b); h = e - dot(q, 1. - p); } slope = (alongU(s)*q.x + alongV(s)*q.y)/1.02; return h; }`;

/** The colors: from the ground they grow on to the light tips, and the petals in the color of their patch. tone.y is 0 to 1 for the green part, 1 to 2 for petals, 3 for the middle of a flower. */
const COLOR = {
  moss: 'c = mix(mossT(r, vPick.y)*.95, mossT(r, vPick.y)*1.6 + vec3(.025,.035,.008), g);', grass: 'c = mix(mossT(r, vPick.y)*1.05, mix(lowT(r, vPick.z)*1.25, mix(vec3(.46,.37,.20), vec3(.10,.17,.115), night), .45 + .3*vPick.y), g);',
  fern: 'c = mix(vec3(.030,.080,.050), vec3(.105,.190,.090), g*.7 + vPick.y*.3)*(1. + r.y);', plume: 'c = g < 1. ? mix(lowT(r, .5)*.8, lowT(r, 1.), g) : mix(vec3(.50,.41,.27)*r.x + vec3(.62,.30,.28)*r.z + vec3(.56,.42,.35)*(1. - r.x - r.z), vec3(.70,.58,.48), g - 1.);',
  cotton: 'c = g < 1. ? mix(vec3(.13,.13,.05), vec3(.30,.22,.10), g) : mix(vec3(.62,.58,.50), vec3(.88,.86,.80), g - 1.);', rosette: 'c = mix(mix(vec3(.24,.30,.22), vec3(.44,.42,.30), vPick.y)*(1. - r.z) + mix(vec3(.30,.060,.050), vec3(.42,.20,.10), vPick.y)*r.z, vec3(.52,.16,.10), vU.y*vU.y*.7)*(.65 + .5*g);',
  straw: 'c = g < 1. ? mix(mix(vec3(.17,.12,.045), vec3(.24,.17,.07), vPick.y), mix(vec3(.50,.36,.13), vec3(.64,.50,.24), vPick.y), g) : mix(vec3(.50,.34,.15), vec3(.74,.58,.33), g - 1.);',
  thorn: 'c = g < 1. ? mix(mix(vec3(.13,.16,.08), vec3(.20,.21,.12), vPick.y), mix(vec3(.46,.43,.28), vec3(.56,.44,.27), vPick.z), g*g) : mix(vec3(.62,.16,.22), vec3(.84,.42,.40), g - 1.);',
  whisk: 'c = mix(vec3(.050,.105,.030), mix(vec3(.17,.30,.07), vec3(.27,.33,.09), vPick.y), g);',
  pebble: 'c = mix(looseT(r, vPick.y), rockT(r, vPick.z), .5)*(.75 + .5*vPick.z); { vec4 q = tri(vP*1.6 + vPick.yzx*7., vec3(.3,.5,.2)); c *= .75 + .5*q.g; }',
};
const GREEN = 'g < 1. ? mix(mix(mossT(r, vPick.y), vec3(.10,.15,.05), .35), mix(mossT(r, 1.), vec3(.20,.24,.10), .4), g)';
for (const n of ['carpet', 'cup', 'star', 'bell']) COLOR[n] = `c = ${GREEN} : g > 2.5 ? vec3(.62,.44,.08) : petal(r, vPick.x)*mix(.72, 1.1, g - 1.); if (g > 1. && g < 2.5) c = mix(c, c*vec3(.96,.9,1.06), vPick.y);`;

/** Up to so many round places can be kept free of plants, see `clear` */
const FLAT = 12;
/** A drawing for every size of crowd: this part of all the plants a patch can have */
const CROWD = [1, 0.7, 0.5, 0.35, 0.25, 0.17, 0.12, 0.08, 0.05, 0.03];

const NAMES = Object.keys(KINDS), ALL = NAMES.map((n, i) => `if (uKind == ${i}) { ${COLOR[n]} }`).join(' else ');

/** One for all kinds of plants; `uKind` says which one it is. */
export const plantMaterial = (uniforms) => lit(new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), 'low', { uniforms, vertHead: `#define RAD ${R.toFixed(1)}\n#define FLAT ${FLAT}\n${FIND}\nuniform vec3 uSunB; ${GLSL_HOURS}\n${GLSL_SAND}`, norm: `${PLANT} { vec3 o = rot*objectNormal; objectNormal = normalize(mix(dot(o, dn) < 0. ? -o : o, dn, uForm.w)); }`,
  vert: `vTone = tone; vU = uv; vLit = cv.zw; { vec3 q = position*sizeP; { /* and nothing stands between her back and whoever looks at her: there it stays low */ vec3 to = uEye - uCatB, root = pB - uCatB; to -= dn*dot(to, dn); root -= dn*dot(root, dn); float l = length(to), t = dot(root, to)/max(l, .01); q.y *= mix(mix(.22, 1., smoothstep(.14, .34, length(root - to/max(l, .01)*t))), 1., max(smoothstep(.25, .0, t), smoothstep(l*.8, l, t))); } float w = uTime*1.4 + dot(pB, vec3(.31,.27,.35)); q.xz += vec2(sin(w) + .5*sin(w*2.3), cos(w*.8))*tone.w*q.y*.075; vec3 b = pB + rot*q, away = b - uCatB; /* whatever stands where she is bends away from her whole body, stem and all, and lies lower for it */ vec3 root = pB - uCatB; float up = dot(root, dn); if (abs(up) < .30) { root -= dn*up; away -= dn*dot(away, dn); float s = clamp(dot(root, uCatW), -.20, .20); vec3 o = root - uCatW*s, w2 = away - uCatW*clamp(dot(away, uCatW), -.20, .20); float near = min(length(o), length(w2)); if (near < .33) { float k = (.33 - near)*smoothstep(0., .07, q.y), l = max(q.y, .02); b += normalize(o + 1e-4)*k - dn*(l - sqrt(max(l*l - k*k, l*l*.09))); } } transformed = b; }`,
  head: `uniform int uKind; varying vec4 vTone, vCov, vR; varying vec3 vPick; varying vec2 vU; vec3 through;\n${GLSL_TINT}\n${GLSL_BLOOM}`, color: `{ vec4 r = vR; float night = 1. - r.x - r.y - r.z - r.w, g = vTone.y*4. - 1.; vec3 c; ${ALL} diffuseColor.rgb = max(c*mix(.60, 1., vTone.x), vec3(.003)); through = uKind == ${NAMES.indexOf('pebble')} ? vec3(0.) : c*vec3(.80,.85,.55)*mix(.6, 1., vTone.x); }`, thin: 'through',
  bump: '{ /* the back of a blade looks up as well, or half of the grass would be black */ vec3 U = normalize(vUpV); float k = dot(normal, U); if (k < 0.) normal -= 2.*k*U; }' });

export class Meadow {
  constructor(level, shapes, fine) {
    this.level = level; this.group = new THREE.Group(); this.fine = fine; this.reach = { value: 1 }; this.cat = { value: new V() }; this.way = { value: new V(0, 0, 1) }; this.flat = { value: Array.from({ length: FLAT }, () => new THREE.Vector4()) }; this.bare = { value: 0 }; this.kinds = []; const P = (this.mids = new Float32Array(6 * M * M * 3)), Q = (this.quarters = new Float32Array(6 * M * M * 12)), names = NAMES, most = (this.most = new Float32Array(6 * M * M * names.length)), o = {}; let k = 0;
    // How much of each kind there can be at most on a patch, so that the graphics card is not asked for plants that do not grow there
    for (const [n, u, v] of SIDES) for (let i = 0; i < M; i++) for (let j = 0; j < M; j++, k++) {
      const put = (x, y) => { const a = Math.tan((((i + x) / M) * 2 - 1) * Math.PI / 4), b = Math.tan((((j + y) / M) * 2 - 1) * Math.PI / 4); return eyeN.set(n[0] + u[0] * a + v[0] * b, n[1] + u[1] * a + v[1] * b, n[2] + u[2] * a + v[2] * b).normalize(); }; let soft = 0, bare = 1, many = 0, dry = -9, low = 99; for (let x = 0; x <= C; x += 2) for (let y = 0; y <= C; y += 2) { const p = put(x / C, y / C), q = coverAt(p.x, p.y, p.z, 0), f = coverAt(p.x, p.y, p.z, 1), h = heightTo(p.x, p.y, p.z); if (h > dry) dry = h; if (h < low) low = h; if (h < 0.25) continue; if (q > soft) soft = q; if (q < bare) bare = q; if (f > many) many = f; }
      for (let u = 0; u < 4; u++) put(0.25 + 0.5 * (u & 1), 0.25 + 0.5 * (u >> 1)).toArray(Q, k * 12 + u * 3); put(0.5, 0.5).toArray(P, k * 3); const h0 = hour(eyeN), sand = dunesAt(eyeN.x, eyeN.y, eyeN.z); names.forEach((name, z) => { const K = KINDS[name]; let w = 0; for (const e of [-17, -8, 0, 8, 17]) { regions(h0 + e, o); w = Math.max(w, K.where[0] * o.noon + K.where[1] * o.morning + K.where[2] * o.dawn + K.where[3] * o.evening + K.where[4] * o.night); } const s = smooth; w *= (K.clump ? 1 + 0.35 * K.clump : 1) * [s(0.30, 0.85, soft), s(0.12, 0.7, many) * 1.15 + 0.05, 1 - s(0.35, 0.8, bare), s(0.25, 0.75, many), low > 2.5 ? 0 : s(0.30, 0.85, soft)][K.on]; if (K.on === 2) w *= 1 - 0.9 * sand; most[k * names.length + z] = dry < 0.2 ? 0 : Math.min(0.97, w); });
    }
    this.shapes = shapes; this.sizes(false);
  }
  /** Nothing grows where these are: [place on the ball, how wide], or nothing at all. `beds` are the same, for ever: they are only looked at while she is not far from them. */
  clear(list) { this.given = list || []; this.#flats(); }
  beds = []; given = []; #flats() { const P = this.level.parked?.position, L = [...(P && P.distanceToSquared(this.cat.value) < 4900 ? (this.under ||= [-1.7, 0, 1.7].map((z) => [new V(0, -1.13, z).applyQuaternion(this.level.parked.quaternion).add(P), 1.35])) : []) /* nothing grows through the floor of the shuttle */, ...this.given, ...this.beds.filter(([p]) => p.distanceToSquared(this.cat.value) < 4900)]; this.bare.value = Math.min(FLAT, L.length); L.slice(0, FLAT).forEach(([p, r], i) => this.flat.value[i].set(p.x, p.y, p.z, r)); }
  /** Far fewer of them on a weak computer, and only close by. */
  sizes(low) {
    const thin = low ? 0.16 : this.fine ? 0.85 : 0.7; if (this.thin === thin) return; this.thin = thin; this.reach.value = low ? 0.6 : 1; for (const k of this.kinds) for (const m of k.meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } this.kinds = Object.entries(KINDS).map(([name, k], i) => {
      if (low && ['pebble', 'star'].includes(name)) return null; const src = (this.shapes[name + '_leaf'].all ||= [...this.shapes[name + '_leaf'].levels, sparse(this.shapes[name + '_leaf'].levels[2], 2, 1.55)]), n = k.n * thin, mat = plantMaterial({ ...land, uReach: this.reach, uFlat: this.flat, uBare: this.bare, uCatB: this.cat, uCatW: this.way, uKind: { value: i }, uWhere: { value: new THREE.Vector4(...k.where.slice(0, 4)) }, uForm: { value: new THREE.Vector4(k.where[4], k.clump, k.on, k.up) }, uSizes: { value: new THREE.Vector4(...k.size, k.reach, k.n * thin) } });
      const meshes = src.flatMap((src) => CROWD.map((part) => { const g = new THREE.InstancedBufferGeometry(), per = Math.max(1, Math.round(n * part)); for (const a of ['position', 'normal', 'uv', 'tone']) g.setAttribute(a, src.attributes[a]); g.setIndex(src.index); g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(TOP * 4), 4, false, per)); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.per = per; m.n = 0; this.group.add(m); return m; })); return { ...k, i, meshes, all: n };
    }).filter(Boolean);
  }
  /** Which patches are near enough and in sight, and how many plants each of them deserves. Quick enough to be asked for every picture. */
  update(eye, camera) {
    const F = this.level.frame, p = this.level.cat.pos, r = eye.length(), e = eyeN.copy(eye).divideScalar(r), L = (this.near ||= []), wide = this.most.length / (6 * M * M); F.ball(p.x, p.y, p.z, this.cat.value); if (this.beds.length) this.#flats(); { const y = this.level.cat.yaw; F.ballWay(Math.sin(y), 0, Math.cos(y), this.way.value); } L.length = 0; if (r - R < 40) { const lim = Math.cos((44 * this.reach.value + 6) / R), P = this.mids; dir.set(0, 0, -1).applyQuaternion(camera.quaternion); F.ballWay(dir.x, dir.y, dir.z, dir); const half = Math.min(1.5, Math.atan(Math.tan(camera.fov * 0.00873) * Math.hypot(1, camera.aspect)) + 0.03), cos = Math.cos(half), sin = Math.sin(half);
      /* a ball around the patch against the cone the camera sees */ const out = (P, k, h, b) => { const x = P[k] * h - eye.x, y = P[k + 1] * h - eye.y, z = P[k + 2] * h - eye.z, d2 = x * x + y * y + z * z; if (d2 <= b * b) return false; const t = x * dir.x + y * dir.y + z * dir.z; return Math.sqrt(Math.max(0, d2 - t * t)) * cos - t * sin > b; }, Q = this.quarters, far = (P, k) => Math.acos(Math.min(1, P[k] * e.x + P[k + 1] * e.y + P[k + 2] * e.z)) * R;
      for (let k = 0; k < P.length; k += 3) { const c = P[k] * e.x + P[k + 1] * e.y + P[k + 2] * e.z; if (c < lim || out(P, k, R + 4, 7)) continue; const d = far(P, k) - 5.6; if (d > SPLIT) { L.push([k / 3, d, 0]); continue; } for (let u = 0; u < 4; u++) { const i = k * 4 + u * 3; if (!out(Q, i, R + 3, 4.6)) L.push([k / 3, Math.max(0, far(Q, i) - 2.9), u + 1]); } } }
    for (const k of this.kinds) {
      const reach = k.reach * this.reach.value; for (const m of k.meshes) m.n = 0; for (const [q, d, u] of L) { if (d > reach) continue; const most = this.most[q * wide + k.i]; if (most < 0.012) continue; const need = Math.min(1, most * (lerp(1, 0.1, smooth(reach * 0.12, reach * 0.75, d)) * smooth(reach, reach * 0.72, d) + 0.01) / 0.86); let c = CROWD.length - 1; while (c && k.meshes[c].per < need * k.all * (u ? 0.25 : 1)) c--; const m = k.meshes[c + CROWD.length * (d < k.near * this.reach.value ? 0 : d < (k.near * 1.5 + 4) * this.reach.value ? 1 : d < FEW * this.reach.value ? 2 : 3)]; if (m.n >= TOP) continue; const s = Math.floor(q / (M * M)), w = q % (M * M); m.geometry.attributes.spot.setXYZW(m.n++, s + most / 1.02, Math.floor(w / M), (w % M) + u * 0.125 + 0.06, m.per); }
      for (const m of k.meshes) { m.visible = m.n > 0; m.geometry.instanceCount = m.n * m.per; if (m.n) m.geometry.attributes.spot.needsUpdate = true; }
    }
  }
}
