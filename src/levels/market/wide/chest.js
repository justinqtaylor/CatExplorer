import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth } from '../../../core/util.js';
import { patch } from '../../../world/materials.js';
import { sponge } from '../../beach/adrift/washed.js';
import { Toy } from '../../toy.js';
import { spot } from '../stalls.js';
import { stuff } from '../matter.js';
import { mesh } from '../tries.js';

// An old bridal chest behind one of the closed huts. The Saxons of Transylvania painted theirs with tulips, carnations and birds, with the year on it. This one has stood beside a stove for so long that it is black all over. With a wet sponge (levels/beach/adrift/washed.js) the soot comes off, just where she wipes.
// The soot is a small picture of its own, and the sponge rubs holes into it.

const V = THREE.Vector3, PI = Math.PI, a = new V(), b = new V(), W = 1.16, H = 0.50, D = 0.52, FOOT = 0.10, MW = 232, MH = 100, RUB = 15, ENOUGH = 0.9, IN = [W / 2 - 0.075, 0.055, H - 0.055];
/** Which hut it stands behind, and where there, counted from the middle of its back wall: to the side, and out */
const AT = { shop: 6, side: 0.05, out: 0.42 };

/** The front of it, as it was painted */
function front(cat) {
  const k = document.createElement('canvas'); k.width = 1160; k.height = 500; const g = k.getContext('2d'), R = rng(12);
  const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, oval = (x, y, rx, ry, c, t = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, t, 0, 7); g.fill(); };
  const leaf = (x, y, l, w, t, c) => { g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, -w, l, 0); g.quadraticCurveTo(l * 0.45, w, 0, 0); g.fill(); g.strokeStyle = 'rgba(240,230,190,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(6, 0); g.lineTo(l * 0.8, 0); g.stroke(); g.restore(); };
  const line = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); g.stroke(); };
  const red = '#b5342a', deep = '#7e1f1c', cream = '#efe2bd', gold = '#d29a35', green = '#5f8a4c', moss = '#48724a', blue = '#2c5a78';
  g.fillStyle = '#22404a'; g.fillRect(0, 0, 1160, 500); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},.022)`; g.fillRect(R() * 1160, R() * 500, 60 + R() * 220, 1 + R() * 2); }
  const tulip = (x, y, s, t) => {
    g.save(); g.translate(x, y); g.rotate(t); g.scale(s, s); for (const [d, c] of [[-16, deep], [16, deep], [0, red]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(d * 2.4 - 14, -8, d * 2 - 8, -46, d * 1.5, -62); g.bezierCurveTo(d * 2 + 8, -46, d * 2.4 + 14, -8, 0, 6); g.fill(); }
    g.fillStyle = gold; g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(0, -46, 5, 0); g.fill(); for (const d of [-14, 14]) line(cream, 2.5, d * 0.5, -4, d * 1.5, -26, d * 1.35, -46); g.restore();
  };
  const carnation = (x, y, r) => { for (let i = 0; i < 12; i++) leaf(x, y, r, r * 0.34, (i / 12) * 2 * PI, i % 2 ? cream : '#e6c9a0'); for (let i = 0; i < 8; i++) leaf(x, y, r * 0.62, r * 0.24, (i / 8) * 2 * PI + 0.3, red); dot(x, y, r * 0.2, gold); };
  const panel = (x, w) => {
    g.fillStyle = '#e4d5ab'; g.beginPath(); g.moveTo(x + 34, 44); g.lineTo(x + w - 34, 44); g.quadraticCurveTo(x + w - 30, 74, x + w, 80); g.lineTo(x + w, 420); g.quadraticCurveTo(x + w - 30, 426, x + w - 34, 456); g.lineTo(x + 34, 456); g.quadraticCurveTo(x + 30, 426, x, 420); g.lineTo(x, 80); g.quadraticCurveTo(x + 30, 74, x + 34, 44); g.fill(); g.strokeStyle = red; g.lineWidth = 7; g.stroke();
    g.save(); g.clip(); for (let i = 0; i < 200; i++) { g.fillStyle = 'rgba(120,80,30,.035)'; g.fillRect(x + R() * w, 40 + R() * 420, 30 + R() * 90, 2); } g.restore();
  };
  const bunch = (x) => {
    g.fillStyle = blue; g.beginPath(); g.moveTo(x - 30, 390); g.quadraticCurveTo(x - 52, 432, x - 22, 440); g.lineTo(x + 22, 440); g.quadraticCurveTo(x + 52, 432, x + 30, 390); g.fill(); line(cream, 4, x - 38, 412, x, 422, x + 38, 412); g.fillStyle = gold; g.fillRect(x - 34, 384, 68, 9);
    line(green, 7, x, 386, x, 250, x, 158); for (const s of [-1, 1]) { line(green, 6, x, 360, x + s * 70, 320, x + s * 78, 236); line(green, 5, x, 380, x + s * 96, 372, x + s * 104, 334); const t = (r) => (s > 0 ? r : PI - r); leaf(x, 330, 74, 15, t(-0.75), green); leaf(x, 280, 62, 13, t(-0.95), moss); leaf(x + s * 74, 272, 40, 10, t(-0.2), green); leaf(x + s * 40, 372, 46, 10, t(0.5), moss); tulip(x + s * 80, 238, 1.05, s * 0.28); tulip(x + s * 106, 336, 0.72, s * 0.7); } carnation(x, 124, 56);
  };
  for (const x of [50, 420, 790]) panel(x, 320); bunch(210); bunch(950);
  // In the middle: the year, two birds, and between them somebody with four paws
  g.fillStyle = deep; g.font = '700 50px Georgia, serif'; g.textAlign = 'center'; g.fillText('18', 490, 118); g.fillText('47', 670, 118); carnation(580, 104, 38);
  const tabby = cat === 'tabby', [fur, one, two] = tabby ? ['#828a99', '#3d414d', '#cfd1d6'] : ['#f2ead6', '#c8742c', '#2b2320'], X = 580;
  line(fur, 20, X + 40, 392, X + 104, 396, X + 92, 330); line(tabby ? one : two, 20, X + 92, 334, X + 90, 318, X + 82, 308); g.fillStyle = fur; g.beginPath(); g.moveTo(X - 46, 400); g.bezierCurveTo(X - 66, 330, X - 40, 272, X - 30, 250); g.lineTo(X + 30, 250); g.bezierCurveTo(X + 40, 272, X + 66, 330, X + 46, 400); g.fill();
  for (const s of [-1, 1]) { g.fillStyle = tabby ? fur : s < 0 ? one : two; g.beginPath(); g.moveTo(X + s * 46, 208); g.lineTo(X + s * 42, 158); g.lineTo(X + s * 12, 182); g.fill(); g.fillStyle = '#d99a8c'; g.beginPath(); g.moveTo(X + s * 39, 194); g.lineTo(X + s * 37, 170); g.lineTo(X + s * 22, 182); g.fill(); } oval(X, 218, 48, 42, fur);
  if (tabby) { for (const y of [300, 326, 352, 378]) for (const s of [-1, 1]) line(one, 7, X + s * 52, y, X + s * 36, y + 4, X + s * 22, y - 4); for (const d of [-12, 0, 12]) line(one, 5, X + d, 180, X + d, 190, X + d * 0.8, 200); oval(X, 318, 17, 44, two); }
  else { g.save(); g.beginPath(); g.ellipse(X, 218, 48, 42, 0, 0, 7); g.clip(); g.fillStyle = one; g.fillRect(X - 50, 170, 36, 54); g.fillStyle = two; g.fillRect(X + 14, 170, 40, 52); g.restore(); oval(X - 34, 338, 17, 32, one, 0.1); oval(X + 34, 306, 15, 28, two, -0.2); }
  for (const s of [-1, 1]) { oval(X + s * 19, 214, 10, 8, '#7f9a34'); oval(X + s * 19, 214, 3.2, 8, '#15120f'); for (const d of [-5, 3]) line('#8b7a5a', 2, X + s * 14, 232 + d * 0.5, X + s * 44, 230 + d, X + s * 64, 226 + d * 2.4); oval(X + s * 20, 400, 21, 11, tabby ? two : fur); g.strokeStyle = 'rgba(60,40,20,.5)'; g.lineWidth = 2; g.stroke(); }
  g.fillStyle = '#c56b5c'; g.beginPath(); g.moveTo(X - 6, 226); g.lineTo(X + 6, 226); g.lineTo(X, 234); g.fill(); line('#5a4030', 3, X - 11, 240, X - 4, 244, X, 235, X + 4, 244, X + 11, 240);
  for (const s of [-1, 1]) {
    line(green, 4, X + s * 138, 420, X + s * 140, 330, X + s * 118, 302); leaf(X + s * 136, 366, 30, 8, s > 0 ? -2.4 : -0.7, green); g.save(); g.translate(X + s * 116, 262); g.scale(-s, 1); g.fillStyle = blue; g.beginPath(); g.moveTo(34, -12); g.bezierCurveTo(22, -38, -6, -28, -10, -8); g.quadraticCurveTo(-30, 8, -38, 40); g.quadraticCurveTo(-4, 34, 12, 20); g.quadraticCurveTo(28, 8, 34, -12); g.fill(); oval(4, 2, 17, 9, red, 0.6);
    g.fillStyle = gold; g.beginPath(); g.moveTo(32, -18); g.lineTo(47, -12); g.lineTo(32, -8); g.fill(); dot(20, -16, 3.4, cream); g.restore();
  }
  for (const x of [30, 395, 765, 1130]) for (let y = 60; y < 460; y += 40) { dot(x, y, 6, gold); dot(x, y + 20, 3.4, cream); } const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class Chest extends Toy {
  exit = 'Enough for now';
  constructor(level) {
    super(level, 'chest'); const L = level, [x, z, yaw, , d] = L.world.mark.shops[AT.shop], at = spot({ x, y: 0, z, yaw: yaw + PI }, AT.side, 0, d / 2 + AT.out); at.y = L.physics.ground(at.x, at.z, 0.6).y; const m = (this.m = { x: at.x, y: at.y, z: at.z, yaw: yaw + PI }), g = (this.g = new THREE.Group()), wood = stuff(4, { color: 0x3a2b22, gloss: 0.1, scale: 1 }), dark = stuff(4, { color: 0x241b16, gloss: 0.1, scale: 1.4 }), box = (w, h, q) => new THREE.BoxGeometry(w, h, q); g.position.copy(at); g.rotation.y = m.yaw; L.scene.add(g);
    for (const s of [-1, 1]) for (const e of [-1, 1]) g.add(mesh(box(0.1, FOOT + 0.02, 0.1), dark, [s * (W / 2 - 0.07), FOOT / 2, e * (D / 2 - 0.07)])); g.add(mesh(box(W, H, D - 0.05), wood, [0, FOOT + H / 2, -0.015]), mesh(box(W + 0.05, 0.035, D + 0.05), dark, [0, FOOT + 0.01, 0]), mesh(box(W + 0.06, 0.04, D + 0.07), dark, [0, FOOT + H + 0.02, 0]), mesh(box(W + 0.02, 0.05, D + 0.02), wood, [0, FOOT + H + 0.065, 0]));
    const iron = new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: 0.6, metalness: 0.6 }); for (const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.055, 0.008, 7, 18, PI), iron, [s * (W / 2 + 0.008), FOOT + H * 0.6, 0], [PI, PI / 2, 0]));
    // The soot: opaque where it still lies
    const c = (this.mask = document.createElement('canvas')); c.width = MW; c.height = MH; this.q = c.getContext('2d', { willReadFrequently: true }); this.q.fillStyle = '#fff'; this.clean = L.game.noted('chest'); if (!this.clean) this.q.fillRect(0, 0, MW, MH); const t = (this.tex = new THREE.CanvasTexture(c)); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    const face = patch(new THREE.MeshStandardMaterial({ map: front(L.game.settings?.cat), roughness: 0.55 }), { key: 'chestfront', uniforms: { uSoot: { value: t } }, fragHead: 'uniform sampler2D uSoot; float soot;', frag: { map_fragment: 'soot = smoothstep(.12, .8, texture2D(uSoot, vMapUv).a); float gr = fract(sin(dot(floor(vMapUv*vec2(300., 130.)), vec2(12.99, 78.2)))*43758.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.030, .025, .022)*(.8 + gr*.4) + diffuseColor.rgb*.035, soot*.985);', roughnessmap_fragment: 'roughnessFactor = mix(roughnessFactor, .95, soot);' } });
    g.add(mesh(new THREE.PlaneGeometry(W - 0.02, H - 0.02), face, [0, FOOT + H / 2, D / 2 - 0.035])); L.physics.addBox({ x: m.x, z: m.z, hx: W / 2, hz: D / 2, yaw: m.yaw, bottom: at.y, top: at.y + FOOT + H + 0.09 }).foot = 'hard'; this.#light(iron, m); this.pos = spot(m, 0, 0.35, D / 2, new V()); this.t = 0; if (L.game.pockets.has('sponge') && !this.clean) this.#sponge();
  }
  /** Somebody has left a lantern in the snow beside it: nobody would find a black chest in the dark. Its light is the one lamp of this market that may stand anywhere, see #fires in index.js */
  #light(iron, m) {
    const at = spot(m, -0.86, 0, D / 2 + 0.34), y = this.level.physics.ground(at.x, at.z, 0.8).y - m.y, g = new THREE.Group(), box = (w, h, d, x, yy, z) => g.add(mesh(new THREE.BoxGeometry(w, h, d), iron, [x, yy, z])); g.position.set(-0.86, y, D / 2 + 0.34); g.rotation.y = 0.5; this.g.add(g); box(0.15, 0.02, 0.15, 0, 0.012, 0); box(0.15, 0.014, 0.15, 0, 0.235, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.010, 0.22, 0.010, a * 0.063, 0.125, b * 0.063); g.add(mesh(new THREE.ConeGeometry(0.105, 0.075, 4).rotateY(PI / 4), iron, [0, 0.279, 0]), mesh(new THREE.TorusGeometry(0.034, 0.0045, 6, 18), iron, [0, 0.345, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.09, 12), new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.6, emissive: 0xd98a3a, emissiveIntensity: 0.6 }), [0, 0.066, 0]), mesh(new THREE.SphereGeometry(0.016, 10, 8).scale(1, 2.1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5, 1.6) }), [0, 0.145, 0])); this.lantern = spot(m, -0.86, y + 0.17, D / 2 + 0.34, new V()); this.level.physics.addBox({ x: at.x, z: at.z, hx: 0.08, hz: 0.08, yaw: m.yaw, bottom: m.y + y - 0.1, top: m.y + y + 0.3 });
  }
  #sponge() { this.s = sponge(); this.s.scale.setScalar(0.78); this.s.visible = false; this.g.add(this.s); }
  target(p) {
    if (this.clean || !this.game.pockets.has('sponge') || !p.grounded) return null; const q = this.#in(p.pos); if (q.z < D / 2 || q.z > D / 2 + 1.25 || Math.abs(q.x) > W / 2 + 0.4 || Math.abs(q.y) > 0.5) return null; return { pos: this.pos, label: this.begun ? 'Go on wiping' : 'Wipe the sooty chest with the sponge', range: 1.9, act: () => this.#start(p) };
  }
  #in(w) { const s = Math.sin(this.m.yaw), c = Math.cos(this.m.yaw), dx = w.x - this.m.x, dz = w.z - this.m.z; return b.set(dx * c - dz * s, w.y - this.m.y, dx * s + dz * c); }
  #start(p) { if (!this.s) this.#sponge(); const q = this.#in(p.pos); this.t = 0; this.from = p.pos.clone(); this.x = clamp(q.x, -IN[0], IN[0]); this.cx = this.x - 0.2; this.y = 0.22; this.vx = this.vy = 0; p.attach(this); this.s.visible = true; this.view = { yaw: this.m.yaw + 0.8, pitch: 0.24, dist: 1.55, look: spot(this.m, 0, 0.42, D / 2 + 0.25) }; }
  control(dt, p, input, mv) {
    const G = this.game, m = this.m, t = (this.t += dt), c = Math.cos(m.yaw), s = Math.sin(m.yaw), L = this.level, wet = smooth(0.35, 0.6, t) * (1 - smooth(0.95, 1.15, t)), on = t > 1.2 && !this.clean;
    // First into the snow with it, so that it is wet
    if (t > 0.45 && !this.dipped) { this.dipped = true; G.audio.rustle(0.25); G.particles.splash(spot(m, this.x, 0.05, D / 2 + 0.2, a), 4); this.s.material.color.setScalar(0.72); if (!this.told) { this.told = true; G.hud.hint('W, A, S and D move the sponge', 4); } }
    this.vx = damp(this.vx, on ? (mv.x * c - mv.z * s) * 0.72 : 0, 9, dt); this.vy = damp(this.vy, on ? input.move.y * 0.55 : 0, 9, dt); const ox = this.x, oy = this.y; this.x = clamp(this.x + this.vx * dt, -IN[0], IN[0]); this.y = clamp(this.y + this.vy * dt, IN[1], IN[2]); const went = Math.hypot(this.x - ox, this.y - oy), rub = Math.sin(t * 17) * 0.008 * clamp(went / Math.max(dt, 1e-3) / 0.3);
    if (on && went > 0) { this.#rub(ox, oy, this.x, this.y); if ((this.sq = (this.sq || 0) - went) < 0) { this.sq = 0.16; G.audio.hiss({ f0: 900 + Math.random() * 300, f1: 1500, t: 0.17, g: 0.05, q: 0.9 }); } if (Math.random() < dt * 9) { const q = spot(m, this.x, FOOT + this.y - 0.05, D / 2 + 0.03, a); G.particles.emit({ x: q.x, y: q.y, z: q.z, g: -6, vy: 0, life: 0.45, size: 0.011, r: 0.10, gr: 0.09, b: 0.08, a: 0.9 }); } }
    this.s.position.set(this.x + rub, (FOOT + this.y) * (1 - wet) + 0.05 * wet, D / 2 + 0.035 + 0.13 * wet); this.s.rotation.set(PI / 2, this.x * 3 + rub * 12, 0); this.cx = damp(this.cx, clamp(this.x - 0.2, -W / 2, W / 2 - 0.1), 7, dt); const to = spot(m, this.cx, 0, D / 2 + (this.y > 0.2 ? 0.36 : 0.44), a); to.y = L.physics.ground(to.x, to.z, m.y + 0.4).y; p.pos.lerpVectors(this.from, to, smooth(0, 0.4, t)); p.yaw = dampAngle(p.yaw, m.yaw + PI, 9, dt);
    p.pose = t < 0.35 ? 'stand' : wet > 0.3 ? 'stalk' : this.y > 0.30 ? 'scratch' : this.y > 0.14 ? 'ledge' : 'stand'; p.hostSpeed = Math.abs(this.vx) > 0.1 ? Math.abs(this.vx) : 0; p.grounded = true; p.happy = Math.max(p.happy, 0.4); if (on && (this.look = (this.look || 0) - dt) < 0) { this.look = 0.5; if (this.#open() > ENOUGH) this.#done(p); }
    if (this.clean ? (this.end += dt) > 2.4 : t > 0.8 && (input.hit('jump') || input.hit('act'))) { p.pos.y = to.y; p.vel.set(0, 0, 0); return false; } return true;
  }
  /** Rubs a soft stroke into the soot */
  #rub(x0, y0, x1, y1) {
    const q = this.q, X = (x) => (x / (W - 0.02) + 0.5) * MW, Y = (y) => (1 - (y - 0.01) / (H - 0.02)) * MH, n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.02)); q.globalCompositeOperation = 'destination-out';
    for (let i = 1; i <= n; i++) { const x = X(x0 + ((x1 - x0) * i) / n), y = Y(y0 + ((y1 - y0) * i) / n), g = q.createRadialGradient(x, y, RUB * 0.45, x, y, RUB); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = g; q.fillRect(x - RUB, y - RUB, RUB * 2, RUB * 2); } q.globalCompositeOperation = 'source-over'; this.tex.needsUpdate = true; this.begun = true;
  }
  /** How much of the painting can be seen */
  #open() { const d = this.q.getImageData(0, 0, MW, MH).data; let n = 0, all = 0; for (let i = 3; i < d.length; i += 28) { all++; if (d[i] < 120) n++; } return n / all; }
  #done(p) { const G = this.game; this.clean = true; this.end = 0; this.fade = 1; G.note('chest'); p.happy = 4; G.audio.trill(); G.treat(8, 'So that was under it', this.pos); G.particles.sparkle(spot(this.m, 0, 0.4, D / 2 + 0.1, a), 18, [2.2, 1.9, 1.2], 0.5); }
  released() { if (this.s) { this.s.visible = false; this.s.material.color.setScalar(1); } this.dipped = false; this.view = null; }
  /** What is left in the corners goes by itself */
  update(dt) { if (!(this.fade > 0)) return; this.fade -= dt * 0.8; const q = this.q; q.globalCompositeOperation = 'destination-out'; q.fillStyle = 'rgba(0,0,0,.09)'; q.fillRect(0, 0, MW, MH); if (this.fade <= 0) q.clearRect(0, 0, MW, MH); q.globalCompositeOperation = 'source-over'; this.tex.needsUpdate = true; }
}
