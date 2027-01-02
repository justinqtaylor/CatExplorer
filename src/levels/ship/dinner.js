import * as THREE from 'three';
import { damp } from '../../core/util.js';
import { Glow } from '../beach/glow.js';
import { Seat } from './talk.js';
import { place } from './furnish.js';

// Dinner for sixty-two. Three of the cook's jars have floated off, and he cannot leave the pot. She can turn it down, and he asks again whenever she comes back.
// Each jar has a loop of string round its neck, so she carries it in her mouth, one at a time. A jar is always either where it was caught, in her mouth, or on the counter: it cannot get lost, whatever the ship does. All three lie where she can simply walk up to them.

const V = THREE.Vector3, v = new V(), w = new V(), COUNT = ['No jar', 'One jar', 'Two jars', 'Three jars'];
const JARS = [
  { id: 'beans', piece: 'jarbeans', on: [1, 8.28, 1.32], y: 0, name: 'the beans', where: 'Under the long table next to the plants', short: 'under a long table', back: 'The beans, thank you!' },
  { id: 'salt', piece: 'jarsalt', on: [-1, 11.55, 1.9], y: 0, name: 'the salt', where: 'On the floor in front of the cabinet with the games, next to the round window', short: 'in front of the cabinet with the games', back: 'The salt! I can\u2019t cook without that.' },
  { id: 'onion', piece: 'jaronion', on: [0, 11.12, 1.9], y: 0.42, name: 'the onions', where: 'On the empty sofa next to the round window', short: 'on the empty sofa', back: 'The onions, and they\u2019re all still in there!' },
];
export const SAY = {
  hello: ['So there really is a cat on board, and she\u2019s sitting on my stool.', 'I\u2019m Renzo, and I cook for all sixty-two people on board.'],
  again: ['You\u2019re back, good.'],
  tell: ['You\u2019re just in time, because my jars are gone.', 'Somebody left the cupboard open, and when the engines rested, three jars floated away: beans, salt and onions. I can\u2019t leave the pot, and with my back I can\u2019t crawl under tables.'],
  ask: 'You\u2019re just the right size for looking under things. Will you find my jars for me?', yes: ['Good, thank you.', 'There\u2019s a loop of string around each jar. Bring them here to the counter, one at a time.'], no: ['All right, but come back if you change your mind.'],
  none: ['Nothing yet? They have to be somewhere on this ship.', 'One of them went under a table. The other two floated off toward the round window.'], some: (n) => (n === 1 ? 'There\u2019s one jar left to find.' : 'There are two jars left to find.'),
  done: ['Beans, salt and onions, and that\u2019s dinner for sixty-two people.', 'No, for sixty-three. Wait here.', 'This is the only thing on board that smells like fish. It\u2019s seaweed and yeast, and everybody else leaves it on the plate.'], bye: ['I\u2019m glad you like it.'],
  after: ['It\u2019s dinner for sixty-three now, and I\u2019ve changed it on my list.', 'It\u2019s bean soup again tonight.', 'I\u2019d put a smoked ham hock in there if I had one, but we ran out of those a long time ago.', 'Sit there as long as you want, you\u2019re not in my way.', 'If you see the captain, tell her dinner\u2019s at seven-thirty.'],
};
/** The same on the evening after the light. He cooks all the same, for everybody, Matti too */
export const LATE = {
  ...SAY, hello: ['There\u2019s a cat on my stool. Good, stay there.', 'I\u2019m Renzo, and I cook for everybody on board.'], again: ['You\u2019re back, good. Sit down for a moment.'],
  tell: ['People still have to eat.', 'Before all of this happened, three jars floated out of my cupboard: beans, salt and onions. I can\u2019t leave the pot, and with my back I can\u2019t crawl under tables.'], ask: 'Will you find my jars for me?', yes: ['Thank you.', 'There\u2019s a loop of string around each jar. Bring them here to the counter, one at a time. There\u2019s no hurry.'], no: ['All right, then I\u2019ll cook with what I\u2019ve got left. You know where to find me.'],
  none: ['One of them went under a table.', 'Two of them floated off toward the round window.'], done: ['Beans, salt and onions, and that\u2019s dinner for sixty-two people.', 'Matti\u2019s bowl stays warm until he\u2019s back.', 'Wait, this is for you. It\u2019s the only thing on board that smells like fish.'], bye: ['You just sit there and eat. That\u2019s the best thing anybody\u2019s done in here all day.', 'Thank you. If anybody asks, you got the same as everybody else.'],
  after: ['Sit there as long as you want, you\u2019re not in my way.', 'I\u2019ve cooked too much, because I\u2019m used to cooking for sixty-two.', 'I\u2019d put a smoked ham hock in there if I had one, but we ran out of those a long time ago.', 'I filled Matti\u2019s flask right to the top before he left.', 'If you see the captain, tell her I\u2019m keeping a plate warm for her.'],
  back: { beans: 'The beans, thank you.', salt: 'The salt, thank you.', onion: 'And the onions, and not a single one fell out.' },
};

export class Dinner extends Seat {
  constructor(level) {
    const q = place([-2, 8.9, 0.5], 'commons', 0.62), yaw = q.yaw; super(level, 'dinner', level.crew.renzo, new V(q.x, q.y, q.z), yaw, { yaw: yaw + Math.PI + 0.55, pitch: 0.12, dist: 1.9, dip: 0.3, look: null }); const l = place([-2, 9.6, 0.42], 'commons', 1.18); this.view.look = new V(l.x, l.y, l.z); const G = this.game; this.has = null; this.asked = G.noted('din_yes'); this.over = G.noted('din_done');
    this.list = JARS.map((j, i) => { const m = level.picture.piece(j.piece, 'commons'), p = place(j.on, 'commons', j.y + 0.0905), t = place([-2, 9.62, -0.62 - i * 0.16], 'commons', 1.0905); m.matrixAutoUpdate = true; m.rotation.y = p.yaw + i; const o = { ...j, m, i, home: new V(p.x, p.y, p.z), shelf: new V(t.x, t.y, t.z), yaw: t.yaw, back_: j.back, brought: G.noted('din_' + j.id), glow: new Glow(level.scene, undefined, { r: 0.3 }), cord: this.#cord() }; m.add(o.cord); level.scene.add(m); this.#put(o); return o; });
    this.bowl = level.picture.piece('supper', 'commons'); this.bowl.matrixAutoUpdate = true; const b = place([-2, 9.44, 0.5], 'commons', 1.033); this.bowl.position.set(b.x, b.y, b.z); this.bowl.visible = false; level.scene.add(this.bowl); this.mouth = new V(b.x, b.y, b.z);
    const self = this; Object.defineProperty(level.activities.find((a) => a.id === 'dinner'), 'name', { get: () => this.name }); level.log.add({ id: 'ship:dinner', get title() { return self.name; }, get from() { return level.crew.renzo.name; }, act: 'dinner', about: 'When the engines rested, three jars floated out of the galley. The cook can\u2019t leave his pot to look for them.', begun: () => this.asked, done: () => this.over, offer: () => !this.asked && G.noted('din_ask'), take: () => this.#take(), count: () => [this.n, 3], next: () => this.#next(), marks: () => this.#marks() });
  }
  /** What he says depends on the evening */
  get words() { return this.level.crew.grave ? LATE : SAY; }
  /** What the quest is called */
  get name() { return 'Dinner for sixty-two'; }
  get n() { return this.list.filter((o) => o.brought).length; }
  get free() { return this.level.drift.phase === 'way' || this.level.drift.phase === 'warn'; }
  /** A loop of string to carry it by */
  #cord() { const P = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; P.push(new V(Math.cos(a) * 0.046, 0.062 + Math.sin(a) * 0.075, 0)); } return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 24, 0.0032, 6).toNonIndexed(), new THREE.MeshStandardMaterial({ color: 0xa8895a, roughness: 0.95, envMapIntensity: 0.3 })); }
  #put(o) { const m = o.m; if (m.parent !== this.level.scene) this.level.scene.add(m); m.scale.setScalar(1); m.position.copy(o.brought ? o.shelf : o.home); m.rotation.set(0, o.brought ? o.yaw : o.i * 2, 0); }
  #take() { this.asked = true; this.game.note('din_yes'); this.level.log.began('ship:dinner'); }
  #next() { const o = this.list.find((k) => k === this.has); if (o) return `Take ${o.name} to the counter with the four stools`; if (this.n === 3) return `${this.free ? 'Sit down at the counter.' : 'Sit down at the counter as soon as the engines are back on.'} ${this.soul.name} has something for you`; const l = this.list.filter((k) => !k.brought), t = l.map((k) => k.short); return l.length === 1 ? l[0].where : `Still missing: ${t.slice(0, -1).join(', ')} and ${t.at(-1)}`; }
  #marks() { const L = this.level, at = (p, label) => { const k = L.lead(p, label); return { x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.6, label: k.label }; }; if (this.has || this.n === 3 || !this.asked) return [at(this.seat, 'The counter in the galley')]; return this.list.filter((o) => !o.brought).sort((a, b) => a.home.distanceTo(this.cat.pos) - b.home.distanceTo(this.cat.pos)).map((o) => at(o.home, o.where)); }

  heard(text) { if (text.includes('Renzo, and I cook')) this.game.note('met_renzo'); }
  greet() {
    const G = this.game, S = this.words, L = [], ask = () => ({ ask: S.ask, answers: [{ label: 'Look for the jars', then: () => { this.#take(); return S.yes; } }, { label: 'Not now', then: () => S.no }] }); if (!G.noted('met_renzo')) L.push(...S.hello); if (this.over) { this.after = ((this.after ?? -1) + 1) % S.after.length; this.talk([...L, S.after[this.after]]); return; }
    if (!this.asked) { G.note('din_ask'); this.talk([...L, ...(L.length ? [] : S.again), ...S.tell, ask()], () => { this.bye = true; }); return; }
    if (this.n === 3) { this.talk(S.done, () => this.#serve()); return; } this.talk([...L, this.n ? `${COUNT[this.n]} ${this.n > 1 ? 'are' : 'is'} back. ${S.some(3 - this.n)}` : S.none[(this.none = ((this.none ?? -1) + 1) % 2)]], () => { this.bye = true; });
  }
  #serve() { this.bowl.visible = true; this.bowl.scale.setScalar(1); this.eats = { t: 0, n: 0 }; this.game.audio.tick(1); }
  /** Bite by bite, and then it is over for good */
  eat(dt, p) {
    const B = this.eats, n = Math.floor(((B.t += dt) - 0.9) / 0.45); (p.gaze ||= new V()).copy(this.mouth); if (n > B.n && n < 9) { B.n = n; this.game.audio.hiss({ f0: 1500, f1: 800, t: 0.05, g: 0.05 }); } if (n < 9) return;
    this.eats = null; p.gaze = null; p.happy = 4; const late = this.level.crew.grave; if (late) this.game.note('din_late'); this.over = true; this.game.note('din_done'); this.bowl.visible = false; if (!late) this.game.audio.fanfare?.(); this.earn(9, late ? 'Dinner for everybody' : 'Dinner for sixty-three', this.mouth); this.level.log.ended('ship:dinner'); this.talk(this.words.bye, () => { this.bye = true; });
  }
  gone() { this.bowl.visible = false; }

  target(p) {
    if ((p.host && p.host !== this.level.drift.paddler) || this.level.lint?.has || this.level.case.some((q) => q?.has) /* her mouth is full */) return null; const fly = p.host === this.level.drift.paddler, s = this.seat, d = Math.hypot(s.x - p.pos.x, s.z - p.pos.z), up = Math.abs(p.pos.y - s.y) < 1.4;
    if (this.has) { const c = v.copy(s).lerp(this.soul.home.pos, 0.42).setY(s.y + 0.45), n = Math.hypot(c.x - p.pos.x, c.z - p.pos.z); if (up && n < 2.0) return { pos: c.clone(), label: `Give ${this.game.noted('met_renzo') ? 'Renzo' : 'the cook'} ${this.has.name}`, range: 2.0, weight: -3, act: () => this.#give(p) }; return null; }
    if (this.asked && !this.over) for (const o of this.list) if (!o.brought && o.home.distanceTo(w.copy(p.pos).setY(p.pos.y + 0.2)) < (fly ? 1.4 : 1.3)) return { pos: o.m.position, label: `Take ${o.name}`, range: 1.5, weight: -2, act: () => this.#grab(o, p) };
    if (fly || this.rest > 0 || !this.free || !up || d > 1.7) return null; const known = this.game.noted('met_renzo'); return { pos: s, label: this.asked && this.n === 3 && !this.over ? 'Sit down, he has something for you' : known ? 'Talk to Renzo' : 'Hop onto the stool in front of the cook', range: 1.7, weight: this.asked && this.n === 3 && !this.over ? -2 : 0, act: () => this.sit(p) };
  }
  /** In her mouth */
  #hangs(o) { o.m.removeFromParent(); this.cat.model.carry(o.m); o.m.position.set(0, -0.128, 0.112); o.m.rotation.set(0, 0, 0); }
  #grab(o, p) { this.has = o; { const l = this.level.log, f = l.followed; if (f?.id !== 'ship:dinner') { this.was = f?.id; l.follow('ship:dinner'); } } /* nobody calls her while her mouth is full, so this comes first */ p.swat(); this.#hangs(o); this.game.audio.trill(); this.game.hud.hint(`Take ${o.name} to the counter with the four stools`, 4); this.level.log.moved('ship:dinner'); }
  #give() {
    const o = this.has, S = this.soul; this.has = null; this.cat.model.carry(null); o.brought = true; this.game.note('din_' + o.id); this.#put(o); this.level.sound.tap(); this.earn(5, o.name[0].toUpperCase() + o.name.slice(1), o.shelf); S.gaze = 4; S.said ||= 1; const t = S.say(this.words.back?.[o.id] || o.back_); this.level.crew.quiet = t + 5; if (this.n === 3) { this.level.log.follow('ship:dinner'); this.level.later(t + 1.2, () => { if (!this.over) this.game.hud.hint(`All three are back. He has something for you: sit down on the stool in front of him${this.free ? '' : ' as soon as the engines are back on'}`, 7); }); } else { this.level.log.moved('ship:dinner'); if (this.was) { const l = this.level.log; if (l.open(l.get(this.was)) && l.followed?.id === 'ship:dinner') l.follow(this.was); this.was = null; } }
  }
  update(dt) {
    super.update(dt); const D = this.level.drift, t = this.level.time, fl = (this.fl = damp(this.fl || 0, D.phase === 'drift' ? 1 : 0, D.phase === 'drift' ? 0.8 : 4, dt)), on = this.asked && !this.over && Math.abs(this.cat.pos.y - this.seat.y) < 4; for (const o of this.list) { if (o === this.has) { if (this.cat.model.held !== o.m) this.#hangs(o); /* another cat has taken her place, see the menu */ o.glow.at(o.home, false, dt); continue; } if (!o.brought) { o.m.position.copy(o.home).setY(o.home.y + fl * (0.10 + 0.05 * Math.sin(t * 0.6 + o.i * 2))); o.m.rotation.set(Math.sin(t * 0.5 + o.i) * 0.35 * fl, o.i * 2 + t * 0.15 * fl, Math.sin(t * 0.37 + o.i) * 0.3 * fl); } o.glow.at(o.m.position, on && !o.brought, dt); }
  }
  markers() { const L = this.level; if (this.over) return []; if (this.has || !this.asked || this.n === 3) return [L.lead(w.copy(this.seat).setY(this.seat.y + 0.7).clone(), `${this.soul.name}${this.asked ? '' : ' could use some help'}`)]; return this.list.filter((o) => !o.brought).map((o) => L.lead(o.home, o.where)).filter((k) => k.label !== L.beacon?.label); /* not twice, if the log points there already */ }
}
