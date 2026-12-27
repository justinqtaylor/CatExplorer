import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, smooth, TAU } from '../../core/util.js';
import { GLSL_BUMP, patch, shared } from '../../world/materials.js';
import { makeFishlet } from '../../entities/shore.js';
import { Toy } from '../toy.js';
import { sandMaterial } from './ground.js';
import { SEA } from './layout.js';
import { site } from './sites.js';
import { spray } from './toys.js';

// On the spit of sand in the south: the sea has gone out and left a pool behind, with five small fish in it. From the pool a runnel leads down to the water, but three heaps of sand have fallen into it. When they are out of the way, the pool runs into the sea and the fish go with it.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random(), PI = Math.PI, STEP = 0.5, LONG = 80, DIG = 1.7, RIM = 2.15, WIDE = 0.40;
/** The heaps in the runnel: how far from the middle of the pool, how wide, how high */
const HEAPS = [[2.2, 0.66, 0.36], [3.3, 0.62, 0.24], [4.4, 0.66, 0.22]];
export const SPIT_ACTIVITY = { id: 'spit', name: 'Left behind by the tide', hint: 'On the spit of sand in the south, on the windward side. Dig the pool a way to the sea', cap: 14 };

export class SpitPool extends Toy {
  exit = 'Stop digging';
  constructor(level) {
    super(level, 'spit'); const s = site('spit'), H = level.heightAt; this.at = new V(s.x, H(s.x, s.z), s.z); this.top = this.at.y + 0.10; this.pos = new V(s.x, this.top, s.z); this.group = new THREE.Group(); level.scene.add(this.group); this.sand = sandMaterial(true); this.gone = this.game.noted('spit');
    // Downhill all the way, as the water would go
    const P = (this.path = []); let x = s.x, z = s.z, dx = 0, dz = 0; for (let i = 0; i <= LONG; i++) { const e = 1.6, gx = H(x - e, z) - H(x + e, z), gz = H(x, z - e) - H(x, z + e), l = Math.hypot(gx, gz) || 1; if (i) { dx = lerp(dx, gx / l, 0.12); dz = lerp(dz, gz / l, 0.12); } else { dx = gx / l; dz = gz / l; } const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n; P.push([x, z, dx, dz]); x += dx * STEP; z += dz * STEP; } this.a = Math.atan2(P[0][3], P[0][2]);
    this.#rim(); this.heaps = this.gone ? [] : HEAPS.map((h, i) => (this.game.noted('sph' + i) ? null : this.#heap(h, i))).filter(Boolean); /* what she has dug away stays away */ this.u = { uFront: { value: this.gone ? LONG * STEP : RIM - 0.5 }, uCalm: { value: this.gone ? 1 : 0 }, uEnd: { value: 99 } }; this.front = this.u.uFront.value; this.goal = this.gone ? LONG * STEP : this.heaps.length ? this.heaps[0].s - 0.45 : 1e3; this.#stream();
    this.pool = new THREE.Mesh(new THREE.CircleGeometry(RIM + 0.02, 48).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ visible: false })); this.pool.position.copy(this.pos); this.pool.renderOrder = 2; this.group.add(this.pool); this.down = this.gone ? 1 : 0;
    level.fade(this.group, 0, 260); /* before the fish: they swim about, and the fade only knows where things are now */ this.fish = this.gone ? [] : Array.from({ length: 5 }, (_, i) => { const f = makeFishlet(0); Object.assign(f, { i, a: (i / 5) * TAU, dir: i % 3 === 1 ? -1 : 1, v: 0.5, r: 0.45 + (i % 3) * 0.22, pos: new V(), s: -1, wait: this.heaps.length ? 0 : 1.5 + i * 0.75 }); f.group.scale.setScalar(1.05 + (i % 3) * 0.18); this.group.add(f.group); return f; });
  }
  /** s metres down the runnel, d to the side */
  #along(s, d = 0, o = new V()) { const P = this.path, u = clamp(s / STEP, 0, P.length - 1.001), i = u | 0, t = u - i, a = P[i], b = P[i + 1], x = lerp(a[0], b[0], t) - a[3] * d, z = lerp(a[1], b[1], t) + a[2] * d; return o.set(x, this.level.heightAt(x, z), z); }
  /** The height of the water at s: flat in the pool, then down with the sand */
  #water(s, y) { return lerp(this.top - 0.05 * (this.down || 0), y + 0.05, smooth(RIM - 0.2, RIM + 0.75, s)); }
  #mesh(P, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(g.attributes.normal.count >> 1) < 0) { for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; g.setIndex(I); g.computeVertexNormals(); } const m = new THREE.Mesh(g, this.sand); m.castShadow = m.receiveShadow = true; this.group.add(m); return m; }
  /** A wall of sand on the low side, with a gap, and on both sides of the runnel a low ridge */
  #rim() {
    const H = this.level.heightAt, A = this.at, P = [], I = [], N = 96, M = 14, L = this.level; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const w = (i / N - 0.5) * 4.6, r = 1.35 + (j / M) * 2.5, a = this.a + w, x = A.x + Math.cos(a) * r, z = A.z + Math.sin(a) * r, y = H(x, z), n = noise2(x * 1.3 + 4, z * 1.3) - 0.5, n2 = noise2(x * 4.1, z * 4.1) - 0.5, q = r - RIM - n * 0.42, up = Math.max(0, this.top + 0.045 + n * 0.05 + n2 * 0.03 - y) * Math.exp(-((q / (q < 0 ? 0.40 : 0.95)) ** 2)) * smooth(3.85, 3.0, r) * smooth(2.3, 1.7, Math.abs(w)) * smooth(0.08, 0.34, Math.abs(w)); P.push(x, y + up - 0.03 * smooth(0.10, 0.02, up), z); if (i < N && j < M) { const k = i * (M + 1) + j; I.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); } } this.#mesh(P, I);
    for (let w = 0.38; w < 1.9; w += 0.2) for (const s of [-1, 1]) { const a = this.a + w * s, x = A.x + Math.cos(a) * RIM, z = A.z + Math.sin(a) * RIM, y = H(x, z), h = Math.max(0, this.top + 0.06 - y) * smooth(2.3, 1.7, w); if (h > 0.05) L.physics.addMound({ x, z, r: 0.42, h, y, tag: 'nocam' }); }
    const Q = [], J = [], C = 14, S = 26, o = new V(); for (let i = 0; i <= S; i++) for (let j = 0; j <= C; j++) { const s = RIM + 0.15 + (i / S) * 5.2, d = (j / C - 0.5) * 2.3; this.#along(s, d, o); const n = noise2(o.x * 3, o.z * 3) - 0.5, up = (0.075 + n * 0.09) * Math.exp(-(((Math.abs(d) - 0.62 - n * 0.22) / 0.24) ** 2)) * smooth(0, 0.12, i / S) * smooth(1, 0.55, i / S); Q.push(o.x, o.y + up - 0.02 * smooth(0.05, 0.01, up), o.z); if (i < S && j < C) { const k = i * (C + 1) + j; J.push(k, k + 1, k + C + 1, k + 1, k + C + 2, k + C + 1); } } this.#mesh(Q, J);
  }
  #heap([s, r, h], i) {
    const H = this.level.heightAt, L = this.level, at = this.#along(s), N = 36, M = 10, P = [], I = []; for (let j = 0; j <= M; j++) for (let q = 0; q < N; q++) { const w = (q / N) * TAU, t = j / M, d = t * r * (1.02 + 0.24 * (noise2(Math.cos(w) * 1.4 + i * 3, Math.sin(w) * 1.4 + 5) - 0.5)), x = at.x + Math.cos(w) * d, z = at.z + Math.sin(w) * d; P.push(x - at.x, H(x, z) - at.y + h * (1 - t * t) ** 1.5 * (0.9 + 0.7 * (noise2(x * 3.4, z * 3.4) - 0.5)) - 0.03 * t, z - at.z); if (j < M) { const u = j * N + q, v = j * N + ((q + 1) % N); I.push(u, v, u + N, v, v + N, u + N); } }
    const m = this.#mesh(P, I); m.position.copy(at); const box = L.physics.loose(() => L.physics.addMound({ x: at.x, z: at.z, r: r * 0.95, h: h * 0.92, y: at.y, tag: 'nocam' })); return { i, m, at, s, r, h, box, pos: at.clone().setY(at.y + h * 0.7) };
  }
  /** The water in the runnel, drawn as far as it has come */
  #stream() {
    const P = [], U = [], I = [], o = new V(), n = Math.floor((LONG - 2) * STEP / 0.25); for (let i = 0; i <= n; i++) { const s = RIM - 0.5 + (i / n) * ((LONG - 2) * STEP - RIM + 0.5), y = this.#water(s, this.#along(s, 0, o).y), w = WIDE * (1 + 0.5 * smooth(6, 16, s)); for (let j = 0; j <= 4; j++) { const d = (j / 4 - 0.5) * 2 * w; this.#along(s, d, o); P.push(o.x, lerp(y, Math.max(y, o.y + 0.03), smooth(4, 7, s)), o.z); U.push(s, d / w); if (i < n && j < 4) { const k = i * 5 + j; I.push(k, k + 5, k + 1, k + 1, k + 5, k + 6); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); { const N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); }
    this.stream = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ color: 0x8fb3a6, roughness: 0.12, transparent: true, opacity: 0.36, envMap: this.level.env, envMapIntensity: 0.4, side: THREE.DoubleSide, depthWrite: false }), { key: 'spit-water', uniforms: { ...this.u, uTime: shared.uTime, uNoise: shared.uNoise }, vertHead: 'varying vec2 vS;', vert: { begin_vertex: 'vS = uv;' }, fragHead: `varying vec2 vS; uniform float uFront, uCalm, uTime, uEnd; uniform sampler2D uNoise; ${GLSL_BUMP}`,
      frag: { color_fragment: 'float go = uFront - vS.x - vS.y*vS.y*.45 + (texture2D(uNoise, vec2(vS.y*.13, vS.x*.17)).g - .5)*1.5, side = abs(vS.y) + (texture2D(uNoise, vec2(vS.x*.17, vS.y*.06 + .4)).g - .45)*1.1; if (go < 0. || side > 1.) discard; vec2 q = vec2(vS.x*.42 - uTime*mix(1.1, .22, uCalm), vS.y*.25); float a = texture2D(uNoise, q).g, b = texture2D(uNoise, q*2.7 + .3).r, foam = (1. - uCalm)*(smoothstep(1.4, .1, go)*.9 + .22); foam = clamp(foam*smoothstep(.34, .64, a*.55 + b*.45 + foam*.2), 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, .94), foam); diffuseColor.a = mix(diffuseColor.a*smoothstep(1., .5, side), .85, foam)*smoothstep(1.7, 2.35, vS.x)*smoothstep(0., .8, go)*smoothstep(-.4, -2.1, vS.x - uEnd + (a - .5)*1.4 + vS.y*vS.y*.5);', roughnessmap_fragment: 'roughnessFactor = mix(roughnessFactor, .9, foam);', normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, (a*.5 + b*.25)*mix(.04, .015, uCalm) + foam*.02);' } })); this.stream.receiveShadow = true; this.stream.renderOrder = 2; this.group.add(this.stream);
  }
  markers() { return this.gone ? [] : this.heaps.length ? [{ pos: this.pos, label: 'A pool with fish' }, ...this.heaps.map((q) => ({ pos: q.pos, label: 'A heap of sand' }))] : []; }
  target(p) {
    if (this.gone || this.dig || !p.grounded) return null; let best = null, bd = 0.75; for (const q of this.heaps) { const d = Math.hypot(p.pos.x - q.at.x, p.pos.z - q.at.z) - q.r; if (d < bd) { bd = d; best = q; } } if (best) return { pos: best.pos, label: 'Dig the sand away', range: best.r + 1, act: () => this.#start(best, p) };
    let f = null, fd = 1.15; for (const k of this.fish) if (k.s < 0) { const d = p.pos.distanceTo(k.pos); if (d < fd) { fd = d; f = k; } } return f && !(this.cool > 0) ? { pos: f.pos, label: 'Dip a paw in', range: 1.15, weight: 0.2, act: () => this.#dip(f, p) } : null;
  }
  #dip(f, p) { this.cool = 0.7; p.yaw = Math.atan2(f.pos.x - p.pos.x, f.pos.z - p.pos.z); p.swat(); tmp.set(f.pos.x, this.top + 0.02, f.pos.z); this.game.particles.splash(tmp, 12); this.game.audio.hiss({ f0: 1300, f1: 3400, t: 0.16, g: 0.16, q: 0.6 }); for (const k of this.fish) k.v = 3.4; f.dir *= -1; if (!this.dipped) { this.dipped = true; this.earn(2, 'Quicker than a paw', tmp); } }
  #start(q, p) { this.dig = q; this.t = 0; this.paws = 0; this.yaw = Math.atan2(q.at.x - p.pos.x, q.at.z - p.pos.z); p.attach(this); }
  control(dt, p, input) {
    const q = this.dig, t = (this.t += dt), P = this.game.particles; p.yaw = dampAngle(p.yaw, this.yaw, 12, dt); p.pose = 'stalk'; p.hostSpeed = 0; p.pos.y = this.level.physics.ground(p.pos.x, p.pos.z, p.pos.y + 0.4).y; if ((this.paws -= dt) < 0) { this.paws = 0.15; p.model.startSwat(); this.game.audio.hiss({ f0: 1200 + Math.random() * 700, f1: 600, t: 0.12, g: 0.10, q: 0.7 }); spray(P, tmp.set(p.pos.x + Math.sin(p.yaw) * 0.2, p.pos.y + 0.08, p.pos.z + Math.cos(p.yaw) * 0.2), 12, 1.1, p.yaw + PI); }
    const k = clamp(t / DIG); q.m.scale.y = 1 - 0.95 * smooth(0, 1, k); q.box[0].h = q.h * 0.92 * q.m.scale.y; if (k < 1) return !(t > 0.3 && input.hit('jump')); this.#out(q, p); return false;
  }
  released() { const q = this.dig; this.dig = null; if (q && this.heaps.includes(q)) { q.m.scale.y = 1; q.box[0].h = q.h * 0.92; } }
  #out(q, p) {
    const L = this.level, G = this.game; this.group.remove(q.m); q.m.geometry.dispose(); L.fades = L.fades.filter((f) => f.m !== q.m); L.physics.drop(q.box); this.heaps.splice(this.heaps.indexOf(q), 1); G.audio.gain(2); G.note('sp0'); G.note('sph' + q.i); const next = this.heaps[0]; this.goal = next ? next.s - 0.45 : 1e3; const n = 3 - this.heaps.length; if (n < 3) { this.earn(1, n === 1 ? 'One heap less' : 'Only one more', q.pos); return; } this.fish.forEach((f, i) => { f.wait = 1.5 + i * 0.75; }); G.hud.hint('It runs! Watch them go', 4); G.audio.hiss({ f0: 420, f1: 1100, t: 1.6, g: 0.14, q: 0.6, wet: 1 });
  }
  update(dt) {
    const p = this.cat, G = this.game, L = this.level, d = Math.hypot(p.pos.x - this.at.x, p.pos.z - this.at.z); this.group.visible = d < 262; if (d > 150) return; this.cool = (this.cool || 0) - dt; if (!this.wet) { const m = L.toys.find((t) => t.id === 'pools')?.mat; if (m) { this.pool.material = m; this.wet = true; } }
    if (d < 13 && !this.gone && !this.told && G.state === 'play') { this.told = true; G.note('sp0'); G.hud.hint('A pool the sea has left behind, and somebody is still in it. Sand blocks the way out', 6); }
    const sea = SEA + L.tide.y; while (this.end === undefined || this.seaAt !== Math.round(sea * 12)) { this.seaAt = Math.round(sea * 12); let s = RIM + 1; while (s < (LONG - 3) * STEP && this.#along(s, 0, tmp).y > sea - 0.03) s += 0.5; this.end = s; }
    // The water goes on to the next heap, or all the way
    const to = Math.min(this.goal, this.end + 1); if (this.front < to) { this.front = Math.min(to, this.front + dt * (this.heaps.length ? 1.4 : 2.6)); this.run = 1.5; if ((this.snd = (this.snd || 0) - dt) < 0) { this.snd = 0.25; const g = smooth(22, 2, d); G.audio.hiss({ f0: 700 + Math.random() * 400, f1: 1100, t: 0.5, g: 0.07 * g, q: 0.6 }); } } else this.run = (this.run || 0) - dt; this.u.uFront.value = this.front; this.u.uEnd.value = this.end; this.stream.visible = this.front > RIM - 0.3; this.u.uCalm.value = damp(this.u.uCalm.value, this.run > 0 ? 0 : this.fish.length && !this.heaps.length ? 0.35 : 1, 1.2, dt);
    if (!this.heaps.length) { this.down = damp(this.down, 1, 0.25, dt); } this.pool.position.y = this.top - 0.05 * this.down;
    if (d < 1.7 && !p.host && p.grounded && p.pos.y < this.top - 0.05) { p.wet = Math.max(p.wet || 0, 0.25); if (p.speed > 1.5) for (const f of this.fish) f.v = Math.max(f.v, 2); }
    for (const f of this.fish) this.#swim(f, dt, d, sea); if (this.jump) this.#thanks(dt);
  }
  #swim(f, dt, d, sea) {
    const L = this.level, g = f.group; if (f.wait > 0 && !this.heaps.length && (f.wait -= dt) <= 0) { f.s = 0.6; f.v = 1.6; }
    if (f.s < 0) { f.v = damp(f.v, d < 2.6 && this.cat.speed > 2 ? 1.5 : 0.45, 1.2, dt); f.a += f.dir * f.v * dt * 1.5; const x = this.at.x + Math.cos(this.a) * 0.5 + Math.cos(f.a) * f.r, z = this.at.z + Math.sin(this.a) * 0.5 + Math.sin(f.a) * f.r; f.pos.set(x, this.top, z); g.position.set(x, Math.max(this.top - 0.085, L.heightAt(x, z) + 0.035) + Math.sin(L.time * 1.3 + f.i) * 0.01, z); g.rotation.set(0, Math.atan2(-Math.sin(f.a) * f.dir, Math.cos(f.a) * f.dir), 0); f.bones.tail.rotation.y = Math.sin(L.time * (6 + f.v * 9) + f.i) * 0.5; return; }
    f.s += dt * f.v; const out = f.s - this.end; f.v = damp(f.v, out > 0 ? 2.4 : 2.0, 2, dt); const w = Math.sin(L.time * 13 + f.i * 2) * 0.09, P = this.#along(f.s, w, tmp), y = this.#water(f.s, P.y); f.pos.set(P.x, y, P.z); const a = this.path[Math.min(LONG - 1, (f.s / STEP) | 0)]; g.position.set(P.x, out > 0 ? Math.max(sea - 0.10 - out * 0.05, P.y + 0.03) : y - 0.015, P.z); g.rotation.set(0, Math.atan2(a[2], a[3]) + Math.cos(L.time * 13 + f.i * 2) * 0.55, out > 0 ? 0 : Math.sin(L.time * 9 + f.i) * 0.35, 'YXZ'); f.bones.tail.rotation.y = Math.sin(L.time * 34 + f.i) * 0.7; if (out < 0 && Math.random() < dt * 14) this.game.particles.splash(tmp.setY(y + 0.02), 2);
    if (out > 4.5 || f.s > (LONG - 3) * STEP) { g.visible = false; this.fish.splice(this.fish.indexOf(f), 1); if (!this.fish.length) { this.jump = { t: -0.9, n: 0, s: this.end + 2.6 }; } }
  }
  /** One of them comes up again, twice */
  #thanks(dt) {
    const J = this.jump, G = this.game, sea = SEA + this.level.tide.y; J.t += dt; if (!J.f) { J.f = makeFishlet(0); J.f.group.scale.setScalar(1.35); this.group.add(J.f.group); J.f.group.visible = false; } if (J.t < 0) return; const u = J.t / 0.75, o = this.#along(J.s, (J.n ? 0.8 : -0.6), tmp), a = this.path[Math.min(LONG - 1, (J.s / STEP) | 0)], k = (u - 0.5) * 1.1, x = o.x - a[3] * k, z = o.z + a[2] * k; if (!J.up) { J.up = true; G.particles.splash(new V(x, sea + 0.05, z), 14); G.audio.splash(); if (!J.n) this.#done(new V(x, sea + 0.8, z)); }
    J.f.group.visible = u < 1; J.f.group.position.set(x, sea - 0.08 + Math.sin(clamp(u) * PI) * 0.62, z); J.f.group.rotation.set(-Math.cos(clamp(u) * PI) * 1.0, Math.atan2(-a[3], a[2]), 0, 'YXZ'); J.f.bones.tail.rotation.y = Math.sin(J.t * 40) * 0.6; if (u >= 1) { G.particles.splash(new V(x, sea + 0.05, z), 12); J.up = false; J.t = -0.8; if (++J.n > 1) { this.group.remove(J.f.group); this.jump = null; } }
  }
  #done(at) { const G = this.game; this.gone = true; G.note('spit'); this.earn(10, 'All five are back in the sea', at); G.audio.gain(6); G.particles.sparkle(at, 20); this.cat.happy = 3; }
}
