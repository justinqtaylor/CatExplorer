import * as THREE from 'three';
import { Toy } from '../../toy.js';

// Where the things are that Mr. Lightbourne wonders about, and what they have in common. The list itself is kept in index.js, the words are in tales.js.

const V = THREE.Vector3;
/** In the order he thinks of them: near and far take turns. [name, x, z, what the mark says, how near is there] */
export const PLACES = [
  ['gun', 572, -96, 'The old gun', 2.4], ['look', 648, 2150.4, 'The iron pot', 2], ['wheel', -2300, 487, 'The windmill', 14], ['hawk', 903, 214, 'The nest', 16], ['cow', -392, 1092, 'A brown cow', 12],
  ['bones', 1000, 2460, 'Whale House Bay', 14], ['bowl', -935, 1473, 'The windward shore', 26], ['canal', 1284, 2654, 'The canal', 14], ['wells', -2942, 262, 'The south wells', 16],
];

/** One of the places. `key` is its name in the list, and all of them pay into the same entry. */
export class Quest extends Toy {
  constructor(level, key) { super(level, 'errand'); this.key = key; const [, x, z] = PLACES.find((q) => q[0] === key); this.at = new V(x, level.heightAt(x, z), z); }
  get done() { return this.game.noted('q2' + this.key); }
  finish(label, pos) { return this.level.quests.finish(this.key, label, pos); }
  /** How far away she is, on the map. */
  get far() { const p = this.cat.pos; return Math.hypot(p.x - this.at.x, p.z - this.at.z); }
  /** Says something once, when she comes within r metres. */
  greet(r, text) { if (!this.greeted && this.game.state === 'play' && !this.done && this.far < r) { this.greeted = true; this.game.hud.hint(text, 6); } }
}
