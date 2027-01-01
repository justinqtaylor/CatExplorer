import * as THREE from 'three';
import { clamp, damp } from '../../core/util.js';
import { Toy } from '../toy.js';
import { deckAt } from './plan.js';
import { place } from './furnish.js';

// A jar of cheese cubes on the bar. Its neck is too narrow for a paw, so under way all she can do is push the clip open. Once the lid is up and the engines rest, the cubes come out by themselves, and she catches them with her mouth.
// What she doesn't get falls down when the weight comes back, and then it lies there for her, or for Kevin. When nobody is there, the cook fills the jar again and shuts it.

const V = THREE.Vector3, v = new V(), w = new V(), N = 12, S = 0.0145, TALL = 0.19, WIDE = 0.072;
export const CARD = { id: 'cheese', name: 'A jar of cheese', hint: 'In the commons, on the bar with the four stools. Push it while the engines rest', cap: 8, got: 0, again: true };

export class Cheese extends Toy {
  constructor(level) {
    super(level, 'cheese'); const G = this.game, at = place([-2, 9.52, -0.72], 'commons', 1.0), g = (this.jar = new THREE.Group()), glass = new THREE.MeshStandardMaterial({ color: 0xcfe3e0, transparent: true, opacity: 0.2, roughness: 0.06, depthWrite: false, side: THREE.DoubleSide }), rim = new THREE.MeshStandardMaterial({ color: 0xd9ded8, transparent: true, opacity: 0.45, roughness: 0.1 }), rubber = new THREE.MeshStandardMaterial({ color: 0xb4542c, roughness: 0.7 }), wire = new THREE.MeshStandardMaterial({ color: 0x9a9a94, roughness: 0.35, metalness: 0.3 }), mat = new THREE.MeshStandardMaterial({ color: 0x24303a, roughness: 0.9 });
    const add = (geo, m, y, to = g) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.userData.noWall = true; to.add(o); return o; }, line = [[0.0, 0.004], [WIDE * 0.9, 0.004], [WIDE, 0.016], [WIDE, TALL * 0.74], [WIDE * 0.93, TALL * 0.84], [WIDE * 0.66, TALL * 0.93], [WIDE * 0.66, TALL]].map(([x, y]) => new THREE.Vector2(x, y));
    add(new THREE.LatheGeometry(line, 28), glass, 0.006).renderOrder = 3; add(new THREE.TorusGeometry(WIDE * 0.66, 0.0045, 8, 28).rotateX(Math.PI / 2), rim, TALL + 0.006).renderOrder = 3; add(new THREE.CylinderGeometry(WIDE * 1.25, WIDE * 1.3, 0.006, 28), mat, 0.003);
    const lid = (this.lid = new THREE.Group()); lid.position.set(0, TALL + 0.008, -WIDE * 0.7); g.add(lid); add(new THREE.TorusGeometry(WIDE * 0.66, 0.0038, 8, 28).rotateX(Math.PI / 2), rubber, 0.004, lid).position.z = WIDE * 0.7; const cap = add(new THREE.SphereGeometry(WIDE * 0.70, 24, 8, 0, 7, 0, 1.25).scale(1, 0.42, 1), glass, 0.005, lid); cap.position.z = WIDE * 0.7; cap.renderOrder = 4;
    const clip = (this.clip = new THREE.Group()); clip.position.set(0, TALL * 0.86, WIDE * 0.72); g.add(clip); const loop = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0016, 6, 20), wire); loop.scale.set(1, 1.2, 1); loop.userData.noWall = true; clip.add(loop);
    g.position.set(at.x, at.y, at.z); g.rotation.y = at.yaw + Math.PI; level.scene.add(g); level.physics.addCylinder({ x: at.x, z: at.z, r: WIDE, top: at.y + TALL + 0.02, bottom: at.y, tag: 'nocam' }); this.pos = new V(at.x, at.y + 0.12, at.z); this.open = false; this.a = 0; this.ate = 0; this.n = [1, 2, 3, 4].filter((k) => G.noted('chz' + k)).length; this.out = 0;
    const yellow = [new THREE.MeshStandardMaterial({ color: 0xe8b43c, roughness: 0.55 }), new THREE.MeshStandardMaterial({ color: 0xf0cf74, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0xd98a2b, roughness: 0.5 })], box = new THREE.BoxGeometry(S * 2, S * 2, S * 2);
    this.cubes = Array.from({ length: N }, (_, i) => { const m = new THREE.Mesh(box, yellow[i % 3]); m.castShadow = true; m.userData.noWall = true; level.scene.add(m); const o = level.loose.add(m, { h: [S, S, S], foot: [420, 0.012], kind: 'cheese' }), a = i * 2.4, r = i < 10 ? WIDE * 0.58 : WIDE * 0.2; o.in = new V(at.x + Math.sin(a) * r, at.y + 0.024 + Math.floor(i / 5) * 0.031, at.z + Math.cos(a) * r); o.turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(i * 1.3, i * 0.7, i * 2.1)); return o; }); this.#fill();
  }
  /** Shut, and full */
  #fill() { this.open = false; this.out = 0; this.ate = 0; for (const o of this.cubes) { o.held = true; o.still = true; o.gone = o.free = false; o.mesh.visible = true; o.pos.copy(o.in); o.home.copy(o.in); o.mesh.quaternion.copy(o.turn); o.v.set(0, 0, 0); o.w.set(0, 0, 0); } }
  /** The next one comes out of the neck */
  #comes(hard) { const o = this.cubes.find((k) => !k.free); if (!o) return; o.free = true; o.held = false; this.level.loose.wake(o); o.pos.set(this.pos.x, this.jar.position.y + TALL + 0.06, this.pos.z); const a = Math.random() * 6.28, k = 0.10 + Math.random() * 0.22 + hard; o.v.set(Math.sin(a) * k, 0.16 + Math.random() * 0.3 + hard * 0.5, Math.cos(a) * k); o.w.set(Math.random() * 3 - 1.5, Math.random() * 3 - 1.5, Math.random() * 3 - 1.5); }
  #push(p) {
    const G = this.game, A = G.audio, D = this.level.drift; p.swat(); if (!this.open) { this.open = true; A.tick?.(0.9); A.hiss({ f0: 900, t: 0.05, g: 0.05, q: 2 }); if (!D.floating) G.hud.hint('The neck\u2019s too narrow for a paw. The cheese would have to come out by itself', 5); return; }
    if (D.weight < 0.4) { this.out = 0; this.#comes(0.3); this.#comes(0.2); A.tone({ f: 1240, t: 0.14, g: 0.03, wet: 1 }); return; } A.tone({ f: 1180, t: 0.12, g: 0.03, wet: 1 }); G.hud.hint('The neck\u2019s too narrow for a paw. The cheese would have to come out by itself', 4);
  }
  #eat(o, by) {
    const G = this.game, A = G.audio; o.gone = true; o.held = true; o.mesh.visible = false; A.from(o.pos, () => { A.hiss({ f0: 1500, f1: 700, t: 0.06, g: 0.05, q: 1.2 }); A.hiss({ f0: 1100, t: 0.05, g: 0.035, q: 1.4, delay: 0.11 }); }); if (by) return; const p = this.cat, pd = this.level.drift.paddler; p.happy = 1.5; if (pd.goal?.at === o.pos) pd.goal = null;
    this.ate++; const all = this.ate >= N && !G.noted('chz_all'); if (all) { G.note('chz_all'); this.earn(4, 'The whole jar', o.pos.clone()); this.level.crew.minds(this.level.crew.renzo, [['renzo', 'The cheese is gone, all of it? There were twelve pieces.'], ['renzo', 'I\u2019ll cut some more, because that\u2019s what it\u2019s there for.']]); return; }
    if (this.n < 4) { this.n++; G.note('chz' + this.n); this.earn(1, this.ate > 1 ? `${this.ate} of ${N}` : 'Cheese', o.pos.clone()); } else G.hud.pop(0, `${this.ate} of ${N}`, o.pos);
  }
  target(p) {
    const D = this.level.drift, fly = p.host === D.paddler; if (p.host && !fly) return null; if (fly && D.weight < 0.4) { let best = null, m = 1.5; for (const o of this.cubes) { if (!o.free || o.gone) continue; const d = o.pos.distanceTo(D.paddler.c); if (d < m) { m = d; best = o; } } if (best) return { pos: best.pos, label: 'Catch the cheese', range: 1.5, weight: -0.7, act: () => { D.paddler.goal = { at: best.pos, t: 4, near: 0, on: () => !best.gone }; } }; }
    const d = Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z), up = this.pos.y - p.pos.y - (fly ? 0.3 : 0.2); if (d > 1.0 || Math.abs(up) > (fly ? 0.9 : 0.5) || (this.open && !this.cubes.some((o) => !o.free))) return null; return { pos: this.pos, label: this.open ? 'Push the jar of cheese' : 'Open the jar of cheese', range: 1.1, weight: -0.4, act: () => this.#push(p) };
  }
  update(dt) {
    const L = this.level, D = L.drift, p = this.cat, fly = p.host === D.paddler, air = D.weight < 0.3 && D.phase === 'drift'; this.a = damp(this.a, this.open ? 1 : 0, 9, dt); this.lid.rotation.x = -this.a * 1.9; this.clip.rotation.x = this.a * 1.5;
    if (this.open && air && (this.out -= dt) < 0) { this.out = 0.35 + Math.random() * 0.5; this.#comes(0); } if (!this.open && !this.cubes.some((o) => o.free)) return;
    if (D.phase === 'way' && deckAt(p.pos.y) !== deckAt(this.pos.y) && deckAt(this.game.camera.position.y) !== deckAt(this.pos.y)) { this.#fill(); return; } if (fly) D.paddler.mouth(w); else p.front(w, 0.30).setY(p.pos.y + 0.08); const pd = D.paddler, dog = this.game.kevin, hungry = dog?.on && dog.group?.visible && !air ? dog : null;
    for (const o of this.cubes) { if (!o.free || o.gone) continue; const d = o.pos.distanceTo(w); if (fly && pd.goal?.at === o.pos && d < 0.42) pd.goal.near += dt; if (d < (fly ? (pd.goal?.at === o.pos && pd.goal.near > 0.7 ? 0.42 : 0.19) : o.floor || o.still ? 0.22 : 0)) { this.#eat(o); continue; } if (hungry && (o.floor || o.still) && o.pos.distanceTo(hungry.pos) < 0.42) this.#eat(o, hungry); }
  }
  markers() { return this.cubes.some((o) => !o.free) ? [this.level.lead(this.pos, 'The jar of cheese on the bar')] : []; }
}
