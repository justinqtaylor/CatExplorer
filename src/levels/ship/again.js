import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { GOLD, Glow } from '../beach/glow.js';
import { wait } from './scene.js';
import { DECK } from './plan.js';
import { BENCH, CAT, HER, HIM, LIST, PINCH, Prop, RACK, TOP, acts, atB, atR, goes, inHand, reaches, turn } from './pair.js';

// Ask me again: the third chapter of the love story (love.js). Both of them tell the cat about the same evening, each on their own side of the hold: she on the bags, with the cat on her list, and he at his workbench, with a music box that nobody knows about.
// One cogwheel is missing. The cat takes it out of the little drawer at the end of the rack, right next to her, and then the box plays three notes. That is all that happens.
// Whoever leaves in the middle hears the rest later, from the line on at which she has left.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, Y = DECK.hold.y, UP = new V(0, 1, 0), v = new V(), a = new V(), b = new V(), c = new V(), d1 = new V(), d2 = new V(), q1 = new Q(), q2 = new Q(), E = new THREE.Euler(), at = (x, y, z) => new V(x, Y + y, z);
/** Two bags, one on top of the other, and how she sits on them: where her feet are, which way she looks, how high the seat is and how far behind her feet */
const SACKS = [['sackb', at(1.95, 0.155, 10.20), turn(0, -0.07, 0)], ['sack', at(1.97, 0.458, 10.17), turn(0.02, 0.10, 0.02)]], SIT = { x: 1.20, z: 10.16, yaw: -PI / 2 - 0.12, y: 0.565, back: -0.44 };
/** The little cabinet at the end of the rack, the drawer in it that opens, and the boxes she counts from, with the shiny lid */
const BINS = at(3.08, 0, 11.47), BIN = at(3.209, 0.333, 11.334), TINS = at(2.05, 0, 11.24), TURN = -0.51, COUNTS = at(2.05, 0, 10.72), SEAT = at(3.17, 0, 10.86);
/** The small drawer that hangs under his workbench, on his right */
const TILL = atB(-0.34, 0.755, 0.415), PULL = 0.20;
/** The axles of the music box, in its own frame: the wheel that is missing, and the crank */
const AXLE = new V(0.041, 0.034, -0.0149), CRANK = new V(0.041, 0.0225, -0.0300), SONG = [880, 1480, 1318.5];
/** Where they danced */
const PARTY = at(-3.4, 0.9, 8.4), ROOM = at(0.2, 0.85, 8.2);

const SAY = {
  row: 'You\u2019re lying on row fifty-two.', fine: 'Fine, then I\u2019ll take a break.', party: 'The night we left, there was a party down here. Right over there, between the crates.', dance: 'Dario and I danced, but it was only one song. And then he asked me: \u2018Will you stay with me?\u2019', happy: 'I was so happy, I didn\u2019t know what to say. So I said: \u2018Ask me again when we get there.\u2019', joke: 'It was a joke! It was supposed to last until breakfast.', never: 'He\u2019s never asked again, and I think he\u2019s forgotten all about it. And in thirteen days, we\u2019re there.', number: 'You know what else I count? How often he looks over here.', nine: 'Today it was nineteen times.', twenty: 'Twenty.',
  long: 'You were over there for a long time. Did she say anything about me?', cat: 'That\u2019s all right, you don\u2019t have to tell me.', nobody: 'Nobody knows about this. It plays the song we danced to, the night we left.', asked: 'I asked her something that night, and she said: \u2018Ask me again when we get there.\u2019 So for eleven years I haven\u2019t said a word about it.', nice: 'I think she was just being nice, and that it was a no.', again: 'But she said \u2018again\u2019, and you don\u2019t say \u2018again\u2019 if you mean no. Do you?', wheel: 'It\u2019s missing one cogwheel. Noor\u2019s got some in the little drawer at the end of the rack. But if I ask her for one, she\u2019ll ask me what it\u2019s for, and I can\u2019t lie to her. I never could.',
  ask: 'Could you get me one?', yes: 'The smallest one, and be quiet about it, because she hears everything.', no: 'That\u2019s all right, it\u2019s waited this long.',
  count: 'Fifty-one, fifty-two.', drawer: 'There\u2019s a cat in my drawer.', three: 'Fifty-three.', wrote: 'One cogwheel, the smallest size, to Dario. He\u2019ll tell me when he\u2019s ready.',
  days: 'Thirteen days, and I can wait thirteen more.', hear: 'Did you hear that, too?',
};

/** She sits on the bags, with the list on her knees. s.down: 0 she stands in front of them, 1 she sits. s.does as in `acts`; up: she gets up, flat: the list lies flat, because there is somebody on it */
const KNEE = { L: new V(0.10, 0.6, 1), R: new V(-0.10, 0.6, 1) }, LAP = [new V(0.02, SIT.y + 0.185, SIT.back + 0.345), new Q().setFromEuler(new THREE.Euler(1.18, 0.05, 0, 'YXZ')), new Q().setFromEuler(new THREE.Euler(1.50, 0.05, 0, 'YXZ'))], FRONT = [new V(0.12, 1.10, 0.31), new Q().setFromEuler(new THREE.Euler(0.95, 0.12, 0, 'YXZ'))];
function rests(s, dt, n, f) {
  const A = s.does; if (!A) { s.role = s.before || null; return; } const S = f.S; s.down = clamp(s.down + clamp((A.up ? 0 : 1) - s.down, -dt / 1.3, dt / 1.3)); const k = smooth(0, 1, s.down), top = S.hip - S.seat - 0.085 * (S.hip / 0.93) - 0.012; f.sit = top + (SIT.y - top) * k; f.back = 0.02 + (SIT.back - 0.02) * k; f.rise = 0.05 * n + Math.sin(s.t * 0.6) * 0.01 * n; f.play('rest'); s.way = 0; f.bow = (A.bow || 0) + 0.10 * k + 0.36 * Math.sin(k * PI); f.twist = A.twist || 0;
  for (const [e, x] of [['L', 0.105], ['R', -0.10]]) { s.foot(e, x, 0.085 + 0.03 * n, -0.03 + (e === 'L' ? 0.05 : -0.03) * k, 0); s['F' + e].pole = KNEE[e]; }
  const B = s.board, w = (s.flat = damp(s.flat || 0, A.flat ? 1 : 0, 4, dt)); if (B && !s.unlist) { B.position.lerpVectors(FRONT[0], LAP[0], k); B.position.y += f.rise - 0.035 * w * k; B.quaternion.slerpQuaternions(FRONT[1], q2.slerpQuaternions(LAP[1], LAP[2], w), k); }
  const y = B ? B.position.y : 0.8, z = B ? B.position.z : 0; if (A.L) A.L(s, f, dt); else goes(s, 'L', dt, a.set(0.175, y - 0.05, z - 0.10), [-0.25, 0.10, 0.96], [0.55, -0.72, 0.30], [0.4, 0.4, 0.2], 5);
  if (A.R) A.R(s, f, dt); else goes(s, 'R', dt, b.set(-0.055 + 0.018 * Math.sin(s.t * 5.1) * (Math.sin(s.t * 0.7) > -0.2), y + 0.075, z - 0.095), [0.32, -0.42, 0.85], [-0.45, 0.80, 0.35], [0.6, 0.7, 0], 5);
  f.look = A.eye !== undefined ? A.eye : f.look || f.world(c.set(0.02, y, z)); if (A.glad != null) f.glad = A.glad;
}
/** Thumb and finger of a hand close on a place in the room. z: along the fingers, y: the back of the hand, both in their own frame */
export const pinch = (e, P, z, y, curl, r = 6) => { const Z = new V(...z).normalize(), X = new V().crossVectors(new V(...y), Z).normalize(), U = new V().crossVectors(Z, X), h = PINCH[e]; return (s, f, dt) => goes(s, e, dt, f.local(P(), a).addScaledVector(X, -h.x).addScaledVector(U, -h.y).addScaledVector(Z, -h.z), z, y, curl, r); };

/** The dark place on the floor under something heavy: half its width and depth, and how it is turned */
function shade(scene, x, z, hx, hz, yaw = 0) {
  const e = 0.16, m = new THREE.Mesh(new THREE.PlaneGeometry((hx + e) * 2, (hz + e) * 2).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uHalf: { value: new THREE.Vector2(hx, hz) } }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'uniform vec2 uHalf; varying vec2 vP; void main(){ vec2 d = abs(vP) - uHalf + .04; float o = length(max(d, 0.)) + min(max(d.x, d.y), 0.); gl_FragColor = vec4(0., 0., 0., .72*pow(1. - smoothstep(-.10, .19, o), 1.6)); }' }));
  m.position.set(x, Y + 0.004, z); m.rotation.y = yaw; m.userData.noWall = true; m.visible = false; scene.add(m); return m;
}

/** One tooth of its comb */
export function chime(A, at, f, t = 2.2, k = 1) { A.from(at, () => { A.tone({ f, t, g: 0.13 * k, wet: 1, a: 0.002 }); A.tone({ f: f * 2.003, t: t * 0.4, g: 0.018 * k, wet: 1, a: 0.002 }); A.tone({ f: f * 6.27, t: 0.13, g: 0.022 * k, wet: 1, a: 0.001 }); A.hiss({ f0: 5200, t: 0.012, g: 0.03 * k, q: 2 }); }); }

export class Again {
  constructor(love) {
    const L = (this.level = love.level), S = L.scene, P = L.picture; this.love = love; this.game = L.game; [this.him, this.her] = love.cast; this.live = this.run = this.set = this.sat = null; this.age = 0; this.one = this.two = 0; this.pull = this.out = 0; this.glow = new Glow(S, GOLD, { r: 0.24, k: 0.8 });
    const piece = (n, to = S) => { const m = P.piece(n, 'hold'); m.matrixAutoUpdate = true; m.visible = to !== S; to.add(m); return m; }, box = (o) => { const k = L.physics.addBox({ tag: 'nocam', ...o }); k.foot = 'hard'; k.on = false; return k; };
    this.sacks = SACKS.map(([n, p, q]) => { const m = piece(n); m.position.copy(p); m.quaternion.copy(q); return m; }); this.bins = piece('bins'); this.bins.position.copy(BINS); this.bin = piece('bin'); this.tins = piece('tins'); this.tins.position.copy(TINS); this.tins.rotation.y = TURN; this.till = piece('till'); this.till.position.copy(TILL); this.till.rotation.y = BENCH.yaw; this.tray = piece('tillbox'); this.tray.rotation.y = BENCH.yaw;
    const m = piece('mbox'); this.drum = piece('mdrum', m); this.drum.position.set(0, 0.024, 0.008); this.crank = piece('mcrank', m); this.crank.position.copy(CRANK); this.box = new Prop(L, m); this.cog = new Prop(L, piece('cog')); this.tilt = new Q(); this.spin = 0;
    this.dark = [shade(S, 1.95, 10.20, 0.44, 0.29, -0.07), shade(S, BINS.x, BINS.z, 0.19, 0.13), shade(S, TINS.x, TINS.z, 0.28, 0.20, TURN)]; this.walls = [box({ x: 1.96, z: 10.19, hx: 0.47, hz: 0.32, bottom: Y, top: Y + 0.62 }), box({ x: BINS.x, z: BINS.z, hx: 0.20, hz: 0.14, bottom: Y, top: Y + 0.50 }), box({ x: TINS.x, z: TINS.z, hx: 0.29, hz: 0.21, yaw: TURN, bottom: Y, top: Y + 0.87 }), box({ x: 1.33, z: 10.16, hx: 0.30, hz: 0.36, bottom: Y + 0.60, top: Y + SIT.y + 0.145 })]; /* the last one is her lap, so that the cat lies level on it */ this.walls[0].foot = 'soft'; this.ball = new THREE.Sphere(new V(), 1.6); this.glass();
  }
  get D() { return this.level.drift; }
  /** Has she the cogwheel in her mouth? */
  get has() { return this.cog.mouth; }
  unseen(...at_) { const C = this.level.crew; if (this.her.near > 40) return true; for (const p of at_) { this.ball.center.copy(p); if (C.fr.intersectsSphere(this.ball)) return false; } return true; }
  /** What stands there only for this chapter: the bags, the cabinet and the boxes at the end of the rack. The small drawer under his bench stays */
  #things(on) { this.set = on; for (const m of [this.bins, this.bin, this.tins, this.dark[1], this.dark[2]]) m.visible = on; this.walls[1].on = this.walls[2].on = on; if (on) this.till.visible = this.tray.visible = true; }
  #bags(on) { for (const m of [...this.sacks, this.dark[0]]) m.visible = on; this.walls[0].on = on; }

  // ---- when
  /** The third chapter is the next one, and there is nothing more important */
  get #may() { const W = this.love, L = this.level; return W.n > 5 && W.n < 10 && !W.on && !W.alone && W.open_ && !L.asking && !(L.lint?.n > 0 && L.lint.n < 7) && !L.farewell.on && !W.two.on && !W.two.tidy; }
  start() { const n = this.love.n; this.age = 20; this.early = 0.6; if (n > 5) this.till.visible = this.tray.visible = true; if (n > 6 && n < 10 && this.love.open_) this.#things(true); if (n === 9) this.#bites(0); if (n > 6) this.one = 99; if (n > 7) this.two = 99; }
  /** She sits on the bags. Only while nobody looks */
  #sits() { const { her } = this, f = her.f; this.#things(true); this.#bags(true); this.sat = true; her.before = her.role || null; her.role = rests; her.does = {}; her.down = 1; her.flat = 0; her.spin = her.turns = 0; f.pos.set(SIT.x, Y, SIT.z); f.yaw = SIT.yaw; f.done = false; f.twist = 0; this.level.physics.move(her.wall, 1.36, SIT.z); }
  /** And at the rack again, without anybody having seen how */
  #stands() { const s = this.her, f = s.f, h = s.home; if (s.role === rests) { s.role = s.before || null; s.before = s.does = null; f.pos.copy(h.pos); f.yaw = h.yaw; f.sit = f.back = null; f.bow = f.twist = 0; s.feet(false); s.FL = s.FR = null; f.done = false; this.level.physics.move(s.wall, h.pos.x, h.pos.z); } this.sat = false; }
  /** Something more important has begun */
  #stops() { const { him, her } = this; this.run = this.step = null; this.#stands(); for (const s of [him, her]) if (s.role === acts) { s.role = s.before || null; s.does = s.before = null; s.f.bow = s.f.twist = 0; } if (this.tool) { this.level.farewell.driver ||= this.tool; this.tool = null; } this.box.m.visible = false; this.pull = this.out = 0; him.f.point = null; if (this.has) this.cog.to(null, 0); this.cog.m.visible = false; this.#bags(false); this.#things(false); }

  update(dt) {
    const { level: L, love, him, her, D } = this, n = love.n, play = this.game.state === 'play'; this.glow.at(v.copy(this.bin.position).add(d1.set(0, 0, -0.03)), n === 8 && !love.on && !this.run && this.set && love.open_, dt); this.early -= dt; if (this.clears && (this.clears -= dt) < 0) { const w = her.wall, q = this.cat.pos; if (Math.hypot(q.x - w.x, q.z - w.z) > w.r + 0.16 || this.clears < -3) { w.on = true; this.clears = 0; } } if ((this.eases -= dt) > 0) { const R = this.game.rig; if (R.idle > 0.4 && !love.on) { R.yaw = dampAngle(R.yaw, VIEW.bench.yaw, 2.6, dt); R.pitch = damp(R.pitch, 0.2, 2.6, dt); } }
    if (L.farewell.on) { if (this.set || this.sat || this.run || this.has) this.#stops(); if (n > 7 && n < 10) love.back(7); return; }
    if (this.run) { if (love.on || her.near < 14 || him.near < 14) { this.game.audio.hark(0); L.crew.quiet = Math.max(L.crew.quiet, 6); } if (play && (!this.step || this.step(dt))) { const k = this.run.next(); if (k.done) this.run = this.step = null; else this.step = k.value; } }
    if (n < 6 || n > 9) { if (n > 9) { if (this.sacks[0].visible && !this.sat && this.unseen(SACKS[0][1])) this.#bags(false); if (this.set && !this.run && this.unseen(BINS, TINS)) this.#things(false); this.#hears(dt); } return; }
    if (n > 7 && !love.on && !this.run && !love.open_) { love.back(7); if (this.has) this.cog.to(null, 0); this.cog.m.visible = false; this.out = 0; } /* something else has begun: he asks for it again later */
    if (this.sacks[0].visible && !this.sat && !this.run && this.unseen(SACKS[0][1])) this.#bags(false);
    if (!this.#may) { if (!love.on) this.age = 0; if (!love.on && !this.run && !love.open_ && (this.sat || this.set) && this.unseen(BINS, TINS, SACKS[0][1], RACK)) { this.#stands(); this.#bags(false); this.#things(false); } if (him.sees === CAT) him.sees = null; return; } this.age += dt;
    if (n === 6) { if (this.sat) { her.owes = 0; this.#looks(dt); } else if (!this.run && this.age > 20 && D.phase === 'way' && her.role !== acts && him.role !== acts && !(her.turns > 0) && her.word <= 0 && (this.early > 0 || this.unseen(BINS, TINS, SACKS[0][1], RACK))) this.#sits(); return; }
    if (!this.set && (this.early > 0 || this.unseen(BINS, TINS))) this.#things(true); him.sees = n === 7 && him.near < 5.5 && him.role !== acts && !(him.turns > 0) ? CAT : him.sees === CAT ? null : him.sees; if (n === 7) him.owes = 0;
  }
  /** While she sits there, he looks over now and then */
  #looks(dt) { const s = this.him; if (s.role === acts) return; this.peek = (this.peek ?? 4) - dt; const on = this.peek < 0 && this.D.phase === 'way' && s.gaze <= 0 && s.word <= 0 && !(s.turns > 0); if (on) { s.sees = HER; s.f.twist = 0.55; } else if (s.sees === HER) { s.sees = null; s.f.twist = 0; } if (this.peek < -2.6) this.peek = 5 + Math.random() * 6; }
  /** After the three notes: if the cat comes over to her soon, she asks her */
  #hears(dt) { if (!(this.rang > 0)) return; this.rang -= dt; const { her } = this, L = this.level; if (this.love.on || this.run || her.role === acts || her.near > 1.9 || !L.crew.free || L.asking || this.D.phase !== 'way' || this.cat.host) return; this.rang = 0; const t = her.say(SAY.hear); her.gaze = t + 3; her.turns = t + 2.5; her.owes = 0; L.crew.quiet = t + 8; }
  get cat() { return this.love.cat; }

  // ---- what she can do
  target(p) {
    const { level: L, love, him, her } = this, n = love.n, early = n === 9 && this.wrote /* Noor may still be on her way back */; if (p.host || (this.run && !early) || this.love.rest > 0 || this.D.phase !== 'way' || L.dinner.has || L.lint?.has || L.case.some((q) => q.has || q.on) || him.role === acts || (her.role === acts && !early) || !love.open_) return null; const low = p.pos.y - Y, to = (q, y, label, range, act) => { const d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); return d < range ? { pos: new V(q.x, Y + y, q.z), label, range: range + 0.2, weight: -2.7, act } : null; };
    if (n === 6) return this.sat && low < 0.9 ? to(at(1.35, 0, SIT.z), 0.8, `Lie down on ${love.noor === 'Noor' ? 'Noor\u2019s' : 'her'} list`, 2.4, () => this.#begins(p, her, this.#lap(p), { seat: at(0.52, 0, 9.98), by: [at(0.2, 0, 9.1), at(1.6, 0, 8.9)], watch: [at(0.35, 0, 10.95), at(-0.25, 0, 10.55)], shot: VIEW.lap }, 'Hop down')) : null;
    if (n === 8) return this.set && low < 0.3 ? to(BIN, 0.42, 'Open the little drawer', 1.8, () => this.#begins(p, her, this.#steals(p), { seat: SEAT, by: [at(2.9, 0, 10.0), at(3.6, 0, 9.9)], watch: [at(3.5, 0, 9.7), at(2.9, 0, 9.4)], shot: VIEW.bins }, 'Leave')) : null;
    return low > -0.3 && low < 1.3 ? to(him.f.pos, low > 0.5 ? 1.2 : 0.8, n === 9 ? `Give ${love.dario} the cogwheel` : `${low > 0.5 ? 'Sit down with' : 'Jump up to'} ${love.dario}`, 2.3, () => this.#begins(p, him, n === 9 ? this.#fits(p) : this.#shows(p), { seat: FOOT, by: [atB(-1.0, 0, -1.0), atB(0.9, 0, -0.9)], watch: [atB(1.3, 0, -0.9), atB(1.7, 0, -0.5)], shot: VIEW.bench }, 'Leave')) : null;
  }
  #begins(p, s, tale, how, exit) { this.live = true; this.love.exit = exit; this.level.log.follow('ship:love'); if (this.him.sees === HER || this.him.sees === CAT) { this.him.sees = null; this.him.f.twist = 0; } this.love.begin(p, s, tale, how); }
  /** Some lines of a story that goes on where she has left it. key: which story, i: the number of the first of them */
  *#tells(who, key, i, list) { const rest = list.map(([text, cue], j) => [who, text, () => { this[key] = i + j; cue?.(); }]).slice(clamp(this[key] - i, 0, list.length)); if (rest.length) yield this.love.tells(rest); this[key] = Math.max(this[key], i + list.length); }

  // ---- 1. On her list
  *#lap(p) {
    const { him, her, love } = this, A = her.does, M = p.model; yield* love.walk(p); A.R = (s, f, dt) => goes(s, 'R', dt, b.set(-0.27, SIT.y + 0.20, SIT.back + 0.20), [0.10, -0.35, 0.93], [-0.55, 0.80, 0.20], [0.3, 0.3, 0.25], 4); A.flat = true; A.eye = CAT; A.glad = 0.15; const lap = her.f.world(new V(-0.01, SIT.y + 0.145, SIT.back + 0.33)); this.walls[3].on = true; love.eyes = ROOM; yield* love.leap(p, lap, { up: 0.10, secs: 0.5, yaw: LIE }); this.up = true; love.posed = 'stand'; yield wait(0.35); love.posed = 'loaf'; yield wait(1.1);
    yield* this.#tells('noor', 'one', 0, [[SAY.row]]); if (this.one < 2) yield wait(0.6); A.L = this.#strokes(p); this.purrs = true; yield* this.#tells('noor', 'one', 1, [[SAY.fine, () => { A.glad = 0.35; }]]); yield wait(2.6);
    yield* this.#tells('noor', 'one', 2, [[SAY.party, () => { A.eye = PARTY; A.glad = 0.2; }], [SAY.dance, () => { A.eye = PARTY; A.glad = 0.4; }], [SAY.happy, () => { A.eye = CAT; A.glad = 0.45; }], [SAY.joke, () => { A.eye = CAT; A.glad = 0.3; }], [SAY.never, () => { A.eye = HIM; A.glad = 0; love.look(VIEW.over); }]]); love.look(VIEW.over); A.glad = 0; A.eye = HIM; yield wait(1.6); A.eye = CAT; yield wait(1.4);
    const H = love.casts(him, {}); yield* this.#tells('noor', 'one', 7, [[SAY.number, () => { A.eye = CAT; }], [SAY.nine, () => { A.eye = CAT; A.glad = 0.1; }]]); yield wait(0.7); A.eye = HIM; yield wait(0.9); H.eye = HER; H.twist = 0.55; love.eyes = HIM; yield wait(1.15); A.eye = CAT; A.bow = 0.05; yield wait(0.7); love.look(VIEW.lap); yield wait(1.0); yield* this.#tells('noor', 'one', 9, [[SAY.twenty, () => { A.glad = 0.7; }]]); H.eye = null; H.twist = 0; yield wait(1.5); love.mark(7); this.one = 99;
  }
  /** Her left hand goes over the back of the cat, from the neck to the tail, and a little higher on the way back */
  #strokes(p) { let t = 0; return (s, f, dt) => { t += dt; const B = p.model.bones, u = (t / 2.6) % 1, k = u < 0.62 ? smooth(0, 0.62, u) : 1 - smooth(0.62, 1, u), up = u > 0.62 ? Math.sin(((u - 0.62) / 0.38) * PI) * 0.045 : 0; B.neck.localToWorld(a.set(0, 0.060, -0.02)); B.hips.localToWorld(b.set(0, 0.095, -0.01)); f.local(a.lerp(b, k), c); goes(s, 'L', dt, a.set(c.x + 0.055, c.y + 0.048 + up, c.z - 0.075), [-0.55, -0.22, 0.80], [0.10, 0.96, 0.20], [0.20, 0.2, 0.25], 6); }; }

  // ---- 2. What nobody knows about
  /** Up on the bench, on his left side this time, so that the box is between them. If she is up there already, she walks round behind the fan */
  *#ups(p) {
    const { love } = this; if (p.pos.y < Y + 0.5) { yield* love.walk(p, FOOT); yield* love.leap(p, UPON, { up: 0.16, yaw: Math.atan2(BENCH.x - UPON.x, BENCH.z - UPON.z) }); return; } love.base = Y + TOP; love.sits = false; const x = (p.pos.x - BENCH.x) * Math.cos(BENCH.yaw) - (p.pos.z - BENCH.z) * Math.sin(BENCH.yaw);
    for (const q of [...(Math.abs(x - 0.38) > 0.2 ? [atB(clamp(x, -0.9, 0.7), TOP, 0.90), atB(0.36, TOP, 0.92)] : []), UPON]) yield (dt) => { const dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz), m = Math.min(d, 0.8 * dt); if (d < 0.03) return true; p.pos.x += (dx / d) * m; p.pos.z += (dz / d) * m; p.yaw += clamp(wrapAngle(Math.atan2(dx, dz) - p.yaw), -4 * dt, 4 * dt); p.hostSpeed = 0.8; return false; }; love.sits = true;
  }
  /** He lays the screwdriver down */
  *#frees(A) {
    const { him } = this, f = him.f, h = f.held.R; A.base = false; A.yaw = BENCH.yaw; A.L = (s, f, dt) => goes(s, 'L', dt, b.set(0.24, 0.975, 0.36), [-0.12, -0.12, 1], [0, 1, 0.12], [0.42, 0.75, 0.2], 4); if (!h) return; let t = 0; A.R = (s, f, dt) => goes(s, 'R', dt, f.local(LAID, b).add(d1.set(0.02, 0.07, -0.10)), [0.12, -0.45, 0.88], [-0.2, 0.85, 0.45], [0.6, 0.6, 0], 5); yield (dt) => (t += dt) > 0.2 && (him.toR.off < 0.035 || t > 1.6);
    this.tool = { mesh: h.mesh, at: h.at, turn: h.turn }; f.drop('R'); this.level.scene.add(h.mesh); h.mesh.position.copy(LAID); h.mesh.rotation.set(0, BENCH.yaw + 1.9, 0); this.level.sound.tap();
  }
  #takes() { const T = this.tool, { him } = this; this.tool = null; if (T && !him.f.held.R) him.f.hold('R', T.mesh, T.at, T.turn); }
  /** Places at the small drawer: its knob, and the music box in it */
  knob() { return this.tray.localToWorld(d2.set(0, 0.004, -0.030)); }
  inside = (p, q) => { this.tray.localToWorld(p.set(-0.01, -0.0385, 0.085)); q.setFromAxisAngle(UP, BENCH.yaw + PI); };
  /** On his left palm, upright whatever the hand does. `tilt`: how he holds it */
  #palm = (p, q) => { const f = this.him.f; inHand(this.him, 'L', d1.set(0.002, -0.032, 0.082), q1.identity())(p, q); q.setFromAxisAngle(UP, f.yaw + PI).multiply(this.tilt); };
  /** He looks over to her first, and then he takes it out */
  *#pulls(A) {
    const { him } = this; let t = 0; A.R = null; A.eye = HER; A.twist = 0.5; yield wait(1.1); A.twist = 0; A.eye = this.tray.position; A.R = pinch('R', () => this.knob(), [-0.10, -0.72, 0.68], [-0.55, 0.62, 0.55], [0.6, 0.6, 0], 6); A.bow = 0.10; yield (dt) => (t += dt) > 0.3 && (him.toR.off < 0.04 || t > 1.8); this.box.to(this.inside, 0); this.out = 1; this.level.sound.tap(); this.game.audio.hiss({ f0: 620, f1: 900, t: 0.4, g: 0.035, q: 1.1 }); yield wait(0.65);
    A.L = (s, f, dt) => goes(s, 'L', dt, b.set(0.135, 1.095, 0.235), [-0.62, 0.05, 0.78], [0.10, -0.99, 0.05], [0.22, 0.25, 0.3], 4); t = 0; A.eye = this.box.m.position; A.R = (s, f, dt) => { const z = d1.set(0.05, -0.80, 0.60).normalize(); goes(s, 'R', dt, f.local(this.box.m.position, a).add(d2.set(0, 0.03, 0)).addScaledVector(z, -0.115), z.toArray(), [-0.30, 0.55, 0.75], [0.35, 0.45, 0.15], 6); }; yield (dt) => (t += dt) > 0.3 && (him.toR.off < 0.05 || t > 1.8); this.tilt.identity(); this.box.to(this.#palm, 0.85); A.bow = 0; A.R = this.#beside(); yield wait(0.9);
  }
  /** His right hand at the side of the box, and over it */
  #beside() { return (s, f, dt) => { f.local(this.box.m.position, a); goes(s, 'R', dt, b.set(a.x - 0.115, a.y - 0.005, a.z - 0.095), [0.62, 0.10, 0.78], [-0.70, 0.10, 0.62], [0.42, 0.45, 0.15], 5); }; }
  #over() { return (s, f, dt) => { f.local(this.box.m.localToWorld(d2.set(0, 0.062, 0)), a); goes(s, 'R', dt, b.set(a.x - 0.075, a.y + 0.012, a.z - 0.055), [0.80, -0.08, 0.60], [0.04, 0.99, 0.05], [0.30, 0.3, 0.2], 10); }; }
  /** Back into the drawer with it */
  *#hides(A) {
    const { him } = this; let t = 0; if (this.out && this.box.m.visible) { him.f.point = null; A.eye = this.tray.position; A.R = this.#beside(); yield wait(0.3); this.box.to(this.inside, 0.8); A.bow = 0.10; A.R = (s, f, dt) => { const z = d1.set(0.05, -0.80, 0.60).normalize(); goes(s, 'R', dt, f.local(this.box.m.position, a).add(d2.set(0, 0.03, 0)).addScaledVector(z, -0.115), z.toArray(), [-0.30, 0.55, 0.75], [0.35, 0.45, 0.15], 9); }; yield wait(0.95); }
    A.L = (s, f, dt) => goes(s, 'L', dt, b.set(0.24, 0.975, 0.36), [-0.12, -0.12, 1], [0, 1, 0.12], [0.42, 0.75, 0.2], 4); if (this.out) { A.R = pinch('R', () => this.knob(), [-0.10, -0.72, 0.68], [-0.55, 0.62, 0.55], [0.35, 0.3, 0.1], 7); t = 0; yield (dt) => (t += dt) > 0.3 && (him.toR.off < 0.05 || t > 1.2); this.out = 0; yield wait(0.5); this.level.sound.tap(); this.box.m.visible = false; if (!this.has) this.cog.m.visible = false; } A.bow = 0; A.R = null; A.eye = null;
  }
  *#shows(p) {
    const { him, love } = this, A = love.casts(him, {}); yield* this.#ups(p); A.eye = CAT; if (this.two < 1) { yield* this.#tells('dario', 'two', 0, [[SAY.long]]); yield wait(1.5); } if (this.two < 2) { yield* this.#tells('dario', 'two', 1, [[SAY.cat, () => { A.glad = 0.4; }]]); yield wait(0.5); } let go = false;
    if (this.two < 7) {
      yield* this.#frees(A); A.glad = 0.1; yield* this.#pulls(A); love.look(VIEW.box); A.eye = this.box.m.position; yield wait(0.7);
      yield* this.#tells('dario', 'two', 2, [[SAY.nobody, () => { A.eye = CAT; }], [SAY.asked, () => { A.eye = this.box.m.position; love.look(VIEW.both); }], [SAY.nice, () => { A.eye = this.box.m.position; A.glad = 0; }]]); A.eye = HER; A.twist = 0.5; yield wait(1.8); A.twist = 0; yield* this.#tells('dario', 'two', 5, [[SAY.again, () => { A.eye = CAT; A.glad = 0.25; }]]); yield wait(0.5);
      // He turns it so that one sees where nothing sits yet, and points at it
      love.look(VIEW.gap); this.tips = 1; A.eye = this.box.m.position; him.f.point = 'R'; A.R = (s, f, dt) => { const z = d1.set(0.72, -0.30, 0.62).normalize(); f.local(this.box.m.localToWorld(d2.copy(AXLE).add(v.set(0.030, 0, 0))), a); goes(s, 'R', dt, a.addScaledVector(z, -0.185).add(d2.set(0.005, 0.030, 0)), z.toArray(), [-0.35, 0.90, 0.25], [0.80, 0.6, 0], 5); }; yield wait(1.0); yield* this.#tells('dario', 'two', 6, [[SAY.wheel, () => { A.glad = 0.1; }]]); him.f.point = null; this.tips = 0; A.R = this.#beside(); this.two = 7;
    } else A.base = true;
    A.eye = CAT; love.look(VIEW.bench); yield love.say({ ask: SAY.ask, answers: [{ label: 'Get the cogwheel', then: () => { go = true; love.mark(8); return [SAY.yes]; } }, { label: 'Not now', then: () => [SAY.no] }] }); if (go) { love.idle = true; yield wait(0.2); }
  }

  // ---- 3. The little drawer
  *#steals(p) {
    const { her, love } = this, M = p.model, B = love.casts(her, { base: false, to: COUNTS.clone(), pace: 0.8, yaw: 0.06, eye: null }); love.eyes = this.bin.position; yield* love.walk(p); love.toward = 0.06; yield () => !B.to && !(Math.abs(her.spin) > 0.02); B.base = true; love.eyes = this.bin.position; yield wait(0.5);
    M.press = 0.335; M.startSwat(); this.game.audio.swipe(); yield wait(0.14); this.slide = 1; this.level.sound.tap(); this.game.audio.hiss({ f0: 700, f1: 1100, t: 0.35, g: 0.05, q: 1.2 }); yield wait(0.55); M.press = null; this.#lays(); yield wait(0.4);
    this.game.note('met_rack'); B.base = false; B.side = true; B.eye = this.lid(new V(), 0.10, -0.30); B.R = this.#counts(); yield love.tells([['noor', SAY.count]]); B.R = (s, f, dt) => goes(s, 'R', dt, b.set(-0.17, 1.05, 0.38), [0.20, -0.20, 0.95], [-0.3, 0.93, 0.2], [0.62, 0.6, 0.05], 5); B.eye = this.seen; yield wait(1.1); love.eyes = HER; yield wait(0.7); yield love.tells([['noor', SAY.drawer, () => { B.glad = 0.25; }]]); yield wait(0.5); B.eye = this.lid(new V(), -0.02, -0.30); love.eyes = this.cog.m.position; B.R = this.#counts(); yield love.tells([['noor', SAY.three, () => { B.glad = 0.4; }]], 'Done'); this.#bites(0.3); this.level.sound.tap(); love.mark(9); yield wait(0.9);
  }
  /** Her right hand goes from one thing in the case to the next */
  #counts() { const t0 = this.level.time; return (s, f, dt) => { const k = Math.floor((this.level.time - t0) / 0.9) % 3; goes(s, 'R', dt, b.set(-0.16 + k * 0.085, 1.04 + 0.02 * Math.sin(this.level.time * 7), 0.40), [0.12, -0.50, 0.86], [-0.2, 0.85, 0.5], [0.70, 0.6, 0], 5); }; }
  /** The smallest one lies right in front */
  #lays() { this.cog.to((p, q) => { this.bin.localToWorld(p.set(0.004, -0.030, 0.036)); q.setFromEuler(E.set(0.22, 0.4, 0.10)); }, 0); }
  #bites(secs) { this.cog.bite(new V(0.004, -0.018, 0.122), turn(0.35, 0, 0.12), secs); }
  /** She does not turn round, and when the cat has gone she writes it down */
  *#writes() {
    const { her, love } = this, B = love.casts(her, { base: true, eye: undefined, glad: null }); B.base = true; this.wrote = false; let t = 0; yield (dt) => (t += dt) > 0.3 && Math.hypot(this.cat.pos.x - BIN.x, this.cat.pos.z - BIN.z) > 1.4; Object.assign(B, { base: false, side: false, eye: LIST, glad: 0.15, R: (s, f, dt) => goes(s, 'R', dt, b.set(-0.035 + 0.03 * Math.sin(s.t * 0.9) + 0.012 * Math.sin(s.t * 7), 1.135 + 0.008 * Math.sin(s.t * 9), 0.255), [0.35, -0.05, 0.93], [-0.3, 0.93, -0.1], [0.6, 0.7, 0], 5) }); yield wait(0.6); her.gaze = 0; const secs = Math.max(her.say(SAY.wrote), 0.7 + SAY.wrote.length * 0.05); yield wait(secs * 0.62); B.eye = HIM; B.twist = -0.35; B.glad = 0.45; yield wait(secs * 0.38); this.wrote = true; yield wait(Math.max(0.9, 1.6 - secs * 0.38)); B.twist = 0; B.eye = null; B.glad = 0.1; yield wait(0.4); love.works(her); yield () => her.role !== acts;
  }

  // ---- 4. Three notes
  *#fits(p) {
    const { him, her, love, box, cog } = this, A = love.casts(him, {}), M = p.model; let B; yield* this.#ups(p); A.eye = CAT; yield* this.#frees(A); love.lipsOf = p; A.eye = love.lips; A.glad = 0.3; A.R = reaches('R', love.lips, { off: 0.15, r: 3.6 }); let t = 0; yield (dt) => (t += dt) > 0.4 && (him.toR.off < 0.05 || t > 2); cog.to(inHand(him, 'R', PINCH.R, turn(PI / 2, 0, 0.4)), 0.2); this.held = true; yield wait(0.35); A.R = (s, f, dt) => goes(s, 'R', dt, b.set(-0.10, 1.16, 0.27), [0.45, 0.30, 0.84], [-0.5, 0.82, 0.1], [0.55, 0.62, 0.05], 4); A.eye = cog.m.position; yield wait(1.1);
    // He keeps it in his left hand while the right one opens the drawer
    cog.to(inHand(him, 'L', new V(-0.004, -0.022, 0.075), turn(0, 0, 0)), 0.35); A.L = (s, f, dt) => goes(s, 'L', dt, b.set(0.135, 1.095, 0.235), [-0.62, 0.05, 0.78], [0.10, -0.99, 0.05], [0.42, 0.4, 0.2], 4); yield wait(0.4); cog.m.visible = false; yield* this.#pulls(A); love.look(VIEW.gap); A.eye = box.m.position; this.tips = 0.55; cog.to(inHand(him, 'R', PINCH.R, turn(PI / 2, 0, 0.4)), 0);
    const axle = () => box.m.localToWorld(d2.copy(AXLE)); A.R = pinch('R', axle, [0.70, -0.22, 0.68], [-0.40, 0.86, 0.32], [0.55, 0.62, 0.05], 5); t = 0; yield (dt) => (t += dt) > 0.7 && (him.toR.off < 0.02 || t > 2.2); cog.to((p_, q) => { box.m.localToWorld(p_.copy(AXLE)); q.copy(box.m.quaternion).multiply(q2.setFromEuler(E.set(-this.spin * 12 / 14, 0, -PI / 2))); }, 0.15); this.fit = true; this.level.sound.tap(); yield wait(0.7); this.tips = 0; A.eye = CAT; A.glad = 0.4; A.R = this.#turns(); yield wait(1.1);
    // Only to try it
    A.eye = box.m.position; A.glad = 0.15; love.look(VIEW.hands); yield wait(1.3); this.stage = 'plays'; let n = 0; t = 0; yield (dt) => { t += dt; this.spin += dt * 2.9 * smooth(0, 0.3, t); while (n < 3 && t > [0.35, 0.95, 2.05][n]) this.#note(n++); return t > 2.32; };
    A.R = this.#over(); A.eye = HER; A.twist = 0.5; A.glad = 0; this.run = this.step = null; B = love.casts(her, {}); this.#freezes(B); love.eyes = HER; this.rang = 150; yield wait(0.6); love.look(VIEW.over_); yield wait(1.5); love.look(VIEW.past); yield wait(3.3); yield love.tells([['dario', SAY.days, () => { A.twist = 0.35; }]], 'Done'); this.stage = 'after'; yield wait(0.5); A.eye = CAT; love.eyes = null; A.glad = 0.35; A.twist = 0.35; A.bow = 0.12; A.R = (s, f, dt) => { const N = M.bones.neck.localToWorld(d2.set(0.02, 0.055, -0.01 - 0.035 * Math.sin(s.t * 2))), z = d1.copy(f.local(N, a)).sub(b.set(-0.17, 1.32, 0.02)).normalize(); goes(s, 'R', dt, a.addScaledVector(z, -0.105).add(b.set(0, 0.050, -0.01)), [z.x, -0.30, z.z], [-0.15, 0.95, 0.25], [0.25, 0.25, 0.25], 4); }; love.look(VIEW.bench); yield wait(3.0); love.mark(10); yield wait(0.2);
  }
  /** Thumb and finger at the crank */
  #turns() { return pinch('R', () => { const k = this.spin; return this.box.m.localToWorld(d2.set(0.041 + 0.0215, 0.0225 - Math.sin(k) * 0.0215, -0.0300 + Math.cos(k) * 0.0215)); }, [0.80, -0.18, 0.57], [-0.30, 0.90, 0.30], [0.55, 0.62, 0.05], 14); }
  /** One tooth of the comb: clear, and quite loud in the big room. The last one is cut off by his hand */
  #note(i) { chime(this.game.audio, this.box.m.position, SONG[i], i === 2 ? 0.45 : 2.2); }
  /** For the chapters after this one: the box with all its wheels in it, and the hand at the crank */
  whole() { this.cog.to((p, q) => { this.box.m.localToWorld(p.copy(AXLE)); q.copy(this.box.m.quaternion).multiply(q2.setFromEuler(E.set(-this.spin * 12 / 14, 0, -PI / 2))); }, 0); }
  turns() { return this.#turns(); }
  /** She stops in the middle of what she is doing, and does not turn round */
  #freezes(B) { const h = this.her, P = new V(-0.17, 1.20, 0.335); Object.assign(B, { base: false, home: false, to: null, yaw: RACK.yaw, eye: atR(-0.05, 1.42, 0.9), glad: 0, R: (s, f, dt) => goes(s, 'R', dt, P, [0.30, 0.22, 0.93], [-0.35, 0.92, -0.1], [0.66, 0.7, 0], 7) }); this.level.later(2.4, () => { if (B.eye && !B.base && h.does === B) B.eye = atR(0.02, 1.05, 0.42); }); }

  /** Down from the lap, in front of the knees. Noor is not in the way until the cat is clear of her */
  hops(p) { if (!this.up) return; p.vel.set(-1.9, 1.7, -1.0); this.her.wall.on = false; this.clears = 0.3; }

  /** She has gone. He puts the box away, she closes the list, and everybody goes back to work */
  left(p) {
    const { him, her, love } = this, M = p.model; this.live = null; this.purrs = false; this.tips = 0; M.press = null; love.lipsOf = null; if (this.up) this.up = this.walls[3].on = false; for (const s of [him, her]) { s.talks = false; s.word = 0; } if (him.role === acts && p.pos.y > Y + 0.5) this.eases = 2; /* the wall and the lamp are in the way of the close views as soon as she walks about */ const S = this.stage; this.stage = null; if (S && love.n < 10) love.mark(10); this.run = this.#goesOn(S); this.step = null;
  }
  *#goesOn(S) {
    const { him, her, love } = this, n = love.n; if (her.role === rests) { Object.assign(her.does, { L: null, R: null, eye: n > 6 ? null : undefined, flat: false, glad: 0.15, bow: 0, twist: 0 }); if (him.role === acts) love.works(him); if (n > 6) { yield wait(0.7); her.does.up = true; yield () => her.down < 0.01; const f = her.f; her.role = her.before || null; f.sit = f.back = null; her.feet(false); her.FL = her.FR = null; this.sat = false; const h = f.pos; this.level.physics.move(her.wall, h.x, h.z); love.casts(her, { base: false, yaw: f.yaw }); love.works(her); yield () => her.role !== acts; } return; }
    if (n === 8 && this.slide) { this.slide = 0; this.cog.m.visible = false; } if (n === 9 && !this.has && !this.fit) this.#bites(0.2); if (n === 9 && him.role !== acts) { yield* this.#writes(); return; }
    if (S === 'plays') { him.does.R = this.#over(); him.does.eye = HER; this.#freezes(love.casts(her, {})); this.rang = 150; yield wait(3.5); } if (him.role === acts) { const A = him.does; Object.assign(A, { twist: 0, glad: null }); if (this.fit && love.n < 10) { this.fit = false; this.#bites(0.2); } yield* this.#hides(A); love.works(him, () => this.#takes()); } if (S) yield wait(1.2); if (her.role === acts) love.works(her); yield () => him.role !== acts && her.role !== acts; this.fit = false;
  }

  /** After the two of them have moved */
  after(dt) {
    const { tray, bin, box, love } = this; this.pull = damp(this.pull, this.out ? 1 : 0, 7, dt); tray.position.copy(TILL).addScaledVector(d1.set(Math.sin(BENCH.yaw), 0, Math.cos(BENCH.yaw)), -this.pull * PULL); if (this.slide && !love.on && !this.run && this.unseen(BINS)) this.slide = 0; this.sl = damp(this.sl || 0, this.slide ? 1 : 0, 9, dt); bin.position.copy(BIN).z -= this.sl * 0.15; const T = (this.tip = damp(this.tip || 0, this.tips || 0, 4, dt)); this.tilt.setFromEuler(E.set(0, -0.35 * T, 0.75 * T)); this.crank.rotation.x = this.spin; this.drum.rotation.x = this.fit || this.stage ? this.spin * 0.6 : 0;
    box.update(dt); if (box.m.visible) box.m.updateMatrixWorld(true); this.cog.update(dt); if (this.purrs) this.cat.model.purr = damp(this.cat.model.purr || 0, 1, 2, dt); if (this.live) { const h = this.cat.model.bones.head; h.updateWorldMatrix(true, false); }
  }

  // ---- the page of the log
  next() { const n = this.love.n; if (this.D.floating && (n > 6 || this.sat)) return 'Wait until the engines are back on'; if (n === 6) return this.sat ? 'Lie down on Noor\u2019s list. She\u2019s sitting on the bags in the cargo hold' : null; return ['Jump up to Dario. He\u2019s at the workbench in the cargo hold', 'Get the smallest cogwheel. It\u2019s in the little drawer at the end of the rack, in the cargo hold', 'Take the cogwheel to Dario. He\u2019s at the workbench in the cargo hold'][n - 7]; }
  spot() { const n = this.love.n; if (this.D.floating || (n === 6 && !this.sat)) return null; return n === 6 ? { q: at(1.55, 1.75, SIT.z), label: 'The bags on the floor, in the cargo hold', near: 1.4 } : n === 8 ? { q: BIN.clone().setY(Y + 0.75), label: 'The little drawer at the end of the rack', near: 1.2 } : { q: v.copy(this.him.f.pos).setY(Y + 1.95).clone(), label: 'The workbench in the cargo hold', near: 1.4 }; }

  // ---- the shiny lid
  /** A place on it, seen from its middle: x along it, y up it */
  lid(o, x, y) { return this.shine.localToWorld(o.set(x, y, 0)); }
  glass() {
    const m = (this.shine = new THREE.Mesh(new THREE.PlaneGeometry(0.478, 0.306), new THREE.ShaderMaterial({ uniforms: { uMap: { value: null }, uOn: { value: 0 } }, transparent: true, vertexShader: 'varying vec2 vP; void main(){ vP = vec2(1. - uv.x, uv.y); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'uniform sampler2D uMap; uniform float uOn; varying vec2 vP; void main(){ vec3 c = vec3(0.); for (int i = -1; i < 2; i++) c += texture2D(uMap, vP + vec2(float(i)*.0022, float(i)*.0008)).rgb; gl_FragColor = vec4(c/3.*vec3(.86, .88, .90) + .012, uOn); }' })));
    m.userData.noWall = true; m.visible = false; const h = new THREE.Object3D(); h.position.set(0, 0.874, 0.17); h.rotation.x = 0.33; m.position.set(0, 0.165, -0.0075); m.rotation.y = PI; h.add(m); this.tins.add(h); this.eye = new THREE.PerspectiveCamera(); this.clear = 0; this.seen = new V(); m.updateWorldMatrix(true, false); this.lid(this.seen, 0.02, 0.04);
  }
  /** What one sees in it while she stands in front of it. Like the mirror on Salt Cay: the lid is the window of a second camera, which looks out from behind it */
  draw(r, cam) {
    const m = this.shine, k = m.material.uniforms, on = this.live && this.love.n === 8 && this.love.on; this.clear = clamp(this.clear + (on ? 0.03 : -0.06)); if (!this.clear || !this.tins.visible) { m.visible = false; return; } if (!this.film) this.film = new THREE.WebGLRenderTarget(420, 270, { type: THREE.HalfFloatType, samples: this.game.settings.quality === 'low' ? 0 : 4 });
    m.updateWorldMatrix(true, false); const e = m.matrixWorld, X = new V().setFromMatrixColumn(e, 0), U = new V().setFromMatrixColumn(e, 1), N = new V().setFromMatrixColumn(e, 2), O = new V().setFromMatrixPosition(e), d = a.copy(cam.position).sub(O).dot(N); if (d < 0.05) { m.visible = false; return; }
    const C = this.eye, near = d + 0.004, s = near / d; C.position.copy(cam.position).addScaledVector(N, -2 * d); const x = -b.copy(O).sub(C.position).dot(X), y = b.dot(U); C.matrixWorld.makeBasis(c.copy(X).negate(), U, d1.copy(N).negate()); C.quaternion.setFromRotationMatrix(C.matrixWorld); C.updateMatrix(); C.updateMatrixWorld(true); C.projectionMatrix.makePerspective((x - 0.239) * s, (x + 0.239) * s, (y + 0.153) * s, (y - 0.153) * s, near, 30, r.coordinateSystem); C.projectionMatrixInverse.copy(C.projectionMatrix).invert();
    const M = r.shadowMap, auto = M.autoUpdate, need = M.needsUpdate, scene = this.level.scene, was = r.getRenderTarget(), cat = this.cat.model.group, seen = cat.visible; /* the lid is too high for her, and her fur is most of the work */ M.autoUpdate = M.needsUpdate = false; m.visible = cat.visible = false; r.setRenderTarget(this.film); r.clear(); r.render(scene, C); cat.visible = seen; r.setRenderTarget(was); M.autoUpdate = auto; M.needsUpdate = need; k.uMap.value = this.film.texture; k.uOn.value = smooth(0, 1, this.clear); m.visible = true;
  }
}
const LAID = atB(-0.24, TOP + 0.014, 0.52), FOOT = atB(0.72, 0, -0.16), UPON = atB(0.38, TOP, 0.70), LIE = PI - 0.45;
/** From where one looks at it */
const VIEW = {
  lap: { yaw: PI + 0.74, pitch: 0.16, dist: 2.1, at: at(1.42, 0.92, 10.14) }, over: { yaw: 2.20, pitch: 0.13, dist: 2.3, at: at(0.80, 1.08, 10.20) },
  bench: { yaw: BENCH.yaw - 1.62, pitch: 0.19, dist: 2.5, at: atB(0.06, 1.13, 0.26) }, box: { yaw: BENCH.yaw - 1.50, pitch: 0.18, dist: 2.1, at: atB(0.10, 1.16, 0.30) }, both: { yaw: BENCH.yaw - 1.20, pitch: 0.10, dist: 2.3, at: atB(0.06, 1.24, 0.20) }, gap: { yaw: BENCH.yaw - 1.62, pitch: 0.82, dist: 0.60, at: atB(0.06, 1.06, 0.28) }, hands: { yaw: BENCH.yaw - 1.62, pitch: 0.82, dist: 0.52, at: atB(0.06, 1.10, 0.28) }, over_: { yaw: BENCH.yaw - 1.70, pitch: 0.06, dist: 2.2, at: atB(0.45, 1.22, -0.05) }, past: { yaw: BENCH.yaw - 1.28, pitch: 0.09, dist: 3.5, at: atB(2.6, 1.24, -1.15) },
  bins: { yaw: PI - 0.80, pitch: 0.26, dist: 2.25, at: at(2.62, 0.68, 11.10) },
};
