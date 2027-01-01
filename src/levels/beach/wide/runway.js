import { clamp, damp, dampAngle, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { makeDonkey, makeRangeCalf, makeRangeCow } from '../../../entities/island.js';
import { Spot, V, flat, rnd } from '../isle/base.js';
import { gallop } from '../open/race.js';
import { FIELD, RUN, toField, toWorld } from '../plane.js';
import { Tub } from './tub.js';

// Donkeys on the runway. The plane is in the air and cannot land, because five animals stand where it has to roll. They used to drink from a bathtub under the trees halfway down the runway, and nobody has opened the tap today.
// She opens it, and then she brings all five there. Each kind is moved in a way of its own: the two brown donkeys run ahead of whoever runs behind them, the cow does not mind a running cat but goes on when she is meowed at, and the old gray donkey follows whoever has said hello to him.
// Nobody is in danger: the plane goes round, low over the runway, until it is free. Everything here is counted in the airfield's own frame, see plane.js: x along the runway, z across it.

export const RUNWAY_ACTIVITY = { id: 'runway', name: 'Donkeys on the runway', hint: 'Ask the man in the red fire truck at the airport', cap: 16 };

const HALF = Math.PI / 2, tmp = new V(), tmp2 = new V(), q = new V(), WHO = 'The man in the fire truck', TUB = [345, 65.6], LINE = RUN.z, HOME = 22;
/** Where each of them stands when the plane comes [x, z, turn], and at the tub, in the tub's own frame. The calf goes with the cow and is not counted by itself. */
const WHOM = [
  { id: 'rw_a', kind: 'run', make: () => makeDonkey(0), on: [192, 45.6, 0.9], slot: [-0.27, -0.965, 0], r: 0.42 }, { id: 'rw_b', kind: 'run', make: () => makeDonkey(1), on: [195.5, 41.2, -0.5], slot: [0.16, -0.97, 0], r: 0.42 },
  { id: 'rw_c', kind: 'call', make: () => makeRangeCow(1), on: [411, 43.2, 1.9], slot: [-1.70, 0.10, HALF], r: 0.75 }, { id: 'calf', kind: 'calf', make: () => makeRangeCalf(), on: [413.4, 44.6, 2.6], slot: [-1.75, 1.45, 1.9], r: 0.45 },
  { id: 'rw_d', kind: 'lead', make: () => makeDonkey(3), on: [573, 42.4, -2.0], slot: [0.57, -0.955, 0], r: 0.42 },
];
const NEED = WHOM.filter((w) => w.kind !== 'calf').length, NUMBERS = ['None', 'One', 'Two', 'Three', 'Four'];
const SAY = {
  call: ['Hey, cat, over here, in the fire truck!', 'Cat! Do you have a minute?'],
  air: ['Good that you came. You hear that plane? It can’t land, because there are donkeys on the runway, and a cow with her calf.'],
  tell: ['They used to drink from the old bathtub under the trees, halfway down the runway. You’ll see a yellow rag on a pole. I think nobody has opened the tap today.', 'I have to stay with the truck until the plane is down. Could you go?', 'Open the tap, so that they have a reason to stay there. Then bring them to the tub.', 'The two brown ones run away from anybody who runs at them, so get behind them. The cow doesn’t care who runs, but if you meow at her, she’ll walk.', 'And the old gray one is at the far end. Say hello to him, and he’ll follow you.'],
  dry: ['The tub is under the trees, halfway down the runway, where the yellow rag is. Open the tap first.'], some: ['Not all of them are at the tub yet. Get behind the brown ones, meow at the cow, and say hello to the old gray one.'],
  free: 'That’s all of them. The runway is free, and the plane can come down.', down: 'That’s all of them, so the runway is free now.', here: 'There it comes.', end: ['I blew the horn at them for half an hour, and they only looked at me. Thank you, cat.', 'You know, this truck has a siren, and we never have a fire. Would you like to hear it?'], button: 'Come and push the button any time you like.',
  later: ['I open the tap every morning now, and they haven’t been on the runway since.', 'The old gray one stood here this morning and looked into the truck. I think he was looking for you.', 'There\u2019s no plane for a while now, so push the button if you like.'],
};

export class Runway extends Spot {
  exit = 'Jump down';
  constructor(level) {
    toWorld(57.9, 0, -33.4, tmp); super(level, 'runway', tmp.x, tmp.z); const G = this.game; toWorld(TUB[0], 0, TUB[1], tmp); this.tub = new Tub(level, new V(tmp.x, level.heightAt(tmp.x, tmp.z), tmp.z), FIELD.yaw, G.noted('rw_tap'));
    level.strip = this; this.st = 'idle'; this.t = 0; this.snooze = 0; this.lost = 0; this.cry = 2; this.horn = 1; this.said = {}; this.me = new V(); this.was = new V(); this.quick = 0; this.view = { yaw: 0, pitch: 0.13, dist: 2.6, look: new V(), dip: 0.32 }; this.seat = new V(); this.from = new V(); this.side = new V(); this.threats = [];
    this.all = WHOM.map((w, i) => { const a = Object.assign(w.make(), { w, i, r: w.r, kind: w.kind, pos: new V(), v: 0, yaw: 0, bray: 0, look: 0, fear: 0, go: 0, beat2: 0, was: 0, wait: 0, skip: i, goes: 0, m: 'off', dip: 0, nap: rnd(0, 9) }); level.scene.add(a.group); a.group.visible = false; return a; }); [this.a, this.b, this.cow, this.calf, this.old] = this.all; for (const a of this.all) this.#put(a, this.#home(a) ? 'tub' : 'side'); this.#quest();
  }
  get flight() { return this.level.air.flight; }
  get truck() { return this.level.firetruck; }
  get folk() { return this.level.town.folk.donkeys.folk; }
  get begun() { return this.game.noted('rw_on'); }
  get over() { return this.game.noted('rw_done'); }
  #home(a) { return this.game.noted(a.kind === 'calf' ? 'rw_c' : a.w.id); }
  /** From the first call until he has thanked her. */
  get now() { return this.st === 'call' || this.st === 'run' || (this.st === 'end' && !this.over); }
  get left() { return this.all.filter((a) => a.kind !== 'calf' && !this.#home(a)); }
  /** Somebody else is busy with the plane, or with the man next to it: then this waits. */
  get blocked() { const F = this.flight, M = (this.boxes ||= this.level.toys.find((t) => t.id === 'groceries' && t.bag)); return !!F.aboard || F.st === 'round' || (!this.begun && !!M && (M.talk > 0 || this.cat.host === M || M.bag.length > 0)); }

  #quest() {
    const G = this.game, spot = (x, z, near, label) => ({ x, z, near, label }), T = () => spot(this.tub.at.x, this.tub.at.z, 5, 'The bathtub'), man = () => spot(this.at.x, this.at.z, 5, WHO);
    this.level.log.add({ watch: true, id: 'b_runway', act: 'runway', title: 'Donkeys on the runway', from: WHO, about: 'The plane can’t land as long as there are animals on the runway. They belong at the old bathtub under the trees, halfway down the runway, where the yellow rag is.', offer: () => this.st === 'call' && !this.begun, take: () => this.#accept(), begun: () => this.begun, done: () => this.over,
      count: () => [NEED - this.left.length, NEED], next: () => { const n = this.left; return !n.length && this.tub.turn ? 'Go back to the man in the fire truck' : !this.tub.turn ? 'Open the tap at the old bathtub, under the trees halfway down the runway' : n.length === 1 ? { run: 'One of the brown donkeys is still out there. Get behind it and run', call: 'Meow at the cow, and she walks on to the tub', lead: 'Say hello to the old gray donkey at the far end of the runway, and lead him to the tub' }[n[0].kind] : 'Bring the animals from the runway to the bathtub'; },
      list: () => [{ text: 'Open the tap at the bathtub', done: !!this.tub.turn }, { text: 'The two brown donkeys. They run ahead of you when you run behind them', done: G.noted('rw_a') && G.noted('rw_b') }, { text: 'The cow and her calf, who walk when you meow at them', done: G.noted('rw_c') }, { text: 'The old gray donkey, who follows you when you say hello', done: G.noted('rw_d') }],
      marks: () => { const n = this.left, L = []; if (!this.tub.turn) L.push(T()); if (!n.length && this.tub.turn) return [man()]; if (this.st === 'run') { const p = this.cat.pos, by = [...n].sort((a, b) => flat(a.pos, p) - flat(b.pos, p)); if (by.some((a) => a.goes > 0 || a.follows)) L.unshift(T()); for (const a of by) L.push(spot(a.pos.x, a.pos.z, 6, { run: 'A brown donkey', call: 'The cow and her calf', lead: 'The old gray donkey' }[a.kind])); if (this.tub.turn) L.push(T()); } else L.push(T(), man()); return L; } });
  }
  markers() { return [{ pos: tmp.copy(this.at).setY(this.at.y + 2).clone(), label: WHO }]; }

  // ---- Who stands where ----
  /** Puts one of them down at once: on the runway, beside it, or at the tub. Only where nobody sees it. */
  #put(a, m) { const s = a.w, F = tmp2; let yaw = s.on[2]; if (m === 'tub') { this.tub.world(s.slot[0], 0, s.slot[1], F); yaw = s.slot[2]; } else toWorld(s.on[0], 0, m === 'on' ? s.on[1] : LINE + 17 + (a.i % 3) * 2.2, F); a.pos.set(F.x, this.level.heightAt(F.x, F.z), F.z); a.yaw = FIELD.yaw + yaw; a.v = 0; a.m = m; a.fear = a.goes = 0; a.follows = a.lost = false; a.t = rnd(2, 6); a.to = null; a.group.position.copy(a.pos); a.group.rotation.set(0, a.yaw, 0, 'YXZ'); a.dip = m === 'tub' ? 0.6 : 0; }
  #unseen(a) { return flat(a.pos, this.cat.pos) > 150 || this.unseen(a.pos, 30); }
  /** All that are still missing go onto the runway, or off it again to the grass beside it. */
  #send(m) { for (const a of this.all) { if (this.#home(a)) continue; a.follows = false; a.lost = false; if (this.#unseen(a)) this.#put(a, m); else { const [x, z] = a.w.on, f = toField(a.pos, tmp); a.m = m; a.to = m === 'on' ? { x, z } : { x: f.x, z: LINE + 18 }; } } }

  // ---- What the plane does, and when it begins ----
  #direct(dt) {
    const G = this.game, F = this.flight, T = this.truck, d = this.far, m = this.me, ds = Math.hypot(Math.max(0, -m.x, m.x - 780), Math.max(0, Math.abs(m.z - LINE) - 24)); this.ds = ds; if (this.over || (this.st === 'end' && !this.left.length)) { T.alarm = false; F.hold = !this.over && !this.clear && d < 650 && !this.blocked && (this.kept = (this.kept || 0) + dt) < 110; return; } /* It waits a little, so that she can see it land from the hood of the truck */ this.snooze -= dt; this.t += dt; if (G.state !== 'play') return;
    if (this.st === 'idle') {
      F.hold = T.alarm = false; if (this.begun && !this.left.length && this.tub.turn) { this.st = 'end'; return; } if (this.blocked || (this.snooze > 0 && !this.begun) || this.cat.host === F) return;
      // So that it is in the air when she gets here, and not on the way to somewhere else
      if ((F.st === 'parked' || F.st === 'go') && d > 300 && d < 700 && F.near > 280 * 280) F.bring(3); if (F.st === 'away' && d > 235 && d < 900 && !this.begun) F.t = Math.max(F.t, 2);
      if (this.begun ? ds < 260 || d < 240 : d < 235 && (F.st === 'away' || (F.st === 'come' && F.eta > 420))) { this.st = this.begun ? 'run' : 'call'; this.t = this.lost = 0; this.cry = 3; this.calls = 0; this.#send('on'); if (F.st === 'away') F.t = Math.min(F.t, 0.2); if (this.begun) this.level.later(2.5, () => { if (this.st === 'run' && G.state === 'play') G.hud.hint(this.tub.turn ? 'There are still animals on the runway' : 'The tap at the bathtub is still shut', 5); }); } return;
    }
    if (this.blocked) { this.#rest(); return; } F.hold = true; T.alarm = this.st === 'call';
    if (this.st === 'call') {
      if ((this.horn -= dt) < 0) { this.horn = 13; if (d < 260) this.#honk(d); } if (d < 45 && !this.cat.host && (this.cry -= dt) < 0 && this.calls < 3) { this.calls++; this.cry = 20; T.call = 3.2; this.#speak(this.#pick('call')); }
      this.lost = d > 520 ? this.lost + dt : 0; if (this.lost > 6 || (this.t > 230 && this.cat.host !== this)) { this.#rest(); this.snooze = 240; } return;
    }
    // She has gone away in the middle of it: the plane comes down in the meantime, and what is done stays done
    this.lost = ds > 330 && d > 330 ? this.lost + dt : 0; if (this.lost > 10) this.#rest();
    if (!this.left.length && this.tub.turn) { this.st = 'end'; this.level.later(1.6, () => { if (G.state === 'play' && !this.over) G.hud.hint('The runway is free. The man in the fire truck will want to know', 6); }); }
  }
  #rest() { this.st = 'idle'; this.flight.hold = this.truck.alarm = false; this.#send('side'); }
  #honk(d) { const A = this.game.audio, g = smooth(280, 10, d) * 0.9; A.from(this.at, () => { for (const t of [0, 0.42, 0.72]) for (const f of [370, 466]) A.tone({ f, f1: f * 0.985, t: t ? 0.24 : 0.34, g: 0.055 * g, type: 'sawtooth', delay: t, wet: 0.6 }); }); }
  #accept() { const G = this.game; if (this.begun) return; G.note('rw_on'); this.st = 'run'; this.t = this.lost = 0; }

  // ---- The man in the truck ----
  #speak(text, next) { const G = this.game, s = Math.max(1.4, G.audio.murmur(text, 104, true) || 2); this.truck.talk = s; G.hud.say(WHO, text, s + 2.4, { portrait: CAMEO, next }); return s; }
  #pick(k) { const L = SAY[k], n = (this.said[k] = (this.said[k] ?? -1) + 1); return L[n % L.length]; }
  #begin() {
    const end = !this.left.length && this.tub.turn, F = this.flight; let l; if (this.over) l = [this.#pick('later')]; else if (end) { this.clear = true; F.hold = false; l = [F.eta < 9e3 ? SAY.free : SAY.down, ...SAY.end, () => this.#thanks(), SAY.button]; } else if (!this.begun) l = [...SAY.air, ...SAY.tell.slice(0, 2), () => this.#accept(), ...SAY.tell.slice(2)]; else l = [this.#pick(this.tub.turn ? 'some' : 'dry')]; this.play = { l, i: 0, wait: 0.3 };
  }
  #thanks() { const G = this.game; if (this.over) return; this.play.wait = 4.6; G.note('rw_done'); this.siren(); this.earn(4, 'The runway is free', tmp.copy(this.seat).setY(this.seat.y + 0.7)); G.audio.gain(8); this.cat.happy = 4; }
  #tell(dt) { const S = this.play; if (!S || S.line || (S.wait -= dt) > 0) return; if (S.i >= S.l.length) { this.play = null; return; } const now = S.l[S.i++]; if (typeof now === 'function') { S.wait = 0.05; now(); return; } S.line = true; S.age = 0; this.#speak(now, S.i < S.l.length ? 'Continue' : 'Done'); }
  #next() { const S = this.play, G = this.game; if (S.age < 1.2) { S.age = 9; G.hud.sayAll(); return; } S.line = false; S.wait = 0.05; this.truck.talk = 0; G.audio.hushSpeech(); if (S.i < S.l.length && typeof S.l[S.i] !== 'function') G.hud.linger(); else G.hud.hush(); }
  /** It has been quiet for years, and it still works. The donkeys answer. */
  siren() {
    const G = this.game, A = G.audio, T = this.truck; if (this.wail > 0) return; this.wail = 5.2; T.siren = 5.4; A.from(this.at, () => { for (let i = 0; i < 2; i++) for (const [k, g] of [[1, 0.075], [1.5, 0.028], [2.01, 0.018]]) { A.tone({ f: 430 * k, f1: 1020 * k, t: 1.35, g, type: 'sawtooth', delay: i * 2.5, a: 0.12, wet: 0.7 }); A.tone({ f: 1020 * k, f1: 430 * k, t: 1.5, g, type: 'sawtooth', delay: 1.2 + i * 2.5, a: 0.05, wet: 0.7 }); } }); for (const b of this.flight.birds) if (!b.up) { b.up = 0.01 + b.i * 0.001; b.a = rnd(0, TAU); }
    const D = this.level.town.folk.donkeys; D.hark(6, this.at); this.level.later(4.4, () => { const a = this.old; if (a.group.visible && a.bray <= 0) D.bray(a, 0.9, 6, 60); });
  }
  target(p) {
    if (p.host || this.rest > 0) return null; const T = this.tub, a = this.old; if (!T.turn && this.begun && flat(p.pos, T.handle) < 1.9) return { pos: T.handle, label: 'Open the tap', range: 2, weight: -0.3, act: () => this.#open(p) };
    if (this.st === 'run' && !a.follows && a.m === 'on' && flat(p.pos, a.pos) < 2.3) return { pos: tmp2.set(a.pos.x + Math.sin(a.yaw) * 0.7, a.pos.y + 1.0, a.pos.z + Math.cos(a.yaw) * 0.7).clone(), label: 'Say hello', range: 2.6, weight: -0.3, act: () => this.#hello(p, a) };
    if (this.st === 'call' || this.begun) { const s = this.#hood(tmp2); if (flat(p.pos, s) < 5.2) return { pos: s.clone().setY(s.y + 0.15), label: 'Talk to him', range: 5.6, act: () => { this.from.copy(p.pos); this.c = 0; this.play = null; this.told = false; p.attach(this); this.game.audio.jump(); this.game.hud.hush(); } }; } return null;
  }
  /** Her place on the hood, in front of the windshield. */
  #hood(out) { const g = this.truck.group; return g.localToWorld(out.set(0.34, 1.215, 1.92)); }
  control(dt, p, input, mv) {
    const t = (this.c += dt), u = smooth(0, 0.45, t), T = this.truck, y = T.group.rotation.y, S = this.play; this.#hood(this.seat); p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * 0.3; p.yaw = dampAngle(p.yaw, y + Math.PI + 0.12, 8, dt); p.pose = u < 1 ? 'rise' : t < 0.8 ? 'stand' : 'sit'; p.hostSpeed = 0; T.guest = true; this.view.yaw = y + 0.95; T.group.localToWorld(this.view.look.set(0.42, 1.62, 1.86)); p.gaze = T.group.localToWorld(this.side.set(0.42, 1.68, 0.2)); if (t > 0.45 && !this.landed) { this.landed = true; this.game.audio.land(0.4); }
    // When everything has been said, the view comes round to her side, and she sees the plane land
    if (this.told && !S && !(this.wail > 0) && this.over && this.flight.st === 'come') { const F = this.flight; this.view.yaw = FIELD.yaw + 2.1 + 0.2 * smooth(-110, 10, F.pos.x); this.view.pitch = 0.06; if (F.eta < 420) p.gaze = this.side.copy(F.at); if (!this.there && this.flight.eta < 330) { this.there = true; this.#speak(SAY.here); } } else this.view.pitch = 0.13;
    if (S?.line) S.age += dt; if (!this.told && t > 0.9) { this.told = true; this.#begin(); } this.#tell(dt); if (t > 0.7 && input.hit('act')) { if (this.play?.line) { this.#next(); return true; } if (!this.play && this.told) { if (this.over && !(this.wail > 0) && !this.pushed) { this.pushed = true; p.model.startSwat(); this.game.audio.thud(); this.siren(); return true; } return this.wail > 3 ? true : this.#off(p); } }
    return t > 0.8 && (mv.mag > 0.4 || input.hit('jump')) ? this.#off(p) : true;
  }
  #off(p) { const a = this.truck.group.rotation.y + 1.25; p.yaw = a; p.vel.set(Math.sin(a) * 4.6, 3.3, Math.cos(a) * 4.6); this.game.audio.jump(); return false; }
  released(p) { this.rest = 0.5; this.landed = this.pushed = false; const T = this.truck; T.guest = false; T.talk = 0; if (this.play?.line) { this.game.audio.hushSpeech(); this.game.hud.hush(); } this.play = null; if (this.begun && this.st === 'run' && !this.hinted) { this.hinted = true; this.level.later(0.8, () => { if (this.game.state === 'play' && !this.tub.turn) this.game.hud.hint('Look for the yellow rag, halfway down the runway', 5); }); } }

  // ---- The tap, and the old one ----
  #open(p) { p.yaw = Math.atan2(this.tub.handle.x - p.pos.x, this.tub.handle.z - p.pos.z); p.model.startSwat(); this.tub.open(); this.game.note('rw_tap'); this.earn(2, 'Water for the donkeys', tmp.copy(this.tub.handle).setY(this.tub.handle.y + 0.4)); this.level.log.moved('b_runway'); }
  #hello(p, a) { const G = this.game; p.yaw = Math.atan2(a.pos.x - p.pos.x, a.pos.z - p.pos.z); a.sniff = 1.7; a.follows = true; a.lost = false; G.audio.trill(); p.happy = 2; if (!a.met) { a.met = true; this.level.later(1.5, () => { G.particles.hearts(tmp.copy(a.pos).setY(a.pos.y + 1.5), 4); if (G.state === 'play') G.hud.hint('He follows you now. He is not as fast as you are', 5); }); } }

  // ---- The animals ----
  /** Whoever they step aside for: [place, how far off they notice it, how much it moves them] */
  #scan(dt) {
    const p = this.cat, T = this.threats, s = p.host ? this.quick : p.speed; T.length = 0; if (this.st !== 'run' || p.host === this || p.host === this.flight) return; const add = (x, z, r, k) => { const f = toField(q.set(x, 0, z), new V()); T.push({ x: f.x, z: f.z, r, k }); }; if (p.pos.y < this.tub.at.y + 3) add(p.pos.x, p.pos.z, s > 6 ? 15 : s > 2.6 ? 9.5 : s > 0.4 ? 4 : 2, s > 6 ? 1 : s > 2.6 ? 0.62 : 0.4); for (const b of this.game.buddies.pack) if (!b.riding && flat(b.pos, p.pos) < 30) add(b.pos.x, b.pos.z, b.size > 0.8 ? 6 : 3.5, 0.5);
  }
  /** Which way a brown donkey runs: away from whoever is behind it, a little toward the tub, not far from the other one, and never into the brush or past the end of the runway. */
  #flee(a, dt) {
    const f = toField(a.pos, tmp), mate = a === this.a ? this.b : this.a; let px = 0, pz = 0, press = 0; for (const t of this.threats) { const dx = f.x - t.x, dz = f.z - t.z, d = Math.hypot(dx, dz) || 0.01; if (d < t.r) { const k = (1 - d / t.r) * t.k; px += (dx / d) * k; pz += (dz / d) * k; press = Math.max(press, k); } }
    if (press > 0.03) { const l = Math.hypot(px, pz) || 1; a.ax = px / l; a.az = pz / l; a.fear = 1.5; a.press = press; } else { a.fear -= dt; if (mate.m === 'on' && mate.fear > 1 && a.fear < 0.8 && flat(a.pos, mate.pos) < 15) { a.ax = mate.ax; a.az = mate.az; a.fear = 0.8; a.press = mate.press * 0.8; } } /* where one runs, the other one runs, too */ if (a.fear <= 0) return 0;
    const tx = TUB[0] - f.x, tz = TUB[1] - 3 - f.z, tl = Math.hypot(tx, tz) || 1, on = (a.ax * tx + a.az * tz) / tl, w = on < -0.35 ? 0.1 : tl < 70 ? 1.05 : 0.55; let hx = a.ax + (tx / tl) * w, hz = a.az + (tz / tl) * w; if (mate.m === 'on') { const m = toField(mate.pos, tmp2), mx = m.x - f.x, mz = m.z - f.z, ml = Math.hypot(mx, mz) || 1; if (ml > 4) { const k = 0.35 + 0.6 * smooth(6, 14, ml); hx += (mx / ml) * k; hz += (mz / ml) * k; } }
    hz += Math.max(0, 30 - f.z) * 0.35 - (Math.abs(f.x - TUB[0]) > 20 ? Math.max(0, f.z - 59) * 0.35 : 0); hx += Math.max(0, 45 - f.x) * 0.35 - Math.max(0, f.x - 715) * 0.35; a.goal = Math.atan2(hx, hz) + FIELD.yaw; return (3.4 + (5.2 + 3.4 * smooth(9, 14, this.cat.host ? this.quick : 0)) * smooth(0, 0.55, a.press)) * smooth(0, 0.7, a.fear);
  }
  /** Close enough to the tub: from here on it finds the way by itself. */
  #arrive(a) {
    const G = this.game; a.m = 'in'; a.follows = false; a.t = 0; if (a.kind === 'calf' || this.#home(a)) return; G.note(a.w.id); const n = this.left.length, first = a.kind === 'run' && !G.noted(a === this.a ? 'rw_b' : 'rw_a'); this.earn(a.kind === 'run' ? 2 : 3, { run: first ? 'One brown donkey' : 'Both brown donkeys', call: 'The cow and her calf', lead: 'The old gray donkey' }[a.kind], tmp.copy(a.pos).setY(a.pos.y + 1.6)); G.audio.gain(NEED - n); this.level.log.moved('b_runway');
    if (a.kind === 'call') { this.calf.m = 'in'; this.calf.t = 0; } if (!this.tub.turn) this.level.later(1.8, () => { if (G.state === 'play' && !this.tub.turn) G.hud.hint('The tub is dry, so open the tap', 5); });
  }
  /** The last steps to the tub: first to a point behind its place, and from there straight in. Returns how fast. */
  #dock(a, dt) {
    const s = a.w.slot, yaw = FIELD.yaw + s[2], at = this.tub.world(s[0], 0, s[1], tmp2), pre = tmp.set(at.x - Math.sin(yaw) * 1.8, 0, at.z - Math.cos(yaw) * 1.8), d = flat(a.pos, at), back = (at.x - a.pos.x) * Math.sin(yaw) + (at.z - a.pos.z) * Math.cos(yaw), off = Math.abs((at.x - a.pos.x) * Math.cos(yaw) - (at.z - a.pos.z) * Math.sin(yaw)); a.t += dt;
    if (d < 0.10 || (a.t > 40 && this.#unseen(a))) { a.m = 'tub'; a.t = rnd(0, 6); return 0; } const line = back > 0 && off < 0.18 + back * 0.12 && back < 2.6, g = line ? at : pre; a.goal = line ? yaw + clamp(((at.x - a.pos.x) * Math.cos(yaw) - (at.z - a.pos.z) * Math.sin(yaw)) * 1.2, -0.5, 0.5) : Math.atan2(g.x - a.pos.x, g.z - a.pos.z); const l = flat(a.pos, g), turn = Math.abs(wrapAngle(a.goal - a.yaw)); a.slow = true; return clamp(line ? 0.25 + l * 0.7 : 0.7 + (l - 0.8) * 0.75, 0.25, a.kind === 'run' ? 4.6 : 2.4) * (turn > 1 ? 0.45 : 1);
  }
  #mind(a, dt) {
    const p = this.cat, G = this.game, d = flat(a.pos, p.pos), f = toField(a.pos, tmp2).clone(); let want = 0; a.slow = false; a.down = false; a.ears = 0.15; a.look = d < 14 ? wrapAngle(Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z) - a.yaw) : 0; a.reach = 0; a.t -= dt; a.sniff = Math.max(0, (a.sniff || 0) - dt);
    if (a.m === 'in') { a.t += dt; return this.#dock(a, dt); }
    if (a.m === 'tub') { a.goal = FIELD.yaw + a.w.slot[2]; const wet = this.tub.fill > 0.35; a.nap += dt; a.look = wet && a.kind !== 'calf' ? 0 : a.look; if (wet) { a.sip = a.nap % (19 + a.i * 2.3) < 13; a.ears = a.sip ? -0.1 : 0.4; } else a.ears = 1; return 0; }
    if (a.kind === 'calf') { const c = this.cow; if (c.m === 'in' || c.m === 'tub') { a.m = 'in'; a.t = 0; } const s = Math.sin(c.yaw), k = Math.cos(c.yaw), x = c.pos.x - k * 1.5 - s * 0.9, z = c.pos.z + s * 1.5 - k * 0.9, l = Math.hypot(x - a.pos.x, z - a.pos.z); if (l > (a.v > 0.1 ? 0.4 : 1.6)) { a.goal = Math.atan2(x - a.pos.x, z - a.pos.z); want = clamp(l * 0.9, 0.5, 3.2); } return want; }
    if (a.m === 'on' && this.st === 'run') {
      const near = Math.hypot(f.x - TUB[0], f.z - TUB[1]) < HOME;
      if (a.kind === 'run') { want = this.#flee(a, dt); if (near) this.#arrive(a); if (want > 0) { a.to = null; a.goes = 1; a.ears = 0.3; a.look = 0; return want; } a.goes = Math.max(0, a.goes - dt * 0.2); if (d < 22 && !this.tip1) { this.tip1 = true; G.hud.hint('Run at them from behind, and they run ahead of you', 5); } }
      if (a.kind === 'call') { if (d < 13 && !this.tip2 && a.goes <= 0) { this.tip2 = true; G.hud.hint('She does not mind a running cat, so press M to meow at her', 6); } if (G.input.hit('meow') && d < 15) { a.goes = 6.5; this.level.later(0.7, () => G.audio.from(a.pos, () => G.audio.moo(0.95, 0.75 * smooth(22, 4, flat(a.pos, p.pos))))); }
        a.goes -= dt; if (near) this.#arrive(a); if (a.goes > 0) { a.to = null; a.goal = Math.atan2(this.tub.at.x - a.pos.x, this.tub.at.z - a.pos.z) + Math.sin(this.level.time * 0.5) * 0.12; const s = Math.abs(a.look) < 0.6 && d < 1.7; a.ears = 1; a.look = 0; return s ? 0 : 2.35 * smooth(0, 1, a.goes); } }
      if (a.kind === 'lead') {
        if (!a.met && d < 16 && !this.tip3) { this.tip3 = true; G.hud.hint('Walk up to him and say hello', 5); } if (near) this.#arrive(a); if (d < 1.9 && p.speed < 0.6 && Math.abs(a.look) < 0.8) a.reach = 1; if (a.sniff > 0) { a.reach = 1; a.ears = 1; a.goal = Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z); a.to = null; return 0; }
        if (a.follows) { a.to = null; a.ears = 0.7; if (d > 27) a.lost = true; else if (d < 8) a.lost = false; if (a.lost) { a.ears = 1; if ((a.cry = (a.cry ?? 0.8) - dt) < 0) { a.cry = 11; this.level.town.folk.donkeys.bray(a, 0.88, 5, 34); if (!this.tip4) { this.tip4 = true; G.hud.hint('He has stopped, so go back to him', 5); } } return 0; } a.cry = 0.8; if (d > (a.v > 0.2 ? 2.3 : 3.2)) { a.goal = Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z); const lim = f.z < 27 || (f.z > 63 && Math.abs(f.x - TUB[0]) > 20); a.look = 0; return lim && Math.abs(toField(p.pos, tmp).z - LINE) > Math.abs(f.z - LINE) ? 0 : clamp((d - 1.9) * 1.5, 0.6, 5.6); } return 0; }
      }
    }
    // Nothing going on: to where it wants to stand, or a few steps, and otherwise it looks about
    if (a.to) { const w = toWorld(a.to.x, 0, a.to.z, tmp), l = flat(a.pos, w); if (l < 0.6 || a.stuck > 1.5) { a.to = null; a.stuck = 0; a.t = rnd(5, 12); } else { a.goal = Math.atan2(w.x - a.pos.x, w.z - a.pos.z); return a.m === 'on' && Math.abs(f.z - a.to.z) > 4 ? 1.5 : 0.9; } }
    a.down = a.m === 'side' ? a.t > 0 : Math.sin(this.level.time * 0.21 + a.i * 2) > 0.55; if (d < 3.4) a.down = false; if (a.t < -3) { a.t = rnd(6, 14); const z = a.m === 'on' ? clamp(f.z + rnd(-2, 2), LINE - 6, LINE + 6) : clamp(f.z + rnd(-2, 2), LINE + 14, LINE + 22); if (this.st !== 'run' || a.kind !== 'lead') a.to = { x: f.x + rnd(-3, 3), z }; } return 0;
  }
  #step(a, dt) {
    const p = this.cat, d = flat(a.pos, p.pos), cam = this.game.camera.position.distanceTo(a.pos), see = d < 460; if (a.group.visible !== see) a.group.visible = see; if (!see) return; a.bray = Math.max(0, a.bray - dt); const want = this.#mind(a, dt), cattle = a.kind === 'call' || a.kind === 'calf'; a.v = Math.max(0, a.v + clamp(want - a.v, -(cattle ? 3 : 7) * dt, (cattle ? 1.8 : 6.5) * dt)); if (a.goal != null && (a.v > 0.04 || a.sniff > 0 || a.m === 'tub')) a.yaw = dampAngle(a.yaw, a.goal, a.slow ? 2.6 : a.v > 3 ? 3.8 : cattle ? 1.3 : 2.1, dt);
    this.folk.step(a, dt, cattle && a.kind !== 'calf' ? 0.6 : a.kind === 'calf' ? 0.3 : 0.45); if (a.v < 5) this.folk.block(a, p, cattle ? (a.kind === 'calf' ? 0.34 : 0.52) : 0.44, a.kind === 'calf' ? 0.7 : 1, cattle ? (a.kind === 'calf' ? [0.22, -0.26] : [0.45, -0.1, -0.65]) : [0.34, -0.42]);
    for (const o of this.all) if (o !== a && a.m !== 'tub' && o.m !== 'tub' && !(a.m === 'in' && o.m === 'in' && a.v < 1)) { const l = flat(o.pos, a.pos), m = (a.r + o.r) * 1.5; if (l < m && l > 0.01) { a.pos.x += ((a.pos.x - o.pos.x) / l) * (m - l) * 0.12; a.pos.z += ((a.pos.z - o.pos.z) / l) * (m - l) * 0.12; } }
    a.wait += dt; a.skip = (a.skip + 1) % (cam > 90 ? 4 : cam > 45 ? 2 : 1); if (a.skip) return; const w = a.wait, run = !cattle && a.v > 1.9; a.wait = 0;
    // The plane goes over: every ear lies flat for a moment
    const F = this.flight; if (F.st !== 'away' && F.v > 18 && F.pos.y < 40 && flat(F.at, a.pos) < 90) { a.ears = -1; a.down = false; } const B = a.bray > 0 ? a.called - a.bray : -1, blow = B >= 0 && this.level.town.folk.donkeys.breath(B), drink = a.m === 'tub' && a.sip && a.kind !== 'calf'; a.dip = damp(a.dip, drink ? 1 : 0, 1.3, w); if (a.dip > 0.01) a.graze = a.dip * (cattle ? 0.55 : 0.572);
    a.pose(w, run ? 0 : a.v, { down: a.dip > 0.01 ? drink : a.down && a.v < 0.1, ears: B >= 0 ? -0.4 : a.ears, yaw: B >= 0 || a.dip > 0.3 ? 0 : a.look, reach: a.reach, raise: B >= 0 ? 1 : 0, jaw: blow ? (blow[2] ? 0.55 : 1) : 0 }); if (!cattle) gallop(a, w, a.v); a.detail?.(cam); if (a.hairs) a.hairs.visible = cam < 18; if (drink && a.dip > 0.9 && cam < 26) this.#sip(a, w, cam); if (run) this.#hoofs(a, d); else a.was = 0;
  }
  #sip(a, dt, d) { if ((a.gulp = (a.gulp ?? rnd(0, 0.8)) - dt) > 0) return; a.gulp = rnd(0.65, 0.95); const A = this.game.audio, k = smooth(22, 2, d), r = a.kind === 'call' ? 1.45 : 1.12, x = a.pos.x + Math.sin(a.yaw) * r, z = a.pos.z + Math.cos(a.yaw) * r; this.tub.ring(x, z); if (k > 0) { A.hiss({ f0: 420, f1: 720, t: 0.24, g: 0.034 * k, q: 1.6 }); A.tone({ f: 175, f1: 125, t: 0.09, g: 0.03 * k, delay: 0.28 }); } }
  #hoofs(a, d) { const fresh = a.step & ~a.was; a.was = a.step; const k = clamp(1.15 - d / 42); if (!fresh || k < 0.04) return; const A = this.game.audio, hard = Math.abs(toField(a.pos, tmp).z - LINE) < 11; for (let j = 0; j < 4; j++) if (fresh & (1 << j)) { A.tone({ f: (hard ? 190 : 104) + Math.random() * 20, f1: hard ? 120 : 50, t: hard ? 0.045 : 0.08, g: 0.085 * k, type: hard ? 'triangle' : 'sine' }); A.hiss({ f0: (hard ? 1500 : 540) + Math.random() * 200, f1: hard ? 800 : 240, t: 0.04, g: 0.04 * k, q: 0.8 }); if (!hard && d < 60) this.game.particles.dust(tmp.set(a.pos.x, a.pos.y + 0.02, a.pos.z), 2, this.level.dust); } }

  update(dt) {
    this.rest -= dt; if (this.wail > 0) this.wail -= dt; const p = this.cat, T = this.tub, G = this.game; toField(p.pos, this.me); this.quick = damp(this.quick, Math.min(30, flat(p.pos, this.was) / Math.max(dt, 1e-3)), 6, dt); this.was.copy(p.pos); this.#direct(dt); const far = flat(p.pos, T.at); if (far > 900 && this.far > 900) return; T.update(dt, far); this.#scan(dt); for (const a of this.all) this.#step(a, dt); this.#bath(p, T);
    // The pilot has heard who it was
    const F = this.flight; if (this.over && this.clear && !this.hail && F.st === 'parked' && F.t > 1.5 && F.near < 160 * 160 && !this.play && G.state === 'play') { this.hail = true; if (!G.noted('rw_pilot')) G.hud.hint('The plane has landed, and the pilot is looking for you', 6); }
    if (this.over && !this.heard && !G.noted('rw_pilot') && F.st === 'parked' && F.t > 3 && F.near < 12 * 12 && !p.host && G.state === 'play') { this.heard = this.hail = true; G.note('rw_pilot'); F.speak('So you’re the one who cleared the runway! I could see you running from up there, so thank you.'); }
  }
  /** A cat who jumps into a full tub is out of it again at once. */
  #bath(p, T) { if (p.host || T.fill < 0.1 || flat(p.pos, T.at) > 0.8 || p.pos.y > T.at.y + 0.53 || !p.grounded) return; const x = p.pos.x - T.at.x, z = p.pos.z - T.at.z, c = Math.cos(T.yaw), s = Math.sin(T.yaw), u = x * c - z * s, v = x * s + z * c; if (Math.abs(u) > 0.72 || Math.abs(v) > 0.34) return; const e = v < 0 ? 1 : -1; p.vel.set(s * e * 3, 4.2, c * e * 3); p.grounded = false; p.peak = p.pos.y; T.ring(p.pos.x, p.pos.z); this.game.audio.splash(); this.game.particles.splash({ x: p.pos.x, y: T.at.y + T.y, z: p.pos.z }, 22); this.level.later(0.35, () => this.game.audio.meow()); }
}

const CAMEO = `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><linearGradient id="fg" x2="0" y2="1"><stop offset="0" stop-color="#5aa7d6"/><stop offset=".55" stop-color="#d3e6e6"/><stop offset=".56" stop-color="#c9b684"/><stop offset="1" stop-color="#a8925f"/></linearGradient><clipPath id="fc"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath><linearGradient id="fs" x2="1"><stop offset="0" stop-color="#7a4a2c"/><stop offset=".5" stop-color="#673c22"/><stop offset="1" stop-color="#4b2a17"/></linearGradient></defs>
  <ellipse cx="50" cy="60" rx="41" ry="51" fill="url(#fg)"/><g clip-path="url(#fc)"><path d="M62 74h40v50H62z" fill="#a8140d"/><path d="M66 58h34v18H66z" fill="#223038"/><path d="M68 60l12-1-9 14h-3z" fill="#8fb3bd" opacity=".55"/><path d="M4 124c1-20 16-31 46-31s45 11 46 31z" fill="#26334f"/><path d="M41 78h18v16c-2 8-16 8-18 0z" fill="#573220"/><path d="M39 91l11 12 11-12 6 5-10 14-7-7-7 7-10-14z" fill="#31415f" stroke="#1a2338" stroke-width="1" stroke-linejoin="round"/><path d="M69 104h12v7H69z" fill="#c9a33b"/>
  <path d="M50 33c12 0 18 7 18 19 0 9-1 15-4 21-3 7-8 11-14 11s-11-4-14-11c-3-6-4-12-4-21 0-12 6-19 18-19z" fill="url(#fs)"/><path d="M31.500 57c-3-1-4 2-3 6s3 6 5 5zM68.500 57c3-1 4 2 3 6s-3 6-5 5z" fill="#5e3620"/>
  <path d="M30 45c0-14 8-21 20-21s20 7 20 21c-6-3-13-4-20-4s-14 1-20 4z" fill="#9c1f18"/><path d="M29 45.500c6-4 14-5 21-5s17 1 25 6c2 2 0 4-3 3-7-3-14-4-22-4s-14 1-20 3c-3 1-3-1-1-3z" fill="#7d150f"/><path d="M44 29h12v7H44z" fill="#e6dcc0" opacity=".9"/>
  <path d="M37 53.500q5-3 9.500-.5M53.500 53q5-2.500 9.500 .5" stroke="#1d120b" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M38.500 58.500q3.500-2.600 7.500 0-4 2.500-7.500 0zM54 58.500q3.500-2.600 7.500 0-4 2.500-7.500 0z" fill="#f1e8dc"/><circle cx="42.500" cy="58.300" r="1.700" fill="#1a0f08"/><circle cx="57.700" cy="58.300" r="1.700" fill="#1a0f08"/><path d="M50 58c-1 4-4 5.500-4 7.500s1.700 2.700 4 2.700 4-.7 4-2.700S51 62 50 58z" fill="#54301b"/><path d="M41.500 72q8.500 6 17 0-2.500 7-8.500 7t-8.500-7z" fill="#5a2620"/><path d="M42.300 72.300q7.700 4.200 15.400 0-1 3.200-7.700 3.400-6.700-.2-7.700-3.400z" fill="#f6efe4"/></g>
  <g fill="none"><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#5a3614" stroke-width="7"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#e2b45a" stroke-width="4.500"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#fff0c0" stroke-width="1.200" stroke-dasharray="1 5" stroke-linecap="round"/></g></svg>`;
