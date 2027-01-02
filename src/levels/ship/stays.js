import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { chime } from './again.js';
import { onPage } from './crew.js';
import { Shape } from './chamber.js';
import { DECK } from './plan.js';
import { wait } from './scene.js';
import { made } from './song.js';
import { BEAT, NOTES } from './twenty.js';
import { BENCH, CAT, HER, HIM, RACK, TOP, acts, atB, atR, goes, headAt, headTo, inHand, lies, turn } from './pair.js';

// What stays after the last chapter of the love story (love.js). There is a stool at his workbench now. Part of the time she sits there with her list and part of the time she is at the rack, and she changes over while nobody looks. The pencil goes back and forth between them.
// The music box stands on the bench, and the cat can turn it. lv_all: she has counted all the bags for once, and said so.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, Y = DECK.hold.y, a = new V(), b = new V(), c = new V(), d1 = new V(), T1 = new V(), E = new THREE.Euler(), UP = new V(0, 1, 0), M = new THREE.Matrix4(), ROUND = 48 * BEAT, BAR = 3 * BEAT;
/** The stool: where it stands, and how high it is. The music box on the bench, between the fan and the vise */
const SEAT = atB(0.555, 0, -0.10), HIGH = 0.60, BOX = atB(0.40, TOP + 0.002, 0.66), BY = atB(0.40, TOP + 0.05, 0.66);
/** Her list on her knees, against the edge of the bench */
const LAP = new V(0.02, HIGH + 0.195, 0.335), LAP_TURN = new Q().setFromEuler(new THREE.Euler(1.12, 0.05, 0, 'YXZ')), KNEE = { L: new V(0.12, 0.6, 1), R: new V(-0.12, 0.6, 1) };
/** The list again: which way its page faces, and where the fingers point on it while she writes */
const OUT = new V(0, 0, -1).applyQuaternion(LAP_TURN), ALONG = new V(0.62, 0.78, 0).applyQuaternion(LAP_TURN);
/** Behind an ear, from the eyes: her right one and his left one, which are next to each other */
/** Where she holds out her hand, between the two of them */
const GIVES = atB(0.285, 1.055, 0.355);
const EAR = [0.0905, 0.004, -0.030], EAR_TURN = new Q().setFromUnitVectors(new V(0, 0, 1), new V(-0.11, 0.32, 0.94).normalize());
/** A pencil between thumb and finger, across the hand, on the way to somebody's ear */
const TAKES = { R: [new V(0.028, -0.045, 0.118), turn(0, PI / 2, 0)], L: [new V(-0.028, -0.045, 0.118), turn(0, PI / 2, 0)] };

const HIS = { more: ['I\u2019ve got Noor\u2019s pencil again, but don\u2019t tell her.', 'The music box runs fine without that cogwheel.', 'You can turn the music box whenever you like. It\u2019s next to the vise.', 'I\u2019ve written to my brother about Noor and me.'], float: ['That wasn\u2019t us, this time they really are just resting.', 'Hang on to something.'] };
/** While she sits next to him */
const SIDE = { more: ['Don\u2019t mind us, we\u2019re working.', 'The music box runs fine without that cogwheel.', 'You can turn the music box whenever you like. It\u2019s next to the vise.'], float: HIS.float };
const RACKS = { more: ['Dario\u2019s got my pencil, and he thinks I haven\u2019t noticed.', 'I\u2019ve put a stool at his workbench, and it\u2019s bolted to the floor.', 'Renzo still wants to know who won that bet.'], float: ['I\u2019ll start counting again when the bags stop floating.'] };
const STOOLS = { more: ['I can do my list just as well over here.', 'He hums when he works.', 'Watch my pencil for me, will you? It keeps disappearing.'], float: ['See, that\u2019s why it\u2019s bolted down.'] };
const ALL = 'Fifty-eight, fifty-nine, sixty, all there.';

/** Her right hand with the pencil, along the lines of the list on her knees, from her left to her right. u: how far along this one; at the end the tip comes off the paper and goes back */
function jots(s, f, dt, u) {
  if (!s.grip) { s.grip = f.grips(); s.sheet = onPage(OUT.toArray(), ALONG.toArray()); const [z, y] = s.sheet, x = b.set(...y).cross(c.set(...z)).normalize(); s.off = new V().copy(f.nib).applyMatrix4(M.makeBasis(x, a.crossVectors(c.normalize(), x), c)); }
  const back = smooth(0.84, 1, u), at = clamp(u / 0.84) - back, k = Math.floor(s.line / 2.4), row = (k % 4) * (1 - back) + ((k + 1) % 4) * back, on = back > 0 && back < 1 ? 0 : 1;
  b.set(0.052 - 0.098 * at, 0.052 - 0.012 * row + 0.0026 * on * Math.sin(s.t * 13), -0.006 - 0.014 * Math.sin(back * PI)).applyQuaternion(LAP_TURN).add(LAP).sub(s.off); b.y += f.rise; goes(s, 'R', dt, b, ...s.sheet, null, 16);
}
/** She sits on the stool, with her feet on the ring and her list on her knees. s.leans: how far she leans against him. s.writes: she has got her pencil */
function helps(s, dt, n, f) {
  const k = (s.lean_ = damp(s.lean_ || 0, (s.leans || 0) * (1 - n), 2.2, dt)); f.sit = HIGH; f.back = 0; f.rise = 0.05 * n + Math.sin(s.t * 0.6) * 0.008 * n; f.play('rest'); s.way = 0; f.bow = 0.10; if (k > 0.001) { f.free = Math.max(n, 1); f.tip.setFromEuler(E.set(0, 0, 0.27 * k)); }
  for (const [e, x] of [['L', 0.085], ['R', -0.085]]) { s.foot(e, x, 0.255 + f.rise, 0.150, 0.10); s['F' + e].pole = KNEE[e]; } const B = s.board; if (B && !s.unlist) { B.position.copy(LAP); B.position.y += f.rise; B.quaternion.copy(LAP_TURN); }
  const y = LAP.y + f.rise, z = LAP.z, w = s.writes ? 1 : 0; goes(s, 'L', dt, a.set(0.175, y - 0.05, z - 0.10), [-0.25, 0.10, 0.96], [0.55, -0.72, 0.30], [0.4, 0.4, 0.2], 5); s.line = (s.line || 0) + dt * w; const u = (s.line % 2.4) / 2.4;
  f.writing = w > 0; if (w) jots(s, f, dt, u); else goes(s, 'R', dt, b.set(-0.135, y - 0.015, z - 0.10), [0.20, -0.10, 0.97], [-0.30, 0.94, 0.05], [0.3, 0.3, 0.2], 4);
  if (!f.look) f.look = f.world(c.set(0.02, y, z));
}
/** The stool: a plate on the floor with four bolts, a pillar, a ring for the feet and a padded seat */
function stool() {
  const S = new Shape(() => 1), G = [0.255, 0.275, 0.205], D = [0.045, 0.046, 0.05], M = [0.50, 0.50, 0.49], ring = (r, y, n = 24) => Array.from({ length: n }, (_, k) => [r * Math.cos((k / n) * 2 * PI), y, r * Math.sin((k / n) * 2 * PI)]);
  S.tube([[0, 0, 0], [0, 0.009, 0], [0, 0.012, 0]], [0.150, 0.150, 0.146], 28, 'paint', G, { wear: 0.55, caps: true }).screws([0, 1, 2, 3].map((k) => [0.118 * Math.cos((k + 0.5) * PI / 2), 0.012, 0.118 * Math.sin((k + 0.5) * PI / 2)]), [0, 1, 0], 0.013); S.tube([[0, 0.010, 0], [0, 0.030, 0], [0, 0.034, 0], [0, HIGH - 0.05, 0]], [0.044, 0.040, 0.026, 0.026], 16, 'metal', M, { gloss: 0.6 });
  S.tube(ring(0.150, 0.235), 0.0095, 8, 'metal', M, { closed: true, gloss: 0.6, wear: 0.5 }); for (const t of [0.25, 0.75, 1.25, 1.75]) S.tube([[0.02 * Math.cos(t * PI), 0.235, 0.02 * Math.sin(t * PI)], [0.150 * Math.cos(t * PI), 0.235, 0.150 * Math.sin(t * PI)]], 0.007, 6, 'metal', M, { gloss: 0.6 });
  S.tube([[0, HIGH - 0.058, 0], [0, HIGH - 0.052, 0], [0, HIGH - 0.046, 0]], [0.120, 0.158, 0.160], 28, 'paint', G, { wear: 0.4, caps: true }).tube([[0, HIGH - 0.046, 0], [0, HIGH - 0.034, 0], [0, HIGH - 0.014, 0], [0, HIGH - 0.003, 0], [0, HIGH, 0]], [0.158, 0.166, 0.165, 0.150, 0.110], 28, 'rubber', D, { gloss: 0.35, caps: true }); return made(S);
}

export class Stays {
  constructor(love) { this.love = love; this.level = love.level; this.game = love.game; [this.him, this.her] = love.cast; this.at = null; this.run = this.step = null; this.age = 0; this.t = this.to = 0; this.i = 0; this.rate = 0; this.quiet = 0; this.pen = 'her'; }
  /** The love story is over, and nothing is left of its last scene */
  get may() { const { love } = this; return love.n > 16 && !love.six.set && !love.six.run; }
  /** Nobody needs them for anything else */
  get #free() { const L = this.level, l = L.lint?.n; return !L.farewell.on && !L.parting && !(l > 0 && l < 7) && !this.love.on && ![this.him, this.her].some((s) => s.away || s.deck !== 'hold'); }
  get #unseen() { const T = this.love.three, up = (p) => new V(p.x, Y + 1, p.z); return this.her.near > 40 || (this.her.near > 3 && this.him.near > 3 && T.unseen(up(BENCH), up(SEAT), up(RACK))); }
  start() { this.early = 0.6; }
  #builds() {
    if (this.stool) return; const L = this.level, m = (this.stool = stool()), T = this.love.three; m.position.copy(SEAT); m.rotation.y = BENCH.yaw; L.scene.add(m); const k = (this.wall = L.physics.addCylinder({ x: SEAT.x, z: SEAT.z, r: 0.165, bottom: Y, top: Y + HIGH, tag: 'nocam' })); k.foot = 'soft'; T.box.to(lies(BOX, turn(0, BENCH.yaw + PI + 0.30, 0)), 0); T.whole(); T.fit = true; T.box.m.visible = T.cog.m.visible = true;
  }
  /** Whose ear it is behind */
  #wears(who) { const { love, him } = this; this.pen = who; if (who === 'her') return love.wears(); const S = him.f.S, h = S.b.Head * 3; love.pencil.wear(him.f, new V(EAR[0] - S.H[h], S.eyes.y + EAR[1] - S.H[h + 1], EAR[2] - S.H[h + 2]).addScaledVector(d1.set(0, 0, 1).applyQuaternion(EAR_TURN), -0.020), EAR_TURN); }
  /** Over to the stool, or back to the rack. Nobody sees how */
  #goes(to) {
    const { her, him } = this, f = her.f, P = this.level.physics; this.run = this.step = null; for (const s of [her, him]) this.#ends(s); this.at = to; this.age = 0; f.done = false; her.spin = her.turns = 0; f.bow = f.twist = f.tilt = 0;
    if (to === 'stool') { this.did = her.role || null; her.role = helps; her.lean_ = her.leans = 0; f.pos.set(SEAT.x, Y, SEAT.z); f.yaw = BENCH.yaw; P.move(her.wall, SEAT.x, SEAT.z); this.wall.on = false; this.long = 110 + Math.random() * 60; this.run = this.#sits(); } else { this.#leaves(); this.long = 70 + Math.random() * 50; }
    her.writes = false; this.#wears('him'); her.late = to === 'stool' ? STOOLS : RACKS; him.late = to === 'stool' ? SIDE : HIS; her.last = him.last = null; if (to === 'rack' && !this.game.noted('lv_all')) this.run = this.#counts();
  }
  #leaves() { const { her } = this, f = her.f; this.at = 'rack'; if (this.wall) this.wall.on = true; her.leans = her.lean_ = 0; her.writes = f.writing = false; f.sit = f.back = null; f.tilt = 0; her.feet(false); her.FL = her.FR = null; if (her.role === helps) { her.role = this.did; f.pos.copy(her.home.pos); f.yaw = her.home.yaw; f.done = false; this.level.physics.move(her.wall, f.pos.x, f.pos.z); } }
  /** Whoever has reached for something goes on with what they did before */
  #ends(s) { if (s.role !== acts || !s.does?.stays) return; s.role = s.before || null; s.before = s.does = null; s.f.twist = s.f.tilt = 0; s.let('R'); s.let('L'); }
  #part(s, how = {}) { return Object.assign(this.love.casts(s, { base: true, stays: true }), how); }

  /** The first time that she has come to the end of them. She waits until the cat is there to hear it */
  *#counts() {
    const { him, her, level: L } = this, C = L.crew; let t = 0; yield (dt) => (t = this.#calm && her.near < 4.8 && C.free && !L.asking && !this.love.cat.host ? t + dt : 0) > 0.8; const B = this.#part(her, { eye: atR(-0.1, 1.5, 1.1), R: (s, f, dt) => { const k = Math.floor(s.t / 0.75) % 3; goes(s, 'R', dt, b.set(-0.2 + k * 0.1, 1.42 - k * 0.06, 0.46), [0.15, 0.4, 0.9], [-0.3, 0.9, -0.1], [0.75, 0.6, 0], 5); } }); yield wait(1.6);
    this.game.note('lv_all'); const s = her.say(ALL); C.quiet = s + 6; her.owes = him.owes = 0; yield wait(Math.max(2.2, s * 0.7)); B.R = null; B.eye = HIM; B.twist = -0.35; B.glad = 0.8; yield wait(0.7); const A = this.#part(him, { eye: HER, twist: 0.55, glad: 0.6 }); yield wait(2.2); A.eye = null; A.twist = 0; this.#ends(him); B.eye = CAT; yield wait(1.4); B.twist = 0; this.#ends(her); this.long = this.age + 25;
  }

  // ---- side by side
  *#sits() {
    let k = 0; yield wait(5 + Math.random() * 5); for (;;) { while (!this.#calm) yield wait(0.5); if (this.pen === 'him') yield* this.#takes(); else if (k++ % 2) yield* this.#lends(); else yield* this.#leans(); yield wait(7 + Math.random() * 8); }
  }
  get #calm() { const { him, her } = this; return this.level.drift.phase === 'way' && [him, her].every((s) => !(s.word > 0) && s.gaze <= 0 && !(s.turns > 0) && s.role !== acts) && !this.sings; }
  /** She leans against him for a while, and he goes on working, only a little slower */
  *#leans() { const { him, her } = this; her.leans = 1; yield wait(0.9); const B = this.#part(her, { eye: atB(0.05, 1.0, 0.55), doze: 0.35, glad: 0.4, tilt: 0.34 }); yield wait(1.4); const A = this.#part(him, { eye: HER, tilt: -0.14, glad: 0.5, twist: 0.12 }); yield wait(2.6); A.eye = null; A.tilt = -0.08; A.twist = 0; this.#ends(him); B.doze = 0.9; yield wait(4 + Math.random() * 4); B.doze = 0; B.tilt = 0; yield wait(0.4); this.#ends(her); her.f.doze = 0; her.leans = 0; yield wait(1); }
  /** A hand goes to a pencil behind an ear. w: whose head, x: on which side of it */
  #ear(e, w, x, off = 0) { return (s, f, dt) => { const h = w.f; headAt(h, [x * (0.108 + off), 0.028 + off * 0.3, 0.070 + off * 0.8], a); f.local(a, b); const z = headTo(h, c.set(-0.16 * x, 0.10, -0.98)).applyAxisAngle(UP, -f.yaw), y = headTo(h, d1.set(0.93 * x, 0.36, 0)).applyAxisAngle(UP, -f.yaw); goes(s, e, dt, T1.copy(b).addScaledVector(z, -0.10).addScaledVector(y, 0.022), z.toArray(), y.toArray(), [0.45, 0.55, 0.05], 5); }; }
  /** She needs her pencil. She holds out her hand without a word, and he takes it from behind his ear and gives it to her */
  *#takes() {
    const { him, her, love } = this, B = this.#part(her, { eye: HIM, glad: 0.2 }); yield wait(1); B.R = (s, f, dt) => goes(s, 'R', dt, b.set(-0.225, 0.985, 0.355), [-0.34, 0.16, 0.93], [-0.12, -0.98, 0.10], [0.16, 0.2, 0.35], 4); yield wait(1.1); const A = this.#part(him, { eye: HER, twist: 0.2 }); yield wait(0.7); A.glad = 0.5; A.L = this.#ear('L', him, 1); let t = 0; yield (dt) => (t += dt) > 0.4 && (him.toL.off < 0.03 || t > 1.6); love.pencil.to(inHand(him, 'L', ...TAKES.L), 0.12); this.pen = 'hand'; yield wait(0.12);
    A.eye = GIVES; B.eye = GIVES; A.L = (s, f, dt) => goes(s, 'L', dt, f.local(GIVES, a).add(d1.set(-0.075, 0.075, -0.085)), [0.52, -0.50, 0.70], [0.42, 0.85, 0.30], [0.5, 0.6, 0.05], 4); t = 0; yield (dt) => (t += dt) > 0.5 && (him.toL.off < 0.03 || t > 1.8); yield wait(0.15); love.pencil.to(inHand(her, 'R', ...TAKES.R), 0.2); yield wait(0.25); B.eye = HIM; B.glad = 0.5; A.eye = HER; A.L = null; yield wait(1.1); B.R = null; B.eye = null; this.#ends(her); her.writes = true; const g = her.f.grips(); love.pencil.to(inHand(her, 'R', g.at, g.turn), 0.5); yield wait(1.2); A.eye = null; this.#ends(him); yield wait(9 + Math.random() * 6);
    const C = this.#part(her, { R: this.#ear('R', her, -1, 0.02), eye: null }); her.writes = false; love.pencil.to(inHand(her, 'R', ...TAKES.R), 0.4); t = 0; yield (dt) => (t += dt) > 0.6 && (her.toR.off < 0.04 || t > 1.6); this.#wears('her'); C.R = null; yield wait(0.2); this.#ends(her);
  }
  /** And he takes it back when she is not looking */
  *#lends() {
    const { him, her, love } = this, A = this.#part(him, { eye: HER, twist: 0.25, glad: 0.3 }); yield wait(0.8); A.L = this.#ear('L', her, -1, 0.04); yield wait(0.7); A.L = this.#ear('L', her, -1); let t = 0; yield (dt) => (t += dt) > 0.4 && (him.toL.off < 0.03 || t > 1.4); love.pencil.to(inHand(him, 'L', ...TAKES.L), 0.15); this.pen = 'hand'; yield wait(0.2); A.eye = null; A.twist = 0; A.L = this.#ear('L', him, 1, 0.03); t = 0; yield (dt) => (t += dt) > 0.5 && (him.toL.off < 0.04 || t > 1.6); this.#wears('him'); A.L = null; yield wait(0.4); this.#ends(him); const B = this.#part(her, { eye: HIM, glad: 0.4, twist: -0.15 }); yield wait(1.8); B.eye = null; this.#ends(her);
  }

  update(dt) {
    const { love, level: L, her, him, game: G } = this, play = G.state === 'play'; this.early -= dt; if (this.at && !this.may) { this.run = null; return; } if (!this.may) return; if (!this.stool && (this.early > 0 || this.#unseen)) this.#builds(); if (!this.stool) return; this.#plays(dt, play);
    if (this.at === 'stool' && her.role !== helps && !(her.role === acts && her.does?.stays)) { this.run = this.step = null; this.#ends(him); this.#leaves(); this.#wears('her'); this.age = 0; this.long = 60; } /* somebody else needs her */
    if (play) this.age += dt;
    if (!this.at) { if (this.early > 0 || this.#unseen) this.#goes(G.noted('lv_all') && this.#free ? 'stool' : 'rack'); return; } const free = this.#free; if (this.at === 'rack' ? free && this.age > this.long && G.noted('lv_all') : !free || this.age > this.long) if (L.drift.phase === 'way' && this.#unseen && !(her.word > 0) && her.role !== acts) this.#goes(this.at === 'rack' ? 'stool' : 'rack');
    if (this.run && play && (!this.step || this.step(dt))) { const k = this.run.next(); if (k.done) this.run = this.step = null; else this.step = k.value; }
  }

  // ---- the music box
  /** One bar with every turn */
  #plays(dt, play) {
    const { love, him, her, game: G } = this, T = love.three; if (!play) return; const on = this.to - this.t > 1e-4; this.rate = damp(this.rate, on ? 1 : 0, on ? 9 : 6, dt); if (this.rate < 0.01) this.rate = 0; T.spin += dt * 3.8 * this.rate; if (on) { this.t = Math.min(this.to, this.t + dt); for (;;) { const k = this.i, N = NOTES[k % NOTES.length]; if (N[0] - 0.35 + Math.floor(k / NOTES.length) * ROUND >= this.t) break; this.i++; chime(G.audio, BY, N[1], 2.4, N[2]); } this.quiet = 2.5; }
    if (this.quiet > 0) { this.quiet -= dt; G.audio.hark(0); this.level.crew.quiet = Math.max(this.level.crew.quiet, 2); } const was = this.sings; this.sings = this.quiet > 0; if (this.sings || was) for (const [s, o] of [[him, HER], [her, HIM]]) { if (s.role === acts || s.deck !== 'hold') continue; if (this.sings && !(s.word > 0)) { s.sees = o; s.gaze = Math.min(s.gaze, 0); s.f.twist = this.at === 'stool' ? 0 : s === him ? 0.6 : -0.35; } else if (s.sees === o) { s.sees = null; s.f.twist = 0; } }
  }
  target(p) { if (!this.stool || !this.may || p.host || this.level.drift.floating) return null; const low = p.pos.y - Y, d = Math.hypot(BOX.x - p.pos.x, BOX.z - p.pos.z); return low > 0.7 && low < 1.2 && d < 0.75 ? { pos: BY.clone(), label: 'Turn the crank', range: 1.0, weight: -1.5, act: () => { p.swat(); this.to = Math.max(this.to, (Math.floor(this.t / BAR + 1e-3) + 1) * BAR); if (this.to - this.t < BAR * 0.4) this.to += BAR; } } : null; }
}
