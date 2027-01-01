import * as THREE from 'three';
import { clamp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { chime, pinch } from './again.js';
import { ALONG, OUT, VENT } from './inquiry.js';
import { partAt, partTo, puts } from './strap.js';
import { Lock } from './lock.js';
import { glare } from './tern.js';
import { Crawl, FLOOR, collar, helmet, pack } from './suit.js';
import { wait } from './scene.js';
import { DECK } from './plan.js';
import { BENCH, CAT, HER, HERS, HIM, HIS, LIST, PINCH, Prop, RACK, TOP, acts, atB, atR, goes, headAt, headTo, holds, inHand, lies, reaches, turn } from './pair.js';

// Twenty minutes, and Ask me anyway: the fifth and the sixth chapter of the love story (love.js). After the case he has to check the seal in the empty airlock, and she stands in front of the door. He goes in all the same, and gives the cat the key to his drawer.
// While she listens to the music box, the door gets stuck. The cat climbs into the air vent and pulls the lever behind the wall three times, and before the third time the two of them say what they have to say, with a pane of glass between them.
// lv_key: the key is in her mouth, and he is in the airlock. lv5: the song is over, and the door is stuck. lv6: he is out again.
// Whatever she does, nothing happens to him: as soon as there is only one minute left, he finds something that gives them a few more.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, Y = DECK.hold.y, UP = new V(0, 1, 0), v = new V(), a = new V(), b = new V(), c = new V(), d1 = new V(), d2 = new V(), q1 = new Q(), E = new THREE.Euler();
/** Places in front of the airlock, seen from the middle of its hatch: x along the wall, toward the air vent, z into the hold, and behind the wall z is less than 0. And a direction there */
const W = Math.atan2(OUT.x, OUT.z), DOOR = ALONG.clone().multiplyScalar(8.1).setY(Y), at = (x, z, y = 0) => new V(DOOR.x + ALONG.x * x + OUT.x * z, Y + y, DOOR.z + ALONG.z * x + OUT.z * z), to = (x, z) => Math.atan2(x, z) + W, into = (p) => (p.x - DOOR.x) * OUT.x + (p.z - DOOR.z) * OUT.z;
/** Up over the sill, and a little lower again in the airlock */
const high = (z) => 0.17 * smooth(-0.4, -0.08, -z) - 0.085 * smooth(0.2, 0.5, -z);
/** She stands in front of the hatch, he comes nearer in two steps, goes past her, and bends down to the cat. She steps aside, and he goes in and stands where the leaf does not reach him */
const SHE = at(0.14, 0.66), HE = [at(-0.02, 2.45), at(0.02, 1.76), at(0.08, 1.27)], PAST = [at(-0.36, 1.05), at(-0.44, 0.50)], CATS = at(-1.05, 1.14), ASIDE = at(0.62, 1.02), IN = [at(-0.04, 0.40), at(0.10, -0.40), at(0.40, -1.50)], SEAL = at(0.04, -1.42);
/** The two of them with the glass between them, and how far each of them goes back from it */
const BEHIND = at(0.24, -0.33), BEFORE = at(0.0, 0.44), WHEEL = at(0, 0.055, 1.16), PANE = at(0.06, 0, 1.65), INNER = at(0.06, -0.02, 1.65), BACK = at(0.0, 1.06), OUTSIDE = at(0.0, 0.55);
/** From the airlock to his bench, and where she stands there: a little nearer to the small drawer. Where the cat sits, and where the box stands */
const ROAD = [at(-0.10, 1.35), new V(5.9, Y, 0.55), new V(1.95, Y, 4.35), new V(-3.55, Y, 9.15)], HERE = atB(-0.10, 0, 0.05), UPON = atB(0.40, TOP, 0.70), CLOSER = atB(-0.20, 0, 0.12), FOOT = atB(0.80, 0, -0.20), STANDS = atB(-0.36, TOP + 0.002, 0.47), TO_BOX = BENCH.yaw - 0.52, LAID = atB(-0.58, TOP + 0.014, 0.68), PUT = atB(0.64, TOP + 0.014, 0.54), LISTED = atB(0.64, TOP + 0.03, 0.46);
/** How far along the wall the air vent is, where the cat sits when it is all over, and where she sits down next to Noor */
const CRAWL = 1.52, SITS = at(-1.30, 1.42), HELPS = at(0.92, 1.12);
/** The small key in the lock and in a hand, see soup.js */
const LOCK = [0.085, 0.004, -0.022], KEY = new V(PINCH.R.x, PINCH.R.y, PINCH.R.z + 0.040);
/** How many minutes of air he has, how many the leak gives them, and how long one of them takes here */
const AIR = 9, MORE = 4, MINUTE = 20;

const SAY = {
  name: 'Why is your name on this list?', seal: 'Somebody has to check the seal in there. We\u2019ll need both airlocks when everybody goes down.', else_: 'Then somebody else can do it.', mine: 'It\u2019s my airlock, Noor.', left: 'It\u2019s the one he left through!',
  twenty: 'It takes twenty minutes, so I\u2019ll be right back.', dont: 'Don\u2019t say that, because Matti said forty minutes.', angry: 'I\u2019m not even going outside. Why are you so angry with me?', count: 'Because I count everybody on this ship, every night, and I always start with you!', me: 'You start with me?', one: 'You\u2019re one. And after that, I can count the others.', start: 'Without you I don\u2019t know where to start.',
  stay: 'Then tell me to stay.', twice: 'Check your helmet twice.', key: 'That\u2019s for my drawer. If she wants to know what\u2019s in there, let her look.',
  what: 'What have you got there? That\u2019s the key to his drawer.', shouldnt: 'I shouldn\u2019t.', song: 'That\u2019s our song.', not: 'He hasn\u2019t forgotten.', again: '\u2018Ask me again when we get there.\u2019 And he really waited!',
  scared: 'Noor? Don\u2019t be scared, but the door won\u2019t open.', which: 'Which door?', both: 'Both of them, and the seal\u2019s leaking a little.', air: 'How much air do you have in that suit?', nine: 'Nine minutes, because I didn\u2019t fill the tank.',
  blocked: 'It\u2019s blocked. There\u2019s a lever behind the wall, in the air vent, but my arm\u2019s too short.', fit: 'But you\u2019d fit.', no: 'All right, but don\u2019t go far, please.', where: 'The lever\u2019s in the air vent, right next to the airlock.', leak: 'I\u2019ve found the leak. I\u2019ve got my hand on it, that gives us a few more minutes.', still: 'My hand\u2019s still on the leak, so we\u2019ve got a few more minutes.',
  looked: 'I looked in your drawer.', hoped: 'I hoped you would.', you: 'You remembered the song.', all: 'I remember all of it.',
  eleven: 'I thought you\u2019d forgotten, for eleven years!', said: 'You said: \u2018Ask me again when we get there.\u2019', joke: 'It was a joke, Dario! It was supposed to last until breakfast!', ask: 'Ask me.', yet: 'We\u2019re not there yet, it\u2019s still thirteen days.', anyway: 'Ask me anyway.',
  will: 'Noor, will you stay with me?', yes: 'Yes.', one_: 'One.', thanks: 'My arm really was too short, so thank you.',
};

/** The song, for the music box: how high, and how many beats. Three beats are one bar, and under each bar there is one low note */
export const HIGH = { G4: 392, A4: 440, B4: 493.88, D5: 587.33, A5: 880, B5: 987.77, C6: 1108.73, D6: 1174.66, E6: 1318.5, F6: 1480, G6: 1567.98, A6: 1760 }, BEAT = 0.55;
const TUNE = 'A5 1 F6 2 E6 1 C6 1 E6 1 D6 1 B5 2 A5 3 A5 1 F6 2 E6 1 F6 1 G6 1 A6 2 F6 1 E6 3 G6 1 B5 2 E6 1 D6 1 C6 1 F6 1 A5 2 B5 1 C6 1 D6 1 A5 1 F6 2 E6 1 C6 1 A5 1 B5 1 C6 2 D6 3', LOWS = 'D5 A4 B4 D5 D5 A4 D5 A4 G4 A4 D5 G4 D5 A4 A4 D5';
export const NOTES = (() => { const l = TUNE.split(' '), o = []; let t = 0.35; for (let i = 0; i < l.length; i += 2) { o.push([t, HIGH[l[i]], 1]); t += l[i + 1] * BEAT; } LOWS.split(' ').forEach((k, i) => o.push([0.35 + i * 3 * BEAT, HIGH[k], 0.30])); return o.sort((p, q) => p[0] - q[0]); })(), WHOLE = 0.35 + 48 * BEAT;
/** What was left on the spring: the last notes, and each of them comes a little later */
const REST = [['E6', 0], ['C6', 0.62], ['A5', 1.32], ['B5', 2.12], ['C6', 3.05], ['D6', 4.6]];

// ---- hands
/** With both hands round the helmet, wherever it is. `P`: its middle, in the frame of whoever holds it */
const grips = (e, P, r = 6) => { const x = e === 'R' ? -1 : 1; return (s, f, dt) => goes(s, e, dt, b.set(P.x + 0.152 * x, P.y - 0.030, P.z - 0.090), [-0.20 * x, 0.08, 0.97], [0.97 * x, -0.12, 0.20], [0.20, 0.30, 0.30], r); };
/** It hangs upside down from his left hand, by the ring. In a crouch it stands next to him */
const HANG = (s, f, dt, y = 0) => goes(s, 'L', dt, b.set(0.292, 0.815 + y * 0.60, 0.035), [0.05, -0.99, 0.10], [0.98, 0.02, 0.10], [0.85, 0.6, 0.0], 5), HUNG = [new V(-0.012, -0.018, 0.262), new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(0, -1, 0), new V(0, 0, 1), new V(-1, 0, 0)))];
const down = (e) => { const x = e === 'R' ? -1 : 1; return (s, f, dt, y = 0) => goes(s, e, dt, b.set(0.235 * x, 0.86 + y * 0.8, 0.06), [-0.06 * x, -0.96, 0.26], [0.96 * x, 0, 0.2], [0.35, 0.3, 0.25], 4); }, DOWN = { L: down('L'), R: down('R') };
/** One finger on a line of her list, and an open hand toward the door behind her */
const READS = (s, f, dt) => goes(s, 'R', dt, b.set(-0.045, 1.130, 0.250), [0.42, -0.02, 0.91], [-0.32, 0.93, -0.05], [0.55, 0.65, 0.05], 5), POINTS = (s, f, dt) => goes(s, 'R', dt, b.set(-0.37, 1.10, 0.03), [-0.88, 0.16, -0.30], [0.10, -0.95, -0.25], [0.18, 0.2, 0.3], 7);
/** His right hand holds the key out to the cat, or takes it out of his pocket */
const OFFERS = (s, f, dt, y) => goes(s, 'R', dt, b.set(-0.10, 0.98 + y, 0.36), [0.15, 0.10, 0.98], [-0.45, 0.88, 0.10], [0.55, 0.62, 0.05], 4), POCKET = (s, f, dt, y) => goes(s, 'R', dt, b.set(-0.215, 0.905 + y, 0.045), [0.12, -0.90, 0.30], [-0.95, -0.08, 0.10], [0.4, 0.4, 0.2], 6);
/** Both hands at the wheel in the middle of the hatch. She pulls, stops, and pulls again */
const heaves = (s) => { const k = Math.max(0, Math.sin(s.t * 1.45)); return k * k * (3 - 2 * k); };
const wheel = (e) => { const x = e === 'R' ? -1 : 1; return (s, f, dt) => { const k = heaves(s), g = (x > 0 ? 0.42 : PI - 0.42) + 0.10 * k; f.local(WHEEL, c); goes(s, e, dt, b.set(c.x + Math.cos(g) * 0.155 + 0.012 * x, c.y + Math.sin(g) * 0.155 + 0.030, c.z - 0.088), [-0.14 * x, -0.22, 0.96], [0.22 * x, 0.94, 0.22], [0.92, 0.6, 0.0], 9); }; };
/** A palm on the pane, she from one side and he from the other. P: the middle of the palm */
const palm = (e, P, r = 4) => { const x = e === 'R' ? -1 : 1; return (s, f, dt) => { f.local(P, a); goes(s, e, dt, b.set(a.x + 0.012 * x, a.y - 0.088, a.z - 0.026), [-0.10 * x, 0.985, 0.08], [0, 0.08, -0.99], [0.08, 0.15, 0.35], r); }; };
/** His hands on the seal of the far hatch */
const SEALS = { L: (s, f, dt) => goes(s, 'L', dt, b.set(0.22, 1.44 + 0.03 * Math.sin(s.t * 0.9), 0.40), [-0.12, 0.40, 0.90], [0.25, 0.88, -0.40], [0.25, 0.3, 0.25], 4), R: (s, f, dt) => goes(s, 'R', dt, b.set(-0.24 + 0.05 * Math.sin(s.t * 0.7), 1.30 + 0.12 * Math.sin(s.t * 0.7), 0.40), [0.12, 0.25, 0.95], [-0.25, 0.92, -0.25], [0.35, 0.4, 0.15], 4) };
/** Her two hands on his chest, his right one at her cheek, and round her back */
export const chest = (e, him, low = 0) => { const i = e === 'R' ? 1 : -1; return (s, f, dt) => puts(s, e, dt, partAt(him.f, 'Spine2', 0.110 * i, 1.215 - low, 0.172, b), partTo(him.f, 'Spine2', -0.32 * i, 0.92, 0.06, new V()), partTo(him.f, 'Spine2', 0.12 * i, 0.05, 1, new V()), [0.18, 0.2, 0.3], 5); };
export const cheek = (her) => (s, f, dt) => { headAt(her.f, [0.100, -0.158, -0.008], a); f.local(a, b); const z = headTo(her.f, c.set(-0.12, 0.76, -0.62)).applyAxisAngle(UP, -f.yaw), y = headTo(her.f, v.set(0.98, 0.10, 0.02)).applyAxisAngle(UP, -f.yaw); goes(s, 'R', dt, b, z.toArray(), y.toArray(), [0.18, 0.12, 0.35], 4); };
export const round = (her) => (s, f, dt) => puts(s, 'R', dt, partAt(her.f, 'Spine1', 0.165, 1.16, -0.128, b), partTo(her.f, 'Spine1', -0.97, 0.12, -0.12, new V()), partTo(her.f, 'Spine1', 0.12, 0.05, -0.99, new V()), [0.14, 0.18, 0.3], 4);
/** A hand flat on the bench: the middle of the palm */
const rests = (e, P, r = 4) => { const x = e === 'R' ? -1 : 1; return (s, f, dt) => { f.local(P, a); goes(s, e, dt, b.set(a.x + 0.012 * x, a.y + 0.028, a.z - 0.085), [-0.12 * x, -0.06, 0.99], [0, 1, 0.06], [0.12, 0.18, 0.24], r); }; };
const rim = (s) => s.edge('L', 0.215, TOP, 0.35), rimR = (s) => s.edge('R', -0.20, TOP, 0.35);

export class Twenty {
  constructor(love) {
    const L = (this.level = love.level); this.love = love; this.game = L.game; [this.him, this.her] = love.cast; this.set = this.live = this.run = this.step = this.stage = this.tale = this.song = this.flat = null; this.i = this.j = this.k = this.age = this.pulls = this.beeps = this.twirl = 0; this.air = this.air0 = AIR; this.held = new V(0, 1.045, 0.285);
    const k = L.picture.piece('key', 'hold'), g = new THREE.Group(); k.matrixAutoUpdate = true; k.scale.multiplyScalar(1.35); k.position.multiplyScalar(1.35); g.add(k); this.key = new Prop(L, g); g.visible = false; L.scene.add(g); /* a little bigger than in the drawer scene before, because she carries it */ this.radio = { who: 'bench', name: 'Dario, over the intercom', P: this.him.P, floor: Y, eyes: at(0, 0.02, 2.2), gaze: 0, word: 0, f: { pos: at(0, 0) } };
  }
  get cat() { return this.love.cat; }
  get D() { return this.level.drift; }
  /** Has she the small key in her mouth? */
  get has() { return this.key.mouth; }
  /** The case is over, and nothing rattles anymore */
  get open() { const n = this.love.n; return n > 9 && n < 15 && this.game.noted('card'); }
  get ready() { const T = this.level.lint; return this.open && this.love.open_ && T?.n > 6 && !!T.duct; }
  get may() { const L = this.level; return this.ready && !L.farewell.on && !L.parting && !this.love.on && !L.case.some((q) => q.on || q.has); }
  get near() { return this.her.near < 24 || this.him.near < 24; }
  get #unseen() { const { him, her } = this; return her.near > 40 || (her.near > 6 && him.near > 6 && this.love.three.unseen(at(0, 0.8), at(0, 2.4), at(0, -1), BENCH, RACK, ROAD[1])); }
  start() { this.early = 0.6; if (this.love.n === 13) this.#bites(0); }

  // ---- when
  /** The airlock whose window one can look through, the narrow room behind the wall, and what he wears. Built when it is needed for the first time, while nobody looks */
  #builds() {
    if (this.lock) return; const L = this.level, S = L.scene, X = CRAWL; this.lock = new Lock(L, 105, { eye: true, holes: [[X - 0.243, X + 0.243, 0.297, 0.623]] }); this.crawl = new Crawl(S, new THREE.Matrix4().makeBasis(ALONG, UP, OUT).setPosition(VENT)); this.helmet = new Prop(L, helmet()); S.add(this.helmet.m); const f = this.him.f, H = f.S.H, off = (j, x, y, z) => new V(x - H[f.S.b[j] * 3], y - H[f.S.b[j] * 3 + 1], z - H[f.S.b[j] * 3 + 2]);
    this.gear = [[collar(), 'Spine2', off('Spine2', 0, 1.535, 0.004), turn(0.16, 0, 0)], [pack(), 'Spine2', off('Spine2', 0, 1.270, -0.205), turn(0.04, 0, 0)]]; this.on_ = off('Neck', 0, 1.700, 0.022); this.lamp = L.farewell.lamp || this.#lamp(); this.halo = glare(S); const q = this.halo.material.uniforms, p = at(0, 0.10, 2.34); q.uAt.value.set(p.x, p.y, p.z, 1); q.uSize.value = 0.9; q.uTint.value.setRGB(1, 0.13, 0.05); q.uHow.value.set(1.4, 0.05, 0.55, 0.15); this.#red(false);
    for (const g of [this.lock.group, this.crawl.group, this.helmet.m, ...this.gear.map((k) => k[0])]) this.game.renderer.compileAsync?.(g, this.game.camera, S)?.catch(() => {});
  }
  /** The lamp over the hatch, if it is not there from before, see farewell.js */
  #lamp() { const o = new THREE.Group(), base = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.07, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.5 })), eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 18, 12), new THREE.MeshBasicMaterial()); base.rotation.x = PI / 2; eye.position.z = 0.03; eye.scale.z = 0.7; o.add(base, eye); o.position.copy(at(0, 0.07, 2.34)); o.rotation.y = W; for (const k of o.children) k.userData.noWall = true; this.level.scene.add(o); return o; }
  /** Green while nothing is wrong, and red */
  #red(on) { this.lamp.children[1].material.color.setRGB(...(on ? [3.4, 0.30, 0.12] : [0.12, 1.5, 0.32])); this.halo.visible = on; }
  /** The suit, and what belongs to it */
  #suits(on) { const f = this.him.f; if (on === !!this.suited) return; this.suited = on; f.S.don.value = +on; for (const [m, j, p, q] of this.gear) if (on) f.wear(m, j, p, q); else f.bare(m); if (!on) { if (this.helmet.worn) this.helmet.to(null, 0); this.helmet.m.visible = false; } }
  /** His screwdriver stays on the bench */
  #tools(off) { const f = this.him.f, h = f.held.R, T = this.tool; if (off && h && !T) { this.tool = { mesh: h.mesh, at: h.at, turn: h.turn }; f.drop('R'); this.level.scene.add(h.mesh); h.mesh.position.copy(LAID); h.mesh.rotation.set(0, BENCH.yaw + 1.9, 0); } else if (!off && T) { this.tool = null; if (!h) f.hold('R', T.mesh, T.at, T.turn); } }
  /** Her list lies on his bench while she needs both hands */
  #lists(off) { const { her } = this, B = her.board; her.unlist = off; if (!B) return; if (off) { this.level.scene.attach(B); B.position.copy(PUT); B.rotation.set(PI / 2, BENCH.yaw + PI / 2 - 0.12, 0, 'YXZ'); } else if (B.parent !== her.f.group) her.f.group.add(B); }
  /** Somebody stands somewhere, at once */
  #place(s, p, yaw, how) { const A = this.love.casts(s, { base: false, home: false, to: null, back: false, low: false, L: null, R: null, eye: null, twist: 0, bow: 0, glad: 0, tilt: 0, lift: 0, doze: 0, side: false, yaw, ...how }); s.f.pos.set(p.x, Y, p.z); s.f.yaw = yaw; s.f.done = false; s.spin = s.turns = 0; this.level.physics.move(s.wall, p.x, p.z); return A; }
  /** Everything where it belongs at this point of the story. Only while nobody looks */
  #sets() {
    const n = this.love.n, { him, her } = this, K = (this.#builds(), this.lock); this.#suits(true); this.#tools(true); this.run = this.step = this.song = null; K.want = K.open = K.give = 0; K.stays = true; this.held.set(0, 1.045, 0.285); this.#red(false);
    if (n < 13) {
      if (this.i < 14) { this.set = 'door'; this.helmet.to(this.#front, 0); this.#place(him, this.i > 12 ? HE[2] : HE[0], to(0, -1), { L: grips('L', this.held), R: grips('R', this.held), eye: HER }); this.#place(her, SHE, to(-0.08, 1), { eye: LIST, R: READS }); }
      else { this.set = 'key'; this.#place(him, PAST[1], to(-0.95, 1), { L: HANG, R: OFFERS, low: true, eye: CAT }); him.knee = 1; this.helmet.to(this.#hung, 0); this.key.to(this.#fingers(him), 0); this.#place(her, SHE, to(-0.08, 1), { side: true }); } return;
    }
    this.helmet.wear(him.f, this.on_, turn(0, 0, 0), 'Neck'); this.#place(him, SEAL, to(0, -1), SEALS); this.#lists(true); if (n > 13) { this.#boxes(0); return this.#stuck(true); } if (!this.has) this.#bites(0); this.set = 'bench'; this.#place(her, HERE, BENCH.yaw, { L: rim, R: rimR });
  }
  /** The music box on his bench, with all its wheels */
  #boxes(secs) { const T = this.love.three; T.box.to(lies(STANDS, turn(0, TO_BOX + PI, 0)), secs); T.whole(); T.fit = true; }
  /** Nothing of it is left: both at their work, and he in his own clothes */
  #ends() {
    const { him, her, love } = this, T = love.three; this.run = this.step = this.set = this.song = this.stage = null; for (const s of [him, her]) { if (s.role === acts) { s.role = s.before || null; s.before = s.does = null; } const f = s.f, h = s.home; f.pos.copy(h.pos).setY(Y); f.yaw = h.yaw; f.bow = f.twist = f.glad = f.tilt = f.doze = f.nod = 0; f.sit = f.back = null; s.low = false; s.knee = s.spin = 0; s.feet(false); s.FL = s.FR = null; s.let('L'); s.let('R'); f.done = false; s.wall.on = !s.away; this.level.physics.move(s.wall, h.pos.x, h.pos.z); }
    this.#suits(false); const K = this.lock; K.want = K.open = K.give = 0; K.stays = false; K.update(0); this.#shows(false); this.#red(false); this.#lists(false); this.#tools(false); if (!this.has) this.key.m.visible = false; if (!T.run) { T.out = 0; T.fit = false; T.box.m.visible = T.cog.m.visible = false; } this.#light(null); this.#rings(false);
  }
  #light(p) { if (p || this.lit) this.level.lamp = p; this.lit = !!p; }
  #rings(on) { if (!on && this.ring) this.game.hud.timer(null); this.ring = on; }

  update(dt) {
    const { level: L, love, him, her, D, game: G } = this, play = G.state === 'play', n = love.n; this.early -= dt; this.lock?.update(dt);
    if (!this.set) { if (n < 10 || !this.may || him.role === acts || her.role === acts || him.word > 0 || her.word > 0 || D.phase !== 'way') { this.age = 0; return; } this.age += dt; if (this.early > 0 || (this.age > 3 && this.#unseen)) this.#sets(); return; }
    if ((L.farewell.on || L.parting || him.away || her.away) && !love.on) return this.#ends(); const near = this.near, busy = love.on && this.live, stuck = this.set === 'stuck' || this.set === 'runs';
    // Whoever hears them hears no music, and nobody chats in between. As long as something goes on by itself, the engines stay on
    const last = this.set === 'after', on = busy || (near && ((this.run && !last) || stuck)); if ((on || (near && last && !this.calm)) && D.phase === 'way') D.t = Math.min(D.t, D.wait - 45); if (on) { G.audio.hark(0); L.crew.quiet = Math.max(L.crew.quiet, 3); } else if (near) L.crew.quiet = Math.max(L.crew.quiet, 1);
    for (const s of [him, her]) if (s.role === acts) { s.owes = 0; const p = this.cat.pos, d = Math.hypot(p.x - s.f.pos.x, p.z - s.f.pos.z); if (s.does.to && d < 1.0) s.wall.on = false; else if (d > s.wall.r + 0.22) s.wall.on = true; }
    if (this.run && play && (!this.step || this.step(dt))) { const r = this.run, k = r.next(); if (this.run === r) { if (k.done) this.run = this.step = null; else this.step = k.value; } /* otherwise it has handed over to the next one, see #opens */ }
    if (!this.set) return; if (this.song) this.#plays(dt); if (him.role === acts) him.f.pos.y = Y + high(into(him.f.pos)); this.#shuts(dt); const K = this.lock; this.#light(!near || L.picture.from === 'commons' || Math.hypot(this.cat.pos.x - DOOR.x, this.cat.pos.z - DOOR.z) > 11 ? null : this.crawl.group.visible ? null : K.open > 0 || K.stays ? K.light : null);
    if (this.set === 'door' && !love.on && this.i < 12) { const u = L.time % 9; him.does.eye = u < 6.4 ? HER : this.helmet.m.position; her.does.eye = her.near < 2.6 && u > 7 ? CAT : u < 3 ? LIST : HIM; } if (this.set === 'key' && !love.on) him.does.eye = CAT;
    if (this.set === 'after' && !this.run && !love.on) { this.age += dt; if (this.#unseen) this.#ends(); else if (!this.calm && this.age > 26 && D.phase === 'way') this.run = this.#homes(); }
  }
  /** His air, in minutes. It never runs out, and while somebody talks it stands still */
  #shuts(dt) {
    const { love, game: G } = this, on = love.n === 14 && this.near && (this.set === 'stuck' || this.set === 'runs') && this.stage !== 'meets'; this.radio.word = Math.max(0, this.radio.word - dt); if (!on) return this.#rings(false); this.#rings(true); if (this.set === 'stuck' && G.state === 'play' && !love.tell.on && !this.dark && !this.D.floating) this.air -= dt / MINUTE;
    if (this.air < 0.85 && !G.hud.open && !(this.radio.word > 0)) { this.#aloud('radio', this.leaks ? SAY.still : SAY.leak); this.leaks = true; this.air = this.air0 = MORE; } G.hud.timer(clamp(this.air / this.air0), Math.max(1, Math.ceil(this.air)), 'Minutes of air');
    if ((this.beeps -= dt) < 0 && !love.tell.on) { this.beeps = 3.4; G.audio.from(this.lamp.position, () => G.audio.tone({ f: 740, t: 0.22, g: 0.035, type: 'triangle', wet: 0.8, a: 0.01 })); }
  }

  // ---- what she can do
  target(p) {
    const { level: L, love, him, her } = this, n = love.n; if (p.host || love.rest > 0 || !this.set || this.run || this.set === 'after' || !this.may || this.D.phase !== 'way' || L.dinner.has) return null; const low = p.pos.y - Y, to_ = (q, y, label, range, act) => { const d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); return d < range ? { pos: new V(q.x, Y + y, q.z), label, range: range + 0.2, weight: -2.7, act } : null; }, by = [at(-1.3, 2.7), at(0.1, 3.3), at(-2.7, 1.7)], watch = [at(-1.9, 1.75), at(-2.3, 1.3)];
    if (this.set === 'door') return Math.abs(low) > 0.6 ? null : to_(at(0, 1.4), 0.7, `Sit down with ${love.noor} and ${love.dario}`, 2.9, () => this.#begins(p, her, this.#talks(p), { seat: CATS, by, watch, shot: VIEW.talk }, 'Get up'));
    if (this.set === 'key') return Math.abs(low) > 0.6 ? null : to_(him.f.pos, 0.5, 'Take the key', 2.4, () => this.#begins(p, him, this.#takes(p), { seat: CATS, by, watch, shot: VIEW.key }, 'Get up'));
    if (this.set === 'bench') return low < -0.3 || low > 1.3 ? null : to_(her.f.pos, low > 0.5 ? 1.2 : 0.8, `Give ${love.noor} the key`, 2.3, () => this.#begins(p, her, (this.tale = this.#opens(p)), { seat: FOOT, by: [atB(1.3, 0, -0.9), atB(-1.0, 0, -1.2)], watch: [atB(0.7, 0, -1.6), atB(1.3, 0, -1.4)], shot: VIEW.bench }, 'Leave'));
    if (this.set !== 'stuck' || n !== 14 || low > 0.7) return null; const how = { seat: HELPS, by: [at(0.1, 1.75), at(0.1, 3.3), at(-1.3, 2.4)], watch: [at(-1.1, 1.5), at(-1.5, 1.1)], shot: VIEW.stuck }, mouth = at(CRAWL, 0.35); if (this.told && Math.hypot(mouth.x - p.pos.x, mouth.z - p.pos.z) < 1.5) return { pos: at(CRAWL, 0.05, 0.45), label: 'Climb into the air vent', range: 1.7, weight: -3, act: () => this.#begins(p, her, this.#vents(p), how, 'Climb out') };
    return to_(her.f.pos, 0.7, `Help ${love.noor}`, 2.6, () => this.#begins(p, her, this.#helps(p), how, 'Get up'));
  }
  #begins(p, s, tale, how, exit) { this.live = true; this.love.exit = exit; this.level.log.follow('ship:love'); this.love.begin(p, s, tale, how); }
  #looks(k) { this.love.look(VIEW[k]); this.love.view.fov = VIEW[k].fov || 40; }
  /** While it is dark: the view is over there at once */
  #snaps(k) { const { love } = this, S = love.view, T = VIEW[k], R = this.game.rig; this.#looks(k); for (const q of ['yaw', 'pitch', 'dist']) S[q] = R[q] = T[q]; S.look.copy(T.at); R.focus.copy(T.at); R.was = undefined; R.spin = R.swing = R.lift = R.rise = R.over = R.climb = R.less = R.thin = R.veil = R.stay = R.hides = R.peek = 0; R.idle = 9; R.cam.fov = S.fov; }
  /** The picture goes dark for a moment, and f happens meanwhile */
  *#cut(f) { const H = this.game.hud; H.hush(); H.fade(true, '#000'); this.dark = true; yield wait(0.95); f(); yield wait(0.12); if (this.dark) H.fade(false, '#000'); this.dark = false; yield wait(0.35); }
  /** Lines that go on where she has left them. key: which count, i: the number of the first of them. If she does not sit with them, or leaves in the middle, they say the rest all the same */
  *#tells(key, i, list, last) {
    const l = list.map(([who, text, cue], j) => [who, text, () => { this[key] = i + j; cue?.(); }]); let n = clamp(this[key] - i, 0, l.length); if (n < l.length && this.love.on) { yield this.love.tells(l.slice(n), last); n = this.love.on ? l.length : this[key] - i + 1; } for (; n < l.length; n++) { const [who, text, cue] = l[n]; cue(); yield wait(this.near ? this.#aloud(who, text) + 0.6 : 0.3); } this[key] = Math.max(this[key], i + l.length);
  }
  #aloud(who, text) { const G = this.game, C = this.level.crew; if (who !== 'radio') return (who === 'noor' ? this.her : this.him).say(text); this.level.sound.speaker(); const t = Math.max(1.6, G.audio.murmur(text, this.radio.P.voice, true)); this.radio.word = t; G.hud.say(this.radio.name, text, t + 2.6, { portrait: C.faces.bench }); return t; }
  /** A hand is where it was going to */
  #there(s, e = 'R', most = 1.8, off = 0.035) { let t = 0; return (dt) => (t += dt) > 0.3 && (s['to' + e].off < off || t > most); }
  /** On their own feet along several places, one after the other, and then they turn to `yaw` */
  *#walks(s, list, pace, yaw) {
    const A = s.does, C = new THREE.CatmullRomCurve3([s.f.pos, ...list].map((q) => new V(q.x, 0, q.z)), false, 'centripetal'), L = C.getLength(), ahead = Math.max(0.62, pace * 0.8), p = new V(); let l = 0; A.pace = pace; A.back = false;
    yield () => { const f = s.f.pos; for (;;) { C.getPointAt(Math.min(1, l / L), p); if (l >= L || Math.hypot(p.x - f.x, p.z - f.z) > ahead) break; l = Math.min(L, l + 0.05); } A.to = (A.to || new V()).copy(p).setY(Y); return l >= L; }; A.to = list.at(-1).clone(); A.yaw = yaw; yield () => !A.to;
  }
  #front = (p, q) => { const f = this.him.f; f.world(p.copy(this.held)); q.setFromAxisAngle(UP, f.yaw); };
  #hung = (p, q) => inHand(this.him, 'L', ...HUNG)(p, q);
  #fingers(s) { return inHand(s, 'R', KEY, turn(0, 0, 0)); }
  #bites(secs) { this.key.bite(new V(0.016, -0.012, 0.103), turn(0, PI / 2, 0.15), secs); }
  /** Up and down with the head, once */
  *#nods(s) { let t = 0; yield (dt) => { t += dt; s.f.nod = 0.20 * Math.sin(Math.min(1, t / 0.75) * PI); return t > 0.75; }; s.f.nod = 0; }

  // ---- 5. Twenty minutes
  *#talks(p) {
    const { him, her, love } = this, A = him.does, B = her.does, H = this.helmet.m.position, him_ = () => { B.eye = HIM; }, her_ = () => { A.eye = HER; }, soon = (secs, i, f) => this.level.later(secs, () => { if (this.stage === 'talks' && this.i === i) f(); }); this.stage = 'talks'; love.picks = true; her_(); yield* love.walk(p); if (!this.i) { B.R = READS; B.eye = LIST; yield wait(0.7); }
    yield* this.#tells('i', 0, [['noor', SAY.name, () => { B.R = READS; B.eye = LIST; soon(1.1, 0, him_); }], ['dario', SAY.seal, () => { him_(); A.glad = 0.1; }], ['noor', SAY.else_, () => { B.R = DOWN.R; him_(); }], ['dario', SAY.mine, () => { A.glad = 0; }], ['noor', SAY.left, () => { B.R = POINTS; B.bow = 0.05; }]]);
    if (this.i < 6) { yield wait(1.3); B.R = DOWN.R; B.bow = 0; B.eye = H; yield wait(0.9); } yield* this.#tells('i', 5, [['dario', SAY.twenty], ['noor', SAY.dont, () => { B.R = DOWN.R; him_(); }], ['dario', SAY.angry, () => { A.bow = 0.05; }], ['noor', SAY.count, () => { B.R = DOWN.R; B.side = true; B.bow = 0.07; him_(); }]]);
    // It was out before she knew. Nobody moves
    if (this.i < 10) { yield wait(1.1); B.bow = 0; B.eye = H; A.bow = 0; yield wait(2.0); this.#looks('near0'); } yield* this.#tells('i', 9, [['dario', SAY.me, () => { A.glad = 0.15; }], ['noor', SAY.one, () => { B.side = true; B.R = DOWN.R; soon(1.4, 10, him_); }], ['noor', SAY.start, () => { A.glad = 0; him_(); }]]);
    B.side = true; B.R = DOWN.R; if (this.i < 13) { yield wait(0.7); A.pace = 0.7; if (into(him.f.pos) > 1.95) { A.to = HE[1].clone(); yield () => !A.to; yield wait(0.7); } A.to = HE[2].clone(); this.#looks('near'); yield () => !A.to; yield wait(0.7); } him_(); yield* this.#tells('i', 12, [['dario', SAY.stay, her_]]); this.#looks('near');
    // She opens her mouth, and does not say it
    if (this.i < 14) { yield wait(1.5); let t = 0; yield (dt) => { t += dt; her.f.gape = Math.max(her.f.gape, 0.085 * smooth(0, 0.4, t) * smooth(1.35, 0.9, t)); return t > 1.4; }; B.eye = H; yield wait(1.3); } yield* this.#tells('i', 13, [['noor', SAY.twice, () => { B.eye = H; soon(1.0, 13, him_); }]]); yield* this.#nods(him); yield wait(0.3); this.i = 14; yield* this.#past(); yield* this.#gives(p);
  }
  /** Very close past her, and down to the cat */
  *#past() {
    const { him, her } = this, A = him.does, B = her.does; this.stage = 'past'; this.helmet.to(this.#hung, 0.45); A.R = null; A.L = HANG; A.eye = null; if (this.love.on) this.#looks('key'); this.level.later(0.9, () => { if (this.set === 'door' && B === her.does) B.eye = at(0.0, 2.6, 1.2); }); yield* this.#walks(him, PAST, 0.62, to(-0.95, 1)); A.eye = CAT; A.low = true; yield () => him.knee > 0.9; A.R = POCKET; yield this.#there(him); yield wait(0.15); this.key.to(this.#fingers(him), 0); this.set = 'key'; A.R = OFFERS;
  }
  *#takes(p) { this.stage = 'key'; this.love.picks = true; yield* this.love.walk(p); yield* this.#gives(p); }
  *#gives(p) {
    const { him, her, love } = this, A = him.does; this.stage = 'key'; love.lipsOf = p; love.toward = to(0.61, -0.64); A.eye = CAT; A.R = reaches('R', love.lips, { off: 0.185, r: 3.4 }); yield* this.#tells('i', 14, [['dario', SAY.key, () => { A.glad = 0.15; this.level.later(2.2, () => { if (this.i === 14 && this.stage === 'key') A.eye = HER; }); }]]); A.eye = CAT; yield this.#there(him, 'R', 1.6, 0.06); this.#bites(0.3); this.i = 15; love.mark(13); love.lipsOf = null; this.stage = null; A.glad = 0; yield wait(0.35);
    // She may sit there and watch, or go
    this.run = this.#goesIn(); this.step = null; love.toward = null; love.eyes = HIM; this.#looks('goes'); love.picks = false; love.idle = true; yield () => this.set === 'gone' || !this.run; yield wait(2.4);
  }
  /** He goes in, puts the helmet on, and the hatch shuts. She stands there for a while, and then she goes over to his bench */
  *#goesIn() {
    const { him, her, lock: K } = this, A = him.does, B = her.does, S = this.level.sound; this.set = 'goes'; A.R = null; A.eye = null; A.low = false; yield () => !(him.knee > 0.04); A.R = DOWN.R; K.want = 1; S.hatch(); Object.assign(B, { eye: HIM, pace: 0.6, back: true, yaw: to(-0.75, -0.35), to: ASIDE.clone() }); yield* this.#walks(him, [IN[0]], 0.7, to(0, -1)); yield () => K.open > 0.98; yield* this.#walks(him, IN.slice(1), 0.75, to(-0.25, 1)); A.eye = HER; B.back = false; B.yaw = to(-0.1, -1); B.to = at(0.10, 0.92); B.pace = 0.5; yield wait(0.7);
    yield* this.#helmets(true); yield wait(0.5); K.want = 0; S.hatch(); yield () => K.open < 0.01; this.set = 'gone'; yield wait(1.1); A.eye = null; A.L = A.R = null; A.to = SEAL.clone(); A.pace = 0.6; A.yaw = to(0, -1); this.level.later(2.5, () => { if (him.does === A && (this.set === 'gone' || this.set === 'bench')) Object.assign(A, SEALS); });
    yield wait(1.4); B.side = true; B.eye = null; yield* this.#walks(her, [...ROAD, HERE], 1.05, BENCH.yaw); yield wait(0.5); this.#lists(true); S.tap(); Object.assign(B, { side: false, L: rim, R: rimR, eye: null }); this.set = 'bench';
  }
  /** With both hands. on: over his head, or off it */
  *#helmets(on) {
    const { him, helmet: H, held } = this, A = him.does, S = this.level.sound, top = new V(0, 1.700, 0.022), low = new V(0, 1.045, 0.285), over = new V(0, 1.98, 0.11), path = (u, o) => { const m = 1 - u; return o.copy(low).multiplyScalar(m * m).addScaledVector(d1.set(0, 1.85, 0.42), 2 * m * u).addScaledVector(over, u * u); }; let t = 0;
    if (on) { held.copy(low); A.L = grips('L', held); A.R = grips('R', held); H.to(this.#front, 0.5); yield wait(0.75); yield (dt) => { path(smooth(0, 1.0, (t += dt)), held); return t > 1.05; }; t = 0; yield (dt) => { held.lerpVectors(over, top, smooth(0, 0.55, (t += dt))); return t > 0.6; }; H.wear(him.f, this.on_, turn(0, 0, 0), 'Neck'); S.tap(); yield wait(0.25); A.L = DOWN.L; A.R = DOWN.R; return; }
    held.copy(top); A.L = grips('L', held); A.R = grips('R', held); yield this.#there(him, 'R', 1.2, 0.05); S.tap(); H.to(this.#front, 0.12); yield (dt) => { held.lerpVectors(top, over, smooth(0, 0.5, (t += dt))); return t > 0.5; }; t = 0; yield (dt) => { path(1 - smooth(0, 0.8, (t += dt)), held); return t > 0.85; }; A.R = DOWN.R; A.L = HANG; H.to(this.#hung, 0.4);
  }

  /** Up on his bench, on the side away from the drawer */
  *#ups(p) { const { love } = this, yaw = Math.atan2(HERE.x - UPON.x, HERE.z - UPON.z); if (p.pos.y < Y + 0.5) { yield* love.walk(p, FOOT); yield* love.leap(p, UPON, { up: 0.16, yaw }); return; } love.base = Y + TOP; love.sits = false; yield (dt) => { const dx = UPON.x - p.pos.x, dz = UPON.z - p.pos.z, d = Math.hypot(dx, dz), m = Math.min(d, 0.8 * dt); if (d < 0.03) return true; p.pos.x += (dx / d) * m; p.pos.z += (dz / d) * m; p.yaw = dampAngle(p.yaw, Math.atan2(dx, dz), 8, dt); p.hostSpeed = 0.8; return false; }; love.toward = yaw; love.sits = true; }
  /** The drawer that nobody is supposed to know about. From the moment she has the key in her hand, it goes on whether the cat stays or not */
  *#opens(p) {
    const { her, love, key, level: L } = this, T = love.three, B = her.does, X = this.game.audio; this.stage = 'asks'; love.picks = true; yield* this.#ups(p); Object.assign(B, { L: rim, eye: CAT, yaw: BENCH.yaw }); yield wait(0.35); love.lipsOf = p; yield* this.#tells('j', 0, [['noor', SAY.what, () => { B.eye = love.lips; }]]); B.eye = love.lips; B.R = reaches('R', love.lips, { off: 0.16, r: 3.5 }); yield this.#there(her, 'R', 2, 0.05); key.to(this.#fingers(her), 0.22); this.stage = 'opens'; love.lipsOf = null; yield wait(0.3);
    B.R = holds('R', 0.08, 1.17, 0.34, 3.5); B.eye = key.m.position; yield wait(1.5); B.eye = at(0, 0, 1.6); B.twist = 0.35; yield wait(1.3); B.eye = key.m.position; B.twist = 0; yield* this.#tells('j', 1, [['noor', SAY.shouldnt]]); yield wait(0.9); if (love.on) this.#looks('drawer');
    // The key, the drawer, and the box out of it
    this.twirl = 0; const inner = (o, q) => { T.tray.localToWorld(o.set(...LOCK)); q.setFromAxisAngle(UP, BENCH.yaw).multiply(q1.setFromEuler(E.set(0, 0, this.twirl))); }, knob = pinch('R', () => T.knob(), [-0.06, -0.62, 0.78], [-0.50, 0.70, 0.50], [0.6, 0.6, 0], 6); B.eye = T.tray.position; B.bow = 0.46; B.twist = -0.16; B.R = pinch('R', () => T.tray.localToWorld(d2.set(LOCK[0], LOCK[1], LOCK[2] - 0.036)), [-0.06, -0.62, 0.78], [-0.50, 0.70, 0.50], [0.55, 0.62, 0.05], 6); yield this.#there(her, 'R', 2.2); key.to(inner, 0.18); yield wait(0.45);
    let t = 0; yield (dt) => { this.twirl = 1.5 * smooth(0, 0.45, (t += dt)); return t > 0.55; }; L.sound.tap(); yield wait(0.35); B.R = knob; yield this.#there(her, 'R', 1.4); T.box.to(T.inside, 0); T.whole(); T.out = 1; L.sound.tap(); X.hiss({ f0: 620, f1: 900, t: 0.4, g: 0.035, q: 1.1 }); yield wait(0.7); B.eye = T.box.m.position; yield wait(1.5);
    B.R = (s, f, dt) => { const z = d1.set(0.02, -0.72, 0.69).normalize(); goes(s, 'R', dt, f.local(T.box.m.position, a).add(d2.set(0, 0.035, 0)).addScaledVector(z, -0.115), z.toArray(), [-0.25, 0.65, 0.70], [0.35, 0.45, 0.15], 8); }; yield this.#there(her, 'R', 1.6, 0.05); this.#boxes(0.95); L.later(0.45, () => { if (this.stage !== 'opens') return; B.bow = 0.14; B.twist = 0; if (love.on) this.#looks('box'); }); yield wait(1.1); L.sound.tap(); B.R = knob; B.bow = 0.36; yield this.#there(her, 'R', 1.4, 0.05); T.out = 0; X.hiss({ f0: 900, f1: 620, t: 0.35, g: 0.03, q: 1.1 }); yield wait(0.45); L.sound.tap(); B.R = null; B.yaw = TO_BOX; B.bow = 0.14; B.pace = 0.4; B.to = CLOSER.clone(); yield () => !B.to;
    // She winds it up, and lets go
    B.R = T.turns(); B.L = (s, f, dt) => goes(s, 'L', dt, f.local(T.box.m.position, a).add(d2.set(0.115, 0.012, -0.085)), [-0.62, 0.02, 0.78], [0.72, 0.20, 0.66], [0.40, 0.4, 0.2], 6); yield wait(1.3); t = 0; let tick = 0; yield (dt) => { t += dt; const w = 5.4 * smooth(0, 0.35, t) * smooth(3.0, 2.7, t); T.spin -= w * dt; if ((tick += w * dt) > 0.52) { tick = 0; X.from(T.box.m.position, () => X.tone({ f: 2300, f1: 1700, t: 0.018, g: 0.028, type: 'square' })); } return t > 3.0; }; yield wait(0.45);
    B.R = rests('R', atB(-0.52, TOP, 0.40)); B.L = rests('L', atB(-0.13, TOP, 0.42)); yield wait(0.35); this.song = { t: 0, i: 0, list: NOTES, end: WHOLE }; yield wait(2.6); if (love.on) this.#looks('song'); B.bow = 0.06; B.R = (s, f, dt) => goes(s, 'R', dt, b.set(-0.075, 1.285, 0.185), [0.62, 0.72, 0.30], [-0.30, -0.10, 0.95], [0.40, 0.4, 0.2], 3); yield wait(4.6);
    yield* this.#tells('j', 2, [['noor', SAY.song, () => { B.glad = 0.15; }]]); yield wait(2.6); B.eye = at(0, 0, 1.6); B.twist = -0.3; yield wait(1.5); B.eye = T.box.m.position; B.twist = 0; yield* this.#tells('j', 3, [['noor', SAY.not, () => { B.glad = 0.3; }]]); yield wait(2.6); yield* this.#tells('j', 4, [['noor', SAY.again, () => { B.glad = 0.55; B.eye = love.on ? CAT : T.box.m.position; }]]); B.eye = T.box.m.position; yield () => !this.song; yield wait(0.8);
    // Over there the lamp at the airlock is red. One cannot see it from here, but one hears it
    this.stage = 'alarm'; this.#red(true); this.#beep(); B.glad = 0; B.eye = this.lamp.position; B.twist = -0.35; B.R = B.L = null; B.yaw = AWAY; if (love.on) this.#looks('turn'); yield wait(0.9); this.#beep(); Object.assign(this.him.does, DOWN, { yaw: to(0, 1) }); yield wait(0.8);
    yield* this.#tells('j', 5, [['radio', SAY.scared, () => L.sound.speaker()], ['noor', SAY.which, () => { B.yaw = AWAY; B.twist = 0; }], ['radio', SAY.both], ['noor', SAY.air], ['radio', SAY.nine]]); this.stage = null; love.mark(14); this.run = this.#runs(); this.step = null; if (love.on) { love.picks = false; love.idle = true; yield wait(0.5); }
  }
  #beep() { const A = this.game.audio; if (!this.near) return; A.from(this.lamp.position, () => { for (const [f, d] of [[740, 0], [587, 0.26], [740, 0.52]]) A.tone({ f, t: 0.24, g: 0.075, type: 'triangle', delay: d, wet: 1, a: 0.01 }); }); }
  /** The song goes on by itself, and the crank turns back */
  #plays(dt) { const S = this.song, T = this.love.three; S.t += dt; T.spin += dt * (S.slow ? 0.9 * smooth(S.end + 0.4, S.end - 3, S.t) : 1.25); while (S.i < S.list.length && S.list[S.i][0] <= S.t) { const [, f, k] = S.list[S.i++]; if (this.near) chime(this.game.audio, T.box.m.position, f, 2.4, k * (S.soft || 1)); } if (S.t > S.end) this.song = null; }

  // ---- 6. Ask me anyway
  /** She runs over there. He comes to the window */
  *#runs() { const { him, her } = this, A = him.does, B = her.does; this.set = 'runs'; this.air = this.air0 = AIR; Object.assign(B, { L: null, R: null, eye: null, bow: 0.06, twist: 0, glad: 0, doze: 0 }); Object.assign(A, DOWN, { eye: HER, to: BEHIND.clone(), pace: 0.7, yaw: to(-0.3, 1) }); yield* this.#walks(her, [...ROAD].reverse().concat([BEFORE]), 2.15, to(0, -1)); this.#stuck(); }
  /** Both of them at the hatch, one on each side. now: at once */
  #stuck(now) { const { him, her } = this, A = { yaw: to(-0.32, 1), L: DOWN.L, R: DOWN.R, eye: HER, bow: 0, glad: 0 }, B = { yaw: to(0, -1), L: wheel('L'), R: wheel('R'), eye: HIM, bow: 0.10, glad: 0 }; this.set = 'stuck'; this.#red(true); if (now) { this.#place(him, BEHIND, A.yaw, A); this.#place(her, BEFORE, B.yaw, B); } else { Object.assign(him.does, A); Object.assign(her.does, B, { base: false, to: null, twist: 0, side: false }); } this.lock.give = [0, 0.006, 0.014, 0.022][this.pulls]; }
  *#helps(p) {
    const { her, love } = this, B = her.does; this.stage = 'helps'; love.picks = true; yield* love.walk(p); yield wait(0.7); Object.assign(B, DOWN, { bow: 0, yaw: to(0.62, 0.5), eye: CAT }); yield wait(0.7); let go = false; if (!this.told) yield love.tells([['noor', SAY.blocked, () => { this.level.later(1.6, () => { if (this.stage === 'helps') B.eye = at(CRAWL, 0, 0.5); }); }]]); B.eye = CAT;
    yield love.say({ ask: this.told ? `${SAY.where} ${SAY.fit}` : SAY.fit, answers: [{ label: 'Climb into the air vent', then: () => { go = true; } }, { label: 'Not now', then: () => [SAY.no] }] }); this.told = true; if (!go) { yield wait(0.2); return; } this.#stuck(); love.exit = 'Climb out'; yield* this.#vents(p);
  }
  /** One place after the other, on her own feet, as high as the ground is there */
  #steps(p, q, speed) { const { love } = this; return (dt) => { const dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz); love.sits = false; love.base = Y + slope(into(p.pos)); if (d < 0.025) return true; const m = Math.min(d, speed * dt); if (d > 0.05) p.yaw = dampAngle(p.yaw, Math.atan2(dx, dz), 8, dt); p.pos.x += (dx / d) * m; p.pos.z += (dz / d) * m; p.hostSpeed = speed; return false; }; }
  /** Up over the cover, which hangs down like a ramp, and through the hole */
  *#vents(p) {
    const { love } = this; this.stage = 'vent'; this.told = true; love.picks = true; love.eyes = at(CRAWL, -0.9, 0.5); this.#looks('vent'); yield this.#steps(p, at(CRAWL - 0.02, 0.92), 1.1); yield (dt) => { p.yaw = dampAngle(p.yaw, to(0, -1), 7, dt); return Math.abs(wrapAngle(to(0, -1) - p.yaw)) < 0.1; }; this.flat = 'stalk'; const go = this.#steps(p, at(CRAWL, -0.42), 0.55); yield (dt) => { go(dt); return into(p.pos) < 0.10; };
    yield* this.#cut(() => { this.flat = null; this.inside = true; p.pos.copy(at(CRAWL + 0.03, -0.62)).setY((love.base = Y + SILL)); p.yaw = to(0, -1); love.eyes = this.#grip(); this.#shows(true); this.#snaps('crawl'); }); yield* this.#pulls(p);
  }
  /** Behind the wall: the narrow room is only there while one sees it */
  #shows(on) { this.crawl.group.visible = on; const D = this.level.lint?.duct; if (D) D.visible = !on; }
  #grip() { const o = this.crawl.grip(d1); return new V().copy(VENT).addScaledVector(ALONG, o.x).addScaledVector(OUT, o.z).setY(VENT.y + o.y); }
  *#pulls(p) {
    const { love, crawl: C, level: L, lock: K } = this, X = this.game.audio, side = to(-1, 0); C.to = [0, 0.05, 0.10, 1][this.pulls]; if (this.pulls && this.k < [0, 4, 10][this.pulls]) yield* this.#window(p); yield this.#steps(p, at(CRAWL + 0.13, -0.98), 0.6); love.toward = side; love.sits = true; love.posed = 'stand'; yield (dt) => Math.abs(wrapAngle(side - p.yaw)) < 0.15; yield wait(0.25); love.posed = 'ledge'; love.eyes = this.#grip(); yield wait(0.8);
    while (this.pulls < 3) {
      yield love.choose('Pull the lever'); love.idle = false; this.game.hud.hush(); const n = ++this.pulls; C.to = [0, 0.48, 0.74, 1][n]; C.quick = 7; love.posed = 'stand'; X.creak(); X.tone({ f: 170, f1: 120, t: 0.3, g: 0.10, type: 'triangle', a: 0.01 }); yield wait(0.34); X.from(DOOR, () => L.sound.hatch()); K.give = [0, 0.006, 0.014, 0.022][n]; if (n > 2) { C.free(true); this.#red(false); X.tone({ f: 880, t: 0.5, g: 0.05, type: 'triangle', delay: 0.3, wet: 0.8 }); yield wait(1.0); break; }
      yield wait(0.35); C.to = [0, 0.05, 0.10][n]; C.quick = 3; love.posed = 'ledge'; yield wait(0.75); yield* this.#window(p); yield wait(0.4);
    }
    yield* (this.tale = this.#meets(p));
  }
  /** What the two of them say in the meantime. One sees it from outside */
  *#window(p) {
    const { him, her, love } = this, A = him.does, B = her.does, away = (q, secs) => { B.eye = q; this.level.later(secs, () => { if (B.eye === q) B.eye = HIM; }); }; yield* this.#cut(() => { this.#shows(false); Object.assign(B, DOWN, { bow: 0, eye: HIM }); A.eye = HER; this.#snaps('glass'); });
    if (this.k < 4) { yield* this.#tells('k', 0, [['noor', SAY.looked, () => { B.bow = 0.04; away(at(-0.7, 0.25, 1.25), 1.8); }], ['dario', SAY.hoped, () => { A.glad = 0.3; }], ['noor', SAY.you, () => { B.glad = 0.25; }], ['dario', SAY.all, () => { A.glad = 0.2; }]]); yield wait(0.9); } else {
      yield* this.#tells('k', 4, [['noor', SAY.eleven, () => { B.bow = 0.08; B.glad = 0; }], ['dario', SAY.said, () => { A.glad = 0.1; }], ['noor', SAY.joke, () => { B.bow = 0.08; away(at(-0.8, 0.6, 1.5), 1.6); }]]); if (this.k < 8) { yield wait(0.9); A.glad = 1; let t = 0; yield (dt) => { t += dt; A.bow = 0.05 + 0.02 * Math.sin(t * 11) * smooth(1.7, 1.0, t); return t > 1.7; }; A.bow = 0.02; A.glad = 0.15; B.bow = 0; yield wait(0.7); }
      A.R = palm('R', INNER); yield wait(1.3); B.R = palm('R', PANE); B.eye = PANE; yield wait(1.1); B.eye = HIM; yield wait(0.7); yield* this.#tells('k', 7, [['noor', SAY.ask, () => { A.glad = 0.1; }], ['dario', SAY.yet, () => { A.glad = 0.2; }], ['noor', SAY.anyway, () => { B.glad = 0.1; }]]); yield wait(0.8);
    }
    yield* this.#cut(() => { this.#shows(true); if (this.pulls < 2) this.#stuck(); love.eyes = this.#grip(); this.#snaps('crawl'); });
  }
  /** The door comes loose, and there is no glass between them anymore. From here on it goes on without the cat, too */
  *#meets(p) {
    const { him, her, love, lock: K } = this, A = him.does, B = her.does, S = this.level.sound; this.stage = 'meets'; love.exit = 'Leave'; const ready = () => { this.#shows(false); this.#red(false); Object.assign(B, { L: DOWN.L, R: palm('R', PANE, 40), bow: 0, eye: HIM, yaw: to(0, -1) }); A.R = palm('R', INNER, 40); A.eye = HER; };
    yield* this.#cut(() => { ready(); if (!love.on) return; this.inside = false; p.pos.copy(SITS); love.base = love.posed = love.eyes = null; love.toward = p.yaw = to(1.2, -0.7); love.sits = true; this.#snaps('glass'); }); ready();
    yield wait(0.7); yield* this.#tells('k', 10, [['dario', SAY.will, () => { A.glad = 0.05; B.glad = 0; }]]); love.mark(15); yield wait(1.5); S.hatch(); K.give = 0.05; yield wait(0.8); if (love.on) this.#looks('opens'); A.R = DOWN.R; B.R = DOWN.R; Object.assign(A, { pace: 0.8, back: true, to: IN[2].clone() }); Object.assign(B, { pace: 0.45, back: true, to: BACK.clone() }); yield () => !A.to || into(him.f.pos) < -0.85; K.give = 0; K.want = 1; yield () => K.open > 0.97 && !A.to; A.back = false; A.yaw = to(-0.35, 1); yield wait(0.35);
    yield* this.#helmets(false); yield wait(0.2); if (love.on) this.#looks('yes'); yield wait(1.2); yield* this.#tells('k', 11, [['noor', SAY.yes, () => { B.glad = 0.35; }]]); A.glad = 0.45; yield wait(0.7);
    // Out over the sill, and she comes a little toward him
    if (love.on) this.#looks('kiss'); this.level.later(1.1, () => { if (her.does === B) Object.assign(B, { back: false, pace: 0.4, to: at(0, 0.98) }); }); yield* this.#walks(him, [at(0.06, -0.35), OUTSIDE], 0.72, W); A.eye = HER; B.eye = HIM; B.yaw = W + PI; yield () => !B.to; B.L = chest('L', him); B.R = chest('R', him); yield wait(0.55); A.R = cheek(her); if (love.on) this.#looks('close'); yield wait(1.5); A.eye = HERS; B.eye = HIS; A.glad = B.glad = 0.1; yield wait(0.8);
    // Short and simple
    let t = 0; const past = (p, q) => new V().copy(q).sub(p).multiplyScalar(6).add(p); A.eye = past(HIS, HERS); B.eye = past(HERS, HIS); Object.assign(A, { tilt: 0.24, bow: 0.13, doze: 0.6 }); Object.assign(B, { tilt: 0.24, bow: 0.02, doze: 0.6 }); yield (dt) => { t += dt; this.#touches(dt, clamp(t / 1.2)); if (t > 0.9) A.doze = B.doze = 1; return t > 3.5; }; Object.assign(A, { tilt: 0.08, bow: 0.08, doze: 0.35, eye: HER }); Object.assign(B, { tilt: 0.08, bow: 0, doze: 0.35, eye: HIM, lift: 0 }); yield wait(0.35); A.doze = B.doze = 0; A.glad = B.glad = 0.35; yield wait(1.3);
    // A few notes are left on the spring
    this.song = { t: 0, i: 0, list: REST.map(([k, s]) => [s, HIGH[k], 1]), end: 6.6, soft: 0.6, slow: true }; if (love.on) this.#looks('one'); Object.assign(B, { eye: at(-2.2, 0.66, 1.18), twist: 0.28, bow: 0.20, tilt: -0.10, glad: 0.3, to: at(-0.105, 0.90), pace: 0.2, L: chest('L', him, 0.03), R: chest('R', him, 0.03) }); Object.assign(A, { R: round(her), eye: at(-0.5, 1.6, 1.1), tilt: 0.16, bow: 0.05, glad: 0.3 }); yield wait(1.5); B.doze = 1; A.doze = 0.75; yield () => !this.song || this.song.t > 5.4; yield wait(1.0);
    yield* this.#tells('k', 12, [['noor', SAY.one_, () => { B.glad = 0.4; }]], 'Done'); this.set = 'after'; this.age = 0; this.calm = false; this.stage = null; this.level.log.moved('ship:love'); this.oweth = 420; if (love.on) yield wait(1.2);
  }
  /** Mouth to mouth: he comes as near as it takes, but hardly to the side, and she goes up on her toes */
  #touches(dt, k) {
    const { him, her } = this, m = him.f.world(him.f.mouth(d1)), w = her.f.world(her.f.mouth(d2)), n = c.subVectors(w, m), z = n.x * OUT.x + n.z * OUT.z, x = n.x * ALONG.x + n.z * ALONG.z, e = 1 - Math.exp(-5 * dt), want = 0.20 + (0.018 - 0.20) * smooth(0, 1, k), at0 = (him.f.pos.x - her.f.pos.x) * ALONG.x + (him.f.pos.z - her.f.pos.z) * ALONG.z; him.f.pos.addScaledVector(OUT, clamp((z - want) * e, -0.4 * dt, 0.4 * dt)).addScaledVector(ALONG, clamp(at0 + clamp(x * e, -0.2 * dt, 0.2 * dt), -0.06, 0.06) - at0); const B = her.does; B.lift = clamp((B.lift || 0) - n.y * e, 0, 0.06); this.gap = [z, x, n.y];
  }
  /** He shuts the airlock, and they walk over to his bench, next to each other, and with room enough around the cat. She fetches her list there and goes back to her shelves */
  *#homes() {
    const { him, her, love, lock: K } = this, A = him.does, B = her.does, L = this.level, lane = (k) => ROAD.map((q) => new V(q.x + 0.66 * k, Y, q.z + 0.75 * k)); for (const S of [A, B]) Object.assign(S, { L: null, R: null, doze: 0, tilt: 0, bow: 0, twist: 0, eye: null, lift: 0 }); A.L = HANG; A.eye = HER; B.eye = HIM; yield wait(1.2); K.want = 0; K.stays = false; L.sound.hatch();
    const go = [this.#walks(her, [...lane(0.92), atB(0.86, 0, -0.32)], 0.84, BENCH.yaw), this.#walks(him, [...lane(0.35), atB(0.06, 0, -0.30)], 0.84, BENCH.yaw)], now = [null, null], done = [false, false]; let t = 0; yield (dt) => { t += dt; const u = t % 7, lag = done[0] || done[1] || t < 3 ? 0 : clamp(((her.f.pos.x - him.f.pos.x) * Math.sin(him.f.yaw) + (her.f.pos.z - him.f.pos.z) * Math.cos(him.f.yaw)) * 0.6, -0.25, 0.25); if (now[1]) { A.pace = 0.84 + lag; B.pace = 0.84 - lag; } A.eye = u < 2.4 ? HER : null; B.eye = u > 0.8 && u < 3 ? HIM : null; go.forEach((g, i) => { if (done[i] || (i && t < 1.5) || (now[i] && !now[i](dt))) return; const k = g.next(); if (k.done) done[i] = true; else now[i] = k.value; }); return done.every(Boolean); };
    this.helmet.to(lies(atB(-0.76, TOP + 0.166, 0.36), turn(0, BENCH.yaw + 2.6, 0)), 0.8); A.L = reaches('L', atB(-0.62, TOP + 0.30, 0.34), { off: 0.10, r: 4 }); L.later(1.2, () => { if (him.does === A) A.L = null; }); A.eye = HER; B.eye = LISTED; B.R = reaches('R', LISTED, { off: 0.05, r: 4 }); yield this.#there(her, 'R', 1.6, 0.07); this.#lists(false); L.sound.tap(); B.R = READS; B.eye = HIM; B.glad = A.glad = 0.4; yield wait(1.6); B.eye = null; yield* this.#walks(her, [new V(-2.2, Y, 9.55), atR(-0.4, 0, -0.9)], 0.95, RACK.yaw); love.works(her); love.works(him); yield () => her.role !== acts && him.role !== acts; this.calm = true; // he keeps the suit on until nobody looks
  }

  /** She wants to leave while she is behind the wall: then she climbs out first. True as long as that takes */
  climbs(p) { if (!this.inside) return false; const { love } = this; if (this.outs) return true; this.outs = true; love.tell.stop(); this.game.hud.hush(); love.now = null; love.picks = true; love.tale = this.#leaves(p); return true; }
  *#leaves(p) { const { love } = this; yield* this.#cut(() => { this.#shows(false); this.inside = false; this.flat = love.posed = love.eyes = love.toward = null; p.pos.copy(at(CRAWL - 0.10, 0.85)); love.base = Y; love.sits = false; p.yaw = W - 0.5; if (this.stage !== 'meets') this.#stuck(); this.#snaps('out'); }); }
  /** She has gone, or it is over. What needs the cat waits for her, and everything else goes on */
  left(p) {
    const { him, her, love } = this, S = this.stage; this.live = this.stage = this.flat = null; this.outs = false; if (this.dark) { this.dark = false; this.game.hud.fade(false, '#000'); } love.view.fov = 40; if (p.pos.y > Y + 0.5) love.three.eases = 2; for (const s of [him, her]) { s.talks = false; s.word = 0; s.f.nod = 0; } this.radio.word = 0; love.lipsOf = null;
    if (S === 'talks') { Object.assign(him.does, { bow: 0, glad: 0 }); Object.assign(her.does, { bow: 0, glad: 0, R: this.i ? DOWN.R : READS }); } else if (S === 'past') { this.run = this.#past(); this.step = null; } else if (S === 'key') { him.does.R = OFFERS; him.does.glad = 0; } else if (S === 'asks') { her.does.eye = CAT; her.does.R = rimR; }
    else if (S === 'opens' || S === 'alarm' || S === 'meets') { this.stage = S; this.run = this.tale; this.step = null; } else if (S === 'helps' || S === 'vent') { this.#stuck(); if (S === 'vent') this.level.later(1.2, () => { if (this.set === 'stuck' && !love.on && her.near < 9) her.say(SAY.where); }); }
  }
  /** What a hand holds and what he wears moves with them */
  after(dt) { this.key.update(dt); this.#thanks(dt); if (!this.lock) return; this.helmet.update(dt); if (this.suited) { const k = this.him.f.S.solid.value > 0.5; for (const [m] of this.gear) m.visible = k; if (this.helmet.worn) this.helmet.m.visible = k; } if (this.crawl.group.visible) this.crawl.move(dt, this.crawl.quick); }
  /** The next time the cat comes over to her, she says thank you */
  #thanks(dt) { if (!(this.oweth > 0) || this.set) return; this.oweth -= dt; const { her } = this, L = this.level; if (this.love.on || her.role === acts || her.near > 1.9 || !L.crew.free || L.asking || this.D.phase !== 'way' || this.cat.host) return; this.oweth = 0; const t = her.say(SAY.thanks); her.gaze = t + 3; her.turns = t + 2.5; her.owes = 0; L.crew.quiet = t + 8; }

  // ---- the page of the log
  next() {
    const n = this.love.n, L = this.level, busy = n > 12 ? 'Noor and Dario are busy with something else right now. Come back to them later' : null; if (!this.open) return null; if (L.lint.n > 0 && L.lint.n < 7) return 'Help Dario with what\u2019s rattling first. He\u2019s at the workbench in the cargo hold'; if (!this.ready || !this.set || this.set === 'after') return busy; if (this.D.floating) return 'Wait until the engines are back on'; if (this.run && this.stage && this.stage !== 'past') return `Stay with Noor for a moment. She\u2019s at ${this.stage === 'meets' ? 'the airlock' : 'Dario\u2019s workbench'} in the cargo hold`;
    if (n < 13) return this.set === 'key' ? 'Take the key from Dario. He\u2019s in front of the empty airlock in the cargo hold' : 'Go to Noor and Dario. They\u2019re in front of the empty airlock in the cargo hold'; if (n === 13) return this.set === 'bench' ? 'Take the key to Noor. She\u2019s at Dario\u2019s workbench in the cargo hold' : 'Take the key to Noor. She\u2019s going over to Dario\u2019s workbench in the cargo hold';
    return this.told ? 'Climb into the air vent next to the airlock in the cargo hold, and pull the lever behind the wall' : 'Help Noor. She\u2019s at the airlock with the red lamp, in the cargo hold';
  }
  spot() { if (this.D.floating || !this.set || this.set === 'after' || this.stage === 'meets' || !this.ready) return null; const n = this.love.n, over = () => this.her.f.pos.clone().setY(Y + 1.95), to_ = (q, label, near = 1.4) => ({ q, label, near }); if (n < 13) return to_(at(0, 1.4, 2.3), 'The empty airlock, in the cargo hold', 1.8); if (n === 13) return to_(this.set === 'bench' ? over() : HERE.clone().setY(Y + 1.95), 'Dario\u2019s workbench, in the cargo hold'); return this.told ? to_(at(CRAWL, 0.05, 0.75), 'The air vent next to the airlock', 1.2) : to_(over(), 'The airlock with the red lamp, in the cargo hold'); }
}
/** The ground on the way into the vent: the floor, the cover, the hole */
const AWAY = Math.atan2(ROAD[1].x - HERE.x, ROAD[1].z - HERE.z), SILL = VENT.y - Y + FLOOR, slope = (z) => (z > 0.325 ? 0 : z > 0.02 ? 0.285 - ((z - 0.02) * 0.258) / 0.305 : SILL);
/** From where one looks at it */
const VIEW = {
  talk: { yaw: W - PI / 2 + 0.10, pitch: 0.05, dist: 3.0, at: at(-0.02, 1.52, 1.18) }, near0: { yaw: W - PI / 2 + 0.20, pitch: 0.02, dist: 2.3, at: at(0.02, 1.50, 1.36) }, near: { yaw: W - PI / 2 + 0.16, pitch: 0.0, dist: 1.55, at: at(0.08, 0.98, 1.50) }, key: { yaw: W - PI / 2 + 0.42, pitch: 0.12, dist: 2.5, at: at(-0.30, 0.82, 0.98) }, goes: { yaw: W - 0.62, pitch: 0.06, dist: 3.1, at: at(-0.05, 0.35, 1.18) },
  bench: { yaw: BENCH.yaw - 1.50, pitch: 0.18, dist: 2.4, at: atB(0.10, 1.16, 0.26) }, drawer: { yaw: BENCH.yaw - 2.25, pitch: 0.72, dist: 0.86, at: atB(-0.26, 0.84, 0.25) }, box: { yaw: BENCH.yaw - 1.22, pitch: 0.40, dist: 0.92, at: atB(-0.30, 1.06, 0.40) }, song: { yaw: BENCH.yaw - 1.02, pitch: 0.10, dist: 1.25, at: atB(-0.22, 1.33, 0.28), fov: 44 }, turn: { yaw: AWAY + 0.40, pitch: 0.04, dist: 1.6, at: atB(-0.10, 1.42, 0.10), fov: 44 },
  stuck: { yaw: W - 0.95, pitch: 0.08, dist: 2.9, at: at(0.28, 0.45, 1.05) }, vent: { yaw: W - 0.40, pitch: 0.30, dist: 1.7, at: at(CRAWL - 0.10, 0.40, 0.32) }, out: { yaw: W - 0.55, pitch: 0.24, dist: 2.3, at: at(CRAWL - 0.10, 0.85, 0.5) }, crawl: { yaw: to(0.29, -1), pitch: 0.11, dist: 1.2, at: at(CRAWL - 0.10, -1.00, 0.90), fov: 64 },
  glass: { yaw: W - 0.64, pitch: 0.04, dist: 0.87, at: at(-0.087, 0.20, 1.65) }, opens: { yaw: W - 0.58, pitch: 0.05, dist: 3.0, at: at(0.05, 0.10, 1.22) }, yes: { yaw: W - 1.30, pitch: 0.0, dist: 1.5, at: at(0, 0.85, 1.45) }, kiss: { yaw: W - 1.36, pitch: 0.0, dist: 1.95, at: at(0, 0.78, 1.40) }, close: { yaw: W - 1.32, pitch: 0.0, dist: 1.42, at: at(0, 0.76, 1.44) }, one: { yaw: W - 1.30, pitch: 0.02, dist: 1.45, at: at(0, 0.78, 1.42) },
};
