// What the cat keeps from one level to the next, and from one visit to the next: a cookie with a short list of names in it.

/** Everything that can be kept. Each has a picture in index.html, `i-` and its name here. */
export const KEEPSAKES = {
  collar: { name: 'Gold collar', about: 'From the chest in the round tower' },
  key: { name: 'Gold key', about: 'It fits the old round tower' },
  card: { name: 'Honorary penguin', about: 'Sprint on snow and press C to slide on your belly' },
  scarf: { name: 'Red scarf', about: 'Much too big, and very warm' },
  hat: { name: 'Santa hat', about: 'From the tree with the candles' },
  pup: { name: 'A fox pup', about: 'Goes wherever you go. Press M and it answers' },
  pin: { name: 'Summit pin', about: 'The Tooth, 2,158 metres' },
  sock: { name: 'A grey sock', about: 'Still smells of squirrel. Somebody must have the other one' },
  wood: { name: 'A wooden cat', about: 'Carved by Urs. The ears took eleven years' },
};
/** What the man in the hut remembers: how far his story has got, and which finds he has already talked about. See urs.js. */
export const CHAPTERS = ['met', 'knees', 'story', 'ears'], REMEMBERED = { ...KEEPSAKES, ...Object.fromEntries(CHAPTERS.map((k) => [k, true])) };

const NAME = 'catexplorer_pockets', DAYS = 400; // the longest a browser will keep a cookie
/** The cookie is only for the folder the game is in, so the rest of the website never sees it. */
const path = () => new URL(import.meta.env.BASE_URL, location.href).pathname.replace(/(.)\/$/, '$1');

/** A list of names that is still there next time. `all` has every name that may be in it. */
export class Pockets {
  // Safari throws away cookies written by a page after seven days, so there is a second copy in the browser's storage
  constructor(name = NAME, all = KEEPSAKES) { this.name = name; this.all = all; const names = (text) => (text || '').split('.').filter((k) => all[k]), c = document.cookie.split('; ').find((k) => k.startsWith(name + '=')); let kept; try { kept = localStorage.getItem(name); } catch { /* storage is switched off */ } this.list = [...new Set([...names(c?.slice(name.length + 1)), ...names(kept)])]; if (this.list.length) this.#save(); }
  has(id) { return this.list.includes(id); }
  /** True if it was not there yet. */
  add(id) { if (!this.all[id] || this.has(id)) return false; this.list.push(id); this.#save(); return true; }
  remove(id) { this.list = this.list.filter((k) => k !== id); this.#save(); }
  empty() { this.list = []; this.#save(); }
  #save() {
    const text = this.list.join('.'); document.cookie = `${this.name}=${text}; Max-Age=${text ? DAYS * 86400 : 0}; Path=${path()}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    try { if (text) localStorage.setItem(this.name, text); else localStorage.removeItem(this.name); } catch { /* the cookie will have to do */ }
  }
}
