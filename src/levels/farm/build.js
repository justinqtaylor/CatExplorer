import * as THREE from 'three';
import { Kit, boxGeo } from '../../world/kit.js';
import { rng, fbm, noise2, lerp, smooth, clamp, distToPath, TAU } from '../../core/util.js';
import { rockMaterial, swayMaterial } from '../../world/materials.js';
import { treeGeometry, bushGeometry, leafMaterial, LEAVES, scatter, scatterTiled, flowerGeometries } from '../../world/plants.js';
import { PLACES, WALLS, PATHS, YARD_Y, BOUND, riverX, riverW, coastX } from './layout.js';

export function makeMaterials(S, env) {
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
  const inside = (m, k = 0.28) => { const c = m.clone(); c.envMap = env; c.envMapIntensity = k; return c; };
  const M = {
    stone: std({ ...S.stone }), plaster: std({ ...S.plaster, color: 0xfffdf6 }), thatch: std({ ...S.thatch, roughness: 1 }),
    tin: std({ ...S.tin, roughness: 0.6, metalness: 0.25, side: THREE.DoubleSide }), wood: std({ ...S.wood }), bark: std({ ...S.bark, roughness: 1 }), hay: std({ ...S.hay, roughness: 1 }),
    red: std({ ...S.wood, color: 0xff3a2a, roughness: 0.55 }), blue: std({ color: 0x2f6f9a, roughness: 0.5 }), slate: std({ color: 0x4c5158, roughness: 0.8 }),
    glass: std({ color: 0x18242c, roughness: 0.05, metalness: 0.3, emissive: 0xffa040, emissiveIntensity: 0.10 }), metal: std({ color: 0x9aa0a4, roughness: 0.38, metalness: 0.85 }),
    rock: rockMaterial(), wetRock: rockMaterial({ moss: 0.12, color: 0xd8d4ca, roughness: 0.6 }), clay: std({ color: 0xb8623a, roughness: 0.85 }), black: std({ color: 0x17181a, roughness: 0.6 }), card: std({ color: 0xb98a58, roughness: 0.95, side: THREE.DoubleSide }),
    cushion: std({ color: 0xb0344a, roughness: 1 }),
  };
  M.stoneIn = inside(M.stone); M.woodIn = inside(M.wood, 0.4); M.hayIn = inside(M.hay, 0.6); M.floorIn = inside(M.hay, 0.4); M.floorIn.color.set(0x8f9298); for (const m of [M.stone, M.plaster, M.thatch]) m.shadowSide = THREE.DoubleSide;
  return M;
}

const triPrism = (halfW, h, t) => {
  const s = new THREE.Shape(); s.moveTo(-halfW, 0); s.lineTo(halfW, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2); g.rotateY(Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
  return g;
};
const barrel = (k, M, x, z, y = 0, h = 0.95, r = 0.36) => {
  const pts = [[0, 0], [r * 0.82, 0], [r * 0.97, h * 0.25], [r, h * 0.5], [r * 0.97, h * 0.75], [r * 0.82, h], [r * 0.76, h], [r * 0.76, h * 0.94], [0, h * 0.94]].map((p) => new THREE.Vector2(...p));
  k.add(M.wood, new THREE.LatheGeometry(pts, 18), x, y, z);
  for (const t of [0.12, 0.36, 0.64, 0.88]) k.add(M.black, new THREE.TorusGeometry(r * (t > 0.3 && t < 0.7 ? 1.0 : 0.92), 0.012, 5, 22), x, y + h * t, z, Math.PI / 2);
  k.cylinder(x, z, r, y + h, y);
};

export function buildBarn(level, M) {
  const P = PLACES.barn, k = new Kit(level.physics, { ...P, y: YARD_Y });
  const w = 7, d = 5, t = 0.5, H = 4, R = 7.5;
  const wall = (ww, hh, dd, x, y, z) => k.box(M.stone, ww, hh, dd, x, y, z);
  wall(4.7, H + 0.4, t, -4.65, -0.4, d - t / 2); wall(4.7, H + 0.4, t, 4.65, -0.4, d - t / 2); wall(4.6, H - 3.3, t, 0, 3.3, d - t / 2);
  wall(14, H + 0.4, t, 0, -0.4, -d + t / 2); wall(t, H + 0.4, 9, -w + t / 2, -0.4, 0);
  wall(t, H + 0.4, 3.8, w - t / 2, -0.4, -2.6); wall(t, H + 0.4, 3.8, w - t / 2, -0.4, 2.6); wall(t, 2.1, 1.4, w - t / 2, -0.4, 0); wall(t, H - 2.7, 1.4, w - t / 2, 2.7, 0);
  for (const s of [-1, 1]) {
    k.add(M.stone, triPrism(d, R - H - 0.12, t), s * (w - t / 2), H, 0);
    k.solid(t, d, s * (w - t / 2), d / 2, [R - 0.12, H], H); k.solid(t, d, s * (w - t / 2), -d / 2, [H, R - 0.12], H);
    const ang = Math.atan2(R - 3.75, 5.5), len = Math.hypot(5.5, R - 3.75);
    k.add(M.tin, boxGeo(15, 0.05, len, 0.5), 0, (R + 3.75) / 2, s * 2.75, s * ang);
    k.solid(15, 5.5, 0, s * 2.75, s > 0 ? [R + 0.04, 3.79] : [3.79, R + 0.04], s > 0 ? [R - 0.05, 3.7] : [3.7, R - 0.05]);
    for (let i = 0; i <= 7; i++) k.beam(M.woodIn, [-6.6 + i * 1.886, 3.72, s * 5.3], [-6.6 + i * 1.886, R - 0.1, 0], 0.1, 0.16);
    k.beam(M.woodIn, [-6.6, 5.5, s * 2.75], [6.6, 5.5, s * 2.75], 0.12);
  }
  k.add(M.slate, boxGeo(15, 0.12, 0.34), 0, R + 0.04, 0);
  // Inner faces are darker than the sunlit outside
  const lin = (ww, hh, x, y, z, ry) => { const g = new THREE.PlaneGeometry(ww, hh), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * ww * 0.5, uv.getY(i) * hh * 0.5); k.add(M.stoneIn, g, x, y, z, 0, ry); };
  lin(13, H, 0, H / 2, -d + t + 0.012, 0); lin(9, H, -w + t + 0.012, H / 2, 0, Math.PI / 2); lin(3.8, H, w - t - 0.012, H / 2, -2.6, -Math.PI / 2); lin(3.8, H, w - t - 0.012, H / 2, 2.6, -Math.PI / 2);
  lin(4.2, H, -4.4, H / 2, d - t - 0.012, Math.PI); lin(4.2, H, 4.4, H / 2, d - t - 0.012, Math.PI);
  k.add(M.floorIn, boxGeo(13, 0.06, 9.9, 0.4), 0, 0.0, 0);
  // Door frame and doors folded back against the wall
  for (const s of [-1, 1]) { k.box(M.wood, 0.18, 3.3, 0.6, s * 2.3, 0, d - 0.25, { solid: false }); k.box(M.red, 2.2, 3.1, 0.09, s * 3.5, 0.08, d + 0.09, { solid: false }); for (const y of [0.5, 2.6]) k.box(M.wood, 2.1, 0.16, 0.05, s * 3.5, y, d + 0.15, { solid: false }); k.beam(M.wood, [s * 2.55, 0.65, d + 0.15], [s * 4.45, 2.6, d + 0.15], 0.14, 0.05); }
  k.box(M.wood, 4.9, 0.28, 0.62, 0, 3.12, d - 0.25, { solid: false });
  k.box(M.wood, 0.62, 0.12, 1.7, w - t / 2, 2.68, 0, { solid: false });
  // Loft, posts and beams to climb on
  k.box(M.woodIn, 3.5, 0.13, 9, -4.75, 2.9, 0);
  for (const z of [-3.9, 0.9, 3.9]) { k.box(M.woodIn, 0.22, 4, 0.22, -3, 0, z); }
  for (const x of [-3, 0.4, 3.6]) k.box(M.woodIn, 0.22, 0.25, 9.6, x, 3.98, 0);
  k.box(M.woodIn, 13, 0.24, 0.36, 0, 4.23, 0);
  // Bales form steps up to the loft
  const bale = (x, y, z, ry = 0) => { k.add(M.hayIn, boxGeo(1.12, 0.5, 0.72, 0.9), x, y + 0.25, z, 0, ry); for (const o of [-0.25, 0.25]) k.add(M.card, boxGeo(0.015, 0.515, 0.735), x + o * Math.cos(ry), y + 0.25, z - o * Math.sin(ry), 0, ry); k.solid(1.12, 0.72, x, z, y + 0.5, y, ry); };
  for (let i = 0; i < 2; i++) { bale(-0.9, i * 0.5, -4.0, 0.03); bale(-0.88, i * 0.5, -3.25, -0.04); }
  for (let i = 0; i < 4; i++) { bale(-2.15, i * 0.5, -4.02, i * 0.02); bale(-2.13, i * 0.5, -3.27, -0.02 * i); }
  bale(-4.3, 3.03, -1.1, 0.1); bale(-5.6, 3.03, -3.6, 0.5); bale(-5.7, 3.03, 3.2, -0.2); bale(-5.7, 3.53, 3.2, 0.1); bale(5.6, 0, 3.6, 0.1); bale(5.6, 0.5, 3.6, -0.06); bale(4.4, 0, 3.75, 0.02);
  barrel(k, M, -6, 2.8); barrel(k, M, -5.2, 3.8);
  // Pitchfork and ladder
  k.beam(M.wood, [2.7, 0, -4.1], [2.5, 1.7, -4.42], 0.04); k.beam(M.metal, [2.4, 1.7, -4.42], [2.6, 1.7, -4.42], 0.02); for (const o of [-0.1, 0, 0.1]) k.beam(M.metal, [2.5 + o, 1.7, -4.42], [2.46 + o, 2.1, -4.45], 0.014);
  for (const o of [0, 0.5]) k.beam(M.woodIn, [-2.1, 0, 2.2 + o], [-3.05, 3.5, 2.2 + o], 0.07); for (let i = 1; i < 9; i++) k.beam(M.woodIn, [-2.1 - i * 0.105, i * 0.385, 2.2], [-2.1 - i * 0.105, i * 0.385, 2.7], 0.04);
  // Lantern
  const L = k.world(0.4, 3.35, 2.6); k.box(M.black, 0.02, 0.4, 0.02, 0.4, 3.55, 2.6, { solid: false }); k.box(M.black, 0.16, 0.03, 0.16, 0.4, 3.52, 2.6, { solid: false }); k.box(M.black, 0.16, 0.03, 0.16, 0.4, 3.22, 2.6, { solid: false });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.9) })); glow.position.copy(L); level.scene.add(glow);
  const pl = new THREE.PointLight(0xffa858, 9, 11, 1.7); pl.position.copy(L); level.scene.add(pl);
  // Outside: churns, cart
  const churn = (x, z) => { const p = [[0, 0], [0.17, 0], [0.18, 0.42], [0.1, 0.56], [0.1, 0.64], [0.13, 0.68], [0, 0.7]].map((q) => new THREE.Vector2(...q)); k.add(M.metal, new THREE.LatheGeometry(p, 18), x, 0, z); k.cylinder(x, z, 0.18, 0.7, 0); };
  churn(5.4, 5.7); churn(5.85, 5.85); churn(5.6, 6.2);
  k.finish(level.scene);
  addShafts(level, k);
  return k;
}

/** Soft beams of sunlight through the barn door and window. */
function addShafts(level, k) {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 vU; void main(){ float a = sin(vU.x*3.1416)*pow(max(1.-vU.y,0.),1.4)*smoothstep(0.,.08,vU.y); gl_FragColor=vec4(vec3(1.,.78,.48)*a*.085,1.); }' });
  const sun = level.sunDir, pos = [], uv = [], ix = [];
  for (let i = 0; i < 6; i++) {
    const x = -2 + i * 0.72, a = k.world(x, 0.7 + (i % 3) * 0.3, 4.9), b = k.world(x + 0.55, 3.2, 4.9), n = pos.length / 3;
    for (const [p, u] of [[a, 0], [b, 1]]) for (const v of [0, 1]) { const q = p.clone().addScaledVector(sun, -v * 6.5); pos.push(q.x, Math.max(q.y, YARD_Y + 0.02), q.z); uv.push(u, v); }
    ix.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, mat); m.renderOrder = 5; level.scene.add(m);
}

export function buildCottage(level, M) {
  const P = PLACES.cottage, k = new Kit(level.physics, { ...P, y: YARD_Y }), w = 11, d = 5.4, H = 2.5, R = 5.1;
  k.box(M.plaster, w, H + 0.6, d, 0, -0.4, 0); k.box(M.slate, w + 0.05, 0.75, d + 0.05, 0, -0.4, 0, { solid: false });
  for (const s of [-1, 1]) { k.add(M.plaster, triPrism(d / 2, R - H - 0.2, 0.5), s * (w / 2 - 0.25), H, 0); k.box(M.plaster, 0.8, 1.35, 0.8, s * (w / 2 - 0.55), R - 0.45, 0); k.box(M.slate, 0.95, 0.12, 0.95, s * (w / 2 - 0.55), R + 0.9, 0); k.add(M.clay, new THREE.CylinderGeometry(0.13, 0.16, 0.36, 12), s * (w / 2 - 0.55), R + 1.18, 0); }
  // Thatch: one soft, rounded sheet over the ridge
  const nu = 60, prof = [], hd = d / 2 + 0.5, e = 2.3;
  for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push([-hd * (1 - t), lerp(e + 0.38, R + 0.32, t) + Math.sin(t * Math.PI) * 0.12 - smooth(0.85, 1, t) * 0.08]); }
  const up = prof.concat(prof.slice(0, -1).reverse().map(([z, y]) => [-z, y])), full = [[-hd + 0.3, e - 0.02], [-hd + 0.02, e + 0.1], ...up, [hd - 0.02, e + 0.1], [hd - 0.3, e - 0.02]];
  const pos = [], uv = [], ix = [], np = full.length; let run = 0;
  for (let i = 0; i <= nu; i++) { run = 0; const x = lerp(-w / 2 - 0.35, w / 2 + 0.35, i / nu); for (let j = 0; j < np; j++) { if (j) run += Math.hypot(full[j][0] - full[j - 1][0], full[j][1] - full[j - 1][1]); const n = (fbm(x * 1.3 + 30, run * 1.3 + 30, 3) - 0.5) * 0.14; pos.push(x, full[j][1] + n, full[j][0]); uv.push(x * 0.4, Math.min(run, 7.1 - run) * 0.4); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + np; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const s of [0, nu]) { const c = pos.length / 3; pos.push(s ? w / 2 + 0.35 : -w / 2 - 0.35, R - 0.3, 0); uv.push(0, 0); for (let j = 0; j < np - 1; j++) { const a = s * np + j; s ? ix.push(c, a, a + 1) : ix.push(c, a + 1, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  k.add(M.thatch, g);
  for (const s of [-1, 1]) { k.solid(w + 0.7, hd, 0, s * hd / 2, s > 0 ? [R + 0.3, e + 0.4] : [e + 0.4, R + 0.3], s > 0 ? [R - 0.2, e] : [e, R - 0.2]);
    for (let i = 0; i < 15; i++) { const x = -5.2 + i * 0.75; k.beam(M.card, [x, R + 0.33, s * 0.12], [x + 0.37, R + 0.02, s * 0.62], 0.03); k.beam(M.card, [x + 0.37, R + 0.02, s * 0.62], [x + 0.75, R + 0.33, s * 0.12], 0.03); } }
  const F = d / 2;
  // Half door
  k.box(M.slate, 1.3, 0.12, 0.7, 0.4, -0.02, F + 0.3); k.box(M.plaster, 1.26, 2.12, 0.08, 0.4, 0, F, { solid: false }); k.box(M.blue, 1.1, 2.05, 0.1, 0.4, 0, F + 0.01, { solid: false });
  k.box(M.red, 0.94, 1.0, 0.08, 0.4, 0.1, F + 0.045, { solid: false }); k.box(M.red, 0.94, 0.84, 0.06, 0.4, 1.13, F + 0.035, { solid: false }); k.box(M.black, 0.09, 0.03, 0.05, 0.74, 0.92, F + 0.1, { solid: false });
  const horseshoe = new THREE.TorusGeometry(0.07, 0.014, 6, 16, Math.PI * 1.5); k.add(M.metal, horseshoe, 0.4, 1.75, F + 0.08, 0, 0, -Math.PI * 0.25 + Math.PI);
  for (const x of [-3.4, 3.5]) {
    k.box(M.blue, 1.1, 1.0, 0.08, x, 1.0, F, { solid: false }); k.box(M.glass, 0.92, 0.82, 0.08, x, 1.09, F + 0.012, { solid: false });
    k.box(M.blue, 0.05, 0.84, 0.03, x, 1.08, F + 0.06, { solid: false }); k.box(M.blue, 0.92, 0.05, 0.03, x, 1.47, F + 0.06, { solid: false });
    k.box(M.slate, 1.3, 0.08, 0.34, x, 0.92, F + 0.17);
  }
  // Bench with a cushion in the sun, water barrel, garden wall for flowerpots
  k.box(M.wood, 1.5, 0.07, 0.45, -1.35, 0.42, F + 0.42); for (const x of [-1.95, -0.75]) k.box(M.wood, 0.08, 0.42, 0.4, x, 0, F + 0.42, { solid: false });
  const cu = new THREE.SphereGeometry(0.36, 20, 12); cu.scale(1.15, 0.24, 0.62); k.add(M.cushion, cu, -1.35, 0.54, F + 0.42);
  barrel(k, M, 5.2, F + 1.25);
  k.box(M.plaster, 4.6, 1.15, 0.42, 4.1, -0.3, 7.1); k.box(M.slate, 4.75, 0.06, 0.5, 4.1, 0.85, 7.1);
  // Wool basket
  const bk = [[0.2, 0], [0.27, 0.2], [0.3, 0.22], [0.27, 0.24], [0.18, 0.04], [0, 0.03]].map((p) => new THREE.Vector2(...p)); k.add(M.card, new THREE.LatheGeometry(bk, 20), 1.5, 0, F + 0.7);
  for (const [x, z, c, r] of [[1.42, 0.62, 'cushion', 0.12], [1.6, 0.75, 'blue', 0.11], [1.47, 0.82, 'thatch', 0.1]]) k.add(M[c], new THREE.SphereGeometry(r, 14, 10), x, 0.17, F + z);
  k.finish(level.scene);
  // Washing line
  const a = k.world(7.2, 0, 1.5), b = k.world(11.6, 0, 3.2), line = new Kit(level.physics, {});
  for (const p of [a, b]) { p.y = level.heightAt(p.x, p.z); line.beam(M.wood, [p.x, p.y - 0.2, p.z], [p.x, p.y + 2.3, p.z], 0.09); level.physics.addCylinder({ x: p.x, z: p.z, r: 0.07, top: p.y + 2.3, bottom: p.y }); }
  line.beam(M.card, [a.x, a.y + 2.2, a.z], [b.x, b.y + 2.2, b.z], 0.012); line.finish(level.scene);
  const cloth = (c, t, ww, hh) => {
    const gg = new THREE.PlaneGeometry(ww, hh, 14, 12); gg.translate(0, -hh / 2, 0);
    const mm = new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 1 });
    mm.onBeforeCompile = (s) => { s.uniforms.uTime = level.shared.uTime; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; float dn = -position.y; transformed.z += dn*(.18 + .16*sin(uTime*2.2+${t.toFixed(1)}*9.+position.x*2.) + .05*sin(uTime*5.+position.y*7.)); transformed.y += dn*dn*.06;`); };
    const o = new THREE.Mesh(gg, mm); o.position.lerpVectors(a, b, t); o.position.y += 2.2; o.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x); o.castShadow = o.receiveShadow = true; level.scene.add(o);
  };
  cloth(0xf6f3ea, 0.2, 1.3, 1.35); cloth(0x5f8fb8, 0.47, 0.8, 0.95); cloth(0xe9c46a, 0.64, 0.5, 0.65); cloth(0xf6f3ea, 0.84, 1.1, 1.2);
  level.chimney = k.world(-4.95, R + 1.4, 0);
  return k;
}

function stoneGeos() {
  return [1, 2, 3].map((seed) => {
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 2, 3).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const l = Math.hypot(x, y, z), k = lerp(1, 0.62 / l, 0.38);
      const n = (a, b) => (noise2(a * 3.1 + seed * 19 + 50, b * 3.1 + 50) - 0.5) * 0.3;
      p.setXYZ(i, x * k + n(y, z), y * k + n(z + 5, x), z * k + n(x + 9, y));
    }
    g.computeVertexNormals(); return g;
  });
}

export function buildWalls(level, M) {
  const R = rng(42), lists = [[], [], []], tones = [0xb4aea2, 0x9f9a90, 0xc4bcaa, 0x8f8d88, 0xaaa79b];
  for (const line of WALLS) for (let s = 1; s < line.length; s++) {
    const [ax, az] = line[s - 1], [bx, bz] = line[s], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, yaw = Math.atan2(dx, dz);
    for (let c = 0; c < 5; c++) for (let t = (c % 2) * 0.2; t < L; t += R.range(0.34, 0.52)) {
      const x = ax + dx * t, z = az + dz * t, wide = lerp(0.6, 0.4, c / 4), top = c === 4;
      lists[R() * 3 | 0].push({ x: x + R.range(-0.03, 0.03), z: z + R.range(-0.03, 0.03), y: level.heightAt(x, z) + 0.08 + c * 0.205 + (top ? 0.03 : 0), s: 1, sx: wide, sy: top ? 0.32 : 0.25, sz: top ? 0.26 : R.range(0.42, 0.6), ry: yaw + R.range(-0.12, 0.12), rx: top ? R.range(-0.3, 0.3) : R.range(-0.06, 0.06), color: R.pick(tones) });
    }
    const n = Math.ceil(L / 2.5);
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * L, t1 = ((i + 1) / n) * L, h0 = level.heightAt(ax + dx * t0, az + dz * t0), h1 = level.heightAt(ax + dx * t1, az + dz * t1);
      level.physics.addBox({ x: ax + dx * (t0 + t1) / 2, z: az + dz * (t0 + t1) / 2, hx: 0.24, hz: (t1 - t0) / 2 + 0.02, yaw, top: [h0 + 1.05, h1 + 1.05], bottom: [h0 - 1, h1 - 1] });
    }
  }
  stoneGeos().forEach((g, i) => level.scene.add(scatterTiled(g, M.rock, lists[i], 60)));
}

function standingStone(seed, w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d, 8, 16, 6), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const t = v.y / h + 0.5, taper = 1 - 0.32 * t * t;
    const k = (a, b) => (fbm(a * 1.3 + seed * 7 + 20, b * 1.3 + 20, 3) - 0.5);
    const rx = v.x / (w / 2), rz = v.z / (d / 2), round = 1 - 0.13 * Math.abs(rx * rz);
    p.setXYZ(i, v.x * taper * round + k(v.y, v.z) * 0.35, v.y + (t > 0.9 ? k(v.x * 2, v.z * 2) * 0.6 : 0), v.z * taper * round + k(v.x + 9, v.y) * 0.3);
  }
  g.computeVertexNormals(); g.translate(0, h / 2, 0); return g;
}

export function buildCircle(level, M) {
  const { x, z } = PLACES.circle, y = level.heightAt(x, z), k = new Kit(level.physics, { x, y, z }), R = rng(8), n = 11;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU + Math.PI / 2, r = 7.6, h = R.range(1.9, 3.3), px = Math.cos(a) * r, pz = Math.sin(a) * r;
    const gy = level.heightAt(x + px, z + pz) - y;
    k.add(M.rock, standingStone(i, R.range(0.9, 1.4), h + 0.4, 0.55), px, gy - 0.4, pz, R.range(-0.09, 0.09), -a + Math.PI / 2, R.range(-0.09, 0.09)); k.cylinder(px, pz, 0.5, gy + h * 0.95, gy - 1);
  }
  for (const s of [-1, 1]) { k.add(M.rock, standingStone(20 + s, 0.85, 3.5, 0.7), s * 1.6, -0.4, 0); k.solid(0.72, 0.6, s * 1.6, 0, 3, -1); }
  const lintel = standingStone(33, 0.72, 4.6, 0.85); lintel.translate(0, -2.3, 0); lintel.rotateZ(Math.PI / 2); k.add(M.rock, lintel, 0, 3.3, 0); k.solid(4.3, 0.75, 0, 0, 3.62, 2.98);
  k.finish(level.scene);
  return { pos: new THREE.Vector3(x, y, z) };
}

export function buildTower(level, M) {
  const { x, z } = PLACES.tower, y = level.heightAt(x, z), k = new Kit(level.physics, { x, y: y - 0.5, z });
  const st = (g, su, sv) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * su, u.getY(i) * sv); return g; };
  k.add(M.stone, st(new THREE.CylinderGeometry(1.85, 2.4, 19, 32, 8), 7, 9), 0, 9.5, 0); k.add(M.stone, st(new THREE.ConeGeometry(2.0, 3.6, 32, 4), 6, 2), 0, 20.8, 0);
  k.cylinder(0, 0, 2.4, 19, -2);
  for (const [a, h] of [[1.2, 4], [2.9, 9], [0.2, 13], [0.3, 17.5], [1.87, 17.5], [3.44, 17.5]]) { const r = lerp(2.4, 1.85, h / 19); k.add(M.black, new THREE.BoxGeometry(0.34, h === 4 ? 1.7 : 0.85, 0.2), Math.cos(a) * r, h, Math.sin(a) * r, 0, Math.PI / 2 - a); }
  // Ruined chapel gable to climb about on
  k.box(M.stone, 0.7, 6.4, 6, 6.6, -3.6, 1.5); k.box(M.stone, 5, 5.9, 0.7, 9.4, -4.6, 4.15); k.box(M.stone, 2.4, 5.2, 0.7, 8.1, -4.6, -1.15); k.box(M.stone, 1.2, 4.75, 0.7, 10.6, -4.6, -1.15); k.add(M.stone, triPrism(3, 2.4, 0.7), 6.6, 2.8, 1.5);
  // High cross
  const cx = 4, cz = -5, cy = level.heightAt(x + cx, z + cz) - y + 0.5;
  k.box(M.rock, 1.1, 0.5, 0.9, cx, cy - 0.15, cz); k.box(M.rock, 0.42, 2.7, 0.3, cx, cy + 0.3, cz); k.box(M.rock, 1.5, 0.4, 0.28, cx, cy + 1.95, cz, { solid: false }); k.add(M.rock, new THREE.TorusGeometry(0.48, 0.09, 8, 28), cx, cy + 2.15, cz);
  k.finish(level.scene);
}

export function buildBridge(level, M) {
  const bz = PLACES.bridgeZ, bx = riverX(bz), half = 7, k = new Kit(level.physics, { x: bx, y: 0, z: bz }), base = 0.95, rise = 1.35;
  const top = (u) => base + rise * (1 - u * u), side = (extra, from) => {
    const s = new THREE.Shape(); s.moveTo(-half, -1.5); for (let i = 0; i <= 24; i++) { const u = i / 12 - 1; s.lineTo(u * half, top(u) + extra); } s.lineTo(half, -1.5);
    s.lineTo(2.7, -1.5); s.absarc(0, -0.75, 2.55, 0, Math.PI, false); s.lineTo(-2.7, -1.5); s.closePath(); return s;
  };
  const ex = (sh, depth, z) => { const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 20 }), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5); k.add(M.stone, g, 0, 0, z); };
  ex(side(0), 2.7, -1.35); ex(side(0.55), 0.38, 1.35); ex(side(0.55), 0.38, -1.73);
  for (let i = 0; i < 14; i++) {
    const u0 = i / 7 - 1, u1 = (i + 1) / 7 - 1, x = ((u0 + u1) / 2) * half, t = [top(u0), top(u1)];
    // Slopes run along local z, so these are turned a quarter
    k.solid(2.7, 1, x, 0, t, t.map((v) => v - 0.35), Math.PI / 2);
    for (const s of [-1, 1]) k.solid(0.38, 1, x, s * 1.54, t.map((v) => v + 0.55), t.map((v) => v - 0.35), Math.PI / 2);
  }
  k.finish(level.scene);
  // Stepping stones into the pond, for fishing from
  const pz = PLACES.pondZ, px = riverX(pz) - riverW(pz), R = rng(3), list = []; level.stones = [];
  for (let i = 0; i < 7; i++) { const x = px - 0.2 + i * 1.35, z = pz + Math.sin(i * 1.3) * 0.5, r = R.range(0.5, 0.68); list.push({ x, y: -0.12, z, s: 1, sx: r * 2.3, sy: 0.75, sz: r * 2.2, ry: R() * TAU, color: 0x9a968c }); level.physics.addCylinder({ x, z, r, top: 0.2, bottom: -3 }); level.stones.push({ x, z }); }
  level.scene.add(scatter(stoneGeos()[0], M.wetRock, list));
  const pebbles = []; for (let z = -150; z < 160; z += 0.7) for (const s of [-1, 1]) if (R() < 0.55) { const x = riverX(z) + s * (riverW(z) * R.range(0.75, 1.15)), h = level.heightAt(x, z), q = R.range(0.15, 0.6); pebbles.push({ x, y: h + q * 0.08, z, s: q, sy: 0.75, ry: R() * TAU, color: R.pick([0x8d8a84, 0xa39c8e, 0x77756f]) }); }
  level.scene.add(scatterTiled(stoneGeos()[1], M.wetRock, pebbles, 60));
}

/** Domed hay heap with loose straws sticking out. */
export function hayHeap(level, M, { x, z, r, h, y, indoor }) {
  const g = new THREE.SphereGeometry(1, 40, 20, 0, TAU, 0, Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), q = Math.hypot(p.getX(i), p.getZ(i)), n = (fbm(p.getX(i) * 2.5 + 20 + x, p.getZ(i) * 2.5 + 20, 3) - 0.5) * 0.28;
    const rr = q * r * (1 + n * 0.3); p.setXYZ(i, Math.cos(a) * rr, h * Math.pow(Math.max(0, 1 - q * q), 0.85) * (1 + n * 0.4) - 0.03, Math.sin(a) * rr); uv.setXY(i, a * r * 0.3, q * r * 0.7);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, indoor ? M.hayIn : M.hay); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  const R = rng((x * 13 + z * 7) | 0), sg = new THREE.PlaneGeometry(0.014, 0.5, 1, 2), list = [], cols = [0xe6c878, 0xd1ac55, 0xf0dca0, 0xb99243];
  sg.attributes.position.setZ(2, 0.03); sg.attributes.position.setZ(3, 0.03);
  for (let i = 0; i < 1500; i++) { const q = Math.sqrt(R()) * 1.12, a = R() * TAU, hy = h * Math.pow(Math.max(0, 1 - q * q), 0.85); list.push({ x: Math.cos(a) * q * r, z: Math.sin(a) * q * r, y: hy + 0.02, s: R.range(0.6, 1.2), rx: R.range(0.7, 2.2), ry: R() * TAU, rz: R.range(-0.7, 0.7), color: R.pick(cols) }); }
  const sm = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }); if (indoor) { sm.envMap = M.hayIn.envMap; sm.envMapIntensity = 0.6; }
  m.add(scatter(sg, sm, list, { cast: false }));
  level.scene.add(m);
  const col = level.physics.addMound({ x, z, r, h, y });
  return { mesh: m, col, x, z, r, h, y };
}

/** Everything that grows. */
export function buildPlants(level, M, quality) {
  const T = LEAVES(), R = rng(77), H = level.heightAt, C = (x, z, c) => level.terrain.coverAt(x, z, c);
  const mats = {}; for (const k in T) mats[k] = leafMaterial(T[k], k, k === 'heather' || k === 'gorse' ? 0.05 : 0.014);
  const kinds = [
    { leaf: 'oak', g: treeGeometry(11, { h: 8, r: 0.36, spread: 0.9, leafSize: 1.7 }) }, { leaf: 'oak', g: treeGeometry(23, { h: 7, r: 0.3, spread: 0.8, leafSize: 1.6 }) },
    { leaf: 'ash', g: treeGeometry(31, { h: 9.5, r: 0.28, spread: 0.55, leafSize: 1.5, first: 0.36 }) }, { leaf: 'thorn', g: treeGeometry(47, { h: 4.6, r: 0.19, spread: 0.95, leafSize: 1.05, windswept: 0.9, lean: 0.25 }) },
  ];
  const lists = kinds.map(() => []), far = kinds.map(() => []);
  const clear = (x, z, m) => Math.abs(x - riverX(z)) > riverW(z) + 2.5 && x > coastX(z) + 7 && C(x, z, 2) < 0.1 && C(x, z, 3) < 0.1 && Math.hypot(x - PLACES.circle.x, z - PLACES.circle.z) > 15 && Math.hypot(x - PLACES.meadow.x, z - PLACES.meadow.z) > 15 + m && Math.hypot(x + 1, z + 3) > 27 && Math.hypot(x - PLACES.tower.x, z - PLACES.tower.z) > 16 && !PLACES.haystacks.some(([a, b]) => Math.hypot(x - a, z - b) < 6) && H(x, z) > 1.1;
  const tree = (kind, x, z, s) => { lists[kind].push({ x, z, y: H(x, z), s, ry: R() * TAU, sy: R.range(0.92, 1.1) }); level.physics.addCylinder({ x, z, r: [0.42, 0.36, 0.33, 0.24][kind] * s, top: H(x, z) + 3 * s, bottom: H(x, z) - 1, tag: 'nocam' }); };
  tree(0, 27, 10.5, 1.0); tree(1, -25, 9.5, 1.05); tree(2, 4.5, -23, 0.95);
  for (const line of WALLS.slice(4)) for (let s = 1; s < line.length; s++) {
    const [ax, az] = line[s - 1], [bx, bz] = line[s], L = Math.hypot(bx - ax, bz - az);
    for (let t = 6; t < L - 3; t += R.range(8, 19)) { const o = R() < 0.5 ? -1.7 : 1.7, x = lerp(ax, bx, t / L) + (-(bz - az) / L) * o, z = lerp(az, bz, t / L) + ((bx - ax) / L) * o; if (clear(x, z, 0) && !(x > -34 && x < 22 && z < -26)) tree(R.pick([0, 1, 2, 3, 3]), x, z, R.range(0.7, 1.05)); }
  }
  for (let i = 0; i < 2600; i++) { const x = R.range(-198, 198), z = R.range(-198, 198); if (noise2(x * 0.026 + 60, z * 0.026 + 60) > 0.75 - (Math.hypot(x, z) > 150 ? 0.15 : 0) && x > -85 && !(x > -34 && x < 22 && z < -26) && Math.hypot(x - PLACES.fairyTree.x, z - PLACES.fairyTree.z) > 16 && clear(x, z, 3) && !lists.some((l) => l.some((t) => Math.hypot(t.x - x, t.z - z) < 4.6))) tree(R.pick([0, 1, 1, 2]), x, z, R.range(0.75, 1.25)); }
  // Fairy tree
  const ft = PLACES.fairyTree; tree(3, ft.x, ft.z, 1.25); const fi = lists[3][lists[3].length - 1]; fi.ry = 0.4; fi.sy = 1; level.fairyTips = kinds[3].g.tips.map((p) => p.clone().multiplyScalar(1.25).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.4).add(new THREE.Vector3(ft.x, H(ft.x, ft.z), ft.z)));
  kinds.forEach((k, i) => { level.scene.add(scatterTiled(k.g.wood, M.bark, lists[i], 80), scatterTiled(k.g.leaf, mats[k.leaf], lists[i], 80)); });

  // Bushes along walls, gorse and heather toward the cliffs
  const B = [['thorn', { w: 1.9, h: 1.5 }], ['gorse', { w: 1.6, h: 1.1 }], ['fuchsia', { w: 1.7, h: 1.3 }], ['heather', { w: 1.1, h: 0.45, cards: 40, size: 0.45 }], ['rose', { w: 1.1, h: 1.5, cards: 60, size: 0.5 }]].map(([k, o], i) => ({ k, g: bushGeometry(100 + i, o), l: [] }));
  const bush = (i, x, z, s) => B[i].l.push({ x, z, y: H(x, z) - 0.05, s, ry: R() * TAU, sy: R.range(0.85, 1.2) });
  for (const line of WALLS) for (let s = 1; s < line.length; s++) { const [ax, az] = line[s - 1], [bx, bz] = line[s], L = Math.hypot(bx - ax, bz - az); for (let t = 3; t < L - 2; t += R.range(2.5, 11)) { const o = R() < 0.5 ? -1 : 1, x = lerp(ax, bx, t / L) - ((bz - az) / L) * o, z = lerp(az, bz, t / L) + ((bx - ax) / L) * o; if (C(x, z, 2) < 0.15) bush(R.pick([0, 0, 1, 2]), x, z, R.range(0.6, 1.1)); } }
  for (let i = 0; i < 1500; i++) { const x = R.range(-140, 170), z = R.range(-170, 170), n = noise2(x * 0.05 + 10, z * 0.05 + 10), west = smooth(-60, -105, x); if (n > 0.8 - west * 0.28 && x > coastX(z) + 3 && clear(x, z, 0)) bush(west > 0.4 ? R.pick([1, 3, 3, 3]) : R.pick([1, 0]), x, z, R.range(0.6, 1.25)); }
  const cot = level.cottage; for (const [x, z, s, i] of [[-0.55, 2.95, 0.8, 4], [1.45, 2.95, 0.0, 4], [-4.9, 3.0, 0.9, 4], [2.3, 2.95, 0.6, 4], [4.55, 2.95, 0.55, 2], [-2.7, 3.0, 0.5, 2]]) if (s) { const p = cot.world(x, 0, z); bush(i, p.x, p.z, s); }
  B.forEach((b) => level.scene.add(scatterTiled(b.g, mats[b.k], b.l, 70)));

  // Distant hedgerow trees follow the same patchwork as the terrain shader
  const farG = bushGeometry(300, { w: 7, h: 6, cards: 34, size: 3.4 }), fl = [];
  for (let i = 0; i < 26000 && fl.length < 2600; i++) {
    const a = R() * TAU, r = 200 + R() ** 1.5 * 620, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.max(Math.abs(x), Math.abs(z)) < 200) continue;
    const qx = (0.94 * x - 0.34 * z + 13 * Math.sin(z * 0.011)) / 74, qz = (0.34 * x + 0.94 * z + 11 * Math.sin(x * 0.013)) / 58, fx = qx - Math.floor(qx), fz = qz - Math.floor(qz);
    if (Math.min(Math.min(fx, 1 - fx) * 74, Math.min(fz, 1 - fz) * 58) > 2.2) continue; const h = level.height(x, z); if (h > 1.5 && h < 95) fl.push({ x, y: h - 0.6, z, s: R.range(0.5, 1.15), sy: R.range(0.8, 1.3), ry: R() * TAU });
  }
  level.scene.add(scatterTiled(farG, mats.oak, fl, 260, { cast: false, receive: false }));

  // Wildflowers in drifts
  const F = flowerGeometries(), fm = swayMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), 0.32, 'flower', true, 1.2);
  const fL = { daisy: [], buttercup: [], poppy: [], clover: [], foxglove: [], cornflower: [] }, names = Object.keys(fL), N = quality === 'low' ? 9000 : 26000;
  for (let i = 0; i < N; i++) {
    const inMeadow = i < N * 0.3, x = inMeadow ? PLACES.meadow.x + R.range(-19, 19) : R.range(-130, 110), z = inMeadow ? PLACES.meadow.z + R.range(-17, 17) : R.range(-120, 110), h = H(x, z);
    if (C(x, z, 1) < 0.4 || C(x, z, 2) > 0.12 || C(x, z, 3) > 0.02 || h < 1) continue; let best = -1, bk = '';
    names.forEach((n, j) => { const v = noise2(x * 0.075 + j * 37 + 50, z * 0.075 + j * 53 + 50) - (n === 'foxglove' ? 0.12 : 0); if (v > best) { best = v; bk = n; } });
    if (best < (inMeadow ? 0.45 : 0.66) || (bk === 'foxglove' && R() > 0.3)) continue; fL[bk].push({ x, y: h, z, s: R.range(0.7, 1.25), ry: R() * TAU, rx: R.range(-0.15, 0.15), rz: R.range(-0.15, 0.15) });
  }
  for (const n in fL) level.scene.add(scatterTiled(F[n], fm, fL[n], 45, { cast: false }));
  return { mats };
}
