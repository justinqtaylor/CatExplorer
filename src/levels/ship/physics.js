import { Physics } from '../../core/physics.js';
import { clamp } from '../../core/util.js';

/** What the view rises over instead of coming close (index.js, #rise). The camera may pass closer to it than to a wall */
const LOW = ['desk', 'crate', 'pallet', 'chest', 'bench', 'plot', 'files', 'island', 'counter'];
const CELL = 3, PAD = 0.85, NONE = [], f = (v) => Math.floor(v / CELL), key = (i, j, k) => ((i + 64) * 128 + j + 64) * 64 + k + 8;

/**
 * The collision world of a ship: the same boxes and cylinders as everywhere, but seven decks of them lie on top of each other, so they are sorted by height as well.
 * All boxes have level tops here. New is touch(): what a ball touches on any side, for everything that floats.
 * What moves by itself (`moves: true`), such as the lift, is looked at every time.
 */
export class ShipPhysics extends Physics {
  constructor(heightAt) { super(heightAt); this.bins = new Map(); this.loners = []; this.roof = 1e9; this.sag = 0; }
  #cells(c) { const p = c.reach + PAD; return [f(c.x - p), f(c.x + p), f(c.b0 - PAD), f(c.t0 + PAD), f(c.z - p), f(c.z + p)]; }
  #bin(c, add = true) { const [i0, i1, k0, k1, j0, j1] = add ? (c.room = this.#cells(c)) : c.room; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = Math.max(-3, k0); k <= Math.min(16, k1); k++) { if (c.type === 'box' && add && !this.#meets(c, i, j)) continue; const q = key(i, j, k); let l = this.bins.get(q); if (!l) this.bins.set(q, (l = [])); if (add) l.push(c); else { const n = l.indexOf(c); if (n >= 0) l.splice(n, 1); } } }
  /** Does a box reach into this column of cells at all? Long ones at an angle would be in far too many */
  #meets(c, i, j) { const x = (i + 0.5) * CELL - c.x, z = (j + 0.5) * CELL - c.z, h = CELL / 2 + PAD, w = h * (Math.abs(c.cos) + Math.abs(c.sin)); return Math.abs(x * c.cos - z * c.sin) < c.hx + w && Math.abs(x * c.sin + z * c.cos) < c.hz + w; }
  #take(c, o) { c.low = c.type === 'box' && LOW.includes(c.tag); if (o.moves) this.loners.push(c); else this.#bin(c); return c; }
  addBox(o) { return this.#take(super.addBox(o), o); }
  addCylinder(o) { return this.#take(super.addCylinder(o), o); }
  move(c, x, z) { super.move(c, x, z); if (!this.loners.includes(c)) { this.#bin(c, false); this.#bin(c); } }
  drop(list) { super.drop(list); for (const c of list) { const n = this.loners.indexOf(c); if (n >= 0) this.loners.splice(n, 1); else this.#bin(c, false); } }
  #at(x, y, z) { return this.bins.get(key(f(x), f(z), f(y))) || NONE; }

  static over(c, x, z, pad) { const dx = x - c.x, dz = z - c.z; return c.type === 'box' ? Math.abs(dx * c.cos - dz * c.sin) <= c.hx + pad && Math.abs(dx * c.sin + dz * c.cos) <= c.hz + pad : dx * dx + dz * dz <= (c.r + pad) ** 2; }
  /** From far above (somebody turns up here) only the room she is meant to be in counts, not the decks over it */
  ground(x, z, maxY, pad = 0) {
    if (maxY > 1e3) maxY = this.roof; let y = this.heightAt(x, z), col = null; const see = (l) => { for (const c of l) if (c.on && c.t0 <= maxY && c.t0 > y && ShipPhysics.over(c, x, z, pad)) { y = c.t0; col = c; } }; see(this.loners); const base = y;
    for (let k = f(maxY); k >= -1; k--) { see(this.bins.get(key(f(x), f(z), k)) || NONE); if (y > base || y > k * CELL) break; } return { y, col };
  }
  /** Without a pad this is what the camera asks for. `sag`: how much lower it should stay than that, under a table (see drift.js, sink) */
  ceiling(x, z, minY, pad = 0) {
    let y = Infinity; const see = (l) => { for (const c of l) if (c.on && c.b0 >= minY && c.b0 < y && ShipPhysics.over(c, x, z, pad)) y = c.b0; }; see(this.loners); for (let k = f(minY); k < 14; k++) { see(this.bins.get(key(f(x), f(z), k)) || NONE); if (y < (k + 1) * CELL) break; } return pad ? y : y - this.sag;
  }
  resolve(p, r, height, step) {
    let hit = false; for (let n = 0; n < 2; n++) for (const l of [this.#at(p.x, p.y + 0.25, p.z), this.loners]) for (const c of l) {
      if (!c.on || c.t0 <= p.y + step || c.b0 >= p.y + height) continue; const dx = p.x - c.x, dz = p.z - c.z;
      if (c.type === 'cyl') { const d = Math.hypot(dx, dz); if (d >= c.r + r) continue; const k = (c.r + r) / (d || 1e-4); p.x = c.x + (d ? dx : 1e-4) * k; p.z = c.z + dz * k; hit = true; continue; }
      let lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos; const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz), ex = lx - qx, ez = lz - qz, d2 = ex * ex + ez * ez; if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const k = r / Math.sqrt(d2); lx = qx + ex * k; lz = qz + ez * k; } else if (c.hx - Math.abs(lx) < c.hz - Math.abs(lz)) lx = Math.sign(lx || 1) * (c.hx + r); else lz = Math.sign(lz || 1) * (c.hz + r); p.x = c.x + lx * c.cos + lz * c.sin; p.z = c.z - lx * c.sin + lz * c.cos; hit = true;
    } return hit;
  }
  solid(x, y, z, pad = 0.12, all = false) { if (y < this.heightAt(x, z) + pad) return true; for (const l of [this.#at(x, y, z), this.loners]) for (const c of l) { const w = c.tag === 'cupboard' ? Math.min(pad, 0.03) : c.low && !all ? Math.min(pad, 0.06) : pad; /* she stands close under them, and the camera has to get out from there */ if (c.on && y < c.t0 + w && y > c.b0 - w && (all || (c.tag !== 'nocam' && c.tag !== 'trunk')) && ShipPhysics.over(c, x, z, w)) return true; } return false; }

  /** Everything nearer to a point than `reach`: f(nx, ny, nz, distance, collider), with the way out of it. Inside something the distance is negative */
  touch(x, y, z, reach, see) {
    for (const l of [this.#at(x, y, z), this.loners]) for (const c of l) {
      if (!c.on || y > c.t0 + reach || y < c.b0 - reach) continue; const dx = x - c.x, dz = z - c.z; let lx, lz, qx, qz, hx, hz; if (c.type === 'cyl') { lx = Math.hypot(dx, dz); lz = 0; hx = c.r; hz = 1; } else { lx = dx * c.cos - dz * c.sin; lz = dx * c.sin + dz * c.cos; hx = c.hx; hz = c.hz; }
      qx = clamp(lx, -hx, hx); qz = clamp(lz, -hz, hz); const qy = clamp(y, c.b0, c.t0), ex = lx - qx, ey = y - qy, ez = lz - qz, d = Math.hypot(ex, ey, ez); if (d >= reach) continue; let nx, ny, nz, dist = d;
      if (d > 1e-5) { nx = ex / d; ny = ey / d; nz = ez / d; } else { const a = hx - Math.abs(lx), b = c.type === 'cyl' ? 1e9 : hz - Math.abs(lz), t = c.t0 - y, u = y - c.b0, m = Math.min(a, b, t, u); nx = m === a ? Math.sign(lx || 1) : 0; nz = m === b && m !== a ? Math.sign(lz || 1) : 0; ny = nx || nz ? 0 : m === t ? 1 : -1; dist = -m; }
      if (c.type === 'cyl') { const h = Math.hypot(dx, dz) || 1; see((dx / h) * nx, ny, (dz / h) * nx, dist, c); } else see(nx * c.cos + nz * c.sin, ny, nz * c.cos - nx * c.sin, dist, c);
    }
  }
}
