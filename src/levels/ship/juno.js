import { own, heard, fluff } from '../../core/bycat.js';
import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { Telling } from './talk.js';
import { watchers } from './pals.js';
import { LINES } from './words.js';

// How to meet a cat. The girl with the book was born on this ship and has never met an animal, but she has read how it is done, in four chapters. She stays where she is, on the floor, and it is the cat who sits down in front of her, a little closer each time.
// Whoever gets up in the middle of a chapter begins it again the next time, and what is done stays done. The book lies on the floor beside her for the last one, see DO.juno in crew.js.

const V = THREE.Vector3, v = new V(), w = new V(), wait = (secs) => (dt) => (secs -= dt) < 0;
/** Where the cat sits down in each chapter, as the girl sees it: [to her left, in front of her]. The last place is beside the open book */
const SPOTS = [[0.62, 2.3], [0.5, 1.62], [0.4, 1.04], [0.35, 0.695]];
/** And where whoever has come along with her sits down to watch */
const WATCH = [[-1.5, 0.85], [-2, 2.2], [-1.4, 2.9]];
const OFFER = ['Sit down in front of her, not too close', 'Sit down, a little closer', 'Sit down, closer still', 'Lie down on her book'];
const SAY = {
  one: ['You sat down, and I\u2019m not looking.', 'The book says you should sit on the floor, make yourself small, and look at something else.', 'I\u2019m on the floor, and I\u2019m looking at page nine. So that\u2019s chapter one done.'],
  ask: 'You can stay if you want, but you don\u2019t have to.', yes: ['Good, then I\u2019ll go on reading.'], no: ['That\u2019s fine, the book says the cat decides.'], back: ['You came back, and I\u2019m still on page nine.'],
  stayed: ['You stayed! I thought you\u2019d go.', 'There are three more chapters. For chapter two you have to sit a little closer.'],
  two: ['You\u2019re closer than before, and I didn\u2019t move at all, not even my foot.', 'Chapter two says: look at the cat, close your eyes slowly, and open them again. To a cat that means \u201cI won\u2019t hurt you.\u201d'], tried: (who) => `I\u2019ve only ever tried it on ${who}. He asked if I had something in my eye.`,
  same: ['You did it back!', 'So the book\u2019s right! For chapter three you have to come even closer.'],
  three: ['You\u2019ve got more whiskers than the cat I drew. I\u2019ll have to draw it again.', 'Chapter three: hold out one finger and keep it still. Maybe the cat sniffs it, maybe it doesn\u2019t. Both are okay.'],
  nose: ['Your nose is cold! That isn\u2019t in the book.', 'Chapter four is only one sentence long: wait until the cat comes to you.', 'So I\u2019ll wait, because I\u2019m good at waiting.'],
  four: ['You\u2019re lying on page forty, and that\u2019s the chapter about fish.', 'You\u2019re so warm! They should\u2019ve put that in the book.', 'I\u2019m Juno. I was born on this ship, so I\u2019ve only ever met fish.', 'Thank you for coming over.'], end: ['You can stay all day, because I don\u2019t have to be anywhere.'],
  after: ['It\u2019s page forty again, so I already had it open for you.', 'How do you walk so quietly? I tried it in my socks, and the captain still heard me.', 'I\u2019ll read you the chapter about fish, if you like. It\u2019s short.', 'I don\u2019t need the book anymore, because I know how it works now.'], left: 'That\u2019s fine, the cat decides.',
  late: ['You\u2019re warm, and I\u2019m glad you\u2019re here tonight.', 'I\u2019m not reading, I just have the book open.', 'Matti wanted to know what it\u2019s like on that world of his. I want to know, too.', 'Please stay, you don\u2019t have to do anything.'],
  home: ['You\u2019re warm.', 'Matti\u2019s going to teach me how to draw maps.', 'He says he\u2019ll take me along when he flies back down there. The captain has to say yes first.', 'I still look for Tern 3 whenever I\u2019m at a window.', 'Stay, if you like. Or are you on watch?'],
  // Once Matti is back, the first time she lies down with her. What became of them nobody on board knows, see MYSTERY.md
  folks: ['My mom and dad used to live here, too.', 'When I was five they flew out on Tern 3 to scan a planet. It was a routine mission, and they\u2019d done lots of those.', 'The shuttle disappeared, and nobody ever found out where it went.', 'But Matti came back, so maybe they will, too.'],
  coats: { cali: 'You\u2019ve got three colors! The cat in my book only has one.', tabby: 'You\u2019re so fluffy! I can\u2019t even find where you stop.' },
  solved: ['You\u2019re warm.', 'I\u2019ve started reading again, just a little.', 'The others don\u2019t stop talking anymore when I come in. That\u2019s better.', 'Stay, if you like. Or are you on watch?'],
  writes: ['You\u2019re warm, and I\u2019m glad you\u2019re here tonight.', 'I\u2019ll write some more later.', 'Matti wanted to know what it\u2019s like on that world of his. I want to know, too.', 'Please stay, you don\u2019t have to do anything.'],
};
/** What she says when the cat walks past, once the first line has been said */
const MORE = [['I\u2019ve read this book thirty-one times.', 'You shouldn\u2019t stare at a cat, and I\u2019m not staring.'], ['You have to come a little closer for chapter two. There\u2019s no hurry.'], ['I need one finger for chapter three, and I\u2019ve washed it.'], ['Page forty is open, if you want.'], ['One of your hairs is on page forty. I\u2019m leaving it there.', 'The book doesn\u2019t say what comes after chapter four.', 'I told the captain that page forty belongs to you.']];

export class Juno extends Toy {
  constructor(level) {
    super(level, 'juno'); const G = this.game, s = (this.soul = level.crew.juno); this.tell = new Telling(level); this.n = [1, 2, 3, 4].filter((k) => G.noted('juno' + k)).length; this.yes = G.noted('juno_yes'); this.exit = 'Get up'; this.stands = true; this.rest = 0; this.after = -1; this.view = { yaw: s.home.yaw + 1.38, pitch: 0.17, dist: 3, dip: 0.3, fov: 40, soft: true, look: new V() }; s.more = MORE[this.n];
    level.log.add({ id: 'ship:juno', title: 'How to meet a cat', get from() { return s.name; }, act: 'juno', about: 'The girl with the book was born on this ship and has never met a cat. Her book explains how to make friends with one, step by step.', begun: () => this.yes, done: () => this.over, offer: () => !this.yes && G.noted('juno_ask'), take: () => this.#take(), count: () => [this.n, 4], next: () => this.#next(), marks: () => { const k = level.lead(this.#spot(Math.min(this.n, 3)), this.where); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.6, label: k.label }]; } });
  }
  get over() { return this.n > 3; }
  get where() { return `${this.soul.name}, next to the door to the shaft`; }
  #at([x, z], out = new V()) { return this.soul.f.world(out.set(x, 0, z)); }
  #spot(i, out) { return this.#at(SPOTS[i], out); }
  #take() { this.yes = true; this.game.note('juno_yes'); this.level.log.began('ship:juno'); }
  #next() { if (this.cat.host === this && this.i === this.n) return ['Stay where you are for a moment', 'Close your eyes, slowly', 'Sniff her finger', 'Stay as long as you like'][this.n]; const at = 'The girl with the book is sitting next to the door to the shaft. Sit down in front of her, '; return [at + 'not too close', at + 'a little closer than before', at + 'closer still', 'The book\u2019s lying open on the floor, next to the girl and the door to the shaft. Lie down on it'][Math.min(this.n, 3)]; }

  target(p) {
    const s = this.soul, d = Math.hypot(s.f.pos.x - p.pos.x, s.f.pos.z - p.pos.z); if (p.host || this.level.farewell?.on || this.level.home?.up || this.level.case.some((q) => q?.wants) || this.rest > 0 || this.level.drift.phase !== 'way' || Math.abs(p.pos.y - s.floor) > 0.6 || d > (this.n ? 2.6 : 3.1)) return null;
    return { pos: v.copy(s.f.pos).setY(s.floor + 0.4).clone(), label: this.over ? 'Lie down next to Juno' : OFFER[this.n].replace('Sit down', 'Sit down with the girl'), range: 3.1, weight: -0.8, act: () => this.sit(p) };
  }
  sit(p) {
    const s = this.soul, G = this.game; this.t = 0; this.free = this.bye = this.lying = this.put = this.idle = false; this.i = -1; this.now = null; this.first = !s.said; s.talks = s.met = true; s.said ||= 1; s.owes = 0; G.note('cr_juno'); G.hud.hush(); const R = G.rig, y = s.home.yaw + 1.38; this.eyes = this.ease = 0; this.view.yaw = y + wrapAngle(R.yaw - y); this.view.dist = R.dist; this.view.look.copy(p.pos).setY(p.pos.y + 0.5); p.attach(this); this.level.crew.part(this.#spot(0)); watchers(this.level, WATCH.map((k) => this.#at(k)), this.#at([-0.3, 3.1]), () => p.host === this); this.tale = this.#story(p);
  }

  // Each step below gives back a function that is called with every picture until it says true
  *#story(p) {
    if (this.over) { yield* this.#walk(p, 3); this.lying = true; yield wait(1.6); this.soul.pet = 1; const l = this.level.home?.back ? SAY.home : this.level.table?.n > 6 ? SAY.solved : this.level.inquiry?.n > 1 ? SAY.writes : this.level.crew.grave ? SAY.late : SAY.after; const m = this.level.crew.grave || (this.level.home?.back && !this.game.noted('juno_folks')) ? null : own(this.game, 'juno', SAY.coats); if (m) heard(this.game, 'juno'); fluff(this.game, p.pos, 4); if (this.level.home?.back && !this.game.noted('juno_folks')) { yield this.#say(SAY.folks); this.game.note('juno_folks'); } else yield this.#say([m || l[(this.after = (this.after + 1) % l.length)]]); if (this.level.crew.grave && !this.game.noted('near_juno')) { this.game.note('near_juno'); this.game.treat(4, 'You stayed with her', this.soul.f.pos.clone().setY(this.soul.f.pos.y + 0.9)); } this.idle = true; yield () => false; }
    const G = this.game, s = this.soul; if (this.n < 1) {
      yield* this.#walk(p, 0); yield wait(0.7); if (this.yes) yield this.#say(SAY.back); else { let stay = false; G.note('juno_ask'); yield this.#say([...(this.first ? [LINES.juno.first] : []), ...SAY.one, { ask: SAY.ask, answers: [{ label: 'Stay a while', then: () => { stay = true; if (!this.yes) this.#take(); return SAY.yes; } }, { label: 'Not now', then: () => SAY.no }] }]); if (!stay) return void (this.bye = true); }
      // She reads, and only at the end she looks up for a moment
      const secs = 7; let t = 0; yield (dt) => { t += dt; s.peek = t > 5; G.hud.timer(clamp(1 - t / secs), Math.ceil(secs - t), 'Sitting quietly'); return t > secs; }; G.hud.timer(null); this.#page(1, 'You stayed'); yield this.#say(SAY.stayed); s.peek = false; yield this.#choose(OFFER[1]);
    }
    if (this.n < 2) {
      yield* this.#walk(p, 1); yield wait(0.6); yield this.#say([...SAY.two, SAY.tried(G.noted('met_renzo') ? 'Renzo' : 'the cook')]); s.peek = true; this.#show(1); yield wait(2.2); s.shut = 1; yield wait(1.8); s.shut = 0; yield wait(1); this.#show(0); yield this.#choose('Close your eyes, slowly'); this.#show(-1); yield wait(1.9); p.happy = 1.9; yield wait(2.6); this.#show(0); this.#page(2, 'A slow blink'); s.awe = 0.7; yield this.#say(SAY.same); s.peek = false; yield this.#choose(OFFER[2]);
    }
    if (this.n < 3) {
      yield* this.#walk(p, 2); yield wait(0.6); s.peek = true; yield this.#say(SAY.three); s.finger = 1; yield wait(1.1); yield this.#choose('Sniff her finger'); let t = 0; yield (dt) => { const was = t; t += dt; this.near = smooth(0, 0.5, t); for (const k of [0.7, 1.0, 1.35]) if (was < k && t >= k) G.audio.hiss({ f0: 2600, f1: 1900, t: 0.07, g: 0.02 }); return t > 1.9; };
      this.#page(3, 'A cold nose'); s.awe = 0.7; yield wait(0.8); s.finger = 0; yield (dt) => (this.near = Math.max(0, this.near - dt * 1.6)) === 0; yield this.#say(SAY.nose); this.put = true; yield wait(1); s.peek = false; yield this.#choose(OFFER[3]);
    }
    yield* this.#walk(p, 3); this.lying = true; yield wait(2.2); s.peek = true; yield this.#say(SAY.four); this.#page(4, 'Page forty'); if (!this.level.crew.grave) G.audio.fanfare?.(); this.level.log.ended('ship:juno'); yield wait(1.2); yield this.#say(SAY.end); this.idle = true; yield () => false;
  }
  #say(list) { const s = this.soul; let done = false; this.tell.begin(list, { who: () => s.name, voice: s.P.voice, face: () => this.level.crew.faces.juno, heard: (t) => { if (t === SAY.four[2]) this.game.note('met_juno'); if (t === SAY.four[1]) s.pet = 1; }, end: () => { done = true; } }); return () => done; }
  /** The cat decides when it goes on. Until then she just sits there */
  #choose(label) { let t = 0; return (dt, input) => { this.idle = (t += dt) > 8; if (input.hit('act')) return !(this.idle = false); if (this.game.state === 'play') this.game.hud.prompt(label); return false; }; }
  #page(n, label) { this.n = n; this.soul.more = MORE[n]; this.game.note('juno' + n); this.earn(n > 3 ? 6 : 4, label, v.copy(this.soul.f.pos).setY(this.soul.floor + 0.7)); if (n < 4) this.level.log.moved('ship:juno'); }
  /** Whose eyes: 1 the girl's, -1 the cat's, 0 nobody's */
  #show(who) { this.eyes = who; this.ease = 0; }
  /** To her place on her own feet, never straight across the girl's legs, and there she turns to her */
  *#walk(p, i) {
    const s = this.soul, to = this.#spot(i), from = s.f.local(p.pos, w).clone(); this.i = i; this.sits = false; const way = i > 1 && from.x < 0.35 && from.z < 0.9 ? [s.f.world(new V(clamp(from.x, -0.9, 0.35), 0, 1.12)), to] : [to]; let speed = 0;
    for (const q of way) yield (dt) => { const dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz); if (d < 0.03) return true; const a = Math.atan2(dx, dz), off = Math.abs(wrapAngle(a - p.yaw)); if (d > 0.08) p.yaw = dampAngle(p.yaw, a, 7, dt); speed = damp(speed, off < 0.8 || d < 0.08 ? Math.min(1.15, 0.22 + d * 1.8) : 0.12, 8, dt); const k = Math.min(d, speed * dt); p.pos.x += (dx / d) * k; p.pos.z += (dz / d) * k; p.hostSpeed = speed; return false; };
    yield (dt) => { const a = this.#face(p); p.yaw = dampAngle(p.yaw, a, 6, dt); const off = Math.abs(wrapAngle(a - p.yaw)); p.hostSpeed = off > 0.3 ? 0.4 : 0; return off < 0.12; }; this.sits = true;
  }
  /** Which way she looks at her place: at the girl, and at the end toward the book */
  #face(p) { const s = this.soul, f = this.i > 2 ? f0.set(0.09, 0, 0.175) : f0.set(0, 0, 0.1); s.f.world(f); return Math.atan2(f.x - p.pos.x, f.z - p.pos.z); }

  control(dt, p, input, mv) {
    const T = this.tell, s = this.soul, quiz = !!T.on?.quiz; this.t += dt; p.hostSpeed = 0; p.pos.y = damp(p.pos.y, s.floor, 14, dt); T.update(dt, input); s.word = T.word; if (T.on && input.hit('act')) T.click();
    if (!this.now || this.now(dt, input)) { const k = this.tale.next(); if (k.done || this.bye) return false; this.now = k.value; }
    if (this.sits) p.yaw = dampAngle(p.yaw, this.#face(p), 6, dt); const near = (s.touch = this.near || 0); if (this.i === 2 && this.sits) { this.#spot(2, w); p.pos.x = w.x + Math.sin(p.yaw) * 0.14 * near; p.pos.z = w.z + Math.cos(p.yaw) * 0.14 * near; } p.pose = p.hostSpeed > 0.05 ? 'walk' : this.lying ? 'sleep' : this.sits && near < 0.1 ? 'sit' : 'stand'; p.model.purr = damp(p.model.purr || 0, this.lying ? 1 : 0, 1.5, dt);
    p.gaze ||= new V(); if (s.finger) s.f.joint('L_Hand', p.gaze); else p.gaze.copy(s.eyes).setY(p.gaze.y - 0.14); if (this.lying) p.gaze = null; const L = this.view.look;
    // The view shows both of them from the side. Only while one of the two closes her eyes it goes round slowly to that one's face
    const E = this.eyes, c = v.copy(p.pos).lerp(s.f.pos, E > 0 ? 0.88 : E < 0 ? 0.08 : 0.5), S = this.view, r = (this.ease = damp(this.ease || 0, 2, 1, dt)); L.x = damp(L.x, c.x, r, dt); L.y = damp(L.y, s.floor + (E > 0 ? 0.62 : E ? 0.5 : [0.32, 0.26, 0.22, 0.14][this.i]), r, dt); L.z = damp(L.z, c.z, r, dt); S.yaw = damp(S.yaw, s.home.yaw + (E > 0 ? 0.62 : E < 0 ? 2.42 : 1.38), r, dt); S.dist = damp(S.dist, E ? 1.2 : [3.3, 2.9, 2.5, 2.6][this.i], r, dt);
    // Any step, or the space bar, and she is on her way again. The key that brought her here has to be let go first
    if (this.chose && !quiz) this.free = false; this.chose = quiz; if (mv.mag < 0.2) this.free = true; if (this.t > 0.5 && (input.hit('jump') || (this.free && mv.mag > 0.4 && (!quiz || (Math.abs(input.move.x) > 0.5 && Math.abs(input.move.y) < 0.5))))) return false; return true;
  }
  released(p) {
    const s = this.soul; this.tell.stop(); this.tale = this.now = null; this.near = 0; this.game.hud.timer(null); p.gaze = null; p.hostSpeed = 0; p.model.purr = 0; p.vel.set(0, 0, 0); s.talks = s.peek = false; s.shut = s.finger = s.touch = s.pet = 0; s.word = 0; this.rest = 0.8; this.level.crew.hold = false; if (!this.over && !this.bye && this.yes && !this.told) { this.told = true; this.level.later(0.7, () => this.level.crew.remark('juno', SAY.left)); } this.lying = this.sits = false;
  }
  /** One does not look at a cat before one has been introduced. She does it anyway, for a moment */
  update(dt) {
    this.rest -= dt; const s = this.soul, on = this.cat.host === this, D = this.level.drift; this.age = (this.age || 0) + dt; s.shy = on ? !s.peek : this.n < 2 && s.met && s.near < 3.4 && this.age % 6.5 > 1.1 && s.awe < 0.3; if (on) s.gaze = Math.max(s.gaze, 0.5); s.lays = D.phase === 'way' && (on ? this.put || this.i > 2 : (this.n === 3 && s.near < 4.5) || (s.puts && s.puts !== 'side')); /* or her knees belong to the notebook, see inquiry.js */
  }
  markers() { return this.over ? [] : [this.level.lead(v.copy(this.soul.f.pos).setY(this.soul.floor + 0.9).clone(), this.where)]; }
}
const f0 = new V();
