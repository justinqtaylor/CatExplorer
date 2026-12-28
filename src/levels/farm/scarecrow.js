import * as THREE from 'three';
import { patch, shared } from '../../world/materials.js';

// The scarecrow in the ploughed field: an old tweed jacket, corduroys, a sack for a head, and straw wherever there is a way out. Cut out, draped and put together by tools/farm (drape.py, then scarecrow.py).
// The files come after the level has been built. Until then, and if they never come, the plain one from index.js stands in the field.
const FILES = import.meta.glob('./data/*.*', { eager: true, query: '?url', import: 'default' });
/** How strong the relief of a cloth is, and how far away it is still worth all its stitches, for the three settings. */
const RELIEF = { tweed: 0.9, cord: 1, sack: 1.1, felt: 0.8, straw: 0.9 }, NEAR = { high: 26, medium: 17, low: 6 };

const get = async (name) => { const r = await fetch(FILES['./data/' + name], { priority: 'low' }); if (!r.ok || /html/.test(r.headers.get('content-type'))) throw new Error(`${name} (${r.status})`); return r; };
async function picture(name, color, renderer) {
  const t = new THREE.Texture(await createImageBitmap(await (await get(name + '.avif')).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
/** The pieces of the file as geometry, see put() in tools/farm/scarecrow.py. */
function unpack(buf) {
  const n = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let at = 0; const take = (T, k) => { const a = new T(buf, at, k); at += Math.ceil((k * T.BYTES_PER_ELEMENT) / 4) * 4; return a; };
  /* one row for each number, and in it only the steps from point to point: that packs far smaller */
  const rows = (T, v, k) => { const a = take(T, v * k), out = new T(v * k); for (let j = 0; j < k; j++) for (let i = 0, s = 0; i < v; i++) { s += a[j * v + i]; out[i * k + j] = s; } return out; };
  for (const p of head.parts) {
    at = 4 + n + p.at; const v = p.points, a = rows(Uint16Array, v, 4), nor = rows(Int8Array, v, 4), t = rows(Uint16Array, v, 2), c = rows(Uint8Array, v, 4), P = new Float32Array(v * 3), U = new Float32Array(v * 2), C = new Uint16Array(v * 4);
    for (let i = 0; i < v; i++) { for (let j = 0; j < 3; j++) { P[i * 3 + j] = p.lo[j] + (a[i * 4 + j] / 65535) * p.size[j]; C[i * 4 + j] = Math.round((c[i * 4 + j] / 255) ** 2 * 65535); } C[i * 4 + 3] = c[i * 4 + 3] * 257; for (let j = 0; j < 2; j++) U[i * 2 + j] = (t[i * 2 + j] / 65535) * p.uv[j]; }
    const g = (p.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); if (p.name !== 'far') g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(rows(p.big ? Uint32Array : Uint16Array, p.corners, 1), 1)); g.computeBoundingSphere();
  }
  return head;
}

/** Puts him where the group `old` stands and takes that away. */
export async function dress(level, old) {
  const G = level.game, r = G.renderer, head = unpack(await new Response((await get('scarecrow.bin')).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), man = new THREE.LOD(), near = new THREE.Group(), far = new THREE.Group();
  await Promise.all(head.parts.map(async (p) => {
    const [map, normalMap] = p.map ? await Promise.all([picture(p.name + '_c', true, r), picture(p.name + '_n', false, r)]) : [], k = RELIEF[p.name] ?? 1;
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(...p.color), vertexColors: true, roughness: head.rough[p.name] ?? 0.9, metalness: 0, envMap: level.env, envMapIntensity: 0.55, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); if (map) { Object.assign(mat, { map, normalMap }); mat.normalScale.set(k, -k); } else if (p.name === 'wood') { const W = level.M.wood; Object.assign(mat, { map: W.map, normalMap: W.normalMap, roughnessMap: W.roughnessMap }); mat.color.setRGB(0.62, 0.62, 0.56); }
    /* what hangs loose moves in the wind: the fourth number of the color says how much */
    patch(mat, { key: 'scarecrow', uniforms: { uTime: shared.uTime }, vertHead: 'uniform float uTime;', vert: { begin_vertex: 'float sL = (1. - color.a)*(.55 + .45*sin(uTime*.37)); transformed.z += sL*(sin(uTime*2.1 + position.x*9. + position.y*5.) + .5*sin(uTime*3.7 + position.x*23.))*.016; transformed.x += sL*sin(uTime*1.6 + position.y*7. + position.z*11.)*.012;', color_vertex: 'vColor.a = 1.;' } });
    const m = new THREE.Mesh(p.geo, mat); m.name = p.name; m.castShadow = m.receiveShadow = true; (p.name === 'far' ? far : near).add(m);
  }));
  man.addLevel(near, 0); man.addLevel(far, NEAR.high); man.position.copy(old.position); man.rotation.copy(old.rotation); man.userData.crowman = true; man.updateMatrixWorld(true);
  const all = new THREE.Group(); all.children = [near, far]; /* only to get their shaders ready, they stay where they are */
  if (G.composer) { const was = r.getRenderTarget(); r.setRenderTarget(G.composer.renderTarget1); const ready = r.compileAsync(all, G.camera, level.scene); r.setRenderTarget(was); await Promise.race([ready, new Promise((f) => setTimeout(f, 8000))]); }
  level.scene.add(man); old.removeFromParent(); old.traverse((m) => m.geometry?.dispose());
  /* one of the crows has never been impressed by him */
  const crow = level.toys.find((t) => t.id === 'crows')?.list[0]; if (crow) { const calm = crow.pos.distanceTo(crow.home) < 0.3; man.localToWorld(crow.home.set(0.43, 1.508, 0)); if (calm) crow.pos.copy(crow.home); crow.yaw = man.rotation.y + 0.6; }
  return { man, setQuality: (q) => { man.levels[1].distance = NEAR[q] ?? NEAR.high; } };
}
