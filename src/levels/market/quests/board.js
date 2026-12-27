// The notice board at the way in. Whoever needs something and cannot leave the stall has pinned a note to it, so all the quests hang here side by side. She sits down in front of it, and the list opens at what is still free.
import * as THREE from 'three';
import { dampAngle, smooth } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { stuff } from '../matter.js';
import { spot } from '../stalls.js';
import { mesh, patch } from '../tries.js';

const V = THREE.Vector3, PI = Math.PI, AT = { x: 55.0, z: -18.62, yaw: 0.3 }, W = 0.98, H = 0.78, Y = 1.12, NEW = 'm_new';
/** A sheet of paper with a few lines in somebody's hand. n: which one */
function sheets(n) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), R = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); }, s = 256; for (let i = 0; i < n; i++) {
    const ox = (i % 4) * s, oy = Math.floor(i / 4) * s; x.save(); x.beginPath(); x.rect(ox, oy, s, s); x.clip(); x.fillStyle = ['#e9dfc4', '#efe8d6', '#ddd0ae', '#e6e2d8', '#d9c79c'][Math.floor(R(i, 1) * 5)]; x.fillRect(ox, oy, s, s); for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(110,80,40,${R(i, k + 9) * 0.05})`; x.fillRect(ox + R(i, k) * s, oy + R(k, i) * s, 30 * R(k, 3), 20 * R(k, 5)); }
    x.strokeStyle = ['#2b2a35', '#23324f', '#4a1f1a', '#2b2a35'][i % 4]; x.lineCap = 'round'; const lines = 4 + Math.floor(R(i, 2) * 3); for (let l = 0; l < lines; l++) { const y = oy + 52 + l * 32; let u = ox + 26; x.lineWidth = l ? 2.4 : 4.2; const end = ox + s - 26 - (l === lines - 1 ? 90 : R(i, l) * 34); while (u < end) { const w = 14 + R(u, l) * 30; x.beginPath(); x.moveTo(u, y); for (let q = 0; q < w; q += 5) x.quadraticCurveTo(u + q + 1, y - (R(u + q, i) > 0.75 ? 17 : 8) * (l ? 1 : 1.4), u + q + 5, y + (R(q, u) > 0.85 ? 7 : 0)); x.stroke(); u += w + 11; } } x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, side: THREE.DoubleSide });
}
/** The word on the plank above it: notices */
function title() { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#f4e6c0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 60px Georgia, serif'; x.letterSpacing = '10px'; x.fillText('ANUNȚURI', 261, 52); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1 }); }
function makeBoard(n) {
  const o = new THREE.Group(), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), dark = stuff(6, { color: 0x5a4632, gloss: 0.15, scale: 0.8 }), plank = stuff(5, { color: 0xa88658, gloss: 0.12, scale: 0.9 }), snow = stuff(10, { color: 0xf6f8ff, gloss: 0, scale: 1.6, relief: 0.8 });
  for (const s of [-1, 1]) { o.add(mesh(box(0.075, 1.86, 0.075), dark, [s * (W / 2 + 0.02), 0.93, 0]), mesh(box(0.05, 0.05, 0.5), dark, [s * (W / 2 + 0.02), 0.1, 0])); }
  for (let i = 0; i < 6; i++) o.add(mesh(box(W - 0.03, H / 6 - 0.005, 0.022), plank, [Math.sin(i * 7) * 0.003, Y - H / 2 + (i + 0.5) * (H / 6), Math.sin(i * 5) * 0.002])); o.add(mesh(box(W - 0.02, 0.13, 0.03), dark, [0, Y + H / 2 + 0.085, 0.012]), mesh(new THREE.PlaneGeometry(0.72, 0.135), title(), [0, Y + H / 2 + 0.083, 0.029]));
  // A small roof of two boards, and the snow on it
  for (const s of [-1, 1]) { const a = mesh(box(W + 0.26, 0.022, 0.2), dark, [0, 1.865, s * 0.082], [s * 0.6, 0, 0]), b = mesh(box(W + 0.23, 0.03, 0.18), snow, [0, 1.89, s * 0.082], [s * 0.6, 0, 0]); o.add(a, b); }
  const m = sheets(n), pin = new THREE.SphereGeometry(0.0075, 8, 6), pins = [0xa3151b, 0x2f5a3a, 0xc79a3a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 })); for (let i = 0; i < n; i++) {
    const row = i % 3, col = Math.floor(i / 3), cols = Math.ceil(n / 3), u = -W / 2 + 0.1 + ((col + 0.5) * (W - 0.2)) / cols + Math.sin(i * 9.1) * 0.014, v = Y + H / 2 - 0.14 - row * 0.252 + Math.sin(i * 5.3) * 0.012, g = new THREE.PlaneGeometry(0.148, 0.19, 1, 6), P = g.attributes.position, U = g.attributes.uv; for (let k = 0; k < P.count; k++) { P.setZ(k, 0.016 * Math.max(0, 0.5 - (P.getY(k) / 0.19 + 0.5)) ** 2 * (1 + (i % 3))); U.setXY(k, ((i % 4) + 0.02 + U.getX(k) * 0.96) / 4, 1 - (Math.floor(i / 4) + 1 - 0.02 - U.getY(k) * 0.96) / 4); } g.computeVertexNormals();
    o.add(mesh(g, m, [u, v, 0.0145 + (i % 2) * 0.0015], [0, 0, Math.sin(i * 3.7) * 0.07]), mesh(pin, pins[i % 3], [u + 0.004, v + 0.082, 0.021])); }
  o.traverse((k) => { k.castShadow = true; }); return o;
}

export class Board extends Toy {
  constructor(level) {
    super(level, 'board'); const y = level.heightAt(AT.x, AT.z), M = { ...AT, y: 0 }; this.rest = 0; this.o = makeBoard(12); this.o.position.set(AT.x, y, AT.z); this.o.rotation.y = AT.yaw; const dark = patch(1.3, 0.5, 0.45); dark.position.set(AT.x, y + 0.012, AT.z); dark.rotation.y = AT.yaw; level.scene.add(this.o, dark);
    level.physics.addBox({ x: AT.x, z: AT.z, hx: W / 2 + 0.06, hz: 0.05, yaw: AT.yaw, top: y + 1.86, bottom: 0, tag: 'nocam' }); this.seat = spot(M, 0.22, 0, 0.92); this.seat.y = level.heightAt(this.seat.x, this.seat.z); this.yaw = AT.yaw + PI; this.out = AT.yaw; this.head = spot(M, 0, Y + y, 0.02); this.view = { yaw: AT.yaw + 0.1, pitch: 0.05, dist: 2.0, dip: 0.12, look: spot(M, 0.03, Y + y - 0.1, 0.1) };
    // Where to begin, for whoever has just come in: everything else hangs on it. Not for a cat that has already taken something on
    const G = this.game, N = () => G.noted('board'); this.stir = 0; level.log.add({ watch: true, first: true, id: 'notices', title: 'What is needed tonight', from: 'At the way in, next to the chimney cakes', about: 'Whoever needs something and cannot leave the stall has pinned a note to the board. All of it is written down in one place there.',
      begun: () => N() || G.noted(NEW), done: N, next: () => 'Sit down in front of the notice board and read what is on it', marks: () => [{ x: this.seat.x, z: this.seat.z, y: y + 1.6, near: 2, label: 'The notice board' }] });
  }
  markers() { return [{ pos: this.head, label: 'A notice board' }]; }
  target(p) { return this.rest > 0 || p.pos.distanceTo(this.seat) > 1.35 ? null : { pos: this.seat, label: 'Read the notices', range: 1.35, weight: 0.1, act: () => { this.from = p.pos.clone(); this.t = 0; this.read = false; this.level.errand.rest(p); p.attach(this); this.game.hud.hush(); } }; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.5, t); if (t < 0.6) { p.pos.lerpVectors(this.from, this.seat, u); p.pose = 'walk'; p.hostSpeed = u < 1 ? 1.2 : 0; } else { p.hostSpeed = 0; p.pose = 'sit'; } p.yaw = dampAngle(p.yaw, this.yaw, 8, dt); p.gaze = this.head;
    if (!this.read && t > 1.7) { this.read = true; const G = this.game, L = this.level.log; G.note('board'); G.pause('quests'); const q = L.offered[0]; if (q) G.menu.show('quests', { quest: q }); return true; } if (this.read && input.hit('act')) { this.t = 1; this.read = false; } return !(t > 0.8 && (mv.mag > 0.4 || input.hit('jump')));
  }
  released(p) { this.rest = 0.6; p.gaze = null; p.hostSpeed = 0; }
  update(dt) { const G = this.game; this.rest = Math.max(0, this.rest - dt); if (this.stir < 4 && G.state === 'play' && (this.stir += dt) > 3.5 && !G.noted('board') && !this.level.quests.list.some((q) => q.begun())) G.note(NEW); }
}
