import { shared } from '../world/materials.js';


// The buddies: everybody the cat has won over for good, and who of them comes along today. She chooses on the pause screen, and the choice is kept with the other settings.
// Two can come along at a time. Whoever is called third takes the place of the one who has been along the longest. What two of them do with each other is in entities/pairs.js.
//
// To add one:
//  1. pockets.js, KEEPSAKES: a find with the same short name, and its picture `i-<name>` in index.html. Whoever has the find has the buddy, so all it takes to win it is game.keep('<name>')
//  2. BUDDIES, right here: one entry, and what it does with each of the others: entities/pairs.js
//  3. a class for it, like Pup in entities/pup.js, with a `group`, and a Stance as `stand` if it walks on its own feet: entities/follower.js gives it the walking. The game keeps the one there is as game.<name>, and calls: join() at the start of a level, come() when it is called in the middle of one, leave() when it is sent home, update(dt). `on` says whether it goes with the cat

/**
 * `line` stands next to its picture on the pause screen. `load` brings its class.
 * `needs`: things in a level's list that cannot be done without it, and what the list says about them meanwhile.
 */
export const BUDDIES = {
  pup: { name: 'The fox pup', line: 'From the den in the old wood', load: async () => (await import('../entities/pup.js')).Pup, needs: { hunt: 'Bring the pup along for this. Press Esc' } },
  anole: { name: 'The silver key anole', line: 'From the big stone on Little Bluff', load: async () => (await import('../entities/anole.js')).Anole },
  kevin: { name: 'Kevin', line: 'From under a table at the market', load: async () => (await import('../entities/kevinBuddy.js')).Kevin },
  robot: { name: 'Lint', line: 'From behind the air vent on the Kittiwake', load: async () => { const m = await import('../levels/ship/robot.js'); await m.load(); return m.Robot; } },
};
/** How many can come along at the same time. */
export const MOST = 2;

export class Buddies {
  constructor(game) { this.game = game; this.all = Object.keys(BUDDIES); }
  /** The ones she has. */
  get list() { return this.all.filter((k) => this.game.pockets.has(k)); }
  /** The ones who go with her, whoever has been along the longest first. Nobody stays at home unless she has said so, or unless there are too many: then the ones found last come along. */
  get crew() { const S = this.game.settings, P = this.game.pockets.list, since = (k) => { const i = (S.crew || []).indexOf(k); return i < 0 ? P.indexOf(k) - 100 : i; }; return this.list.filter((k) => S.buddies?.[k] !== false).sort((a, b) => since(a) - since(b)).slice(-MOST); }
  /** She has it, and it goes with her. */
  along(k) { return this.game.pockets.has(k) && this.crew.includes(k); }
  /** Those on four legs of their own who are with her right now. */
  get pack() { return this.all.map((k) => this.game[k]).filter((b) => b?.on && b.trail && b.group.visible); }
  /** She has it, and it stays at home. */
  home(k) { return !!BUDDIES[k] && this.game.pockets.has(k) && !this.along(k); }
  /** What the list of things to play with says about something that cannot be done today, because somebody is at home. */
  hint(id) { for (const k of this.all) if (BUDDIES[k].needs?.[id] && this.home(k)) return BUDDIES[k].needs[id]; return ''; }

  /** Takes it along from now on, or leaves it at home. On the pause screen that waits until she plays on, see settle(). */
  choose(k, on) {
    const G = this.game, S = G.settings, was = this.crew.filter((o) => o !== k), crew = (on ? [...was, k] : was).slice(-MOST), goes = was.filter((o) => !crew.includes(o)); S.crew = crew; S.buddies = { ...S.buddies, [k]: on }; for (const o of goes) S.buddies[o] = false;
    G.save(); G.hud.pockets(G.pockets.list); if (G.state === 'pause') return; this.settle(); this.#pairs(); if (goes.length) this.tell = { t: 5.2, text: `Two can come along at a time. ${BUDDIES[goes[0]].name} has gone home for now` };
  }
  /** Forgets who stays at home. */
  forget() { delete this.game.settings.buddies; delete this.game.settings.crew; this.game.save(); }
  /** Everybody who has been called comes, and everybody who has been sent home goes. */
  settle() { let n = 0; for (const k of this.all) { const b = this.game[k]; if (!b || !this.game.pockets.has(k) || b.on === this.along(k)) continue; if (b.on) b.leave(); else { b.come(); if (b.gone > 0) b.gone += 0.7 * n++; } } } // one after the other

  /** Makes them all while the level loads, those at home too, so that nothing has to be fetched later on. */
  async load() { this.game.settings.crew = this.crew; await this.#pairs(); for (const k of this.list) { const b = (this.game[k] ||= new (await BUDDIES[k].load())(this.game)); if (this.along(k)) b.join(); } }
  async #pairs() { if (this.list.length) this.pairs ||= new (await import('../entities/pairs.js')).Pairs(this.game); }
  update(dt) {
    let n = 0; const P = shared.uPals.value; for (let i = 0; i < this.all.length; i++) { const b = this.game[this.all[i]]; if (!b) continue; b.update(dt); if (b.stand && b.group.visible && n < P.length) { const p = b.group.position; P[n++].set(p.x, p.y, p.z, 1); } } // whoever walks on its own feet presses the grass down
    while (n < P.length) P[n++].w = 0;
    this.pairs?.update(dt); if (this.tell && this.game.state === 'play' && (this.tell.t -= dt) < 0) { this.game.hud.hint(this.tell.text, 5); this.tell = null; }
  }
  /** Something has made a loud noise, 0 to 1. Some of them mind. */
  noise(loud = 1) { for (const k of this.all) this.game[k]?.startle?.(loud); }

  /** For the pause screen: a row for each one she has. As long as there is nobody, there is nothing to see. */
  rows() {
    const L = this.list; return !L.length ? '' : `<h3>Who comes along</h3>${L.length > MOST ? '<p class="small">Two can come along at a time</p>' : ''}<div class="cats buddies">${L.map((k) => `<button data-buddy="${k}" role="switch"><svg viewBox="0 0 120 120" aria-hidden="true"><use href="#i-${k}"/></svg><span><b>${BUDDIES[k].name}</b><small>${BUDDIES[k].line}</small></span><em aria-hidden="true"></em><i aria-hidden="true"></i></button>`).join('')}${this.gears.map((g, i) => `<button data-gear="${i}" role="switch"><svg viewBox="0 0 120 120" aria-hidden="true">${g.icon || `<rect x="14" y="44" width="92" height="32" rx="7" fill="#b9bcc0"/><rect x="18" y="54" width="84" height="12" rx="3" fill="#6d3f22"/><g fill="#1c120b">${[24, 36, 48, 60, 72, 84].map((x) => `<rect x="${x}" y="56" width="8" height="8"/>`).join('')}</g>`}</svg><span><b>${g.name}</b><small>${g.from || 'Found on the ship'}</small></span><em aria-hidden="true"></em><i aria-hidden="true"></i></button>`).join('')}</div>`;
  }
  /** Something one of them carries about here, which can go into her pocket instead */
  get gear() { return this.game.level?.company?.gear || null; }
  /** All of these. The horn goes along into every level, see entities/kevinHorn.js. One of them that knows how to change itself has `flip` */
  get gears() { return [this.gear, this.game.kevin?.horn?.gear].filter(Boolean); }
  /** Makes the rows work. `then` is called after every change. */
  wire(screen, then) {
    const all = [...screen.querySelectorAll('[data-buddy]')], mark = () => { for (const b of all) { const on = this.along(b.dataset.buddy); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.querySelector('em').textContent = on ? 'Comes along' : 'Stays home'; } }; mark(); for (const b of all) b.onclick = () => { const k = b.dataset.buddy; this.choose(k, !this.along(k)); mark(); then?.(); };
    for (const g of screen.querySelectorAll('[data-gear]')) { const now = () => this.gears[g.dataset.gear], show = () => { const k = now(); g.classList.toggle('on', k.on); g.setAttribute('aria-checked', k.on); g.querySelector('em').textContent = k.on ? k.yes : k.no; }; show(); g.onclick = () => { const k = now(), C = this.game.level.company; if (k.flip) k.flip(); else C.carries = !C.carries; show(); then?.(); }; }
  }
}
