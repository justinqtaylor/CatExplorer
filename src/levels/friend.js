import * as THREE from 'three';
import { damp, dampAngle, noise2, smooth, TAU } from '../core/util.js';
import { CATS } from '../core/chooser.js';
import { Pile } from '../entities/pile.js';
import { furMaterial, furShells } from '../world/creature.js';
import { Toy } from './toy.js';

const V = THREE.Vector3, tmp = new V();

/** The cat you did not choose is asleep in the round white bed, with room for one more. */
export class Friend extends Toy {
  curls = 0.6; curlTo = 1; // there is not room for two that curl up all the way
  /** `at` is the middle of the bed on the floor, `yaw` the way the sleeper faces. `cloth`: what the bed is made of, if not white fleece; its pattern is laid on in meters. */
  constructor(level, at, yaw, cloth) {
    super(level, 'friend'); this.at = at; this.yaw = yaw; this.t = 0; this.up = 0; const g = (this.bed = new THREE.Group()); g.position.copy(at); g.rotation.y = yaw;
    // Fleece: a fat ring that is all little curls. What belongs together at a seam is moved by the same amount, or it would tear open there
    const Q = this.game.settings.quality, wool = cloth || new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 1 }), curl = (geo, k) => { const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = (noise2(x * 46 + y * 31 + 90, z * 46 - y * 27 + 90) - 0.35) * k; p.setXYZ(i, x + n.getX(i) * h, y + n.getY(i) * h, z + n.getZ(i) * h); } if (cloth) geo.computeVertexNormals(); return geo; };
    const n = cloth ? 2 : 1, ring = new THREE.Mesh(curl(new THREE.TorusGeometry(0.46, 0.1, 20 * n, 110 * n).rotateX(Math.PI / 2), cloth ? 0.028 : 0.02), wool), mat = new THREE.Mesh(curl(new THREE.RingGeometry(0.001, 0.44, 90, 16).rotateX(-Math.PI / 2), 0.02), wool); if (cloth) for (const [m, a, b] of [[ring, 2.9, 0.63], [mat, 0.88, 0.88]]) { const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a, u.getY(i) * b); } ring.scale.set(1, 0.85, 1.12); ring.position.y = 0.08; mat.scale.z = 1.12; mat.position.y = 0.05; for (const m of [ring, mat]) { m.castShadow = m.receiveShadow = true; g.add(m); } level.scene.add(g);
    if (!cloth && Q !== 'low') { const coat = furMaterial({ length: 0.03, density: 88, curl: 1.1 }); for (const m of [ring, mat]) { const q = m.geometry, k = q.attributes.position.count, c = new Float32Array(k * 3); for (let i = 0; i < k; i++) { const e = 0.80 + 0.22 * noise2(q.attributes.position.getX(i) * 17 + 40, q.attributes.position.getZ(i) * 17 + 40); c.set([e, e * 0.965, e * 0.90], i * 3); } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.setAttribute('fur', new THREE.BufferAttribute(new Float32Array(k).fill(m === ring ? 1 : 0.7), 1)); q.computeBoundingSphere(); for (const o of ['skinIndex', 'skinWeight']) q.setAttribute(o, new THREE.BufferAttribute(new Float32Array(1), 1)); const s = furShells(q, Q === 'high' ? 12 : 7); for (const o of [q, s]) for (const a of ['skinIndex', 'skinWeight']) o.deleteAttribute(a); const f = new THREE.Mesh(s, coat); f.receiveShadow = true; m.add(f); } }
    this.pile = new Pile(this);
    level.physics.addCylinder({ x: at.x, z: at.z, r: 0.5, top: at.y + 0.1, bottom: at.y - 0.3, tag: 'nocam' });
  }
  /** Called once it is known who is who. */
  arrive(key, model) { this.key = key; this.model = model; this.activity.name = `A nap with ${CATS[key].name}`; model.group.rotation.set(0, this.yaw, 0); model.group.position.copy(this.at); this.#lie(0, 0); this.level.scene.add(model.group); }
  #lie(x, z) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.model.group.position.set(this.at.x + (x - 0.13) * c + z * s, this.at.y + 0.06, this.at.z - (x - 0.13) * s + z * c); }
  get name() { return CATS[this.key].name; }
  markers() { return [{ pos: this.at, label: `${this.name}, asleep` }]; }
  target(p) { return this.key && p.pos.distanceTo(this.at) < 1.35 ? { pos: tmp.copy(this.at).setY(this.at.y + 0.3).clone(), label: `Curl up with ${this.name}`, range: 1.35, weight: -0.2, act: () => { this.t = 0; this.n = 0; this.stir = 0; this.view = null; this.from = p.pos.clone(); p.attach(this); this.game.audio.trill(); this.up = 2.2; } } : null; }
  /** Side by side, nose to nose, like the picture. */
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.7, t), c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = 0.16, z = 0.04; tmp.set(this.at.x + x * c + z * s, this.at.y + 0.06, this.at.z - x * s + z * c); p.pos.lerpVectors(this.from, tmp, u); p.pos.y += Math.sin(u * Math.PI) * 0.22; p.yaw = dampAngle(p.yaw, this.yaw - 0.25, 5, dt);
    this.stir = Math.max(0, (this.stir || 0) - dt); if (t > 2.8) this.pile.call(dt); p.pose = t < 0.7 ? 'walk' : t < 2 || this.stir > 0 ? 'loaf' : 'sleep'; p.happy = 1; p.model.purr = damp(p.model.purr || 0, t > 1.4 ? 1 : 0, 2, dt); const n = Math.floor((t - 1.2) / 1.6); if (t > 2.6 && n > this.n) { this.n = n; this.earn(2, ['Side by side', 'Purr, purr', 'Cozy'][n % 3], p.pos); this.game.particles.hearts?.(tmp.setY(tmp.y + 0.45), 2); }
    if (t > 1.2 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act'))) { const a = this.yaw + Math.PI / 2; p.yaw = a; p.vel.set(Math.sin(a) * 2.2, 2.8, Math.cos(a) * 2.2); return false; } return true;
  }
  released(p) { p.model.purr = 0; }
  update(dt) {
    this.pile.update(dt); const m = this.model; if (!m || this.game.state === 'choose') return; const p = this.cat, d = p.pos.distanceTo(this.at); m.group.visible = d < 70; if (m.fur) m.fur.visible = d < 16; if (d > 45) return; this.up = Math.max(0, this.up - dt); // from further off than that nobody can tell single hairs
    // Lifts its head when the other one comes and goes, and blinks at it
    if (d < 1.6 && !this.near) this.up = Math.max(this.up, 2.4); this.near = d < 1.6; const a = Math.atan2(p.pos.x - this.at.x, p.pos.z - this.at.z) - this.yaw; m.lookT.yaw = this.up > 0 ? Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)))) : 0; m.lookT.pitch = 0; m.purr = p.host === this ? 1 : 0.25;
    m.update(dt, { pose: this.up > 0 ? 'loaf' : 'sleep', speed: 0, grounded: true, happy: true, curl: this.curls }); this.#lie(0, 0);
  }
}
