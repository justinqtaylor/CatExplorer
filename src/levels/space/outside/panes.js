import * as THREE from 'three';
import { clamp, damp } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { Behind, curtain, place } from './behind.js';
import { ends, face, look, paw, STILL } from './hand.js';

// Knocking on windows. The captain asks her to, and everybody knows that she is coming: the captain on the bridge, the gardener behind the tall panes, the cook behind his jars, and a cabin where the curtain is always closed. Each of them does something of their own, once with words, and after that whenever she knocks again.
// Who comes to the glass is in behind.js.

const V = THREE.Vector3, v = new V(), w = new V();
/** at: where she knocks [side, x, y, z]. stand: from where she watches, x and y beside the face, z away from the glass. turn: the view comes a little from the side. close: how near the camera is */
const LIST = [
  { id: 'bridge', at: [0, -0.1, 31.0, 11.93], face: [0, 0.14, 31.50, 11.65], stand: [-0.84, -0.40, 0.58], turn: 0.42, close: 1.9, label: 'The bridge window', won: 'The captain comes to the window', secs: 9 },
  { id: 'garden', at: [0, 0.85, 23.75, 13], face: [0, 0.86, 23.86, 12.9], stand: [-0.88, -0.36, 0.60], turn: 0.42, close: 2.1, label: 'The tall garden window', won: 'She wipes the window for you', secs: 9.5 },
  { id: 'galley', at: [-2, -1.9, 19.96, 13], face: [-2, -1.9, 19.97, 12.9], stand: [-0.66, -0.24, 0.56], turn: 0.36, close: 1.55, label: 'The galley window', won: 'He knocks back', secs: 8 },
  { id: 'cabin', at: [-2, 0, 16.36, 13], face: [-2, 0, 16.38, 12.98], stand: [-0.66, -0.24, 0.56], turn: 0.36, close: 1.55, label: 'The cabin with the curtain', won: 'Somebody was asleep in there', secs: 8 },
];
/** What the captain says stays in line when she knocks on the next window */
const BRIDGE = (text) => Object.assign(['Captain Okoro', text], { stays: true });
const WHERE = BRIDGE('I\u2019m on the bridge, Hana\u2019s behind the tall windows in the garden, and Renzo\u2019s in the galley.'), LAST = BRIDGE('There\u2019s a cabin with a closed curtain under the galley, too. Somebody\u2019s asleep in there, so knock gently.');

export class Panes extends Toy {
  constructor(outside) {
    const L = outside.level; super(L, 'panes'); this.o = outside; const G = this.game; this.behind = new Behind(L); this.list = LIST.map((k, i) => ({ ...k, i, pos: place(...k.at), eyes: place(...k.face), done: G.noted('o_pane' + i), rest: 0 })); this.done = this.n === 4;
    const c = this.list[3]; this.cloth = curtain(-2, 0, 16.36); L.scene.add(this.cloth); c.t = 99;
    for (const k of this.list) L.outside.push({ pos: k.pos, r: k.id === 'bridge' ? 2.1 : 1.7, on: () => this.o.free && k.rest <= 0 && (k.i === 3 || this.behind.made), label: () => 'Knock on the window', act: (walk) => this.#knock(k, walk) });
    L.log.add({ id: 'space:panes', title: 'Knock, knock', from: 'Captain Okoro', act: 'panes', about: 'The crew likes it when you knock on the windows from outside. They\u2019re waiting for you to come to theirs, too.', begun: () => (L.after && G.noted('o_panes_ask')) || this.n > 0, done: () => this.done, count: () => [this.n, 4], next: () => this.#next(), marks: () => this.list.filter((k) => !k.done).map((k) => ({ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: this.o.walk?.on ? 1.6 : 6, label: k.label })) });
  }
  get n() { return this.list.filter((k) => k.done).length; }
  #next() { const left = this.list.filter((k) => !k.done).map((k) => ['the bridge', 'the garden', 'the galley', 'the cabin under the galley'][k.i]), all = left.length > 1 ? left.slice(0, -1).join(', ') + ' and ' + left.at(-1) : left[0]; return (this.o.walk?.on ? 'Knock on the window of ' : 'Stop close to a window, go outside and knock: ') + all; }
  /** What they say, the first time */
  #lines(k) {
    const G = this.game, met = (who, name, other) => (G.noted('met_' + who) || G.noted('o_panes_ask') || this.named ? name : other), late = this.n === 4 ? [1.6, BRIDGE('That was all of us. Thank you for coming by, everybody\u2019s talking about it.')] : this.level.after && !G.noted('o_panes_ask') && !this.asked ? [1.4, ...this.#call(true)] : [];
    if (k.i === 0) { const c = met('captain', 'Captain Okoro', 'The captain'); return [2.4, [c, 'You scared me, because nobody\u2019s ever knocked on this window before.'], [c, 'It\u2019s good to see you out there, but be careful.'], ...late]; }
    if (k.i === 1) { const h = met('hana', 'Hana', 'The garden'); return [4.3, [h, 'Hello, you! Sorry about the glass, it\u2019s always fogged up in here.'], [h, 'Come and see me when you\u2019re back inside. The beans are up.'], ...late]; }
    if (k.i === 2) { const z = met('renzo', 'Renzo', 'The galley'); return [1.5, [z, 'Who\u2019s that? Oh, it\u2019s the cat.'], [z, 'I\u2019d let you in, but this window doesn\u2019t open.'], ...late]; }
    return [2.2, ['The man with the mug', 'There\u2019s a cat at my window!'], ['The man with the mug', 'Good night, cat.'], () => { k.dark = true; }, ...late];
  }
  #call(after) { this.asked = true; const G = this.game; return [BRIDGE(after ? 'Was that you? Everybody\u2019s heard it. Knock on the other windows, too, they\u2019d like that.' : this.o.walk?.on ? 'Juno says you\u2019re at her window. Can you knock on the others, too? I\u2019ll tell everybody you\u2019re coming.' : 'When you\u2019re outside again, you can knock on our windows. I\u2019ll tell everybody you\u2019re coming.'), WHERE, () => { this.named = true; }, LAST, () => { if (this.done) return; const had = this.n > 0; G.note('o_panes_ask'); if (!had) this.level.log.began('space:panes'); }]; }
  #ask(dt) {
    const G = this.game, L = this.level, W = this.o.walk; if (!L.after || this.asked || this.done || this.n || G.noted('o_panes_ask')) return; if (W?.waved) this.tapped = true; /* she has been at Juno's window: that is where she got the idea */ this.wait = this.tapped && !L.radio.busy && !W.does ? (this.wait || 0) + dt : 0;
    if (this.wait > 5 || (G.noted('o_ice') && this.o.calm(dt, this, 22))) L.radio.say(...this.#call(false));
  }
  #knock(k, walk) {
    const G = this.game, A = G.audio, B = this.behind, tok = () => { A.tone({ f: 520, f1: 300, t: 0.07, g: 0.06, wet: 0.25 }); A.tick(0.7); }; if (B.now && B.now.id !== k.id) B.now.quick = true;
    paw(G, walk, k.pos, () => { tok(); for (const s of [0.26, 0.52]) this.level.later(s, () => { if (walk.on) { G.player.swat(); tok(); } }); this.level.later(0.75, () => this.#comes(k, walk)); }, { push: 0.25, long: 1.0 });
  }
  /** Behind the glass something moves. She drifts to the side a little, so that one sees them both */
  #comes(k, walk) {
    const G = this.game, L = this.level, first = !k.done; if (!walk.on) return; k.rest = 3; k.t = 0; k.dark = false; if (k.i < 3) { const b = this.behind; if (b.now && b.now.id !== k.id) { this.queue = k; return; } if (b.now?.id !== k.id) b.open(k.id); else { b.now.t = Math.max(b.now.t > 5 ? 2.4 : b.now.t, 0); } } if (first) { k.done = true; G.note('o_pane' + k.i); this.done = this.n === 4; }
    if (first) { const n = this.n; L.later([3, 3.8, 5, 2.6][k.i], () => { this.earn(3, k.won, k.pos); if (this.done) { G.audio.gain(5); L.log.ended('space:panes'); } else if (n === 1 && !G.noted('o_panes_ask')) L.log.began('space:panes'); else L.log.moved('space:panes'); }); const say = this.#lines(k), T = L.radio, old = this.said; if (old) T.list = T.list.filter((x) => typeof x === 'function' || !old.includes(x)); /* the one at the last window has been left alone by now */ this.said = say.filter((x) => Array.isArray(x) && !x.stays); say[0] = Math.max(0.2, say[0] - Math.max(0, T.t)); T.list.unshift(...say); /* before whatever the captain still has to say */ } else if (k.i === 3) L.later(4.5, () => { k.dark = true; });
    if (k.i === 2) for (const s of [4.2, 4.48, 4.76]) L.later(s, () => { if (walk.on && this.behind.now?.id === 'galley') G.audio.tone({ f: 250, f1: 160, t: 0.09, g: 0.06, wet: 0.15 }); }); // her bubble touches the glass, so she hears it
    const s = k.at[0], stand = place(s, k.face[1] + k.stand[0], k.face[2] + k.stand[1], k.at[3] + k.stand[2] - (k.i ? 0 : 0.565 * k.stand[1])), ahead = place(s, k.face[1] + k.stand[0] - Math.tan(k.turn) * 3, k.face[2] + k.stand[1] + 0.15, k.at[3] - 2.6), B = walk.float, end = {}; let t = 0; walk.does = (dt, p, input) => {
      t += dt; B.v.lerp(v.copy(stand).sub(B.c).multiplyScalar(1.1).clampLength(0, 0.9), 1 - Math.exp(-2.5 * dt)); B.steer(dt, STILL); face(B, k.eyes, dt, 3); look(G, B, ahead, dt, 2); this.o.show(k.eyes, 0.72); this.o.near(k.close); return t < (first ? k.secs : 4.5) && !ends(end, input, t);
    };
  }
  update(dt) {
    this.#ask(dt); const W = this.o.walk, on = !!W?.on, B = this.behind, c = on ? W.float.c : this.level.flight.pos; for (const k of this.list) k.rest -= dt;
    const b = B.now; if (b) { const k = this.list.find((o) => o.id === b.id), d = k.pos.distanceTo(c); if (b.quick || d > 7 || (b.t > 22 && d > 3)) { B.leave(); if (b.quick) b.gone = Math.max(b.gone, 0.4); } b.quick = false; B.update(dt, w.copy(c)); } else if (this.queue) { const k = this.queue; this.queue = null; if (on) this.#comes(k, W); }
    // The cabin: a light goes on, somebody gets up, and goes back to bed
    const k = this.list[3], U = this.cloth.material.uniforms; k.t += dt; const lit = k.t < 90 && !k.dark && k.t < 30 && k.t > 0.9; U.uLit.value = damp(U.uLit.value, lit ? 1 : 0, lit ? 16 : 12, dt); U.uUp.value = damp(U.uUp.value, lit && k.t > 1.5 ? 1.0 : -0.6, 1.8, dt); U.uT.value += dt; this.cloth.visible = on || k.pos.distanceToSquared(c) < 6400;
  }
  markers() { return this.done ? [] : this.list.filter((k) => !k.done).map((k) => ({ pos: k.pos, label: k.label })); }
}
