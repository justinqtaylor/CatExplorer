import * as THREE from 'three';
import { smooth } from '../../core/util.js';
import { aside, stand } from './crew.js';
import { Seat } from './talk.js';
import { spot } from './below.js';
import { place } from './furnish.js';

// Tomek runs the engines. He stands at the long stand in front of the ring with a hand on the lever, and he is the only one on board who has not met the cat, because somebody always has to be down here.
// He would like two things of her: the eight parts that stick to the ring (parts.js), and to be startled for once. That can be done in three ways, and he doesn't say which.

const V = THREE.Vector3, a = new V(), b = new V(), c = new V(), PI = Math.PI;
const SEAT = spot('stand', -0.46, 0.967, -0.20).at, YAW = 1.8, AT = [0, 7.31, 0.13];
export const PLACE = { deck: 'engines', on: AT, out: true, do: 'rest', voice: 134 };
export const WORDS = { who: 'The man at the lever', name: 'Tomek', first: 'So you\u2019re the cat. Hop up here next to the lever, then I can see you.', more: ['The big one behind the lever is the ring. Everything else in here is just there to keep it happy.', 'My socks dry on those pipes in an hour.', 'I built the little steam engine on the workbench out of parts that nobody needed.'], float: ['It\u2019s so quiet down here when they rest. You can hear the pipes cooling off.', 'I\u2019ve got a toe under the rail, and that\u2019s all it takes.'] };
const SAY = {
  hello: ['There you are. I\u2019m Tomek, and I\u2019ve heard a lot about you.', 'I\u2019d have come up to say hello, but somebody always has to be down here with the engines.', 'This is the lever for them. Pushed forward, they run, and pulled back, they rest, and everything floats.', 'You can lean on it whenever you like. They don\u2019t mind.'],
  parts: ['The ring is a strong magnet while it\u2019s running, and eight of my parts are stuck to it by now.', 'They only come off when the engines rest, and that\u2019s when I have to stay here at the lever.'], ask: 'Could you catch them for me?',
  yes: ['Thanks. Give each one a push, and it\u2019ll float over to the bins above the workbench.', 'Lean on the lever when you\u2019re ready.'], no: ['That\u2019s fine, they\u2019ve been up there for a while.'],
  bored: ['I know every noise this room makes, so nothing down here ever surprises me anymore. I kind of miss it.'], dare: 'Do you think you could startle me?', good: ['Really? All right, but don\u2019t tell me when.'], later: ['Some other time, then.'],
  still: ['You haven\u2019t gotten me yet.', 'Still waiting, and I\u2019m not nervous at all.'], more: ['That was a good one. Can you do it again?', 'I keep looking over my shoulder now.'], count: [(n) => `There are still ${n} parts up there, and they come off when the engines rest.`, () => 'There\u2019s one part left up there, and it comes off when the engines rest.'],
  after: ['Stay as long as you like, I\u2019ve got the whole shift.', 'The pressure\u2019s good today, but it\u2019s good most days.', 'Did you see the little window in the ring? The step in front of it is for Juno. She comes down on Sundays.', 'My socks dry on those pipes in an hour.'],
};
/** What he says when it has worked, and when it hasn't */
export const YELL = { leg: ['Whoa!', 'I didn\u2019t hear you at all.'], wheel: ['What was that?', 'Oh, it\u2019s my steam engine! I\u2019d forgotten that it whistles.'], head: ['Hey!', 'I never look up, and I really should.'] }, HEARD = ['I heard you running.', 'You were running, and I could hear it through the floor.'];
const DONE = 'That\u2019s three times now. Thank you, I haven\u2019t laughed like this in ages. The blanket on the warm pipes is yours whenever you want it.', ALL = 'That\u2019s all eight, thank you! Now I can finally finish the pump.';
export const CARD = () => ({ id: 'tomek', name: 'Startle Tomek', hint: 'In the engine room. He\u2019s at the lever, right behind the door to the shaft', cap: 24, got: 0 });

/** What he does, called by crew.js: a hand on the lever, the other on the stand. s.jump counts down after a fright. s.knob: where the lever ends */
export function drive(s, dt, n, f) {
  s.jump = Math.max(0, (s.jump || 0) - dt); const j = s.jump; if (j > 0.9) { const t = 2 - j, up = smooth(0, 0.09, t) * smooth(1.1, 0.5, t); f.rise = 0.10 * n + 0.055 * Math.sin(Math.min(1, t / 0.32) * PI); f.bow = -0.10 * up; f.wonder = Math.max(f.wonder, up); f.gape = Math.max(f.gape, 0.15 * up); s.fast = true; s.hand('L', a.set(0.24, 1.16 + 0.12 * up, 0.30), [-0.1, 0.8, 0.5], [0.3, 0.45, -0.85], [0.1, 0.1, 0.1]); s.hand('R', b.set(-0.24, 1.16 + 0.12 * up, 0.30), [0.1, 0.8, 0.5], [-0.3, 0.45, -0.85], [0.1, 0.1, 0.1]); stand(s, n, f); return; }
  s.fast = false; if (aside(s, dt, n, f)) return; const u = s.t % 14, taps = !s.crew.quiet || s.crew.quiet < 0 ? smooth(3, 3.5, u) * smooth(8, 7.5, u) * (1 - n) : 0;
  f.rise = 0.09 * n + Math.sin(s.t * 0.55) * 0.013 * n; const k = s.knob ? f.local(s.knob, a) : a.set(0.4, 1.25, 0.6); f.bow = 0.10 + 0.20 * smooth(0.5, 0.85, k.z); s.hand('L', c.set(k.x - 0.015, k.y + 0.045, k.z - 0.085), [0.10, -0.32, 0.92], [0, 0.94, 0.34], [0.55, 0.62, 0.2]);
  if (n > 0.3) s.edge('R', -0.24, 0.865, 0.335); else s.hand('R', b.set(-0.25, 0.992 + 0.006 * taps * Math.sin(s.t * 13), 0.40), [0.12, -0.03, 1], [0, 1, 0.05], [0.16 + 0.1 * taps * Math.sin(s.t * 13), 0.22, 0.25]); if (!f.look) f.look = f.world(c.set(0.05, 1.15, 1.1)); stand(s, n, f);
}

export class Tomek extends Seat {
  constructor(level, room) {
    super(level, 'tomek', null, SEAT, YAW, { yaw: -0.12, pitch: 0.30, dist: 1.75, dip: 0.2, fov: 46, look: spot('stand', -0.14, 1.30, -0.36).at }); const G = this.game; this.room = room; this.got = ['leg', 'wheel', 'head'].filter((k) => G.noted('eng_' + k)); this.yes = G.noted('eng_dare') || this.got.length > 0; this.loud = 0; this.n = 0;
    level.log.add({ id: 'ship:tomek', title: 'Startle Tomek', from: 'Tomek', act: 'tomek', about: 'Tomek knows every noise in the engine room, and nothing ever surprises him anymore. He\u2019d like that to change.', begun: () => this.yes, done: () => this.over, offer: () => !this.yes && G.noted('eng_bored'), take: () => this.#dare(), count: () => [this.got.length, 3], next: () => this.#next()[0], marks: () => { const k = level.lead(...this.#next().slice(1)); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.2, label: k.label }]; } });
  }
  get over() { return this.got.length === 3; }
  get pos() { const f = this.soul.f; return a.copy(f.pos); }
  #next() {
    const h = this.has.bind(this), P = place(AT, 'engines'), at = (y) => new V(P.x, P.y + y, P.z); if (!h('leg')) return ['Walk up to Tomek from behind without running, and tap his leg', at(0.5), 'Tomek\u2019s leg']; if (!h('wheel')) return ['Give the wheel of the little steam engine a push. It\u2019s on the workbench, next to the lamp', this.room.steam.pos.clone(), 'The little steam engine on the workbench'];
    return ['Float up over Tomek and touch his head while the engines rest. Leaning on the lever stops them', at(1.9), 'Tomek\u2019s head'];
  }
  has(k) { return this.got.includes(k); }
  #dare() { this.yes = true; this.game.note('eng_dare'); this.level.log.began('ship:tomek'); }
  async join() { const L = this.level, C = L.crew, s = await C.join('tomek', PLACE, drive, WORDS, WORDS); this.soul = s; s.knob = this.room.knob; return s; }

  // ---- on the stand, next to the lever
  heard(t) { if (t === SAY.hello[0]) { this.game.note('met_tomek'); this.level.log.ended('ship:engines'); } }
  greet() {
    const G = this.game, P = this.room.parts, bye = () => { this.bye = true; }, L = G.noted('met_tomek') ? [] : [...SAY.hello]; if (this.owed) { const l = this.owed; this.owed = null; return this.talk([...L, l], bye); }
    if (!P.yes && !P.over && !(this.asked && this.yes)) { this.asked = true; G.note('eng_asked'); return this.talk([...L, ...SAY.parts, { ask: SAY.ask, answers: [{ label: 'Catch them', then: () => { P.take(); return SAY.yes; } }, { label: 'Not now', then: () => SAY.no }] }], bye); }
    if (!this.yes) { G.note('eng_bored'); return this.talk([...L, ...SAY.bored, { ask: SAY.dare, answers: [{ label: 'Startle him', then: () => { this.#dare(); return SAY.good; } }, { label: 'Not now', then: () => SAY.later }] }], bye); }
    const n = this.n++; if (P.yes && !P.over && n % 2 === 0) { const k = 8 - P.count; return this.talk([k > 1 ? SAY.count[0](['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][k]) : SAY.count[1]()], bye); } const l = this.over ? SAY.after : this.got.length ? SAY.more : SAY.still; this.talk([l[(n >> (P.over ? 0 : 1)) % l.length]], bye);
  }

  // ---- startled
  /** how: 'leg', 'wheel' or 'head'. He jumps every time; it counts once each */
  fright(how) {
    const G = this.game, s = this.soul, news = this.yes && !this.has(how), at = s.eyes.clone(); s.jump = 2; s.awe = 0; s.gaze = 4; s.word = 0; if (!this.yes && how !== 'wheel') this.#dare(); G.audio.from?.(at, () => G.audio.voice({ pitch: [190, 262, 205], form1: [560, 760, 620], form2: [1100, 1350, 1200], t: 0.24, g: 0.10 })) ?? 0;
    if (news || (how !== 'wheel' && !this.has(how))) { this.got.push(how); G.note('eng_' + how); this.level.log.moved('ship:tomek'); this.level.later(0.35, () => this.earn(8, 'Startled him', at.setY(at.y + 0.25))); if (this.over) this.level.later(0.6, () => { G.audio.fanfare?.(); this.level.log.ended('ship:tomek'); }); }
    this.#tells([...YELL[how], ...(news && this.over ? [DONE] : [])], 0.5); if (how === 'leg') this.level.later(1.1, () => { s.turns = Math.max(s.turns || 0, 5); });
  }
  /** Without being asked, because it is about what they have just done together. If she is gone before he gets to it, he says it the next time */
  #tells(list, wait) { this.lines = list; this.gap = wait; }
  thanks() { this.#tells([ALL], 1.2); }
  #talks(dt) {
    if (!this.lines?.length || (this.gap -= dt) > 0) return; const s = this.soul, C = this.level.crew, G = this.game, l = this.lines[0], must = l === DONE || l === ALL; if (G.state !== 'play') return; if (s.near > 9) { if (must) this.owed = l; this.lines = null; return; } if (G.hud.open || s.talks || C.list.some((k) => k !== s && k.word > 0) || (this.cat.host && this.cat.host !== this.level.drift.paddler)) { this.gap = 0.4; return; }
    this.lines.shift(); s.met = true; s.said ||= 1; G.note('cr_tomek'); this.gap = s.say(l) + 0.7; C.quiet = Math.max(C.quiet, this.gap + 3); s.gaze = 3;
  }

  target(p) {
    const s = this.soul, D = this.level.drift; if (!s || this.level.asking || this.level.parting) return null; const f = s.f, q = f.pos, dx = p.pos.x - q.x, dz = p.pos.z - q.z, d = Math.hypot(dx, dz), met = this.game.noted('met_tomek');
    if (p.host === D.paddler) { if (!met || D.phase !== 'drift' || s.jump > 0) return null; const h = f.joint('Head', b); h.y += 0.16; const e = D.paddler.c; if (e.y < h.y - 0.05 || e.distanceTo(h) > 1.15) return null; return { pos: h.clone(), label: 'Touch his head', range: 1.5, weight: -1, act: () => { p.swat(); this.level.later(0.12, () => this.fright('head')); } }; }
    if (p.host || this.rest > 0 || D.phase !== 'way') return null; const behind = d > 0.01 && (dx * Math.sin(f.yaw) + dz * Math.cos(f.yaw)) / d < -0.15;
    if (this.yes && !this.has('leg') && behind && d < 1.15 && Math.abs(p.pos.y - s.floor) < 0.3 && !(s.jump > 0) && !(s.turns > 0)) return { pos: new V(q.x, s.floor + 0.45, q.z), label: 'Tap his leg', range: 1.4, weight: -1.5, act: () => { p.swat(); this.level.later(0.14, () => (this.loud > 0 ? this.#caught() : this.fright('leg'))); } };
    const o = this.seat, e = Math.hypot(o.x - p.pos.x, o.z - p.pos.z); if (e > 1.45 || Math.abs(p.pos.y - o.y) > 1.2) return null; return { pos: o, label: met ? 'Sit down with Tomek' : 'Hop up next to the lever', range: 1.9, weight: met ? 0.2 : -0.6, act: () => this.sit(p) };
  }
  #caught() { const s = this.soul; s.turns = 3; s.gaze = 3; this.near = (this.near || 0) + 1; this.#tells([HEARD[this.near % 2]], 0.2); }
  update(dt) {
    super.update(dt); const s = this.soul; if (!s) return; const p = this.cat, near = Math.hypot(p.pos.x - s.f.pos.x, p.pos.z - s.f.pos.z) < 5 && Math.abs(p.pos.y - s.floor) < 1.6; this.loud = near && !p.host && Math.hypot(p.vel.x, p.vel.z) > 5.4 ? 2.5 : Math.max(0, this.loud - dt); this.#talks(dt); this.#hums(dt, s);
  }
  /** A few notes of a song, very quietly, when nothing else is going on */
  #hums(dt, s) { if (s.near > 7 || s.word > 0 || s.talks || this.lines?.length || this.level.crew.quiet > 0) { this.tune = Math.max(this.tune || 0, 6); return; } if ((this.tune = (this.tune ?? 9) - dt) > 0) return; this.tune = 24 + Math.random() * 16; const A = this.game.audio; let t = 0; for (const [m, l] of [[0, 0.4], [4, 0.4], [7, 0.6], [5, 0.3], [4, 0.3], [2, 0.5], [0, 0.9]]) { A.tone({ f: 146.8 * 2 ** (m / 12), t: l * 1.5, g: 0.012, type: 'triangle', delay: t, wet: 0.6, a: 0.05 }); t += l; } }
  markers() { const s = this.soul; if (!s) return []; if (!this.game.noted('met_tomek')) return [this.level.lead(this.seat.clone().setY(this.seat.y + 0.4), `${s.name}, in the engine room`)]; return this.yes && !this.over ? [this.level.lead(...this.#next().slice(1))] : []; }
}
