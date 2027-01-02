import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, fbm, noise2, smooth } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { SEA } from '../layout.js';
import { weeds } from './weed.js';

// What the sea has brought in: a sponge that only lies dry while the tide is out, and a bottle in the line of weed on the open beach.

const V = THREE.Vector3, tmp = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** The place on this line across the beach where the ground is `h` metres over the middle of the tides */
function shore(level, x, h, z0 = 6) { for (let z = z0; z > -90; z -= 0.25) if (level.heightAt(x, z) - SEA < h) return new V(x, level.heightAt(x, z), z); return new V(x, level.heightAt(x, -20), -20); }

/** A natural sponge, round and full of holes. Its radius is about 0.11 m. Also in the market, levels/market/wide/chest.js */
export function sponge() {
  const g = new THREE.IcosahedronGeometry(0.11, 24), P = g.attributes.position, C = new Float32Array(P.count * 3), v = new V(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); const a = v.x ** 4, b = v.y ** 4, c = v.z ** 4, all = a + b + c, on = (f, s) => (a * f(v.y * s + 31, v.z * s + 7) + b * f(v.z * s + 53, v.x * s + 19) + c * f(v.x * s + 11, v.y * s + 37)) / all, n = on(fbm, 2.1), hole = smooth(0.58, 0.72, on(noise2, 7)), tiny = smooth(0.56, 0.7, on(noise2, 20)), r = 0.11 * (0.84 + n * 0.36 - hole * 0.17 - tiny * 0.03); P.setXYZ(i, v.x * r * 1.12, v.y * r * 0.78, v.z * r); const k = (1 - hole * 0.72) * (1 - tiny * 0.3) * (0.85 + n * 0.3); C[i * 3] = 0.66 * k; C[i * 3 + 1] = 0.43 * k * (1 - hole * 0.15); C[i * 3 + 2] = 0.155 * k; }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.castShadow = m.receiveShadow = true; return m;
}
export class Sponge extends Toy {
  constructor(level) { super(level, 'sponge'); if (this.game.pockets.has('sponge')) return; this.pos = shore(level, -86, -0.42); this.g = sponge(); this.g.position.copy(this.pos).y += 0.055; this.g.rotation.set(0.1, 0.7, 0.12); level.scene.add(this.g); const w = weeds(16, (R) => [(R() - 0.5) * 0.7, 0.015, (R() - 0.5) * 0.35, 0.9], 9); w.position.copy(this.pos); level.scene.add((this.w = w)); level.fade(w, 0, 70); level.fade(this.g, 0, 90); }
  target(p) { const L = this.level, q = this.pos; return this.g && !this.took && flat(p.pos, q) < 1.3 && L.tide.surf(q.x, q.z, q.y - SEA) < q.y - SEA + 0.12 ? { pos: tmp.copy(q).setY(q.y + 0.1).clone(), label: 'Pick up the sponge', range: 1.4, act: () => this.#take() } : null; }
  #take() { const G = this.game; this.took = true; this.g.removeFromParent(); G.audio.rustle(0.2); G.found({ icon: 'sponge', title: 'A sponge', text: 'It grew at the bottom of the sea, came loose and dried out here. Once it gets wet, it is soft again.', then: () => { G.keep('sponge'); G.treat(3, 'It still smells of the sea', this.cat.pos); } }); }
}

const POST = ['Hello,', 'My name is Nilda and I am nine. I live on Sal, which is one of the islands of Cape Verde.', 'Sal means salt. We have an old salt lake inside a volcano, and nobody can sink in it. Is there one where you live?', 'My teacher says this bottle will get to America. I think it will go all the way round.', 'So please put it back in the sea when you have read this.', 'Nilda'];
function bottle() {
  const g = new THREE.Group(), pts = [[0, 0.004], [0.030, 0], [0.036, 0.006], [0.037, 0.13], [0.034, 0.155], [0.018, 0.185], [0.0135, 0.205], [0.0135, 0.245], [0.0165, 0.247], [0.0165, 0.258], [0.0125, 0.26]].map((q) => new THREE.Vector2(...q)), M = new THREE.MeshPhysicalMaterial({ color: 0x9fcfc0, roughness: 0.16, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.3 }), b = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), M); b.renderOrder = 3; b.castShadow = true;
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0115, 0.034, 14).translate(0, 0.262, 0), new THREE.MeshStandardMaterial({ color: 0xa9793f, roughness: 0.95 })), roll = new THREE.Mesh(mergeGeometries([new THREE.CylinderGeometry(0.0135, 0.0135, 0.15, 16, 1, true), new THREE.CylinderGeometry(0.009, 0.009, 0.15, 14, 1, true)]).translate(0.008, 0.095, 0), new THREE.MeshStandardMaterial({ color: 0xf2e6c8, roughness: 0.9, side: THREE.DoubleSide })), tie = new THREE.Mesh(new THREE.TorusGeometry(0.0142, 0.0016, 6, 20).rotateX(Math.PI / 2).translate(0.008, 0.095, 0), new THREE.MeshStandardMaterial({ color: 0xb8323a, roughness: 0.8 }));
  for (const m of [b, cork, roll, tie]) m.geometry.translate(0, -0.13, 0); g.add(roll, tie, cork, b); g.scale.setScalar(1.25); return g;
}
export class Bottle extends Toy {
  constructor(level, board) {
    super(level, 'bottle'); this.board = board; const at = shore(level, -114, 1.15), line = weeds(150, (R, i) => { const x = (R() - 0.5) * 11, q = shore(level, at.x + x, 1.12 + Math.sin(x * 1.3) * 0.05 + (R() - 0.5) * 0.12, at.z + 3); return [q.x - at.x, q.y - at.y + 0.012 + R() * 0.02, q.z - at.z, 1.1]; }, 21); line.position.copy(at); line.material = line.material.clone(); line.material.color.set(0x9a7a66); level.scene.add(line); level.fade(line, 0, 70); // dried out, it is dark brown
    if (this.game.noted('ad_post')) return; this.pos = at.clone(); this.g = bottle(); this.g.rotation.order = 'YXZ'; this.g.rotation.set(0.1, 0.9, 1.36); this.g.position.copy(at).y += 0.035; level.scene.add(this.g); level.fade(this.g, 0, 80);
  }
  target(p) { return this.g && !this.off && flat(p.pos, this.pos) < 1.35 ? { pos: tmp.copy(this.pos).setY(this.pos.y + 0.1).clone(), label: this.read ? 'Put the bottle back in the sea' : 'Open the bottle', range: 1.4, act: () => (this.read ? this.#back(p) : this.#open()) } : null; }
  #open() { const G = this.game; G.audio.tone({ f: 420, f1: 190, t: 0.09, g: 0.14, a: 0.002 }); G.found({ icon: 'letter', title: 'A message in a bottle', text: '', read: POST.join(' '), art: `<div class="pass letter">${POST.map((t) => `<div>${t}</div>`).join('')}</div>`, then: () => { this.read = true; } }); }
  #back(p) { const G = this.game, L = this.level, P = this.pos; let z = P.z; while (z > P.z - 10 && this.board.water(P.x, z) < L.heightAt(P.x, z)) z -= 0.5; if (z <= P.z - 10) { G.hud.hint('The sea is too far out now, but it always comes back in', 4); return; } this.off = true; this.t = 0; this.v = 0; p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); p.swat(); G.note('ad_post'); G.treat(4, 'It goes on its way', this.pos); }
  /** Rolled down the sand, into the water and out with it, until nobody can see it any more */
  update(dt) {
    if (!this.off || !this.g) return; this.t += dt; const L = this.level, P = this.pos, h = L.heightAt(P.x, P.z), w = this.board.water(P.x, P.z), swims = w > h + 0.05; this.v = damp(this.v, swims ? 0.75 : 1.5, 2, dt); P.z -= this.v * dt; P.x -= this.v * 0.25 * dt; P.y = damp(P.y, Math.max(h + 0.035, swims ? w - 0.005 : 0), 10, dt); this.g.position.copy(P); const t = L.time; this.up = damp(this.up || 0, swims ? 1 : 0, 2, dt);
    if (swims && !this.wet) { this.wet = true; L.water.ripple(P.x, P.z, 0.7); this.game.particles.splash(P, 12); this.game.audio.hiss({ f0: 700, f1: 1700, t: 0.2, g: 0.08, q: 0.7 }); } this.g.rotation.set(0.1 + Math.sin(t * 1.9) * 0.16 * this.up, 0.9 + (1 - this.up) * this.t * 0.4, 1.36 - this.up * 0.55 + Math.sin(t * 1.4) * 0.15 * this.up); if (this.t > 75) { this.g.visible = false; this.g.removeFromParent(); this.g = null; }
  }
}
