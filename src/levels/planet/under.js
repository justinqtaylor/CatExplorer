import * as THREE from 'three';
import { Toy } from '../toy.js';
import { ROOMS } from './cave.js';

// What the log and the compass know about the hollow in the mountain. Before she has been inside, they know nothing: it is no activity, it isn't in the list, and F doesn't show it.

const V = THREE.Vector3, NAMES = { first: 'The red chamber', hall: 'The great hall', bells: 'The blue chamber', nook: 'The violet chamber', deep: 'The green pool' };
export const CAVERNS = { id: 'caverns', name: 'The crystal caverns', hint: 'There are chambers under the mountain, with crystals that carry the light down. Go and see them all', cap: 31 };

export class Under extends Toy {
  constructor(level) {
    super(level, 'caverns'); this.t = 0; this.inside = true; this.rooms = Object.entries(ROOMS).map(([id, r]) => ({ ...r, id, c: Math.cos(r.w), s: Math.sin(r.w) }));
    level.log.add({ id: 'planet:caverns', title: CAVERNS.name, from: 'Under the mountain', act: 'caverns', quiet: true, about: 'There are caverns under the mountain. The large crystals reach up to the slope outside, and bring the light down with them.', begun: () => this.found, done: () => this.left.length === 0, count: () => [this.rooms.length - this.left.length, this.rooms.length], next: () => (this.level.cavern.in ? 'Look for the chambers you haven\u2019t seen yet' : 'Go back under the mountain, and look for the other chambers'), marks: () => (this.level.cavern.in ? [] : [this.#mark(28)]) });
  }
  get found() { return this.game.noted('caverns'); }
  get left() { return this.rooms.filter((r) => !this.game.noted('cave_' + r.id)); }
  #mark(near) { const p = this.level.compass.at(this.level.cavern.out, 'caverns', new V()); return { x: p.x, y: p.y, z: p.z, near, label: CAVERNS.name }; }
  markers() { return [{ pos: this.level.compass.at(this.level.cavern.out, 'caverns', new V()), label: this.level.cavern.in ? 'The way out' : CAVERNS.name }]; }
  /** The first time she is properly inside: from now on it has a name. */
  #find() { const L = this.level; L.activities.push({ ...CAVERNS, got: 0 }); L.log.all = null; L.log.began('planet:caverns'); }
  update(dt) {
    const C = this.level.cavern; if (!C.in || (this.t -= dt) > 0) return; this.t = 0.3; if (!this.found) return; if (!this.activity) this.#find();
    const q = C.here; for (const r of this.left) { const X = q.x - r.x, Z = q.z - r.z; if (Math.hypot((X * r.c - Z * r.s) / r.a, (X * r.s + Z * r.c) / r.b) > 0.8) continue; this.game.note('cave_' + r.id); const last = !this.left.length; if (last) this.level.log.ended('planet:caverns'); /* before the last point, or the log forgets which one she was following */ this.earn(1, NAMES[r.id]); }
  }
}
