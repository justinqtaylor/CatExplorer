import * as THREE from 'three';
import { GOLD, Glow } from '../beach/glow.js';
import { wait } from './scene.js';
import { PageScene } from './page.js';
import { DECK, deckAt, where } from './plan.js';
import { place } from './furnish.js';
import { TIMES } from './drift.js';
import { STRIP } from './cameos.js';
import { Strip } from './strip.js';
import { ABOARD, COLS, answer, crossed, low, ringed, row, someone, spot, struck, ticked, title } from './drawn.js';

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
  call: 'I know where to start. Can you come here?', radio: 'This is Juno. I know where to start. Can the cat come to the commons?',
  one: ['When, how and why. Let\u2019s start with when, because that\u2019s the easiest one. It\u2019s just a number.', 'Some of them are sitting at the long table, talking about Matti, but when I come over, they start talking about the soup.', 'But nobody ever looks under the table.'], back: ['They\u2019re still sitting at the long table.'],
  ask: 'Will you lie down under it and listen? When you come back, I\u2019ll ask you about it, and you can show me with your paw.', yes: ['Thank you. It\u2019s the long table next to the round window.', 'While you\u2019re there, I\u2019ll copy the times from the ship\u2019s log.'], no: ['Okay, they\u2019ll be sitting there for a while.'],
  table: [['table2', 'We could hear him on the radio, and he was almost home.'], ['cup', 'Eleven minutes.'], ['table1', 'What do you mean, eleven minutes?'], ['cup', 'That\u2019s how long it was from his voice to the light. I always count.'], ['table2', 'Drink your tea.'], ['cup', 'And the pause before he left came way too early. I counted that, too.'], ['table1', 'Then ask Tomek, down in the engine room. He\u2019s the one who rests the engines.'], ['cup', 'Tomek\u2019s never early.'], ['table2', 'Shh, the girl\u2019s looking over here.']],
  copied: ['I\u2019ve copied everything from the ship\u2019s log. There\u2019s just one line I can\u2019t fill in.', 'Matti talked to us over my radio, but I don\u2019t know what time it was, because I was just listening and didn\u2019t look at the clock.'], long: 'How long was it from his voice to the light?', times: ['Five minutes', 'Eleven minutes', 'Twenty minutes'], sure: 'Hm, that doesn\u2019t fit with how far away he was. Try again, how long was it?',
  five: ['Eleven minutes. And the light was at sixteen minutes past seven.', 'So he talked to us at five past seven.'], look: ['Now look at all four lines, because I think one of them isn\u2019t true.', 'Which one? Put your paw on it.'],
  lines: ['No, that one\u2019s true. I was at the window when he left, and he winked twice.', null, 'No, that one\u2019s true. I was holding the radio, and you just told me the time.', 'No, that one\u2019s true, because I saw the light myself.'],
  hand: ['That one! The log says he stopped answering at eight minutes to seven, and that nobody heard from him after that.', 'But we did hear from him, at five past seven. I was holding the radio!'], wrong: ['So somebody wrote that down wrong, and maybe even on purpose.', 'And the pause that came too early isn\u2019t in the log at all.'],
  ring: ['Tomek\u2019s the one who rests the engines. When I call him, he just tells me to go to bed.', 'Will you call him? The telephone\u2019s on the pink wall, next to the list of dishes. When he answers, just meow.'],
  tomek: [['Engine room.', 'Is that the cat again? Say something, so I know it\u2019s you.'], ['It is you. And I bet the girl who can\u2019t sleep is right there with you.', 'You want to know about the pause before Matti left, don\u2019t you? I\u2019ve been thinking about it all evening.', 'That pause wasn\u2019t my idea. Somebody pressed the button for it, up on the bridge. There\u2019s a light down here that shows me where a call comes from.', 'They didn\u2019t say a word. I thought it was meant as a surprise for Matti, so I pulled the lever.', 'Tell the girl I\u2019m sorry, I should\u2019ve asked who it was. Good night, you two.']],
  heard: ['I could hear him from here, so the call came from the bridge.', 'But almost everybody was down here with us, to say goodbye to Matti.', 'I\u2019ve drawn everybody on our shift. The others were in their cabins, and Hana was in the garden. They all called in during that pause, and Noor says nobody was missing.'], who: ['Who wasn\u2019t here in the commons when that pause came? Put your paw on them.'],
  here: { renzo: 'He was here, and he held the lid on the pot.', walk2: 'She was here, and she held on to the sofa.', juno: 'That\u2019s me! I was here, and I let go, like always.', chess: 'She was here, at the chessboard.', cup: 'He was here, and he said the pause came early.', matti: 'He was here, saying goodbye.', table2: 'She was here, and she never lets go.', table1: 'He was here, and he held on to the table.', sofa: 'She was here, on the sofa.', bench: 'He was here, because he\u2019d just come up for the soup.', rack: 'She was here. She was holding on to the sofa and counting.', walk1: 'He was here, and he held on to the other sofa.' },
  away: { captain: 'Right, she wasn\u2019t here. She was on the bridge, and talked to us over the loudspeaker.', watch: 'Right, he wasn\u2019t here. Somebody always has to keep watch on the bridge.', tomek: 'Right, he wasn\u2019t here. If he lets go of his lever, the engines won\u2019t come back on.' }, once: 'You\u2019ve already picked that one.',
  two: ['That\u2019s three. But Tomek had his hand on the lever the whole time, so it can\u2019t have been him.', 'That leaves two.', 'And I\u2019ve known both of them my whole life.'], can: ['But they were up on the bridge, and Tern 1 was all the way down in the cargo hold. And a pause only lasts seventy-five seconds.', 'Can anybody get all the way down there and back up again that fast?', 'You\u2019re better at floating than any of us. Will you try it? Press the intercom on the bridge, touch the hatch of the empty airlock, and go back up to the bridge.', 'I\u2019ll listen, and I\u2019ll count the seconds.'],
  touch: 'That was the hatch! Now back up!', done: (n) => `Stop, ${n} seconds! With hands it\u2019s even faster, so it can be done.`, none: 'The engines are back on. That\u2019s okay, you can try as often as you like. Push off from the walls, it\u2019s faster than paddling.', half: (n) => `You touched the hatch after ${n} seconds, so that was close! Try it again, if you like.`,
  twice: (n) => `${n} seconds, and that\u2019s only the way down. But you\u2019ve only got paws. A person can pull on the rail, and that\u2019s a lot faster. So it can be done.`, leave: 'You can stop now. Dario says he did it once, on a bet: down and back up again in one pause. So it can be done.',
  drone: 'There\u2019s a drone in front of the commons that measures the shaft, day and night, so it must\u2019ve seen you. Can you look at its paper strip?',
  strip: ['The line shows how wide the shaft is. It gets narrower whenever somebody flies past. These two spots are the cat, on her way down and on her way up.', 'Before that, the line\u2019s straight for hours. Nobody flew past, because everybody takes the lift.', 'Then there\u2019s 18:24, in the pause that came too early. For one second, the shaft is half a meter narrower. And twenty seconds later it happens again.'],
  what: ['What have you got there?'], read: ['That\u2019s from the drone. Look, twenty-four minutes past six, and that\u2019s the pause that came too early.', 'The shaft got half a meter narrower for one second. That\u2019s about as wide as a person.', 'So somebody flew down, and twenty seconds later they flew back up.', 'When Dario came up for the soup, the pin was still in. So that\u2019s when it was taken.'],
  thanks: ['Now I know when, and that\u2019s one question out of three.', 'One of the two people on the bridge wasn\u2019t in their chair. I\u2019m not telling anybody yet. First I want to know how, and why.', 'Dario says there\u2019s air for days in an escape pod. And the radio\u2019s clicked four more times.', 'Thank you. I\u2019ll call you when I know what to do next.'],
};
/** What the girl says now and then, from which step on */
const NOW = [[1, 'Can you come here for a moment?'], [2, 'I\u2019m copying the times. It\u2019s the long table next to the round window.'], [3, 'Come here, please, I have to ask you something.'], [4, 'The telephone is right over there, on the pink wall.'], [5, 'Come here, please, I\u2019ve drawn everybody.'], [6, 'I\u2019ll count for you, and you have to start on the bridge.'], [7, 'The drone is right outside, on the other side of this wall.'], [8, 'What have you got there?'], [9, 'Now I know when, but I still don\u2019t know how and why.']];
/** What the pause menu says */
const FINDS = [[4, 'clock', 'The ship\u2019s log says nobody heard from Tern 1 after 18:52. But Matti talked to everybody at 19:05, eleven minutes before the light.'], [5, 'phone', 'The pause before Matti left came too early. Somebody on the bridge had asked the engine room for it.'], [6, 'three', 'Three people weren\u2019t in the commons when that pause came: Tomek, who can\u2019t let go of his lever, and the captain and the man on watch, who were on the bridge.'], [8, 'strip', 'At 18:24, in that pause, somebody flew down the shaft, and twenty seconds later they flew back up.']];

export class When extends PageScene {
  constructor(level) {
    super(level, 'when'); const G = this.game, L = level; this.n = NOTES.reduce((m, k, i) => (G.noted(k) ? i + 1 : m), 0); this.age = 0; this.air = []; this.miss = this.half = 0; this.rung = this.n > 5 ? ['captain', 'watch', 'tomek'].map((k) => ABOARD.indexOf(k)) : []; this.were = []; /* who was there, as far as she has asked */
    this.strip = new Strip(L); this.glow = new Glow(L.scene, GOLD, { r: 0.42, k: 0.6, front: 0.12 }); this.glow2 = new Glow(L.scene, GOLD, { r: 0.24, k: 0.6, front: 0.1 });
    // The drone's strip talks like somebody, in a frame of its own
    this.paper = { who: 'strip', name: 'The strip from the survey drone', P: {}, f: { pos: HANG.clone() }, floor: Y, eyes: new V(), gaze: 0, word: 0 };
    const W = this; L.log.add({ id: 'ship:when', main: true, title: 'When was the pin taken?', from: 'Juno', act: 'when', get about() { return W.answer || 'Somebody took the pin out of the fuel valve of Tern 1. Juno wants to know when it happened.'; }, begun: () => this.n > 0, done: () => this.n > 8, next: () => this.#next(), marks: () => this.#marks() });
  }
  get finds() { return FINDS.filter((k) => this.n >= k[0]).map(([, icon, text]) => ({ icon, text })); }
  get answer() { return this.n > 8 ? 'In the pause before Matti left, at 18:24. You can get from the bridge to the airlock and back while the engines rest.' : ''; }
  /** What is written in the notebook */
  get inks() { return this.n > 8 ? answer() : []; }
  /** What the girl is looking for now, for the page in the menu */
  get seeks() { return ['When did somebody take the pin? Juno\u2019s thinking about where to start, and then she\u2019ll call.', 'When did somebody take the pin? Juno\u2019s ready to start, and she\u2019s sitting next to the door to the shaft, in the commons.', 'What are they saying about Matti\u2019s flight? They\u2019re sitting at the long table next to the round window, in the commons.', 'One line in the ship\u2019s log isn\u2019t true. Juno\u2019s sitting next to the door to the shaft, in the commons.', 'Who asked for the pause that came too early? Tomek in the engine room might know. The telephone\u2019s on the pink wall, next to the list of dishes.', 'Who wasn\u2019t in the commons when that pause came? Juno\u2019s drawn everybody. She\u2019s sitting next to the door to the shaft, in the commons.', 'Can anybody get from the bridge to the empty airlock and back in one pause? Start on the bridge, at the intercom next to the open hatch.', 'Did anybody see it? The survey drone measures the shaft, day and night. It\u2019s at the gallery in front of the commons.', 'What does the strip from the survey drone say? Juno\u2019s sitting next to the door to the shaft, in the commons.'][this.n] || ''; }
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
  #lines() { const l = this.n && NOW.find((k) => k[0] === this.n); if (!l) return; const J = this.crew.juno; J.late = { last: l[1], more: [l[1]], float: ['I let go, like always.'] }; J.last = l[1]; }
  #step(k, points, label, pos, word) { if (this.steps(NOTES, 'ship:when', k, points, label, pos, word)) this.#lines(); }
  /** What stands on her two pages by now */
  #sheet() { const n = this.n, l = [...title(), ...row(0), ...row(1), ...row(3)]; if (n > 3 || this.five) l.push(...row(2)); if (n > 3) l.push(...struck(1)); if (n > 4) ABOARD.forEach((k, i) => l.push(...someone(i))); for (const i of this.rung) l.push(...ringed(i)); if (n === 5) for (const i of this.were) l.push(...ticked(i)); if (n > 5) l.push(...crossed(ABOARD.indexOf('tomek'))); return l; }

  // ---- the page of the log
  get up() { return where(this.cat.pos.x, this.cat.pos.y + 0.3, this.cat.pos.z, 0.2) === 'bridge'; }
  /** As high as the bridge, and be it in the open hatch or in the shaft: from there she may start, and there she has arrived */
  get high() { return this.cat.pos.y > DECK.bridge.y - 0.6; }
  #next() {
    if (this.on) return this.soul === this.paper ? 'Read the strip' : this.n === 2 || this.toward != null ? 'Listen' : 'Listen to Juno'; const D = this.level.drift, R = this.run; if (this.n === 6) return R ? (R.hit ? 'Back up the shaft, to the bridge' : 'Down the shaft, and to the hatch of the empty airlock in the cargo hold') : D.floating ? 'Wait until the engines are back on, and then start on the bridge' : this.up ? 'Press the intercom next to the open hatch. As soon as everything floats, fly down to the empty airlock, touch its hatch, and come back up here' : 'Take the lift to the bridge and start there, at the intercom next to the open hatch';
    if (D.floating) return 'Wait until the engines are back on'; return ['', 'Sit down with Juno. She\u2019s sitting on the floor next to the door to the shaft, in the commons', 'Lie down under the long table next to the round window, in the commons, and listen', 'Go back to Juno. She\u2019s sitting next to the door to the shaft, in the commons', 'Call the engine room. The telephone\u2019s on the pink wall, next to the list of dishes. Bat the cord until the receiver comes off, and then meow', 'Go back to Juno. She\u2019s sitting next to the door to the shaft, in the commons', '', 'Look at the paper strip of the survey drone, on the gallery in front of the commons', 'Take the strip to Juno. She\u2019s sitting next to the door to the shaft, in the commons'][this.n];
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
    return this.wants && flat(J.f.pos) < 2.9 ? { pos: v.copy(J.f.pos).setY(Y + 0.4).clone(), label: n === 8 ? 'Show Juno the strip' : 'Sit down with Juno', range: 3.1, weight: -2.6, act: () => this.with(p, { 1: () => this.#asks(p), 3: () => this.#times(p), 5: () => this.#who(p), 8: () => this.#last(p) }[n]()) } : null;
  }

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
    yield* this.walk(p); this.five = false; if (this.sheeted) B.sheet(this.#sheet()); else { B.leaf(() => B.sheet(this.#sheet())); this.sheeted = true; } this.look(this.lap(s)); yield () => !B.busy; yield wait(0.7); yield this.say([...SAY.copied, long(SAY.long)]); if (!ok) return;
    yield this.say(SAY.five.slice(0, 1)); B.writes(row(2)); yield () => !B.busy; this.five = true; yield this.say(SAY.five.slice(1)); s.puts = 'show'; this.game.audio.rustle?.(0.06); this.look(this.open(s, 84, 106, 0.47)); yield wait(1.3); yield this.say(SAY.look.slice(0, 1));
    ok = false; yield* this.picks_(p, SAY.look[1], [0, 1, 2, 3].map((i) => ({ at: [84, low(i) - 5], r: [62, 10.5], label: `Put a paw on ${['18:40', '18:52', '19:05', '19:16'][i]}`, says: SAY.lines[i], then: () => { ok = i === 1; } })), 1, () => ok);
    this.eyes = null; this.look(this.both(s)); yield this.say(SAY.hand); s.puts = 'knees'; this.look(this.lap(s)); yield wait(1.4); B.writes(struck(1)); yield () => !B.busy; this.#step(4, 2, 'One line isn\u2019t true', s.f.world(new V(0, 0.8, 0.3)), 'A wrong line in the ship\u2019s log'); this.look(this.both(s)); yield this.say(SAY.wrong); yield wait(0.4); yield this.say(SAY.ring); this.idle = true;
  }

  // ---- the telephone (phone.js)
  rang() { if (this.n !== 4) return; const f = this.level.toys.find((t) => t.id === 'phone'); this.#step(5, 1, 'It wasn\u2019t Tomek\u2019s idea', f.face.clone(), 'The call came from the bridge'); this.book.sheet(this.#sheet()); }

  // ---- who was not there
  *#who(p) {
    const s = this.crew.juno, B = this.book, J = SAY.away; yield* this.walk(p); yield wait(0.3); yield this.say(SAY.heard); this.sheeted = true; s.puts = 'show'; this.game.audio.rustle?.(0.06); this.look(this.open(s, 231, 118, 0.43)); yield wait(1.3);
    const names = (k) => (k === 'tomek' ? 'the man with the lever' : this.crew[k].name.replace(/^The /, 'the ')); if (!this.rung.length) this.mark = 0; yield* this.picks_(p, SAY.who[0], ABOARD.map((k, i) => { const [x, y] = spot(i); return { at: [x, y + 1], r: [13.6, 23], label: `Put a paw on ${names(k)}`, get says() { return this.old ? SAY.once : J[k] || SAY.here[k]; }, then: J[k] ? () => { this.old = this.rung.includes(i); if (this.old) return; this.rung.push(i); B.sheet(this.#sheet()); this.game.audio.hiss({ f0: 3300, f1: 2700, t: 0.3, g: 0.02, q: 1.1 }); } : () => { if (this.were.includes(i)) return; this.were.push(i); B.sheet(this.#sheet()); this.game.audio.hiss({ f0: 3300, f1: 2700, t: 0.14, g: 0.02, q: 1.1 }); } }; }), COLS, () => this.rung.length > 2);
    this.eyes = null; this.look(this.both(s)); yield this.say(SAY.two.slice(0, 1)); s.puts = 'knees'; this.#step(6, 2, 'Two are left', s.f.world(new V(0, 0.8, 0.3)), 'Three weren\u2019t there'); B.sheet(this.#sheet()); yield this.say([...SAY.two.slice(1), ...SAY.can]); this.idle = true;
  }

  // ---- from the bridge to the airlock and back
  #race(dt) {
    const D = this.level.drift, H = this.game.hud, p = this.cat, R = this.run; if (!R) { if (this.n === 6 && D.phase === 'drift' && !this.ran) { this.ran = true; if (this.high && D.t < 2) { this.run = { hit: 0 }; D.more = 30; this.level.log.follow('ship:when'); } } else if (D.phase === 'way') this.ran = false; return; }
    const t = D.t, drift = D.phase === 'drift', end = () => { this.run = null; H.timer(null); }; this.crew.quiet = Math.max(this.crew.quiet, 1.5); if (drift) H.timer(D.left / (TIMES.float + D.more), Math.ceil(D.left), R.hit ? 'Back up to the bridge' : 'Down to the empty airlock'); if (!R.hit && drift && w.copy(HATCH).addScaledVector(INTO, 0.35).distanceTo(v.copy(p.pos).setY(p.pos.y + 0.3)) < 0.95) { R.hit = t; if (p.host?.goal) p.host.goal = null; p.swat(); this.level.sound.hatch(); this.air.push(SAY.touch); this.game.audio.tone({ f: 880, t: 0.2, g: 0.04, wet: 1 }); }
    if (drift && R.hit && this.high) { end(); this.#ran(SAY.done(Math.ceil(t))); return; } if (drift) return; end(); if (R.hit) this.half++; this.miss++; const n = Math.ceil(R.hit); if (this.half > 1 && R.hit) this.#ran(SAY.twice(n)); else if (this.miss > 2) this.#ran(SAY.leave); else this.air.push(R.hit ? SAY.half(n) : SAY.none);
  }
  #ran(text) { this.air = [text, SAY.drone]; this.#step(7, 2, 'It can be done', this.cat.pos.clone(), 'One pause is long enough'); this.#comes(); }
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
    const s = this.crew.juno, B = this.book, M = this.strip.piece; yield* this.walk(p); if (B.n > 0) B.sheet(this.#sheet()); yield this.say(SAY.what); s.puts = 'show'; this.game.audio.rustle?.(0.06); this.look(this.open(s, 226, 104, 0.84)); yield wait(1.2); this.eyes = s.f.world(new V(0, 0.02, 0.67)); yield this.choose('Put it down');
    // Out of her mouth and onto the page
    this.laid = true; yield* this.lays(M, 230, 100, { turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI / 2 + 0.12, 0)), size: 0.84, each: (u) => this.strip.bend(u) }); this.strip.flat = null; this.strip.bend(1); this.look(this.open(s, 214, 150, 0.60)); yield wait(0.6);
    yield this.say(SAY.read); M.visible = false; s.puts = 'knees'; this.eyes = null; this.game.audio.rustle?.(0.08); this.look(this.lap(s)); yield wait(1.5); B.leaf(() => { B.n = -1; B.fill(7); }, true); yield () => !B.busy; yield wait(0.5); B.writes(answer()); yield () => !B.busy; yield wait(0.5); s.puts = 'show'; this.game.audio.rustle?.(0.05); this.look(this.open(s, 212, 72, 0.36)); yield wait(3.2); s.puts = 'knees'; this.look(this.both(s)); yield wait(0.5); yield this.say(SAY.thanks); this.#step(9, 1, 'When', s.f.world(new V(0, 0.8, 0.3)), 'The first answer'); this.level.log.ended('ship:when'); this.idle = true; yield () => false;
  }

  /** She has got up. What was half done is as it was before */
  left() { const B = this.book, n = this.n, s = this.crew.juno; this.hush(false); this.clears(); s.puts = 'knees'; if (this.laid && n === 8) this.#holds(); if (n === 3 || (n > 3 && n < 9)) { if (this.sheeted || n > 3) { this.five = false; B.sheet(this.#sheet()); } } else if (n > 8) { B.n = -1; B.fill(7); } }
  #calls() {
    this.n = 1; this.game.note(NOTES[0]); this.#lines(); const L = this.level, J = this.crew.juno, q = this.cat.pos; this.air.push(Math.abs(q.y - J.floor) < 2 && Math.hypot(q.x, q.z) > 3.7 ? SAY.call : SAY.radio); L.activities.push(CARD()); L.log.all = null; L.log.began('ship:when'); if (!L.log.followed) L.log.follow('ship:when');
  }
  update(dt) {
    super.update(dt); const L = this.level, G = this.game, I = L.inquiry, D = L.drift, play = G.state === 'play', p = this.cat;
    if (!this.n && play) { const ok = I.n > 6 && !I.on && !p.host && !L.dinner.has && !L.lint?.has && this.crew.free && D.phase === 'way' && D.left > 20; if (I.n > 6) this.age += ok ? dt : 0; if (this.age > 15) this.#calls(); }
    if (play) { this.#race(dt); this.#talks(dt); } this.strip.update(dt); this.paws(dt);
    const alone = !this.on && deckAt(p.pos.y + 0.3); this.glow.at(HATCH, !!this.run && !this.run.hit, dt); this.glow2.at(w.copy(HANG).setY(HANG.y - 0.05), this.n === 7 && !!alone && alone.y === Y, dt);
  }
}
/** In the list of what there is to do, as soon as she has been asked */
export const CARD = () => ({ id: 'when', name: 'When?', hint: 'Juno\u2019s sitting in the commons, on the floor next to the door to the shaft', cap: 10, got: 0 });
