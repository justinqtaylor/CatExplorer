import * as THREE from 'three';

// A red ribbon of cloth, as long as a hand and a half. It is held at one or two places and hangs, flutters or lies as it likes: a row of points that keep their distance, and the cloth between them.
// Such a ribbon is tied to every pin that must not be forgotten. One of them flutters in front of an air vent in the hold (inquiry.js).

const V = THREE.Vector3, N = 11, LONG = 0.32, WIDE = 0.034, GAP = LONG / N, a = new V(), b = new V(), c = new V(), d = new V();

/** What it looks like: the name of the shuttle along it, twice, and a seam on both sides */
function cloth(text, r) {
  const e = document.createElement('canvas'), H = 768, W = 80; e.width = W; e.height = H; const x = e.getContext('2d'); x.fillStyle = '#b0160f'; x.fillRect(0, 0, W, H); for (let i = 0; i < H; i += 3) { x.fillStyle = `rgba(${i % 2 ? '255,190,170' : '60,0,0'},.05)`; x.fillRect(0, i, W, 1.4); } x.strokeStyle = 'rgba(70,4,2,.55)'; x.lineWidth = 2; x.setLineDash([7, 5]); for (const k of [6, W - 6]) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, H); x.stroke(); }
  x.translate(W / 2, H / 2); x.rotate(Math.PI / 2); x.fillStyle = '#f4ebe0'; x.font = '700 46px Arial, Helvetica, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const k of [-0.17, 0.27]) x.fillText(text, k * H, 3); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); return t;
}

export class Ribbon {
  /** wide: across the cloth, where it is held. wind: (place, time, how far down, out) => meters per second. balls: what it lies against instead of going through it, places with a radius r */
  constructor(level, text) {
    this.level = level; this.p = []; this.q = []; for (let i = 0; i <= N; i++) { this.p.push(new V(0, -i * GAP, 0)); this.q.push(new V(0, -i * GAP, 0)); } this.pins = []; this.wide = new V(1, 0, 0); this.wind = null; this.floor = -99; this.balls = null; this.t = Math.random() * 9; this.k = 1; this.size = 1; /* how much of it there is to see */
    const g = (this.g = new THREE.BufferGeometry()), uv = [], ix = []; for (let i = 0; i <= N; i++) { uv.push(0, 1 - i / N, 1, 1 - i / N); if (i < N) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new V(), LONG);
    this.m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: cloth(text, level.game.renderer), roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.7 })); this.m.userData.noWall = true; this.m.name = 'ribbon'; const m = this.m.material; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D( map, vec2( gl_FrontFacing ? vMapUv.x : 1. - vMapUv.x, vMapUv.y ) );'); }; m.customProgramCacheKey = () => 'ship-ribbon'; /* it can be read from both sides */ level.scene.add(this.m);
  }
  get end() { return this.p[N]; }
  get last() { return N; }
  /** Who has it: [[which point, (out) => where in the world]]. It goes over there in so many seconds, or at once */
  hold(list, secs = 0) { this.pins = list.map(([i, at]) => [i, new V(), at, this.p[i].clone()]); this.k = secs ? 0 : 1; this.secs = secs; if (!secs && list.length) { const [i, at] = list[0]; a.copy(at(new V())).sub(this.p[i]); if (a.length() > 0.6) for (let j = 0; j <= N; j++) { this.p[j].add(a); this.q[j].copy(this.p[j]); } } }
  /** All of it at once somewhere else, hanging straight down from there, or lying along `way` */
  put(at, way = b.set(0, -1, 0)) { const w = way.clone().normalize(); this.p.forEach((p, i) => { p.copy(at).addScaledVector(w, i * GAP); this.q[i].copy(p); }); }
  update(dt, weight = 1) {
    if (!this.pins.length || !(dt > 0)) return; const { p, q, pins } = this, n = 3, h = Math.min(dt, 0.05) / n; if (this.k < 1) this.k = Math.min(1, this.k + dt / this.secs); const u = this.k * this.k * (3 - 2 * this.k); for (const k of pins) { k[2](k[1]); if (u < 1) k[1].lerpVectors(k[3], a.copy(k[1]), u); } const [i0, at0] = pins[0]; if (p[i0].distanceTo(at0) > 0.6) { a.copy(at0).sub(p[i0]); for (let i = 0; i <= N; i++) { p[i].add(a); q[i].add(a); } }
    for (let s = 0; s < n; s++) {
      this.t += h; for (let i = 0; i <= N; i++) { const o = p[i]; b.copy(o).sub(q[i]).divideScalar(h); if (b.lengthSq() > 36) b.setLength(6); q[i].copy(o); if (this.wind) this.wind(o, this.t, i / N, c); else c.set(Math.sin(this.t * 0.9 + i) * 0.03, 0, Math.cos(this.t * 0.7 + i) * 0.03); /* the air never stands quite still */ c.sub(b).multiplyScalar(1 - Math.exp(-7.5 * h)); b.add(c); b.y -= 9.8 * weight * h; o.addScaledVector(b, h); }
      for (let k = 0; k < 7; k++) {
        const gap = GAP * this.size; for (const [i, at] of pins) p[i].copy(at); for (let i = 0; i < N; i++) this.#keep(p[i], p[i + 1], gap, 1, i, i + 1); for (let i = 0; i < N - 1; i++) { const l = p[i].distanceTo(p[i + 2]); if (l < gap * 1.75) this.#keep(p[i], p[i + 2], gap * 1.75, 0.18, i, i + 2); }
        for (let i = 0; i <= N; i++) { if (p[i].y < this.floor + 0.004) { p[i].y = this.floor + 0.004; q[i].lerp(p[i], 0.5); } for (const B of this.balls || []) { a.copy(p[i]).sub(B); const l = a.length(); if (l < B.r && l > 1e-4) p[i].addScaledVector(a, B.r / l - 1); } }
      } for (const [i, at] of pins) p[i].copy(at);
    } this.#shape();
  }
  #held(i) { for (const k of this.pins) if (k[0] === i) return true; return false; }
  #keep(o, u, l, k, i, j) { a.copy(u).sub(o); const m = a.length() || 1e-5, f = ((m - l) / m) * k, x = this.#held(i) ? 0 : this.#held(j) ? 1 : 0.5; o.addScaledVector(a, f * x); u.addScaledVector(a, -f * (1 - x)); }
  /** The cloth: across it stays as it is held, and turns a little further down */
  #shape() {
    const { p } = this, P = this.g.attributes.position, M = this.g.attributes.normal, o = this.m.position.copy(p[N >> 1]), w = c.copy(this.wide), sway = this.wind ? 0.9 : 0.25; for (let i = 0; i <= N; i++) {
      const t = a.copy(p[Math.min(N, i + 1)]).sub(p[Math.max(0, i - 1)]).normalize(); w.addScaledVector(t, -w.dot(t)); if (w.lengthSq() < 1e-6) w.set(t.z, 0, -t.x); w.normalize(); const e = d.crossVectors(t, w), k = Math.sin(this.t * 2.3 - i * 0.35) * sway * (i / N), s = Math.sin(k), C = Math.cos(k), wx = w.x * C + e.x * s, wy = w.y * C + e.y * s, wz = w.z * C + e.z * s, nx = e.x * C - w.x * s, ny = e.y * C - w.y * s, nz = e.z * C - w.z * s, r = WIDE / 2;
      for (const m of [0, 1]) { const f = m ? r : -r, j = i * 2 + m; P.setXYZ(j, p[i].x - o.x + wx * f, p[i].y - o.y + wy * f, p[i].z - o.z + wz * f); M.setXYZ(j, nx, ny, nz); }
    } P.needsUpdate = M.needsUpdate = true;
  }
}
