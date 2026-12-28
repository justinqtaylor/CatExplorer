import { BARRELS, Barrel } from './barrel.js';
import { Company } from './company.js';
import { BATHS, DustBath } from './dust.js';
import { HEELS_ACTIVITY, Heels } from './heels.js';
import { CRABS, LandCrabs } from './landcrabs.js';
import { LeafTree, TREES } from './leaves.js';
import { COLONIES, Leasts } from './leasts.js';
import { PLOVERS, Plover } from './plover.js';
import { EagleRay, RAY_ACTIVITY } from './ray.js';
import { Turtles } from './turtles.js';

// The empty country: everything between the last house and the next place on the map. What is here lives here or has been left by the sea, and none of it is marked with a sign. One file each. What they have in common is in base.js.

export const OPEN_ACTIVITIES = [
  { id: 'nests', name: 'Nests without a nest', hint: 'Birds that lay their eggs on the bare ground, far from the houses', cap: 26 },
  { id: 'shore', name: 'Empty beaches', hint: 'In the north and in the east, where nobody goes', cap: 24, again: true },
  { id: 'scrub', name: 'Out in the scrub', hint: 'Inland, where there is no road: holes in the mud, and a dry tree', cap: 28 },
  { id: 'dust', name: 'Rolling in the dust', hint: 'Bare spots inland where the donkeys roll. Lie down there and rock until you go right round', cap: 50 },
  { id: 'company', name: 'Company on the way', hint: 'Keep moving out in the empty country, on foot or on a foal, and see who comes along', cap: 16, again: true },
  RAY_ACTIVITY,
  HEELS_ACTIVITY,
];
export const openToys = (level) => [...PLOVERS.map((_, i) => new Plover(level, i)), ...COLONIES.map((_, i) => new Leasts(level, i)), new Turtles(level), ...BARRELS.map((_, i) => new Barrel(level, i)), ...CRABS.map((_, i) => new LandCrabs(level, i)), ...TREES.map((_, i) => new LeafTree(level, i)), ...BATHS.map((_, i) => new DustBath(level, i)), new Company(level), new EagleRay(level), new Heels(level)];
