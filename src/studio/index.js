// "Your own cat": a third cat to play, made after a picture. Until it is ready for everybody, main.js loads this on the test server only.
import { CATS } from '../core/chooser.js';
import { putOwn } from '../entities/ownCat.js';
import { dropCat } from '../entities/catModel.js';
import { tidy } from './recipe.js';
import { Screen } from './screen.js';
import './studio.css';

const KEEP = 'catexplorer.own';
/** The name of the third cat in CATS, LOOKS and FACES. */
export const OWN = 'own';

export class Studio {
  constructor(game) { this.game = game; this.screen = new Screen(this); try { const r = JSON.parse(localStorage.getItem(KEEP)); if (r?.v === 1) { this.recipe = tidy(r); this.#enter(); } } catch { /* she can be made again */ } }
  /** Among the cats to choose from, a little of Cali and a little of Tabby. */
  #enter() { putOwn(OWN, this.recipe); CATS[OWN] = { name: this.recipe.name || 'Your cat', line: 'Your very own.', gift: 'A little faster, and a little more fulfillment', run: 1.04, jump: 1.025, joy: 1.12, pounds: { slim: 8.3, medium: 10, stout: 13.4 }[this.recipe.build] }; }
  get on() { return this.screen.on; }
  get has() { return !!this.recipe; }
  /** Keeps a recipe, in this browser only, and puts the cat into the level. */
  save(recipe) { this.recipe = tidy(recipe); try { localStorage.setItem(KEEP, JSON.stringify(this.recipe)); } catch { /* then she stays until the page is closed */ } dropCat(OWN); this.#enter(); this.game.cast(OWN); }
  forget() { this.recipe = null; try { localStorage.removeItem(KEEP); } catch { /* nothing to forget */ } this.game.uncast(OWN); delete CATS[OWN]; dropCat(OWN); }
  /** @param done called when the player comes back, with true if there is a new cat */
  open(done) { this.screen.open(done); }
  /** While the screen is open, instead of the pictures of the pause screen. */
  draw(dt) { this.screen.draw(dt); }
}
