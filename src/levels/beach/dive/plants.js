import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, TAU } from '../../../core/util.js';
import { wet } from './water.js';

// What bends in the swell: sea fans, sea plumes and sea rods, which are corals too, and tufts of algae. All four share one sheet of pictures, see tools/dive/surfaces.py.

const V3 = THREE.Vector3, FAN = [0, 0], PLUME = [0.5, 0], TUFT = [0, 0.5], ROD = [0.5, 0.5];
/** An upright card of w by h meters with its foot at zero, hollow by `bow`. */
function card(w, h, nx, ny, [u0, v0], bow = 0, lean = 0, u = 0.5) {
  const g = new THREE.PlaneGeometry(w, h, nx, ny).translate(0, h / 2, 0), p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w, y = p.getY(i) / h; p.setZ(i, bow * x * x * 4 + lean * y * y); p.setY(i, y * h - (lean * lean * y * y * 0.4) / h); t.setXY(i, u0 + (0.5 + x * u * 2) * 0.5, v0 + (1 - y) * 0.498 + 0.001); } g.computeVertexNormals(); return g;
}
const fan = (q) => { const g = card(1, 1, q ? 12 : 5, q ? 8 : 3, FAN, 0.05), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sin(p.getX(i) * 7 + p.getY(i) * 4) * 0.025 * p.getY(i)); g.computeVertexNormals(); return g; };
const plume = (q, n) => { const R = rng(5), l = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R() * 0.8, h = R.range(0.65, 1), g = card(0.5 * h, h, 2, q ? 7 : 3, PLUME, 0.03, R.range(0.12, 0.34), 0.25); g.rotateY(R() * 2.4 - 1.2); g.translate(0, 0, 0.02); g.rotateY(a); l.push(g); } return mergeGeometries(l); };
const tuft = () => mergeGeometries([0, 1.05, 2.1].map((a, i) => card(1, 1, 1, 1, TUFT, 0, 0.1).rotateY(a + i * 0.1)));
/** A candelabra of thick branches that all turn up. */
function rod(q) {
  const R = rng(12), l = [], arm = (a, d, r, n, len) => {
    const pts = [a.clone()], v = d.clone(), at = a.clone(); for (let i = 0; i < 5; i++) { v.lerp(new V3(d.x * 0.25, 1, d.z * 0.25), 0.42).normalize(); at.addScaledVector(v, len / 5); pts.push(at.clone()); if (n && (i === 1 || (i === 3 && n > 1))) { const w = R() * TAU; arm(at, new V3(Math.cos(w), 0.25, Math.sin(w)).normalize(), r * 0.88, n - 1, len * R.range(0.55, 0.8)); } }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), q ? 9 : 4, r, q ? 6 : 3), p = g.attributes.position, t = g.attributes.uv, c = new V3(), k = pts.at(-1); for (let i = 0; i < p.count; i++) { c.fromBufferAttribute(p, i); t.setXY(i, ROD[0] + 0.02 + t.getY(i) * 0.12 + 0.1 * (l.length % 3), ROD[1] + 0.02 + t.getX(i) * 0.45); } l.push(g); const e = new THREE.SphereGeometry(r, q ? 6 : 3, 3).translate(k.x, k.y, k.z), s = e.attributes.uv; for (let i = 0; i < s.count; i++) s.setXY(i, ROD[0] + 0.1, ROD[1] + 0.1); l.push(e);
  };
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + R(); arm(new V3(0, -0.03, 0), new V3(Math.cos(a), 0.7, Math.sin(a)).normalize(), 0.021, 2, R.range(0.6, 0.8)); } return mergeGeometries(l);
}
export const SHAPES = { fan: () => [fan(1), fan(0), fan(0)], plume: () => [plume(1, 9), plume(0, 6), plume(0, 4)], tuft: () => [tuft(), tuft(), tuft()], rod: () => [rod(1), rod(0), rod(0)] };
/** `soft`: how far the swell moves it. */
export const plantSkin = (map, name, soft, thin = 0.5) => wet(new THREE.MeshStandardMaterial({ map, alphaTest: name === 'rod' ? 0 : 0.42, side: name === 'rod' ? THREE.FrontSide : THREE.DoubleSide, roughness: 0.9 }), {
  key: 'p' + name, thin, uniforms: {}, after: `{ float h = position.y; vec3 o = (modelMatrix*instanceMatrix[3]).xyz; float s = length(instanceMatrix[1].xyz); vec2 w = uwSurge*(1. + .35*sin(o.x*.7 + o.z)) + .05*vec2(sin(uwT*1.1 + o.x*3. + h*2.), cos(uwT*.9 + o.z*3. + h*2.)); uwP.xz += w*h*h*s*${soft.toFixed(2)}; uwP.y -= dot(w, w)*h*h*s*${(soft * 0.5).toFixed(2)}; }` });
