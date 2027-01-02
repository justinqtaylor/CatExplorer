import { PLACES } from '../layout.js';

// The quests that begin under water, as they stand in the list. She comes across them down there, and the list does not know of them before. What they are: leap.js, knot.js and lure.js.

const TITLES = { dq_knot: 'The turtle and the rope', dq_leap: 'The calf that wants to jump', dq_lure: 'The fish without a light' };
export const titleOf = (id) => TITLES[id];
export function diveQuests(level) {
  const G = level.game, L = level.log, D = PLACES.dock, down = () => level.dive?.on, marks = () => (down() ? [] : [{ x: D.x, z: D.z1 + 1.1, near: 4, label: 'Go under' }]), has = (k) => G.noted(k);
  L.add({ id: 'dq_knot', act: 'dknot', title: TITLES.dq_knot, from: 'On the sand in front of the reef', about: 'A green turtle has an old rope round its flipper and can\u2019t get away. The rope is wound round three sponges, so it\u2019s much too tight to take off.', begun: () => has('kn0'), done: () => has('kn'), next: () => (down() ? level.dive.knot.next() : 'Go under. The turtle is on the sand, near the three large sponges'), marks });
  L.add({ id: 'dq_leap', act: 'dleap', title: TITLES.dq_leap, from: 'Beyond the edge of the reef', about: 'The whale calf tries to jump, and only its nose gets out of the water. It\u2019s faster when somebody swims beside it.', begun: () => has('lp0'), done: () => has('leap'), count: () => [has('leap') ? 3 : has('lp2') ? 2 : has('lp1') ? 1 : 0, 3], next: () => (down() ? level.dive.leap.next() : 'Go under, and swim out past the edge of the reef to the whales'), marks });
  L.add({ id: 'dq_lure', act: 'dlure', title: TITLES.dq_lure, from: 'On the bottom, below the edge of the reef', about: 'An anglerfish has a small lamp on its head. The light in it comes from tiny bacteria that glow, and this fish has lost them.', begun: () => has('al0'), done: () => has('al2'), next: () => (level.dive?.deep?.down && level.dive.deep.lure ? level.dive.deep.lure.next() : has('al') ? 'Go down to the fish once more, and follow it' : 'Go under, and down past the edge of the reef with the orb lit'), marks });
}
