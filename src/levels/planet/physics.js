import * as THREE from 'three';
import { heightTo, R } from './ball.js';

const b = new THREE.Vector3(), l = new THREE.Vector3(), poly = new Float64Array(24), next = new Float64Array(24);

/**
 * What stops a walker on a round world. It answers the same questions as core/physics.js, in the walker's own x, y and z (see Frame in ball.js), so she does not notice.
 * `floor`: how high the ground is for this one, if it is not the ground itself that carries it (see salt.js).
 * Everything that stands around is what is drawn: she walks on the triangles themselves and bumps into them (see things.js), so any shape can be climbed and nothing needs boxes of its own.
 */
export class RoundPhysics {
  constructor(frame, things, floor = heightTo) { this.f = frame; this.things = things; this.floor = floor; this.colliders = []; this.heightAt = this.heightAt.bind(this); }
  /** The ground straight down from x, z. A little way off the ball curves away, so where that line meets it depends on the height itself: two or three looks are enough. */
  heightAt(x, z) {
    if (this.cave?.near) { const y = this.cave.height(this.f, x, z); if (y !== undefined) return y; } const f = this.f, floor = this.floor, m = f.m, X = x - f.x, Z = z - f.z, s = Math.min(X * X + Z * Z, R * R * 0.9); let y = (this.y || 0) - s / (2 * R); if (s < 1e-8) return (this.y = floor(m[3], m[4], m[5]));
    for (let i = 0; i < 5; i++) { const Y = y + R, r = R + floor(m[0] * X + m[3] * Y + m[6] * Z, m[1] * X + m[4] * Y + m[7] * Z, m[2] * X + m[5] * Y + m[8] * Z), n = Math.sqrt(r * r - s) - R, d = n - y; y = n; if (d < 1e-3 && d > -1e-3) break; } if (s < 4) this.y = y; return y;
  }
  normalAt(x, z, out = new THREE.Vector3()) { const e = 0.5, H = this.heightAt; return out.set(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize(); }

  ground(x, z, maxY, pad = 0) {
    const low = this.cave?.near ? this.cave.ground(this.f, x, z, maxY) : null; let y = low ?? this.heightAt(x, z), col = null; const from = Math.min(maxY, y + 60), l0 = this.things.near(this.f.ball(x, y, z, b)); if (l0) for (const t of l0) {
      const drop = (X, Z) => { t.in(this.f.ball(X, from, Z, b), l); const d = t.w.ray(l.x, l.y, l.z, t.down.x, t.down.y, t.down.z, (from - y) / t.s + 0.01); if (d * t.s < from - y && !t.w.back) { y = from - d * t.s; col = t; return true; } return false; };
      t.aim(this.f, 0, -1, 0); if (!drop(x, z) && pad) { drop(x + pad, z); drop(x - pad, z); drop(x, z + pad); drop(x, z - pad); }
    } return { y, col };
  }
  ceiling(x, z, minY) { let y = this.cave?.near ? this.cave.ceiling(this.f, x, z, minY) : Infinity; const L = this.things.near(this.f.ball(x, minY, z, b)); if (L) for (const t of L) { t.in(this.f.ball(x, minY, z, b), l); t.aim(this.f, 0, 1, 0); const d = t.w.ray(l.x, l.y, l.z, t.down.x, t.down.y, t.down.z, 9 / t.s); if (d < 9 / t.s && !t.w.back) y = Math.min(y, minY + d * t.s); } return y; }

  /** Pushes a standing cylinder out of every triangle that reaches into it, level with the ground. */
  resolve(p, r, height, step) {
    let hit = false; if (this.cave) hit = this.cave.near && this.cave.resolve(this.f, p, r, height, step); else for (const s of this.things.shut) hit = this.#keep(s, p) || hit; const L = this.things.near(this.f.ball(p.x, p.y, p.z, b)); if (!L) return hit;
    for (let n = 0; n < 3; n++) { let any = false; for (const t of L) { t.in(this.f.ball(p.x, p.y, p.z, b), l); const x = l.x, z = l.z; if (!shove(t.w, l, r / t.s, l.y + step / t.s, l.y + height / t.s)) continue; if (Math.abs(l.x - x) + Math.abs(l.z - z) < 1e-6) continue; any = hit = true; t.out(l, b); this.f.here(b, b); p.x = b.x; p.z = b.z; } if (!any) break; } return hit;
  }
  /**
   * Only the ground: the camera and her nose keep out of everything else by looking at the triangles (`Things` stands in for core/walls.js).
   * The camera also asks from where she will be in a moment, at the height she has now. Uphill that is close to the ground, and it would dart forward for nothing: so in front of her it may be close.
   */
  solid(x, y, z, pad = 0.12) { const C = this.rig, F = C?.focus; if (F && pad > 0.05 && (x - F.x) * Math.sin(C.yaw) + (z - F.z) * Math.cos(C.yaw) < 0.3) pad = 0.05; this.f.ball(x, y, z, b); return b.length() < R + this.floor(b.x, b.y, b.z) + pad && !(this.cave?.near && !this.cave.solid(this.f, x, y, z, pad)); }
  /** Whoever knows nothing of the hollow in the mountain (cavern.js) stays out of the way in. */
  #keep(s, p) { this.f.here(s.p, b); const x = p.x - b.x, z = p.z - b.z, d = Math.hypot(x, z); if (d > s.r || Math.abs(p.y - b.y) > 9 || d < 0.01) return false; p.x = b.x + (x / d) * s.r; p.z = b.z + (z / d) * s.r; return true; }
  trunk() { return false; }
  lee() { return 0; }
}

/** One thing against one cylinder that stands at p, from the height `lo` up to `hi`. Moves p sideways and says whether it had to. */
function shove(w, p, r, lo, hi) {
  let hit = false; const { T, I, from, first, lo: L, hi: U, x0, z0, w: NX, d: NZ } = w, a = Math.max(0, Math.floor(p.x - r - x0)), A = Math.min(NX - 1, Math.floor(p.x + r - x0)), c = Math.max(0, Math.floor(p.z - r - z0)), C = Math.min(NZ - 1, Math.floor(p.z + r - z0));
  for (let i = a; i <= A; i++) for (let j = c; j <= C; j++) { const k = i * NZ + j; for (let y = Math.max(L[k], Math.floor(lo)), e = Math.min(U[k], Math.floor(hi)); y <= e; y++) { const q = from[k] + y - L[k]; for (let n = first[q]; n < first[q + 1]; n++) if (touch(T, I[n] * 9, p, r, lo, hi)) hit = true; } } return hit;
}
/** Cuts a triangle down to what is between the two heights, and looks from above how near that comes. */
function touch(T, t, p, r, lo, hi) {
  if (Math.min(T[t], T[t + 3], T[t + 6]) > p.x + r || Math.max(T[t], T[t + 3], T[t + 6]) < p.x - r || Math.min(T[t + 2], T[t + 5], T[t + 8]) > p.z + r || Math.max(T[t + 2], T[t + 5], T[t + 8]) < p.z - r) return false;
  let a = poly, o = next, n = 3; for (let i = 0; i < 9; i++) a[i] = T[t + i]; for (const [h, s] of [[lo, 1], [hi, -1]]) { let k = 0; for (let i = 0; i < n; i++) { const u = i * 3, v = ((i + 1) % n) * 3, du = (a[u + 1] - h) * s, dv = (a[v + 1] - h) * s; if (du >= 0) { o[k++] = a[u]; o[k++] = a[u + 1]; o[k++] = a[u + 2]; } if (du * dv < 0) { const m = du / (du - dv); o[k++] = a[u] + (a[v] - a[u]) * m; o[k++] = h; o[k++] = a[u + 2] + (a[v + 2] - a[u + 2]) * m; } } n = k / 3; if (n < 2) return false; const q = a; a = o; o = q; }
  let best = r * r, bx = 0, bz = 0, left = 0, right = 0; for (let i = 0; i < n; i++) { const u = i * 3, v = ((i + 1) % n) * 3, ex = a[v] - a[u], ez = a[v + 2] - a[u + 2], px = p.x - a[u], pz = p.z - a[u + 2], l2 = ex * ex + ez * ez, m = l2 > 1e-12 ? Math.max(0, Math.min(1, (px * ex + pz * ez) / l2)) : 0, dx = px - ex * m, dz = pz - ez * m, d = dx * dx + dz * dz, c = ex * pz - ez * px; if (c > 1e-9) left++; else if (c < -1e-9) right++; if (d < best) { best = d; bx = dx; bz = dz; } }
  const over = n > 2 && (!left || !right) && left + right > 1; if (!over && best >= r * r - 1e-12) return false; const d = Math.sqrt(best); if (!over && d > 1e-5) { const k = (r - d) / d; p.x += bx * k; p.z += bz * k; return true; }
  // She stands right in it: out on the side it faces
  const ax = T[t + 3] - T[t], ay = T[t + 4] - T[t + 1], az = T[t + 5] - T[t + 2], cx = T[t + 6] - T[t], cy = T[t + 7] - T[t + 1], cz = T[t + 8] - T[t + 2], nx = ay * cz - az * cy, nz = ax * cy - ay * cx, m = Math.hypot(nx, nz); if (m < 1e-9) return false; const k = (over ? Math.min(d, r) : 0) + r; p.x += (nx / m) * Math.min(k, r); p.z += (nz / m) * Math.min(k, r); return true;
}
