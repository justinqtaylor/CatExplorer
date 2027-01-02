/** What there is to do under water. It is not in any list before she has been down there once, see Dive.enter() and levels/beach/index.js. Everything else about it is in this folder and is not fetched before she needs it. */
export const DIVE_ACTIVITIES = [
  { id: 'dplane', area: 'Under water', icon: 'water', name: 'The plane on the bottom', hint: 'Under water off the dock, on the sand beside the reef. There is one seat left in it', cap: 14 },
  { id: 'dturtle', area: 'Under water', icon: 'water', name: 'A turtle', hint: 'Under water, over the reef. Swim beside it for a while', cap: 16, again: true },
  { id: 'dclean', area: 'Under water', icon: 'water', name: 'The cleaners', hint: 'Under water, at the big brain coral where the reef begins. Hold still for them', cap: 12, again: true },
  { id: 'deels', area: 'Under water', icon: 'water', name: 'Garden eels', hint: 'Under water, in the sand in front of the reef. Hold still among them', cap: 14, again: true },
  { id: 'dcalf', area: 'Under water', icon: 'water', name: 'The whale calf', hint: 'Under water. The whales rest just beyond the edge of the reef, and now and then they come by', cap: 20, again: true },
  { id: 'ddolphin', area: 'Under water', icon: 'water', name: 'Dolphins', hint: 'Under water. They come by themselves, and they like to play', cap: 20, again: true },
  { id: 'dknot', area: 'Under water', icon: 'water', name: 'The turtle and the rope', hint: 'Under water, on the sand in front of the reef. The end of an old rope has a float on it', cap: 32, again: true },
  { id: 'dleap', area: 'Under water', icon: 'water', name: 'The calf that wants to jump', hint: 'Under water, beyond the edge of the reef, where the whales rest', cap: 36, again: true },
  { id: 'dbig', area: 'Under water', icon: 'water', name: 'The big ones', hint: 'Under water. Eagle rays, a nurse shark, a green turtle and a grouper', cap: 12 },
  // These two only come into the list when she has been down there, where it is dark: see deep.js
  { id: 'ddeep', deep: true, area: 'Under water', icon: 'water', name: 'Down in the dark', hint: 'Under water, far below the edge of the reef. The orb has to be lit', cap: 24 },
  { id: 'dlure', deep: true, area: 'Under water', icon: 'water', name: 'The fish without a light', hint: 'Under water, on the bottom, far below the edge of the reef', cap: 20 },
];
