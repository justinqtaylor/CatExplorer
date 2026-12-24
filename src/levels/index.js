import { FarmLevel } from './farm/index.js';
import farm from './farm/farm.jpg';
import alps from './alps/alps.jpg';

// Levels in play order. The portal at the end of each one leads to the next entry, and a player can pick any
// level that he or she has reached. `picture` is for the list of levels: a view from inside the level, 640 by 400.
// `dedication`, if there is one, is the message shown before the level starts.
// See LEVELS.md for the design notes.
export const LEVELS = [
  { id: 'farm', name: 'The Irish Farm', picture: farm, create: (game) => new FarmLevel(game), dedication: async () => (await import('./farm/dedication.js')).default },
  { id: 'alps', name: 'The Mountain Hut', picture: alps, create: async (game) => new (await import('./alps/index.js')).AlpsLevel(game) },
];

export const UPCOMING = [
  { name: 'The Cat Colony', blurb: 'Other cats want your toys. Get there first.' },
  { name: 'The Lava Level', blurb: 'Treacherous ground. Very hot paws.' },
];
