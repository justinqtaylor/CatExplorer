import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch } from '../../world/materials.js';
import { noise2, smooth, TAU } from '../../core/util.js';
import { CARD } from '../alps/card.js';
import { U, VOID } from './void.js';
import { LOOSE, scanned } from './loose.js';

// The few small things she really has with her: they have come out of her pockets, and float slowly past. And all around her drifts what has come loose from the places she has been to, see loose.js. She can touch all of it.

const V = THREE.Vector3, a = new V(), b = new V(), q = new THREE.Quaternion();
/** Comes out of the white and goes back into it, like everything here. The light on it is that of the scene */
function misty(m, hide, key, fragReplace) { return patch(m, { fragReplace, key: 'misty' + key, uniforms: { ...U, uHide: hide }, vertHead: 'varying vec3 vMist;', vert: { begin_vertex: 'vMist = (modelMatrix*vec4(position, 1.)).xyz;' }, fragHead: `varying vec3 vMist; uniform float uHide; ${VOID}`, frag: { opaque_fragment: 'gl_FragColor.rgb = mix(gl_FragColor.rgb, voidAt(normalize(vMist - cameraPosition)), uHide);' } }); }

const MAKE = {
  /** The gold collar from the tower, with its stones and the little bell */
  collar(hide) {
    const gold = misty(new THREE.MeshStandardMaterial({ color: 0xffc061, roughness: 0.24, metalness: 1 }), hide, 'gold'), g = new THREE.Group(), R = 0.078, plain = (l) => mergeGeometries(l.map((x) => { const y = x.index ? x.toNonIndexed() : x; y.deleteAttribute('uv'); return y; })), band = new THREE.LatheGeometry([[-0.0012, -0.0105], [0.001, -0.0105], [0.0026, -0.006], [0.003, 0], [0.0026, 0.006], [0.001, 0.0105], [-0.0012, 0.0105], [-0.0012, -0.0105]].map(([r, y]) => new THREE.Vector2(R + r, y)), 90), rim = (y) => new THREE.TorusGeometry(R + 0.0008, 0.0021, 8, 90).rotateX(Math.PI / 2).translate(0, y, 0);
    const metal = [band, rim(-0.0105), rim(0.0105)], stone = [[], []]; for (let i = 1; i < 14; i++) { const w = (i / 14) * TAU, at = (x, r) => x.rotateY(w).translate(Math.sin(w) * (R + r), 0, Math.cos(w) * (R + r)); if (i % 2) metal.push(at(new THREE.SphereGeometry(0.0034, 12, 8), 0.0026)); else { metal.push(at(new THREE.TorusGeometry(0.0064, 0.0014, 8, 24), 0.0030)); stone[(i >> 1) % 2].push(at(new THREE.SphereGeometry(0.0060, 18, 12).scale(1, 1, 0.6), 0.0026)); } }
    const B = 0.0165; metal.push(new THREE.SphereGeometry(B, 28, 20).translate(0, -B - 0.012, R + 0.004), new THREE.TorusGeometry(B * 1.01, 0.0013, 6, 32).rotateX(Math.PI / 2).translate(0, -B - 0.012, R + 0.004), new THREE.TorusGeometry(0.0045, 0.0013, 8, 18).translate(0, -0.0105, R + 0.004)); g.add(new THREE.Mesh(plain(metal), gold)); [0x0a7a48, 0xb01432].forEach((color, i) => g.add(new THREE.Mesh(plain(stone[i]), misty(new THREE.MeshStandardMaterial({ color, roughness: 0.08, emissive: color, emissiveIntensity: 0.12 }), hide, 'stone'))));
    return { mesh: g, r: 0.1, hit: (A) => { A.jingle(0.8); A.tone({ f: 1174.7, t: 2.4, g: 0.022, wet: 1, a: 0.01 }); } };
  },
  /** The card of an honorary penguin */
  card(hide) {
    const w = 0.158, h = 0.099, e = 0.006, s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + e, -y); s.lineTo(x - e, -y); s.quadraticCurveTo(x, -y, x, -y + e); s.lineTo(x, y - e); s.quadraticCurveTo(x, y, x - e, y); s.lineTo(-x + e, y); s.quadraticCurveTo(-x, y, -x, y - e); s.lineTo(-x, -y + e); s.quadraticCurveTo(-x, -y, -x + e, -y);
    const face = new THREE.ShapeGeometry(s, 6), P = face.attributes.position, uv = face.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / w + 0.5, P.getY(i) / h + 0.5); const c = document.createElement('canvas'); c.width = 960; c.height = 600; const X = c.getContext('2d'); X.fillStyle = '#d3eaf6'; X.fillRect(0, 0, 960, 600); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const i = new Image(); i.onload = () => { X.drawImage(i, 0, 0, 960, 600); t.needsUpdate = true; }; i.src = 'data:image/svg+xml,' + encodeURIComponent(CARD.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600"'));
    const g = new THREE.Group(), front = new THREE.Mesh(face, misty(new THREE.MeshStandardMaterial({ map: t, roughness: 0.42 }), hide, 'card')), back = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0012, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.0013), misty(new THREE.MeshStandardMaterial({ color: 0x9fc6de, roughness: 0.5 }), hide, 'back')); g.add(front, back);
    return { mesh: g, r: 0.09, hit: (A) => { A.hiss({ f0: 2600, f1: 1500, t: 0.05, g: 0.05, q: 1.2, wet: 1 }); A.tone({ f: 880, t: 2, g: 0.03, wet: 1, a: 0.01 }); } };
  },
  /** A piece of a blue bottle that the sea has rubbed smooth: dull outside, and the light goes through where it is thin */
  glass(hide) {
    const g = new THREE.IcosahedronGeometry(1, 6), P = g.attributes.position; for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i).normalize(); const w = Math.atan2(a.y, a.x), r = 0.036 * (1 + 0.16 * Math.sin(w * 3 + 0.6) + 0.09 * Math.sin(w * 2 + 2) + 0.05 * Math.sin(w * 5)), d = Math.hypot(a.x, a.y), z = Math.sign(a.z) * Math.pow(Math.abs(a.z), 0.6) * 0.0095, k = Math.pow(d, 0.55); P.setXYZ(i, (a.x / (d || 1)) * r * k, (a.y / (d || 1)) * r * k * 0.8, z + (a.x * a.x - 0.3) * 0.006 + noise2(a.x * 3 + 7, a.y * 3 + 7) * 0.0016); } g.deleteAttribute('normal'); g.deleteAttribute('uv'); const m = mergeSmooth(g);
    const glass = misty(new THREE.MeshStandardMaterial({ color: 0x1d4fc4, roughness: 0.62, emissive: 0x2f74ff, emissiveIntensity: 0.34 }), hide, 'glass'); const f = glass.onBeforeCompile; glass.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float thin = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.6); totalEmissiveRadiance *= .35 + 2.3*thin; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .62, .95), .10 + .35*thin); }'); };
    m.scale(1.3, 1.3, 1.3); return { mesh: new THREE.Mesh(m, glass), r: 0.05, hit: (A) => { for (const [k, v] of [[1, 0.05], [2.43, 0.02], [4.1, 0.008]]) A.tone({ f: 1480 * k, t: 1.5 / k, g: v, wet: 1, a: 0.003 }); } };
  },
};
/** One normal for every place, so that it is round */
function mergeSmooth(g) { const P = g.attributes.position, at = new Map(), ix = [], pos = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 2e5)).join(); let n = at.get(k); if (n === undefined) { at.set(k, (n = pos.length / 3)); pos.push(P.getX(i), P.getY(i), P.getZ(i)); } ix.push(n); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(ix); o.computeVertexNormals(); return o; }

export class Small {
  constructor(level) {
    this.level = level; const G = level.game; this.list = Object.keys(MAKE).filter((k) => level.all || (G.pockets.has(k) && !(k === 'collar' && G.outfit.on('collar')))).map((id, i) => { /* what she wears is on her, and not in the air */
      const hide = { value: 1 }, k = { id, hide, ...MAKE[id](hide), pos: new V(), v: new V(), spin: new V(), wait: 2.5 + i * 7, on: false, life: 0 }; k.mesh.position.set(0, 0.8, 0.6); /* the same as with the places: once while loading */ k.mesh.traverse((o) => { o.userData.noWall = true; o.castShadow = o.receiveShadow = true; }); k.mesh.quaternion.random(); level.scene.add(k.mesh); return k; });
    this.loose = []; this.calls = []; const low = G.settings.quality === 'low';
    for (const L of LOOSE) for (let i = 0; i < (low ? 1 : (L.n || 1) + 1); i++) this.loose.push({ from: L.from, L, hide: { value: 1 }, big: 1.35 + (i % 2) * 0.35, r: L.r * 1.5, hit: L.hit, pos: new V(), v: new V(), spin: new V(), on: false, life: 0, loose: true });
  }
  /** Makes what is from these places. Only a few of them are scanned, and those come when they have come */
  fill(been) {
    const L = this.level, set = (k, mesh) => { k.mesh = mesh; mesh.traverse((o) => { o.userData.noWall = true; o.castShadow = o.receiveShadow = true; }); mesh.quaternion.random(); mesh.scale.setScalar(k.big); mesh.position.set(0, 0.8, 0.6); L.scene.add(mesh); if (L.begun) mesh.visible = false; }; this.loose = this.loose.filter((k) => been.includes(k.from));
    for (const k of this.loose) { const m = (mat, key, more) => misty(mat, k.hide, key, more); if (k.L.make) set(k, k.L.make(m)); else this.calls.push(scanned(k.L.scan, m, L.game.renderer).then((o) => set(k, o)).catch(() => { k.never = true; })); }
    this.list.push(...this.loose); this.loose.forEach((k, i) => this.#strew(k, i)); return Promise.all(this.calls);
  }
  /** Somewhere around her. The first ones in front of her, so that they are seen at once */
  #strew(k, i = -1) { const F = this.level.float, R = Math.random, w = i < 0 ? R() * TAU : F.yaw + Math.PI + (i % 2 ? 1 : -1) * (0.25 + (i / this.loose.length) * 2.7), d = i < 0 ? 3.2 + R() * 2.2 : 1.3 + ((i * 0.618) % 1) * 3.6; k.pos.set(Math.sin(w) * d, -0.55 + R() * 1.75, Math.cos(w) * d).add(F.c); k.v.set(R() - 0.5, (R() - 0.5) * 0.5, R() - 0.5).setLength(0.05 + R() * 0.08); k.spin.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.8); k.life = i < 0 ? 0 : -0.1 * i; k.on = true; }
  /** One of the loose ones: slowly on its way, and when it is far off it comes again from somewhere else */
  #roam(k, dt, c, go) {
    if (!k.mesh) return; const L = this.level; k.said = (k.said || 0) - dt; k.life += dt; const d = k.pos.distanceTo(c), near = k.pos.distanceTo(L.game.camera.position); if (go) k.v.addScaledVector(L.void.way, dt * (0.3 + go * 5)); else { const s = k.v.length(); if (s > 0.13) k.v.multiplyScalar(Math.exp(-dt * (s - 0.13) * 1.5)); k.v.y -= (k.pos.y - c.y - 0.3) * dt * 0.006; if (d < 0.34 + k.r && a.copy(k.pos).sub(c).dot(k.v) < 0) this.bat(k, c, 0.2); }
    k.spin.multiplyScalar(Math.exp(-dt * 0.35 * Math.max(0, k.spin.length() - 0.4))); k.pos.addScaledVector(k.v, dt); this.#turn(k, dt); k.hide.value = 1 - smooth(0, 2.6, k.life) * (1 - smooth(4.6, 6.4, d)) * smooth(0.45, 0.95, near); k.mesh.visible = k.hide.value < 0.995; k.mesh.position.copy(k.pos); if (d > 6.6 && !go) this.#strew(k);
  }
  #turn(k, dt) { const w = k.spin.length(); if (w > 1e-3) k.mesh.quaternion.premultiply(q.setFromAxisAngle(b.copy(k.spin).divideScalar(w), w * dt)); }
  /** One of them comes, from the side, and will float past in front of her */
  #come(k) { const F = this.level.float, y = F.yaw, s = Math.random() < 0.5 ? -1 : 1, R = (n) => (Math.random() - 0.5) * n; k.on = true; k.life = 0; a.set(Math.cos(y), 0, -Math.sin(y)); b.set(-Math.sin(y), 0, -Math.cos(y)); k.pos.copy(F.c).addScaledVector(a, s * (2.3 + Math.random() * 0.5)).addScaledVector(b, 0.5 + R(1.2)); k.pos.y += 0.35 + R(0.7); k.v.copy(F.c).addScaledVector(b, -0.55 + R(0.2)).sub(k.pos); k.v.y += 0.2 + R(0.3); k.v.setLength(0.15); k.spin.set(R(0.7), R(0.7), R(0.7)); }
  /** The nearest one that she can reach, or that she can see */
  near(c, far = 1.05) { let best = null, d = far; for (const k of this.list) if (k.on && k.mesh && k.hide.value < 0.5) { const l = k.pos.distanceTo(c); if (l < d) { d = l; best = k; } } return best; }
  /** A soft push: it goes away from her, turns, and answers */
  bat(k, from, by = 0.5) { const G = this.level.game; a.copy(k.pos).sub(from).normalize(); k.v.addScaledVector(a, by); k.v.y += by * 0.15; k.spin.set((Math.random() - 0.5) * 6 * by, (Math.random() - 0.5) * 6 * by, (Math.random() - 0.5) * 6 * by); if (!(k.said > 0)) { k.said = 0.7; k.hit(G.audio); } this.level.void.puff(k.pos, 0.3); }
  ready() { for (const k of this.list) if (k.mesh) k.mesh.visible = false; }
  update(dt) {
    if (!this.level.begun) return;
    const c = this.level.float.c, go = this.level.pull; for (const k of this.list) {
      if (k.loose) { this.#roam(k, dt, c, go); continue; }
      k.said = (k.said || 0) - dt; if (!k.on) { if (!go && (k.wait -= dt) < 0) this.#come(k); continue; } k.life += dt; const d = k.pos.distanceTo(c); if (go) k.v.addScaledVector(this.level.void.way, dt * (0.4 + go * 5)); else { k.v.multiplyScalar(Math.exp(-dt * Math.max(0, k.v.length() - 0.16) * 1.6)); if (k.v.length() < 0.1) k.v.multiplyScalar(1 + dt); }
      a.copy(k.pos).sub(c); if (d < 0.40 + k.r && a.dot(k.v) < 0) this.bat(k, c, 0.22); k.spin.multiplyScalar(Math.exp(-dt * 0.35 * Math.max(0, k.spin.length() - 0.35))); k.pos.addScaledVector(k.v, dt); const w = k.spin.length(); if (w > 1e-3) k.mesh.quaternion.premultiply(q.setFromAxisAngle(b.copy(k.spin).divideScalar(w), w * dt));
      k.hide.value = 1 - smooth(0, 3, k.life) * (1 - smooth(2.7, 4.3, d)); k.mesh.visible = k.hide.value < 0.995; k.mesh.position.copy(k.pos); if (k.life > 6 && d > 4.4) { k.on = false; k.mesh.visible = false; k.wait = 5 + Math.random() * 6; }
    }
  }
}
