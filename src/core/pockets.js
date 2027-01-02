// What the cat keeps from one level to the next, and from one visit to the next: a cookie with a short list of names in it.

/** Everything that can be kept. Each has a picture in index.html, `i-` and its name here. `plain`: a small thing that is only in the lists, and beside the meter just for the moment when it is found. */
export const KEEPSAKES = {
  collar: { name: 'Gold collar', about: 'From the chest in the round tower' },
  key: { name: 'Gold key', about: 'It fits the old round tower' },
  card: { name: 'Honorary penguin', about: 'Sprint on snow and press C to slide on your belly' },
  scarf: { name: 'Red scarf', about: 'Much too big, and very warm' },
  hat: { name: 'Santa hat', about: 'From the tree with the candles' },
  pup: { name: 'A fox pup', about: 'Goes wherever you go, and answers when you press M' },
  anole: { name: 'A silver key anole', about: 'Rides on your back. Stand in front of a wall and click, and it climbs up. Press M and it opens its throat fan' },
  kevin: { name: 'Kevin', about: 'Runs circles around you, and answers when you press M' },
  pin: { name: 'Summit pin', about: 'The Tooth, 2,158 metres' },
  quartz: { name: 'A rock crystal', about: 'You can see your paw through it' }, // from the warm rock in the Alps
  sock: { name: 'A grey sock', about: 'Still smells of squirrel, and somebody must have the other one' },
  whistle: { name: 'A brass whistle', about: 'From the railway, and it hung under Urs\u2019s roof', plain: true }, // levels/alps/whistle.js, fetched by the lizard
  thimble: { name: 'A silver thimble', about: 'The jackdaws took it, and the lizard got it back', plain: true }, // levels/farm/thimble.js
  loco: { name: 'A tin locomotive', about: 'The long-nosed kind, with a key in its side. It was under somebody’s floor', plain: true }, // levels/alps/under.js
  wood: { name: 'A wooden cat', about: 'Carved by Urs, who took eleven years over the ears' },
  fox: { name: 'A wooden fox', about: 'Also by Urs. It looks as if it is stepping onto a train' },
  letter: { name: 'A letter from Urs', about: 'It came through the ring of ice to Salt Cay' },
  glass: { name: 'Blue sea glass', about: 'The sea took a long time over it' },
  straw: { name: 'A straw hat', about: 'Plaited in the South District, out of strips you caught' },
  cap: { name: 'A tweed cap', about: 'From the hay in the barn. It has two holes, just right for your ears' },
  wreath: { name: 'A wreath of sea pinks', about: 'It was lying beside the old bell' },
  pearl: { name: 'A pink pearl', about: 'Rolled out of an old conch' },
  crystal: { name: 'A salt crystal', about: 'Press M near a donkey, because they can smell it' },
  six: { name: 'The double six', about: 'It fell out of a drum, so somebody is one domino short' },
  robot: { name: 'Lint', about: 'It keeps the air ducts clean, and answers when you press M' }, // from the ship. Its picture is in levels/ship/robot.js
  tuft: { name: 'A tuft of fur', about: 'Cream and gray. You haven’t met anybody with fur like that', plain: true }, // from the small world outside, levels/planet/yarn.js
  seedhead: { name: 'A seed head', about: 'From Matti’s World, and full of seeds', plain: true }, // levels/planet/seeds.js puts it there, levels/ship/pale.js takes it out
  bubble: { name: 'An air bubble maker', about: 'Puts a bubble of air around you that you can breathe in. For spacewalks, and anywhere else without air' }, // from outside that ship; with it, src/levels/beach/dive opens
  cog: { name: 'A small cogwheel', about: 'On a piece of blue tape, with one part left over', plain: true }, // from the ship as well, its picture is in levels/ship/song.js
  health: { name: 'Your health certificate', about: 'Signed by Dr. Sen, who says the cat is healthy', plain: true }, // from the laboratory of the ship, levels/ship/sen.js
  hock: { name: 'A smoked ham hock', about: 'From the market. It smells of smoke, and it keeps all winter', plain: true }, // levels/market/scale.js, and levels/ship/ham.js takes it out
  lei: { name: 'An old coin', about: 'Fifty old lei, from a tin at the market. Nobody takes them any more', plain: true }, // levels/market/under/finds.js, and somebody in Provincetown is glad of it: levels/town/pals.js
  flyer: { name: 'A card for tonight\u2019s show', about: 'Anita Nap and Flo Tide, nine o\u2019clock, upstairs at the Post Office Cafe', plain: true }, // from the sidewalk in Provincetown, levels/town/drag.js
  whales: { name: 'Nell\u2019s whale card', about: 'Six humpback whales, and the tails you can tell them by', plain: true }, // from the whale watch in Provincetown, levels/town/whalewatch.js
  ribbon: { name: 'The blue ribbon', about: 'For the long round, on the back of a baby donkey', plain: true },
  tag: { name: 'A luggage tag', about: 'From Grand Turk to Salt Cay, once round the island' },
  dollar: { name: 'A sand dollar', about: 'Dug out of the sand, all in one piece', hung: 'With five little teeth inside. It hangs on one of the four strings beside Mr. Lightbourne\u2019s chair, and it is still yours', plain: true },
  conch: { name: 'A queen conch shell', about: 'You can hear the sea in it', hung: 'Nobody ate this one. It hangs on one of the four strings beside Mr. Lightbourne\u2019s chair, and it is still yours', plain: true },
  bean: { name: 'A sea bean', about: 'It drifted here from a rain forest far away', hung: 'From a river in South America. Good to chew on when you are small. It hangs on one of the four strings beside Mr. Lightbourne\u2019s chair, and it is still yours', plain: true },
  neck: { name: 'The neck of an old bottle', about: 'With the stopper still in it', hung: 'From one of the salt ships. It hangs on one of the four strings beside Mr. Lightbourne\u2019s chair, and it is still yours', plain: true },
  float: { name: 'A glass float', about: 'It held up a fishing net once, and some of the sea has got in', plain: true }, // adrift off Salt Cay, levels/beach/adrift, and good for something in the Alps: levels/alps/melt.js
  sponge: { name: 'A sponge', about: 'From the bottom of the sea, and soft when it is wet', plain: true }, // the same, and the market: levels/market/wide/chest.js
  rope: { name: 'An old rope', about: 'It was around a turtle, and now it isn\u2019t', plain: true }, // levels/beach/dive/knot.js, and the farm: levels/farm/tug.js
  earclip: { name: 'A silver ear clip', about: 'From behind the stones, fetched by a lizard', plain: true },
  spellbook: { name: 'An old spellbook', about: 'From the old rooms under the honey. There is a ball of yarn on the front', plain: true },
  thread: { name: 'The thread', about: 'A spell. Press T, and a ball of yarn leads you to something new. It knows secrets as well', plain: true },
  orb: { name: 'The orb', about: 'A spell. Press G, and a ball of light goes around you. Press G again, and it goes out', plain: true }, // from the caverns of the small world, levels/planet
};
/** What the man in the hut remembers: how far his story has got, how far his second carving, and which finds he has already talked about. See urs.js. */
export const CHAPTERS = ['met', 'knees', 'story', 'ears'], SECOND = ['block', 'legs', 'tail'];
/** And a few things that happen only once: the cat has sat on his knees, he has promised to go home and write, he has said goodbye at the portal, he has asked it to stay. */
const MOMENTS = ['lap', 'promise', 'bye', 'stay', 'calf']; /* calf: levels/beach/tails.js */
/** The pieces of history Mr. Lightbourne has told on Salt Cay, in his order, and before them his name. See tales.js. */
export const TALES = ['a_salt', 'a_rake', 'a_cart', 'a_bags', 'a_fish', 'a_name', 'a_sail', 'a_free', 'a_big', 'a_sun', 'a_guns', 'a_fair', 'a_flag', 'a_wind', 'a_whale', 'a_film', 'a_end'];
export const REMEMBERED = { ...KEEPSAKES, ...Object.fromEntries([...CHAPTERS, ...SECOND, ...MOMENTS, 'elder', ...TALES].map((k) => [k, true])) };

const NAME = 'catexplorer_pockets', DAYS = 400; // the longest a browser will keep a cookie
/** The cookie is only for the folder the game is in, so the rest of the website never sees it. */
const path = () => new URL(import.meta.env.BASE_URL, location.href).pathname.replace(/(.)\/$/, '$1');

// Safari throws away cookies written by a page after seven days, so there is a second copy of everything in the browser's storage
/** Both copies of a short text: [from the cookie, from the storage]. */
export function recall(name) { const c = document.cookie.split('; ').find((k) => k.startsWith(name + '=')); let kept; try { kept = localStorage.getItem(name); } catch { /* storage is switched off */ } return [c?.slice(name.length + 1) || '', kept || '']; }
/** Writes both. An empty text removes them. A browser refuses a cookie of more than 4096 letters without a word, and the old one would stay and count: so a long text is only kept in the storage. The cookies of all levels travel together with every request, and that has a limit as well: so not much in each */
export function store(name, text) {
  const fits = text && name.length + text.length < 1800; document.cookie = `${name}=${fits ? text : ''}; Max-Age=${fits ? DAYS * 86400 : 0}; Path=${path()}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  try { if (text) localStorage.setItem(name, text); else localStorage.removeItem(name); } catch { /* the cookie will have to do */ }
}

/** What the list says about a thing. Four of them say something else once Mr. Lightbourne has tied them to his strings, see levels/beach/wide/finds.js */
export const aboutIt = (k) => { const q = KEEPSAKES[k]; return q.hung && recall('catexplorer_level_beach').some((t) => t.split('.').includes('+bf_' + k)) ? q.hung : q.about; };

/** A list of names that is still there next time. `all` has every name that may be in it. Names it does not know stay in the saved copy, they may be from a newer version: so never change or remove a name that people may have saved. */
export class Pockets {
  constructor(name = NAME, all = KEEPSAKES) { this.name = name; this.all = all; const saved = [...new Set(recall(name).flatMap((text) => text.split('.')))].filter((k) => /^\w+$/.test(k)); this.list = saved.filter((k) => all[k]); this.rest = saved.filter((k) => !all[k]); if (saved.length) this.#save(); }
  has(id) { return this.list.includes(id); }
  /** True if it was not there yet. */
  add(id) { if (!this.all[id] || this.has(id)) return false; this.list.push(id); this.#save(); return true; }
  remove(id) { this.list = this.list.filter((k) => k !== id); this.#save(); }
  empty() { this.list = []; this.rest = []; this.#save(); }
  #save() { store(this.name, [...this.list, ...this.rest].join('.')); }
}
/** How often something has happened, by name, and still there next time. For example back-3.idle-5 */
export class Tally {
  constructor(name) { this.name = name; this.n = {}; const [cookie, copy] = recall(name); for (const k of (cookie || copy).split('.')) { const m = /^(\w+)-(\d+)$/.exec(k); if (m) this.n[m[1]] = +m[2]; } }
  count(k) { return this.n[k] || 0; }
  add(k) { this.set(k, this.count(k) + 1); }
  set(k, n) { this.n[k] = n; store(this.name, Object.entries(this.n).map(([k, n]) => `${k}-${n}`).join('.')); }
  empty() { this.n = {}; store(this.name, ''); }
}
