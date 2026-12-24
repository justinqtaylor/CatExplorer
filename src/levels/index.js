import { FarmLevel } from './farm/index.js';

// Levels in play order. The portal at the end of each one leads to the next entry.
// An entry without `create` is a teaser: the finish screen shows it as "coming soon".
// See LEVELS.md for the design notes.
export const LEVELS = [
  { id: 'farm', name: 'The Irish Farm', create: (game) => new FarmLevel(game) },
];

// Levels still being built. Players cannot reach them: they open only from an address like /?level=alps on the
// development server (see "Play Level 2 (testing).bat"), and a finished build leaves their code out altogether.
// To release one, move its entry into LEVELS.
export const DRAFTS = import.meta.env.DEV ? {
  alps: { id: 'alps', number: 2, name: 'The Mountain Hut', create: async (game) => new (await import('./alps/index.js')).AlpsLevel(game) },
} : {};

export const UPCOMING = [
  { id: 'alps', name: 'The Mountain Hut', blurb: 'Shelter from the snowstorm, then out to play.' },
  { name: 'The Cat Colony', blurb: 'Other cats want your toys. Get there first.' },
  { name: 'The Lava Level', blurb: 'Treacherous ground. Very hot paws.' },
];
