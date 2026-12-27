import { clamp } from './util.js';

const CELL = 6;

/**
 * Small purpose-built collision world: terrain height plus static boxes, cylinders and mounds.
 * Boxes may be rotated about Y and may have a top that slopes along local Z, so roofs are walkable.
 */
export class Physics {
  constructor(heightAt) {
    this.heightAt = heightAt;
    this.grid = new Map();
    this.colliders = [];
    // Optional: a cave. It answers `ground`, `ceiling`, `resolve` and `solid` for the places it reaches.
    this.under = null;
  }

  /** Box centred at x,z. `top`/`bottom` are world heights, or [atMinusZ, atPlusZ] for slopes. */
  addBox({ x, z, hx, hz, top, bottom, yaw = 0, tag }) {
    const t = Array.isArray(top) ? top : [top, top];
    const b = Array.isArray(bottom) ? bottom : [bottom, bottom];
    const c = { type: 'box', x, z, hx, hz, cos: Math.cos(yaw), sin: Math.sin(yaw), t0: t[0], t1: t[1], b0: b[0], b1: b[1], tag, on: true };
    return this.#insert(c, Math.hypot(hx, hz));
  }
  addCylinder({ x, z, r, top, bottom, tag }) {
    return this.#insert({ type: 'cyl', x, z, r, t0: top, b0: bottom, tag, on: true }, r);
  }
  /** Dome that can be walked over but never blocks sideways. */
  addMound({ x, z, r, h, y, tag }) {
    return this.#insert({ type: 'mound', x, z, r, h, y, tag, on: true }, r);
  }

  #insert(c, radius) {
    c.reach = radius;
    this.colliders.push(c);
    this.#bin(c, (c.cells = this.#cells(c)));
    return c;
  }
  #cells({ x, z, reach }) { const p = reach + 0.7, f = (v) => Math.floor(v / CELL); return [f(x - p), f(x + p), f(z - p), f(z + p)]; }
  #bin(c, [i0, i1, j0, j1], add = true) {
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = i * 4096 + j; if (!this.grid.has(k)) this.grid.set(k, []);
      const l = this.grid.get(k); if (add) l.push(c); else l.splice(l.indexOf(c), 1);
    }
  }
  /** Move a collider, for things that wander about. */
  move(c, x, z) {
    c.x = x; c.z = z; const n = this.#cells(c); if (n.every((v, i) => v === c.cells[i])) return;
    this.#bin(c, c.cells, false); this.#bin(c, (c.cells = n));
  }
  /** Whatever `f` adds is only there for a while: it comes back as a list, and `drop` takes it away again. */
  loose(f) { const n = this.colliders.length; f(); return this.colliders.splice(n); }
  drop(list) { for (const c of list) this.#bin(c, c.cells, false); }
  #near(x, z) { return this.grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || EMPTY; }

  /** Highest surface under x,z that is no higher than `maxY`. */
  ground(x, z, maxY, pad = 0) {
    const low = this.under?.ground(x, z, maxY); let y = low ? low.y : this.heightAt(x, z), col = low ? low.col : null;
    for (const c of this.#near(x, z)) {
      if (!c.on) continue;
      let top;
      const dx = x - c.x, dz = z - c.z;
      if (c.type === 'box') {
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        if (Math.abs(lx) > c.hx + pad || Math.abs(lz) > c.hz + pad) continue;
        top = c.t0 + (c.t1 - c.t0) * clamp((lz / c.hz + 1) / 2);
      } else {
        const d = Math.hypot(dx, dz);
        if (c.type === 'cyl') { if (d > c.r + pad) continue; top = c.t0; }
        else { if (d > c.r) continue; top = moundTop(c, d); }
      }
      if (top <= maxY && top > y) { y = top; col = c; }
    }
    return { y, col };
  }

  /** Lowest underside above `minY`, for bumping heads. */
  ceiling(x, z, minY, pad = 0) {
    let y = this.under ? this.under.ceiling(x, z, minY) : Infinity;
    for (const c of this.#near(x, z)) {
      if (!c.on || c.type === 'mound') continue;
      const dx = x - c.x, dz = z - c.z;
      let bot;
      if (c.type === 'box') {
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        if (Math.abs(lx) > c.hx + pad || Math.abs(lz) > c.hz + pad) continue;
        bot = c.b0 + (c.b1 - c.b0) * clamp((lz / c.hz + 1) / 2);
      } else { if (Math.hypot(dx, dz) > c.r + pad) continue; bot = c.b0; }
      if (bot >= minY && bot < y) y = bot;
    }
    return y;
  }

  /** Push a standing cylinder out of anything it overlaps. Returns true if it touched something. */
  resolve(p, r, height, step) {
    let hit = this.under?.resolve(p, r) || false;
    for (let iter = 0; iter < 2; iter++) {
      for (const c of this.#near(p.x, p.z)) {
        if (!c.on || c.type === 'mound') continue;
        const dx = p.x - c.x, dz = p.z - c.z;
        if (c.type === 'cyl') {
          const d = Math.hypot(dx, dz);
          if (d >= c.r + r || c.t0 <= p.y + step || c.b0 >= p.y + height) continue;
          const k = (c.r + r) / (d || 1e-4);
          p.x = c.x + (d ? dx : 1e-4) * k; p.z = c.z + dz * k; hit = true;
          continue;
        }
        let lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
        const ex = lx - qx, ez = lz - qz, d2 = ex * ex + ez * ez;
        if (d2 >= r * r) continue;
        const t = (qz / c.hz + 1) / 2;
        if (c.t0 + (c.t1 - c.t0) * t <= p.y + step || c.b0 + (c.b1 - c.b0) * t >= p.y + height) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = r / d; lx = qx + ex * k; lz = qz + ez * k; }
        else if (c.hx - Math.abs(lx) < c.hz - Math.abs(lz)) lx = Math.sign(lx || 1) * (c.hx + r);
        else lz = Math.sign(lz || 1) * (c.hz + r);
        p.x = c.x + lx * c.cos + lz * c.sin; p.z = c.z - lx * c.sin + lz * c.cos; hit = true;
      }
    }
    return hit;
  }

  /** Shelter from the weather among rocks: 2 with one overhead, 1 close beside one that is a good deal higher than `y`, 0 in the open. */
  lee(x, y, z, reach = 1.15, high = 0.75) {
    let best = 0; const f = (v) => Math.floor(v / CELL); for (let i = f(x - reach); i <= f(x + reach); i++) for (let j = f(z - reach); j <= f(z + reach); j++) for (const c of this.grid.get(i * 4096 + j) || EMPTY) {
      if (c.tag !== 'rock') continue; const dx = x - c.x, dz = z - c.z, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos, ex = Math.max(0, Math.abs(lx) - c.hx), ez = Math.max(0, Math.abs(lz) - c.hz); if (ex * ex + ez * ez > reach * reach) continue;
      const t = clamp((lz / c.hz + 1) / 2), under = c.b0 + (c.b1 - c.b0) * t - y; if (!ex && !ez && under > 0.3 && under < 6) return 2; if (c.t0 + (c.t1 - c.t0) * t > y + high) best = 1;
    }
    return best;
  }

  /** Is the point inside the trunk of a tree? The camera lets trunks pass in front of it, or the view would jump all the time in a wood. */
  trunk(x, y, z, pad) { for (const c of this.#near(x, z)) if (c.tag === 'trunk' && Math.hypot(x - c.x, z - c.z) < c.r + pad && y < c.t0 && y > c.b0) return true; return false; }

  /** True if the point is inside solid matter. Used to keep the camera out of walls, and with `all` her head out of posts and trunks too. */
  solid(x, y, z, pad = 0.12, all = false) {
    const low = this.under?.solid(x, y, z, pad); if (low ?? y < this.heightAt(x, z) + pad) return true;
    for (const c of this.#near(x, z)) {
      if (!c.on || (!all && (c.tag === 'nocam' || c.tag === 'trunk'))) continue;
      const dx = x - c.x, dz = z - c.z;
      if (c.type === 'box') {
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        if (Math.abs(lx) > c.hx + pad || Math.abs(lz) > c.hz + pad) continue;
        const t = clamp((lz / c.hz + 1) / 2);
        if (y < c.t0 + (c.t1 - c.t0) * t + pad && y > c.b0 + (c.b1 - c.b0) * t - pad) return true;
      } else {
        const d = Math.hypot(dx, dz);
        if (c.type === 'cyl') { if (d < c.r + pad && y < c.t0 + pad && y > c.b0 - pad) return true; }
        else if (d < c.r && y < moundTop(c, d) + pad) return true;
      }
    }
    return false;
  }
}

const EMPTY = [];
export const moundTop = (c, d) => c.y + c.h * Math.pow(Math.max(0, 1 - (d / c.r) ** 2), 0.85);
