import * as THREE from 'three';
import { dampAngle } from '../../core/util.js';
import { heard, own } from '../../core/bycat.js';
import { Toy } from '../toy.js';
import { Telling } from '../ship/talk.js';
import { Person, wear } from './wear.js';

// Anita Nap and Flo Tide in front of the Post Office Cafe. They are on tonight, upstairs, and until then they stand on the sidewalk, tell jokes and hand out cards for the show. Both are made up.
// Nobody is spoken to who has not come up to them: she clicks, and she can leave after every line.

const V3 = THREE.Vector3, MID = [141.27, -47.02], WAY = [0.835, -0.55], BASE = import.meta.env.BASE_URL + 'town/', q = new THREE.Quaternion(), e = new THREE.Euler();
const A = 'Anita Nap', F = 'Flo Tide', HZ = { [A]: 138, [F]: 118 };
const HELLO = [
  [A, 'Flo, look at her, with the whiskers and the eyeliner and the full fur, and she got ready in four seconds.'],
  [A, 'I\u2019m Anita Nap, but don\u2019t worry, my show won\u2019t put you to sleep.'],
  [F, 'And I\u2019m Flo Tide. Come to my show twice a day.'],
  [A, 'We\u2019re on tonight at nine, upstairs, so here, take a card. Cats get in free.'],
];
/** One after the other, a bit of the show each time */
const JOKES = [
  [[F, 'You smell of hairspray, Anita.'], [A, 'Two cans. A gull flew into this wig on Tuesday.'], [F, 'Oh no, is it all right?'], [A, 'It\u2019s paying rent.']],
  [[A, 'Flo went to the beach in full makeup.'], [F, 'It was ninety-five degrees. By noon my eyebrows were on my chin.'], [A, 'A little boy asked for her autograph.'], [F, 'He thought I was a pirate.']],
  [[A, 'I got a heel stuck between these bricks in June. In the middle of a dance number.'], [F, 'What did you do?'], [A, 'The rest of it, in a circle.']],
  [[A, 'I found a parking space here once, in July.'], [F, 'In this town, in July? Where?'], [A, 'Boston.']],
  [[F, 'You know a cat sleeps sixteen hours a day?'], [A, 'And somebody brings her dinner?'], [F, 'Twice, and tells her she\u2019s beautiful.'], [A, 'I had one career day at school, and nobody mentioned this.']],
  [[A, 'You were late again last night.'], [F, 'I\u2019m the tide, honey, so I\u2019m fifty minutes later every day.'], [A, 'She is, I\u2019ve got it on a chart.']],
  [[F, 'Do you still get nervous before a show?'], [A, 'Every night, so I picture the whole audience asleep.'], [F, 'Does it help?'], [A, 'No, I get jealous.']],
];
/** Something about this cat, once, before the first joke */
const COATS = {
  cali: [[F, 'Look at that, brown, orange and white.'], [A, 'I sit in a chair for four hours to get three colors, and she was born with them.']],
  tabby: [[F, 'All that volume, and not one hairpin.'], [A, 'I\u2019ve got forty in here, and it still leans.']],
};
const THANKS = [[F, 'That\u2019s all we\u2019ve got for the sidewalk, but the rest is upstairs, with lights.'], [A, 'Thank you for staying. Most people laugh once and go for ice cream.']];
/** What they say to a meow */
const MEOW = [[F, 'Did you hear that? She\u2019s in key.'], [A, 'She can open for us.'], [F, 'Louder, sweetheart, there are people in the back.']];
const POSE = {
  [A]: { L: { at: new V3(0.235, 1.03, 0.03), z: new V3(-0.62, -0.34, 0.7), y: new V3(0.8, 0.1, 0.6), out: 1.5 }, R: { at: new V3(-0.15, 1.17, 0.3), z: new V3(0.35, 0.45, 0.82), y: new V3(-0.75, -0.2, 0.5), out: 0.75 } },
  [F]: { R: { at: new V3(-0.24, 0.99, 0.03), z: new V3(0.62, -0.34, 0.7), y: new V3(-0.8, 0.1, 0.6), out: 1.5 } },
};

/** The card for tonight, as it lies on the screen */
export const CARD = `<img class="pass" alt="" style="width: auto; max-height: 48vh" src="${BASE}flyer.avif">`;

export class Drag extends Toy {
  /** Before the street fills up: everybody else walks around them */
  constructor(level) { super(level, 'drag'); this.tell = new Telling(level); this.faces = Object.fromEntries([[A, 'anita'], [F, 'flo']].map(([k, f]) => [k, `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><clipPath id="face-${f}"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath></defs><image href="${BASE}${f}.avif" width="100" height="120" clip-path="url(#face-${f})"/><ellipse cx="50" cy="60" rx="41" ry="51" fill="none" stroke="#caa95c" stroke-width="2.4"/></svg>`])); this.idle = 6; this.quiet = 0; level.activities.push({ id: 'drag', name: 'The two stars on the sidewalk', hint: 'In front of the Post Office Cafe, on Commercial Street', cap: 20, got: 0 }); level.toys.push(this); this.bodies(); }
  /** The spots: on the bricks beside the window, where the sun gets between the houses */
  bodies() { const ph = this.level.physics; this.spots = [[-0.62, 0.5], [0.62, 0.1]].map(([d, turn]) => { const x = MID[0] + WAY[0] * d, z = MID[1] + WAY[1] * d; return { x, z, y: ph.ground(x, z, 9, 0).y, yaw: Math.atan2(WAY[1], -WAY[0]) + turn }; }); for (const s of this.spots) (s.body = ph.addCylinder({ x: s.x, z: s.z, r: 0.27, top: s.y + 1.75, bottom: s.y, tag: 'nocam' })).soft = true; this.mid = new V3((this.spots[0].x + this.spots[1].x) / 2, this.spots[0].y + 1.1, (this.spots[0].z + this.spots[1].z) / 2); }
  /** The place for the audience, in front of them. It is only there while the ways of the others are worked out */
  room() { const { x, y, z } = this.mid; return [[1.9, 1.75], [-1.3, 1.9]].map(([d, r]) => this.level.physics.addCylinder({ x: x + WAY[1] * d, z: z - WAY[0] * d, r, top: y + 1, bottom: y - 1.1, tag: 'nocam' })); }
  /** And the two themselves */
  join(crowd) {
    const add = (who, fig, w, s) => { const p = crowd.add(new Person(crowd, fig, wear(fig, w), 1)); p.who = who; p.pos.set(s.x, s.y, s.z); p.yaw = p.home = s.yaw; p.play('rest', true); p.arms = POSE[who]; p.reach = { L: p.arms.L ? 1 : 0, R: p.arms.R ? 1 : 0 }; p.body = s.body; return p; };
    this.two = [add(A, 'q1', { top: '#1d2c78', hair: '#8f2a16', hat: '#ffbfd4', glove: '#e9dfe6' }, this.spots[0]), add(F, 'q2', { top: '#1f9a8c', hair: '#c99a52', band: '#f1e6da' }, this.spots[1])]; this.#cards();
  }
  /** A small fan of cards in Anita's hand */
  #cards() {
    const g = new THREE.PlaneGeometry(0.095, 0.143), m = new THREE.MeshStandardMaterial({ roughness: 0.45, side: THREE.DoubleSide }); new THREE.TextureLoader().loadAsync(BASE + 'flyer.avif').then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; m.map = t; m.needsUpdate = true; }, () => {}); const fan = (this.fan = new THREE.Group()); for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(g, m); c.rotation.z = (2 - i) * 0.13; c.position.set((i - 2) * 0.016, 0.075 - Math.abs(i - 2) * 0.003, i * 0.0016); c.castShadow = i === 2; fan.add(c); } fan.userData.noWall = true; this.level.scene.add(fan);
    const p = this.two[0]; p.after = () => { p.on_(13, -0.012, -0.1, 0.02, fan.position); fan.quaternion.setFromEuler(e.set(-0.22, p.yaw + 0.25, 0, 'YXZ')); };
  }
  /** list: [who, what] one after the other. from: the first of them */
  #begin(list, end, from = 0) { let k = from - 1; const S = { voice: 1, who: () => list[k][0], face: () => this.faces[list[k][0]], heard: () => { k++; this.name = list[k][0]; S.voice = this.tell.on.voice = HZ[this.name]; this.line = k; }, end, left: () => { this.rest = 0.6; } }; this.tell.begin(list.slice(from).map((x) => x[1]), S); }
  get #next() { return JOKES.findIndex((_, i) => !this.game.noted('dq_j' + i)); }
  open() {
    const G = this.game; if (!G.noted('dq_card')) { this.#begin(HELLO, () => this.#card(), this.left || 0); this.hello = true; return; } this.hello = false; const c = own(G, 'drag', COATS); if (c) { heard(G, 'drag'); this.#begin(c, () => { this.rest = 0.3; }); return; } const n = this.#next, i = n < 0 ? (this.turn = ((this.turn ?? -1) + 1) % JOKES.length) : n;
    this.#begin(JOKES[i], () => { this.rest = 0.3; if (n < 0) return; G.note('dq_j' + i); this.earn(2, 'A good one', this.mid); if (this.#next < 0) { this.#begin(THANKS, () => { G.audio.gain(5); this.rest = 1; }); } });
  }
  #card() { const G = this.game; this.left = 0; G.note('dq_card'); G.keep('flyer'); this.earn(6, 'A card for the show', this.mid); this.rest = 0.6; G.found({ icon: 'flyer', title: 'Tonight at nine', text: 'A card for the show, upstairs at the Post Office Cafe.', art: CARD, read: 'Tonight at nine, upstairs at the Post Office Cafe: Anita Nap and Flo Tide.' }); }
  far(p) { return Math.hypot(p.pos.x - this.mid.x, p.pos.z - this.mid.z); }
  update(dt) {
    const G = this.game, p = this.cat, T = this.tell, d = this.far(p); this.rest = (this.rest || 0) - dt; this.quiet -= dt; if (T.on) { if (this.hello) this.left = Math.max(0, this.line || 0); if (d > 4.2 || p.host) T.stop(); } T.update(dt);
    if (!T.on && d < 3.2 && !p.host && this.quiet <= 0 && G.state === 'play' && G.input.hit('meow')) { this.quiet = 9; this.m = ((this.m ?? -1) + 1) % MEOW.length; const [who, text] = MEOW[this.m]; this.name = who; this.said = G.audio.murmur(text, HZ[who], true) || 2; G.hud.say(who, text, this.said + 2, { portrait: this.faces[who] }); } this.said = Math.max(0, (this.said || 0) - dt);
    if (d > 60 && !this.two[0].fresh) return; const talks = T.on ? (T.word > 0 ? this.name : null) : this.said > 0 ? this.name : null; this.idle -= dt;
    this.two.forEach((a, i) => { const o = this.two[1 - i], me = talks === a.who; a.talk = me ? 1 : 0; if (this.idle < 0) a.play(['rest', 'look', 'chat', 'wait'][Math.floor(Math.random() * 4)]); const near = d < 4.5 && G.state === 'play'; /* who listens looks at the other one, who talks looks at her */ const at = near && !(talks === o.who && o.fresh) ? (a.eye_ ||= new V3()).copy(p.pos).setY(p.pos.y + 0.2) : o.fresh && (talks || this.idle > 5) ? o.lips((a.eye2 ||= new V3())) : null; a.look = at; const to = near ? Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z) : a.home, off = Math.atan2(Math.sin(to - a.home), Math.cos(to - a.home)); a.yaw = dampAngle(a.yaw, a.home + Math.max(-0.35, Math.min(0.35, off * 0.4)), 1.6, dt); a.tick(dt, 0); }); if (this.idle < 0) this.idle = 6 + Math.random() * 5;
  }
  target(p) {
    if (p.host) return null; if (this.tell.on) return { pos: p.pos, label: null, range: 9, weight: -9, act: () => this.tell.click() }; if (this.rest > 0 || this.far(p) > 2.7) return null;
    const G = this.game, met = G.noted('dq_card'); return { pos: this.mid, label: !met ? 'Meet the two stars' : this.#next < 0 ? 'Hear an old one again' : this.#next ? 'Hear another joke' : 'Hear a joke', range: 2.7, weight: 0, act: () => this.open() };
  }
  markers() { return this.#next < 0 ? [] : [{ pos: this.mid.clone().setY(this.mid.y + 1), label: 'Anita Nap and Flo Tide' }]; }
}
