import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../../core/util.js';
import { befriend, standing } from '../../entities/rub.js';
import { Toy } from '../toy.js';
import { FOLK, STORIES, TRIES } from './lines.js';
import { glassBall } from './folk.js';
import { makeBrush, makeHeart, makeMitten, makeRind, makeTuft } from './goods.js';
import { makeBell, makeNut, makeString, Wheelhead } from './things.js';

// What there is to do at the stalls. Everybody here is short of something that somebody else has, and the cat goes from one to the other:
//   a cooled chestnut warms the potter's hands, his clay bell calls people to the chestnuts, red string from there ties the gingerbread parcels, a gingerbread heart goes to the old woman who knits,
//   her mitten to the man with the cheese, raw wool from him onto a wooden sheep, a brush with a new handle to the glass painter, and her last ball onto the tree of this corner.
// How far that has got is kept in the notes of the level: warm, rung, tied, fed, gloved, woolly, strung, lit. The stalls of Reghina, Smaranda, Ion and Matei are in stalls2.js.

const V = THREE.Vector3, tmp = new V(), tm2 = new V(), tm3 = new V(), PI = Math.PI;
/** A place at a stall: x to its left as it looks out over the square, z towards the square */
export const spot = (m, x, y, z, out = new V()) => { const s = Math.sin(m.yaw), c = Math.cos(m.yaw); return out.set(m.x + x * c + z * s, m.y + y, m.z - x * s + z * c); };
const facing = (p, at) => Math.atan2(at.x - p.x, at.z - p.z);

/** Somebody at a stall who talks to the cat while she sits there. Every line waits for a click. Between the lines there can be a question with answers: { ask: line, info: { word: meaning }, answers: [{ label, then }] }, and what `then` gives back is said next */
export class Stall extends Toy {
  constructor(level, id, who) { super(level, id); this.who = who; this.t = 0; this.talk = 0; this.rest = 0; this.glad = 0; this.acts = { mood: 'rest', talk: 0, glad: 0.3 }; const f = level.folk[who]; if (f) befriend(this, standing(f.calf, f.group.position.y), { busy: () => this.acts.talk }); }
  get man() { return this.level.folk[this.who]; } get me() { return FOLK[this.who]; } get known() { return this.game.noted('met_' + this.who); }
  get name() { return this.known ? this.me.name : this.me.unknown; }
  /** One line, as text or [text, foreign words]. With `next` it stays until it is clicked away */
  speak(line, next) { const G = this.game, [text, gloss] = Array.isArray(line) ? line : [line]; if (text.includes(this.me.says)) G.note('met_' + this.who); this.talk = Math.max(1.3, G.audio.murmur(text, this.me.voice, true)); if (!G.audio.ctx) this.talk = 2; return G.hud.say(this.name, text, this.talk + 2.6, { portrait: this.level.faces[this.who], gloss, next }); }
  begin(list, end) { this.play = { list, i: 0, wait: 0.35, end }; }
  /** The n-th of some lines, and then round again */
  pick(k) { const L = this.me[k], n = ((this.said ||= {})[k] = (this.said[k] ?? -1) + 1); return L[n % L.length]; }
  #tell(dt) {
    const S = this.play; if (!S || this.asks) return; if (S.line) { S.age += dt; return; } if ((S.wait -= dt) > 0) return;
    if (S.i >= S.list.length) { this.play = null; S.end?.(); return; } if (S.list[S.i].ask) { this.#ask(S.list[S.i++]); return; } S.full = this.speak(S.list[S.i++], S.i < S.list.length ? 'Continue' : 'Done'); S.line = true; S.age = 0;
  }
  #shut(more) { const S = this.play; if (S) { S.line = false; S.wait = more ? 0 : 0.2; } this.talk = 0; this.game.audio.hushSpeech(); if (more) this.game.hud.linger(); else this.game.hud.hush(); }
  #next() { const S = this.play; if (!S?.line) return; if (S.age < S.full) { S.age = S.full; this.game.hud.sayAll(); return; } this.#shut(S.i < S.list.length); }

  #ask(q) { const G = this.game, [text] = [q.ask].flat(); this.asks = { ...q, i: 0, age: 0 }; this.talk = Math.max(1.3, G.audio.murmur(text, this.me.voice, true)); G.hud.ask(this.name, text, q.answers.map((a) => a.label), { portrait: this.level.faces[this.who], gloss: q.info }); }
  /** W and S or the wheel go through the answers, a click takes one. To the side she walks off, as always */
  #choose(dt, input) {
    const Q = this.asks, G = this.game, n = Q.answers.length, { x, y } = input.move; Q.age += dt; const push = Math.abs(y) > 0.5 && Math.abs(x) < 0.5 ? Math.sign(y) : 0, step = push && push !== Q.push ? -push : Math.sign(input.zoom || 0); Q.push = push; if (step) { Q.i = (Q.i + step + n) % n; G.hud.point(Q.i); G.audio.tick(1); }
    Q.side = Math.abs(x) > 0.5 && !push ? (Q.side || 0) + dt : 0; if (Q.side > 0.25) return false; if (!input.hit('act') || Q.age < 0.35) return true; const S = this.play; this.asks = null; this.talk = 0; G.audio.hushSpeech(); S.list.splice(S.i, 0, ...(Q.answers[Q.i].then?.() || [])); S.wait = 0.05; if (S.i < S.list.length) G.hud.linger(); else G.hud.hush(); return true;
  }
  get exit() { return this.seat.y > 0.5 ? 'Hop down' : 'Get up'; }
  /** Everything there was to do here has been done */
  get full() { const a = this.activity; return !!a && a.got >= a.cap; }
  /** What the thanks are kept under */
  get job() { return this.id; }
  /** How it ends: thanks once, and something to eat if there is anything. After that only a word, or one more round if she likes. Then she hops down, unless it is a place to stay */
  farewell(first = []) {
    const G = this.game, me = this.me, key = 'thx_' + this.job, bye = () => { this.bye = !me.stay; }; this.idle_ = false; this.wrap = 0; if (!G.noted(key)) { this.glad = 9; this.begin([...first, ...me.done], () => { G.note(key); this.shown = true; if (me.treat) this.#treat(); else bye(); }); return; }
    if (this.once) { this.once = false; this.glad = 5; this.begin([this.pick('bravo')], bye); return; }
    if (me.again_) this.begin([{ ask: me.again_[0], answers: [{ label: me.again_[1], then: () => { this.once = true; } }, { label: me.again_[2] }] }], () => { if (this.once) this.start(); else bye(); }); else this.begin([...first, this.pick(me.after ? 'after' : 'back')], bye);
  }
  #treat() { const [what, x, y, z, size] = this.me.treat, o = { heart: makeHeart, rind: makeRind }[what](); o.scale.setScalar(size); spot(this.m, x, y, z, o.position); if (this.seat.y < 0.5) o.position.y = this.level.heightAt(o.position.x, o.position.z) + 0.02; o.rotation.set(-PI / 2, 0.4, 0); this.level.scene.add(o); this.bite = { o, size, t: 0, n: 0 }; this.game.audio.rustle(0.15); }
  /** She eats it where she sits, bite by bite */
  #eat(dt, p) { const B = this.bite, n = Math.floor(((B.t += dt) - 0.7) / 0.42); p.pose = B.t > 0.4 ? 'stalk' : 'sit'; (p.gaze ||= new V()).copy(B.o.position); if (n > B.n && n < 7) { B.n = n; B.o.scale.setScalar(B.size * (1 - n * 0.14)); this.game.audio.hiss({ f0: 1500, f1: 800, t: 0.05, g: 0.05 }); } if (n >= 7) { this.#crumbs(p); this.bye = true; p.happy = 3; } }
  #crumbs(p) { if (this.bite) this.level.scene.remove(this.bite.o); this.bite = null; p.gaze = null; }

  /** What they want of her, as a question, if she has not taken it on yet */
  get wish() { return this.level.quests?.ask(this.id); }

  sit(p) { this.from = p.pos.clone(); this.t = 0; this.open = this.once = this.bye = false; this.wrap = 0; this.level.errand.rest(p, this); p.attach(this); this.game.audio.jump(); this.game.hud.hush(); }
  /** Hop to the place, sit down, listen. After that `doing` has the say */
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), u = smooth(0, 0.5, t); if (t < 0.6) { p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.sin(u * PI) * (0.12 + Math.abs(this.seat.y - this.from.y) * 0.35); p.pose = 'rise'; p.yaw = dampAngle(p.yaw, this.yaw, 9, dt); } else if (was < 0.6) { p.pos.copy(this.seat); this.game.audio.land(0.35); }
    p.happy = Math.max(p.happy, 0.5); if (t > 0.6) { p.yaw = dampAngle(p.yaw, this.yaw, 6, dt); p.pose = t < 0.8 ? 'stand' : 'sit'; } if (!this.open && t > 0.85) { this.open = true; this.greet(p); } this.#tell(dt);
    if (this.bye) { this.bye = false; return this.off(p); } if (this.wrap > 0 && (this.wrap -= dt) <= 0) this.farewell();
    if (this.asks) { if (!this.#choose(dt, input)) return this.off(p); } else if (this.bite) this.#eat(dt, p); else if (this.play) { if (was > 0.6 && input.hit('act')) this.#next(); } else if (this.idle_) { if (this.snug) this.doing(dt, p); else p.pose = 'sit'; if (t > 1 && input.hit('act')) this.greet(p); } else if (t > 1 && this.doing(dt, p, input, mv) === false) return this.off(p);
    return t > 0.8 && (input.hit('jump') || (!this.asks && mv.mag > 0.4 && this.away(mv, input))) ? this.off(p) : true;
  }
  doing() {} away() { return true; } start() {} more() { return [this.pick('back')]; }
  /** The usual way to a stall: hop there, or bring what is wanted. `takes` is the thing, `note` says that it has been brought */
  target(p) { const R = this.range || 1.8, E = this.level.errand, g = !!this.takes && E.has === this.takes; if (this.rest > 0 || p.pos.distanceTo(this.seat) > R) return null; return { pos: this.seat, label: g ? `Give ${this.known ? this.me.name : this.me.whom} ${E.things[this.takes].what}` : !this.known ? this.me.come : (this.full && this.me.visit) || this.me.sit, range: R, weight: g ? -0.6 : 0.1, act: () => { this.given = g; if (g) E.give(); this.sit(p); } }; }
  /** Something that has happened since, told once */
  get news() { const G = this.game, n = this.me.news, key = 'news_' + this.who; if (!n || !G.noted(n[0]) || G.noted(key)) return []; G.note(key); return [n[1]]; }
  /** What Sense says about them */
  get sign() { return this.name + (this.level.quests?.free(this.id) ? ' could use some help' : ''); }
  markers() { return [{ pos: this.head, label: this.sign }]; }
  greet() {
    const G = this.game, me = this.me, hello = this.known ? [] : me.first, L = []; this.idle_ = false; if (this.given) { this.given = false; this.glad = 7; if (!G.noted(this.note)) { G.note(this.note); this.level.errand.earn(5, me.thanks, this.head); } L.push(me.gift[0], ...hello, ...me.gift.slice(1)); this.begin(L, () => { this.idle_ = true; G.hud.hint(me.next, 5); }); return; } if (this.full) { this.farewell([...hello, ...this.news]); return; }
    const how = this.shown ? [] : me.how, q = this.wish; this.shown = true; L.push(...hello, ...this.news, ...(hello.length || how.length ? [] : this.more()), ...how, ...(q ? [q] : [])); this.begin(L, () => this.#on());
  }
  /** On with it, unless she has said not now: then she just sits there, and a click brings them back to it */
  #on(f = () => this.start()) { if (this.level.quests?.free(this.id)) this.idle_ = true; else f(); }
  after(f) { this.#on(f); }
  off(p) { p.vel.set(Math.sin(this.out) * 2.1, 2.6, Math.cos(this.out) * 2.1); p.yaw = this.out; return false; }
  released(p) { this.rest = 0.8; p.model.purr = 0; this.#crumbs(p); if (this.asks) { this.asks = null; this.play = null; this.talk = 0; this.game.audio.hushSpeech(); this.game.hud.hush(); } if (this.play) { const S = this.play, last = S.line && S.i >= S.list.length && S.age >= S.full; if (S.line) this.#shut(); this.play = null; if (last) S.end?.(); } }
  update(dt) {
    this.talk -= dt; this.rest = Math.max(0, this.rest - dt); this.glad = Math.max(0, this.glad - dt); const A = this.acts, p = this.cat; A.talk = this.talk > 0 ? 1 : 0; A.glad = clamp(this.me.glad + (this.glad > 0 ? 0.5 : 0) + (p.host === this ? 0.15 : 0)); A.mood = this.mood || 'rest';
    // Whoever has not met her yet calls her once when she comes close
    const d = p.pos.distanceTo(this.man.group.position); if (d > 12 && this.level.time - (this.since || 0) > 150) this.hailed = false; if (this.game.state === 'play' && !this.known && !this.hailed && !(this.talk > 0) && d < 3.1 && !p.host && !this.level.busy && !(this.level.hush > 0)) { this.hailed = true; this.since = this.level.time; this.level.hush = 9; this.speak(this.me.call); }
  }
}

/** Nea Costel at the fire: one story about the square every time she sits down with him */
export class Fireside extends Stall {
  constructor(level) {
    super(level, 'stories', 'costel'); const D = level.world.mark.drum, M = level.world.mark.roaster; this.seat = spot(M, 0.98, 0, 0.98); this.seat.y = level.heightAt(this.seat.x, this.seat.z); this.yaw = facing(this.seat, M) + 0.1; this.out = this.yaw + PI * 0.8; const f = spot(M, 0.42, 1.14, 0.42);
    this.view = { yaw: M.yaw + 0.62, pitch: 0.06, dist: 2.8, dip: 0.5, look: f }; this.head = spot(M, 0, 1.5, 0); this.bell = makeBell(); this.bell.position.copy(spot(M, -0.62, 1.86, 1.12)); this.bell.scale.setScalar(1.5); level.scene.add(this.bell); this.sway = 0; this.drum = new V(D.x, D.y, D.z);
  }
  get next() { return STORIES.findIndex((_, i) => !this.game.noted('story_' + i)); }
  target(p) { return this.rest > 0 || this.level.errand.has === 'bell' || p.pos.distanceTo(this.seat) > 1.8 ? null : { pos: this.seat, label: this.known ? 'Sit with Nea Costel' : 'Sit by the fire', range: 1.8, weight: 0.35, act: () => this.sit(p) }; }
  get sign() { const Q = this.level.quests; return this.name + (Q?.free('chestnuts') || Q?.free('favors') ? ' could use some help' : ''); }
  markers() { return [{ pos: this.head, label: this.sign }]; }
  greet() {
    const G = this.game, L = this.known ? [] : [...this.me.first], n = this.next; this.mood = 'warm'; const gift = this.gift; this.gift = false; if (gift) L.push(...this.me.bell); else if (n >= 0) L.push(...STORIES[n], ...(n === STORIES.length - 1 ? this.me.done : [])); else L.push(this.pick('again')); const Q = this.level.quests, o = ['chestnuts', 'favors'].filter((k) => Q.free(k)), q = !gift && o.length && Q.ask(o[(this.nth = (this.nth ?? -1) + 1) % o.length]); if (G.noted('eyes_2') && !G.noted('eyes_told')) { G.note('eyes_told'); L.push(...TRIES.eyes.costel); } if (q) L.push(q);
    this.begin(L, () => { if (n >= 0 && !gift) { G.note('story_' + n); this.earn(3, n ? 'Something new about the square' : 'A place by the fire', this.seat); } this.glad = 4; if (gift) G.hud.hint('The red string lies on the ground, on the other side of the fire', 5); else if (!this.told) { this.told = true; G.hud.hint('He tells one thing each time. Walk or press Space to get up', 5); } });
  }
  /** Beside him she lies down and purrs, also while there is something he could ask her for */
  get snug() { return true; }
  doing(dt, p) { p.pose = this.t > 2.5 ? 'loaf' : 'sit'; p.model.purr = damp(p.model.purr || 0, 1, 1.5, dt); }
  released(p) { super.released(p); this.mood = null; }
  ring(k = 1) { this.sway = k; this.level.clink(this.bell.position, k); }
  update(dt) { super.update(dt); const on = this.game.noted('rung'); this.bell.visible = on; if (on) { this.sway = Math.max(0, this.sway - dt * 0.35); this.bell.rotation.z = Math.sin(this.level.time * 7) * 0.5 * this.sway ** 1.5; } }
}

/** Toma and his wheel. A wet plate turns in front of her: six prints side by side, and it goes on the shelf */
export class Wheel extends Stall {
  constructor(level) {
    super(level, 'plate', 'toma'); const M = (this.m = level.world.mark.wheel); this.seat = spot(M, 0, 0.022, 0.415); this.yaw = M.yaw + PI; this.out = M.yaw + 0.25; this.head = spot(M, 0, 0.75, -0.5);
    this.view = { yaw: M.yaw + 0.86, pitch: 0.6, dist: 1.5, dip: 0.12, look: spot(M, 0.06, 0.2, 0.06) }; const w = (this.wheel = new Wheelhead()); w.group.position.set(M.x, M.y, M.z); w.group.rotation.y = M.yaw; level.scene.add(w.group); this.spin = 1; this.flat = 0; this.shelf = []; this.smear = 0; for (const k of this.game.progress?.notes || []) { const q = /^plate_([a-x]{6})$/.exec(k); if (q) this.#store([...q[1]].map((c) => ((c.charCodeAt(0) - 97) / 24) * PI * 2), true); }
  }
  get done() { return this.shelf.length; }
  target(p) {
    if (this.rest > 0 || p.pos.distanceTo(this.seat) > 1.9) return null; const nut = this.level.errand.has === 'nut'; return { pos: this.seat, label: nut ? `Bring ${this.known ? 'Toma' : 'the potter'} the chestnut` : 'Hop up to the wheel', range: 1.9, weight: nut ? -0.6 : this.full ? 0 : this.level.log.followed?.id === 'plate' ? -1 : -0.3, /* the clay on the ground is beside it, and is not what the quest is about */ act: () => { this.given = nut; if (nut) this.level.errand.give(); this.sit(p); } };
  }
  markers() { return [{ pos: this.head, label: this.sign }]; }
  greet() {
    const G = this.game, L = [], hello = this.known ? [] : this.me.first; if (this.given) { this.given = false; this.mood = 'warm'; this.glad = 6; if (!G.noted('warm')) { G.note('warm'); this.level.errand.earn(5, 'Warm hands for a potter', this.head); L.push(...this.me.warm.slice(0, 2), ...hello, ...this.me.warm.slice(2)); } else L.push(this.pick('more')); this.nut = makeNut(); this.nut.scale.setScalar(1.05); this.level.scene.add(this.nut); }
    else if (this.full) { this.farewell(hello); return; } else if (this.known) L.push(this.done ? this.pick('back') : this.me.clay[0]); else L.push(...hello); const q = !this.nut && this.wish; if (!this.shown) { this.shown = true; L.push(...this.me.how); } if (q) L.push(q); this.idle_ = false; this.begin(L, () => { this.mood = 'watch'; const nut = this.nut; nut && this.level.scene.remove(nut); this.nut = null; this.after(() => this.fresh()); if (nut && this.idle_) G.hud.hint('The bell lies beside the wheel. Click to talk on', 5); });
  }
  /** A flat, wet plate */
  fresh() { this.prints = []; this.wheel.clear(); this.busy = 0; if (!this.hinted) { this.hinted = true; this.game.hud.hint('Click when there is a free place under your paw', 5); } }
  off(p) { return super.off(p); }
  start() { this.mood = 'watch'; this.fresh(); }
  released(p) { super.released(p); this.mood = null; this.prints = null; this.last = false; this.nut && this.level.scene.remove(this.nut); this.nut = null; }
  away(mv) { return true; }
  doing(dt, p, input) {
    const L = this.prints; if (!L) return; p.pose = 'sit'; if (this.busy > 0) { this.busy -= dt; return; }
    if (this.last) { this.last = false; if (this.full) { this.prints = null; this.farewell(); } else this.fresh(); return; }
    if (input.hit('act') && !(this.press > 0) && this.flat > 0.98) { p.swat(); this.press = 0.42; this.pressed = false; }
    if (this.press > 0) { this.press -= dt; if (!this.pressed && this.press < 0.27) { this.pressed = true; this.#print(p); } }
  }
  #print(p) {
    const A = this.game.audio, a = this.wheel.under(0), near = this.prints.findIndex((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.56); A.hiss({ f0: 420, f1: 210, t: 0.12, g: 0.16, q: 1.2 }); A.tone({ f: 130, f1: 80, t: 0.09, g: 0.1 });
    if (near >= 0) { this.wheel.stamp(a, 0.5); this.prints.splice(near, 1); this.busy = 0.9; this.smear = 0.9; this.redo = true; this.speak(this.pick('over')); return; }
    this.prints.push(a); this.wheel.stamp(a, 1); A.tone({ f: 587 * 2 ** ([0, 2, 4, 7, 9, 12][this.prints.length - 1] / 12), t: 0.35, g: 0.045, wet: 1, type: 'triangle' }); if (this.prints.length < 6) return;
    const word = this.prints.map((b) => String.fromCharCode(97 + (Math.round((b / (PI * 2)) * 24 + 48) % 24))).join(''), n = this.done; this.game.note('plate_' + word); this.earn(n ? 5 : 10, n ? 'Another plate for the shelf' : 'A plate with your paws on it', this.head); this.glad = 5; this.speak(this.pick('bravo')); this.busy = 2.6; this.lift = 0.0001; this.kept = [...this.prints]; this.last = true;
  }
  /** Onto the shelf behind him; there is room for three to be seen */
  #store(list, old) { const o = Wheelhead.plate(list), M = this.level.world.mark.rack, i = this.shelf.length % 3; if (this.shelf.length >= 3) this.level.scene.remove(this.shelf[this.shelf.length - 3]); o.position.copy(spot(M, -0.1 + i * 0.1, 0.118, -0.02 + i * 0.05)); o.rotation.set(1.22, M.yaw, 0, 'YXZ'); this.level.scene.add(o); this.shelf.push(o); if (!old) this.game.audio.thud(); }
  update(dt) {
    super.update(dt); const p = this.cat, w = this.wheel, near = p.pos.distanceTo(this.head) < 14; if (!near) return; const on = p.host === this && !!this.prints; this.flat = damp(this.flat, on ? 1 : 0, on ? 2.6 : 1.1, dt); if (on && this.flat > 0.985) this.flat = 1;
    this.spin = damp(this.spin, p.host === this && !on ? 0 : on ? 1.05 + Math.min(this.done, 3) * 0.28 : 3.1, 1.6, dt); if (this.smear > 0) { this.smear -= dt; if (this.redo && this.smear < 0.45) { this.redo = false; w.redraw(this.prints || []); /* she may have hopped off by now */ } }
    if (this.lift > 0) { this.lift += dt; if (this.lift > 1.5 && this.kept) { this.#store(this.kept); this.kept = null; w.clear(); this.flat = 0.75; } if (this.lift > 2.4) this.lift = 0; } w.update(dt, this.spin, this.flat, this.level.time); if (this.nut) this.man.palm('L', this.nut.position, 0.09, 0.035);
  }
}

const NOTES = [293.66, 329.63, 369.99, 392, 440, 493.88, 554.37, 587.33], SONGS = [[0, 2, 4], [4, 3, 1, 0], [0, 4, 5, 4, 2], [7, 6, 4, 2, 3], [2, 3, 4, 1, 0]], GAP = 0.25;
/** Ilinca sings, and the balls on her threads know the tune: eight of them, from low to high */
export class Glass extends Stall {
  constructor(level) {
    super(level, 'glass', 'ilinca'); const M = (this.m = level.world.mark.glass); this.x = 0; this.seat = spot(M, 0, 0.963, 1.30); this.yaw = M.yaw + PI; this.out = M.yaw; this.head = spot(M, 0.15, 1.75, 0.46); this.view = { yaw: M.yaw + 0.36, pitch: 0.24, dist: 1.85, dip: 0.1, look: spot(M, 0, 1.36, 1.0) }; this.balls = [];
    const thread = new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 0.5 }), top = 2.075, y = 1.315; for (let i = 0; i < 8; i++) { const r = 0.064 - i * 0.0028, o = new THREE.Group(), g = glassBall(r, [0, 3, 1, 5, 2, 4, 0, 6][i]); g.position.y = y - top; g.rotation.y = i * 1.7; const l = top - y - r * 1.36, s = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0009, l, 4), thread); s.position.y = -l / 2; o.add(g, s); spot(M, -0.96 + i * GAP, top, 1.0, o.position); o.rotation.order = 'YXZ'; level.scene.add(o); this.balls.push({ o, g, r, x: -0.96 + i * GAP, a: 0, va: 0, b: 0, vb: 0, glow: 0 }); }
    this.round = level.game.progress ? 0 : 0; this.last = null;
  }
  target(p) {
    const E = this.level.errand, s = E.has === 'brush', near = spot(this.m, clamp(this.#local(p.pos), -0.95, 0.78), 0.963, 1.3, tmp); if (this.rest > 0 || near.distanceTo(p.pos) > 1.75) return null;
    return { pos: near.clone(), label: s ? `Give ${this.known ? 'Ilinca' : 'the painter'} the brush` : 'Hop up to the glass balls', range: 1.75, weight: s ? -0.6 : 0, act: () => { this.given = s; if (s) E.give(); this.x = clamp(this.#local(p.pos), -0.95, 0.78); spot(this.m, this.x, 0.963, 1.3, this.seat); this.sit(p); } };
  }
  #local(q) { const M = this.m; return (q.x - M.x) * Math.cos(M.yaw) - (q.z - M.z) * Math.sin(M.yaw); }
  markers() { return [{ pos: this.head, label: this.sign }]; }
  greet() {
    const G = this.game, L = [], hello = this.known ? [] : this.me.first, gift = this.given; this.given = false; if (gift) { this.glad = 6; G.note('strung'); this.level.errand.earn(5, 'Now she can finish the last ball', this.head); L.push(this.me.brush[0], ...hello, ...this.me.brush.slice(1)); this.begin(L, () => { this.idle_ = true; G.hud.hint('The last ball lies at the end of the counter', 5); }); return; } this.idle_ = false; if (this.full) { this.farewell(hello); return; } const q = this.wish; L.push(...(hello.length ? hello : [this.pick('back')]));
    if (!this.shown) { this.shown = true; L.push(...this.me.how); } if (q) L.push(q); this.begin(L, () => this.after(() => { this.game.hud.hint('A and D: along the balls. Click: tap the one in front of you', 5); this.sing(1); }));
  }
  start() { this.sing(1); }
  get stage() { return Math.min(4, this.activity.got >= 20 ? 3 + (this.free = (this.free || 0)) % 2 : this.activity.got >= 10 ? 2 : this.activity.got >= 4 ? 1 : 0); }
  sing(wait = 0) { this.tune = SONGS[this.stage]; this.step = 0; this.song = { t: -wait, i: 0 }; this.heard = false; }
  away(mv, input) { return input.move ? input.move.y < -0.5 && Math.abs(input.move.x) < 0.4 : false; }
  doing(dt, p, input) {
    const want = clamp(input.move?.x || 0, -1, 1); this.v = damp(this.v || 0, want * 0.85, 9, dt); const x0 = this.x; this.x = clamp(this.x + this.v * dt, -0.98, 0.8); const moving = Math.abs(this.x - x0) > dt * 0.12; spot(this.m, this.x, 0.963, 1.3, this.seat); p.pos.copy(this.seat); p.hostSpeed = Math.abs(this.v); this.hostSpeed = moving ? 0.9 : 0; this.stands = moving;
    p.pose = moving ? 'stand' : 'sit'; p.yaw = dampAngle(p.yaw, this.yaw + (moving ? -Math.sign(this.v) * 1.15 : 0), 9, dt); this.view.look.copy(spot(this.m, this.x * 0.8, 1.36, 1.0, tmp));
    if (input.hit('act') && !(this.tap > 0)) { p.swat(); this.tap = 0.34; this.hitAt = null; } if (this.tap > 0) { this.tap -= dt; if (this.hitAt == null && this.tap < 0.2) { this.hitAt = this.near; if (this.near >= 0) this.#knock(this.near); } }
  }
  /** The ball in front of her nose */
  get near() { let b = -1, d = 0.15; this.balls.forEach((k, i) => { const e = Math.abs(k.x - this.x); if (e < d) { d = e; b = i; } }); return b; }
  #knock(i) {
    const k = this.balls[i]; k.va -= 1.9; k.vb += (Math.random() - 0.5) * 0.5; this.#ring(i, 1); this.game.particles.sparkle(k.g.getWorldPosition(tm2), 5, [1.6, 1.25, 0.7], 0.25); if (this.play || !this.tune || (this.song && this.song.i < this.tune.length)) return;
    if (this.tune[this.step] === i) { if (++this.step < this.tune.length) return; const S = this.stage, pts = [4, 6, 10][S]; if (this.activity.got < 20) this.earn(pts, S ? 'You know it by heart' : 'The first notes', this.head); else this.free = (this.free || 0) + 1; this.glad = 5; this.speak(this.pick('bravo')); this.balls.forEach((b, j) => setTimeout(() => { b.glow = 1; b.va -= 0.35; this.#ring(j, 0.35); }, 250 + j * 85)); if (this.full) { this.song = this.tune = null; this.wrap = 2.6; } else this.sing(5.5); }
    else { this.step = this.tune[0] === i ? 1 : 0; if ((this.miss = (this.miss || 0) + 1) % 2 === 0) { this.speak(this.pick('once')); this.sing(2.4); } }
  }
  #ring(i, g) { const f = NOTES[i] * 2, A = this.game.audio; A.tone({ f, f1: f * 0.999, t: 1.5, g: 0.075 * g, wet: 1, a: 0.002 }); A.tone({ f: f * 2.74, t: 0.5, g: 0.022 * g, wet: 1, a: 0.001 }); A.tone({ f: f * 5.2, t: 0.12, g: 0.012 * g, a: 0.001 }); this.balls[i].glow = Math.max(this.balls[i].glow, g); }
  released(p) { super.released(p); this.song = null; this.tune = null; p.hostSpeed = 0; }
  update(dt) {
    super.update(dt); const p = this.cat, S = this.song; if (p.host === this && !this.play && this.tune) this.game.audio.hark(); if (p.pos.distanceTo(this.head) > 16) return;
    if (S && !this.play) { S.t += dt; if (S.i < this.tune.length && S.t > S.i * 0.72) { const i = this.tune[S.i++], f = NOTES[i], A = this.game.audio; this.talk = 0.6; this.singing = 0.7; A.ctx && A.voice({ pitch: [f * 0.985, f, f], form1: [560, 720, 680], form2: [1050, 1180, 1120], t: 0.62, g: 0.13, vib: 5, type: 'triangle' }); this.balls[i].glow = 1; this.balls[i].vb += 0.16; } if (S.i >= this.tune.length && S.t > this.tune.length * 0.72 + 11 && this.step === 0) this.sing(0); }
    // Every ball is a small pendulum, and neighbors that touch ring too
    const B = this.balls; for (const k of B) { k.va += (-11.5 * k.a - 0.55 * k.va) * dt; k.vb += (-11.5 * k.b - 0.55 * k.vb) * dt; k.a += k.va * dt; k.b += k.vb * dt; k.glow = Math.max(0, k.glow - dt * 1.3); k.o.rotation.set(-k.a, this.m.yaw, k.b); const m = k.g.children[0].material; m.emissive.setRGB(1, 0.62, 0.3); m.emissiveIntensity = k.glow * 0.32 + (p.host === this && !this.play && B[this.near] === k ? 0.05 : 0); }
    for (let i = 0; i < 7; i++) { const a = B[i], b = B[i + 1], gap = b.x - a.x + Math.sin(b.b) * 0.76 - Math.sin(a.b) * 0.76, z = (Math.sin(b.a) - Math.sin(a.a)) * 0.76, d = Math.hypot(gap, z), need = a.r + b.r; if (d < need) { const v = a.vb - b.vb; if (v > 0) { a.vb -= v * 0.95; b.vb += v * 0.95; if (v > 0.25) this.#ring(i, 0.2); } a.b -= 0.01; b.b += 0.01; } }
  }
}

/** Hot chestnuts jump out of the pan. Pushed through the snow they cool down, and then she can carry them */
export class Chestnuts extends Toy {
  constructor(level) { super(level, 'chestnuts'); this.list = []; this.wait = 2.5; const D = level.world.mark.drum; this.pan = new V(D.x, D.y + 0.03, D.z); this.yaw = D.yaw; this.front = new V(D.x + Math.sin(D.yaw) * 1.6, 0, D.z + Math.cos(D.yaw) * 1.6); }
  /** The nearest one that still steams, or one that has cooled down already */
  find(cold) { let b = 1e9, best = null; for (const k of this.list) if (k.on === 'ground' && k.heat <= 0 === !!cold) { const d = k.pos.distanceToSquared(this.cat.pos); if (d < b) { b = d; best = k; } } return best; }
  markers() { const k = this.find(); return [{ pos: k ? k.pos : this.front, label: k ? 'A hot chestnut' : 'Hot chestnuts' }]; }
  target(p) {
    if (this.level.errand.has) return null; let best = null, b = 1.15; for (const k of this.list) if (k.on === 'ground') { const d = k.pos.distanceTo(p.pos); if (d < b) { b = d; best = k; } } if (!best) return null;
    return best.heat <= 0 ? { pos: best.pos, label: 'Pick up the chestnut', range: 1.15, weight: -0.3, act: () => this.#take(best) } : { pos: best.pos, label: 'Push the hot chestnut', range: 1.15, weight: -0.2, act: () => this.#push(p, best) };
  }
  #push(p, k) { p.yaw = facing(p.pos, k.pos); p.swat(); const d = p.yaw + (Math.random() - 0.5) * 0.24, v = 2.5 + Math.random() * 0.7; k.vel.set(Math.sin(d) * v, 0.75, Math.cos(d) * v); k.touched = true; this.level.hush = Math.max(this.level.hush, 6); /* nobody calls out to her just now */ this.game.audio.tone({ f: 420, f1: 260, t: 0.05, g: 0.08, type: 'triangle' }); if (!this.told) { this.told = true; this.game.hud.hint('Too hot to hold, but snow will cool it', 4); } }
  #take(k) { this.level.scene.remove(k.o); this.list.splice(this.list.indexOf(k), 1); this.level.errand.take('nut', k.o); }
  /** Puts one down again where she stands */
  drop(o, p) { const k = { o, pos: p.pos.clone().add(tmp.set(Math.sin(p.yaw) * 0.22, 0.12, Math.cos(p.yaw) * 0.22)), vel: new V(), heat: 0, on: 'ground', age: 0, paid: true }; this.level.scene.add(o); this.list.push(k); }
  #pop() {
    const o = makeNut(), a = this.yaw + (Math.random() - 0.5) * 1.5, v = 1.05 + Math.random() * 0.5; o.scale.setScalar(1); this.level.scene.add(o); this.list.push({ o, pos: this.pan.clone().add(tmp.set((Math.random() - 0.5) * 0.2, 0.05, (Math.random() - 0.5) * 0.2)), vel: new V(Math.sin(a) * v, 2.6 + Math.random() * 0.6, Math.cos(a) * v), heat: 1, on: 'air', age: 0 });
    const A = this.game.audio; A.hiss({ f0: 2600, f1: 900, t: 0.05, g: 0.22, q: 0.7 }); A.tone({ f: 300, f1: 130, t: 0.06, g: 0.14 }); this.game.particles.burst(9, this.pan, () => ({ vx: (Math.random() - 0.5) * 1.2, vy: 1 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 1.2, g: -3, drag: 1, life: 0.35 + Math.random() * 0.4, size: 0.012, r: 3, gr: 1.1, b: 0.2 })); if (this.game.noted('rung')) this.level.fire.ring(0.7);
  }
  update(dt) {
    const p = this.cat, L = this.level, ph = L.physics, d = p.pos.distanceTo(this.front); if (this.game.state === 'play' && d < 11 && (this.wait -= dt * (this.find() || this.activity.got >= this.activity.cap ? 1 : 3)) < 0 && this.list.filter((k) => k.heat > 0).length < 3) { /* sooner if she has none left to play with; the ones that are cold do not count */ this.wait = 7 + Math.random() * 7; this.#pop(); } if (d > 40 && this.list.length) { for (const k of this.list) L.scene.remove(k.o); this.list.length = 0; return; }
    for (const k of this.list) {
      k.age += dt; const v = k.vel, ground = ph.ground(k.pos.x, k.pos.z, k.pos.y + 0.1), y = ground.y + 0.0125, snow = !ground.col && L.world.snowAt(k.pos.x, k.pos.z) > 0.02, s = Math.hypot(v.x, v.z); v.y -= 9.8 * dt; k.pos.addScaledVector(v, dt);
      if (k.pos.y <= y) { if (v.y < -0.7) { v.y *= -(snow ? 0.12 : 0.42); if (k.on === 'air' || v.y > 0.4) this.game.audio[snow ? 'step' : 'tick'](snow ? 'snow' : 1); if (snow && k.heat > 0) this.#fizz(k, 5); } else v.y = 0; k.pos.y = y; k.on = 'ground'; const f = Math.max(0, 1 - ((snow ? 4.2 : 1.15) * dt) / Math.max(s, 0.01)); v.x *= f; v.z *= f; }
      if (s > 0.02) { const was = tmp.copy(k.pos); if (ph.resolve(k.pos, 0.02, 0.02, 0.03)) { tm2.copy(k.pos).sub(was).setY(0); if (tm2.lengthSq() > 1e-9) { tm2.normalize(); const q = v.x * tm2.x + v.z * tm2.z; if (q < 0) { v.x -= 1.5 * q * tm2.x; v.z -= 1.5 * q * tm2.z; } } } if (snow && k.heat > 0 && k.on === 'ground' && (k.run = (k.run || 0) + s * dt) > 0.022) { k.run = 0; L.prints.add(k.pos.x, k.pos.z, 0, 0.024, 1, 0.6); } k.o.rotateOnWorldAxis(tm3.set(v.z, 0, -v.x).normalize(), (s * dt) / 0.016); }
      // Her own feet push it along too
      if (k.on === 'ground' && !p.host) { const dx = k.pos.x - p.pos.x, dz = k.pos.z - p.pos.z, e = Math.hypot(dx, dz); if (e < 0.13 && p.speed > 0.6 && Math.abs(k.pos.y - p.pos.y) < 0.2) { v.x = (dx / (e || 1)) * p.speed * 0.8; v.z = (dz / (e || 1)) * p.speed * 0.8; k.touched = true; } }
      // Snow takes the heat away while it moves; stones do it much more slowly. Only what she has pushed through it herself counts: some land in the snow and cool down on their own
      if (k.on === 'ground' && k.heat > 0) { const w = k.heat; k.heat -= (snow ? 0.02 + Math.min(s, 1.5) * 0.34 : 0.004 + Math.min(s, 1.5) * 0.05) * dt; /* wet stones cool it a little too, so that it never takes for ever */ if (snow && s > 0.3 && Math.random() < dt * 26) this.#fizz(k, 1); if (k.touched && s > 0.05) k.mine = (k.mine || 0) + w - k.heat; if (k.heat <= 0 && w > 0) { k.heat = 0; this.game.audio.tone({ f: 880, t: 0.3, g: 0.03, wet: 1 }); } }
      // It only counts when she is there to see it, not while she sits somewhere and talks
      if (k.heat <= 0 && !k.paid && k.mine > 0.3 && !p.host && k.pos.distanceTo(p.pos) < 4) { k.paid = true; const a = this.activity, n = a.got; this.earn(4, 'Just right to carry', k.pos); if (n < a.cap && a.got >= a.cap) { this.level.fire.glad = 8; this.level.fire.speak(FOLK.costel.nuts); } }
      if (k.heat > 0 && Math.random() < dt * 9 * k.heat) this.game.particles.emit({ x: k.pos.x, y: k.pos.y + 0.02, z: k.pos.z, vx: (Math.random() - 0.5) * 0.05, vy: 0.22 + Math.random() * 0.12, vz: (Math.random() - 0.5) * 0.05, drag: 0.4, life: 0.9 + Math.random() * 0.5, size: 0.03, grow: 0.07, r: 0.5, gr: 0.45, b: 0.4, a: 0.14 * k.heat }); k.o.position.copy(k.pos);
    }
    const cold = this.list.filter((k) => k.heat <= 0).length, old = (k) => k.age > (cold > 4 && k.heat <= 0 ? 25 : 90) && k.pos.distanceTo(p.pos) > 5; if (this.list.some(old)) { this.list = this.list.filter((k) => { const go = old(k); if (go) L.scene.remove(k.o); return !go; }); }
  }
  #fizz(k, n) { this.game.particles.burst(n, k.pos, () => ({ vx: (Math.random() - 0.5) * 0.5, vy: 0.3 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.5, drag: 2, life: 0.6 + Math.random() * 0.4, size: 0.035, grow: 0.1, r: 0.6, gr: 0.56, b: 0.52, a: 0.22 })); if (n > 1) this.game.audio.hiss({ f0: 5200, f1: 2600, t: 0.35, g: 0.05, q: 0.6 }); }
}

/** What she carries from one stall to the next, in her mouth. For each thing: where it lies [and how it is turned there], after which note it is wanted and which note says that it has arrived, and how it hangs from her mouth: y, z, size */
const CHAIN = [
  { id: 'bell', make: makeBell, what: 'the clay bell', from: 'warm', done: 'rung', at: (W) => spot(W.wheel, -0.29, 0.02, 0.42), to: (L) => L.fire.head, name: 'Nea Costel, the chestnut man', hang: [-0.045, 0.112, 0.8] },
  { id: 'string', make: makeString, what: 'the red string', from: 'rung', done: 'tied', at: (W) => spot(W.drum, 0.86, -0.72, 0.42), low: 0.03, to: (L) => L.ginger.head, name: 'Smaranda, at the gingerbread', hang: [-0.045, 0.112, 1] },
  { id: 'heart', make: makeHeart, what: 'the gingerbread heart', from: 'tied', done: 'fed', at: (W, H) => spot(H('ginger'), 0.46, 0.977, 1.36), lie: [-PI / 2, 0.3], to: (L) => L.wool.head, name: 'Baba Reghina, the old woman who knits', hang: [-0.036, 0.116, 1] },
  { id: 'mitten', make: makeMitten, what: 'the mitten', from: 'fed', done: 'gloved', at: (W, H) => spot(H('wool'), 1.30, 0.980, 1.38), lie: [-PI / 2, -0.4], to: (L) => L.cheese.head, name: 'Bade Ion, the man with the cheese', hang: [-0.016, 0.116, 0.9] },
  { id: 'tuft', make: makeTuft, what: 'the tuft of wool', from: 'gloved', done: 'woolly', at: (W, H) => spot(H('cheese'), 0.26, 0.985, 1.42), to: (L) => L.toys_.head, name: 'Matei, at the wooden toys', hang: [-0.022, 0.124, 1] },
  { id: 'brush', make: makeBrush, what: 'the brush', from: 'woolly', done: 'strung', at: (W, H) => spot(H('toys'), 0.56, 0.968, 1.36), lie: [0, 0.35], to: (L) => L.glass.head, name: 'Ilinca, at the glass balls', hang: [-0.010, 0.118, 1] },
  { id: 'ball', make: () => { const o = glassBall(0.05, 3), l = makeString(true); l.position.y = 0.062; o.add(l); return o; }, what: 'the last ball', take: 'Take the ball by its string', from: 'strung', done: 'lit', at: (W) => spot(W.glass, 1.0, 1.02, 1.36), to: (L) => L.errand.bough, name: 'the tree of this corner', hang: [-0.045, 0.112, 1] }];
export class Errand extends Toy {
  constructor(level) {
    super(level, 'favors'); const W = level.world.mark, M = this.game, H = (n) => { const [x, z, yaw] = W.huts[n]; return { x, y: 0, z, yaw }; }; this.has = null; this.things = {}; this.tree = new V(W.tree.x, W.tree.y, W.tree.z); this.bough = this.tree.clone().setY(0.95);
    for (const c of CHAIN) { const t = (this.things[c.id] = { ...c, o: c.make(), at: c.at(W, H), label: c.take || 'Take ' + c.what, ready: () => M.noted(c.from) && !M.noted(c.done), to: () => c.to(level) }); t.up = t.at.y - 0.963; /* above the counter */ if (c.low) t.at.y = level.heightAt(t.at.x, t.at.z) + c.low; this.#home(c.id); }
    this.hung = glassBall(0.05, 3); this.hung.add(makeString(true)); this.hung.children.at(-1).position.y = 0.062; this.hung.visible = false; level.scene.add(this.hung);
  }
  /** Into her mouth */
  take(k, o) { const p = this.cat, t = this.things[k], [y, z, size] = t?.hang || (k === 'nut' ? [-0.02, 0.118, 1] : [-0.016, 0.12, 1]); this.has = k; this.item = o; p.model.carry(o); o.position.set(0, y, z); if (t) o.rotation.set(0, 0, 0); o.scale.setScalar(size); this.#follow(k, t); if (k === 'nut' && !this.game.noted('warm') && !this.asked) { this.asked = true; this.level.fire.speak(FOLK.costel.toToma); } if (t) this.game.hud.hint(`For ${t.name}`, 4); }
  /** Whatever she has in her mouth is what she is doing now, so that is the quest she follows */
  #follow(k, t) { const Q = this.level.quests; if (!t && (k !== 'nut' || this.game.noted('warm'))) this.game.audio.trill(); else if (Q.free('favors')) Q.take('favors'); else { this.game.audio.trill(); this.level.log.follow('favors'); } }
  give() { const o = this.item; this.cat.model.carry(null); this.has = this.item = null; return o; }
  /** Before she sits down somewhere, whatever is in her mouth is put on the ground, and there she finds it again */
  rest(p) { if (!this.has) return; const k = this.has, o = this.give(); if (k === 'nut') this.level.nuts.drop(o, p); else if (k === 'rind') this.level.cheese.reset(); else this.#lay(k, p); }
  #lay(k, p) {
    const L = this.level, t = this.things[k], up = t.low ?? (k === 'bell' ? 0.02 : t.up), at = tm2.copy(p.pos).add(tmp.set(Math.sin(p.yaw) * 0.24, 0, Math.cos(p.yaw) * 0.24)); if (L.physics.solid(at.x, p.pos.y + 0.12, at.z, 0.1)) at.copy(p.pos); const g = L.physics.ground(at.x, at.z, p.pos.y + 0.1);
    t.at = at.clone().setY((g.col ? g.y : Math.max(g.y, L.world.snowAt(at.x, at.z))) + up); t.moved = true; this.#home(k); this.game.audio.tick(1);
  }
  #home(k) { const t = this.things[k], o = t.o, [x, y] = t.lie || [0, 0], M = this.level.world.mark.huts; o.scale.setScalar(1); o.rotation.order = 'YXZ'; o.rotation.set(x, y + ({ heart: M.ginger, mitten: M.wool, tuft: M.cheese, brush: M.toys }[k]?.[2] || 0), 0); o.position.copy(t.at); this.level.scene.add(o); }
  get goal() { const k = this.has, t = this.things[k]; return !k || k === 'rind' ? null : k === 'nut' ? (this.game.noted('warm') ? null : { pos: this.level.wheel.head, label: 'Toma, the potter' }) : { pos: t.to(), label: t.name.replace(/^t/, 'T') }; }
  markers() { const g = this.goal; if (g) return [g]; for (const k in this.things) if (this.things[k].ready()) return [{ pos: this.things[k].at, label: this.things[k].label.replace('Take t', 'T') }]; return []; }
  target(p) {
    if (this.has) {
      const k = this.has, F = this.level.fire.head; if (k === 'bell' && Math.hypot(F.x - p.pos.x, F.z - p.pos.z) < 2.7) return { pos: tmp.copy(F).setY(p.pos.y).clone(), label: `Give ${this.level.fire.known ? 'Nea Costel' : 'the man by the fire'} the clay bell`, range: 2.7, weight: -1, act: () => this.#bell(p) };
      if (k === 'ball' && Math.hypot(this.tree.x - p.pos.x, this.tree.z - p.pos.z) < 1.95) return { pos: tmp.copy(this.tree).setY(p.pos.y).clone(), label: 'Hang the ball on the tree', range: 1.95, weight: -1, act: () => this.#hang(p) };
      return p.speed > 0.4 ? null : { pos: tmp.copy(p.pos).add(tm2.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)).multiplyScalar(0.3)).clone(), label: 'Put it down', range: 1, weight: 4, act: () => this.rest(p) };
    }
    for (const k in this.things) { const t = this.things[k]; if (t.ready() && t.at.distanceTo(p.pos) < 1.7) return { pos: t.at, label: t.label, range: 1.7, weight: -1.6, act: () => { this.level.scene.remove(t.o); this.take(k, t.o); } }; } return null;
  }
  #bell(p) { this.give(); const F = this.level.fire; this.game.note('rung'); this.earn(5, 'Now everybody can hear him', F.head); F.gift = true; F.glad = 8; F.sit(p); this.level.later(0.7, () => F.ring(1)); }
  /** Up on her hind legs, and the last ball hangs */
  #hang(p) { const s = Math.atan2(p.pos.x - this.tree.x, p.pos.z - this.tree.z); this.give(); this.hangs = { t: 0, a: s }; p.attach(this); this.view = { yaw: s + this.#open(s), pitch: 0.10, dist: 3.5, dip: 0.3, look: this.tree.clone().setY(1.15).add(tm2.set(Math.sin(s) * 0.5, 0, Math.cos(s) * 0.5)) }; }
  /** From which side the camera sees her best: nobody and nothing in between */
  #open(s) {
    const C = this.level.visitors, q = new V(); let best = 0.5, top = -1e9; for (const o of [0.5, -0.5, 0.8, -0.8, 1.1, -1.1, 1.4, -1.4, 1.7, -1.7]) { let free = 9; for (let d = 1; d < 3.7; d += 0.3) { q.set(this.tree.x + Math.sin(s) * 0.5 + Math.sin(s + o) * d, 0, this.tree.z + Math.cos(s) * 0.5 + Math.cos(s + o) * d); free = Math.min(free, C.ways.room(q.x, q.z) + 0.15); for (const p of C.near({ pos: q }, 1.4)) free = Math.min(free, p.pos.distanceTo(q) - 0.25); } const k = Math.min(free, 0.6) - Math.abs(o) * 0.12; if (k > top) { top = k; best = o; } } return best;
  }
  control(dt, p, input, mv) {
    const H = this.hangs, was = H.t, t = (H.t += dt), r = 1.40; p.yaw = dampAngle(p.yaw, H.a + PI, 8, dt); p.pos.x = damp(p.pos.x, this.tree.x + Math.sin(H.a) * r, 6, dt); p.pos.z = damp(p.pos.z, this.tree.z + Math.cos(H.a) * r, 6, dt); p.pose = t < 0.5 ? 'stand' : t < 1.4 ? 'rise' : 'sit'; if (was < 0.9 && t >= 0.9) { p.swat(); this.#hook(H.a); this.game.audio.ice(0.7); }
    { /* first close to her and the ball, then all of the tree */ const k = smooth(1.3, 2.9, t); this.view.look.y = 0.62 + 0.53 * k; this.view.dist = 2.4 + 1.1 * k; } if (was < 1.7 && t >= 1.7) this.light(); return t < 6 && !(t > 3 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act')));
  }
  #hook(a) { this.hung.visible = true; this.hung.position.set(this.tree.x + Math.sin(a) * 1.12, 0.66, this.tree.z + Math.cos(a) * 1.12); }
  light() { const G = this.game, T = this.level.talks; G.note('lit'); G.audio.fanfare(); this.earn(5, 'All the lights at once', this.bough); this.level.happy = 1; for (const n in T) T[n].glad = 14; G.particles.sparkle(tmp.copy(this.tree).setY(1.8), 40, [2.2, 1.6, 0.7], 1.6); this.level.later(2.2, () => this.level.glass.speak(FOLK.ilinca.lit)); }
  released() { this.view = null; }
  update(dt) {
    const S = this.things, L = this.level, p = this.cat; for (const k in S) S[k].o.visible = this.has === k || S[k].ready(); if (this.game.noted('lit') && !this.hung.visible) this.#hook(0.4); const g = this.goal; if (g) L.beacon = p.pos.distanceTo(g.pos) > 2.4 ? g : null; else if (L.beacon && !L.beacon.quest) L.beacon = null; /* the log marks the quest she follows */ L.tree = damp(L.tree || 0, this.game.noted('lit') ? 1 : 0, 2.2, dt);
    if (this.has === 'bell' && p.speed > 1.4 && (this.ringT = (this.ringT || 0) - dt * p.speed) < 0) { this.ringT = 1.5; L.clink(p.pos, 0.35); } if (S[this.has] && this.item) this.item.rotation.x = Math.sin(L.time * 6) * 0.12 * Math.min(1, p.speed);
  }
}
