import { heights } from './ball.js';
import { GRID, Rock } from './cave.js';
import { bake } from './cavebake.js';

// Works out the hollow in the mountain beside the page, see cavebake.js. It needs the heights of that side of the ball, to know where the ground outside is.
self.onmessage = ({ data: { h, at } }) => { heights.set(h, at); const rock = new Rock(); for (let i = 0; i < GRID.n[0]; i++) rock.fill(i); const o = bake(rock); self.postMessage(o, [o.data.buffer, o.soft.buffer, ...o.holes.map((q) => q.buffer), ...o.pieces.flatMap((p) => [p.pos.buffer, p.nor.buffer, p.lit.buffer, p.way.buffer, p.rime.buffer, p.ix.buffer])]); self.close(); };
