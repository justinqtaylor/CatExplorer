import * as THREE from 'three';
import { smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { Toy } from '../toy.js';
import PLAN from './garden.json';
import { DECK, P, STEP, depth, level as floorAt, where } from './plan.js';
import { place } from './furnish.js';
import { RAIL, addFine } from './light.js';
import { ROOM, material } from './matter.js';
import { pixels } from '../../photo/pixels.js';
import { PROBES } from './picture.js';
import { flat, pieces, unpack, url } from './world.js';
import { grow } from './leaves.js';
import { CARD, Hana } from './hana.js';
import { CARD as NINE, Fish } from './fish.js';
import { APPLE, CARD as NEST, Tree } from './tree.js';
import { CARD as EMPTY, Soil, bed, turned } from './soil.js';
import { Birds, CARD as MORNING } from './birds.js';
import { Tomato } from './tomato.js';
import { DAWN, GLSL_RIPPLE, WATER, misty } from './haze.js';
import { Air } from './air.js';

// Deck 6, the garden. It is locked until the captain has said what she is called and that the cat is welcome on her ship. From then on it stays open.
// The room is a file of its own (garden.bin, tools/ship/garden.py). It is fetched when the hatch opens, or at the beginning if it is open already. What stands where is in garden.json.

/** How strong the light of the planet is, under way and while the engines rest */
const COOL = [2.6, 3.6];
const SKY = ((a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)])(0.055, 0.112);
const K = DECK.garden, Y = K.y, PI = Math.PI, V = THREE.Vector3, v = new V(), HULL = P.hull;
/** Is the captain her friend? Whoever has done `Something in the hold` in an older game has been told her name as well */
const free = (game) => game.noted('met_captain') || game.noted('hold_done');
const card = () => ({ id: 'garden', name: 'The garden', hint: 'Look around in the garden. The lift stops there, one deck below the bridge', cap: 2, got: 0 });
const all = () => [card(), CARD(), NINE(), NEST(), EMPTY(), MORNING()];
export const cards = (game) => (free(game) ? all() : []);
const SAY = { open: ['And I\u2019ve unlocked the garden for you. It\u2019s one deck down.', 'Hana looks after it. She likes company. She\u2019d never say so, so I\u2019m telling you.'], late: ['I\u2019ve unlocked the garden for you, too. It\u2019s one deck down.', 'Hana can\u2019t sleep either. She\u2019d like some company tonight.'] };

// ---- What stops her
const TRUNK = { apple: APPLE, birch: [[0, 0, 0.08, 0.08, 0.5, 2.6, 'nocam'], [0.08, 0.04, 0.07, 0.07, 2.6, 5, 'nocam']], lemon: [[0, 0, 0.065, 0.065, 0.5, 1.2, 'nocam']] };
const SHAPE = {
  planter: (w, h, d, o) => [[0, 0, w / 2, d / 2, 0, h - 0.02, 'plot'], ...TRUNK[o.id]], bed: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h - 0.03, 'plot']], tub: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h - 0.02, 'plot']], channel: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h - 0.02, 'plot']], tank: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h]],
  bench: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h], [0, d / 2 + 0.06, w / 2, 0.03, h, h + 0.84], ...[0.86, 1.22].map((y) => [0, d / 2 - 0.06, w / 2, 0.12, h + y - 0.013, h + y + 0.013, 'nocam'])], seat: (w, h, d) => [[0, 0, w / 2, d / 2, h - 0.04, h, 'nocam'], ...[-1, 1].map((s) => [s * (w / 2 - 0.28), 0, 0.035, d / 2 - 0.03, 0, h - 0.04, 'nocam'])],
  rack: (w, h, d, o) => [[0, 0, w / 2, d / 2, o.y, o.y + h, 'nocam']], // troughs on a wall, all of them as one, so that nobody who floats gets in between or behind them
  tanks: (w, h) => [-0.55, 0.55].flatMap((x) => [[x, 0, 0.46, 0.19, 0, h], [x, 0, 0.19, 0.46, 0, h], [x, 0, 0.34, 0.34, 0, h]]),
};
export function beds(add) {
  const put = (on, turn, list, tag) => { const q = place(on, 'garden'), a = q.yaw + (turn * PI) / 180, s = Math.sin(a), c = Math.cos(a); for (const [x, z, hx, hz, y0, y1, t = tag] of list) { const b = add({ x: q.x + c * x + s * z, z: q.z - s * x + c * z, hx, hz, yaw: a, bottom: Y + y0, top: Y + y1, tag: t }); if (t === 'plot') b.foot = 'soft'; if (tag === 'soft') bed.box = b; } };
  for (const o of PLAN.things) { const [w, h, d] = o.size; put(o.on, o.turn || 0, SHAPE[o.k]?.(w, h, d, o) || [[0, 0, w / 2, d / 2, 0, h]], o.id === 'soft' ? 'soft' : o.k); } for (const [i, d, x, r, h] of PLAN.pots) put([i, d, x], 0, [[0, 0, r * 0.85, r * 0.85, 0, h, 'nocam']]); for (const [z, w, h] of PLAN.arches) for (const s of [-w, w]) put([0, z, s], 0, [[0, 0, 0.03, 0.17, 0, h - 0.6, 'nocam']]);
  const N = P.rooms.garden.n, out = P.shaft.out; for (let i = -N; i <= N; i++) put([i, (out + HULL) / 2, 0], 0, [[0, 0, HULL * Math.tan(STEP / 2), (HULL - out) / 2, 6.4, K.h, 'roof']]); // below the duct and the beams, for when she floats up there
}

// ---- How it gets into the ship
const breath = () => new Promise((ok) => { const t = setTimeout(ok, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(ok, 0); }); });
/** The grid with the light of this room, as setGrids of the market makes them: all of it, and only how strong and from where */
function grid(g) {
  const [nx, ny, nz] = g.n, d = g.data, h = new Uint8Array(nx * ny * nz * 4), L = (o) => d[o] * 0.3 + d[o + 1] * 0.6 + d[o + 2] * 0.1, tex = (a, y) => { const t = new THREE.Data3DTexture(a, nx, y, nz); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const o = ((z * ny + y) * nx + x) * 4, at = (b) => ((z * ny * 4 + y + b * ny) * nx + x) * 4; for (let k = 0; k < 3; k++) h[o + k] = Math.round(L(at(k + 1))); h[o + 3] = Math.min(255, Math.round(Math.sqrt(g.K) * L(at(0)))); } return { A: tex(d, ny * 4), H: tex(h, ny), o: new V(...g.o), s: new V(...g.s), n: new V(...g.n), k: g.K, r: g.Kr };
}
/** The trunk and the limbs of a tree (bark, birch) thin out right in front of the eye, and a little further off where they would cover the cat */
const WOOD = /* glsl */`if (vLay == 22 || vLay == 23) { vec3 sP = vP - cameraPosition, sC = vec3(uCat.x, uCat.y + .22, uCat.z) - cameraPosition; float sL = dot(sC, sC), sT = dot(sP, sC)/max(sL, .01), k = smoothstep(.84, .94, length(sP)); if (sT > .02 && sL < 100.) { vec3 sQ = sP/sT - sC, sD = uCatWay*.2; sD -= sC*dot(sD, sC)/sL; float sR = length(sQ - sD*clamp(dot(sQ, sD)/max(dot(sD, sD), 1e-4), -1., 1.)); k *= max(max(smoothstep(.24, .31, sR), smoothstep(.80, .86, sT)), smoothstep(1.30, 1.42, length(sP))); } if (k < fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; }
  `;
/** The same material as everywhere on board, with the pictures of the garden: soil, bark, clay, moss and pebbles */
function earthen(m, W) { m.uniforms = { ...m.uniforms, uTc: { value: W.color }, uTn: { value: W.relief }, uMean: { value: W.mean }, uCat: shared.uCat, uCatWay: shared.uCatWay }; m.fragmentShader = m.fragmentShader.replace('uMean[21]', `uCat, uCatWay, uMean[${W.mean.length}]`).replace('uMean[vLay]', 'uMean[vLay - 21]').replace('float L = float(vLay);', 'float L = float(vLay - 21);').replace('if (vLay < 10 || vLay > 12 && vLay < 19)', 'if (true)').replace('void main(){', 'void main(){ ' + WOOD); return m; }

/** The hoops over the path with their handrails and lamps, and the fruit and stalks along the path, thin out right in front of the eye, as the leaves on them do */
const HOOPS = /* glsl */`if (vP.y > ${(Y + 0.2).toFixed(1)} && vP.y < ${(Y + 3.2).toFixed(1)} && abs(vP.x) < 2. && vP.z > 4.3 && vP.z < 11.1 && smoothstep(.40, .80, distance(vP, cameraPosition)) < fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) + .004) discard;
  `;
function hoops(m) { m.fragmentShader = m.fragmentShader.replace('void main(){', 'void main(){ ' + HOOPS); return m; }
/** Stems, sticks and strings do it like the limbs of the trees, and let one see her as well */
function stems(m) { if (!m.fragmentShader.includes('uMean[21]')) return m; m.uniforms = { ...m.uniforms, uCat: shared.uCat, uCatWay: shared.uCatWay }; m.fragmentShader = m.fragmentShader.replace('uMean[21]', 'uCat, uCatWay, uMean[21]').replace('void main(){', 'void main(){ ' + WOOD.replace('vLay == 22 || vLay == 23', 'true')); return m; }

/** For the walls and all that stands around: the light of the planet, and the planet itself where the floor is wet */
function planetlit(m) {
  if (!m.defines.DAY) return m; m.uniforms = { ...m.uniforms, uDay: DAWN.uSky }; const at = m.fragmentShader.indexOf('// the window in what shines'), from = m.fragmentShader.lastIndexOf('if (uDay.g > 0.)', at); if (at < 0 || from < 0) return m;
  m.fragmentShader = `${m.fragmentShader.slice(0, from)}if (uDay.g > 0.) { vec3 q = reflect(-v, m); float t = (${(HULL + 0.33).toFixed(2)} - vP.z)/max(q.z, 1e-3), s = .10 + ro*1.6, k = ro*.5; vec3 h = vP + q*t; col += uDay*(f0*ab.x + ab.y)*step(0., q.z)*smoothstep(2.2 + s, 2.2 - s, abs(h.x))*smoothstep(.5 - s, .5 + s, h.y - uRoom.x)*smoothstep(6.3 + s, 6.3 - s, h.y - uRoom.x)*(.05 + .9*smoothstep(cos(.10 + k), cos(max(.10 - k, 0.)), dot(q, vec3(${SKY.map((n) => n.toFixed(4)).join(', ')})))/(1. + k*k*60.))*clamp(open*6., 0., 1.); } ${m.fragmentShader.slice(at)}`; return m;
}
/** What falls out of the open hatch into the shaft: a warm light with some green in it. Below the deck it only gets through the hole in the middle */
const GATE = { value: new THREE.Color(0, 0, 0) }, GLOW = new THREE.Color(9, 9.4, 4.8), SPILL = /* glsl */`{ vec3 c = mix(vec3(clamp(vP.x, -.8, .8), clamp(vP.y, ${Y.toFixed(1)}, ${(Y + P.door.h).toFixed(2)}), 3.6), vec3(0., ${(Y + 1.1).toFixed(1)}, 3.6), .45) - vP; float q = dot(c, c); c *= inversesqrt(q); float f = 3.4*max(dot(n, c), 0.)*max(c.z, 0.)/(3.1416*q + 3.4); if (vP.y < ${(Y - 0.06).toFixed(2)}) f *= smoothstep(2.25, 1.95, length(vP.xz + c.xz*((${Y.toFixed(1)} - vP.y)/max(c.y, .01)))); if (vP.z > 3.52) f = 0.; l += f*uGate*uMain; open += f*uGate.g; }
  `;
function spill(m) { const s = new THREE.ShaderMaterial({ defines: m.defines, uniforms: { ...m.uniforms, uGate: GATE }, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader.replace('varying vec3 vP, vN;', 'varying vec3 vP, vN; uniform vec3 uGate;').replace('float nv = clamp(dot(n, v), .02, 1.);', SPILL + 'float nv = clamp(dot(n, v), .02, 1.);') }); for (const k of ['transparent', 'depthWrite', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'side']) s[k] = m[k]; return misty(s); }

/** The glass of the tank and what shines in the water: beams of light from the lamp above it, the water line, and the room in the glass in front. How the water darkens what is in it is in haze.js */
const POOL = { vertexShader: 'varying vec3 vP, vN, vQ; void main(){ vQ = position; vec4 w = modelMatrix*vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: /* glsl */`varying vec3 vP, vN, vQ; uniform vec3 uHalf, uEye, uSky; uniform samplerCube uCube; uniform float uCubeK, uMain, uTime; uniform vec3 uProbe; uniform vec4 uRoom, uAir; uniform sampler2D uMistTex; ${ROOM} ${GLSL_RIPPLE}
  void main(){ vec3 r = normalize(vQ - uEye), t = (sign(r)*uHalf - vQ)/(sign(r)*max(abs(r), vec3(1e-4))); float len = max(min(t.x, min(t.y, t.z)), 0.); vec3 d = normalize(vP - cameraPosition), N = normalize(vN); float up = step(.5, N.y), f = .02 + .98*pow(1. - max(-dot(d, N), 0.), 5.); vec3 n = normalize(N + up*vec3(sin(vP.x*31. + uTime*1.7) + sin(vP.z*47. - uTime*2.1), 0., sin(vP.z*37. + uTime*1.9))*.02);
    // the beams: how much light the way through the water meets
    float s = 0.; for (int i = 0; i < 6; i++) { vec3 q = vQ + r*len*(float(i) + .5)/6.; s += ripple((q.xz + vec2(.22, .10)*(uHalf.y - q.y))*.8, uAir.x)*(.25 + .75*(q.y/uHalf.y*.5 + .5)); } vec3 c = vec3(.040, .115, .115)*s/6.*min(len*1.6, 1.)*uMain; float a = 1. - exp(-len*.10);
    // looking up from below, the surface is a mirror that moves. Its edge at the glass is a bright line
    float top = 1. - step(.5, N.y); if (r.y > 0. && t.y <= len + 1e-4) { vec2 h = (vQ + r*len).xz; float k = ripple(h*1.7, uAir.x*1.4); c += top*vec3(.10, .21, .20)*(.35 + 1.4*k)*uMain; a = max(a, top*.55); }
    float line = top*smoothstep(.014, .004, uHalf.y - .004 - vQ.y); c += line*vec3(.30, .42, .38)*uMain; a = max(a, line*.6);
    // glass is not quite clear: a little dust, and at the bottom a thin film of green
    c += vec3(.010, .016, .010)*smoothstep(-uHalf.y + .16, -uHalf.y, vQ.y)*top*uMain; vec3 m = room(vP, reflect(d, n), up > .5 ? .05 : .0); gl_FragColor = vec4(c + m*uMain*f*1.25, clamp(a + f, 0., 1.)); }` };

/** On this deck the wall of the shaft stands between the garden and the rest of the ship, and one can only see through the open hatches in it. What isn't behind one of them from here is not drawn, which is more than half of the work. This goes by the layers, because with `visible` others already say what is there and what isn't */
class Slit {
  constructor(level) {
    this.level = level; this.off = new Set(); this.list = null; this.wait = 0; this.on = false; this.b = new THREE.Sphere(); this.F = new THREE.Frustum(); this.M = new THREE.Matrix4(); this.gates = new Map(P.decks.filter((k) => P.rooms[k.key]).map((k) => [k.key, { k, E: [0, 1, 2, 3].map(() => new THREE.Plane()), q: [0, 1, 2, 3].map(() => new V()), all: false, none: true }]));
    level.scene.onBeforeRender = (r, scene, cam) => { if (this.on && cam === level.game.camera) { this.#look(cam); this.dusk?.(cam); } }; // not before: only now the camera is where it will be in this picture
  }
  /** Everything there is. The parts of the ship never move, so for them the box they are in is known. free: what is never left out by itself, the cord of the phone and the paper chains */
  #gather() {
    const { level, off } = this, own = level.garden.group, out = level.outside?.group || level.picture.outside.group, l = (this.list = []), go = (o, mine) => {
      if (o === out) return; mine ||= o === own; const free = o.parent === level.scene && o.isMesh && !o.isSkinnedMesh && !o.frustumCulled && !!o.material.isMeshStandardMaterial;
      if ((o.isMesh || o.isPoints) && (o.frustumCulled || mine || free) && (o.layers.mask & 1 || off.has(o))) { const x = (o.userData.area || (mine && /_garden$|^leaves/.test(o.name))) && !o.isInstancedMesh && o.geometry.boundingBox?.clone().applyMatrix4(o.matrixWorld), box = x && { c: x.getCenter(new V()), h: x.getSize(new V()).multiplyScalar(0.5).addScalar(o.geometry.isInstancedBufferGeometry ? 0.3 : 0.01) }; l.push({ o, mine: mine && !o.userData.out, free, box }); } for (const c of o.children) go(c, mine);
    }; go(level.scene, false); this.wait = 2;
  }
  /** One hatch from where the camera is: is it in the picture at all (none), or is the camera in it (all)? E: what one sees through it is between these four */
  #gate(g, c, inside) {
    const { k, E, q } = g, w = P.door.hw + 0.06, z = P.shaft.out, y0 = k.y - 0.1, y1 = k.y + P.door.h + 0.06; g.all = Math.abs(c.z - z) < 0.4 && Math.abs(c.x) < w + 0.4 && c.y > y0 - 0.4 && c.y < y1 + 0.4; g.none = !g.all; if (g.all || !k.open || c.z > z !== inside) return;
    // Which part of the opening one sees, in steps. The galleries of the decks between have only the hole in the middle and that of the lift
    let l = 9, r = -9, d = 9, u = -9; for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) { v.set((i / 2 - 1) * w, y0 + ((y1 - y0) * j) / 6, z); if (this.F.planes.some((p) => p.distanceToPoint(v) < (k === K ? -0.22 : -0.5)) || P.decks.some((e) => this.#floor(e, c))) continue; l = Math.min(l, i); r = Math.max(r, i); d = Math.min(d, j); u = Math.max(u, j); } if (r < 0) return;
    const x0 = Math.max(l / 2 - 1.5, -1) * w, x1 = Math.min(r / 2 - 0.5, 1) * w, dy = (y1 - y0) / 6, a = y0 + Math.max(d - 1, 0) * dy, b = y0 + Math.min(u + 1, 6) * dy; g.none = false; q[0].set(x0, a, z); q[1].set(x1, a, z); q[2].set(x1, b, z); q[3].set(x0, b, z); E.forEach((e, i) => e.setFromCoplanarPoints(c, q[(i + 1) % 4], q[i])); if (E[0].distanceToPoint(v.set((x0 + x1) / 2, (a + b) / 2, z)) < 0) for (const e of E) e.negate();
  }
  /** Is the gallery of this deck between the camera and v? */
  #floor(e, c) { const t = (e.y - 0.06 - c.y) / (v.y - c.y); if (e.n < 2 || !(t > 0.02 && t < 0.98)) return false; const x = c.x + (v.x - c.x) * t, z = c.z + (v.z - c.z) * t; return Math.hypot(x, z) > P.shaft.hole + 0.3 && !(z < -2 && Math.abs(x) < 1); }
  /** The wall of the shaft goes from the floor to the ceiling, so whatever lies behind it as seen from above can't be seen at all. What is behind a round thing has no dents, and so the four corners of a box are enough */
  #behind(c, q, h) { const R = P.shaft.out - 0.05; for (const i of [-1, 1]) for (const j of [-1, 1]) { const x = q.x + i * h.x - c.x, z = q.z + j * h.z - c.z, t = -(c.x * x + c.z * z) / (x * x + z * z); if (!(t > 0) || (t < 1 ? Math.hypot(c.x + x * t, c.z + z * t) : Math.hypot(c.x + x, c.z + z)) > R) return false; } return true; }
  update(dt, on) { this.on = on; if (on) { if (!this.list || (this.wait -= dt) < 0) this.#gather(); return; } for (const o of this.off) o.layers.enable(0); this.off.clear(); this.list = null; }
  #look(cam) {
    const { off, b, M, F } = this, c = cam.position, near = Math.tan((cam.fov * PI) / 360) / 0.6, far = ({ c: q, h }) => near * Math.hypot(Math.max(Math.abs(c.x - q.x) - h.x, 0), Math.max(Math.abs(c.y - q.y) - h.y, 0), Math.max(Math.abs(c.z - q.z) - h.z, 0)) /* how far away it is, or how small it looks */, z = P.shaft.out, inside = depth(c.x, c.z) > z - 0.1; F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const [n, g] of this.gates) if (!inside || n === 'garden') this.#gate(g, c, inside); const mine = this.gates.get('garden');
    for (const { o, mine: own, free, box } of this.list) {
      const q = b.center; if (box) q.copy(box.c); else if (free) { if (o.isInstancedMesh) q.setFromMatrixPosition(M.fromArray(o.instanceMatrix.array)); else q.fromBufferAttribute(o.geometry.attributes.position, 0); b.radius = 99; } /* they are where they begin */ else { const s = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere; if (s) b.copy(s).applyMatrix4(o.matrixWorld); else if (own) { q.setFromMatrixPosition(o.matrixWorld); b.radius = 2; } else continue; }
      // From in here: the garden, and as much of the shaft as the hatch shows. From the shaft: the shaft, and what the hatches show. All of them are in the same wall, so nobody looks through two at once
      const A = o.userData.area, room = own ? 'garden' : A ? (this.gates.has(A) ? A : null) : depth(q.x, q.z) > z - 0.05 ? floorAt(q.y) : null, g = inside ? (room === 'garden' ? null : mine) : room && this.gates.get(room), within = (e) => e.distanceToPoint(q) > -(box ? Math.abs(e.normal.x) * box.h.x + Math.abs(e.normal.y) * box.h.y + Math.abs(e.normal.z) * box.h.z : b.radius);
      const see = (!g || (!(inside && room) && !g.none && (g.all || g.E.every(within)))) && (!box || (F.planes.every(within) && !(inside && own && this.#behind(c, box.c, box.h)) && !(o.userData.reach && far(box) > o.userData.reach[+!!shared.low]))); if (see && box && o.userData.thin) o.userData.thin(far(box)); if (see === off.has(o)) { if (see) { off.delete(o); o.layers.enable(0); } else { off.add(o); o.layers.disable(0); } }
    }
  }
}

/** A few of the triangles of a shape. The corners stay the same, only the list is new. size: how large the shape is drawn */
function some(g, l, size) { const p = g.attributes.position, h = new THREE.BufferGeometry(), x = new THREE.Box3(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(new THREE.BufferAttribute(p.count < 65536 ? new Uint16Array(l) : new Uint32Array(l), 1)); for (const i of l) x.expandByPoint(v.fromBufferAttribute(p, i)); h.boundingBox = x; h.boundingSphere = x.getBoundingSphere(new THREE.Sphere()); h.boundingSphere.radius = x.getSize(v).multiply(size).length() / 2 / Math.max(size.x, size.y, size.z); return h; }
/** Cuts what is large and wide in two until it isn't any more, because only what lies outside of the picture as a whole is left out */
async function halves(g, size, rest) {
  const I = g.index.array, b = g.boundingBox, x = (b.max.x - b.min.x) * size.x, z = (b.max.z - b.min.z) * size.z, k = x > z ? 0 : 2; if (I.length < 15000 || Math.max(x, z) < 2.4) return [g]; const A = g.attributes.position, { array: a, itemSize: w } = A, m = (b.min.getComponent(k) + b.max.getComponent(k)) * 1.5 * 65535, l = [[], []];
  for (let i = 0; i < I.length; i += 3) l[+(a[I[i] * w + k] + a[I[i + 1] * w + k] + a[I[i + 2] * w + k] > m)].push(I[i], I[i + 1], I[i + 2]); await rest(); if (!l[0].length || !l[1].length) return [g]; const out = []; for (const q of l) { out.push(...(await halves(some(g, q, size), size, rest))); await rest(); } return out;
}

export class Garden extends Toy {
  constructor(level) {
    super(level, 'garden'); const G = this.game; this.free = this.out = free(G); this.told = G.noted('garden_told'); this.slit = new Slit(level); this.been = G.noted('garden_in'); this.toys = [(this.hana = new Hana(level)), (this.fish = new Fish(level)), (this.tree = new Tree(level)), (this.soil = new Soil(level)), (this.birds = new Birds(level)), (this.tomato = new Tomato(level))];
    level.log.add({ id: 'ship:garden', title: 'The garden', from: 'the captain', act: 'garden', about: 'The captain has unlocked the garden for you. Hana looks after it, and she likes company.', begun: () => this.out && !!this.group, done: () => this.been, next: () => 'Take the lift to the garden. It\u2019s one deck below the bridge', marks: () => { const k = level.lead(new V(0, Y + 1, P.shaft.out), 'The garden'); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.8, label: k.label }]; } });
  }
  /** What the captain says about it, once */
  news() { if (!this.free || this.told) return []; this.told = true; this.game.note('garden_told'); return this.level.crew.grave ? SAY.late : SAY.open; }
  async start() { this.#leaf(); if (this.free) { await this.#fetch(false); this.#open(); } }

  /** The leaf of the hatch is a part of the shaft. Here it is taken out of it, so that it can be gone */
  #leaf() {
    this.leaf = []; const pic = this.level.picture; for (const o of [...pic.parts]) {
      if (o.userData.area !== 'shaft') continue; const g = o.geometry, b = g.boundingBox, [sx, sy, sz] = o.scale.toArray(), [ox, oy, oz] = o.position.toArray(); if (oy + b.max.y * sy < Y || oy + b.min.y * sy > Y + 2.3 || oz + b.max.z * sz < 3.3) continue;
      const p = g.attributes.position, I = g.index.array, on = (i) => { const x = ox + p.getX(i) * sx, y = oy + p.getY(i) * sy, z = oz + p.getZ(i) * sz; return Math.abs(x) < 0.8 && y > Y + 0.005 && y < Y + 2.16 && z > 3.3 && z < 3.78; }, stay = [], go = []; for (let i = 0; i < I.length; i += 3) (on(I[i]) && on(I[i + 1]) && on(I[i + 2]) ? go : stay).push(I[i], I[i + 1], I[i + 2]); if (!go.length) continue;
      const part = (l) => new THREE.BufferAttribute(p.count < 65536 ? new Uint16Array(l) : new Uint32Array(l), 1), h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(part(go)); h.boundingBox = g.boundingBox; h.boundingSphere = g.boundingSphere; g.setIndex(part(stay)); const m = new THREE.Mesh(h, o.material); m.position.copy(o.position); m.scale.copy(o.scale); m.matrixAutoUpdate = false; m.updateMatrix(); Object.assign(m.userData, o.userData); m.renderOrder = o.renderOrder; m.name = 'leaf of the hatch'; this.level.scene.add(m); pic.parts.push(m); this.leaf.push(m);
    }
  }
  /** The shaft comes in pieces that go all the way round it. Around this deck they are cut into smaller ones, because through the hatch one only sees a few of them. The corners stay the same, only the lists of triangles are new */
  async #cut(rest) {
    const pic = this.level.picture; for (const o of [...pic.parts]) {
      const g = o.geometry, b = g.boundingBox, s = o.scale, at = o.position; if (o.userData.area !== 'shaft' || this.leaf.includes(o) || !g.index || g.index.count < 15000 || at.y + b.max.y * s.y < Y - 1 || at.y + b.min.y * s.y > Y + 2) continue; await rest();
      const p = g.attributes.position, I = g.index.array, cells = new Map(); for (let i = 0; i < I.length; i += 3) { if (i % 24000 === 0) await rest(); let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { x += p.getX(I[i + j]); y += p.getY(I[i + j]); z += p.getZ(I[i + j]); } const k = Math.floor((at.y + (y / 3) * s.y - Y) / 2.4) * 10 + Math.round(Math.atan2(at.x + (x / 3) * s.x, at.z + (z / 3) * s.z) / (PI / 3) + 6) % 6; let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(I[i], I[i + 1], I[i + 2]); }
      const all = []; for (const l of cells.values()) { const h = some(g, l, s), m = new THREE.Mesh(h, o.material); m.position.copy(at); m.scale.copy(s); m.matrixAutoUpdate = false; m.updateMatrix(); Object.assign(m.userData, o.userData); m.renderOrder = o.renderOrder; m.name = o.name; m.visible = o.visible; all.push(m); }
      this.level.scene.add(...all); for (let i = 0; i < all.length; i++) { const m = all[i]; m.updateMatrixWorld(); m.visible = false; if (rest.calm) { this.#touch(m, this.game.renderer); if (i % 6 === 5) await this.#done(this.game.renderer, rest); } } for (const m of all) m.visible = o.visible; o.removeFromParent(); pic.parts.splice(pic.parts.indexOf(o), 1, ...all);
    }
  }
  /** `calm`: she is playing, so only a little is done in every picture */
  async #fetch(calm) {
    const { level, game } = this, r = game.renderer, rest = Object.assign(async () => { if (calm) await breath(); }, { calm }), F = await unpack(url('garden.bin')), H = F.head, had = new Map(), ahead = async (o) => { for (const k in o) if (Array.isArray(o[k]) && o[k].length === 4 && typeof o[k][3] === 'string') { had.set(o[k], F.get(o[k])); await rest(); } }, get = (q) => had.get(q) || F.get(q), S = level.photo ? 1024 : 512;
    const color = await this.#stack('c', H.stack.names.length - 1, S, r, rest), relief = await this.#stack('n', H.stack.names.length - 1, S, r, rest); const [[tc], [tn]] = await Promise.all([0, 1].map((k) => this.#sheet(k ? 'n' : 'c', level.photo ? 3072 : 1536, r, rest))); await this.#done(r, rest); const room = H.parts.find((p) => p.uv1), map = await this.#light(level.photo ? 4096 : 2048, r, rest), sky = await this.#sky(level.photo ? 2048 : 1024, r, rest); await this.#done(r, rest); addFine('garden', grid({ ...H.grid[0], data: F.get(H.grid[0].data) })); await rest();
    await this.soil.lay(rest); const W = { color, relief, mean: H.stack.mean.slice(0, -1).map((m) => new V(...m)) }, ring = new THREE.Vector4(Y, Y + K.h, P.shaft.out, HULL), spots = (PROBES.garden = [-1.1, 1.1].map((i) => ({ at: new V(Math.sin(i * STEP) * 8.2, Y + 2.3, Math.cos(i * STEP) * 8.2), room: ring, cube: { value: null }, k: { value: 0 }, made: new Map() }))), group = new THREE.Group(), small = (this.small = []); group.name = 'garden';
    for (const p of H.parts) {
      await ahead(p); const q = { ...p, map: p === room && map }, list = pieces(p, get, H.uv); if (p === room) q.day = sky; await rest(); for (const g of list) { const c = g.boundingSphere.center, x = p.lo[0] + c.x * p.size[0], z = p.lo[2] + c.z * p.size[2], s = spots.reduce((a, b) => (Math.hypot(b.at.x - x, b.at.z - z) < Math.hypot(a.at.x - x, a.at.z - z) ? b : a)); let m = s.made.get(p); if (!m) { m = material(q, s); if (p.kind === 'earth') turned(earthen(m, W)); else if (p.kind !== 'room') (p.kind === 'goods' && p.small ? stems : hoops)(m); s.made.set(p, misty(planetlit(m))); } for (const h of await halves(g, new V().fromArray(p.size), rest)) { const o = new THREE.Mesh(h, m); o.position.fromArray(p.lo); o.scale.fromArray(p.size); o.matrixAutoUpdate = false; o.updateMatrix(); o.name = p.name; o.userData.noWall = true; if (p.small) { if (p.small === 2) small.push(o); o.userData.reach = p.small === 3 ? [7.5, 6] /* moss */ : p.small === 2 ? [3.8, 0] : [7.5, 3.0]; if (p.small === 2 && p.kind === 'earth' && h.boundingBox.min.y * p.size[1] + p.lo[1] > Y + 1.9) o.userData.reach[0] = 8; /* the twigs of the trees */ } o.renderOrder = p.kind === 'ink' ? 1 : p.kind === 'goods' ? -2 : -1; group.add(o); } } had.clear(); await rest();
    }
    await ahead(H.leaves); this.leaves = grow(H.leaves, get, tc, tn); for (const o of this.leaves.group.children) misty(o.material); group.add(this.leaves.group); had.clear(); await rest(); this.#glass(group, spots); this.pane = this.#window(spots[0]); this.air = new Air(level, group, spots[0]); await this.#cut(rest); const shaft = level.picture.parts.filter((o) => o.userData.area === 'shaft' && !this.leaf.includes(o)), made = new Map(); for (const o of shaft) if (!made.has(o.material)) made.set(o.material, spill(o.material));
    // All that has to be compiled is compiled beside the game, for the buffer it draws into
    const ghosts = new THREE.Group(); for (const o of shaft) { const k = made.get(o.material); if (k.seen) continue; k.seen = true; ghosts.add(new THREE.Mesh(o.geometry, k)); } const ready = async (list, whole) => { if (!calm) return; const t = r.getRenderTarget(); r.setRenderTarget(game.composer.renderTarget1); const all = list.map((o) => r.compileAsync(o, game.camera, level.scene)); r.setRenderTarget(t); await Promise.race([Promise.all(all), new Promise((ok) => setTimeout(ok, 15000))]); await rest(); if (!whole) for (const o of list) { this.#warm(o, r); await this.#done(r, rest); } }; await ready([group, ghosts, level.outside?.group || this.pane], true);
    this.gates = async () => { for (const [m, k] of made) { for (const o of shaft) if (o.material === m) o.material = k; await rest(); } }; /* they look the same as before until GATE is set */ this.#low(); if (calm) for (const o of [...group.children, ...this.leaves.group.children]) if (o.geometry && o.visible) { this.#touch(o, r); await this.#done(r, rest); } await this.#cubes(group, spots, r, rest); level.scene.add(group); group.visible = false; for (const t of [this.fish, this.soil, this.birds, this.tomato]) { t.join(group); await rest(); } await ready([this.fish.m, this.soil.m, this.soil.worm, this.birds.lamp, this.tomato.o.mesh]); await this.hana.join(group, this.leaves, rest, ready); this.#low(); await this.gates(); this.group = group;
  }
  /** The light on the walls and the floor, as sheet() in world.js makes it, but in steps */
  async #light(S, r, rest) { const [a, b] = await Promise.all(['light', 'rail'].map((k) => pixels(url(`${k}_garden.avif`), { w: S, h: S, straight: true }))), d = new Uint8Array(a.d.buffer), n = d.length / 8; for (let k = 0; k < 8; k++) { await rest(); for (let i = k * n; i < (k + 1) * n; i += 4) d[i + 3] = b.d[i]; } const t = flat(d, a.W, a.H, {}); await rest(); return this.#upload(t, r, rest); }
  /** What the planet sends in through the tall window, worked out by itself */
  async #sky(S, r, rest) { const { d, W, H } = await pixels(url('day_garden.avif'), { w: S, h: S, straight: true }), o = new Uint8Array(W * H); for (let i = 0; i < o.length; i++) o[i] = d[i * 4]; await rest(); return this.#upload(flat(o, W, H, { format: THREE.RedFormat }), r, rest); }
  /** The pictures of the leaves: large, and with an outline that stays sharp */
  async #sheet(kind, S, r, rest) { const { d, W, H } = await pixels(url(`s27${kind}.avif`), { w: S, h: S, straight: true }), t = new THREE.DataTexture(d, W, H); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (kind === 'c') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; await rest(); return [await this.#upload(t, r, rest)]; }
  /** The pictures of soil, bark, clay, moss, pebbles and glaze, one behind the other, as stack() in world.js makes them */
  async #stack(kind, n, S, r, rest) {
    const all = await Promise.all(Array.from({ length: n }, (_, i) => pixels(url(`s${21 + i}${kind}.avif`), { w: S, h: S, straight: true }))), data = new Uint8Array(S * S * 4 * n); for (let i = 0; i < n; i++) { data.set(all[i].d, S * S * 4 * i); await rest(); }
    const t = new THREE.DataArrayTexture(data, S, S, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); if (kind === 'c') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return this.#upload(t, r, rest);
  }
  /** A large picture goes over in strips of about 4 MB, one after every picture of the game. `t` is set up as usual and has its bytes in t.image.data */
  async #upload(t, r, rest) {
    const { data, width: w, height: h, depth: n } = t.image; if (!rest.calm) { r.initTexture(t); t.image.data = null; return t; }
    t.source.dataReady = false; r.initTexture(t); await this.#done(r, rest); const gl = r.getContext(), to = n ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, id = r.properties.get(t).__webglTexture, b = t.format === THREE.RedFormat ? 1 : 4, as = b > 1 ? gl.RGBA : gl.RED, step = Math.max(1, Math.floor(4194304 / (w * b)));
    for (let k = 0; k < (n || 1); k++) for (let y = 0; y < h; y += step) {
      const m = Math.min(step, h - y), at = (k * h + y) * w * b, part = data.subarray(at, at + m * w * b); r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(to, id); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, b); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      if (n) gl.texSubImage3D(to, 0, 0, y, k, w, m, 1, gl.RGBA, gl.UNSIGNED_BYTE, part); else gl.texSubImage2D(to, 0, 0, y, w, m, as, gl.UNSIGNED_BYTE, part); await this.#done(r, rest);
    }
    r.state.bindTexture(to, id); gl.generateMipmap(to); r.state.unbindTexture(); t.source.dataReady = true; t.image.data = null; await this.#done(r, rest); return t;
  }
  /** Until the graphics card is done with all it has been given so far. If it gets too much at once, the picture stands still */
  async #done(r, rest) { if (!rest.calm) return; const gl = r.getContext(), f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 30; i++) { await rest(); if (gl.clientWaitSync(f, 0, 0) !== gl.TIMEOUT_EXPIRED) break; } gl.deleteSync(f); }
  /** The shapes go to the graphics card before they are needed: each is drawn once, into a picture of one dot */
  #touch(o, r) { const seen = o.visible; o.visible = true; this.dot ||= { t: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }), s: new THREE.Scene(), c: new THREE.PerspectiveCamera(1, 1, 0.1, 0.2) }; const { t, s, c } = this.dot, was = r.getRenderTarget(), par = o.parent, cull = o.frustumCulled; c.position.set(0, -500, 0); o.frustumCulled = false; s.add(o); r.setRenderTarget(t); r.render(s, c); r.setRenderTarget(was); o.frustumCulled = cull; o.visible = seen; par.add(o); }
  /** The same for what has one of the usual materials (Hana, the fish, the ladybugs, the crumbs): drawn once in the light of the level, into one dot of the picture that the next one covers anyway. Otherwise the picture stands still for a tenth of a second when she sees them for the first time */
  #warm(o, r) {
    const s = this.level.scene, t = this.game.composer.renderTarget1, c = (this.eye ||= new THREE.PerspectiveCamera(1, 1, 0.1, 1)), par = o.parent, was = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, clear = r.autoClear, all = []; c.position.set(0, -500, 0); c.layers.set(31); o.traverse((k) => all.push([k, k.layers.mask, k.visible, k.frustumCulled, k.count])); s.traverse((k) => { if (k.isLight) all.push([k, k.layers.mask, k.visible, k.frustumCulled]); }); const up = []; for (let k = par; k; k = k.parent) if (!k.visible) { up.push(k); k.visible = true; }
    for (const [k] of all) { k.layers.enable(31); if (!k.isLight) k.visible = true; k.frustumCulled = false; if (k.isInstancedMesh && !k.count) k.count = 1; } if (!par) s.add(o); r.shadowMap.autoUpdate = r.autoClear = false; t.scissor.set(0, 0, 1, 1); t.scissorTest = true; const back = s.background; s.background = null; r.setRenderTarget(t); r.render(s, c);
    s.background = back; r.setRenderTarget(was); t.scissorTest = false; t.scissor.set(0, 0, t.width, t.height); r.shadowMap.autoUpdate = auto; r.autoClear = clear; if (!par) s.remove(o); for (const [k, m, v, f, n] of all) { k.layers.mask = m; k.visible = v; k.frustumCulled = f; if (n !== undefined) k.count = n; } for (const k of up) k.visible = false;
  }
  /** What shines shows the room: one side of the two cubes in every picture */
  async #cubes(group, spots, r, rest) {
    // Every side waits until the graphics card is done with the one before. The first cube is drawn in several goes, as everything is new then
    const scene = new THREE.Scene(), kids = group.children.flatMap((o) => (o.isGroup ? o.children : [o])).filter((o) => o.visible), tm = r.toneMapping; scene.add(group);
    for (const q of spots) {
      const t = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(0.1, 60, t), first = q === spots[0] && rest.calm; c.position.copy(q.at); c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); c.updateMatrixWorld(true);
      for (let i = 0; i < 6; i++) for (let n = 0, goes = first ? (i ? 3 : 16) : 1; n < goes; n++) { const was = r.getRenderTarget(), clear = r.autoClear; kids.forEach((o, k) => { o.visible = k % goes === n; }); r.toneMapping = THREE.NoToneMapping; r.autoClear = !n; t.texture.generateMipmaps = i === 5 && n === goes - 1; r.setRenderTarget(t, i); r.render(scene, c.children[i]); r.setRenderTarget(was); r.toneMapping = tm; r.autoClear = clear; for (const o of kids) o.visible = true; await this.#done(r, rest); }
      q.cube.value = t.texture; q.t = t;
    } for (const q of spots) q.k.value = 1; scene.remove(group);
  }
  #glass(group, spots) {
    const q = WATER.at, half = new V(...WATER.half), s = spots[1]; const m = new THREE.ShaderMaterial({ ...POOL, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uHalf: { value: half }, uEye: { value: new V() }, uCube: s.cube, uCubeK: s.k, uMain: RAIL.uMain, uTime: shared.uTime, uProbe: { value: s.at }, uRoom: { value: s.room } } }); misty(m, 0.9);
    const b = (this.water = new THREE.Mesh(new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2), m)); b.position.set(q.x, Y + WATER.high, q.z); b.rotation.y = q.yaw; b.renderOrder = 4; b.userData.noWall = true; b.onBeforeRender = (r, sc, cam) => { b.worldToLocal(m.uniforms.uEye.value.copy(cam.position)); }; group.add(b);
  }
  /** From up here the planet stands a little higher and farther to the middle, so that one sees all of it from the hatch. Nobody sees it move, there is no window on the way */
  #planet(on) { if (this.here === on) return; const U = this.level.picture.outside.mat.uPlanet.value; if (!this.sky) this.sky = [U.clone(), new THREE.Vector4(...SKY, Math.cos(0.102))]; this.here = on; U.copy(this.sky[+on]); }
  /** The tall window: the same stars and the same planet as in the commons */
  #window(probe) {
    const O = this.level.picture.outside, W = PLAN.window, w = W.w / 2 + 0.05, h = (W.y1 - W.y0) / 2 + 0.05, R = W.r + 0.05, s = new THREE.Shape(); s.moveTo(-w + R, -h); s.lineTo(w - R, -h); s.absarc(w - R, -h + R, R, -PI / 2, 0); s.lineTo(w, h - R); s.absarc(w - R, h - R, R, 0, PI / 2); s.lineTo(-w + R, h); s.absarc(-w + R, h - R, R, PI / 2, PI); s.lineTo(-w, -h + R); s.absarc(-w + R, -h + R, R, PI, PI * 1.5);
    const D = O.disc.material, m = new THREE.ShaderMaterial({ uniforms: { ...D.uniforms, uCube: probe.cube, uCubeK: probe.k, uProbe: { value: probe.at }, uRoom: { value: probe.room } }, vertexShader: D.vertexShader, fragmentShader: D.fragmentShader, depthWrite: false }); const o = new THREE.Mesh(new THREE.ShapeGeometry(s, 24), misty(m, 0)); o.position.set(0, Y + (W.y0 + W.y1) / 2, HULL + 0.33); o.rotation.y = PI; o.renderOrder = -3; o.userData.noWall = true; o.visible = false; /* from the bridge it would be drawn before it is ready */ O.group.add(o); return o;
  }
  /** The setting Low leaves out the small things and has fewer leaves. It can change while she is here */
  #low() { const on = (this.low = !!shared.low); for (const o of this.small) o.visible = !on; this.leaves.low(on); this.air.low(on); for (const t of this.toys) t.low?.(on); }
  /** The light of the planet. While the engines rest the lamps go far down in here, and it is what is left, apart from the small lamps on the handrails. The eye gets used to it, so it seems brighter then */
  #sun() {
    const a = this.level.drift.amber; DAWN.uSky.value.setRGB(0.30, 0.58, 1).multiplyScalar(COOL[0] + (COOL[1] - COOL[0]) * a);
    // it takes two steps through the hatch until it is dim, because the shaft keeps its lamps
    this.slit.dusk ||= (cam) => { const L = this.level, a = L.drift.amber; RAIL.uMain.value = (1 - 0.3 * a) * (L.dip ?? 1) * (1 - 0.82 * a * smooth(P.shaft.out - 0.9, P.shaft.out + 0.8, depth(cam.position.x, cam.position.z))); DAWN.uAir.value.z = RAIL.uMain.value; };
  }
  /** From now on she can go in */
  #open() {
    const { level } = this, ph = level.physics; K.open = true; for (const c of ph.colliders) if (c.tag === 'lock') c.on = false; level.scene.traverse((o) => { if (o.isInstancedMesh && o.layers.mask === 1 << 30 && o.userData.tag === 'lock') o.visible = false; }); for (const o of this.leaf) o.removeFromParent(); level.picture.parts = level.picture.parts.filter((o) => !this.leaf.includes(o)); this.leaf = []; GATE.value.copy(GLOW);
  }
  /** It is on the list of things to do, and in the log */
  #list() { const L = this.level; this.out = true; if (!L.activities.some((a) => a.id === 'garden')) { L.activities.push(...all()); L.log.all = null; } if (!this.been) L.log.began('ship:garden'); }

  // What there is to do in here is made of toys of its own. They count as one
  get answers() { return this.toys.some((t) => t.answers); }
  target(p) { if (!K.open) return null; let best = null, least = 1e9; for (const t of this.toys) { const k = t.target(p), d = k && k.pos.distanceTo(p.pos) + (k.weight || 0); if (k && d < least) { least = d; best = k; } } return best; }

  update(dt) {
    const L = this.level, G = this.game; if (!this.free && free(G)) { this.free = true; this.#fetch(true).then(() => this.#open(), (e) => { console.error(e); this.free = false; this.failed = true; }); } if (!K.open) return; if (this.low !== !!shared.low) this.#low(); this.slit.update(dt, floorAt(G.camera.position.y) === 'garden');
    if (!this.out && !L.captain?.answers) this.#list(); const c = G.camera.position, p = this.cat.pos, y = c.y, here = floorAt(y) === 'garden', shaft = depth(c.x, c.z) < P.shaft.out - 0.1; this.group.visible = here && (!shaft || Math.abs(y - Y - 1.2) < 4) || (shaft && Math.abs(y - Y - 1.2) < 4); this.pane.visible = this.group.visible; this.leaves.lift.value = 1 - L.drift.weight; if (this.group.visible) { this.air.update(dt, L.drift.weight); DAWN.uAir.value.set(L.time, 1, 1, 0); this.#sun(); } else DAWN.uSky.value.setRGB(0, 0, 0); this.#planet(this.group.visible);
    if (!this.been && where(p.x, p.y + 0.3, p.z) === 'garden' && Math.hypot(p.x, p.z) > 4.3) { this.been = true; G.note('garden_in'); this.earn(2, 'The garden', p); L.log.ended('ship:garden'); }
    for (const t of this.toys) t.update(dt);
  }
  markers() { if (this.been) return this.toys.flatMap((t) => t.markers()); return this.out ? [this.level.lead(v.set(0, Y + 1, P.shaft.out).clone(), 'The garden')] : []; }
}
