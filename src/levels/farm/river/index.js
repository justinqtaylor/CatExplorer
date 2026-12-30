import { Gate } from './gate.js';
import { Clocks } from './clocks.js';
import { Turf } from './turf.js';
import { Tractor } from './tractor.js';

// What there is to do across the river. Small things along the path that explain themselves; each is a file of its own and gives up to 4 points, so `cap` is 4 for each of them.
export const RIVER = { id: 'river', name: 'Across the river', hint: 'Over the stone bridge, to the east', cap: 16 };
export const river = (level) => [Gate, Clocks, Turf, Tractor].map((T) => new T(level));
