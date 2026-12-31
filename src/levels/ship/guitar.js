import * as THREE from 'three';
import { hz } from '../../core/music.js';
import { Toy } from '../toy.js';
import { place } from './furnish.js';
import { DECK, P } from './plan.js';

// The guitar on the wall of the commons, behind the long table under the plants. It is part of the walls (tools/ship/commons.py); here are only its strings, and what they sound like.
// From the floor she jumps up and brushes over them with a paw. While the engines rest she just reaches out. Every time it is the next chord, and she goes down over the strings and then up again.

const V = THREE.Vector3, AT = place([2, P.hull - 0.08, -2.702], 'commons', 1.505), TILT = 0.16, CHORDS = [[43, 47, 50, 55, 59, 67], [40, 47, 52, 55, 59, 64], [36, 43, 48, 52, 55, 64], [38, 45, 50, 57, 62, 66]], SECS = 2.6;
/** One plucked string: noise that goes round and round and gets duller. `wire`: the one from the engine room, which rattles a little */
function pluck(c, m, wire) {
  const sr = c.sampleRate, n = Math.floor(sr * SECS), b = c.createBuffer(1, n, sr), d = b.getChannelData(0), T = sr / hz(m), N = Math.floor(T - 0.5), k = T - 0.5 - N, ring = new Float32Array(N + 1); let last = 0; for (let i = 0; i <= N; i++) { const r = Math.random() * 2 - 1; ring[i] = last = wire ? r : last * 0.45 + r * 0.55; }
  const keep = Math.pow(0.001, 1 / (hz(m) * (wire ? 1.7 : 2.9))); let i = 0, was = 0; for (let j = 0; j < n; j++) { const a = ring[i], e = ring[(i + 1) % (N + 1)], y = a + (e - a) * k; d[j] = y * Math.min(1, (n - j) / (sr * 0.2)); ring[i] = keep * 0.5 * (y + was); was = y; i = (i + 1) % (N + 1); if (wire && j < sr * 0.35) d[j] += Math.sign(y) * Math.max(0, Math.abs(y) - 0.16) * 0.5; } return b;
}

export class Guitar extends Toy {
  constructor(level) {
    super(level, 'guitar'); this.n = 0; this.t = 9; this.soon = 0; this.notes = new Map(); this.pos = new V(AT.x, AT.y, AT.z);
    const g = (this.g = new THREE.Group()); g.position.copy(this.pos); g.rotation.set(0, AT.yaw, 0); const tilt = new THREE.Group(); tilt.rotation.z = TILT; g.add(tilt); this.strings = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.66).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: 0xd9c9a4, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.position.set((i - 2.5) * 0.0085, 0.30, -0.004); m.userData.noWall = true; m.scale.x = 0.001; tilt.add(m); return { m, k: 0, w: 0.0036 - i * 0.0003 }; }); g.visible = false; level.scene.add(g);
  }
  target(p) {
    const f = p.host === this.level.drift.paddler; if ((p.host && !f) || this.t < 0.35 || Math.abs(p.pos.y - DECK.commons.y) > 3.2) return null; const d = f ? p.pos.distanceTo(this.pos) : Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z); if (d > (f ? 1.25 : 1.35)) return null;
    return { pos: this.pos, label: 'Strum the guitar', range: 2.2, weight: 0.1, act: () => this.reach(p, f) };
  }
  reach(p, floats) {
    this.t = 0; const dx = this.pos.x - p.pos.x, dz = this.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1, up = this.pos.y - 0.34 - p.pos.y; if (floats || up < 0.25) { p.swat(); this.soon = 0.12; return; }
    const vy = Math.min(7, Math.sqrt(38 * up)), T = vy / 19, k = Math.max(0, d - 0.42) / T; p.yaw = Math.atan2(dx, dz); p.vel.set((dx / d) * k, vy, (dz / d) * k); p.grounded = false; p.coyote = 0; p.air = 0; p.peak = p.pos.y; p.idle = 0; this.game.audio.jump(); this.soon = T * 0.82; this.paw = true;
  }
  strum() {
    const A = this.game.audio, c = A.ctx, up = this.n % 2, C = CHORDS[(this.n >> 1) % CHORDS.length]; this.n++; this.strings.forEach((s, i) => { s.k = 1 + (up ? 5 - i : i) * 0.03; }); this.level.crew.heeds?.(this.pos); if (!c) return; const out = c.createGain(), body = c.createBiquadFilter(); out.gain.value = 0.30; body.type = 'peaking'; body.frequency.value = 190; body.Q.value = 0.9; body.gain.value = 5; body.connect(out); out.connect(A.master); if (A.reverb) out.connect(A.reverb);
    C.forEach((m, i) => { const key = m + (i === 4 ? 'w' : ''); if (!this.notes.has(key)) this.notes.set(key, pluck(c, m, i === 4)); const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.notes.get(key); g.gain.value = (up ? 0.6 : 0.8) * (0.8 + Math.random() * 0.3); s.connect(g).connect(body); s.start(c.currentTime + (up ? 5 - i : i) * (up ? 0.017 : 0.024)); });
  }
  markers() { return Math.abs(this.cat.pos.y - DECK.commons.y) < 3 ? [{ pos: this.pos, label: 'The guitar' }] : []; }
  update(dt) {
    this.t += dt; if (this.soon > 0 && (this.soon -= dt) <= 0) { if (this.paw) { this.paw = false; this.cat.model.startSwat(); } this.strum(); } let on = false; for (const s of this.strings) { if (s.k <= 0) continue; s.k = Math.max(0, s.k - dt * 0.75); on = true; const e = Math.min(1, s.k) ** 2; s.m.scale.x = 0.0010 + s.w * e * 1.6; s.m.material.opacity = 0.55 * Math.min(1, e * 3); } this.g.visible = on;
  }
}
