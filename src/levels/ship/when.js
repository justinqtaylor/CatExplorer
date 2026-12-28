import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../core/util.js';
import { GOLD, Glow } from '../beach/glow.js';
import { Scene, wait } from './scene.js';
import { DECK, deckAt, where } from './plan.js';
import { place } from './furnish.js';
import { TIMES } from './drift.js';
import { STRIP } from './cameos.js';
import { Strip } from './strip.js';
import { ABOARD, COLS, answer, crossed, low, ringed, row, someone, spot, struck, title } from './drawn.js';

// "When?", the first of the girl's three questions (see inquiry.js, and MYSTERY.md for what it is all about). The cat lies under the long table and listens, puts her paw on the line of the evening that cannot be right, rings the engine room, finds out who was not there,
// tries whether one can get from the bridge to the airlock and back while nothing has weight, and brings the paper strip on which the drone has written down that somebody did.
// NOTES: the girl has called, she has been asked, she has listened, the wrong line, the engine room, who was not there, the race against the clock, the strip, and thank you.

const V = THREE.Vector3, NOTES = ['when_call', 'when_ask', 'when_ears', 'when_line', 'when_phone', 'when_who', 'when_run', 'when_strip', 'when_done'], Y = DECK.commons.y, PI = Math.PI, v = new V(), w = new V();
const at = (i, d, x, deck = 'commons', y = 0) => { const q = place([i, d, x], deck, y); return new V(q.x, q.y, q.z); };
/** Under the long table next to the round window, and from which end one looks along it */
const UNDER = at(1, 8.62, 0.16), LONG = PI / 6 + PI / 2, IN = [at(1, 7.1, 0.9), at(1, 7.2, 2.05), at(1, 10.1, 2.1), at(1, 10.1, 0.4), at(1, 7.2, -1.7), at(1, 9.9, -1.75)], DOOR = [at(1, 8.36, 2.1), at(1, 8.36, 1.0)];
/** The hatch of the empty airlock, and the intercom on the bridge */
const HATCH = new V(Math.sin(1.8326) * 8.1, DECK.hold.y + 1, Math.cos(1.8326) * 8.1), INTO = new V(0.2588, 0, 0.9659), CALL = at(1, 3.88, 0, 'bridge', 0.78);
/** Where the drone stops and lets its strip hang down: over the gallery, next to the hatch of the commons. Which way the print looks */
const HANG = new V(-1.18, Y + 0.80, 2.42), FACE = 1.15, SEE = new V(Math.sin(FACE), 0, Math.cos(FACE));

const SAY = {
  call: 'I know where to begin. Can you come here?', radio: 'This is Juno. I know where to begin. Can the cat come to the commons?',
  one: ['When, how, and why. I\u2019ll begin with when. That\u2019s the easiest one, because it\u2019s only a number.', 'They\u2019re sitting at the long table and talking about that evening. When I come near, they talk about the soup.', 'But nobody looks under a table.'], back: ['They\u2019re still sitting at the long table.'],
  ask: 'Will you lie down there and listen? When you come back, I\u2019ll ask, and you show me with your paw.', yes: ['Thank you. It\u2019s the long table next to the round window.', 'I\u2019ll copy the times from the ship\u2019s log in the meantime.'], no: ['That\u2019s all right. They won\u2019t go to bed so soon.'],
  table: [['table2', 'We could hear him. He was almost here.'], ['cup', 'Eleven minutes.'], ['table1', 'What is?'], ['cup', 'From his voice to the light. Eleven minutes. I always count.'], ['table2', 'Drink your tea.'], ['cup', 'And that pause was too early. Twenty minutes too early. I counted that, too.'], ['table1', 'Then ask Tomek. He\u2019s the one down there with his hand on the lever.'], ['cup', 'Tomek\u2019s never been early in eleven years.'], ['table2', 'Quiet. The girl\u2019s looking over here.']],
  copied: ['I\u2019ve copied the evening from the ship\u2019s log. There\u2019s a line that I can\u2019t fill in.', 'He talked to us over my radio. I don\u2019t know at what time. I didn\u2019t look, I only listened.'], long: 'How long was it, from his voice to the light?', times: ['Five minutes', 'Eleven minutes', 'Twenty minutes'], sure: 'Hm. That doesn\u2019t fit with how far away he was. How long was it?',
  five: ['Eleven. The light was at sixteen minutes past seven.', 'So he talked to us at five past seven.'], look: ['Now look at all four. I think one of them isn\u2019t true.', 'Which one? Put your paw on it.'],
  lines: ['No, that one\u2019s true. I stood at the window, and he winked twice.', null, 'That one\u2019s from you. And I had the radio in my hand.', 'No. I saw that one myself.'],
  hand: ['Eight minutes to seven, and after that he didn\u2019t answer anymore. That\u2019s what the log says.', 'But he did talk to us, at five past seven. I had him in my hand.'], wrong: ['Somebody wrote that down wrong. Or didn\u2019t want to write it down right.', 'And the pause that was too early isn\u2019t in the log at all.'],
  ring: ['Tomek is the one who rests the engines. When I ring him, he says I should go to bed.', 'Would you ring him? The telephone is on the pink wall, next to the list of dishes. When he answers, meow.'],
  tomek: [['Engine room.', 'Is that the cat again? Say something, so I know it\u2019s you.'], ['It is you. And next to you there\u2019s the girl who can\u2019t sleep, isn\u2019t there?', 'You want to know about the pause before he left. I\u2019ve thought about it all evening.', 'That pause wasn\u2019t mine. Somebody rang and asked for it. The lamp for the bridge was on.', 'Nobody said a word. I thought it was a surprise for Matti. So I pulled the lever.', 'Tell her I\u2019d have asked, if I\u2019d known. Good night, you two.']],
  heard: ['I could hear him from here. The lamp for the bridge.', 'So somebody was up there and rang. And everybody was supposed to be down here with us.', 'I\u2019ve drawn everybody. All the others were in their cabins. Each cabin has to call in when the engines rest, and Noor says that nobody was missing.'], who: ['Who wasn\u2019t here when the pause came? Put your paw on them.'],
  here: { renzo: 'He was here. He held the lid on the pot.', walk2: 'She was here. She held on to the sofa.', juno: 'That\u2019s me. I was here. I let go.', chess: 'She was here, at the chessboard.', cup: 'He was here. He said that it was early.', matti: 'He was here. He was saying goodbye.', table2: 'She was here. She never lets go.', table1: 'He was here. He held on to the table.', sofa: 'She was here, on the sofa.', bench: 'He was here. He\u2019d just come up for the soup.', rack: 'She was here. She was holding on to the sofa and counting.', walk1: 'He was here. He held on to the other sofa.' },
  away: { captain: 'No, she wasn\u2019t here. She talked to us over the loudspeaker, from the bridge.', watch: 'No, he wasn\u2019t here. Somebody always has to look out, up on the bridge.', tomek: 'No, he never comes up. If he lets go of his lever, the engines don\u2019t come back.' }, once: 'You\u2019ve got that one already.',
  two: ['Three. And Tomek had his hand on the lever the whole time, so it wasn\u2019t him.', 'Then two are left.', 'I\u2019ve known both of them since I was born.'], can: ['But they were up on the bridge, and Tern 1 was all the way down in the hold. A pause only takes seventy-five seconds.', 'Can anybody do that, all the way down and up again?', 'You\u2019re better at it than any of us. Will you try? Ring for a pause at the intercom on the bridge, touch the hatch of the empty airlock, and go back up.', 'I\u2019ll listen, and I\u2019ll count.'],
  touch: 'That was the hatch! Now back up!', done: (n) => `Stop! ${n} seconds. So it can be done.`, none: 'The engines are on again. That doesn\u2019t matter, you can try as often as you like. Push off from the walls, that\u2019s faster than paddling.', half: (n) => `You touched the hatch after ${n} seconds. That was close. Ring once more, if you like.`,
  twice: (n) => `${n} seconds, and that\u2019s only down. But you only have paws. With hands, and a rail to pull on, it\u2019s faster. So it can be done.`, leave: 'You can leave it now. Dario says he did it once, for a bet. Down and up again, in one pause. So it can be done.',
  drone: 'The drone in front of the commons measures the shaft, day and night. It must have seen you. Look at its strip, please.',
  strip: ['The line shows how wide the shaft is. In two places it isn\u2019t quite as wide. That was the cat, once down and once up.', 'Before that there\u2019s nothing for hours. Nobody came past.', '18:24, in the pause that was too early. For one second the shaft is half a meter narrower. And twenty seconds later once more.'],
  what: ['What do you have there?'], read: ['That\u2019s from the drone. Twenty-four minutes past six. That\u2019s the pause that was too early.', 'Half a meter narrower, for one second. That\u2019s as wide as somebody who\u2019s flying.', 'Down, and twenty seconds later up again.', 'When Dario came up for the soup, the pin was still in. So that\u2019s when.'],
  thanks: ['I know when. That\u2019s one of three.', 'One of the two who were up there wasn\u2019t in their chair. I won\u2019t say that to anybody yet. First I want to know how, and why.', 'Thank you. I couldn\u2019t have done that from here. I\u2019ll call you when I know where to go on.'],
};
/** What the girl says now and then, from which step on */
const NOW = [[1, 'Can you come here for a moment?'], [2, 'I\u2019m copying the times. It\u2019s the long table next to the round window.'], [3, 'Come here, please. I have to ask you something.'], [4, 'The telephone is right over there, on the pink wall.'], [5, 'Come here, please. I\u2019ve drawn everybody.'], [6, 'I\u2019ll count. It begins on the bridge.'], [7, 'The drone is right outside, on the other side of this wall.'], [8, 'What do you have there?'], [9, 'When is done. How and why aren\u2019t.']];
/** What the pause menu says */
const FINDS = [[4, 'clock', 'The ship\u2019s log says that Tern 1 didn\u2019t answer anymore after 18:52. But Matti talked to everybody at 19:05, eleven minutes before the light.'], [5, 'phone', 'The pause before he left came too early. Somebody rang the engine room for it, and the lamp for the bridge was on.'], [6, 'three', 'Three weren\u2019t in the commons when that pause came: Tomek, who can\u2019t let go of his lever, and on the bridge the captain and the man on watch.'], [8, 'strip', 'At 18:24, in that pause, somebody flew down the shaft, and twenty seconds later up again.']];

/** What her paw leaves behind on the page for a moment */
function pad() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = 'rgba(74,52,36,1)'; const o = (a, b, w, h, r) => { x.beginPath(); x.ellipse(a, b, w, h, r, 0, 7); x.fill(); }; o(64, 84, 24, 19, 0); o(47, 92, 11, 11, 0); o(81, 92, 11, 11, 0); o(26, 58, 9, 13, -0.45); o(49, 36, 10, 15, -0.12); o(79, 36, 10, 15, 0.12); o(102, 58, 9, 13, 0.45); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export class When extends Scene {
  constructor(level) {
    super(level, 'when'); const G = this.game, L = level; this.jar = true; this.crew = L.crew; this.book = L.inquiry.book; this.n = NOTES.reduce((m, k, i) => (G.noted(k) ? i + 1 : m), 0); this.age = 0; this.air = []; this.miss = this.half = 0; this.rung = this.n > 5 ? ['captain', 'watch', 'tomek'].map((k) => ABOARD.indexOf(k)) : []; this.mark = 0;
    this.strip = new Strip(L); this.ink = new V(); this.glow = new Glow(L.scene, GOLD, { r: 0.42, k: 0.6, front: 0.12 }); this.glow2 = new Glow(L.scene, GOLD, { r: 0.24, k: 0.6, front: 0.1 }); this.book.more = () => (this.n > 8 ? answer() : []);
    const r = (this.ring = new THREE.Mesh(new THREE.RingGeometry(0.91, 1, 64).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.20, 0.03), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }))); r.userData.noWall = true; r.visible = false; r.renderOrder = 4; this.book.group.add(r); const t = (this.print = new THREE.Mesh(new THREE.PlaneGeometry(0.026, 0.026).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: pad(), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }))); t.userData.noWall = true; t.visible = false; t.renderOrder = 3; this.book.group.add(t);
    // The drone's strip talks like somebody, in a frame of its own
    this.paper = { who: 'strip', name: 'The strip from the survey drone', P: {}, f: { pos: HANG.clone() }, floor: Y, eyes: new V(), gaze: 0, word: 0 };
    L.log.add({ id: 'ship:when', title: 'When?', from: 'Juno', act: 'when', about: 'Somebody took the pin out of the fuel valve of Tern 1. Juno wants to know when that was.', begun: () => this.n > 0, done: () => this.n > 8, next: () => this.#next(), marks: () => this.#marks() });
  }
  get finds() { return FINDS.filter((k) => this.n >= k[0]).map(([, icon, text]) => ({ icon, text })); }
  get answer() { return this.n > 8 ? 'In the pause before he left, at 18:24. One can get from the bridge to the airlock and back while the engines rest.' : ''; }
  /** Does the girl wait for her? */
  get wants() { return [1, 3, 5, 8].includes(this.n); }
  /** Is the strip in her mouth? */
  get has() { return this.n === 8 && !this.laid; }
  /** What the engine room says, as long as she has to ring there */
  get rings() { return this.n === 4 ? SAY.tomek : null; }
  /** Against the clock: the intercom on the bridge gives her a pause whenever she likes */
  get tries() { return this.n === 6; }
  /** The level has just begun: everything in its place */
  start() { this.crew.faces.strip = STRIP; const n = this.n; this.#lines(); if (n > 3 && n < 9) this.book.sheet(this.#sheet()); else if (n > 8) { this.book.n = -1; this.book.fill(7); } if (n > 6 && n < 8) this.#comes(); if (n === 8) this.#holds(); }
  #lines() { const l = this.n && NOW.find((k) => k[0] === this.n); if (!l) return; const J = this.crew.juno; J.late = { last: l[1], more: [l[1]], float: ['I let go. That\u2019s the only thing that\u2019s still the same.'] }; J.last = l[1]; }
  #step(k, points, label, pos, word) { if (this.n >= k) return; this.n = k; this.game.note(NOTES[k - 1]); if (points) this.earn(points, label, pos); this.#calm(); this.level.log.moved('ship:when'); if (word) this.level.later(1.2, () => this.game.hud.notice({ icon: 'quest', small: 'Juno has written it down', big: word, gain: 4 })); this.#lines(); }
  #calm() { const D = this.level.drift; if (D.phase === 'way') D.t = Math.min(D.t, D.wait - 45); }
  /** What stands on her two pages by now */
  #sheet() { const n = this.n, l = [...title(), ...row(0), ...row(1), ...row(3)]; if (n > 3 || this.five) l.push(...row(2)); if (n > 3) l.push(...struck(1)); if (n > 4) ABOARD.forEach((k, i) => l.push(...someone(i))); for (const i of this.rung) l.push(...ringed(i)); if (n > 5) l.push(...crossed(ABOARD.indexOf('tomek'))); return l; }

  // ---- the page of the log
  get up() { return where(this.cat.pos.x, this.cat.pos.y + 0.3, this.cat.pos.z, 0.2) === 'bridge'; }
  #next() {
    if (this.on) return this.soul === this.paper ? 'Read the strip' : this.n === 2 || this.toward != null ? 'Listen' : 'Listen to Juno'; const D = this.level.drift, R = this.run; if (this.n === 6) return R ? (R.hit ? 'Back up the shaft, to the bridge' : 'Down the shaft, and to the hatch of the empty airlock in the cargo hold') : D.floating ? 'Wait until the engines run again. It begins on the bridge' : this.up ? 'Press the intercom next to the open hatch. As soon as nothing has weight: down to the empty airlock, touch the hatch, and back up here' : 'Take the lift to the bridge. It begins there, at the intercom next to the open hatch';
    if (D.floating) return 'Wait until the engines run again'; return ['', 'Sit down with Juno. She sits on the floor next to the door to the shaft, in the commons', 'Lie down under the long table next to the round window, in the commons, and listen', 'Go back to Juno. She sits next to the door to the shaft, in the commons', 'Ring the engine room. The telephone is on the pink wall, next to the list of dishes: bat its cord until the receiver comes off, and then meow', 'Go back to Juno. She sits next to the door to the shaft, in the commons', '', 'Look at the paper strip of the survey drone, on the gallery in front of the commons', 'Take the strip to Juno. She sits next to the door to the shaft, in the commons'][this.n];
  }
  #spot() { const J = this.crew.juno, n = this.n; if (n === 6) return this.run && !this.run.hit ? [HATCH, 'The hatch of the empty airlock'] : [CALL, 'The intercom on the bridge, next to the open hatch']; if (n === 2) return [v.copy(UNDER).setY(Y + 0.9).clone(), 'The long table next to the round window']; if (n === 4) return [this.level.toys.find((t) => t.id === 'phone').face, 'The telephone on the pink wall, next to the list of dishes']; if (n === 7) return [HANG.clone().setY(Y + 1.1), 'The survey drone, in front of the commons']; return n && n < 9 ? [v.copy(J.f.pos).setY(J.floor + 0.9).clone(), 'Juno, next to the door to the shaft'] : null; }
  #marks() { const k = this.on ? null : this.#spot(); if (!k) return []; const q = this.level.lead(...k); return [{ x: q.pos.x, y: q.pos.y, z: q.pos.z, near: this.run ? 0.8 : 1.4, label: q.label }]; }
  markers() { const k = this.on ? null : this.#spot(); if (!k) return []; const q = this.level.lead(...k); return q.label === this.level.beacon?.label ? [] : [q]; }

  // ---- what she can do
  target(p) {
    const L = this.level, n = this.n, D = L.drift; if (this.run && !this.run.hit) { const d = p.pos.distanceTo(HATCH); return d < 3 && p.host === D.paddler ? { pos: HATCH, label: 'Touch the hatch', range: 3.2, weight: -4, act: () => { p.host.goal = { at: w.copy(HATCH).addScaledVector(INTO, 0.1).clone(), t: 2.4, near: 0.3, on: () => !!this.run && !this.run.hit }; } } : null; }
    if (!n || n > 8 || p.host || this.rest > 0 || D.floating || D.phase !== 'way' || L.dinner.has || L.inquiry.has || L.lint?.has) return null; const J = this.crew.juno, flat = (q) => Math.hypot(q.x - p.pos.x, q.z - p.pos.z), here = Math.abs(p.pos.y - Y) < 0.6;
    if (!here) return null; if (n === 2) return flat(UNDER) < 2.1 ? { pos: v.copy(UNDER).setY(Y + 0.3).clone(), label: 'Lie down under the table', range: 2.3, weight: -2.5, act: () => this.#under(p) } : null;
    if (n === 7) return flat(HANG) < 2 ? { pos: HANG.clone().setY(Y + 0.6), label: 'Look at the strip', range: 2.2, weight: -2.5, act: () => this.#reads(p) } : null;
    return this.wants && flat(J.f.pos) < 2.9 ? { pos: v.copy(J.f.pos).setY(Y + 0.4).clone(), label: n === 8 ? 'Show Juno the strip' : 'Sit down with Juno', range: 3.1, weight: -2.6, act: () => this.#with(p, { 1: () => this.#asks(p), 3: () => this.#times(p), 5: () => this.#who(p), 8: () => this.#last(p) }[n]()) } : null;
  }
  #with(p, tale) { const s = this.crew.juno, at = (x, z) => s.f.world(new V(x, 0, z)); this.begin(p, s, tale, { seat: at(0.42, 1.14), by: [at(0.9, 1.3), at(-0.9, 1.3)], watch: [at(-1.0, 1.5), at(-0.2, 2.35)], shot: this.#both(s) }); this.crew.part(at(0.42, 1.14)); s.puts = 'knees'; }
  /** The two of them from the side, her knees with the notebook on them, or a place on the open pages in front of the cat. How far away */
  #both(s) { return { yaw: s.f.yaw + 1.38, pitch: 0.17, dist: 2.9, at: s.f.world(new V(0.20, 0.30, 0.55)) }; }
  #lap(s) { return { at: s.f.world(new V(0.02, 0.44, 0.24)), dist: 1.5, pitch: 0.42, yaw: s.home.yaw + 1.05 }; }
  #open(s, x, y, dist) { const q = this.book.spot(x, y, new V()); return { at: s.f.world(new V(-0.10 + q.x, 0.03, 0.67 + q.z)), dist, pitch: 1.12, yaw: s.f.yaw - 0.06 }; }

  // ---- the girl asks
  *#asks(p) {
    let go = false; yield* this.walk(p); yield wait(0.3); yield this.say([...(this.asked ? SAY.back : SAY.one), { ask: SAY.ask, answers: [{ label: 'Help her', then: () => { go = true; this.#step(2); this.level.log.follow('ship:when'); return SAY.yes; } }, { label: 'Not now', then: () => SAY.no }] }]); this.asked = true; if (!go) return; this.idle = true; yield wait(0.2);
  }

  // ---- under the long table
  #under(p) { const C = this.crew, s = C.table2; this.begin(p, s, this.#listens(p), { seat: UNDER, by: IN, watch: [at(1, 7.0, 1.0), at(0, 8.0, 0.4)], shot: { yaw: LONG + 0.34, pitch: 0.05, dist: 1.42, at: v.copy(UNDER).setY(Y + 0.27).clone() } }); C.part(UNDER); this.toward = LONG + 0.2; this.hush(true); }
  /** The three at the table look at each other, and nobody down at the cat */
  hush(on) { const C = this.crew, S = [C.cup, C.table2, C.table1]; for (const s of S) { s.shy = on; if (on) s.gaze = 0; } if (!on) { for (const s of S) s.heeds = null; return; } C.cup.heeds = C.table1.eyes.clone(); C.table1.heeds = C.cup.eyes.clone(); C.table2.heeds = C.cup.heeds.clone(); }
  *#listens(p) {
    yield* this.walk(p, UNDER, DOOR); this.posed = 'loaf'; this.eyes = v.copy(UNDER).add(w.set(Math.sin(LONG), 0, Math.cos(LONG)).multiplyScalar(3)).setY(Y + 0.5).clone(); yield wait(1.4); yield this.talk(SAY.table); this.#step(3, 1, 'Eleven minutes', p.pos.clone()); this.idle = true; yield wait(0.9);
  }

  // ---- four lines, and one of them is wrong
  *#times(p) {
    const s = this.crew.juno, B = this.book; let ok = false; const long = (t) => ({ ask: t, answers: SAY.times.map((label, i) => ({ label, then: () => { ok = i === 1; return ok ? null : [long(SAY.sure)]; } })) });
    yield* this.walk(p); this.five = false; if (this.sheeted) B.sheet(this.#sheet()); else { B.leaf(() => B.sheet(this.#sheet())); this.sheeted = true; } this.look(this.#lap(s)); yield () => !B.busy; yield wait(0.7); yield this.say([...SAY.copied, long(SAY.long)]); if (!ok) return;
    yield this.say(SAY.five.slice(0, 1)); B.writes(row(2)); yield () => !B.busy; this.five = true; yield this.say(SAY.five.slice(1)); s.puts = 'show'; this.game.audio.rustle?.(0.06); this.look(this.#open(s, 84, 106, 0.47)); yield wait(1.3); yield this.say(SAY.look.slice(0, 1));
    ok = false; yield* this.#picks(p, SAY.look[1], [0, 1, 2, 3].map((i) => ({ at: [84, low(i) - 5], r: [62, 10.5], label: `Put a paw on ${['18:40', '18:52', '19:05', '19:16'][i]}`, says: SAY.lines[i], then: () => { ok = i === 1; } })), 1, () => ok);
    this.eyes = null; this.look(this.#both(s)); yield this.say(SAY.hand); s.puts = 'knees'; this.look(this.#lap(s)); yield wait(1.4); B.writes(struck(1)); yield () => !B.busy; this.#step(4, 2, 'One line isn\u2019t true', s.f.world(new V(0, 0.8, 0.3)), 'A wrong line in the ship\u2019s log'); this.look(this.#both(s)); yield this.say(SAY.wrong); yield wait(0.4); yield this.say(SAY.ring); this.idle = true;
  }
  /** She puts her paw on something on the page, until `done`. spots: [{ at, r, label, says, then }] in millimeters. cols: how many stand next to each other */
  *#picks(p, ask, spots, cols, done) {
    const s = this.crew.juno, R = this.ring, I = this.ink, lay = () => { const k = spots[this.mark]; this.book.spot(k.at[0], k.at[1], I); this.eyes = s.f.world(new V(-0.10 + I.x, 0.02, 0.67 + I.z)); }; this.mark = clamp(this.mark, 0, spots.length - 1); this.picks = true; lay(); this.book.spot(...spots[this.mark].at, R.position); R.scale.set(spots[0].r[0] / 1000, 1, spots[0].r[1] / 1000); R.visible = true; R.material.opacity = 0; this.game.hud.hint(cols > 1 ? 'W A S D goes from one to the next, and a click puts her paw there' : 'W and S go from line to line, and a click puts her paw there', 5); yield this.say([ask], null, { last: 'Choose' });
    while (!done()) {
      let push = [1, 1], t = 0; yield (dt, input) => { // one step for each press of a key
        t += dt; const m = input.move, x = Math.abs(m.x) > 0.5 ? Math.sign(m.x) : 0, y = Math.abs(m.y) > 0.5 ? Math.sign(m.y) : 0, n = spots.length, z = Math.sign(input.zoom || 0); let k = this.mark; if (y && y !== push[1]) { const to = k - y * cols; if (to >= 0 && to < n) k = to; else if (to >= n && Math.floor(k / cols) < Math.floor((n - 1) / cols)) k = n - 1; } if (x && x !== push[0] && cols > 1 && Math.floor((k + x) / cols) === Math.floor(k / cols) && k + x < n && k + x >= 0) k += x; if (z) k = clamp(k + z, 0, n - 1); push = [x, y];
        if (k !== this.mark) { this.mark = k; this.game.audio.tick(1); lay(); } if (this.game.state === 'play') this.game.hud.prompt(spots[k].label); this.idle = t > 12; if (t < 0.25 || !input.hit('act')) return false; this.idle = false; p.swat(); return true;
      }; yield wait(0.18); this.level.sound.tap(); const k = spots[this.mark]; this.print.position.copy(I); this.print.rotation.y = -0.25 + (this.mark % 3) * 0.2; this.stamp = 3.2; yield wait(0.45); k.then?.(); if (k.says) yield this.say([k.says], null, { last: 'Continue' });
    } R.visible = false; this.picks = false;
  }

  // ---- the telephone (phone.js)
  rang() { if (this.n !== 4) return; const f = this.level.toys.find((t) => t.id === 'phone'); this.#step(5, 1, 'It wasn\u2019t his pause', f.face.clone(), 'Somebody rang from the bridge'); this.book.sheet(this.#sheet()); }

  // ---- who was not there
  *#who(p) {
    const s = this.crew.juno, B = this.book, J = SAY.away; yield* this.walk(p); yield wait(0.3); yield this.say(SAY.heard); this.sheeted = true; s.puts = 'show'; this.game.audio.rustle?.(0.06); this.look(this.#open(s, 231, 118, 0.43)); yield wait(1.3);
    const names = (k) => (k === 'tomek' ? 'the man with the lever' : this.crew[k].name.replace(/^The /, 'the ')); if (!this.rung.length) this.mark = 0; yield* this.#picks(p, SAY.who[0], ABOARD.map((k, i) => { const [x, y] = spot(i); return { at: [x, y + 1], r: [13.6, 23], label: `Put a paw on ${names(k)}`, get says() { return this.old ? SAY.once : J[k] || SAY.here[k]; }, then: J[k] ? () => { this.old = this.rung.includes(i); if (this.old) return; this.rung.push(i); B.sheet(this.#sheet()); this.game.audio.hiss({ f0: 3300, f1: 2700, t: 0.3, g: 0.02, q: 1.1 }); } : null }; }), COLS, () => this.rung.length > 2);
    this.eyes = null; this.look(this.#both(s)); yield this.say(SAY.two.slice(0, 1)); s.puts = 'knees'; this.#step(6, 2, 'Two are left', s.f.world(new V(0, 0.8, 0.3)), 'Three weren\u2019t there'); B.sheet(this.#sheet()); yield this.say([...SAY.two.slice(1), ...SAY.can]); this.idle = true;
  }

  // ---- from the bridge to the airlock and back
  #race(dt) {
    const D = this.level.drift, H = this.game.hud, p = this.cat, R = this.run; if (!R) { if (this.n === 6 && D.phase === 'drift' && !this.ran) { this.ran = true; if (this.up && D.t < 2) { this.run = { hit: 0 }; D.more = 20; this.level.log.follow('ship:when'); } } else if (D.phase === 'way') this.ran = false; return; }
    const t = D.t, drift = D.phase === 'drift', end = () => { this.run = null; H.timer(null); }; this.crew.quiet = Math.max(this.crew.quiet, 1.5); if (drift) H.timer(D.left / (TIMES.float + D.more), Math.ceil(D.left), R.hit ? 'Back up to the bridge' : 'Down to the empty airlock'); if (!R.hit && drift && w.copy(HATCH).addScaledVector(INTO, 0.35).distanceTo(v.copy(p.pos).setY(p.pos.y + 0.3)) < 0.95) { R.hit = t; if (p.host?.goal) p.host.goal = null; p.swat(); this.level.sound.hatch(); this.air.push(SAY.touch); this.game.audio.tone({ f: 880, t: 0.2, g: 0.04, wet: 1 }); }
    if (drift && R.hit && this.up) { end(); this.#ran(SAY.done(Math.ceil(t))); return; } if (drift) return; end(); if (R.hit) this.half++; this.miss++; const n = Math.ceil(R.hit); if (this.half > 1 && R.hit) this.#ran(SAY.twice(n)); else if (this.miss > 2) this.#ran(SAY.leave); else this.air.push(R.hit ? SAY.half(n) : SAY.none);
  }
  #ran(text) { this.air = [text, SAY.drone]; this.#step(7, 2, 'It can be done', this.cat.pos.clone(), 'It takes less than a pause'); this.#comes(); }
  /** She talks over the loudspeaker, or through the room if the cat is in the commons. One sentence after the other */
  #talks(dt) {
    if (!this.air.length || this.on) return; const C = this.crew, G = this.game, J = C.juno; C.quiet = Math.max(C.quiet, 1); if ((this.gap = (this.gap || 0) - dt) > 0 || G.state !== 'play' || G.hud.open || C.busy || (this.air[0] !== SAY.touch && C.list.some((s) => s.word > 0))) return; const text = this.air.shift(), q = this.cat.pos; if (Math.abs(q.y - J.floor) < 2 && Math.hypot(q.x, q.z) > 3.7) { this.gap = J.say(text) + 0.8; J.gaze = 4; } else { if (!this.loud) this.level.sound.speaker(); this.loud = this.air.length > 0; const t = Math.max(1.6, G.audio.murmur(text, J.P.voice, true)); G.hud.say('Juno, over the loudspeaker', text, t + 2.8, { portrait: C.faces.juno }); this.gap = t + 1.2; } C.quiet = Math.max(C.quiet, this.gap + 1);
  }

  // ---- the strip
  /** The drone comes over to the gallery, and a little of its strip hangs out */
  #comes() { const D = this.level.toys.find((t) => t.id === 'dot'); if (!D) return; D.faces = HANG.clone().addScaledVector(SEE, 3); D.stay = HANG.clone().setY(HANG.y + 0.14); this.strip.hang(HANG, FACE, Y); }
  #reads(p) { const s = this.paper, seat = v.copy(HANG).addScaledVector(SEE, 0.40).setY(Y).add(w.set(-SEE.z, 0, SEE.x).multiplyScalar(-0.46)).clone(); s.eyes.copy(HANG).setY(Y + 0.62); this.begin(p, s, this.#pulls(p), { seat, watch: [new V(1.0, Y, 2.65), new V(1.8, Y, 2.1)], shot: { yaw: FACE - 0.16, pitch: 0.06, dist: 0.82, at: v.copy(HANG).setY(Y + 0.56).clone() } }); }
  *#pulls(p) {
    const S = this.strip; yield* this.walk(p); yield wait(0.2); yield this.say(SAY.strip, (t) => { const i = SAY.strip.indexOf(t); S.pull(i); p.swat(); this.game.audio.rustle?.(0.05); }, { next: 'Pull on the strip', last: 'Take it along' }); p.swat(); this.level.sound.tap(); this.game.audio.rustle?.(0.12); this.#step(8, 1, 'Somebody flew past here', HANG.clone(), null); this.#holds(); this.idle = true; yield wait(0.7);
  }
  /** It is in her mouth, and the drone goes back to where it hangs */
  #holds() { const D = this.level.toys.find((t) => t.id === 'dot'), M = this.strip.piece; this.strip.tear(); if (D) D.stay = null; this.strip.bend(0); const h = this.cat.model.bones?.head; if (!h) return; h.add(M); M.position.set(0, -0.014, 0.112); M.rotation.set(0.9, 0, 0); M.scale.setScalar(0.72); M.visible = true; this.laid = false; }

  // ---- when
  *#last(p) {
    const s = this.crew.juno, B = this.book, M = this.strip.piece; yield* this.walk(p); if (B.n > 0) B.sheet(this.#sheet()); yield this.say(SAY.what); s.puts = 'show'; this.game.audio.rustle?.(0.06); this.look(this.#open(s, 226, 104, 0.84)); yield wait(1.2); this.eyes = s.f.world(new V(0, 0.02, 0.67)); yield this.choose('Put it down');
    // Out of her mouth and onto the page
    p.swat(); this.laid = true; B.group.attach(M); const from = M.position.clone(), q0 = M.quaternion.clone(), s0 = M.scale.x, to = B.spot(230, 100, new V()).setY(0.014), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI / 2 + 0.12, 0)); let k = 0; this.game.audio.rustle?.(0.1); yield (dt) => { k = Math.min(1, k + dt / 0.6); const u = smooth(0, 1, k); M.position.lerpVectors(from, to, u); M.position.y += Math.sin(u * PI) * 0.05; M.scale.setScalar(lerp(s0, 0.84, u)); M.quaternion.slerpQuaternions(q0, q1, u); this.strip.bend(u); return k >= 1; }; this.strip.flat = null; this.strip.bend(1); this.look(this.#open(s, 214, 150, 0.60)); yield wait(0.6);
    yield this.say(SAY.read); M.visible = false; s.puts = 'knees'; this.eyes = null; this.game.audio.rustle?.(0.08); this.look(this.#lap(s)); yield wait(1.5); B.leaf(() => { B.n = -1; B.fill(7); }, true); yield () => !B.busy; yield wait(0.5); B.writes(answer()); yield () => !B.busy; yield wait(0.5); s.puts = 'show'; this.game.audio.rustle?.(0.05); this.look(this.#open(s, 212, 72, 0.36)); yield wait(3.2); s.puts = 'knees'; this.look(this.#both(s)); yield wait(0.5); yield this.say(SAY.thanks); this.#step(9, 1, 'When', s.f.world(new V(0, 0.8, 0.3)), 'The first answer'); this.level.log.ended('ship:when'); this.idle = true; yield () => false;
  }

  /** She has got up. What was half done is as it was before */
  left() { const B = this.book, n = this.n, s = this.crew.juno; this.hush(false); this.ring.visible = this.print.visible = false; this.stamp = 0; s.puts = 'knees'; if (this.laid && n === 8) this.#holds(); if (n === 3 || (n > 3 && n < 9)) { if (this.sheeted || n > 3) { this.five = false; B.sheet(this.#sheet()); } } else if (n > 8) { B.n = -1; B.fill(7); } }
  #calls() {
    this.n = 1; this.game.note(NOTES[0]); this.#lines(); const L = this.level, J = this.crew.juno, q = this.cat.pos; this.air.push(Math.abs(q.y - J.floor) < 2 && Math.hypot(q.x, q.z) > 3.7 ? SAY.call : SAY.radio); L.activities.push(CARD()); L.log.all = null; L.log.began('ship:when'); if (!L.log.followed) L.log.follow('ship:when');
  }
  update(dt) {
    super.update(dt); const L = this.level, G = this.game, I = L.inquiry, D = L.drift, play = G.state === 'play', p = this.cat;
    if (!this.n && play) { const ok = I.n > 6 && !I.on && !p.host && !L.dinner.has && !L.lint?.has && this.crew.free && D.phase === 'way' && D.left > 20; if (I.n > 6) this.age += ok ? dt : 0; if (this.age > 60) this.#calls(); }
    if (play) { this.#race(dt); this.#talks(dt); } this.strip.update(dt); if (this.ring.visible) { const R = this.ring; R.material.opacity = damp(R.material.opacity, this.tell.on ? 0.25 : 0.75 + 0.2 * Math.sin(L.time * 4), 8, dt); R.position.lerp(this.ink, 1 - Math.exp(-14 * dt)); } if (this.stamp > 0) { this.stamp -= dt; this.print.material.opacity = 0.62 * smooth(0, 1.4, this.stamp); this.print.visible = this.stamp > 0; }
    const alone = !this.on && deckAt(p.pos.y + 0.3); this.glow.at(HATCH, !!this.run && !this.run.hit, dt); this.glow2.at(w.copy(HANG).setY(HANG.y - 0.05), this.n === 7 && !!alone && alone.y === Y, dt);
  }
}
/** In the list of what there is to do, as soon as she has been asked */
export const CARD = () => ({ id: 'when', name: 'When?', hint: 'Juno sits in the commons, on the floor next to the door to the shaft', cap: 10, got: 0 });
