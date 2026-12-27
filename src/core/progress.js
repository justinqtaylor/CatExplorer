import { recall, store } from './pockets.js';

/**
 * How far the cat has got in one level, for next time: the points in the meter, the points of every thing in the list, and a few notes
 * (which hidden places and secrets have been found). A cookie for each level, for example 87.mice-12.rope-6.+house
 */
export class Progress {
  constructor(id) {
    this.name = 'catexplorer_level_' + id; this.points = 0; this.got = {}; this.notes = new Set(); const [cookie, copy] = recall(this.name);
    for (const k of (cookie || copy).split('.')) { const m = /^(\w+)-(\d+)$/.exec(k); if (m) this.got[m[1]] = +m[2]; else if (/^\d+$/.test(k)) this.points = +k; else if (/^\+\w+$/.test(k)) this.notes.add(k.slice(1)); }
  }
  /** Writes down where the level stands now. */
  save(points, activities) { this.points = Math.floor(points); for (const a of activities) if (a.got > 0) this.got[a.id] = a.got; else delete this.got[a.id]; /* what is not in the list today stays */ const text = [this.points || '', ...Object.entries(this.got).map(([k, n]) => `${k}-${n}`), ...[...this.notes].map((k) => '+' + k)].filter(Boolean).join('.'); if (text !== this.text) store(this.name, (this.text = text)); }
  forget() { store(this.name, ''); }
}
