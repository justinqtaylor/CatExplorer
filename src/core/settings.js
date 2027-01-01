// The settings, as they are kept in the browser. They can come back damaged, or from another version, and a game that does not start because of a volume would be a pity. So whatever cannot be read,
// or makes no sense, is left out here, and then what is in BASE counts. Points and finds are not in here, they have places of their own: see progress.js and pockets.js.

export const SAVE = 'catexplorer.settings';
const BASE = { quality: 'high', auto: true, volume: 0.7, music: true, songs: 0.7, sens: 1, invert: false };

const yes = (v) => typeof v === 'boolean', text = (v) => typeof v === 'string', num = (a, b) => (v) => Number.isFinite(v) && v >= a && v <= b, texts = (v) => Array.isArray(v) && v.every(text), group = (f) => (v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(f);
const time = num(0, 1e6), best = (v) => time(v) || (Array.isArray(v) && v.every(time));
/** What each of them may be. A name that is not here stays as it is, it may be from a newer version. */
const FITS = {
  quality: (v) => ['high', 'medium', 'low'].includes(v), auto: yes, photo: yes, volume: num(0, 1), music: yes, songs: num(0, 1), sens: num(0.05, 5), invert: yes, map: yes, meter: yes, orb: yes, tries: time, shots: num(0, 1e9), cat: text, level: text,
  quest: text, quests: texts, crew: texts, buddies: group(yes), outfit: group(yes), coats: group(text), best: group(best), aim: (v) => !!v && Number.isFinite(v.x) && Number.isFinite(v.z),
};

export function settings() {
  let kept = {}; try { const k = JSON.parse(localStorage.getItem(SAVE) || '{}'); if (k && typeof k === 'object' && !Array.isArray(k)) kept = k; } catch { /* unreadable, or the storage is switched off */ }
  for (const k of Object.keys(kept)) if (FITS[k] && !FITS[k](kept[k])) delete kept[k]; return { ...BASE, ...kept };
}
