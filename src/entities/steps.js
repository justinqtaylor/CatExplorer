import { clamp, wrapAngle } from '../core/util.js';

/**
 * Turning round on the spot. The body turns, the feet stay where they stand until they are twisted too far, and then they step over, one pair after the other.
 * off[i]: how far foot i stands turned away from the body (radians, about the middle of the body). up[i]: how high it is lifted, 0 to 1.
 * pairs: which feet move together. secs: how long one step takes. far: how far a foot lets itself be twisted. most: further than this it slides along
 */
export class Steps {
  constructor(pairs, { secs = 0.34, far = 0.3, most = 0.8 } = {}) { const n = pairs.flat().length; this.pairs = pairs; this.secs = secs; this.far = far; this.most = most; this.w = new Float64Array(n); this.from = new Float64Array(n); this.off = new Float32Array(n); this.up = new Float32Array(n); this.A = 0; this.yaw = null; this.rate = 0; this.now = -1; this.last = 1; this.u = 0; this.still = 0; this.any = false; }
  /** yaw: the body's. on: 1 while all feet stand, 0 while something else moves them */
  update(dt, yaw, on = 1) {
    const d = this.yaw === null ? 0 : wrapAngle(yaw - this.yaw), { w, off, up, pairs } = this; this.yaw = yaw; if (dt <= 0) return; if (Math.abs(d) / dt > 16) { this.reset(yaw); return; } /* put somewhere else */
    this.A += d; const A = this.A; this.rate += (clamp(d / dt, -4, 4) - this.rate) * (1 - Math.exp(-14 * dt)); this.still = Math.abs(this.rate) < 0.12 ? this.still + dt : 0;
    if (on < 0.5) { const k = Math.exp(-9 * dt); this.now = -1; this.any = false; for (let i = 0; i < w.length; i++) { w[i] = A + (w[i] - A) * k; up[i] *= k; off[i] = w[i] - A; if (Math.abs(off[i]) > 0.002 || up[i] > 0.01) this.any = true; } return; }
    if (this.now < 0) { let worst = -1, m = this.still > 0.12 ? 0.045 : this.far * (Math.abs(this.rate) > 0.5 ? 0.6 : 1); pairs.forEach((p, k) => { const a = Math.max(...p.map((i) => Math.abs(w[i] - A))) * (k === this.last ? 0.8 : 1); if (a > m) { m = a; worst = k; } }); if (worst >= 0) { this.now = worst; this.u = 0; for (const i of pairs[worst]) this.from[i] = w[i]; } }
    if (this.now >= 0) { const p = pairs[this.now], secs = this.secs * (Math.abs(this.rate) > 2 ? 0.75 : 1); this.u = Math.min(1, this.u + dt / secs); const u = this.u, e = u * u * (3 - 2 * u), to = A + clamp(this.rate * this.secs * 0.9, -this.most * 0.6, this.most * 0.6); for (const i of p) { w[i] = this.from[i] + (to - this.from[i]) * e; up[i] = Math.sin(u * Math.PI) * clamp(Math.abs(to - this.from[i]) * 3 + 0.25); } if (u >= 1) { for (const i of p) up[i] = 0; this.last = this.now; this.now = -1; } }
    this.any = false; for (let i = 0; i < w.length; i++) { w[i] = A + clamp(w[i] - A, -this.most, this.most); off[i] = w[i] - A; if (Math.abs(off[i]) > 0.002 || up[i] > 0.01) this.any = true; }
  }
  reset(yaw = this.yaw) { this.yaw = yaw; this.A = 0; this.rate = 0; this.now = -1; this.still = 0; this.any = false; this.w.fill(0); this.off.fill(0); this.up.fill(0); }
}
