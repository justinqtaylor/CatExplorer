import * as THREE from 'three';
import { Toy } from '../../toy.js';
import { PLANET } from '../sky.js';
import { inRoom } from './crawl.js';
import { rest } from './hand.js';
import D from './crawl.json';

// Two places to lie down outside. On top of the ship, right above the bridge, somebody has strapped down a padded mat: the sun shines on it, and she sees the planet, the small world and the sun of home from there. And in the room with the names stands the box that belonged to Olive.
// How she lies down is in hand.js. The third such place, in the old probe, is on no list.

const V = THREE.Vector3, Y = new V(0, 1, 0), RAD = Math.PI / 180, MAT = [8, 1.75, 36.235], turned = (a) => new THREE.Quaternion().setFromAxisAngle(Y, a);
const ROOF = new V(Math.sin(MAT[0] * RAD) * MAT[1], MAT[2], Math.cos(MAT[0] * RAD) * MAT[1]), IN = turned(D.room.turn + Math.PI / 2 + 0.1), BOX = inRoom(-0.62, -D.room.half[1] + 0.125, D.room.half[2] - 0.5).add(new V(0.09, 0, -0.04).applyQuaternion(IN)); // asleep she's not in the middle of herself: her head and her tail are on one side

export class Rests extends Toy {
  constructor(outside, crawl) {
    const L = outside.level, G = outside.game; super(L, 'rest'); this.o = outside; const sky = ROOF.clone().addScaledVector(PLANET, 60); sky.y -= 7;
    this.list = [
      { id: 'o_roof', name: 'The mat on top of the ship', where: () => 'on top of the ship, right above the bridge', pos: ROOF, q: turned(MAT[0] * RAD), view: sky, near: 1.5, off: ROOF.clone().add(new V(0, 2, 0.5)), ask: 'Lie down in the sun', won: 'In the sun', on: () => true, mark: ROOF, say: [['Captain Okoro', 'There\u2019s a noise coming from the ceiling. Tomek, can you hear that?'], ['Tomek', 'That\u2019s not the ship, that\u2019s the cat.'], ['Captain Okoro', 'Is she asleep up there?'], ['Tomek', 'It sounds like it.'], ['Captain Okoro', 'Then let\u2019s be quiet.']] },
      { id: 'o_box', name: 'Olive\u2019s box', where: () => (crawl.done ? 'in the room with the names' : 'somewhere under the hull'), pos: BOX, q: IN, view: inRoom(-0.95, -1.75, 1.35), near: 1.15, off: inRoom(0.2, 0.1, -0.2), beds: { pup: [0, -0.145, 0.6, 1.9], kevin: [0, -0.105, -0.7, 1.5] }, // her friends lie on the floor, at both ends of it
        ask: 'Lie down in the box', won: 'It still fits', on: () => crawl.done, mark: new V(0, -6.3, 3.75), say: [['Captain Okoro', 'She\u2019s in Olive\u2019s box.'], ['Noor', 'Does she fit?'], ['Captain Okoro', 'She does, because it\u2019s just the right size.']] },
    ];
    for (const s of this.list) { s.done = G.noted(s.id); L.outside.push({ pos: s.pos.clone().setY(s.pos.y + 0.34), r: s.id === 'o_box' ? 0.92 : 2.2, on: () => s.on() && this.o.free, label: () => s.ask, act: (walk) => rest(G, walk, { pos: s.pos, q: s.q, view: s.view, near: s.near, off: s.off, beds: s.beds, then: () => this.#slept(s, walk) }) }); }
    L.log.add({ id: 'space:rest', title: 'Places to lie down outside', from: 'Something for a cat', act: 'rest', quiet: true, about: 'There are two good places to lie down outside. One of them is in the sun.', begun: () => !!this.o.walk?.has && L.after, done: () => !this.left.length, count: () => [2 - this.left.length, 2], next: () => (this.left.length ? `There\u2019s one ${this.left[0].where()}` : ''), marks: () => this.left.slice(0, 1).map((s) => ({ x: s.mark.x, y: s.mark.y, z: s.mark.z, near: 3, label: 'Somewhere to lie down' })), list: () => this.list.map((s) => ({ text: s.done ? s.name : `Not tried yet, ${s.where()}`, done: s.done })) });
  }
  get left() { return this.list.filter((s) => !s.done); }
  /** She purrs, and what she lies on carries it into the ship */
  #slept(s, walk) { if (s.done) return; const G = this.game, L = this.level; s.done = true; G.note(s.id); this.earn(2, s.won, walk.float.c); if (!this.left.length) L.log.ended('space:rest'); if (!L.radio.busy) L.radio.say(2.5, ...s.say); }
  markers() { return this.o.walk?.has ? this.left.filter((s) => s.on()).map((s) => ({ pos: s.pos, label: 'Somewhere to lie down' })) : []; }
}
