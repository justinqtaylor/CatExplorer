import { useMaps } from './island.js';
import { makeBase, makeTile } from './tile.js';
import { plantsIn, treesIn } from './grown.js';

// Makes pieces of the island beside the page, so that the picture does not stumble while the cat runs.

self.onmessage = ({ data: m }) => {
  if (m.maps) { useMaps(m.maps); return; } let out, move;
  if (m.kind === 'tile') { out = makeTile(m.i, m.j); out.grown = plantsIn(m.i, m.j, out, m.low); move = [out.H.buffer, out.pos.buffer, out.nor.buffer, out.field.buffer, out.line.buffer, out.grown.m.buffer, out.grown.at.buffer]; }
  else if (m.kind === 'base') { out = makeBase(m.from, m.to); move = [out.H.buffer, out.field.buffer]; } else { out = treesIn(m.i0, m.i1, m.j0, m.j1); move = [out.buffer]; }
  self.postMessage({ id: m.id, out }, move);
};
