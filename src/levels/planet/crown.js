import * as THREE from 'three';
import { rng } from '../../core/util.js';
import { Toy } from '../toy.js';
import { lit } from './air.js';
import { R, apart } from './ball.js';
import { Shape, many } from './spot.js';

// The tree over the large flower (picker.js) can be told from all the others, and seen from afar: red blossoms sit on top of its crown, and the warm air over it carries red petals high up.
// The ball is so small that whatever is no taller than a tree is behind the curve after eighty meters. The petals rise high enough to be seen from the highest point and from the standing stones.

const V = THREE.Vector3, v = new V(), w = new V(), q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = new V(0, 1, 0), TAU = Math.PI * 2, SEEN = 210, MOST = 120, UPWARD = 150;
const COLOR = '{ float t = vPart.y, a = abs(vPart.z); vec3 wine = vec3(.245,.012,.060), coral = vec3(.80,.150,.095), pale = vec3(.90,.50,.32); vec3 c = mix(wine, coral, smoothstep(.06, .36, t)); c = mix(c, pale, smoothstep(.62, 1., t + a*.15)*.8); diffuseColor.rgb = c; through = c*.9; }';
const look = (key, o) => lit(new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), key, { vertHead: 'attribute vec4 part, aDo, aMo; varying vec4 vPart; uniform float uTime;\n' + (o.head || ''), norm: o.norm, vert: 'vPart = part; ' + o.vert, head: 'varying vec4 vPart; vec3 through;', color: COLOR, thin: 'through', after: o.after });
/** Five petals, one meter across. */
function blossom() { const S = new Shape(); for (let k = 0; k < 5; k++) S.grid(5, 4, (i, j) => { const s = j * 2 - 1, r = 0.03 + 0.47 * i, wide = 0.25 * Math.sin(Math.PI * (0.12 + 0.80 * i)) ** 0.7, a = (k / 5) * TAU, x = s * wide, y = 0.05 + 0.27 * Math.sin(i * 1.9) - 0.05 * s * s, c = Math.cos(a), e = Math.sin(a); return S.put(e * r + c * x, y, c * r - e * x, UP.toArray(), [0, i, s, k]); }); return S; }
/** One petal by itself, a little bowed. */
function petal() { const S = new Shape(); return S.grid(4, 3, (i, j) => { const s = j * 2 - 1, wide = 0.30 * Math.sin(Math.PI * (0.10 + 0.82 * i)) ** 0.7; return S.put(s * wide, 0.16 * Math.sin(i * Math.PI) - 0.10 * s * s, i - 0.5, UP.toArray(), [1, i, s, 0]); }); }

export class Crown extends Toy {
  constructor(level, tree) {
    super(level, 'crown'); this.d = tree.dir; this.group = new THREE.Group(); this.group.visible = false; const r = rng(29), L = this.#top(tree), g = blossom().done(L.length); g.computeVertexNormals(); this.blooms = many(g, look('crown', { vert: 'transformed.xz += .03*sin(uTime*1.1 + aDo.x*6.28)*transformed.y*4.; ' }), L.length); this.blooms.castShadow = false;
    L.forEach((p, i) => { const out = w.copy(p.out).addScaledVector(tree.dir, 1.1).normalize(); q.setFromUnitVectors(UP, out).multiply(q1.setFromAxisAngle(UP, r() * TAU)); const s = 0.36 + 0.26 * r(); this.blooms.setMatrixAt(i, M.compose(v.copy(p.at).addScaledVector(out, 0.04), q, w.setScalar(s))); g.do.setXYZW(i, r(), 0, 0, 0); }); this.group.add(this.blooms);
    // The petals in the air: the graphics card lets them rise by itself
    const f = petal().done(UPWARD); f.computeVertexNormals(); for (let i = 0; i < UPWARD; i++) { f.do.setXYZW(i, r() * TAU, r(), (i + r()) / UPWARD, 0.030 + 0.012 * r()); f.mo.setXYZW(i, 0.34 + 0.26 * r(), r() * TAU, 0.7 + r() * 1.3, r() * TAU); }
    const RISE = `vec3 gAt; mat3 gTurn; void rise(){ float T = fract(aDo.z + uTime*aDo.w), a = aDo.x + uTime*.22 + T*4.5, r = mix(.6, 2.6, aDo.y)*(1. + 3.2*T*T) + .5*sin(uTime*.7 + aDo.x*3.); gAt = vec3(sin(a)*r, ${(this.high * 0.9).toFixed(2)} + T*44., cos(a)*r); /* never smaller than a few pixels, however far away */ float k = aMo.x*(1. + length((viewMatrix*modelMatrix*instanceMatrix*vec4(gAt, 1.)).xyz)*.030)*smoothstep(0., .08, T)*smoothstep(1., .82, T), p = aMo.y + uTime*aMo.z, y = aMo.w + uTime*.6; float c = cos(p), s = sin(p), e = cos(y), f = sin(y); gTurn = mat3(e, 0., -f, 0., 1., 0., f, 0., e)*mat3(1., 0., 0., 0., c, s, 0., -s, c)*k; }`;
    this.air = many(f, look('crownair', { head: RISE, norm: 'rise(); objectNormal = gTurn*objectNormal/max(length(gTurn[0]), 1e-4);', vert: 'transformed = gTurn*transformed + gAt;', after: '{ /* the haze over the ground must not swallow them */ float far = smoothstep(30., 110., length(vViewPosition)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.25,.20,.11), far*.75); }\n' }), UPWARD); this.air.castShadow = false; q.setFromUnitVectors(UP, tree.dir); M.compose(tree.p, q, w.setScalar(1)); for (let i = 0; i < UPWARD; i++) this.air.setMatrixAt(i, M); this.group.add(this.air); level.globe.add(this.group); level.prime(this.group);
  }
  /** Where the highest leaves are, spread evenly over the crown. */
  #top(tree) {
    const cell = 0.42, best = new Map(), leaf = tree.kind.parts[tree.kind.parts.length - 1].near.attributes.position, q0 = new THREE.Quaternion().setFromUnitVectors(tree.dir, UP); for (let i = 0; i < leaf.count; i += 2) { v.fromBufferAttribute(leaf, i).applyMatrix4(tree.matrix); w.copy(v).sub(tree.p).applyQuaternion(q0); const k = Math.round(w.x / cell) + ',' + Math.round(w.z / cell), b = best.get(k); if (!b || w.y > b.y) best.set(k, { y: w.y, at: v.clone(), x: w.x, z: w.z }); }
    const all = [...best.values()], high = (this.high = Math.max(...all.map((p) => p.y))), low = high * 0.55, L = all.filter((p) => p.y > low), r = rng(5); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } q0.invert(); return L.slice(0, MOST).map((p) => ({ at: p.at, out: new V(p.x, 0, p.z).multiplyScalar(0.28).applyQuaternion(q0) }));
  }
  update() { const L = this.level, m = apart(this.d, L.top); this.group.visible = !L.cavern.in && L.high < 90 && m < SEEN; this.blooms.visible = m < 110; }
}
