import { Toy } from './toy.js';

// What only happens because one of the two spells is used in a certain place: somebody or something reacts to it, and then she can do something with it.
// Nobody is told: no mark, no entry in the lists, no hint, and nothing else needs it. Each of them is a toy in a file of its own, and that file is only fetched when the spell is in use near the place.
//   new Spelled(level, 'orb' or 'thread', () => { x, y, z }, how near she has to be in meters, () => import('./file.js'), and if something of it stays: () => is it there already?)
// The file has the toy as its default export. It pays with game.treat(), once, and notes that in the notes of the level.

export class Spelled extends Toy {
  constructor(level, spell, at, near, load, left) { super(level, 'spelled'); this.spell = spell; this.spot = at; this.near = near; this.load = load; this.left = left; this.it = null; }
  update(dt) {
    if (this.it) { this.it.update(dt); return; } if (this.asked || !(this.game[this.spell]?.on || this.left?.())) return; const q = this.spot(), p = this.cat.pos; if (!q || Math.hypot(q.x - p.x, q.z - p.z) > this.near || Math.abs(q.y - p.y) > 5) return;
    this.asked = true; this.load().then((m) => { this.it = new m.default(this.level); }).catch(() => { this.asked = false; });
  }
  target(p) { return this.it ? this.it.target(p) : null; }
}
