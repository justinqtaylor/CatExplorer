import * as THREE from 'three';
import { Kit, boxGeo } from '../../world/kit.js';
import { rng, fbm, lerp, clamp, TAU } from '../../core/util.js';
import { PLACES } from './layout.js';
import { triPrism, barrel, addShafts } from './build.js';
import { halo } from './cottage.js';

// The round tower. Local space is centred on the tower; y = 0.5 is the ground. Angles run from +x toward +z.
export const TOWER = { r: 2.75, r0: 3.6, r1: 2.65, h: 23, g: 0.5, floor: 5.45, steps: 17, rise: 0.291, a0: -0.75, da: 0.335, door: { a: -Math.PI / 2, half: 0.17, h: 2.15 }, chest: { a: -0.82, r: 1.95 } };
const T = TOWER, polar = (a, r) => [Math.cos(a) * r, Math.sin(a) * r], outer = (y) => lerp(T.r0, T.r1, clamp(y / T.h));
const SLITS = [{ a: 2.33, half: 0.075, y0: 8.1, y1: 9.5 }, { a: 1.1, half: 0.05, y0: 3.4, y1: 4.5 }, { a: 3.6, half: 0.05, y0: 2.2, y1: 3.3 }];

/** How far out the stones around the door stand */
const FRONT = T.r0 + 0.1;
/** Curved wall between two radii with rectangular holes cut right through. */
function ringWall(k, outMat, inMat, inTop) {
  const holes = [{ a: T.door.a, half: T.door.half, y0: T.g - 0.02, y1: T.g + T.door.h }, ...SLITS], N = 64, norm = (a) => ((a % TAU) + TAU) % TAU;
  const as = new Set(), ys = new Set([-2, T.g - 0.02, inTop, T.h]); for (let i = 0; i < N; i++) as.add(+((i / N) * TAU).toFixed(5)); for (let y = 0; y < T.h; y += 2) ys.add(y); for (const h of holes) { as.add(+norm(h.a - h.half).toFixed(5)); as.add(+norm(h.a + h.half).toFixed(5)); ys.add(h.y0); ys.add(h.y1); }
  const A = [...as].sort((p, q) => p - q), Y = [...ys].sort((p, q) => p - q), out = { p: [], n: [], u: [] }, inn = { p: [], n: [], u: [] };
  const quad = (o, pts, uvs, nor) => { for (const i of [0, 1, 2, 0, 2, 3]) { o.p.push(...pts[i]); o.u.push(...uvs[i]); o.n.push(...nor[i]); } };
  for (let i = 0; i < A.length; i++) for (let j = 0; j < Y.length - 1; j++) {
    const a = A[i], b = i + 1 < A.length ? A[i + 1] : A[0] + TAU, y0 = Y[j], y1 = Y[j + 1], ma = norm((a + b) / 2), my = (y0 + y1) / 2; if (holes.some((h) => { const d = Math.abs(norm(ma - h.a + Math.PI) - Math.PI); return d < h.half && my > h.y0 && my < h.y1; })) continue;
    const P = (q, r, y) => [Math.cos(q) * r, y, Math.sin(q) * r], on = (q) => [Math.cos(q), 0.04, Math.sin(q)], In = (q) => [-Math.cos(q), 0, -Math.sin(q)];
    quad(out, [P(b, outer(y0), y0), P(a, outer(y0), y0), P(a, outer(y1), y1), P(b, outer(y1), y1)], [[b * 1.6, y0 * 0.5], [a * 1.6, y0 * 0.5], [a * 1.6, y1 * 0.5], [b * 1.6, y1 * 0.5]], [on(b), on(a), on(a), on(b)]);
    if (y0 >= T.g - 0.03 && y1 <= inTop + 0.01) quad(inn, [P(a, T.r, y0), P(b, T.r, y0), P(b, T.r, y1), P(a, T.r, y1)], [[a * 1.35, y0 * 0.5], [b * 1.35, y0 * 0.5], [b * 1.35, y1 * 0.5], [a * 1.35, y1 * 0.5]], [In(a), In(b), In(b), In(a)]);
  }
  for (const h of holes) { const P = (q, r, y) => [Math.cos(q) * r, y, Math.sin(q) * r], a = h.a - h.half, b = h.a + h.half, ro = (y) => outer(y) + 0.005, side = (q, s) => { const n = [-Math.sin(q) * s, 0, Math.cos(q) * s], pts = [P(q, T.r, h.y0), P(q, ro(h.y0), h.y0), P(q, ro(h.y1), h.y1), P(q, T.r, h.y1)], uv = [[0, h.y0 / 2], [0.42, h.y0 / 2], [0.42, h.y1 / 2], [0, h.y1 / 2]]; if (s < 0) { pts.reverse(); uv.reverse(); } quad(out, pts, uv, [n, n, n, n]); }; side(a, 1); side(b, -1);
    for (const [y, s] of [[h.y0, 1], [h.y1, -1]]) { const n = [0, s, 0], pts = [P(a, T.r, y), P(b, T.r, y), P(b, ro(y), y), P(a, ro(y), y)], uv = [[0, 0], [0.4, 0], [0.4, 0.4], [0, 0.4]]; if (s < 0) { pts.reverse(); uv.reverse(); } quad(out, pts, uv, [n, n, n, n]); } }
  for (const [o, m] of [[out, outMat], [inn, inMat]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); k.add(m, g); }
}

export function buildTower(level, M) {
  const { x, z } = PLACES.tower, y = level.heightAt(x, z), k = new Kit(level.physics, { x, y: y - T.g, z }), st = (g, su, sv) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * su, u.getY(i) * sv); return g; }, top = 10.4;
  ringWall(k, M.stone, M.stoneIn, top); k.add(M.stone, st(new THREE.ConeGeometry(T.r1 + 0.2, 4.6, 48, 6), 8, 2.4), 0, T.h + 2.25, 0);
  // Belfry windows and a course of stone under the cap
  for (let i = 0; i < 4; i++) { const a = 0.4 + (i * Math.PI) / 2, [px, pz] = polar(a, outer(20.4) - 0.06); k.add(M.black, new THREE.BoxGeometry(0.42, 1.3, 0.2), px, 20.6, pz, 0, Math.PI / 2 - a); } { const [px, pz] = polar(-0.4, outer(14) - 0.06); k.add(M.black, new THREE.BoxGeometry(0.34, 0.95, 0.2), px, 14, pz, 0, Math.PI / 2 + 0.4); } k.add(M.stone, st(new THREE.CylinderGeometry(T.r1 + 0.1, T.r1 + 0.1, 0.22, 48), 9, 0.1), 0, T.h, 0);
  // Collision: a ring of blocks, open at the door
  const D = T.door, N = 24, th = 0.95; for (let i = 0; i < N; i++) { const a = D.a + (i / N) * TAU, [px, pz] = polar(a, T.r + th / 2 - 0.02), gap = i === 0; k.solid(2 * (T.r + th) * Math.tan(Math.PI / N) + 0.04, th, px, pz, T.h, gap ? T.g + D.h : -2, Math.PI / 2 - a); if (gap) for (const s of [-1, 1]) { const [qx, qz] = polar(a + s * (D.half + 0.105), T.r + th / 2 - 0.02); k.solid(0.28, th, qx, qz, T.g + D.h, -2, Math.PI / 2 - a); } }
  k.cylinder(0, 0, T.r1 + 0.1, T.h + 2, top);

  // Doorway: cut stone surround and step. The stones reach back into the round wall, so that nothing can be seen between them and it
  const cut = (w, h, d, r, off, yy) => { const [px, pz] = polar(D.a, r); k.box(M.rock, w, h, d, px + off, yy, pz, { solid: false }); }; for (const s of [-1, 1]) cut(0.24, D.h + 0.1, 0.36, FRONT - 0.18, s * (Math.sin(D.half) * T.r0 + 0.1), T.g - 0.1); cut(1.75, 0.3, 0.42, FRONT - 0.19, 0, T.g + D.h - 0.02); { const [px, pz] = polar(D.a, T.r0 + 0.3); k.box(M.wetRock, 1.5, 0.12, 0.9, px, T.g - 0.05, pz); } { const [px, pz] = polar(D.a, T.r + 0.4); k.box(M.flag, 1.1, 0.08, 1.0, px, T.g - 0.04, pz, { solid: false }); }
  const floorG = new THREE.CircleGeometry(T.r + 0.02, 48), fu = floorG.attributes.uv; for (let i = 0; i < fu.count; i++) fu.setXY(i, fu.getX(i) * 2.75, fu.getY(i) * 2.75); k.add(M.flag, floorG, 0, T.g + 0.03, 0, -Math.PI / 2); k.cylinder(0, 0, T.r, T.g + 0.03, T.g - 0.5);
  // Winding stair: oak treads let into the wall, low enough to trot up
  const mid = 2.24; for (let i = 0; i < T.steps; i++) { const a = T.a0 + i * T.da, h = T.g + (i + 1) * T.rise, [px, pz] = polar(a, mid); k.box(M.woodIn, 1.02, 0.1, 0.74, px, h - 0.1, pz, { ry: -a, solid: false }); k.solid(1.02, 0.8, px, pz, h, h - 0.1, -a, 'nocam'); const [bx, bz] = polar(a, 1.86), [cx, cz] = polar(a, T.r); k.beam(M.woodIn, [cx, h - 0.5, cz], [bx, h - 0.1, bz], 0.08); }
  k.beam(M.woodIn, [0, T.g, 0], [0, top, 0], 0.26); k.cylinder(0, 0, 0.17, top, T.g, 'nocam');
  // Upper floor, with a gap where the stair comes through
  const ga = T.a0 + (T.steps - 6.6) * T.da, gb = T.a0 + (T.steps - 0.45) * T.da, F = T.floor, shape = new THREE.Shape(), pts = []; for (let i = 0; i <= 64; i++) pts.push(new THREE.Vector2(...polar(gb + ((TAU - (gb - ga)) * i) / 64, T.r))); for (let i = 0; i <= 24; i++) pts.push(new THREE.Vector2(...polar(ga + ((gb - ga) * i) / 24, 1.66))); shape.setFromPoints(pts);
  const fg = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }), uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5); k.add(M.woodIn, fg, 0, F, 0, Math.PI / 2);
  k.cylinder(0, 0, 1.66, F, F - 0.12); const arc = TAU - (gb - ga), ns = Math.round(arc / 0.3); for (let i = 0; i < ns; i++) { const a = gb + (arc * (i + 0.5)) / ns, [px, pz] = polar(a, 2.2); k.solid(1.16, (arc / ns) * T.r + 0.03, px, pz, F, F - 0.12, -a); }
  for (const a of [ga, gb]) { const [p1, q1] = polar(a, 1.68), [p2, q2] = polar(a, T.r - 0.05); if (a === ga) { k.beam(M.woodIn, [p1, F + 0.5, q1], [p2, F + 0.5, q2], 0.06); for (const [p, q] of [[p1, q1], [(p1 + p2) / 2, (q1 + q2) / 2], [p2, q2]]) k.beam(M.woodIn, [p, F, q], [p, F + 0.52, q], 0.06); } } for (let i = 1; i < 10; i++) { const a = ga + ((gb - ga) * i) / 10, [p, q] = polar(a, 1.63), [p0, q0] = polar(a - (gb - ga) / 10, 1.63); k.beam(M.woodIn, [p0, F + 0.5, q0], [p, F + 0.5, q], 0.05); k.beam(M.woodIn, [p, F, q], [p, F + 0.5, q], 0.045); }
  // Ceiling of the top room
  k.add(M.woodIn, st(new THREE.CircleGeometry(T.r, 40), 3, 3), 0, top - 0.03, 0, Math.PI / 2); for (const o of [-1.4, 0, 1.4]) k.beam(M.woodIn, [o, top - 0.14, -Math.sqrt(T.r ** 2 - o * o)], [o, top - 0.14, Math.sqrt(T.r ** 2 - o * o)], 0.18);

  // What the monks left behind: casks, crates, sacks, and a lectern with an illuminated book
  const R = rng(17), put = (a, r) => polar(a, r); { const [bx, bz] = put(2.5, 1.0); barrel(k, M, bx, bz, T.g, 0.9, 0.34); } { const [bx, bz] = put(3.25, 0.95); barrel(k, M, bx, bz, T.g, 0.75, 0.29); } { const [bx, bz] = put(1.45, 0.9); k.box(M.woodIn, 0.6, 0.5, 0.5, bx, T.g, bz, { ry: 0.4, tag: 'nocam' }); k.box(M.woodIn, 0.42, 0.36, 0.4, bx + 0.05, T.g + 0.5, bz, { ry: 0.9, tag: 'nocam' }); }
  for (const [a, r, s] of [[5.75, 1.0, 1], [0.02, 1.0, 0.8]]) { const [bx, bz] = put(a, r); const sk = new THREE.LatheGeometry(new THREE.SplineCurve([[0.001, 0], [0.2, 0.01], [0.27, 0.12], [0.255, 0.27], [0.15, 0.4], [0.055, 0.445], [0.05, 0.465], [0.1, 0.53], [0.085, 0.545], [0.001, 0.5]].map((p) => new THREE.Vector2(p[0] * s, p[1] * s))).getPoints(40), 40), sp = sk.attributes.position; for (let i = 0; i < sp.count; i++) { const an = Math.atan2(sp.getX(i), sp.getZ(i)), yy = sp.getY(i) / s, fold = 1 + Math.sin(an * 9 + a) * 0.07 * clamp((yy - 0.2) * 4) + (fbm(Math.cos(an) * 1.6 + 9 + a, Math.sin(an) * 1.6 + yy * 4 + 9, 2) - 0.5) * 0.3 * clamp(yy * 9); sp.setX(i, sp.getX(i) * fold); sp.setZ(i, sp.getZ(i) * fold * 0.88); } sk.computeVertexNormals(); k.add(M.sack, sk, bx, T.g + 0.03, bz, 0, a); k.add(M.hayIn, new THREE.TorusGeometry(0.058 * s, 0.011, 6, 18), bx, T.g + 0.03 + 0.455 * s, bz, Math.PI / 2); k.cylinder(bx, bz, 0.24 * s, T.g + 0.5 * s, T.g, 'nocam'); }
  { const [bx, bz] = put(0.75, 2.05); k.box(M.woodIn, 0.12, 0.85, 0.12, bx, F, bz, { tag: 'nocam' }); k.box(M.woodIn, 0.5, 0.05, 0.4, bx, F, bz, { solid: false }); const face = Math.atan2(-bx, -bz); k.add(M.woodIn, boxGeo(0.66, 0.04, 0.5), bx, F + 0.95, bz, 0.5, face, 0); for (const s of [-1, 1]) k.add(M.page, new THREE.PlaneGeometry(0.29, 0.4).rotateX(-Math.PI / 2).translate(s * 0.15, 0.036, 0), bx, F + 0.95, bz, 0.5, face, 0); level.lectern = k.world(bx, F + 1, bz); }
  { const [bx, bz] = put(2.33, 2.25); k.box(M.woodIn, 0.5, 0.42, 0.42, bx, F, bz, { ry: 0.7, tag: 'nocam' }); }
  // Candles
  const cm = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.3, 1.1) }); for (const [a, r, h] of [[-1.5, 2.4, F], [-1.62, 2.28, F], [-0.2, 2.45, F], [1.45, 0.9, T.g + 0.86], [2.33, 2.25, F + 0.42]]) { const [bx, bz] = put(a, r), hh = R.range(0.1, 0.2); k.add(M.cream, new THREE.CylinderGeometry(0.03, 0.035, hh, 12), bx, h + hh / 2, bz); const f = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), cm); f.scale.y = 2.2; f.position.copy(k.world(bx, h + hh + 0.035, bz)); level.scene.add(f); halo(level, f.position, 0.5); }

  chapel(level, k, M, x, z, y); k.finish(level.scene);
  // One blade of sun reaches the top room and lands by the chest
  { const h = SLITS[0], [ax, az] = polar(h.a - h.half, T.r), [bx, bz] = polar(h.a + h.half, T.r); addShafts(level, [[k.world(ax, h.y0, az), k.world(bx, h.y1, bz)], [k.world(ax, h.y0 + 0.4, az), k.world(bx, h.y1, bz)]], k.o.y + F, 6.5, 0.12); }
  door(level, k, M); level.lampAt.tower = k.world(-0.6, F + 1.5, -1.0); level.lampAt.towerLow = k.world(...((p) => [p[0] * 0.6, T.g + 1.5, p[1] * 0.6])(put(1.45, 0.9)));
  return k;
}

function chapel(level, k, M, x, z, y) {
  k.box(M.stone, 0.7, 6.4, 6, 6.6, -3.6, 1.5); k.box(M.stone, 5, 5.9, 0.7, 9.4, -4.6, 4.15); k.box(M.stone, 2.4, 5.2, 0.7, 8.1, -4.6, -1.15); k.box(M.stone, 1.2, 4.75, 0.7, 10.6, -4.6, -1.15); k.add(M.stone, triPrism(3, 2.4, 0.7), 6.6, 2.8, 1.5);
  const cx = 4.4, cz = -5.4, cy = level.heightAt(x + cx, z + cz) - y + 0.5; k.box(M.rock, 1.1, 0.5, 0.9, cx, cy - 0.15, cz); k.box(M.rock, 0.42, 2.7, 0.3, cx, cy + 0.3, cz); k.box(M.rock, 1.5, 0.4, 0.28, cx, cy + 1.95, cz, { solid: false }); k.add(M.rock, new THREE.TorusGeometry(0.48, 0.09, 10, 32), cx, cy + 2.15, cz);
}

/** Studded oak door on its own hinge, so it can swing. It hangs at the front between the stones, and turns outward on its front edge: any deeper in the wall it would have to go through them. */
function door(level, k, M) {
  const D = T.door, w = Math.sin(D.half) * T.r0 * 2 - 0.05, up = 0.08, h = D.h - 0.025 - up, hinge = new THREE.Group(), leaf = new Kit(null), [px, pz] = polar(D.a, T.r + 0.5), [, front] = polar(D.a, FRONT);
  leaf.box(M.wood, w, h, 0.09, w / 2, 0, 0, { solid: false }); for (const y of [0.3, 1.05, 1.75]) { leaf.box(M.black, w * 0.86, 0.075, 0.02, w * 0.43, y, -0.055, { solid: false }); for (let i = 0; i < 5; i++) leaf.add(M.metal, new THREE.SphereGeometry(0.02, 8, 6), w * (0.08 + i * 0.18), y + 0.037, -0.065); }
  leaf.box(M.brass, 0.13, 0.2, 0.02, w - 0.17, 0.72, -0.055, { solid: false }); leaf.add(M.black, new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12), w - 0.17, 0.85, -0.066, Math.PI / 2); leaf.box(M.black, 0.012, 0.05, 0.012, w - 0.17, 0.79, -0.062, { solid: false }); leaf.add(M.black, new THREE.TorusGeometry(0.055, 0.01, 6, 20), w - 0.17, 1.02, -0.07); leaf.finish(hinge); for (const m of hinge.children) m.position.z += 0.07;
  hinge.position.copy(k.world(px - w / 2, T.g + up, front)); level.scene.add(hinge); const col = k.solid(w, 0.16, px, front + 0.07, T.g + h, T.g - 0.5); level.towerDoor = { hinge, col, pos: k.world(px, T.g + 0.75, pz - 0.75), out: k.world(px, T.g, pz - 1.9) };
}

/** Decorated page: a great initial in a border of knots. */
export function towerMaterials(M, std, inside, canvasTexture) {
  const map = canvasTexture(192, 256, (g) => { const R = rng(8); g.fillStyle = '#e9d9b0'; g.fillRect(0, 0, 192, 256); g.strokeStyle = '#a8792a'; g.lineWidth = 5; g.strokeRect(12, 12, 168, 232); g.lineWidth = 2; for (const [c, o] of [['#8d2f2a', 0], ['#2f5a6b', Math.PI]]) { g.strokeStyle = c; for (const [x0, y0, x1, y1] of [[19, 20, 19, 236], [173, 20, 173, 236], [20, 19, 172, 19], [20, 237, 172, 237]]) { g.beginPath(); for (let i = 0; i <= 90; i++) { const u = i / 90, s = Math.sin(u * 50 + o) * 4; g.lineTo(lerp(x0, x1, u) + (x0 === x1 ? s : 0), lerp(y0, y1, u) + (y0 === y1 ? s : 0)); } g.stroke(); } } g.fillStyle = '#2f5a6b'; g.fillRect(34, 34, 62, 72); g.strokeStyle = '#e0b04a'; g.lineWidth = 7; g.beginPath(); g.arc(65, 70, 20, 0.6, TAU - 0.6); g.stroke(); g.fillStyle = '#3a2a1a'; for (let y = 40; y < 226; y += 13) { let x = y < 112 ? 106 : 34; while (x < 158) { const w = R.range(5, 20); g.fillRect(x, y, w, 4.5); x += w + 5; } } });
  M.page = inside(std({ map, roughness: 0.9, side: THREE.DoubleSide }), 0.7); M.gold = inside(std({ color: 0xffc14a, roughness: 0.24, metalness: 1 }), 1.3); return M;
}
