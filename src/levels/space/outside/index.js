import * as THREE from 'three';
import { clamp, damp } from '../../../core/util.js';
import { fetchModels } from '../model.js';
import { Crawl, loadNames } from './crawl.js';
import { Panes } from './panes.js';
import { AT, Probe } from './probe.js';
import { Rests } from './rests.js';
import { Vents } from './vents.js';
import FILE from '../data/outside.bin?url';

// Reasons to leave the shuttle: places that are too small for it and its two arms, and just right for a cat in a bubble. Each of them is a toy of its own. What she can do there stands in level.outside, see walk.js.
// Needed for the case, the letters or the portal is none of it.

const V = THREE.Vector3, v = new V();
/** What the list of things to do says about them */
const HOME = (G) => G.noted('mat_home'); // first of all there is the way to Matti, and then there is time for everything else
const LIST = [
  { id: 'vents', name: 'Three frozen outlets', hint: 'Behind the white tanks, where the shuttle doesn\u2019t fit', cap: 15, due: (G) => G.noted('dish') },
  { id: 'crawl', name: 'The flap under the hull', hint: 'In a yellow ring, right above the white tanks', cap: 12, due: HOME },
  { id: 'panes', name: 'Knock, knock', hint: 'On the windows of the bridge, the garden, the galley and a cabin', cap: 12, due: HOME },
  { id: 'probe', name: 'The old probe', hint: 'Far out, a little to the right of the big planet', cap: 12, due: HOME },
  { id: 'rest', name: 'Two places to lie down outside', hint: 'One of them is on top of the ship, in the sun', cap: 4, due: HOME },
];

export class Outside {
  constructor(level) { this.level = level; this.game = level.game; this.lamps = []; this.k = 0; this.x = this.y = 0; }
  async load(renderer, fine) {
    const L = this.level, got = this.game.progress?.got || {}; const names = await loadNames(); this.make = await fetchModels(renderer, fine, FILE); for (const a of LIST) { const g = Math.min(a.cap, got[a.id] || 0); L.activities.push({ ...a, got: g, closed: g >= a.cap }); } if (L.log) L.log.all = null;
    L.scene.add(this.make('floor')); L.scene.add((this.flap = this.make('flap')), this.make('mat')); // the flap in it, see crawl.js
    const crawl = new Crawl(this, names); this.toys = [new Vents(this), crawl, new Rests(this, crawl), (this.panes = new Panes(this)), new Probe(this)]; await this.panes.behind.load(renderer).catch((e) => console.error(e)); return this.toys;
  }
  get walk() { return (this.w ||= this.level.toys.find((t) => t.id === 'walk')); }
  /** She is outside in the bubble, and nothing else has taken over */
  get free() { const w = this.walk; return !!w?.on && !w.busy && !w.home; }
  /** Somebody may call her now: she sits in the shuttle, nothing is held, and nobody else is talking. `secs`: for how long that has been so */
  calm(dt, me, secs) { const L = this.level, w = this.walk; me.quiet = this.game.state === 'play' && w?.has && !w.on && !w.busy && !L.radio.busy && !L.mail?.on && !L.world.dive && !L.flight.held && !L.beam.has ? (me.quiet || 0) + dt : 0; return me.quiet > secs; }
  /** A lamp that shines on her and on what is around her. `on()`: whether it is lit. There is only one light for all of them, the one of the beam, which nobody needs while she is outside: more lights would cost something everywhere */
  lamp(pos, color, power, on) { const o = { pos, color: new THREE.Color(color), power, on }; this.lamps.push(o); return o; }
  /** Something is worth looking at, and she would be right in front of it: `pos` goes to the middle of the picture and she to its edge. The camera stays where it is, only the lens is shifted. To be asked for again in every frame */
  show(pos, most = 0.6) { (this.at ||= new V()).copy(pos); this.most = most; this.asks = true; }
  /** The camera comes as near to her as this, for as long as it is asked for */
  near(d) { this.goes = d; }
  /** She gets up again, see hand.js */
  up() { if (!this.lies) return; this.lies = false; const p = this.game.player; this.walk.float.pose = null; p.happy = 0; p.model.purr = 0; }
  /** Far away from the ship the sun only needs to throw shadows around the shuttle, or here around the probe. Its middle, when `pos` is near it */
  shade(pos) { return pos.distanceToSquared(AT) < 2000 ? AT : null; }
  /** Called right before the big picture is drawn */
  see(renderer, camera) { this.panes?.behind.see(renderer, camera); }
  #lens(dt) {
    const c = this.game.camera; let x = 0, y = 0; if (this.asks) { this.asks = false; v.copy(this.at).applyMatrix4(c.matrixWorldInverse); if (v.z < -0.2) { const h = -v.z * Math.tan((c.fov * Math.PI) / 360), m = this.most; x = clamp(v.x / (h * c.aspect), -m, m); y = clamp(v.y / h, -m, m); } }
    this.x = damp(this.x, x, 2.4, dt); this.y = damp(this.y, y, 2.4, dt); if (Math.abs(this.x) + Math.abs(this.y) > 0.003) Object.assign((c.view ||= { fullWidth: 1, fullHeight: 1, width: 1, height: 1 }), { enabled: true, offsetX: this.x / 2, offsetY: -this.y / 2 }); else if (c.view) c.view = null; else return; c.updateProjectionMatrix();
  }
  update(dt) {
    this.#lens(dt); if (this.lies && !this.walk?.does) this.up(); const w = this.walk, B = w?.on ? w.float : null; if (B && this.goes) { this.back ??= B.back; B.back = damp(B.back, this.goes, 2.2, dt); } else if (B && this.back) { B.back = damp(B.back, this.back, 1.5, dt); if (Math.abs(B.back - this.back) < 0.03) this.back = null; } else if (!B) this.back = null; this.goes = 0; const sun = w?.bubble?.U.uSun; if (sun) sun.value = damp(sun.value, this.inside ? 0 : 1, 3, dt); /* where the sun doesn't get to, it isn't mirrored in the bubble either */ this.inside = false; const l = this.level.beam.light; if (!w?.on) { this.k = 0; this.now = null; return; } const c = w.float.c; let best = null, bd = 9; for (const o of this.lamps) { const d = o.pos.distanceTo(c) - (o === this.now ? 0.4 : 0); if (d < bd && (!o.on || o.on())) { bd = d; best = o; } }
    if (best !== this.now) { this.k = damp(this.k, 0, 14, dt); if (this.k < 0.02 || !this.now) { this.now = best; this.k = 0; if (best) { l.position.copy(best.pos); l.color.copy(best.color); } } } else this.k = damp(this.k, best ? 1 : 0, 6, dt); l.intensity = this.now ? this.now.power * this.k : 0;
  }
}
