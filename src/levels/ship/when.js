import * as THREE from 'three';
import { GOLD, Glow } from '../beach/glow.js';
import { wait } from './scene.js';
import { PageScene } from './page.js';
import { DECK, deckAt, where } from './plan.js';
import { place } from './furnish.js';
import { STRIP } from './cameos.js';
import { Strip } from './strip.js';
import { ABOARD, answer, low, ringed, row, someone, struck, title } from './drawn.js';

// "When?", the first of the girl's three questions (see inquiry.js, and MYSTERY.md for what it is all about). It begins as soon as the pin is missing. The cat lies under the long table and listens, puts her paw on the line of the evening that cannot be right,
// rings the engine room, and reads the paper strip on which the drone has written down that somebody flew past. All of it is on one deck, and the girl talks to her through the room or over the intercom, so that nobody has to come back to her after every step.
// Whoever likes can try later on whether one can get from the bridge to the airlock and back in one pause (`dares`).
// NOTES: two for the beginning, she has listened, the wrong line, the engine room, two that are only there for older saves, and the strip.

const V = THREE.Vector3, NOTES = ['when_call', 'when_ask', 'when_ears', 'when_line', 'when_phone', 'when_who', 'when_run', 'when_strip', 'when_done'], Y = DECK.commons.y, PI = Math.PI, v = new V(), w = new V();
const at = (i, d, x, deck = 'commons', y = 0) => { const q = place([i, d, x], deck, y); return new V(q.x, q.y, q.z); };
/** Under the long table next to the round window, and from which end one looks along it */
const UNDER = at(1, 8.62, 0.16), LONG = PI / 6 + PI / 2, IN = [at(1, 7.1, 0.9), at(1, 7.2, 2.05), at(1, 10.1, 2.1), at(1, 10.1, 0.4), at(1, 7.2, -1.7), at(1, 9.9, -1.75)], DOOR = [at(1, 8.36, 2.1), at(1, 8.36, 1.0)];
/** The hatch of the empty airlock, and the intercom on the bridge */
const HATCH = new V(Math.sin(1.8326) * 8.1, DECK.hold.y + 1, Math.cos(1.8326) * 8.1), INTO = new V(0.2588, 0, 0.9659), CALL = at(1, 3.88, 0, 'bridge', 0.78);
/** Where the drone stops and lets its strip hang down: over the gallery, next to the hatch of the commons. Which way the print looks */
const HANG = new V(-1.18, Y + 0.80, 2.42), FACE = 1.15, SEE = new V(Math.sin(FACE), 0, Math.cos(FACE));

const SAY = {
  one: ['Let\u2019s start with when. The pin was still in when Dario went up for the soup, so somebody took it while we were all saying goodbye to Matti.', 'They\u2019re talking about that evening right now, at the long table up here, but they stop when I come over. Will you lie down under the table and listen?'], call: 'I\u2019ve written it all down. Will you lie down under the long table and listen? They\u2019re talking about that evening, but they stop when I come over.',
  table: [['cup', 'I keep thinking about that pause, right before he left. It came way too early.'], ['table1', 'So the engines rested a little early. What about it?'], ['cup', 'While they rest, you can fly down the shaft in a few seconds. And all of us were busy holding on to something.'], ['table1', 'Then ask Tomek, down in the engine room. He\u2019s the one who rests the engines.'], ['cup', 'Tomek\u2019s never early. Somebody must\u2019ve asked him for it.']],
  copied: ['They\u2019re right about that pause, it came too early! But it isn\u2019t in the ship\u2019s log at all.', 'This is everything the log says about that evening, and I think one of these lines isn\u2019t true.'],
  look: 'Which one? Put your paw on it.',
  lines: ['No, that one\u2019s true. I was at the window when he left, and he winked twice.', null, null, 'No, that one\u2019s true. I saw the flash myself.'],
  hand: ['That one! He was behind the big planet then, so nobody could hear him. But the log says that nobody ever heard from him again.', 'And we did, on his way home, at 7:05. I was holding the radio, and everybody heard him!'],
  ring: ['So somebody doesn\u2019t want us to know that he called, or that the pause was early.', 'Tomek must know who asked for it. Will you call him? The telephone\u2019s on the pink wall, next to the dishwashing list. When he answers, just meow.'],
  tomek: [['Engine room.', 'Is that the cat again? Say something, so I know it\u2019s you.'], ['You want to know about the pause before Matti left, don\u2019t you?', 'It wasn\u2019t my idea. Somebody pressed the button for it, up on the bridge, and they didn\u2019t say a word. I thought it was a surprise for Matti, so I pulled the lever.', 'I should\u2019ve asked who it was. Tell the girl I\u2019m sorry, and good night, you two.']],
  heard: ['It came from the bridge! Only the captain and the man on watch were up there.', 'There\u2019s a drone right outside that measures the shaft, day and night. Can you look at its paper strip?'],
  strip: ['The line shows how wide the shaft is. It gets narrower whenever somebody flies past. These two spots are the cat.', 'Before that, the line\u2019s straight for hours. Nobody flew past, because everybody takes the lift.', 'Then there\u2019s 6:24, in the pause that came too early. Somebody flew past, and twenty seconds later they flew back up.'],
  thanks: ['So somebody flew down from the bridge, took the pin, and was back in their chair twenty seconds later!', 'Now I know when. But why would anybody do that? Dario says there\u2019s air for days in an escape pod, so Matti could still tell us, and his radio keeps clicking.', 'I have to think about it. Ruth\u2019s all by herself with her daughter\u2019s letter, on the sofa next to the round window. Will you sit with her for a while?'], after: 'Will you sit with Ruth while I think about why? She\u2019s on the sofa next to the round window.',
  dare: 'Can you get down to the empty airlock and back up in one pause? Touch its hatch, and come back here', touch: 'That was the hatch! Now back up!', done: (n) => `Down and back up in ${n} seconds! With hands it\u2019s even faster.`,
};
/** What the girl says now and then, from which step on */
const NOW = [[2, 'It\u2019s the long table next to the round window.'], [3, 'Come here, please, I want to show you something.'], [4, 'The telephone is right over there, on the pink wall.'], [7, 'The drone is right outside, on the other side of this wall.'], [9, 'Now I know when. I\u2019m still thinking about why.']];
/** What the pause menu says */
const FINDS = [[4, 'clock', 'The ship\u2019s log says nobody heard from Matti after 6:52. But he called everybody at 7:05, on his way home. The early pause isn\u2019t in the log, either.'], [5, 'phone', 'The pause before Matti left came too early. Somebody on the bridge had asked the engine room for it.'], [6, 'three', 'Only the captain and the man on watch were on the bridge during that pause.'], [9, 'strip', 'At 6:24, in that pause, somebody flew down the shaft from the bridge, and twenty seconds later they flew back up.']];

export class When extends PageScene {
  constructor(level) {
    super(level, 'when'); const G = this.game, L = level; this.n = NOTES.reduce((m, k, i) => (G.noted(k) ? i + 1 : m), 0); this.n = { 1: 2, 5: 7, 6: 7, 8: 9 }[this.n] ?? this.n; /* steps that are not there any more */ this.air = [];
    this.strip = new Strip(L); this.glow = new Glow(L.scene, GOLD, { r: 0.42, k: 0.6, front: 0.12 }); this.glow2 = new Glow(L.scene, GOLD, { r: 0.24, k: 0.6, front: 0.1 });
    // The drone's strip talks like somebody, in a frame of its own
    this.paper = { who: 'strip', name: 'The strip from the survey drone', P: {}, f: { pos: HANG.clone() }, floor: Y, eyes: new V(), gaze: 0, word: 0 };
    const W = this; L.log.add({ id: 'ship:when', main: true, title: 'When was the pin taken?', from: 'Juno', act: 'when', get about() { return W.answer || 'Somebody took the pin out of Tern 1 while everybody was saying goodbye to Matti. Juno wants to know exactly when.'; }, begun: () => this.n > 0, done: () => this.n > 8, next: () => this.#next(), marks: () => this.#marks() });
  }
  get finds() { return FINDS.filter((k) => this.n >= k[0]).map(([, icon, text]) => ({ icon, text })); }
  get answer() { return this.n > 8 ? 'At 6:24, in the pause before Matti left. Somebody on the bridge asked for that pause, flew down the shaft, took the pin, and was back up before the engines started again.' : ''; }
  /** What is written in the notebook */
  get inks() { return this.n > 8 ? answer() : []; }
  /** What the girl is looking for now, for the page in the menu */
  get seeks() { return { 2: 'Was anything strange that evening? They\u2019re sitting at the long table next to the round window, in the commons.', 3: 'What does the ship\u2019s log say about that evening? Juno\u2019s copied it. Juno\u2019s sitting next to the door to the shaft, in the commons.', 4: 'Who asked for the pause that came too early? Tomek in the engine room might know. The telephone\u2019s on the pink wall, next to the dishwashing list.', 7: 'Did anybody see it? The survey drone measures the shaft, day and night. It\u2019s at the gallery in front of the commons.' }[this.n] || ''; }
  /** Does the girl wait for her? */
  get wants() { return this.n === 3; }
  /** What the engine room says, as long as she has to ring there */
  get rings() { return this.n === 4 ? SAY.tomek : null; }
  /** She has asked for a pause on the bridge. Once it is known what somebody did in one, she can try it herself: down to the airlock and back, against the clock (intercom.js) */
  dares() { this.dare = this.n > 8 && !this.level.table.busy; }
  /** The level has just begun: everything in its place */
  start() { this.crew.faces.strip = STRIP; const n = this.n; this.#lines(); if (n > 3 && n < 9) this.book.sheet(this.#sheet()); else if (n > 8) { this.book.n = -1; this.book.fill(7); } if (n === 7) this.#comes(); for (const k of NOTES.slice(0, n)) if (!this.game.noted(k)) this.game.note(k); }
  #lines() { const l = this.n && NOW.find((k) => k[0] === this.n); if (!l) return; const J = this.crew.juno; J.late = { last: l[1], more: [l[1]], float: ['I let go, like always.'] }; J.last = l[1]; }
  #step(k, points, label, pos, word) { if (this.steps(NOTES, 'ship:when', k, points, label, pos, word)) this.#lines(); }
  /** What stands on her two pages by now */
  #sheet() { const n = this.n, l = [...title(), ...row(0), ...row(1), ...row(3)]; if (n > 3 || this.five) l.push(...row(2)); if (n > 3) l.push(...struck(1)); if (n > 4) { ABOARD.forEach((k, i) => l.push(...someone(i))); for (const k of ['captain', 'watch']) l.push(...ringed(ABOARD.indexOf(k))); } return l; }

  // ---- the page of the log
  get up() { return where(this.cat.pos.x, this.cat.pos.y + 0.3, this.cat.pos.z, 0.2) === 'bridge'; }
  /** As high as the bridge, and be it in the open hatch or in the shaft: from there she may start, and there she has arrived */
  get high() { return this.cat.pos.y > DECK.bridge.y - 0.6; }
  #next() {
    if (this.on) return this.soul === this.paper ? 'Read the strip' : this.n === 2 || this.toward != null ? 'Listen' : 'Listen to Juno'; if (this.level.drift.floating) return 'Wait until the engines are back on';
    return { 2: 'Lie down under the long table next to the round window, in the commons, and listen', 3: 'Go to Juno. She\u2019s sitting next to the door to the shaft, in the commons', 4: 'Call the engine room. The telephone\u2019s on the pink wall, next to the dishwashing list. Bat the cord until the receiver comes off, and then meow', 7: 'Look at the paper strip of the survey drone, on the gallery in front of the commons' }[this.n];
  }
  #spot() { const J = this.crew.juno, n = this.n; if (n === 2) return [v.copy(UNDER).setY(Y + 0.9).clone(), 'The long table next to the round window']; if (n === 4) return [this.level.toys.find((t) => t.id === 'phone').face, 'The telephone on the pink wall, next to the dishwashing list']; if (n === 7) return [HANG.clone().setY(Y + 1.1), 'The survey drone, in front of the commons']; return n && n < 9 ? [v.copy(J.f.pos).setY(J.floor + 0.9).clone(), 'Juno, next to the door to the shaft'] : null; }
  #marks() { const k = this.on ? null : this.#spot(); if (!k) return []; const q = this.level.lead(...k); return [{ x: q.pos.x, y: q.pos.y, z: q.pos.z, near: 1.4, label: q.label }]; }
  markers() { if (this.run) return [this.level.lead(...(this.run.hit ? [CALL, 'The bridge'] : [HATCH, 'The hatch of the empty airlock']))]; const k = this.on ? null : this.#spot(); if (!k) return []; const q = this.level.lead(...k); return q.label === this.level.beacon?.label ? [] : [q]; }

  // ---- what she can do
  target(p) {
    const L = this.level, n = this.n, D = L.drift; if (this.run && !this.run.hit) { const d = p.pos.distanceTo(HATCH); return d < 3 && p.host === D.paddler ? { pos: HATCH, label: 'Touch the hatch', range: 3.2, weight: -4, act: () => { p.host.goal = { at: w.copy(HATCH).addScaledVector(INTO, 0.1).clone(), t: 2.4, near: 0.3, on: () => !!this.run && !this.run.hit }; } } : null; }
    if (!n || n > 8 || p.host || this.rest > 0 || D.floating || D.phase !== 'way' || L.dinner.has || L.lint?.has) return null; const J = this.crew.juno, flat = (q) => Math.hypot(q.x - p.pos.x, q.z - p.pos.z), here = Math.abs(p.pos.y - Y) < 0.6;
    if (!here) return null; if (n === 2) return flat(UNDER) < 2.1 ? { pos: v.copy(UNDER).setY(Y + 0.3).clone(), label: 'Lie down under the table', range: 2.3, weight: -2.5, act: () => this.#under(p) } : null;
    if (n === 7) return flat(HANG) < 2 ? { pos: HANG.clone().setY(Y + 0.6), label: 'Look at the strip', range: 2.2, weight: -2.5, act: () => this.#reads(p) } : null;
    return this.wants && flat(J.f.pos) < 2.9 ? { pos: v.copy(J.f.pos).setY(Y + 0.4).clone(), label: 'Sit down with Juno', range: 3.1, weight: -2.6, act: () => this.with(p, this.#times(p)) } : null;
  }

  // ---- it begins
  /** quiet: nobody has told her yet */
  begins(quiet) { if (this.n) return; this.n = 2; const L = this.level, G = this.game; for (const k of NOTES.slice(0, 2)) G.note(k); this.#lines(); L.drift.puts(360); L.activities.push(CARD()); L.log.all = null; L.log.began('ship:when'); L.log.follow('ship:when'); if (quiet) this.air.push(SAY.call); }
  /** Over the intercom, at the end of the scene in the hold (inquiry.js) */
  *asks(scene) { this.begins(); yield scene.over('juno', SAY.one); }

  // ---- under the long table
  #under(p) { const C = this.crew, s = C.table2; this.begin(p, s, this.#listens(p), { seat: UNDER, by: IN, watch: [at(1, 7.0, 1.0), at(0, 8.0, 0.4)], shot: { yaw: LONG + 0.34, pitch: 0.05, dist: 1.42, at: v.copy(UNDER).setY(Y + 0.27).clone() } }); C.part(UNDER); this.toward = LONG + 0.2; this.hush(true); }
  /** The three at the table look at each other, and nobody down at the cat */
  hush(on) { const C = this.crew, S = [C.cup, C.table2, C.table1]; for (const s of S) { s.shy = on; if (on) s.gaze = 0; } if (!on) { for (const s of S) s.heeds = null; return; } C.cup.heeds = C.table1.eyes.clone(); C.table1.heeds = C.cup.eyes.clone(); C.table2.heeds = C.cup.heeds.clone(); }
  *#listens(p) {
    yield* this.walk(p, UNDER, DOOR); this.posed = 'loaf'; this.eyes = v.copy(UNDER).add(w.set(Math.sin(LONG), 0, Math.cos(LONG)).multiplyScalar(3)).setY(Y + 0.5).clone(); yield wait(1.4); yield this.talk(SAY.table); this.#step(3, 1, 'The early pause', p.pos.clone()); this.idle = true; yield wait(0.9);
  }

  // ---- four lines, and one of them is wrong
  *#times(p) {
    const s = this.crew.juno, B = this.book; let ok = false;
    yield* this.walk(p); this.five = false; if (this.sheeted) B.sheet(this.#sheet()); else { B.leaf(() => B.sheet(this.#sheet())); this.sheeted = true; } this.look(this.lap(s)); yield this.written(); yield wait(0.4); this.look(this.both(s));
    yield this.say(SAY.copied.slice(0, 1)); s.puts = 'show'; this.game.audio.rustle?.(0.06); this.look(this.open(s, 84, 106, 0.47)); yield wait(1.3); yield this.say(SAY.copied.slice(1));
    ok = false; yield* this.picks_(p, SAY.look, [0, 1, 3].map((i) => ({ at: [84, low(i) - 5], r: [62, 10.5], label: `Put a paw on ${['6:40', '6:52', '7:05', '7:16'][i]}`, says: SAY.lines[i], then: () => { ok = i === 1; } })), 1, () => ok);
    this.eyes = null; this.look(this.both(s)); yield this.say(SAY.hand); s.puts = 'knees'; this.look(this.lap(s)); yield wait(0.6); B.writes([...struck(1), ...row(2)]); yield this.written(); this.five = true; this.#step(4, 2, 'One line isn\u2019t true', s.f.world(new V(0, 0.8, 0.3)), 'A wrong line in the ship\u2019s log'); this.look(this.both(s)); yield this.say(SAY.ring); this.idle = true;
  }

  // ---- the telephone (phone.js)
  rang() { if (this.n !== 4) return; const f = this.level.toys.find((t) => t.id === 'phone'); this.#step(5, 2, 'It wasn\u2019t Tomek\u2019s idea', f.face.clone(), 'The call came from the bridge'); this.n = 7; for (const k of NOTES.slice(5, 7)) this.game.note(k); this.#lines(); this.book.sheet(this.#sheet()); this.#comes(); this.air.push(...SAY.heard); }

  // ---- from the bridge to the airlock and back, for whoever likes to try
  #race(dt) {
    const D = this.level.drift, H = this.game.hud, p = this.cat, R = this.run; if (!R) { if (this.dare && D.phase === 'drift') { this.dare = false; if (this.high && D.t < 2) { this.run = { hit: 0, t: 0 }; H.hint(SAY.dare, 7); } } return; }
    const drift = D.phase === 'drift', t = (R.t += drift ? dt : 0), end = () => { this.run = null; H.timer(null); }; this.crew.quiet = Math.max(this.crew.quiet, 1.5); if (drift && R.hit && D.left < 15 && t < 240) D.t -= 15 - D.left; /* nobody has to be too late on the way back */ if (drift) H.timer(Math.max(0.01, (t % 60) / 60), Math.floor(t), R.hit ? 'Back up to the bridge' : 'Down to the empty airlock'); if (!R.hit && drift && w.copy(HATCH).addScaledVector(INTO, 0.35).distanceTo(v.copy(p.pos).setY(p.pos.y + 0.3)) < 0.95) { R.hit = t; if (p.host?.goal) p.host.goal = null; p.swat(); this.level.sound.hatch(); this.air.push(SAY.touch); this.game.audio.tone({ f: 880, t: 0.2, g: 0.04, wet: 1 }); }
    if (!drift) end(); else if (R.hit && this.high) { const n = Math.ceil(t); end(); this.air = [SAY.done(n)]; if (!this.game.noted('when_race')) { this.game.note('when_race'); this.game.treat(5, 'Down and back in one pause', p.pos.clone()); } }
  }
  /** She talks over the loudspeaker, or through the room if the cat is in the commons. One sentence after the other */
  #talks(dt) {
    if (!this.air.length || this.on) return; const C = this.crew, G = this.game, J = C.juno; C.quiet = Math.max(C.quiet, 1); if ((this.gap = (this.gap || 0) - dt) > 0 || G.state !== 'play' || G.hud.open || C.busy || (this.air[0] !== SAY.touch && C.list.some((s) => s.word > 0))) return; const text = this.air.shift(), q = this.cat.pos; if (Math.abs(q.y - J.floor) < 2 && Math.hypot(q.x, q.z) > 3.7) { this.gap = J.say(text) + 0.8; J.gaze = 4; } else { if (!this.loud) this.level.sound.speaker(); this.loud = this.air.length > 0; const t = Math.max(1.6, G.audio.murmur(text, J.P.voice, true)); G.hud.say('Juno, over the loudspeaker', text, t + 2.8, { portrait: C.faces.juno }); this.gap = t + 1.2; } C.quiet = Math.max(C.quiet, this.gap + 1);
  }

  // ---- the strip
  /** The drone comes over to the gallery, and a little of its strip hangs out */
  #comes() { const D = this.level.toys.find((t) => t.id === 'dot'); if (!D) return; D.faces = HANG.clone().addScaledVector(SEE, 3); D.stay = HANG.clone().setY(HANG.y + 0.14); this.strip.hang(HANG, FACE, Y); }
  #reads(p) { const s = this.paper, seat = v.copy(HANG).addScaledVector(SEE, 0.40).setY(Y).add(w.set(-SEE.z, 0, SEE.x).multiplyScalar(-0.46)).clone(); s.eyes.copy(HANG).setY(Y + 0.62); this.begin(p, s, this.#pulls(p), { seat, watch: [new V(1.0, Y, 2.65), new V(1.8, Y, 2.1)], shot: { yaw: FACE - 0.16, pitch: 0.06, dist: 0.82, at: v.copy(HANG).setY(Y + 0.56).clone() } }); }
  *#pulls(p) {
    const S = this.strip, B = this.book; yield* this.walk(p); yield wait(0.2); yield this.say(SAY.strip, (t) => { const i = SAY.strip.indexOf(t); S.pull(i); p.swat(); this.game.audio.rustle?.(0.05); }, { next: 'Pull on the strip', last: 'Continue' }); this.#step(9, 5, 'When', HANG.clone(), 'The first answer'); this.level.log.ended('ship:when'); B.n = -1; B.fill(7); this.level.why.begins();
    yield this.over('juno', SAY.thanks); this.told = true; this.idle = true;
  }

  /** She has got up. What was half done is as it was before */
  left() { const B = this.book, n = this.n; this.hush(false); this.clears(); this.crew.juno.puts = 'knees'; if (n === 3 || (n > 3 && n < 9)) { if (this.sheeted || n > 3) { this.five = false; B.sheet(this.#sheet()); } } else if (n > 8) { if (this.soul === this.paper && !this.told) this.air.push(SAY.after); B.n = -1; B.fill(7); } }
  update(dt) {
    super.update(dt); const L = this.level, play = this.game.state === 'play', p = this.cat;
    if (play) { this.#race(dt); this.#talks(dt); } if (this.n > 8 && this.strip.on && !this.on && Math.hypot(p.pos.x - HANG.x, p.pos.y - HANG.y, p.pos.z - HANG.z) > 5) { this.strip.tear(); const D = L.toys.find((t) => t.id === 'dot'); if (D) D.stay = null; } /* the drone goes back to where it hangs */ this.strip.update(dt); this.paws(dt);
    const alone = !this.on && deckAt(p.pos.y + 0.3); this.glow.at(HATCH, !!this.run && !this.run.hit, dt); this.glow2.at(w.copy(HANG).setY(HANG.y - 0.05), this.n === 7 && !!alone && alone.y === Y, dt);
  }
}
/** In the list of what there is to do, as soon as she has been asked */
export const CARD = () => ({ id: 'when', name: 'When?', hint: 'Juno\u2019s sitting in the commons, on the floor next to the door to the shaft', cap: 10, got: 0 });
