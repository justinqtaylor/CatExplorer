import { TUNNEL } from './layout.js';

// The secrets of Salt Cay that the thread knows, see entities/thread.js: the way through Little Bluff (it leads to the end that is dry at any tide), what rattles in the drum and in one of the conch shells, and the houses with a door that stands ajar.
// Of the ring in the brush and of diving there must never be anything here.
export function hidden(level) {
  const G = level.game, drum = level.toys.find((t) => t.id === 'evening' && 'rattles' in t), shells = level.toys.find((t) => t.id === 'conchs'), dry = TUNNEL[TUNNEL.length - 1], homes = level.town?.open?.list || [], on = (x, z) => ({ x, z, y: level.heightAt(x, z) });
  return [
    { id: 'cave', far: 120, stop: 6, when: () => G.hides({ behind: 'cave' }), at: () => on(dry[0], dry[1]) },
    ...(drum ? [{ id: 'drum', far: 60, stop: 5, when: () => drum.rattles, at: () => on(drum.seat.x, drum.seat.z) }] : []), ...(shells ? [{ id: 'shells', far: 60, stop: 4, when: () => !shells.have, at: () => on(shells.at.x, shells.at.z) }] : []),
    ...homes.map((o) => ({ id: 'home_' + o.id, far: 60, stop: 2.5, once: true, when: () => o.indoors(level.cat.pos) < 0.3, at: () => { const q = o.world(0, 0, o.z + 3); return on(q.x, q.z); } })),
  ];
}
