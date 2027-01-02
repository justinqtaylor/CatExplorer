import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { wait } from './scene.js';
import { TIMES } from './drift.js';
import { PageScene } from './page.js';
import { DECK } from './plan.js';
import { place } from './furnish.js';
import { HORN } from './cameos.js';
import { child, guest } from './guests.js';
import { Badge, pass } from './badge.js';
import { SOLVED, MAIL } from './words.js';

// The end of the case (MYSTERY.md, "Everybody at one table"). The captain has read the notebook and asks everybody to come to the long table. The cat walks along it, sits down in front of somebody, and brings what speaks for it: one thing for when, one for how, one for why.
// A wrong person or a wrong thing costs nothing: whoever it is says calmly what doesn't fit. Nobody is laughed at. Once he has said it, each of them takes it in their own way: some are angry, some are hurt, and one of them can't believe it (see `FEEL`). It can be left at any time, and goes on from the same place.
// NOTES: the captain has called, everybody sits at the table, the cat has sat down in front of him, when, how, why (and he has gone), and the card. `part`: how far his story has been told, as long as the game runs.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, NOTES = ['tab_call', 'tab_set', 'tab_who', 'tab_when', 'tab_how', 'tab_why', 'card'], Y = DECK.commons.y, TOP = Y + 0.74, v = new V(), w = new V(), b = new V(), c = new V(), T1 = new V(), T4 = new Q(), E = new THREE.Euler(), UP = new V(0, 1, 0);
/** A place at the table: how far from the middle of the ship, how far along the table, how high over the floor. The view comes from the near end, next to the sofas, and the captain stands at the far one */
const at = (d, x, y = 0, o = new V()) => { const q = place([1, d, x], 'commons', y); return o.set(q.x, q.y, q.z); }, MID = 8.65, OUTW = PI / 6, FAR = OUTW + PI / 2, VIEW = FAR - PI, NEAR = -1.0, REACH = 0.86, IN = 7.86, OUT = 9.44;
/** Where everybody sits: [how far from the middle, how far along], and those who stand at the end */
const SEAT = { table1: [IN, -0.36], watch: [IN, 0.20], rack: [IN, 0.76], chess: [IN, 1.32], sofa: [OUT, -0.40], table2: [OUT, 0.12], bench: [OUT, 0.70], walk2: [OUT, 1.26], cup: [OUT, -0.92] }, STAND = { captain: [MID, 2.07], juno: [9.22, 1.98], renzo: [7.92, 2.02], walk1: [7.22, -0.80] };
/** As the cat finds them: from the far end to the near one, on the left and on the right */
const ROWS = [['captain'], ['renzo', 'juno'], ['chess', 'walk2'], ['rack', 'bench'], ['watch', 'table2'], ['table1', 'sofa'], ['walk1', 'cup']];
/** What lies in front of the captain: its name, where, how large the ring round it is, and what is said if it is the wrong one. x to the right and y toward the cat, in millimeters */
const THINGS = [
  { id: 'ribbon', name: 'the red ribbon', at: [-205, 0], r: [82, 70], who: 'bench', no: ['That\u2019s the ribbon from the pin. It doesn\u2019t tell us when somebody untied it.', 'That\u2019s only the ribbon. The thing it was tied to is more important.', 'That\u2019s the ribbon, and it doesn\u2019t tell us why.'] },
  { id: 'strip', name: 'the strip from the drone', at: [0, 0], r: [42, 116], who: 'juno', no: [null, '', ''] },
  { id: 'letter', name: 'Ruth\u2019s letter', at: [205, 0], r: [70, 94], who: 'walk2', no: ['That\u2019s my letter. It doesn\u2019t have anything to do with the time.', 'That\u2019s my letter. It doesn\u2019t tell us where the pin was.', null] },
  { id: 'pin', name: 'the pin', at: [-205, 215], r: [52, 62], who: 'rack', no: ['That\u2019s the pin itself. It doesn\u2019t tell us when somebody took it.', null, ''] },
  { id: 'radio', name: 'Matti\u2019s radio', at: [0, 215], r: [44, 86], who: 'juno', no: ['That\u2019s his radio. We heard him on it at 7:05, but that was later.', 'That\u2019s his radio, and it only tells us that he called.', 'That\u2019s his radio, but he couldn\u2019t tell us why, either.'] },
  { id: 'sheet', name: 'the sheet from the bridge', at: [205, 215], r: [70, 94], who: 'juno', no: ['That came out of the machine on the bridge. It tells us why, but not when.', 'That came out of the machine on the bridge. It tells us why, but not where the pin was.', null] },
], RIGHT = [['strip'], ['pin'], ['sheet', 'letter']], LAID = [[8.44, 0.05], [8.43, 0.21], [8.44, 0.38]];

const SAY = {
  call: ['This is the captain. Juno\u2019s given me her notebook, and I\u2019ve read every page of it.', 'I\u2019d like everybody to come to the long table in the commons. The cat, too.'],
  open: [['captain', 'Thank you all for coming. Tomek will keep the engines running until we\u2019re done.', 'all'], ['captain', 'Somebody took the pin out of Tern 1, and that\u2019s why she exploded. Juno\u2019s found out when it was taken, where it was hidden, and why.', 'juno'], ['captain', 'It doesn\u2019t say who did it.', 'juno'], ['juno', 'I know who it was. But I didn\u2019t want to write that down all by myself.', 'captain'], ['captain', 'You don\u2019t have to say it, Juno.', 'juno'], ['juno', 'The cat knows, too, because she was there the whole time.', 'captain'], ['captain', 'She\u2019s been everywhere on this ship. Let\u2019s see who she sits down in front of.', 'cat'], ['captain', 'Whoever it is, I want to hear what they have to say before anybody does anything.', 'all']],
  // Everybody it was not, in one sentence
  not: {
    captain: 'If I hadn\u2019t wanted him to fly, I\u2019d have said no. I\u2019m the captain, that\u2019s all it takes.', juno: 'I was at the window, and I let go, like always. Everybody saw me.', renzo: 'I had soup on the stove for him. I thought he\u2019d be back any minute.', chess: 'Yes, I was angry with him. I wanted him to come back and finish the game.',
    walk2: 'I asked him to see if anything grows on Matti\u2019s World. I wanted him to come home and tell me.', rack: 'If I\u2019d taken the pin, I\u2019d have crossed it off my list.', bench: 'For a while I thought it was me, too. But the screw was from the fan, and the pin was in when I left.', table2: 'I was sitting right here, holding on to the table like I always do.',
    table1: 'I told him that Matti\u2019s World was a scratch in the glass. That wasn\u2019t kind, but it\u2019s all I did.', sofa: 'I was on the sofa, and I held on to it until the engines came back on.', walk1: 'I was holding on to the other sofa. Noor counts everybody, so she\u2019d know if I\u2019d been gone.', cup: 'I was sitting in the commons, counting, and that pause came way too early.',
  },
  time: ['Take your time.', 'There\u2019s no hurry.', 'That\u2019s all right, go on.'], glad: 'I\u2019m glad it isn\u2019t you.',
  // From Juno, after the fourth wrong one and after the seventh
  help: { 3: 'Tomek said the call for that pause came from the bridge. There were only two people up there.', 6: 'The captain\u2019s the one who let Matti fly, so she could\u2019ve just said no. And there was only one other person on the bridge.' },
  him: [['watch', 'I was up on the bridge the whole time. It\u2019s in the log.', 'captain'], ['captain', 'You wrote the log, Emil.', 'watch'], ['table1', 'That can\u2019t be right. Emil wouldn\u2019t hurt anybody.', 'captain'], ['captain', 'Everything that Juno and the cat found is lying here in front of me. The cat will show us, one thing at a time.', 'watch']],
  ask: ['When was the pin taken?', 'What was hidden on the bridge?', 'And why did somebody take it?'], again: ['Let\u2019s go on. When was the pin taken?', 'Let\u2019s go on. What was hidden on the bridge?', 'Let\u2019s go on. Why did somebody take the pin?'], which: ['Which of these tells us when the pin was taken?', 'Which of these was hidden on the bridge?', 'Which of these tells us why somebody took the pin?'],
  when: [['juno', '6:24, in the pause that came too early. Somebody flew down the shaft, and twenty seconds later they flew back up.', 'captain'], ['tomek', 'The call for that pause came from the bridge, and nobody said a word. I should\u2019ve asked who it was.', 'all'], ['captain', 'I was looking out at the big planet during that pause. I had my back to you, and I never noticed you were gone.', 'watch']],
  did: [['watch', 'I asked for that pause, and I took the pin.', 'down']], no: [['table1', 'No. Emil, no!', 'watch'], ['renzo', 'You? We were all waiting for him to come back, and you never said a word!', 'watch']],
  how: [['captain', 'It was on my bridge, on top of the rack, in the folded blanket.', 'watch'], ['bench', 'I haven\u2019t slept since that night. I thought I\u2019d killed him, and you knew the whole time that it wasn\u2019t me!', 'watch'], ['watch', 'I know. It was never your fault, Dario.', 'down']],
  why: [['watch', 'You don\u2019t have to bring me that one. I know what it says, because I wrote it.', 'cat']],
  // His story
  dish: [['watch', 'A year ago something hit our satellite dish. It\u2019s been pointing the wrong way ever since, and not one letter has come in.', 'captain'], ['watch', 'Then Ruth stopped eating, because she didn\u2019t hear from her daughter. So I wrote her a letter myself, and she started eating again.', 'walk2'], ['watch', 'After that I wrote to five more of you, once a month. And every month it got harder to tell you the truth.', 'down'], ['walk2', 'You brought me those letters yourself, and you watched me cry over them.', 'watch'], ['table2', 'My sister got married in one of mine, and I was so happy for her! Did you make that up, too?', 'watch'], ['watch', 'Yes, I did.', 'down'], ['captain', 'You can turn the dish by hand, Emil, from a shuttle. Why didn\u2019t you tell me?', 'watch'], ['watch', 'I didn\u2019t know that, and by then I\u2019d already written the first letters. I was ashamed.', 'captain']],
  pin: [['captain', 'And Matti?', 'watch'], ['watch', 'He was going to fly right past the satellite dish. From up close he would\u2019ve seen that it\u2019s broken, and he\u2019d have told all of you.', 'captain'], ['watch', 'So I took the pin out. A shuttle checks herself, and I thought she\u2019d notice that it was missing, and stay here.', 'bench'], ['watch', 'And then I saw her lamp fly past the window. I told myself it\u2019d be all right.', 'down'], ['chess', 'All right? You let him fly off in a shuttle that you\u2019d broken, and you didn\u2019t say a word to anybody!', 'watch']],
  voice: [['juno', 'He called us at 7:05. He was on his way home, and he had something to tell all of us.', 'watch'], ['captain', 'He called the bridge, too. You had the receiver, Emil, and you told me it was only static.', 'watch'], ['watch', 'I thought he\u2019d seen the dish, and was going to tell all of you.', 'captain'], ['juno', 'But he meant Matti\u2019s World! He said it isn\u2019t a scratch in the glass.', 'watch']],
  eleven: [['watch', 'He still had eleven minutes before he had to brake. All I had to say was \u201cDon\u2019t brake, the pin is out.\u201d', 'down'], ['captain', 'But you didn\u2019t say it.', 'watch'], ['watch', 'Everybody would\u2019ve asked how I knew about the pin. I had the receiver in my hand, and I put it down again.', 'down']],
  // What they say to that
  rage: [['renzo', 'Eleven minutes! You could\u2019ve saved him with one sentence, and you let him fly to his death because of some letters!', 'watch'], ['chess', 'That isn\u2019t a mistake, Emil. That\u2019s murder.', 'watch'], ['rack', 'I\u2019ve counted everybody on board every night since then, and there\u2019s always one missing. And you knew why.', 'watch'], ['juno', 'He was your friend.', 'watch']],
  hope: [['captain', 'His radio\u2019s still clicking, so he may be alive out there. But if he is, it isn\u2019t because of you, Emil.', 'watch']],
  tree: [['walk2', 'Is the pear tree still standing?', 'watch'], ['watch', 'I don\u2019t know, Ruth, I made that up.', 'walk2']],
  all: [['table1', 'Matti wouldn\u2019t even have been angry about the dish. He\u2019d have flown out and helped you turn it around.', 'watch']],
  captain: [['captain', 'I believe you that you wrote those letters because you felt sorry for people.', 'watch'], ['captain', 'But you broke a shuttle and let Matti fly off in it, and when he called us, you kept quiet.', 'watch'], ['captain', 'You\u2019re not part of my crew anymore. Give me your card.', 'watch']],
  door: [['captain', 'Go to your cabin, and stay there. Somebody will sit outside the door, day and night.', 'watch'], ['captain', 'What happens to you after that is up to all of us, once we\u2019re down there.', 'all']], two: [['walk1', 'I\u2019ll take him down.', 'captain'], ['table1', 'I\u2019ll go, too. I don\u2019t want to, but somebody has to.', 'captain']],
  close: [['captain', 'Now we know what happened to Tern 1. It wasn\u2019t the shuttle, and it wasn\u2019t Dario.', 'bench'], ['captain', 'I\u2019m going to write it in the log myself, the way it really happened.', 'all'], ['captain', 'And that\u2019s a very good notebook, Juno, thank you.', 'juno'], ['juno', 'I only wrote it down, she found it.', 'cat'], ['captain', 'Then come over here to me, please.', 'cat']],
  night: [['captain', 'Somebody has to take over the night watch, and you\u2019re up all night anyway.', 'cat'], ['walk2', 'Take this ribbon for the card. It was tied around my letters.', 'captain']], now: [['captain', 'It says: Kittiwake, crew, night watch. That\u2019s you now.', 'cat']],
  crew: [['rack', 'I\u2019m putting you on my list. That makes sixty-three, because I\u2019m not crossing Matti off.', 'cat'], ['renzo', 'Whoever has the night watch gets something warm to eat at two. You know where to find me.', 'cat'], ['captain', 'Thank you, from all of us.', 'cat']],
  next: [['captain', 'The satellite dish can tell us where Matti\u2019s clicks are coming from, so somebody has to fly out and turn it around. Then the real letters can come in, too.', 'all'], ['captain', 'Tern 2 can do that, the small white shuttle in the cargo hold. She flies on her own, but she needs somebody on board who has a card.', 'cat'], ['bench', 'I\u2019ll check her pin myself.', 'cat'], ['juno', 'I think they\u2019re coming from Matti\u2019s World, because his radio only clicks when it\u2019s on our side. Can you look there, too?', 'cat'], ['captain', 'Come up to the bridge as soon as you\u2019re ready. The chair to the left of mine is yours now.', 'cat'], ['captain', 'Your card opens the ship\u2019s computer there, and that\u2019s where you get Tern 2 ready.', 'cat']],
};

/** How each of them takes it: what they do with their hands (guests.js), and their face: [the mouth, the brows], below zero it is turned down or drawn together. Everybody else keeps still. A list for each moment */
const GRIM = [-0.5, -0.6], SAD = [-0.55, 0.35], SHOCK = [-0.2, 0.9];
const FEEL = {
  doubt: { table1: [null, SAD], table2: [null, SHOCK], sofa: [null, SHOCK] },
  shock: { table1: ['flat', SHOCK], chess: ['leans', GRIM], bench: ['flat', SHOCK], sofa: ['mouth', SHOCK], table2: ['mouth', SHOCK], walk2: [null, SHOCK], rack: [null, GRIM], cup: [null, SHOCK], renzo: ['points', GRIM], juno: [null, SAD], walk1: [null, SHOCK], captain: [null, GRIM] },
  dario: { bench: ['fist', GRIM], renzo: ['speaks', GRIM], chess: [null, GRIM] },
  letters: { bench: ['flat', SAD], walk2: ['mouth', SAD], sofa: ['mouth', SAD], table2: [null, SAD] },
  matti: { chess: ['leans', GRIM], bench: ['leans', GRIM], table2: ['mouth', SAD], table1: [null, SAD] },
  rage: { renzo: ['points', GRIM], chess: ['fist', GRIM], bench: ['leans', GRIM], rack: ['leans', GRIM], walk2: ['head', SAD], sofa: ['mouth', SAD], table2: ['mouth', SAD], table1: ['head', SAD], cup: [null, SAD], walk1: [null, SAD] },
  after: { renzo: ['speaks', GRIM], chess: ['flat', GRIM], bench: ['flat', SAD], rack: [null, GRIM], walk2: [null, SAD], table1: [null, SAD] },
};
/** At the table, with the hands in front of them. s.act: what the hands do instead, see guests.js. s.gives: seconds since he has begun to take his card out of his pocket */
function sits(s, dt, n, f) {
  if (s.gives == null && s.act) { guest(s, dt, n, f); return; } const h = Math.sin(s.t * 0.9) * 0.003; f.play('table'); f.rise = 0; f.bow = 0.09; s.feet(false); s.hand('L', v.set(0.060, 0.788 + h, 0.375), [-0.88, -0.06, 0.46], [0.05, 1, 0.1], [0.34, 0.4, 0.2]);
  if (s.gives == null) { s.hand('R', v.set(-0.055, 0.815 + h, 0.395), [0.88, -0.10, 0.44], [-0.05, 1, 0.1], [0.36, 0.4, 0.2]); return; }
  const t = (s.gives += dt), k = smooth(0, 0.8, t), u = smooth(1.3, 2.3, t); w.set(-0.055, 0.815, 0.395).lerp(b.set(-0.02, 1.13, 0.205), k).lerp(b.set(-0.10, 0.800, 0.42), u); s.hand('R', w, [0.86 - 0.5 * u, 0.30 - 0.36 * u, 0.40 + 0.5 * u], [-0.2, 0.3 + 0.7 * u, 0.9 - 0.8 * u], [0.55, 0.62, 0.05]); f.bow = 0.09 + 0.05 * u; if (t > 0.6 && t < 2.6) f.look = f.world(c.copy(w)).clone();
}
/** The captain at the end of the table. s.takes: a place to which her hand goes, s.grip: there is a card in it */
function leads(s, dt, n, f) {
  const t = s.takes; if (!t && !s.grip) { s.act = 'speaks'; guest(s, dt, n, f); return; } f.play('rest'); f.rise = 0; f.bow = 0.04; s.feet(false);
  if (t) { f.local(t, b); const d = T1.copy(b).sub(v.set(-0.17, 1.32, 0.02)), l = d.length(); d.normalize(); if (l > 0.56) f.bow += Math.min(0.62, (l - 0.56) * 1.6); s.hand('R', b.addScaledVector(d, -0.150), [d.x, d.y, d.z], [-0.30, 0.90, 0.1], [0.5, 0.6, 0.05]); s.hand('L', c.set(0.17, 0.93, 0.30), [-0.1, -0.35, 0.93], [0.1, 0.92, 0.35], [0.35, 0.3, 0.3]); f.look = t; }
  else { s.hand('R', b.set(-0.075, 1.14, 0.30), [0.50, 0.42, 0.72], [-0.55, 0.80, 0.1], [0.55, 0.62, 0.05]); s.hand('L', c.set(0.075, 0.98, 0.21), [-0.86, -0.20, 0.3], [0.2, 0.25, 0.95], [0.35, 0.4, 0.2]); }
}
/** How a card lies in a hand */
const PINCH = [new V(0.012, -0.012, 0.150), new Q().setFromEuler(new THREE.Euler(-0.2, 0.5, 0.2))];
/** How a mug stands in a right hand, see crew.js */
const GRIP = new Q().setFromEuler(new THREE.Euler(0, 0, -PI / 2)).multiply(new Q().setFromEuler(new THREE.Euler(0, -PI / 2, 0)));

export class Table extends PageScene {
  constructor(level) {
    super(level, 'table'); const G = this.game, L = level; this.n = NOTES.reduce((m, k, i) => (G.noted(k) ? i + 1 : m), 0); this.age = this.near_ = this.since = this.gap = 0; this.part = 0; this.row = 5; this.col = 1; this.air = []; this.up = false; this.homes = {}; this.wrong = 0; this.third = null; this.eye = new V(); this.aims = {}; this.low = new V();
    this.tomek = { who: 'tomek', name: 'Tomek, over the intercom', P: { voice: 134 }, floor: Y, eyes: at(6.4, 0.4, 2.6), gaze: 0, word: 0, f: { pos: at(6.4, 0.4) } };
    L.log.add({ id: 'ship:table', main: true, title: 'Everybody at one table', from: 'The captain', act: 'table', get about() { return G.noted('card') ? 'Everybody knows now what happened to Tern\u00a01, and the cat has the night watch.' : 'The captain has read Juno\u2019s notebook, and she wants everybody to be there.'; }, begun: () => this.n > 0, done: () => this.n > 6, next: () => this.#next(), marks: () => this.#marks() });
  }
  get farewell() { return this.level.farewell; }
  /** Everybody sits there, or the captain is calling them */
  get busy() { return this.up || this.air.length > 0 || (this.n > 0 && this.n < 7); }
  /** What the notebook says now, in one sentence */
  get seeks() { return ['', 'The captain has read the notebook. Everybody\u2019s coming to the long table in the commons, and the cat should be there, too.', 'Who was it? Sit down in front of somebody at the long table, in the commons.', 'When was the pin taken? One of the things in front of the captain shows it, on the long table.', 'What was hidden on the bridge? It\u2019s one of the things in front of the captain, on the long table.', 'Why did somebody take the pin? One of the things in front of the captain shows it, on the long table.', 'The captain stands at the end of the long table. She\u2019s got something for the cat.', 'It\u2019s all in the ship\u2019s log now, and the captain wrote it down herself. The cat has the night watch.'][this.n]; }
  start() { const n = this.n; if (this.level.inquiry.n && n < 7) this.level.drift.wait = TIMES.way; if (n > 5) this.crew.watch?.leave(); if (n > 6) this.#after(); else if (n > 1) this.#set(); }
  #step(k, points, label, pos) { if (this.steps(NOTES, 'ship:table', k, points, label, pos) && k === 7) this.#after(); }

  // ---- the page of the log
  #next() {
    if (this.on) return ['', '', 'Sit down in front of somebody', 'Show them when the pin was taken', 'Show them what was hidden on the bridge', 'Show them why somebody took the pin', 'Listen to the captain'][this.n] || 'Listen to them'; return this.n < 2 ? 'Go to the long table in the commons, next to the round window. Everybody\u2019s coming' : 'Jump onto the long table in the commons, next to the round window. Everybody\u2019s there';
  }
  #spot() { return this.n && this.n < 7 && !this.on ? [this.up ? at(MID, NEAR, 1.0) : at(MID, 0.2, 1.3), 'The long table, next to the round window'] : null; }
  #marks() { const k = this.#spot(); if (!k) return []; const q = this.level.lead(...k); return [{ x: q.pos.x, y: q.pos.y, z: q.pos.z, near: this.up ? 1.2 : 2.6, label: q.label }]; }
  markers() { const k = this.#spot(); if (!k) return []; const q = this.level.lead(...k); return q.label === this.level.beacon?.label ? [] : [q]; }

  // ---- everybody comes
  /** One of them at their place, with nothing in their hands */
  #put(k, spot, role, sit) {
    const s = this.crew[k]; if (!s) return; const f = s.f; if (this.crew.walker === s) this.crew.walker = null; this.homes[k] ||= { x: s.home.pos.x, z: s.home.pos.z, yaw: s.home.yaw, deck: s.deck, role: s.role, act: s.act, sit: f.sit, back: f.back }; s.act = null; s.gives = null; s.rail = null; s.low = 0; s.feet(false); s.FL = s.FR = null; s.let('L'); s.let('R'); f.back = null; f.rise = 0; f.sit = sit ? 0.45 : null;
    const q = at(...spot), to = at(MID, k === 'walk1' ? 0.1 : 0.3, 0, w), yaw = sit ? (spot[0] < MID ? OUTW : OUTW + PI) : Math.atan2(to.x - q.x, to.z - q.z); s.put(q.x, q.z, yaw, 'commons', role); f.play(sit ? 'table' : 'rest', true); s.met = true; s.said ||= 1; s.owes = s.awe = s.gaze = 0; s.last = '';
  }
  /** It is set up while nobody can see it */
  #set() {
    const C = this.crew, L = this.level, n = this.n; this.up = true; L.parting = true; this.since = 0; this.pen ||= C.captain.f.held.R && [C.captain.f.held.R.at, C.captain.f.held.R.turn]; this.farewell.sits_(false);
    for (const k in SEAT) if (k !== 'cup' && !((k === 'watch' || k === 'table1') && n > 5)) this.#put(k, SEAT[k], sits, true); for (const k in STAND) if (!(k === 'walk1' && n > 5)) this.#put(k, STAND[k], k === 'captain' ? leads : k === 'juno' ? child : guest); if (n > 5) for (const k of ['table1', 'walk1']) { this.homes[k] ||= this.#keeps(C[k]); C[k].leave(); } C.renzo.act = 'speaks'; C.bench.act = 'flat';
    // What they had in their hands stays where it was, or lies next to them
    const m = C.table2.f.held.R && C.table2.mug; if (m) { C.table2.f.drop('R'); L.scene.add(m); m.position.copy(C.table2.f.world(v.set(-0.24, 0.775, 0.42))); m.rotation.set(0, C.table2.f.yaw + 0.8, 0); } for (const k of ['bench', 'renzo', 'captain']) C[k].f.drop('R'); this.#own(false);
    C.chess.called = 'The woman from the chessboard'; C.sofa.called = 'The woman from the sofa'; let i = 0; for (const o of L.loose.list) { if (o.mat || Math.abs(o.pos.y - TOP - 0.1) > 0.3) continue; const d = this.#frame(o.pos, w); if (Math.abs(d.x - 0.2) > 1.5 || Math.abs(d.z - MID) > 0.45) continue; const q = place([2, 8.33, -1.15 + 0.36 * i++], 'commons'); o.pos.x = q.x; o.pos.z = q.z; o.still = true; o.v.set(0, 0, 0); } // the pot and the apples go over to the next table
    this.#lay(); if (n > 5) this.#clears_();
  }
  #keeps(s) { const f = s.f; return { x: s.home.pos.x, z: s.home.pos.z, yaw: s.home.yaw, deck: s.deck, role: s.role, act: s.act, sit: f.sit, back: f.back }; }
  /** What belongs to them and has no place at the table: the list, the books, the glasses, the spoon */
  #own(on) { const C = this.crew, spoon = C.table1.f.held.R; for (const [k, m] of [['rack', 'board'], ['sofa', 'book'], ['watch', 'glass'], ['juno', 'book']]) if (C[k]?.[m]) C[k][m].visible = on; if (spoon) spoon.mesh.visible = on; this.book.group.visible = on; }
  /** A place in the room, told as at() does it: z how far from the middle, x how far along */
  #frame(p, o) { const s = Math.sin(OUTW), k = Math.cos(OUTW); return o.set(p.x * k - p.z * s, p.y, p.x * s + p.z * k); }
  /** Home again, while nobody can see it */
  #home() {
    const C = this.crew, L = this.level, K = C.captain; this.up = false; L.parting = false; this.#clears_(); for (const s of C.list) { if (s.sees === this.eye) s.sees = null; s.heeds = null; }
    for (const k in this.homes) { const s = C[k], h = this.homes[k], f = s.f; if (k === 'captain' || k === 'watch') continue; s.leave(false); s.act = h.act; s.low = 0; s.feet(false); s.FL = s.FR = null; s.let('L'); s.let('R'); f.sit = h.sit; f.back = h.back; f.bow = f.rise = 0; s.put(h.x, h.z, h.yaw, h.deck, h.role); f.play(s.P.do, true); s.called = null; if (s.path) { s.s = s.goal = 0; s.v = 0; s.halt = false; s.rest = 10; f.yaw = s.ends[0].yaw; } }
    K.takes = null; K.grip = false; K.act = null; K.let('L'); K.let('R'); K.f.drop('R'); if (this.pen) K.f.hold('R', K.pen, ...this.pen); this.farewell.sits_(true); if (C.table2.mug) C.table2.f.hold('R', C.table2.mug, new V(0, -0.060, 0.080), GRIP); this.#own(true); this.homes = {}; C.quiet = 5; const D = L.drift; if (D.phase === 'way') D.t = Math.min(D.t, D.wait - 70);
  }
  /** What is different from now on: he is gone, everybody says something else, and she wears the card */
  #after() { const C = this.crew, G = this.game; for (const k in SOLVED) { const s = C[k]; if (!s) continue; s.late = { ...SOLVED[k], ...(G.noted('dish') && MAIL[k]) }; if (k === 'juno' && G.noted('map_on')) s.late = { ...s.late, last: 'You were down there! Did you go all the way up? That\u2019s where the clicks are coming from.', more: ['The highest point, I\u2019m sure of it.', ...SOLVED.juno.more.slice(0, 1)] }; s.last = s.late.last; } this.level.picture.panels?.evening(2); this.wears(); }
  wears() { const m = this.cat.model, over = m.worn?.scarf ? 2 : m.worn?.collar ? 1 : 0; if (!m.real || (this.badge?.model === m && this.over === over)) return; this.badge?.off(); this.over = over; this.badge = new Badge(m, over); }

  // ---- what lies on the table
  /** The six things in front of the captain, and those that the cat has already brought him */
  #things() {
    if (this.items) return this.items; const L = this.level, P = new THREE.PlaneGeometry(0.034, 0.24, 1, 40).rotateX(-PI / 2), q = P.attributes.position; for (let i = 0; i < q.count; i++) { const s = q.getZ(i), e = q.getX(i), a = Math.sin(s * 17) * 0.9; q.setXYZ(i, Math.cos(s * 17) * -0.045 + e * Math.cos(a), 0.0015 + 0.003 * Math.sin(s * 40) ** 2, s * 0.62 + e * Math.sin(a)); } P.computeVertexNormals(); const red = new THREE.Mesh(P, L.inquiry.red.m.material); red.userData.noWall = true;
    return (this.items = { ribbon: red, strip: L.when.strip.piece, letter: this.crew.walk2.page, pin: L.how.pin, radio: this.farewell.radio, sheet: L.why.paper() });
  }
  /** How each of them lies, if one looks at it in this direction */
  #flat(id, yaw, o = new Q()) { o.setFromAxisAngle(UP, yaw); if (id === 'pin') return o.multiply(this.level.how.lends()); return id === 'ribbon' ? o : o.multiply(T4.setFromEuler(id === 'strip' ? E.set(0, PI / 2, 0) : E.set(-PI / 2, 0, 0))); }
  #high(id) { return { pin: 0.010, radio: 0.022 }[id] || 0.0062; /* over the cloth on the table */ }
  #laid(i, o) { const [d, x] = LAID[i]; return at(d, x, 0.74, o); }
  #lay() {
    const T = this.#things(), S = this.level.when.strip, done = [this.n > 3 ? 'strip' : null, this.n > 4 ? 'pin' : null, this.third]; for (const k of THINGS) { const m = T[k.id], i = done.indexOf(k.id); if (!m) continue; this.level.scene.add(m); m.visible = true; m.scale.setScalar(1); if (k.id === 'strip') { S.flat = null; S.bend(1); } if (m.bend) { m.bend(0.001); m.bend(0); } this.#flat(k.id, i < 0 ? VIEW : OUTW + PI, m.quaternion); if (i < 0) this.#on(...k.at, m.position); else this.#laid(i, m.position); m.position.y = TOP + this.#high(k.id); }
  }
  /** Where a thing is, from what stands in THINGS */
  #on(x, y, o) { return at(MID + x / 1000, 1.36 - y / 1000, 0.752, o); }
  /** The table is empty again. The radio lies next to the girl, and the letter is where it belongs */
  #clears_() { const T = this.items; if (!T) return; for (const k of THINGS) { const m = T[k.id]; if (m) m.visible = !this.up && (k.id === 'radio' || k.id === 'letter'); } if (this.up) return; this.farewell.puts(); this.level.scene.add(T.letter); T.letter.scale.setScalar(1); }
  /** In her mouth */
  #bites(id) { const h = this.cat.model.bones?.head, m = this.items[id]; if (!h) return; if (id === 'pin') { this.level.how.lends(true); return; } h.add(m); if (id === 'strip') { this.level.when.strip.bend(0); m.position.set(0, -0.014, 0.112); m.rotation.set(0.9, 0, 0); m.scale.setScalar(0.72); } else { m.bend(0.55); m.position.set(0, -0.012, 0.108); m.quaternion.setFromEuler(E.set(-0.75, 0, 0)); m.scale.setScalar(0.85); } }

  // ---- the cat on the table
  target(p) {
    if (!this.up || this.n > 6 || p.host || this.rest > 0 || this.level.drift.floating || this.farewell.night) return null; const q = this.#frame(p.pos, w), on = Math.abs(p.pos.y - TOP) < 0.25 && Math.abs(q.x - 0.2) < 1.6 && Math.abs(q.z - MID) < 0.5, e = at(MID, NEAR, 0.8); if (!on && (Math.hypot(e.x - p.pos.x, e.z - p.pos.z) > 2.3 || p.pos.y - Y > 0.6)) return null;
    return { pos: on ? p.pos : e, label: on ? 'Go on' : 'Jump onto the long table', range: 2.6, weight: -2.6, act: () => this.#begin(p, on) };
  }
  #begin(p, on) { this.begin(p, this.crew.captain, this.#tale(p, on), { seat: at(MID, -1.78), by: [at(MID, -2.1), at(7.0, -1.7), at(7.0, 2.4), at(10.2, -1.9)], watch: [at(7.9, -2.0), at(9.5, -2.2)], past: at(MID, -2.5), shot: on ? this.#wide() : { at: at(MID, -1.0, 0.95), yaw: VIEW - 0.10, pitch: 0.42, dist: 2.3 } }); if (on) { this.base = TOP; this.sits = true; this.toward = FAR; } }
  /** The eye stays at the near end of the table and higher than she is, so it never goes through her or anybody else. It only turns to whoever talks, and comes closer with its lens */
  look(o) { super.look(o); this.view.fov = o.fov || 40; this.ease = 0.9; }
  #from(h, e, high) { e = e.clone().sub(h); const l = Math.hypot(e.x, e.z), d = Math.hypot(l, e.y); return { at: h, yaw: Math.atan2(e.x, e.z), pitch: Math.atan2(e.y, l), dist: d, fov: Math.min(46, (Math.atan2(high / 2, d) * 360) / PI) }; }
  #wide() { return this.#from(at(MID, 0.70, 0.98), at(MID + 0.30, -2.05, 1.74), 3); }
  /** How one looks at somebody, high: how much of them, from the top of the picture to the bottom, in meters. With him the cat is in the picture, too */
  #shot(k, high = 1.15) {
    const s = this.crew[k], q = this.#frame(s.f.pos, w), d = q.z, x = q.x, side = d < MID - 0.2 ? -1 : d > MID + 0.2 ? 1 : 0, sat = s.f.sit != null; if (k === 'watch' && sat) return this.#from(at(8.02, 0.21, 1.02), at(9.10, -0.76, 1.50), high);
    return this.#from(at(d - side * 0.1, x, sat ? 1.04 : s.f.S.eyes.y - 0.18), at(MID - (side || 1) * 0.65, sat && x > 1.2 ? x - 1.55 : Math.min(-0.75, x - 1.15), sat ? 1.62 : 1.74), k === 'juno' ? high * 1.15 : high);
  }
  /** The same, and lower down by so many meters, if the hands belong to it as well */
  #lower(k, high, by) { const o = this.#shot(k, high); o.at.y -= by; return o; }
  /** One after the other: [who, what, to whom]. The view goes over to whoever talks. shots: another way to look at some of them, by their number, or null: it stays as it is. heard: what happens with a line */
  #lines(list, { last = 'Continue', shots = {}, heard } = {}) {
    let i = 0, done = false; this.tell.begin(list.map((k) => k[1]), { who: () => this.soul.name, face: () => this.crew.faces[this.soul.who] || HORN, voice: 120, last, heard: () => { const n = i++, [who, , to] = list[n]; this.#talks(who, to); const k = n in shots ? shots[n] : who === 'tomek' ? this.#wide() : this.#shot(who); if (k) this.look(k); heard?.(n); }, end: () => { done = true; } }); return () => done;
  }
  #talks(who, to) { const s = who === 'tomek' ? this.tomek : this.crew[who], o = this.soul; if (s !== o) { o.word = 0; o.talks = false; s.talks = true; this.soul = s; } if (this.tell.on) this.tell.on.voice = s.P.voice; if (who === 'tomek') this.level.sound.speaker(); this.speaks = who; this.to = to; }
  #head(s, o) { return o.copy(s.f.pos).setY(s.f.pos.y + (s.f.sit != null ? 1.22 : s.f.S.eyes.y)); }
  /** Everybody looks at whoever talks, and whoever talks looks at the one it is for */
  #eyes() {
    const C = this.crew, k = this.on ? this.speaks : null, S = C[k], o = this.eye, cat = this.cat.pos; if (S) this.#head(S, o); else if (k === 'tomek') o.copy(this.tomek.eyes); else o.copy(cat).setY(cat.y + 0.27); const near = this.on || this.farewell.here;
    for (const s of C.list) {
      if (s.away || !(this.homes[s.who] || s === C.cup)) continue; if (!near || s.act === 'head') { s.heeds = null; continue; } if (s !== S) { s.heeds = s === C.watch && this.on && this.n > 2 && k !== 'captain' && k !== 'walk2' ? s.f.world(this.low.set(0.03, 0.76, 0.62)) : o; continue; }
      const t = this.to, h = (this.aims[k] ||= new V()), T = C[t]; if (T) this.#head(T, h); else if (t === 'cat') h.copy(cat).setY(cat.y + 0.28); else if (t === 'down') s.f.world(h.set(0.03, 0.76, 0.62)); else at(MID, 0.2, 1.05, h); s.heeds = h;
    }
  }
  /** Somebody gets loud, and she goes back to the near end of the table. There she is out of everybody's way, too */
  #backs(p, dt) { const there = this.#go(p, dt * 1.6, MID, -1.5, FAR); this.sits = there; this.toward = FAR; return there; }
  /** From the line with the number k on somebody is loud, and she goes back */
  *#loud(p, list, k, then) { let loud = false; const said = this.#lines(list, { heard: (n) => { if (n === k) { loud = true; then(); } } }); yield (dt) => { const there = !loud || this.#backs(p, dt); return said() && there; }; }
  /** One step along the table. True when she is there and looks the right way */
  #go(p, dt, d, x, yaw) { const q = at(d, x, 0.74, c), X = q.x - p.pos.x, Z = q.z - p.pos.z, l = Math.hypot(X, Z), far = l > 0.05, k = far ? Math.atan2(X, Z) : yaw, off = Math.abs(wrapAngle(k - p.yaw)); p.yaw = dampAngle(p.yaw, k, 8, dt); const u = (this.pace = damp(this.pace || 0, far ? (off < 0.9 ? Math.min(1.05, 0.2 + l * 2.2) : 0.1) : 0, 9, dt)); if (l > 1e-4) { const m = Math.min(l, u * dt); p.pos.x += (X / l) * m; p.pos.z += (Z / l) * m; } p.hostSpeed = far ? u : off > 0.35 ? 0.35 : 0; return !far && off < 0.15; }
  *#to(p, d, x, yaw) { this.sits = false; yield (dt) => this.#go(p, dt, d, x, yaw); this.toward = yaw; this.sits = true; }
  *#tale(p, on) {
    if (!on) { this.ease = 1.2; yield* this.walk(p); yield* this.leap(p, at(MID, NEAR, 0.74), { yaw: FAR }); } this.base = TOP; yield wait(this.dark ? 1.2 : 0.3); this.dark = false;
    if (this.n < 2) { this.look(this.#wide()); yield this.#lines(SAY.open, { shots: { 0: null, 7: this.#wide() } }); this.#step(2); }
    if (this.n < 3) yield* this.#who(p); if (this.n < 4) yield* this.#proof(p, 0); if (this.n < 5) yield* this.#proof(p, 1); if (this.n < 6) yield* this.#why(p); if (this.n < 7) yield* this.#card(p); this.idle = true; yield () => false;
  }

  // ---- in front of whom
  *#who(p) {
    const C = this.crew, G = this.game, S = this.shot; G.hud.hint('W A S D goes from one to the next, and a click makes her sit down there', 7); this.picks = true;
    const turn = () => { const k = ROWS[this.row], who = k[Math.min(this.col, k.length - 1)], q = C[who].f.pos, x = clamp(this.#frame(q, w).x, NEAR + 0.05, REACH), o = at(MID, x, 0, b); return { who, x, side: k.length < 2 ? 0 : this.col ? 1 : -1, yaw: Math.atan2(q.x - o.x, q.z - o.z) }; };
    for (;;) {
      let push = [1, 1], t = 0, k = turn(); this.speaks = this.to = null; this.sits = false; this.look(this.#wide()); yield (dt, input) => { // one step for each press of a key
        t += dt; const m = input.move, x = Math.abs(m.x) > 0.5 ? Math.sign(m.x) : 0, y = Math.abs(m.y) > 0.5 ? Math.sign(m.y) : 0, z = Math.sign(input.zoom || 0), was = k.who, R = ROWS.length - 1; if (y && y !== push[1]) this.row = clamp(this.row - y, 0, R); if (z) this.row = clamp(this.row + z, 0, R); if (x && x !== push[0]) { if (!this.row) this.row = 1; this.col = x > 0 ? 1 : 0; } push = [x, y]; k = turn(); if (k.who !== was) { G.audio.tick(1); t = Math.min(t, 1); }
        this.#go(p, dt, MID, k.x, k.yaw); this.#head(C[k.who], (this.eyes ||= new V())); at(MID, clamp(this.#frame(p.pos, w).x + 0.50, -0.6, 1.0), 1.0, S.look); S.yaw = VIEW + k.side * 0.12; S.pitch = 0.38; S.dist = 2.1; this.view.fov = 44; if (G.state === 'play') G.hud.prompt(`Sit down in front of ${C[k.who].name.replace(/^The /, 'the ')}`); this.idle = t > 14; if (t < 0.3 || !input.hit('act')) return false; this.idle = false; return true;
      };
      yield* this.#to(p, MID, k.x, k.yaw); this.eyes = null; const who = k.who; if (who === 'watch') break;
      this.look(this.#shot(who, 1.3)); yield wait(0.7); yield this.#lines([[who, SAY.not[who], who === 'captain' ? 'cat' : 'captain'], who === 'captain' ? ['juno', SAY.glad, 'captain'] : SAY.help[this.wrong] ? ['juno', SAY.help[this.wrong++], 'cat'] : ['captain', SAY.time[this.wrong++ % 3], 'cat']], { shots: { 1: null } });
    }
    // It is quiet for a moment, and everybody looks at him
    this.picks = false; this.#quiet(0.45); this.speaks = 'watch'; this.to = 'cat'; this.look(this.#shot('watch', 1.05)); yield wait(2.2); yield this.#lines(SAY.him, { heard: (n) => { if (n === 2) this.#feel('doubt'); } }); this.#quiet(1); this.#step(3, 1, 'She sat down in front of him', p.pos.clone().setY(p.pos.y + 0.4));
  }
  /** What they all do and feel from now on, see FEEL. null: as usual again. slam: who brings a fist down on the table */
  #feel(k) { const C = this.crew; for (const s of C.list) if (!k) s.mood = null; if (!k) { for (const w of ['table1', 'table2', 'sofa', 'chess', 'rack', 'walk2']) if (C[w].f.sit != null) C[w].act = null; C.renzo.act = 'speaks'; if (C.bench.f.sit != null) C.bench.act = 'flat'; return; } const F = FEEL[k]; for (const w in F) { const s = C[w]; if (!s || s.away) continue; s.mood = F[w][1]; if (w !== 'cup' && w !== 'juno' && w !== 'captain') { s.act = F[w][0]; s.low = 0; } } }
  #slam(who) { const s = this.crew[who], A = this.game.audio; s.low = 0; s.act = 'fist'; this.level.later(0.30, () => { if (!this.on) return; A.thud?.(0.5); A.tone({ f: 82, f1: 48, t: 0.22, g: 0.26, a: 0.002 }); for (const [f, d] of [[2450, 0.02], [3100, 0.05], [2700, 0.10]]) A.tone({ f, t: 0.10, g: 0.018, wet: 1, a: 0.002, delay: d }); const R = this.game.rig; if (R) R.shake = 0.25; }); }
  /** They all breathe in at once */
  #gasp() { const A = this.game.audio; for (const [f, d, g] of [[1500, 0, 0.05], [2100, 0.07, 0.04], [1200, 0.13, 0.05], [1800, 0.2, 0.03]]) A.hiss({ f0: f * 0.7, f1: f * 1.5, t: 0.42, g, q: 1.4, delay: d }); }
  /** The rumble of the engines steps back, and no music begins */
  #quiet(k) { this.farewell.hushes(k); const m = this.game.audio.score; if (m && k < 1) m.grave = true; }

  // ---- one thing after the other
  /** The captain asks, the cat looks for the right thing and takes it */
  *#takes(p, i) {
    let got = null; yield this.#lines([['captain', (this.asked === i ? SAY.again : SAY.ask)[i], 'watch']]); this.asked = i; this.look({ at: at(MID, 1.215, 0.92), yaw: VIEW, pitch: 1.14, dist: 0.98, fov: 40 }); yield* this.#to(p, MID, 0.36, FAR); this.eyes = null; const left = THINGS.filter((k) => !(k.id === 'strip' && this.n > 3) && !(k.id === 'pin' && this.n > 4)); this.mark = left.findIndex((k) => k.id === 'radio');
    yield* this.picks_(p, SAY.which[i], left.map((k) => { const ok = RIGHT[i].includes(k.id); return { at: k.at, r: k.r, label: `Take ${k.name}`, says: ok ? null : k.no[i], then: () => { if (ok) got = k.id; else this.#talks(k.who, 'cat'); } }; }), 0, () => got, { on: (x, y, o) => this.#on(x, y, o), yaw: VIEW, bare: true, hint: 'W A S D goes from one thing to the next, and a click takes it' });
    this.speaks = null; const k = THINGS.find((q) => q.id === got); yield* this.#to(p, MID + k.at[0] / 1000, 1.36 - k.at[1] / 1000 - 0.25, FAR); p.swat(); yield wait(0.2); this.eyes = null; this.#bites(got); this.game.audio.rustle?.(0.06); yield wait(0.35); return got;
  }
  /** To him, and down in front of him. lines: what he says meanwhile */
  *#brings(p, id, i, lines) {
    this.look(this.#shot('watch')); this.sits = false; const said = lines && this.#lines(lines); let there = false; yield (dt) => { there ||= this.#go(p, dt, MID + 0.10, 0.16, OUTW + PI); if (there) { p.hostSpeed = 0; this.toward = OUTW + PI; this.sits = true; } return there && (!said || said()); };
    if (!lines) yield this.choose('Put it down in front of him'); const m = this.items[id], S = this.level.when.strip, to = this.#laid(i, new V()), q1 = new Q(); p.swat(); this.level.scene.attach(m); const from = m.position.clone(), q0 = m.quaternion.clone(), s0 = m.scale.x; this.#flat(id, OUTW + PI, q1); m.scale.setScalar(s0); to.y = TOP + this.#high(id); let k = 0; this.game.audio.rustle?.(0.08);
    yield (dt) => { k = Math.min(1, k + dt / 0.6); const u = smooth(0, 1, k); m.position.lerpVectors(from, to, u); m.position.y += Math.sin(u * PI) * 0.05; m.scale.setScalar(s0 + (1 - s0) * u); m.quaternion.slerpQuaternions(q0, q1, u); if (id === 'strip') S.bend(u); else m.bend?.(0.55 * (1 - u)); return k >= 1; }; this.level.sound.tap(); yield wait(0.7);
  }
  *#proof(p, i) { const id = yield* this.#takes(p, i); yield* this.#brings(p, id, i); if (i) yield* this.#loud(p, SAY.how, 1, () => { this.#feel('dario'); this.#slam('bench'); }); else yield* this.#confesses(); this.#step(4 + i, 1, ['When it was taken', 'Where it was'][i], p.pos.clone().setY(p.pos.y + 0.4)); yield wait(0.8); }

  /** He says it, and for a moment nobody can say anything */
  *#confesses() { const C = this.crew; yield this.#lines(SAY.when); this.#quiet(0.35); this.speaks = 'watch'; this.to = 'down'; C.watch.act = 'flat'; this.look(this.#shot('watch', 0.95)); yield wait(1.6); yield this.#lines(SAY.did); this.#gasp(); this.#feel('shock'); C.renzo.act = 'speaks'; yield wait(0.5); this.look(this.#wide()); yield wait(2.2); yield this.#lines(SAY.no, { shots: { 1: this.#lower('renzo', 1.55, 0.30) }, heard: (n) => { if (n) C.renzo.act = 'points'; } }); this.#quiet(0.7); C.watch.act = null; }

  // ---- why
  /** He does not wait for the third thing. It is told in parts, and whoever leaves in the middle hears the rest of it later */
  *#why(p) {
    const C = this.crew, W = C.watch, K = C.captain, S = (l, o) => this.#lines(l, o), next = () => { this.part++; }; if (!this.part) { const id = yield* this.#takes(p, 2); yield* this.#brings(p, id, 2, SAY.why); this.third = id; next(); if (!this.paid) this.earn(1, 'Why', p.pos.clone().setY(p.pos.y + 0.4)); this.paid = true; /* not at the end of it, when they go out */ yield wait(0.6); } else if (this.part > 1) yield (dt) => this.#backs(p, dt); else yield* this.#to(p, MID + 0.10, 0.16, OUTW + PI);
    if (this.part === 1) { this.#quiet(0.7); this.#feel('after'); yield* this.#loud(p, SAY.dish, 3, () => this.#feel('letters')); next(); yield wait(0.8); }
    if (this.part === 2) { this.#quiet(0.7); yield* this.#loud(p, SAY.pin, 4, () => { this.#feel('matti'); this.game.audio.thud?.(); }); yield wait(0.5); yield S(SAY.voice); this.#quiet(0.35); this.speaks = 'watch'; this.to = 'down'; W.act = 'flat'; yield wait(0.9); this.look(this.#shot('watch', 0.95)); yield wait(3.2); next(); }
    if (this.part === 3) { W.act = 'flat'; this.#quiet(0.35); yield S(SAY.eleven); this.#gasp(); this.speaks = null; this.look(this.#wide()); yield wait(1.5); this.#feel('rage'); C.chess.act = 'leans'; C.renzo.act = 'speaks'; this.#quiet(0.7);
      yield S(SAY.rage, { shots: { 0: this.#lower('renzo', 1.55, 0.30), 1: this.#lower('chess', 1.3, 0.12), 2: this.#lower('rack', 1.25, 0.1) }, heard: (n) => { if (!n) C.renzo.act = 'points'; if (n === 1) this.#slam('chess'); if (n === 2) W.act = 'head'; } }); this.look(this.#wide()); yield wait(2.2); yield S(SAY.hope); W.act = 'flat'; this.#feel('after'); yield S(SAY.tree); yield wait(1.6); next(); }
    if (this.part === 4) { this.#quiet(0.7); yield S(SAY.all); next(); }
    // The captain asks for his card, and he takes it off himself
    this.#quiet(0.7); W.act = null; yield S(SAY.captain); this.speaks = 'watch'; this.to = 'down'; this.look(this.#shot('watch', 1.05)); const k = (this.card_ ||= pass(1.35)); k.visible = false; yield wait(0.8); W.gives = 0; yield () => W.gives > 0.95; W.f.hold('R', k, ...PINCH); k.visible = true; yield () => W.gives > 2.35; W.f.drop('R'); this.level.scene.add(k); W.f.world(k.position.set(0.02, 0.742, 0.60)); k.quaternion.setFromAxisAngle(UP, VIEW + 0.5).multiply(T4.setFromEuler(E.set(-PI / 2, 0, 0))); this.level.sound.tap(); W.gives = null; W.act = 'flat'; yield wait(1.6);
    yield S(SAY.door, { shots: { 1: null }, heard: (n) => { if (n) for (const [who, x] of [['watch', 0.22], ['table1', -0.30]]) this.#put(who, [7.32, x], guest); /* they get up while nobody looks */ } }); k.visible = false; K.f.hold('R', k, ...PINCH); yield S(SAY.two, { shots: { 1: null } }); this.speaks = null; yield wait(0.5); this.#leave(); yield* this.#watches(p);
  }
  /** The three of them go out through the open hatch, one after the other, whatever she does meanwhile */
  #leave() { const way = (x) => { const q = at(7.32, x); return [[q.x, q.z], [3.5, 5.75], [2.3, 5.3], [0.9, 5.3], [0.15, 4.9], [0, 4.0], ...[0, 14, 28, 42, 56].map((a) => [Math.sin((a * PI) / 180) * 2.8, Math.cos((a * PI) / 180) * 2.8])]; }; this.leaving = { t: 0, go: [['walk1', way(-0.8), 0.2], ['watch', way(0.22), 1.6], ['table1', way(-0.3), 3.0]] }; this.#step(6); }
  #leaves(dt) {
    const Z = this.leaving, F = this.farewell, C = this.crew; if (!Z) return; Z.t += dt; for (const g of Z.go) { if (!g[3] && Z.t > g[2]) { g[3] = true; F.sends(g[0], g[1], 0, 0.98); } else if (g[3] && !F.ways[g[0]] && !C[g[0]].away) C[g[0]].leave(); } if (!F.on) F.strides(dt); if (Z.t > 2.5 && !Z.clear) { Z.clear = true; this.#clears_(); }
    if (Z.t > 26 || Z.go.every((g) => C[g[0]].away)) { for (const g of Z.go) { delete F.ways[g[0]]; C[g[0]].leave(); } this.leaving = null; }
  }
  *#watches(p) { const k = at(8.95, 0.95, 1.62), h = new V(0.9, Y + 1.05, 5.4), e = k.clone().sub(h), l = Math.hypot(e.x, e.z); this.look({ at: h, yaw: Math.atan2(e.x, e.z), pitch: Math.atan2(e.y, l), dist: e.length() }); this.eyes = new V(0.3, Y + 1.2, 5.0); this.toward = Math.atan2(0.3 - p.pos.x, 5 - p.pos.z); yield () => !this.leaving; this.eyes = null; yield wait(1.2); this.#quiet(1); this.#feel(null); }

  // ---- the card
  *#card(p) {
    const C = this.crew, K = C.captain, G = this.game, L = this.level, k = (this.card_ ||= pass(1.35)), B = p.model.bones, neck = new V(), aim = () => { B.neck.getWorldPosition(neck).y += 0.02; return neck; }; let t = 0; this.speaks = null; yield () => !this.leaving; this.#clears_(); this.eyes = null; this.look(this.#shot('captain')); yield* this.#to(p, MID, 0.5, FAR); yield wait(0.5); k.visible = false; K.f.hold('R', k, ...PINCH);
    yield this.#lines(SAY.close, { heard: (n) => { if (n === 3) { k.visible = K.grip = true; } } }); yield* this.#to(p, MID, 1.36, FAR); yield this.#lines(SAY.night, { shots: { 0: this.#shot('captain', 1.0) } }); this.speaks = 'captain'; this.to = 'cat'; yield this.choose('Turn around'); this.look(this.#from(at(MID, 1.48, 1.16), at(8.36, -0.15, 1.40), 1.15)); yield* this.#to(p, MID, 1.34, VIEW + 0.06); yield wait(0.7); // so that everybody can see it
    K.takes = aim().clone(); yield (dt) => { K.takes.lerp(aim(), 1 - Math.exp(-5 * dt)); return (t += dt) > 1.15; }; K.f.drop('R'); L.sound.tap(); this.wears(); t = 0; yield (dt) => (t += dt) > 0.7; K.takes = null; K.grip = false; yield wait(0.3); this.look(this.#from(at(MID, 1.32, 1.03), at(8.46, 0.06, 1.20), 0.80)); p.model.purr = 1; G.audio.trill(); yield wait(0.7); const mine = G.settings.quest === 'ship:table' || !L.log.followed; this.#step(7, 2, 'She belongs to the crew', p.pos.clone().setY(p.pos.y + 0.74)); L.log.ended('ship:table'); L.log.began('ship:tern'); if (mine) L.log.follow('ship:tern');
    const see = this.#from(at(MID, 1.55, 1.12), at(8.10, -0.45, 1.72), 1.35); yield this.#lines(SAY.now, { shots: { 0: null } }); yield this.#lines(SAY.crew, { shots: { 0: see, 1: null, 2: null } }); this.#music(); p.model.purr = 0; yield this.#lines(SAY.next, { shots: { 0: see, 1: null, 2: null, 3: null, 4: null }, last: 'Done' }); this.speaks = null; G.hud.hint('The ship\u2019s computer is up on the bridge. You can still look around on board first, if you like', 6);
  }
  #music() { this.farewell.hushes(1); this.level.later(6, () => { const m = this.game.audio.score; if (m) m.grave = false; }); }

  /** She has got up. What was half done is as it was before */
  left(p) {
    const C = this.crew, W = C.watch, K = C.captain; this.clears(); this.speaks = this.to = null; p.model.purr = 0; this.#music(); this.since = 0; if (!this.up) return; K.takes = null; K.grip = false; K.f.drop('R'); this.#feel(null); if (this.n > 5) return; W.act = W.gives = null; W.f.drop('R'); this.card_?.removeFromParent(); if (W.f.sit == null) for (const k of ['watch', 'table1']) this.#put(k, SEAT[k], sits, true); this.#lay();
  }
  hops(p) { p.vel.set(0, 0, 0); }

  // ---- with every picture
  /** The captain talks to everybody on board. If the cat is on the bridge she just says it */
  #calls() { this.n = 1; this.game.note(NOTES[0]); this.air = [...SAY.call]; const L = this.level; L.activities.push(CARD()); L.log.all = null; L.log.began('ship:table'); L.log.follow('ship:table'); }
  #airs(dt) {
    const C = this.crew, G = this.game, K = C.captain; if ((this.gap -= dt) > 0 || G.state !== 'play' || G.hud.open || C.busy || C.list.some((s) => s.word > 0)) return; const text = this.air.shift(); if (Math.abs(this.cat.pos.y - K.floor) < 2 && K.near < 9) { this.gap = K.say(text) + 0.9; K.gaze = 5; return; } if (!this.loud) this.level.sound.speaker(); this.loud = true; const t = Math.max(1.6, G.audio.murmur(text, K.P.voice, true)); G.hud.say('The captain, over the loudspeaker', text, t + 2.8, { portrait: C.faces.captain }); this.gap = t + 1.3;
  }
  /** She is in the commons, and nobody else has her: it goes dark, and half an hour later everybody sits there */
  #gathers() {
    const p = this.cat, R = this.game.rig; this.dark = true; this.level.parting = true; this.farewell.dark(() => { if (p.host) p.release(); this.game.hud.hush(); this.crew.next = null; this.#set(); p.spawn({ x: 0, z: 9, yaw: FAR }); at(MID, NEAR, 0.74, p.pos); p.yaw = FAR; p.sync(0); if (R) R.snap(p); this.#begin(p, true); const S = this.view, W = this.shot; for (const k of ['yaw', 'pitch', 'dist']) S[k] = W[k]; S.look.copy(W.look); }, 2.2, 'Half an hour later');
  }
  update(dt) {
    super.update(dt); const L = this.level, G = this.game, C = this.crew, D = L.drift, F = this.farewell, p = this.cat, play = G.state === 'play', calm = D.phase === 'way' && !p.host && !L.dinner.has && !L.lint?.has && !L.case.some((q) => q !== this && (q.on || q.has)) && !L.captain?.phase && !L.still && !F.on && !F.night;
    if (!this.n && play && L.how.n > 4 && L.why.n > 6) { this.age += calm && C.free ? dt : 0; if (this.age > 4) this.#calls(); }
    if (this.air.length) this.#airs(dt); else if (this.n === 1 && !this.up && !F.night && play) { this.gap -= dt; this.near_ = calm && F.here && p.grounded && !G.hud.open && !(this.gap > 0) && !C.list.some((s) => s.word > 0) ? this.near_ + dt : 0; if (this.near_ > 1.6) this.#gathers(); }
    if (this.badge) { this.wears(); this.badge.update(dt); } if (!this.up) return; if (this.n > 5 && !this.leaving && this.items) this.items.letter.visible = false; L.parting = true; if (this.n < 7) C.quiet = Math.max(C.quiet, 1); this.#leaves(dt); this.#eyes(); this.paws(dt);
    if (this.n > 6 && !this.on && play && !F.night) { this.since += dt; if (F.unseen) this.#home(); else if (this.since > 25 && F.here && !p.host && !G.hud.open && !C.list.some((s) => s.word > 0)) { this.since = -99; F.dark(() => { if (this.up) this.#home(); G.hud.hush(); }, 2, 'Later that night'); } }
  }
}
/** In the list of what there is to do, as soon as the captain has called */
export const CARD = () => ({ id: 'table', name: 'Everybody at one table', hint: 'In the commons, at the long table next to the round window', cap: 6, got: 0 });
