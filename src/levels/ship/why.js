import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { GOLD, Glow } from '../beach/glow.js';
import { wait } from './scene.js';
import { PageScene } from './page.js';
import { DECK, P as SHIP_, STEP, deckAt } from './plan.js';
import { SCREEN as FACE } from './cameos.js';
import { FIRST, NEXT, SHEET, letter } from './letters.js';
import { HOME, SHIP, WAY, WHY, back, now, there, way, who, year } from './drawn.js';
import { ALL, ONE } from './how.js';

// "Why?", the third of the girl's questions (see when.js and how.js, and MYSTERY.md for what it is all about). The cat lies on somebody's knees and has a letter read to her, puts her paw where the real answer is now, which is due in three days, lies down on the keyboard on the bridge once more, and gets the map down from the wall.
// NOTES: the girl has asked, the letter, the sum, the sheet from the bridge, the girl has read it, the map is down, and thank you.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, NOTES = ['two_ask', 'why_ruth', 'why_sum', 'why_sheet', 'why_same', 'why_map', 'why_done'], Y = DECK.commons.y, F = DECK.bridge.y, v = new V(), w = new V(), a = new V(), b = new V(), c = new V(), q1 = new Q(), q2 = new Q(), E = new THREE.Euler();
/** Her place on the sofa next to the round window, and where the cat stands before she jumps up */
const SOFA = { x: 1.93, z: 10.72, yaw: -PI / 2 }, FRONT = new V(1.12, Y, 10.72);
/** The keyboard on the bridge, the place in front of it, the screen, and the slot between the two screens where the paper comes out */
const KEYS = new V(0.02, F + 0.832, 8.90), STOOL = new V(0.02, F, 8.02), SCREEN = new V(-0.36, F + 0.93, 9.21), SLOT = new V(0, F + 0.822, 9.172), LEAN = new Q().setFromEuler(E.set(0.27, 0, 0)).multiply(new Q().setFromEuler(E.set(0, PI, 0)));
/** From above, over her back: there it comes out */
const WIDE = { yaw: PI + 0.62, pitch: 0.34, dist: 1.75, at: new V(0, F + 1.0, 8.95) };
const OVER = { at: new V(-0.01, F + 0.96, 9.06), yaw: PI + 0.10, pitch: 0.86, dist: 0.42 };
/** The two at their places, seen from over the console */
const ROOM = { at: new V(-0.72, F + 1.0, 7.6), yaw: 0.66, pitch: 0.27, dist: 3.0 };
const MAIL = ['CONTINUING LAST TEXT', 'MAIL FOR DAY 4041, TO: RUTH', 'Dear Mama,', 'the blossoms are falling', 'now, and the whole yard', 'is white.'];
/** The map on the wall over the girl: which way is out of the wall, and which way is to the right on it. And where it lies afterwards, in her own frame: its upper left corner */
const OUTW = new V(-Math.sin(STEP), 0, Math.cos(STEP)), RIGHT = OUTW.clone().negate().cross(new V(0, 1, 0)), HUNG = OUTW.clone().multiplyScalar(SHIP_.shaft.out + 0.040).setY(Y + 2.02), LAID = new V(-0.98, 0.003, 0.66);
/** The lamps are right over the floor. With less light on it one can read the pencil */
const FULL = new THREE.Color(0xd9d6cf), SOFT = new THREE.Color(0xa9a69f);
const hung = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(RIGHT, OUTW, new V(0, -1, 0))), laid = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(RIGHT, new V(0, 1, 0), OUTW));

const SAY = {
  letter: ['Oh, you\u2019ve come to sit with me. This letter\u2019s from my daughter. It came last week, sooner than I\u2019d hoped.', '\u201cDear Mama, your letter came today, and you asked me if the pear tree is still standing. It is, and it\u2019s in bloom.\u201d', 'I asked her that six years ago. We planted the tree together when she was little.', '\u201cI\u2019m fine. I still have your blue bowl, and I use it every day. You don\u2019t have to worry about me.\u201d', 'Last year the letters stopped coming for a while, and I couldn\u2019t eat or sleep.', 'Then they started again, and now I get one every month. Hardly anybody else does, this far out. Emil brings it down himself, after his night watch.', 'Thank you, it\u2019s nicer when I can read it to somebody. Stay as long as you like.'],
  sum: ['I could hear her from here. She asked her daughter about that tree six years ago, and I wanted to know how long an answer takes, so I drew something.'], line: ['This is our ship, and this is home. A letter takes four years to get from one to the other.', 'We were only halfway here when Ruth sent her question, so it took two years to get home.', 'And her daughter\u2019s answer takes four years to get all the way out here.'], where: 'That makes six years, and they\u2019re over in three days. So where\u2019s the answer right now? Put your paw on it.',
  spots: ['No, it can\u2019t be here yet. It still needs three days.', null, 'No, it was there two years ago.', 'No, it left home almost four years ago.'],
  not: ['Yes, it\u2019s almost here. It just needs three more days.'], but: ['But Ruth got her answer last week!'], who: ['So who wrote it?'],
  keys: ['All our letters come out of the machine on the bridge, and it remembers the last thing somebody typed. You just have to lie down on the keyboard under the big window.', 'And while you\u2019re up there, can you look on top of the tall rack with the instruments? Nobody ever looks up there, so maybe that\u2019s where the pin is. You can climb up the two lockers next to it, like stairs.'],
  screen: ['\u201cContinuing last text. Mail for day 4041, to Ruth.\u201d', '\u201cDear Mama, the blossoms are falling now, and the whole yard is white.\u201d'],
  what: ['What have you got there?'], same: ['That\u2019s the same tree! But it says day 4041, and today\u2019s day 4018.', 'That\u2019s next month\u2019s letter, and somebody\u2019s already written it.'], all: ['So somebody\u2019s been writing our letters, up there on the bridge. The ones from my grandma, too.'],
  map: ['But why don\u2019t we get any real letters?', 'Matti wrote something on his map, next to the satellite dish that gets us our mail, and it\u2019s so small that I can\u2019t read it from down here.', 'The map\u2019s on the wall right above me. Can you get it down? You jump higher than I do.'],
  down: ['That\u2019s all right. It isn\u2019t torn, only the pins came out.'], dish: 'Where did he write about the satellite dish? It\u2019s on the outside of our ship, so put your paw on it.',
  places: ['No, that\u2019s the big planet, and we\u2019re going down there in thirteen days.', 'No, that\u2019s Matti\u2019s World. He measured it four times, and he wanted to go and look.', null, 'No, that\u2019s home.'],
  reads: ['\u201cTake a look at the satellite dish. It points the wrong way. Emil says that is how it has to be.\u201d'], think: ['The satellite dish is for our mail. If it points the wrong way, nothing comes in and nothing goes out.', 'So all the letters since last year were made up, and somebody kept that a secret.', 'But Matti was going to fly right past the dish, and from up close he would\u2019ve seen that it\u2019s broken.'],
  thanks: ['So that\u2019s why. Somebody took the pin so that Matti couldn\u2019t fly out there and see the satellite dish.', 'I think I know who it was, but I\u2019m not writing that down yet.'],
};
/** What the pause menu says */
const FINDS = [[2, 'letter', 'Ruth asked her daughter six years ago if the pear tree is still standing. Last week she got the answer: it is, and it\u2019s in bloom.'], [3, 'sum', 'The real answer can\u2019t be here for another three days. But Ruth got one last week.'], [5, 'page', 'The machine on the bridge has next month\u2019s letter to Ruth, and it\u2019s already written. So somebody on board is making up her letters.'], [7, 'dish', 'Matti wrote on his map that the satellite dish points the wrong way, and that Emil says that is how it has to be.']];

// ---- on the sofa
/** She reads her letter. s.lap: the cat lies on her knees. Then she holds it in one hand, and the other one is on the cat */
function reads(s, dt, n, f) {
  const m = s.page; f.play('ease'); f.sit = 0.37; f.back = 0; f.rise = 0.10 * n + Math.sin(s.t * 0.5) * 0.012 * n; const k = (s.near_ = damp(s.near_ || 0, s.lap ? 1 : 0, 2.4, dt)), y = 0.74 + f.rise + Math.sin(s.t * 0.9) * 0.003; f.bow = 0.05 + 0.03 * k; if (!m) return;
  m.position.set(0, y, 0.36).lerp(a.set(-0.245, y + 0.185, 0.385), k); q1.setFromEuler(E.set(0.82, PI, 0, 'YXZ')); q1.setFromAxisAngle(XX, 0.80).multiply(TURN); q2.setFromAxisAngle(YY, 0.26).multiply(q3.setFromAxisAngle(XX, 0.42)).multiply(TURN); m.quaternion.slerpQuaternions(q1, q2, k); const here = m.position, at = (x, z, o) => o.set(x * SHEET.W, z * SHEET.H, 0).applyQuaternion(m.quaternion).add(m.position);
  at(0.42, -0.36, b); s.hand('R', b.add(v.set(-0.035, -0.085, -0.050)), [0.25, 0.80, 0.52], [-0.45, -0.50, 0.72], [0.30, 0.45, 0.15]); if (s.lap && k > 0.55) { const o = s.level.cat.model.bones.neck, q = f.local(o.localToWorld(c.set(0, 0.050, -0.09 - 0.05 * Math.sin(s.t * 1.2))), w), d = b.copy(q).sub(v.set(0.17, 0.52 + f.rise, 0.02)).setY(-0.1).normalize(); s.hand('L', v.copy(q).addScaledVector(d, -0.080).setY(q.y + 0.036), [d.x, -0.32, d.z], [0.1, 0.95, 0.2], [0.22, 0.2, 0.3]); } else { at(-0.42, -0.36, b); s.hand('L', b.add(v.set(0.035, -0.085, -0.050)), [-0.25, 0.80, 0.52], [0.45, -0.50, 0.72], [0.30, 0.45, 0.15]); }
  if (!f.look || (s.word > 0 && s.aloud)) f.look = f.world(c.copy(here)); f.world(here); m.quaternion.premultiply(q3.setFromAxisAngle(YY, f.yaw)); /* it lies in the room, so that it is still there when one looks through her at it */ if (n > 0.05) { s.foot('L', 0.12, 0.14, 0.38, 0.3); s.foot('R', -0.08, 0.19, 0.42, 0.3); } else s.feet(false);
}
const XX = new V(1, 0, 0), YY = new V(0, 1, 0), TURN = new Q().setFromAxisAngle(YY, PI), q3 = new Q();

export class Why extends PageScene {
  constructor(level) {
    super(level, 'why'); const G = this.game, L = level; this.n = NOTES.reduce((m, k, i) => (G.noted(k) ? i + 1 : m), 0); if (!this.n && G.noted('when_done')) this.n = 1; this.chart = L.starChart; this.glow = new Glow(L.scene, GOLD, { r: 0.34, k: 0.55, front: 0.12 }); this.sheet = null; this.fall = null;
    // The slot in the console where the paper comes out. It has been there for eleven years
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.016, 0.020), new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.6, envMapIntensity: 0.4 })); m.position.copy(SLOT); m.position.y -= 0.007; m.userData.noWall = true; L.scene.add(m); this.slot = m;
    this.machine = { who: 'screen', name: 'The screen on the bridge', P: {}, f: { pos: KEYS.clone() }, floor: F, eyes: SCREEN, gaze: 0, word: 0 };
    const W = this; L.log.add({ id: 'ship:why', main: true, title: 'Why was the pin taken?', from: 'Juno', act: 'why', get about() { return W.answer || 'Why would anybody take the pin out of Tern 1? Juno has no idea yet. Ruth, the woman with the gray hair, is reading a letter on the sofa next to the round window.'; }, begun: () => this.n > 0, done: () => this.n > 6, next: () => this.#next(), marks: () => this.#marks() });
  }
  get finds() { return FINDS.filter((k) => this.n >= k[0]).map(([, icon, text]) => ({ icon, text })); }
  get answer() { return this.n > 6 ? 'The satellite dish is broken and points the wrong way, so no real letters come from home anymore. Somebody on board has been making them up. Matti was about to see it from up close, and somebody wanted to stop him.' : ''; }
  get inks() { return this.n > 6 ? WHY() : []; }
  /** What the girl is looking for now, in one sentence, for the page in the menu */
  get seeks() { return ['', 'Ruth\u2019s reading her daughter\u2019s letter. She\u2019s the woman with the gray hair, on the sofa next to the round window, in the commons.', 'There\u2019s something odd about Ruth\u2019s letter, and Juno\u2019s drawn it. She\u2019s sitting next to the door to the shaft, in the commons.', 'Who wrote Ruth\u2019s letter? The machine on the bridge remembers the last thing that was typed. Lie down on the keyboard under the big window.', 'What does the sheet from the bridge say? Juno\u2019s sitting next to the door to the shaft, in the commons.', 'What did Matti write next to the satellite dish? His map\u2019s on the wall next to the door to the shaft, right above Juno.', 'What did Matti write next to the satellite dish? His map\u2019s lying on the floor in front of Juno, next to the door to the shaft.', ''][this.n]; }
  get wants() { return [2, 4, 5, 6].includes(this.n); }
  /** Is the sheet from the bridge in her mouth? */
  get has() { return this.n === 4 && !this.put; }
  start() { this.crew.faces.screen = FACE; const n = this.n; if (n) this.#sits(); if (n === 4) this.#holds(); if (n === 6) this.#lies(); if (this.level.how.n) this.says(); }
  /** The girl has asked for it (when.js) */
  begins() { if (this.n) return; this.n = 1; const L = this.level; L.activities.push(CARD()); L.log.all = null; L.log.began('ship:why'); L.log.follow('ship:why'); this.game.note('met_walk2'); this.settle = true; this.says(); }
  #step(k, points, label, pos, word) { if (this.steps(NOTES, 'ship:why', k, points, label, pos, word)) this.says(); }
  /** What the girl says now and then while how and why are open */
  says() {
    const h = this.level.how.n, y = this.n, J = this.crew.juno, l = []; if (h === 4 || y === 4) l.push('What have you got there?'); if (y === 2) l.push('Come here, please, I\u2019ve drawn something.'); if (y === 5) l.push('The map\u2019s right above me, and you jump higher than I do.'); if (y === 6) l.push('Come here, please, the map\u2019s on the floor now.'); if (h === 2) l.push('It\u2019s the tall rack on the bridge, the one with the instruments.'); if (y === 1) l.push('Ruth\u2019s on the sofa next to the round window.'); if (y === 3) l.push('It\u2019s the keyboard under the big window, on the bridge.'); if (h > 4 && y > 6) l.push('I\u2019m reading it through once more.'); if (!l.length) return; J.late = { last: l[0], more: l, float: ['I let go, like always.'] }; J.last = l[0]; const R = this.crew.walk2; if (y > 1) { R.late = { last: 'The pear tree\u2019s in bloom, and I\u2019d love to see that once more.', more: ['Thank you for listening. Come and sit here whenever you like.', 'I\u2019ve already written back, and I asked her to send me a picture of the tree.'], float: ['I\u2019m holding on to the letter with one hand and to the sofa with the other.'] }; R.last = null; } else if (y) { R.late = { last: 'There\u2019s room for you here, if you like.', more: ['There\u2019s room for you here, if you like.'], float: ['I\u2019m holding on to my letter.'] }; R.last = R.late.last; }
  }

  // ---- the page of the log
  #next() {
    if (this.on) return this.soul === this.machine || this.soul.deck === 'bridge' ? 'Look at the screen' : this.fall || this.n === 5 ? 'Get the map down' : `Listen to ${this.soul.name}`; if (this.level.drift.floating) return 'Wait until the engines are back on';
    return ['', 'Sit with Ruth. She\u2019s on the sofa next to the round window, in the commons, reading a letter', 'Go to Juno. She\u2019s sitting next to the door to the shaft, in the commons', 'Lie down on the keyboard under the big window, on the bridge', 'Take the sheet to Juno. She\u2019s sitting next to the door to the shaft, in the commons', 'Get Matti\u2019s map down. It\u2019s on the wall next to the door to the shaft, right above Juno', 'Go to Juno. Matti\u2019s map is lying on the floor in front of her, next to the door to the shaft'][this.n];
  }
  #spot() { const J = this.crew.juno, n = this.n; return { 1: () => [new V(SOFA.x - 0.2, Y + 1.0, SOFA.z), 'Ruth, on the sofa next to the round window'], 3: () => [KEYS.clone().setY(F + 1.15), 'The keyboard under the big window, on the bridge'], 5: () => [this.#wall(0, 1.05, 0.12), 'Matti\u2019s map, on the wall above Juno'] }[n]?.() || (n && n < 7 ? [J.f.pos.clone().setY(J.floor + 0.9), 'Juno, next to the door to the shaft'] : null); }
  #marks() { const k = this.on ? null : this.#spot(); if (!k) return []; const q = this.level.lead(...k); return [{ x: q.pos.x, y: q.pos.y, z: q.pos.z, near: 1.2, label: q.label }]; }
  markers() { const k = this.on ? null : this.#spot(); if (!k) return []; const q = this.level.lead(...k); return q.label === this.level.beacon?.label ? [] : [q]; }
  /** A place in front of the map while it hangs: along it from its middle, how high over the floor, how far from the wall */
  #wall(x, y, out) { return HUNG.clone().addScaledVector(RIGHT, x).addScaledVector(OUTW, out).setY(Y + y); }

  // ---- what she can do
  target(p) {
    const n = this.n, J = this.crew.juno, hold = this.level.captain; if (!n || n > 6 || !this.idles(p) || (this.level.farewell?.tale)) return null; const flat = (q) => Math.hypot(q.x - p.pos.x, q.z - p.pos.z), low = Math.abs(p.pos.y - Y) < 0.6;
    if (n === 1) return low && !this.settle && flat(SOFA) < 2 ? { pos: new V(SOFA.x, Y + 0.7, SOFA.z), label: 'Jump onto Ruth\u2019s lap', range: 2.3, weight: -2.7, act: () => this.#lap(p) } : null;
    if (n === 4 && this.level.how.has && !this.level.how.then) return null; /* the pin comes first, and the sheet right after it (how.js) */ if (n === 3) return Math.abs(p.pos.y - F) < 1.3 && flat(KEYS) < 1.6 && !hold?.phase && this.level.film.rests ? { pos: KEYS, label: 'Lie down on the keyboard', range: 1.8, weight: -2.7, act: () => this.#desk(p) } : null;
    if (n === 5) { const q = this.#wall(0, 1.0, 0.1); return low && flat(q) < 3.1 ? { pos: q, label: 'Jump up at the map', range: 3.4, weight: -2.8, act: () => this.#jumps(p) } : null; }
    return low && flat(J.f.pos) < 2.9 ? { pos: v.copy(J.f.pos).setY(Y + 0.4).clone(), label: n === 4 ? 'Show Juno the sheet' : 'Sit down with Juno', range: 3.1, weight: -2.7, act: () => (n === 6 ? this.#sheet_(p) : this.with(p, n === 4 ? this.#same(p) : this.#sum(p))) } : null;
  }

  // ---- the letter
  /** From now on she sits there, as soon as nobody can see how she gets there */
  #sits() { const s = this.crew.walk2, C = this.crew; if (C.walker === s) C.walker = null; s.page ||= letter(FIRST, { folds: true, shade: 0xf4efe2 }); s.f.sit = 0.37; s.f.back = 0; s.rail = null; s.act = null; s.f.drop('R'); s.f.drop('L'); s.put(SOFA.x, SOFA.z, SOFA.yaw, 'commons', reads); s.f.play('ease', true); this.level.scene.add(s.page); this.settle = false; }
  /** Could anybody see it? */
  #seen(x, z) { const C = this.crew, cam = this.game.camera.position; if (Math.abs(cam.y - Y - 1.5) > 4) return false; C.ball.center.set(x, Y + 0.9, z); C.ball.radius = 1.3; return C.fr.intersectsSphere(C.ball); }
  #lap(p) {
    const s = this.crew.walk2, f = s.f; this.lies_ = f.world(new V(0.02, 0.535, 0.245)); this.begin(p, s, this.#reads(p), { seat: FRONT, by: [new V(0.9, Y, 9.2), new V(0.9, Y, 11.4)], watch: [new V(0.2, Y, 11.0), new V(0.1, Y, 9.2)], shot: { yaw: -PI / 2 - 0.62, pitch: 0.16, dist: 2.5, at: new V(1.75, Y + 0.80, 10.70) } });
  }
  *#reads(p) {
    const s = this.crew.walk2, f = s.f, M = p.model; yield* this.walk(p); yield* this.leap(p, this.lies_, { yaw: f.yaw + PI / 2 }); this.stands = false; this.posed = 'loaf'; s.lap = true; M.purr = 0; const purr = (dt) => { M.purr = damp(M.purr || 0, 1, 1.2, dt); this.eyes = null; }; yield wait(0.5); const L = SAY.letter, S = (list, how) => { const d = this.say(list, (t) => { s.aloud = t[0] === '\u201c'; }, how); return (dt) => { purr(dt); return d(); }; };
    yield S(L.slice(0, 1), { last: 'Listen' }); const m = s.page, n = new V(0, 0, 1).applyQuaternion(m.quaternion); this.look({ at: m.position.clone().add(new V(0, -0.045, 0)), yaw: Math.atan2(n.x, n.z) - 0.04, pitch: 0.46, dist: 0.455 }); yield (dt) => { purr(dt); return (this.k_ = (this.k_ || 0) + dt) > 1.6; }; this.k_ = 0; yield S(L.slice(1, 4)); s.aloud = false; this.look({ yaw: -PI / 2 - 0.62, pitch: 0.16, dist: 2.2, at: new V(1.75, Y + 0.80, 10.70) }); yield S(L.slice(4, 6)); this.game.note('met_watch'); yield S(L.slice(6)); this.#step(2, 1, 'A letter from home', p.pos.clone().setY(p.pos.y + 0.4), null); this.idle = true; this.posed = 'sleep'; yield (dt) => { purr(dt); return false; };
  }
  hops(p) { if (this.soul === this.crew.walk2) p.vel.set(-1.9, 1.9, 0); }

  // ---- how long it takes
  *#sum(p) {
    const s = this.crew.juno, B = this.book; let ok = false; yield* this.walk(p); yield this.say(SAY.sum); this.look({ ...this.lap(s), dist: 1.35 }); yield wait(0.7); B.leaf(() => B.sheet(way())); this.sheeted = true; yield this.written(); yield wait(0.4); yield this.say(SAY.line.slice(0, 1)); B.writes(there()); yield this.written(); yield this.say(SAY.line.slice(1, 2)); B.writes(back()); yield this.written(); yield this.say(SAY.line.slice(2)); s.puts = 'show'; this.game.audio.rustle?.(0.06); this.look(this.open(s, 151, 88, 0.56)); yield wait(1.4);
    yield* this.picks_(p, SAY.where, [[SHIP - 7, 'the ship'], [year(0.34), 'the line, right next to the ship'], [year(2), 'the middle of the line'], [HOME + 11, 'home']].map(([x, t], i) => ({ at: [x, WAY], r: [[15, 15], [9, 13], [17, 14], [17, 15]][i], label: `Put a paw on ${t}`, says: SAY.spots[i], then: () => { ok = i === 1; } })), 4, () => ok, { hint: 'A and D go along the line, and a click puts her paw there' });
    const all = [...way(), ...there(), ...back(), ...now()]; B.sheet(all); this.game.audio.hiss({ f0: 3300, f1: 2700, t: 0.3, g: 0.02, q: 1.1 }); this.eyes = null; yield this.say(SAY.not); s.puts = 'knees'; this.look(this.both(s)); yield wait(1.8); yield this.say(SAY.but); yield wait(0.5); this.look(this.lap(s)); B.writes(who()); yield this.written(); yield wait(0.3); s.puts = 'show'; this.game.audio.rustle?.(0.06); this.look(this.open(s, 151, 172, 0.52)); yield this.reads(1.8); yield this.say(SAY.who); s.puts = 'knees'; this.#step(3, 1, 'So who wrote it?', s.f.world(new V(0, 0.8, 0.3)), 'An answer that came too early'); this.look(this.both(s)); yield wait(0.6); this.level.how.begins(); yield this.say(SAY.keys); this.#leaves(); this.idle = true;
  }
  /** Back to the page with the three questions */
  #leaves() { const B = this.book; this.sheeted = false; B.leaf(() => { B.n = -1; B.fill(7); }, true); }

  // ---- the keyboard once more
  #desk(p) { this.begin(p, this.machine, this.#types(p), { seat: STOOL, by: [new V(-1.3, F, 8.0), new V(1.3, F, 8.0), new V(1.2, F, 7.3), new V(-1.2, F, 7.3)], watch: [new V(1.3, F, 7.9), new V(1.5, F, 7.1)], shot: { ...WIDE } }); }
  *#types(p) {
    const A = this.game.audio, T = this.level.picture.panels, C = this.crew; if (Math.abs(p.pos.y - F) < 0.3) { yield* this.walk(p); } yield* this.leap(p, KEYS, { yaw: PI / 2 - 0.45, up: 0.2 }); /* a little aslant, so that her tail does not lie in front of the text */ this.posed = 'loaf'; let t = 0, k = 0; yield (dt) => { t += dt; const n = Math.min(16, Math.floor(t / 0.08)); if (n > k) { k = n; A.tick(k % 4 ? 0.5 : 1); T.type(k, false); } return t > 1.9; };
    this.look({ at: new V(-0.42, F + 1.0, 9.05), yaw: PI + 0.20, pitch: 0.70, dist: 0.75 }); this.eyes = SCREEN; yield wait(1.0); const all = MAIL.join('').length; t = k = 0; yield (dt) => { t += dt; const n = Math.min(all, Math.floor(t * 34)); if (n > k) { if (n % 2) A.tick(0.35); k = n; T.mail(MAIL, k); } return t > all / 34 + 0.5; }; yield this.say(SAY.screen, null, { voice: null });
    // And out it comes, on paper
    const m = this.paper(); m.visible = true; this.level.scene.add(m); m.position.copy(SLOT); m.quaternion.copy(LEAN); m.scale.setScalar(1); m.feeds(0); this.eyes = SLOT.clone().setY(SLOT.y + 0.1); this.look(OVER); t = 0; let line = 0; yield (dt) => { t += dt; const u = Math.min(1, t / 2.6), step = Math.floor(u * 13) / 13; m.feeds(step + Math.min(1 / 13, (u - step) * 3)); if (Math.floor(u * 13) > line) { line = Math.floor(u * 13); A.hiss({ f0: 1500, f1: 900, t: 0.09, g: 0.05, q: 2 }); A.tick(0.6); } return t > 3.0; };
    // Nobody up here has noticed: she's asleep in her chair, and he's looking out through his binoculars. Nobody says a word about it, it stays between the cat and the girl
    if (C.captain && C.watch) { this.base = KEYS.y; this.eyes = C.captain.eyes.clone(); this.look(ROOM); yield wait(3.6); this.eyes = SLOT.clone().setY(SLOT.y + 0.1); this.look(OVER); yield wait(1.2); }
    yield this.choose('Take the sheet'); p.swat(); A.rustle?.(0.12); yield wait(0.2); this.#step(4, 2, 'Next month\u2019s letter', SLOT.clone(), 'Next month\u2019s letter'); this.#holds(); if (this.level.how.n === 2) this.level.log.follow('ship:how'); /* that one is up here as well */ T.type(0); this.posed = 'stand'; this.look(WIDE); this.idle = true; yield wait(1.4);
  }
  paper() { return (this.sheet ||= letter(NEXT, { shade: 0xb8b4a8 })); }
  #holds() { const h = this.cat.model.bones?.head; if (!h) return; const m = this.paper(); this.put = false; h.add(m); m.bend(0.55); m.position.set(0, -0.012, 0.108); m.quaternion.setFromEuler(E.set(-0.75, 0, 0)); m.scale.setScalar(0.85); m.visible = true; }

  /** On top of the rack she needs her mouth for nothing else (how.js): the sheet lies behind her meanwhile, where nobody down there can see it */
  parks(at, q) { if (!this.has) return; if (!at) return this.#holds(); const m = this.paper(); this.level.scene.add(m); m.bend(0); m.scale.setScalar(1); m.position.copy(at); m.quaternion.copy(q); }
  /** While there is a letter to be found up here, and while she carries it past them: the captain hasn't slept since the light, so she has dropped off in her chair with her back to the window, and he only looks at the planet. Both are there again as soon as somebody wants something from them */
  #unseen(dt, deck) {
    const C = this.crew, K = C.captain, W = C.watch, H = this.level.captain, mine = this.on && this.soul === this.machine, has = this.has && deck === 'bridge'; if (!K || !W) return; if (this.level.how.on || K.chats || K.talks || K.word > 0 || H?.phase || H?.line.length) this.awake = 7; else this.awake = Math.max(0, (this.awake || 0) - dt);
    const calm = !this.level.how.on; K.naps = calm && (mine || ((this.n === 3 || has) && !this.awake)); W.afar = calm && (mine || has);
  }

  // ---- the same tree
  *#same(p) {
    const s = this.crew.juno, B = this.book, m = this.sheet; yield* this.walk(p); yield this.say(SAY.what); s.puts = 'show'; this.game.audio.rustle?.(0.06); this.look(this.open(s, 222, 112, 0.58)); yield wait(1.2); this.eyes = this.spot(226, 104, new V()); yield this.choose('Put it down'); this.put = true; yield* this.lays(m, 226, 106, { up: 0.014, turn: new Q().setFromEuler(new THREE.Euler(-PI / 2, 0, 0)), size: 1, each: (u) => m.bend(0.55 * (1 - u)) }); this.look(this.open(s, 224, 122, 0.36)); yield wait(1.6);
    yield this.say(SAY.same); m.visible = false; this.game.audio.rustle?.(0.08); s.puts = 'knees'; this.eyes = null; this.look(this.both(s)); yield wait(0.9); yield this.say(SAY.all); yield wait(0.6); yield this.say(SAY.map); this.#step(5, 0, '', null, 'The same pear tree'); this.idle = true; yield wait(0.3);
  }

  // ---- the map
  /** In the girl's own frame: from its upper left corner, in meters */
  #on(x, y, o = new V(), up = 0.008) { return this.crew.juno.f.world(o.set(LAID.x + x, up, LAID.z + y)); }
  /** Her place next to the map, where she can reach over it. And how one looks at the map from above: the view needs some air under it */
  #beside() { return this.#on(-0.17, 0.46, new V(), 0).setY(Y); }
  #above(x, y, dist, pitch) { const k = this.crew.juno.f.yaw - 0.04, o = this.#on(x, y, new V(), 0.17), r = 0.17 / Math.tan(pitch); o.x += Math.sin(k) * r; o.z += Math.cos(k) * r; return { at: o, yaw: k, pitch, dist }; }
  #lies() { const C = this.chart; C.group.position.copy(this.#on(0.62, 0, new V(), 0.003)); C.group.quaternion.copy(laid); C.group.updateMatrixWorld(true); C.m.material.color.copy(SOFT); this.floor_ = true; }
  #hangs() { const C = this.chart; C.group.position.copy(HUNG); C.group.quaternion.copy(hung); C.group.updateMatrixWorld(true); C.m.material.color.copy(FULL); this.floor_ = false; }
  /** One looks at the wall over the girl */
  #jumps(p) {
    const s = this.crew.juno, y = OUTW.x, yaw = Math.atan2(y, OUTW.z); this.begin(p, s, this.#leaps(p), { seat: this.#wall(-0.10, 0, 0.95), by: [this.#wall(0.9, 0, 1.5), this.#wall(-0.9, 0, 1.6)], watch: [this.#wall(1.3, 0, 2.2), this.#wall(-1.2, 0, 2.3)], shot: { yaw: yaw + 0.62, pitch: 0.10, dist: 3.5, at: this.#wall(0.15, 0.95, 0.4) } }); this.crew.part(this.#wall(0, 0, 0.9)); s.puts = 'knees'; this.toward = yaw + PI; this.eyes = this.#wall(0, 1.5, 0);
  }
  *#leaps(p) {
    const C = this.chart, A = this.game.audio, s = this.crew.juno; yield* this.walk(p); s.sees = this.#wall(0, 1.3, 0.2); yield wait(0.35); p.wiggle = true; yield (dt) => { p.wiggle = true; return (this.k_ = (this.k_ || 0) + dt) > 0.55; }; this.k_ = 0; const from = p.pos.clone(), top = this.#wall(-0.10, 0.50, 0.30), low = this.#beside(); let t = 0; this.airs = true; this.base = Y; A.jump();
    yield (dt) => { t += dt; const u = Math.min(1, t / 0.42); p.pos.lerpVectors(from, top, u); p.pos.y += Math.sin(u * PI) * 0.12; return u >= 1; }; A.scratch?.(); A.rustle?.(0.14); this.hangs_ = true; t = 0; yield (dt) => { t += dt; p.pos.copy(top); p.pos.y -= 0.03 * smooth(0, 0.3, t); return t > 0.32; };
    // The pins come out, and everything comes down together
    for (const [f, d] of [[2300, 0], [2700, 0.09], [2050, 0.16], [2500, 0.22]]) A.tone({ f, t: 0.08, g: 0.03, wet: 1, a: 0.002, delay: d }); this.hangs_ = false; this.falls = true; C.group.getWorldPosition(a); const g0 = a.clone(), g1 = this.#on(0.62, 0, new V(), 0.003); t = 0; let on = false; yield (dt) => { t += dt; const u = Math.min(1, t / 0.62), k = u * u, h = smooth(0, 1, Math.min(1, t / 0.95)), G = C.group; p.pos.lerpVectors(top, low, u); p.pos.y = top.y + (Y - top.y) * k; if (u >= 1 && !on) { on = true; this.airs = false; A.land(0.3); }
      G.position.lerpVectors(g0, g1, h); G.position.y = g0.y + (g1.y - g0.y) * h * h + Math.sin(h * PI) * 0.10; G.position.addScaledVector(OUTW, Math.sin(h * PI) * 0.12); G.quaternion.slerpQuaternions(hung, laid, smooth(0.15, 1, h)); C.m.material.color.lerpColors(FULL, SOFT, h); G.updateMatrixWorld(true); return t > 1.0; }; this.falls = false; this.#lies(); A.rustle?.(0.12); this.base = null; this.seat = low; s.sees = null; this.#step(6, 0, '', null, null); yield wait(0.5); yield* this.#finds(p);
  }
  /** It lies there already, and she sits down with the girl */
  #sheet_(p) { const s = this.crew.juno; this.begin(p, s, this.#finds(p), { seat: this.#beside(), by: [this.#on(-0.35, 1.15, new V(), 0).setY(Y), this.#on(1.0, 1.25, new V(), 0).setY(Y)], watch: [this.#on(0.1, 1.45, new V(), 0).setY(Y), this.#on(1.1, 1.45, new V(), 0).setY(Y)], shot: this.#above(0.55, 0.47, 1.38, 0.98) }); this.crew.part(this.#beside()); s.puts = 'knees'; }
  *#finds(p) {
    const s = this.crew.juno, B = this.book; let ok = false; const at = this.#beside(), mid = this.#on(0.45, 0.36); this.toward = Math.atan2(mid.x - at.x, mid.z - at.z); this.eyes = null; if (!this.floor_) this.#lies(); this.look(this.#above(0.55, 0.47, 1.38, 0.98)); yield* this.walk(p, at); yield this.say(SAY.down);
    yield* this.picks_(p, SAY.dish, [[64, 66, 40, 36, 'the big planet'], [694, 292, 26, 24, 'Matti\u2019s World, in the middle of the cat'], [300, 214, 84, 40, 'the small letters next to the ship'], [1168, 806, 38, 34, 'the sun in the corner']].map(([x, y, r, q, t], i) => ({ at: [x, y], r: [r, q], label: `Put a paw on ${t}`, says: SAY.places[i], then: () => { ok = i === 2; } })), 2, () => ok, { on: (x, y, o) => this.#on(x / 1000, y / 1000, o, 0.012), yaw: s.f.yaw, all: true });
    this.eyes = this.#on(0.30, 0.21); this.look(this.#above(0.292, 0.235, 0.36, 1.12)); yield wait(1.8); yield this.say(SAY.reads); yield wait(0.6); this.eyes = null; this.look(this.both(s)); yield wait(1.0); yield this.say(SAY.think); this.look(this.lap(s)); yield wait(0.5); if (B.n < 0) { B.n = -1; B.fill(7); } B.writes(WHY()); yield this.written(); yield wait(0.2); s.puts = 'show'; this.game.audio.rustle?.(0.05); this.look(this.open(s, 212, 172, 0.42)); yield this.reads(2.4);
    const other = this.level.how.n > 4; s.puts = 'knees'; this.look(this.both(s)); yield wait(0.5); yield this.say([...SAY.thanks, ...(other ? [] : [ONE])]); this.#step(7, 1, 'Why', s.f.world(new V(0, 0.8, 0.3)), other ? 'All three answers' : 'One question is left'); this.level.log.ended('ship:why'); if (other) { yield wait(0.4); yield this.say(ALL); } this.idle = true; yield () => false;
  }

  /** She has got up. What was half done is as it was before */
  left(p) {
    const C = this.crew, J = C.juno, R = C.walk2, n = this.n, B = this.book; this.clears(); p.model.purr = 0; R.lap = R.aloud = false; J.puts = 'knees'; J.sees = null; this.hangs_ = false; if (this.sheeted) this.#leaves(); if (n === 3) { this.level.picture.panels.type(0); if (this.sheet) this.sheet.visible = false; } if (n === 4) this.#holds(); if (n > 4 && this.sheet) this.sheet.visible = false; if (n > 5 && this.soul === J) { B.n = -1; B.fill(7); } if (this.falls) { this.falls = false; this.#lies(); this.#step(6, 0, '', null, null); } else if (n === 5 && !this.floor_) this.#hangs();
  }
  update(dt) {
    super.update(dt); if (this.game.state === 'play' && !this.cat.host) { if (!this.n && this.level.when.n > 8) this.begins(); if (this.n > 2 && !this.level.how.n) this.level.how.begins(); } /* an older save */ const L = this.level, D = L.drift, p = this.cat, C = this.crew, R = C.walk2; this.paws(dt); const deck = deckAt(p.pos.y + 0.3)?.key; this.slot.visible = deck === 'bridge'; if (R.page) R.page.visible = deck === 'commons' || deck === 'garden' || Math.abs(this.game.camera.position.y - Y - 1.5) < 4; if (this.settle && !this.#seen(SOFA.x, SOFA.z) && !this.#seen(R.f.pos.x, R.f.pos.z)) this.#sits();
    if (this.on && this.hangs_) p.pose = 'hang'; this.#unseen(dt, deck);
    // When all of it is over she hangs it up again, and nobody sees that. While the engines rest it lies in the air over its place
    if (this.floor_) { const G = this.chart.group, up = 1 - D.weight; if (!this.on) { this.#on(0.62, 0, G.position, 0.003); G.position.y += up * (0.16 + 0.02 * Math.sin(L.time * 0.6)); G.quaternion.copy(laid); if (up) G.quaternion.multiply(q1.setFromEuler(E.set(-0.06 * up, 0, 0.05 * up * Math.sin(L.time * 0.4)))); G.updateMatrixWorld(true); } this.#on(0.62, 0.45, v); if (this.n > 6 && !this.on && !this.#seen(v.x, v.z) && !this.#seen(HUNG.x, HUNG.z)) this.#hangs(); }
    this.glow.at(w.copy(KEYS), this.n === 3 && !this.on && this.slot.visible, dt);
  }
}
/** In the list of what there is to do, as soon as she has been asked */
export const CARD = () => ({ id: 'why', name: 'Why?', hint: 'Juno\u2019s sitting in the commons, on the floor next to the door to the shaft', cap: 5, got: 0 });
