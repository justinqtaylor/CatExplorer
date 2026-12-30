import * as THREE from 'three';
import { damp } from '../../../core/util.js';
import { fetchModels } from '../model.js';
import { Vents } from './vents.js';
import FILE from '../data/outside.bin?url';

// Reasons to leave the shuttle: places that are too small for it and its two arms, and just right for a cat in a bubble. Each of them is a toy of its own. What she can do there stands in level.outside, see walk.js.
// Needed for the case, the letters or the portal is none of it.

const V = THREE.Vector3;
/** What the list of things to do says about them */
const LIST = [
  { id: 'vents', name: 'Three frozen outlets', hint: 'Behind the white tanks, where the shuttle doesn\u2019t fit', cap: 15 },
];

export class Outside {
  constructor(level) { this.level = level; this.game = level.game; this.lamps = []; this.k = 0; }
  async load(renderer, fine) {
    const L = this.level, got = this.game.progress?.got || {}; this.make = await fetchModels(renderer, fine, FILE); for (const a of LIST) { const g = Math.min(a.cap, got[a.id] || 0); L.activities.push({ ...a, got: g, closed: g >= a.cap }); } if (L.log) L.log.all = null;
    L.scene.add(this.make('floor')); { /* the flap in it, see crawl.js */ const f = (this.flap = this.make('flap')); f.position.set(0, -5.90, 3.05); L.scene.add(f); }
    this.toys = [new Vents(this)]; return this.toys;
  }
  get walk() { return (this.w ||= this.level.toys.find((t) => t.id === 'walk')); }
  /** She is outside in the bubble, and nothing else has taken over */
  get free() { const w = this.walk; return !!w?.on && !w.busy && !w.home; }
  /** Somebody may call her now: she sits in the shuttle, nothing is held, and nobody else is talking. `secs`: for how long that has been so */
  calm(dt, me, secs) { const L = this.level, w = this.walk; me.quiet = this.game.state === 'play' && w?.has && !w.on && !w.busy && !L.radio.busy && !L.world.dive && !L.flight.held && !L.beam.has ? (me.quiet || 0) + dt : 0; return me.quiet > secs; }
  /** A lamp that shines on her and on what is around her. `on()`: whether it is lit. There is only one light for all of them, the one of the beam, which nobody needs while she is outside: more lights would cost something everywhere */
  lamp(pos, color, power, on) { const o = { pos, color: new THREE.Color(color), power, on }; this.lamps.push(o); return o; }
  update(dt) {
    const w = this.walk, l = this.level.beam.light; if (!w?.on) { this.k = 0; this.now = null; return; } const c = w.float.c; let best = null, bd = 9; for (const o of this.lamps) { const d = o.pos.distanceTo(c) - (o === this.now ? 0.4 : 0); if (d < bd && (!o.on || o.on())) { bd = d; best = o; } }
    if (best !== this.now) { this.k = damp(this.k, 0, 14, dt); if (this.k < 0.02 || !this.now) { this.now = best; this.k = 0; if (best) { l.position.copy(best.pos); l.color.copy(best.color); } } } else this.k = damp(this.k, best ? 1 : 0, 6, dt); l.intensity = this.now ? this.now.power * this.k : 0;
  }
}
