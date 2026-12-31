import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../../../core/util.js';
import { Stall, spot } from '../stalls.js';
import { arc, mesh, Seller } from '../tries.js';
import { stuff } from '../matter.js';
import { DORU } from './words.js';

// The stall with the tin cans. Doru stacks them on the shelf, she sits on the counter with three rag balls in front of her, and turns one to where she wants it with A and D, and gives it a push.
// Three rounds, each stacked in another way. How many she has won is in the points of the activity, so the next stack is always the right one.
// Everything that flies is worked out in the frame of the hut: x to its left, z towards the square.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, UP = new V(0, 1, 0), NONE = new Q(), a = new V(), b = new V(), c = new V(), q = new Q(), R = 0.05, H = 0.12, BALL = 0.047, SHELF = 1.086, BACK = -1.09, FRONT = -0.69, WIDE = 1.18, G = 9.8, FAR = 0.52, TOP = 0.963, D = 2 * R + 0.004;
/** How the cans stand: rows from below, each a list of places from left to right */
const row = (n, at = 0) => Array.from({ length: n }, (_, i) => at + (i - (n - 1) / 2) * D), STACKS = [[row(3), row(2), row(1)], [row(4), row(3), row(2), row(1)], [[...row(2, -0.36), ...row(2), ...row(2, 0.36)], [...row(1, -0.36), ...row(1), ...row(1, 0.36)]]];

/** Three kinds of labels, faded and printed simply */
function labels() {
  return [['ROȘII', '#a8301f', '#efe2c0'], ['MAZĂRE', '#3f6a35', '#f0e6c4'], ['FASOLE', '#b98a34', '#38220f']].map(([t, back, ink]) => { const k = document.createElement('canvas'); k.width = 512; k.height = 128; const g = k.getContext('2d'); g.fillStyle = back; g.fillRect(0, 0, 512, 128); g.fillStyle = ink; g.fillRect(0, 8, 512, 5); g.fillRect(0, 115, 512, 5); g.font = '700 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const x of [128, 384]) { g.save(); g.translate(x, 66); g.fillText(t, 0, 0, 220); g.restore(); } for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${i % 2 ? '255,245,220' : '30,18,8'},.07)`; g.fillRect((i * 97) % 512, (i * 53) % 128, 3 + (i % 9), 2 + (i % 5)); } const m = new THREE.CanvasTexture(k); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 4; m.wrapS = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: m, roughness: 0.6 }); });
}
/** An empty can: ribs, a rolled rim at both ends, open at the top */
function tin() { const P = [[0.001, 0.002], [R - 0.004, 0.002], [R - 0.001, 0], [R, 0.003], [R - 0.0015, 0.006]]; for (let i = 0; i <= 10; i++) P.push([R - 0.002 + (i % 2) * 0.0009, 0.010 + i * 0.01]); P.push([R - 0.0015, H - 0.006], [R, H - 0.003], [R - 0.001, H], [R - 0.004, H - 0.001], [R - 0.0045, 0.004], [0.001, 0.004]); return new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x, y)), 22).translate(0, -H / 2, 0); }

export class Cans extends Stall {
  constructor(level) {
    super(level, 'cans', 'cans'); const [x, z, yaw] = level.world.mark.stand, M = (this.m = { x, y: 0, z, yaw }); this.g = new THREE.Group(); this.g.position.set(x, 0, z); this.g.rotation.y = yaw; level.scene.add(this.g); this.helper = new Seller(level, 'cans'); this.p = this.helper.p; this.stand_ = { group: { position: this.p.pos } }; this.head = this.p.pos.clone().setY(1.6);
    this.seat = spot(M, -0.2, TOP, 1.35); this.yaw = yaw + PI + 0.1; this.out = yaw; this.range = 1.9; this.view = { yaw: yaw + 0.24, pitch: 0.28, dist: 2.2, dip: 0, look: spot(M, 0.06, 1.2, 0.2) }; this.helper.to = spot(M, -0.42, 0.09, -0.3); this.helper.turn = yaw + PI + 0.25 - PI * 2;
    const T = tin(), metal = new THREE.MeshStandardMaterial({ color: 0xa9a9a6, metalness: 0.8, roughness: 0.36, side: THREE.DoubleSide }), L = labels(), W = new THREE.CylinderGeometry(R - 0.0008, R - 0.0008, H - 0.036, 22, 1, true); this.cans = Array.from({ length: 10 }, (_, i) => { const o = new THREE.Group(); o.add(new THREE.Mesh(T, metal), new THREE.Mesh(W, L[(i * 2 + (i > 5)) % 3])); this.g.add(o); return { o, p: o.position, v: new V(), q: o.quaternion, w: new V(), s: 'off', turn: i * 1.9 }; });
    const cloth = [0x7a2f2a, 0x4a5a6a, 0x9a8a62].map((k) => stuff(24, { color: k, gloss: 0, scale: 5, relief: 1.2 })), S = new THREE.SphereGeometry(BALL, 22, 16), band = new THREE.TorusGeometry(BALL * 0.985, 0.0042, 6, 26); this.balls = cloth.map((m, i) => { const o = new THREE.Group(), n = stuff(24, { color: 0xb7a98a, gloss: 0, scale: 6 }); o.add(new THREE.Mesh(S, m), mesh(band, n), mesh(band, n, null, [PI / 2, 0, 0]), mesh(band, n, null, [0, PI / 2, 0])); this.g.add(o); return { o, p: o.position, v: new V(), s: 'wait', home: new V(0.34 + i * 0.105, TOP + BALL, 1.2 + (i % 2) * 0.05) }; });
    const dot = new THREE.MeshBasicMaterial({ color: 0xffc36e, transparent: true, opacity: 0.9, depthWrite: false }); this.dots = Array.from({ length: 13 }, (_, i) => { const o = new THREE.Mesh(new THREE.SphereGeometry(i === 12 ? 0.02 : 0.012 - i * 0.0004, 10, 8), dot); o.visible = false; this.g.add(o); return o; });
    this.mode = ''; this.aim = 0; this.time = 0; this.set(this.round); this.lay();
  }
  get man() { return this.stand_; } get me() { return DORU; }
  get round() { return Math.min(2, Math.floor(this.activity.got / 5)); }
  speak(line, next) { const t = super.speak(line, next); this.p.word = this.talk; return t; }
  /** All the cans at once where they belong, before anybody looks */
  set(n) { this.stack = n; const L = this.places(n); this.cans.forEach((k, i) => { const h = L[i]; k.s = h ? 'stand' : 'off'; k.o.visible = !!h; if (h) this.put(k, h); }); }
  places(n) { const out = []; STACKS[n].forEach((r, y) => { for (const x of r) out.push({ x, y }); }); return out; }
  put(k, h) { k.home = h; k.p.set(h.x, SHELF + H / 2 + h.y * (H + 0.001), (BACK + FRONT) / 2 + 0.02); k.q.setFromAxisAngle(UP, k.turn); k.v.set(0, 0, 0); k.w.set(0, 0, 0); k.calm = 0; k.on = this.cans.filter((o) => o !== k && o.s === 'stand' && o.home?.y === h.y - 1 && Math.abs(o.home.x - h.x) < D * 0.8); }
  /** The three balls beside her paw */
  lay() { for (const k of this.balls) { k.s = 'wait'; k.p.copy(k.home); k.v.set(0, 0, 0); k.o.rotation.set(k.home.x * 9, 1, 0); } this.ball = null; }
  start() { this.idle_ = false; this.begin_(); }
  /** Doru picks up what lies about and stacks it, one can after the other */
  begin_() { this.mode = 'stack'; this.time = 0; this.todo = this.places(this.once ? 1 + Math.floor(Math.random() * 2) : this.round); this.from_ = this.cans.map((k) => k.p.clone()); this.done_ = 0; this.fits = this.cans.every((k) => k.s === (this.todo[this.cans.indexOf(k)] ? 'stand' : 'off')) && this.stack === this.round; this.lay(); }
  doing(dt, p, input) {
    const A = this.game.audio, M = this.mode, E = this.helper, look = (p.gaze ||= new V()); this.time += dt; p.pose = 'sit';
    if (M === 'stack') {
      if (this.fits) { this.fits = false; this.next(); return; } E.goes = 1; if (E.k < 0.9) { this.time = 0; look.copy(this.head); return; } const n = this.todo.length, u = this.time / 0.3, i = Math.min(n, Math.floor(u)); for (; this.done_ < i; this.done_++) { const k = this.cans[this.done_]; k.s = 'stand'; this.put(k, this.todo[this.done_]); this.tin(0.25); }
      if (i < n) { const k = this.cans[i], f = u - i, h = this.todo[i]; if (k.s !== 'hand') { k.s = 'hand'; k.o.visible = true; this.from_[i].set(-0.75, 0.55, -0.55); } a.set(h.x, SHELF + H / 2 + h.y * (H + 0.001), (BACK + FRONT) / 2 + 0.02); arc(this.from_[i], a, smooth(0, 1, f), 0.12, k.p); k.q.setFromAxisAngle(UP, k.turn); this.g.localToWorld(look.copy(k.p)); E.reach('R', this.g.localToWorld(b.copy(k.p).add(c.set(-0.03, 0.02, 0.09))), a.set(-Math.sin(this.m.yaw), 0, -Math.cos(this.m.yaw)), UP); }
      else { for (let j = n; j < 10; j++) { this.cans[j].s = 'off'; this.cans[j].o.visible = false; } this.stack = this.once ? -1 : this.round; E.reach('R'); E.goes = 0; this.mode = 'ready'; this.time = 0; } return;
    }
    if (M === 'ready') { look.copy(this.head); if (this.time > 0.6) this.next(); return; }
    if (M === 'aim') {
      const k = this.ball; if (k.p.distanceTo(a.set(0, TOP + BALL, 1.04)) > 0.002) { k.p.lerp(a, 1 - Math.exp(-14 * dt)); if (k.p.distanceTo(a) < 0.004) k.p.copy(a); } const mx = input.move.x; this.turned = clamp(this.turned - mx * dt * (Math.abs(this.turned) > 0.5 ? 0.3 : 0.42), -FAR, FAR); this.aim = this.turned + Math.sin(this.time * 2.1) * (0.012 + this.round * 0.006); /* her paw is never quite still */ this.throw_(this.aim, a); const T = (1.04 - (BACK + FRONT) / 2 - 0.02 - R) / (5.3 * Math.cos(this.aim)); this.dots.forEach((o, i) => { const t = 0.045 + (i / (this.dots.length - 1)) * (T - 0.045); o.visible = this.time > 0.2; o.position.set(k.p.x + a.x * t, k.p.y + a.y * t - (G * t * t) / 2, k.p.z + a.z * t); }); this.g.localToWorld(look.set(-Math.tan(this.aim) * 1.9, 1.2, -0.9)); p.yaw = dampAngle(p.yaw, this.yaw + this.aim * 0.5, 6, dt);
      if (input.hit('act') && this.time > 0.45) { p.swat(); this.mode = 'swat'; this.time = 0; this.throw_(this.aim, this.go_ ||= new V()); } return;
    }
    if (M === 'swat') { if (this.time > 0.1) { const k = this.ball; k.s = 'fly'; k.v.copy(this.go_); this.hide(); this.mode = 'fly'; this.time = 0; A.hiss({ f0: 500, f1: 1500, t: 0.12, g: 0.12 }); } return; }
    if (M === 'fly') { this.g.localToWorld(look.copy(this.ball.p)); if (this.time > 0.9 && (this.time > 3.4 || !this.cans.some((k) => k.s === 'move'))) this.judge(p); return; }
  }
  /** How the ball sets off when it points there */
  throw_(t, out) { return out.set(-Math.sin(t) * 5.3, 2.15, -Math.cos(t) * 5.3); }
  /** A and D aim the ball here, so she only goes away with a jump */
  away() { return !this.mode; }
  hide() { for (const o of this.dots) o.visible = false; }
  get up() { return this.cans.filter((k) => k.s === 'stand'); }
  next() { this.ball = this.balls.find((k) => k.s === 'wait'); this.mode = 'aim'; this.time = 0; this.talk = 0; this.game.hud.hush(); const n = this.balls.filter((k) => k.s === 'wait').length; if (n === 3) this.turned = (Math.random() < 0.5 ? -1 : 1) * (0.16 + Math.random() * 0.12); if (!this.told_) { this.told_ = true; this.game.hud.hint('A and D: aim. Click: push the ball', 7); } else if (n < 3) this.game.hud.hint(n > 1 ? 'Two balls left' : 'The last ball', 2.5); }
  judge(p) {
    if (!this.up.length) { this.mode = ''; p.happy = 4; this.glad = 7; const extra = this.once, n = this.round; this.game.particles.sparkle(this.g.localToWorld(a.set(0, 1.4, -0.7)), 16, [2.2, 1.7, 0.8], 0.5); if (extra) { this.farewell(); return; } this.earn(5, ['Not one left standing', 'The whole tower', 'Three with three'][n], this.g.localToWorld(a.set(0, 1.5, -0.6))); this.misses = 0; if (this.full) { this.farewell(); return; } this.begin([this.me.won[n]], () => this.start()); return; }
    if (this.balls.some((k) => k.s === 'wait')) { this.next(); return; } this.mode = ''; this.misses = (this.misses || 0) + 1; this.begin([this.me.lost[this.misses % 3]], () => this.start());
  }
  released(p) { super.released(p); this.hide(); this.mode = ''; p.gaze = null; this.helper.goes = 0; this.helper.reach('R'); if (this.cans.some((k) => k.s === 'hand')) this.cans.forEach((k) => { if (k.s === 'hand') { k.s = 'off'; k.o.visible = false; } }); this.away_ = 0; }
  /** The sound of an empty can */
  tin(k = 1) { const A = this.game.audio, f = 1250 + Math.random() * 500; if (k < 0.03 || (this.quiet || 0) > 0) return; this.quiet = 0.025; for (const [m, g, t] of [[1, 0.045, 0.1], [2.31, 0.03, 0.07], [4.1, 0.015, 0.05]]) A.tone({ f: f * m, f1: f * m * 0.985, t, g: g * k, type: 'triangle', a: 0.001 }); A.hiss({ f0: 5200, f1: 2400, t: 0.04, g: 0.06 * k, q: 0.8 }); }
  update(dt) {
    // While Doru talks the view goes round to the side, so that he is not behind her
    this.view.yaw = damp(this.view.yaw, this.m.yaw + (this.play ? 0.56 : 0.24), 2.2, dt);
    super.update(dt); this.helper.update(dt); this.quiet = Math.max(0, (this.quiet || 0) - dt); if (this.balls.some((k) => k.s === 'fly') || this.cans.some((k) => k.s === 'move')) { let t = Math.min(dt, 0.05); while (t > 0) { this.#step(Math.min(t, 1 / 120)); t -= 1 / 120; } }
    // Nobody is there any more: after a while everything stands again
    if (this.cat.host !== this && this.mode === '' && (this.up.length < this.places(this.round).length || this.stack !== this.round || this.balls.some((k) => k.s !== 'wait'))) { this.away_ = (this.away_ || 0) + dt; if (this.away_ > 5 && this.cat.pos.distanceTo(this.seat) > 3) { this.away_ = 0; this.set(this.round); this.lay(); } }
  }
  #floor(x, z, y) { return y > 1.02 && Math.abs(x) < WIDE && z < FRONT && z > BACK - 0.05 ? SHELF : 0.09; }
  #push(k, n, v, high) { k.s = 'move'; k.calm = 0; k.v.addScaledVector(n, v); k.v.y += Math.abs(v) * 0.16; c.set(n.z, 0, -n.x).multiplyScalar(clamp(high / (H / 2), -1, 1) * v * 3 + v * 6 + 1); k.w.add(c); k.w.y += (Math.random() - 0.5) * v * 2; }
  #step(dt) {
    const L = this.cans, F = this.balls; for (const k of F) {
      if (k.s !== 'fly') continue; const p = k.p, v = k.v; v.y -= G * dt; p.addScaledVector(v, dt); k.o.rotation.x -= v.z * dt * 9; k.o.rotation.z -= v.x * dt * 9; const f = this.#floor(p.x, p.z, p.y) + BALL; if (p.y < f && v.y < 0) { p.y = f; if (v.y < -0.8) this.game.audio.thud(); v.y *= -0.24; if (v.y < 0.3) v.y = 0; v.x *= 0.8; v.z *= 0.8; if (Math.hypot(v.x, v.z) < 0.12 && v.y === 0) k.s = 'gone'; } if (p.z < BACK + 0.02 + BALL && v.z < 0) { p.z = BACK + 0.02 + BALL; v.z *= -0.2; v.x *= 0.7; this.game.audio.hiss({ f0: 420, f1: 200, t: 0.08, g: 0.12 }); } if (Math.abs(p.x) > 1.55) { p.x = Math.sign(p.x) * 1.55; v.x *= -0.4; }
      for (const o of L) { if (o.s !== 'stand' && o.s !== 'move') continue; a.set(o.p.x - p.x, 0, o.p.z - p.z); const d = a.length(), dy = p.y - o.p.y; if (d > R + BALL || Math.abs(dy) > H / 2 + BALL * 0.7) continue; a.multiplyScalar(1 / (d || 1)); const e = (v.x - o.v.x) * a.x + (v.z - o.v.z) * a.z; if (e <= 0.05) continue; this.#push(o, a, e * 1.05, dy); v.addScaledVector(a, -e * 0.32); this.tin(clamp(e / 4)); }
    }
    for (const k of L) { if (k.s === 'stand' && k.home && k.on.length && k.on.some((o) => o.s !== 'stand')) { const lost = k.on.filter((o) => o.s !== 'stand'); if (lost.some((o) => Math.hypot(o.p.x - o.home.x, o.p.z - k.p.z) > 0.015 || o.p.y < SHELF)) { a.set(lost[0].home.x - k.home.x || Math.random() - 0.5, 0, (Math.random() - 0.5) * 0.06).normalize(); this.#push(k, a, 0.4, 0.06); k.w.multiplyScalar(1.4); } } }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const o = L[i], k = L[j]; if ((o.s !== 'move' && k.s !== 'move') || !/stand|move/.test(o.s) || !/stand|move/.test(k.s)) continue; a.set(k.p.x - o.p.x, 0, k.p.z - o.p.z); const d = a.length(), dy = k.p.y - o.p.y; if (d > 2 * R || Math.abs(dy) > H * 0.86) continue; a.multiplyScalar(1 / (d || 1)); const e = (o.v.x - k.v.x) * a.x + (o.v.z - k.v.z) * a.z, n = b.copy(a), over = (2 * R - d) / 2; if (o.s === 'move') o.p.addScaledVector(n, -over * 0.5); if (k.s === 'move') k.p.addScaledVector(n, over * 0.5); if (e < 0.06) continue; const O = o.s === 'move', K = k.s === 'move'; if (!K) this.#push(k, a.copy(n), e * 0.8 + 0.12, -dy / 2); else k.v.addScaledVector(n, e * 0.5); if (!O) this.#push(o, a.copy(n).negate(), e * 0.8 + 0.12, dy / 2); else o.v.addScaledVector(n, -e * 0.5); this.tin(clamp(e / 5)); }
    for (const k of L) {
      if (k.s !== 'move') continue; const { p, v, w } = k; v.y -= G * dt; p.addScaledVector(v, dt); const s = w.length(); if (s > 1e-3) k.q.premultiply(q.setFromAxisAngle(a.copy(w).multiplyScalar(1 / s), s * dt)); const u = b.set(0, 1, 0).applyQuaternion(k.q), hang = Math.abs(u.y) * H * 0.5 + Math.sqrt(Math.max(0, 1 - u.y * u.y)) * R, f = this.#floor(p.x, p.z, p.y); if (p.z < BACK + R + 0.02 && v.z < 0) { p.z = BACK + R + 0.02; v.z *= -0.25; this.tin(0.2); } if (Math.abs(p.x) > 1.55) { p.x = Math.sign(p.x) * 1.55; v.x *= -0.4; } if (p.z > 0.76 && v.z > 0 && p.y < 1) { p.z = 0.76; v.z *= -0.4; }
      if (p.y < f + hang) {
        p.y = f + hang; if (v.y < -0.5) { this.tin(clamp(-v.y / 4)); v.y *= -0.3; w.multiplyScalar(0.7); w.x += (Math.random() - 0.5) * 3; w.z += (Math.random() - 0.5) * 3; } else v.y = Math.max(0, v.y); const e = Math.exp(-3.4 * dt); v.x *= e; v.z *= e; w.y *= Math.exp(-6 * dt);
        // It either gets back on its feet or lies down, and then it rolls
        const flat = Math.abs(u.y) < 0.95, x = flat ? a.copy(u).setY(0).normalize() : a.set(0, Math.sign(u.y), 0); q.setFromUnitVectors(u, x); k.q.premultiply(q.slerp(NONE, Math.exp(-11 * dt))); w.multiplyScalar(Math.exp(-7 * dt)); if (Math.hypot(v.x, v.z) < 0.07 && Math.abs(v.y) < 0.05) { if ((k.calm += dt) > 0.22) { v.set(0, 0, 0); w.set(0, 0, 0); if (!flat && f === SHELF) { k.s = 'stand'; k.home = { x: p.x, y: -9 }; k.on = []; } else k.s = 'down'; } } else k.calm = 0;
      }
    }
  }
}
