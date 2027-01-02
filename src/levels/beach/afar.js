import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle, TAU } from '../../core/util.js';
import { makeGull } from '../../entities/shore.js';
import { makePelican, makeWhale } from '../../entities/afar.js';
import { makeOsprey } from '../../entities/shorebirds.js';
import { Toy } from '../toy.js';
import { SEA, from, outAt, seabed, shoreZ } from './layout.js';
import { seaward } from './island.js';

// Far away, and nothing to do with the cat: pelicans that fall into the sea after fish, gulls, the osprey with its nest on the old windmill, and now and then a whale. Whoever stands still, watches the water and sees it jump gets something for that.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random();

/** So long a jumping whale has to be watched, in seconds */
export const SEEN = 0.7;
const [GX, GZ] = from('dock', 38, -26), F = new THREE.Frustum(), M4 = new THREE.Matrix4();

export class Afar extends Toy {
  constructor(level) {
    super(level, 'whale'); const S = level.scene; this.mid = 0;
    this.pelicans = Array.from({ length: 3 }, (_, i) => { const b = makePelican(); Object.assign(b, { i, pos: new V(-150 - i * 5, SEA + 5, -90), state: 'line', t: 0, yaw: Math.PI / 2 }); b.group.scale.setScalar(1.15); S.add(b.group); return b; }); this.lead = -150; this.way = 1; this.plunge = rnd(6, 14);
    this.gulls = Array.from({ length: 3 }, (_, i) => { const b = makeGull(); Object.assign(b, { o: i * 2.1, pos: new V(20, SEA + 12, -30) }); b.group.traverse((o) => { o.castShadow = false; }); S.add(b.group); return b; });
    this.osprey = Object.assign(makeOsprey(), { pos: level.nest.clone(), state: 'nest', t: 12, yaw: 2.4, a: 0 }); this.osprey.group.scale.setScalar(1.12); S.add(this.osprey.group);
    this.whale = Object.assign(makeWhale(), { state: 'down', t: 42 }); this.whale.group.scale.setScalar(12.5); this.whale.group.visible = false; this.whale.group.rotation.order = 'YXZ'; S.add(this.whale.group); this.foam = this.#patch(); S.add(this.foam);
  }
  /** White water that stays for a while where the whale has come down. */
  #patch() { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 0 }, uNoise: this.level.shared.uNoise, uTime: this.level.shared.uTime }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vP; uniform float uA, uTime; uniform sampler2D uNoise; void main(){ float n = texture2D(uNoise, vP*.9 + uTime*.01).g*.6 + texture2D(uNoise, vP*2.3).r*.4, r = length(vP); float a = smoothstep(1., .35, r + (n-.5)*.9)*smoothstep(.62 - uA*.45, .78 - uA*.3, n + uA*.2)*min(1., uA*1.6); gl_FragColor = vec4(vec3(.93,.96,.97), a*.85); }' })); m.visible = false; m.renderOrder = 2; return m; }
  /** Somebody keeps watch, or no longer does: the next one comes soon, where it can be seen, and until it has been seen others follow. */
  /** For others that come by: a place in deep water that is in the picture, not nearer than `from`, with the ground at least as far down as `deep`. And this whale stays away for so long */
  place(w, from, deep) { return this.#ahead(w, from, deep); }
  hold(secs) { const w = this.whale; if (w.state === 'down') w.t = Math.max(w.t, secs); }
  call(on = true) { const w = this.whale; w.call = on; if (on && w.state === 'down') { w.seen = 0; w.t = Math.min(w.t, 5); } }
  update(dt) { const cat = this.game.player.pos; if (dt > 0) { this.still = this.was && Math.hypot(cat.x - this.was.x, cat.z - this.was.z) < 0.8 * dt ? (this.still || 0) + dt : 0; (this.was ||= new V()).copy(cat); } this.#line(dt, cat); this.#birds(dt); this.#hawk(dt, cat); this.#hump(dt, cat); }
  /** They glide in a row just above the swell, beat together, and one after the other sees something and falls. */
  #line(dt, cat) {
    const L = this.level, T = L.time, y0 = SEA + L.tide.y; this.mid = clamp(cat.x, -1840, 330); this.lead += this.way * 8.2 * dt; const off = this.lead - this.mid; if (Math.abs(off) > 420) this.lead = this.mid + Math.sign(off) * 175; if (Math.abs(off) > 175) { this.way = -Math.sign(off); this.sweep = rnd(50, 74); } this.plunge -= dt; const out = this.sweep || 58;
    for (const b of this.pelicans) {
      b.t += dt; const x = this.lead - this.way * b.i * 5.5, tx = x, z = shoreZ(x) - out - b.i * 1.2 - Math.max(0, Math.abs(x - this.mid) - 90) * 0.5, y = y0 + 4.2 + Math.sin(T * 0.21 + this.lead * 0.02) * 2.4;
      if (b.state === 'line') { tmp.set(tx, y + Math.sin(T * 0.8 + b.i) * 0.2, z); const k = b.back ? 1.1 : 6; b.pos.x = damp(b.pos.x, tmp.x, k, dt); b.pos.y = damp(b.pos.y, tmp.y, k, dt); b.pos.z = damp(b.pos.z, tmp.z, k, dt); if (b.back && b.pos.distanceTo(tmp) < 2) b.back = false; b.yaw = dampAngle(b.yaw, this.way > 0 ? Math.PI / 2 : -Math.PI / 2, 1.6, dt); b.tip = damp(b.tip || 0, 0, 3, dt); b.pose(dt, { beat: b.back || Math.sin(T * 0.42 + b.i * 0.35) > 0.45 ? 1 : 0 }); if (this.plunge < 0 && !b.back && Math.abs(b.pos.x - this.mid) < 85) { this.plunge = rnd(16, 34); b.state = 'climb'; b.t = 0; } }
      else if (b.state === 'climb') { b.pos.y += 3.4 * dt; b.pos.x += Math.sin(b.yaw) * 6 * dt; b.yaw += 0.9 * dt; b.tip = damp(b.tip, -0.35, 3, dt); b.pose(dt, { beat: 1 }); if (b.t > 2.4) { b.state = 'dive'; b.t = 0; b.vy = 0; } }
      else if (b.state === 'dive') { b.vy += 11 * dt; b.pos.y -= b.vy * dt; b.pos.x += Math.sin(b.yaw) * 3 * dt; b.pos.z += Math.cos(b.yaw) * 3 * dt; b.tip = damp(b.tip, 1.35, 7, dt); b.pose(dt, { dive: 1 }); if (b.pos.y < y0 + 0.1) { b.state = 'swim'; b.t = 0; const d = Math.hypot(b.pos.x - cat.x, b.pos.z - cat.z); this.game.particles.burst(46, tmp.copy(b.pos).setY(y0), () => { const a = rnd(0, TAU), v = rnd(0.3, 2.6); return { vx: Math.sin(a) * v, vy: rnd(2, 6.5), vz: Math.cos(a) * v, g: -10, life: rnd(0.7, 1.2), size: rnd(0.10, 0.30), r: 0.95, gr: 0.98, b: 1, a: 0.85 }; }); if (d < 90) this.level.later(d / 340, () => { this.game.audio.hiss({ f0: 700, f1: 2200, t: 0.4, g: 0.12 * smooth(95, 15, d), q: 0.5, wet: 1 }); }); } }
      else { b.tip = damp(b.tip, 0, 5, dt); b.pos.y = damp(b.pos.y, y0 + 0.08, 6, dt); b.pose(dt, { dive: b.t < 4 ? 1 : 0, beat: b.t > 4 ? 1 : 0 }); if (b.t > 5) { b.state = 'line'; b.back = true; } }
      b.group.position.copy(b.pos); b.group.rotation.set(b.tip || 0, b.yaw, 0, 'YXZ');
    }
  }
  #birds(dt) { const t = this.level.time; for (const b of this.gulls) { const a = t * 0.12 + b.o, r = 15 + Math.sin(b.o * 3) * 6, x = GX + Math.cos(a) * r * 1.7, z = GZ + Math.sin(a) * r, dx = x - b.pos.x, dz = z - b.pos.z; b.pos.set(x, SEA + 9.5 + Math.sin(t * 0.37 + b.o) * 2.2 + b.o, z); b.group.position.copy(b.pos); if (dx || dz) b.group.rotation.set(0.1, Math.atan2(dx, dz), -0.26, 'YXZ'); b.pose(dt, { wings: 1, fast: Math.sin(t * 0.5 + b.o * 2) > 0.1 ? 8 : 0.9, legs: 1 }); } }
  /** Sits on the nest, looks down on everybody, goes for a round over the ponds, and comes back. */
  #hawk(dt, cat) {
    const o = this.osprey, L = this.level, N = L.nest; o.t -= dt; const near = Math.hypot(cat.x - N.x, cat.z - N.z); if (o.state === 'nest') { o.pos.copy(N); const a = Math.atan2(cat.x - N.x, cat.z - N.z); if (near < 16) o.yaw = dampAngle(o.yaw, a, 1.2, dt); o.pose(dt, { yaw: near < 40 ? clamp(wrapAngle(a - o.yaw), -1.2, 1.2) : Math.sin(L.time * 0.3) }); if (near < 11 && !o.cried) { o.cried = true; for (let i = 0; i < 6; i++) this.game.audio.tone({ f: 2500 + i * 60, f1: 2100, t: 0.12, g: 0.035, delay: i * 0.19, wet: 1 }); } if (near > 20) o.cried = false; if (o.t < 0) { o.state = 'up'; o.t = rnd(26, 40); o.a = Math.PI; o.k = 0; } }
    else { o.k += dt; const back = o.t < 0, R = 17, sp = 0.36; o.a += sp * dt; tmp.set(N.x + 6 + Math.cos(o.a) * R, N.y + 9 + Math.sin(L.time * 0.3) * 2, N.z - 26 + Math.sin(o.a) * R); if (back) tmp.copy(N).setY(N.y + 0.1 + Math.min(4, o.pos.distanceTo(N) * 0.18)); const dx = tmp.x - o.pos.x, dy = tmp.y - o.pos.y, dz = tmp.z - o.pos.z, d = Math.hypot(dx, dy, dz) || 1, v = Math.min(7.5, d * 1.4 + 1) * smooth(0, 1.2, o.k); o.pos.x += (dx / d) * v * dt; o.pos.y += (dy / d) * v * dt; o.pos.z += (dz / d) * v * dt; if (Math.hypot(dx, dz) > 0.2) { const w = Math.atan2(dx, dz), turn = wrapAngle(w - o.yaw); o.yaw = dampAngle(o.yaw, w, 3, dt); o.bank = damp(o.bank || 0, clamp(-turn * 1.2, -0.5, 0.5), 3, dt); } o.pose(dt, { fly: back && d < 1.6 ? 0.2 : 1, beat: o.k < 4 || back || Math.sin(L.time * 0.5) > 0.6 ? 1 : 0 }); if (back && d < 0.35) { o.state = 'nest'; o.t = rnd(35, 60); o.bank = 0; } }
    o.group.position.copy(o.pos); o.group.rotation.set(0, o.yaw, o.bank || 0, 'YXZ');
  }
  /** A humpback on its way past, out where the water turns blue: it breathes once or twice, and then it jumps. */
  #hump(dt, cat) {
    const w = this.whale, g = w.group, L = this.level, y0 = SEA + L.tide.y, P = this.game.particles, A = this.game.audio; w.t -= dt; const white = (n, x, z, wide, up, size) => P.burst(n, tmp.set(x, y0, z), () => { const a = rnd(0, TAU), v = rnd(0.1, 1) * wide; return { x: x + Math.sin(a) * v * 0.7, z: z + Math.cos(a) * v * 0.7, vx: Math.sin(a) * v, vy: rnd(0.2, 1) * up, vz: Math.cos(a) * v, g: -9, drag: 0.25, life: rnd(1.4, 2.8), size: size * rnd(0.5, 1.3), grow: size * 0.35, r: 0.96, gr: 0.98, b: 1, a: 0.62 }; });
    if (this.foam.visible) { const u = this.foam.material.uniforms.uA; u.value -= dt * 0.055; this.foam.scale.multiplyScalar(1 + dt * 0.035); this.foam.position.y = y0 + 0.05; if (u.value < 0.02) this.foam.visible = false; }
    if (w.state === 'down') { if (w.t > 0) return; if (this.game.hud.open && !w.call) { w.t = 3; return; } /* not while she is listening to somebody: nobody looks at the sea then */ if (!(w.call && this.#ahead(w)) && !this.#deep(cat, w)) { w.t = 8; return; } w.yaw = rnd(0, TAU); w.state = 'blow'; w.t = 9; w.blew = 0; }
    if (w.state === 'blow') { const k = 9 - w.t; if (k > w.blew * 3.6) { w.blew++; const x = w.x - Math.sin(w.yaw) * (14 - w.blew * 4), z = w.z - Math.cos(w.yaw) * (14 - w.blew * 4); P.burst(26, tmp.set(x, y0 + 0.5, z), () => ({ vx: rnd(-0.5, 0.5), vy: rnd(3, 8.5), vz: rnd(-0.5, 0.5), g: -4.2, drag: 0.9, life: rnd(1.6, 2.8), size: rnd(0.8, 1.7), grow: 0.9, r: 0.97, gr: 0.98, b: 1, a: 0.42 })); } if (w.t < 0) { w.state = 'jump'; w.t = 0; w.v = 14.6; w.y = -8.5; w.roll = 0; w.hit = false; w.out = false; w.seen = 0; g.visible = true; } return; }
    if (w.state === 'jump') {
      const T = (w.T = (w.T || 0) + dt); w.v -= 9.3 * dt * (w.y > -3 ? 1 : 0.35); w.y += w.v * dt; const u = smooth(0.2, 3.1, T), lean = lerp(1.32, -0.12, smooth(0.9, 3.0, T)); w.roll = u * 2.5; const X = w.x + Math.sin(w.yaw) * T * 3.4, Z = w.z + Math.cos(w.yaw) * T * 3.4; g.position.set(X, y0 + w.y, Z); g.rotation.set(-lean, w.yaw, w.roll); w.pose(dt, { flap: smooth(0.5, 1.5, T), bend: 0.4 + 0.3 * Math.sin(T * 1.7) });
      if (w.out && !w.hit && this.#watched(g.position)) w.seen += dt; if (!w.out && w.y > -3.5) { w.out = true; white(70, X, Z, 5, 9, 1.0); } if (w.v > 0 && Math.random() < dt * 30) white(2, X, Z, 3, 3, 0.8);
      if (!w.hit && w.v < 0 && w.y < 1.6) { w.hit = true; if (w.seen > SEEN) this.level.later(0.7, () => { const first = !this.count; this.earn(first ? 12 : 4, first ? 'You saw a whale jump' : 'Another whale', this.game.player.pos); this.count = (this.count || 0) + 1; }); const s = 3; white(190, X + Math.sin(w.yaw) * s, Z + Math.cos(w.yaw) * s, 11, 15, 1.5); this.foam.position.set(X + Math.sin(w.yaw) * s, y0 + 0.05, Z + Math.cos(w.yaw) * s); this.foam.scale.set(9, 1, 9); this.foam.material.uniforms.uA.value = 1; this.foam.visible = true; const d = tmp2.set(X, y0, Z).distanceTo(this.game.camera.position); L.later(d / 340, () => { A.tone({ f: 74, f1: 34, t: 1.1, g: 0.34, a: 0.02, wet: 1 }); A.hiss({ f0: 300, f1: 110, t: 1.6, g: 0.22, q: 0.6, type: 'lowpass', wet: 1 }); A.hiss({ f0: 900, f1: 400, t: 2.2, g: 0.04, q: 0.5, delay: 0.25 }); }); }
      if (w.y < -9) { w.state = 'down'; w.t = w.call && w.seen <= SEEN ? rnd(5, 9) : rnd(60, 100) - 9; w.T = 0; g.visible = false; this.jumps = (this.jumps || 0) + 1; }
    }
  }
  /** A place in deep water, straight out from the cat. On the shallow sides of the island there is none that could still be seen. */
  #deep(cat, w) { const q = tmp2.copy(cat); let far = 0; q.x += rnd(-75, 75); for (; far < 640; far += 8) { const u = outAt(q.x, q.z); if (u > 212 && seabed(q.x, q.z, u) < -8) { w.x = q.x; w.z = q.z; return true; } const [a, b] = seaward(q.x, q.z); q.x += a * 8; q.z += b * 8; } return false; }
  /** The nearest one that is in the picture right now. */
  #ahead(w, from = 200, deep = -8) { const c = this.game.camera, d = c.getWorldDirection(new V()), a = Math.atan2(d.x, d.z); for (let i = 0; i < 60; i++) { const b = a + rnd(-0.3, 0.3), r = from + i * 7, x = c.position.x + Math.sin(b) * r, z = c.position.z + Math.cos(b) * r, u = outAt(x, z); if (u < 120 || seabed(x, z, u) > deep || !this.#sees(tmp2.set(x, SEA + 4, z))) continue; w.x = x; w.z = z; return true; } return false; }
  /** Does she look at it, and not just run past while it is somewhere in the picture? She has to be still for a moment, and it has to be more or less in the middle */
  #watched(at) { if (!(this.still > 0.8)) return false; const c = this.game.camera, d = c.getWorldDirection(tmp2); return Math.abs(wrapAngle(Math.atan2(at.x - c.position.x, at.z - c.position.z) - Math.atan2(d.x, d.z))) < 0.42 && this.#sees(at); }
  /** Is this place in the picture, with nothing in front of it? */
  #sees(at) { const G = this.game, c = G.camera, L = this.level; if (G.state !== 'play' || L.indoors(G.player) > 0.3) return false; F.setFromProjectionMatrix(M4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); if (!F.containsPoint(at)) return false; const p = c.position, y = Math.max(at.y, SEA + 3); for (let k = 1; k < 24; k++) { const t = (k / 24) ** 1.6; if (L.heightAt(lerp(p.x, at.x, t), lerp(p.z, at.z, t)) > lerp(p.y, y, t)) return false; } return !G.rig.walls?.between(p, tmp.lerpVectors(p, at, Math.min(1, 70 / p.distanceTo(at)))); }
}
