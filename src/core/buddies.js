// The buddies: everybody the cat has won over for good, and who of them comes along today. She chooses on the pause screen, and the choice is kept with the other settings.
//
// To add one:
//  1. pockets.js, KEEPSAKES: a find with the same short name, and its picture `i-<name>` in index.html. Whoever has the find has the buddy, so all it takes to win it is game.keep('<name>')
//  2. BUDDIES, right here: one entry
//  3. a class for it, like Pup in entities/pup.js. The game keeps the one there is as game.<name>, and calls: join() at the start of a level, come() when it is called in the middle of one, leave() when it is sent home, update(dt). `on` says whether it goes with the cat

/**
 * `line` stands next to its picture on the pause screen. `load` brings its class.
 * `needs`: things in a level's list that cannot be done without it, and what the list says about them meanwhile.
 */
export const BUDDIES = {
  pup: { name: 'The fox pup', line: 'From the den in the old wood', load: async () => (await import('../entities/pup.js')).Pup, needs: { hunt: 'Bring the pup along for this. Press Esc' } },
  anole: { name: 'The silver key anole', line: 'From the big stone on Little Bluff', load: async () => (await import('../entities/anole.js')).Anole },
};

export class Buddies {
  constructor(game) { this.game = game; this.all = Object.keys(BUDDIES); }
  /** The ones she has. */
  get list() { return this.all.filter((k) => this.game.pockets.has(k)); }
  /** She has it, and it goes with her. Nobody stays at home unless she has said so. */
  along(k) { return this.game.pockets.has(k) && this.game.settings.buddies?.[k] !== false; }
  /** She has it, and it stays at home. */
  home(k) { return !!BUDDIES[k] && this.game.pockets.has(k) && !this.along(k); }
  /** What the list of things to play with says about something that cannot be done today, because somebody is at home. */
  hint(id) { for (const k of this.all) if (BUDDIES[k].needs?.[id] && this.home(k)) return BUDDIES[k].needs[id]; return ''; }

  /** Takes it along from now on, or leaves it at home. On the pause screen that waits until she plays on, see settle(). */
  choose(k, on) { const G = this.game; G.settings.buddies = { ...G.settings.buddies, [k]: on }; G.save(); G.hud.pockets(G.pockets.list); if (G.state !== 'pause') this.settle(); }
  /** Forgets who stays at home. */
  forget() { delete this.game.settings.buddies; this.game.save(); }
  /** Everybody who has been called comes, and everybody who has been sent home goes. */
  settle() { for (const k of this.all) { const b = this.game[k]; if (!b || !this.game.pockets.has(k) || b.on === this.along(k)) continue; if (b.on) b.leave(); else b.come(); } }

  /** Makes them all while the level loads, those at home too, so that nothing has to be fetched later on. */
  async load() { for (const k of this.list) { const b = (this.game[k] ||= new (await BUDDIES[k].load())(this.game)); if (this.along(k)) b.join(); } }
  update(dt) { for (let i = 0; i < this.all.length; i++) this.game[this.all[i]]?.update(dt); }

  /** For the pause screen: a row for each one she has. As long as there is nobody, there is nothing to see. */
  rows() {
    const L = this.list; return !L.length ? '' : `<h3>Who comes along</h3><div class="cats buddies">${L.map((k) => `<button data-buddy="${k}" role="switch"><svg viewBox="0 0 120 120" aria-hidden="true"><use href="#i-${k}"/></svg><span><b>${BUDDIES[k].name}</b><small>${BUDDIES[k].line}</small></span><em aria-hidden="true"></em><i aria-hidden="true"></i></button>`).join('')}</div>`;
  }
  /** Makes the rows work. `then` is called after every change. */
  wire(screen, then) {
    for (const b of screen.querySelectorAll('[data-buddy]')) { const k = b.dataset.buddy, mark = () => { const on = this.along(k); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.querySelector('em').textContent = on ? 'Comes along' : 'Stays home'; }; mark(); b.onclick = () => { this.choose(k, !this.along(k)); mark(); then?.(); }; }
  }
}
