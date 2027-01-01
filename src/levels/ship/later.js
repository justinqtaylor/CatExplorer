import * as THREE from 'three';
import { DECK, P, STEP } from './plan.js';
import { grid } from './garden.js';
import { addFine } from './light.js';
import { material } from './matter.js';
import { PROBES } from './picture.js';
import { pieces, sheet, unpack, url } from './world.js';

// Decks that open when the story on board is over (`later` in plan.json). Each of them is a small file of its own, made by tools/ship like the rest: `<key>.bin` with its shapes, `light_<key>.avif` and `rail_<key>.avif` with the light on its walls.
// They are fetched when their hatch opens, a little in every picture, or at the beginning if it is open already.

const V = THREE.Vector3, HULL = P.hull;
/** One picture of the game later */
const breath = () => new Promise((ok) => { const t = setTimeout(ok, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(ok, 0); }); });

/** The leaf of a hatch is a part of the shaft. Here it is taken out of it, so that it can be gone. Gives back its pieces */
export function leafOf(level, key) {
  const Y = DECK[key].y, leaf = [], pic = level.picture; for (const o of [...pic.parts]) {
    if (o.userData.area !== 'shaft') continue; const g = o.geometry, b = g.boundingBox, [sx, sy, sz] = o.scale.toArray(), [ox, oy, oz] = o.position.toArray(); if (oy + b.max.y * sy < Y || oy + b.min.y * sy > Y + 2.3 || oz + b.max.z * sz < 3.3) continue;
    const p = g.attributes.position, I = g.index.array, on = (i) => { const x = ox + p.getX(i) * sx, y = oy + p.getY(i) * sy, z = oz + p.getZ(i) * sz; return Math.abs(x) < 0.8 && y > Y + 0.005 && y < Y + 2.16 && z > 3.3 && z < 3.78; }, stay = [], go = []; for (let i = 0; i < I.length; i += 3) (on(I[i]) && on(I[i + 1]) && on(I[i + 2]) ? go : stay).push(I[i], I[i + 1], I[i + 2]); if (!go.length) continue;
    const part = (l) => new THREE.BufferAttribute(p.count < 65536 ? new Uint16Array(l) : new Uint32Array(l), 1), h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(part(go)); h.boundingBox = g.boundingBox; h.boundingSphere = g.boundingSphere; g.setIndex(part(stay)); const m = new THREE.Mesh(h, o.material); m.position.copy(o.position); m.scale.copy(o.scale); m.matrixAutoUpdate = false; m.updateMatrix(); Object.assign(m.userData, o.userData); m.renderOrder = o.renderOrder; m.name = 'leaf of the hatch'; level.scene.add(m); pic.parts.push(m); leaf.push(m);
  } return leaf;
}

/** A deck that opens later: its leaf, its shapes and its light. `probes`: on which sides pictures for everything that shines are taken, and how far out and how high */
export class Later {
  constructor(level, key, probes = [-1.1, 1.1], out = 7.4, high = 1.6) { this.level = level; this.key = key; this.k = DECK[key]; this.at = probes.map((i) => new V(Math.sin(i * STEP) * out, this.k.y + high, Math.cos(i * STEP) * out)); this.group = null; }
  start() { this.leaf = leafOf(this.level, this.key); }
  /** `calm`: she is playing, so only a little is done in every picture */
  async fetch(calm) {
    const { level, key, k: K } = this, r = level.game.renderer, rest = async () => { if (calm) await breath(); }, F = await unpack(url(key + '.bin')), H = F.head, room = H.parts.find((p) => p.uv1), had = new Map(), ahead = async (o) => { for (const k in o) if (Array.isArray(o[k]) && o[k].length === 4 && typeof o[k][3] === 'string') { had.set(o[k], F.get(o[k])); await rest(); } }, get = (q) => had.get(q) || F.get(q);
    const map = await sheet(key, Math.min(level.photo ? 4096 : 2048, room.px || 2048), r); await rest(); addFine(key, grid({ ...H.grid[0], data: F.get(H.grid[0].data) })); await rest();
    const ring = new THREE.Vector4(K.y, K.y + K.h, P.shaft.out, HULL), spots = (PROBES[key] = this.at.map((at) => ({ at, room: ring, cube: { value: null }, k: { value: 0 }, made: new Map() }))), group = new THREE.Group(); group.name = key;
    for (const p of H.parts) {
      await ahead(p); if (p.kind === 'loose') { const q = { ...p, list: pieces(p, get, H.uv) }, s = (q.list[0].boundingSphere = new THREE.Sphere()); s.center.fromArray(p.lo).addScaledVector(new V(...p.size), 0.5); s.radius = Math.hypot(...p.size) / 2; level.picture.world.loose[p.area] = q; had.clear(); continue; }
      const q = { ...p, map: p === room && map }; for (const g of pieces(p, get, H.uv)) {
        const c = g.boundingSphere.center, x = p.lo[0] + c.x * p.size[0], z = p.lo[2] + c.z * p.size[2], s = spots.reduce((a, b) => (Math.hypot(b.at.x - x, b.at.z - z) < Math.hypot(a.at.x - x, a.at.z - z) ? b : a)); let m = s.made.get(p); if (!m) s.made.set(p, (m = material(q, s)));
        const o = new THREE.Mesh(g, m); o.position.fromArray(p.lo); o.scale.fromArray(p.size); o.matrixAutoUpdate = false; o.updateMatrix(); o.name = p.name; o.userData.noWall = true; o.userData.area = key; o.renderOrder = p.kind === 'ink' ? 1 : p.kind === 'goods' ? -2 : -1; group.add(o);
      } had.clear(); await rest();
    }
    if (calm) await Promise.race([r.compileAsync(group, level.game.camera, level.scene), new Promise((ok) => setTimeout(ok, 15000))]); await this.#cubes(group, spots, r, rest); group.visible = false; level.scene.add(group); this.group = group; return this;
  }
  /** What shines shows the room: one side of the two cubes in every picture */
  async #cubes(group, spots, r, rest) {
    const scene = new THREE.Scene(), tm = r.toneMapping; scene.add(group); for (const q of spots) {
      const t = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(0.1, 60, t); c.position.copy(q.at); c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); c.updateMatrixWorld(true);
      for (let i = 0; i < 6; i++) { const was = r.getRenderTarget(); r.toneMapping = THREE.NoToneMapping; t.texture.generateMipmaps = i === 5; r.setRenderTarget(t, i); r.render(scene, c.children[i]); r.setRenderTarget(was); r.toneMapping = tm; await rest(); } q.cube.value = t.texture; q.t = t;
    } for (const q of spots) q.k.value = 1; scene.remove(group);
  }
  /** From now on she can go in */
  open() { const L = this.level; this.k.open = true; for (const c of L.physics.colliders) if (c.tag === 'late_' + this.key) c.on = false; for (const o of this.leaf) o.removeFromParent(); L.picture.parts = L.picture.parts.filter((o) => !this.leaf.includes(o)); this.leaf = []; }
  /** It is drawn while the camera is in it, or in the shaft near its hatch. Then `true` */
  sees() { if (!this.k.open) return false; const c = this.level.game.camera.position, d = Math.hypot(c.x, c.z), h = c.y - this.k.y; return (this.group.visible = d < P.shaft.out - 0.1 ? h > -4.5 && h < 7 : h > -0.4 && h < this.k.h + 0.3); }
}
