import * as THREE from 'three';
import { clamp, damp, lerp, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { makeBubble, WIDE, HIGH } from '../../../entities/bubble.js';
import { SEA } from '../layout.js';
import { SWIM } from './beasts.js';
import { edge } from './ground.js';
import { soon } from './pace.js';

// The whale calf wants to jump and cannot do it yet: it gets its nose out of the water and falls back. With somebody beside it it gets faster, and in its wake she gets faster, too. So they go down together beyond the edge of the reef and come up as fast as they can, three times,
// and the third time both of them are out in the air. That is the only moment of the dive that is seen from above: for a few seconds the island is there again (Dive.above), and the two of them jump in front of it.

const V3 = THREE.Vector3, v = new V3(), w = new V3(), R = (a, b) => a + (b - a) * Math.random(), DEEP = -32, NEAR = 5.2, G0 = 9.8;
/** How wide the three of them wind on the way up */
const WIND = [2.2, 3.6, 4.6], UP = [3.4, 6.4, 8.8];

export class Leap {
  constructor(dive) { this.dive = dive; this.game = dive.game; this.float = dive.float; this.W = dive.reef.beasts.whales; this.state = 'idle'; this.t = 0; this.p = 0; this.v = new V3(); this.o = new V3(); this.tired = 0; }
  get done() { return this.game.noted('leap'); }
  get known() { return this.game.noted('lp0'); }
  get open() { return this.known && !this.done; }
  get n() { const G = this.game; return G.noted('lp2') ? 2 : G.noted('lp1') ? 1 : 0; }
  /** It has the calf now, and nothing else may move it. */
  get busy() { return this.state !== 'idle'; }
  get rising() { return this.state === 'up'; }
  next() { const s = this.state; return s === 'down' ? 'Follow it down' : s === 'turn' || s === 'up' ? 'Up, as fast as you can, and stay beside it' : this.W.state === 'rest' || this.W.state === 'home' ? 'Swim to the calf, beyond the edge of the reef, and go down with it' : 'The whales are on their way to the edge of the reef. Wait for them there'; }
  get mark() { return this.busy ? (this.state === 'down' ? { pos: this.W.calf.p, label: 'The calf' } : null) : this.W.near ? { pos: this.W.calf.p, label: 'The calf' } : { pos: v.set(10, -12, -52).clone(), label: 'The edge' }; }
  /** Where the water is deep enough, and the mother is not in the way. */
  #ready(far) { const c = this.W.calf.p, f = this.float.c; return this.W.state === 'rest' && f.z < edge(f.x) + 9 && c.distanceTo(f) < far; }
  target() { return this.busy || !this.known || this.tired > 0 || this.dive.sit || !this.#ready(9.5) ? null : { pos: v.copy(this.W.calf.p).lerp(this.float.c, 0.75), label: this.done ? 'Jump with the calf' : 'Go down with the calf', act: () => this.#down() }; }
  reset() { this.#stop(); this.tired = 2; this.shown = false; }
  #stop() { const F = this.float; if (this.pace) { F.pace = this.pace; this.pace = null; } if (this.bar) { this.bar = false; this.game.hud.timer(null); } this.W.lead = null; this.state = 'idle'; this.t = 0; this.v.set(0, 0, 0); }
  #set(s) { this.state = s; this.t = 0; }
  #take() { const c = this.W.calf, s = Math.sin(c.yaw) * c.speed, k = Math.cos(c.yaw) * c.speed; this.v.set(s, 0, k); this.W.visit = 0; this.W.cool = 6; this.W.lead = (dt) => this.#move(dt); }

  update(dt) {
    this.t += dt; this.tired = Math.max(0, this.tired - dt); if (this.busy) return; if (!this.known && !this.shown && !this.dive.sit && this.#ready(13) && this.W.state === 'rest' && this.W.rest > 3 && this.float.c.z < edge(this.float.c.x) + 3) { this.shown = true; this.#take(); this.#set('try'); this.part = 0; const a = Math.atan2(this.W.calf.p.x - this.float.c.x, this.W.calf.p.z - this.float.c.z); this.o.set(this.float.c.x + Math.sin(a) * 6.5, -9, Math.min(this.float.c.z + Math.cos(a) * 6.5, edge(this.float.c.x) - 5)); }
  }
  /** The jump above the water, made while she is still on her way down here (Dive.#make): the first picture of it has nothing to wait for. */
  async ready(rest) { this.air = new Air(this); for (const o of [this.air.whale, this.air.ball.mesh]) { await rest(); soon(this.game, o, this.dive.level.scene); } }
  #down() {
    const F = this.float, m = this.W.mother.p; this.#take(); this.#set('down'); const s = F.c.x > m.x ? 1 : -1, x = clamp(m.x + s * 17, -44, 44); this.o.set(x, DEEP, edge(x) - 15); this.game.audio.trill(); this.dive.call(this.W.calf.p); this.lost = 0; this.level = this.done ? 2 : this.n;
  }

  /** The calf, as long as it has somebody with it. */
  #move(dt) {
    const c = this.W.calf, F = this.float, V = this.v, q = c.p.distanceTo(F.c), s = this.state, o = this.o; let grip = 1.8; this.W.rest = Math.min(this.W.rest, 60);
    if (s === 'try') { // All by itself: up, and a nose in the air
      if (this.part === 0) { w.copy(o).sub(c.p); const l = w.length(); V.lerp(w.setLength(Math.min(4.2, 0.8 + l)), 1 - Math.exp(-1.6 * dt)); if (l < 1.8 || this.t > 11) { this.part = 1; this.t = 0; } } else if (this.part === 1) { V.lerp(w.set(0, 5.2, 0), 1 - Math.exp(-2.2 * dt)); if (c.p.y > -1.6) { this.part = 2; this.fall = 3.0; this.wet = false; } } else if (this.#arc(dt, 3)) { this.game.note('lp0'); this.dive.level.log?.began('dq_leap'); this.tired = 1.5; this.W.cool = 0; this.#stop(); }
    } else if (s === 'down') {
      w.set(o.x, Math.max(o.y, Math.min(c.p.y, F.c.y) - 9), o.z).sub(c.p); const l = Math.hypot(o.x - c.p.x, o.y - c.p.y, o.z - c.p.z), wait = smooth(13, 7, q); V.lerp(w.setLength((0.4 + 4.6 * wait) * smooth(0.3, 3, l + 0.4)), 1 - Math.exp(-grip * dt)); this.lost = q > 22 ? this.lost + dt : 0; if (this.lost > 6 || this.t > 60) { this.tired = 2; this.#stop(); return; }
      if (l < 3.2 && q < 6.5 && F.c.y < DEEP + 9) { this.#set('turn'); this.pace = F.pace; this.dive.call(c.p); this.ang = Math.atan2(c.p.z - o.z, c.p.x - o.x); this.p = 0; if (this.level === 2) this.W.up = -0.5; /* the mother comes up as well, and looks */ }
    } else if (s === 'turn') { V.multiplyScalar(Math.exp(-1.5 * dt)); V.y = damp(V.y, 1.2, 1.4, dt); if (this.t > 1.1) { this.#set('up'); this.high = c.p.y; } }
    else if (s === 'up') {
      // Whoever is beside it makes it faster, and it makes her faster
      const by = q < NEAR, k = (this.p = clamp(this.p + dt * (by ? 0.30 : q < 8 ? -0.05 : -0.4))), r = WIND[this.level] * smooth(0, 1.2, this.t), vy = lerp(3.9, 8.6, k) * lerp(1, 0.55, smooth(6, 12, q)); this.ang += (dt * vy) / 7.5; w.set(o.x + Math.cos(this.ang) * r, 0, o.z + Math.sin(this.ang) * r); V.x = damp(V.x, (w.x - c.p.x) * 1.5, 3, dt); V.z = damp(V.z, (w.z - c.p.z) * 1.5, 3, dt); V.y = damp(V.y, vy, 2.5, dt); F.pace = [lerp(3.4, 6.2, k), lerp(5.8, 9.8, k)];
      this.bar = true; this.game.hud.timer(Math.max(0.01, k), Math.max(1, Math.ceil(-c.p.y)), by ? 'Meters to go' : 'Stay beside it'); if ((this.fizz = (this.fizz || 0) - dt) < 0) { this.fizz = 0.07; this.dive.fizz(c.p, 2, 0.9); this.dive.fizz(F.c, 1, 0.5); }
      if (q > 19 && this.t > 3) { this.tired = 2; this.#stop(); return; }
      if (c.p.y > -2.4) { const good = k > 0.55 && q < 9; this.game.hud.timer(null); this.bar = false; this.good = good; F.pace = this.pace; this.pace = null; if (good && this.level === 2) { this.#set('air'); this.dive.above(this.air); return; } this.#set('jump'); this.fall = UP[good ? this.level : 0]; this.wet = false; }
    } else if (s === 'jump') { if (this.#arc(dt, this.fall)) this.#landed(); }
    else if (s === 'air') { if (c.p.y > -0.6) V.y = 0; } // the rest of it is seen from above
    // She is beside it, not on top of it: that is also where one sees both of them
    if (s === 'turn' || s === 'up') { w.copy(V).normalize(); v.copy(F.c).sub(c.p); const a = v.dot(w); v.addScaledVector(w, -a); let d = v.length(); if (Math.abs(a) < 4 && d < 2.5) { if (d < 0.1) { v.set(Math.cos(this.game.rig.yaw), 0, -Math.sin(this.game.rig.yaw)); d = 1; } F.v.addScaledVector(v, (((2.5 - d) * 9) / d) * dt); F.c.addScaledVector(v, (Math.min(0.06, (2.5 - d) * 1.6 * dt)) / d); } }
    c.p.addScaledVector(V, dt); const h = Math.hypot(V.x, V.z), l = V.length(); c.speed = l; if (h > 0.35) c.yaw += wrapAngle(Math.atan2(V.x, V.z) - c.yaw) * (1 - Math.exp(-2.4 * dt)); const pitch = l > 0.25 ? clamp(-Math.atan2(V.y, Math.max(0.05, h)), -1.3, 1.2) : 0; c.pitch = damp(c.pitch, s === 'jump' || this.part === 2 && s === 'try' ? Math.max(-1.25, pitch) : pitch, s === 'up' ? 3.4 : 1.7, dt); c.roll = damp(c.roll, s === 'up' ? 0.5 * Math.sin(this.ang * 2) : 0, 1, dt); c.beat = 1.4 + l * 0.85; c.B.value.y = 0.95; c.B.value.z = 0.4 + 0.3 * Math.sin(this.t);
  }
  /** Out of the water and back into it, as far as one sees it from below. True when it is over. */
  #arc(dt, v0) {
    const c = this.W.calf, V = this.v; if (!this.go) { this.go = true; V.y = v0; V.x = Math.sin(c.yaw) * 1.6; V.z = Math.cos(c.yaw) * 1.6; } if (c.p.y > -1.7) { V.y -= G0 * dt * 0.8; if (!this.wet && V.y > 0) { this.wet = true; this.dive.foam(c.p, 0.6 + v0 * 0.06); } } else if (V.y < 0) { if (this.wet) { this.wet = false; this.back = 0; this.dive.foam(c.p, 0.5 + v0 * 0.16); const q = c.p.distanceTo(this.float.c); if (v0 > 5 && q < 12) { w.copy(this.float.c).sub(c.p).setY(-1).normalize(); this.float.v.addScaledVector(w, 2.2); this.float.jolt = 2; } } V.y = damp(V.y, -0.6, 1.5, dt); this.back = (this.back || 0) + dt; if (this.back > 1.9) { this.go = false; return true; } } return false;
  }
  #landed() {
    const G = this.game, L = this.dive.level, n = this.level; this.W.visit = 0.01; this.W.look = 0; this.W.told = true; this.W.ang = Math.atan2(this.W.calf.p.z - this.float.c.z, this.W.calf.p.x - this.float.c.x); this.tired = 3; if (!this.good) G.hud.hint('It needs you beside it all the way up', 4); else if (!this.done) { G.note(n ? 'lp2' : 'lp1'); G.player.happy = 2; G.fulfill('dleap', 4, n ? 'All the way out of the water' : 'Half out of the water', this.W.calf.p); L.log?.moved('dq_leap'); } this.#stop();
  }
  /** They have been up in the air, and are back. */
  flown() {
    const G = this.game, W = this.W, F = this.float, first = !this.done; W.calf.p.set(F.c.x + 3.6, F.c.y - 1.5, F.c.z - 3.4); W.calf.yaw = -2; W.calf.pitch = 0.5; this.dive.foam(W.calf.p, 1.7); this.dive.foam(F.c, 0.7); F.jolt = 2.5; G.player.happy = 3; this.#stop(); W.visit = 0.01; W.look = 0; W.told = true; W.ang = Math.atan2(-3.4, 3.6); this.tired = 12; G.note('leap'); G.fulfill('dleap', first ? 20 : 4, first ? 'Both of them, out of the water' : 'Out of the water again', F.c); if (first) { this.dive.level.log?.ended('dq_leap'); } G.particles.hearts(v.copy(F.c).setY(F.c.y + 0.5), 6); this.dive.call(W.mother.p);
  }
}

/** The jump, as it looks from a boat: her bubble and the calf, with the island behind them. `t` runs slower than the world. */
class Air {
  constructor(leap) { this.leap = leap; this.dive = leap.dive; this.game = leap.game; this.level = leap.dive.level; this.t = 0; this.c = new V3(); this.b = new V3(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.#make(); }
  #make() {
    const T = this.dive.things.whale, L = this.level, B = (this.B = { value: new THREE.Vector4(0, 0.8, 0.5, 1) }), m = new THREE.MeshStandardMaterial({ map: T.map, color: 0xb4bcc2, roughness: 0.25, envMapIntensity: 0.8 }); m.onBeforeCompile = (s) => { s.uniforms.uB = B; s.vertexShader = 'uniform vec4 uB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWIM.whale); }; m.customProgramCacheKey = () => 'whaleabove';
    this.whale = new THREE.Mesh(this.leap.W.calf.lods[0], m); this.whale.scale.setScalar(0.36); this.whale.rotation.order = 'YXZ'; this.whale.castShadow = false; this.whale.frustumCulled = false; this.ball = makeBubble({ env: 'vec3 around(vec3 d){ return mix(mix(vec3(.10,.38,.44), vec3(.62,.84,.92), smoothstep(-.12, .06, d.y)), vec3(.22,.48,.86), smoothstep(.05, .9, d.y))*1.15; }', sun: L.sunDir.toArray() }); this.ball.mesh.castShadow = false; this.ball.U.uOn.value = 1; this.ball.mesh.scale.setScalar(WIDE);
    for (const o of [this.whale, this.ball.mesh]) { o.visible = false; o.userData.noWall = true; L.scene.add(o); }
  }
  begin() {
    const G = this.game, L = this.level; this.t = 0; this.out = this.cat = this.in = this.dip = false; this.y0 = SEA + L.tide.y; this.at = { x: 28, z: -222 }; for (const o of [this.whale, this.ball.mesh]) o.visible = true; this.ball.U.uOn.value = 1; this.#place(0); this.film(0); L.see(G.camera.position);
  }
  end() { this.whale.visible = this.ball.mesh.visible = false; }
  /** dt: of the world. Returns true when it is over. */
  step(dt, p) {
    const G = this.game, L = this.level, t0 = this.t; this.t += dt * 0.62; this.#place(dt); const { c, b, y0 } = this, u = this.t, P = G.particles; p.pos.copy(b); p.pos.y -= HIGH; p.vel.set(0, 0, 0); p.yaw = this.yaw + 0.25; p.pose = 'float'; p.grounded = false; p.model.paddle = 0.9; p.speed = p.hostSpeed = 0; this.ball.mesh.position.copy(b); this.ball.U.uT.value += dt; this.ball.U.uWob.value = 0.5 + 0.9 * Math.exp(-3 * Math.max(0, u - 0.2));
    if (!this.out && c.y > y0 - 2.1) { this.out = true; this.#white(190, c.x, c.z, 3.2, 7, 0.3); L.water.ripple(c.x, c.z, 2); G.audio.splash(); G.audio.hiss({ f0: 500, f1: 1800, t: 0.9, g: 0.16, q: 0.5, wet: 1 }); } if (!this.cat && b.y > y0) { this.cat = true; this.#white(60, b.x, b.z, 1.6, 5, 0.17); L.water.ripple(b.x, b.z, 1.2); G.audio.trill(); } if (this.out && !this.in && Math.random() < dt * 70) P.emit({ x: c.x + R(-1, 1), y: c.y + R(-1.6, 0.4), z: c.z + R(-1, 1), vx: R(-0.6, 0.6), vy: R(-0.5, 0.8), vz: R(-0.6, 0.6), g: -6, life: 1, size: R(0.04, 0.12), r: 0.96, gr: 0.98, b: 1, a: 0.8 });
    if (!this.in && u > 1 && c.y < y0 + 0.8) { this.in = true; this.#white(420, c.x, c.z, 5.5, 8.5, 0.38); L.water.ripple(c.x, c.z, 2.4); const f = L.afar?.foam; if (f) { f.position.set(c.x, y0 + 0.05, c.z); f.scale.set(4.5, 1, 4.5); f.material.uniforms.uA.value = 1; f.visible = true; } G.audio.tone({ f: 96, f1: 42, t: 0.9, g: 0.3, a: 0.01, wet: 1 }); G.audio.hiss({ f0: 420, f1: 140, t: 1.3, g: 0.22, q: 0.6, type: 'lowpass', wet: 1 }); } if (!this.dip && u > 1 && b.y < y0) { this.dip = true; this.#white(70, b.x, b.z, 1.8, 4.5, 0.18); G.audio.splash(); }
    return this.dip && this.in && t0 > 2.28;
  }
  /** Where both of them are. They come up side by side, she nearer to the camera, and fly the same way. */
  #place(dt) {
    const u = this.t, yaw = (this.yaw = 1.15), y = (v0, k) => this.y0 - 3.2 + v0 * k - 0.5 * G0 * k * k, { c, b } = this, sx = Math.sin(yaw), sz = Math.cos(yaw), d = (u - 1.1) * 3.1; c.set(this.at.x + sx * d, y(11.6, u), this.at.z + sz * d); const k = Math.max(0, u - 0.1); b.set(this.at.x + sx * (d + 0.5) - sz * -3.0, y(11.1, k), this.at.z + sz * (d + 0.5) - sx * 3.0); const turn = smooth(0.25, 2.1, u); this.whale.position.copy(c); this.whale.rotation.set(lerp(-1.25, 0.55, turn), yaw, 2.1 * smooth(0.35, 2.2, u) - 0.25); this.B.value.x += dt * 5; this.B.value.z = lerp(0.2, 0.95, smooth(0.3, 1.1, u));
  }
  /** From a few meters off, low over the water, toward the shore. */
  film() {
    const G = this.game, cam = G.camera, k = smooth(0, 2.4, this.t); v.set(this.at.x - 1.5 + 2.4 * k, this.y0 + 1.15 + 0.3 * k, this.at.z - 13.2 + 0.8 * k); cam.position.copy(v); w.set(this.at.x + (this.c.x - this.at.x) * 0.55, this.y0 + 1.0 + Math.max(0, this.c.y - this.y0) * 0.52, this.at.z); cam.fov = 54; cam.near = 0.1; cam.updateProjectionMatrix(); cam.lookAt(w); cam.updateMatrixWorld(); const r = G.rig; r.focus?.copy(w);
  }
  #white(n, x, z, wide, up, size) { this.game.particles.burst(n, w.set(x, this.y0, z), () => { const a = R(0, TAU), q = R(0.1, 1) * wide; return { x: x + Math.sin(a) * q * 0.45, z: z + Math.cos(a) * q * 0.45, vx: Math.sin(a) * q, vy: R(0.25, 1) * up, vz: Math.cos(a) * q, g: -8, drag: 0.25, life: R(1, 2), size: size * (0.16 + 1.1 * Math.random() ** 3), grow: size * 0.3, r: 0.96, gr: 0.98, b: 1, a: 0.62 }; }); }
}
