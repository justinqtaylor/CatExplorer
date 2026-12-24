import * as THREE from 'three';
import { clamp, damp, lerp, smooth, TAU } from '../../core/util.js';
import { canvasTexture } from '../../world/textures.js';
import { Hermit, STROKE, CAMEO } from '../../entities/hermit.js';
import { LapSeat, Toy } from '../toy.js';
import { LINES } from './lines.js';

const V = THREE.Vector3, tmp = new V();

/** The man in the hut. He starts out startled and ends up with a cat on his knees; how far they have got is `trust`. */
export class Urs extends LapSeat {
  constructor(level) {
    super(level, 'lap'); level.urs = this; const S = level.hut.seat; this.yaw = S.yaw; this.secs = STROKE; this.said = {}; this.trust = 0; this.mood = 'carve'; this.t0 = 0; this.shut = 0;
    this.g = new Hermit(level.M, level.env); this.g.group.position.copy(S.pos); this.g.group.rotation.y = S.yaw; level.scene.add(this.g.group); this.g.group.updateMatrixWorld(true); this.g.lap(this.pos); this.g.group.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    const k = level.hut, at = (d) => ({ x: S.pos.x + Math.sin(S.yaw) * d, z: S.pos.z + Math.cos(S.yaw) * d }), y = S.pos.y; level.physics.addCylinder({ ...at(-0.05), r: 0.34, top: y + 1.55, bottom: y, tag: 'nocam' }); this.knees = level.physics.addBox({ ...at(0.4), hx: 0.24, hz: 0.2, top: this.pos.y + 0.02, bottom: y, yaw: S.yaw, tag: 'nocam' });
    this.view = { yaw: S.yaw + 0.55, pitch: 0.2, dist: 2.35, dip: 0.42, look: new V(S.pos.x + Math.sin(S.yaw) * 0.2, y + 1.02, S.pos.z + Math.cos(S.yaw) * 0.2) };
    this.words = { first: LINES.lap[0], more: LINES.lap.slice(1), done: LINES.lapEnd[0] }; this.milk = new Milk(level, this);
    const W = level.weather; W.when('warning', () => this.#call()); W.when('storm', () => { this.after = 9; }); W.when('clear', () => { if (W.round) this.after = 1; });
  }
  /** Speaks one line. His name appears once he has given it. */
  speak(line) {
    const G = this.game; this.talk = Math.max(1.5, G.audio.murmur(line.t, 112)); if (!G.audio.ctx) this.talk = 2.2; if (/I am Urs/.test(line.t)) this.named = true; G.hud.say(this.named ? 'Urs' : 'The man in the hut', line.t, this.talk + 2.8, { portrait: CAMEO, gloss: line.gloss }); this.gap = this.talk + 7;
  }
  /** The next line of a group: the opening one first, then round the rest. */
  say(group) { const L = LINES[group], n = (this.said[group] = (this.said[group] ?? -1) + 1); this.speak(L[n < L.length ? n : 1 + ((n - 1) % (L.length - 1))]); }
  get home() { return this.level.hut.inside(this.cat.pos) > 0.4; }
  #call() { const d = this.cat.pos.distanceTo(this.level.hut.doorAt); [0, 0.34, 0.68, 1.2, 1.54].forEach((t, i) => this.level.later(t, () => { this.level.door.ring(i % 2 ? -1 : 1); this.game.audio.cowbell(0.62, 1.1 * smooth(110, 5, d)); })); if (this.trust > 0 && !this.cat.host) this.level.later(1.9, () => this.say('storm')); else this.game.hud.hint('The light has gone flat and the wind is getting up. Something is coming', 5); }
  rescue() { this.said.rescued = -1; this.say('rescued'); }
  awake() { this.say('rescued'); this.trust = Math.max(this.trust, 1); this.mood = 'wary'; this.t0 = 6; }
  /** His scarf, round a cat's neck. It stays on. */
  wrap(p) { if (this.scarf) return; this.scarf = makeScarf(this.level.env); p.model.bones.neck.add(this.scarf); this.keep = [p.model.bones.neck, this.scarf]; }
  /** Remarks about bells and broken things, when he is in the mood. */
  remark(group) { if (this.trust > 0 && this.home && this.gap < 3 && this.talk <= 0 && !this.cat.host) { this.say(group); this.gap += 9; } }

  markers() { return this.trust > 0 ? [{ pos: tmp.copy(this.pos).setY(this.pos.y + 0.3).clone(), label: 'The man in the hut' }] : []; }
  target(p) { return this.trust < 3 || this.wait > 0 || p.pos.distanceTo(this.pos) > 1.75 ? null : { pos: this.pos, label: 'Curl up on his knees', range: 1.75, weight: -0.2, act: () => this.sit(p) }; }
  petted() { this.trust = 4; }
  update(dt) {
    const p = this.cat, d = p.pos.distanceTo(this.pos), near = p.pos.distanceTo(this.level.hut.doorAt) < 30; this.g.group.visible = near; this.talk -= dt; this.gap -= dt; this.wait = Math.max(0, (this.wait || 0) - dt); this.t0 += dt; if (!near) return; const home = this.home, busy = !!p.host || this.talk > 0 || this.game.state !== 'play', foul = this.level.weather.phase === 'storm';
    if (home && !this.level.found.hut) { this.level.found.hut = true; this.level.journal(); }
    if (this.trust === 0 && home && !busy) { this.trust = 1; this.mood = 'startled'; this.t0 = 0; this.gap = 3; this.game.hud.banner('Discovered', 'The Mountain Hut', 'Somebody lives here', 3); this.level.later(0.9, () => this.say('startled')); }
    if (this.mood === 'startled' && this.t0 > 4.5) this.mood = 'wary';
    if (this.trust === 1 && home && !busy && this.gap <= 0) { if ((this.said.curious ?? -1) < 1) this.say('curious'); else { this.trust = 2; this.say('milk'); this.milk.serve(); } }
    if (this.trust === 2 && this.milk.empty) { this.trust = 3; this.gap = Math.max(this.gap, 2); this.asked = false; }
    if (this.trust === 3 && home && !busy && this.gap <= 0) { this.say('offer'); this.gap = this.asked ? 22 : 14; this.asked = true; }
    if (this.trust === 4 && home && !busy && this.gap <= 0 && !(this.after > 0)) { this.say(foul ? 'stormInside' : 'idle'); this.gap += 16; }
    // Things he says about the weather, once
    if (this.after > 0 && (this.after -= dt) <= 0 && home && !busy && this.trust > 0) this.say(foul ? 'stormInside' : 'clear');
    if (this.level.portal.isOpen && !this.bye && home && !busy) { this.bye = true; this.say('goodbye'); }
    // Landing on his knees counts as asking, once he is ready for it
    if (!p.host && this.trust >= 3 && p.lastLanding?.col === this.knees && !this.wait) this.sit(p);
    const mood = this.on && p.pose === 'sleep' ? 'pet' : this.on ? 'offer' : this.mood === 'startled' ? 'startled' : this.trust < 3 && home ? (this.milk.t < 1.4 ? 'offer' : 'wary') : this.trust === 3 && home ? 'offer' : 'carve';
    if (d < 9) this.g.update(dt, { cat: home ? tmp.copy(p.pos).setY(p.pos.y + 0.4) : null, mood, talk: this.talk > 0 }); else if (Math.random() < 0.3) this.g.update(dt / 0.3, { cat: null, mood: 'carve', talk: this.talk > 0 });
  }
}

/** A saucer, put down as if by accident. */
export class Milk extends Toy {
  constructor(level, urs) {
    super(level, 'milk'); this.urs = urs; this.pos = level.hut.saucer.clone(); this.t = 99; this.full = 0; this.g = new THREE.Group(); this.g.visible = false; level.scene.add(this.g);
    const dish = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.006], [0.07, 0.004], [0.085, 0.012], [0.15, 0.036], [0.153, 0.041], [0.146, 0.042], [0.084, 0.02], [0, 0.016]].map((q) => new THREE.Vector2(...q)), 40), new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.25, envMap: level.env, envMapIntensity: 0.5, side: THREE.DoubleSide })), rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.0035, 6, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2c4f96, roughness: 0.3 })); rim.position.y = 0.0415; dish.castShadow = dish.receiveShadow = true;
    this.milk = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.2, envMap: level.env, envMapIntensity: 0.5 })); this.milk.receiveShadow = true; this.g.add(dish, rim, this.milk);
  }
  get empty() { return this.done; }
  serve() { this.t = 0; this.full = 1; this.g.visible = true; this.a = this.urs.g.face(new V()).lerp(this.pos, 0.35); this.a.y = this.pos.y + 0.55; }
  markers() { return this.full > 0 ? [{ pos: this.pos, label: 'Milk' }] : []; }
  target(p) { return this.full > 0 && this.t > 1.5 && p.pos.distanceTo(this.pos) < 1.3 ? { pos: this.pos, label: 'Lap up the milk', range: 1.3, weight: -0.5, act: () => { this.s = 0; this.from = p.pos.clone(); this.face = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); this.tick = 0; p.attach(this); } } : null; }
  control(dt, p, input, mv) {
    this.s += dt; const u = smooth(0, 0.35, this.s); p.yaw = this.face; tmp.copy(this.pos).addScaledVector(new V(Math.sin(this.face), 0, Math.cos(this.face)), -0.52); p.pos.lerpVectors(this.from, tmp.setY(this.level.physics.ground(tmp.x, tmp.z, this.from.y + 0.3).y), u); p.pose = 'stalk'; p.happy = 1;
    if (this.s > 0.5) { this.full = Math.max(0, this.full - dt / 4.2); p.model.purr = 0.5; if ((this.tick -= dt) < 0) { this.tick = 0.24; this.game.audio.lap(); p.model.lookT.pitch = 0.25 + (this.dip = !this.dip) * 0.22; } }
    if (this.full <= 0) { this.done = true; this.earn(6, 'Milk moustache', p.pos); this.game.particles.hearts(tmp.copy(p.pos).setY(p.pos.y + 0.7), 5); return false; } return !(this.s > 0.8 && (mv.mag > 0.4 || input.hit('jump')));
  }
  released(p) { p.model.purr = 0; }
  update(dt) { if (!this.g.visible) return; this.t += dt; const u = smooth(0, 1.2, this.t); this.g.position.lerpVectors(this.a, this.pos, u); this.g.position.y += Math.sin(u * Math.PI) * 0.06; const r = lerp(0.075, 0.128, Math.sqrt(this.full)); this.milk.scale.set(r, 1, r); this.milk.position.y = lerp(0.017, 0.033, this.full); this.milk.visible = this.full > 0.02; if (this.t < 1.3 && this.t + dt >= 1.2 && !this.set) { this.set = true; this.game.audio.tone({ f: 1900, f1: 1700, t: 0.12, g: 0.05, type: 'triangle' }); } }
}

/** Knitted, red with a white cross-stripe, and long enough to have a loose end. */
function makeScarf(env) {
  const tex = canvasTexture(256, 64, (g) => { g.fillStyle = '#b3222c'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#f0e8da'; for (const x of [40, 60, 168, 188]) g.fillRect(x, 0, 10, 64); for (let y = 0; y < 64; y += 8) for (let x = 0; x < 256; x += 8) { g.strokeStyle = 'rgba(40,0,0,.32)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 6); g.lineTo(x + 8, y); g.stroke(); } }); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 1);
  const m = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 1.5, roughness: 1, envMap: env, envMapIntensity: 0.6, side: THREE.DoubleSide }), g = new THREE.Group(), add = (geo) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  for (const [y, r, t, z] of [[-0.006, 0.079, 0.021, 0], [0.016, 0.072, 0.019, 0.12]]) { const q = add(new THREE.TorusGeometry(r, t, 12, 40).rotateX(Math.PI / 2)); q.position.y = y; q.rotation.z = z; q.scale.set(0.95, 0.92, 1.02); }
  add(new THREE.SphereGeometry(0.026, 16, 12)).position.set(0.045, -0.012, 0.075);
  const s = new THREE.PlaneGeometry(0.046, 0.13, 4, 10), P = s.attributes.position; for (let i = 0; i < P.count; i++) { const v = 0.5 - P.getY(i) / 0.13; P.setZ(i, Math.sin(v * 2.6) * 0.02 + Math.cos((P.getX(i) / 0.046) * TAU) * 0.002); } s.translate(0, -0.065, 0); s.computeVertexNormals(); const end = add(s); end.position.set(0.05, -0.02, 0.092); end.rotation.set(-0.75, 0.3, 0.25); g.position.set(0, 0.03, 0.03); g.rotation.x = 0.68; return g;
}
