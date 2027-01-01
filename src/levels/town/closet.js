// What hangs in the closets on Commercial Street. Whoever comes by first in PARTIES (folk.js) wears what is written there; everybody who comes under the same name after that takes the next outfit from here, and often in another figure as well, so no two people on the street are dressed alike.

const W = '#ece6d8', N = '#26364f', D = '#5d7fa6', P = '#9db4c9', K = '#c9b48c', C = '#e9e4d8', B = '#23262c', O = '#6b7350', R = '#b8493c';
/** Everything for men: [top or cloth, legs, shoes, the rest]. A name from fabric.js is a pattern, a # a color; `legs` may be a pattern as well */
const MEN = [
  ['ditsy', K, C], ['#f2efe6', 'lobsters', '#3a5a7a', { print: 'zip' }], ['seersucker', '#c96a52', '#7a4a32'], [N, '#e9dcc0', C, { two: '#e6b23e', cut: 'band', socks: W }],
  ['ferns', W, '#8a5a3a'], ['#c8d4c0', O, '#4a3a2c', { print: 'seal' }], ['seventies', D, '#c9a24a'], ['#e9e6df', '#33405a', '#e4e0d6', { two: '#b8493c', cut: 'sleeves', print: 'varsity', socks: W }],
  ['boats', '#3f5a80', C], [B, 'checker', B, { print: 'arcs', socks: W }], ['#d98a6a', P, W, { two: '#f0e4cf', cut: 'low' }], ['koi', '#e9dfc9', '#5a4a3a'],
  ['bretonRed', N, W], ['#8fa9b8', '#8a5a44', C, { print: 'oyster' }], ['terrazzo', '#3f7f8c', W], ['#e7c65a', N, W, { socks: W, two: N, side: true }],
  ['sunset', W, '#2c5a6a', { socks: '#f2c65a' }], ['#4a5a72', 'seersucker', '#8a5a3a', { print: 'smallW' }], ['leopard', B, B], ['#f1e9da', '#7a8f6a', '#a8683a', { two: N, cut: 'pocket' }],
  ['madras', '#e6dcc6', '#7a4a32'], ['#6f2f3f', K, C, { print: 'zipW', socks: W }], ['zigzag', '#d9cdb0', '#3a3a40'], ['#dfe6ea', '#d8705a', C, { print: 'light' }],
  ['mint', '#4a4f5c', W, { socks: W }], ['#2f6a5c', '#e7d9b8', '#6a4a34', { print: 'sealW' }], ['melons', '#4f8a6a', C], ['#f0d9c8', '#5a6a86', '#c0523f', { print: 'varsity' }],
  ['rugby', '#d9cba6', W, { socks: '#2c5a4c', two: '#e9d9a8' }], ['#9a86b4', '#efe9dc', W, { two: '#3f3a5c', cut: 'sleeves' }], ['daisies', D, W], ['#1f2f48', 'madras', C, { print: 'anchorW' }],
  ['cherries', '#b8493c', C], ['#e8e2d2', '#22262e', B, { print: 'pinktri', socks: B }], ['poppies', '#3a4a5e', '#8a5a3a'], ['#d9a08c', '#f0e9da', '#a8683a', { two: '#a8483c', cut: 'pocket' }],
  ['#3a6f96', K, '#e6e0d2', { print: 'varsityW' }], ['hibiscus', '#d9b25a', C], ['#eef0ea', 'boats', '#c0483c', { print: 'small' }], ['palms', '#3f7f76', C], ['#c7b6d4', D, W, { print: 'love', socks: W }], ['#b9cfd6', '#c8b48e', '#5a4636', { two: '#f4efe2', cut: 'low' }],
  ['shells', '#e9c9b4', W], ['#e07a4a', '#3a4656', W, { print: 'oysterW' }], ['lemons', '#f0eadb', '#3f6a8a'], ['#57614a', '#cdbb94', '#4a3a2c', { print: 'ptownW' }],
];
/** And for women */
const WOMEN = [
  ['ditsy', W, '#a8683a'], ['#f4efe4', '#b8553f', C, { print: 'light' }], ['cherries', N, '#c2343a'], ['#e9b7a8', P, W, { two: '#f6efe2', cut: 'low' }],
  ['ferns', '#e9dcc0', '#8a5a3a'], [N, '#e9e2d0', C, { print: 'varsityW' }], ['daisies', D, W], ['#c9dbd2', '#3f5a80', '#b98a5a', { print: 'seal' }],
  ['bretonRed', P, '#2a2a2e'], ['#f0c95a', '#3a4a6a', C], ['poppies', '#2f4a42', '#7a4a32'], ['#ded4ea', '#5a4a72', W, { print: 'love' }],
  ['seersucker', '#f0eadc', '#c9a24a'], [B, 'leopard', B], ['mint', W, '#5a8a86'], ['#a8473a', '#dcc9a0', '#6a4a34', { print: 'anchorW' }],
  ['melons', D, W], ['#eae6da', '#7f9a72', '#a8683a', { two: '#3f6a5a', cut: 'sleeves' }], ['terrazzo', '#2c3550', C], ['#86b4c0', '#efe6d2', '#8a5a3a', { print: 'zipW' }],
  ['seventies', '#4a3a34', '#a8683a'], ['#f2dcd2', 'gingham', '#c2343a'], ['koi', '#efe2cc', '#3a3a40'], ['#3f6f5e', '#e5c9a8', C, { print: 'arcs' }],
  ['leopard', B, '#a83a34'], ['#eceae2', '#d9a43a', W, { print: 'oyster' }], ['blush', P, W, { socks: W }], ['#5f4a78', '#d9d3c2', C, { print: 'smallW' }],
  ['boats', '#c8553f', W], ['#e2826a', '#f0ead9', '#b5823a'], ['zigzag', N, C], ['#b9c98a', '#4a4f66', W, { two: '#f4efe2', cut: 'band' }],
  ['madras', W, '#8a5a3a'], ['#f6f0e4', 'seersucker', '#3a5a7a', { print: 'heart' }], ['sunset', '#3f4a5c', '#d9b25a'], ['#d98fa8', D, W, { print: 'varsity' }],
  ['hibiscus', '#e9d9b8', '#c0583f'], ['#2f4f6a', '#c9b48c', W, { two: '#e9dcc0', cut: 'half' }], ['oranges', '#4f7f6a', C], ['palms', R, '#8a5a3a'], ['#f1e2b8', '#6a7a92', '#a8683a', { print: 'sun' }], ['lobsters', '#f0ece2', N],
  ['rainbow', B, W], ['#9fbfae', '#8a4a3a', '#e6dcc6'], ['shells', '#d98a72', C], ['#d9d6cc', '#34507a', R, { print: 'pinktri' }],
];
const SMALL = [
  ['lobsters', N, W], ['#f0c33f', '#3f6fa0', R, { print: 'seal', socks: W }], ['bretonRed', D, W], ['mint', '#4a5a72', '#e4e0d6'], ['#e9e4d4', '#c8553f', '#34507a', { two: '#2f6a9a', cut: 'sleeves', print: 'light' }], ['melons', P, '#4f8a6a'],
  ['boats', K, C], ['#e0705a', '#e6e0d0', '#3a4a5a', { print: 'smallW' }], ['sunset', '#34507a', W], ['cherries', '#e9e0d0', '#c2343a'], ['#8fc0c8', '#5a6a48', W, { print: 'sun' }], ['daisies', '#3f5a80', W],
];
const LISTS = { m: MEN, w: WOMEN, k: SMALL }, HATS = [['#b9a880', '#8c4a3a'], ['#e9e2d0', '#2f4a72'], ['#3a4a5a', '#3a4a5a'], ['#c65a44', '#c65a44'], ['#7a9a6a', '#e9dcc0'], ['#d8b24a', '#2a2e36'], ['#e4ddcb', '#7a3f6e'], ['#8fa6b8', '#e9e4d8']], STRAW = [['#e2cfa0', '#8a3a34'], ['#efe4c8', '#2f6a5a'], ['#cdb27a', '#2a2a2a'], ['#e8d8ae', '#c98a3c'], ['#d8c08c', '#34507a']];
/** Hair a second person with the same face may have. Those with a beard keep theirs */
const HAIR = { m: ['#2a1d15', '#6a4a2c', '#171418', '#7a5a38', '#4a3120'], w: ['#3a2418', '#8a5a34', '#17141a', '#7a3a24', '#a07844', '#5a3a28', '#b0566a'], k: ['#3a2418', '#a8783f', '#1a1518', '#6a4428'] }, BEARD = ['m2', 'm3', 'm5', 'm7', 'm9', 'm13'], STRAWS = ['m7', 'w6', 'w16'];

/** Who there is, the cuts that are seldom first. Beside each what is special about it: `open`: a shirt worn open, `long`: long trousers, `bibs`: overalls, `skirt`: a skirt or a dress */
const FIGS = { m: ['m10', 'm13', 'm11', 'm12', 'm14', 'm15', 'm2', 'm5', 'm8', 'm1', 'm6', 'm3', 'm9', 'm4', 'm7'], w: ['w10', 'w12', 'w13', 'w11', 'w14', 'w15', 'w17', 'w16', 'w2', 'w5', 'w8', 'w1', 'w9', 'w4', 'w7', 'w3', 'w6'], k: ['k4', 'k5', 'k2', 'k3', 'k1'] }, KIND = { m10: 'open', m14: 'open', w14: 'open', m12: 'long', w17: 'long', w5: 'long', m13: 'bibs', w13: 'bibs', w12: 'skirt', w16: 'skirt' };
const LONG = ['#4f6f96', '#33405a', '#8a9db4', '#c9b48c', '#5a5f4a', '#e6dcc6', '#2a2d34', '#7a5a44'], BIBS = ['#5d7fa6', '#3a4f72', '#c9a06a', '#a84f3c', '#e4dcc8', '#4f6a58'], SKIRTS = ['#e9dfca', 'ditsy', '#b8553f', '#33507a', 'daisies', '#5a7a5e', 'poppies', '#d9a43a', '#2a2d34', 'terrazzo'], UNDER = ['#f0ece2', '#2a2d34', '#e6b9a4', '#9fb9c6', '#f0ece2', '#c9543f', '#d9c9a0'], PLAIN = ['#f0e9da', '#26364f', '#c9543f', '#e6c15a', '#7f9a86', '#f0ece2', '#d99a8a', '#4a5a72'];
const BAGS = ['#e9dfc6', '#2f4a5f', '#a8583a', '#c9a24a', '#2a2a2e', '#5f7a5a', '#c9405f', '#e9e4d8'];
/** These take from the lists right away, so that the seldom cuts are on Commercial Street as well */
const EARLY = ['sixty', 'bun', 'mom', 'curls', 'blond', 'straw', 'fringe', 'girl', 'bucket', 'red', 'curls2', 'afro', 'pink2', 'bob3', 'kid', 'bob', 'cap2', 'mom3'];

export class Closet {
  constructor() { this.n = { m: 0, w: 0, k: 0 }; this.seen = new Map(EARLY.map((n) => [n, 1])); this.last = {}; }
  /** One after the other from a list, a list of its own for each kind of thing */
  #one(list, name) { const i = this.seen.get(name) || 0; this.seen.set(name, i + 1); return list[i % list.length]; }
  /** Who comes next under this name, and in what: [figure, clothes]. own: what the first one wears */
  next(fig, name, own) {
    const s = fig[0], first = !this.seen.get(name), times = (f) => this.seen.get('fig' + f) || 0; this.seen.set(name, 1); if (!LISTS[s]) return [fig, own]; if (!first) fig = FIGS[s].filter((f) => f !== this.last[s]).sort((a, b) => times(a) - times(b))[0]; this.last[s] = fig; this.seen.set('fig' + fig, times(fig) + 1); const n = ++this.n.all || (this.n.all = 1), carry = { ...((n * 7) % 16 < 7 || (s === 'k' && fig !== 'k4') ? { bag: this.#one(BAGS, 'bag') } : {}), ...(s !== 'k' ? { glass: (n * 5) % 12 < 5 } : {}) }; if (first) return [fig, { ...carry, ...own }];
    const L = LISTS[s], kind = KIND[fig], [top, legs, shoe, more] = L[this.n[s]++ % L.length], f = times(fig), [hat, band] = STRAWS.includes(fig) ? this.#one(STRAW, 'straw') : this.#one(HATS, 'hat'), color = (v, a, b) => (v[0] === '#' ? { [a]: v } : { [b]: v }), w = { ...color(top, 'top', 'cloth'), ...color(legs, 'legs', 'trunks'), shoe, hat, band, ...(BEARD.includes(fig) ? {} : { hair: HAIR[s][(f * 3 + Number(fig.slice(1))) % HAIR[s].length] }), ...more, ...carry };
    if (kind === 'open') { delete w.print; Object.assign(w, { cut: 'under', two: this.#one(UNDER, 'under') }); } if (kind === 'long') { delete w.trunks; w.legs = this.#one(LONG, 'long'); } if (kind === 'bibs') { delete w.trunks; delete w.print; delete w.cut; w.legs = this.#one(BIBS, 'bibs'); } if (kind === 'skirt') { delete w.trunks; delete w.cloth; delete w.cut; w.top = this.#one(PLAIN, 'plain'); Object.assign(w, color(this.#one(SKIRTS, 'skirt'), 'legs', 'trunks')); } if (s === 'w' && ['w10', 'w11', 'w15', 'w12', 'w16'].includes(fig)) delete w.socks; if (['w10', 'w11', 'w15', 'k4'].includes(fig)) { delete w.print; delete w.cut; } return [fig, w];
  }
}
