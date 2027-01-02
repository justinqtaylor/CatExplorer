import * as THREE from 'three';
import { clamp, smooth } from '../../../core/util.js';
import { edge } from './ground.js';
import { floorAt, WRECK } from './deep.js';
import { Glow } from './deeplife.js';
import { wet } from './water.js';

// A shuttle of the Kittiwake, of the same kind as the other two, half sunk in the mud at the foot of the wall. On its side it says TERN 3, and on board there is no Tern 3. Juno's parents disappeared on it (ship/juno.js), and how it got here nobody knows. One lamp on its back is still blinking, twice and then a pause.
// Nobody explains it, not here and not in Level 5: see MYSTERY.md, the open questions. Its shapes and surfaces are those of the real one (levels/space), only the light is that of this place.

const V3 = THREE.Vector3, v = new V3(), a = new V3(), BACK = new V3(0, 1.24, -1.75), NOSE = new V3(0, 0.45, 1.75);
/** The name on its side is one picture, TERN 2, and the numbers stand in the same sheet by themselves: the 2 is cut off, and the 3 takes its place. Places in the sheet: x, y, width, height */
const NAME = [0.26758, 0.48755, 0.18652, 0.06323], THREE_ = [0.15967, 0.00586, 0.0896, 0.12988], CUT = 0.735;
function rename(g) {
  const P = g.attributes.position, T = g.attributes.uv, I = g.index.array, e = 1.5e-3, ins = (flip) => { const [x, y, w, h] = NAME, y0 = flip ? 1 - y - h : y, l = []; for (let i = 0; i < P.count; i++) { const u = T.getX(i), t = T.getY(i); if (Math.abs(P.getX(i)) > 1 && u > x - e && u < x + w + e && t > y0 - e && t < y0 + h + e) l.push(i); } return l; };
  let flip = false, l = ins(false); const full = (k) => k.length >= 4 && Math.max(...k.map((i) => T.getX(i))) - Math.min(...k.map((i) => T.getX(i))) > NAME[2] * 0.95 && Math.max(...k.map((i) => T.getY(i))) - Math.min(...k.map((i) => T.getY(i))) > NAME[3] * 0.95; if (!full(l)) { flip = true; l = ins(true); } if (!full(l)) return false;
  const at = (x, y) => { let best = l[0], d = 9; for (const i of l) { const q = Math.abs(T.getX(i) - x) * 1 + Math.abs(T.getY(i) - y) * 3; if (q < d) { d = q; best = i; } } return new V3().fromBufferAttribute(P, best); }, [x, y, w, h] = NAME, y0 = flip ? 1 - y - h : y, O = at(x, y0), R = at(x + w, y0).sub(O), S = at(x, y0 + h).sub(O), own = new Set(l), keep = []; for (let i = 0; i < I.length; i += 3) if (!(own.has(I[i]) && own.has(I[i + 1]) && own.has(I[i + 2]))) keep.push(I[i], I[i + 1], I[i + 2]);
  // Two new cards in the same plane. How large the 3 is: the numbers were drawn 620 high, the name 250
  const k = 250 / 620, w3 = (THREE_[2] / NAME[2]) * k, h3 = (THREE_[3] / NAME[3]) * k, [x3, y3, a3, b3] = THREE_, y4 = flip ? 1 - y3 - b3 : y3, cards = [[0, 0, CUT, 1, x, y0, w * CUT, h], [0.872 - w3 / 2, 0.5 - h3 / 2, w3, h3, x3, y4, a3, b3]], n = P.count, out = new THREE.BufferGeometry(), from = l[0], extra = cards.length * 4;
  for (const [name, q] of Object.entries(g.attributes)) { const arr = new q.array.constructor((n + extra) * q.itemSize); arr.set(q.array); for (let c = 0; c < extra; c++) for (let d = 0; d < q.itemSize; d++) arr[(n + c) * q.itemSize + d] = q.array[from * q.itemSize + d]; out.setAttribute(name, new THREE.BufferAttribute(arr, q.itemSize, q.normalized)); }
  const wind = (() => { for (let i = 0; i < I.length; i += 3) if (own.has(I[i]) && own.has(I[i + 1]) && own.has(I[i + 2])) { const A = T.getX(I[i]), B = T.getY(I[i]), s = (T.getX(I[i + 1]) - A) * (T.getY(I[i + 2]) - B) - (T.getX(I[i + 2]) - A) * (T.getY(I[i + 1]) - B); return s > 0; } return true; })();
  cards.forEach(([u, t, du, dt, s, r, ds, dr], c) => { const o = n + c * 4; [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([i, j], m) => { v.copy(O).addScaledVector(R, u + du * i).addScaledVector(S, t + dt * j); out.attributes.position.setXYZ(o + m, v.x, v.y, v.z); out.attributes.uv.setXY(o + m, s + ds * i, r + dr * j); }); keep.push(...(wind ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2])); });
  out.setIndex(keep); out.computeBoundingSphere(); out.computeBoundingBox(); return out;
}

export class Tern3 {
  constructor(deep) { this.deep = deep; this.game = deep.game; this.t = 0; this.back = new THREE.Matrix4(); this.g = null; }
  async load() {
    const G = this.game, D = this.dive = this.deep.dive, [{ fetchModels }, { Tern }] = await Promise.all([import('../../space/model.js'), import('../../space/tern.js')]), make = await fetchModels(G.renderer, false), t = new Tern({ make, scene: this.deep.group }), g = (this.g = t.group); g.remove(t.warm, t.head, t.head.target); // no lamps of three.js: every material down here would have to be made anew for them
    const x = WRECK[0], z = edge(x) - WRECK[1]; g.position.set(x, floorAt(x, z) + 0.52, z); g.rotation.set(0.17, -1.18, 0.24, 'YXZ'); this.pos = g.position; t.arms.forEach((k, i) => { k.to.set(k.side * (i ? 1.5 : 1.15), i ? -0.35 : -0.85, i ? 2.7 : 3.3); k.aim.set(k.side * 0.25, i ? -0.75 : -0.35, 0.7).normalize(); k.open = i ? 1 : 0.3; k.quick = 30; for (let j = 0; j < 20; j++) k.update(0.1); });
    g.updateMatrixWorld(true); this.back.copy(g.matrixWorld).invert(); const done = new Map(), tR = { value: D.files.ground.reef }, sand = { value: D.files.ground.sand }; this.named = false; g.traverse((o) => { if (!o.isMesh) return; o.castShadow = false; o.receiveShadow = false; const ink = !!o.material.defines?.INK; if (ink && o.parent === t.outside) { const n = rename(o.geometry); if (n) { o.geometry = n; this.named = true; } } if (!done.has(o.material)) done.set(o.material, mud(o.material, ink, tR, sand)); o.material = done.get(o.material); });
    this.lamp = new Glow(this.deep.group, [1.0, 0.56, 0.18], 1.5, 0.06); this.lamp.p.copy(BACK).applyMatrix4(g.matrixWorld); this.nose = NOSE.clone().applyMatrix4(g.matrixWorld);
  }
  /** A box with round edges for her body, and another one for the nose */
  far(x, y, z) {
    if (!this.g) return 99; v.set(x, y, z).applyMatrix4(this.back); if (Math.abs(v.x) > 7 || Math.abs(v.z) > 9 || v.y > 7) return 9; const box = (cx, cy, cz, a, b, c, r) => { const X = Math.abs(v.x - cx) - a + r, Y = Math.abs(v.y - cy) - b + r, Z = Math.abs(v.z - cz) - c + r; return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - r; };
    return Math.min(box(0, 0, -0.7, 1.2, 1.15, 1.78, 0.5), box(0, -0.05, 1.05, 1.0, 0.98, 0.62, 0.55), box(0, 1.3, -0.75, 0.52, 0.2, 0.78, 0.1), box(0, -0.42, -2.6, 0.85, 0.25, 0.4, 0.15));
  }
  /** What she can do there */
  target() { return this.g && this.seen && !this.peek && this.nose.distanceTo(this.deep.dive.float.c) < 2 ? { pos: this.nose, label: 'Look inside', act: () => { this.peek = 6; this.game.hud.hint('There\u2019s nobody in there, only mud', 4); } } : null; }
  update(dt, F, cam) {
    const G = this.game, c = F.c, l = this.pos.distanceTo(c); this.t += dt; this.peek = Math.max(0, (this.peek || 0) - dt) || 0; const s = this.t % 4.2, on = (s < 0.16 || (s > 0.42 && s < 0.58)) ? 1 : 0; this.lamp.a = on * 1.5; if (on && !this.was && l < 18) G.audio.from(this.lamp.p, () => G.audio.tone({ f: 1180, t: 0.09, g: 0.014 * smooth(18, 3, l), wet: 1 })); this.was = on;
    // It counts as found when she is close, has light, and it is in the picture
    if (!this.seen && l < 9.5 && this.deep.lit) { v.copy(this.pos).sub(cam).normalize(); a.set(0, 0, -1).applyQuaternion(G.camera.quaternion); if (v.dot(a) > 0.62) { this.seen = true; G.hud.hint('This shouldn\u2019t be here!', 6); F.jolt = 0.8; G.audio.tone({ f: 196, f1: 185, t: 2.2, g: 0.045, a: 0.3, wet: 1 }); G.audio.tone({ f: 277, f1: 262, t: 2.2, g: 0.035, a: 0.5, wet: 1 }); if (!G.noted('tern3')) { G.note('tern3'); G.fulfill('ddeep', 10, 'Tern 3', this.pos); } } }
  }
}
/** The surfaces of the shuttle (space/model.js) under water, with the mud that has come down on them */
function mud(m, ink, tR, sand) {
  const own = m._shape || m.onBeforeCompile, off = { value: 0 }, n = m.clone(); n.defines = { ...m.defines }; wet(n, { key: 'tern3' + (ink ? 'i' : '') + (m.side === THREE.DoubleSide ? 'b' : ''), uniforms: { tMud: tR, tSilt: sand, uLit: off, uGlow: off }, vert: 'varying vec3 vWn;', bend: 'vWn = mat3(modelMatrix)*normal;', frag: 'varying vec3 vWn; uniform sampler2D tMud, tSilt;',
    paint: ink ? 'diffuseColor.a *= .55 + .45*smoothstep(.10, .24, texture2D(tMud, vUW.xy/1.1).g); diffuseColor.rgb *= 1.25;' : '{ vec3 wn = normalize(vWn); float big = texture2D(tMud, vUW.xz/3.1 + vUW.y*.11).g*2.6, fine = texture2D(tMud, vUW.zy/.8).g*2.6, up = smoothstep(.10, .92, wn.y), k = clamp(up*1.25 - .35 + .50*(big - .6) + .25*(fine - .6), 0., .96); float low = smoothstep(.9, .0, vUW.y + 69.9)*.0; vec3 silt = texture2D(tSilt, vUW.xz/1.7).rgb*.92; float run = smoothstep(.62, .95, big)*(1. - up)*.35; diffuseColor.rgb = mix(diffuseColor.rgb*(.80 - .25*fine*(1. - up)), vec3(.24,.13,.06), run + low); diffuseColor.rgb = mix(diffuseColor.rgb, silt, k); }' });
  const f = n.onBeforeCompile; Object.defineProperty(n, 'onBeforeCompile', { value: (s, r) => { own.call(m, s, r); f(s); s.uniforms.uLit = s.uniforms.uGlow = off; }, configurable: true, writable: true }); return n;
}
