import * as THREE from 'three';

// Behind the loading screen everything in a level is drawn once, very small. Programs, pictures and shapes only really get to the graphics card when they are drawn for the first time. Otherwise that happens while she is walking, and each time the picture stands still for a moment, up to a full second.

const SIDES = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }, kept = [];
const form = (g) => Object.entries(g.attributes).map(([n, a]) => n + (a.array?.constructor.name || '') + a.itemSize + a.normalized + !!a.isInstancedBufferAttribute + (a.data ? a.data.stride : '')).sort().join() + (g.index?.array.constructor.name || '');
const kind = (o) => [o.isInstancedMesh, o.isSkinnedMesh, !!o.instanceColor, !!o.morphTargetInfluences?.length, o.isPoints, o.isLine].map(Number).join('');

/** Starts the programs for the shadows, side by side in the driver, with the same settings as three.js gives them when it draws. */
function shades(r, S, camera, target, list) {
  const had = new Set(), l = [], fog = S.fog; S.fog = null; /* shadows are drawn without it */ r.setRenderTarget(target);
  for (const o of list) {
    if (!o.castShadow || Array.isArray(o.material)) continue; const m = o.material, own = o.customDepthMaterial, side = m.shadowSide ?? SIDES[m.side], key = [own?.uuid || '', side, !!m.map, m.alphaTest > 0, !!m.alphaMap, kind(o)].join(); if (had.has(key)) continue; had.add(key);
    const d = own || new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.side = side; d.map = m.map || null; d.alphaMap = m.alphaMap || null; d.alphaTest = m.alphaToCoverage ? 0.5 : m.alphaTest; if (!own) kept.push(d); /* a program is thrown away with the last material that has it */
    const at = new THREE.Object3D(), q = o; q.material = d; const kids = q.children; q.children = at.children; try { r.compile(q, camera, S); l.push(r.properties.get(d).currentProgram); } finally { q.material = m; q.children = kids; }
  }
  r.setRenderTarget(null); S.fog = fog; return new Promise((ok) => { const t = performance.now(), look = () => (l.every((p) => !p || p.isReady()) || performance.now() - t > 15000 ? ok() : setTimeout(look, 20)); look(); });
}

export async function rehearse(game, level = game.level) {
  const t0 = performance.now(), r = game.renderer, S = game.scene, camera = game.camera, to = game.composer?.renderTarget1; if (!to) return; const all = [], had = new Set(), dark = new Set(); S.updateMatrixWorld();
  S.traverse((o) => { if (o.isLight) for (let q = o; q; q = q.parent) if (!q.visible) { for (let a = o; a; a = a.parent) dark.add(a); break; } }); /* a hidden group with a lamp in it stays hidden: another lamp would mean other programs */
  S.traverse((o) => {
    if (!o.material || !o.geometry?.attributes?.position || o.userData.noRehearsal) return; if (!o.layers.test(camera.layers)) return; for (let q = o; q; q = q.parent) if (!q.visible && dark.has(q)) return;
    const key = [[o.material].flat().map((m) => m.uuid).join(), o.customDepthMaterial?.uuid || '', o.castShadow, o.receiveShadow, kind(o), form(o.geometry)].join('|'); if (had.has(key)) return; had.add(key); all.push(o);
  });
  await shades(r, S, camera, to, all); const t1 = performance.now();
  const view = to.viewport.clone(), cut = to.scissorTest, px = new Uint8Array(4), gl = r.getContext(), auto = r.shadowMap.autoUpdate; let n = 0;
  for (let i = 0; i < all.length; i += 40) {
    const part = new Set(all.slice(i, i + 40)), back = []; const put = (o, k, v) => { if (o[k] !== v) { const old = o[k]; back.push(() => { o[k] = old; }); o[k] = v; } };
    S.traverse((o) => { if (!o.material) return; if (!part.has(o)) { const m = o.layers.mask; if (m) { back.push(() => { o.layers.mask = m; }); o.layers.mask = 0; } return; } put(o, 'frustumCulled', false); if (o.isInstancedMesh && !o.count) put(o, 'count', 1); });
    for (const o of part) for (let q = o; q; q = q.parent) put(q, 'visible', true);
    to.viewport.set(0, 0, 16, 16); r.shadowMap.autoUpdate = true; r.shadowMap.needsUpdate = true;
    try { r.setRenderTarget(to); r.render(S, camera); r.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); /* waits until the card has really done it */ n += part.size; } catch (e) { console.warn('rehearsal', e); } finally { while (back.length) back.pop()(); to.viewport.copy(view); to.scissorTest = cut; r.shadowMap.autoUpdate = auto; r.setRenderTarget(null); }
    await new Promise((ok) => setTimeout(ok, 0));
  }
  performance.measure('rehearsal: shadows', { start: t0, end: t1 }); performance.measure('rehearsal: ' + n + ' things', { start: t1, end: performance.now() }); return n;
}
