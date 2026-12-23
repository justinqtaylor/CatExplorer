import { FarmLevel } from './farm/index.js';

// Levels in play order. The portal at the end of each one leads to the next entry.
// An entry without `create` is a teaser: the finish screen shows it as "coming soon".
// See LEVELS.md for the design notes.
export const LEVELS = [
  { id: 'farm', name: 'The Irish Farm', create: (game) => new FarmLevel(game) },
];

export const UPCOMING = [
  { name: 'The Cat Colony', blurb: 'Other cats want your toys. Get there first.' },
  { name: 'The Alpine Meadow', blurb: 'Shelter from the snowstorm, then out to play.' },
  { name: 'The Lava Level', blurb: 'Treacherous ground. Very hot paws.' },
];
