import * as THREE from 'three';
import { smooth } from '../../core/util.js';

// The hatch on the side of Tern 2. In her model it is part of the hull: here the leaf with its window and its handle is taken out of it, and hangs on a hinge. Behind it one sees into the dim cabin.

/** Where the leaf sits on the boat: everything whose points all lie in there belongs to it */
const IN = { y: [-0.53, 0.57], z: [-0.93, -0.17], x: -1.195 }, HINGE = [-1.215, -0.90], WIDE = 1.75, SECS = 0.5;

export class Hatch {
  constructor(tern) {
    this.want = 0; this.open = 0; const body = []; tern.outside.traverse((m) => { if (m.isMesh) body.push(m); }); const leaf = (this.leaf = new THREE.Group()); leaf.position.set(HINGE[0], 0, HINGE[1]);
    for (const m of body) { const g = this.#cut(m.geometry); if (!g) continue; m.geometry = g.rest; const k = new THREE.Mesh(g.leaf, m.material); k.castShadow = m.castShadow; k.receiveShadow = m.receiveShadow; k.userData.noWall = true; k.position.set(-HINGE[0], 0, -HINGE[1]); leaf.add(k); }
    // What one sees when it is open: a dark room with a little light from the front
    const c = document.createElement('canvas'); c.width = 64; c.height = 96; const x = c.getContext('2d'), l = x.createLinearGradient(0, 0, 64, 70); l.addColorStop(0, '#17130f'); l.addColorStop(0.7, '#2b2119'); l.addColorStop(1, '#4a3626'); x.fillStyle = l; x.fillRect(0, 0, 64, 96); x.fillStyle = '#0d0b0a'; x.fillRect(0, 80, 64, 16); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const w = 0.34, h = 0.50, r = 0.17, s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2); s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5);
    const g = new THREE.ShapeGeometry(s, 6), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + w) / (2 * w), (p.getY(i) + h) / (2 * h));
    this.room = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t })); this.room.rotation.y = -Math.PI / 2; this.room.position.set(this.inner - 0.004, 0.02, -0.55); this.room.visible = false; this.room.userData.noWall = true; tern.group.add(leaf, this.room);
    // The inner side of the leaf, which nobody has seen so far: a gray panel, the other side of the small window, and a grip
    const back = (geo, color, x, y, rough = 0.7) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough, side: THREE.DoubleSide })); m.receiveShadow = true; m.userData.noWall = true; m.rotation.y = Math.PI / 2; m.position.set(x - HINGE[0], y, -0.55 - HINGE[1]); leaf.add(m); }, X = this.inner; back(g, 0x8f8b84, X + 0.002, 0.02); back(new THREE.RingGeometry(0.10, 0.14, 28), 0x5d5b58, X + 0.008, 0.27, 0.5); back(new THREE.CircleGeometry(0.10, 24), 0xc59a68, X + 0.007, 0.27, 0.3); back(new THREE.BoxGeometry(0.34, 0.035, 0.05), 0x35485e, X + 0.03, -0.08, 0.5);
  }
  /** Takes the leaf out of a body. Parts that hang together are found by the points they share */
  #cut(geo) {
    const P = geo.attributes.position, n = P.count, ix = geo.index ? geo.index.array : Uint32Array.from({ length: n }, (_, i) => i), up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map();
    for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`; if (at.has(k)) up[top(i)] = top(at.get(k)); else at.set(k, i); } for (let i = 0; i < ix.length; i += 3) { up[top(ix[i])] = top(ix[i + 1]); up[top(ix[i + 1])] = top(ix[i + 2]); }
    const out = new Set(); for (let i = 0; i < n; i++) if (P.getX(i) > IN.x || P.getY(i) < IN.y[0] || P.getY(i) > IN.y[1] || P.getZ(i) < IN.z[0] || P.getZ(i) > IN.z[1]) out.add(top(i));
    const a = [], b = []; for (let i = 0; i < ix.length; i += 3) (out.has(top(ix[i])) ? a : b).push(ix[i], ix[i + 1], ix[i + 2]); if (!b.length) return null; for (const i of b) this.inner = Math.max(this.inner ?? -9, P.getX(i));
    const make = (list) => { const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(list); g.boundingSphere = geo.boundingSphere?.clone() || null; return g; }; return { rest: make(a), leaf: make(b) };
  }
  update(dt) { if (this.open === this.want) return; this.open = this.want ? Math.min(1, this.open + dt / SECS) : Math.max(0, this.open - dt / SECS); this.leaf.rotation.y = -WIDE * smooth(0, 1, this.open); this.room.visible = this.open > 0; }
}
