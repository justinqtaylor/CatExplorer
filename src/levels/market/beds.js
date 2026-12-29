import * as THREE from 'three';
import { rng, smooth, TAU } from '../../core/util.js';
import { blanket, hollow, Naps, strew, thatch } from '../naps.js';
import { stuff } from './matter.js';
import { spot } from './stalls.js';
import { hut } from './tries.js';

// The comfortable places at the market, see naps.js. Half of them have been here all along and have toys of their own: they only count what she does there.

const V = THREE.Vector3, PI = Math.PI, tmp = new V(), AWAY = new V(0, -99, 0);
export const MARKET_NAPS = 14;
const picture = (w, h, draw, { repeat = [1, 1], ...o } = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.6, roughness: 0.9, ...o }); };
/** Willow, woven: thick rods that stand, thin ones that go in front of one and behind the next */
const wicker = () => picture(256, 128, (g, w, h) => {
  const R = rng(4), n = 8, m = 8, a = w / n, b = h / m; g.fillStyle = '#1d1209'; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = '#5a3c20'; g.fillRect(i * a + a * 0.36, 0, a * 0.28, h); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const front = (i + j) % 2 === 0, x = i * a, y = j * b, q = R.range(0.82, 1.12), s = g.createLinearGradient(0, y, 0, y + b); const c = (k) => `rgb(${[158, 112, 66].map((v) => Math.round(v * k * q)).join()})`; if (front) { s.addColorStop(0, c(0.45)); s.addColorStop(0.35, c(1.05)); s.addColorStop(0.65, c(0.92)); s.addColorStop(1, c(0.35)); g.fillStyle = s; g.beginPath(); g.ellipse(x + a / 2, y + b / 2, a * 0.78, b * 0.47, 0, 0, TAU); g.fill(); } }
}, { repeat: [7, 2.2], side: THREE.DoubleSide, roughness: 0.72 });
/** A blanket with a wide check, as they are woven up in the villages */
const check = () => picture(512, 512, (g, w) => { const R = rng(9); g.fillStyle = '#8f2a24'; g.fillRect(0, 0, w, w); const u = w / 4; for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(28,24,22,.62)'; g.fillRect(i * u, 0, u * 0.42, w); g.fillRect(0, i * u, w, u * 0.42); g.fillStyle = 'rgba(226,206,168,.75)'; g.fillRect(i * u + u * 0.68, 0, u * 0.045, w); g.fillRect(0, i * u + u * 0.68, w, u * 0.045); } for (let i = 0; i < w; i += 3) { g.fillStyle = `rgba(0,0,0,${R.range(0.04, 0.2)})`; g.fillRect(i, 0, 1, w); g.fillRect(0, i, w, 1); } for (let i = 0; i < 9000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,240,220,.09)' : 'rgba(0,0,0,.12)'; g.fillRect(R() * w, R() * w, R.range(1, 6), 1); } }, { roughness: 1 });
const board = () => picture(256, 256, (g, w) => { const R = rng(6); g.fillStyle = '#a67f55'; g.fillRect(0, 0, w, w); for (let i = 0; i < 5200; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,232,196,.10)' : 'rgba(60,34,14,.10)'; g.fillRect(R() * w, R() * w, R.range(2, 14), 1); } for (let i = 0; i < w; i += 8) { g.fillStyle = 'rgba(70,42,18,.10)'; g.fillRect(i, 0, 3, w); } }, { side: THREE.DoubleSide, roughness: 0.96, bumpScale: 0.5 });
/** What a thing on the ground takes away from the light around it */
const shade = () => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; const s = g.createRadialGradient(64, 64, 20, 64, 64, 64); s.addColorStop(0, 'rgba(0,0,0,.85)'); s.addColorStop(0.55, 'rgba(0,0,0,.55)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); };

export function marketNaps(level) {
  const { scene, physics: ph, world } = level, H = (n) => hut(level, n), toy = (name, more = () => true) => level.toys.find((t) => t.constructor.name === name && more(t));
  const mesh = (geo, mat, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; return m; }, group = (at, yaw) => { const g = new THREE.Group(); g.position.copy(at); g.rotation.y = yaw; scene.add(g); return g; };
  const dark = shade(), under = (g, w, d) => { const m = mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), dark, 0, 0.012); m.renderOrder = 1; g.add(m); };
  /** Four sides and a bottom that carry a cat, in the frame of a thing at `at` */
  const sides = (at, yaw, w, d, h, floor) => { const m = { x: at.x, y: 0, z: at.z, yaw }, T = 0.02; for (const [x, z, a, b, top] of [[0, 0, w / 2, d / 2, floor], [0, d / 2, w / 2, T, h], [0, -d / 2, w / 2, T, h], [w / 2, 0, T, d / 2, h], [-w / 2, 0, T, d / 2, h]]) { const q = spot(m, x, 0, z, tmp); ph.addBox({ x: q.x, z: q.z, hx: a, hz: b, yaw, top: at.y + top, bottom: at.y - 0.05, tag: 'nocam' }); } };
  const ground = (m, x, z) => { const q = spot(m, x, 0, z); q.y = world.snowAt(q.x, q.z); return q; };
  /** Where the camera looks from: which way out from her, how steep, how far */
  const from = (a, yaw, pitch = 0.36, dist = 2.2) => ({ yaw, pitch, dist, look: a.clone().setY(a.y + 0.12) });
  const at = (t, f) => ({ own: true, at: () => (t ? f(t) : AWAY) });

  const spots = [
    { id: 'fire', name: 'Next to the fire', hint: 'Beside the man who roasts the chestnuts', ...at(level.fire, (t) => t.seat), inside: (p) => (p.host === level.fire || p.host?.key === 'fire') && (p.model.purr || 0) > 0.6 },
    { id: 'yarn', name: 'Beside the knitting', hint: 'With the old woman who knits, at the hut with the wool', ...at(level.wool, (t) => t.seat) },
    { id: 'friend', name: 'Side by side', hint: 'With the cat who sleeps near the knitting', ...at(level.friend, (t) => t.at), reach: 1.1 },
    { id: 'bricks', name: 'The warm blanket', hint: 'Under the counter where the hot chocolate is sold', ...at(level.counters.list.find((f) => f.key === 'brick'), (t) => t.lies) },
    { id: 'vent', name: 'The warm grate', hint: 'At the wall of an old house, where the snow has melted', own: true, at: () => level.south?.corners?.list.find((k) => k.key === 'vent').seat ?? AWAY },
    ...[['niche', 'seat', 'The niche'], ['lamp', 'lamp', 'Beside the old lamp']].map(([id, key, name]) => ({ id, name, hint: 'Under the hut with the honey', behind: 'tomb_open', secret: 'Something at the market has been shut for a long time', ...at(level.tomb.list.find((t) => t.key === key), (t) => t.pos), reach: 1.1 })),
  ];

  // The folded rugs on the counter
  { const m = H('rugs'), a = spot(m, 0.15, 1.175, 1.16); spots.push({ id: 'rugs', name: 'The pile of rugs', hint: 'On the counter where the rugs are sold', at: a, yaw: m.yaw + PI / 2, up: 1.4, ask: 'Curl up on the rugs', view: from(a, m.yaw + 0.45, 0.24, 2.0) }); }

  // A lambskin on the bench near the tower, at the end that has no snow on it
  { const m = { x: 66.6, y: 0, z: -48.4, yaw: 0.9 }, a = spot(m, -0.43, 0.463, 0); fleece(group(a, m.yaw)); spots.push({ id: 'skin', name: 'The lambskin', hint: 'On the bench in front of the tower', at: a.clone().setY(a.y + 0.045), yaw: m.yaw + PI / 2, ask: 'Curl up on the lambskin', view: from(a, m.yaw + 0.35) }); }

  // The green sleigh on the merry-go-round. Somebody has left a blanket on the bench
  { const w = 6 * PI / 4 + 0.1, m = { x: 71.5 + 2.92 * Math.sin(w), y: 0.34, z: -8.5 + 2.92 * Math.cos(w), yaw: w + PI / 2 }, g = group(spot(m, 0, 0.587, -0.1), m.yaw); const b = mesh(blanket(0.72, 0.62, 14, { high: 0.05, drop: (x, z) => 0.30 * smooth(0.17, 0.31, z) - Math.max(0, -0.22 - z) * 1.6 }), check()); b.material.side = THREE.DoubleSide; g.add(b);
    const a = spot(m, 0, 0.615, -0.11); spots.push({ id: 'sleigh', name: 'The green sleigh', hint: 'On the merry-go-round', at: a, yaw: m.yaw + PI / 2, ask: 'Curl up in the sleigh', when: () => level.wide, view: from(a, m.yaw + 0.7, 0.36, 2.3) }); }

  // On top of the bales behind Bade Ion's dog
  { const m = H('cheese'), a = spot(m, 2.5, 0.70, -0.66), g = group(a, m.yaw - 0.1), cols = [0xc9a45a, 0xb08a42, 0xd9bb77, 0x94713a, 0xe2c98e], bed = mesh(hollow(0.36, 0.10, 5, 0.4), thatch(cols, { w: 5, l: 130, n: 2600, seed: 3 })); bed.scale.set(1.12, 1, 0.64); bed.position.y = -0.012; g.add(bed); strew(bed, 0.36, 420, new THREE.PlaneGeometry(0.004, 0.16), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), cols, 31, { from: 0.1, lie: [1.2, 1.8], size: [0.5, 1.1], up: 0.004 });
    spots.push({ id: 'straw', name: 'The top bale', hint: 'Behind the dog who sleeps next to the cheese', at: a.clone().setY(a.y + 0.025), yaw: m.yaw - 0.1 + PI / 2, soft: 'straw', ask: 'Curl up in the straw', view: from(a, m.yaw + 0.25, 0.42, 2.5) }); }

  // The biggest basket is not for sale. It has a pillow in it
  { const m = H('baskets'), a = ground(m, -1.85, 1.0), yaw = m.yaw + 0.35, g = group(a, yaw), w = wicker(), h = 0.23, r0 = 0.33, r1 = 0.40, body = new THREE.Group(); body.scale.set(1.12, 1, 0.86); g.add(body); under(g, 1.3, 1.05);
    body.add(mesh(new THREE.LatheGeometry([[0.01, 0.02], [r0 - 0.02, 0.02], [r0, 0.0], [r0 + 0.03, h * 0.4], [r1, h], [r1 - 0.028, h], [r0, h * 0.4], [r0 - 0.03, 0.03]].map(([x, y]) => new THREE.Vector2(x, y)), 48), w));
    const braid = (k) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 160 }, (_, i) => { const u = (i / 160) * TAU, t = u * 22 + k * TAU / 3; return new V(Math.cos(u) * (r1 - 0.012 + 0.015 * Math.cos(t)), h + 0.006 + 0.014 * Math.sin(t), Math.sin(u) * (r1 - 0.012 + 0.015 * Math.cos(t))); }), true), 320, 0.011, 6, true), rod = stuff(5, { color: 0x9a6c3e, gloss: 0.25, scale: 1, relief: 0.4 }); for (let k = 0; k < 3; k++) body.add(mesh(braid(k), rod));
    const soft = mesh(hollow(0.325, 0.17, 17, 0.12), stuff(13, { color: 0xb9a88c, gloss: 0.05, scale: 3, relief: 1.2 })); soft.position.y = 0.035; body.add(soft); ph.addCylinder({ x: a.x, z: a.z, r: 0.36, top: a.y + 0.1, bottom: a.y - 0.1, tag: 'nocam' });
    spots.push({ id: 'basket', name: 'The big basket', hint: 'Next to the hut with the baskets', at: a.clone().setY(a.y + 0.092), yaw: yaw + PI / 2, ask: 'Curl up in the basket', view: from(a, m.yaw - 0.4, 0.45) }); }

  // The glass balls travel in wood wool, and what is left over of it is in this crate
  { const m = H('glass'), a = ground(m, -2.05, 0.86), yaw = m.yaw - 0.25, g = group(a, yaw), W = 0.84, D = 0.57, h = 0.25, wood = [0xc09a68, 0xb28a58, 0xcaa878].map((c) => stuff(5, { color: c, gloss: 0.12, scale: 0.6, relief: 0.8 })), R = rng(23), bar = (w, y, d, x, yy, z) => g.add(mesh(new THREE.BoxGeometry(w, y, d), R.pick(wood), x, yy, z)); under(g, 1.38, 1.05);
    for (let i = 0; i < 3; i++) { const y = 0.045 + i * 0.082; for (const s of [-1, 1]) { bar(W, 0.066, 0.011, 0, y, s * D / 2); bar(0.011, 0.066, D, s * W / 2, y, 0); } } for (const x of [-1, 1]) for (const z of [-1, 1]) bar(0.03, h, 0.03, x * (W / 2 - 0.02), h / 2, z * (D / 2 - 0.02)); bar(W, 0.012, D, 0, 0.012, 0);
    const cols = [0xd9c08c, 0xc7a96f, 0xe8d6ab, 0xb39358], bed = mesh(hollow(0.36, 0.20, 9, 0.16), thatch(cols, { w: 6, l: 110, n: 2600, bend: 0.9, seed: 5, rough: 0.8 })); bed.scale.set(1.09, 1, 0.74); bed.position.y = 0.05; g.add(bed);
    const curl = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new V(Math.cos(i * 1.3) * 0.02, i * 0.012, Math.sin(i * 1.3) * 0.02))), 18, 0.0017, 3); strew(bed, 0.31, 240, curl, new THREE.MeshStandardMaterial({ roughness: 0.75 }), cols, 41, { from: 0.35, lie: [0.7, 1.9], size: [0.6, 1.3], up: 0.004 });
    sides(a, yaw, W, D, h, 0.08); spots.push({ id: 'crate', name: 'The crate of wood wool', hint: 'Next to the hut with the glass balls', at: a.clone().setY(a.y + 0.115), yaw: yaw + PI / 2, soft: 'straw', ask: 'Curl up in the wood wool', view: from(a, m.yaw - 0.35, 0.45) }); }

  // A box with nothing in it, beside one of the closed huts
  { const [x, z, y0] = world.mark.shops?.[5] ?? [44.2, -17.8, 1.72], m = { x, y: 0, z, yaw: y0 }, a = ground(m, -2.25, 0.95), yaw = y0 + 0.5, g = group(a, yaw), W = 0.82, D = 0.61, h = 0.24, paper = board(); under(g, 1.35, 1.05);
    const wall = (w, hh, x_, z_, ry, lean) => { const o = new THREE.Group(); o.position.set(x_, 0, z_); o.rotation.y = ry; o.add(mesh(new THREE.BoxGeometry(w, hh, 0.006), paper, 0, hh / 2, 0)); const f = new THREE.Group(); f.position.y = hh; f.rotation.x = lean; f.add(mesh(new THREE.BoxGeometry(w - 0.01, 0.20, 0.005), paper, 0, 0.10, 0)); o.add(f); g.add(o); };
    wall(W, h, 0, D / 2, 0, 2.55); wall(W, h, 0, -D / 2, PI, 2.35); wall(D, h, W / 2, 0, PI / 2, 2.1); wall(D, h, -W / 2, 0, -PI / 2, 1.7); g.add(mesh(new THREE.BoxGeometry(W, 0.008, D), paper, 0, 0.012, 0));
    sides(a, yaw, W, D, h, 0.03); spots.push({ id: 'box', name: 'The empty box', hint: 'Beside a closed hut, next to the other boxes', at: spot({ x: a.x, y: a.y, z: a.z, yaw }, -0.03, 0.02, -0.125), yaw: yaw + PI / 2, ask: 'Get into the box', view: from(a, y0 - 0.35, 0.45) }); }

  return new Naps(level, spots, { about: 'It is cold, it is late, and everybody is on their feet. There are fourteen places at the market where a cat can do better than that. Lie down in each of them until you purr.' });
}

/** A lambskin, a good two feet long, that hangs over both edges of the bench: the skin, and many thin layers of wool above it, each with fewer curls than the one below */
function fleece(g) {
  const N = 256, R = rng(12), curls = Array.from({ length: 900 }, () => [R() * N, R() * N, R.range(4, 9), R() * TAU, R.range(0.55, 1)]), layers = 12, shape = (geo, up) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getZ(i) * 2, a = Math.atan2(v, u), q = Math.max(Math.abs(u), Math.abs(v)), c = q / Math.max(1e-4, Math.hypot(u, v)), r = q * (0.95 + 0.07 * Math.sin(a * 4 + 0.6) + 0.05 * Math.sin(a * 7) - 0.05 * Math.sin(a * 2)); const x = u * c * r * 0.37, z = v * c * r * 0.30, k = up * (1 - 0.75 * smooth(0.72, 1, q)), over = Math.max(0, Math.abs(z) - 0.165), t = smooth(0, 0.05, over); p.setXYZ(i, x, k * (1 - t) + 0.004 * (1 - t) * Math.sin(x * 23 + z * 31) - over * 0.93, Math.sign(z) * (Math.min(Math.abs(z), 0.165) + over * 0.3 + t * (k + 0.012))); } geo.computeVertexNormals(); return geo; };
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = N; x.fillStyle = '#000'; x.fillRect(0, 0, N, N);
  for (const [a, b, r, w, k] of curls) for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { if (a + ox < -12 || a + ox > N + 12 || b + oy < -12 || b + oy > N + 12) continue; const s = x.createRadialGradient(a + ox + Math.cos(w) * 2, b + oy + Math.sin(w) * 2, 0, a + ox, b + oy, r); s.addColorStop(0, `rgba(255,255,255,${k})`); s.addColorStop(0.6, `rgba(150,150,150,${k * 0.7})`); s.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = s; x.beginPath(); x.arc(a + ox, b + oy, r, 0, TAU); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2.2); t.anisotropy = 4; const skin = stuff(10, { color: 0xb8a68a, gloss: 0, scale: 1.4, relief: 0.8 }); skin.side = THREE.DoubleSide; g.add(new THREE.Mesh(shape(new THREE.PlaneGeometry(1, 1, 40, 30).rotateX(-PI / 2), 0.008), skin));
  for (let i = 1; i <= layers; i++) { const u = i / layers, m = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xf0e6d2).multiplyScalar(0.52 + 0.48 * u), roughness: 1, alphaMap: t, alphaTest: 0.12 + 0.62 * u, side: THREE.DoubleSide }); g.add(new THREE.Mesh(shape(new THREE.PlaneGeometry(1, 1, 40, 30).rotateX(-PI / 2), 0.010 + 0.040 * u), m)); }
}
