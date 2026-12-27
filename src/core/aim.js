import * as THREE from 'three';

const at = new THREE.Vector3();

/** Nothing solid between her eyes and what is offered. The last bit does not count: most things lie on something. */
function clear(physics, p, to) {
  at.set(p.pos.x, p.pos.y + 0.32, p.pos.z); const d = at.distanceTo(to), n = Math.ceil((d - 0.35) / 0.12), dx = (to.x - at.x) / d, dy = (to.y - at.y) / d, dz = (to.z - at.z) / d;
  for (let i = 1; i <= n; i++) if (physics.solid(at.x + dx * i * 0.12, at.y + dy * i * 0.12, at.z + dz * i * 0.12, -0.02)) return false; return true;
}

/**
 * The best thing to do from where she is standing: the nearest, favoring what she faces (`weight` in meters makes something less or more likely).
 * What is offered already keeps a small lead, so that the words do not jump to and fro between two things that are equally near.
 * `sight: true` in a target: only if she can see it, not through a wall.
 */
export function aim(level, p) {
  let best = null, bs = Infinity, by = null; const was = p.aimed;
  for (const t of level.toys) {
    const g = t.target(p); if (!g || (g.sight && !clear(level.physics, p, g.pos))) continue;
    const dx = g.pos.x - p.pos.x, dz = g.pos.z - p.pos.z, d = p.pos.distanceTo(g.pos), f = d > 0.3 ? (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / (Math.hypot(dx, dz) || 1) : 1, s = d * (1.6 - f * 0.6) + (g.weight || 0) - (t === was ? 0.3 : 0);
    if (s < bs) { bs = s; best = g; by = t; }
  }
  p.aimed = by; return best;
}
