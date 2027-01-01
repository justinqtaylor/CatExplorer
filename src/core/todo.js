// The list of what there is to do (Tab): what stands together in it, and the small picture in front of each thing.
// A group is a place: [name, 'id:picture id:picture …', [[x, z], …]]. A level with many things shows one place at a time, and the places
// with coordinates open by themselves when she is near. A thing that is in no group needs `area`, or it stands under "Elsewhere".
import { AWARD_COUNT } from './awards.js';

const GROUPS = {
  farm: [
    ['The cottage', 'yarn:toy pots:toy nap:nap dog:animal doors:house friend:nap lap:nap shelves:toy'],
    ['The barn and the yard', 'mice:animal rope:toy hay:toy box:toy scratch:toy high:high babies:animal naps:nap'],
    ['Out in the fields', 'butterflies:animal sheep:ride river:toy fish:animal crows:animal'],
    ['By the sea', 'tower:high rats:animal puffins:animal'],
  ],
  alps: [
    ['The hut', 'urs:person lap:nap milk:food cuckoo:sound cheese:food crockery:toy bells:sound friend:nap'],
    ['Around the hut', 'door:house icicles:snow washing:toy horn:sound sledge:ride snowball:snow naps:nap'],
    ['In the snow', 'ermine:animal powder:snow tracks:snow trees:snow slide:ride'],
    ['Farther out', 'wood:find summit:high secrets:find penguins:animal belly:ride'],
  ],
  market: [
    ['At the stalls', 'favors:person chestnuts:food wool:toy parcels:toy cheese:food top:toy plate:toy glass:toy'],
    ['Around the huts', 'kevin:animal tries:find corners:find counters:find tomb:house cans:toy snow:snow'],
    ['A quiet moment', 'stories:person friend:nap naps:nap'],
  ],
  beach: [
    ['Around the Brown House', 'elder:person finds:find mosaic:look lostchick:animal cart:ride terns:animal wall:water rug:toy quilt:nap nest:house hammock:nap friend:nap willy:person', [[28, 14]]],
    ['Balfour Town and the dock', 'bell:sound rooster:animal divers:person reef:food reefporch:high ajar:house chips:food boat:water cricket:toy evening:sound', [[95, 5], [-60, -45], [-96, 34], [180, 200]]],
    ['The White House and the school', 'salt:house sill:nap piano:sound rocker:ride chest:find high:high raker:house school:house', [[-860, 20], [-650, 0], [-531, 24]]],
    ['Pirates Hideaway', 'yard:find pool:water screen:look spices:toy fan:ride mirror:look carvings:toy store:food weaver:person', [[-1467, 130], [-1292, 372]]],
    ['The airport', 'groceries:person runway:animal longround:ride flight:ride bag:nap counter:toy scale:toy truck:house', [[480, 995], [677, 1283]]],
    ['The power station and the south', 'sailcart:ride warm:nap spot:nap conchs:toy spit:water ray:animal flamingos:animal', [[-1795, 150], [-1991, 8], [-1599, 902], [-3100, 330]]],
    ['Little Bluff and the north', 'anole:animal bucket:food sloop:water kite:toy turks:toy foal:animal lookout:high marks:look blowhole:water', [[540, -40], [142, 1885], [640, 2050], [1985, 2972]]],
    ['Beaches and salt ponds', 'glass:find dig:find hermits:animal crabs:animal pools:water turtle:animal whale:look shore:find ponds:water waders:animal crystals:find'],
    ['All over the island', 'errand:person donkey:ride calf:animal well:water lizards:animal hunt:animal strays:animal heels:animal nests:find horns:sound wash:toy dust:toy scrub:find company:find places:look naps:nap'],
  ],
};

const ICONS = {
  toy: '<circle cx="12" cy="12" r="8.2"/><path d="M5.2 8.2c4.5 .8 9.8 4.2 12 9.300M8.6 4.700c4.6 1.4 9.2 5.4 11 9.600M4 13.600c3 .5 6 2.5 7.5 6.5"/>',
  animal: '<g fill="currentColor" stroke="none"><ellipse cx="5.2" cy="11" rx="2" ry="2.7"/><ellipse cx="9.5" cy="6.6" rx="2.1" ry="2.9"/><ellipse cx="14.5" cy="6.6" rx="2.1" ry="2.9"/><ellipse cx="18.8" cy="11" rx="2" ry="2.7"/><path d="M12 11.500c-3 0-5.7 3.3-5.7 5.8 0 1.8 1.3 2.7 2.8 2.7 1.2 0 1.9-.6 2.9-.6s1.7.6 2.9.6c1.5 0 2.8-.9 2.8-2.7 0-2.5-2.7-5.8-5.7-5.800z"/></g>',
  person: '<circle cx="12" cy="7.6" r="3.9"/><path d="M4.2 20.200c.5-4.6 3.7-6.9 7.8-6.900s7.3 2.3 7.8 6.9"/>',
  nap: '<path d="M19.8 14.300A8.3 8.3 0 1 1 9.7 4.200a6.6 6.6 0 0 0 10.1 10.100z"/>',
  high: '<path d="M3.5 19.500h5.200v-5h5.200v-5h5.200M15.5 6l3.6-2.800L21 7.3"/>',
  find: '<circle cx="10.3" cy="10.3" r="6.3"/><path d="M15 15l5.5 5.5"/>',
  ride: '<circle cx="12" cy="12" r="8.3"/><circle cx="12" cy="12" r="2"/><path d="M12 3.700V10M12 14v6.300M3.7 12H10M14 12h6.3"/>',
  water: '<path d="M3 9c3-3 6-3 9 0s6 3 9 0M3 15.500c3-3 6-3 9 0s6 3 9 0"/>',
  house: '<path d="M3.5 11.500L12 4l8.5 7.500M6 9.800V20h12V9.800M10 20v-5.500h4V20"/>',
  food: '<path d="M3 12c3-5 9.5-6.3 14-1.200L21 7v10l-4-3.800C12.5 18.3 6 17 3 12z"/><path d="M7.7 10.900v.1"/>',
  sound: '<path d="M9 17.500V5.500L19 3.500v12"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>',
  look: '<path d="M2.5 12c4.7-7.5 14.3-7.5 19 0-4.7 7.5-14.3 7.5-19 0z"/><circle cx="12" cy="12" r="2.7"/>',
  snow: '<path d="M12 3v18M4.2 7.500l15.6 9M19.8 7.500l-15.6 9M9.5 4.500L12 7l2.5-2.500M9.5 19.500L12 17l2.5 2.5"/>',
  lock: '<rect x="5.5" y="11" width="13" height="9" rx="2"/><path d="M8.3 11V8a3.7 3.7 0 0 1 7.4 0v3"/>',
  done: '<path d="M5 12.800l4.6 4.500L19 7.2"/>',
};
const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[k] || ICONS.animal}</svg>`;
const safe = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), full = (a) => a.got >= a.cap;
/** So many things, and a level shows its places one at a time. */
const MANY = 30;

export class Todo {
  constructor(game) { this.game = game; this.page = 0; }
  /** The places of this level, with what is there: { name, at, list: [{ a, icon }] }. */
  groups(level = this.game.level) {
    const left = new Map(level.activities.filter((a) => !this.game.early(a)).map((a) => [a.id, a])), out = [], into = (name, at) => out.find((g) => g.name === name) || (out.push({ name, at, list: [] }), out.at(-1));
    for (const [name, ids, at] of level.groups || GROUPS[level.id] || []) { const g = into(name, at); for (const s of ids.split(' ')) { const [id, icon] = s.split(':'); if (left.has(id)) { g.list.push({ a: left.get(id), icon }); left.delete(id); } } }
    const none = !out.length; for (const a of left.values()) into(a.area || (none ? '' : 'Elsewhere')).list.push({ a, icon: a.icon || 'animal' }); return out.filter((g) => g.list.length);
  }
  /** Which place she is at. Far from all of them it is the last one, which is everywhere. */
  #here(groups) { const p = this.game.player.pos; let best = groups.length - 1, d = 520; groups.forEach((g, i) => { for (const [x, z] of g.at || []) { const k = Math.hypot(x - p.x, z - p.z); if (k < d) { d = k; best = i; } } }); return best; }
  /** The list opens, at the place where she is. */
  open() { this.page = this.#pages().here; }
  turn(n) { const l = this.#pages().list.length; if (l < 2) return false; this.page = (this.page + n + l) % l; return true; }
  #pages() {
    const G = this.game, groups = this.groups(), all = G.level.activities, places = groups.length > 1 && all.length > MANY, n = (l) => [l.filter((k) => full(k.a)).length, l.length];
    const list = places ? groups.map((g) => ({ name: g.name, n: n(g.list), groups: [g] })) : [{ name: 'To do', n: n(groups.flatMap((g) => g.list)), groups }], here = places ? this.#here(groups) : 0;
    if (G.pockets.list.length) list.push({ name: 'What you have found', finds: G.pockets.list, n: [G.pockets.list.length] }); return { list, places, here };
  }
  #card({ a, icon: k }, pal) {
    const G = this.game, done = full(a), got = Math.floor(a.got);
    return `<li class="${done ? 'full' : pal ? 'buddy' : a.got > 0 ? 'begun' : ''}"><span class="ring"${!done && got > 0 ? ` style="--p:${Math.min(100, (a.got / a.cap) * 100).toFixed(0)}"` : ''}>${icon(done ? 'done' : k)}</span><div><b>${safe(a.name)}</b>${done ? '' : `<small>${safe(G.buddies.hint(a.id) || a.hint)}${pal ? '. <em>Could come along with you</em>' : ''}</small>`}</div>${!done && got > 0 ? `<span class="part">${got}<i>/${a.cap}</i></span>` : ''}</li>`;
  }
  #group(g, titled, pal) {
    const G = this.game, shut = new Map(), open = [], over = []; for (const k of g.list) { if (pal(k.a)) continue; if (G.hides(k.a)) { const t = k.a.secret || 'Behind a closed door'; shut.set(t, (shut.get(t) || 0) + 1); } else (full(k.a) ? over : open).push(k); }
    // What she cannot know about yet is one card, however much there is. What is completed goes last
    const cards = [...open.map((k) => this.#card(k)), ...[...shut].map(([t, n]) => `<li class="hid"><span class="ring">${icon('lock')}</span><div><b>${n > 1 ? `${n} things not found yet` : 'Not found yet'}</b><small>${safe(t)}</small></div></li>`)], past = over.map((k) => this.#card(k)), ul = (l) => (l.length ? `<ul>${l.join('')}</ul>` : '');
    return cards.length || past.length ? `<section>${titled && g.name ? `<h3>${safe(g.name)}<small>${over.length} of ${g.list.length}</small></h3>` : ''}${ul(cards)}${ul(past)}</section>` : '';
  }
  html(kept) {
    const G = this.game, L = G.level, { list, places, here } = this.#pages(), i = Math.min(this.page, list.length - 1), at = list[i], all = L.activities, pal = (a) => L.toys.some((t) => t.id === a.id && t.buddy && !G.hides(a)) && !full(a), pals = at.finds ? [] : this.groups().flatMap((g) => g.list).filter((k) => pal(k.a));
    const nav = list.length < 2 ? '' : `<nav>${list.map((p, k) => `<div class="${k === i ? 'on' : ''}${p.n[1] && p.n[0] === p.n[1] ? ' over' : ''}"><b>${safe(p.name)}</b><small>${p.n[1] ? `${p.n[0]} of ${p.n[1]}` : p.n[0]}</small>${places && k === here ? '<em>You are here</em>' : ''}</div>`).join('')}</nav>`;
    const main = at.finds ? `<ul class="kept">${kept(at.finds)}</ul>` : (pals.length ? `<section class="pals"><ul>${pals.map((k) => this.#card(k, true)).join('')}</ul></section>` : '') + `<div class="cards" style="--n:${at.groups.length > 1 ? at.groups.length : 4}">${at.groups.map((g) => this.#group(g, !places, pal)).join('')}</div>`;
    return `<header><h2>Things to play with</h2><small>${safe(L.name)}</small><p><b>${all.filter(full).length}</b> of ${all.length} completed</p></header>${nav}<main>${main}</main><footer><span>Achievements: ${G.awards.list.length} of ${AWARD_COUNT}, see the menu</span>${list.length > 1 ? `<span><kbd>↑ ↓</kbd>or scroll for the next ${places ? 'place' : 'page'}</span>` : ''}<span><kbd>Tab</kbd>Close</span></footer>`;
  }
  get split() { return this.#pages().places; }
}
