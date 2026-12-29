import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';

// The upper one of the two folded blankets on top of the rack on the bridge (how.js). The ones in the picture of the room are stiff, so this one lies over it: it gives way under her paws, and there may be something in it.
// Its own frame: x along the rack toward the window, y up, z toward the wall. All of it in meters.

const HX = 0.385, HZ = 0.245, LOW = 0.040, HIGH = 0.104, N = 46, EDGE = 0.84;
function weave() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 512; const x = c.getContext('2d'); let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; x.fillStyle = '#b7a988'; x.fillRect(0, 0, 768, 512); for (const [a, b, k] of [[70, 26, '#41566a'], [104, 8, '#41566a'], [672, 26, '#41566a'], [656, 8, '#41566a']]) { x.fillStyle = k; x.fillRect(a, 0, b, 512); }
  for (let i = 0; i < 768; i += 4) { x.fillStyle = `rgba(60,48,30,${0.05 + 0.10 * rnd()})`; x.fillRect(i, 0, 1.6, 512); } for (let i = 0; i < 512; i += 4) { x.fillStyle = `rgba(255,246,225,${0.04 + 0.10 * rnd()})`; x.fillRect(0, i, 768, 1.6); } for (let i = 0; i < 2600; i++) { x.fillStyle = rnd() > 0.5 ? 'rgba(70,55,35,.14)' : 'rgba(255,250,235,.14)'; x.fillRect(rnd() * 768, rnd() * 512, 2 + rnd() * 5, 1.5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class Blanket {
  constructor(level, at, yaw) {
    this.level = level; const g = new THREE.PlaneGeometry(2, 2, N, N), P = g.attributes.position, U = g.attributes.uv; this.base = []; for (let i = 0; i < P.count; i++) { const u = P.getX(i), w = -P.getY(i), m = Math.max(Math.abs(u), Math.abs(w)), e = clamp((m - EDGE) / (1 - EDGE)), k = m ? (e ? (EDGE + 0.07 + 0.09 * Math.sin((e * Math.PI) / 2) - 0.07 * (1 - e)) / m : 1) : 1, r = Math.min(1, Math.abs(u * w) ** 6 * 0.10), X = u * k * (1 - r), Z = w * k * (1 - r); this.base.push(X * HX, Math.cos((e * Math.PI) / 2), Z * HZ); U.setXY(i, 0.5 + u / 2, 0.5 - w / 2); }
    const m = (this.m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: weave(), color: 0xa8a294, roughness: 1, envMapIntensity: 0.35 }))); m.position.copy(at); m.rotation.y = yaw; m.userData.noWall = true; m.updateMatrixWorld(true); level.scene.add(m); this.marks = []; this.lump = null; this.form();
  }
  world(x, y, z, out = new THREE.Vector3()) { return this.m.localToWorld(out.set(x, y, z)); }
  /** How high it is at a place. Under her paws it is lower, and where something is in it, it is higher */
  high(x, z) { let y = HIGH + 0.005 * (1 - (x / HX) ** 2) * (1 - (z / HZ) ** 2) + 0.0016 * Math.sin(x * 38 + z * 12); const L = this.lump; if (L) y += L.h * Math.exp(-(((x - L.x) / 0.058) ** 2) - ((z - L.z) / 0.030) ** 2); for (const k of this.marks) y -= k.d * Math.exp(-(((x - k.x) / k.r) ** 2) - ((z - k.z) / k.r) ** 2) - k.d * 0.30 * Math.exp(-(((Math.hypot(x - k.x, z - k.z) - k.r * 1.9) / (k.r * 0.8)) ** 2)); return Math.max(LOW + 0.012, y); }
  form() { const P = this.m.geometry.attributes.position, B = this.base; for (let i = 0; i < P.count; i++) { const x = B[i * 3], z = B[i * 3 + 2], k = B[i * 3 + 1]; P.setXYZ(i, x, LOW + (this.high(x, z) - LOW) * k, z); } P.needsUpdate = true; this.m.geometry.computeVertexNormals(); }
  /** A paw goes down here */
  press(x, z) { this.marks.push({ x, z, d: 0, to: 0.026, r: 0.030, age: 0 }); if (this.marks.length > 6) this.marks.shift(); }
  /** While she stands on it, it stays pressed in; afterwards it slowly comes up again */
  update(dt, on) {
    let moves = false; for (const k of this.marks) { k.age += dt; const to = on && k.age < 6 ? k.to * smooth(9, 1, k.age) : 0, d = damp(k.d, to, k.d < to ? 15 : 1.2, dt); if (Math.abs(d - k.d) > 1e-6) moves = true; k.d = d; } this.marks = this.marks.filter((k) => k.age < 1 || k.d > 2e-4); const L = this.lump; if (L) { const x = damp(L.x, L.tx, 7, dt), z = damp(L.z, L.tz, 7, dt), h = damp(L.h, L.th, 6, dt); if (Math.abs(x - L.x) + Math.abs(z - L.z) + Math.abs(h - L.h) > 1e-6) moves = true; L.x = x; L.z = z; L.h = h; } if (moves) this.form();
  }
}
