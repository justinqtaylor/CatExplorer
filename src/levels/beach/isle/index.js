import { Band } from './band.js';
import { Bucket } from './bucket.js';
import { Conchs } from './conchs.js';
import { Cricket } from './cricket.js';
import { Crystals } from './crystals.js';
import { Dominoes } from './dominoes.js';
import { HORNS, Horn } from './horns.js';
import { Sloop } from './sloop.js';
import { TRUCK_ACTIVITY, Truck } from './truck.js';
import { TURKS_ACTIVITY, Turks } from './turks.js';
import { Weaver } from './weaver.js';

// More to do on the way: things that belong to life on these islands, in places between the town, the airport and the two ends where there was nothing before. One file each. What they have in common is in base.js.

export const ISLE_ACTIVITIES = [
  { id: 'horns', name: 'Five conch horns', hint: 'On posts by the sea, far away from the houses. Listen for the wind', cap: 20 },
  { id: 'cricket', name: 'Three stumps', hint: 'On the flat ground behind Balfour Town', cap: 18, again: true },
  { id: 'evening', name: 'Dominoes and a drum', hint: 'Both in Balfour Town. On the stage by the pond two people play, and nobody is at the drum', cap: 22, again: true },
  { id: 'weaver', name: 'The hat maker', hint: 'In the South District, in the shade of an old sail', cap: 14, again: true },
  { id: 'conchs', name: 'Empty shells', hint: 'A heap of them, on the beach south of the power station', cap: 12 },
  { id: 'bucket', name: 'Somebody\u2019s catch', hint: 'Where a track ends at the sea, before Little Bluff', cap: 13, again: true },
  { id: 'sloop', name: 'A small sloop', hint: 'On the round pond by the road to Little Bluff', cap: 17, again: true },
  { id: 'crystals', name: 'Salt on a rope', hint: 'At the end of the track behind the South District', cap: 9 },
  TRUCK_ACTIVITY,
  TURKS_ACTIVITY,
];
export const isleToys = (level) => [...HORNS.map((_, i) => new Horn(level, i)), new Cricket(level), new Dominoes(level), new Band(level), new Weaver(level), new Conchs(level), new Bucket(level), new Sloop(level), new Crystals(level), new Truck(level), new Turks(level)];

/** What Mr. Lightbourne says about the things she has brought from there, once each: [note, when, line]. */
const REMARKS = [
  ['r_horns', (G) => G.awards.has('horns'), 'Somebody has turned the conch horns into the wind. Before there was a radio, a boat blew one when it came in. I heard it this morning and got up to see which boat it was.'],
  ['r_pearl', (G) => G.pockets.has('pearl'), 'A pink one! I\u2019ve opened conch all my life and never found one, because they say it\u2019s one in ten thousand. Don\u2019t show it to the gull.'],
  ['r_straw', (G) => G.pockets.has('straw'), 'That hat has a good brim. I know who made it, because she made this one of mine as well.'],
  ['r_anole', (G) => G.pockets.has('anole'), 'There have always been anoles on my porch, and not one of them ever let me get near it. And now one comes along sitting on a cat.'],
  ['r_tag', (G) => G.pockets.has('tag'), 'So that was you with the bag. A man came by on the cart with all his shopping, and he told everybody on the road about it.'],
  ['r_crystal', (G) => G.pockets.has('crystal'), 'So the salt still grows, even with nobody raking it. Show that to a donkey some time.'],
  ['r_dug', (G) => G.noted('dugring'), 'My neighbor told me about the hole in the dune, so I went to have a look. The stone was warm. I must have walked over it a thousand times.'],
];
/** The next of those lines, or nothing. */
export function remark(G) { const r = REMARKS.find(([k, when]) => !G.noted(k) && when(G)); if (!r) return null; G.note(r[0]); return r[2]; }
