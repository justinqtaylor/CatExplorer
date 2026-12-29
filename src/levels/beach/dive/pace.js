import * as THREE from 'three';

// The world under water is made while she walks to the boat, and nobody should notice. So all of that work is cut into small pieces, and before each of them it asks rest(): is there still time in this picture, or does it go on with the next one?

const now = () => performance.now(), LONG = 3, HURRY = 14;
export const pace = {
  t: -1e9, queue: [], quick: false, last: 0,
  /** Nothing if there is time left, otherwise a promise to wait for: `const r = rest(); if (r) await r;` in loops, `await rest()` elsewhere. */
  rest() { return now() - this.t < (this.quick ? HURRY : LONG) ? undefined : new Promise((ok) => { this.queue.push(ok); if (this.quick) setTimeout(() => this.next(), 0); }).then(() => { this.t = now(); }); },
  next() { this.queue.shift()?.(); },
  /** Once in every picture as long as the work may go on: when nobody calls it, all of it lies still. `time`: the clock of the level, so that two callers count as one. */
  frame(time) { if (this.quick || time === this.last) return; this.last = time; this.next(); },
  /** She is waiting for it: no more small steps. */
  hurry(on = true) { this.quick = on; if (on) for (let i = this.queue.length; i > 0; i--) setTimeout(() => this.next(), 0); },
};
export const rest = () => pace.rest();

const SIDES = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }, kept = [];
/** Which side of a thing throws its shadow. */
export const shadowSide = (m) => m.shadowSide ?? SIDES[m.side];
/** Starts to make the programs for a thing, long before it is seen for the first time in `scene`. `shadow`: that of its shadow, with the same material as three.js takes for it. These are kept: a program is thrown away with the last material that has it. */
export function soon(G, o, scene, shadow) {
  const R = G.renderer, mine = o.material, fog = scene.fog; if (shadow) { scene.fog = null; /* shadows are drawn without it */ if (o.customDepthMaterial) o.material = o.customDepthMaterial; else kept.push((o.material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: shadowSide(shadow), map: shadow.map, alphaTest: shadow.alphaTest }))); }
  const l = []; R.setRenderTarget(G.composer.renderTarget1); R.compile(o, G.camera, scene); R.setRenderTarget(null); o.traverse((k) => { if (k.material) for (const m of [k.material].flat()) l.push(R.properties.get(m).currentProgram); }); o.material = mine; scene.fog = fog;
  // These programs, and not whatever the material has by then: the cat is drawn on the beach in the meantime, with others (that is where compileAsync goes wrong)
  return new Promise((ok) => { const look = () => l.every((p) => !p || p.isReady()) ? ok() : setTimeout(look, 20); setTimeout(look, 20); });
}
