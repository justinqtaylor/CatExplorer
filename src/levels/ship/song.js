import * as THREE from 'three';
import { CAT_SCALE } from '../../entities/catModel.js';
import { clamp, damp, smooth, wrapAngle } from '../../core/util.js';
import { chime } from './again.js';
import { Shape } from './chamber.js';
import { stand } from './crew.js';
import { String_ } from './lights.js';
import { watchers } from './pals.js';
import { PROBES } from './picture.js';
import { material } from './matter.js';
import { glare } from './tern.js';
import { wait } from './scene.js';
import { DECK } from './plan.js';
import { Air, SIDES, flies, pairs, partAt, partTo, puts, springs } from './strap.js';
import { BEAT, HIGH, NOTES, cheek, chest, round } from './twenty.js';
import { BENCH, CAT, HER, HERS, HIM, HIS, PINCH, Prop, RACK, TOP, acts, atB, atR, goes, inHand, lies, reaches, turn } from './pair.js';

// The song: the last chapter of the love story (love.js). Some evening later the two of them wait between the crates, where they danced on the night the ship left. The cat turns the crank of the music box, and as long as she turns it they dance. In the middle of it the engines rest, and they go on in the air.
// lv_song: the song is over. lv7: she has the cogwheel, and everything stays as it is from then on.
// Whoever stops turning can take her time: they stand still, look over at her and wait. Whoever leaves finds them there again. The engines rest for as long as the song lasts.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, Y = DECK.hold.y, UP = new V(0, 1, 0), v = new V(), w = new V(), a = new V(), b = new V(), c = new V(), d1 = new V(), d2 = new V(), q1 = new Q(), E = new THREE.Euler(), at = (x, y, z) => new V(x, Y + y, z);
/** From where one looks at them, and which way she looks when they stand face to face: across the view */
const SIDE = 0.70, FACE = SIDE - PI / 2, dir = (yaw, k = 1, o = new V()) => o.set(Math.sin(yaw) * k, 0, Math.cos(yaw) * k), left = (yaw, k = 1, o = new V()) => o.set(Math.cos(yaw) * k, 0, -Math.sin(yaw) * k);
/** The middle of the dance, the lamp on the floor, where the cat sits and which way she looks, and the parcel in front of her with the box on it */
const MID = at(-2.30, 0, 8.65), LAMP = at(-3.14, 0, 9.12), PAW = at(-1.06, 0, 9.40), LOOK = Math.atan2(MID.x - PAW.x, MID.z - PAW.z), HIGH_ = 0.20, PARCEL = PAW.clone().add(dir(LOOK, 0.36)), STANDS = PARCEL.clone().setY(Y + HIGH_ + 0.002);
const HE = MID.clone().add(dir(FACE, 0.30)), SHE = MID.clone().add(dir(FACE, -0.30)), BY = [at(-0.3, 0, 8.6), at(0.2, 0, 9.6), at(-2.0, 0, 10.0)], WATCH = [at(-0.35, 0, 9.75), at(-0.30, 0, 8.95)], WINGS = WATCH.map((q) => q.clone().setY(Y + 0.55)); // where the buddies sit, and float
/** Beats: 32 bars in all. When the engines stop, and when they come nearer */
const ALL = 96, LONG = 0.35 + ALL * BEAT, RING = 20, CLOSER = 87, FULL = 4.4, TURN = 2.4;
/** How far they turn with every beat, on the floor and in the air, and how high they float */
const WHEEL = PI / 12, DRIFTS = 0.085, FLOAT = 0.42;

const SAY = {
  call: 'If anybody sees the cat, can you send her down to the hold? It\u2019s nothing bad.', here: 'There you are! Come over here for a second.',
  hands: 'Good, you\u2019re here, because somebody has to turn the crank. I\u2019ve only got two hands, and I\u2019m going to need them both.', renzo: 'He asked Renzo first.', fast: 'Renzo turns it much too fast.', ask: 'Will you turn it for us?', no: 'That\u2019s all right, we\u2019re not going anywhere.', go: 'Just keep turning, because if you stop, we stop, too.', again: 'There you are again. Do you want to go on?',
  practice: 'Have you been practicing?', mop: 'Only with a mop.', wait: 'No hurry, I\u2019m fine right here.', me: 'Me, too.', you: 'Did you do that?', owed: 'Tomek owed me one.', long: 'How long have we got?', until: 'Until the song\u2019s over, because he\u2019s listening.',
  finally: 'Finally.', bet: 'We had a bet on those two, the whole galley did.', won: 'Who won?', nobody: 'Nobody, because we all said the first year.', soup: 'All right, let\u2019s go, there\u2019s soup.', yet: 'But it isn\u2019t over yet!', why: 'That\u2019s why we\u2019re going.',
  when: 'When did that happen?', idea: 'No idea.', part: 'There\u2019s always one part left over when I build something.', yours: 'This time it\u2019s yours.', thanks: 'And thank you for turning the crank.',
};

// ---- hands
/** A hand flat against something. P: the middle of the palm, z along the fingers, n where the palm looks to, all in the room */
const flat = (e, P, z, n, curl, r = 7) => (s, f, dt) => { const Z = z(new V()), N = n(new V()); puts(s, e, dt, b.copy(P()).addScaledVector(Z, -0.088).addScaledVector(N, -0.026), Z, N.negate(), curl, r); };
/** Her hand on his shoulder, and an arm round her while they float */
const shoulder = (him) => Object.assign((s, f, dt) => puts(s, 'L', dt, partAt(him.f, 'Spine2', -0.165, 1.475, 0.085, b), partTo(him.f, 'Spine2', -0.10, 0.10, -0.98, new V()), partTo(him.f, 'Spine2', -0.22, 0.95, 0.12, new V()), [0.30, 0.35, 0.30], 6), { out: 1 });
const holds = (e, her) => { const i = e === 'R' ? 1 : -1; return (s, f, dt) => puts(s, e, dt, partAt(her.f, 'Spine1', 0.150 * i, i > 0 ? 1.17 : 1.08, -0.138, b), partTo(her.f, 'Spine1', -0.97 * i, 0.10, -0.14, new V()), partTo(her.f, 'Spine1', -0.14 * i, 0.05, -0.99, new V()), [0.12, 0.18, 0.3], 4); };

/** Somebody who has come to the hatch to watch. They hold on to the frame, and the girl floats between them. s.peek: where, and whether they are still there */
function peeks(s, dt, n, f) {
  const A = s.peek; if (!A) { s.role = null; return; } A.k = clamp(A.k + (A.go ? dt : -dt) / 1.9); const g = A.k, p = f.pos; p.x = A.at.x + (A.off - A.at.x) * smooth(0.42, 1, g); p.z = A.at.z + (2.75 - A.at.z) * smooth(0, 0.68, g); f.yaw = A.yaw + (A.go ? wrapAngle(Math.atan2(A.off - A.at.x, -1.1) - A.yaw) * smooth(0, 0.3, g) : 0);
  f.sit = f.back = null; f.rise = n * (A.high + 0.02 * Math.sin(s.t * 0.7)); f.play('rest'); f.bow = A.bow || 0; f.twist = 0; s.way = 0; stand(s, n, f); const e = A.hand; if (e && !g) goes(s, e, dt, f.local(a.set(A.frame, Y + A.up, 3.93), b).add(d1.set(0, -0.03, -0.10)), [e === 'L' ? 0.3 : -0.3, 0.35, 0.88], [e === 'L' ? 0.75 : -0.75, 0.55, 0], [0.5, 0.5, 0.15], 6); else if (e) s.let(e);
  s.level.physics.move(s.wall, p.x, p.z); s.wall.on = false; f.look = A.eye || HER; f.glad = 0.6;
}
const DOOR = { juno: { at: at(-0.01, 0, 4.52), off: 1.7, high: 0.34, bow: 0.05 }, renzo: { at: at(-0.42, 0, 4.12), off: -1.7, high: 0.10, hand: 'R', frame: -0.80, up: 1.42 }, chess: { at: at(0.48, 0, 4.08), off: 1.9, high: 0.13, hand: 'L', frame: 0.80, up: 1.36 } };

// ---- what stands there
const PART = { kind: 'loose', lo: [0, 0, 0], size: [1, 1, 1] }, BLUE = [0.030, 0.140, 0.40], GREEN = [0.255, 0.275, 0.205], DARK = [0.045, 0.046, 0.05], STEEL = [0.50, 0.50, 0.49], even = () => 1;
export const made = (S) => { const o = new THREE.Mesh(S.done(), material(PART, PROBES.hold[1])); o.userData.noWall = true; return o; }, ring = (r, y, n = 24) => Array.from({ length: n }, (_, k) => [r * Math.cos((k / n) * 2 * PI), y, r * Math.sin((k / n) * 2 * PI)]);
/** A strip of tape from the side of something down to what it stands on. x, z: where the edge is, out: which way it points, up: how far up it goes, long: how far it goes on below */
const strip = (S, x, y, z, out, up, long = 0.05) => { const [i, k] = out, r = [k, 0, -i]; S.sheet([x + i * 0.0012, y + up / 2, z + k * 0.0012], r, [0, 1, 0], 0.020, up, 0.0010, 'plast', BLUE, { gloss: 0.35 }).sheet([x + (i * long) / 2, y + 0.0008, z + (k * long) / 2], r, [-i, 0, -k], 0.020, long, 0.0008, 'plast', BLUE, { gloss: 0.35 }); };
/** The lamp on the floor: a foot, a glass with four rods round it, a cap and a handle. Blue tape holds it to the floor */
function lantern() {
  const S = new Shape(even), g = new THREE.Group(); S.tube([[0, 0, 0], [0, 0.034, 0], [0, 0.048, 0]], [0.080, 0.080, 0.066], 24, 'paint', GREEN, { wear: 0.5, caps: true }).tube([[0, 0.196, 0], [0, 0.214, 0], [0, 0.238, 0]], [0.066, 0.066, 0.030], 24, 'paint', GREEN, { wear: 0.5, caps: true }); for (let k = 0; k < 4; k++) { const t = (k + 0.5) * (PI / 2), x = 0.059 * Math.cos(t), z = 0.059 * Math.sin(t); S.tube([[x, 0.04, z], [x, 0.20, z]], 0.0035, 6, 'metal', STEEL, { gloss: 0.6 }); } S.tube(Array.from({ length: 13 }, (_, k) => { const t = (k / 12) * PI; return [0.062 * Math.cos(t), 0.206 + 0.085 * Math.sin(t), 0]; }), 0.0032, 6, 'metal', STEEL, { gloss: 0.6 });
  for (const t of [0.5, 2.6, 4.6]) { const i = Math.cos(t), k = Math.sin(t); strip(S, i * 0.0805, 0, k * 0.0805, [i, k], 0.030); } g.add(made(S)); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.150, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.35, 1.15) })); m.position.y = 0.122; m.userData.noWall = true; g.add(m); return g;
}
/** Tape on the parcel and on the box that stands on it. The parcel stands in the middle, with its long side across */
function tapes() { const S = new Shape(even), h = HIGH_; for (const [x, i] of [[0.1415, 1], [-0.1415, -1]]) for (const z of [-0.05, 0.05]) strip(S, x, 0, z, [i, 0], 0.045); for (const [x, i] of [[0.056, 1], [-0.056, -1]]) strip(S, x, h, i > 0 ? 0.030 : 0, [i, 0], 0.018, 0.035); return made(S); }
/** The cogwheel on a piece of blue tape that he gives to her */
function present(P) { const g = new THREE.Group(), k = P.piece('cog', 'hold'), n = 10, G = new THREE.PlaneGeometry(0.030, 0.105, 1, n).rotateX(-PI / 2), p = G.attributes.position; k.matrixAutoUpdate = true; k.scale.multiplyScalar(1.35); k.position.multiplyScalar(1.35).add(v.set(0, 0.006, 0.012)); for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setY(i, 0.9 * Math.max(0, -z - 0.012) ** 2 * 4 + 0.7 * Math.max(0, z - 0.030) ** 2 * 6); } G.computeVertexNormals(); const m = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ color: 0x2c6fb8, roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.7 })); g.add(k, m); return g; }

/** Some of the Christmas lights, laid over the open cartons. Without weight they rise from them */
const OVER = [[-5.46, 0.10, 7.62], [-5.32, 0.445, 7.30], [-4.72, 0.445, 7.30], [-4.45, 0.605, 8.14], [-4.18, 0.605, 8.20], [-3.86, 0.325, 7.50], [-3.10, 0.885, 6.60], [-2.62, 0.885, 6.80], [-2.44, 0.62, 7.04], [-2.36, 0.12, 7.16]].map((q) => at(...q)), BULBS = 21, PIECES = 90;
class Garland {
  constructor(scene) {
    const S = (this.string = new String_(BULBS, 0.40, 0.42, 1.25)), g = (this.line = new THREE.BufferGeometry()), ix = []; this.group = S.group; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PIECES * 12), 3)); for (let i = 0; i < PIECES - 1; i++) for (let j = 0; j < 4; j++) { const p = i * 4 + j, q = i * 4 + ((j + 1) % 4); ix.push(p, q, p + 4, q, q + 4, p + 4); } g.setIndex(ix); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0b140d })); o.frustumCulled = false; o.userData.noWall = true; S.group.add(o); scene.add(S.group); this.hang(0, 0);
    this.far = OVER.map((q, i) => (i ? q.distanceTo(OVER[i - 1]) : 0)); for (let i = 1; i < OVER.length; i++) this.far[i] += this.far[i - 1]; this.hang(0, 0);
  }
  /** Where it is, u from 0 to 1. n: how much of it floats */
  at(u, n, t, o) { const F = this.far; if (!F) return o.copy(OVER[0]); const l = u * F.at(-1); let i = 1; while (i < F.length - 1 && F[i] < l) i++; const d = F[i] - F[i - 1], k = clamp((l - F[i - 1]) / d); o.lerpVectors(OVER[i - 1], OVER[i], k); o.y -= 0.62 * d * k * (1 - k) * (d > 0.5 ? 1 : 0.1) * (1 - n); if (o.y < Y + 0.02) o.y = Y + 0.02; o.y += n * (0.10 + 0.14 * Math.sin(u * 17 + t * 0.35) + 0.16 * Math.sin(u * PI)); o.x += n * 0.10 * Math.sin(u * 13 - t * 0.3); o.z += n * 0.10 * Math.sin(u * 11 + t * 0.27); return o; }
  hang(n, t) { const P = this.line.attributes.position.array, r = 0.0035; for (let i = 0; i < PIECES; i++) { this.at(i / (PIECES - 1), n, t, v); P.set([v.x, v.y + r, v.z, v.x + r, v.y, v.z + r, v.x, v.y - r, v.z, v.x - r, v.y, v.z - r], i * 12); } for (let i = 0; i < BULBS; i++) { this.at((i + 0.5) / BULBS, n, t, v); q1.setFromEuler(E.set((1 - n) * 1.1 * Math.sin(i * 2.3) + n * 2.2 * Math.sin(i * 1.7 + t * 0.2), i, (1 - n) * 1.1 * Math.sin(i * 3.7) + n * 1.6 * Math.sin(i * 2.9 + t * 0.17))); this.string.place(i, w.copy(v), q1); } this.line.attributes.position.needsUpdate = true; }
}

/** Small things that stood about and rise from where they are: what, where, how they are turned, and how high they go */
const BITS = [['mug', at(-1.72, 0.002, 9.62), turn(0, 0.8, 0), 0.85], ['tape', at(-1.50, 0.012, 8.98), turn(0, 0.3, 0), 0.62], ['driver', at(-1.88, 0.016, 9.42), turn(0, 2.2, 0), 0.48]];
const O1 = {}, O2 = {}, C1 = new V();
const DOWN = { L: (s, f, dt, y = 0) => goes(s, 'L', dt, b.set(0.235, 0.86 + y * 0.8, 0.06), [-0.06, -0.96, 0.26], [0.96, 0, 0.2], [0.35, 0.3, 0.25], 4), R: (s, f, dt, y = 0) => goes(s, 'R', dt, b.set(-0.235, 0.86 + y * 0.8, 0.06), [0.06, -0.96, 0.26], [-0.96, 0, 0.2], [0.35, 0.3, 0.25], 4) };
const OFFERS = (s, f, dt, y = 0) => goes(s, 'R', dt, b.set(-0.10, 0.98 + y, 0.36), [0.15, 0.10, 0.98], [-0.45, 0.88, 0.10], [0.55, 0.62, 0.05], 4), POCKET = (s, f, dt, y = 0) => goes(s, 'R', dt, b.set(-0.215, 0.905 + y, 0.02), [0.05, -0.95, 0.15], [-0.95, 0, 0.2], [0.4, 0.4, 0.1], 5);
/** His screwdriver and her list lie on his bench. The cogwheel between his fingers, and in her mouth */
const LAID = atB(0.36, TOP + 0.014, 0.50), PUT = atB(-0.47, TOP + 0.014, 0.58), HOLDS = [new V(PINCH.R.x, PINCH.R.y, PINCH.R.z + 0.040), turn(0, 0, 0)], BITE = [new V(0.004, -0.020, 0.128), turn(0, PI / 2, 0)], GIVE = at(-1.62, 0, 9.72);

export class Song {
  constructor(love) {
    const L = (this.level = love.level); this.love = love; this.game = L.game; [this.him, this.her] = love.cast; this.set = this.run = this.step = this.stage = this.saved = null; this.live = false; this.age = this.gone = this.t = this.rate = this.fuel = this.still = this.paw = this.fall = 0; this.next_ = 0; this.last = -1; this.ear = new V(); this.mid = MID.clone().setY(Y + 1.5);
    this.P = { x: new Array(8).fill(0), v: new Array(8).fill(0), to: new Array(8).fill(0), w: 3, k: 0 }; this.both = { who: 'bench', name: 'Noor and Dario', P: { voice: 165 }, floor: Y, eyes: this.mid, gaze: 0, word: 0, f: { pos: MID } };
  }
  get D() { return this.level.drift; }
  get beat() { return (this.t - 0.35) / BEAT; }
  get has() { return !!this.cog?.mouth; }
  /** Is she at the crank? */
  get turns() { return this.live && this.set === 'song' && !this.over; }
  /** The sixth chapter is over, and nothing is left of it. She is in the middle of this one, or has it behind her */
  get open() { const n = this.love.n; return n > 14 && (n < 17 || !!this.set) && !this.love.five.set && this.game.noted('card'); }
  get may() { const L = this.level, V_ = this.love; return this.open && V_.open_ && !L.farewell.on && !L.parting && !V_.on && !V_.alone && !L.case.some((q) => q.on || q.has); }
  get near() { return this.her.near < 26 || this.him.near < 26; }
  get #unseen() { const { him, her } = this; return her.near > 40 || (her.near > 5 && him.near > 5 && this.love.three.unseen(v.copy(MID).setY(Y + 1).clone(), PARCEL, LAMP, at(-4.7, 0.5, 7.7), v.copy(BENCH).setY(Y + 1).clone(), v.copy(RACK).setY(Y + 1).clone())); }
  /** The level has just begun. Whoever loads the game here does not have to wait for long */
  start() { this.early = 0.6; this.age = 60; this.gone = 60; }

  // ---- when
  #builds() {
    if (this.stand) return; const L = this.level, S = L.scene, P = L.picture, g = (this.stand = new THREE.Group()), piece = (n) => { const m = P.piece(n, 'hold'); m.matrixAutoUpdate = true; return m; }, c = piece('carton'); c.position.set(0, 0.101, 0); g.add(c, tapes()); g.position.copy(PARCEL).setY(Y); g.rotation.y = LOOK; S.add(g);
    this.lamp = lantern(); this.lamp.position.copy(LAMP).setY(Y); this.lamp.rotation.y = 0.5; S.add(this.lamp); this.halo = glare(S); const q = this.halo.material.uniforms; q.uAt.value.set(LAMP.x, Y + 0.12, LAMP.z, 1); q.uSize.value = 0.62; q.uTint.value.setRGB(1, 0.66, 0.32); q.uHow.value.set(0.55, 0.05, 0.10, 0.12);
    this.bits = BITS.map(([n, p, r, up], i) => { const m = piece(n); m.userData.at = p; m.userData.turn = r; m.userData.up = up; m.userData.ph = i * 2.1; m.position.copy(p); m.quaternion.copy(r); S.add(m); return m; }); this.cog = new Prop(L, present(P)); this.cog.m.visible = false; S.add(this.cog.m);
    const box = (o) => { const k = L.physics.addBox({ tag: 'nocam', bottom: Y, ...o }); k.on = false; return k; }; this.walls = [box({ x: PARCEL.x, z: PARCEL.z, hx: 0.14, hz: 0.11, yaw: LOOK, top: Y + HIGH_ }), box({ x: LAMP.x, z: LAMP.z, hx: 0.08, hz: 0.08, top: Y + 0.24 })];
    for (const m of [g, this.lamp, ...this.bits, this.cog.m]) this.game.renderer.compileAsync?.(m, this.game.camera, S)?.catch(() => {}); this.#shows(false);
  }
  #shows(on) { if (!this.stand) return; for (const m of [this.stand, this.lamp, this.halo, ...this.bits]) m.visible = on; for (const k of this.walls) k.on = on; if (on) { for (const o of this.level.loose.list) if (!o.held && o.h[0] > 0.1 && Math.hypot(o.pos.x - PARCEL.x, o.pos.z - PARCEL.z) < 1.3) { o.held = true; o.mesh.visible = false; o.pos.y -= 40; (this.took ||= []).push(o); } } else if (this.took) { for (const o of this.took) { o.held = false; o.mesh.visible = true; o.pos.y += 40; } this.took = null; } /* one of the parcels that lie about there is the table now */ if (on && !this.garland && this.game.noted('co_lights')) this.garland = new Garland(this.level.scene); if (this.garland) this.garland.group.visible = on; }
  /** The lamp on the floor, and evening in the hold */
  #light(on) { const L = this.level; if (on === !!this.lit) return; this.lit = on; L.lamp = on ? new V(LAMP.x, Y + 0.14, LAMP.z) : null; if (L.mood) { if (on) L.mood.hold = 3; else delete L.mood.hold; } }
  #tools(off) { const f = this.him.f, h = f.held.R, T = this.tool; if (off && h && !T) { this.tool = { mesh: h.mesh, at: h.at, turn: h.turn }; f.drop('R'); this.level.scene.add(h.mesh); h.mesh.position.copy(LAID); h.mesh.rotation.set(0, BENCH.yaw + 1.9, 0); } else if (!off && T) { this.tool = null; if (!h) f.hold('R', T.mesh, T.at, T.turn); } }
  #lists(off) { const { her } = this, B = her.board; her.unlist = off; if (!B) return; if (off) { this.level.scene.attach(B); B.position.copy(PUT); B.rotation.set(PI / 2, BENCH.yaw + PI / 2 - 0.12, 0, 'YXZ'); } else if (B.parent !== her.f.group) her.f.group.add(B); }
  #place(s, p, yaw, how) { const A = this.love.casts(s, { base: false, home: false, to: null, back: false, low: false, twist: 0, bow: 0, glad: 0, tilt: 0, lift: 0, doze: 0, side: false, eye: null, yaw, ...DOWN, ...how }); s.f.pos.set(p.x, Y, p.z); s.f.yaw = yaw; s.f.done = false; s.spin = s.turns = 0; s.wall.on = true; this.level.physics.move(s.wall, p.x, p.z); return A; }
  /** Both of them between the crates, and everything else in its place. Only while nobody looks */
  #sets() {
    const { him, her, love } = this, T = love.three; this.#builds(); this.#shows(true); this.#tools(true); this.#lists(true); this.run = this.step = null; T.box.to(lies(STANDS, turn(0, LOOK, 0)), 0); T.whole(); T.fit = true; this.next_ = 0; this.last = -1; this.t = this.rate = this.fuel = 0; this.set = love.n > 15 ? 'gift' : 'stage'; this.#stands();
  }
  /** How they wait: face to face, or he with the cogwheel, close to where the cat sits down */
  #stands() { const { him, her } = this, gift = this.set === 'gift'; this.#place(her, SHE, FACE, { eye: HIM, glad: 0.2 }); this.#place(him, gift ? GIVE : HE, gift ? Math.atan2(PAW.x - GIVE.x, PAW.z - GIVE.z) : FACE + PI, { eye: gift ? CAT : HER, glad: 0.2 }); if (gift) { him.does.low = true; him.knee = 1; him.does.R = OFFERS; this.cog.to(inHand(him, 'R', ...HOLDS), 0); } }
  /** Nothing of it is left: both at their work */
  #ends() {
    const { him, her, love } = this, T = love.three; this.#goes(true); this.run = this.step = this.set = this.stage = null; love.holds = false; for (const s of [him, her]) { this.#grounds(s); if (s.role === acts) { s.role = s.before || null; s.before = s.does = null; } const f = s.f, h = s.home; if (!s.away && s.deck === 'hold') { f.pos.copy(h.pos).setY(Y); f.yaw = h.yaw; this.level.physics.move(s.wall, h.pos.x, h.pos.z); } f.bow = f.twist = f.glad = f.tilt = f.doze = f.nod = 0; f.sit = f.back = null; s.low = false; s.knee = s.spin = 0; s.feet(false); s.FL = s.FR = null; s.let('L'); s.let('R'); f.done = false; s.wall.on = !s.away; }
    this.#lists(false); this.#tools(false); this.#shows(false); this.#light(false); if (this.cog && !this.cog.mouth) this.cog.m.visible = false; if (!T.run) { T.fit = false; T.box.m.visible = T.cog.m.visible = false; } this.age = 0;
  }
  update(dt) {
    const { level: L, love, him, her, D, game: G } = this, play = G.state === 'play', n = love.n; this.early -= dt; if (n < 15) return; L.wings = this.turns || (this.live && love.on && this.set === 'song') ? WINGS : null; if (!this.set) { this.#backs(); return this.#waits(dt, play); }
    if ((L.farewell.on || L.parting || him.away || her.away) && !love.on) return this.#ends(); const near = this.near, on = (love.on && this.live) || (near && !!this.run && this.set !== 'after');
    if ((on || (near && this.set !== 'after')) && D.phase === 'way') D.t = Math.min(D.t, D.wait - 45); if (on) { G.audio.hark(0); L.crew.quiet = Math.max(L.crew.quiet, 3); } else if (near) L.crew.quiet = Math.max(L.crew.quiet, 0.5);
    for (const s of [him, her]) { s.owes = 0; if (s.role === acts) { const p = love.cat.pos, d = Math.hypot(p.x - s.f.pos.x, p.z - s.f.pos.z); if (s.does.to && d < 1.0) s.wall.on = false; else if (d > s.wall.r + 0.22) s.wall.on = true; } }
    if (this.hold && D.phase === 'drift' && D.left < 12) D.t -= 12 - D.left; /* the engines wait for the end of the song */ this.mid.copy(HIM).add(HER).multiplyScalar(0.5); this.#light(L.picture.from === 'hold'); this.#dances(dt, play); if (this.run && play && (!this.step || this.step(dt))) { const r = this.run, k = r.next(); if (this.run === r) { if (k.done) this.run = this.step = null; else this.step = k.value; } }
    this.#calls(dt); if (this.set === 'stage' && !this.run && !love.on) { const u = L.time % 11, C = her.near < 5 && u > 8; him.does.eye = C ? CAT : HER; her.does.eye = C && u > 8.4 ? CAT : u > 5 && u < 6.2 ? LAMP : HIM; } if (this.set === 'after' && !this.run && !love.on && this.#unseen) this.#ends();
  }
  /** After the last chapter the two of them are back at work for a while, and the page of the log leaves room for something else */
  #backs() { const { love, level: L, him, her, game: G } = this, F = love.five; if (this.early_ || love.n !== 15 || love.on || him.role === acts || her.role === acts || (F.set && !F.calm)) return; this.early_ = true; if (this.early > 0 || G.settings.quest !== 'ship:love') return; this.backed = true; L.log.follow(L.log.active.find((q) => q.id !== 'ship:love' && !q.quiet)?.id); }
  /** Then they are ready, as soon as nobody looks */
  #waits(dt, play) {
    const { love, level: L, him, her, D, game: G } = this; if (!this.may || him.role === acts || her.role === acts || him.word > 0 || her.word > 0 || D.phase !== 'way') return; if (love.n > 16) return;
    if (play) { this.age += dt; if (L.picture.from !== 'hold') this.gone += dt; } if (this.early > 0 || love.n > 15 || (this.age > 75 && this.gone > 40) || this.age > 240) if (this.early > 0 || this.#unseen) this.#sets();
  }
  /** As soon as everybody is quiet he calls for the cat */
  #calls(dt) {
    const { level: L, love, him, D } = this, C = L.crew, G = this.game; if (this.called || this.set !== 'stage' || !C.free || love.cat.host || L.asking || L.dinner.has || D.phase !== 'way' || !L.arrival.over) { this.calm = 0; return; } if ((this.calm = (this.calm || 0) + dt) < 2.5) return; this.called = true; const here = him.near < 14; let t;
    if (here) { t = him.say(SAY.here); him.does.eye = CAT; } else { L.sound.speaker(); t = Math.max(1.6, G.audio.murmur(SAY.call, him.P.voice, true)); G.hud.say(love.five.radio.name, SAY.call, t + 2.6, { portrait: C.faces.bench }); } C.quiet = t + 6; L.log.moved('ship:love'); if (this.backed || !L.log.followed) L.log.follow('ship:love');
  }

  // ---- what she can do
  target(p) {
    const { level: L, love, him, D } = this; if (p.host || love.rest > 0 || !this.set || this.run || this.set === 'after' || !this.may || D.phase !== 'way' || L.dinner.has || Math.abs(p.pos.y - Y) > 0.6) return null; const how = { seat: PAW, by: BY, watch: WATCH, shot: VIEW.asks }, to = (q, y, label, range, act) => { const d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); return d < range ? { pos: v.copy(q).setY(Y + y).clone(), label, range: range + 0.2, weight: -2.7, act } : null; };
    if (this.set === 'gift') return to(him.f.pos, 0.6, 'Take the cogwheel', 2.6, () => this.#begins(p, this.#gives(p), { ...how, shot: VIEW.gift })); return to(MID, 0.7, `Sit down with ${love.noor} and ${love.dario}`, 3.0, () => this.#begins(p, this.#asks(p), how));
  }
  #begins(p, tale, how) { this.live = true; this.love.exit = 'Get up'; this.level.log.follow('ship:love'); this.love.begin(p, this.him, tale, how); }
  #looks(k, at) { const { love } = this, V_ = VIEW[k]; if (!love.on) return; love.look(V_); if (at) love.shot.look.copy(at); love.view.fov = V_.fov || 40; this.follow = V_.follow || null; this.view = k; if (V_.high) this.high = V_.high; }
  /** One of them says something, and it passes by itself: the cat has her paw full */
  *#says(s, text, cue) { cue?.(); if (!this.near) return yield wait(0.3); const t = Math.max(s.say(text) + 0.35, 0.7 + text.length * 0.05); yield wait(t); }
  /** Lines one after the other. If she does not sit there, or leaves in the middle, they say the rest all the same */
  *#tells(list, last) { let i = 0; const l = list.map(([who, text, cue], j) => [who, text, () => { i = j + 1; cue?.(); }]); if (this.love.on) { yield this.love.tells(l, last); if (this.love.on) return; } for (; i < l.length; i++) { const [who, text, cue] = l[i]; cue(); yield wait(this.near ? (who === 'noor' ? this.her : this.him).say(text) + 0.6 : 0.3); } }

  // ---- 7. Somebody has to turn the crank
  *#asks(p) {
    const { him, her, love } = this, A = him.does, B = her.does; this.stage = 'asks'; love.toward = LOOK; yield* love.walk(p); A.eye = B.eye = CAT; let go = false; const both = () => { A.eye = HER; B.eye = HIM; };
    const quiz = { ask: this.sung ? SAY.again : SAY.ask, answers: [{ label: 'Turn the crank', then: () => { go = true; both(); return this.sung ? undefined : [SAY.go]; } }, { label: 'Not now', then: () => [SAY.no] }] };
    if (!this.told) { yield love.tells([['dario', SAY.hands, () => { A.glad = 0.3; }], ['noor', SAY.renzo, () => { A.eye = HER; B.glad = 0.4; }], ['dario', SAY.fast, () => { A.eye = CAT; }]]); this.told = true; } love.speaks('dario'); A.eye = CAT; yield love.say([quiz]); if (!go) { A.eye = HER; B.eye = HIM; love.idle = true; return yield wait(0.2); }
    // From here on only the space bar takes her away. What they say passes by itself, because the button turns the crank
    this.sung = true; love.picks = true; const o = love.soul; o.talks = false; o.word = 0; love.soul = this.both; love.eyes = this.mid; both(); this.set = this.stage = 'song'; love.holds = true; this.still = 0; this.taps = 0; this.run = this.#plays(); this.step = null; this.#looks('floor'); yield (dt, input) => this.#cranks(dt, input); this.fuel = 0; yield () => this.set === 'gift' && !this.run; love.speaks('dario'); yield* this.#gives(p);
  }
  /** One click after the other, or the button held down. True when the song is over */
  #cranks(dt, input) {
    const G = this.game; if (this.over) return true; if (G.state !== 'play') return false; if (input.hit('act')) { this.fuel = Math.min(FULL, this.fuel + TURN); this.taps++; this.long = 0; } if (input.is('act')) { if ((this.long += dt) > 0.4) this.fuel = Math.max(this.fuel, 1.4); } else this.long = 0; if (this.taps < 4 || this.fuel < 1.0) G.hud.prompt('Turn the crank'); return false;
  }
  /** The song, and how fast it goes. Without anybody at the crank it gets slower and slower */
  #dances(dt, play) {
    const { P, him, her, love } = this, T = love.three; this.dt = dt; this.fuel = Math.max(0, this.fuel - dt); if (!play) return; const go = this.set === 'song' && love.on && !this.over ? clamp(this.fuel / 1.5) ** 0.6 : 0; this.rate = damp(this.rate, go, go > this.rate ? 5 : 3, dt); if (this.rate < 0.004) this.rate = 0;
    T.spin += dt * 3.8 * this.rate; if (this.set === 'song' && this.rate) { this.t += dt * this.rate; for (;;) { const k = this.next_, N = NOTES[k % NOTES.length], t = N[0] + (k >= NOTES.length ? 48 * BEAT : 0); if (k >= NOTES.length * 2 || t > this.t) break; this.next_++; if (this.near) chime(this.game.audio, T.box.m.position, N[1], 2.4, N[2]); } if (this.t > LONG + 0.6) this.over = true; }
    // They stand still, and look over at her
    if (this.stage === 'song' || this.stage === 'air') { const was = this.still; this.still = this.rate < 0.05 && !this.over ? this.still + dt : 0; if (this.still > 1.2 && was <= 1.2) { him.does.eye = her.does.eye = CAT; this.looks = true; } else if (this.looks && !this.still) { this.looks = false; him.does.eye = HER; her.does.eye = HIM; } if (this.still > 5 && was <= 5 && love.on && !this.waited && !(him.word > 0) && !(her.word > 0) && !this.saved) { this.waited = true; const t = her.say(SAY.wait); this.level.later(t + 0.5, () => { if (this.still > 0 && love.on) him.say(SAY.me); }); } }
    if (!P.on) return; const S = this.stage; if (S === 'song' || S === 'air') this.#leads(dt); if (S === 'kiss') this.#touches(dt); springs(P, dt); if (this.follow === 'pair' && love.on) love.shot.look.set(P.x[0], P.x[1] + this.high, P.x[2]);
  }
  /** Where the two of them are at a beat: in a small circle, a little turn with every beat, up and down in threes. On the floor */
  #pose(n, o) { const u = Math.max(0, n), w = (u / 24) * 2 * PI; o.x = MID.x + 0.18 * Math.sin(w); o.z = MID.z + 0.18 * (1 - Math.cos(w)); o.turn = this.from + WHEEL * u; o.y = Y + this.him.f.S.hip - 0.028 + 0.014 * Math.sin((u / 3) * 2 * PI - 1.2) * smooth(0, 3, u); return o; }
  #leads(dt) {
    const { P, him, her, love } = this, T = P.to, n = Math.max(0, this.beat), up = her.f.S.hip - him.f.S.hip; if (this.stage === 'song') {
      const o = this.#pose(n + 0.55, O1); T[0] = o.x; T[1] = o.y; T[2] = o.z; T[3] = o.turn; T[4] = 0; T[5] = 0.44; T[6] = up; T[7] = 0.07; const k = Math.floor(n); if (k > this.last) { this.last = k; const q = this.#pose(k + 1.2, O2), e = k % 2; for (const [s, i, yaw] of [[her, -1, q.turn], [him, 1, q.turn + PI]]) { const j = i > 0 ? e : 1 - e, x = j ? -0.085 : 0.085; s.does.soles[j].set(q.x + Math.sin(q.turn) * 0.22 * i + Math.cos(yaw) * x + (i < 0 ? Math.cos(q.turn) * 0.07 : 0), Y + 0.10, q.z + Math.cos(q.turn) * 0.22 * i - Math.sin(yaw) * x - (i < 0 ? Math.sin(q.turn) * 0.07 : 0)); } }
    } else {
      // In the air: slowly round, so that they come to the end of the song side by side with the view
      const left_ = Math.max(1, ALL - n); if (n > 58 && this.goal == null) { const t = P.x[3] + DRIFTS * (ALL - n) * 0.75; this.goal = FACE + Math.ceil((t - FACE) / PI) * PI; } const speed = this.goal != null ? (this.goal - this.wheel) / left_ : DRIFTS; this.wheel += speed * this.rate * (dt / BEAT); const w = this.level.time; T[0] = MID.x - 0.02 + 0.10 * Math.sin(w * 0.21); T[2] = MID.z + 0.08 * Math.sin(w * 0.17 + 1); T[1] = Y + him.f.S.hip + FLOAT + 0.05 * Math.sin(w * 0.43); T[3] = this.wheel; T[4] = 0.10 * Math.sin(w * 0.33) * smooth(ALL, CLOSER, n); T[5] = n > CLOSER ? 0.33 : 0.37; T[6] = up + 0.05; T[7] = 0.05;
    }
  }
  /** From the floor into one body: from now on it is one movement */
  #joins() {
    const { him, her, love, P } = this; for (const s of [him, her]) { love.casts(s, {}); s.air ||= new Air(s); s.role = flies; s.air.start(); s.loose = 0; s.stood = 1; s.at_ = null; const f = s.f, foot = (x) => f.world(new V(x, 0.10, -0.02)).clone(); s.at_ = [foot(0.085), foot(-0.085)]; s.does = { soles: s.at_.map((q) => q.clone()), eye: s === him ? HER : HIM, still: true, glad: 0.15, pair: () => pairs(P, s, her, this.dt) }; }
    const X = P.x; X[0] = (him.f.pos.x + her.f.pos.x) / 2; X[1] = Y + him.f.S.hip; X[2] = (him.f.pos.z + her.f.pos.z) / 2; X[3] = her.f.yaw; X[4] = X[7] = 0; X[5] = Math.hypot(him.f.pos.x - her.f.pos.x, him.f.pos.z - her.f.pos.z); X[6] = her.f.S.hip - him.f.S.hip; P.v.fill(0); P.to = [...X]; P.k = 0; P.w = 3.2; P.ws = null; P.on = true; this.from = her.f.yaw - WHEEL * Math.max(0, this.beat); this.goal = null; this.last = Math.max(-1, Math.floor(this.beat));
  }
  /** Where their two hands are that lie in each other: out to the side, at the height of her shoulder */
  #palms = () => { const [x, y, z, turn_] = this.P.x, w = turn_ + PI; return C1.set(x + Math.cos(w) * 0.46, y + 0.43, z - Math.sin(w) * 0.46); };
  #hands() {
    const { him, her, P } = this, A = him.does, B = her.does, z = (o) => left(P.x[3] + PI, 0.42, o).setY(0.90).normalize(); A.R = holds('R', her); B.L = shoulder(him); A.L = flat('L', this.#palms, z, (o) => dir(P.x[3] + PI, 1, o).setY(0.12).normalize(), [0.28, 0.32, 0.15]); B.R = flat('R', this.#palms, (o) => left(P.x[3] + PI, 0.30, o).setY(0.95).normalize(), (o) => dir(P.x[3], 1, o).setY(-0.12).normalize(), [0.30, 0.34, 0.20]);
  }
  /** The whole dance, from the first step to the floor again. It waits for the song wherever something belongs to a bar */
  *#plays() {
    const { him, her, love, D, P } = this; this.over = false; this.waited = false; this.#joins(); this.#hands(); const A = him.does, B = her.does, at_ = (n) => () => this.beat >= n; if (this.beat < 8) { yield at_(8); yield* this.#says(her, SAY.practice, () => { B.glad = 0.5; }); yield* this.#says(him, SAY.mop, () => { A.glad = 0.5; }); yield wait(1.2); A.glad = B.glad = 0.2; }
    // The two notes. She has asked for them
    yield at_(RING); this.stage = 'song'; D.ring(); yield wait(1.6); B.eye = at(-2.0, 2.9, 7.6); A.eye = at(-2.4, 2.9, 9.6); yield wait(0.9); A.eye = HER; yield* this.#says(him, SAY.you, () => { A.glad = 0.35; }); B.eye = HIM; yield* this.#says(her, SAY.owed, () => { B.glad = 0.6; }); yield () => D.phase === 'drift'; yield* this.#lifts(); if (love.on) this.#looks('air'); yield wait(1.3); yield* this.#says(him, SAY.long); const three = this.#comes(); yield* this.#says(her, SAY.until, () => { B.glad = 0.35; }); B.glad = A.glad = 0.15; if (three) yield* this.#guests(); yield at_(CLOSER); this.stage = 'air'; if (love.on) this.#looks('close'); A.eye = HERS; yield wait(1.4); A.eye = HER; yield () => this.over; yield* this.#kisses();
  }
  /** The floor lets go of them */
  *#lifts() { const { him, her, P } = this; this.stage = 'air'; this.hold = true; this.wheel = P.x[3]; P.ws = [0.9, 0.8, 0.9, 1.4, 0.8, 1.2, 1.0, 1.0]; for (const s of [him, her]) { s.does.soles = null; s.does.trail = 0.05; s.does.still = false; } yield wait(0.3); }

  // ---- three in the hatch
  #comes() {
    const C = this.level.crew; if (this.seen || !this.near || !this.love.on || !['juno', 'renzo', 'chess'].every((k) => C[k] && !C[k].away && C[k].deck === 'commons' && !C[k].peek)) return false; this.saved = {}; for (const k of ['juno', 'renzo', 'chess']) { const s = C[k], K = DOOR[k], f = s.f; this.saved[k] = { home: s.home, role: s.role, book: s.book?.visible }; if (k === 'renzo' && f.held.R) f.drop('R'); f.sit = f.back = null; s.feet(false); s.FL = s.FR = null; s.low = 0; s.put(K.at.x, K.at.z, PI, 'hold', peeks); f.play('rest', true); s.peek = { ...K, yaw: Math.atan2(MID.x - K.at.x, MID.z - K.at.z) * 0.75, k: 1, go: false, eye: this.mid }; s.gaze = s.owes = 0; if (s.book) s.book.visible = false; } C.chess.called = 'Ines'; return (this.seen = true);
  }
  /** They have seen enough, and are at their places again */
  #goes(now) { const C = this.level.crew, H = this.saved; if (!H) return; if (!now) { for (const k in H) if (C[k].peek) C[k].peek.go = true; return; } this.saved = null; for (const k in H) { const s = C[k], h = H[k].home, f = s.f; s.peek = null; f.sit = s.P.sit ?? null; f.back = null; s.feet(false); s.FL = s.FR = null; s.let('L'); s.let('R'); s.put(h.pos.x, h.pos.z, h.yaw, 'commons', H[k].role || null); s.home = h; f.play(s.P.do, true); s.wall.on = true; s.word = 0; f.glad = 0.15; f.look = null; if (s.book) s.book.visible = H[k].book; } C.chess.called = null; }
  *#guests() {
    const C = this.level.crew, { juno: J, renzo: R, chess: I } = C, { him, her, love } = this, A = him.does, B = her.does, on = () => this.love.on; if (on()) this.#looks('hatch'); yield () => !(J.peek?.k > 0.02); yield wait(0.9); yield* this.#says(J, SAY.finally, () => { J.f.glad = 0.7; }); yield wait(0.2); R.peek && (R.peek.eye = J.eyes.clone()); yield* this.#says(R, SAY.bet); I.peek && (I.peek.eye = R.eyes.clone()); yield* this.#says(I, SAY.won); R.peek && (R.peek.eye = I.eyes.clone()); yield* this.#says(R, SAY.nobody); yield wait(0.3); for (const s of [R, I]) if (s.peek) s.peek.eye = this.mid; if (on()) this.#looks('air'); yield wait(1.1);
    B.eye = J.eyes.clone(); B.glad = 0.4; yield* this.#says(R, SAY.soup); yield* this.#says(J, SAY.yet); yield* this.#says(I, SAY.why); B.eye = HIM; A.glad = 0.35; B.glad = 0.2; this.#goes(); yield wait(2.4); this.#goes(true); A.glad = 0.15;
  }

  // ---- the end of the song
  /** Mouth to mouth, as in twenty.js: how near they are, how high she is, and a little to the side */
  #touches(dt) {
    const { him, her, P } = this, X = P.x, T = P.to, m = him.f.world(him.f.mouth(a)), w_ = her.f.world(her.f.mouth(b)), n = dir(X[3], 1, d1), l = left(X[3], 1, d2), z = c.subVectors(m, w_).dot(n), x = c.dot(l), y = c.y, k = smooth(0, 1, (this.nears = Math.min(1, (this.nears || 0) + dt / 1.6))), want = 0.20 + (0.018 - 0.20) * k; T[5] = clamp(X[5] + (want - z), 0.20, 0.55); T[6] = clamp(X[6] + y, 0, 0.16); T[7] = clamp(X[7] + x, -0.07, 0.07); this.gap = [z, x, y];
  }
  *#kisses() {
    const { him, her, love, D, P } = this, A = him.does, B = her.does, past = (o, q, r) => o.copy(r).sub(q).multiplyScalar(6).add(q); this.stage = 'end'; A.L = holds('L', her); A.R = cheek(her); B.R = chest('R', him); A.eye = HER; B.eye = HIM; A.glad = B.glad = 0.1; if (love.on) this.#looks('kiss'); yield wait(1.7); A.eye = HERS; B.eye = HIS; yield wait(0.7);
    // The kiss. Meanwhile the engines come back on, and neither of them notices
    this.nears = 0; this.hold = false; this.stage = 'kiss'; P.ws = [1.2, 0.7, 1.2, 1.4, 1.2, 3.4, 3.4, 3.4]; const e1 = past(new V(), HIS, HERS), e2 = past(new V(), HERS, HIS); A.eye = e1; B.eye = e2; Object.assign(A, { tilt: 0.24, bow: 0.10, doze: 0.6 }); Object.assign(B, { tilt: 0.24, bow: 0.02, doze: 0.6 }); if (D.phase === 'drift') D.t += D.left - 6.6; yield wait(1.0); A.doze = B.doze = 1; yield wait(1.4); P.to[1] = Y + him.f.S.hip + 0.13; yield () => D.phase !== 'drift'; P.to[1] = Y + him.f.S.hip + 0.02; yield wait(0.8); this.#soles(); P.to[1] = Y + him.f.S.hip - 0.004; P.ws[1] = 1.7; yield () => D.phase === 'way'; yield wait(1.0);
    this.stage = 'end'; P.to[5] = 0.42; P.to[6] = her.f.S.hip - him.f.S.hip; P.to[7] = 0.03; P.ws = [1.6, 2, 1.6, 1.6, 1.6, 1.8, 1.8, 1.8]; Object.assign(A, { tilt: 0.06, bow: 0.06, doze: 0.35, eye: HER }); Object.assign(B, { tilt: 0.06, bow: 0, doze: 0.35, eye: HIM }); yield wait(0.35); A.doze = B.doze = 0; A.glad = B.glad = 0.35; yield wait(1.5);
    // Then they see where they are
    B.eye = v.copy(MID).setY(Y).clone(); B.bow = 0.10; if (love.on) this.#looks('floor2'); yield wait(1.1); yield* this.#tells([['noor', SAY.when, () => { B.eye = HIM; B.bow = 0; }], ['dario', SAY.idea, () => { A.glad = 0.6; }]]); if (love.on) love.soul = this.both; yield wait(0.7); this.#lands(); love.mark(16); this.set = 'gift'; this.stage = null; love.holds = false; if (love.on) watchers(this.level, WATCH, BY[1], () => love.on && this.live); yield* this.#kneels();
  }
  /** On their own feet again */
  #grounds(s) { if (s.role !== flies) return; s.floor = s.f.pos.y = Y; s.f.free = 0; s.f.doze = 0; s.f.tip.identity(); s.wall.t0 = s.wall.t1 = Y + s.f.S.tall - 0.05; s.at_ = null; s.stood = s.loose = 0; s.feet(false); s.FL = s.FR = null; s.role = acts; s.does = { base: false, yaw: s.f.yaw, ...DOWN }; }
  #lands() { this.P.on = false; this.follow = null; for (const s of [this.him, this.her]) this.#grounds(s); this.him.does.eye = HER; this.her.does.eye = HIM; }

  // ---- one part left over
  /** He goes over to where the cat sits, takes it out of his pocket, and holds it out to her */
  *#kneels() {
    const { him, her, love } = this, A = him.does, B = her.does, yaw = Math.atan2(PAW.x - GIVE.x, PAW.z - GIVE.z); if (love.on) this.#looks('gift'); Object.assign(A, { eye: CAT, glad: 0.3, pace: 0.8, to: GIVE.clone(), yaw, bow: 0, twist: 0 }); yield wait(0.5); B.eye = CAT; B.yaw = Math.atan2(PAW.x - her.f.pos.x, PAW.z - her.f.pos.z); yield () => !A.to && !(Math.abs(him.spin) > 0.05); A.R = POCKET; yield wait(0.8); this.cog.to(inHand(him, 'R', ...HOLDS), 0); A.low = true; A.R = OFFERS; A.L = DOWN.L; yield () => him.knee > 0.9;
  }
  *#gives(p) {
    const { him, her, love } = this; this.stage = 'gives'; love.picks = false; love.toward = LOOK; love.eyes = love.base = love.posed = null; if (Math.hypot(p.pos.x - PAW.x, p.pos.z - PAW.z) > 0.1) yield* love.walk(p); love.speaks('dario'); yield () => !this.run; const A = him.does, B = her.does; A.eye = B.eye = CAT; love.toward = null; love.lipsOf = p; yield wait(0.3);
    yield love.tells([['dario', SAY.part, () => { A.eye = this.cog.m.position; }], ['dario', SAY.yours, () => { this.#looks('mouth'); A.eye = CAT; A.R = reaches('R', love.lips, { off: 0.175, r: 3 }); }]]); let t = 0; yield (dt) => (t += dt) > 0.35 && (him.toR.off < 0.05 || t > 1.6); this.cog.bite(...BITE, 0.25); this.level.sound.tap(); yield wait(0.6); this.#given(); A.R = DOWN.R; A.glad = 0.5; yield wait(0.7); love.lipsOf = null; yield love.tells([['noor', SAY.thanks, () => { this.#looks('thanks'); B.glad = 0.5; A.eye = HER; }]], 'Done'); A.glad = 0.3; yield wait(0.4);
  }
  /** It is hers. That was the last chapter */
  #given() { this.game.keep('cog'); this.love.mark(17); this.level.log.ended('ship:love'); this.set = 'after'; }
  /** Back to work: first over to his bench together, where her list lies */
  *#homes() {
    const { him, her, love, level: L } = this, A = him.does, B = her.does; for (const S of [A, B]) Object.assign(S, { ...DOWN, low: false, bow: 0, tilt: 0, twist: 0, glad: 0.3 }); A.eye = HER; B.eye = HIM; yield wait(1.4); B.eye = null; B.pace = 0.84; B.to = atB(-0.56, 0, -0.06); B.yaw = BENCH.yaw; yield () => !(him.knee > 0.05); A.eye = null; yield wait(0.4); love.works(him, () => this.#tools(false)); yield () => !B.to && !(Math.abs(her.spin) > 0.05); B.eye = PUT; B.R = reaches('R', PUT, { off: 0.05, r: 4 }); yield wait(0.9); this.#lists(false); L.sound.tap(); B.R = null; B.eye = HIM; B.glad = 0.4; yield wait(1.6); B.eye = null; for (const q of [new V(-2.2, Y, 9.85), atR(-0.4, 0, -0.9)]) { B.to = q; yield () => !B.to || Math.hypot(q.x - her.f.pos.x, q.z - her.f.pos.z) < 0.45; } love.works(her); yield () => her.role !== acts && him.role !== acts;
  }

  // ---- she gets up in the middle of it
  left(p) {
    const { him, her, love } = this, S = this.stage, M = p.model; this.live = false; love.holds = false; love.lipsOf = null; love.view.fov = 40; this.follow = null; this.fuel = 0; if (this.paw) { this.paw = 0; M.press = M.palm = null; M.cross = 0; } M.paddle = 0; for (const s of [him, her]) { s.talks = false; s.word = 0; }
    if (this.cog?.mouth) { if (love.n < 17) this.#given(); this.cog.to(null, 0); this.cog.m.visible = false; } if (this.set === 'after') { this.stage = null; this.run = this.#homes(); this.step = null; return; }
    if (this.set === 'song' && S !== 'end' && S !== 'kiss') { this.run = this.#halts(); this.step = null; } else if (this.set === 'song') this.step = null; else if (this.set === 'gift') { this.stage = null; if (!this.run) Object.assign(him.does, { low: true, R: OFFERS, L: DOWN.L, eye: CAT }); } else this.stage = null;
  }
  /** Nobody is at the crank any more. They come down when the engines are back on, and wait. Next time it goes on a few bars before the engines stop, or where it was */
  *#halts() {
    const { him, her, D, P } = this, A = him.does, B = her.does, air = this.stage === 'air'; this.hold = false; this.#goes(); A.eye = HER; B.eye = HIM; if (air) { if (D.phase === 'drift' && D.left > 7) D.t += D.left - 7; this.stage = 'halts'; yield () => D.phase !== 'drift'; P.to[1] = Y + him.f.S.hip + 0.02; P.ws[1] = 1.5; yield wait(0.9); this.#soles(); P.to[1] = Y + him.f.S.hip - 0.004; yield () => D.phase === 'way'; } this.stage = 'halts'; yield wait(1.2); this.#goes(true); this.#lands(); this.set = 'stage'; this.stage = null;
    if (this.beat > RING - 4) { this.t = 0.35 + (RING - 6) * BEAT; const i = NOTES.findIndex((k) => k[0] > this.t); this.next_ = i; } const way = Math.cos(her.f.yaw - FACE) < 0 ? FACE + PI : FACE; /* nobody has to walk round the other one */ him.does.to = MID.clone().add(dir(way, 0.30)); him.does.yaw = way + PI; her.does.to = MID.clone().add(dir(way, -0.30)); her.does.yaw = way; yield () => !him.does.to && !her.does.to;
  }
  /** Their feet under them, for when the floor is there again */
  #soles() { const { him, her, P } = this, X = P.x; for (const [s, i, yaw] of [[him, 1, X[3] + PI], [her, -1, X[3]]]) { s.does.soles = [0.085, -0.085].map((x) => new V(X[0] + Math.sin(X[3]) * (X[5] / 2) * i + Math.cos(yaw) * x, Y + 0.10, X[2] + Math.cos(X[3]) * (X[5] / 2) * i - Math.sin(yaw) * x)); s.does.still = true; s.at_ = null; } }
  hops() {}

  /** Her paw at the crank, and how she floats behind it. With every picture, after the scene has moved her */
  paws(dt, p) {
    if (!this.live || this.set !== 'song') { if (this.paw) { this.paw = 0; p.model.press = p.model.palm = null; p.model.cross = 0; } return; } const { love, D } = this, M = p.model, k = this.love.three.spin, air = D.phase === 'drift';
    if (air) { love.posed = 'float'; M.paddle = 0; this.fall = 0; love.base = damp(love.base ?? Y, Y + AFLOAT + 0.012 * Math.sin(this.level.time * 0.8), 1.6, dt); } else { this.fall += dt; const y = love.base ?? Y; love.base = Math.max(Y, y - Math.min(1.2, 0.1 + this.fall * 0.7) * dt); love.posed = love.base > Y + 0.01 ? 'float' : null; }
    this.paw = damp(this.paw, !this.over && this.taps && (this.fuel > 0 || this.still < 6 || air) ? 1 : 0, 7, dt); if (this.paw < 0.01) return; M.swatSide = 1; M.swat = 1 - Math.asin(clamp(this.paw)) / (PI * 1.25) + dt * 3.6; M.press = (HIGH_ + 0.0245 - Math.sin(k) * 0.0215 - (p.pos.y - Y)) / CAT_SCALE + PAWS[0]; M.palm = (0.33 + Math.cos(k) * 0.0215) / CAT_SCALE + PAWS[1]; M.cross = PAWS[2];
  }
  /** What stands there, and what floats, moves with everything else */
  after(dt) {
    this.cog?.update(dt); if (!this.stand?.visible) return; const n = 1 - this.D.weight, t = (this.air_ = (this.air_ || 0) + dt); this.n = damp(this.n || 0, this.D.phase === 'drift' ? 1 : 0, this.D.phase === 'drift' ? 0.55 : 2.4, dt); if (!this.D.floating) this.n = Math.max(0, this.n - dt * 0.6); const u = smooth(0, 1, this.n); if (n > 0 || u > 0 || !this.rests) { this.garland?.hang(u, t); this.rests = u === 0; for (const m of this.bits) { const o = m.userData, f = o.ph; m.position.copy(o.at); m.position.y += u * (o.up + 0.05 * Math.sin(t * 0.5 + f)); m.position.x += u * 0.10 * Math.sin(t * 0.23 + f); m.position.z += u * 0.10 * Math.cos(t * 0.19 + f); m.quaternion.copy(o.turn).multiply(q1.setFromEuler(E.set(u * (0.5 + t * 0.10 + f), u * t * 0.13, u * 0.6 * Math.sin(t * 0.21 + f)))); } }
  }

  // ---- the page of the log
  next() {
    const n = this.love.n, S = this.set; if (n > 16 || !S || !this.open) return null; if (this.D.floating && !this.run) return 'Wait until the engines are back on'; if (this.run && !this.live) return 'Noor and Dario are between the crates in the cargo hold. Give them a moment'; if (!this.may) return null; return S === 'gift' ? 'Go to Dario. He\u2019s got something for you, between the crates in the cargo hold' : 'Go to Noor and Dario. They\u2019re next to the small lamp between the crates, in the cargo hold';
  }
  spot() { if (this.love.n > 16 || !this.set || this.run || this.D.floating) return null; const q = this.set === 'gift' ? this.him.f.pos : MID; return { q: v.copy(q).setY(Y + 1.95).clone(), label: 'The small lamp between the crates, in the cargo hold', near: 1.6 }; }
}
/** How high she floats, and how her paw comes to the crank: up, to the front, and over to the middle */
const AFLOAT = 0.05, PAWS = [0, 0, 0.12];
/** From where one looks at it. follow: it goes along with the two of them */
const VIEW = {
  asks: { yaw: SIDE, pitch: 0.02, dist: 3.4, at: at(-1.85, 1.02, 9.0) }, floor: { yaw: 0.80, pitch: 0.07, dist: 3.5, at: at(-1.92, 0.80, 8.92), fov: 50 }, air: { yaw: 0.84, pitch: 0.0, dist: 3.6, at: at(-1.92, 1.02, 8.92), fov: 52 }, hatch: { yaw: -0.30, pitch: 0.02, dist: 2.8, at: at(0, 1.35, 4.2) },
  close: { yaw: SIDE, pitch: 0.0, dist: 2.2, at: at(-2.3, 1.7, 8.65), follow: 'pair', high: 0.50 }, kiss: { yaw: SIDE, pitch: 0.0, dist: 1.35, at: at(-2.3, 1.7, 8.65), follow: 'pair', high: 0.66 }, floor2: { yaw: SIDE, pitch: 0.02, dist: 2.5, at: at(-2.3, 1.15, 8.7) }, gift: { yaw: SIDE - 0.25, pitch: 0.10, dist: 3.1, at: at(-1.6, 0.58, 9.45) }, mouth: { yaw: SIDE - 0.15, pitch: 0.08, dist: 2.05, at: at(-1.38, 0.72, 9.55), fov: 40 }, thanks: { yaw: SIDE - 0.2, pitch: 0.04, dist: 3.1, at: at(-1.7, 0.98, 9.2) },
};
/** Its picture for the list of what she has kept. When it goes live this belongs into index.html, with the others */
const TEETH = Array.from({ length: 12 }, (_, i) => `<path d="M55 20h10l2.500 13H52.500z" transform="rotate(${i * 30} 60 58)"/>`).join(''), ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="i-cog" viewBox="0 0 120 120"><g stroke="#25342e" stroke-width="3.500" stroke-linejoin="round"><path d="M12 84 100 62l8 26L20 110z" fill="#2c6fb8"/><g fill="#d9a441">${TEETH}</g><circle cx="60" cy="58" r="28" fill="#d9a441"/><circle cx="60" cy="58" r="18" fill="#eec46a"/><circle cx="60" cy="58" r="7" fill="#25342e"/></g></symbol></svg>`;
if (!document.getElementById('i-cog')) document.body.insertAdjacentHTML('afterbegin', ICON);
