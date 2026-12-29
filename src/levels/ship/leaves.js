import * as THREE from 'three';
import { shared } from '../../world/materials.js';
import { GLSL_HERE, LIGHT, RAIL } from './light.js';

// Everything green in the garden. The file has only a list of single leaves (tools/ship/leaves.py): where one grows, which way, how large it is, and which picture it has. One leaf of every kind is made here, and the graphics card puts it down as often as the list says.
// The light comes out of the grid of the room, once for the face of a leaf and once for its back, because a thin leaf with a lamp behind it glows.

const VS = /* glsl */`
attribute vec3 aPos, aWay, aFace; attribute vec4 aMore; attribute float aCell; uniform vec3 uLo, uSize; uniform float uBig, uTime, uLift, uGrow; uniform vec4 uCells[3]; varying vec2 vU; varying vec3 vN, vP, vFront, vBack; varying float vTint, vDark; ${GLSL_HERE} uniform float uMain; uniform vec3 uRail;
void main(){
  vec3 p = uLo + aPos*uSize, y = normalize(aWay), z = normalize(aFace - y*dot(y, aFace)), x = cross(y, z); float s = aMore.x*uBig*uGrow, sway = aMore.w;
  // The air is always moving a little, and without weight nothing hangs down any more
  float a = uTime*1.3 + dot(p, vec3(1.7, .9, 2.3)), k = sway*(.055*sin(a) + .035*sin(a*2.7 + aPos.x*90.)); y = normalize(y + x*k + z*k*.7 + vec3(0., uLift*.55*sway, 0.)); z = normalize(z - y*dot(y, z)); x = cross(y, z);
  vec3 q = position; q.z += uLift*sway*.12*q.y*q.y; vec3 w = p + (x*q.x + y*q.y + z*q.z)*s; vN = normalize(x*normal.x + y*normal.y + z*normal.z); vP = w; vec4 c = uCells[int(aCell*255. + .5)]; vU = c.xy + uv*c.zw; vTint = aMore.y; vDark = aMore.z;
  vec3 A; mat3 D; float R; hereAt(p, A, D, R); vec3 g = D[0]*vN.x + D[1]*vN.y + D[2]*vN.z; vFront = max(A*(1. + g), A*.2)*uMain + R*uRail; vBack = max(A*(1. - g), A*.2)*uMain + R*uRail;
  gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); }`;
const FS = /* glsl */`
uniform sampler2D uTc, uTn; uniform vec3 uMean, uCat, uCatWay; uniform float uThin, uNear, uCut; varying vec2 vU; varying vec3 vN, vP, vFront, vBack; varying float vTint, vDark;
void main(){
  vec4 n = texture2D(uTn, vU); float cut = clamp((n.b - .5)/max(fwidth(n.b), 1e-4)*.8 + .5, 0., 1.); vec3 v = cameraPosition - vP; float d = length(v); v /= d;
  // Right in front of the eye they thin out, so that the view is never full of one leaf
  float near = smoothstep(uNear*.45, uNear, d), hash = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  // Those that would cover the cat let one see her, as long and as high as she is and no more (as seeThrough in world/materials.js does it for the other levels)
  vec3 sC = vec3(uCat.x, uCat.y + .25, uCat.z) - cameraPosition, sP = vP - cameraPosition; float sL = dot(sC, sC), sT = dot(sP, sC)/max(sL, .01); if (sT > .02 && sT < .98 && sL < 100.) { vec3 sQ = sP/sT - sC, sD = uCatWay*.2; sD -= sC*dot(sD, sC)/sL; float sR = length(sQ - sD*clamp(dot(sQ, sD)/max(dot(sD, sD), 1e-4), -1., 1.)); if (sR < .45) { vec3 sW = vP*23.; sR += .055*sin(sW.x + 1.7*sin(sW.y*1.3))*sin(sW.z + 1.9*sin(sW.x*.7)); near *= max(smoothstep(.15, .31, sR), smoothstep(.88, .98, sT)); } }
  if (cut < uCut || near < hash) discard;
  vec3 a = dFdx(vP), b = dFdy(vP); vec2 e = dFdx(vU), f = dFdy(vU); vec3 N = normalize(vN), X = cross(b, N), Y = cross(N, a), T = X*e.x + Y*f.x, B = X*e.y + Y*f.y; float k = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20)); vec3 m = normalize(mat3(T*k, B*k, N)*vec3((n.rg - .50196)*1.4*smoothstep(6., 1.5, d), .8)); float side = dot(N, v) < 0. ? -1. : 1.; m *= side;
  vec3 al = texture2D(uTc, vU).rgb*mix(vec3(.62, .72, .60), vec3(1.10, 1.08, .84), vTint), on = side > 0. ? vFront : vBack, off = side > 0. ? vBack : vFront; if (side < 0.) al = mix(al, vec3(dot(al, vec3(.3, .6, .1)))*vec3(1.02, 1.12, .82), .35)*1.12; /* paler from below */
  float bump = 1. + (dot(m, normalize(v + vec3(0., 1.2, 0.))) - dot(N*side, normalize(v + vec3(0., 1.2, 0.))))*.8, open = mix(.30, 1., vDark); vec3 l = on*open*bump*(1. - uThin*.4) + off*open*uThin*vec3(1.0, 1.12, .42)*.6; vec3 h = normalize(v + vec3(0., 1., 0.)); float s = pow(max(dot(m, h), 0.), 34.)*.10 + pow(1. - max(dot(m, v), 0.), 5.)*.05; vec3 col = al*l + on*open*s;
  gl_FragColor = vec4(min(max(col, 0.), 40.), cut); }`;

/** One leaf of length 1: x across, y along, z out of its face. leaves.py has the same, for the bake. `plain`: fewer corners */
function shape({ w, nx, ny, fold, droop, wave }, plain) {
  if (plain) { nx = 3; ny = ny > 4 ? 3 : 2; } const pos = [], uv = [], index = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const u = (i / (nx - 1)) * 2 - 1, v = j / (ny - 1), a = Math.abs(u); pos.push(((u * w) / 2) * (1 - 0.1 * Math.abs(fold)), v * (1 - 0.18 * Math.abs(droop) * v), fold * w * 0.5 * a - droop * v * v + wave * a ** 1.5 * Math.sin(v * 9.4 + (u > 0 ? 1.3 : 0)) * Math.min(1, v * 2)); uv.push(u * 0.5 + 0.5, v); }
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; index.push(k, k + 1, k + nx + 1, k, k + nx + 1, k + nx); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); return g;
}
/** On Low there are fewer leaves, and larger ones: how many of a kind stay, and how much they grow */
const FEW = { apple: [0.36, 1.6], birch: [0.36, 1.6], lemon: [0.4, 1.55], ivy: [0.4, 1.5], bean: [0.5, 1.4], tomato: [0.7, 1.2], lettuce: [0.7, 1.15] }, few = (name) => FEW[name] || [0.5, 1.35];
/** t: the table out of garden.bin, color and relief: the sheet with their pictures. low(on) goes over to the smaller number, and back */
export function grow(t, get, color, relief) {
  const group = new THREE.Group(), pos = get(t.pos), way = get(t.way), more = get(t.more), lift = { value: 0 }, shapes = t.kinds.map((k) => [shape(k), shape(k, true)]), at = new THREE.Vector3(), lo = new THREE.Vector3(...t.lo), size = new THREE.Vector3(...t.size), split = (A, w, f, n, o, m, T) => { const b = new T(n * m); for (let i = 0; i < n; i++) for (let c = 0; c < m; c++) b[i * m + c] = A[(f + i) * w + o + c]; return b; };
  const mats = t.kinds.map((k) => new THREE.ShaderMaterial({ alphaToCoverage: true, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS, uniforms: { ...LIGHT, ...RAIL, uLo: { value: lo }, uSize: { value: size }, uBig: { value: t.big }, uTime: shared.uTime, uCat: shared.uCat, uCatWay: shared.uCatWay, uLift: lift, uGrow: { value: 1 }, uCut: { value: 0.1 }, uCells: { value: [0, 1, 2].map((i) => new THREE.Vector4(...(k.cells[i] || k.cells[0]))) }, uTc: { value: color }, uTn: { value: relief }, uMean: { value: new THREE.Vector3(...t.mean) }, uThin: { value: k.thin }, uNear: { value: 0.55 } } }));
  for (const [, kind, first, all] of t.lots) {
    const n = all, s = shapes[kind][0], g = new THREE.InstancedBufferGeometry(); g.index = s.index; for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); g.instanceCount = n; const P = split(pos, 3, first, n, 0, 3, Uint16Array), own = (k, a, w, norm = true) => g.setAttribute(k, new THREE.InstancedBufferAttribute(a, w, norm)); own('aPos', P, 3); own('aWay', split(way, 6, first, n, 0, 3, Int8Array), 3); own('aFace', split(way, 6, first, n, 3, 3, Int8Array), 3); own('aMore', split(more, 5, first, n, 0, 4, Uint8Array), 4); own('aCell', split(more, 5, first, n, 4, 1, Uint8Array), 1); // also as a part of 1: for whole numbers the driver builds the shader once more at the first draw, and the picture stands still for a tenth of a second
    const box = new THREE.Box3(); for (let i = 0; i < n; i++) box.expandByPoint(at.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).divideScalar(65535).multiply(size).add(lo)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 0.4; const o = new THREE.Mesh(g, mats[kind]); o.name = 'leaves ' + t.kinds[kind].name; const p = shapes[kind][1], h = new THREE.InstancedBufferGeometry(); h.index = p.index; for (const k in g.attributes) h.setAttribute(k, p.attributes[k] || g.attributes[k]); h.boundingBox = box; h.boundingSphere = g.boundingSphere; h.instanceCount = all > 60 ? Math.round(all * few(t.kinds[kind].name)[0]) : all; o.userData.both = [g, h]; o.userData.noWall = true; o.matrixAutoUpdate = false; group.add(o);
  } group.name = 'leaves'; const low = (on) => { for (const o of group.children) o.geometry = o.userData.both[+on]; mats.forEach((m, i) => { m.uniforms.uGrow.value = on ? few(t.kinds[i].name)[1] : 1; m.uniforms.uCut.value = on ? 0.5 : 0.1; }); };
  // What sits on a leaf: it needs the same sum as the shader above, for the middle of one leaf
  const y_ = new THREE.Vector3(), z_ = new THREE.Vector3(), x_ = new THREE.Vector3();
  const on = (l, p, n) => { const a = shared.uTime.value * 1.3 + l.at.x * 1.7 + l.at.y * 0.9 + l.at.z * 2.3, k = l.sway * (0.055 * Math.sin(a) + 0.035 * Math.sin(a * 2.7 + l.u * 90)), up = lift.value, s = l.size * mats[l.kind].uniforms.uGrow.value, [qy, qz, ny, nz] = l.mid; y_.copy(l.y).addScaledVector(l.x, k).addScaledVector(l.z, k * 0.7); y_.y += up * 0.55 * l.sway; y_.normalize(); z_.copy(l.z).addScaledVector(y_, -y_.dot(l.z)).normalize(); p.copy(l.at).addScaledVector(y_, qy * s).addScaledVector(z_, (qz + up * l.sway * 0.12 * qy * qy) * s); n.copy(y_).multiplyScalar(ny).addScaledVector(z_, nz).normalize(); return p; };
  /** `n` leaves of one kind with their faces up, `apart` from each other and with no other one right above them. Only such that are there on Low as well. near: the ones next to this place */
  const perch = (name, n, apart, near) => {
    const kind = t.kinds.findIndex((k) => k.name === name), l = [], all = []; if (kind < 0) return l; const { fold, droop } = t.kinds[kind], d = Math.abs(droop), mid = [0.5 * (1 - 0.09 * d), -0.25 * droop, 0.5 * droop * 2, 1 - 0.18 * d], up = new THREE.Vector3();
    for (const [, k, first, count] of t.lots) if (k === kind) { const stay = count > 60 ? Math.round(count * few(name)[0]) : count; for (let i = first; i < first + stay; i++) { const p = [0, 1, 2].map((c) => pos[i * 3 + c] / 65535), y = new THREE.Vector3().fromArray(way, i * 6).normalize(), z = new THREE.Vector3().fromArray(way, i * 6 + 3); z.addScaledVector(y, -y.dot(z)).normalize(); const o = { kind, mid, u: p[0], at: new THREE.Vector3(...p).multiply(size).add(lo), y, z, x: x_.crossVectors(y, z).clone(), size: (more[i * 5] / 255) * t.big, sway: more[i * 5 + 3] / 255 }; on(o, (o.p = new THREE.Vector3()), up); o.up = up.y; all.push(o); } }
    const free = all.filter((o) => o.up > 0.55 && o.size > 0.055 && !all.some((q) => q !== o && q.p.y > o.p.y + 0.004 && q.p.y < o.p.y + 0.25 && Math.hypot(q.p.x - o.p.x, q.p.z - o.p.z) < 0.035)); if (near) free.sort((a, b) => a.p.distanceTo(near) - b.p.distanceTo(near)); for (const o of near ? free : free.map((o) => [(o.u * 7919) % 1, o]).sort((a, b) => a[0] - b[0]).map((k) => k[1])) if (l.length < n && !l.some((q) => q.p.distanceTo(o.p) < apart)) l.push(o); return l;
  };
  return { group, lift, low, on, perch, near: mats.map((m) => m.uniforms.uNear) };
}
