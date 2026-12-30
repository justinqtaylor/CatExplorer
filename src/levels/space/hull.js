import * as THREE from 'three';
import { clamp } from '../../core/util.js';
import P from './plan.json';

// The Kittiwake from outside. Her shape is in plan.json, which tools/space reads as well. `far` says how far away the nearest part of her is, and in which direction: the shuttle slows down in front of it and cannot fly into it.

const V = THREE.Vector3, a = new V(), b = new V(), best = new V(), STEP = (Math.PI * 2) / P.sides;
/** A place on one of her twelve sides: how far out from the middle, how far to the right of the middle of that side, how high */
export const on = (side, out, y, x = 0, to = new V()) => { const u = side * STEP; return to.set(Math.sin(u) * out + Math.cos(u) * x, y, Math.cos(u) * out - Math.sin(u) * x); };
/** Barrels: middle x and z, radius, from, to. Everything she is made of, a little simpler than it looks */
const PARTS = [[0, 0, P.hull.r, P.hull.y0, P.hull.y1], [0, 0, P.bow.r, P.hull.y1, P.bow.y], [0, 0, P.bow.top, P.bow.y, P.bow.y2], [0, 0, P.spine.w * 0.72, P.spine.y1, P.spine.y0], [0, 0, P.shield.r, P.shield.y - P.shield.h, P.shield.y]];
for (let i = 0; i < P.tanks.n; i++) { const u = ((i + 0.5) / P.tanks.n) * Math.PI * 2; PARTS.push([Math.sin(u) * P.tanks.at, Math.cos(u) * P.tanks.at, P.tanks.r, P.tanks.y1 - 2, P.tanks.y0 + 2]); }
for (let i = 0; i < P.bells.n; i++) { const u = (i / P.bells.n) * Math.PI * 2; PARTS.push([Math.sin(u) * P.bells.at, Math.cos(u) * P.bells.at, P.bells.r, P.bells.y1, P.bells.y0]); }
/** Flat things: [middle, half size along x, y, z, turned about y] */
const PLATES = []; for (let i = 0; i < P.fins.n; i++) { const u = ((i + 0.5) / P.fins.n) * Math.PI * 2, r = (P.fins.in + P.fins.out) / 2; PLATES.push([new V(Math.sin(u) * r, (P.fins.y0 + P.fins.y1) / 2, Math.cos(u) * r), 0.12, (P.fins.y0 - P.fins.y1) / 2, (P.fins.out - P.fins.in) / 2, u]); }

/** The slanted plates below her first storey: a cone, from the foot of the hull in to the long spine */
const SLANT = Math.hypot(P.hull.r - P.skirt.r, P.skirt.y), TX = (P.hull.r - P.skirt.r) / SLANT, TY = -P.skirt.y / SLANT;

/** Ways into her: each a function (p, out) that says how much room there is in it around p, less than nothing outside of it. See outside/crawl.js */
export const HOLES = [];
/** The middle of the dish, and the arm that carries it */
export const DISH = on(P.dish.side, 18.62, P.dish.y); const FOOT = on(P.dish.side, 12.9, P.dish.y);
/** How far p is from her, and in `out` the way that leads away from her */
export function far(p, out) {
  let d = 1e9;
  for (const [x, z, r, y0, y1] of PARTS) { const dx = p.x - x, dz = p.z - z, h = Math.hypot(dx, dz) || 1e-6, q = h - r, y = Math.max(y0 - p.y, p.y - y1), up = p.y > (y0 + y1) / 2 ? 1 : -1; let e; if (q <= 0 && y <= 0) { e = Math.max(q, y); if (q > y) a.set(dx / h, 0, dz / h); else a.set(0, up, 0); } else { const o = Math.max(q, 0), k = Math.max(y, 0); e = Math.hypot(o, k); a.set((dx / h) * o, up * k, (dz / h) * o).divideScalar(e || 1); } if (e < d) { d = e; best.copy(a); } }
  for (const [m, hx, hy, hz, u] of PLATES) { const s = Math.sin(u), c = Math.cos(u); b.copy(p).sub(m); const x = b.x * c - b.z * s, z = b.x * s + b.z * c, qx = clamp(x, -hx, hx), qy = clamp(b.y, -hy, hy), qz = clamp(z, -hz, hz), ex = x - qx, ey = b.y - qy, ez = z - qz, e = Math.hypot(ex, ey, ez); if (e < d) { d = e; if (e > 1e-4) best.set((ex * c + ez * s) / e, ey / e, (ez * c - ex * s) / e); else best.set(Math.sign(x || 1) * c, 0, -Math.sign(x || 1) * s); } }
  { const h = Math.hypot(p.x, p.z) || 1e-6, x = h - P.skirt.r, y = p.y - P.skirt.y; if (p.y < P.hull.y0 + 0.01) { const s = x * TY - y * TX, t = x * TX + y * TY; let e, nx, ny; if (s <= 0 && y >= 0) { if (s > -y) { e = s; nx = TY; ny = -TX; } else { e = -y; nx = 0; ny = -1; } } else if (x <= 0) { e = -y; nx = 0; ny = -1; } else if (t > 0) { e = s; nx = TY; ny = -TX; } else { e = Math.hypot(x, y); nx = x / e; ny = y / e; } if (e < d) { d = e; best.set((p.x / h) * nx, ny, (p.z / h) * nx); } } }
  { b.copy(p).sub(DISH); const e = b.length() - P.dish.r; if (e < d) { d = e; best.copy(b).normalize(); } b.subVectors(DISH, FOOT); const t = clamp(a.copy(p).sub(FOOT).dot(b) / b.lengthSq(), 0, 1); a.copy(FOOT).addScaledVector(b, t); a.subVectors(p, a); const h = a.length() - 0.5; if (h < d) { d = h; best.copy(a).normalize(); } }
  for (const h of HOLES) { const e = h(p, a); if (e > d) { d = e; best.copy(a); } }
  out?.copy(best); return d;
}

/** She herself, and her large dish, which can be turned */
export function kittiwake(make) {
  const g = new THREE.Group(); g.small = []; for (const n of ['body', 'bow', 'below']) { const o = make(n); g.add(o); for (const m of o.children) if (m.small) { m.castShadow = false; g.small.push(m); } } /* thousands of bolts and rails: they throw no shadow, and far away they need not be drawn on a slow computer */ const D = P.dish, dish = (g.dish = make('dish')); dish.position.copy(DISH); dish.rotation.order = 'YXZ'; dish.rotation.set(0.5, D.side * STEP + 1.1, 0); g.add(dish); return g;
}
