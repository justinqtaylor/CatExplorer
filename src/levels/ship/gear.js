import { P } from './plan.js';

/** What moves in the shaft: the lift with its gates, and the nets. Their shapes are made by tools/ship/loose.py */
export function gear(level) {
  const { scene, lift, nets, picture } = level, L = P.lift, add = (n) => { const o = picture.piece(n, 'shaft'); scene.add(o); return o; };
  lift.car = add('car'); for (const g of lift.gates) { g.mesh = add('gate'); g.mesh.position.set(L.hx + 0.04, g.k.y, L.z0 - 0.03); } for (const n of nets.list) { n.mesh = add('web'); n.mesh.position.y = n.y; }
  for (const k of P.decks) if (k.shut && !k.open) for (const n of ['lid', 'lidsign']) add(n).position.set(0, k.y + P.door.h / 2, P.shaft.in); // a hatch with a room behind it that is not ready yet
}
