import * as THREE from 'three';
import { Naps } from '../naps.js';
import { place, ROOMS } from './furnish.js';
import { cabin, lab, spot as below } from './below.js';

// The comfortable places on the ship, see naps.js. There are no points for them, because the ship has as many as it may have (see goal.js): there is the list, and an achievement for all of them.
// Half of them have toys of their own, and only count what she does there.

const V = THREE.Vector3, PI = Math.PI;
/** A place on a piece of furniture: x along it, z toward the hull, y over the floor. `way`: which way she looks, from the way it stands */
const on = (deck, id, x, y, z, way) => { const o = ROOMS[deck].find((q) => q.id === id), q = place(o.on, deck), a = q.yaw + ((o.turn || 0) * PI) / 180, s = Math.sin(a), c = Math.cos(a); return { at: new V(q.x + c * x + s * z, q.y + y, q.z - s * x + c * z), yaw: a + way, face: a + PI }; };
/** Seen from the middle of the room, a little from above */
const seen = (k, turn = 0.4, pitch = 0.3, dist = 2.1) => ({ yaw: k.face + turn, pitch, dist, look: k.at.clone().setY(k.at.y + 0.12) });

export function shipNaps(level) {
  const toy = (id) => level.toys.find((t) => t.id === id), box = (id) => () => toy('boxes').list.find((b) => b.id === id).sit;
  const spot = (o, k, turn, pitch, dist) => ({ ...o, at: k.at, yaw: k.yaw, view: seen(k, turn, pitch, dist) });
  const spots = [
    { id: 'case', name: 'The open box', hint: 'In the cargo hold, in front of the workbench', own: true, at: box('x1') },
    { id: 'high', name: 'The flat box up high', hint: 'In the cargo hold, on top of a container. The gray crate is the way up', own: true, at: box('x7') },
    spot({ id: 'round', name: 'The bench under the round window', hint: 'In the commons, right under the round window', ask: 'Curl up under the window' }, on('commons', 'o4', 0.12, 0.405, -0.04, -PI / 2), 0.45),
    spot({ id: 'couch', name: 'The blue sofa', hint: 'In the commons, across from the sofa where somebody is reading', ask: 'Curl up on the sofa' }, on('commons', 'o2', 0.15, 0.425, -0.14, -PI / 2), 0.45),
    { id: 'apple', name: 'The basket in the tree', hint: 'In the garden, up in the apple tree', own: true, at: () => level.garden?.tree?.nest ?? new V(0, -99, 0) },
    spot({ id: 'warmair', name: 'The folded blanket', hint: 'On the bridge, on top of the tall cabinet. The chest with the cushion is the way up', ask: 'Curl up in the warm air' }, on('bridge', 'r1', 0.50, 2.185, 0.03, -PI / 2), 0.5, 0.2),
    spot({ id: 'bow', name: 'The bench under the big window', hint: 'On the bridge, in the middle under the big window', ask: 'Curl up under the stars' }, on('bridge', 'l0', 0, 0.585, 0.27 - 1.36 / 2, -PI / 2), 0.35, 0.22),
    { id: 'mat', name: 'The captain\u2019s cushion', hint: 'On the bridge, next to the captain\u2019s chair. It\u2019s there once the captain knows her', own: true, at: () => toy('hold')?.lie ?? new V(0, -99, 0), inside: (p) => p.host && p.host === toy('hold') && p.host.lying },
    spot({ id: 'pipes', name: 'The blanket on the warm pipes', hint: 'In the engine room, on the warm pipes to the left of the door', ask: 'Curl up on the warm pipes', behind: 'hom_done', secret: 'On a deck that isn\u2019t open yet' }, below('bundle', 0.30, 0.49, 0, -PI / 2), 0.45, 0.3),
    spot({ id: 'tent', name: 'Juno\u2019s tent', hint: 'In the cabin straight across from the door to the shaft, under the striped blanket', ask: 'Curl up in the tent', behind: 'cab_call', secret: 'On a deck that isn\u2019t open yet' }, cabin('tent', 0, 0.11, 0.0, -PI / 2), 0.2, 0.22),
    spot({ id: 'warm', name: 'The warm computer', hint: 'In the laboratory, on top of the big computer. The wooden cabinet next to it is the way up', ask: 'Curl up on the warm computer', behind: 'lab_call', secret: 'On a deck that isn\u2019t open yet' }, lab('machine', -0.11, 1.685, 0.0, -PI / 2), 0.4, 0.3),
  ];
  return new Naps(level, spots, { points: 0, calm: () => level.drift.phase === 'way' && !level.asking && !level.parting, about: 'There are eleven good places on board to lie down. Try each of them until you purr.' });
}
