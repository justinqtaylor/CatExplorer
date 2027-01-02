import { Vector3 } from 'three';
import { AT, POND, SEA, brineAt, inLand, outAt, siteAt, whole } from '../layout.js';
import { BACK, EASY, FULL, Runner as Any, SINK, STEP, rnd } from '../../corn/run.js';

// How it gets about on Salt Cay: what is said in ../../corn/run.js, and the rules of the island.
// Water carries it, the ponds and the sea alike, waves and all. It goes out over the shallows, but not to where the bottom falls away.

const q = new Vector3();
/** How deep the sea may be under it, counted from the middle water level, and how far from the shore. */
const DEEP = 2.42, OUT = 92, HIGH = { cart: 0.2, mill: 0.2, cannon: 0.45, light: 0.6 };
/** The big animals it goes round, as in foals.js. */
const BULK = { donkey: [0.36, [0.36, -0.06, -0.46]], cow: [0.50, [0.45, -0.1, -0.65]], calf: [0.32, [0.22, -0.26]], foal: [0.24, [0.22, -0.2]] };

export class Runner extends Any {
  constructor(level) { super(level); this.sure = 0.7; this.hug = 0; }
  water(x, z) { return brineAt(x, z) > -1 ? SEA + POND : outAt(x, z) < -25 ? -99 : SEA + this.level.tide.y; }
  /** How high the water stands there right now, with its waves. k: how much of them. */
  top(x, z, k = 1) { const w = this.water(x, z); if (w < 0 || k <= 0 || brineAt(x, z) > -1) return w; const T = this.level.tide; return w + (T.surf(x, z, this.level.heightAt(x, z) - SEA) - T.y) * k; }
  open(x, z) { return brineAt(x, z) <= -1; }
  /** Would it go out on the water there? */
  bears(x, z) { if (brineAt(x, z) > -1) return true; const u = outAt(x, z); return u > -25 && u < OUT && inLand(x, z, 10) && this.level.heightAt(x, z) > SEA - DEEP; }
  past(x, z, d) { return outAt(x, z) > d; }
  flies() { return true; }
  covers() { return false; }
  /** May it set a hoof there? Not out over deep water, not up a wall of rock, not under a roof, and not into the cave. */
  may(a, x, z, swim) {
    const L = this.level, ph = L.physics, H = L.heightAt, y = a.pos.y; if (a.inside) return true; if (!inLand(x, z, 6)) { a.edge = 0.3; return false; }
    const g = ph.ground(x, z, y + STEP).y, deep = this.water(x, z) - g, ground = this.floor(x, z); if (deep > 0.05 && !swim && !this.bears(x, z) && H(x, z) < H(a.pos.x, a.pos.z) + 0.002) { a.brink = 0.4; return false; }
    if (g <= ground + 0.02) { const dx = x - a.pos.x, dz = z - a.pos.z, l = Math.hypot(dx, dz) || 1; if (this.floor(x + (dx / l) * 0.4, z + (dz / l) * 0.4) - ground > 0.5) return false; }
    if (x > 50 + AT.bluff[0] && x < 78 + AT.bluff[0] && z < AT.bluff[1] && whole(x, z) + SEA - ground > 0.7) return false; if (L.town?.indoors?.({ x, y: g, z }) > 0.02) return false;
    const s = siteAt(x, z); if (!s.s || s.d > 0.2) return true; const id = s.s.id; if (id !== 'basin' && id !== 'slip' && g - ground > (HIGH[id] || 1.3) && g > y - 0.05) return false; return id === 'brown' || ph.ceiling(x, z, y + 1.05) > y + 7.5;
  }
  /** Has somebody's roof over it, as #may() sees it. For places from another day: a house may have been built there since. */
  roofed(x, z, y) { const s = siteAt(x, z); return !!s.s && s.d <= 0.2 && s.s.id !== 'brown' && this.level.physics.ceiling(x, z, y + 1.05) <= y + 7.5; }
  /** Good ground to stand on and to come down on: open to the sky, dry, not on top of anything, and never where the cat could not get away. `stay`: also when the tide is in. */
  good(x, z, stay = false) {
    const L = this.level, ph = L.physics, h = L.heightAt(x, z); if (!inLand(x, z, 10)) return false; const out = outAt(x, z), top = this.water(x, z), wet = !stay && top > h; if (stay ? out > -3 || top > h : out > -3 && !this.bears(x, z)) return false; if (wet) return this.bears(x, z) && ph.ground(x, z, top + 60, 0.3).y < top + 0.3 && ph.ceiling(x, z, top + 0.3, 0.3) > top + 12 && !ph.resolve(q.set(x, top, z), 0.62, 1.9, 0.45); if (stay && out > -26 && h - SEA < 1.25) return false;
    const s = siteAt(x, z); if (s.s && s.d < 1.3) return false; if (L.terrain.slopeAt(x, z) > 0.7) return false; if (x > 44 + AT.bluff[0] && x < 84 + AT.bluff[0] && z < 2 + AT.bluff[1] && whole(x, z) + SEA - h > 0.3) return false;
    const g = ph.ground(x, z, h + 60, 0.3); if (g.y - h > 0.45 || ph.ceiling(x, z, h + 0.3, 0.3) < h + 12) return false; return !ph.resolve(q.set(x, h, z), 0.62, 1.9, 0.45);
  }
  /** Is there anything over there that it cannot run through? A quick look: houses, deep water and steep ground. */
  shut(a, x, z) { if (!inLand(x, z, 7)) return true; const h = this.level.heightAt(x, z); if (this.water(x, z) - h > 0.05 && !this.bears(x, z)) return true; const s = siteAt(x, z); return !!s.s && s.d < 0.5 && this.level.physics.ground(x, z, h + 60).y - h > 1.0; }
  /** Goes round the big animals, softly, and off the good things of other people. */
  crowd(a) {
    const F = this.level.town?.folk; if (!F || a.inside) return;
    for (const o of F.donkeys?.list || []) this.push(a, o, ...BULK.donkey); for (const o of F.cattle?.all || []) this.push(a, o, ...(o.calf ? BULK.calf : BULK.cow)); for (const o of F.foals?.list || []) this.push(a, o, ...BULK.foal);
  }
}
export { BACK, EASY, FULL, SINK, rnd };
