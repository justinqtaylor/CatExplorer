/** What there is to do under water. It is not in any list before she has been down there once, see Dive.enter() and levels/beach/index.js. Everything else about it is in this folder and is not fetched before she needs it. */
export const DIVE_ACTIVITIES = [
  { id: 'dplane', area: 'Under water', icon: 'water', name: 'The plane on the bottom', hint: 'Under water off the dock, on the sand beside the reef. There is one seat left in it', cap: 14 },
  { id: 'dturtle', area: 'Under water', icon: 'water', name: 'A turtle', hint: 'Under water, over the reef. Swim beside it for a while', cap: 16, again: true },
  { id: 'dclean', area: 'Under water', icon: 'water', name: 'The cleaners', hint: 'Under water, at the big brain coral where the reef begins. Hold still for them', cap: 12, again: true },
  { id: 'deels', area: 'Under water', icon: 'water', name: 'Garden eels', hint: 'Under water, in the sand in front of the reef. Hold still among them', cap: 14, again: true },
  { id: 'dcalf', area: 'Under water', icon: 'water', name: 'The whale calf', hint: 'Under water, beyond the edge of the reef, out in the blue', cap: 20, again: true },
];
