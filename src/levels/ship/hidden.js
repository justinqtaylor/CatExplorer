import { DECK } from './plan.js';

// The secret on board that the thread knows, see entities/thread.js: the tomato in the garden, once she has been there. While she floats, the thread does something of its own (mitten.js).
// What a friend comes across here (company.js, marble.js, lights.js) is not in this list on purpose: that begins by itself, and nobody is told.
export function hidden(level) {
  return [{ id: 'tomato', far: 30, stop: 1.6, when: () => !!level.garden?.tomato?.o && !level.garden.tomato.told && level.garden.been, at: () => { const q = level.garden.tomato.o.pos; return { x: q.x, y: DECK.garden.y, z: q.z }; } }];
}
