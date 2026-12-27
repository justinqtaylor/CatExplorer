import { site } from '../sites.js';
import { HORNS } from '../isle/horns.js';

// Quests that nobody has asked her for: she has come across something, and it wants finishing. They are in the list as soon as she has begun, and the log notices that by itself (`watch`).
// The things themselves are in their own files.

/** Where to look for something at (x, z): the circle is not drawn round the thing itself. */
const about = (x, z, r, i = 0) => ({ x: x + Math.cos(i * 2.4 + 1) * r * 0.5, z: z + Math.sin(i * 2.4 + 1) * r * 0.5, r });

export function ownQuests(level) {
  const G = level.game, log = level.log, horns = () => HORNS.filter((_, i) => G.noted('horn' + i)).length, foal = level.toys.find((t) => t.id === 'foal'), table = site('dominoes'), w = level.mosaic, win = site('window'), stone = site('anole');
  log.add({ watch: true, id: 'o_foal', title: 'A foal without its mother', from: 'On the track below Taylor\u2019s Hill', about: 'It stands there all by itself and cries. Somewhere on the other side of the hills its mother is looking for it.', begun: () => G.noted('foal0') || G.noted('foal'), done: () => G.noted('foal'),
    next: () => (foal?.foal?.knows ? 'It goes where you go, and it can carry you. Its mother answers when it calls' : 'Go up to it, and let it get to know you'), marks: () => { const a = foal?.foal; return !a ? [] : a.knows ? [{ ...about(a.mom.pos.x, a.mom.pos.z, 210), label: 'Its mother' }] : [{ x: a.pos.x, z: a.pos.z, near: 12, label: 'The foal' }]; } });
  log.add({ watch: true, id: 'o_six', title: 'The double six', from: 'Out of a drum', about: 'A domino that belongs to a set. Somebody in Balfour Town plays with twenty-seven of them.', begun: () => G.pockets.has('six') || G.noted('row'), done: () => G.noted('row'), next: () => 'Look for a table in the shade beside the road', marks: () => (table ? [{ ...about(table.x, table.z, 45), label: 'A table' }] : []) });
  log.add({ watch: true, quiet: true, id: 'o_anole', title: 'A shy lizard', from: 'On the big stone beside the path up Little Bluff', about: 'It keeps an eye on everything that is bigger than it is. It is always hungry, and what it likes sits on the cactus.', begun: () => G.pockets.has('anole') || ['an0', 'an1', 'an2'].some((k) => G.noted(k)), done: () => G.pockets.has('anole'),
    next: () => 'Bat a grasshopper down for it. Then leave it alone and wait', count: () => [G.pockets.has('anole') ? 3 : G.noted('an2') ? 2 : G.noted('an1') ? 1 : 0, 3], marks: () => [{ x: stone.x, z: stone.z, near: 14, label: 'The stone' }] });
  log.add({ watch: true, quiet: true, id: 'o_horns', title: 'Five conch horns', from: 'On posts by the sea', about: 'Somebody has put up old conch shells on posts, far away from the houses. When one of them is turned the right way, the wind blows it.', begun: () => horns() > 0, done: () => horns() === HORNS.length, next: () => 'Look for the others along the shore, and turn each one until the wind sounds in it', count: () => [horns(), HORNS.length], marks: () => { const p = G.player.pos; return HORNS.map(([x, z], i) => [i, x, z, Math.hypot(x - p.x, z - p.z)]).filter(([i]) => !G.noted('horn' + i)).sort((a, b) => a[3] - b[3]).map(([i, x, z]) => ({ ...about(x, z, 170, i), label: 'A shell on a post' })); } });
  if (w) log.add({ watch: true, quiet: true, id: 'o_window', title: 'The glass window', from: 'By the road, next to the Brown House', about: 'An old window frame with nothing in it. Somebody has begun to fill it with sea glass, piece by piece, and it is going to be a picture.', begun: () => w.placed > 0, done: () => w.placed >= w.total, next: () => 'Look for sea glass on the wet sand, where the waves run up', count: () => [w.placed, w.total], marks: () => [{ x: win.x, z: win.z, near: 9, label: 'The glass window' }] });
}
