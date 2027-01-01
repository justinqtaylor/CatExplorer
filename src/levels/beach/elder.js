import * as THREE from 'three';
import { clamp, dampAngle, lerp, rng, smooth } from '../../core/util.js';
import { TALES as ORDER } from '../../core/pockets.js';
import { ELDER_CAMEO, Islander, PET } from '../../entities/islander.js';
import { befriend, shins } from '../../entities/rub.js';
import { Toy } from '../toy.js';
import { photo } from '../../photo/state.js';
import { site } from './sites.js';
import { ASKS, BEACH, LINES, OFFER, TALES } from './tales.js';
import { PAID } from './quests/index.js';
import { remark } from './isle/index.js';
import { TownKit, boxGeo } from './town/parts.js';

const V = THREE.Vector3, tmp = new V(), CRATE = 0.42, SIDE = 0.55;
/** Before he tells the next piece: this many seconds away from him, and at some point this many metres. */
const AWAY = 25, FAR = 16, MEET = 'b_meet';
/** A thin old man with a white beard, a straw hat and a walking stick. */
const LOOK = { who: 'elder', tone: 'deep', old: 1, stout: 0.8, stoop: 0.16, hair: { tint: [0.66, 0.65, 0.63], cut: 0.085, side: 0.034 }, beard: [0.62, 0.61, 0.59], brow: [0.42, 0.41, 0.40], hat: 'straw', hatColor: 0xefd6a2, band: 0x2c3440, top: { color: '#c9dbe6', print: 'stripes' }, bottom: { color: '#8d7a5c', print: '' }, cut: 0.1, size: 1.14, stick: true };

/** His chair, and an old salt crate next to it with a folded sack on top. Seen from the road the crate is on the right. */
function chair(k, c) {
  const s = 0.445, w = 0.215, R = rng(9), blue = c.teal, leg = (x, z, h, dx = 0, dz = 0) => k.beam(blue, [x, 0, z], [x + dx, h, z + dz], 0.038);
  for (const x of [-w, w]) { leg(x, 0.13, s); leg(x, -0.27, s - 0.02, 0, 0.015); k.beam(blue, [x, s - 0.03, -0.255], [x * 0.97, 1.02, -0.36], 0.036); k.beam(blue, [x, 0.16, 0.13], [x, 0.16, -0.26], 0.024); k.beam(blue, [x, s - 0.035, 0.13], [x, s - 0.035, -0.26], 0.03, 0.04); }
  for (const [y, z] of [[0.62, -0.285], [0.78, -0.312], [0.95, -0.345]]) k.add(blue, boxGeo(w * 2, 0.075, 0.016, 1, true), 0, y, z, 0.16); for (const z of [0.13, -0.26]) k.beam(blue, [-w, s - 0.035, z], [w, s - 0.035, z], 0.03, 0.04); k.beam(blue, [-w, 0.22, 0.13], [w, 0.22, 0.13], 0.024);
  for (let i = 0; i < 9; i++) k.add(c.rope, boxGeo(w * 2 - 0.02, 0.016, 0.04), 0, s - 0.012, 0.11 - i * 0.043);
  // The crate: slats on four posts, and gaps between them
  const x0 = SIDE, z0 = -0.05, hw = 0.25, hd = 0.27; for (const a of [-1, 1]) for (const b of [-1, 1]) k.add(c.brown, boxGeo(0.035, CRATE - 0.02, 0.035, 1, true), x0 + a * (hw - 0.03), (CRATE - 0.02) / 2, z0 + b * (hd - 0.03));
  for (let i = 0; i < 4; i++) { const y = 0.055 + i * 0.098, j = () => (R() - 0.5) * 0.012; for (const b of [-1, 1]) { k.add(i % 2 ? c.ply : c.pine, boxGeo(hw * 2, 0.082, 0.014, 1, true), x0 + j(), y, z0 + b * hd, 0, 0, j()); k.add(i % 3 ? c.pine : c.ply, boxGeo(0.014, 0.082, hd * 2, 1, true), x0 + b * hw, y, z0 + j(), j()); } } for (let i = 0; i < 4; i++) k.add(i === 2 ? c.ply : c.pine, boxGeo(hw * 2 + 0.01, 0.014, 0.127, 1, true), x0, CRATE - 0.02, z0 - 0.201 + i * 0.134);
  for (const [y, a, q] of [[0.002, 0.03, 1], [0.014, -0.05, 0.96]]) { const g = new THREE.BoxGeometry(0.42 * q, 0.014, 0.44 * q, 10, 1, 8), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const e = Math.max(Math.abs(P.getX(i)) / (0.21 * q), Math.abs(P.getZ(i)) / (0.22 * q)); P.setY(i, P.getY(i) - smooth(0.7, 1, e) * 0.006 + Math.sin(P.getX(i) * 31 + P.getZ(i) * 17) * 0.0025); } g.computeVertexNormals(); k.add(c.seat, g, x0, CRATE - 0.006 + y, z0, 0, a); }
}

/**
 * Mr. Lightbourne, who has the chair by the road next to the Brown House. The cat gets the crate beside him, and one piece of the island's history a visit.
 *  known   he has said his name     heard   how many pieces she has heard to the end
 *  out, far   how long and how far she has been away since the last one
 */
export class Elder extends Toy {
  constructor(level) {
    super(level, 'elder'); const S = site('elder'), y = level.heightAt(S.x, S.z), P = this.game.past, ph = level.physics; this.at = new V(S.x, y, S.z); this.known = P.has('elder'); this.said = this.known ? { call: 0 } : {}; this.out = 999; this.far = true; this.talk = 0; this.wave = 0; this.on = 0; this.trip = 0; this.tip = 0;
    this.g = new Islander(level.env, LOOK, 'rest'); this.g.group.position.copy(this.at); level.scene.add(this.g.group); const k = new TownKit(null, { x: S.x, y, z: S.z }); chair(k, { ...level.town.mats.c, ...(photo.on && { pine: level.town.mats.wood(0xb3a58d, 1), ply: level.town.mats.wood(0x978a75, 1) }) }); /* a crate that has stood outside for fifty years */ k.finish(level.scene); this.seat = k.group;
    ph.addCylinder({ x: S.x, z: S.z + 0.02, r: 0.3, top: y + 1.5, bottom: y, tag: 'nocam' }); this.box = ph.addBox({ x: S.x + SIDE, z: S.z - 0.05, hx: 0.25, hz: 0.27, top: y + CRATE + 0.01, bottom: y, tag: 'nocam' }); this.box.foot = 'hard'; this.pos = new V(S.x + SIDE, y + CRATE + 0.01, S.z - 0.03); this.yaw = 0.12;
    befriend(this, shins(this.g, y), { known: () => this.heard > 0 });
    this.view = { yaw: 0.34, pitch: 0.12, dist: 2.9, dip: 0.3, look: new V(S.x + 0.27, y + 0.6, S.z) }; this.pat = [new V(), new V()];
    // The first thing on the island for whoever has never met him. Most of what there is to look for begins with him
    this.stir = 0; level.log.add({ watch: true, first: true, id: 'meet', act: 'elder', title: 'Somebody by the road', from: 'Next to the Brown House', about: 'An old man sits in a blue chair by the road, next to the Brown House, with an empty crate beside him. He looks as if he has been there for a long time, and as if he knows the island.',
      begun: () => this.stir > 3.5 || this.heard > 0 || this.game.noted(MEET), done: () => this.heard > 0, next: () => (this.known ? 'Sit with Mr. Lightbourne until he has told his story' : 'Go to the old man next to the Brown House, and sit with him'), marks: () => [{ x: S.x + 0.3, z: S.z, y: y + 1.5, near: 5, label: this.name }] });
  }
  get name() { return this.known ? 'Mr. Lightbourne' : 'The old man by the road'; }
  get heard() { return ORDER.filter((k) => this.game.past.has(k)).length; }
  /** She has been away for long enough. */
  get ready() { return this.far && this.out > AWAY; }
  /** Has she dug up something that he has not seen? See wide/finds.js */
  get finds() { const F = this.level.finds; return !!F && this.known && (F.fresh.length > 0 || F.whole); }
  /** For the list of things to do. */
  get hint() { return !this.known ? 'In a chair next to the Brown House' : this.finds ? 'He would like to see what you dug up' : this.level.quests?.news.length ? 'He would like to hear what you found' : this.heard === ORDER.length ? 'He does not mind telling it all again' : this.ready ? 'He has thought of something else to tell you' : 'He tells one story a visit, so have a look around first'; }

  // ---- Talking ----
  /** One line. With `next` it stays until it is clicked away. */
  speak(text, next) { const G = this.game; this.talk = Math.max(1.4, G.audio.murmur(text, 100, true)); if (!G.audio.ctx) this.talk = 2; if (/^Lightbourne is/.test(text)) { this.known = true; G.past.add('elder'); } return G.hud.say(this.name, text, this.talk + 2.6, { portrait: ELDER_CAMEO, next }); }
  /** The next line of a group: the opening one first, then round the rest. */
  pick(group, L = LINES[group]) { const n = (this.said[group] = (this.said[group] ?? -1) + 1); return L[n < L.length ? n : 1 + ((n - 1) % (L.length - 1))]; }
  /** Puts together what he says this time: a word about the glass if there is new glass, and then the next piece. */
  #begin() {
    const M = this.level.mosaic, k = ORDER.find((n) => !this.game.past.has(n)), list = this.known ? [] : [...LINES.first]; this.new = !!k;
    if (M?.fresh && this.known) { list.push(M.done ? LINES.glass.done : this.glass || M.placed > M.fresh ? this.pick('glass', LINES.glass.more) : LINES.glass.first); this.glass = true; M.fresh = 0; }
    if (this.known) { const r = remark(this.game); if (r) list.push(r); } /* and about what she has brought from the other end of the island */
    // What she has found out for him comes before anything else
    const Q = this.level.quests, news = this.known ? Q.news : []; for (const q of news) { list.unshift(...ASKS[q.id].done); Q.told(q); this.level.later(1.5, () => this.game.fulfill('errand', PAID.told, 'He wanted to know that', this.pos)); } if (news.length && Q.done && !Q.news.length) list.push(OFFER.all);
    // What she has dug up: he says something about each, and there is no other story this time
    const F = this.known ? this.level.finds?.talk() || [] : []; if (F.length) { this.#look([...list, ...F]); return; }
    if (!this.ready && this.known) { if (!list.length) { if (!Q.offer().length) { this.speak(this.pick('soon')); return; } list.push(this.pick('soon')); } this.play = { list, i: 0, wait: 0.5 }; return; }
    if (k) list.push(...TALES[k]); else { this.round = (this.round ?? -1) + 1; list.push(...(this.round ? [this.pick('again'), ...TALES[ORDER[(this.round - 1) % ORDER.length]]] : [LINES.all])); }
    this.play = { list, i: 0, wait: 0.5, tale: k || 'again' };
  }
  /** The things from the beach. If she has some with her the very first time, they come right after his first story. */
  #look(list = this.level.finds.talk()) { this.view.look.x = this.at.x + 0.62; this.play = { list, i: 0, wait: 0.5, last: true }; }
  #tell(dt) {
    const S = this.play; if (!S) return; if (S.line) { S.age += dt; return; } if ((S.wait -= dt) > 0) return;
    if (S.i >= S.list.length) { this.play = null; if (S.tale) this.#heard(S.tale); if (S.tale && this.heard === 1 && this.finds) this.#look(); else if (!S.last) this.#offer(); else if (this.marked) { this.marked = false; this.tip = 7; this.game.hud.hint('It is marked on the map. Press B to see where', 7); } return; } this.level.finds?.heard(S.list[S.i]); S.full = this.speak(S.list[S.i++], S.i < S.list.length ? 'Continue' : 'Done'); S.line = true; S.age = 0;
  }
  #shut(more) { const S = this.play; if (S) { S.line = false; S.wait = more ? 0 : 0.3; } this.talk = 0; this.game.audio.hushSpeech(); if (more) this.game.hud.linger(); else this.game.hud.hush(); }
  /** He asks where she is going, and she may choose. */
  #offer() {
    const Q = this.level.quests, l = Q.offer(); if (!l.length || this.asked) return; this.asked = true; const text = Q.list.some((q) => Q.is(q, 1)) ? OFFER.more[(this.offers = (this.offers ?? -1) + 1) % OFFER.more.length] : OFFER.first;
    this.ask = { list: [...l, null], i: 0, age: 0 }; const G = this.game; this.talk = Math.max(1.4, G.audio.murmur(text, 100, true)); G.hud.ask(this.name, text, this.ask.list.map((q) => (!q ? 'Not today' : ASKS[q.id].short + (Q.open(q) ? ', still to do' : ''))), { portrait: ELDER_CAMEO });
  }
  #choose(dt, input, mv) {
    const A = this.ask, G = this.game, n = A.list.length, up = input.move.y; A.age += dt; const push = Math.abs(up) > 0.5 && Math.abs(input.move.x) < 0.5 ? Math.sign(up) : 0, step = push && push !== A.push ? -push : Math.sign(input.zoom); A.push = push; if (step) { A.i = (A.i + step + n) % n; G.hud.point(A.i); G.audio.tick(1); }
    if (!input.hit('act') || A.age < 0.35) return; const q = A.list[A.i]; this.ask = null; this.talk = 0; G.audio.hushSpeech(); if (q) { this.level.quests.take(q); this.play = { list: [...ASKS[q.id].tell], i: 0, wait: 0.1, last: true }; this.marked = true; } else this.play = { list: [OFFER.no], i: 0, wait: 0.1, last: true };
  }
  /** A click: first the rest of the words, then the next line. */
  #next() { const S = this.play; if (!S?.line) return; if (S.age < S.full) { S.age = S.full; this.game.hud.sayAll(); return; } this.#shut(S.i < S.list.length); }
  #heard(k) {
    const G = this.game; this.out = 0; this.far = false; if (k !== 'again') { G.past.add(k); if (!this.capped) this.earn(this.heard === 1 ? 5 : 3, this.heard === 1 ? 'An old man with a good memory' : 'Something new about the island', this.pos); G.audio.gain(3); }
    if (this.heard === ORDER.length) G.award('tales');
    if (!this.told && !this.level.quests.offer().length) { this.told = true; G.hud.hint('He tells one thing a visit, and you can stay as long as you like', 6); }
  }
  get capped() { const a = this.activity; return a.got >= a.cap; }

  // ---- The crate ----
  markers() { return [{ pos: tmp.copy(this.at).setY(this.at.y + 1.5).clone(), label: this.name }]; }
  target(p) { return this.rest > 0 || p.pos.distanceTo(this.pos) > 1.9 ? null : { pos: this.pos, label: this.finds ? 'Show him what you found' : 'Sit with him', range: 1.9, weight: -0.2, act: () => this.sit(p) }; }
  sit(p) { this.from = p.pos.clone(); this.t = 0; this.g.stroke = 0; this.began = this.asked = false; this.ask = null; this.view.look.x = this.at.x + 0.27; p.attach(this); this.game.audio.jump(); this.game.hud.hush(); }
  control(dt, p, input, mv) {
    const before = this.t, t = (this.t += dt), u = smooth(0, 0.5, t); p.pos.lerpVectors(this.from, this.pos, u); p.pos.y += Math.sin(u * Math.PI) * 0.28; p.yaw = dampAngle(p.yaw, this.yaw, u < 1 ? 7 : 5, dt); p.pose = t < 0.5 ? 'rise' : t < 0.95 ? 'stand' : t < 1.8 ? 'sit' : 'loaf'; p.happy = 1; this.on = t > 1.6 ? 1 : 0;
    p.model.purr = lerp(p.model.purr || 0, t > 2 ? 1 : 0, 1 - Math.exp(-2 * dt)); if (!this.began && t > 0.9) { this.began = true; this.#begin(); } this.#tell(dt); const s = Math.sin(p.yaw), c = Math.cos(p.yaw), y = p.pos.y + this.back; this.pat[0].set(p.pos.x + s * 0.1, y, p.pos.z + c * 0.1); this.pat[1].set(p.pos.x - s * 0.2, y - 0.01, p.pos.z - c * 0.2);
    if (this.ask) { this.#choose(dt, input, mv); return input.hit('jump') ? this.#off(p) : true; }
    if (before > 0.6 && input.hit('act')) { if (this.play?.line) { this.#next(); return true; } if (!this.play && t > 2.4) return this.#off(p); } return t > 0.8 && (mv.mag > 0.4 || input.hit('jump')) ? this.#off(p) : true;
  }
  back = 0.3;
  #off(p) { p.yaw = 0.5; p.vel.set(Math.sin(0.5) * 2.4, 3.2, Math.cos(0.5) * 2.4); return false; }
  /** A piece she has not heard to the end is told again next time. */
  released(p) { p.model.purr = 0; this.on = 0; this.rest = 1; if (this.ask) { this.ask = null; this.#shut(); this.game.hud.hush(); } if (this.marked || this.tip > 0) { this.marked = false; this.tip = 0; this.game.hud.hint('It is marked on the map. Press B to see where it is', 6); } if (this.play) { const S = this.play, last = S.line && S.i >= S.list.length && S.age >= S.full; if (S.line) this.#shut(); this.play = null; if (last && S.tale) this.#heard(S.tale); } }

  update(dt) {
    const p = this.cat, G = this.game, d = Math.hypot(p.pos.x - this.at.x, p.pos.z - this.at.z), live = G.state === 'play'; this.talk -= dt; this.tip -= dt; this.rest = Math.max(0, (this.rest || 0) - dt); this.wave = Math.max(0, this.wave - dt); this.g.group.visible = d < 90; this.seat.visible = d < 90;
    if (live && this.stir < 4 && (this.stir += dt) > 3.5 && !this.heard) G.note(MEET);
    if (live && p.host !== this) { this.out += dt; this.trip += dt; if (d > FAR) { this.far = true; this.hailed = false; } } if (d > 60) return;
    // He raises a hand when she comes along the road, and says something if she is on foot
    if (live && !this.hailed && (this.ready || this.finds) && d < 7.5 && p.host !== this) { this.hailed = true; this.wave = 2.6; if (!p.host && !this.level.busy) this.speak(this.finds ? BEACH.call : this.pick('call')); }
    // Landing on the crate is as good as asking
    if (live && !p.host && !this.rest && p.lastLanding?.col === this.box) this.sit(p);
    const mood = this.on ? (this.talk > 0 && this.play && (this.play.i + this.heard) % 2 ? 'tell' : 'pet') : this.wave > 0 ? 'greet' : p.host === this || (this.talk > 0 && d < 9) ? 'tell' : 'rest', near = d < 12, cart = !near && this.level.carts?.near?.(this.at, 14);
    const s = { mood, talk: this.talk > 0 ? 1 : 0, cat: near ? tmp.copy(p.pos).setY(p.pos.y + 0.35) : cart || null, pat: this.on ? this.pat : null }; if (d < 22) this.g.update(dt, s); else if ((this.lag = (this.lag || 0) + dt) > 0.1) { this.g.update(this.lag, s); this.lag = 0; }
  }
}
