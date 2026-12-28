import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { patch, shared } from '../../../world/materials.js';
import { Toy } from '../../toy.js';

// Fresh water: what the old wells on the island are filled with, and drinking from it.
// The water is one flat disc. Everything under it is worked out for each point of the picture: the way the light takes down to the stones of the wall or to the bottom, how much of the sun gets there past the rim, and what the water swallows on the way. On top of it the sky is mirrored, and the rim in front of the sky.

const V = THREE.Vector3, V4 = THREE.Vector4, tmp = new V(), tmp2 = new V(), RINGS = 6;
export const WELL_ACTIVITY = { id: 'well', name: 'Fresh water', hint: 'Out in the country there are old wells. Where the rim is low, a cat can reach the water', cap: 16 };

const HEAD = /* glsl */`
varying vec3 vWell; varying vec3 vWellEye; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uSunW; uniform vec4 uWell; uniform vec4 uRing[${RINGS}]; uniform vec4 uHead[2]; vec3 wellN, wellE;
float wellH(vec2 p) { return texture2D(uNoise, p*.42 + vec2(uTime*.010, -uTime*.007)).g + .5*texture2D(uNoise, p*.95 - vec2(uTime*.013, uTime*.009)).r; }
vec2 wellSlope(vec2 p) {
  float h = wellH(p); vec2 s = vec2(wellH(p + vec2(.02, 0.)) - h, wellH(p + vec2(0., .02)) - h)*.16;
  for (int i = 0; i < ${RINGS}; i++) { float age = uTime - uRing[i].z; if (age < 0. || age > 3.2) continue; vec2 d = p - uRing[i].xy; float l = length(d) + 1e-4, front = age*.30, e = exp(-age*1.5)*(1. - smoothstep(front - .015, front + .03, l))*exp(-max(front - l, 0.)*9.); s += d/l*sin((l - front)*88.)*e*uRing[i].w; }
  return s;
}
/* From P in the direction d, both level: how far it is to the wall */
float wellOut(vec2 P, vec2 d, float R) { float a = max(dot(d, d), 1e-5), b = dot(P, d), c = dot(P, P) - R*R; return (-b + sqrt(max(b*b - a*c, 0.)))/a; }
/* The stones of the wall, a course every 17 cm */
vec3 wellStone(vec3 H) {
  float n = floor(6.2832*uWell.x/.31), v = (H.y + 3.)/.17, row = floor(v), x = atan(H.x, H.z)/6.2832*n + row*.5 + sin(row*7.3 + uWell.w)*.25, col = mod(floor(x), n); vec2 q = vec2(H.x - H.z*.8, H.y + H.x*.5), k = texture2D(uNoise, q*.8 + uWell.w*.13).rg, f = vec2(fract(x), fract(v)), e = min(f, 1. - f)*vec2(.31, .17);
  float joint = smoothstep(.002, .026, min(e.x, e.y) + (k.x - .5)*.022), id = fract(sin(col*12.99 + row*78.2 + uWell.w)*43758.5); return mix(vec3(.27, .22, .155), vec3(.45, .385, .285), clamp(id*.65 + k.y*.5, 0., 1.))*(.55 + .85*texture2D(uNoise, q*3.3).g)*mix(.2, 1., joint);
}`;
const INSIDE = /* glsl */`
{
  float R = uWell.x, deep = uWell.y, l = length(vWell.xz); vec2 P = vWell.xz*min(1., R*.995/max(l, 1e-4)), sl = wellSlope(vWell.xz); wellN = normalize(vec3(-sl.x, 1., -sl.y)); wellE = normalize(vWellEye);
  vec3 rf = refract(-wellE, wellN, .752); float tw = wellOut(P, rf.xz, R), tb = deep/max(-rf.y, .05), t = min(tw, tb); vec3 H = vec3(P.x, 0., P.y) + rf*t, alb; vec2 n = texture2D(uNoise, vec2(H.x - H.z*.6, H.y + H.z*.7)*1.1 + uWell.w*.21).rg;
  if (tb < tw) { vec2 g = texture2D(uNoise, H.xz*2.7 + uWell.w).rg; alb = mix(vec3(.31, .26, .175), vec3(.17, .145, .085), n.g); alb = mix(alb, vec3(.44, .40, .32), smoothstep(.60, .68, g.g)*.8); alb = mix(alb, vec3(.075, .058, .03), smoothstep(.66, .72, g.r)*.8); alb *= mix(.45, 1., smoothstep(0., .22, R - length(H.xz))); }
  else { alb = wellStone(H); alb = mix(alb, vec3(.125, .165, .05)*(.55 + n.g), .8*(1. - smoothstep(.05, .95, -H.y + (n.r - .5)*.7))); alb *= mix(.5, 1., smoothstep(0., .25, H.y + deep)); }
  // The sun: back up along its way through the water, and from there past the rim
  vec3 ls = refract(-uSunW, vec3(0., 1., 0.), .752); float k = H.y/ls.y; vec2 Q = H.xz - ls.xz*k; float lit = (1. - smoothstep(R - .05, R + .02, length(Q)))*smoothstep(uWell.z - .04, uWell.z + .05, wellOut(Q*min(1., R*.99/max(length(Q), 1e-4)), uSunW.xz, R)*uSunW.y), c1 = texture2D(uNoise, Q*.62 + wellSlope(Q)*.5 + uTime*.012).g, c2 = texture2D(uNoise, Q*.71 - uTime*.010 + .37).g; lit *= .62 + 1.5*(1. - smoothstep(.0, .10, abs(c1 - c2)))*smoothstep(.05, .5, -H.y);
  vec3 far = vec3(.80, .34, .46), col = alb*exp(-far*t)*(lit*exp(-far*k) + .24*mix(.25, 1., exp(H.y*1.5))); col = mix(col, vec3(.030, .052, .034), 1. - exp(-t*.5));
  // A little pollen that has drifted to the edge
  float film = smoothstep(.60, .74, texture2D(uNoise, vWell.xz*5.5 + uTime*.002).g)*smoothstep(R*.62, R, l + (n.r - .5)*.2)*.45; diffuseColor.rgb = mix(col, vec3(.34, .31, .19), film);
}`;
const MIRROR = /* glsl */`
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
{
  float R = uWell.x; vec2 P = vWell.xz*min(1., R*.99/max(length(vWell.xz), 1e-4)); vec3 rr = reflect(-wellE, wellN); rr.y = max(rr.y, .02); float tr = wellOut(P, rr.xz, R), h = tr*rr.y; vec3 W = vec3(P.x, 0., P.y) + rr*tr; float sun = max(0., dot(normalize(vec3(-W.x, 0., -W.z)), uSunW));
  radiance = mix(radiance, wellStone(W)*(.38 + 1.9*sun), 1. - smoothstep(uWell.z - .02, uWell.z + .02, h));
  for (int i = 0; i < 2; i++) { vec3 C = uHead[i].xyz - vWell; float q = dot(C, rr), w = uHead[i].w, d = length(C - rr*q); if (w > 0. && q > 0.) radiance = mix(radiance, vec3(.055, .045, .036), (1. - smoothstep(w*.75, w, d))*.92); }
}
#endif`;

const leaf = () => { if (leaf.geo) return leaf.geo; const g = new THREE.PlaneGeometry(1, 0.5, 8, 4).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), w = Math.max(0, 1 - (x * 2) ** 2) ** 0.7; p.setXYZ(i, x, 0.10 * x * x + 0.16 * Math.abs(z), z * w); } g.computeVertexNormals(); leaf.mat = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }); return (leaf.geo = g); };

/** The water in a well. x, y, z: the middle of the surface. r: the inside of the ring. rim: how high the stones stand over the water. gaps: where the rim is low, as directions from the middle. */
export class Well {
  constructor(level, group, { x, y, z, r, rim, low = 0.08, gaps, seed = 0, depth = 1.25 }) {
    Object.assign(this, { x, y, z, r, rim, low, gaps, seed }); this.level = level; this.k = 0; this.pos = new V(x, y + rim, z);
    const u = (this.u = { uNoise: shared.uNoise, uTime: shared.uTime, uSunW: shared.uSun, uWell: { value: new V4(r, depth, rim, seed) }, uRing: { value: Array.from({ length: RINGS }, () => new V4(0, 0, -99, 0)) }, uHead: { value: [new V4(0, 0, 0, 0), new V4(0, 0, 0, 0)] } });
    const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.04, envMap: level.env, envMapIntensity: 1 }), { key: 'well', uniforms: u, vertHead: 'varying vec3 vWell; varying vec3 vWellEye;', vert: { begin_vertex: 'vWell = position; vWellEye = cameraPosition - modelMatrix[3].xyz - position;' }, fragHead: HEAD, frag: { color_fragment: INSIDE, normal_fragment_maps: 'normal = normalize((viewMatrix*vec4(wellN, 0.)).xyz);', lights_fragment_maps: MIRROR } });
    const m = (this.mesh = new THREE.Mesh(new THREE.CircleGeometry(r + 0.09, 48).rotateX(-Math.PI / 2), mat)); m.position.set(x, y, z); group.add(m);
    const R = rng(seed * 17 + 5), n = 5, L = (this.leaves = new THREE.InstancedMesh(leaf(), leaf.mat, n)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color(); this.spots = Array.from({ length: n }, () => { const a = R() * TAU, d = r * (0.45 + 0.45 * Math.sqrt(R())); return [Math.sin(a) * d, Math.cos(a) * d, R() * TAU, R.range(0.035, 0.062)]; });
    this.drift = () => { const t = shared.uTime.value; this.spots.forEach(([X, Z, a, s], i) => { M.compose(tmp.set(x + X + Math.sin(t * 0.07 + i) * 0.03, y + 0.003, z + Z + Math.cos(t * 0.06 + i * 2) * 0.03), Q.setFromEuler(E.set(0, a + Math.sin(t * 0.05 + i) * 0.4, 0)), new V(s, s, s)); L.setMatrixAt(i, M); }); L.instanceMatrix.needsUpdate = true; }; this.spots.forEach((q, i) => L.setColorAt(i, C.setRGB(...[[0.30, 0.22, 0.07], [0.16, 0.20, 0.05], [0.20, 0.10, 0.04]][i % 3]))); L.frustumCulled = false; L.receiveShadow = true; this.drift(); group.add(L); (level.wells ||= []).push(this);
  }
  /** A ring that runs outward from there. */
  ring(X, Z, s = 0.12) { this.u.uRing.value[(this.k = (this.k + 1) % RINGS)].set(X - this.x, Z - this.z, shared.uTime.value, s); }
  /** Whose head hangs over the water shows in it. i: 0 the cat, 1 somebody else. Without a place it is gone. */
  head(i, p, w) { const h = this.u.uHead.value[i]; if (p) h.set(p.x - this.x, p.y - this.y, p.z - this.z, w); else h.w = 0; }
}

/** The ring of rough stones round it. Local 0, 0 is the middle, r the inside. It can be sat on. gaps: where animals have worn it down, as local directions; low: how high it is there. */
export function ring(k, c, r, seed, { high, gaps = [], low = 0.27 }) {
  const R = rng(seed), rows = Math.round(high / 0.2), h = high / rows, worn = (a) => gaps.some((g) => Math.abs(wrapAngle(a - g)) < 0.5); for (let j = 0; j < rows; j++) { const n = Math.round((TAU * (r + 0.15)) / 0.36); for (let i = 0; i < n; i++) { const a = ((i + (j % 2) * 0.5 + R.range(-0.12, 0.12)) / n) * TAU, base = j * h - 0.05, flat = worn(a), tall = flat ? Math.min(h, low - base) : h; if (tall < 0.05) { for (let q = 0; q < 8; q++) R(); continue; } const w = (TAU * (r + 0.15)) / n, g = new THREE.BoxGeometry(w * R.range(0.92, 1.06), tall * (flat ? 1 : R.range(0.9, 1.06)), 0.3 * R.range(0.85, 1.2), 6, 4, 4), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const x = p.getX(q), y = p.getY(q), z = p.getZ(q), e = Math.max(Math.abs(x) / w, Math.abs(z) / 0.3, (Math.abs(y) / tall) * 0.9) * 2, l = 1 - 0.09 * smooth(0.7, 1, e) - 0.13 * (noise2(x * 9 + i * 3.1, y * 9 + z * 7 + j * 5) - 0.4); p.setXYZ(q, x * l, y * lerp(l, 1, flat ? 0.7 : 0), z * l); } g.computeVertexNormals(); k.add(R() < 0.3 ? c.ruinPale : c.ruin, g, Math.sin(a) * (r + 0.15), base + tall / 2, Math.cos(a) * (r + 0.15), R.range(-0.06, 0.06) * (flat ? 0.3 : 1), a + R.range(-0.08, 0.08), R.range(-0.05, 0.05) * (flat ? 0.3 : 1)); } }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, l = 0.15; k.solid(((r + 0.15) * TAU) / 16 + 0.04, 0.3, Math.sin(a) * (r + l), Math.cos(a) * (r + l), worn(a) ? low : high - 0.05, -0.6, a, 'nocam'); }
}

/** Drinking: she goes to where the rim is low, puts her paws on it, and laps. */
export class Drink extends Toy {
  exit = 'Stop';
  constructor(level, id = 'well') { super(level, id); this.rest = 0; this.nose = new V(); this.look = new V(); }
  get wells() { return this.level.wells || []; }
  /** The low place that is nearest to her, but not the one where the cow is standing. */
  #spot(p) { let best = null, bd = 1.9; for (const w of this.wells) { if (Math.abs(w.x - p.pos.x) + Math.abs(w.z - p.pos.z) > 5) continue; for (const g of w.gaps) { if (w.taken?.(g)) continue; const d = Math.hypot(w.x + Math.sin(g) * (w.r + 0.3) - p.pos.x, w.z + Math.cos(g) * (w.r + 0.3) - p.pos.z); if (d < bd) { bd = d; best = { w, g }; } } } return best; }
  markers() { return this.wells.filter((w) => !this.game.noted('dw' + w.seed)).map((w) => ({ pos: w.pos, label: 'Fresh water' })); }
  target(p) { if (p.host || this.rest > 0 || !p.grounded) return null; const s = this.#spot(p); return s && { pos: new V(s.w.x + Math.sin(s.g) * (s.w.r + 0.1), s.w.y + s.w.low, s.w.z + Math.cos(s.g) * (s.w.r + 0.1)), label: 'Drink', range: 2.1, weight: s.w.weight ?? 0.2, act: () => this.#start(s, p) }; }
  #start({ w, g }, p) {
    this.w = w; this.g = g; this.t = 0; this.phase = 'go'; this.lap = 0; this.paid = false; const a = Math.atan2(p.pos.x - w.x, p.pos.z - w.z); this.a = a; this.d = Math.max(w.r + 0.42, Math.hypot(p.pos.x - w.x, p.pos.z - w.z)); this.off = wrapAngle(g - a); const taken = w.gaps.find((q) => w.taken?.(q)); if (taken != null) { const c = wrapAngle(taken - a); if (Math.sign(c) === Math.sign(this.off) && Math.abs(c) < Math.abs(this.off) + 0.6) this.off -= Math.sign(this.off) * TAU; }
    this.y0 = p.pos.y; p.attach(this); this.view = { yaw: g + (wrapAngle(this.game.rig.yaw - g) < 0 ? -1.75 : 1.75), pitch: 0.46, dist: 2.0, look: this.look.set(w.x + Math.sin(g) * w.r * 0.45, w.y + 0.2, w.z + Math.cos(g) * w.r * 0.45) };
  }
  control(dt, p, input, mv) {
    const w = this.w, t = (this.t += dt), G = this.game, spot = w.r + (w.stand ?? 0.40), floor = (x, z) => w.floor ?? this.level.heightAt(x, z);
    if (this.phase === 'go') {
      const step = 1.6 * dt, far = Math.abs(this.off) > 0.02, want = Math.abs(this.off) > 0.3 ? Math.max(spot + 0.25, Math.min(this.d, spot + 0.5)) : spot; if (far) { const q = Math.sign(this.off) * Math.min(Math.abs(this.off), step / this.d); this.off -= q; this.a += q; } const e = clamp(want - this.d, -step, step); this.d += e; const x = w.x + Math.sin(this.a) * this.d, z = w.z + Math.cos(this.a) * this.d, move = Math.hypot(x - p.pos.x, z - p.pos.z); p.yaw = dampAngle(p.yaw, far && move > 1e-4 && Math.abs(this.off) > 0.15 ? Math.atan2(x - p.pos.x, z - p.pos.z) : this.g + Math.PI, 11, dt); p.pos.set(x, damp(p.pos.y, floor(x, z), 12, dt), z); p.pose = 'walk'; p.hostSpeed = Math.min(1.6, move / Math.max(dt, 1e-3));
      if (!far && Math.abs(this.d - spot) < 0.01 && Math.abs(wrapAngle(this.g + Math.PI - p.yaw)) < 0.12) { this.phase = 'drink'; this.t = 0; } return !(t > 0.3 && input.hit('jump'));
    }
    p.hostSpeed = 0; p.yaw = dampAngle(p.yaw, this.g + Math.PI, 10, dt); p.pos.y = damp(p.pos.y, floor(p.pos.x, p.pos.z), 12, dt); const m = p.model; m.noseWorld(this.nose);
    if (this.phase === 'up') { p.pose = 'stand'; m.lookT.pitch = 0; w.head(0); return t < 0.45; }
    p.pose = w.pose || 'drink'; p.happy = Math.max(p.happy, 0.3); m.sip = damp(m.sip || 0, t > 0.8 ? 1 : 0, 6, dt); m.dip = clamp((m.dip || 0) + (this.nose.y - w.y - 0.012) * 5 * dt, -0.5, 0.9); w.head(0, tmp.copy(this.nose).add(tmp2.set(Math.sin(this.g) * 0.07, 0.05, Math.cos(this.g) * 0.07)), 0.085);
    if (t > 0.75 && (this.lap -= dt) < 0) { this.lap = 0.27; w.ring(this.nose.x, this.nose.z, 0.10); G.audio.lap(); if (Math.random() < 0.3) G.particles.splash(tmp.copy(this.nose).setY(w.y + 0.01), 1); }
    if (t > 2.6 && !this.paid) { this.paid = true; const k = 'dw' + w.seed, at = tmp.set(this.nose.x, w.y + 0.5, this.nose.z).clone(); if (w.company?.() && !G.noted('dwcow')) { G.note('dwcow'); G.note(k); this.earn(6, 'Side by side at the well', at); G.particles.hearts(at, 4); } else if (!G.noted(k)) { G.note(k); this.earn(2, w.say || 'Cool, and not salty', at); } else this.earn(1, w.say || 'Good water', at); }
    if (t > 6.2 || (t > 0.5 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act')))) { if (this.paid) G.audio.trill(); this.phase = 'up'; this.t = 0; } return true;
  }
  released(p) { this.w?.head(0); p.model.sip = p.model.dip = 0; p.model.lookT.pitch = 0; p.hostSpeed = 0; this.rest = 0.6; }
  update(dt) { this.rest -= dt; const p = this.cat; if ((this.tick = (this.tick || 0) - dt) > 0) return; this.tick = 0.05; for (const w of this.wells) if (Math.abs(w.x - p.pos.x) + Math.abs(w.z - p.pos.z) < 12) w.drift(); }
}
