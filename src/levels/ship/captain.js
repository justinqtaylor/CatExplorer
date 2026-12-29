import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { Telling } from './talk.js';
import { place } from './furnish.js';
import { DECK, where } from './plan.js';
import { ShipPhysics } from './physics.js';

// Something in the hold. The captain has to sign every night that there is no animal on the bridge, and she does not sign what is not true. So she closes her eyes, counts, turns round once in her chair and looks, and it helps if she does not see one.
// The cat hides: behind something, up where nobody looks, or behind the captain's back all the way round. Whoever is found has lost nothing, she counts again. Twice, and then she signs, and moves her chair to make room for a cushion.
// Her chair and how she turns in it are in crew.js (DO.captain): `head` is where she turns to, `sweep` where she is turned at this moment, `slide` where her chair is to stand on its rails.

const V = THREE.Vector3, v = new V(), w = new V(), e = new V(), n = new V(), PI = Math.PI, wait = (secs) => (dt) => (secs -= dt) < 0, F = DECK.bridge.y, over = ShipPhysics.over;
/** How long she counts, how fast she turns, how far she sees to both sides, and how long the cat has to be in her sight before she is found */
const COUNT = 12, FAST = 0.44, WIDE = 0.58, SEEN = 0.55, HIGH = 1.75;
/** Where her chair stands: for the first look, for the second, and at the end. And the cushion next to it */
const RAIL = [0, -0.5, 0.42], MAT = [-0.44, 6.75];
const SAY = {
  tell: ['The log says there\u2019s an animal in the cargo hold. I\u2019ve been watching the hold on my screen for an hour, and it isn\u2019t there anymore.', 'Animals aren\u2019t allowed on the bridge. I made that rule myself, eleven years ago. We didn\u2019t have any animals, so it was an easy rule to make.', 'Every night I turn around, look at the whole bridge, and sign that there\u2019s no animal here. And I never sign anything that isn\u2019t true.'],
  again: ['There you are. I haven\u2019t signed yet.'], ask: 'So it would help if I didn\u2019t see one.',
  yes: ['Good. I\u2019m going to close my eyes now and count to twelve. Slowly.', 'You could hide behind something, or high up. I\u2019m too old to look up.'], no: ['Then I\u2019ll sign later. I\u2019m up here half the night anyway.'],
  found: ['I thought I saw an ear. Maybe it was only a shadow. I\u2019d better count again.', 'Something moved over there. I must be tired. I\u2019d better count again.', 'That looked like a tail. I\u2019d better count again, just to be sure I was wrong.'],
  tired: 'I keep seeing things. I\u2019ll do some writing first. Come back when you\u2019ve found a good place to hide.',
  first: 'Nothing. Now I\u2019ll look once more, the other way around, and this time I\u2019ll start where I didn\u2019t look very closely.', back: 'Nothing. Although it felt like something was right behind me. Once more, the other way around.', second: 'No animal. So I can sign.',
  stop: 'That\u2019s enough for now. I\u2019ll look again later.', drift: 'Hold on to something. I\u2019ll count again when the engines are back on.',
  sign: ['Day 4018, bridge. Looked twice. No animal seen.', 'I\u2019ve signed that four thousand times, and this was the first time it was any fun.', 'My name is Adaeze Okoro. This is my ship, and you\u2019re welcome on it.'],
  room: 'There\u2019s no rule about the place next to my chair. I\u2019ve checked.',
  rain: ['You\u2019re purring. That\u2019s just what the rain sounded like on my mother\u2019s tin roof.', 'I\u2019ve got an hour of that rain on tape, but I like this better.'],
  // On the evening after the light. She has always looked twice before that, because only then she says what she is called
  late: ['You can stay. I\u2019ll pretend I haven\u2019t seen you.', 'There were sixty-two names on my list. I know every one of them by heart.', 'I told everybody that nobody has to be alone tonight. I suppose that goes for me, too.'],
  signed: ['I looked around twice today, before all of this happened, and I didn\u2019t see an animal. I can still sign that.', 'There\u2019s another entry below it, the one about Tern 1. I haven\u2019t signed that one yet.', 'You\u2019re welcome on this ship. That hasn\u2019t changed.'],
  after: ['You only weigh four kilos. The ship can manage that.', 'If you see the cook, tell him I know when dinner is.', 'I slept for six whole hours last night. That\u2019s a record.', 'Our planet still doesn\u2019t have a name. I\u2019m not in a hurry anymore.', 'Stay as long as you like. I\u2019ll pretend I haven\u2019t seen you.'],
};
/** What the man on watch says to it, and he has seen where she was */
const WATCH = { up: 'Nothing over here either, captain. But then, nobody ever looks on top of the rack.', chart: 'Nothing over here either, captain. Just the table with the charts.', desk: 'Nothing over here either, captain. Just the consoles.', window: 'Nothing over here either, captain. Just the window.', back: 'Nothing over here either, captain. I\u2019d have told you.', else: 'Nothing over here either, captain.' };

export class Captain extends Toy {
  constructor(level) {
    super(level, 'hold'); const G = this.game, s = (this.soul = level.crew.captain); this.watch = level.crew.watch; this.tell = new Telling(level); this.exit = 'Get up'; this.stands = true; this.rest = 0; this.after = -1; this.line = []; this.yes = G.noted('hold_yes'); this.over = G.noted('hold_done'); this.n = this.over || G.noted('hold2') ? 2 : +G.noted('hold1'); this.view = { yaw: 0, pitch: 0.15, dist: 2.5, dip: 0.3, fov: 46, soft: true, look: new V() }; this.aim = new V();
    const q = place([0, MAT[1], MAT[0]], 'bridge', 0.0745); this.mat = level.picture.piece('cushion', 'bridge'); this.mat.matrixAutoUpdate = true; this.lie = new V(q.x, F + 0.125, q.z); this.down = new V(q.x, q.y, q.z); this.mat.position.copy(this.down); this.mat.rotation.y = 0.2; this.mat.visible = false; level.scene.add(this.mat); if (this.over) this.#room(); s.slide = s.railed = this.over ? RAIL[2] : 0; if (this.over) s.more = SAY.after;
    level.log.add({ id: 'ship:hold', title: 'Something in the hold', get from() { return s.name; }, act: 'hold', about: 'Every night the captain has to sign that there\u2019s no animal on the bridge, and she never signs anything that isn\u2019t true. So it would help if she didn\u2019t see one.', begun: () => this.yes, done: () => this.over, offer: () => !this.yes && G.noted('hold_ask'), take: () => this.#take(), count: () => [this.n, 2], next: () => this.#next(), marks: () => { if (this.phase) return []; const k = level.lead(v.set(s.f.pos.x, F + 1, s.f.pos.z).clone(), this.where); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.8, label: k.label }]; } });
  }
  get where() { return `${this.soul.name}, in the chair in front of the big window`; }
  #take() { this.yes = true; this.game.note('hold_yes'); this.level.log.began('ship:hold'); }
  #next() { if (this.phase === 'count') return 'Hide before she turns around: behind something, or high up. If you\u2019ve had enough, go back to her'; if (this.phase === 'said') return this.n ? 'She\u2019s going to look once more. Find another place to hide' : 'She\u2019s counting again. Hide before she turns around'; if (this.phase) return 'Stay where she can\u2019t see you until she\u2019s turned around once. If you\u2019ve had enough, go up to her'; return this.n > 1 ? 'She hasn\u2019t seen an animal. Go to her, she\u2019s about to sign' : 'Go to the captain on the bridge and let her count. Then hide until she\u2019s looked around'; }
  #room() { this.mat.visible = true; this.level.physics.addBox({ x: this.down.x, z: this.down.z, hx: 0.17, hz: 0.17, yaw: 0.2, bottom: F, top: F + 0.12, tag: 'nocam' }).foot = 'soft'; }
  get near() { const s = this.soul.f.pos, p = this.cat.pos; return Math.abs(p.y - F) < 0.6 ? Math.hypot(s.x - p.x, s.z - p.z) : 99; }

  target(p) {
    const s = this.soul, D = this.level.drift; if (p.host || this.rest > 0 || D.phase !== 'way') return null; if (this.phase && this.phase !== 'said' && this.cover && p.grounded) return { pos: p.pos, label: 'Hide here', range: 9, weight: -2, act: () => this.#nook(p) }; const d = this.near, at = v.set(s.f.pos.x, F + 0.75, s.f.pos.z).clone();
    if (this.phase) return this.phase !== 'said' && d < (this.phase === 'count' ? 1.3 : 1.15) && this.t > 2 ? { pos: at, label: 'That\u2019s enough hiding for now', range: 1.5, weight: 0.4, act: () => this.stop(SAY.stop) } : null; if (this.line.length || d > 1.9) return null;
    return { pos: at, label: this.over ? 'Lie down next to the captain' : this.n > 1 ? 'Go to the captain. She\u2019s signing' : 'Talk to the captain', range: 1.9, weight: this.n > 1 && !this.over ? -1.5 : -0.4, act: () => this.sit(p) };
  }
  /** She sits down where she stands, and the chair turns to her */
  sit(p) {
    const s = this.soul, G = this.game; this.t = this.missed = 0; this.free = this.bye = this.lying = this.sits = this.idle = false; this.now = null; s.talks = s.met = true; s.said ||= 1; s.owes = 0; G.note('cr_captain'); G.hud.hush(); this.level.crew.next = null; this.view.look.copy(G.rig.focus); p.attach(this); this.tale = this.over ? this.#lies(p) : this.#talk(p);
  }
  /** Both of them from the side, from where nothing stands in front of either */
  #shot(p) {
    const f = this.soul.f.pos, a = Math.atan2(p.pos.x - f.x, p.pos.z - f.z), S = this.view, c = this.aim.set((f.x + p.pos.x) / 2, F + 0.72, (f.z + p.pos.z) / 2), ph = this.level.physics, near = this.game.rig.yaw, others = [this.watch.f.pos, ...ph.colliders.filter((k) => k.back && k.t0 > F)], free = (o, x, y, z, d0) => { const d = o.distanceTo(w.set(x, y, z)); for (let k = 0.1; k < d - d0; k += 0.08) { const u = k / d; if (ph.solid(o.x + (x - o.x) * u, o.y + (y - o.y) * u, o.z + (z - o.z) * u, 0.05, true)) return 0; } return 1; }, room = (y, l) => { let m = l; for (const [q, k] of [[0, 1], [-0.13, 0.85], [0.13, 0.85], [-0.28, 0.5], [0.28, 0.5]]) for (let r = 0.12; r <= l; r += 0.09) if (ph.solid(c.x + Math.sin(y + q) * r, c.y + r * 0.15, c.z + Math.cos(y + q) * r, 0.14)) { m = Math.min(m, l + (r - 0.12 - l) * k); break; } return m; }; // as far as the camera would really go back there, see Rig
    let best = -9, far = 9; for (let o = 0.7; o < 2.5; o += 0.15) for (const n of [-1, 1]) for (const l of [2.6, 2.2, 1.8]) { const y = a + o * n, d = room(y, l); if (d < 1.5) continue; e.set(c.x + Math.sin(y) * d, c.y + d * 0.15, c.z + Math.cos(y) * d); if (!where(e.x, e.y, e.z, -0.25) || ph.solid(e.x, e.y, e.z, 0.24, true)) continue; const k = free(e, p.pos.x, F + 0.3, p.pos.z, 0.25) * 2 + free(e, f.x, F + 1.25, f.z, 0.3) * 2 + free(e, c.x, c.y, c.z, 0.5) + d * 0.3 - (Math.hypot(f.x - e.x, f.z - e.z) < 2.3 ? 0.9 : 0) - [-0.3, -0.42, 0.3, 0.42].reduce((m, q) => m + [0.45, 0.8].filter((r) => ph.solid(e.x - Math.sin(y + q) * r, e.y - r * 0.2, e.z - Math.cos(y + q) * r, 0.02, true)).length * 0.12, 0) - Math.abs(o - 1.15) * 0.6 - others.reduce((m, q) => { const dx = q.x - e.x, dz = q.z - e.z, r = Math.hypot(dx, dz), off = Math.abs(wrapAngle(Math.atan2(dx, dz) - y - PI)); return m + (r < 0.75 ? 3 : r < d && off < 0.62 + 0.3 / r ? 2.5 * (1.15 - r / d) : 0); }, 0) /* no other chair in front, and nobody who sits there */ - Math.abs(wrapAngle(y - near)) * 0.12; if (k > best) { best = k; S.yaw = y; S.dist = d; far = Math.hypot(f.x - e.x, f.z - e.z); } } c.y += (2.6 - S.dist) * 0.2 + clamp(2.5 - far, 0, 0.4) * 0.45; /* the closer she is, the higher it looks, so that her whole head is in the picture */ S.pitch = 0.15; S.fov = 41;
  }
  // Each step below gives back a function that is called with every picture until it says true
  *#talk(p) {
    const s = this.soul, G = this.game; this.#shot(p); s.head = Math.atan2(p.pos.x - s.f.pos.x, p.pos.z - s.f.pos.z); this.sits = true; yield wait(0.7);
    if (this.n < 2) {
      const known = G.noted('hold_ask'); G.note('hold_ask'); yield this.#say([...(known ? SAY.again : SAY.tell), { ask: SAY.ask, answers: [{ label: 'Hide', then: () => { this.next = true; if (!this.yes) this.#take(); return SAY.yes; } }, { label: 'Not now', then: () => SAY.no }] }]); this.bye = true; return;
    }
    yield this.#say(this.level.crew.grave ? SAY.signed : this.pal ? [`Day 4018, bridge. Looked twice. No cat seen. One ${this.pal}.`, ...SAY.sign.slice(1)] : SAY.sign); s.head = 0; s.slide = RAIL[2]; if (Math.hypot(p.pos.x - this.down.x, p.pos.z - this.down.z) < 0.75 || p.pos.x > this.down.x + 0.1) { const z = p.pos.z > this.down.z ? 1 : -1; yield* this.#walk(p, [[p.pos.x > this.down.x + 0.4 ? Math.min(p.pos.x, 0.9) : p.pos.x, this.down.z + z * 1.05], [this.down.x - 0.25, this.down.z + z * 1.05]]); } this.#shot(p); this.sits = true; yield wait(1.4);
    // The cushion was behind her back. She tosses it to where her chair stood
    let t = 0; const from = new V(), side = [-0.47, 0.62, 0.16]; yield (dt) => { t += dt; const u = smooth(0.1, 0.75, t), M = this.mat.position; s.f.world(from.set(...[-0.2, 0.7, -0.05].map((k, i) => k + (side[i] - k) * u))); s.puts = t < 1.25 ? M : null; this.mat.visible = t > 0.12; if (t < 1.05) M.copy(from); else { const k = clamp((t - 1.05) / 0.42); M.lerpVectors(from, this.down, k); M.y = from.y + (this.down.y - from.y) * k * k + 0.1 * k * (1 - k); } this.mat.rotation.y = 0.2 - (1 - clamp((t - 1.05) / 0.42)) * 0.9; return t > 1.6; };
    G.audio.land(0.25); this.mat.position.copy(this.down); this.#room(); this.over = true; G.note('hold_done'); s.more = SAY.after; if (!this.level.crew.grave) G.audio.fanfare?.(); this.earn(6, 'No animal on the bridge', this.down); this.level.log.ended('ship:hold'); this.calm = Math.min(this.calm || 0, 5); yield this.#say([SAY.room, ...this.level.garden.news()]); yield this.#choose('Lie down next to her'); yield* this.#lies(p, true);
  }
  *#lies(p, first) {
    const s = this.soul, S = this.view, x = s.f.pos.x; s.head = 0; this.sits = false; Object.assign(S, { yaw: PI - 0.42, pitch: 0.17, dist: 2.7, fov: 50 }); this.aim.set(this.down.x + 0.34, F + 0.5, this.down.z + 0.35);
    const z = p.pos.z > this.down.z ? 1 : -1, D = this.down; yield* this.#walk(p, p.pos.x > D.x + 0.35 ? [[Math.min(p.pos.x, x + 0.6), D.z + z], [D.x, D.z + z * 0.85], [D.x, D.z]] : [[D.x, D.z]]);
    yield (dt) => { p.yaw = dampAngle(p.yaw, -0.25, 6, dt); p.hostSpeed = 0; return Math.abs(wrapAngle(p.yaw + 0.25)) < 0.1; }; this.lying = true; yield wait(1.6); const l = this.level.crew.grave ? SAY.late : SAY.after; yield this.#say(first ? SAY.rain : [l[(this.after = (this.after + 1) % l.length)], ...this.level.garden.news()]); this.idle = true; yield () => false;
  }
  /** On her own feet, from one place to the next */
  *#walk(p, way) {
    let v0 = 0; this.sits = false; for (const [x, z] of way) { let left = 4; yield (dt) => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); if (d < 0.03 || (left -= dt) < 0) return true; const a = Math.atan2(dx, dz), off = Math.abs(wrapAngle(a - p.yaw)); if (d > 0.08) p.yaw = dampAngle(p.yaw, a, 8, dt); v0 = damp(v0, off < 0.8 || d < 0.08 ? Math.min(1.25, 0.25 + d * 1.8) : 0.12, 8, dt); const k = Math.min(d, v0 * dt); p.pos.x += (dx / d) * k; p.pos.z += (dz / d) * k; p.hostSpeed = v0; return false; }; }
  }
  #say(list) { const s = this.soul; let done = false; this.tell.begin(list, { who: () => s.name, voice: s.P.voice, face: () => this.level.crew.faces.captain, heard: (t) => { if (t.includes('Adaeze')) this.game.note('met_captain'); }, end: () => { done = true; } }); return () => done; }
  #choose(label) { let t = 0; return (dt, input) => { this.idle = (t += dt) > 8; if (input.hit('act')) return !(this.idle = false); if (this.game.state === 'play') this.game.hud.prompt(label); return false; }; }

  control(dt, p, input, mv) {
    const T = this.tell, s = this.soul, quiz = !!T.on?.quiz, L = this.view.look, A = this.aim; this.t += dt; for (const k of ['x', 'y', 'z']) L[k] = damp(L[k], A[k], 4, dt); /* the view goes over to the next picture and does not jump there */ p.hostSpeed = 0; T.update(dt, input); s.word = T.word; s.gaze = Math.max(s.gaze, 0.5); if (T.on && input.hit('act')) T.click();
    if (!this.now || this.now(dt, input)) { const k = this.tale.next(); if (k.done || this.bye) return false; this.now = k.value; }
    const on = this.lying || Math.hypot(p.pos.x - this.lie.x, p.pos.z - this.lie.z) < 0.3; p.pos.y = damp(p.pos.y, on && this.mat.visible ? this.lie.y : F, 12, dt); if (this.sits) p.yaw = dampAngle(p.yaw, Math.atan2(s.f.pos.x - p.pos.x, s.f.pos.z - p.pos.z), 7, dt); p.pose = p.hostSpeed > 0.05 ? 'walk' : this.lying ? 'sleep' : this.sits && this.t > 0.3 ? 'sit' : 'stand'; p.model.purr = damp(p.model.purr || 0, this.lying ? 1 : 0, 1.5, dt); p.gaze = this.lying ? null : (p.gaze || new V()).copy(s.eyes);
    if (this.chose && !quiz) this.free = false; this.chose = quiz; if (mv.mag < 0.2) this.free = true; return !(this.t > 0.5 && (input.hit('jump') || (this.free && mv.mag > 0.4 && (!quiz || (Math.abs(input.move.x) > 0.5 && Math.abs(input.move.y) < 0.5)))));
  }
  released(p) { const s = this.soul; this.tell.stop(); this.tale = this.now = null; p.gaze = null; p.hostSpeed = 0; p.model.purr = 0; p.vel.set(0, 0, 0); s.talks = false; s.word = 0; s.head = 0; s.puts = null; this.mat.position.copy(this.down); this.mat.rotation.y = 0.2; this.mat.visible = this.over; if (this.n < 2) s.slide = RAIL[0]; this.rest = 0.6; if (this.next) { this.next = false; this.#count(); } }

  // ---- The game itself. She is on her own feet all the time
  /** `still`: nothing drifts off while she counts and looks, see drift.js */
  #count() { const s = this.soul, G = this.game; this.phase = 'count'; this.t = 0; this.level.still = true; s.head = 0; s.slide = RAIL[this.n]; this.tick = 0; if (!this.told) { this.told = true; G.hud.hint('Hide behind a console, behind the table with the charts, or up on the rack. If you\u2019ve had enough, go back to her', 8); } }
  /** The end of it, for whatever reason: text is what she says to it */
  stop(text) { const s = this.soul; this.phase = null; this.#go(); this.line = []; this.then = null; /* or she would begin to count again, with nobody there */ this.game.hud.timer(null); s.sweep = s.ahead = null; s.head = 0; s.counts = 0; this.cover = null; if (this.n < 2) s.slide = RAIL[0]; if (text) this.#lines([[s, text]]); }
  /** The engines may rest again, but not in this very moment */
  #go() { const D = this.level.drift; this.calm = 0; if (this.level.film?.rests === false) return; /* the film goes on, and keys.js does the same when it is over */ this.level.still = false; if (D.phase === 'way') D.t = Math.min(D.t, D.wait - 15); }
  /** One after the other, while the cat goes where she likes */
  #lines(list, then) { this.line = list.filter((k) => !k[0].away); /* after the case he is not there anymore, table.js */ this.then = then; this.gap = 0.25; }
  /** She crouches where she is, and the view shows her and the captain. It still works without this, but then one does not see what the captain does */
  #nook(p) {
    const s = this.soul, f = s.f.pos, c = p.pos.clone(), h = v.set(f.x, F + 1.3, f.z).clone(), ph = this.level.physics, look = c.clone().setY(Math.max(F + 1, c.y + 0.45)), a = Math.atan2(c.x - f.x, c.z - f.z), view = { yaw: a, pitch: 0.3, dist: 2, dip: 0.3, fov: 56, soft: true, look }, T = new V(c.x, c.y + 0.25, c.z), free = (o, t) => { const d = o.distanceTo(t); for (let k = 0.1; k < d - 0.25; k += 0.08) { w.lerpVectors(o, t, k / d); if (ph.solid(w.x, w.y, w.z, 0.04, true)) return 0; } return 1; };
    let best = -9; for (let o = -1.5; o < 1.55; o += 0.15) for (const pitch of [0.08, 0.2, 0.32]) for (const d of [2.2, 1.9, 1.6, 1.3]) { const y = a + o; e.set(look.x + Math.sin(y) * Math.cos(pitch) * d, look.y + Math.sin(pitch) * d, look.z + Math.cos(y) * Math.cos(pitch) * d); if (!where(e.x, e.y, e.z, -0.3) || ph.solid(e.x, e.y, e.z, 0.2, true)) continue; const wide = w.copy(T).sub(e).angleTo(n.copy(h).sub(e)), k = free(e, h) * 3 + free(e, T) * 2 + free(look, e) * 4 - Math.max(0, wide - 0.75) * 3 - Math.abs(Math.abs(o) - 0.3) * 0.4 - Math.abs(pitch - 0.2) + d * 0.5; if (k > best) { best = k; view.yaw = y; view.pitch = pitch; view.dist = d; } }
    let t = 0, open = false; this.game.audio.land(0.15); p.attach({ exit: 'Come out', stands: true, view, control: (dt, q, input, mv) => { t += dt; q.hostSpeed = 0; q.pose = 'stalk'; q.yaw = dampAngle(q.yaw, Math.atan2(f.x - c.x, f.z - c.z), 5, dt); (q.gaze ||= new V()).copy(s.eyes); if (mv.mag < 0.2) open = true; return !(t > 0.4 && (input.hit('jump') || (open && mv.mag > 0.4))); }, released: (q) => { q.gaze = null; q.vel.set(0, 0, 0); } });
  }
  /** Is anything between her eyes and the cat? The backs of the other chairs count as well, the camera looks past them */
  #hidden(p) {
    const s = this.soul, ph = this.level.physics, B = p.model.bones; if (this.old && this.old.distanceTo(p.pos) < 1.6) return null; if (p.pos.y > F + HIGH) return 'up'; e.set(s.f.pos.x, F + 1.32, s.f.pos.z); this.backs ||= ph.colliders.filter((c) => c.back && c.t0 > F);
    for (const n of ['head', 'chest', 'hips']) { w.setFromMatrixPosition(B[n].matrixWorld); const d = e.distanceTo(w), k = Math.ceil(d / 0.09); let free = true; for (let i = 3; i < k && free; i++) { const u = i / k, x = e.x + (w.x - e.x) * u, y = e.y + (w.y - e.y) * u, z = e.z + (w.z - e.z) * u; if (ph.solid(x, y, z, 0) || this.backs.some((c) => y > c.b0 && y < c.t0 && over(c, x, z, 0))) free = false; } if (free) return null; } return 'behind';
  }
  /** Where she was, for the man on watch */
  #place(p) { const x = p.pos.x, z = p.pos.z; if (this.back > this.turned * 0.45) return 'back'; if (p.pos.y > F + HIGH) return 'up'; if (z > 9.75) return 'window'; if (x > 2.6 && z > 7.6) return 'chart'; return Math.hypot(x, z) > 5 ? 'desk' : 'else'; }

  update(dt) {
    this.rest -= dt; if (this.calm > 0 && this.cat.host !== this && (this.calm -= dt) <= 0) this.#go(); const k = this.over && this.cat.host !== this ? 1 - this.level.drift.weight : 0, t = this.level.time; if (this.over) { this.mat.position.y = this.down.y + k * (0.26 + 0.05 * Math.sin(t * 0.6)); this.mat.rotation.set(k * 0.2 * Math.sin(t * 0.4), 0.2 + k * 0.3 * Math.sin(t * 0.17), k * 0.16 * Math.sin(t * 0.33)); } const G = this.game, s = this.soul, L = this.level, p = this.cat, here = where(p.pos.x, p.pos.y + 0.3, p.pos.z, 0.2) === 'bridge', play = G.state === 'play';
    if (!here && !this.phase) this.line = []; /* nobody talks to a cat who has gone */ if (this.line.length || this.then) { if (!play) return; L.crew.quiet = Math.max(L.crew.quiet, 1); if (s.word <= 0 && this.watch.word <= 0 && !G.hud.leave && (here || !this.phase) && (this.gap -= dt) < 0) { const k = this.line.shift(); if (k) { k[0].gaze = k[0] === s ? 0 : 1; k[0].said ||= 1; k[0].met = true; k[0].say(k[1]); this.gap = 0.5; } else { const f = this.then; this.then = null; f?.(); } } }
    if (!this.phase || !play) { if (this.phase) G.hud.timer(null); return; } L.crew.quiet = 2; if (this.phase !== 'said') s.gaze = this.watch.gaze = 0; if (!here) { this.away = (this.away || 0) + dt; if (this.away > 1.5) { this.stop(); G.hud.hint('She\u2019s stopped counting. Talk to her if you want to try again', 6); } return; } this.away = 0; if (L.drift.phase !== 'way') return this.stop(SAY.drift);
    if (this.phase === 'said') return; const cover = (this.cover = this.#hidden(p)), again = this.old && this.old.distanceTo(p.pos) < 1.6; this.t += dt;
    if (this.phase === 'count') {
      s.counts = 1; const left = COUNT - this.t, n = Math.ceil(left); if (n !== this.tick && n > 0) { this.tick = n; G.audio.murmur('one', s.P.voice, true); } G.hud.timer(clamp(left / COUNT), n, cover ? 'She won\u2019t see you here' : again ? 'She\u2019ll look here first. Find another place' : 'She\u2019d see you here'); if (left > 0) return; this.phase = 'look'; this.t = this.turned = this.lost = this.back = 0; this.a = this.pause = this.turns = 0; s.counts = 0; return;
    }
    // Once all the way round. The second time she stops, and looks back once more
    const dir = this.n ? 1 : -1, all = 2 * PI; let sp = FAST * smooth(0, 0.6, this.t) * smooth(-0.05, 0.35, all - this.a); if (this.n && this.a > 3.6 && this.pause < 3.2) { this.pause += dt; sp = this.pause < 0.7 ? 0 : this.pause < 2.5 ? -FAST * 1.1 : 0; } if (!(this.lost > SEEN)) this.a += sp * dt; s.sweep = dir * this.a; this.turned += dt; this.turns = damp(this.turns, dir * Math.sign(sp) * 0.2, 3, dt); const eye = s.sweep + this.turns; (s.ahead ||= new V()).set(s.f.pos.x + Math.sin(eye) * 3, F + 0.75, s.f.pos.z + Math.cos(eye) * 3); // her eyes are a little ahead of her chair
    const a = wrapAngle(Math.atan2(p.pos.x - s.f.pos.x, p.pos.z - s.f.pos.z) - eye), sees = !cover && Math.abs(a) < WIDE; if (!cover) this.back += dt; this.lost = sees ? this.lost + dt : Math.max(0, this.lost - dt * 0.7);
    const left = 1 - this.a / all; if (this.lost > SEEN) { this.missed = (this.missed || 0) + 1; if (this.missed > 2) { this.stop(SAY.tired); s.gaze = 5; s.awe = 0.6; return; } /* or it would go on for as long as she is on the bridge, and the engines would never have their turn */ this.phase = 'said'; s.gaze = 3.5; s.awe = 0.6; s.sweep = s.ahead = null; s.head = Math.atan2(p.pos.x - s.f.pos.x, p.pos.z - s.f.pos.z); G.hud.timer(null); G.audio.tick(1); this.#lines([[s, SAY.found[(this.miss = ((this.miss ?? -1) + 1) % 3)]]], () => this.#count()); return; }
    G.hud.timer(clamp(left), Math.max(1, Math.ceil((left * all) / FAST)), sees ? 'She\u2019s about to see you' : (cover === 'up' ? 'She never looks up here' : cover ? 'She can\u2019t see you here' : 'Stay behind her back') + (p.host ? '' : '. To stop, go up to her')); // in her hiding place the way out is \u201cCome out\u201d
    if (this.a > all - 0.05) this.#done(p);
  }
  #done(p) {
    const s = this.soul, G = this.game, at = this.#place(p), n = ++this.n; this.missed = 0; if (at !== 'back') this.old = p.pos.clone(); s.sweep = s.ahead = null; s.head = 0; s.f.yaw = wrapAngle(s.f.yaw); G.hud.timer(null); G.note('hold' + n); this.earn(n > 1 ? 10 : 8, 'She hasn\u2019t seen you', p.pos); this.watch.gaze = 2; const pal = G.buddies.pack.find((b) => Math.abs(b.pos.y - F) < 1.5 && Math.hypot(b.pos.x, b.pos.z) > 3.8);
    if (n < 2) { this.phase = 'said'; this.#lines([[s, at === 'back' ? SAY.back : SAY.first], [this.watch, WATCH[at]]], () => this.#count()); return; }
    this.phase = null; this.calm = 45; this.level.log.moved('ship:hold'); this.pal = pal && (pal === G.kevin ? 'dog' : 'very small fox'); /* she does not sign what is not true */ this.#lines([[s, this.pal ? `No cat. Only a ${this.pal}. So I can sign.` : SAY.second], [this.watch, WATCH[at]]], () => { if (!this.over) G.hud.hint('She hasn\u2019t seen an animal. Go to her, she\u2019s about to sign', 6); });
  }
  markers() { const s = this.soul; return this.over ? [] : [this.level.lead(v.set(s.f.pos.x, F + 1.35, s.f.pos.z).clone(), this.yes ? this.where : `${s.name}, in front of the big window, could use some help`)]; }
}
