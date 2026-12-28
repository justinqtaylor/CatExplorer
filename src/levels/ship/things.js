// The small things that are not tied down. Their shapes are made by tools/ship/loose.py. Here: half their measures in meters, what they sound like as [Hz, how loud], and the sides they can lie on.
const KIND = {
  mug: [[0.05, 0.05, 0.042], [1450, 0.06], [1]], bowl: [[0.075, 0.032, 0.075], [1200, 0.06], [1]], plate: [[0.115, 0.011, 0.115], [1700, 0.05], [1]], spoon: [[0.02, 0.006, 0.09], [2600, 0.04], [1]], can: [[0.037, 0.054, 0.037], [1000, 0.07]], book: [[0.077, 0.015, 0.105], [260, 0.07], [1]],
  ball: [[0.07, 0.07, 0.07], [180, 0.08]], cushion: [[0.19, 0.062, 0.19], [120, 0.05], [1]], wrench: [[0.024, 0.006, 0.11], [2100, 0.07], [1]], tape: [[0.055, 0.024, 0.055], [300, 0.05], [1]], torch: [[0.023, 0.022, 0.085], [900, 0.06], [1]], carton: [[0.13, 0.09, 0.1], [150, 0.1]], strap: [[0.07, 0.014, 0.07], [200, 0.03], [1]],
  apple: [[0.038, 0.037, 0.038], [240, 0.06]], jar: [[0.045, 0.071, 0.045], [1900, 0.06], [1]], pot: [[0.1, 0.075, 0.08], [820, 0.08], [1]], wool: [[0.052, 0.052, 0.052], [110, 0.03]],
  glasses: [[0.08, 0.034, 0.088], [520, 0.07], [1]], dividers: [[0.03, 0.006, 0.08], [2500, 0.04], [1]], pencil: [[0.005, 0.005, 0.09], [1700, 0.03], [1]],
};
const ALSO = { mug: ['mug', 'mugb', 'mugc'], apple: ['apple', 'apple', 'appleb'] }, ROUND = ['ball', 'apple', 'wool']; let n = 0;
/** One of them, as [mesh, half its measures, the sound of it, the sides it can lie on] */
export function thing(kind, picture, deck) { const [h, foot, ways] = KIND[kind], many = ALSO[kind], o = picture.piece(many ? many[n++ % many.length] : kind, deck); return [o, { h, foot, ways, round: ROUND.includes(kind), kind }]; }
