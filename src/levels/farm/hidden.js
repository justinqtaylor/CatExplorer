import { HOUSE as H } from './cottage.js';

// The secrets of the farm that the thread knows, see entities/thread.js: the house behind the half-door, and what rattles in there; and the turf across the river, which one does not see from the path. From outside it leads to the door, whatever she is after in the house.
export function hidden(level) {
  const door = level.toys.find((t) => t.id === 'doors' && t.open), turf = level.toys.find((t) => t.stacks), jugs = level.toys.find((t) => t.keyjug), house = () => level.found.house, inside = () => { const q = level.local(level.cottage, level.game.player.pos); return Math.abs(q.x) < H.ix && Math.abs(q.z) < H.iz; };
  return [
    { id: 'house', far: 45, stop: 2.6, when: () => !house(), at: () => door.pos },
    { id: 'key', far: 30, stop: 1.7, when: () => house() && jugs.keyState === 'jug', at: () => (inside() ? jugs.root.localToWorld(door.pos.clone().set(jugs.keyjug.x, H.floor, jugs.keyjug.z)) : door.pos) },
    { id: 'turf', far: 32, stop: 3, when: () => !turf.felled && !turf.lain, at: () => turf.stacks[7] },
  ];
}
