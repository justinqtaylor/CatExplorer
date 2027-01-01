import * as THREE from 'three';
import { dampAngle } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { hopperGeo } from '../anole.js';
import { V, flat, rnd, toward } from './base.js';

// Behind the cows. Cattle egrets walk with cattle for a reason: the hooves drive grasshoppers out of the grass, and the birds pick them up. A cat can do that too, if she is quicker. She lets them jump away again.
// Whoever is good at it stirs up a good deal of grass herself. The birds notice, and one of them walks with her for a while instead of with the cow. They really do that, with anything that moves through the grass, tractors as well.

export const HEELS_ACTIVITY = { id: 'heels', name: 'Behind the cows', hint: 'The white birds walk with the cattle for a reason. Watch the ground by the hooves', cap: 18, again: true };
const tmp = new V(), MANY = 7, WIN = 6, SIZE = 2.7, LONG = 80;

/** The hind wings, that one only sees while it flies: yellow, with a dark band. */
function wingGeo(s) {
  const P = [0, 0, 0], C = [0.75, 0.52, 0.10], ix = []; for (let i = 0; i <= 8; i++) { const a = 0.25 + (i / 8) * 1.9, r = 0.030 * (0.82 + 0.18 * Math.sin((i / 8) * Math.PI)); for (const [k, c] of [[0.72, [0.86, 0.58, 0.10]], [1, [0.10, 0.07, 0.04]]]) { P.push(s * Math.sin(a) * r * k, 0, Math.cos(a) * r * k - 0.004); C.push(...c); } if (i) { const q = 1 + i * 2; ix.push(0, q - 2, q, q - 2, q - 1, q, q - 1, q + 1, q); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export class Heels extends Toy {
  constructor(level) { super(level, 'heels'); this.list = []; this.n = 0; this.dull = 0; this.lunge = 0; this.stir = 0; this.friend = null; this.mark = []; }
  get herd() { return this.level.town?.folk?.cattle; }
  markers() { const a = this.herd?.list[0]; return a && !this.friend ? [{ pos: a.pos.clone().setY(a.pos.y + 1.7), label: 'Cows, and what they stir up' }] : []; }
  #make() {
    const geo = hopperGeo(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), wings = [wingGeo(1), wingGeo(-1)], thin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
    for (let i = 0; i < MANY; i++) { const g = new THREE.Group(), m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); const w = wings.map((q) => { const o = new THREE.Mesh(q, thin); o.position.set(0, 0.0125, 0.004); g.add(o); return o; }); g.scale.setScalar(SIZE); g.visible = false; this.level.scene.add(g); this.list.push({ g, w, pos: new V(), v: new V(), yaw: 0, state: 'off', t: 0, left: 0 }); }
  }
  floor(x, z) { return this.level.heightAt(x, z); }
  /** One more leaves the grass at x, z, more or less in the direction yaw. */
  #flush(x, z, yaw) { const h = this.list.find((o) => o.state === 'off'); if (!h) return; h.pos.set(x, this.floor(x, z) + 0.05, z); h.left = 3 + ((Math.random() * 2) | 0); h.eaten = false; h.g.visible = true; this.#leap(h, yaw); }
  #leap(h, yaw, far = 1) {
    h.state = 'fly'; h.t = 0; h.yaw = yaw; h.left--; for (const e of this.herd?.birds || []) if (e.prey === h) e.prey = null; const s = rnd(1.7, 2.5) * far; h.v.set(Math.sin(yaw) * s, rnd(1.9, 2.4), Math.cos(yaw) * s); this.game.particles.dust(tmp.copy(h.pos), 3, [0.50, 0.44, 0.33]); const g = Math.max(0, 1 - this.cat.pos.distanceTo(h.pos) / 14); /* the wings rattle in the air */
    if (g > 0.03) for (let i = 0; i < 9; i++) this.game.audio.hiss({ f0: 5200 + rnd(-500, 500), t: 0.014, g: 0.045 * g, q: 3, delay: i * 0.042 });
  }
  #off(h) { h.state = 'off'; h.free = false; h.g.visible = false; for (const e of this.herd?.birds || []) if (e.prey === h) e.prey = null; }
  target(p) {
    if (p.host || !p.grounded) return null; let best = null, bd = 1.9; for (const h of this.list) { if (h.free || h.state !== 'sit' && !(h.state === 'fly' && h.v.y < 0 && h.pos.y - p.pos.y < 0.35)) continue; const d = flat(h.pos, p.pos); if (d < bd && d > 0.12) { bd = d; best = h; } } return best && { pos: best.pos, label: 'Pounce on the grasshopper', range: 2.1, pounce: true };
  }
  #hoppers(dt) {
    const p = this.cat; this.lunge = p.lunging ? 0.14 : this.lunge - dt; for (const h of this.list) {
      if (h.state === 'off') continue; h.t += dt; const d = flat(h.pos, p.pos); if (h.eaten) { this.#off(h); continue; }
      if (h.free && h.t > 0.5 && h.state === 'sit') { this.#off(h); continue; } if (this.lunge > 0 && !h.free && !p.host && d < 0.42 && Math.abs(h.pos.y - p.pos.y) < 0.6) { this.#caught(h); continue; }
      if (h.state === 'fly') {
        h.v.y -= 4.6 * dt; h.pos.addScaledVector(h.v, dt); const y = this.floor(h.pos.x, h.pos.z) + 0.012; if (h.pos.y < y && h.v.y < 0) { h.pos.y = y; h.state = 'sit'; h.t = 0; this.game.particles.dust(tmp.copy(h.pos), 2, [0.50, 0.44, 0.33]); h.stay = rnd(1.9, 3.4); h.yaw += rnd(-0.5, 0.5); h.dared = false; }
      } else {
        // A cat that comes running, or jumps without creeping up, may be too slow. Just after it has come down it is not ready to leap yet
        const aimed = p.lunging && p.lungeAim === h.pos, away = toward(p.pos, h.pos) + rnd(-0.7, 0.7); if (aimed && !h.dared && h.t > 0.9) { h.dared = true; if (Math.random() < (p.sneak ? 0.1 : 0.42)) { this.#leap(h, away); continue; } } else if (!p.lunging && h.t > 0.7 && d < (p.speed > 5 ? 1.5 : p.speed > 2.4 ? 0.8 : 0.25)) { if (h.left > 0) this.#leap(h, away); else if (d < 0.25) this.#leap(h, away, 1.6); continue; }
        if (h.t > h.stay && !aimed) { if (h.left > 0) this.#leap(h, h.yaw + rnd(-0.9, 0.9)); else if (h.t > h.stay + 6 || d > 14) this.#off(h); }
      }
      const fly = h.state === 'fly', beat = Math.sin(this.level.time * 95 + h.left) * 0.9; h.g.position.copy(h.pos); h.g.rotation.set(fly ? -h.v.y * 0.18 : 0, h.yaw, 0, 'YXZ'); h.w[0].visible = h.w[1].visible = fly; h.w[0].rotation.z = 0.35 + beat; h.w[1].rotation.z = -0.35 - beat;
    }
  }
  #caught(h) {
    const G = this.game, P = h.pos.clone(); h.free = true; h.left = 1; this.#leap(h, this.cat.yaw + rnd(-0.6, 0.6), 2.1); /* out between her paws, and away */ this.lunge = 0; this.n++; G.audio.hiss({ f0: 1900, f1: 900, t: 0.07, g: 0.10, q: 1.4 }); G.audio.hiss({ f0: 2600, f1: 1500, t: 0.05, g: 0.07, delay: 0.11 }); G.particles.dust(P, 3, [0.45, 0.42, 0.24]); this.cat.happy = 1.5; this.earn(2, this.n === 1 ? 'Before the bird' : `${this.n} grasshoppers`, P.setY(P.y + 0.3));
    if (this.n >= WIN && !this.friend) this.#join();
  }

  // ---- The bird that changes sides ----
  #join() {
    const p = this.cat, C = this.herd, e = [...C.birds].sort((a, b) => flat(a.pos, p.pos) - flat(b.pos, p.pos))[0]; this.n = 0; this.friend = e; this.left = LONG; this.high = 0; this.way = p.yaw; this.side = 1; e.prey = null;
    e.lead = (out) => { const s = Math.sin(this.way), c = Math.cos(this.way), a = this.side; return out.set(p.pos.x + c * a * 1.05 - s * 0.35, this.floor(p.pos.x, p.pos.z), p.pos.z - s * a * 1.05 - c * 0.35); }; e.up = false; e.from.copy(e.pos); e.fly = 0.001;
    this.game.audio.squawk?.('kra', 330, 0.25); this.game.hud.hint('One of the egrets has seen who is quicker than the cows. It is coming along', 6); this.level.later(1.2, () => this.earn(6, 'An egret at her heels', e.pos.clone().setY(e.pos.y + 0.8)));
  }
  #walk(dt) {
    const p = this.cat, e = this.friend, G = this.game; if (p.speed > 0.6) this.way = dampAngle(this.way, p.yaw, 3, dt); this.left -= dt; this.high = p.host || p.pos.y - this.floor(p.pos.x, p.pos.z) > 1.1 ? this.high + dt : 0;
    if (p.grounded && !p.host && p.speed > 1 && (this.stir += Math.min(p.speed, 4) * dt) > 5.5 && this.high === 0) { this.stir = rnd(-1.5, 1.5); const s = rnd(-1, 1) < 0 ? -1 : 1, a = p.yaw + s * rnd(0.3, 0.9); this.#flush(p.pos.x + Math.sin(a) * 0.5, p.pos.z + Math.cos(a) * 0.5, a); }
    if (this.left < 0 || this.high > 2.5 || flat(p.pos, e.cow.pos) > 170) { this.friend = null; e.lead = null; e.prey = null; e.up = true; e.from.copy(e.pos); e.fly = 0.001; e.t = 20; if (G.state === 'play') G.hud.hint('The egret flies back to its cow', 4); }
  }

  update(dt) {
    const C = this.herd, p = this.cat, G = this.game; if (!C || !this.activity) return; let near = null, d = 1e9; for (const a of C.list) { const q = flat(a.pos, p.pos); if (q < d) { d = q; near = a; } }
    if (d > 45 && !this.friend) { if (this.awake) { this.awake = false; this.n = 0; for (const h of this.list) this.#off(h); } return; } if (!this.list.length) this.#make(); this.awake = true; dt = Math.min(dt, 0.05);
    // The hooves
    let going = false; for (const a of C.list) { if (a.v < 0.3) continue; going = true; a.stir = (a.stir || 0) + a.v * dt; if (a.stir > (a.calf ? 1.6 : 0.95)) { a.stir = rnd(-0.35, 0.2); const s = Math.random() < 0.5 ? -1 : 1, x = 0.34 * s, z = 0.62; this.#flush(a.pos.x + Math.cos(a.yaw) * x + Math.sin(a.yaw) * z, a.pos.z - Math.sin(a.yaw) * x + Math.cos(a.yaw) * z, a.yaw + s * rnd(0.3, 1.5)); } }
    if (d < 11 && !p.host) { this.dull = going || this.list.some((h) => h.state !== 'off') ? 0 : this.dull + dt; if (this.dull > 3) { this.dull = 0; const a = C.list.filter((o) => !o.calf && o.state !== 'walk').sort((q, r) => flat(q.pos, p.pos) - flat(r.pos, p.pos))[0]; if (a) a.t = 0; } if (G.state === 'play' && !this.told && d < 9) { this.told = true; G.hud.hint('The cows stir up grasshoppers when they walk, and the egrets are waiting for them, so be quicker', 6); } }
    this.#hoppers(dt); if (this.friend) this.#walk(dt);
    // The birds: whoever stands in the grass goes for the nearest one
    for (const e of C.birds) { if (e.fly || e.up) { e.prey = null; continue; } if (e.prey && e.prey.state === 'sit') continue; e.prey = null; let bd = 3.6; for (const h of this.list) { if (h.state !== 'sit' || h.t < 0.5 || C.birds.some((o) => o.prey === h)) continue; const q = flat(h.pos, e.pos); if (q < bd) { bd = q; e.prey = h; } } }
  }
}
