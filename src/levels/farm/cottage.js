import * as THREE from 'three';
import { Kit, boxGeo } from '../../world/kit.js';
import { rng, fbm, lerp, smooth, TAU } from '../../core/util.js';
import { quiltTexture, wickerTexture, rugTexture, paintingTexture, calendarTexture, drumTexture, ginghamTexture, plateTexture, softDot } from '../../world/textures.js';
import { PLACES, YARD_Y } from './layout.js';
import { triPrism, barrel, addShafts } from './build.js';

// The cottage, inside and out. Local space: x runs along the house (hearth at -x, loft at +x), +z is the front, y = 0 is the ground.
export const HOUSE = {
  w: 11, d: 5.4, t: 0.35, eaves: 2.9, ridge: 5.1, ix: 5.15, iz: 2.35, floor: 0.06,
  door: [-0.1, 0.9, 2.06], windows: [[-3.9, -2.9], [3.0, 4.0]], sill: 1.04, head: 1.96,
  chair: { x: -3.05, z: -0.95, yaw: -0.52 }, rug: { x: -3.05, z: 1.0 }, hearth: { x: -4.75, z: 0 },
  shelf: { x0: -2.15, x1: 0.8, y: 1.5, d: 0.36 }, dresser: { x: 1.95, w: 1.8 }, table: { x: 2.15, z: 0.95, y: 0.79 }, beamY: 3.75, tieY: 2.75, loft: { x: 3.2, y: 2.45 },
};
const H = HOUSE;
/** Height of the underside of the roof above local z. */
export const roofAt = (z) => 4.9 - (2.6 * Math.abs(z)) / 3.2;

/** Wall panel with texture coordinates taken from its position, so neighbouring panels line up. */
function panel(k, mat, x0, x1, y0, y1, z0, z1, opts = {}) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, y = p.getY(i) + cy, z = p.getZ(i) + cz; Math.abs(n.getX(i)) > 0.5 ? uv.setXY(i, z * 0.5, y * 0.5) : Math.abs(n.getY(i)) > 0.5 ? uv.setXY(i, x * 0.5, z * 0.5) : uv.setXY(i, x * 0.5, y * 0.5); }
  k.add(mat, g, cx, cy, cz); if (opts.solid !== false) k.solid(x1 - x0, z1 - z0, cx, cz, y1, y0, 0, opts.tag);
}
/** Flat outline with holes, for the inner faces of walls. Texture coordinates are in metres. */
function sheet(outline, holes = []) {
  const s = new THREE.Shape(outline.map((p) => new THREE.Vector2(...p))); for (const [x0, y0, x1, y1] of holes) s.holes.push(new THREE.Path([[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map((p) => new THREE.Vector2(...p))));
  const g = new THREE.ShapeGeometry(s), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5); return g;
}
/** Stuffed cushion, plump in the middle and pinched at the corners. */
export function pillow(w, h, d, e = 6) { const g = new THREE.BoxGeometry(w, h, d, 14, 4, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = (p.getX(i) / w) * 2, z = (p.getZ(i) / d) * 2, k = Math.sqrt(Math.max(0, 1 - Math.abs(x) ** e)) * Math.sqrt(Math.max(0, 1 - Math.abs(z) ** e)), m = 0.93 + 0.07 * k; p.setXYZ(i, p.getX(i) * m, p.getY(i) * (0.18 + 0.82 * k), p.getZ(i) * m); } g.computeVertexNormals(); return g; }
const lathe = (pts, n = 20) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n);

export function buildCottage(level, M) {
  const P = PLACES.cottage, k = new Kit(level.physics, { ...P, y: YARD_Y, woodUv: 0.8 }), { w, d, t, ridge: R } = H, F = d / 2, X = w / 2, [d0, d1, dh] = H.door;
  shell(k, M, { F, X, d0, d1, dh }); thatch(k, M);
  const Fz = F;
  // Garden: bench with a cushion in the sun, water barrel, low wall for flowerpots, wool basket
  k.box(M.wood, 1.5, 0.07, 0.45, -1.35, 0.42, Fz + 0.42); for (const x of [-1.95, -0.75]) k.box(M.wood, 0.08, 0.42, 0.4, x, 0, Fz + 0.42, { solid: false });
  const cu = new THREE.SphereGeometry(0.36, 24, 14); cu.scale(1.15, 0.24, 0.62); k.add(M.cushion, cu, -1.35, 0.54, Fz + 0.42);
  barrel(k, M, 5.2, Fz + 1.25); panel(k, M.plaster, 1.8, 6.4, -0.3, 0.85, 6.89, 7.31); k.box(M.slate, 4.75, 0.06, 0.5, 4.1, 0.85, 7.1);
  k.add(M.wicker, lathe([[0.2, 0], [0.27, 0.2], [0.3, 0.22], [0.27, 0.24], [0.18, 0.04], [0, 0.03]]), 1.5, 0, Fz + 0.7);
  for (const [x, z, c, r] of [[1.42, 0.62, 'cushion', 0.12], [1.6, 0.75, 'wool', 0.11], [1.47, 0.82, 'cream', 0.1]]) k.add(M[c], new THREE.SphereGeometry(r, 16, 12), x, 0.17, Fz + z);

  room(level, k, M); k.finish(level.scene); soften(level, k); fire(level, k);
  const beams = (list) => addShafts(level, list.flatMap(([a, b, y0, y1, dz]) => { const n = 3, z = Fz + dz; return Array.from({ length: n }, (_, i) => [k.world(lerp(a, b, i / n), y0 + (i % 2) * 0.12, z), k.world(lerp(a, b, (i + 1) / n), y1, z)]); }), YARD_Y + H.floor, 4.6, 0.075); beams([[-3.86, -2.94, 1.1, 1.92, -0.15], [3.04, 3.96, 1.1, 1.92, -0.15]]); k.doorBeam = beams([[d0 + 0.06, d1 - 0.06, 0.12, dh - 0.08, 0.02]]); k.doorBeam.visible = false;
  washing(level, k, M); level.chimney = k.world(-4.95, R + 1.4, 0); return k;
}

function shell(k, M, { F, X, d0, d1, dh }) {
  const { t, ix, iz } = H, y0 = -0.4, top = H.eaves, [wa, wb] = H.windows, inner = F - t;
  // Front, with a doorway and two windows; back; gables
  for (const [a, b, lo, hi] of [[-X, wa[0], y0, top], [wa[1], d0, y0, top], [d1, wb[0], y0, top], [wb[1], X, y0, top], [d0, d1, dh, top], [wa[0], wa[1], y0, H.sill], [wa[0], wa[1], H.head, top], [wb[0], wb[1], y0, H.sill], [wb[0], wb[1], H.head, top]]) panel(k, M.plaster, a, b, lo, hi, inner, F);
  panel(k, M.plaster, -X, X, y0, top, -F, -inner);
  for (const s of [-1, 1]) {
    panel(k, M.plaster, s > 0 ? ix : -X, s > 0 ? X : -ix, y0, 2.5, -inner, inner); k.add(M.plaster, triPrism(F, 2.4, t), s * (X - t / 2), 2.5, 0);
    k.solid(t, F, s * (X - t / 2), F / 2, [4.9, 2.5], 2.4); k.solid(t, F, s * (X - t / 2), -F / 2, [2.5, 4.9], 2.4);
    k.box(M.plaster, 0.8, 1.35, 0.8, s * (X - 0.55), H.ridge - 0.45, 0); k.box(M.slate, 0.95, 0.12, 0.95, s * (X - 0.55), H.ridge + 0.9, 0); k.add(M.clay, new THREE.CylinderGeometry(0.13, 0.16, 0.36, 16), s * (X - 0.55), H.ridge + 1.18, 0);
  }
  // Tarred plinth
  const pl = (a, b, c, e) => k.add(M.slate, boxGeo(b - a, 0.75, e - c), (a + b) / 2, -0.025, (c + e) / 2); pl(-X - 0.02, d0 - 0.06, F - 0.05, F + 0.022); pl(d1 + 0.06, X + 0.02, F - 0.05, F + 0.022); pl(-X - 0.02, X + 0.02, -F - 0.022, -F + 0.05); pl(-X - 0.022, -X + 0.05, -F, F); pl(X - 0.05, X + 0.022, -F, F);
  // Doorway: step, frame, and a red half door
  const cx = (d0 + d1) / 2, dw = d1 - d0; k.box(M.slate, 1.4, 0.12, 0.72, cx, -0.04, F + 0.3); k.box(M.flag, dw, 0.1, t + 0.02, cx, -0.03, F - t / 2);
  for (const x of [d0 + 0.03, d1 - 0.03]) k.box(M.blue, 0.09, dh, t + 0.05, x, 0, F - t / 2 + 0.01, { solid: false }); k.box(M.blue, dw + 0.12, 0.1, t + 0.05, cx, dh - 0.05, F - t / 2 + 0.01, { solid: false });
  // The leaves hang on their own hinges. They start shut; housetoys.js opens them.
  k.leaves = [[1.025, 0.08, Math.PI - 0.12], [0.9, 1.12, Math.PI - 0.3]].map(([h, y, full]) => {
    const g = new THREE.Group(), l = new Kit(null, { woodUv: 0.8 }), o = { solid: false }; l.box(M.red, 0.94, h, 0.055, 0.48, 0, 0.03, o); for (const v of [0.12, h - 0.2]) l.box(M.red, 0.88, 0.1, 0.03, 0.48, v, 0.07, o); for (const v of [0.14, h - 0.18]) l.box(M.black, 0.42, 0.035, 0.012, 0.24, v + 0.01, 0.09, o);
    if (y > 0.5) l.add(M.metal, new THREE.TorusGeometry(0.075, 0.014, 8, 20, Math.PI * 1.5), 0.48, h * 0.55, 0.075, 0, 0, Math.PI * 0.75); else { l.add(M.brass, new THREE.SphereGeometry(0.03, 14, 10), 0.84, 0.86, 0.11); l.add(M.brass, new THREE.CylinderGeometry(0.012, 0.016, 0.06, 10), 0.84, 0.86, 0.085, Math.PI / 2); } l.finish(g); g.position.set(d0 - 0.02, y, inner - 0.05); g.userData.full = full; k.group.add(g); return g;
  }); k.doorCol = k.solid(dw + 0.1, 0.14, cx, inner - 0.02, dh, -0.2);
  // Windows: frame, glazing bars, clear old glass, slate sills
  for (const [a, b] of H.windows) {
    const x = (a + b) / 2, h = H.head - H.sill, y = H.sill, z = F - 0.07, ww = b - a; for (const s of [-1, 1]) k.box(M.blue, 0.07, h, 0.1, x + s * (ww / 2 - 0.035), y, z, { solid: false }); for (const yy of [y, H.head - 0.07]) k.box(M.blue, ww, 0.07, 0.1, x, yy, z, { solid: false });
    k.box(M.blue, 0.04, h, 0.05, x, y, z, { solid: false }); k.box(M.blue, ww, 0.04, 0.05, x, y + h / 2 - 0.02, z, { solid: false }); k.add(M.pane, new THREE.PlaneGeometry(ww - 0.1, h - 0.1), x, y + h / 2, z); k.solid(ww, 0.05, x, z, H.head, y, 0, 'nocam');
    k.box(M.slate, ww + 0.3, 0.08, 0.34, x, y - 0.1, F + 0.15); k.box(M.wood, ww + 0.1, 0.04, 0.3, x, y - 0.01, inner + 0.14, { solid: false });
  }
  // Inner faces sit a hair in front of the walls and take less sky light
  const roofZ = roofAt(iz), holes = [...H.windows.map(([a, b]) => [a, H.sill, b, H.head]), [d0, 0.001, d1, dh]];
  k.add(M.plasterIn, sheet([[-ix, 0], [ix, 0], [ix, roofZ], [-ix, roofZ]], holes.map(([a, b, c, e]) => [-c, b, -a, e])), 0, 0, iz - 0.006, 0, Math.PI, 0); k.add(M.plasterIn, sheet([[-ix, 0], [ix, 0], [ix, roofZ], [-ix, roofZ]]), 0, 0, -iz + 0.006);
  for (const s of [-1, 1]) k.add(M.plasterIn, sheet([[-iz, 0], [iz, 0], [iz, roofZ], [0, 4.9], [-iz, roofZ]]), s * (ix - 0.006), 0, 0, 0, -s * Math.PI / 2, 0);
}

/** One soft, rounded sheet of thatch over the ridge, and its dark underside. */
function thatch(k, M) {
  const { w, d, ridge: R } = H, nu = 72, prof = [], hd = d / 2 + 0.5, e = 2.3;
  for (let i = 0; i <= 16; i++) { const t = i / 16; prof.push([-hd * (1 - t), lerp(e + 0.38, R + 0.32, t) + Math.sin(t * Math.PI) * 0.12 - smooth(0.85, 1, t) * 0.08]); }
  const up = prof.concat(prof.slice(0, -1).reverse().map(([z, y]) => [-z, y])), full = [[-hd + 0.3, e - 0.02], [-hd + 0.02, e + 0.1], ...up, [hd - 0.02, e + 0.1], [hd - 0.3, e - 0.02]];
  const pos = [], uv = [], ix = [], np = full.length; let run = 0;
  for (let i = 0; i <= nu; i++) { run = 0; const x = lerp(-w / 2 - 0.35, w / 2 + 0.35, i / nu); for (let j = 0; j < np; j++) { if (j) run += Math.hypot(full[j][0] - full[j - 1][0], full[j][1] - full[j - 1][1]); const n = (fbm(x * 1.3 + 30, run * 1.3 + 30, 3) - 0.5) * 0.14 + (fbm(x * 6 + 9, run * 2 + 30, 2) - 0.5) * 0.035; pos.push(x, full[j][1] + n, full[j][0]); uv.push(x * 0.4, Math.min(run, 7.1 - run) * 0.4); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + np; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const s of [0, nu]) { const c = pos.length / 3; pos.push(s ? w / 2 + 0.35 : -w / 2 - 0.35, R - 0.3, 0); uv.push(0, 0); for (let j = 0; j < np - 1; j++) { const a = s * np + j; s ? ix.push(c, a, a + 1) : ix.push(c, a + 1, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); k.add(M.thatch, g);
  const under = Math.hypot(H.iz + 0.1, roofAt(H.iz + 0.1) - 4.88), ang = Math.atan2(4.88 - roofAt(H.iz + 0.1), H.iz + 0.1);
  for (const s of [-1, 1]) {
    // Two pieces, because the sheet bulges: ridge to half way, half way to the eaves
    const half = (e + R) / 2, sl = (z, [a, b], [c, f]) => k.solid(w + 0.7, hd / 2, 0, s * z, s > 0 ? [a, b] : [b, a], s > 0 ? [c, f] : [f, c]); sl(hd / 4, [R + 0.28, half + 0.46], [R - 0.2, half - 0.1]); sl(hd * 0.75, [half + 0.46, e + 0.39], [half - 0.1, e]);
    for (let i = 0; i < 15; i++) { const x = -5.2 + i * 0.75; k.beam(M.card, [x, R + 0.33, s * 0.12], [x + 0.37, R + 0.02, s * 0.62], 0.03); k.beam(M.card, [x + 0.37, R + 0.02, s * 0.62], [x + 0.75, R + 0.33, s * 0.12], 0.03); }
    const lin = new THREE.PlaneGeometry(H.ix * 2 + 0.2, under), u = lin.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 4.2, u.getY(i) * 1.2); k.add(M.thatchIn, lin, 0, (4.88 + roofAt(H.iz + 0.1)) / 2, s * (H.iz + 0.1) / 2, s > 0 ? Math.PI / 2 + ang : Math.PI / 2 - ang);
    // Rafters and battens
    for (let i = 0; i <= 10; i++) { const x = -5 + i; k.beam(M.woodIn, [x, roofAt(H.iz) - 0.05, s * H.iz], [x, 4.8, 0.02 * s], 0.09, 0.11); } for (const z of [0.7, 1.4, 2.05]) k.beam(M.woodIn, [-5.12, roofAt(z) - 0.03, s * z], [5.12, roofAt(z) - 0.03, s * z], 0.045);
  }
  k.beam(M.woodIn, [-5.1, 4.76, 0], [5.1, 4.76, 0], 0.12);
}

function room(level, k, M) {
  const { ix, iz, floor: fl } = H, soft = { tag: 'nocam' }, art = { solid: false };
  k.box(M.flag, ix * 2, 0.1, iz * 2, 0, fl - 0.1, 0);
  // Hearth: stone breast narrowing to the chimney, oak lintel, mantel shelf
  const hx = -ix + 0.4, B = -ix + 0.8; for (const s of [-1, 1]) k.box(M.stoneIn, 0.8, 1.1, 0.5, hx, 0, s * 0.92);
  const br = new THREE.Shape([[-1.17, 1.28], [1.17, 1.28], [1.17, 2.2], [0.52, 3.1], [0.52, 4.42], [-0.52, 4.42], [-0.52, 3.1], [-1.17, 2.2]].map((p) => new THREE.Vector2(...p))), bg = new THREE.ExtrudeGeometry(br, { depth: 0.8, bevelEnabled: false }), bu = bg.attributes.uv; for (let i = 0; i < bu.count; i++) bu.setXY(i, bu.getX(i) * 0.5, bu.getY(i) * 0.5); bg.rotateY(Math.PI / 2); k.add(M.stoneIn, bg, -ix, 0, 0); k.solid(0.8, 2.34, hx, 0, 2.6, 1.06); k.solid(0.8, 1.04, hx, 0, 4.6, 2.6);
  k.box(M.woodIn, 0.86, 0.22, 2.36, hx + 0.02, 1.07, 0, art); H.mantel = { x: B + 0.17, y: 1.56, z: 1.2 }; k.box(M.wood, 0.36, 0.05, 2.5, B + 0.17, 1.51, 0); for (const z of [-0.95, 0.95]) k.box(M.wood, 0.24, 0.14, 0.07, B + 0.12, 1.37, z, art);
  k.box(M.soot, 0.05, 1.1, 1.36, -ix + 0.03, 0, 0, art); for (const s of [-1, 1]) k.box(M.soot, 0.7, 1.08, 0.02, hx, 0, s * 0.665, art); k.box(M.flag, 1.3, 0.05, 1.9, -ix + 0.65, fl - 0.005, 0, art); k.solid(0.66, 1.3, hx - 0.05, 0, 0.62, 0, 0, 'nocam');
  k.box(M.brass, 0.02, 0.02, 1.36, B + 0.12, 0.2, 0, art); for (let i = 0; i < 12; i++) k.box(M.black, 0.012, 0.16, 0.012, B + 0.12, 0.05, -0.62 + i * 0.113, art);
  // Crane and kettle
  k.beam(M.black, [-4.95, 0.1, -0.55], [-4.95, 1.0, -0.55], 0.03); k.beam(M.black, [-4.95, 0.96, -0.55], [-4.78, 0.96, 0.05], 0.025); k.beam(M.black, [-4.78, 0.96, 0.02], [-4.78, 0.76, 0.02], 0.012); k.add(M.black, lathe([[0, 0], [0.12, 0.01], [0.145, 0.08], [0.12, 0.16], [0.05, 0.19], [0.018, 0.22], [0, 0.225]]), -4.78, 0.55, 0.02); k.beam(M.black, [-4.78, 0.64, 0.14], [-4.78, 0.74, 0.25], 0.026);
  // Basket of turf
  k.add(M.wicker, lathe([[0, 0.02], [0.2, 0], [0.26, 0.26], [0.28, 0.27], [0.25, 0.28], [0.19, 0.04]]), -4.62, fl, 1.55); k.cylinder(-4.62, 1.55, 0.26, 0.42, 0, 'nocam'); for (let i = 0; i < 6; i++) k.add(M.turf, boxGeo(0.3, 0.09, 0.1, 2), -4.62 + Math.cos(i * 2.1) * 0.09, fl + 0.24 + (i >> 1) * 0.045, 1.55 + Math.sin(i * 2.1) * 0.09, 0.3 * (i % 2), i * 1.3, 0.35);

  // Long shelf along the back wall, with a settle beneath it
  const S = H.shelf, sz = -iz + S.d / 2; k.box(M.wood, S.x1 - S.x0, 0.05, S.d, (S.x0 + S.x1) / 2, S.y - 0.05, sz); for (const x of [S.x0 + 0.25, -0.7, S.x1 - 0.25]) { k.box(M.wood, 0.05, 0.26, 0.05, x, S.y - 0.31, -iz + 0.03, art); k.beam(M.wood, [x, S.y - 0.28, -iz + 0.05], [x, S.y - 0.06, -iz + 0.28], 0.04); }
  k.box(M.wood, 1.7, 0.42, 0.46, -0.85, fl, -iz + 0.24); k.box(M.wood, 1.7, 0.5, 0.05, -0.85, fl + 0.42, -iz + 0.04, art); for (const x of [-1.72, 0.02]) k.box(M.wood, 0.05, 0.72, 0.46, x, fl, -iz + 0.24, art); k.add(M.seat, pillow(1.62, 0.09, 0.42), -0.85, fl + 0.465, -iz + 0.25); for (const [x, c] of [[-1.5, 'wool'], [-0.22, 'cream']]) k.add(M[c], pillow(0.36, 0.13, 0.36, 3), x, fl + 0.68, -iz + 0.19, 1.2);
  // Dresser: cupboard below, plate racks above
  const D = H.dresser, x0 = D.x - D.w / 2, x1 = D.x + D.w / 2; k.box(M.green, D.w, 0.86, 0.5, D.x, fl, -iz + 0.26, art); k.box(M.wood, D.w + 0.08, 0.045, 0.56, D.x, 0.915, -iz + 0.28, art); k.solid(D.w + 0.08, 0.56, D.x, -iz + 0.28, 0.96, 0);
  for (const s of [-1, 1]) { k.box(M.greenHi, D.w / 2 - 0.1, 0.62, 0.02, D.x + s * D.w / 4, fl + 0.08, -iz + 0.515, art); k.box(M.green, D.w / 2 - 0.26, 0.44, 0.02, D.x + s * D.w / 4, fl + 0.17, -iz + 0.522, art); k.add(M.brass, new THREE.SphereGeometry(0.018, 10, 8), D.x + s * 0.09, fl + 0.42, -iz + 0.545); k.box(M.green, 0.045, 1.16, 0.28, D.x + s * (D.w / 2 - 0.022), 0.96, -iz + 0.15, art); }
  k.box(M.greenHi, D.w, 1.16, 0.02, D.x, 0.96, -iz + 0.02, art); for (const y of [1.32, 1.7]) { k.box(M.wood, D.w - 0.06, 0.03, 0.26, D.x, y, -iz + 0.14, art); k.solid(D.w, 0.26, D.x, -iz + 0.14, y + 0.03, y); }
  k.box(M.green, D.w + 0.12, 0.09, 0.36, D.x, 2.06, -iz + 0.18, art); k.box(M.wood, D.w + 0.16, 0.03, 0.4, D.x, 2.15, -iz + 0.2, art); H.dresserTop = k.solid(D.w + 0.16, 0.4, D.x, -iz + 0.2, 2.18, 2.06);
  // Table, stools
  const T = H.table; k.box(M.wood, 1.35, 0.05, 0.85, T.x, T.y - 0.05, T.z); k.box(M.wood, 1.2, 0.09, 0.7, T.x, T.y - 0.14, T.z, art); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(M.wood, 0.07, T.y - 0.05, 0.07, T.x + a * 0.58, 0, T.z + b * 0.33, art); k.box(M.gingham, 0.8, 0.008, 0.86, T.x, T.y, T.z, { ...art, uv: 1.6 }); for (const s of [-1, 1]) k.box(M.gingham, 0.8, 0.17, 0.006, T.x, T.y - 0.165, T.z + s * 0.43, { ...art, uv: 1.6 });
  for (const [x, z] of [[1.28, 0.55], [2.75, 1.75], [2.1, 0.15]]) { k.add(M.wood, new THREE.CylinderGeometry(0.19, 0.17, 0.05, 22), x, 0.45, z); for (let i = 0; i < 3; i++) { const a = i * 2.09 + x; k.beam(M.wood, [x + Math.cos(a) * 0.1, 0.43, z + Math.sin(a) * 0.1], [x + Math.cos(a) * 0.18, fl, z + Math.sin(a) * 0.18], 0.035); } k.cylinder(x, z, 0.19, 0.475, 0, 'nocam'); }

  // Loft over the far end, ladder, box bed beneath
  const L = H.loft; k.box(M.woodIn, ix - L.x, 0.09, iz * 2, (ix + L.x) / 2, L.y - 0.09, 0); k.box(M.woodIn, 0.14, 0.2, iz * 2, L.x + 0.05, L.y - 0.26, 0, art); for (const z of [-1.6, -0.1, 1.5]) k.box(M.woodIn, ix - L.x, 0.13, 0.11, (ix + L.x) / 2, L.y - 0.22, z, art);
  for (const o of [0, 0.42]) k.beam(M.wood, [2.72, fl, 1.7 + o], [3.2, L.y + 0.45, 1.7 + o], 0.06); for (let i = 1; i < 9; i++) { const u = i / 9.8; k.beam(M.wood, [lerp(2.72, 3.2, u), lerp(fl, L.y + 0.45, u), 1.7], [lerp(2.72, 3.2, u), lerp(fl, L.y + 0.45, u), 2.12], 0.035); }
  k.box(M.wood, 1.1, 0.3, 2.0, 4.55, fl, -1.3, soft); const bed = new THREE.BoxGeometry(1.06, 0.2, 1.94, 8, 2, 12), bp = bed.attributes.position; for (let i = 0; i < bp.count; i++) { const x = bp.getX(i) / 0.53, z = bp.getZ(i) / 0.97; if (bp.getY(i) > 0) bp.setY(i, 0.1 + (1 - x ** 4) * (1 - z ** 6) * 0.05 + (fbm(x * 2 + 9, z * 3 + 9, 2) - 0.5) * 0.03); } bed.computeVertexNormals(); k.add(M.quilt, bed, 4.55, fl + 0.4, -1.3); k.solid(1.06, 1.94, 4.55, -1.3, fl + 0.53, fl, 0, 'nocam'); k.box(M.wood, 1.12, 0.95, 0.06, 4.55, fl, -2.3, soft);
  const pw = new THREE.SphereGeometry(0.3, 20, 12); pw.scale(1.3, 0.32, 0.72); k.add(M.cream, pw, 4.55, fl + 0.6, -2.02);
  k.box(M.wood, 0.75, 0.34, 0.45, 4.6, L.y, -1.4, soft); k.box(M.black, 0.76, 0.02, 0.04, 4.6, L.y + 0.2, -1.17, art); for (let i = 0; i < 5; i++) k.add(M.card, new THREE.SphereGeometry(0.16, 14, 10).scale(1.2, 0.9, 1), 4.7 - (i % 3) * 0.3, L.y + 0.12 + (i > 2 ? 0.2 : 0), 1.7 - (i % 2) * 0.3);
  // Tie beams, king posts and the high beam. The top one is the best seat in the house.
  for (const x of [-2.3, 0.5]) { k.box(M.woodIn, 0.2, 0.2, iz * 2 + 0.1, x, H.tieY - 0.2, 0); k.box(M.woodIn, 0.13, H.beamY - 0.2 - H.tieY, 0.13, x, H.tieY, 0, { tag: 'nocam' }); }
  k.box(M.woodIn, 9.4, 0.2, 0.24, 0.35, H.beamY - 0.2, 0, art); H.topBeam = k.solid(9.4, 0.26, 0.35, 0, H.beamY, H.beamY - 0.2); for (const x of [-2.3, 0.5, 3.2]) k.box(M.woodIn, 0.09, 4.76 - H.beamY, 0.09, x, H.beamY, 0, art);

  // On the walls: painting, calendar, drum, St Brigid's cross, onions, curtains
  k.box(M.card, 0.17, 0.25, 0.008, -3.78, 1.58, -iz + 0.006, art); k.box(M.cream, 0.128, 0.17, 0.02, -3.78, 1.6, -iz + 0.02, art); k.add(M.calendar, new THREE.PlaneGeometry(0.128, 0.17), -3.78, 1.685, -iz + 0.0312);
  for (const [w, h, y, x] of [[0.8, 0.06, 1.58, 0], [0.8, 0.06, 2.04, 0], [0.06, 0.4, 1.64, -0.37], [0.06, 0.4, 1.64, 0.37]]) k.box(M.brass, w, h, 0.04, -3.05 + x, y, -iz + 0.02, art); k.add(M.painting, new THREE.PlaneGeometry(0.7, 0.42), -3.05, 1.84, -iz + 0.026);
  const bz = -0.75, by = 2.12; k.add(M.wood, new THREE.CylinderGeometry(0.26, 0.26, 0.09, 36, 1, true), bz, by + 0.16, -iz + 0.06, Math.PI / 2); k.add(M.drum, new THREE.CircleGeometry(0.255, 36), bz, by + 0.16, -iz + 0.108); k.add(M.brass, new THREE.TorusGeometry(0.262, 0.008, 6, 36), bz, by + 0.16, -iz + 0.1);
  for (let a = 0; a < 4; a++) { const c = Math.cos(a * Math.PI / 2), s = Math.sin(a * Math.PI / 2); for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 0.017, l = 0.17; k.beam(M.hayIn, [0.4 + s * o + c * 0.02, 2.36 + c * o + s * 0.02, iz - 0.03], [0.4 + s * o + c * l, 2.36 + c * o + s * l, iz - 0.03], 0.013); } k.add(M.hayIn, boxGeo(0.03, 0.08, 0.03), 0.4 + c * 0.15, 2.36 + s * 0.15, iz - 0.035, 0, 0, a * Math.PI / 2); } k.add(M.hayIn, boxGeo(0.09, 0.09, 0.03), 0.4, 2.36, iz - 0.035, 0, 0, 0.785);
  for (let i = 0; i < 9; i++) k.add(M.onion, new THREE.SphereGeometry(0.045, 12, 9), 1.02 + Math.sin(i * 2.4) * 0.045, 1.95 - i * 0.055, iz - 0.07 - (i % 2) * 0.03); k.beam(M.hayIn, [1.02, 2.12, iz - 0.05], [1.02, 1.5, iz - 0.05], 0.018);
  for (const [a, b] of H.windows) { k.beam(M.brass, [a - 0.14, 2.03, iz - 0.07], [b + 0.14, 2.03, iz - 0.07], 0.018); for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(0.34, 1.06, 18, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), pinch = 1 - 0.28 * Math.exp(-(((y + 0.12) / 0.2) ** 2)); p.setXYZ(i, p.getX(i) * pinch, y, Math.sin(p.getX(i) * 70) * 0.022); } g.computeVertexNormals(); k.add(M.curtain, g, s < 0 ? a - 0.02 : b + 0.02, 1.5, iz - 0.075, 0, Math.PI); } }
  // Lamp on the table
  k.add(M.brass, lathe([[0, 0], [0.085, 0.005], [0.06, 0.03], [0.022, 0.05], [0.022, 0.1], [0.075, 0.13], [0.08, 0.17], [0.03, 0.2], [0.028, 0.215], [0, 0.215]]), T.x + 0.45, T.y + 0.01, T.z - 0.22); k.add(M.pane, new THREE.CylinderGeometry(0.03, 0.05, 0.2, 16, 1, true), T.x + 0.45, T.y + 0.32, T.z - 0.22);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.2, 1.1) })); glow.scale.y = 1.9; glow.position.copy(k.world(T.x + 0.45, T.y + 0.27, T.z - 0.22)); level.scene.add(glow); halo(level, glow.position, 0.75); level.lampAt = { ...level.lampAt, cottage: k.world(T.x + 0.45, T.y + 0.42, T.z - 0.22) };
  // Spinning wheel in the window
  { const x = 3.95, z = 1.55; k.add(M.wood, new THREE.TorusGeometry(0.3, 0.024, 8, 36), x, 0.66, z, 0, 0.3); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = Math.cos(a) * 0.29; k.beam(M.wood, [x, 0.66, z], [x + c * Math.cos(0.3), 0.66 + Math.sin(a) * 0.29, z - c * Math.sin(0.3)], 0.016); } for (const s of [-1, 1]) k.beam(M.wood, [x + s * 0.02, 0.68, z + s * 0.07], [x + s * 0.1, fl, z + s * 0.17], 0.035); k.beam(M.wood, [x - 0.1, 0.34, z], [x + 0.62, 0.42, z - 0.18], 0.07); k.beam(M.wood, [x + 0.5, 0.4, z - 0.15], [x + 0.52, 0.86, z - 0.16], 0.04); k.beam(M.wood, [x + 0.55, 0.4, z - 0.16], [x + 0.62, fl, z - 0.28], 0.035); k.add(M.cream, new THREE.SphereGeometry(0.09, 14, 12).scale(0.8, 1.7, 0.8), x + 0.52, 0.95, z - 0.16); k.solid(0.9, 0.3, x + 0.2, z, 0.8, 0, 0.3, 'nocam'); }
  // Wool basket by the chair
  k.add(M.wicker, lathe([[0, 0.02], [0.16, 0], [0.21, 0.17], [0.23, 0.18], [0.2, 0.19], [0.15, 0.03]]), -2.2, fl, -1.5); for (const [a, c, r] of [[0, 'wool', 0.09], [2.1, 'cream', 0.08], [4.2, 'cushion', 0.085]]) k.add(M[c], new THREE.SphereGeometry(r, 14, 10), -2.2 + Math.cos(a) * 0.085, fl + 0.16, -1.5 + Math.sin(a) * 0.085);
  k.add(M.rug, new THREE.CircleGeometry(1.02, 48), H.rug.x, fl + 0.012, H.rug.z, -Math.PI / 2);
}

/** Soft contact shadows under furniture. The room has no direct light to make them. */
function soften(level, k) {
  const list = [[H.table.x, H.table.z, 1.9, 1.35], [H.dresser.x, -2.0, 2.5, 1.2], [-0.85, -2.0, 2.4, 1.1], [4.5, -1.25, 1.9, 2.7], [H.chair.x, H.chair.z, 1.35, 1.35], [-4.62, 1.55, 0.95, 0.95], [-2.2, -1.5, 0.75, 0.75], [1.28, 0.55, 0.65, 0.65], [2.75, 1.75, 0.65, 0.65], [2.1, 0.15, 0.65, 0.65], [4.15, 1.5, 1.4, 0.8]];
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), list.length), o = new THREE.Object3D();
  list.forEach(([x, z, sx, sz], i) => { o.position.set(x, H.floor + 0.016 + i * 0.0004, z); o.scale.set(sx, 1, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.renderOrder = 1; k.group.add(m);
}

/** Soft light around a flame. */
let haloMap;
export function halo(level, pos, size) { haloMap ||= new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [0.12, 0.5], [0.35, 0.16], [0.7, 0.035], [1, 0]].forEach(([k, a]) => r.addColorStop(k, `rgba(255,255,255,${a})`)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c; })()); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, color: new THREE.Color(1.5, 0.75, 0.24), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6, fog: false })); s.position.copy(pos); s.scale.setScalar(size); s.renderOrder = 5; level.scene.add(s); return s; }

/** Turf fire: glowing sods, flames drawn in a shader, and a light that flickers. */
function fire(level, k) {
  const g = new THREE.Group(), R = rng(31), base = new THREE.Group(); g.position.copy(k.world(H.hearth.x, H.floor + 0.05, 0)); g.rotation.y = k.yaw; level.scene.add(g); g.add(base);
  const ember = new THREE.MeshStandardMaterial({ color: 0x1c0f0a, roughness: 1, emissive: 0xff4a0e, emissiveIntensity: 1 }); ember.onBeforeCompile = (s) => { s.uniforms.uTime = level.shared.uTime; s.uniforms.uNoise = level.shared.uNoise; s.vertexShader = 'varying vec3 vE;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vE = (modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = 'varying vec3 vE; uniform sampler2D uNoise; uniform float uTime;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'float en = texture2D(uNoise, vE.xz*2.1+vE.y*1.7).g*.6 + texture2D(uNoise, vE.zy*5.+uTime*.015).r*.4; totalEmissiveRadiance *= smoothstep(.44,.72,en)*(5.+2.*sin(uTime*1.7+vE.x*30.));'); };
  for (let i = 0; i < 13; i++) { const m = new THREE.Mesh(boxGeo(0.34, 0.085, 0.1, 2), ember), a = R() * TAU, up = i > 7; m.position.set(Math.cos(a) * (up ? 0.05 : 0.12), up ? 0.2 : 0.05 + (i % 3) * 0.05, Math.sin(a) * (up ? 0.12 : 0.26)); m.rotation.set(R.range(-0.2, 0.2), a, up ? R.range(0.7, 1.1) : R.range(-0.25, 0.25)); base.add(m); }
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: level.shared.uTime, uNoise: level.shared.uNoise, uSeed: { value: 0 } },
    vertexShader: 'varying vec2 vU; varying float vS; void main(){ vU = uv; vS = modelMatrix[3].x*3.1+float(gl_VertexID/4)*.37; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; varying float vS; uniform float uTime; uniform sampler2D uNoise; void main(){ vec2 q = vU; float n = texture2D(uNoise, vec2(q.x*.35+vS, q.y*.28-uTime*.55)).r*.62 + texture2D(uNoise, vec2(q.x*.8+vS*2., q.y*.6-uTime*1.05)).g*.38; q.x += (n-.5)*.42*q.y; float w = .40*pow(max(1.-q.y,0.),.62)+.02, body = smoothstep(w, w*.15, abs(q.x-.5)), a = body*smoothstep(.0,.1,vU.y)*smoothstep(.26,.62,n+.42-vU.y*.62); vec3 c = mix(vec3(3.6,.75,.09), vec3(5.,2.6,.75), smoothstep(.35,.95,a*(1.15-vU.y))); gl_FragColor = vec4(c*a*.9, a); }` });
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5 - i * 0.05, 0.62 - (i % 2) * 0.14).translate(0, 0.27, 0), mat); m.position.set(0.02 + (i % 2) * 0.05, 0.08, (i - 1.5) * 0.15); m.rotation.y = Math.PI / 2 + (i - 1.5) * 0.28; m.renderOrder = 4; g.add(m); }
  const light = new THREE.PointLight(0xff8a3c, 6.5, 9.5, 1.35); light.position.copy(k.world(-4.12, 0.66, 0.05)); level.scene.add(light); level.fire = { light, pos: g.position.clone() };
}

function washing(level, k, M) {
  const a = k.world(7.2, 0, 1.5), b = k.world(11.6, 0, 3.2), line = new Kit(level.physics, {});
  for (const p of [a, b]) { p.y = level.heightAt(p.x, p.z); line.beam(M.wood, [p.x, p.y - 0.2, p.z], [p.x, p.y + 2.3, p.z], 0.09); level.physics.addCylinder({ x: p.x, z: p.z, r: 0.07, top: p.y + 2.3, bottom: p.y }); }
  line.beam(M.card, [a.x, a.y + 2.2, a.z], [b.x, b.y + 2.2, b.z], 0.012); line.finish(level.scene);
  const cloth = (c, t, ww, hh) => {
    const gg = new THREE.PlaneGeometry(ww, hh, 14, 12); gg.translate(0, -hh / 2, 0); const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ww, uv.getY(i) * hh);
    const mm = new THREE.MeshStandardMaterial({ ...M.weaveMaps, color: c, side: THREE.DoubleSide, roughness: 1 });
    mm.onBeforeCompile = (s) => { s.uniforms.uTime = level.shared.uTime; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; float dn = -position.y; transformed.z += dn*(.18 + .16*sin(uTime*2.2+${t.toFixed(1)}*9.+position.x*2.) + .05*sin(uTime*5.+position.y*7.)); transformed.y += dn*dn*.06;`); };
    const o = new THREE.Mesh(gg, mm); o.position.lerpVectors(a, b, t); o.position.y += 2.2; o.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x); o.castShadow = o.receiveShadow = true; level.scene.add(o);
  };
  cloth(0xffffff, 0.2, 1.3, 1.35); cloth(0x7fb4e0, 0.47, 0.8, 0.95); cloth(0xffdf8c, 0.64, 0.5, 0.65); cloth(0xffffff, 0.84, 1.1, 1.2);
}

/** Paint, cloth and pottery used only in the house. */
export function houseMaterials(M, S, env, std, inside, detail) {
  const img = (map, o = {}) => inside(std({ map, ...o }), 0.4), paint = (color, k) => detail(inside(std({ color, roughness: 0.5 }), k), { scale: 2.2, amount: 0.34, relief: 0.7 });
  const cloth = (color, tex, k = 0.45) => { const m = inside(std({ color, roughness: 1 }), k); return detail(m, { tex, scale: 1.4, relief: 1.6, amount: 0.12 }); };
  const vc = (tex) => { const m = cloth(0xffffff, tex, 0.4); m.vertexColors = true; return m; };
  Object.assign(M, {
    plasterIn: inside(std({ ...S.plaster, color: 0xfff1d8 }), 0.42), thatchIn: inside(std({ ...S.thatch, color: 0x8d7a60, roughness: 1, side: THREE.DoubleSide }), 0.22), flag: inside(std({ ...S.flag, color: 0xfff0dc }), 0.36), weaveMaps: S.weave,
    soot: std({ color: 0x0b0908, roughness: 1, envMap: env, envMapIntensity: 0.05 }), turf: detail(inside(std({ color: 0x3a2416, roughness: 1 })), { scale: 5, amount: 0.6, relief: 5 }), brass: detail(inside(std({ color: 0xc79a45, roughness: 0.34, metalness: 0.9 }), 0.8), { scale: 3, amount: 0.25, relief: 0.2 }),
    green: paint(0x4f7a68, 0.4), greenHi: paint(0x6d9a86, 0.4), quilt: img(quiltTexture(), { roughness: 1, normalMap: S.weave.normalMap }), rug: img(rugTexture(), { roughness: 1, alphaTest: 0.5 }), painting: img(paintingTexture(), { roughness: 0.5 }), calendar: img(calendarTexture(), { roughness: 1 }), drum: img(drumTexture(), { roughness: 0.6 }), gingham: img(ginghamTexture('#a8323a'), { roughness: 1, side: THREE.DoubleSide }), curtain: inside(std({ map: ginghamTexture('#4a7fae'), roughness: 1, side: THREE.DoubleSide }), 0.7),
    wicker: (() => { const t = wickerTexture(); return inside(std({ map: t, bumpMap: t, bumpScale: 1.6, roughness: 0.85, side: THREE.DoubleSide }), 0.5); })(), seat: cloth(0x9c3a34, S.weave.map), sack: cloth(0xbfa06c, S.weave.map),
    cream: cloth(0xf3e7cc, S.knit.map), wool: cloth(0x5f86a8, S.knit.map), onion: inside(std({ color: 0xb8763a, roughness: 0.45 }), 0.5), china: inside(std({ color: 0xf4f1e8, roughness: 0.18 }), 0.7), plate: img(plateTexture(), { roughness: 0.16 }),
    key: inside(std({ color: 0xffc24a, roughness: 0.24, metalness: 1, emissive: 0x6a3c00, emissiveIntensity: 0.5 }), 1.4), knitPiece: cloth(0x5f86a8, S.knit.map), sleeve: cloth(0x4f7350, S.knit.map, 0.4), dress: vc(S.weave.map), shawl: vc(S.knit.map),
    pane: new THREE.MeshStandardMaterial({ color: 0xdfeee8, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.9 }),
  });
  M.pane.userData.noCast = true; M.knitPiece.side = THREE.DoubleSide; M.gingham.map.repeat?.set(1, 1); M.cloth = cloth; return M;
}
