import { clamp, damp } from '../core/util.js';

// Keeps animals on the ground the player sees. In the snow that is not quite the ground a cat walks on: her paws sink in, up to twenty centimetres, and a small animal would be gone. On rocks, walls and hay the boxes she walks on are plainer than what is drawn, see core/tops.js.

/** Height of what can be seen under x, z and is no higher than `maxY`: the snow, or whatever is standing on it. `sink` is how far a paw goes into the snow, `gap` how much lower what is drawn may lie than what one walks on: a good deal lower is a gap between two stones or the rim of something, and there a paw stays up. */
export function footing(level, x, z, maxY, sink = 0.012, gap = 0.12) {
  const ph = level.physics; let g = ph.ground(x, z, maxY), c = g.col, y = g.y; if (!c || c.type === 'mound') { const h = ph.ground(x, z, maxY + 0.25); if (h.col?.type === 'mound') { c = h.col; y = h.y; } } // hay is steep at the foot, and yet nothing to jump onto
  if (!c && level.surfaceAt && Math.abs(y - level.heightAt(x, z)) < 1e-3) { const top = level.surfaceAt(x, z); y = top - Math.min(sink, Math.max(0, top - y) / 2); } // where it is thin, or swept away, a paw hardly sinks in
  const hay = c?.type === 'mound'; return level.tops?.at(x, z, y, hay || c?.tag === 'rock' || c?.rough ? 0.3 : 0.17, !c ? 0.01 : hay ? 0.3 : gap) ?? y;
}

const spot = { x: 0, y: 0, z: 0 }, RING = Array.from({ length: 6 }, (_, i) => [Math.sin((i * Math.PI) / 3), Math.cos((i * Math.PI) / 3)]), hs = new Float32Array(6), deep = [0, 0, 0, 0];

/**
 * How a four-legged animal stands: the height of its body, how it leans on the slope, and how far each paw reaches up or down from there.
 * front, hind and wide say where the paws are, in metres from its middle. A body follows a step gently, but there is no lag on a slope, and no paw ever goes into the ground: where a leg cannot be drawn up any further the whole body comes up.
 * hang: how many paws are over an edge, and the way back from there. rough() says how good a place is to stop at, and room() keeps nose and tail out of the walls.
 */
export class Stance {
  constructor(level, front, hind, wide, { sink = 0.012, up = 0.2, reach = 0.09 } = {}) { this.level = level; this.at = [[wide, front], [-wide, front], [wide, -hind], [-wide, -hind]]; this.front = front; this.hind = hind; this.wide = wide; this.sink = sink; this.up = up; this.reach = reach; this.g = [0, 0, 0, 0]; this.soles = [0, 0, 0, 0]; this.y = null; this.ease = this.lift = 0; this.pitch = this.roll = 0; this.hang = { n: 0, x: 0, z: 0 }; this.small = front + hind < 0.35; }
  /** Forget where it was: it has just turned up somewhere else. */
  reset() { this.y = null; this.ease = this.lift = 0; }
  /** x, y, z: where it has got to. upright: 0 to 1, how much of a sideways slope the legs make up for, so that the body stays upright. lying: it rests on its belly. moved: how far it has come since the last time. ahead: how far it looks ahead for a step, so that the paws are up before they are in it. feet: how far in front of its usual place each paw is at this moment, in metres; a Beast in wild.js says so itself. */
  update(dt, x, y, z, yaw, { upright = 0.5, lying = false, moved = 0, ahead = 0, feet = null } = {}) {
    const { level: L, at, g, hind, front, reach } = this, s = Math.sin(yaw), c = Math.cos(yaw), k = Math.cos(this.pitch), top = y + this.up; let i = 0; for (const [a, b] of at) { const X = x + c * a + s * b * k, Z = z - s * a + c * b * k; let h = footing(L, X, Z, top, this.sink); if (ahead > 0.01) { const n = footing(L, X + s * ahead, Z + c * ahead, top, this.sink); if (n - h > ahead * 1.2 + 0.01) h = n; } g[i++] = Math.max(h, y - 0.45); }
    // One foot over an edge does not pull the body down with it, and neither does its middle: a cat stands on an edge with half of her paws beside it, and it goes where she went. With all four beside something low it steps down
    let mid = Math.max(footing(L, x, z, top, this.sink), y - 0.45); if (mid < y - 0.15) { const e = Math.min(L.physics.ground(x, z, top, 0.14).y, y); if (e > mid && (e - mid > 0.3 || Math.max(...g) > e - 0.1)) mid = e; } const low = mid - 0.16, H = this.hang; H.n = H.x = H.z = 0;
    for (i = 0; i < 4; i++) { const [a, b] = at[i], e = Math.hypot(a, b) * 1.25 + 0.02; if (this.small && g[i] < mid - e) { g[i] = mid; H.n++; H.x -= c * a + s * b; H.z -= -s * a + c * b; } else if (g[i] < low) g[i] = low; } // for a small animal a drop as steep as that is an edge and no slope: its body stays level
    const f = (g[0] + g[1]) / 2, b = (g[2] + g[3]) / 2, l = (g[0] + g[2]) / 2, r = (g[1] + g[3]) / 2, first = this.y === null, pitch = clamp(-Math.atan2(f - b, front + hind), -0.85, 0.85), roll = clamp(Math.atan2(l - r, this.wide * 2), -0.6, 0.6) * (lying ? 1 : 1 - upright);
    this.pitch = first ? pitch : damp(this.pitch, pitch, 16, dt); this.roll = first ? roll : damp(this.roll, roll, 10, dt); const sp = Math.sin(this.pitch), sr = Math.sin(this.roll) * k; let to = b + (f - b) * (hind / (front + hind)); if (lying) { let m = mid - to; for (i = 0; i < 4; i++) m = Math.max(m, g[i] - to - at[i][0] * sr + at[i][1] * sp); to += Math.min(m, 0.08); }
    // A step is taken up over a few frames. For a small animal every pebble is one: only what the slope makes up for goes straight through
    if (!first) { const d = to - this.want, on = (x - this.px) * s + (z - this.pz) * c, e = this.small ? d + Math.tan(this.pitch) * on : d; if (Math.abs(d) > 0.5) this.ease = 0; else if (Math.abs(e) > (this.small ? 0.004 : 0.035 + moved * 1.1)) this.ease = clamp(this.ease - e, -0.3, 0.3); this.ease *= Math.exp(-16 * dt); } this.px = x; this.pz = z; this.want = to; this.y = to + this.ease;
    if (feet) for (i = 0; i < 4; i++) { const d = feet[i]; if (Math.abs(d) < 0.008) { deep[i] = at[i][1] * sp; continue; } const a = at[i][0], b = at[i][1] + d; g[i] = Math.max(footing(L, x + c * a + s * b * k, z - s * a + c * b * k, top, this.sink), H.n ? mid - 0.03 : low, ahead > 0.01 ? g[i] - 0.05 : -1e9); deep[i] = b * sp; } else for (i = 0; i < 4; i++) deep[i] = at[i][1] * sp;
    let up = 0; for (i = 0; i < 4; i++) up = Math.max(up, g[i] - this.y - at[i][0] * sr + deep[i] - reach); this.lift = damp(this.lift, up, up > this.lift ? 45 : 8, dt); this.y += this.lift;
    for (i = 0; i < 4; i++) { const w = clamp(g[i] - this.y - at[i][0] * sr + deep[i], -reach, reach), o = this.soles[i]; this.soles[i] = first ? w : w > o ? Math.max(damp(o, w, 50, dt), w - 0.012) : damp(o, w, 32, dt); } return this;
  }
  /** How uneven it is round this place, in metres, a slope not counted: 0 on a floor or a hillside, a lot where two paws would be on a step or over an edge. */
  rough(x, y, z, r = (this.front + this.hind) / 2 + this.wide) {
    const L = this.level, top = y + this.up; let m = 0, a = 0, b = 0; for (let i = 0; i < 6; i++) { const h = (hs[i] = Math.max(footing(L, x + RING[i][0] * r, z + RING[i][1] * r, top, this.sink, 0.3), y - 0.45)); m += h / 6; a += (h * RING[i][0]) / 3; b += (h * RING[i][1]) / 3; }
    let w = Math.abs(footing(L, x, z, top, this.sink, 0.3) - m); for (let i = 0; i < 6; i++) w = Math.max(w, Math.abs(hs[i] - m - a * RING[i][0] - b * RING[i][1])); return w;
  }
  /** Is there room for all of it, from nose to rump? `out` ({ x, z }) gets the way it has to move so that neither is in a wall, `nose` and `rump` are metres from its middle, `r` half its width. True if something is in the way. */
  room(x, y, z, yaw, out, { nose = this.front * 2, rump = this.hind * 1.4, r = this.wide * 3.6, high = 0.3 } = {}) {
    const ph = this.level.physics, s = Math.sin(yaw), c = Math.cos(yaw); let a = 0, b = 0, hit = false; for (const d of [nose, -rump, 0]) { spot.x = x + s * d; spot.y = y; spot.z = z + c * d; const X = spot.x, Z = spot.z; if (!ph.resolve(spot, r, high, this.up)) continue; const dx = spot.x - X, dz = spot.z - Z; if (dx * dx + dz * dz < 1e-6) continue; hit = true; if (Math.abs(dx) > Math.abs(a)) a = dx; if (Math.abs(dz) > Math.abs(b)) b = dz; } out.x = a; out.z = b; return hit;
  }
}
