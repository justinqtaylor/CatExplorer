import * as THREE from 'three';
import { detail } from '../../world/materials.js';
import { canvasTexture } from '../../world/textures.js';
import { Kit } from '../../world/kit.js';

/** Colours for small wooden things that stand about on the mountain. Made once per level. */
export function paints(level) {
  if (level.paint) return level.paint; const std = (color, o = {}, d = {}) => detail(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o }), { scale: 2.6, amount: 0.35, relief: 1.6, ...d });
  return (level.paint = { wood: std(0x6a5340), dark: std(0x3a281a), pale: std(0xc9a673), yellow: std(0xf0b400, { roughness: 0.55 }), white: std(0xe9ecef), red: std(0xb3202a, { roughness: 0.6 }), green: std(0x2f6b3c, { roughness: 0.7 }), coal: std(0x15161a), carrot: std(0xe2661a, { roughness: 0.7 }), straw: std(0xe6c069, { roughness: 0.7 }, { scale: 9, amount: 0.5 }), brass: std(0xc79a45, { roughness: 0.32, metalness: 0.75 }, { amount: 0.15 }), steel: std(0x9aa3ab, { roughness: 0.4, metalness: 0.8 }, { amount: 0.2 }), wool: std(0x7f868e, { roughness: 1 }, { scale: 14, amount: 0.5, relief: 4 }), snow: level.snowMat });
}

/** Yellow boards with a point at one end, as on every path in Switzerland. boards: [{ text, sub, yaw }], yaw is the way they point. */
export function signpost(level, x, z, boards) {
  const y = level.terrain.heightAt(x, z), P = paints(level), k = new Kit(level.physics, { x, y, z }), W = 0.84, H = 0.18, shape = new THREE.Shape([[0, -H / 2], [W - 0.1, -H / 2], [W, 0], [W - 0.1, H / 2], [0, H / 2]].map((q) => new THREE.Vector2(...q)));
  k.add(P.wood, new THREE.CylinderGeometry(0.035, 0.045, 2.5, 10), 0, 0.85, 0); for (const [h, m] of [[0.62, P.white], [0.68, P.red], [0.74, P.white]]) k.add(m, new THREE.CylinderGeometry(0.0425, 0.0425, 0.06, 12), 0, h, 0); k.add(P.snow, new THREE.SphereGeometry(0.06, 12, 8, 0, 7, 0, 1.6).scale(1, 0.8, 1), 0, 2.09, 0);
  boards.forEach((b, i) => {
    const map = canvasTexture(512, 110, (g) => { g.fillStyle = '#f5b800'; g.fillRect(0, 0, 512, 110); g.fillStyle = '#17150f'; g.textAlign = 'left'; g.font = '700 46px Arial, sans-serif'; g.fillText(b.text, 24, 52, 420); g.font = '500 32px Arial, sans-serif'; g.fillText(b.sub, 24, 93, 420); }); map.colorSpace = THREE.SRGBColorSpace; const mat = detail(new THREE.MeshStandardMaterial({ map, roughness: 0.6 }), { scale: 2, amount: 0.12, relief: 0.4 }), h = 1.93 - i * 0.21, a = b.yaw - Math.PI / 2;
    for (const s of [1, -1]) { const f = new THREE.ShapeGeometry(shape), p = f.attributes.position, u = f.attributes.uv; for (let j = 0; j < p.count; j++) u.setXY(j, s > 0 ? p.getX(j) / W : 1 - p.getX(j) / W, p.getY(j) / H + 0.5); if (s < 0) { const ix = f.index.array; for (let j = 0; j < ix.length; j += 3) [ix[j], ix[j + 1]] = [ix[j + 1], ix[j]]; const n = f.attributes.normal; for (let j = 0; j < n.count; j++) n.setZ(j, -1); } f.translate(-0.12, 0, s * 0.05); k.add(mat, f, 0, h, 0, 0, a, 0); }
    k.add(P.pale, new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }).translate(-0.12, 0, 0.036), 0, h, 0, 0, a, 0); k.add(P.snow, new THREE.CylinderGeometry(0.022, 0.026, W - 0.16, 8).rotateZ(Math.PI / 2).scale(1, 0.7, 1).translate(W / 2 - 0.2, H / 2 + 0.004, 0.04), 0, h, 0, 0, a, 0);
  });
  k.cylinder(0, 0, 0.06, 2.1, -0.5, 'nocam'); k.finish(level.scene); return k;
}

/** Points spread over whatever a tree is made of, seen from outside: [{ pos, out }]. `meshes` are at the origin. */
export function perches(geos, n, y0, y1, reach, seed = 0) {
  const m = geos.map((g) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))), ray = new THREE.Raycaster(), list = [], o = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, y = y0 + (y1 - y0) * (1 - Math.sqrt(1 - u * 0.985)), a = i * 2.39996 + seed; o.set(Math.cos(a) * reach, y + 1.3, Math.sin(a) * reach); d.set(-o.x, y - 0.35 - o.y, -o.z).normalize(); ray.set(o, d); const h = ray.intersectObjects(m, false)[0]; if (h && h.point.y > 0.3) list.push({ pos: h.point.clone(), out: a }); }
  return list;
}
