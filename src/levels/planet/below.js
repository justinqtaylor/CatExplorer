import * as THREE from 'three';
import { clamp, damp, rng, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { R, apart, onIce } from './ball.js';
import { COLD, shoreOf } from './forms.js';
import { D as MID, onPond, ping } from './ice.js';
import { shared } from '../../world/materials.js';
import { wildFind } from './waders.js';

// Who lives under the ice: flat, soft animals that swim with a long fin all around them, which runs in waves from front to back. It's always night here, so they carry their own light.
// They notice every step on the ice above them. When she runs or slides they race along, when she sits still they come and circle under her.
// Once she has been on the ice for a moment one of them comes right up under it, shines, and darts about in front of her. She can pounce on it, and every time it slips away between her paws. After the third time all of them race around under her.
// Once in a while something much larger of the same kind goes by, farther down. It is old and slow, and only curious.

const V = THREE.Vector3, v = new V(), w = new V(), X = new V(), Yv = new V(), Z = new V(), M = new THREE.Matrix4(), TAU = Math.PI * 2, A = new V(...COLD.ahead), L = new V(...COLD.left);
/** How deep the water is under the ice there. The same curve as in `frozen` in forms.js, a little less to be safe. */
const room = (s) => 0.30 * smooth(0, -1.4, s) + 2.9 * smooth(-0.6, -10, s) - 0.32, shore = (u, l) => Math.hypot(u, l) - shoreOf(Math.atan2(l, u));

/** One of them, a meter long, nose ahead (+z), seen from above. `part`: how far out to the side (-1 to 1, the fin begins at 0.55) and how far back (0 to 1). */
function shape(I, J) {
  const p = [], a = [], ix = []; for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) { const x = (i / I) * 2 - 1, t = j / J, W = 0.31 * Math.sin(Math.PI * Math.min(1, 0.035 + t * 0.965) ** 0.78) ** 0.62 * (1 - 0.30 * t), q = Math.abs(x), k = Math.min(1, q / 0.55); p.push(x * W, 0.085 * Math.sqrt(Math.max(0, 1 - k * k)) * Math.sin(Math.PI * Math.min(1, t + 0.06) ** 0.7) ** 0.8, 0.5 - t - 0.07 * smooth(0.55, 1, q) * (1 - t) + 0.09 * smooth(0.5, 1, q) * smooth(0.6, 1, t) * -1); a.push(x, t); }
  for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { const c = j * (I + 1) + i; ix.push(c, c + I + 1, c + 1, c + 1, c + I + 1, c + I + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(a, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** `aDo`: how far its wave has run, how strong it is, how bright it is, and a number of its own. `aDeep`: how far under the ice, and how it bends. */
const VERT = `attribute vec2 part; attribute vec4 aDo; attribute vec2 aDeep; varying vec2 vPart, vDeep; varying vec4 vDo; varying vec3 vN, vS; void main(){ vec3 p = position; vPart = part; vDo = aDo; vDeep = aDeep; float q = abs(part.x), f = max(0., (q - .42)/.58), c = part.y*11. - aDo.x + sign(part.x)*.35; p.y += sin(c)*f*f*.105*aDo.y; p.x *= 1. - .09*f*cos(c)*aDo.y; p.x += aDeep.y*(part.y - .3)*(part.y - .3)*.55; vS = p; vN = normalize(mat3(instanceMatrix)*vec3(normal.x - sign(part.x)*cos(c)*f*.5*aDo.y, normal.y, normal.z - cos(c)*f*.8*aDo.y)); gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p, 1.); }`;
const body = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { uTime: shared.uTime, uUp: { value: MID } }, vertexShader: VERT,
  fragmentShader: `varying vec2 vPart, vDeep; varying vec4 vDo; varying vec3 vN, vS; uniform float uTime; uniform vec3 uUp; void main(){ float q = abs(vPart.x), t = vPart.y, fin = smoothstep(.50, .62, q), glow = vDo.z, up = abs(dot(normalize(vN), uUp)); vec3 light = vec3(.13,.20,.27)*(.35 + .65*up);
    /* the body is dark above, with pale flecks. Through it shines what is inside */ float fl = smoothstep(.72, .95, sin(vS.x*70. + sin(vS.z*31. + vDo.w*9.)*2.)*sin(vS.z*58. + sin(vS.x*43.)*2.)); vec3 c = mix(vec3(.16,.20,.24), vec3(.60,.62,.60), fl*.7)*light; float a = .90; c += vec3(.62,.34,.17)*smoothstep(.26, .0, q)*smoothstep(.10, .30, t)*smoothstep(.78, .42, t)*(.10 + .16*glow);
    /* the fin: clear, with fine rays */ float ray = .5 + .5*cos(t*190.); vec3 cf = vec3(.20,.34,.40)*light*(.55 + .6*ray) + vec3(.03,.10,.10)*glow*(.4 + ray*.5); c = mix(c, cf, fin); a = mix(a, .42 + .20*ray, fin);
    /* light runs along the edge of the fin, and in a row of dots over the back */ float run = .35 + .65*pow(.5 + .5*sin(t*11. - vDo.x + .9), 2.); vec3 hue = mix(vec3(.30,1.,.74), vec3(.52,.72,1.), smoothstep(.35, .75, vDo.w)); c += hue*smoothstep(.86, .985, q)*run*glow*.52; a = max(a, smoothstep(.84, .97, q)*.9);
    float row = abs(fract(t*15.) - .5)/15., dot_ = smoothstep(.0125, .0065, length(vec2(row, (q - .44)*.26)))*smoothstep(.08, .16, t)*smoothstep(.97, .88, t); c += hue*dot_*glow*(.30 + .5*run);
    /* two dark eyes that look up */ vec2 e = vec2((q - .27)*.27, (t - .135)*1.0); float eye = smoothstep(.021, .017, length(e)); c = mix(c, vec3(.004), eye); c += vec3(.30,.36,.40)*smoothstep(.006, .003, length(e - vec2(.006, -.007)))*eye; float rim = smoothstep(.005, .0, abs(length(e) - .022)); c += vec3(.36,.30,.18)*rim*.35;
    float see = exp(-vDeep.x*.55); gl_FragColor = vec4(mix(vec3(.004,.016,.021), c, see), a*mix(.55, 1., see)); }` });
/** The light around it, in the water. */
const halo = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, fog: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 aDo; attribute vec2 aDeep; varying vec2 vU, vDeep; varying vec4 vDo; void main(){ vU = position.xz*2.; vDo = aDo; vDeep = aDeep; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position*vec3(2.6, 1., 2.9), 1.); }`,
  fragmentShader: 'varying vec2 vU, vDeep; varying vec4 vDo; void main(){ float l = length(vU), a = pow(max(0., 1. - l), 2.2); vec3 hue = mix(vec3(.12,.62,.44), vec3(.20,.36,.70), smoothstep(.35, .75, vDo.w)); gl_FragColor = vec4(hue*a*vDo.z*.115*exp(-vDeep.x*.45), 1.); }' });

/** Some of them, drawn together. */
class School {
  constructor(into, n, I, J) {
    this.n = n; const g = shape(I, J), h = new THREE.PlaneGeometry(1, 1); h.rotateX(-Math.PI / 2); this.do = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.deep = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); this.meshes = [[h, halo(), 1], [g, body(), 2]].map(([geo, mat, order]) => { geo.setAttribute('aDo', this.do); geo.setAttribute('aDeep', this.deep); const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.renderOrder = order; into.add(m); return m; });
  }
  set(i, a) {
    onPond(a.u, a.l, -a.h, v); Yv.copy(v).normalize(); Z.copy(A).multiplyScalar(Math.cos(a.yaw)).addScaledVector(L, Math.sin(a.yaw)); Z.addScaledVector(Yv, -Z.dot(Yv) + Math.sin(a.pitch)).normalize(); X.crossVectors(Yv, Z).normalize(); Yv.crossVectors(Z, X); w.copy(Yv).multiplyScalar(Math.cos(a.roll)).addScaledVector(X, Math.sin(a.roll)); X.crossVectors(w, Z); const s = a.size; M.makeBasis(X.multiplyScalar(s), w.multiplyScalar(s), Z.multiplyScalar(s)).setPosition(v); for (const m of this.meshes) m.setMatrixAt(i, M); this.do.setXYZW(i, a.beat, a.amp, a.glow, a.own); this.deep.setXY(i, a.h, a.bend);
  }
  done() { for (const m of this.meshes) m.instanceMatrix.needsUpdate = true; this.do.needsUpdate = this.deep.needsUpdate = true; }
}

export class Below extends Toy {
  constructor(level) {
    super(level, 'wild'); this.group = new THREE.Group(); this.group.visible = false; level.globe.add(this.group); const r = rng(31), N = level.things.low ? 9 : 14; this.t = 0; this.calm = 0; this.bait = null; this.wait = 2.5; this.party = 0; this.her = { u: 0, l: 0, on: false, vu: 0, vl: 0 }; this.last = null; this.rest = 0;
    this.all = Array.from({ length: N }, (_, i) => { const q = r() * TAU, m = r() * 8; return { i, u: Math.cos(q) * m, l: Math.sin(q) * m, h: 0.6 + r() * 0.5, vu: 0, vl: 0, yaw: r() * TAU, pitch: 0, roll: 0, bend: 0, beat: r() * 9, amp: 1, glow: 0.6, size: 0.30 + r() * 0.20, own: r(), slot: i * 2.4, wide: 0.75 + 0.95 * Math.sqrt((i + 0.5) / N), scare: 0, flash: 0, way: r() * TAU }; }); this.few = new School(this.group, N, level.photo ? 18 : 12, level.photo ? 30 : 18);
    const o = (this.old = { u: 7, l: 2, h: 2, vu: 0, vl: 0, yaw: 0, pitch: 0, roll: 0, bend: 0, beat: 0, amp: 0.7, glow: 0.45, size: 2.9, own: 0.62, flash: 0, near: 0 }); this.one = new School(this.group, 1, level.photo ? 30 : 16, level.photo ? 64 : 30); this.one.set(0, o); for (const a of this.all) this.few.set(a.i, a);
  }
  /** Where she is, in meters from the middle of the pond. */
  #find(dt) { const T = this.level.top, H = this.her, u = T.dot(A) / T.dot(MID) * R, l = T.dot(L) / T.dot(MID) * R, k = Math.min(1, dt * 12), p = this.cat; if (dt > 0) { H.vu += ((u - H.u) / dt - H.vu) * k; H.vl += ((l - H.l) / dt - H.vl) * k; if (Math.hypot(H.vu, H.vl) > 16) H.vu = H.vl = 0; } H.u = u; H.l = l; H.s = shore(u, l); H.on = onIce(T) && p.pos.y < COLD.y + 0.5; }

  // ---- Pouncing ----
  target(p) {
    const B = this.bait, H = this.her; if (!B || B.hop || !H.on || p.host || !p.grounded || p.surface) return null; const a = B.a, d = Math.hypot(a.u - H.u, a.l - H.l); if (d > 2.9 || Math.hypot(a.u - B.to.u, a.l - B.to.l) > 0.6) return null; return { pos: this.level.frame.here(onPond(a.u, a.l, 0.02, v), new V()), label: 'Pounce on the light', range: 3.2, weight: -0.3, pounce: true };
  }
  /** Where it darts to next: somewhere in front of her, and never too close to the shore */
  #spot(side = 1.5, near = 1.5, far = 2.3) { const H = this.her, F = this.level.frame, p = this.cat, b = F.ballWay(Math.sin(p.yaw), 0, Math.cos(p.yaw), v), yaw = Math.atan2(b.dot(L), b.dot(A)); for (let i = 0; i < 12; i++) { const q = yaw + (Math.random() - 0.5) * (side + i * 0.45), m = near + Math.random() * (far - near), u = H.u + Math.cos(q) * m, l = H.l + Math.sin(q) * m; if (shore(u, l) < -2.2) return { u, l }; } return null; }
  #tock(o, k = 1) { const at = this.level.frame.here(onPond(o.u, o.l, 0, w), new V()), S = this.game.audio; ping(o.u, o.l, 0.9 * k, 3.4); S.from(at, () => { S.tone({ f: 520 + 130 * k, f1: 980, t: 0.12, g: 0.09 * k, type: 'triangle', a: 0.003, wet: 0.5 }); S.hiss({ f0: 2400, f1: 900, t: 0.06, g: 0.05 * k, q: 1.2 }); }); }
  #play(dt) {
    const H = this.her, p = this.cat, B = this.bait, off = !H.on || p.host || H.s > -2.4; this.party = Math.max(0, this.party - dt); if (!B) { this.wait -= off ? 0 : dt; if (off || this.wait > 0 || this.party > 0) return; const to = this.#spot(), a = to && this.all.reduce((x, b) => (Math.hypot(b.u - to.u, b.l - to.l) < Math.hypot(x.u - to.u, x.l - to.l) ? b : x)); if (a) this.bait = { a, to, n: 0, t: 2.2, lost: 0, hop: false }; return; }
    const a = B.a, d = Math.hypot(a.u - H.u, a.l - H.l); B.lost = off || d > 9 ? B.lost + dt : 0; if (B.lost > 3) { a.to = null; this.bait = null; this.wait = 3; return; } a.flash = Math.max(a.flash, 0.75 + 0.35 * Math.sin(this.t * 7)); a.to = B.to; if (p.lunging) { B.hop = true; return; }
    if (B.hop) { /* she has come down. Was it right there? */ B.hop = false; if (d < 1.0 && H.on) { B.n++; a.flash = 2.2; this.#tock(a); const at = new V().copy(p.pos); at.y += 0.5; B.to = this.#spot(2.6, 2.3, 3) || B.to; B.t = 1.3; if (B.n < 3) this.game.hud.pop(0, B.n === 1 ? 'Almost!' : 'So close!', at); else { a.to = null; this.bait = null; this.party = 5.5; this.wait = 16; wildFind(this, 'taps', 5, 'Much too quick'); this.game.fine?.(); } return; } }
    if ((B.t -= dt) < 0 || d > 3.6) { const to = this.#spot(); if (to && (B.t < 0 || Math.hypot(B.to.u - H.u, B.to.l - H.l) > 3.2)) { B.to = to; B.t = 0.9 + Math.random() * 1.1 - 0.12 * B.n; this.#tock(a, 0.25); } }
  }

  // ---- Swimming ----
  #swim(a, dt, tu, tl, th, top, k) {
    const dx = tu - a.u, dz = tl - a.l, far = Math.hypot(dx, dz) || 1, want = Math.min(top, far * 2.6); let au = (dx / far) * want, al = (dz / far) * want; const s = shore(a.u, a.l), edge = a.size > 1 ? -6.5 : -2.6; if (s > edge) { const m = Math.hypot(a.u, a.l) || 1, g = (s - edge) * 2.2; au -= (a.u / m) * g; al -= (a.l / m) * g; }
    a.vu = damp(a.vu, au, k, dt); a.vl = damp(a.vl, al, k, dt); a.u += a.vu * dt; a.l += a.vl * dt; const go = Math.hypot(a.vu, a.vl), was = a.yaw; if (go > 0.05) a.yaw += wrapAngle(Math.atan2(a.vl, a.vu) - a.yaw) * (1 - Math.exp(-dt * (a.size > 1 ? 1.2 : 5) * Math.min(1, go * 2 + 0.2))); const turn = clamp(wrapAngle(a.yaw - was) / Math.max(dt, 1e-3), -4, 4); a.roll = damp(a.roll, clamp(-turn * 0.16, -0.5, 0.5), 5, dt); a.bend = damp(a.bend, clamp(turn * 0.12, -0.5, 0.5), 5, dt);
    const h = clamp(th, a.size > 1 ? 1.1 : 0.10, Math.max(0.10, room(s))), hh = damp(a.h, h, 3, dt); a.pitch = damp(a.pitch, clamp((a.h - hh) / Math.max(dt, 1e-3) / Math.max(go, 0.5), -0.5, 0.5), 5, dt); a.h = hh; a.beat += dt * (a.size > 1 ? 2.2 + go * 1.6 : 4.5 + go * 3.2); a.amp = damp(a.amp, 0.75 + Math.min(0.5, go * 0.12), 4, dt); return go;
  }
  update(dt) {
    const near = apart(this.level.top, MID), on = near < 70 && !this.level.cavern.in; this.group.visible = on; if (!on || dt <= 0) return; this.t += dt; this.#find(dt); const H = this.her, p = this.cat, pace = Math.hypot(H.vu, H.vl), T = this.t; this.calm = H.on && p.speed < 0.3 ? this.calm + dt : 0;
    /* somebody has come down hard: a flash, and off in all directions. They're back soon */ const hit = p.lastLanding; if (hit && hit !== this.last && H.on && hit.v > 4.2 && !this.bait && !this.party) for (const a of this.all) { const d = Math.hypot(a.u - H.u, a.l - H.l); if (d < 7) { a.scare = 1.1 + Math.random() * 0.9; a.flash = 1; a.way = Math.atan2(a.l - H.l, a.u - H.u) + (Math.random() - 0.5) * 1.2; } } this.last = hit; this.#play(dt);
    const with_ = H.on && H.s < -0.5, by = !with_ && H.s < 9, drift = T * 0.10, cu = Math.cos(drift) * 6 + Math.sin(T * 0.23) * 3, cl = Math.sin(drift * 1.3) * 5;
    for (const a of this.all) {
      let u, l, h, top, k = 2.6; const own = a.slot; if (a.scare > 0) { a.scare -= dt; u = a.u + Math.cos(a.way) * 4; l = a.l + Math.sin(a.way) * 4; h = 1.1; top = 5.5; k = 6; } else if (a.to) { u = a.to.u; l = a.to.l; h = 0.08; top = 6.5; k = 9; }
      else if (with_ && (this.calm > 1.2 || this.party > 0)) { /* around under her, all the same way, and fast when she has played */ const fast = smooth(0, 1, this.party), q = (a.turn = (a.turn ?? own) + dt * (0.55 + 1.5 * fast)), m = a.wide * (1 + 0.35 * fast) + 0.12 * Math.sin(T * 0.9 + own); u = H.u + Math.cos(q) * m; l = H.l + Math.sin(q) * m; h = 0.20 + 0.30 * a.own; top = 2.4 + 3.5 * fast; k = 4 + 3 * fast; if (fast) a.flash = Math.max(a.flash, fast * Math.max(0, Math.sin(T * 6 - a.slot))); }
      else if (with_) { /* along with her, beside and a little ahead */ const d = pace > 0.5 ? Math.atan2(H.vl, H.vu) : own, q = d + (a.i % 2 ? 1 : -1) * (0.45 + 1.1 * a.own), m = 0.7 + a.wide * 0.8; u = H.u + H.vu * 0.38 + Math.cos(q) * m; l = H.l + H.vl * 0.38 + Math.sin(q) * m; h = 0.32 + 0.35 * a.own; top = 1.6 + pace * 1.25; k = 5; }
      else if (by) { /* she's on the shore: they look out from the nearest place */ const m = Math.hypot(H.u, H.l) || 1, e = shoreOf(Math.atan2(H.l, H.u)) - 3.4 - a.own * 2; u = (H.u / m) * e + Math.cos(own + T * 0.3) * 1.5; l = (H.l / m) * e + Math.sin(own + T * 0.3) * 1.5; h = 0.5; top = 1.1; }
      else { u = cu + Math.cos(own + T * 0.21) * (1 + a.wide * 1.6); l = cl + Math.sin(own * 1.7 + T * 0.17) * (1 + a.wide * 1.6); h = 0.6 + 0.4 * Math.sin(T * 0.3 + own); top = 0.8; }
      for (const b of this.all) if (b !== a) { const x = a.u - b.u, z = a.l - b.l, q = x * x + z * z; if (q < 0.20 && q > 1e-6) { const g = (0.45 - Math.sqrt(q)) * 2.2 / Math.sqrt(q); u += x * g; l += z * g; } }
      this.#swim(a, dt, u, l, h - (a.up || 0), top, k); a.up = damp(a.up || 0, 0, 9, dt); a.flash = damp(a.flash, 0, 3.2, dt); a.glow = damp(a.glow, 0.62 + (with_ ? 0.28 : 0) + 0.10 * Math.sin(T * 1.3 + own), 2, dt); const g = a.glow; a.glow = g * (this.bait && this.bait.a !== a ? 0.5 : 1) + a.flash * 1.5; this.few.set(a.i, a); a.glow = g;
    }
    this.few.done(); this.#big(dt, with_);
  }
  /** The old one keeps to the deep middle. If she sits still for long enough it comes to have a look, and goes on again. */
  #big(dt, with_) {
    const a = this.old, H = this.her, T = this.t; a.near = with_ && this.calm > 7 && H.s < -7 ? Math.min(1, a.near + dt * 0.25) : Math.max(0, a.near - dt * 0.12); const q = T * 0.055, come = a.near > 0 && a.near * 26 % 26 < 25 && this.calm > 7; const r = 5.2 + 1.4 * Math.sin(T * 0.11); const u = come ? H.u + Math.cos(T * 0.16) * 0.8 : Math.cos(q) * r, l = come ? H.l + Math.sin(T * 0.16) * 0.8 : Math.sin(q) * r * 0.8;
    this.#swim(a, dt, u, l, come ? 1.35 : 2.0 + 0.25 * Math.sin(T * 0.13), come ? 0.75 : 0.55, 0.7); a.glow = damp(a.glow, come ? 0.95 : 0.50, 0.6, dt); this.one.set(0, a); this.one.done();
    const d = Math.hypot(a.u - H.u, a.l - H.l); if (with_ && d < 1.6 && this.rest <= 0) { this.rest = 22; const S = this.game.audio; for (const [f, g, e] of [[58, 0.10, 0], [87, 0.05, 0.4], [116.5, 0.025, 0.7]]) S.tone({ f, f1: f * 0.97, t: 3.2, a: 1.1, g, delay: e, wet: 0.6 }); } this.rest -= dt;
  }
}
