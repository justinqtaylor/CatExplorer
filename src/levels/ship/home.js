import * as THREE from 'three';
import { DO } from './crew.js';
import { child, guest } from './guests.js';
import { place } from './furnish.js';
import { DECK } from './plan.js';
import { Scene, wait } from './scene.js';
import { HOME } from './words.js';

// Matti is back. She has found him on his small world (planet/matti.js), and as soon as she is on board again after that, so is he: he flew up with her, or by himself if she went through the portal first.
// He sits at the long table with a bowl of soup, in his orange jacket, with the girl and the captain behind him. She jumps onto the table and hears what they have to say to each other. Afterwards, while nobody looks, he goes back to his little ship on the floor.
// mat_found: she has talked to him down there. mat_wink: he has winked at the girl's window on the way (space/tasks.js). mat_home: he is on board. hom_done: she has been to see him.
// Everybody has other words from then on, and nobody is sad any more (crew.grave).

const V = THREE.Vector3, Y = DECK.commons.y, at = (d, x, y = 0, o = new V()) => { const q = place([1, d, x], 'commons', y); return o.set(q.x, q.y, q.z); }, OUTW = Math.PI / 6, w = new V();
/** At the long table, on the side of the hull: [how far from the middle, how far along] */
const HIM = [9.44, -0.40], STAND = { juno: [10.12, 0.50], captain: [10.12, -0.92] }, SEAT = [8.62, -0.40];
const SAY = {
  air: ['This is the captain. Matti\u2019s back on board, and he\u2019s sitting in the commons.', 'If anybody sees the cat, please send her up. He\u2019s been asking for her.'],
  hello: [['matti', 'There you are! I saved you a place.']],
  wink: [['juno', 'You winked twice, Matti! I was at the window, and I saw both of them.'], ['matti', 'I told you I would.']], none: [['juno', 'You forgot to wink, Matti.'], ['matti', 'I know. I\u2019ll do it next time, twice.']],
  all: [['captain', 'We looked for you the whole time, and I\u2019m sorry it took so long.'], ['matti', 'I could see the ship every time you came over. That helped a lot.'], ['matti', 'I\u2019ve been down to the hold, too. I told Dario that his escape pod did exactly what it\u2019s supposed to do.'], ['captain', 'I\u2019ve told Matti about Emil.'], ['matti', 'I\u2019m going to go and see Emil after this. I\u2019d like to hear it from him.'], ['renzo', 'Do you want some more soup?'], ['matti', 'Yes, please.']],
  king: [['chess', 'It\u2019s your move, by the way.'], ['matti', 'I know. I\u2019ve had a lot of time to think about it.']],
  over: [['chess', 'The cat finished our game, by the way.'], ['matti', 'Then we\u2019ll have to start a new one.']],
  map: [['matti', 'There are still some places on my map that nobody\u2019s seen. If you fly out again, have a look at them for me.']],
  thanks: [['matti', 'Thank you for coming to get me.']],
};

export class Home extends Scene {
  constructor(level) {
    super(level, 'home'); const G = this.game; this.crew = level.crew; this.back = G.noted('mat_found'); this.over = G.noted('hom_done'); this.t0 = 0; this.air = this.back && !this.over ? [...SAY.air] : [];
    level.log.add({ id: 'ship:home', title: 'Matti\u2019s back', from: 'Captain Okoro', main: true, first: true, act: 'home', about: 'He came down on Matti\u2019s World in the escape pod of Tern\u00a01, and now he\u2019s back on board. He\u2019s sitting at the long table in the commons with a bowl of soup.', begun: () => this.back, done: () => this.over, next: () => (this.on ? 'Listen to them' : 'Go up to the commons and jump onto the long table in front of Matti. It\u2019s next to the round window'), marks: () => { const k = this.#spot(); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.4, label: k.label }]; } });
    // She has been down there, and she has not found him yet
    level.log.add({ id: 'ship:clicks', title: 'The clicking radio', from: 'Juno', main: true, get about() { return G.noted('mat_found') ? 'It was Matti. He pressed the button twice every time the ship flew over.' : 'Matti\u2019s radio clicks twice, again and again, and the clicks are coming from Matti\u2019s World. Somebody has to be pressing the button.'; }, begun: () => G.noted('map_on') && !this.back, done: () => this.back, next: () => 'Fly out again with Tern\u00a02, land on Matti\u2019s World and go up to its highest point. The hatch is in the wall of the cargo hold, right beside the small white shuttle', marks: () => level.log.get('ship:map').marks() });
  }
  #spot() { return this.level.lead(at(HIM[0], HIM[1], 1.5), 'Matti, at the long table next to the round window'); }
  markers() { if (!this.up) return []; const k = this.#spot(); return k.label === this.level.beacon?.label ? [] : [k]; }

  /** Before the others are set up, who look at crew.grave */
  first() { if (!this.back) return; const G = this.game; if (!G.noted('mat_home')) G.note('mat_home'); this.crew.grave = false; this.level.farewell.clears(); this.level.picture.panels?.evening(3); this.place = { ...this.crew.matti.home.pos, yaw: this.crew.matti.home.yaw }; }
  /** And after them: what everybody says now, and where he is */
  start() {
    if (!this.back) return; const C = this.crew, G = this.game, over = this.level.farewell.chess.n > 3; for (const k in HOME) { const s = C[k]; if (!s) continue; s.met = true; s.said ||= 1; s.owes = 0; s.late = HOME[k]; s.last = HOME[k].last; } if (over) { C.chess.late = { ...HOME.chess, last: null, more: HOME.chess.over }; C.chess.last = HOME.chess.over[0]; } if (!G.noted('dish')) C.walk2.late = { ...HOME.walk2, more: ['I\u2019ve written to my daughter about it. The letter can go out as soon as the satellite dish is turned around.', HOME.walk2.more[1]] };
    C.matti.leave(false); C.matti.f.S.don.value = 0; if (this.over) this.#works(); else this.#set();
  }
  /** Hana comes on board later than the others */
  hana(s) { if (this.back) { s.late = HOME.hana; s.last = HOME.hana.last; } }

  // ---- the table
  #put(k, [d, x], yaw, role, sit) { const s = this.crew[k], f = s.f; f.sit = sit ?? null; f.back = null; f.rise = f.bow = 0; s.feet(false); s.FL = s.FR = null; s.let('L'); s.let('R'); s.act = null; const q = at(d, x); s.put(q.x, q.z, yaw, 'commons', role); f.play(sit ? 'table' : 'rest', true); s.awe = s.gaze = 0; }
  #set() {
    const C = this.crew, M = C.matti, J = C.juno, K = C.captain; this.up = true; this.was = { x: J.home.pos.x, z: J.home.pos.z, yaw: J.home.yaw, role: J.role };
    this.#put('matti', HIM, OUTW + Math.PI, DO.table1, 0.45); M.f.S.don.value = 1; this.#put('juno', STAND.juno, OUTW + Math.PI, child); J.book.visible = false; const pen = K.f.held.R; this.pen = pen && [pen.at, pen.turn]; this.level.farewell.sits_(false); K.f.drop('R'); this.#put('captain', STAND.captain, OUTW + Math.PI, guest); K.act = 'speaks'; M.last = J.last = null;
  }
  /** Everybody goes back to where they belong, while nobody can see it */
  #home() {
    const C = this.crew, M = C.matti, J = C.juno, K = C.captain; this.up = false; for (const s of [M, J, K]) s.sees = s.heeds = null; M.f.drop('R'); M.bowl?.removeFromParent(); M.bowl = null; this.#works();
    for (const s of [J, K]) { s.act = null; s.feet(false); s.FL = s.FR = null; s.let('L'); s.let('R'); s.f.back = null; s.f.bow = s.f.rise = 0; } const h = this.was; J.f.sit = J.P.sit; J.put(h.x, h.z, h.yaw, 'commons', h.role); J.f.play(J.P.do, true); J.up = 0; J.book.visible = true; if (this.pen) K.f.hold('R', K.pen, ...this.pen); this.level.farewell.sits_(true); J.last = HOME.juno.last; K.last = HOME.captain.last; this.level.farewell.puts();
  }
  /** At his little ship, as on the first day */
  #works() { const M = this.crew.matti, q = this.place; M.feet(false); M.FL = M.FR = null; M.let('L'); M.let('R'); M.f.back = null; M.f.bow = M.f.rise = 0; M.f.sit = 0; M.set = M.has = M.held = M.map = null; M.knee = M.round = M.reach = 0; M.put(q.x, q.z, q.yaw, 'commons'); M.f.play('chair', true); M.f.S.don.value = 0; M.last = this.over ? HOME.matti.last : null; }

  // ---- the cat in front of him
  target(p) {
    const D = this.level.drift; if (!this.up || this.over || p.host || this.rest > 0 || D.phase !== 'way' || this.game.hud.open) return null; const e = at(8.65, -1.5, 0.8), d = Math.min(Math.hypot(e.x - p.pos.x, e.z - p.pos.z), p.pos.distanceTo(at(SEAT[0], SEAT[1], 0.74, w)), p.pos.distanceTo(this.crew.matti.f.pos)); if (d > 2.4 || Math.abs(p.pos.y - Y) > 1.9) return null; /* as high as one can talk to him (chat.js), or small talk would come first */
    return { pos: e, label: 'Jump onto the table to Matti', range: 3, weight: -2.4, act: () => this.#begin(p) };
  }
  #begin(p) { this.begin(p, this.crew.matti, this.#tale(p), { seat: at(8.65, -2.05), by: [at(7.0, -1.7), at(7.0, 2.4), at(10.2, -1.9), at(10.2, 2.4)], watch: [at(7.9, -2.0), at(9.5, -2.2)], past: at(8.65, -2.5), shot: this.#from(at(9.35, -0.45, 1.08), at(7.55, -2.15, 1.66)) }); }
  #from(h, e) { const o = e.clone().sub(h), l = Math.hypot(o.x, o.z); return { at: h, yaw: Math.atan2(o.x, o.z), pitch: Math.atan2(o.y, l), dist: o.length() }; }
  *#tale(p) {
    const G = this.game, C = this.crew, high = p.pos.y - Y > 0.6, to = at(SEAT[0], SEAT[1], 0.74); if (!high) yield* this.walk(p); C.matti.gaze = 9; yield* this.leap(p, high ? to : at(8.65, -1.25, 0.74), { yaw: OUTW }); if (!high) yield* this.leap(p, to, { yaw: OUTW, secs: 0.35, up: 0.1 }); this.toward = OUTW; yield wait(0.5); p.model.purr = 0.8;
    const L = [...SAY.hello, ...(G.noted('mat_wink') ? SAY.wink : SAY.none), ...SAY.all, ...(G.noted('o_king') ? (this.level.farewell.chess.n > 3 ? SAY.over : SAY.king) : []), ...(G.noted('map_name') ? [] : SAY.map), ...SAY.thanks]; yield this.talk(L); this.#done(p); yield wait(1.2); this.idle = true; yield () => false;
  }
  #done(p) { const G = this.game; if (this.over) return; this.over = true; G.note('hom_done'); G.treat(15, 'Matti\u2019s home', p.pos.clone().setY(p.pos.y + 0.5)); this.level.log.ended('ship:home'); G.audio.fanfare?.(); G.particles.hearts(w.copy(this.crew.matti.eyes).setY(this.crew.matti.eyes.y + 0.25), 4); this.t0 = 0; }
  left(p) { p.model.purr = 0; for (const k of ['matti', 'juno', 'captain', 'renzo', 'chess']) this.crew[k].talks = false; }
  hops(p) { p.vel.set(0, 0, 0); }

  /** The captain calls her, wherever she is, unless she has come in right next to them */
  #airs(dt) {
    const L = this.level, G = this.game, C = this.crew; if ((this.gap = (this.gap ?? 2.5) - dt) > 0 || G.state !== 'play' || G.hud.open || this.cat.host || C.list.some((s) => s.word > 0)) return; if (L.farewell.here) { this.air = []; return; }
    if (!this.loud) L.sound.speaker(); this.loud = true; const text = this.air.shift(), t = Math.max(1.6, G.audio.murmur(text, C.captain.P.voice, true)); G.hud.say('The captain, over the loudspeaker', text, t + 2.8, { portrait: C.faces.captain }); this.gap = t + 1.3; C.quiet = Math.max(C.quiet, t + 3);
  }
  update(dt) {
    super.update(dt); if (!this.up) return; const C = this.crew, F = this.level.farewell; if (this.air.length) this.#airs(dt);
    // They look at whoever talks. While nobody does, the girl looks at him, and he at his soup or at the cat
    const talks = this.on && this.soul, e = talks ? this.soul.eyes.clone() : C.matti.eyes.clone(); for (const k of ['juno', 'captain']) { const s = C[k]; s.sees = s === talks ? null : e; s.heeds = talks && s === talks ? C.matti.eyes.clone() : null; }
    if (this.over && !this.on) { this.t0 += dt; if (F.unseen || (!F.here && this.t0 > 3)) this.#home(); }
  }
}
