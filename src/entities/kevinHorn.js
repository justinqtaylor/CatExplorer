import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/util.js';

// A unicorn horn for a dog: foam with a shiny cover, a gold thread wound round it, a scrap of felt underneath, and an elastic band that goes round behind his cheeks. Nobody is fooled by it.
// Kevin has it on his head when he comes out of the ring in the brush of Salt Cay (levels/beach/corn), and from then on in every level. `kev_horn` in what is counted over all levels says that he has it, `outfit.horn` in the settings whether he wears it: the switch for it is on the pause screen, see core/buddies.js.
// It sits a little crooked. It is soft, so it bobs when he runs, whips about when he shakes, and bends over when he rolls on his back.

const V = THREE.Vector3, TAU = Math.PI * 2, UP = new V(0, 1, 0), LONG = 0.155, AT = [0.007, 0.112, 0.05], a = new V(), b = new V(), r = new V(), f = new V(), q = new THREE.Quaternion(), s1 = new V();
/** Where it points when nothing moves, in the measure of his head: forward, and a little to his left */
const REST = new V(0.17, 1, 0.4).normalize();

function cone() {
  const nu = 18, nv = 34, P = [], C = [], I = [], pearl = [0.93, 0.80, 0.90], white = [0.95, 0.93, 0.95], gold = [0.78, 0.50, 0.14];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = j / nv, w = (i / nu) * TAU, turn = w + t * TAU * 4.5, g = smooth(0.80, 0.97, Math.cos(turn)), R = lerp(0.0235, 0.0032, t ** 0.92) * (1 + 0.10 * Math.sin(turn * 1) - 0.16 * g) * Math.sqrt(1 - smooth(0.965, 1.0, t) * 0.98), k = 0.5 + 0.5 * Math.sin(t * 9 + w); P.push(Math.sin(w) * R, t * LONG, Math.cos(w) * R); C.push(...[0, 1, 2].map((n) => lerp(lerp(white[n], pearl[n], k), gold[n], g))); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * (nu + 1) + i; I.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** A flower of felt, cut out by hand */
function felt() { const S = new THREE.Shape(), n = 60; for (let i = 0; i <= n; i++) { const w = (i / n) * TAU, R = 0.033 + 0.0055 * Math.cos(w * 7) + 0.0015 * Math.sin(w * 2 + 1); S[i ? 'lineTo' : 'moveTo'](Math.cos(w) * R, Math.sin(w) * R); } const g = new THREE.ExtrudeGeometry(S, { depth: 0.0028, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); return g; }
/** His hair stands up to 3 cm in front of the band and the felt: where it does, these win, as his tags do in kevin.js */
const over = (m) => { m.onBeforeCompile = (s) => (s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 nearer = projectionMatrix * vec4(mvPosition.xyz * (1. - .03 / max(.1, length(mvPosition.xyz))), 1.); gl_Position.z = nearer.z / nearer.w * gl_Position.w;')); m.customProgramCacheKey = () => 'horn'; return m; };
/** The band: from the felt down both cheeks, in front of his ears, and round under his chin */
const BAND = [[0.022, 0.113, 0.048], [0.06, 0.1, 0.045], [0.092, 0.064, 0.042], [0.1, 0.014, 0.043], [0.082, -0.032, 0.048], [0.042, -0.058, 0.054], [0, -0.064, 0.056]];

export class Horn {
  constructor(kevin) {
    this.k = kevin; this.game = kevin.game; const env = this.game.level.env, look = (o) => { const m = new THREE.MeshStandardMaterial(o); if (env) { m.envMap = env; m.envMapIntensity = 0.6; } return m; };
    const G = (this.group = new THREE.Group()), root = (this.root = new THREE.Group()), put = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o; }; root.position.set(...AT); this.tip = new THREE.Group(); this.tip.add(put(cone(), look({ vertexColors: true, roughness: 0.34, metalness: 0.12 })));
    const pad = put(felt(), over(look({ color: 0xa98bd0, roughness: 0.95 }))); pad.scale.setScalar(1.18); pad.quaternion.setFromUnitVectors(UP, REST); root.add(this.tip, pad); const loop = [...BAND, ...BAND.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])].map((p) => new V(...p));
    G.add(root, put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop), 64, 0.0031, 7), over(look({ color: 0xe8609a, roughness: 0.75 })))); G.visible = false; kevin.dog.b.head.add(G); this.at = new V(); this.v = new V(); this.fresh = true;
  }
  get has() { return this.game.said.count('kev_horn') > 0; }
  get on() { return this.has && this.game.settings.outfit?.horn !== false; }
  set on(v) { this.game.settings.outfit = { ...this.game.settings.outfit, horn: v }; this.game.save(); this.group.visible = this.on; }
  /** He has just got it */
  give() { if (this.has) return false; this.game.said.add('kev_horn'); this.fresh = true; return true; }
  /** For the menu */
  get gear() { return this.has ? { name: 'The unicorn hat', from: 'It was on his head one day', on: this.on, yes: 'Kevin wears it', no: 'In your pocket', flip: () => { this.on = !this.on; }, icon: '<path d="M60 12 L78 88 Q60 98 42 88Z" fill="#efe2ee"/><g fill="none" stroke="#c8902f" stroke-width="5" stroke-linecap="round"><path d="M56 32 L66 38"/><path d="M52 49 L70 58"/><path d="M47 67 L74 78"/></g><ellipse cx="60" cy="92" rx="34" ry="10" fill="#a98bd0"/><path d="M28 94 Q24 112 60 112 Q96 112 92 94" fill="none" stroke="#e8609a" stroke-width="5"/>' } : null; }

  /** After he has been moved: it is soft, and comes along a moment later */
  update(dt) {
    const g = this.group; g.visible = this.on; if (!g.visible || !this.k.group.visible) { this.fresh = true; return; } const H = this.k.dog.b.head, S = this.root; S.updateWorldMatrix(true, false); a.setFromMatrixPosition(S.matrixWorld); S.matrixWorld.decompose(s1, q, b); const long = LONG * b.y; r.copy(REST).applyQuaternion(q);
    // Upside down it cannot point into the ground: it folds over to where his nose is
    const over = smooth(0.15, -0.5, r.y); if (over > 0) { f.set(0, 0, 1).applyQuaternion(q); f.y = 0; f.normalize().y = 0.08; r.lerp(f, over).normalize(); } b.copy(a).addScaledVector(r, long); if (this.fresh || b.distanceTo(this.at) > long * 2.5) { this.fresh = false; this.at.copy(b); this.v.set(0, 0, 0); }
    for (let n = Math.ceil(clamp(dt, 0, 0.05) / 0.008), h = Math.min(dt, 0.05) / Math.max(n, 1); n > 0; n--) { f.subVectors(b, this.at).multiplyScalar(620).addScaledVector(this.v, -17); this.v.addScaledVector(f, h); this.at.addScaledVector(this.v, h); }
    f.subVectors(this.at, a).normalize(); const w = f.angleTo(r), most = 0.62; if (w > most) f.lerp(r, 1 - most / w).normalize(); this.tip.quaternion.setFromUnitVectors(UP, f.applyQuaternion(q.invert()));
  }
}
