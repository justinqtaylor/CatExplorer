import { FINDS_ACTIVITY, Finds } from './finds.js';
import { MARKS_ACTIVITY, Marks } from './marks.js';
import { LongRound, ROUND_ACTIVITY } from './round.js';
import { RUNWAY_ACTIVITY, Runway } from './runway.js';
import { CART_ACTIVITY, SailCart } from './sailcart.js';

// Bigger things to do on Salt Cay, that need its distances: a few minutes each, with a beginning, a next step at any time, and an end. One file each. What they need from the rest of the island they share with open/ and isle/.

export const WIDE_ACTIVITIES = [FINDS_ACTIVITY, CART_ACTIVITY, RUNWAY_ACTIVITY, MARKS_ACTIVITY, ROUND_ACTIVITY];
export const wideToys = (level) => [(level.finds = new Finds(level)), new SailCart(level), new Runway(level), new Marks(level), (level.long = new LongRound(level))];
