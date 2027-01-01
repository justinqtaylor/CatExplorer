import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth, TAU } from '../../core/util.js';
import { Kit } from '../../world/kit.js';
import { makeSheep } from '../../entities/animals.js';
import { Toy } from '../toy.js';
import { paints, signpost } from './bits.js';
import { HUT_Y, PLACES } from './layout.js';

const V = THREE.Vector3, tmp = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ALL = { hat: 'A tree with candles', sock: 'The other sock', carving: 'J \u2665 C', echo: 'Somebody up there', sheep: 'A long way from Ireland', duck: 'Rubber duck, frozen', bench: 'The best seat in the Alps' }, COUNT = Object.keys(ALL).length;

/** Seven small things that nobody tells you about. */
export class Secrets extends Toy {
  constructor(level) { super(level, 'secrets'); level.secrets = this; this.got = new Set(Object.keys(ALL).filter((k) => this.game.noted('secret_' + k))); this.t = 0; this.#duck(); this.#bench(); this.#sheep(); this.#signs(); this.#count(); }
  has(k) { return this.got.has(k); }
  #count() { if (this.got.size) this.activity.name = `Small secrets, ${this.got.size} of ${COUNT}`; }
  find(k, pos) {
    if (this.got.has(k)) return false; this.got.add(k); const n = this.got.size, G = this.game; G.note('secret_' + k); if (n >= 4) G.award('secrets4'); if (n === COUNT) G.award('secrets7'); this.earn(2, ALL[k], pos); this.#count(); this.level.later(1.2, () => { G.hud.hint(n === COUNT ? 'That was the last secret, and nobody has ever found them all before' : `A secret! ${n} of ${COUNT}`, 4); G.audio.gain(n); }); return true;
  }
  markers() { const near = [['duck', this.duckAt, 'Something yellow in the ice'], ['bench', this.seat, 'A bench'], ['sheep', this.sheep.pos, 'Is that a sheep?']].filter(([k]) => !this.got.has(k) && !(k === 'bench' && this.level.urs.sends)); return near.map(([, pos, label]) => ({ pos, label })); }

  /** It has been in there since the lake froze. */
  #duck() {
    const L = this.level, x = 71.5, z = 19.5, y = L.terrain.heightAt(x, z), g = (this.duck = new THREE.Group()), yellow = new THREE.MeshStandardMaterial({ color: 0xffc400, roughness: 0.3, envMap: L.env, envMapIntensity: 0.5 }), add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); }; const P = paints(L);
    const body = new THREE.SphereGeometry(0.1, 24, 18), p = body.attributes.position; for (let i = 0; i < p.count; i++) { const zz = p.getZ(i), yy = p.getY(i); p.setXYZ(i, p.getX(i) * 0.86, yy * 0.72 + smooth(-0.03, -0.1, zz) * 0.055, zz * 1.18); } body.computeVertexNormals(); add(body, yellow, 0, 0.035, 0); add(new THREE.SphereGeometry(0.062, 22, 16), yellow, 0, 0.142, 0.055); add(new THREE.SphereGeometry(0.03, 16, 10).scale(1.05, 0.42, 1), P.carrot, 0, 0.132, 0.118); for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.0095, 10, 8), P.coal, s * 0.03, 0.163, 0.104); add(new THREE.SphereGeometry(0.05, 14, 10).scale(0.35, 0.6, 1), yellow, s * 0.082, 0.05, -0.015); }
    g.position.set(x, y - 0.012, z); g.rotation.set(0.05, -2.2, 0.16); L.scene.add(g); this.duckAt = new V(x, y + 0.2, z); this.sq = 0;
  }
  /** Two planks and a very good view. */
  #bench() {
    const L = this.level, B = PLACES.bench, y = L.terrain.heightAt(B.x, B.z), P = paints(L), k = new Kit(L.physics, { x: B.x, y, z: B.z, yaw: B.yaw }); for (const s of [-0.62, 0.62]) { k.box(P.dark, 0.11, 0.5, 0.38, s, -0.1, 0, { solid: false }); k.beam(P.dark, [s, 0.36, -0.16], [s, 0.92, -0.3], 0.07); } k.box(P.wood, 1.7, 0.055, 0.2, 0, 0.4, 0.1, { solid: false }); k.box(P.wood, 1.7, 0.055, 0.17, 0, 0.4, -0.1, { solid: false }); k.add(P.wood, new THREE.BoxGeometry(1.7, 0.17, 0.045), 0, 0.8, -0.265, -0.24); k.add(P.brass, new THREE.BoxGeometry(0.22, 0.06, 0.01), 0, 0.81, -0.236, -0.24);
    k.add(P.snow, new THREE.CapsuleGeometry(0.045, 1.55, 6, 12).rotateZ(Math.PI / 2).scale(1, 0.8, 1), 0, 0.9, -0.29); k.add(P.snow, new THREE.SphereGeometry(0.3, 18, 10, 0, TAU, 0, 1.5).scale(1.1, 0.22, 0.55), -0.52, 0.45, 0); k.solid(1.7, 0.44, 0, 0, 0.455, -0.4, 0, 'nocam'); k.finish(L.scene); this.seat = k.world(0.22, 0.46, 0.02); this.seatYaw = B.yaw; this.view = { yaw: B.yaw + Math.PI - 0.32, pitch: 0.1, dist: 3.1, dip: -0.25, look: k.world(0.1, 0.95, 0) };
  }
  /** Nobody knows how it got here, and it would rather not say. */
  #sheep() {
    const L = this.level, x = -20, z = -84, s = makeSheep(false); this.sheep = { g: s, pos: new V(x, L.terrain.heightAt(x, z), z), yaw: 0.6, t: 0 }; s.group.position.copy(this.sheep.pos); const P = paints(L), scarf = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.034, 10, 26).scale(1, 1, 1.3), P.green); s.b.neck.add(scarf); scarf.position.set(0, 0.075, 0.075); scarf.rotation.x = 0.85; const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.02), P.green); tail.position.set(0.07, -0.05, 0.16); tail.rotation.set(0.2, 0, 0.15); s.b.neck.add(tail); L.scene.add(s.group); this.sheep.col = L.physics.addCylinder({ x, z, r: 0.36, top: this.sheep.pos.y + 0.95, bottom: this.sheep.pos.y - 0.3, tag: 'nocam' });
  }
  #signs() {
    const L = this.level, to = (x, z, p) => Math.atan2(p.x - x, p.z - z), W = { x: -30, z: 40 }, T = PLACES.tooth, S = PLACES.portal, U = PLACES.lake; const at = (x, z, list) => signpost(L, x, z, list.map(([text, sub, p, yaw]) => ({ text, sub, yaw: yaw ?? to(x, z, p) })));
    at(3.6, 20.4, [['The hut', 'H\u00fctte, 5 min', PLACES.hut], ['The old wood', 'Alter Wald, 15 min', W], ['The lake', 'See, 10 min', U]]); at(4.2, -53.4, [['The Tooth', 'Zahn 2158 m, 25 min', { x: 16, z: -60 }], ['The ridge', 'Grat, 10 min', S], ['The hut', 'H\u00fctte, 10 min', { x: -10, z: -34 }]]); at(57.6, -67.6, [['Shelter', 'Unterstand, 1 min', PLACES.shelter], ['The Tooth', 'Zahn, climb with care', T]]);
  }

  target(p) {
    if (p.pos.distanceTo(this.duckAt) < 1.1) return { pos: this.duckAt, label: 'Tap the duck', range: 1.1, act: () => { p.yaw = Math.atan2(this.duckAt.x - p.pos.x, this.duckAt.z - p.pos.z); p.swat(); this.sq = 1; this.game.audio.voice({ pitch: [900, 1500, 1150], form1: [1800, 2600, 2100], form2: [3300, 3900, 3300], t: 0.16, g: 0.2, type: 'square' }); this.level.later(0.24, () => this.game.audio.voice({ pitch: [1100, 760], form1: [2000, 1500], form2: [3400, 2900], t: 0.14, g: 0.12, type: 'square' })); if (!this.find('duck', this.duckAt)) this.game.hud.pop(0, 'Squeak', this.duckAt); } };
    if (p.pos.distanceTo(this.seat) < 1.3) return { pos: this.seat, label: 'Sit and look', range: 1.3, act: () => { this.st = 0; this.from = p.pos.clone(); p.attach(this); } };
    const s = this.sheep; if (flat(p.pos, s.pos) < 1.7) return { pos: tmp.copy(s.pos).setY(s.pos.y + 0.7).clone(), label: 'Say hello to the sheep', range: 1.7, act: () => { this.game.audio.meow(0.6); s.up = 5; this.level.later(0.7, () => this.game.audio.baa()); if (this.find('sheep', s.pos)) this.level.later(3.2, () => this.game.hud.hint('A sheep, with a green scarf and an Irish accent. It does not want to talk about the portal', 5)); } };
    return null;
  }
  /** On the bench. */
  control(dt, p, input, mv) {
    const t = (this.st += dt), u = smooth(0, 0.6, t); p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * 0.3; p.yaw = dampAngle(p.yaw, this.seatYaw, 6, dt); p.pose = t < 0.5 ? 'rise' : 'sit'; p.happy = t > 2 ? 1 : 0; p.model.purr = damp(p.model.purr || 0, t > 2 ? 0.8 : 0, 2, dt); if (t > 4) this.find('bench', p.pos);
    if (t > 0.8 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act'))) { p.vel.set(Math.sin(this.seatYaw) * 2.2, 3, Math.cos(this.seatYaw) * 2.2); p.yaw = this.seatYaw; return false; } return true;
  }
  released(p) { p.model.purr = 0; }

  update(dt) {
    const p = this.cat, L = this.level, G = this.game; this.t += dt; this.sq = Math.max(0, this.sq - dt * 3.5); this.duck.scale.set(1 + Math.sin(this.sq * 9) * 0.05 * this.sq, 1 - this.sq * 0.22, 1 + this.sq * 0.08);
    // From high up, the mountain answers
    if (G.input.hit('meow') && G.state === 'play' && p.pos.y > HUT_Y + 14.5 && L.indoors(p.pos) < 0.1 && L.weather.amount < 0.4 && !(this.call > 0)) { this.call = 5; this.hears = 6; for (const [t, g] of [[1.0, 0.3], [2.0, 0.14], [2.9, 0.06]]) L.later(t, () => G.audio.meow(g)); L.later(4.1, () => { G.audio.trumpet(0.16, true); if (this.find('echo', p.pos)) L.later(3.2, () => G.hud.hint('Three echoes. And then something that was not an echo', 4.5)); }); } this.call = Math.max(0, (this.call || 0) - dt); if (this.hears > 0) { this.hears -= dt; G.audio.hark(); }
    const s = this.sheep, d = flat(p.pos, s.pos); s.g.group.visible = d < 110; if (d < 110) { s.up = Math.max(0, (s.up || 0) - dt); s.t -= dt; if (d < 4) s.yaw = dampAngle(s.yaw, Math.atan2(p.pos.x - s.pos.x, p.pos.z - s.pos.z), 0.8, dt); s.g.group.rotation.y = s.yaw; s.g.animate(dt, 0, d > 5 && !s.up); if (d < 26 && s.t < 0) { s.t = 9 + Math.random() * 12; G.audio.baa(clamp(4 / d, 0.1, 0.8)); } }
  }
}
