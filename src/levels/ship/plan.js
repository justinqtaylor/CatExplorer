import P from './plan.json';

// Where everything is in the ship. One tower with a shaft in the middle and a deck like a ring at every level. Both are twelve-sided: side 0 faces +z, and that is where the doors to the shaft are. The lift is opposite, on side 6.
// The numbers are in plan.json, because the tools that model the ship and work out its light (tools/ship) read the same ones.
// `depth` is how far a place is from the middle, measured toward the side it lies on. Down is where the engines are.

export { P };
// A room that is there but not finished stays shut for whoever plays (`shut` in plan.json). While the level is a draft, ?level=ship&bridge opens it, and ?level=ship&bridge=in begins in it
const ASK = new URLSearchParams(location.search).get('bridge'); export const TEST = ASK === 'in' ? 'in' : ASK != null; for (const d of P.decks) if (d.shut && !TEST) d.open = false;
/** ?level=ship&story=farewell begins right before a part of the story, story=evening right after the light, and more of them are in farewell.js (CASES). Nothing of it is saved */
export const STORY = new URLSearchParams(location.search).get('story');
export const STEP = Math.PI / 6, TAN = Math.tan(STEP / 2), DECK = Object.fromEntries(P.decks.map((d) => [d.key, d])), RIM = P.shaft.hole;
export const sideOf = (x, z) => Math.round(Math.atan2(x, z) / STEP);
export const depth = (x, z) => { const a = sideOf(x, z) * STEP; return x * Math.sin(a) + z * Math.cos(a); };
const { in: IN, out: OUT, top: TOP } = P.shaft, HULL = P.hull, D = P.door;

/** The rooms one can go into. `later` in plan.json: it opens after the story, see later.js. Which of them the height y belongs to: whoever is in one of them cannot see into the others */
export const LIVE = Object.keys(P.rooms).filter((k) => DECK[k].open || DECK[k].lock || DECK[k].later), level = (y) => (DECK.engines.open && y < 3.3 ? 'engines' : DECK.garden.open && y > 21.7 && y < 29.3 ? 'garden' : y > 26 && DECK.bridge.open ? 'bridge' : DECK.cabins.open && y > 14.2 && y < 18 ? 'cabins' : DECK.lab.open && y > 10.8 && y < 14.2 ? 'lab' : y > 14 ? 'commons' : 'hold');

/** Which part of the ship a place is in: a room, 'shaft', 'door', or nothing if it is in a wall or outside. `more`: how far off a wall may be and still count */
export function where(x, y, z, more = 0) {
  const d = depth(x, z); if (d < IN + more && y > -0.3 - more && y < TOP + more) return 'shaft';
  if (z > 0 && Math.abs(x) < D.hw + more && d < OUT + 0.02) return P.decks.some((k) => k.open && y > k.y - 0.4 && y < k.y + D.h + more) ? 'door' : null;
  for (const k of LIVE) { const R = P.rooms[k], K = DECK[k]; if (y > K.y - 0.3 - more && y < K.y + K.h + more && d > OUT - more && d < HULL + more && Math.abs(Math.atan2(x, z)) < (R.n + 0.5) * STEP + more / Math.max(d, 1)) return k; } return null;
}
/** Is the wall of the shaft between two places? The open hatch is no wall */
export const walled = (a, b) => { const m = (IN + OUT) / 2; if (depth(a.x, a.z) < m === depth(b.x, b.z) < m) return false; const x = a.x + ((b.x - a.x) * (m - a.z)) / (b.z - a.z || 1e-6); return a.z < 1 || b.z < 1 || Math.abs(x) > D.hw + 0.1; };
/** The deck a height belongs to */
export const deckAt = (y) => { let d = P.decks[0]; for (const k of P.decks) if (y > k.y - 0.5) d = k; return d; };

/** What stops her, apart from the furniture: walls, floors, ceilings, the galleries round the shaft and their rails. `add` gets boxes as physics.js wants them */
export function structure(add) {
  // A box on side i, from depth d0 to d1, `hx` to both sides of `x`
  const on = (i, d0, d1, hx, y0, y1, tag, x = 0) => { const a = i * STEP, d = (d0 + d1) / 2, s = Math.sin(a), c = Math.cos(a); return add({ x: s * d + c * x, z: c * d - s * x, hx, hz: (d1 - d0) / 2, yaw: a, bottom: y0, top: y1, tag }); };
  for (let i = 1; i < 12; i++) on(i, IN, OUT, OUT * TAN + 0.004, -0.4, TOP + 0.4, 'wall'); const jamb = (OUT * TAN - D.hw) / 2; for (const s of [-1, 1]) on(0, IN, OUT, jamb, -0.4, TOP + 0.4, 'wall', s * (D.hw + jamb));
  P.decks.forEach((k, j) => { const up = P.decks[j + 1]?.y ?? TOP + 0.4; on(0, IN, OUT, D.hw, k.y + D.h, up - 0.3, 'wall'); on(0, IN - 0.1, OUT + 0.1, D.hw, k.y - 0.3, k.y, 'floor'); if (!k.open) on(0, IN + 0.1, IN + 0.2, D.hw, k.y, k.y + D.h, k.lock ? 'lock' : k.later ? 'late_' + k.key : 'hatch'); });
  add({ x: 0, z: 0, hx: 3.9, hz: 3.9, bottom: -0.5, top: 0, tag: 'floor' }); add({ x: 0, z: 0, hx: 3.9, hz: 3.9, bottom: TOP, top: TOP + 0.5, tag: 'roof' });
  const L = P.lift, g = 0.40; for (const k of P.decks.slice(1)) {
    for (let i = 0; i < 12; i++) { if (i === 6) continue; const cut = i === 5 ? [-IN * TAN, g] : i === 7 ? [-g, IN * TAN] : [-IN * TAN, IN * TAN], w = (cut[1] - cut[0]) / 2, m = (cut[0] + cut[1]) / 2; on(i, RIM, IN, w, k.y - 0.12, k.y, 'gallery', m);
      const e = RIM * TAN, r = i === 5 ? [-e, g] : i === 7 ? [-g, e] : [-e, e]; for (const h of [0.55, 1.05]) on(i, RIM + 0.02, RIM + 0.06, (r[1] - r[0]) / 2, k.y + h - 0.02, k.y + h + 0.02, 'nocam', (r[0] + r[1]) / 2); }
    for (const s of [-1, 1]) add({ x: s * (L.hx + 0.35), z: (L.z0 + L.z1) / 2 - 0.05, hx: 0.31, hz: 0.6, bottom: k.y - 0.12, top: k.y, tag: 'gallery' });
  }
  // The lift runs in a cage of wire from bottom to top. It can be entered from one side, at every deck; the gates there are in lift.js
  const zm = (L.z0 + L.z1) / 2, hz = (L.z1 - L.z0) / 2 + 0.06, cage = (x, z, hx, hz, y0, y1) => { add({ x, z, hx, hz, bottom: y0, top: y1, tag: 'nocam' }).cage = true; }; cage(0, L.z1 + 0.03, L.hx + 0.06, 0.02, 0, TOP); cage(-L.hx - 0.04, zm, 0.02, hz, 0, TOP); P.decks.forEach((k, i) => cage(L.hx + 0.04, zm, 0.02, hz, k.y + L.gate, P.decks[i + 1]?.y - 0.12 || TOP));
  on(9, RIM - 0.13, RIM - 0.08, 0.21, 0, TOP, 'nocam'); // the ladder
  for (const n of LIVE) { const R = P.rooms[n], K = DECK[n], a = (R.n + 0.5) * STEP, t = K.y + K.h; for (let i = -R.n; i <= R.n; i++) { on(i, HULL, HULL + 0.5, HULL * TAN + 0.2, K.y - 0.4, t + 0.4, 'wall'); on(i, OUT, HULL + 0.1, HULL * TAN + 0.02, K.y - 0.5, K.y, 'floor'); on(i, OUT, HULL + 0.1, HULL * TAN + 0.02, t, t + 0.5, 'roof'); if (i < R.n) on(i + 0.5, HULL + 0.05, HULL + 0.6, 0.13, K.y, t, 'frame'); }
    for (const s of [-1, 1]) add({ x: Math.sin(s * a) * 8.4 + s * Math.cos(a) * 0.15, z: Math.cos(a) * 8.4 - Math.sin(a) * 0.15, hx: 0.15, hz: 4.9, yaw: s * a, bottom: K.y - 0.4, top: t + 0.4, tag: 'wall' }); }
  if (DECK.bridge.open) for (let i = -P.rooms.bridge.n; i <= P.rooms.bridge.n; i++) { // the low ceiling beside the shaft, and the window, which leans in like a staircase seen from below
    const B = P.bow, y = DECK.bridge.y, n = 11; on(i, OUT, B.edge, B.edge * TAN, y + B.low, y + DECK.bridge.h, 'roof'); on(i, B.z1, B.z1 + 0.5, B.z1 * TAN, y + B.y1, y + DECK.bridge.h, 'wall'); for (let j = 0; j < n; j++) { const a = j / n, z = B.z0 + (B.z1 - B.z0) * a; on(i, z, z + 0.4, z * TAN + 0.1, y + B.y0 + (B.y1 - B.y0) * a, y + B.y0 + (B.y1 - B.y0) * (a + 1 / n), 'wall'); } }
}
