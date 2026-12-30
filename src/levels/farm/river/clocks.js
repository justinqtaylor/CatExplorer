import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, rng, smooth, TAU } from '../../../core/util.js';
import { GLSL_WIND, shared, swayMaterial } from '../../../world/materials.js';
import { scatter } from '../../../world/plants.js';
import { FAR, Thing } from './thing.js';

// Dandelions gone to seed, on the open ground left of the gate. Whoever runs through them sends the seeds off with the wind; after a while there are new ones.

const V = THREE.Vector3, tmp = new V();
/** The middle of the patch, how wide it is, how many there are. A stalk is TALL high before it is made bigger or smaller, and leans over by BENT; SWAY is how far the wind moves it. */
const AT = [94, -21], R = 8, N = 300, TALL = 0.34, BENT = 0.03, SWAY = 0.32, BALL = 0.052;
/** Seeds in one head, and how many can be in the air at the same time. */
const EACH = 13, POOL = 900;

export class Clocks extends Thing {
  constructor(level) {
    super(level, 'clocks', ...AT); const G = rng(2026), H = level.heightAt, C = (x, z, c) => level.terrain.coverAt(x, z, c), list = [], young = []; let n = 0;
    // Close together in some places, one by one in others
    const knots = Array.from({ length: 9 }, () => { const a = G() * TAU, r = Math.sqrt(G()) * R * 0.75; return [AT[0] + Math.cos(a) * r, AT[1] + Math.sin(a) * r, G.range(1, 2.4)]; });
    while (list.length < N && n++ < 6000) { const k = G() < 0.72 ? G.pick(knots) : [...AT, R], a = G() * TAU, r = (G() + G()) * 0.6 * k[2], x = k[0] + Math.cos(a) * r, z = k[1] + Math.sin(a) * r; if (C(x, z, 2) > 0.1 || list.some((o) => Math.hypot(o.x - x, o.z - z) < 0.13)) continue; list.push({ x, z, y: H(x, z) - 0.01, s: G.range(0.72, 1.22) }); }
    for (let i = 0; i < 130; i++) { const a = G() * TAU, r = Math.sqrt(G()) * R * 1.25, x = AT[0] + Math.cos(a) * r, z = AT[1] + Math.sin(a) * r; if (C(x, z, 2) < 0.1) young.push({ x, z, y: H(x, z) - 0.01, s: G.range(0.7, 1.1), ry: G() * TAU, rx: G.range(-0.2, 0.2), rz: G.range(-0.2, 0.2) }); }
    this.list = list; const mat = swayMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), SWAY, 'flower', true, 1.2), mesh = (m) => { level.scene.add(m); return m; };
    this.parts = [mesh(scatter(stalk(), mat, list, { cast: false })), mesh(scatter(flower(), mat, young, { cast: false }))];

    const quad = (count, names) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = count; for (const [k, a] of Object.entries(names)) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4)); return g; };
    const look = (map, vertexShader, fragmentShader) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, uSun: shared.uSun, uMap: { value: map } }, vertexShader: GLSL_WIND + vertexShader, fragmentShader });
    // The heads: a picture of the ball, always turned to the camera, exactly where the tip of its stalk is
    const at = new Float32Array(list.length * 4), how = (this.how = new Float32Array(list.length * 4)); list.forEach((o, i) => { at.set([o.x, o.y, o.z, o.s], i * 4); how.set([1, G(), 0, 0], i * 4); o.up = true; o.t = 0; });
    this.heads = mesh(new THREE.Mesh(quad(list.length, { aAt: at, aHow: how }), look(ball(), `
      uniform vec3 uSun; attribute vec4 aAt, aHow; varying vec2 vQ; varying vec3 vL; varying float vR;
      void main(){ vec3 top = vec3(${BENT.toFixed(3)}, ${TALL.toFixed(3)}, 0.); vec2 w = windAt(aAt.xz + top.xz*.6);
        top.xz += w*top.y*${SWAY.toFixed(2)}; top.y += sin(uTime*2.6 + ${(BENT * 2.3).toFixed(3)})*top.y*${(SWAY * 0.3).toFixed(4)};
        float r = ${BALL.toFixed(3)}*aAt.w*aHow.x*(.85 + aHow.y*.3); vec4 m = viewMatrix*vec4(aAt.xyz + top*aAt.w, 1.);
        vL = (viewMatrix*vec4(uSun, 0.)).xyz; float a = aHow.y*6.28; vQ = position.xy; vR = a; m.xy += position.xy*r; m.z += r*.7; gl_Position = projectionMatrix*m; }`, `
      uniform sampler2D uMap; varying vec2 vQ; varying vec3 vL; varying float vR;
      void main(){ float d = dot(vQ, vQ); if (d > 1.) discard; float c = cos(vR), s = sin(vR); vec4 t = texture2D(uMap, mat2(c, s, -s, c)*vQ*.5 + .5); if (t.r < .02) discard;
        float l = dot(normalize(vL), vec3(vQ, sqrt(1. - d)))*.5 + .5; vec3 col = mix(vec3(.34,.38,.42), vec3(1.05,1.02,.92), l*l*.75 + .25*l); col = mix(col, vec3(.30,.22,.13), t.g*.8);
        gl_FragColor = vec4(col, min(1., t.r*1.25)); }`))); this.heads.renderOrder = 3;
    // The seeds in the air. Each knows where and when it set out, the rest is worked out while it is drawn
    this.from = new Float32Array(POOL * 4).fill(-999); this.way = new Float32Array(POOL * 4); this.next = 0;
    this.seeds = mesh(new THREE.Mesh(quad(POOL, { aFrom: this.from, aWay: this.way }), look(seed(), `
      attribute vec4 aFrom, aWay; varying vec2 vQ; varying float vA;
      void main(){ float t = uTime - aFrom.w, life = 4.5 + aWay.w*4.; if (t < 0. || t > life) { gl_Position = vec4(2.,2.,2.,1.); vA = 0.; vQ = vec2(0.); return; }
        float k = 1. - exp(-t*2.6), h = aWay.w*40., slow = t - (1. - exp(-t*1.1))/1.1; vec3 p = aFrom.xyz + aWay.xyz*k*.42;
        p.xz += vec2(.82,-.58)*slow*(.75 + aWay.w*.75) + vec2(sin(t*1.7 + h), cos(t*1.3 + h*2.))*.10*k; p.y += slow*(.30 + .32*sin(h*3.)) + sin(t*2.1 + h)*.05*k;
        float a = sin(t*1.9 + h)*.45 + aWay.x*.5*exp(-t*2.), c = cos(a), s = sin(a), r = .029*(.8 + aWay.w*.5); vec4 m = viewMatrix*vec4(p, 1.);
        m.xy += mat2(c, s, -s, c)*position.xy*r; vQ = position.xy*.5 + .5; vA = smoothstep(0., .12, t)*(1. - smoothstep(life - 1.6, life, t)); gl_Position = projectionMatrix*m; }`, `
      uniform sampler2D uMap; varying vec2 vQ; varying float vA;
      void main(){ vec4 t = texture2D(uMap, vQ); float a = max(t.r, t.g)*vA*1.1; if (a < .02) discard; gl_FragColor = vec4(mix(vec3(1.05,1.03,.96), vec3(.26,.18,.10), step(t.r, t.g)), min(a, 1.)); }`))); this.seeds.renderOrder = 6;
    const y = H(...AT); for (const m of [this.heads, this.seeds]) { m.geometry.boundingSphere = new THREE.Sphere(new V(AT[0], y, AT[1]), R + (m === this.seeds ? 14 : 5)); m.userData.noWall = true; } this.y = y; this.blown = 0; this.hush = 0; this.growing = false;
  }
  markers() { return [{ pos: new V(this.x, this.y + 0.5, this.z), label: 'Dandelion puffs' }]; }

  /** All of the seeds of one head, away from whoever came through it. */
  #blow(o, i, by, push) {
    o.up = false; o.t = this.level.time + 28 + Math.random() * 25; this.how[i * 4] = 0; this.dirty = true; const y = o.y + TALL * o.s, F = this.from, W = this.way;
    for (let k = 0; k < EACH; k++) { const q = (this.next = (this.next + 1) % POOL) * 4, a = Math.random() * TAU, u = Math.random() * 2 - 1, c = Math.sqrt(1 - u * u), dx = Math.cos(a) * c, dz = Math.sin(a) * c, r = BALL * o.s; F[q] = o.x + BENT * o.s + dx * r; F[q + 1] = y + u * r; F[q + 2] = o.z + dz * r; F[q + 3] = this.level.time + Math.random() * 0.1; W[q] = dx * 1.1 + push.x; W[q + 1] = 0.75 + u * 0.7 + Math.random() * 0.5; W[q + 2] = dz * 1.1 + push.z; W[q + 3] = Math.random(); }
    for (const k of ['aFrom', 'aWay']) this.seeds.geometry.attributes[k].needsUpdate = true;
    if (this.hush <= 0) { this.hush = 0.06; this.game.audio.hiss({ f0: 3600 + Math.random() * 1800, f1: 1900, t: 0.2, g: 0.03, q: 0.7 }); }
    if (by !== this.cat) return; this.blown++; if (this.blown === 2) this.pay(1, 'Poof!', tmp.set(o.x, y, o.z)); if (this.blown === 18) this.pay(2, 'Seeds everywhere', tmp.set(o.x, y, o.z));
  }
  /** Everything within `r` of x, z that still has its seeds. */
  #through(x, y, z, r, by, push) { for (let i = 0; i < this.list.length; i++) { const o = this.list[i]; if (o.up && Math.abs(o.x - x) < r && Math.abs(o.z - z) < r && Math.hypot(o.x - x, o.z - z) < r && y < o.y + TALL * o.s + 0.08 && y > o.y - 0.6) this.#blow(o, i, by, push); } }

  update(dt) {
    const off = this.off, near = off < FAR; if (this.near !== near) { this.near = near; this.seeds.visible = near; } if (!near) return; this.hush -= dt; const c = this.cat, t = this.level.time;
    if (off < R * 1.7 + 2) {
      const k = 0.16; if (c.speed > 0.3 || !c.grounded || c.host) this.#through(c.pos.x, (c.host?.rider || c).pos.y, c.pos.z, c.host ? 0.55 : 0.42, c, tmp.set(c.vel.x * k, 0, c.vel.z * k).clone()); if (c.swatT > 0.02) { const f = c.front(tmp, 0.5); this.#through(f.x, c.pos.y, f.z, 0.45, c, new V(Math.sin(c.yaw), 0, Math.cos(c.yaw))); }
      for (const q of shared.uPals.value) if (q.w > 0) this.#through(q.x, q.y, q.z, 0.32, null, tmp.set(0, 0, 0).clone());
    }
    // New ones, where nobody is standing
    this.wait = (this.wait || 0) - dt; if (this.wait < 0) { this.wait = 0.5; for (const o of this.list) if (!o.up && t > o.t && Math.hypot(o.x - c.pos.x, o.z - c.pos.z) > 3) { o.up = true; o.t = t; this.growing = true; } }
    if (this.growing) { this.growing = false; this.list.forEach((o, i) => { if (o.up && this.how[i * 4] < 1) { const u = clamp((t - o.t) / 4); this.how[i * 4] = Math.max(0.02, smooth(0, 1, u)); if (u < 1) this.growing = true; else this.how[i * 4] = 1; } }); this.dirty = true; }
    if (this.dirty) { this.dirty = false; this.heads.geometry.attributes.aHow.needsUpdate = true; }
  }
}

const paint = (g, c, up = 0.75) => { const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3), N = g.attributes.normal, v = new V(); for (let i = 0; i < n; i++) { k.toArray(a, i * 3); v.fromBufferAttribute(N, i).lerp(new V(0, 1, 0), up).normalize(); N.setXYZ(i, v.x, v.y, v.z); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
/** A stalk that leans a little, with the pale button the seeds sit on. */
function stalk() { const g = new THREE.CylinderGeometry(0.0032, 0.0042, TALL, 5, 5, true).translate(0, TALL / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + BENT * (p.getY(i) / TALL) ** 2); return mergeGeometries([paint(g, 0x7f8a4a), paint(new THREE.SphereGeometry(0.0085, 8, 6).scale(1, 0.75, 1).translate(BENT, TALL, 0), 0xd9d6bc), ...[0, 1, 2, 3, 4].map((i) => paint(new THREE.PlaneGeometry(0.005, 0.022).translate(0, -0.011, 0).rotateX(0.5).rotateY((i / 5) * TAU).translate(BENT, TALL - 0.003, 0), 0x6d7f3a))]); }
/** One that is still yellow, and its leaves flat on the ground. */
function flower() {
  const h = 0.24, l = [paint(new THREE.CylinderGeometry(0.003, 0.004, h, 5, 1, true).translate(0, h / 2, 0), 0x7f8a4a)]; for (const [n, r, tilt, y, c] of [[17, 0.03, 0.12, 0, 0xf5b800], [13, 0.021, 0.5, 0.003, 0xffc814], [8, 0.012, 0.95, 0.005, 0xf0a800]]) for (let i = 0; i < n; i++) l.push(paint(new THREE.PlaneGeometry(0.0062, r).translate(0, r / 2, 0).rotateX(-Math.PI / 2 + tilt).rotateY(((i + r * 30) / n) * TAU).translate(0, h + y, 0), c));
  for (let i = 0; i < 7; i++) { const s = new THREE.Shape(), k = 0.13 + (i % 3) * 0.02; s.moveTo(0, 0); for (let j = 1; j <= 5; j++) { s.lineTo(0.005 + j * 0.0042, (j / 6) * k + 0.004); s.lineTo(0.004 + j * 0.0018, (j / 6) * k + 0.01); } s.lineTo(0, k); for (let j = 5; j >= 1; j--) { s.lineTo(-0.004 - j * 0.0018, (j / 6) * k + 0.01); s.lineTo(-0.005 - j * 0.0042, (j / 6) * k + 0.004); } l.push(paint(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2 + 0.28).rotateY(i * 2.4), i % 2 ? 0x3f6a22 : 0x4c7a2a)); } return mergeGeometries(l);
}

const canvas = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; draw(g); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
/** The picture of the ball: how dense it is in red, the brown seeds in the middle in green. */
function ball() {
  return canvas(256, (g) => { const G = rng(7), n = 130, c = 128, Q = 96; g.lineWidth = 1; for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, X = Math.cos(a) * r, Z = Math.sin(a) * r, x = c + X * Q, v = c + y * Q, front = Z > 0 ? 1 : 0.5, turn = Math.atan2(y, X), flat = Math.max(0.12, Math.abs(Z));
    g.strokeStyle = `rgba(255,0,0,${0.2 * front})`; g.beginPath(); g.moveTo(c + X * 16, c + y * 16); g.lineTo(x, v); g.stroke(); g.strokeStyle = `rgba(255,0,0,${0.38 * front})`; for (let k = 0; k < 17; k++) { const b = (k / 17) * TAU + G() * 0.2, l = 27 * G.range(0.85, 1.05), e = Math.cos(b) * l * flat + 5 * r, f = Math.sin(b) * l; g.beginPath(); g.moveTo(x, v); g.lineTo(x + e * Math.cos(turn) - f * Math.sin(turn), v + e * Math.sin(turn) + f * Math.cos(turn)); g.stroke(); }
    g.strokeStyle = `rgba(190,190,0,${0.45 * front})`; g.lineWidth = 2.4; g.beginPath(); g.moveTo(c + X * 15, c + y * 15); g.lineTo(c + X * 27, c + y * 27); g.stroke(); g.lineWidth = 1; } });
}
/** One seed under its umbrella. */
function seed() {
  return canvas(64, (g) => { const G = rng(4); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,0,0,.75)'; g.beginPath(); g.moveTo(32, 24); g.lineTo(32, 50); g.stroke(); g.lineWidth = 1.3; for (let i = 0; i < 19; i++) { const a = -Math.PI / 2 + (i / 18 - 0.5) * 2.7, l = 25 * G.range(0.85, 1.1); g.strokeStyle = `rgba(255,0,0,${G.range(0.4, 0.8)})`; g.beginPath(); g.moveTo(32, 25); g.quadraticCurveTo(32 + Math.cos(a) * l * 0.5, 25 + Math.sin(a) * l * 0.62, 32 + Math.cos(a) * l, 25 + Math.sin(a) * l * 0.72 - 2); g.stroke(); } g.strokeStyle = 'rgba(0,255,0,1)'; g.lineWidth = 4; g.beginPath(); g.moveTo(32, 50); g.lineTo(32, 58); g.stroke(); });
}
