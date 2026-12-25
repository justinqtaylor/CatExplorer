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

/**
 * Levels that are still being built. Only the development server opens them, by address (/?level=beach), and players never see them.
 * They are loaded by their address rather than by name so that the website build does not even look at them.
 */
const draft = (path) => import(/* @vite-ignore */ path);
export const DRAFTS = import.meta.env.DEV ? [{ id: 'beach', name: 'Salt Cay', picture: '/src/levels/beach/beach.jpg', create: async (game) => new (await draft('/src/levels/beach/index.js')).BeachLevel(game) }] : [];
export const ALL = [...LEVELS, ...DRAFTS];

// Shown to whoever finishes the last level. Which beach it is stays a surprise until it opens.
export const UPCOMING = [
  ...(import.meta.env.DEV ? [] : [{ name: 'The Beach', blurb: 'Sun, sand, and a great deal of water.' }]),
  { name: 'The Cat Colony', blurb: 'Other cats want your toys. Get there first.' },
  { name: 'The Lava Level', blurb: 'Treacherous ground. Very hot paws.' },
];
