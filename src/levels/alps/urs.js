import * as THREE from 'three';
import { clamp, dampAngle, lerp, smooth } from '../../core/util.js';
import { CHAPTERS, SECOND } from '../../core/pockets.js';
import { Hermit, STROKE, CAMEO } from '../../entities/hermit.js';
import { LapSeat, Toy } from '../toy.js';
import { LINES } from './lines.js';

const V = THREE.Vector3, tmp = new V();
/** Before the next chapter: this many seconds outside, and at some point this many metres from the door. Shorter once the portal is open. */
const AWAY = 25, HURRY = 8, FAR = 11;
/** What each chapter pays, and how many finds he talks about on a visit in that chapter. */
const PAY = [0, 3, 3, 4, 4, 4], PAID = ['', 'He has got used to you', 'You two get along', 'A good listener', 'A very good model', 'Old friends'], ROOM = [0, 0, 1, 2, 1, 2];
const NUDGE = { 1: 'There is a light in the hut. He might like to see you again', 4: 'The surprise in the hut must be ready by now' };

/**
 * The man in the hut. His story has five chapters, one a visit: he has his moment with the cat, goes back to his carving,
 * and takes the next step only when the cat has been out for a while and has come back.
 *  part   the chapter they are in, or the last one: 1 stranger, 2 the knees, 3 why he is here, 4 the ears, 5 yours now
 *  done   that chapter is over      out, far   how long and how far the cat has been away since
 *  trust  0 has not met the cat, 1 has, 2 has put down milk, 3 the cat may sit on his knees, 4 it has
 */
export class Urs extends LapSeat {
  constructor(level) {
    super(level, 'lap'); level.urs = this; const S = level.hut.seat, P = this.game.past; this.yaw = S.yaw; this.secs = STROKE; this.said = {}; this.told = {}; this.mood = 'carve'; this.t0 = 0; this.queue = []; this.eyes = 0; this.shown = 0;
    // What he remembers from the last time the game was played
    this.part = this.game.pockets.has('wood') ? 5 : CHAPTERS.map((k) => P.has(k)).lastIndexOf(true) + 1; this.done = this.part > 0; this.out = this.trip = this.done ? 999 : 0; this.far = this.done; this.trust = [0, 2, 4, 4, 4, 4][this.part]; this.named = this.done; this.again = this.part === 5;
    this.g = new Hermit(level.M, level.env); this.g.group.position.copy(S.pos); this.g.group.rotation.y = S.yaw; level.scene.add(this.g.group); this.g.group.updateMatrixWorld(true); this.g.lap(this.pos); this.g.group.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    if (this.part === 4) this.#carved(2); else if (this.part === 5) this.#carved(this.#fox());
    const k = level.hut, at = (d) => ({ x: S.pos.x + Math.sin(S.yaw) * d, z: S.pos.z + Math.cos(S.yaw) * d }), y = S.pos.y; level.physics.addCylinder({ ...at(-0.05), r: 0.34, top: y + 1.55, bottom: y, tag: 'nocam' }); this.knees = level.physics.addBox({ ...at(0.4), hx: 0.24, hz: 0.2, top: this.pos.y + 0.02, bottom: y, yaw: S.yaw, tag: 'nocam' });
    this.view = { yaw: S.yaw + 0.55, pitch: 0.2, dist: 2.35, dip: 0.42, look: new V(S.pos.x + Math.sin(S.yaw) * 0.2, y + 1.02, S.pos.z + Math.cos(S.yaw) * 0.2) };
    this.words = { first: LINES.lap[0], more: LINES.lap.slice(1), done: LINES.lapEnd[0] }; this.milk = new Milk(level, this); this.model = new Sitting(level, this);
    const W = level.weather; W.when('warning', () => this.#call()); W.when('storm', () => { this.after = 9; }); W.when('clear', () => { if (W.round) this.after = 1; if (this.rang) this.missed = true; this.rang = false; });
  }
  get home() { return this.level.hut.inside(this.cat.pos) > 0.4; }
  /** The cat has been away long enough for the next chapter. */
  get ready() { return this.done && this.far && this.out > (this.level.portal?.isOpen ? HURRY : AWAY); }
  /** For the list of things to do. */
  get hint() { const D = this.done; return this.part === 5 && D ? (this.game.pockets.has('fox') ? 'Old friends now. The door is open' : 'Old friends now. He is carving again') : D && this.ready ? 'He keeps looking at the door. Go and see him' : D ? 'He needs time. Go out and play, then come back' : ['', 'Keep him company for a while', 'He has made room on his knees', 'He wants to tell you something', 'He needs a cat to look at', 'He has something for you'][this.part]; }

  // ---- Talking ----
  /** Speaks one line. With `next` it stays until it is clicked away. His name appears once he has given it. */
  speak(line, next) {
    const G = this.game; this.talk = Math.max(1.5, G.audio.murmur(line.t, 112, true)); if (!G.audio.ctx) this.talk = 2.2; if (/I am Urs/.test(line.t)) this.named = true; this.gap = this.talk + 7; this.eyes = this.talk + 1.2;
    return G.hud.say(this.named ? 'Urs' : 'The man in the hut', line.t, this.talk + 2.8, { portrait: CAMEO, gloss: line.gloss, next });
  }
  /** The next line of a group: the opening one first, then round the rest. */
  pick(group) { const L = LINES[group], n = (this.said[group] = (this.said[group] ?? -1) + 1); return L[n < L.length ? n : 1 + ((n - 1) % (L.length - 1))]; }
  say(group) { this.speak(this.pick(group)); }
  #fresh(group) { return (this.said[group] ?? -1) < LINES[group].length - 1; }
  /** Tells a list of lines, one click each. A function in the list is something he does; if that returns a function, he goes on once it says so. */
  tell(list, done) { this.play = { list, done, i: 0, wait: 0.4, line: false }; this.queue = []; }
  #tell(dt, home) {
    const S = this.play, G = this.game; if (!S) return; const here = home && !this.cat.host && G.state === 'play'; this.eyes = 0.6;
    // A line that is up stays up, unless the cat walks off. What it has not heard to the end is said again later
    if (S.line) { S.age += dt; if (here || G.state === 'dialog') return; if (S.age < S.full) S.i--; this.#shut(); return; }
    if (!here || (S.wait -= dt) > 0 || this.talk > 0 || (S.hold && !S.hold())) return; S.hold = null; if (S.i >= S.list.length) { this.play = null; this.gap = 9; S.done?.(); return; }
    const x = S.list[S.i++]; if (typeof x === 'function') { S.hold = x() || null; return; } S.full = this.speak(x, S.i < S.list.length ? 'Continue' : 'Done'); S.line = true; S.age = 0;
  }
  /** Ends the line that is up. `more` leaves the box where it is, because the next one follows at once. */
  #shut(more) { const S = this.play; S.line = false; S.wait = more ? 0 : 0.5; this.talk = 0; this.game.audio.hushSpeech(); if (!more) this.game.hud.hush(); }
  /** A click: first the rest of the words, then on to the next line. */
  #next() { const S = this.play; if (!S?.line) return; if (S.age < S.full) { S.age = S.full; this.game.hud.sayAll(); return; } this.#shut(S.i < S.list.length && typeof S.list[S.i] !== 'function'); }
  /** What a click does while he is telling something. In the pause between two lines it does nothing, so quick clicking never turns into a swipe. */
  prompt() { return this.play && this.home && (this.play.line || this.play.wait > 0) ? { pos: this.g.face(new V()), act: () => this.#next() } : null; }

  // ---- The story ----
  /** The cat has come in. */
  #enter() {
    const L = LINES, G = this.game, trip = this.trip, next = this.ready, carried = this.carried, hello = this.missed && !carried ? [this.pick('worried')] : []; this.here = true; this.carried = this.missed = false; this.trip = 0; this.fresh = carried;
    if (this.part === 0) { this.part = this.trust = 1; this.mood = 'startled'; this.t0 = 0; this.gap = 3; G.hud.banner('Discovered', 'The Mountain Hut', 'Somebody lives here', 3); this.level.later(0.9, () => { this.say('startled'); this.queue = [this.pick('startled')]; }); return; }
    if (this.play) return; this.shown = 0; this.poured = false; const greet = carried ? [] : [L.greet[this.part + 1]].filter(Boolean);
    if (!next) { if (trip > 20 && !carried && !hello.length) hello.push(...(this.#deed() || [this.pick('back')])); this.queue = hello; return; }
    this.out = 0; this.far = false; if (this.part === 5) { this.#pay(4, 'Good to see you'); if (this.#second(hello, carried)) return; this.queue = hello.length || carried || (this.level.portal.isOpen && !this.bye) ? hello : [this.again ? L.old : this.pick('back')]; if (!carried) this.again = false; return; }
    this.part++; this.done = false; this.sat = false; this.trust = Math.max(this.trust, this.part === 2 ? 3 : 4); this.gap = 2;
    if (this.part === 2) this.queue = [...hello, ...greet];
    if (this.part === 3) this.tell([...hello, ...greet, ...this.#thing(), ...L.story, L.hook[3]], () => this.#finish());
    if (this.part === 4) this.tell([...hello, ...this.#thing(), L.greet[4]]);
    if (this.part === 5) this.tell([...hello, ...L.gift.slice(carried ? 1 : 0, 2), () => { this.giving = true; }, L.gift[2], () => this.#give(), ...L.gave], () => this.#finish());
  }
  /** His second carving. Nobody asks for it, it only gets on when the cat keeps coming: three visits to see it grow, and one to take it away. */
  #second(hello, carried) {
    const G = this.game, L = LINES, k = SECOND.findIndex((s) => !G.past.has(s)); if (G.pockets.has('fox') || (this.level.portal.isOpen && !this.bye)) return false; this.again = false;
    if (k >= 0) { G.past.add(SECOND[k]); this.#carved(this.#fox()); this.queue = [...hello, ...(carried ? [] : [L.second[k]]), ...(k === 2 && !carried && G.pockets.has('pup') ? [L.secondPup] : [])]; return true; }
    this.#carved(5); this.tell([...hello, ...L.fox.slice(0, 2), () => { this.giving = true; }, L.fox[2], () => this.#give('fox', 'He has carved a fox!', 'It is made from the same block as the cat, and it holds one paw up, as if it were stepping onto a train.'), ...L.foxed]); return true;
  }
  /** How far the second carving is, as a stage for carvingGeo. */
  #fox() { const P = this.game.past; return this.game.pockets.has('fox') ? 0 : P.has('tail') ? 4 : P.has('legs') ? 3 : 0; }
  /** The chapter is over. Now the cat has to go out before he takes the next step. */
  #finish() { const k = this.part; this.done = true; this.out = 0; this.far = false; if (CHAPTERS[k - 1]) this.game.past.add(CHAPTERS[k - 1]); this.#pay(PAY[k], PAID[k]); }
  #pay(points, label) { const a = this.model.activity; if (a.got < a.cap) this.game.fulfill('urs', points, label, this.cat.pos); }
  /** One more line, and back to the carving. */
  #hook(k) { this.speak((this.foul && LINES.hookStorm[k]) || LINES.hook[k]); this.#finish(); if (k === 1) this.level.later(this.talk + 2, () => { if (this.done && this.part === 1) this.game.hud.hint(`He needs a little time. ${this.foul ? 'When the storm is over, go' : 'Go'} out and play, then come back and see him`, 6); }); }
  /** The lines for something the cat has brought that he has not talked about yet, the newest first. */
  #thing() {
    const G = this.game, S = this.level.secrets, id = [...G.pockets.list].reverse().find((k) => LINES.things[k] && (k === 'sock' || !G.past.has(k)) && !(k === 'scarf' && this.fresh)); if (!id || this.shown >= ROOM[this.part]) return []; this.shown++; G.past.add(id); const T = [...LINES.things[id]];
    if (id === 'sock') T.splice(2, 0, () => { G.lose('sock'); G.audio.trill(); S.find('sock', this.pos); this.earn(4, 'A pair again', this.pos); }); return T;
  }
  /** Something it did outside that he has seen or heard, and has not mentioned yet. */
  #deed() { const k = Object.keys(LINES.deeds).find((k) => this.level.deeds.has(k) && !this.told[k]); if (!k || this.level.weather.phase === 'storm') return null; this.told[k] = true; return LINES.deeds[k]; }
  /** The cat has sat still for long enough. The ears are on. */
  posed() { this.#carved(2); this.game.particles.sparkle(this.g.carving.getWorldPosition(new V()), 26); this.game.audio.gain(4); this.tell([LINES.pose.done, (this.foul && LINES.hookStorm[4]) || LINES.hook[4]], () => this.#finish()); }
  #give(id = 'wood', title = 'He has carved you!', text = 'A small wooden cat, sitting up very straight. The ears took eleven years. Urs says it is yours now, and that it probably always was.') {
    const G = this.game; let had = false; G.audio.fanfare(); G.particles.sparkle(this.g.carving.getWorldPosition(new V()), 40);
    G.found({ icon: id, title, text, then: () => { G.keep(id); this.giving = false; this.#carved(0); had = true; } }); return () => had;
  }
  /** 0 a new block of wood, 1 a cat without ears, 2 the cat that is playing, 3 to 5 a fox that gets its tail and then its ears. */
  #carved(stage) { this.g.carve(stage, this.game.who); }
  /** He would like the cat to sit for him. */
  get wants() { return this.part === 4 && !this.done && !this.play; }

  // ---- The weather ----
  get foul() { return this.level.weather.phase === 'storm'; }
  #call() {
    if (this.level.cave.k > 0.5) return; const known = this.trust > 0; if (this.home) { this.game.hud.hint('The wind is getting up outside. This is a good place to be', 5); return; } const d = this.cat.pos.distanceTo(this.level.hut.doorAt); [0, 0.34, 0.68, 1.2, 1.54].forEach((t, i) => this.level.later(t, () => { this.level.door.ring(i % 2 ? -1 : 1); this.game.audio.cowbell(0.62, 1.1 * smooth(110, 5, d)); })); this.rang = known;
    if (known && !this.cat.host) this.level.later(1.9, () => this.say('storm')); else this.game.hud.hint('The light has gone flat and the wind is getting up. Something is coming. Rocks and spruces keep the worst of it off', 6);
  }
  /** He finds the cat in the snow, and it wakes up beside his stove. That counts as a visit, too. */
  rescue() { this.rang = false; if (this.play?.line) this.#shut(); this.queue = []; this.speak(LINES.rescued[0]); }
  awake() { this.said.rescued ??= 0; this.say('rescued'); this.queue = [this.pick('rescued')]; if (this.part === 0) { this.part = this.trust = 1; this.mood = 'wary'; this.t0 = 6; this.here = true; this.fresh = true; } else { this.here = false; this.carried = true; } }
  /** His scarf, round a cat's neck. It stays on. */
  wrap(p) { if (!this.scarf) { p.model.wearScarf(this.level.env); this.scarf = p.model.scarf; } this.game.keep('scarf'); }
  /** Remarks about bells and broken things, when he is in the mood. */
  remark(group) { if (this.trust > 0 && this.home && this.gap < 3 && this.talk <= 0 && !this.play && !this.queue.length && !this.cat.host) { this.say(group); this.gap += 9; } }

  markers() { return this.trust > 0 ? [{ pos: tmp.copy(this.pos).setY(this.pos.y + 0.3).clone(), label: this.named ? 'Urs' : 'The man in the hut' }] : []; }
  target(p) { return this.trust < 3 || this.wait > 0 || this.wants || p.pos.distanceTo(this.pos) > 1.75 ? null : { pos: this.pos, label: 'Curl up on his knees', range: 1.75, weight: -0.2, act: () => this.sit(p) }; }
  sit(p) { const E = LINES.lapEnd; this.laps = (this.laps ?? -1) + 1; this.words.done = E[this.laps % E.length]; this.queue = []; super.sit(p); }
  released(p) { super.released(p); if (this.g.stroke > 1) { this.trust = 4; this.sat = true; } }
  petted() { this.trust = 4; }

  update(dt) {
    const p = this.cat, G = this.game, d = p.pos.distanceTo(this.pos), door = p.pos.distanceTo(this.level.hut.doorAt), near = door < 30, home = this.home, free = !p.host && G.state === 'play'; this.g.group.visible = near; this.talk -= dt; this.gap -= dt; this.eyes -= dt; this.wait = Math.max(0, (this.wait || 0) - dt); this.t0 += dt;
    if (!home && G.state === 'play') { this.out += dt; this.trip += dt; if (door > FAR) this.far = true; if (this.trip > 3) { this.here = false; this.queue = []; if (this.part === 1 && !this.done && this.trust === 2) this.#finish(); } }
    if (this.ready && this.out > 45 && NUDGE[this.part] && this.nudged !== this.part && free && !home && this.level.weather.phase === 'clear' && this.level.cave.k < 0.5) { this.nudged = this.part; G.hud.hint(NUDGE[this.part], 5); }
    this.#tell(dt, home); if (!near) return; const L = this.level, quiet = home && free && !this.play && this.talk <= 0;
    if (home) { this.rang = false; if (!L.found.hut) { L.found.hut = true; L.journal(); } if (!this.here && quiet && !this.queue.length) this.#enter(); }
    if (this.mood === 'startled' && this.t0 > 4.5) this.mood = 'wary';
    if (this.queue.length) { if (home && !this.play && this.talk < -1.3 && G.state === 'play' && (free || p.host === L.warmth)) this.speak(this.queue.shift()); } else if (quiet && !this.play) this.#chat(dt);
    // Landing on his knees counts as asking, once he is ready for it
    if (free && !this.play && !this.wants && this.trust >= 3 && p.lastLanding?.col === this.knees && !this.wait) this.sit(p);
    const seen = home && (this.play || this.queue.length || this.eyes > 0), posing = p.host === this.model, first = this.part === 1 && !this.done && home;
    const mood = this.on ? (p.pose === 'sleep' ? 'pet' : 'offer') : posing ? 'carve' : this.giving && home ? 'give' : this.mood === 'startled' ? 'startled' : first ? (this.milk.t < 1.4 ? 'offer' : 'wary') : seen || (home && this.wants) ? 'tell' : home && this.part === 2 && !this.done ? 'offer' : 'carve';
    if (d < 9) this.g.update(dt, { cat: home ? tmp.copy(p.pos).setY(p.pos.y + 0.4) : null, mood, talk: this.talk > 0, peek: posing }); else if (Math.random() < 0.3) this.g.update(dt / 0.3, { cat: null, mood: 'carve', talk: this.talk > 0 });
  }
  /** What he does next when nobody is talking. */
  #chat(dt) {
    const k = this.part, L = this.level, open = L.portal.isOpen; if (this.after > 0) { if ((this.after -= dt) <= 0 && this.trust > 0) this.say(this.foul ? 'stormInside' : 'clear'); return; }
    if (k === 2 && !this.done && this.sat && this.talk < -1) { this.#hook(2); return; } if (this.gap > 0) return;
    if (k === 1 && !this.done) { if ((this.said.curious ?? -1) < 1) this.say('curious'); else if (this.trust < 2) { this.trust = 2; this.say('milk'); this.milk.serve(); } else if (this.milk.empty || this.milk.t > 26) this.#hook(1); return; }
    if (k === 2 && !this.done) { this.say('offer'); this.gap = this.asked ? 22 : 14; this.asked = true; return; }
    if (k === 4 && !this.done) { this.speak(LINES.pose.ask); this.gap = 20; return; }
    if (open && !this.bye && this.done) { if (k === 5) { this.bye = true; this.tell(LINES.goodbye); return; } if (!this.stay) { this.stay = true; this.speak(LINES.stay); return; } }
    const T = k > 1 ? this.#thing() : []; if (T.length) { this.tell(T); return; }
    // Fresh milk now and then. After that he mutters to himself
    if (k > 1 && !this.poured && !(this.milk.full > 0)) { this.poured = true; this.say('milk'); this.milk.serve(); return; }
    this.say(this.foul ? 'stormInside' : k === 1 && this.#fresh('curious') ? 'curious' : k === 1 && this.#fresh('startled') ? 'startled' : k === 5 && this.#fresh('next') ? 'next' : 'idle'); this.gap += 14;
  }
}

/** Sitting still in front of him, so that he can see what ears look like. */
export class Sitting extends Toy {
  constructor(level, urs) {
    super(level, 'urs'); this.urs = urs; const S = level.hut.seat, s = Math.sin(S.yaw), c = Math.cos(S.yaw); this.secs = 9; this.k = 0; this.pos = new V(S.pos.x + s * 1.3, S.pos.y, S.pos.z + c * 1.3); this.yaw = S.yaw + Math.PI;
    this.view = { yaw: S.yaw + 1.05, pitch: 0.13, dist: 2.3, dip: 0.4, look: new V(S.pos.x + s * 0.72, S.pos.y + 0.72, S.pos.z + c * 0.72) };
  }
  markers() { return this.urs.wants ? [{ pos: this.pos, label: 'Sit here' }] : []; }
  target(p) { return this.urs.wants && p.pos.distanceTo(this.pos) < 2.4 ? { pos: this.pos, label: 'Sit for him', range: 2.4, weight: -1.2, act: () => { this.t = 0; this.from = p.pos.clone(); this.line = this.k ? 1 : 0; p.attach(this); } } : null; }
  control(dt, p, input, mv) {
    const U = this.urs, W = LINES.pose, t = (this.t += dt), u = smooth(0, 0.6, t); p.pos.lerpVectors(this.from, this.pos, u); p.pos.y = lerp(this.from.y, this.level.physics.ground(this.pos.x, this.pos.z, this.pos.y + 0.4).y, u) + Math.sin(u * Math.PI) * 0.16; p.yaw = dampAngle(p.yaw, this.yaw, 9, dt); p.pose = t < 0.55 ? 'rise' : 'sit'; p.happy = 1;
    if (t < 1.2) return true; this.k += dt / this.secs; this.game.hud.timer(clamp(1 - this.k), Math.ceil((1 - this.k) * this.secs), 'Sit still. He is looking at your ears');
    if (this.line === 0) { this.line = 1; U.speak(W.sit); } else if (this.line === 1 && this.k > 0.55 && U.talk <= 0) { this.line = 2; U.speak(W.half); }
    if (this.k >= 1) { U.posed(); return false; } if (mv.mag > 0.4 || input.hit('jump')) { U.speak(W.moved); U.gap = 14; return false; } return true;
  }
  released() { this.game.hud.timer(null); }
}

/** A saucer, put down as if by accident. */
export class Milk extends Toy {
  constructor(level, urs) {
    super(level, 'milk'); this.urs = urs; this.pos = level.hut.saucer.clone(); this.t = 99; this.full = 0; this.g = new THREE.Group(); this.g.visible = false; level.scene.add(this.g);
    const dish = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.006], [0.07, 0.004], [0.085, 0.012], [0.15, 0.036], [0.153, 0.041], [0.146, 0.042], [0.084, 0.02], [0, 0.016]].map((q) => new THREE.Vector2(...q)), 40), new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.25, envMap: level.env, envMapIntensity: 0.5, side: THREE.DoubleSide })), rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.0035, 6, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2c4f96, roughness: 0.3 })); rim.position.y = 0.0415; dish.castShadow = dish.receiveShadow = true;
    this.milk = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.2, envMap: level.env, envMapIntensity: 0.5 })); this.milk.receiveShadow = true; this.g.add(dish, rim, this.milk);
  }
  get empty() { return this.done; }
  serve() { this.set = this.done = false; this.t = 0; this.full = 1; this.g.visible = true; this.a = this.urs.g.face(new V()).lerp(this.pos, 0.35); this.a.y = this.pos.y + 0.55; }
  markers() { return this.full > 0 ? [{ pos: this.pos, label: 'Milk' }] : []; }
  target(p) { return this.full > 0 && this.t > 1.5 && p.pos.distanceTo(this.pos) < 1.3 ? { pos: this.pos, label: 'Lap up the milk', range: 1.3, weight: -0.5, act: () => { this.s = 0; this.from = p.pos.clone(); this.face = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); this.tick = 0; p.attach(this); } } : null; }
  control(dt, p, input, mv) {
    this.s += dt; const u = smooth(0, 0.35, this.s); p.yaw = this.face; tmp.copy(this.pos).addScaledVector(new V(Math.sin(this.face), 0, Math.cos(this.face)), -0.52); p.pos.lerpVectors(this.from, tmp.setY(this.level.physics.ground(tmp.x, tmp.z, this.from.y + 0.3).y), u); p.pose = 'stalk'; p.happy = 1;
    if (this.s > 0.5) { this.full = Math.max(0, this.full - dt / 4.2); p.model.purr = 0.5; if ((this.tick -= dt) < 0) { this.tick = 0.24; this.game.audio.lap(); p.model.lookT.pitch = 0.25 + (this.dip = !this.dip) * 0.22; } }
    if (this.full <= 0) { this.done = true; const a = this.activity; if (a.got < a.cap) this.earn(6, 'Milk moustache', p.pos); this.game.particles.hearts(tmp.copy(p.pos).setY(p.pos.y + 0.7), 5); return false; } return !(this.s > 0.8 && (mv.mag > 0.4 || input.hit('jump')));
  }
  released(p) { p.model.purr = 0; }
  update(dt) { if (!this.g.visible) return; this.t += dt; const u = smooth(0, 1.2, this.t); this.g.position.lerpVectors(this.a, this.pos, u); this.g.position.y += Math.sin(u * Math.PI) * 0.06; const r = lerp(0.075, 0.128, Math.sqrt(this.full)); this.milk.scale.set(r, 1, r); this.milk.position.y = lerp(0.017, 0.033, this.full); this.milk.visible = this.full > 0.02; if (this.t < 1.3 && this.t + dt >= 1.2 && !this.set) { this.set = true; this.game.audio.tone({ f: 1900, f1: 1700, t: 0.12, g: 0.05, type: 'triangle' }); } }
}
