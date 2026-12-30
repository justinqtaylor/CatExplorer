import { smooth } from '../../core/util.js';
import { Guest } from '../corn/away.js';
import { Runner } from '../corn/run.js';
import { PLACES, coastX, riverX, riverW } from './layout.js';

// The donkeycorn on the farm: over the fields and the dry stone walls, and over the river, which carries it. Not over the cliffs, and not to the puffins or into the stone circle: those are for somebody on small quiet feet.

/** How far from the edge of the cliffs it stays, and the places it goes round. */
const CLIFF = 4, KEEP = [[PLACES.puffins, 16], [PLACES.circle, 8]];

/** The barn has a high door, but it is no place to gallop. Half as long and half as wide as they are. */
const HOUSES = [[PLACES.barn, 7, 5], [PLACES.cottage, 5.4, 2.7]];

class Ground extends Runner {
  constructor(level) { super(level); this.hurdle = 1.5; this.easy = 17; this.full = 38; }
  /** The river and the pond stand as high as the sea. */
  water(x, z) { return x > coastX(z) + 12 && Math.abs(x - riverX(z)) < riverW(z) + 6 ? 0 : -99; }
  within(x, z, pad = 0) { return super.within(x, z, pad) && x > coastX(z) + CLIFF + pad; }
  past(x, z, d) { return super.past(x, z, d) || coastX(z) + CLIFF - x > d; }
  /** The bridge is higher over the water than anything else it walks on. */
  high(x, z) { return Math.abs(z - PLACES.bridgeZ) < 3 && Math.abs(x - riverX(PLACES.bridgeZ)) < 9 ? 3 : 1.5; }
  shuns(x, z) { return Math.max(0, ...KEEP.map(([q, r]) => r - Math.hypot(x - q.x, z - q.z)), ...HOUSES.map(([q, w, d]) => { const s = Math.sin(q.yaw), c = Math.cos(q.yaw), X = x - q.x, Z = z - q.z; return Math.min(w - Math.abs(X * c - Z * s), d - Math.abs(X * s + Z * c)); })); }
  /** In the yard it canters. */
  limit(P) { return 13 + 40 * smooth(26, 44, Math.hypot(P.x, P.z + 5)); }
  beasts() { const L = this.level; return [...L.cows.map((c) => [c, 0.46, [0.4, -0.1, -0.6]]), ...L.flock.list.map((s) => [s, 0.3, [0.15, -0.15]])]; }
}

export default class Corn extends Guest {
  constructor(level) { super(level, new Ground(level), { lum: 1 }); }
  /** The sheep run when it comes, to both sides. */
  berth(a) {
    if (a.v < 5 || a.up) return; const s = Math.sin(a.yaw), c = Math.cos(a.yaw); for (const o of this.level.flock.list) { const dx = o.pos.x - a.pos.x, dz = o.pos.z - a.pos.z, f = dx * s + dz * c, u = dx * c - dz * s; if (f < -1 || f > 4 + a.v * 0.7 || Math.abs(u) > 3) continue; if (o.state !== 'flee' && Math.random() < 0.6) this.game.audio.baa(); o.state = 'flee'; o.t = 1.6; }
  }
}
