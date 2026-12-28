// What the game has to know about a cat to be able to draw it. Claude fills this in from a picture (server/readCat.mjs), the player may correct it (screen.js), and entities/ownCat.js turns it
// into fur. Nothing in here needs the browser, because the server reads the same lists.

export const PATTERNS = {
  solid: 'One color', mackerel: 'Narrow stripes', classic: 'Broad swirls', spotted: 'Spots', rosettes: 'Rosettes', ticked: 'Fine ticking, no stripes', tortoiseshell: 'Tortoiseshell', calico: 'Large patches', colorpoint: 'Dark face, ears, legs and tail',
};
export const FACE_WHITE = { none: 'None', chin: 'Chin', muzzle: 'Muzzle', blaze: 'Muzzle and a stripe up the nose', half: 'Up to between the eyes', most: 'Nearly all of it' };
export const BODY_WHITE = { none: 'None', belly: 'Belly', low: 'Belly and lower sides', half: 'Half of the sides', most: 'All but the back', all: 'All of it' };
export const LEG_WHITE = { none: 'None', toes: 'Toes', paws: 'Paws', socks: 'Up to the middle', whole: 'Whole legs' };
export const FUR = { short: 'Short', medium: 'Medium', long: 'Long' };
export const BUILD = { slim: 'Slim', medium: 'Medium', stout: 'Stout' };
export const HEAD = { narrow: 'Narrow', medium: 'Medium', round: 'Round' };
export const EARS = { small: 'Small', medium: 'Medium', large: 'Large' };
export const ROLES = ['coat', 'dark', 'light', 'patch', 'white'];
/** Where a mark can be. On the head: degrees to the side and up, seen from the nose. On the body: how far along (nose +, tail -) and how far down from the spine, in meters. */
export const PLACES = {
  forehead: { head: [0, 44] }, eye: { head: [28, 9.5] }, temple: { head: [36, 38] }, cheek: { head: [50, -10] }, nose: { head: [0, 4] }, muzzle: { head: [9, -12] }, chin: { head: [0, -27] },
  neck: { body: [0.2, 0.07] }, shoulder: { body: [0.1, 0.11] }, front_back: { body: [0.07, 0.03] }, middle_back: { body: [-0.045, 0.03] }, rear_back: { body: [-0.16, 0.03] }, side: { body: [-0.045, 0.115] }, hip: { body: [-0.175, 0.105] },
  chest: { chest: [0, 0.3] }, front_leg: { leg: ['f', 0.12] }, hind_leg: { leg: ['h', 0.12] }, front_paw: { leg: ['f', 0.02] }, hind_paw: { leg: ['h', 0.02] }, tail_base: { tail: 0.08 }, tail_middle: { tail: 0.5 }, tail_tip: { tail: 0.95 },
};
export const SIDES = ['left', 'right', 'both', 'middle'], SIZES = ['small', 'medium', 'large'];

/** Where the patches lie on one side of the body: three rows (along the back, the middle, low on the side) of eight letters from the shoulder to the rump, or null if they may lie anywhere. */
export const LETTERS = { c: 'coat', p: 'patch', w: 'white', d: 'dark', l: 'light' }, COLS = 8, ROWS = 3;
const rows = (m) => (Array.isArray(m) && m.length === ROWS && m.every((r) => typeof r === 'string' && /^[cpwdl]{8}$/.test(r)) ? [...m] : null);

/** A plain gray cat with nothing special about it, for everything that is missing. */
export const PLAIN = {
  v: 1, name: '', pattern: 'solid', contrast: 0.6, share: 0.4,
  coat: [122, 118, 116], dark: [62, 58, 58], light: [188, 182, 176], patch: [212, 146, 92], white: [240, 235, 226],
  face: 'none', body: 'none', chest: false, front: 'none', hind: 'none', tip: false, left: null, right: null, marks: [], eyes: [[168, 178, 98], [168, 178, 98]], nose: [196, 132, 122], ears: { left: 'coat', right: 'coat', size: 'medium' }, fur: 'short', build: 'medium', head: 'medium', seed: 1,
};

const one = (list, v, or) => (Object.hasOwn(list, v) ? v : or), part = (v, or) => (Number.isFinite(+v) && v !== null ? Math.min(1, Math.max(0, +v)) : or);
/** '#aabbcc' or [r, g, b] */
export const rgb = (v, or) => { if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)); return Array.isArray(v) && v.length === 3 && v.every((q) => Number.isFinite(q)) ? v.map((q) => Math.round(Math.min(255, Math.max(0, q)))) : or; };
export const hex = (c) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');

/** Whatever comes in, from the server or out of the browser's memory: a complete recipe comes out, and nothing else. */
export function tidy(q) {
  const o = q && typeof q === 'object' ? q : {}, P = PLAIN, eye = [0, 1].map((i) => rgb(o.eyes?.[i], null)), roles = Object.fromEntries(ROLES.map((k) => [k, 1]));
  return {
    v: 1, name: String(o.name || '').replace(/[^\p{L}\p{N} '’.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16), pattern: one(PATTERNS, o.pattern, P.pattern), contrast: part(o.contrast, P.contrast), share: part(o.share, P.share), ...Object.fromEntries(ROLES.map((k) => [k, rgb(o[k], P[k])])),
    face: one(FACE_WHITE, o.face, 'none'), body: one(BODY_WHITE, o.body, 'none'), chest: !!o.chest, front: one(LEG_WHITE, o.front, 'none'), hind: one(LEG_WHITE, o.hind, 'none'), tip: !!o.tip, left: rows(o.left), right: rows(o.right),
    marks: (Array.isArray(o.marks) ? o.marks : []).filter((m) => m && Object.hasOwn(PLACES, m.at) && SIDES.includes(m.side) && SIZES.includes(m.size) && Object.hasOwn(roles, m.color)).slice(0, 10).map(({ at, side, size, color }) => ({ at, side, size, color })),
    eyes: [eye[0] || eye[1] || P.eyes[0], eye[1] || eye[0] || P.eyes[1]], nose: rgb(o.nose, P.nose), ears: { left: one(roles, o.ears?.left, 'coat'), right: one(roles, o.ears?.right, 'coat'), size: one(EARS, o.ears?.size, 'medium') },
    fur: one(FUR, o.fur, 'short'), build: one(BUILD, o.build, 'medium'), head: one(HEAD, o.head, 'medium'), seed: Math.max(1, Math.min(9999, Math.floor(+o.seed) || 1)),
  };
}
