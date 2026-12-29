import * as THREE from 'three';
import { clamp, damp, smooth, wrapAngle } from '../../core/util.js';
import { GOLD, Glow } from '../beach/glow.js';
import { Scene, wait } from './scene.js';
import { DO, stand } from './crew.js';
import { DECK } from './plan.js';
import { place } from './furnish.js';
import { HORN } from './cameos.js';

// Thirteen days: the woman at the rack and the man at the workbench. They have worked in the same room for eleven years, eight meters apart. The whole story is in LOVESTORY.md; what is here so far is its first chapter.
// It goes on from the last of these notes: lv_call she has called the cat, lv_yes the cat fetches the tape, lv_tape the tape is in her mouth, lv_pencil the pencil is, lv1 the first chapter is over.
// It never comes before anything else. From the accident to the end of the case it is not offered, and if she has something of theirs in her mouth by then, it is back where it came from.
// What counts is who looks where, and how long nobody moves. So both of them play a part (`acts`) for as long as a scene lasts, and afterwards they do what they did before.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, Y = DECK.hold.y, UP = new V(0, 1, 0), NOTES = ['lv_call', 'lv_yes', 'lv_tape', 'lv_pencil', 'lv1'], LAST = 5;
const v = new V(), w = new V(), a = new V(), b = new V(), c = new V(), T1 = new V(), q1 = new Q(), q2 = new Q(), turn = (x, y, z) => new Q().setFromEuler(new THREE.Euler(x, y, z));
/** Where the two of them work, and a place seen from there: x to their left, z in front of them */
const BENCH = place([-1, 11.28, 1.15], 'hold'), RACK = place([0, 10.86, 1.05], 'hold'), from = (P) => (x, y, z) => new V(x, 0, z).applyAxisAngle(UP, P.yaw).add(P).setY(Y + y), atB = from(BENCH), atR = from(RACK), TOP = 0.92;
/** The roll of tape lies next to his left hand, and the cat sits on the bench on his other side */
const ROLL = atB(0.40, TOP + 0.012, 0.52), LIES = atB(0.33, TOP + 0.008, 0.45), UPON = atB(-0.55, TOP, 0.60), FOOT = atB(-1.05, 0, -0.05), DOWN = atB(-0.95, 0, -0.75), LAID = atB(-0.24, TOP + 0.014, 0.52);
/** Where he stands when he has walked over, first two steps away from her and then one */
const NEAR = atR(-0.86, 0, -0.03), CLOSE = atR(-0.49, 0, -0.01), BACK = atR(-1.05, 0, -0.12), WATCH = atR(-0.62, 0, -1.55);
const HIM = new V(), HER = new V(), HIS = new V(), HERS = new V(), CAT = new V(), LIST = new V(), ASIDE = atR(-0.9, 0.95, 0.15), THERE = atR(-1.3, 1.45, -0.75);
/** What a hand holds, from the wrist: between thumb and fingers of the right and of the left hand, and a pencil that points where the fingers point */
const PINCH = { R: new V(0.028, -0.045, 0.118), L: new V(-0.028, -0.045, 0.118) }, ACROSS = turn(0, PI / 2, 0), ALONG = turn(0.15, 0, 0), ALONG_AT = new V(-0.022, -0.036, 0.150);
/** Behind her right ear: from the joint of her head, once its place is known */
const EAR = [-0.0870, -0.002, -0.020], EAR_TURN = new Q().setFromUnitVectors(new V(0, 0, 1), new V(0.11, 0.32, 0.94).normalize());

const SAY = {
  call: 'Come here for a second. I need somebody with four legs.',
  short: 'I\u2019m one roll of tape short. I\u2019m always one thing short, and it\u2019s always over there.', ask: 'Can you get it back for me? It\u2019s the blue tape, right next to his left hand.', yes: ['Thank you. Don\u2019t let him talk you out of it.'], no: ['That\u2019s all right. It isn\u2019t going anywhere. And neither am I.'],
  sent: 'Did Noor send you?', never: 'She\u2019s never sent anybody before. She always comes and gets it herself.', here: 'Here. Tell her I was going to bring it back.',
  wrote: 'He\u2019s written something on it.', slow: '\u201cTook you four minutes. You\u2019re getting slow.\u201d', not: 'I\u2019m not getting slow. I was waiting for him to come over here, for once.', take: 'Take him this. Tell him he can use it to write me an apology.',
  hers: 'That\u2019s her pencil.', years: 'It\u2019s been behind her ear for eleven years. She doesn\u2019t lend it to anybody.', cat: 'No. I\u2019m not sending this one back with a cat.',
  got: 'You\u2019ve got my pencil.', sent2: 'You sent it to me.', lent: 'I lent it to you. That\u2019s different.', still: 'Then hold still.', oil: 'You\u2019ve got oil on your hands.', sorry: 'I know. Sorry.', stop: 'I didn\u2019t say stop.',
  wrench: 'Hold, this is the engine room. Has one of you got my big wrench?', fan: 'I should get back to my fan.', bags: 'And I\u2019ve got bags to count.', count: 'Fifty-one. Fifty-two.', lost: 'And now I\u2019ve lost count.', look: 'Don\u2019t look at me like that.',
};

// ---- what they do in a scene
const KL = new V(0.2, -0.75, 1), KR = new V(-0.2, -0.75, 1);
/** Somebody plays a part. s.does: yaw: which way the body turns. to: a place to walk to, pace: how fast, back: backwards, without turning round. low: down on the heels. L, R: what a hand does (see `goes`). eye: what they look at. twist, bow, glad: as in figure.js. base: they go on with their work meanwhile. home: back to where they belong, and then it is over */
function acts(s, dt, n, f) {
  const A = s.does; if (!A) { s.role = s.before; (s.role || DO[s.who])(s, dt, n, f); return; } const free = f.look; if (s.board) boards(s, dt, A);
  if (A.base) (s.before || DO[s.who])(s, dt, n, f); else {
    const p = f.pos, T = A.to; let step = 0, walks = false, yaw = A.yaw ?? f.yaw; f.rise = 0.10 * n + Math.sin(s.t * 0.6) * 0.012 * n;
    if (T && n < 0.02) { const dx = T.x - p.x, dz = T.z - p.z, d = Math.hypot(dx, dz), way = Math.atan2(dx, dz); if (d < 0.012) { A.to = null; A.v = 0; } else { if (!A.back && d > 0.30) yaw = way; const off = A.back ? 0 : Math.abs(wrapAngle(way - f.yaw)); A.v = damp(A.v || 0, Math.min(A.pace || 0.9, 0.10 + d * 1.5) * smooth(1.3, 0.5, off), 4, dt); const m = Math.min(d, A.v * dt); p.x += (dx / d) * m; p.z += (dz / d) * m; step = A.back ? -m : m; walks = A.v > 0.12; s.level.physics.move(s.wall, p.x, p.z); } }
    const d = wrapAngle(yaw - f.yaw), m = Math.abs(d); s.go = s.go ? m > 0.02 : m > 0.10; s.spin = damp(s.spin || 0, s.go ? Math.sign(d) * Math.min(A.quick || 2.0, 0.25 + m * 2.2) : 0, 7, dt); if (Math.abs(s.spin) < 1e-3) s.spin = 0; f.yaw += Math.abs(s.spin * dt) > m ? d : s.spin * dt; const turns = !walks && Math.abs(s.spin) > 0.45; if (turns) step = Math.abs(s.spin) * 0.2 * dt;
    const want = A.low && n < 0.02 ? 1 : 0; s.knee = clamp((s.knee || 0) + clamp(want - (s.knee || 0), -dt / 1.2, dt / 1.2)); const k = smooth(0, 1, s.knee); if (k) { const top = f.S.hip - f.S.seat - 0.085 * (f.S.hip / 0.93) - 0.012; s.low = true; f.sit = top + (0.26 - top) * k; f.back = 0.02 - 0.06 * k; for (const [e, x] of [['L', 0.10], ['R', -0.10]]) { s.foot(e, x * (1 + 0.3 * k), 0.085 - 0.015 * k + 0.03 * Math.sin(k * PI), -0.02 - 0.34 * k, 1.6 * k); s['F' + e].pole = e === 'L' ? KL : KR; } f.play('rest'); } else { if (s.low) { s.low = false; f.sit = null; f.back = null; s.feet(false); s.FL = s.FR = null; } f.play(walks ? ((A.pace || 0.9) < 0.5 || A.back ? 'slow' : 'walk') : turns ? 'slow' : 'rest'); stand(s, n, f); }
    A.y = k ? f.sit - (f.S.hip - f.S.seat - 0.09) : 0; s.way = step; f.bow = (A.bow || 0) + 0.12 * k; if (A.home && !A.to && !k && m < 0.03) { s.role = s.before; s.before = s.does = null; s.spin = 0; f.yaw = s.home.yaw; f.twist = 0; f.play('rest'); s.let('L'); s.let('R'); A.then?.(); return; }
  }
  for (const e of ['L', 'R']) if (A[e]) A[e](s, f, dt, A.y || 0); else if (!A.base && !(e === 'L' && s.board)) s.let(e); f.look = A.eye !== undefined ? A.eye : A.base ? f.look : free; f.twist = A.twist || 0; if (A.glad != null) f.glad = A.glad;
}
/** Her list: in front of her while she works, and down at her side while somebody stands in front of her. The left hand has it all the time */
const FRONT = [new V(0.12, 1.10, 0.31), new Q().setFromEuler(new THREE.Euler(0.95, 0.12, 0, 'YXZ'))], SIDE = [new V(0.262, 0.655, 0.035), new Q().setFromEuler(new THREE.Euler(0.06, PI / 2, 0, 'YXZ'))];
function boards(s, dt, A) {
  s.aside = damp(s.aside || 0, A.side ? 1 : 0, 3.2, dt); if (A.base && s.aside < 0.02) return; const u = s.aside, y = A.y || 0, B = s.board; B.position.lerpVectors(FRONT[0], SIDE[0], u); B.position.y += y; B.quaternion.slerpQuaternions(FRONT[1], SIDE[1], u);
  s.hand('L', a.set(0.19, 0.98, 0.195).lerp(b.set(0.248, 0.905, 0.03), u).setY(0.98 + (0.905 - 0.98) * u + y), [-0.2 * (1 - u), 0.55 - 1.55 * u, 0.8 - 0.75 * u], [0.2 + 0.8 * u, -0.8 + 0.8 * u, 0.55 * (1 - u)], [0.4 + 0.2 * u, 0.4 + 0.2 * u, 0.2]);
}
/** A hand goes to a place, given in their own frame: the wrist, along the fingers, the back of the hand. r: how fast. Once it is there it stays with what it touches */
function goes(s, e, dt, at, z, y, curl, r = 5) {
  const k = 'to' + e, f = s.f, H = (s[k] ||= { at: new V(), t: -9 }); if (Math.abs(s.t - H.t) > 0.2) H.at.fromArray(f.H, f.S.b[e + '_Hand'] * 3); H.t = s.t; H.at.lerp(at, 1 - Math.exp(-r * dt)); H.off = H.at.distanceTo(at); s.fast = true; s.hand(e, H.at, z, y, curl); s.fast = false;
}
/** The right or the left hand reaches for something in the room (`t`), and bends down to it if it is far */
const reaches = (e, t, { r = 4, curl = [0.5, 0.6, 0.05], off = 0.145 } = {}) => (s, f, dt, y) => { const x = e === 'R' ? -1 : 1; f.local(t, b); const d = T1.copy(b).sub(v.set(0.17 * x, 1.32 + y, 0.02)), l = d.length(); d.normalize(); if (l > 0.58) f.bow += Math.min(0.5, (l - 0.58) * 1.6); goes(s, e, dt, b.addScaledVector(d, -off), [d.x, d.y, d.z], [0.45 * x, 0.85, 0.1], curl, r); };
/** Something is held in front of the chest, to look at it */
const holds = (e, x = 0.10, h = 1.16, z = 0.36, r = 4) => (s, f, dt, y) => { const i = e === 'R' ? 1 : -1; goes(s, e, dt, b.set(-x * i, h + y, z), [0.42 * i, 0.24, 0.87], [-0.45 * i, 0.88, 0.1], [0.55, 0.62, 0.05], r); };
const LAX = { R: (s, f, dt, y) => goes(s, 'R', dt, b.set(-0.17, 0.98 + y * 0.9, 0.24), [0.25, -0.30, 0.92], [-0.35, 0.88, 0.30], [0.4, 0.35, 0.2], 3) };

// ---- small things that go from one to the other
/** `by` says where it is now: it fills in a place and a turn. It gets there softly from wherever it was before */
class Prop {
  constructor(level, m) { this.level = level; this.m = m; this.k = 1; this.p = new V(); this.q = new Q(); this.by = null; m.userData.noWall = true; m.traverse((o) => { o.userData.noWall = true; }); }
  to(by, secs = 0.3) { const m = this.m, C = this.level.cat.model; if (C.held === m) C.held = null; if (this.worn) { this.worn.bare(m); this.worn = null; } if (m.parent !== this.level.scene) { if (m.parent) this.level.scene.attach(m); else this.level.scene.add(m); m.scale.setScalar(1); } this.p.copy(m.position); this.q.copy(m.quaternion); this.by = by; this.secs = secs; this.k = secs ? 0 : 1; this.bit = false; m.visible = true; return this; }
  /** Behind her ear for good: a part of her, so that it fades with her if she stands between the cat and the eye */
  wear(f, at, turn) { this.to(null, 0); f.wear(this.m, 'Head', at, turn); this.worn = f; }
  /** In the cat's mouth. While it is on its way there she sits still; after that it is a part of her head */
  bite(at, turn, secs = 0.3) { this.to((p, q) => { const h = this.level.cat.model.bones.head; h.updateWorldMatrix(true, false); h.localToWorld(p.copy(at)); h.getWorldQuaternion(q).multiply(turn); }, secs); this.bit = true; this.at = at; this.turn = turn; }
  get mouth() { return this.bit; }
  update(dt) {
    const m = this.m; if (this.bit && this.k >= 1) { const C = this.level.cat.model, h = C.bones.head; if (C.held !== m || m.parent !== h) { if (C.held && C.held !== m) C.held.visible = false; h.add(m); C.held = m; m.position.copy(this.at); m.quaternion.copy(this.turn); m.scale.setScalar(1 / h.getWorldScale(v).x); } return; }
    if (!this.by || !m.visible) return; this.by(a, q1); if (this.k < 1) { this.k = Math.min(1, this.k + dt / this.secs); const u = smooth(0, 1, this.k); m.position.lerpVectors(this.p, a, u); m.quaternion.slerpQuaternions(this.q, q1, u); } else { m.position.copy(a); m.quaternion.copy(q1); }
  }
}
/** Held in a hand: `at` and `turn` from the wrist, as in Figure.hold */
const inHand = (s, e, at, turn) => (p, q) => { const f = s.f, i = f.S.b[e + '_Hand'], G = q2.fromArray(f.G, i * 4).multiply(f.S.arm[e].palm); f.world(p.copy(at).applyQuaternion(G).add(w.fromArray(f.H, i * 3))); q.setFromAxisAngle(UP, f.yaw).multiply(G).multiply(turn); };
const lies = (pos, turn) => (p, q) => { p.copy(pos); q.copy(turn); };
/** A place on somebody's head: x to their left, y from the eyes up, z to the front, and a direction there */
const headAt = (f, [x, y, z], o) => { const S = f.S, i = S.b.Head, h = i * 3; return f.world(o.set(x - S.H[h], S.eyes.y + y - S.H[h + 1], z - S.H[h + 2]).applyQuaternion(q2.fromArray(f.G, i * 4)).add(w.fromArray(f.H, h))); };
const headTo = (f, o) => o.applyQuaternion(q2.fromArray(f.G, f.S.b.Head * 4)).applyAxisAngle(UP, f.yaw);

/** A roll of blue tape. He has written on the outside of it, all the way round */
function roll() {
  const R = 0.052, r = 0.0385, h = 0.0125, g = new THREE.Group(), blue = 0x2c6fb8, side = new THREE.MeshStandardMaterial({ color: blue, roughness: 0.62, envMapIntensity: 0.7 }), card = new THREE.MeshStandardMaterial({ color: 0xb9a37e, roughness: 0.9, envMapIntensity: 0.6, side: THREE.BackSide });
  const e = document.createElement('canvas'); e.width = 2048; e.height = 152; const x = e.getContext('2d'); x.fillStyle = '#2c6fb8'; x.fillRect(0, 0, 2048, 152); for (let i = 0; i < 240; i++) { x.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,20,60'},${0.02 + Math.random() * 0.03})`; x.fillRect(0, Math.random() * 152, 2048, 1); } x.fillStyle = '#101522'; x.font = '600 84px "Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText('Took you four minutes. You\u2019re getting slow.', 1024, 78, 1900); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(R, R, h * 2, 48, 1, true), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, envMapIntensity: 0.8 })), new THREE.Mesh(new THREE.CylinderGeometry(r, r, h * 2, 40, 1, true), card)); for (const s of [1, -1]) { const k = new THREE.Mesh(new THREE.RingGeometry(r, R, 48).rotateX((-s * PI) / 2), side); k.position.y = s * h; g.add(k); } return g;
}
/** The smear on her cheek that his thumb leaves, drawn into her skin */
function oiled(S, U) {
  const m = S.near.find((p) => p.kind === 'head').m, own = m._shape || m.onBeforeCompile; m.customProgramCacheKey = () => 'ship-flesh-oil'; m.onBeforeCompile = (s, r) => { own.call(m, s, r); s.uniforms.uOil = U; s.fragmentShader = 'uniform float uOil;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 q = vMapUv - vec2(.383, .360); float l = dot(q, vec2(-.857, -.514))/.045, w = dot(q, vec2(.514, -.857))/(.0150*(1. - .30*l)); w += .20*sin(l*2.6);
float s = smoothstep(1., .28, length(vec2(l, w))) * (1. - .50*smoothstep(-.7, .8, l)*(.5 + .5*sin(w*8. + l*1.7))); w = (w*.0150 + .021)/.0050; l = l*1.5 + .35; s += .75*smoothstep(1., .35, length(vec2(l, w)));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.020, .020, .022), clamp(s, 0., 1.)*uOil*.90); }`); }; m.needsUpdate = true;
}

export class Love extends Scene {
  constructor(level) {
    super(level, 'love'); const G = this.game, C = (this.crew = level.crew), S = C.rack; this.jar = true; this.n = NOTES.reduce((m, k, i) => (G.noted(k) ? i + 1 : m), 0); this.cast = [C.bench, C.rack]; this.oil = { value: this.n > 4 ? 1 : 0 }; this.pause = 6; this.lips = new V(); this.glow = new Glow(level.scene, GOLD, { r: 0.26, k: 0.7 }); oiled(S.f.S, this.oil);
    this.tape = new Prop(level, roll()); this.pencil = new Prop(level, S.thing('pencil')); this.tomek = { who: 'tomek', name: 'Tomek, over the intercom', P: { voice: 134 }, floor: Y, eyes: place([1, 3.88, 0], 'hold', 1.4), gaze: 0, word: 0, f: { pos: new V() } }; this.tomek.eyes = new V(this.tomek.eyes.x, this.tomek.eyes.y, this.tomek.eyes.z); this.tomek.f.pos.copy(this.tomek.eyes);
    level.log.add({ id: 'ship:love', quiet: true, title: 'Thirteen days', get from() { return S.name; }, about: 'They\u2019ve worked in the cargo hold for eleven years, she at the rack and he at the workbench. In thirteen days the ship arrives.', begun: () => this.n > 0, done: () => this.n >= LAST, next: () => this.#next(), marks: () => this.#marks() });
  }
  /** Has she something of theirs in her mouth? */
  get has() { return this.tape.mouth || this.pencil.mouth; }
  get noor() { return this.game.noted('met_rack') ? 'Noor' : 'the woman at the rack'; }
  get dario() { return this.game.noted('met_bench') ? 'Dario' : 'the man at the workbench'; }
  /** Both of them are at their work in the hold, and nothing on board is more important: before the accident, or after the case */
  get open_() { const G = this.game, L = this.level, F = L.farewell, [him, her] = this.cast; return G.noted('been_up') && G.noted('cr_bench') && G.noted('cr_rack') && (G.noted('card') ? !L.table.busy : !F.n && !F.on) && [[him, BENCH], [her, RACK]].every(([s, P]) => !s.away && s.deck === 'hold' && Math.hypot(s.home.pos.x - P.x, s.home.pos.z - P.z) < 0.1); }
  /** The level has just begun: everything in its place */
  start() { const n = this.n; this.#wears(); if (n < 3) this.tape.to(lies(ROLL, ROLL_TURN), 0); else if (n === 3) this.tape.bite(...BITE.tape, 0); if (n === 4) this.pencil.bite(...BITE.pencil, 0); if (n > 2 && n < LAST && !this.open_) this.#returns(); }
  #wears() { const S = this.cast[1].f.S, h = S.b.Head * 3; this.pencil.wear(this.cast[1].f, new V(EAR[0] - S.H[h], S.eyes.y + EAR[1] - S.H[h + 1], EAR[2] - S.H[h + 2]), EAR_TURN); }
  #mark(k) { if (this.n >= k) return; this.n = k; this.game.note(NOTES[k - 1]); this.#calm(); if (k > 1 && k < LAST) this.level.log.moved('ship:love'); else if (k === LAST) this.level.log.ended('ship:love'); }
  /** Something else has begun: whatever she carries is back where it came from, and later she asks him for the tape again */
  #returns() { const N = this.game.progress.notes; for (const k of NOTES.slice(2, 4)) N.delete(k); this.n = 2; this.taped = this.penned = false; this.tape.to(lies(ROLL, ROLL_TURN), 0); this.#wears(); this.game.remember(); }
  #calm() { const D = this.level.drift; if (D.phase === 'way') D.t = Math.min(D.t, D.wait - 45); }

  // ---- the page of the log
  get place_() { return [, 'The rack with the bags, in the cargo hold', 'The blue tape, on the workbench in the cargo hold', 'The rack with the bags, in the cargo hold', 'The workbench in the cargo hold'][this.n]; }
  #next() {
    if (this.on) return `Listen to ${this.soul === this.tomek ? 'Tomek' : this.soul === this.cast[1] ? this.noor : this.dario}`; if (this.level.drift.floating) return 'Wait until the engines are back on'; const N = this.noor, D = this.dario;
    return ['', `Talk to ${N}. She\u2019s in front of the bags, in the cargo hold`, `Get the blue tape. It\u2019s on the workbench in the cargo hold, next to ${D === 'Dario' ? 'Dario' : 'the man who works there'}`, this.taped ? `Go back to ${N}, at the rack with the bags. She\u2019s got the tape, but she isn\u2019t finished` : `Take the tape to ${N}. She\u2019s at the rack with the bags, in the cargo hold`, this.penned ? `Go back to ${D === 'Dario' ? 'Dario, at the workbench' : 'the man at the workbench'} in the cargo hold. He\u2019s still got the pencil` : `Take the pencil to ${D === 'Dario' ? 'Dario. He\u2019s at the workbench' : 'the man at the workbench'}, in the cargo hold`][this.n] || '';
  }
  #spot() { const [him, her] = this.cast; if (!this.n || this.n >= LAST || !this.open_) return null; return this.n === 2 ? ROLL.clone().setY(ROLL.y + 0.25) : v.copy((this.n === 4 ? him : her).f.pos).setY(Y + 1.95).clone(); }
  #marks() { const q = this.on ? null : this.#spot(); if (!q) return []; const k = this.level.lead(q, this.place_); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.4, label: k.label }]; }
  markers() { const q = this.on ? null : this.#spot(); if (!q) return []; const k = this.level.lead(q, this.place_); return k.label === this.level.beacon?.label ? [] : [k]; }

  // ---- what she can do
  target(p) {
    const L = this.level, n = this.n, [him, her] = this.cast; if (!n || n >= LAST || p.host || this.rest > 0 || L.drift.phase !== 'way' || L.dinner.has || L.lint?.has || L.case.some((q) => q.has || q.on) || him.role === acts || her.role === acts || !this.open_) return null;
    const low = p.pos.y - Y, s = n === 1 || n === 3 ? her : him, d = Math.hypot(s.f.pos.x - p.pos.x, s.f.pos.z - p.pos.z), at = (y, label, range, act) => (d < range ? { pos: v.copy(s.f.pos).setY(Y + y).clone(), label, range: range + 0.2, weight: -2.7, act } : null);
    if (s === her) return Math.abs(low) > 0.6 ? null : at(0.7, n === 1 || this.taped ? `Sit down with ${this.noor}` : `Give ${this.noor} the tape`, 2.6, () => this.#rack(p, n === 1 ? this.#asks(p) : this.#reads(p)));
    if (low < -0.3 || low > 1.3) return null; return at(low > 0.5 ? 1.2 : 0.8, n === 2 ? 'Get the blue tape' : this.penned ? `${low > 0.5 ? 'Sit down with' : 'Jump up to'} ${this.dario}` : `Give ${this.dario} the pencil`, 2.3, () => this.#bench(p, n === 2 ? this.#fetches(p) : this.#over(p)));
  }
  /** In front of her, with the workbench and the man far behind */
  #rack(p, tale) { const s = this.cast[1]; this.exit = 'Get up'; this.begin(p, s, tale, { seat: atR(0.10, 0, -0.98), by: [atR(-1.4, 0, -1.0), atR(1.5, 0, -1.0)], watch: [atR(1.35, 0, -1.7), atR(1.9, 0, -1.0)], shot: VIEW.rack }); this.#part(s, { yaw: null }); }
  #bench(p, tale) { const s = this.cast[0]; this.exit = 'Leave'; this.begin(p, s, tale, { seat: FOOT, by: [atB(-1.2, 0, -0.9), atB(0.8, 0, -1.1)], watch: [atB(-0.4, 0, -1.7), atB(0.5, 0, -1.5)], shot: VIEW.bench }); if (p.pos.y > Y + 0.5) this.base = Y + TOP; }
  /** One of them has a part in it from now on. They go on with their work until something else is said */
  #part(s, how = {}) { if (s.role !== acts) { s.before = s.role || null; s.role = acts; s.aside = 0; s.does = { base: true }; s.turns = 0; } return Object.assign(s.does, how); }
  /** Back to their work, on their own feet */
  #home(s, then) { if (s.role !== acts) return; const h = s.home, d = Math.hypot(h.pos.x - s.f.pos.x, h.pos.z - s.f.pos.z); s.does = { home: true, yaw: h.yaw, to: d > 0.02 ? h.pos.clone() : null, pace: 0.95, eye: null, then }; }
  /** Several of them talk, one after the other: [who, what, and what happens when it is heard] */
  #tells(list, last = 'Continue') { let i = 0, done = false; this.tell.begin(list.map((k) => k[1]), { who: () => this.soul.name, face: () => this.crew.faces[this.soul.who] || HORN, last, heard: () => { const [who, , cue] = list[i++]; this.#speaks(who); cue?.(); }, end: () => { done = true; } }); return () => done; }
  #speaks(who) { const s = who === 'tomek' ? this.tomek : this.cast[+(who === 'noor')], o = this.soul; if (s !== o) { o.word = 0; o.talks = false; s.talks = true; this.soul = s; } if (this.tell.on) this.tell.on.voice = s.P.voice; }

  // ---- 1. One thing short
  /** She is one roll of tape short */
  *#asks(p) {
    const s = this.cast[1], A = this.#part(s, { base: false, yaw: Math.atan2(0.10, -0.98) + RACK.yaw, eye: CAT, R: LAX.R }); yield* this.walk(p); yield wait(0.2); let go = false; const quiz = { ask: SAY.ask, answers: [{ label: 'Get the tape', then: () => { go = true; this.#mark(2); this.level.log.follow('ship:love'); return SAY.yes; } }, { label: 'Not now', then: () => SAY.no }] };
    const heard = (t) => { this.toss = t === SAY.short ? 0 : null; A.eye = CAT; A.glad = t === SAY.no[0] ? 0.35 : null; }; yield this.say(this.told ? [quiz] : [...(this.called ? [] : [SAY.call]), SAY.short, quiz], heard); this.told = true; if (go) { this.idle = true; yield wait(0.2); }
  }
  /** Up on the bench, beside him */
  *#up(p) {
    if (p.pos.y < Y + 0.5) { yield* this.walk(p, FOOT); yield* this.leap(p, UPON, { up: 0.16, yaw: Math.atan2(BENCH.x - UPON.x, BENCH.z - UPON.z) }); return; } // she may have been up there already
    this.base = Y + TOP; this.sits = false; yield (dt) => { const dx = UPON.x - p.pos.x, dz = UPON.z - p.pos.z, d = Math.hypot(dx, dz), m = Math.min(d, 0.8 * dt); if (d < 0.03) return true; p.pos.x += (dx / d) * m; p.pos.z += (dz / d) * m; p.yaw += clamp(wrapAngle(Math.atan2(dx, dz) - p.yaw), -4 * dt, 4 * dt); p.hostSpeed = 0.8; return false; }; this.sits = true;
  }
  /** He has his hand on it. Then he looks over to her, and she looks at her list */
  *#fetches(p) {
    const [him, her] = this.cast, A = this.#part(him, {}); let t = 0; yield* this.#up(p); A.L = (s, f, dt) => { f.local(ROLL, b); goes(s, 'L', dt, b.set(b.x - 0.035, b.y + 0.062, b.z - 0.115), [0.22, -0.36, 0.9], [0, 0.93, 0.36], [0.32, 0.3, 0.45], 7); }; A.eye = CAT; yield wait(0.55);
    yield this.#tells([['dario', SAY.sent, () => this.game.note('met_rack')], ['dario', SAY.never, () => { her.sees = HIM; her.f.twist = -0.35; }]]); A.eye = HER; A.twist = 0.55; yield wait(0.55); her.sees = null; her.f.twist = 0; her.u = 0.02; /* she writes */ yield wait(1.7); A.eye = CAT; A.twist = 0; yield wait(0.35);
    this.tape.to(inHand(him, 'L', new V(-0.030, -0.050, 0.118), turn(0.3, 0, 0.5)), 0.25); A.L = reaches('L', this.lips, { off: 0.15, r: 3.2 }); this.lipsOf = p; yield this.#tells([['dario', SAY.here]]); yield (dt) => him.toL.off < 0.06 || (t += dt) > 1.5; this.tape.bite(...BITE.tape, 0.25); this.#mark(3); this.level.log.follow('ship:love'); yield wait(0.35); A.L = null; A.eye = undefined; this.idle = true; yield wait(0.7);
  }
  /** She reads what he has written on it, and does not send him an answer */
  *#reads(p) {
    const [him, her] = this.cast, A = this.#part(her, { base: false, yaw: Math.atan2(0.10, -0.98) + RACK.yaw, eye: CAT, R: LAX.R }); yield* this.walk(p); A.low = true; this.look(VIEW.low); yield () => her.knee > 0.9;
    if (!this.taped) {
      this.lipsOf = p; A.eye = null; A.R = reaches('R', this.lips, { off: 0.15, r: 3.5 }); A.eye = this.lips; let t = 0; yield (dt) => (t += dt) > 0.4 && (her.toR.off < 0.05 || t > 2); this.tape.to(inHand(her, 'R', new V(0.030, -0.050, 0.118), turn(PI / 2 - 0.2, 0, 0)), 0.25); this.taped = true; this.level.sound.tap(); him.sees = HER; him.f.twist = 0.55; yield wait(0.25);
      A.R = (s, f, dt, y) => goes(s, 'R', dt, b.set(-0.12, 1.20 + y, 0.33), [0.55, 0.30 + Math.sin(s.t * 1.3) * 0.12, 0.78], [-0.50, 0.80, 0.25 + Math.sin(s.t * 0.9) * 0.25], [0.5, 0.6, 0.05], 4); A.eye = this.tape.m.position; A.glad = 0; yield wait(0.7);
      yield this.#tells([['noor', SAY.wrote], ['noor', SAY.slow]]); A.glad = 1; yield wait(1.5); him.sees = null; him.f.twist = 0; A.eye = CAT; yield wait(0.45); A.glad = 0; yield wait(0.5); yield this.#tells([['noor', SAY.not, () => { A.glad = 0.1; }]]);
      A.R = (s, f, dt, y) => { goes(s, 'R', dt, b.set(-0.225, 0.90 + y, 0.02), [0.05, -0.95, 0.15], [-0.95, 0, 0.2], [0.4, 0.4, 0.1], 5); if (s.toR.off < 0.06) this.tape.m.visible = false; }; yield wait(0.75); this.tape.m.visible = false;
    } else yield wait(0.3);
    // The pencil from behind her ear
    A.eye = null; A.R = (s, f, dt) => { headAt(f, [-0.112, 0.030, 0.058], a); f.local(a, b); const z = c.set(0.20, 0.42, -0.88), y = v.set(-0.96, 0.16, -0.12); headTo(f, z).applyAxisAngle(UP, -f.yaw); headTo(f, y).applyAxisAngle(UP, -f.yaw); goes(s, 'R', dt, T1.copy(b).addScaledVector(z, -0.115).addScaledVector(y, 0.018), z.toArray(), y.toArray(), [0.5, 0.6, 0.05], 4.5); }; yield wait(0.85);
    this.pencil.to(inHand(her, 'R', PINCH.R, ACROSS), 0.2); yield wait(0.12); A.R = holds('R', 0.09, 1.20, 0.37, 3.5); A.eye = this.pencil.m.position; A.glad = 0.15; yield wait(1.9); this.lipsOf = p; A.eye = CAT; yield this.#tells([['noor', SAY.take, () => { A.R = reaches('R', this.lips, { off: 0.15, r: 3 }); A.glad = 0.3; }]]); let t = 0; yield (dt) => (t += dt) > 0.1 && (her.toR.off < 0.06 || t > 1.5); this.pencil.bite(...BITE.pencil, 0.25); this.#mark(4); this.level.log.follow('ship:love'); yield wait(0.35); A.R = LAX.R; this.idle = true; yield wait(0.6);
  }
  /** He does not send this one back with a cat */
  *#over(p) {
    const [him, her] = this.cast, A = this.#part(him, {}); yield* this.#up(p); this.lipsOf = p; this.#lays(him); A.base = false; A.yaw = BENCH.yaw; A.eye = CAT; A.L = (s, f, dt) => goes(s, 'L', dt, b.set(0.24, 0.975, 0.36), [-0.12, -0.12, 1], [0, 1, 0.12], [0.42, 0.75, 0.2], 4);
    A.R = (s, f, dt) => { const m = this.tool?.mesh; if (this.down || !m) return LAX.R(s, f, dt, 0); f.local(LAID, b); goes(s, 'R', dt, b.set(b.x + 0.02, b.y + 0.07, b.z - 0.10), [0.12, -0.45, 0.88], [-0.2, 0.85, 0.45], [0.6, 0.6, 0], 5); if (s.toR.off < 0.03) this.#downs(him); }; if (!this.penned) {
      yield () => this.down || !this.tool; A.eye = this.lips; A.R = reaches('R', this.lips, { off: 0.15, r: 3.5 }); let t = 0; yield (dt) => (t += dt) > 0.3 && (him.toR.off < 0.05 || t > 2); this.pencil.to(inHand(him, 'R', PINCH.R, ACROSS), 0.22); this.penned = true; yield wait(0.15); A.R = holds('R', 0.07, 1.14, 0.38, 3); A.eye = this.pencil.m.position; A.glad = 0.1; yield wait(0.9);
      yield this.#tells([['dario', SAY.hers, () => { A.eye = this.pencil.m.position; }], ['dario', SAY.years, () => { A.eye = CAT; }]]);
    } else { yield () => this.down || !this.tool; this.pencil.to(inHand(him, 'R', PINCH.R, ACROSS), 0.35); A.R = holds('R', 0.07, 1.14, 0.38, 3); }
    // He holds it as if it were still warm: one hand under it
    A.eye = this.pencil.m.position; A.glad = 0.25; A.R = holds('R', 0.10, 1.13, 0.36, 3); A.L = (s, f, dt) => goes(s, 'L', dt, b.set(0.115, 1.085, 0.30), [-0.62, 0.22, 0.75], [0.25, -0.88, 0.40], [0.35, 0.25, 0.25], 3); yield wait(1.8); this.pencil.to(inHand(him, 'L', ALONG_AT, ALONG), 0.45); yield this.#tells([['dario', SAY.cat, () => { A.eye = HER; A.twist = 0.5; }]]);
    // He walks over, and the cat goes along. From here on only the space bar takes her away: whoever holds the key to walk with him must not end it
    this.picks = true; this.exit = 'Get up'; const B = this.#part(her, {}); A.twist = 0; A.R = null; A.L = (s, f, dt) => goes(s, 'L', dt, b.set(0.17, 1.06, 0.27), [-0.18, 0.55, 0.80], [0.55, 0.55, -0.30], [0.55, 0.62, 0.05], 3); A.yaw = RACK.yaw + PI / 2; A.pace = 0.92; A.to = NEAR.clone(); A.eye = null; yield wait(0.8); this.look(VIEW.walk); this.#speaks('noor');
    yield* this.leap(p, DOWN, { up: 0.05, secs: 0.42 }); this.toward = null; const gap = () => Math.hypot(him.f.pos.x - RACK.x, him.f.pos.z - RACK.z); this.hears = () => { if (gap() < 3.3 && B.base) { B.base = false; B.yaw = RACK.yaw; B.R = (s, f, dt) => goes(s, 'R', dt, b.set(-0.05, 1.12, 0.27), [0.35, 0.05, 0.92], [-0.3, 0.92, -0.1], [0.6, 0.7, 0], 4); B.eye = ASIDE; B.glad = 0; } if (gap() < 2.4) A.eye = HER; }; yield* this.walk(p, WATCH, []); yield () => !A.to && !him.spin; this.look(VIEW.pair); yield wait(0.9);
    yield this.#tells([['noor', SAY.got], ['dario', SAY.sent2], ['noor', SAY.lent, () => { Object.assign(B, { yaw: RACK.yaw - PI / 2, eye: HIM, side: true, R: null, quick: 1.5, glad: 0.15 }); }], ['dario', SAY.still, () => { A.glad = 0.2; }]]);
    // The pencil goes back behind her ear, and his hand stays
    this.stage = 'touch'; A.pace = 0.4; A.to = CLOSE.clone(); this.look(VIEW.near); yield wait(0.5); let t = 0; A.L = this.#tucks(her, () => t); A.eye = this.pencil.m.position; A.glad = 0.1; B.eye = HIM; B.glad = 0.05; yield (dt) => (t += dt) > 2.0; this.#wears();
    // He was only looking at the pencil. Now he sees her looking at him, and his thumb is on her cheek
    A.L = this.#cheek(her, () => 0); A.bow = 0.04; yield wait(0.55); A.eye = HER; A.glad = 0; this.look(VIEW.close); yield (dt) => (this.oil.value = Math.min(1, this.oil.value + dt / 0.7)) >= 1; yield wait(1.6); this.look(VIEW.face); yield wait(0.6); B.eye = HIS; yield wait(0.6); B.eye = HIM; yield wait(1.2);
    let off = 0; yield this.#tells([['noor', SAY.oil], ['dario', SAY.sorry, () => { off = 1; A.L = this.#cheek(her, () => off); }]]); yield wait(0.25); yield this.#tells([['noor', SAY.stop, () => { off = 0; }]]); yield wait(0.9); A.eye = HERS; yield wait(0.5); A.eye = HER; yield wait(0.3); A.bow = 0.13; yield wait(1.3); this.#apart(); yield wait(0.75); A.L = null; this.look(VIEW.pair); yield this.#tells([['tomek', SAY.wrench]]);
    yield this.#tells([['dario', SAY.fan, () => { A.eye = null; }], ['noor', SAY.bags, () => { B.eye = null; }]]); this.stage = 'after'; this.#home(him, () => this.#picks()); Object.assign(B, { yaw: RACK.yaw, side: false, eye: null }); this.look(VIEW.end); yield wait(2.2); B.R = (s, f, dt) => { const k = Math.floor(s.t / 1.1) % 3; goes(s, 'R', dt, b.set(-0.2 + k * 0.1, 1.42 - k * 0.06, 0.46), [0.15, 0.4, 0.9], [-0.3, 0.9, -0.1], [0.75, 0.6, 0], 4); }; B.eye = atR(-0.1, 1.5, 1.1);
    yield this.#tells([['noor', SAY.count]]); B.R = (s, f, dt) => goes(s, 'R', dt, b.set(-0.12, 1.28, 0.38), [0.2, 0.3, 0.92], [-0.3, 0.9, -0.1], [0.6, 0.6, 0.1], 2.5); B.eye = HIM; B.twist = -0.3; yield wait(1.6); yield this.#tells([['noor', SAY.lost]]); Object.assign(B, { eye: CAT, twist: -0.3, yaw: RACK.yaw - 1.2, R: LAX.R }); yield wait(0.8); yield this.#tells([['noor', SAY.look, () => { B.glad = 0.45; }]], 'Done'); this.#mark(5); yield wait(0.6);
  }
  /** The screwdriver: out of his hand and onto the bench, and back again when he is there */
  #lays(s) { const h = s.f.held.R; this.down = false; this.tool ||= h ? { mesh: h.mesh, at: h.at, turn: h.turn } : null; if (this.tool && !h) this.down = true; }
  #downs(s) { const m = this.tool.mesh; this.down = true; s.f.drop('R'); this.level.scene.add(m); m.position.copy(LAID); m.rotation.set(0, BENCH.yaw + 1.9, 0); this.level.sound.tap(); }
  #picks() { const T = this.tool; this.tool = null; if (T && this.down) this.cast[0].f.hold('R', T.mesh, T.at, T.turn); this.down = false; if (this.penned && this.n < 5 && this.stage !== 'touch') this.pencil.to(lies(LIES, LIES_TURN), 0.3); }
  /** His left hand with the pencil goes to her right ear: from the front, a little from above, and then back along her head */
  #tucks(her, t) { return (s, f, dt) => { const u = smooth(0.2, 1.8, t()), k = (1 - u) * 0.105; headAt(her.f, [-0.105 - 0.02 * (1 - u), 0.020 + 0.012 * (1 - u), 0.085 + k], a); f.local(a, b); const z = headTo(her.f, c.set(0.12, 0.16, -0.98)).applyAxisAngle(UP, -f.yaw), y = headTo(her.f, v.set(-0.93, 0.36, 0)).applyAxisAngle(UP, -f.yaw); goes(s, 'L', dt, T1.copy(b).addScaledVector(z, -0.10).addScaledVector(y, 0.020), z.toArray(), y.toArray(), [0.45, 0.55, 0.05], 4 + 5 * u); }; }
  /** The hand at her cheek: the fingers behind the ear, the thumb on the cheekbone. off: how far it has been taken away */
  #cheek(her, off) { return (s, f, dt) => { this.gone = damp(this.gone || 0, off(), 2.4, dt); const o = this.gone; headAt(her.f, [-0.106 - 0.05 * o, -0.152 - 0.02 * o + 0.014 * this.oil.value, 0.046 + 0.075 * o - 0.006 * this.oil.value], a); f.local(a, b); const z = headTo(her.f, c.set(0.10, 0.72, -0.68)).applyAxisAngle(UP, -f.yaw), y = headTo(her.f, v.set(-0.98, 0.10, -0.05)).applyAxisAngle(UP, -f.yaw); goes(s, 'L', dt, b, z.toArray(), y.toArray(), [0.17 + 0.18 * o, 0.12, 0.35], 4); }; }
  /** The click in the loudspeaker: both at the same moment */
  #apart() { const [him, her] = this.cast, A = this.#part(him), B = this.#part(her); this.level.sound.speaker(); Object.assign(A, { L: (s, f, dt) => goes(s, 'L', dt, b.set(0.20, 1.10, 0.16), [-0.1, 0.35, 0.93], [0.75, 0.55, 0.1], [0.5, 0.4, 0.2], 9), to: BACK.clone(), back: true, pace: 0.8, yaw: RACK.yaw + PI / 2 - 0.35, eye: this.tomek.eyes, bow: 0, glad: 0 }); Object.assign(B, { yaw: RACK.yaw - 0.55, quick: 2.4, eye: LIST, glad: 0 }); this.stage = 'apart'; this.level.later(0.5, () => { B.side = false; }); /* the list comes up when his hand is out of the way */ }

  /** She gets up in the middle of it. Whatever they have in their hands, they keep. Once his hand is at her cheek they do not notice, and it goes on without her */
  left() {
    const [him, her] = this.cast; this.lipsOf = this.hears = this.toss = null; for (const s of this.cast) { s.talks = false; s.word = 0; } for (const s of this.cast) if (s.sees === HIM || s.sees === HER) { s.sees = null; s.f.twist = 0; } if (this.taped) this.tape.m.visible = false; else if (this.n === 2) this.tape.to(lies(ROLL, ROLL_TURN), 0.4); const S = this.stage; this.stage = null;
    if (S) { this.alone = this.#goesOn(S); this.step = null; if (this.n < 5) this.#mark(5); return; } if (this.n === 3 && !this.pencil.worn && !this.pencil.mouth) this.#wears(); if (this.tool && !this.down) { if (him.f.held.R) this.tool = null; } this.#home(him, () => this.#picks()); this.#home(her);
  }
  *#goesOn(S) {
    const [him, her] = this.cast; if (S === 'touch') { if (!this.pencil.worn) { let t = 0; him.does.L = this.#tucks(her, () => t); yield (dt) => (t += dt) > 2; this.#wears(); him.does.L = this.#cheek(her, () => 0); him.does.eye = HER; } this.oil.value = 1; yield wait(3); this.#apart(); yield wait(2.2); } else if (S === 'apart') yield wait(1.5); this.#home(him, () => this.#picks()); this.#home(her); yield () => him.role !== acts && her.role !== acts; this.stage = null;
  }

  // ---- and from then on
  /** Whoever works looks over now and then, and looks away as soon as the other one notices */
  #glances(dt) {
    const L = this.level, [him, her] = this.cast, g = this.glance, ok = this.n > 4 && !this.on && !this.alone && L.drift.phase === 'way' && this.cast.every((s) => s.role !== acts && !(s.turns > 0) && s.deck === 'hold' && !s.away && s.word <= 0 && s.gaze <= 0 && s.f.sit == null) && this.open_;
    if (!g) { if (ok && (this.pause -= dt) < 0) { const s = Math.random() < 0.65 ? him : her; this.glance = { s, o: s === him ? her : him, t: 0, secs: 2.2 + Math.random() * 2.6, seen: Math.random() < 0.6, k: 0 }; } return; }
    const see = (s, on) => { if (on) { s.sees = s === him ? HER : HIM; s.f.twist = s === him ? 0.6 : -0.35; if (s.u != null) s.u -= s === him ? dt : dt / 13; /* the hands stop as well */ } else if (s.sees === HER || s.sees === HIM) { s.sees = null; s.f.twist = 0; } }; g.t += dt; const { s, o, t, secs } = g;
    if (!ok) { see(s, false); see(o, false); this.glance = null; this.pause = 5; return; } see(s, t < secs + (g.seen ? 0.45 : 0)); if (g.seen) see(o, t > secs && t < secs + 2.1); if (t > secs + (g.seen ? 2.1 : 0)) { see(s, false); see(o, false); this.glance = null; this.pause = 6 + Math.random() * 8; }
  }
  #calls() { const s = this.cast[1], C = this.crew; this.called = true; Object.assign(s, { met: true, owes: 0 }); s.said ||= 1; const t = s.say(SAY.call); s.gaze = t + 3; s.turns = t + 4; C.quiet = t + 9; this.#mark(1); this.level.log.began('ship:love'); }

  update(dt) {
    super.update(dt); const L = this.level, G = this.game, C = this.crew, [him, her] = this.cast, n = this.n, play = G.state === 'play', p = this.cat; HIM.copy(him.eyes); HER.copy(her.eyes); HIS.copy(HIM).y -= 0.075; HERS.copy(HER).y -= 0.075; /* their mouths */ CAT.copy(p.pos).setY(p.pos.y + 0.30); her.f.world(LIST.set(0.1, 1.12, 0.33)); if (this.lipsOf) { const h = p.model.bones.head; h.updateWorldMatrix(true, false); h.localToWorld(this.lips.set(0, -0.012, 0.150)); }
    if (this.toss != null) { const t = (this.toss += dt); her.does && (her.does.eye = (t > 2.7 && t < 3.0) || (t > 3.6 && t < 3.85) ? THERE : CAT); if (t > 4) this.toss = null; } /* with a jerk of her head, and without looking */ if (this.on) { G.audio.hark(0); C.quiet = Math.max(C.quiet, 9); /* and nobody chats right afterwards */ this.#calm(); this.hears?.(); } if (this.alone && L.farewell.on) { this.alone = this.step = this.stage = null; this.oil.value = 1; this.#wears(); for (const s of this.cast) s.does = s.before = null; } /* the two of them are needed upstairs */ if (this.alone) { C.quiet = Math.max(C.quiet, 1); if (play && (!this.step || this.step(dt))) { const k = this.alone.next(); if (k.done) this.alone = this.step = null; else this.step = k.value; } }
    // Somebody else needs him: then the screwdriver goes with him
    if (this.tool && him.role !== acts) { if (L.farewell.on) L.farewell.driver ||= this.tool; else if (!him.f.held.R) him.f.hold('R', this.tool.mesh, this.tool.at, this.tool.turn); this.tool = null; }
    if (n > 2 && n < LAST && !this.on && !this.open_ && (this.has || this.taped || this.penned)) this.#returns();
    if (!n && play && !p.host && C.free && this.open_ && !L.asking && !L.dinner.has && !L.lint?.has && !(L.lint?.n > 0 && L.lint.n < 7) && L.drift.phase === 'way' && L.arrival.over && her.near < 4.6 && her.said) { this.age = (this.age || 0) + dt; if (this.age > 1.2) this.#calls(); }
    this.#glances(dt); this.glow.at(ROLL, n === 2 && !this.on && this.open_ && !p.host, dt);
  }
  /** After the two of them have moved: what they hold moves with them, without lagging behind */
  after(dt) { this.tape.update(dt); this.pencil.update(dt); }
}
const ROLL_TURN = turn(0, BENCH.yaw + 0.6, 0), LIES_TURN = turn(0, BENCH.yaw + 1.2, 0), BITE = { tape: [new V(0.002, -0.052, 0.112), turn(PI / 2, 0, 0)], pencil: [new V(0.01, -0.010, 0.116), turn(0, PI / 2, 0)] };
/** From where one looks at it. The other one is always in the picture, a long way behind */
const VIEW = {
  rack: { yaw: PI / 2 + 0.20, pitch: 0.07, dist: 3.3, at: atR(-0.05, 0.84, -0.50) }, low: { yaw: PI / 2 + 0.12, pitch: 0.06, dist: 2.1, at: atR(0, 0.72, -0.42) },
  bench: { yaw: BENCH.yaw - 1.84, pitch: 0.27, dist: 2.7, at: atB(-0.20, 1.14, 0.20) }, walk: { yaw: PI - 0.12, pitch: -0.02, dist: 4.6, at: new V(-1.3, Y + 1.0, 10.3) },
  pair: { yaw: PI + 0.10, pitch: -0.10, dist: 2.9, at: atR(-0.40, 1.18, 0) }, face: { yaw: PI + 0.30, pitch: -0.05, dist: 1.12, at: atR(-0.23, 1.55, 0) }, near: { yaw: PI + 0.22, pitch: -0.10, dist: 2.0, at: atR(-0.30, 1.42, 0) }, close: { yaw: PI + 0.30, pitch: -0.06, dist: 1.35, at: atR(-0.24, 1.55, 0) }, end: { yaw: PI + 0.45, pitch: 0.02, dist: 2.9, at: atR(-0.2, 1.10, -0.2) },
};
