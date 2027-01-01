import * as THREE from 'three';
import { Toy } from '../toy.js';
import PLAN from './cabins.json';
import { DECK, P, STEP, TAN, where } from './plan.js';
import { place } from './furnish.js';
import { cabin } from './below.js';
import { Later } from './later.js';
import { PROBES } from './picture.js';
import { RAIL } from './light.js';
import { CARD as MOUSE, Mouse } from './mouse.js';
import { CARD as PILLOW, Pillow } from './pillow.js';
import { CARD as PHOTOS, Photos } from './photos.js';
import { CARD as EMIL, Letters } from './emil.js';

// Deck 4, the cabins. They open some time after the engine room: a passage that runs round the shaft, and three doors that stand open. Juno's is straight ahead, Matti's to the left, and Emil's to the right, with a chair in front of it.
// What stands where is in cabins.json, the deck itself comes from tools/ship/cabins.py.

const V = THREE.Vector3, PI = Math.PI, K = DECK.cabins, Y = K.y, HULL = P.hull, [Z0, Z1] = PLAN.wall, D = PLAN.door;
const free = (game) => game.noted('hom_done') && game.noted('met_tomek');
const all = () => [MOUSE(), PHOTOS(), EMIL(), PILLOW()];
export const cards = (game) => (free(game) && game.noted('cab_call') ? all() : []);
const SAY = { captain: ['This is the captain. The cat can come to the cabins now, too. If you\u2019d rather sleep, just close your door.'], juno: ['Mine\u2019s open, and my mouse is out in the hallway! It only needs somebody to wind it up.'] };

// What each kind of thing is made of: [x, z, half width, half depth, from, to, tag] in its own frame, with its back at +z
const SHAPE = {
  berth: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h, 'soft'], ...[-1, 1].map((s) => [s * (w / 2 + 0.03), 0, 0.03, d / 2, 0, 2.42]), [0, 0, w / 2, d / 2, 2.30, 2.44]],
  // The blanket hangs over a line and comes down on both sides. She can walk in at -z
  tent: (w, h, d) => [...[-1, 1].flatMap((s) => [[s * (w / 2 - 0.06), 0, 0.05, d / 2, 0, 0.34, 'nocam'], [s * w * 0.28, 0, 0.06, d / 2, 0.40, 0.72, 'nocam']]), [0, 0, 0.08, d / 2, 0.80, h, 'nocam'], [0, 0.06, w / 2 - 0.17, d / 2 - 0.15, 0, 0.085, 'soft']],
  low: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h], [0.42, 0.02, 0.135, 0.09, h, h + 0.137, 'nocam']],
  desk: (w, h, d) => [[0, 0, w / 2, d / 2, h - 0.04, h, 'nocam'], [w / 2 - 0.26, 0.02, 0.21, d / 2 - 0.05, 0, h - 0.04], [-w / 2 + 0.03, 0.01, 0.02, d / 2 - 0.03, 0, h - 0.04, 'nocam'], [0, d / 2 - 0.05, w / 2 - 0.05, 0.02, h * 0.4, h - 0.04, 'nocam'], [w / 2 - 0.15, d / 2 - 0.13, 0.05, 0.05, h, h + 0.36, 'nocam']],
  seat: (w, h, d) => [[0, 0, w / 2, d / 2, h - 0.06, h, 'nocam'], [0, 0, 0.05, 0.05, 0, h - 0.06, 'nocam'], [0, d / 2 - 0.02, w / 2 - 0.02, 0.025, h, h + 0.40, 'nocam']],
  bean: (w, h, d) => [[0, 0, w / 2 - 0.08, d / 2 - 0.08, 0, h * 0.8, 'soft']],
  easy: (w, h, d) => [[0, -0.06, w / 2, d / 2 - 0.06, 0, 0.42, 'soft'], [0, d / 2 - 0.12, w / 2, 0.12, 0.42, h, 'soft'], ...[-1, 1].map((s) => [s * (w / 2 - 0.08), -0.04, 0.08, d / 2 - 0.10, 0.42, 0.60, 'soft'])],
  scope: (w, h) => [[0, 0, 0.12, 0.12, 0, h, 'nocam']],
}; SHAPE.stool = SHAPE.seat;

/** What stops her: the wall of the passage with its doors, the walls between the cabins, and what stands in them */
export function beds(add) {
  for (const o of PLAN.things) for (const [x, z, hx, hz, y0, y1, tag = o.k] of SHAPE[o.k]?.(...o.size) || [[0, 0, o.size[0] / 2, o.size[2] / 2, 0, o.size[1]]]) { const k = cabin(o.id, x, 0, z); const b = add({ x: k.at.x, z: k.at.z, hx, hz, yaw: k.yaw, bottom: Y + y0, top: Y + y1, tag }); if (tag === 'soft') b.foot = 'soft'; }
  const on = (i, x, hx, y0, y1) => { const q = place([i, (Z0 + Z1) / 2, x], 'cabins'); add({ x: q.x, z: q.z, hx, hz: (Z1 - Z0) / 2, yaw: q.yaw, bottom: Y + y0, top: Y + y1, tag: 'wall' }); }, W = Z1 * TAN, n = P.rooms.cabins.n;
  for (let i = -n; i <= n; i++) { if (!PLAN.open.includes(i)) { on(i, 0, W, 0, K.h); continue; } const w = (W - D.w / 2) / 2; for (const s of [-1, 1]) on(i, s * (D.w / 2 + w), w, 0, K.h); on(i, 0, D.w / 2, D.h, K.h); }
  for (let j = -n; j < n; j++) { const a = (j + 0.5) * STEP, r = (Z1 + HULL) / 2 / Math.cos(STEP / 2); add({ x: Math.sin(a) * r, z: Math.cos(a) * r, hx: PLAN.radial / 2, hz: (HULL - Z1) / 2 + 0.3, yaw: a, bottom: Y, top: Y + K.h, tag: 'wall' }); }
}

/** The stars behind the round window over each berth: the same ones as in the commons, see outside.js */
function panes(level, group) {
  const O = level.picture.outside.disc, q = PROBES.cabins[1]; for (const o of PLAN.things) if (o.k === 'berth') { const { vertexShader, fragmentShader, uniforms } = O.material, m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, depthWrite: false, uniforms: { ...uniforms, uCube: q.cube, uCubeK: q.k, uProbe: { value: q.at }, uRoom: { value: q.room } } }), d = new THREE.Mesh(new THREE.CircleGeometry(PLAN.pane.r + 0.03, 40), m), k = place([o.on[0], HULL + 0.23, o.on[2]], 'cabins', PLAN.pane.y); d.position.set(k.x, k.y, k.z); d.rotation.y = k.yaw + PI; d.renderOrder = -3; d.userData.noWall = true; d.name = 'round window'; group.add(d); }
}
/** Who lives there, burned into the small board beside the door */
function plates(group) {
  for (const [i, t] of [[0, 'JUNO'], [1, 'MATTI'], [-1, 'EMIL'], [2, 'RUTH'], [-2, 'DARIO']]) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 384; c.height = 128; x.font = '700 62px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '10px'; x.fillStyle = 'rgba(28,13,5,.92)'; x.fillText(t, 197, 68); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.09), new THREE.MeshStandardMaterial({ map: m, transparent: true, roughness: 0.9, depthWrite: false })), q = place([i, Z0 - 0.0185, D.w / 2 + 0.30], 'cabins', 1.52); o.position.set(q.x, q.y, q.z); o.rotation.y = q.yaw + PI; o.renderOrder = 2; o.userData.noWall = true; o.name = 'name plate'; group.add(o);
  }
}

export class Cabins extends Toy {
  constructor(level) {
    super(level, 'cabins'); const G = this.game; this.free = free(G); this.been = G.noted('cab_in'); this.deck = new Later(level, 'cabins', [-1, 0, 1], 8.6, 1.6); this.mouse = new Mouse(level, this); this.photos = new Photos(level, this); this.letters = new Letters(level, this); this.pillow = new Pillow(level); this.toys = [this.mouse, this.photos, this.letters, this.pillow]; this.air = G.noted('cab_call') ? null : [['captain', SAY.captain[0]], ['juno', SAY.juno[0]]]; this.gap = 30; this.here = false;
    level.log.add({ id: 'ship:cabins', title: 'The cabins', from: 'the captain', act: 'mouse', about: 'The deck with the cabins is open now. Three doors are open, and Juno\u2019s is one of them.', begun: () => K.open && G.noted('cab_call'), done: () => G.noted('cab_in'), next: () => 'Take the lift to the cabins. They\u2019re between the commons and the laboratory', marks: () => { const q = place([0, 5, 0], 'cabins', 0.8), k = level.lead(new V(q.x, q.y, q.z), 'The cabins'); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.3, label: k.label }]; } });
  }
  /** A letter in her mouth: then there is only the way to whom it is for (`jar` in index.js) */
  get has() { return this.letters.has; } get jar() { return !!this.has; }
  get answers() { return this.toys.some((t) => t.answers); }
  async start() { this.deck.start(); if (this.free && this.game.noted('cab_call')) { await this.#fetch(false); this.#open(); } }
  async #fetch(calm) { const L = this.level, D_ = await this.deck.fetch(calm), g = D_.group; panes(L, g); plates(g); for (const t of this.toys) t.join(g); g.traverse((o) => { if (o.isMesh) o.userData.noWall = true; }); if (calm) { const r = this.game.renderer, was = g.visible; g.visible = true; await Promise.race([r.compileAsync(g, this.game.camera, L.scene), new Promise((ok) => setTimeout(ok, 8000))]); g.visible = was; } }
  #open() { this.deck.open(); this.letters.comes(); if (this.game.noted('cab_call')) this.#list(); }
  #list() { const L = this.level; if (!L.activities.some((a) => a.id === 'mouse')) L.activities.push(...all()); L.log.all = null; }
  /** First the captain and then the girl, over the loudspeaker, as soon as nobody else is talking */
  #calls(dt) {
    if (!K.open || !this.air || (this.gap -= dt) > 0) return; const L = this.level, G = this.game, C = L.crew; if (G.state !== 'play' || G.hud.open || (this.cat.host && !this.cat.host.holds) || L.home.on || L.asking || L.parting || L.drift.phase !== 'way' || C.list.some((s) => s.word > 0)) { this.gap = 1; return; }
    if (this.here && this.air.length > 1) this.air = []; const k = this.air.shift(); if (!k) { this.air = null; G.note('cab_call'); this.#list(); if (!this.been) L.log.began('ship:cabins'); return; }
    L.sound.speaker(); const cap = k[0] === 'captain', t = Math.max(1.6, G.audio.murmur(k[1], cap ? C.captain.P.voice : C.juno.P.voice, true)); G.hud.say(cap ? 'The captain, over the loudspeaker' : 'Juno, over the loudspeaker', k[1], t + 2.8, { portrait: C.faces[k[0]] }); this.gap = t + 1.6; C.quiet = Math.max(C.quiet, t + 4);
  }
  target(p) { if (!K.open || (!this.has && Math.abs(p.pos.y - Y - 1.4) > 1.7)) return null; let best = null, least = 1e9; for (const t of this.has ? [this.letters] : this.toys) { const k = t.target(p), d = k && k.pos.distanceTo(p.pos) + (k.weight || 0); if (k && d < least) { least = d; best = k; } } return best; }
  update(dt) {
    const L = this.level, G = this.game; if (!this.free && free(G)) this.free = true; if (this.free && !K.open && !this.soon && (this.wait = (this.wait ?? 45) - dt) < 0 && L.drift.phase === 'way' && !L.asking && !L.parting && !L.home.on && !this.cat.host) { this.soon = true; this.gap = 1; this.#fetch(true).then(() => this.#open(), (e) => { console.error(e); this.failed = true; }); }
    if (!K.open) return; this.#calls(dt); const p = this.cat.pos; this.here = where(p.x, p.y + 0.3, p.z) === 'cabins'; const seen = this.deck.sees(); this.letters.update(dt); if (!seen && !this.here) { this.mouse.off(); this.pillow.tidy(); return; } this.mouse.update(dt); this.pillow.update(dt); this.photos.update(dt);
    if (!this.been && this.here) { this.been = true; G.note('cab_in'); if (this.air) { this.air = null; G.note('cab_call'); this.#list(); } G.treat(2, 'The cabins', p.clone().setY(p.y + 0.5)); L.log.ended('ship:cabins'); }
  }
  markers() { if (!K.open || !this.game.noted('cab_call')) return []; return this.toys.flatMap((t) => t.markers()); }
}
