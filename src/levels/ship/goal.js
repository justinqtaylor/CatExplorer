/** How much the meter of Level 5 holds. It is one meter for the ship, for what is outside and for the small world, and it is more than the ship can give before the story is over: the portal stands on the small world, and nowhere else.
 *  Everything there is on board before she can leave it (about 435 points) has to stay below 520: Tabby gets a quarter more for everything, and must not fill it there either. */
const GOAL = 650, FORMER = 500;
/** Whoever had filled it when it held less keeps it that way */
export const goal = (game) => { if (!game.noted('more') && game.progress.points >= FORMER) return FORMER; game.progress.notes.add('more'); return GOAL; };
/** What is done outside and on the small world counts this much more: whoever only follows the story gets there with some other things, and doesn't have to go looking for every last one. */
export const FARTHER = 1.5;
/** What it says on board and outside when the meter is full: where the portal is. The small world is not mentioned before she has found it. */
export const AWAY = (game) => (game.noted('o_world') ? 'The portal is on Matti\u2019s World, at its highest place' : 'The portal won\u2019t open here, because it has to be farther out');
/** Tern 2 can fly all the way out to the small world once the satellite dish is turned around and the three outlets are clear again. Whoever has found Matti already has been there, and that stays as it is */
export const OPEN = (game) => !!(game.noted('mat_found') || (game.noted('dish') && game.noted('o_ice')));
