// What the cat wears. She chooses on the pause screen from the things she has found, any of them together, and the choice is kept with the other settings.
//
// To add something to wear:
//  1. pockets.js, KEEPSAKES: a find with the same short name, and its picture `i-<name>` in index.html. game.keep('<name>') is all it takes to find it and put it on
//  2. WORN, right here: one entry
//  3. how it is made, in entities/worn.js: a function (model, env) that returns { parts, ... }, see there
import * as THREE from 'three';
import { Mirror } from './mirror.js';
import { KEEPSAKES } from './pockets.js';
import { makeCap } from '../entities/cap.js';
import { makeStraw } from '../entities/strawhat.js';
import { makeWreath } from '../entities/wreath.js';
import { makeClip, makeCollar, makeHat, makeScarf } from '../entities/worn.js';

/** `make` builds it to measure for one cat. `at`: of the things with the same place, she can only wear one at a time. */
export const WORN = {
  hat: { make: makeHat, at: 'head' },
  straw: { make: makeStraw, at: 'head' },
  cap: { make: makeCap, at: 'head' },
  wreath: { make: makeWreath, at: 'head' },
  scarf: { make: makeScarf },
  collar: { make: makeCollar },
  earclip: { make: makeClip },
};

/** Puts one thing on a cat, in the light that the rest of the cat is in. It has its own material for shadows: the renderer's shared one would hold on to its pictures after it has been taken off. */
function putOn(model, k, env) {
  const w = (model.worn[k] = WORN[k].make(model, env)), mats = (w.mats = new Set()), dark = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); mats.add(dark); for (const [bone, o] of w.parts) { bone.add(o); o.traverse((q) => { if (q.material) { mats.add(q.material); q.customDepthMaterial ||= dark; } }); }
  const lit = model.lit?.[0]; if (lit) for (const m of mats) if (m.isMeshStandardMaterial) { model.lit.push([m, m.envMapIntensity]); m.envMap = lit[0].envMap; m.envMapIntensity *= lit[0].envMapIntensity / lit[1]; }
}
/** Takes it off again, and gives back everything it was made of. */
function takeOff(model, k) {
  const w = model.worn[k]; delete model.worn[k]; if (model.lit) model.lit = model.lit.filter(([m]) => !w.mats.has(m));
  for (const [, o] of w.parts) { o.removeFromParent(); o.traverse((q) => { q.geometry?.dispose(); q.skeleton?.dispose(); }); } for (const m of w.mats) { for (const t of [m.map, m.normalMap, m.bumpMap, m.roughnessMap]) t?.dispose(); m.dispose(); }
}
/** Dresses a cat in exactly these things. */
function dress(model, list, env) {
  let changed = false; for (const k in WORN) { const want = list.includes(k); if (want === !!model.worn[k]) continue; changed = true; if (want) putOn(model, k, env); else takeOff(model, k); }
  if (changed) for (const k in model.worn) model.worn[k].fit?.(model.worn); // they make room for each other
}

export class Outfit {
  constructor(game) { this.game = game; this.all = Object.keys(WORN); this.mirror = new Mirror(game, (cat, env) => dress(cat, this.now, env)); }
  /** The ones she has found. */
  get list() { return this.all.filter((k) => this.game.pockets.has(k)); }
  /** Everything is worn unless she has said otherwise. */
  #wanted(k) { return !!WORN[k] && this.game.pockets.has(k) && this.game.settings.outfit?.[k] !== false; }
  /** The other things that go in the same place. */
  #rivals(k) { return this.all.filter((o) => o !== k && WORN[k].at && WORN[o].at === WORN[k].at); }
  /** She has it, and she wears it. */
  on(k) { return this.#wanted(k) && !this.#rivals(k).some((o) => this.all.indexOf(o) > this.all.indexOf(k) && this.#wanted(o)); }
  /** She has it, and it is put away. */
  off(k) { return !!WORN[k] && this.game.pockets.has(k) && !this.on(k); }
  get now() { return this.all.filter((k) => this.on(k)); }

  /** Puts it on from now on, and what was in its place away, or puts it away. */
  choose(k, on) { const G = this.game; G.settings.outfit = { ...G.settings.outfit, [k]: on }; if (on) for (const o of this.#rivals(k)) if (G.pockets.has(o)) G.settings.outfit[o] = false; G.save(); this.dress(); }
  /** Forgets what is put away. */
  forget() { delete this.game.settings.outfit; this.game.save(); }
  /** The cat that is being played wears what has been chosen, and the other one nothing. */
  dress() { const G = this.game; for (const m of Object.values(G.cats || {})) dress(m, m === G.player.model ? this.now : [], G.level.env); }

  /** For the pause screen: the cat as she looks now, and a switch for each thing she has found. As long as there is nothing, there is nothing to see. */
  rows() {
    const L = this.list; return !L.length ? '' : `<h3>What she wears</h3><div class="outfit"><canvas id="mirror" role="img" aria-label="Your cat, as she looks now"></canvas><div class="cats buddies">${L.map((k) => `<button data-worn="${k}" role="switch"><svg viewBox="0 0 120 120" aria-hidden="true"><use href="#i-${k}"/></svg><span><b>${KEEPSAKES[k].name}</b></span><em aria-hidden="true"></em><i aria-hidden="true"></i></button>`).join('')}</div></div>`;
  }
  /** Makes the switches work. */
  wire(screen) {
    const all = [...screen.querySelectorAll('[data-worn]')], mark = () => all.forEach((b) => { const on = this.on(b.dataset.worn); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.querySelector('em').textContent = on ? 'On' : 'Off'; }); mark(); for (const b of all) { const k = b.dataset.worn; b.onclick = () => { this.choose(k, !this.on(k)); mark(); }; }
    const c = screen.querySelector('#mirror'); if (c) this.mirror.open(c);
  }
}
