import * as THREE from 'three';
import { clamp, smooth, wrapAngle } from '../../core/util.js';
import { PLACE } from './world.js';
import { far } from './hull.js';
import { R } from '../planet/ball.js';

// The long way in a few seconds. The small world is 24 kilometers away, and nobody should have to hold a key for that long: Tern 2 turns toward it, flies there by herself and stops in front of it, and the same back to the ship, from wherever she is.
// It begins with a click on the small world or on the ship, by itself when she is on her way there anyway, and with B back to the ship.

const V = THREE.Vector3, v = new V(), u = new V(), w = new V(), N = 150, STOP = R + 420, BESIDE = 80, LOST = 150, OUT = 180;
const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);

export class Rush {
  constructor(level) {
    this.level = level; this.game = level.game; this.on = null; this.k = 0; this.may = { world: false, ship: false }; this.wait = 0; this.held = 0; const a = new Float32Array(N * 6), s = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const t = i * 2.39996, r = 5 + 42 * Math.sqrt((i + 0.5) / N), z = Math.random() * 400; for (let j = 0; j < 2; j++) { a.set([Math.cos(t) * r, Math.sin(t) * r, z], (i * 2 + j) * 3); s[i * 2 + j] = j; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('end', new THREE.BufferAttribute(s, 1)); this.u = { uGo: { value: 0 }, uK: { value: 0 } };
    this.lines = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float end; uniform float uGo, uK; varying float vA; void main(){ vec3 p = position; p.z = mod(p.z - uGo, 400.) - 60. + end*(4. + 46.*uK); vA = (1. - end*.9)*smoothstep(340., 220., p.z); gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.); }', fragmentShader: 'uniform float uK; varying float vA; void main(){ gl_FragColor = vec4(vec3(.62,.76,1.)*vA*uK*.55, 1.); }' })); this.lines.frustumCulled = false; this.lines.visible = false; this.lines.userData.noWall = true; level.scene.add(this.lines);
    const ok = (k) => () => !this.on && !level.world.dive && this.game.player.host === level.flight && this.may[k];
    level.spots.push({ pos: PLACE, r: R, near: 1e9, faint: true, on: ok('world'), label: () => 'Fly to Matti\u2019s World', act: () => this.go(PLACE, STOP) }, { pos: level.middle, r: 20, near: 1e9, faint: true, on: ok('ship'), label: () => 'Fly back to the Kittiwake', act: () => this.back() });
  }
  get free() { const L = this.level, F = L.flight; return !this.on && !L.world.dive && !F.held && this.game.player.host === F; }
  /** So far away from the ship that somebody might want to be back: the line with the key is there */
  get lost() { return this.free && this.level.flight.pos.distanceTo(this.level.middle) > LOST; }
  /** She looks straight at where she could fly: then a click means that, and nothing else */
  get aimed() { if (!this.free) return false; const F = this.level.flight; u.set(0, 0, 1).applyQuaternion(this.level.tern.group.quaternion); return [[this.may.world, PLACE], [this.may.ship, this.level.middle]].some(([may, p]) => may && v.subVectors(p, F.pos).normalize().dot(u) > 0.98); }
  back() { this.go(this.level.middle, BESIDE); }
  /** Nothing of the ship is in the way */
  #clear(to) { const F = this.level.flight; u.subVectors(to, F.pos).normalize(); for (const s of [3, 6, 10, 15, 21, 28, 36, 45, 56, 70, 90]) { w.copy(F.pos).addScaledVector(u, s); if (far(w) < 2.2) return false; for (const f of this.level.solids) if (f(w) < 2.2) return false; } return true; }
  go(to, stop) {
    if (!this.free) return; const L = this.level, F = L.flight, A = this.game.audio, from = F.pos.clone(), dir = from.clone().sub(to), l0 = dir.length(); if (l0 < stop + 20) return; dir.divideScalar(l0); L.beam.let(true); F.want = 0; const secs = 2.2 + 2.4 * smooth(200, 6000, l0), yaw = Math.atan2(-dir.x, -dir.z), pitch = Math.asin(clamp(dir.y, -1, 1)), y0 = F.yaw, p0 = F.pitch, TURN = 0.9; this.on = { t: 0 }; this.held = 0; A.whump(0.5); let hum = 0;
    F.held = (dt) => {
      const q = this.on, t = (q.t += dt), j = smooth(0, TURN, t), x = clamp((t - TURN * 0.6) / secs, 0, 1), k = ease(x), h = l0 * Math.pow(stop / l0, k); F.yaw = F.toYaw = y0 + wrapAngle(yaw - y0) * j; F.pitch = F.toPitch = p0 + (pitch - p0) * j; F.vel.set(0, 0, 0); F.push.set(0, 0, x > 0 && x < 0.9 ? 1 : 0); F.pos.copy(to).addScaledVector(dir, h); this.k = Math.sin(Math.PI * x) ** 2;
      if (this.k > 0.05) { this.game.rig.shake = Math.max(this.game.rig.shake || 0, this.k * 0.16); if ((hum -= dt) <= 0) { hum = 0.25; A.hiss({ f0: 220 + 420 * this.k, f1: 200 + 380 * this.k, t: 0.6, g: 0.07 * this.k, q: 0.5, type: 'lowpass' }); } }
      if (x >= 1) { F.held = null; this.on = null; this.k = 0; this.wait = 0; L.beam.wait = 0.3; F.room = 200; A.whump(0.3); }
    };
  }
  update(dt) {
    const L = this.level, F = L.flight, G = this.game, I = G.input; if ((this.wait -= dt) <= 0 && !this.on) { this.wait = 0.25; this.may.world = L.world.open && L.world.high > 1200 && this.#clear(PLACE); this.may.ship = F.pos.distanceTo(L.middle) > OUT; }
    if (this.lost && I.hit('map')) this.back(); else if (this.free && !L.beam.has && I.move.y > 0.5) { /* she is flying there anyway */ u.set(0, 0, 1).applyQuaternion(L.tern.group.quaternion); const d = F.pos.distanceTo(L.middle), at = (p) => v.subVectors(p, F.pos).normalize().dot(u) > 0.97, to = d > OUT && this.may.world && at(PLACE) ? 1 : d > 1200 && this.may.ship && at(L.middle) ? 2 : 0; this.held = to ? this.held + dt : 0; if (this.held > 0.5) to === 1 ? this.go(PLACE, STOP) : this.back(); } else this.held = 0;
    const c = G.camera; this.lines.visible = this.k > 0.01; if (this.lines.visible) { this.u.uK.value = this.k; this.u.uGo.value += dt * 620 * this.k; this.lines.position.copy(c.position); this.lines.quaternion.copy(L.tern.group.quaternion); }
  }
}
