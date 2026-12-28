import * as THREE from 'three';
import { shared } from '../../world/materials.js';
import { Toy } from '../toy.js';
import PLAN from './garden.json';
import { DECK, P, STEP, depth, level as floorAt, where } from './plan.js';
import { place } from './furnish.js';
import { RAIL, addFine } from './light.js';
import { ROOM, material } from './matter.js';
import { pixels } from '../../photo/pixels.js';
import { PROBES } from './picture.js';
import { flat, pieces, stack, unpack, url } from './world.js';
import { grow } from './leaves.js';
import { CARD, Hana } from './hana.js';
import { CARD as NINE, Fish } from './fish.js';
import { APPLE, CARD as NEST, Tree } from './tree.js';

// Deck 6, the garden. It is locked until the captain has said what she is called and that the cat is welcome on her ship. From then on it stays open.
// The room is a file of its own (garden.bin, tools/ship/garden.py). It is fetched when the hatch opens, or at the beginning if it is open already. What stands where is in garden.json.

const K = DECK.garden, Y = K.y, PI = Math.PI, V = THREE.Vector3, v = new V(), HULL = P.hull;
/** Is the captain her friend? Whoever has done `Something in the hold` in an older game has been told her name as well */
const free = (game) => game.noted('met_captain') || game.noted('hold_done');
const card = () => ({ id: 'garden', name: 'The garden', hint: 'One deck below the bridge. The hatch stands open, and the lift goes there', cap: 2, got: 0 });
export const cards = (game) => (free(game) ? [card(), CARD(), NINE(), NEST()] : []);
const SAY = { open: ['And I\u2019ve unlocked the garden for you. It\u2019s one deck down.', 'Hana looks after it. She likes company. She\u2019d never say so, so I\u2019m telling you.'], late: ['I\u2019ve unlocked the garden for you, too. It\u2019s one deck down.', 'Hana can\u2019t sleep either. She\u2019d like some company tonight.'] };

// ---- What stops her
const TRUNK = { apple: APPLE, birch: [[0, 0, 0.08, 0.08, 0.5, 2.6, 'nocam'], [0.08, 0.04, 0.07, 0.07, 2.6, 5, 'nocam']], lemon: [[0, 0, 0.065, 0.065, 0.5, 1.2, 'nocam']] };
const SHAPE = {
  planter: (w, h, d, o) => [[0, 0, w / 2, d / 2, 0, h - 0.02, 'plot'], ...TRUNK[o.id]], bed: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h - 0.03, 'plot']], tank: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h]],
  bench: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h], [0, d / 2 + 0.06, w / 2, 0.03, h, h + 0.84], ...[0.86, 1.22].map((y) => [0, d / 2 - 0.06, w / 2, 0.12, h + y - 0.013, h + y + 0.013, 'nocam'])], seat: (w, h, d) => [[0, 0, w / 2, d / 2, h - 0.04, h, 'nocam'], ...[-1, 1].map((s) => [s * (w / 2 - 0.28), 0, 0.035, d / 2 - 0.03, 0, h - 0.04, 'nocam'])],
  tanks: (w, h) => [-0.55, 0.55].flatMap((x) => [[x, 0, 0.46, 0.19, 0, h], [x, 0, 0.19, 0.46, 0, h], [x, 0, 0.34, 0.34, 0, h]]),
};
export function beds(add) {
  const put = (on, turn, list, tag) => { const q = place(on, 'garden'), a = q.yaw + (turn * PI) / 180, s = Math.sin(a), c = Math.cos(a); for (const [x, z, hx, hz, y0, y1, t = tag] of list) { const b = add({ x: q.x + c * x + s * z, z: q.z - s * x + c * z, hx, hz, yaw: a, bottom: Y + y0, top: Y + y1, tag: t }); if (t === 'plot') b.foot = 'soft'; } };
  for (const o of PLAN.things) { const [w, h, d] = o.size; put(o.on, o.turn || 0, SHAPE[o.k]?.(w, h, d, o) || [[0, 0, w / 2, d / 2, 0, h]], o.k); } for (const [i, d, x, r, h] of PLAN.pots) put([i, d, x], 0, [[0, 0, r * 0.85, r * 0.85, 0, h, 'nocam']]);
  const N = P.rooms.garden.n, out = P.shaft.out; for (let i = -N; i <= N; i++) put([i, (out + HULL) / 2, 0], 0, [[0, 0, HULL * Math.tan(STEP / 2), (HULL - out) / 2, 6.4, K.h, 'roof']]); // below the duct and the beams, for when she floats up there
}

// ---- How it gets into the ship
const breath = () => new Promise((ok) => { const t = setTimeout(ok, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(ok, 0); }); });
/** The grid with the light of this room, as setGrids of the market makes them: all of it, and only how strong and from where */
function grid(g) {
  const [nx, ny, nz] = g.n, d = g.data, h = new Uint8Array(nx * ny * nz * 4), L = (o) => d[o] * 0.3 + d[o + 1] * 0.6 + d[o + 2] * 0.1, tex = (a, y) => { const t = new THREE.Data3DTexture(a, nx, y, nz); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const o = ((z * ny + y) * nx + x) * 4, at = (b) => ((z * ny * 4 + y + b * ny) * nx + x) * 4; for (let k = 0; k < 3; k++) h[o + k] = Math.round(L(at(k + 1))); h[o + 3] = Math.min(255, Math.round(Math.sqrt(g.K) * L(at(0)))); } return { A: tex(d, ny * 4), H: tex(h, ny), o: new V(...g.o), s: new V(...g.s), n: new V(...g.n), k: g.K, r: g.Kr };
}
/** The same material as everywhere on board, with the pictures of the garden: soil, bark, clay, moss and pebbles */
function earthen(m, W) { m.uniforms = { ...m.uniforms, uTc: { value: W.color }, uTn: { value: W.relief }, uMean: { value: W.mean } }; m.fragmentShader = m.fragmentShader.replace('uMean[21]', `uMean[${W.mean.length}]`).replace('uMean[vLay]', 'uMean[vLay - 21]').replace('float L = float(vLay);', 'float L = float(vLay - 21);').replace('if (vLay < 10 || vLay > 12 && vLay < 19)', 'if (true)'); return m; }

/** What falls out of the open hatch into the shaft: a warm light with some green in it. Below the deck it only gets through the hole in the middle */
const GATE = { value: new THREE.Color(0, 0, 0) }, GLOW = new THREE.Color(9, 9.4, 4.8), SPILL = /* glsl */`{ vec3 c = mix(vec3(clamp(vP.x, -.8, .8), clamp(vP.y, ${Y.toFixed(1)}, ${(Y + P.door.h).toFixed(2)}), 3.6), vec3(0., ${(Y + 1.1).toFixed(1)}, 3.6), .45) - vP; float q = dot(c, c); c *= inversesqrt(q); float f = 3.4*max(dot(n, c), 0.)*max(c.z, 0.)/(3.1416*q + 3.4); if (vP.y < ${(Y - 0.06).toFixed(2)}) f *= smoothstep(2.25, 1.95, length(vP.xz + c.xz*((${Y.toFixed(1)} - vP.y)/max(c.y, .01)))); if (vP.z > 3.52) f = 0.; l += f*uGate*uMain; open += f*uGate.g; }
  `;
function spill(m) { const s = new THREE.ShaderMaterial({ defines: m.defines, uniforms: { ...m.uniforms, uGate: GATE }, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader.replace('varying vec3 vP, vN;', 'varying vec3 vP, vN; uniform vec3 uGate;').replace('float nv = clamp(dot(n, v), .02, 1.);', SPILL + 'float nv = clamp(dot(n, v), .02, 1.);') }); for (const k of ['transparent', 'depthWrite', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'side']) s[k] = m[k]; return s; }

/** The water in the tank: a box of it that gets greener the farther one looks through it, with the room in the glass in front */
const POOL = { vertexShader: 'varying vec3 vP, vN, vQ; uniform vec3 uHalf; void main(){ vQ = position; vec4 w = modelMatrix*vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: /* glsl */`varying vec3 vP, vN, vQ; uniform vec3 uHalf, uEye; uniform samplerCube uCube; uniform float uCubeK, uMain, uTime; uniform vec3 uProbe; uniform vec4 uRoom; ${ROOM}
  void main(){ vec3 r = normalize(vQ - uEye), t = (sign(r)*uHalf - vQ)/(sign(r)*max(abs(r), vec3(1e-4))); float len = max(min(t.x, min(t.y, t.z)), 0.); vec3 d = normalize(vP - cameraPosition), N = normalize(vN); float f = .02 + .98*pow(1. - max(-dot(d, N), 0.), 5.), up = step(.5, N.y); vec3 n = normalize(N + up*vec3(sin(vP.x*31. + uTime*1.7) + sin(vP.z*47. - uTime*2.1), 0., sin(vP.z*37. + uTime*1.9))*.02);
    float a = 1. - exp(-len*.55); vec3 c = vec3(.060, .125, .105)*a*uMain*(1. + .5*smoothstep(-uHalf.y, uHalf.y, vQ.y)) + room(vP, reflect(d, n), .05)*uMain*f; gl_FragColor = vec4(c, clamp(a*.8 + f, 0., 1.)); }` };

/** From the garden the rest of the ship can only be seen through the open hatch. What isn't behind it from here is not drawn, which is half of the work. This goes by the layers, because with `visible` others already say what is there and what isn't */
class Slit {
  constructor(level) { this.level = level; this.off = new Set(); this.list = null; this.wait = 0; this.E = [0, 1, 2, 3].map(() => new THREE.Plane()); this.b = new THREE.Sphere(); }
  #gather() { const own = this.level.garden.group, out = this.level.outside?.group || this.level.picture.outside.group, l = (this.list = []), go = (o) => { if (o === own || o === out) return; if ((o.isMesh || o.isPoints) && o.frustumCulled && (o.layers.mask & 1 || this.off.has(o))) l.push(o); for (const c of o.children) go(c); }; go(this.level.scene); this.wait = 2; }
  update(dt, on) {
    const { off, b } = this; if (!on) { for (const o of off) o.layers.enable(0); off.clear(); this.list = null; return; } if (!this.list || (this.wait -= dt) < 0) this.#gather();
    const c = this.level.game.camera.position, w = P.door.hw + 0.06, z = P.shaft.out, open = c.z > z + 0.02, near = open && c.z < z + 0.4 && Math.abs(c.x) < w + 0.4; if (open && !near) { const q = [[-w, Y - 0.1], [w, Y - 0.1], [w, Y + P.door.h + 0.06], [-w, Y + P.door.h + 0.06]].map(([x, y]) => new V(x, y, z)); this.E.forEach((e, i) => e.setFromCoplanarPoints(c, q[(i + 1) % 4], q[i])); if (this.E[0].distanceToPoint(v.set(0, Y + 1, z)) < 0) for (const e of this.E) e.negate(); }
    for (const o of this.list) { const s = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere; if (!s) continue; b.copy(s).applyMatrix4(o.matrixWorld); const q = b.center, mine = q.y > Y - 0.4 && q.y < Y + K.h + 0.3 && depth(q.x, q.z) > z - 0.05; const see = mine || near || (open && this.E.every((e) => e.distanceToPoint(q) > -b.radius)); if (see === off.has(o)) { if (see) { off.delete(o); o.layers.enable(0); } else { off.add(o); o.layers.disable(0); } } }
  }
}

export class Garden extends Toy {
  constructor(level) {
    super(level, 'garden'); const G = this.game; this.free = this.out = free(G); this.told = G.noted('garden_told'); this.slit = new Slit(level); this.been = G.noted('garden_in'); this.toys = [(this.hana = new Hana(level)), (this.fish = new Fish(level)), (this.tree = new Tree(level))];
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
  /** `calm`: she is playing, so only a little is done in every picture */
  async #fetch(calm) {
    const { level, game } = this, r = game.renderer, rest = Object.assign(async () => { if (calm) await breath(); }, { calm }), F = await unpack(url('garden.bin')), H = F.head, had = new Map(), ahead = async (o) => { for (const k in o) if (Array.isArray(o[k]) && o[k].length === 4 && typeof o[k][3] === 'string') { had.set(o[k], F.get(o[k])); await rest(); } }, get = (q) => had.get(q) || F.get(q), S = level.photo ? 1024 : 512;
    const [color, relief] = await stack({ names: H.stack.names.slice(0, -1) }, S, r, 21); await rest(); const [[tc], [tn]] = await Promise.all([0, 1].map((k) => this.#sheet(k ? 'n' : 'c', level.photo ? 2048 : 1024, r, rest))); await rest(); const room = H.parts.find((p) => p.uv1), map = await this.#light(level.photo ? 4096 : 2048, r, rest); await rest(); addFine('garden', grid({ ...H.grid[0], data: F.get(H.grid[0].data) })); await rest();
    const W = { color, relief, mean: H.stack.mean.slice(0, -1).map((m) => new V(...m)) }, ring = new THREE.Vector4(Y, Y + K.h, P.shaft.out, HULL), spots = (PROBES.garden = [-1.1, 1.1].map((i) => ({ at: new V(Math.sin(i * STEP) * 8.2, Y + 2.3, Math.cos(i * STEP) * 8.2), room: ring, cube: { value: null }, k: { value: 0 }, made: new Map() }))), group = new THREE.Group(), small = (this.small = []); group.name = 'garden';
    for (const p of H.parts) {
      await ahead(p); const q = { ...p, map: p === room && map }, list = pieces(q, get, H.uv); await rest(); for (const g of list) { const c = g.boundingSphere.center, x = p.lo[0] + c.x * p.size[0], z = p.lo[2] + c.z * p.size[2], s = spots.reduce((a, b) => (Math.hypot(b.at.x - x, b.at.z - z) < Math.hypot(a.at.x - x, a.at.z - z) ? b : a)); let m = s.made.get(p); if (!m) { m = material(q, s); if (p.kind === 'earth') earthen(m, W); s.made.set(p, m); } const o = new THREE.Mesh(g, m); o.position.fromArray(p.lo); o.scale.fromArray(p.size); o.matrixAutoUpdate = false; o.updateMatrix(); o.name = p.name; o.userData.noWall = true; if (p.small) small.push(o); o.renderOrder = p.kind === 'ink' ? 1 : p.kind === 'goods' ? -2 : -1; group.add(o); } had.clear(); await rest();
    }
    await ahead(H.leaves); this.leaves = grow(H.leaves, get, tc, tn); group.add(this.leaves.group); had.clear(); await rest(); this.#glass(group, spots); this.pane = this.#window(spots[0]); const shaft = level.picture.parts.filter((o) => o.userData.area === 'shaft' && !this.leaf.includes(o)), made = new Map(); for (const o of shaft) if (!made.has(o.material)) made.set(o.material, spill(o.material));
    // All that has to be compiled is compiled beside the game, for the buffer it draws into
    const ghosts = new THREE.Group(); for (const o of shaft) { const k = made.get(o.material); if (k.seen) continue; k.seen = true; ghosts.add(new THREE.Mesh(o.geometry, k)); } const ready = async (list) => { if (!calm) return; const t = r.getRenderTarget(); r.setRenderTarget(game.composer.renderTarget1); const all = list.map((o) => r.compileAsync(o, game.camera, level.scene)); r.setRenderTarget(t); await Promise.race([Promise.all(all), new Promise((ok) => setTimeout(ok, 15000))]); await rest(); }; await ready([group, ghosts, level.outside?.group || this.pane]);
    this.gates = async () => { for (const [m, k] of made) { for (const o of shaft) if (o.material === m) o.material = k; await rest(); } }; /* they look the same as before until GATE is set */ this.#low(); if (calm) for (const o of [...group.children, ...this.leaves.group.children]) if (o.geometry && o.visible) { this.#touch(o, r); if (o.geometry.index.count > 9000) await rest(); } await this.#cubes(group, spots, r, rest); level.scene.add(group); group.visible = false; this.fish.join(group); await rest(); await ready([this.fish.m]); await this.hana.join(group, this.leaves, rest, ready); await this.gates(); this.group = group;
  }
  /** The light on the walls and the floor, as sheet() in world.js makes it, but in steps */
  async #light(S, r, rest) { const [a, b] = await Promise.all(['light', 'rail'].map((k) => pixels(url(`${k}_garden.avif`), { w: S, h: S, straight: true }))), d = new Uint8Array(a.d.buffer), n = d.length / 8; for (let k = 0; k < 8; k++) { await rest(); for (let i = k * n; i < (k + 1) * n; i += 4) d[i + 3] = b.d[i]; } const t = flat(d, a.W, a.H, {}); await rest(); r.initTexture(t); t.image.data = null; return t; }
  /** The pictures of the leaves: large, and with an outline that stays sharp */
  async #sheet(kind, S, r, rest) { const { d, W, H } = await pixels(url(`s27${kind}.avif`), { w: S, h: S, straight: true }), t = new THREE.DataTexture(d, W, H); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (kind === 'c') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; await rest(); r.initTexture(t); t.image.data = null; return [t]; }
  /** The shapes go to the graphics card before they are needed: each is drawn once, into a picture of one dot */
  #touch(o, r) { this.dot ||= { t: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }), s: new THREE.Scene(), c: new THREE.PerspectiveCamera(1, 1, 0.1, 0.2) }; const { t, s, c } = this.dot, was = r.getRenderTarget(), par = o.parent, cull = o.frustumCulled; c.position.set(0, -500, 0); o.frustumCulled = false; s.add(o); r.setRenderTarget(t); r.render(s, c); r.setRenderTarget(was); o.frustumCulled = cull; par.add(o); }
  /** What shines shows the room: one side of the two cubes in every picture */
  async #cubes(group, spots, r, rest) {
    // Every side waits until the graphics card is done with the one before. The first cube is drawn in several goes, as everything is new then
    const scene = new THREE.Scene(), gl = r.getContext(), done = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 15; i++) { await rest(); if (gl.clientWaitSync(f, 0, 0) !== gl.TIMEOUT_EXPIRED) break; } gl.deleteSync(f); }, kids = [...group.children].filter((o) => o.visible), tm = r.toneMapping; scene.add(group);
    for (const q of spots) {
      const t = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(0.1, 60, t), first = q === spots[0] && rest.calm; c.position.copy(q.at); c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); c.updateMatrixWorld(true);
      for (let i = 0; i < 6; i++) for (let n = 0, goes = first ? (i ? 3 : 16) : 1; n < goes; n++) { const was = r.getRenderTarget(), clear = r.autoClear; kids.forEach((o, k) => { o.visible = k % goes === n; }); r.toneMapping = THREE.NoToneMapping; r.autoClear = !n; t.texture.generateMipmaps = i === 5 && n === goes - 1; r.setRenderTarget(t, i); r.render(scene, c.children[i]); r.setRenderTarget(was); r.toneMapping = tm; r.autoClear = clear; for (const o of kids) o.visible = true; await done(); }
      q.cube.value = t.texture; q.t = t;
    } for (const q of spots) q.k.value = 1; scene.remove(group);
  }
  #glass(group, spots) {
    const o = PLAN.things.find((k) => k.k === 'tank'), [w, h, d] = o.size, q = place(o.on, 'garden'), y0 = 0.4, y1 = h - 0.1, half = new V(w / 2 - 0.045, (y1 - y0) / 2, d / 2 - 0.045), s = spots[1]; const m = new THREE.ShaderMaterial({ ...POOL, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uHalf: { value: half }, uEye: { value: new V() }, uCube: s.cube, uCubeK: s.k, uMain: RAIL.uMain, uTime: shared.uTime, uProbe: { value: s.at }, uRoom: { value: s.room } } });
    const b = (this.water = new THREE.Mesh(new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2), m)); b.position.set(q.x, Y + (y0 + y1) / 2, q.z); b.rotation.y = q.yaw; b.renderOrder = 4; b.userData.noWall = true; b.onBeforeRender = (r, sc, cam) => { b.worldToLocal(m.uniforms.uEye.value.copy(cam.position)); }; group.add(b);
  }
  /** The tall window: the same stars and the same planet as in the commons */
  #window(probe) {
    const O = this.level.picture.outside, W = PLAN.window, w = W.w / 2 + 0.05, h = (W.y1 - W.y0) / 2 + 0.05, R = W.r + 0.05, s = new THREE.Shape(); s.moveTo(-w + R, -h); s.lineTo(w - R, -h); s.absarc(w - R, -h + R, R, -PI / 2, 0); s.lineTo(w, h - R); s.absarc(w - R, h - R, R, 0, PI / 2); s.lineTo(-w + R, h); s.absarc(-w + R, h - R, R, PI / 2, PI); s.lineTo(-w, -h + R); s.absarc(-w + R, -h + R, R, PI, PI * 1.5);
    const D = O.disc.material, m = new THREE.ShaderMaterial({ uniforms: { ...D.uniforms, uCube: probe.cube, uCubeK: probe.k, uProbe: { value: probe.at }, uRoom: { value: probe.room } }, vertexShader: D.vertexShader, fragmentShader: D.fragmentShader, depthWrite: false }); const o = new THREE.Mesh(new THREE.ShapeGeometry(s, 24), m); o.position.set(0, Y + (W.y0 + W.y1) / 2, HULL + 0.33); o.rotation.y = PI; o.renderOrder = -3; o.userData.noWall = true; O.group.add(o); return o;
  }
  /** The setting Low leaves out the small things and has fewer leaves. It can change while she is here */
  #low() { const on = (this.low = !!shared.low); for (const o of this.small) o.visible = !on; this.leaves.low(on); }
  /** From now on she can go in */
  #open() {
    const { level } = this, ph = level.physics; K.open = true; for (const c of ph.colliders) if (c.tag === 'lock') c.on = false; level.scene.traverse((o) => { if (o.isInstancedMesh && o.layers.mask === 1 << 30 && o.userData.tag === 'lock') o.visible = false; }); for (const o of this.leaf) o.removeFromParent(); level.picture.parts = level.picture.parts.filter((o) => !this.leaf.includes(o)); this.leaf = []; GATE.value.copy(GLOW);
  }
  /** It is on the list of things to do, and in the log */
  #list() { const L = this.level; this.out = true; if (!L.activities.some((a) => a.id === 'garden')) { L.activities.push(card(), CARD(), NINE(), NEST()); L.log.all = null; } if (!this.been) L.log.began('ship:garden'); }

  // What there is to do in here is made of toys of its own. They count as one
  get answers() { return this.toys.some((t) => t.answers); }
  target(p) { if (!K.open) return null; let best = null, least = 1e9; for (const t of this.toys) { const k = t.target(p), d = k && k.pos.distanceTo(p.pos) + (k.weight || 0); if (k && d < least) { least = d; best = k; } } return best; }

  update(dt) {
    const L = this.level, G = this.game; if (!this.free && free(G)) { this.free = true; this.#fetch(true).then(() => this.#open(), (e) => { console.error(e); this.free = false; this.failed = true; }); } if (!K.open) return; if (this.low !== !!shared.low) this.#low(); this.slit.update(dt, L.picture.from === 'garden');
    if (!this.out && !L.captain?.answers) this.#list(); const c = G.camera.position, p = this.cat.pos, y = c.y, here = floorAt(y) === 'garden', shaft = depth(c.x, c.z) < P.shaft.out - 0.1; this.group.visible = here && (!shaft || Math.abs(y - Y - 1.2) < 4) || (shaft && Math.abs(y - Y - 1.2) < 4); this.pane.visible = this.group.visible; this.leaves.lift.value = 1 - L.drift.weight;
    if (!this.been && where(p.x, p.y + 0.3, p.z) === 'garden' && Math.hypot(p.x, p.z) > 4.3) { this.been = true; G.note('garden_in'); this.earn(2, 'The garden', p); L.log.ended('ship:garden'); }
    for (const t of this.toys) t.update(dt);
  }
  markers() { if (this.been) return this.toys.flatMap((t) => t.markers()); return this.out ? [this.level.lead(v.set(0, Y + 1, P.shaft.out).clone(), 'The garden')] : []; }
}
