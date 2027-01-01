import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth } from '../../core/util.js';
import { CHAPTERS, SECOND } from '../../core/pockets.js';
import { Hermit, STROKE, CAMEO } from '../../entities/hermit.js';
import { befriend, shins } from '../../entities/rub.js';
import { LapSeat, Toy } from '../toy.js';
import { LINES, ONCE } from './lines.js';
import { heard, own } from '../../core/bycat.js';

const V = THREE.Vector3, tmp = new V();
/** Before the next chapter: this many seconds outside, and at some point this many metres from the door. Shorter once the portal is open. */
const AWAY = 25, HURRY = 8, FAR = 11;
/** What each chapter pays. */
const PAY = [0, 3, 3, 4, 4, 4], PAID = ['', 'He has got used to you', 'You two get along', 'A good listener', 'A very good model', 'Old friends'];
/** On one visit he talks about this many finds and mutters this many everyday lines, besides the greeting. Before the last chapter he must have taken this many steps (see `steps` in lines.js), one for each find. */
const FINDS = 2, SMALL = 1, STEPS = LINES.steps.length;
/** The chapter after the last one, only for a cat that got its carving before he had decided to go home. */
const DECIDED = 6;
const NUDGE = { 1: 'There is a light in the hut, and he might like to see you again', 4: 'The surprise in the hut must be ready by now' };

/**
 * The man in the hut. His story has five chapters, one a visit: he has his moment with the cat, goes back to his carving,
 * and takes the next step only when the cat has been out for a while and has come back.
 * A visit opens with one thing only: a chapter, or something the cat has found, or an everyday greeting. See #enter.
 * The third chapter also needs the bench with the view, and the fifth needs four finds that he has talked about.
 *  part   the chapter they are in, or the last one: 1 stranger, 2 the knees, 3 why he is here, 4 the ears, 5 yours now
 *  done   that chapter is over      out, far   how long and how far the cat has been away since
 *  trust  0 has not met the cat, 1 has, 2 has put down milk, 3 the cat may sit on his knees, 4 it has
 */
export class Urs extends LapSeat {
  constructor(level) {
    super(level, 'lap'); level.urs = this; const S = level.hut.seat, P = this.game.past; this.yaw = S.yaw; this.secs = STROKE; this.said = this.game.said; this.small = SMALL; this.asked = 0; this.mood = 'carve'; this.t0 = 0; this.queue = []; this.eyes = 0; this.shown = 0;
    // What he remembers from the last time the game was played
    this.part = this.game.pockets.has('wood') ? 5 : CHAPTERS.map((k) => P.has(k)).lastIndexOf(true) + 1; this.done = this.part > 0; this.out = this.trip = this.done ? 999 : 0; this.far = this.done; this.trust = [0, 2, 4, 4, 4, 4][this.part]; this.named = this.done || this.said.count('curious') > 1;
    this.g = new Hermit(level.M, level.env); this.g.group.position.copy(S.pos); this.g.group.rotation.y = S.yaw; level.scene.add(this.g.group); this.g.group.updateMatrixWorld(true); this.g.lap(this.pos); this.g.group.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    if (this.part === 4) this.#carved(2); else if (this.part === 5) this.#carved(this.#fox());
    const k = level.hut, at = (d) => ({ x: S.pos.x + Math.sin(S.yaw) * d, z: S.pos.z + Math.cos(S.yaw) * d }), y = S.pos.y; level.physics.addCylinder({ ...at(-0.05), r: 0.34, top: y + 1.55, bottom: y, tag: 'nocam' }); this.knees = level.physics.addBox({ ...at(0.4), hx: 0.24, hz: 0.2, top: this.pos.y + 0.02, bottom: y, yaw: S.yaw, tag: 'nocam' });
    befriend(this, shins(this.g, y, 0.5), { known: () => this.trust >= 3 });
    this.view = { yaw: S.yaw + 0.55, pitch: 0.2, dist: 2.35, dip: 0.42, look: new V(S.pos.x + Math.sin(S.yaw) * 0.2, y + 1.02, S.pos.z + Math.cos(S.yaw) * 0.2) };
    const this_ = this, next = () => this.pick('lap'); this.words = { get first() { return next(); }, more: { length: 1, get 0() { const m = own(this_.game, 'urs', LINES.coats); if (m) { heard(this_.game, 'urs'); return m; } return next(); } }, done: null }; this.milk = new Milk(level, this); this.model = new Sitting(level, this);
    const W = level.weather; W.when('warning', () => this.#call()); W.when('storm', () => { this.after = 9; }); W.when('clear', () => { this.after = W.round && this.home ? 1 : 0; if (this.rang) this.missed = true; this.rang = false; });
  }
  get home() { return this.level.hut.inside(this.cat.pos) > 0.4; }
  /** The cat has been away long enough for the next chapter. */
  get ready() { return this.done && this.far && this.out > (this.level.portal?.isOpen ? HURRY : AWAY); }
  /** Has the cat sat on his bench? See secrets.js. */
  get benched() { return this.level.secrets.has('bench'); }
  /** He has sent the cat to the bench, and it has not been there yet. */
  get sends() { return this.part === 2 && this.done && !this.benched; }
  /** How many steps he has taken towards going home. */
  get steps() { return this.said.count('steps'); }
  /** For the list of things to do. */
  get hint() {
    const D = this.done, has = (k) => this.game.pockets.has(k), n = Math.min(this.steps, STEPS); if (!D) return ['', 'Keep him company for a while', 'He has made room on his knees', 'He wants to tell you something', 'He needs a cat to look at', 'He has something for you'][this.part];
    if (this.#due() || this.#show()) return this.ready ? (this.#show() && this.#due() !== DECIDED ? 'You have something to show him, so go and see him' : 'He keeps looking at the door, so go and see him') : 'He needs time, so go out and play, then come back';
    return this.sends ? 'He will tell you why he is here. First sit on his bench, on the way to the Tooth' : this.part === 4 ? this.game.buddies.home('pup') && !this.game.past.has('pup') ? 'He has not met the pup yet, so bring it along' : `Bring him things you find, because they make him think. ${n} of ${STEPS} so far` : has('fox') ? 'You are old friends now, and the door is open' : 'You are old friends now, and he is carving again';
  }

  // ---- Talking ----
  /** Speaks one line. With `next` it stays until it is clicked away. His name appears once he has given it. */
  speak(line, next) {
    const G = this.game; this.talk = Math.max(1.5, G.audio.murmur(line.t, 112, true)); if (!G.audio.ctx) this.talk = 2.2; if (/I am Urs/.test(line.t)) this.named = true; this.gap = this.talk + 7; this.eyes = this.talk + 1.2;
    return G.hud.say(this.named ? 'Urs' : 'The man in the hut', line.t, this.talk + 2.8, { portrait: CAMEO, gloss: line.gloss, next, leave: next && (() => { this.hushed = true; }) });
  }
  /** The next line of a group. Those in ONCE run out, and then there is nothing to say. The others begin again. */
  pick(group) { const L = LINES[group], n = this.said.count(group); if (n >= L.length && ONCE.has(group)) return null; this.said.add(group); return L[n % L.length]; }
  /** Says it, if there is something left to say. */
  say(group) { const line = this.pick(group); if (line) this.speak(line); return !!line; }
  /** Tells a list of lines, one click each. A function in the list is something he does; if that returns a function, he goes on once it says so. */
  tell(list, done) { this.play = { list, done, i: 0, wait: 0.4, line: false }; this.queue = []; }
  #tell(dt, home) {
    const S = this.play, G = this.game; if (!home || !S) this.hushed = false; if (!S) return; const here = home && !this.cat.host && !this.hushed && G.state === 'play'; this.eyes = 0.6;
    // A line that is up stays up, unless the cat walks off or has had enough (`hushed`). What it has not heard to the end is said again later
    if (S.line) { S.age += dt; if (here || G.state === 'dialog') return; if (S.age < S.full) S.i--; this.#shut(); return; }
    if (!here || (S.wait -= dt) > 0 || this.talk > 0 || (S.hold && !S.hold())) return; S.hold = null; if (S.i >= S.list.length) { this.play = null; this.gap = 9; S.done?.(); return; }
    const x = S.list[S.i++]; if (typeof x === 'function') { S.hold = x() || null; return; } S.full = this.speak(x, S.list.slice(S.i).some((q) => typeof q !== 'function') ? 'Continue' : 'Done'); S.line = true; S.age = 0;
  }
  /** Ends the line that is up. `more` leaves the box where it is, because the next one follows at once. */
  #shut(more) { const S = this.play; S.line = false; S.wait = more ? 0 : 0.5; this.talk = 0; this.game.audio.hushSpeech(); if (more) this.game.hud.linger(); else this.game.hud.hush(); }
  /** A click: first the rest of the words, then on to the next line. */
  #next() { const S = this.play; if (!S?.line) return; if (S.age < S.full) { S.age = S.full; this.game.hud.sayAll(); return; } this.#shut(S.i < S.list.length && typeof S.list[S.i] !== 'function'); }
  /** What a click does while he is telling something. In the pause between two lines it does nothing, so quick clicking never turns into a swipe. */
  prompt() { return this.play && this.home && !this.hushed && (this.play.line || this.play.wait > 0) ? { pos: this.g.face(new V()), act: () => this.#next() } : null; }

  // ---- The story ----
  /**
   * The cat has come in. If it has been away for long enough this is a new visit, and that opens with exactly one of these:
   * the next chapter, something it has found (a chapter and a find take turns), or an everyday greeting.
   */
  #enter() {
    const L = LINES, G = this.game, { ready, carried, missed, done } = this; this.here = true; this.carried = this.missed = false; this.trip = 0;
    if (this.part === 0) { this.part = this.trust = 1; this.mood = 'startled'; this.t0 = 0; this.gap = 3; G.hud.banner('Discovered', 'The Mountain Hut', 'Somebody lives here', 3); this.level.later(0.9, () => { this.say('startled'); this.#say(this.pick('startled')); }); return; }
    // Carried in from a storm: he has said what he has to say. His story waits until the cat comes in by itself
    if (this.play || carried) return; if (!ready) { if (!done) this.asked = 0; else if (missed) this.#say(this.pick('worried')); return; }
    this.out = this.shown = this.asked = 0; this.far = this.poured = this.belled = false; this.small = SMALL; const due = this.#due();
    if (this.#show() && (!due || (this.turn && due !== DECIDED))) { this.turn = false; this.#find(); return; }
    if (due) { this.turn = true; this.shown = FINDS; this.skip = false; this.#chapter(due); return; }
    if (this.part === 5) { this.#pay(4, 'Good to see you'); if (this.#parting) return; if (G.pockets.has('letter') && this.#say(this.pick('posted'))) return; if (this.#second()) return; }
    if (this.sends && this.#say(this.pick('bench'))) return; const deed = missed ? null : this.#deed(); if (deed) this.#say(...deed); else this.#say((missed && this.pick('worried')) || this.pick('back'));
  }
  /** Lines that come one after the other by themselves. True if there were any. */
  #say(...lines) { this.queue = lines.filter(Boolean); return this.queue.length > 0; }
  /** The chapter that comes next, or 0 while something is still missing for it. */
  #due() { const k = this.part, any = this.skip; if (!this.done) return 0; return k === 1 ? 2 : k === 2 ? (this.benched || any ? 3 : 0) : k === 3 ? 4 : k === 4 ? (this.steps >= STEPS || any ? 5 : 0) : this.game.past.has('promise') ? 0 : DECIDED; }
  #chapter(k) {
    const L = LINES, P = this.game.past; if (k === DECIDED) { this.tell(L.decided, () => P.add('promise')); return; } this.part = k; this.done = this.sat = false; this.trust = Math.max(this.trust, k === 2 ? 3 : 4); this.gap = 2;
    if (k === 2) { this.sat = P.has('lap'); this.#say(L.greet[2]); } if (k === 3) this.tell(L.story, () => this.#finish()); if (k === 4) this.tell([L.greet[4]]);
    if (k === 5) this.tell([...L.gift.slice(0, 2), () => { this.giving = true; }, L.gift[2], () => this.#give(), ...L.decided], () => { P.add('promise'); this.#finish(); });
  }
  /** His second carving. Nobody asks for it, it only gets on when the cat keeps coming: three visits to see it grow, and one to take it away. */
  #second() {
    const G = this.game, L = LINES, k = SECOND.findIndex((s) => !G.past.has(s)); if (G.pockets.has('fox')) return false;
    if (k >= 0) { G.past.add(SECOND[k]); this.#carved(this.#fox()); return this.#say(L.second[k], k === 2 && G.buddies.along('pup') && L.secondPup); }
    this.#carved(5); this.tell([...L.fox.slice(0, 2), () => { this.giving = true; }, L.fox[2], () => this.#give('fox', 'He has carved a fox!', 'It is made from the same block as the cat, and it holds one paw up, as if it were stepping onto a train.'), ...L.foxed]); return true;
  }
  /** The portal is open, his story is told, and he has not said goodbye yet. */
  get #parting() { const P = this.game.past; return this.level.portal.isOpen && this.part === 5 && this.done && P.has('promise') && !P.has('bye'); }
  /** How far the second carving is, as a stage for carvingGeo. */
  #fox() { const P = this.game.past; return this.game.pockets.has('fox') ? 0 : P.has('tail') ? 4 : P.has('legs') ? 3 : 0; }
  /** The chapter is over. Now the cat has to go out before he takes the next step. */
  #finish() { const k = this.part; this.done = true; this.out = 0; this.far = false; if (CHAPTERS[k - 1]) this.game.past.add(CHAPTERS[k - 1]); this.#pay(PAY[k], PAID[k]); }
  #pay(points, label) { const a = this.model.activity; if (a.got < a.cap) this.game.fulfill('urs', points, label, this.cat.pos); }
  /** One more line, and back to the carving. */
  #hook(k) { this.speak((this.foul && LINES.hookStorm[k]) || LINES.hook[k]); this.#finish(); if (k === 1) this.level.later(this.talk + 2, () => { if (this.done && this.part === 1) this.game.hud.hint(`He needs a little time. ${this.foul ? 'When the storm is over, go' : 'Go'} out and play, then come back and see him`, 6); }); }
  /**
   * What the cat has found and he has not talked about yet, in the order it was found. It is a queue that lasts: what does not fit into this visit is still there on the next one, and on another day.
   * After two of them he keeps the rest until he has told why he is here, or the steps would come too early.
   */
  #waiting() { const G = this.game; return this.part < 2 || !this.done || (this.part === 2 && this.steps > 1) ? [] : G.pockets.list.filter((k) => LINES.things[k] && (k === 'sock' || !G.past.has(k)) && !G.buddies.home(k) && !G.outfit.off(k)); }
  /** The step that follows a find. Once he has decided to go there are no more. */
  #step() { const n = this.steps; return this.game.past.has('promise') || n >= STEPS || (n > 1 && this.part < 3) ? [] : LINES.steps[n]; }
  /** Is there a find to talk about, or a step that is still missing for one he has talked about? */
  #show() { const P = this.game.past; return this.#waiting().length > 0 || (this.part > 1 && this.done && this.#step().length > 0 && this.steps < Object.keys(LINES.things).filter((k) => P.has(k)).length); }
  /** Talks about the find at the head of the queue. It leaves the queue when he has come to the end. */
  #find() {
    const G = this.game, P = G.past; if (this.shown >= FINDS || !this.#show()) return false; this.shown++; const id = this.#waiting()[0], again = id && P.has(id), step = again ? [] : this.#step(), T = again ? [this.pick('sockAgain')].filter(Boolean) : id ? [...LINES.things[id]] : [];
    if (id === 'loco') T.splice(1, 0, () => { P.add('loco'); G.lose('loco'); G.audio.trill(); this.earn(4, 'His locomotive is back', this.pos); });
    if (id === 'sock') T.splice(1, 0, () => { P.add('sock'); G.lose('sock'); G.audio.trill(); this.level.secrets.find('sock', this.pos); this.earn(4, 'A pair again', this.pos); });
    this.tell([...T, ...step], () => { if (id) P.add(id); if (step.length) this.said.add('steps'); }); return true;
  }
  /** Something it did outside that he has seen or heard, and has not mentioned yet. */
  #deed() { const k = Object.keys(LINES.deeds).find((k) => this.level.deeds.has(k) && !this.said.count(k)); if (!k || this.foul) return null; this.said.add(k); return LINES.deeds[k]; }
  /** The cat has sat still for long enough. The ears are on. */
  posed() { this.#carved(2); this.game.particles.sparkle(this.g.carving.getWorldPosition(new V()), 26); this.game.audio.gain(4); this.tell([LINES.pose.done, (this.foul && LINES.hookStorm[4]) || LINES.hook[4]], () => this.#finish()); }
  #give(id = 'wood', title = 'He has carved you!', text = 'A small wooden cat, sitting up very straight. The ears took eleven years, and Urs says it is yours now.') {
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
    if (this.level.cave.k > 0.5) return; const known = this.trust > 0; if (this.home) { this.game.hud.hint('The wind is getting up outside, and this is a good place to be', 5); return; } const d = this.cat.pos.distanceTo(this.level.hut.doorAt); [0, 0.34, 0.68, 1.2, 1.54].forEach((t, i) => this.level.later(t, () => { this.level.door.ring(i % 2 ? -1 : 1); this.game.audio.cowbell(0.62, 1.1 * smooth(110, 5, d)); })); this.rang = known;
    if (known && !this.cat.host) this.level.later(1.9, () => this.say('storm')); else this.game.hud.hint('The light has gone flat and the wind is getting up. A storm is coming. Rocks and spruces keep the worst of it off', 6);
  }
  /** He finds the cat in the snow, and it wakes up beside his stove. */
  rescue() { this.rang = false; if (this.play?.line) this.#shut(); this.queue = []; this.say('rescued'); }
  awake() { this.say('woke'); this.small = 0; this.shown = FINDS; this.poured = true; if (this.part === 0) { this.part = this.trust = 1; this.mood = 'wary'; this.t0 = 6; this.here = true; } else { this.here = false; this.carried = true; } }
  /** His scarf, round a cat's neck. It stays on until she takes it off, and he puts it on her again the next time. */
  wrap() { const G = this.game; G.keep('scarf'); G.outfit.choose('scarf', true); }
  /** Remarks about what the cat has just done in here (bells, broken things, the cheese, the clock), one a visit, when he is in the mood. */
  remark(group) { if (this.done && !this.belled && this.home && this.gap < 3 && this.talk <= 0 && !this.play && !this.queue.length && !this.cat.host && this.say(group)) { this.belled = true; this.gap += 9; } }

  markers() { return this.sends && !this.home ? [{ pos: this.level.secrets.seat, label: 'His bench' }] : this.trust > 0 ? [{ pos: tmp.copy(this.pos).setY(this.pos.y + 0.3).clone(), label: this.named ? 'Urs' : 'The man in the hut' }] : []; }
  target(p) { if (this.hushed && this.play && p.pos.distanceTo(this.pos) < 2.6) return { pos: this.g.face(new V()), label: 'Go on listening', range: 2.6, weight: -0.6, act: () => { this.hushed = false; this.play.wait = 0.1; } }; return this.trust < 3 || this.wait > 0 || this.wants || p.pos.distanceTo(this.pos) > 1.75 ? null : { pos: this.pos, label: 'Curl up on his knees', range: 1.75, weight: -0.2, act: () => this.sit(p) }; }
  // Once it has been on his knees he never coaxes it again, however short it was
  sit(p) { this.words.done = this.pick('lapEnd'); this.queue = []; this.pawed = this.batT = this.outK = 0; this.game.past.add('lap'); super.sit(p); }
  /** On his knees the beard is within reach. */
  get chin() { return this.on && this.t > 1.8 ? { pos: this.g.face(this.chinAt ||= new V()), label: 'Bat the beard' } : null; }
  paw(p) {
    if (this.t < 1.8) return true; if (this.batT > 0.9) return true; const G = this.game, n = ++this.pawed; this.batT = 1.9; this.level.later(0.42, () => { if (!this.on) return; p.swat(); this.bv = (this.bv || 0) + (n % 2 ? 1 : -1) * 9; G.audio.rustle(0.1); });
    if (n < 4) this.earn(1, ['Soft', 'It moves', 'It moves back'][n - 1], p.pos); if (n === 2 && this.talk <= 0) this.level.later(0.7, () => { if (this.on) this.say('beard'); }); return true;
  }
  /** While she is busy with the beard she moves back a little, so that her paw comes out under his chin. He goes on petting. */
  control(dt, p, input, mv) { const yaw = p.yaw, stay = super.control(dt, p, input, mv); this.batT -= dt; const busy = stay && this.batT > 0, k = (this.outK = damp(this.outK || 0, busy ? 1 : 0, 9, dt)), S = Math.sin(this.yaw), C = Math.cos(this.yaw); p.pos.x += (S * 0.05 - C * 0.2) * k; p.pos.z += (C * 0.05 + S * 0.2) * k; if (busy) { p.yaw = dampAngle(yaw, this.yaw + Math.PI / 2 + 0.2, 12, dt); p.pose = 'loaf'; p.model.purr = 1; } return stay; }
  /** The beard swings when it has been hit. On top of what hermit.js does with it. */
  #sway(dt) { this.bv = (this.bv || 0) + (-(this.ba || 0) * 90 - (this.bv || 0) * 4) * dt; this.ba = (this.ba || 0) + this.bv * dt; const b = this.g.beard.bones; b.tip.rotation.z += this.ba * 0.55; b.tip.rotation.x -= Math.abs(this.ba) * 0.3; b.jaw.rotation.z = this.ba * 0.12; }
  released(p) { super.released(p); this.trust = 4; this.sat = true; }
  petted() { this.trust = 4; }

  update(dt) {
    const p = this.cat, G = this.game, d = p.pos.distanceTo(this.pos), door = p.pos.distanceTo(this.level.hut.doorAt), near = door < 30, home = this.home, free = !p.host && G.state === 'play'; this.g.group.visible = near; this.talk -= dt; this.gap -= dt; this.eyes -= dt; this.wait = Math.max(0, (this.wait || 0) - dt); this.t0 += dt;
    if (!home && G.state === 'play') { this.out += dt; this.trip += dt; if (door > FAR) this.far = true; if (this.trip > 3) { this.here = false; this.queue = []; if (this.part === 1 && !this.done && this.trust === 2) this.#finish(); } }
    if (this.ready && this.out > 45 && NUDGE[this.part] && this.#due() && this.nudged !== this.part && free && !home && this.level.weather.phase === 'clear' && this.level.cave.k < 0.5) { this.nudged = this.part; G.hud.hint(NUDGE[this.part], 5); }
    this.#tell(dt, home); if (!near) return; const L = this.level, quiet = home && free && !this.play && this.talk <= 0;
    if (home) { this.rang = false; if (!L.found.hut) { L.found.hut = true; L.journal(); } if (!this.here && quiet && !this.queue.length) this.#enter(); }
    if (this.mood === 'startled' && this.t0 > 4.5) this.mood = 'wary';
    if (this.queue.length) { if (home && !this.play && this.talk < -1.3 && G.state === 'play' && (free || p.host === L.warmth)) this.speak(this.queue.shift()); } else if (quiet && !this.play && !this.guest) this.#chat(dt); /* guest: a dog at his feet, see visitors.js */
    // Landing on his knees counts as asking, once he is ready for it
    if (free && !this.play && !this.wants && this.trust >= 3 && p.lastLanding?.col === this.knees && !this.wait) this.sit(p);
    const seen = home && (this.play || this.queue.length || this.eyes > 0), posing = p.host === this.model, first = this.part === 1 && !this.done && home;
    const mood = this.on ? (p.pose === 'sleep' || this.batT > 0 ? 'pet' : 'offer') : this.guest ? this.guest.mood : posing ? 'carve' : this.giving && home ? 'give' : this.mood === 'startled' ? 'startled' : first ? (this.milk.t < 1.4 ? 'offer' : 'wary') : seen || (home && this.wants) ? 'tell' : home && this.part === 2 && !this.done ? 'offer' : 'carve';
    if (d < 9) { this.g.update(dt, { cat: this.guest ? this.guest.eye : home ? tmp.copy(p.pos).setY(p.pos.y + 0.4) : null, mood, talk: this.talk > 0, peek: posing, hand: this.guest?.hand }); this.#sway(dt); } else if (Math.random() < 0.3) this.g.update(dt / 0.3, { cat: null, mood: 'carve', talk: this.talk > 0 });
  }
  /** What he does next when nobody is talking. */
  #chat(dt) {
    const k = this.part, L = this.level, P = this.game.past, open = L.portal.isOpen, done = this.done; if (this.after > 0 && done) { if ((this.after -= dt) <= 0) this.say(this.foul ? 'stormInside' : 'clear'); return; }
    if (k === 2 && !done && this.sat && this.talk < -1) { if (this.benched) this.#hook(2); else this.tell([LINES.hook[2], LINES.toBench], () => this.#finish()); return; } if (this.gap > 0) return;
    if (k === 1 && !done) { if (this.said.count('curious') < 2) this.say('curious'); else if (this.trust < 2) { this.trust = 2; this.say('milk'); this.milk.serve(); } else if (this.milk.empty || this.milk.t > 26) this.#hook(1); return; }
    // He asks twice on one visit, and then he waits
    if (k === 2 && !done) { if (this.asked < 2 && !P.has('lap')) { this.say('offer'); this.gap = this.asked++ ? 22 : 14; } return; }
    if (k === 4 && !done) { if (!this.asked++) this.say('ask'); return; }
    if (this.#parting) { this.tell(LINES.goodbye, () => P.add('bye')); return; } if (open && done && k < 5 && P.add('stay')) { this.speak(LINES.stay); return; }
    if (this.#find()) return;
    // Fresh milk now and then. After that he mutters to himself, but not much
    if (k > 1 && !this.poured && !(this.milk.full > 0)) { this.poured = true; this.milk.serve(); if (this.small > 0 && this.say('milk')) this.small--; this.gap = Math.max(this.gap, 9) + 5; return; }
    if (this.small-- > 0) { (k === 1 && this.say('curious')) || (k === 5 && !this.game.pockets.has('letter') && this.say('next')) || this.say('idle'); this.gap = Math.max(this.gap, 9) + 14; }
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
    if (t < 1.2) return true; this.k += dt / this.secs; this.game.hud.timer(clamp(1 - this.k), Math.ceil((1 - this.k) * this.secs), 'Sit still, he is looking at your ears');
    if (this.line === 0) { this.line = 1; U.speak(W.sit); } else if (this.line === 1 && this.k > 0.55 && U.talk <= 0) { this.line = 2; U.speak(W.half); }
    if (this.k >= 1) { U.posed(); return false; } if (mv.mag > 0.4 || input.hit('jump')) { if (!this.moved) { this.moved = true; U.speak(W.moved); } U.gap = 14; return false; } return true;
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
