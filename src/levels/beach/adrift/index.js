import { Board } from './board.js';
import { Float } from './float.js';
import { Weed } from './weed.js';
import { Bottle, Sponge } from './washed.js';

/** What there is to find in the sea and along it without an air bubble. See LEVEL3.md, "Adrift" */
export function adrift(level) { const G = level.game; if (G.noted('kn')) G.pockets.add('rope'); /* who freed the turtle before there was a use for the rope */ const b = (level.board = new Board(level)); return [b, new Float(level, b), new Weed(level, b), new Sponge(level), new Bottle(level, b)]; }
