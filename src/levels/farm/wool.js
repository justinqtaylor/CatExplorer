import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth } from '../../core/util.js';
import { makeBall, makeGlow, Strand } from '../../entities/thread.js';
import { Toy } from '../toy.js';
import { HOUSE as H } from './cottage.js';

// Winding wool. When she lets the glowing ball of yarn go (T, entities/thread.js) in front of the old lady's chair, it does not lead anywhere: the old lady catches it, and winds up the loose yarn that lies on the floor.
// It catches again and again, and each time the cat has to free it with a paw. Then a glowing stripe is knitted into what she is knitting, and that stays, note `sp_wool`. The points are paid once.
// level.lap is the old lady in her chair, see housetoys.js: `work` of it takes over her hands, `eyes` where she looks.

const V = THREE.Vector3, TAU = Math.PI * 2, rnd = (a, b) => a + (b - a) * Math.random(), tmp = new V(), tmp2 = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** How often it catches, how many pieces the yarn between her hands and the floor has, and each loop on the floor */
const MANY = 6, LINE = 26, LOOP = 17, C = H.chair, NOTES = [0, 4, 7, 12, 16, 19];

export default class Wool extends Toy {
  constructor(level) {
    super(level, 'wool'); const k = level.cottage, L = (this.lap = level.lap), y = H.floor + 0.014; this.g = L.g; this.S = k.world(C.x - 0.24, H.floor, C.z + 1.49); this.Q = k.world(C.x - 0.25, y, C.z + 1.08); this.side = k.yaw; this.state = null; this.t = 0; this.look = new V(); this.list = []; this.ball = new V(); this.face = new V(); this.shake = 0;
    if (this.done) { this.#stripe(1); return; } this.spin = () => this.#begin();
    this.group = new THREE.Group(); this.group.visible = false; this.m = makeBall(1); this.glow = makeGlow(0.7); this.strand = new Strand(this.group, 1, LINE + MANY * LOOP + 4); this.group.add(this.m, this.glow); level.scene.add(this.group);
    this.loops = Array.from({ length: MANY }, (_, i) => ({ x: rnd(-0.07, 0.07), z: rnd(-0.06, 0.06), r: rnd(0.075, 0.14), e: rnd(0.6, 0.95), a: rnd(0, TAU), up: rnd(0.004, 0.03), k: 0 }));
  }
  get done() { return this.game.noted('sp_wool'); }

  /** Is she on the floor in front of the chair, with nothing in between? Then T is for the old lady */
  get #ready() {
    const p = this.cat, S = this.S, d = flat(p.pos, S); if ((this.state && this.state !== 'off') || this.done || p.host || !p.grounded || this.level.room.house < 0.5 || d > 2.6 || Math.abs(p.pos.y - S.y) > 0.25 || flat(p.pos, this.lap.pos) < 0.75) return false;
    for (let s = 0.25; s < d; s += 0.25) if (this.level.physics.solid(lerp(p.pos.x, S.x, s / d), S.y + 0.4, lerp(p.pos.z, S.z, s / d), 0.14)) return false; return true;
  }
  update(dt) {
    const L = this.level; if (this.spin) { if (this.#ready) L.spin = this.spin; else if (L.spin === this.spin) L.spin = null; } if (!this.state) return; this.t += dt; this.age += dt; this.#play(dt, this.cat);
  }
  #begin() {
    const p = this.cat, A = this.game.audio; [0, 7, 12, 19].forEach((s, i) => A.tone({ f: 392 * 2 ** (s / 12), t: 0.7, g: 0.045, delay: i * 0.08, wet: 1, type: 'triangle' })); this.state = 'roll'; this.t = this.age = 0; this.n = 0; this.tight = 0; this.wait = 0; this.hit = 0; this.turn = 0; this.tuck = 0; this.told = false; this.fade = 1; this.size = 0.09; this.from = new V(p.pos.x + Math.sin(p.yaw) * 0.45, this.Q.y, p.pos.z + Math.cos(p.yaw) * 0.45);
    for (const l of this.loops) l.k = 0; this.lap.eyes = this.ball; this.lap.work = (R, L) => this.#hands(R, L); this.group.visible = true; p.swat(); this.#sit(p);
  }
  #off() { this.state = null; this.lap.work = this.lap.eyes = undefined; this.group.visible = false; this.g.knit.position.set(0, 0.745, 0.2); }

  // ---- What the old lady does. Everything in the measure of her rocking chair
  /** Where the ball is in her hands */
  #held(out) { return this.g.rock.localToWorld(out.set(0.055, 0.8 + 0.012 * Math.sin(this.turn), 0.3)); }
  #hands(R, L) {
    const k = this.tuck, w = this.turn, tug = this.state === 'wind' && this.tight >= 1 ? Math.max(0, Math.sin(this.wait * 5.5)) * 0.02 : 0, r = 0.05 + this.size * 0.35; tmp.set(0.075, 0.775 + tug, 0.265); L.at.lerp(tmp, k); tmp.set(0.03 - Math.cos(w) * r * 0.75, 0.815 + Math.sin(w) * r + tug * 1.6, 0.3 + Math.cos(w) * r * 0.5); R.at.lerp(tmp, k);
    L.rot.set(lerp(L.rot.x, -0.15, k), lerp(L.rot.y, -0.7, k), lerp(L.rot.z, -1.25, k)); R.rot.set(lerp(R.rot.x, 0.1, k), lerp(R.rot.y, 0.75, k), lerp(R.rot.z, 0.7, k)); this.g.knit.position.set(-0.02 * k, lerp(0.745, 0.67, k), lerp(0.2, 0.13, k)); // the knitting lies in her lap for so long
  }
  #play(dt, p) {
    const s = this.state, t = this.t, A = this.game.audio, B = this.ball, L = this.lap; this.shake = damp(this.shake, 0, 5, dt); this.hit -= dt; const busy = s === 'wind' || s === 'roll'; this.tuck = damp(this.tuck, busy ? 1 : 0, busy ? 4 : 2.5, dt);
    if (s === 'off') { if ((this.fade -= dt / 0.5) <= 0) { this.#off(); return; } }
    if (s === 'roll') { // over the floor to her feet, and up
      const foot = tmp2.copy(this.Q).lerp(this.g.group.position, 0.35).setY(this.Q.y), u = smooth(0, 0.95, t), h = clamp((t - 0.95) / 0.5); B.lerpVectors(this.from, foot, u); B.y += 0.09; if (h > 0) { this.#held(tmp); B.lerpVectors(B, tmp, h); B.y += Math.sin(h * Math.PI) * 0.22; } for (const l of this.loops) l.k = damp(l.k, 1, 4, dt);
      if (h >= 1) { this.state = 'wind'; this.t = 0; A.tone({ f: 300, f1: 240, t: 0.09, g: 0.05 }); L.speak('Well now, where did you get that?'); }
    }
    if (s === 'wind') this.#wind(dt, p);
    if (s === 'knit') { // it goes into her knitting, row by row
      const u = clamp((t - 0.8) / 4.6); this.#stripe(u); this.size = 0.075 * (1 - smooth(0, 1, u)); this.g.rock.localToWorld(tmp.set(0.13, 0.7, 0.17)); B.lerp(tmp, 1 - Math.exp(-5 * dt)); L.eyes = null; if (u > 0 && u < 1 && (this.tick = (this.tick || 0) - dt) < 0) { this.tick = 0.16; A.tone({ f: rnd(2100, 2600), t: 0.02, g: 0.012, type: 'triangle' }); }
      if (u >= 1) { this.state = 'end'; this.t = 0; this.group.visible = false; L.eyes = undefined; L.speak('There now, that went in lovely, thanks to you.'); this.game.note('sp_wool'); this.game.treat(3, 'A bright stripe', L.pos); p.happy = Math.max(p.happy, 4); A.trill(); if (this.level.spin === this.spin) this.level.spin = null; this.spin = null; }
    }
    if (s === 'end' && t > 3) this.#off(); if (s !== 'end') this.#draw(dt);
  }
  #wind(dt, p) {
    const A = this.game.audio, slack = this.n >= MANY ? 0.9 : 1.7 - this.n * 0.12, L = this.lap; this.#held(this.ball); this.turn += dt * 8 * (1 - smooth(0.82, 1, this.tight)); for (const l of this.loops.slice(0, this.n)) l.k = damp(l.k, 0, 7, dt);
    if (this.t < 1.2 || (!this.n && L.talk > -0.6)) return; const was = this.tight; this.tight = Math.min(1, this.tight + dt / slack); if (this.n >= MANY) { if (this.tight >= 1) { this.state = 'knit'; this.t = 0; } return; }
    if (this.tight >= 1) { if (was < 1) { this.wait = 0; A.tone({ f: 185, f1: 196, t: 0.35, g: 0.05, type: 'triangle', wet: 0.6 }); } this.wait += dt; if (this.wait > 5 && L.talk < -3 && !this.told) { this.told = true; L.speak('It\u2019s caught there, pet, so give it a tap.'); } }
    L.eyes = this.tight >= 1 || L.talk > 0 ? this.face.copy(p.pos).setY(p.pos.y + 0.4) : this.ball;
    if (this.pull && this.hit <= 0) { this.pull = false; this.tight = 0; const s = NOTES[this.n++]; this.size = lerp(0.045, 0.075, this.n / MANY); A.tone({ f: 392 * 2 ** (s / 12), t: 0.9, g: 0.05, wet: 1, type: 'triangle' }); A.tone({ f: 784 * 2 ** (s / 12), t: 0.5, g: 0.018, delay: 0.05, wet: 1, type: 'triangle' }); this.game.particles.sparkle(tmp.copy(this.Q).setY(this.Q.y + 0.08), 9, [2.4, 1.5, 0.5], 0.35); this.shake = 1; p.happy = Math.max(p.happy, 1); }
  }
  /** The ball, the yarn from her hands down to the floor, and what still lies there */
  #draw(dt) {
    const l = this.list, B = this.ball, Q = this.Q, s = this.state, knit = s === 'knit', sag = knit ? 0.05 : 0.62 * (1 - smooth(0, 1, this.tight)) + 0.012 * Math.sin(this.wait * 34) * Math.exp(-this.wait * 5), end = this.n >= MANY ? smooth(0, 1, this.tight) : 0; let n = 0; const put = (x, y, z) => { const q = (l[n] ||= { x: 0, y: 0, z: 0, s: 0 }); q.x = x; q.y = Math.max(y, Q.y + 0.01); q.z = z; q.s = n * 0.05; n++; };
    const from = this.shown === undefined ? this.size : damp(this.shown, this.size, 6, dt); this.shown = from; if (knit) this.g.rock.localToWorld(tmp.set(0.02, 0.76, 0.27)); else tmp.set(Q.x, Q.y + 0.02, Q.z);
    if (end) tmp.lerp(tmp2.copy(B).setY(lerp(Q.y, B.y, end)), end); for (let i = 0; i < LINE; i++) { const u = i / (LINE - 1), e = u * u * (3 - 2 * u); put(lerp(B.x, tmp.x, u), lerp(B.y, tmp.y, lerp(u, e, 0.25)) - 4 * sag * u * (1 - u) * 0.75, lerp(B.z, tmp.z, u)); }
    if (!knit) for (let j = this.loops.length - 1; j >= 0; j--) { const o = this.loops[j]; if (o.k < 0.03) continue; for (let i = 0; i < LOOP; i++) { const a = o.a + (i / LOOP) * TAU * 1.05, r = o.r * o.k, sh = this.shake * 0.02 * Math.sin(a * 3 + this.age * 40); put(Q.x + o.x * o.k + Math.cos(a) * r + sh, Q.y + 0.03 + o.up + sh * 0.4, Q.z + o.z * o.k + Math.sin(a) * r * o.e); } }
    l.length = n; this.strand.draw(l, n + 9, this.age, this.fade); this.m.position.copy(B); const k = Math.max(1e-4, from * this.fade * smooth(0, 0.25, this.age)); this.m.scale.setScalar(k); if (s === 'roll') { this.m.rotation.x += dt * 9; this.m.rotation.y += dt * 2; } else this.m.rotation.set(this.turn * 0.7, this.turn * 0.23, 0); this.glow.position.copy(B); this.glow.scale.setScalar(0.12 + k * 3.4); this.glow.material.uniforms.uA.value = 0.6 * this.fade * Math.min(1, from / 0.03);
  }
  /** The stripe in her knitting: on the piece as it hangs from the needles (#knitting in entities/granny.js). k: how much of it is there already, one row after the other */
  #stripe(k) {
    if (!this.band) { const g = new THREE.PlaneGeometry(1, 1, 24, 4), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const v = 0.088 + (p.getY(i) + 0.5) * 0.042, x = p.getX(i) * 0.171; uv.setXY(i, x / 0.17 + 0.5, 1 - v / 0.3); p.setXYZ(i, x + Math.sin(v * 18) * 0.006, -Math.min(v, 0.07) - Math.max(0, v - 0.07) * 0.06 + 0.0022, 0.0125 + Math.max(0, v - 0.05) * 0.85 + Math.sin(x * 40) * 0.004); } g.computeVertexNormals(); const M = this.level.M.knitPiece.clone(); M.color.set(0xff9428); M.emissive.set(0xff7412); M.emissiveIntensity = 0.42; M.emissiveMap = M.map; this.band = new THREE.Mesh(g, M); this.g.knit.add(this.band); }
    this.band.geometry.setDrawRange(0, Math.floor(k * 24 * 4) * 6); this.band.visible = k > 0;
  }

  // ---- The cat sits in front of the yarn, for as long as the player leaves her there
  #sit(p) {
    this.sat = this.since = 0; this.close = false; const E = (this.eye = tmp2.copy(this.Q).lerp(this.lap.pos, 0.42).setY(this.S.y + 0.52).clone()); this.was = p.pos.clone().setY(p.pos.y + 0.5); this.view = { yaw: this.side + 1.2, pitch: 0.22, dist: 2.95, dip: 0.5, look: this.look.copy(this.was) }; this.eye = E; p.attach(this);
  }
  control(dt, p, input, mv) {
    const t = (this.sat += dt), S = this.S, W = this.view, near = this.state === 'knit' || this.state === 'end'; W.dip = near ? 0.25 : 0.5; /* what she says must not lie over the yarn */ if (near && !this.close) { this.close = true; this.was.copy(this.look); this.since = t; this.g.rock.localToWorld(this.eye.set(0, 0.72, 0.3)); W.yaw = this.side + 0.42; W.pitch = 0.62; W.dist = 1.25; } this.look.lerpVectors(this.was, this.eye, smooth(0, 1.4, t - this.since)); const l = flat(p.pos, S), goes = l > 0.05 && t < 4; if (goes) { const a = Math.atan2(S.x - p.pos.x, S.z - p.pos.z), v = Math.min(1.1, l * 3.5); p.yaw = dampAngle(p.yaw, a, 7, dt); p.pos.x += Math.sin(a) * v * dt; p.pos.z += Math.cos(a) * v * dt; this.level.physics.resolve(p.pos, 0.2, 0.5, 0.2); p.hostSpeed = v; } else { p.hostSpeed = 0; p.yaw = dampAngle(p.yaw, Math.atan2(this.Q.x - p.pos.x, this.Q.z - p.pos.z), 5, dt); }
    p.pos.y = this.level.physics.ground(p.pos.x, p.pos.z, p.pos.y + 0.3).y; p.pose = goes ? 'walk' : 'sit'; p.gaze = this.state === 'wind' && this.tight >= 1 ? this.Q : this.ball;
    const tight = this.state === 'wind' && this.n < MANY && this.tight >= 1 && !this.pull; if (tight && !goes) this.game.hud.prompt('Pull it loose'); if (this.state === 'wind' && !goes && this.hit <= 0 && input.hit('act')) { p.model.press = 0.05; p.model.swatSide = this.n % 2 ? 1 : -1; p.swat(); this.hit = 0.16; this.shake = 0.5; if (tight) this.pull = true; }
    return !(!this.state || this.state === 'off' || (this.state === 'end' && this.t > 2.4) || (t > 0.5 && mv.mag > 0.4) || input.hit('jump'));
  }
  released(p) { p.hostSpeed = 0; p.model.press = null; this.view = null; this.pull = false; if (p.gaze === this.Q || p.gaze === this.ball) p.gaze = null; if (this.state && this.state !== 'end' && this.state !== 'knit') { this.state = 'off'; this.lap.eyes = undefined; } }
}
