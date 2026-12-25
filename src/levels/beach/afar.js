import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle, TAU } from '../../core/util.js';
import { makeGull } from '../../entities/shore.js';
import { makeOsprey, makePelican, makeWhale } from '../../entities/afar.js';
import { SEA, shoreZ } from './layout.js';

// Far away, and nothing to do with the cat: pelicans that fall into the sea after fish, gulls, the osprey with its nest on the old windmill, and now and then a whale.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random();

export class Afar {
  constructor(level) {
    this.level = level; this.game = level.game; const S = level.scene;
    this.pelicans = Array.from({ length: 3 }, (_, i) => { const b = makePelican(); Object.assign(b, { i, pos: new V(-150 - i * 5, SEA + 5, -60), state: 'line', t: 0, yaw: Math.PI / 2 }); b.group.scale.setScalar(1.15); S.add(b.group); return b; }); this.lead = -150; this.way = 1; this.plunge = rnd(6, 14);
    this.gulls = Array.from({ length: 3 }, (_, i) => { const b = makeGull(); Object.assign(b, { o: i * 2.1, pos: new V(20, SEA + 12, -30) }); b.group.traverse((o) => { o.castShadow = false; }); S.add(b.group); return b; });
    this.osprey = Object.assign(makeOsprey(), { pos: level.nest.clone(), state: 'nest', t: 12, yaw: 2.4, a: 0 }); this.osprey.group.scale.setScalar(1.25); S.add(this.osprey.group);
    this.whale = Object.assign(makeWhale(), { state: 'down', t: 42 }); this.whale.group.scale.setScalar(12.5); this.whale.group.visible = false; this.whale.group.rotation.order = 'YXZ'; S.add(this.whale.group); this.foam = this.#patch(); S.add(this.foam);
  }
  /** White water that stays for a while where the whale has come down. */
  #patch() { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 0 }, uNoise: this.level.shared.uNoise, uTime: this.level.shared.uTime }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vP; uniform float uA, uTime; uniform sampler2D uNoise; void main(){ float n = texture2D(uNoise, vP*.9 + uTime*.01).g*.6 + texture2D(uNoise, vP*2.3).r*.4, r = length(vP); float a = smoothstep(1., .35, r + (n-.5)*.9)*smoothstep(.62 - uA*.45, .78 - uA*.3, n + uA*.2)*min(1., uA*1.6); gl_FragColor = vec4(vec3(.93,.96,.97), a*.85); }' })); m.visible = false; m.renderOrder = 2; return m; }
  update(dt) { const cat = this.game.player.pos; this.#line(dt, cat); this.#birds(dt); this.#hawk(dt, cat); this.#hump(dt, cat); }
  /** They glide in a row just above the swell, beat together, and one after the other sees something and falls. */
  #line(dt, cat) {
    const L = this.level, T = L.time, y0 = SEA + L.tide.y; this.lead += this.way * 8.2 * dt; if (Math.abs(this.lead) > 175) { this.way = -Math.sign(this.lead); this.sweep = rnd(50, 74); } this.plunge -= dt; const out = this.sweep || 58;
    for (const b of this.pelicans) {
      b.t += dt; const x = this.lead - this.way * b.i * 5.5, tx = clamp(x, -190, 190), z = shoreZ(clamp(x, -90, 96)) - out - b.i * 1.2 - Math.max(0, Math.abs(x) - 90) * 0.5, y = y0 + 4.2 + Math.sin(T * 0.21 + this.lead * 0.02) * 2.4;
      if (b.state === 'line') { tmp.set(tx, y + Math.sin(T * 0.8 + b.i) * 0.2, z); const k = b.back ? 1.1 : 6; b.pos.x = damp(b.pos.x, tmp.x, k, dt); b.pos.y = damp(b.pos.y, tmp.y, k, dt); b.pos.z = damp(b.pos.z, tmp.z, k, dt); if (b.back && b.pos.distanceTo(tmp) < 2) b.back = false; b.yaw = dampAngle(b.yaw, this.way > 0 ? Math.PI / 2 : -Math.PI / 2, 1.6, dt); b.tip = damp(b.tip || 0, 0, 3, dt); b.pose(dt, { beat: b.back || Math.sin(T * 0.42 + b.i * 0.35) > 0.45 ? 1 : 0 }); if (this.plunge < 0 && !b.back && Math.abs(b.pos.x) < 85) { this.plunge = rnd(16, 34); b.state = 'climb'; b.t = 0; } }
      else if (b.state === 'climb') { b.pos.y += 3.4 * dt; b.pos.x += Math.sin(b.yaw) * 6 * dt; b.yaw += 0.9 * dt; b.tip = damp(b.tip, -0.35, 3, dt); b.pose(dt, { beat: 1 }); if (b.t > 2.4) { b.state = 'dive'; b.t = 0; b.vy = 0; } }
      else if (b.state === 'dive') { b.vy += 11 * dt; b.pos.y -= b.vy * dt; b.pos.x += Math.sin(b.yaw) * 3 * dt; b.pos.z += Math.cos(b.yaw) * 3 * dt; b.tip = damp(b.tip, 1.35, 7, dt); b.pose(dt, { dive: 1 }); if (b.pos.y < y0 + 0.1) { b.state = 'swim'; b.t = 0; const d = Math.hypot(b.pos.x - cat.x, b.pos.z - cat.z); this.game.particles.burst(46, tmp.copy(b.pos).setY(y0), () => { const a = rnd(0, TAU), v = rnd(0.3, 2.6); return { vx: Math.sin(a) * v, vy: rnd(2, 6.5), vz: Math.cos(a) * v, g: -10, life: rnd(0.7, 1.2), size: rnd(0.10, 0.30), r: 0.95, gr: 0.98, b: 1, a: 0.85 }; }); if (d < 90) this.level.later(d / 340, () => { this.game.audio.hiss({ f0: 700, f1: 2200, t: 0.4, g: 0.12 * smooth(95, 15, d), q: 0.5, wet: 1 }); }); } }
      else { b.tip = damp(b.tip, 0, 5, dt); b.pos.y = damp(b.pos.y, y0 + 0.08, 6, dt); b.pose(dt, { dive: b.t < 4 ? 1 : 0, beat: b.t > 4 ? 1 : 0 }); if (b.t > 5) { b.state = 'line'; b.back = true; } }
      b.group.position.copy(b.pos); b.group.rotation.set(b.tip || 0, b.yaw, 0, 'YXZ');
    }
  }
  #birds(dt) { const t = this.level.time; for (const b of this.gulls) { const a = t * 0.12 + b.o, r = 15 + Math.sin(b.o * 3) * 6, x = 38 + Math.cos(a) * r * 1.7, z = -26 + Math.sin(a) * r, dx = x - b.pos.x, dz = z - b.pos.z; b.pos.set(x, SEA + 9.5 + Math.sin(t * 0.37 + b.o) * 2.2 + b.o, z); b.group.position.copy(b.pos); if (dx || dz) b.group.rotation.set(0.1, Math.atan2(dx, dz), -0.26, 'YXZ'); b.pose(dt, { wings: 1, fast: Math.sin(t * 0.5 + b.o * 2) > 0.1 ? 8 : 0.9, legs: 1 }); } }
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
    if (w.state === 'down') { if (w.t > 0) return; w.x = clamp(cat.x + rnd(-75, 75), -140, 110); w.z = Math.min(-205, shoreZ(clamp(w.x, -96, 96)) - rnd(218, 238)); w.yaw = rnd(0, TAU); w.state = 'blow'; w.t = 9; w.blew = 0; }
    if (w.state === 'blow') { const k = 9 - w.t; if (k > w.blew * 3.6) { w.blew++; const x = w.x - Math.sin(w.yaw) * (14 - w.blew * 4), z = w.z - Math.cos(w.yaw) * (14 - w.blew * 4); P.burst(26, tmp.set(x, y0 + 0.5, z), () => ({ vx: rnd(-0.5, 0.5), vy: rnd(3, 8.5), vz: rnd(-0.5, 0.5), g: -4.2, drag: 0.9, life: rnd(1.6, 2.8), size: rnd(0.8, 1.7), grow: 0.9, r: 0.97, gr: 0.98, b: 1, a: 0.42 })); } if (w.t < 0) { w.state = 'jump'; w.t = 0; w.v = 14.6; w.y = -8.5; w.roll = 0; w.hit = false; w.out = false; g.visible = true; } return; }
    if (w.state === 'jump') {
      const T = (w.T = (w.T || 0) + dt); w.v -= 9.3 * dt * (w.y > -3 ? 1 : 0.35); w.y += w.v * dt; const u = smooth(0.2, 3.1, T), lean = lerp(1.32, -0.12, smooth(0.9, 3.0, T)); w.roll = u * 2.5; const X = w.x + Math.sin(w.yaw) * T * 3.4, Z = w.z + Math.cos(w.yaw) * T * 3.4; g.position.set(X, y0 + w.y, Z); g.rotation.set(-lean, w.yaw, w.roll); w.pose(dt, { flap: smooth(0.5, 1.5, T), bend: 0.4 + 0.3 * Math.sin(T * 1.7) });
      if (!w.out && w.y > -3.5) { w.out = true; white(70, X, Z, 5, 9, 1.0); } if (w.v > 0 && Math.random() < dt * 30) white(2, X, Z, 3, 3, 0.8);
      if (!w.hit && w.v < 0 && w.y < 1.6) { w.hit = true; const s = 3; white(190, X + Math.sin(w.yaw) * s, Z + Math.cos(w.yaw) * s, 11, 15, 1.5); this.foam.position.set(X + Math.sin(w.yaw) * s, y0 + 0.05, Z + Math.cos(w.yaw) * s); this.foam.scale.set(9, 1, 9); this.foam.material.uniforms.uA.value = 1; this.foam.visible = true; const d = tmp2.set(X, y0, Z).distanceTo(this.game.camera.position); L.later(d / 340, () => { A.tone({ f: 74, f1: 34, t: 1.1, g: 0.34, a: 0.02, wet: 1 }); A.hiss({ f0: 300, f1: 110, t: 1.6, g: 0.22, q: 0.6, type: 'lowpass', wet: 1 }); A.hiss({ f0: 900, f1: 400, t: 2.2, g: 0.04, q: 0.5, delay: 0.25 }); }); }
      if (w.y < -9) { w.state = 'down'; w.t = rnd(60, 100) - 9; w.T = 0; g.visible = false; this.jumps = (this.jumps || 0) + 1; }
    }
  }
}
