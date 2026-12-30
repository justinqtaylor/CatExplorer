import { DOOR } from './cavern.js';
import { PLACES } from './layout.js';

// The secrets of the mountain that the thread knows, see entities/thread.js: six of the seven small ones (the seventh is something to be heard, and has no place), and the cave. That one only shows from the west, so the thread ends there and not at the snow drift itself.
export function hidden(level) {
  const { secrets: S, wood: W, urs, game: G } = level, on = (x, z) => ({ x, z, y: level.heightAt(x, z) }), small = (id, stop, at, when = () => true) => ({ id, far: 45, stop, when: () => !S.has(id) && when(), at });
  return [
    { id: 'cave', far: 60, stop: 0, when: () => !level.found.cave, at: () => on(DOOR.x - 12, DOOR.z - 0.3) },
    small('hat', 5, () => on(W.box.x, W.box.z)), small('sock', 3.5, () => on(PLACES.hollow.x, PLACES.hollow.z), () => !G.pockets.has('sock')), small('carving', 3, () => on(W.mark.x, W.mark.z)),
    small('duck', 4, () => on(S.duckAt.x, S.duckAt.z)), small('sheep', 9, () => on(S.sheep.pos.x, S.sheep.pos.z)), small('bench', 4, () => on(S.seat.x, S.seat.z), () => !urs.sends),
  ];
}
