import { HATCH } from './under/plan.js';

// The secrets of the market that the thread knows, see entities/thread.js: what lies under seven of the counters, and the old rooms under the honey as long as there is something left to find down there. It ends in front of the hut, she has to look behind the counter herself.
export function hidden(level) {
  const G = level.game, under = level.toys.filter((t) => t.id === 'counters' && t.key), T = level.tomb, front = (m, x, out) => ({ x: m.x + Math.cos(m.yaw) * x + Math.sin(m.yaw) * out, y: 0, z: m.z - Math.sin(m.yaw) * x + Math.cos(m.yaw) * out });
  return [
    ...under.map((f) => ({ id: 'uc_' + f.key, far: 14, stop: 1.2, when: () => !f.got && !f.here, at: () => front(f.m, f.x * 0.5, f.m.d + 0.7) })),
    { id: 'honey', far: 22, stop: 1.2, when: () => !G.noted('tomb_paw') && !T.below, at: () => front(T.m, (HATCH.x0 + HATCH.x1) / 4, T.hut.d + 0.7) },
  ];
}
