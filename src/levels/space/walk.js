import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, smooth } from '../../core/util.js';
import { Floater, makeBubble } from '../../entities/bubble.js';
import { Toy } from '../toy.js';
import { Company } from './company.js';
import { far, on } from './hull.js';
import { PLANET, SUN } from './sky.js';
import { AtTheWindow } from './tasks.js';
import { Wisp } from './wisp.js';

// The air bubble maker: a small ring with a green light on it that drifts about near the ship. When the letters from Earth are in, Noor asks for it over the radio. Whoever takes it on board has a bubble of air of her own, and with it she can leave the shuttle. The card says what it does. That it also works under water is never said anywhere. See LEVEL5.md and levels/beach/dive.

const V = THREE.Vector3, v = new V(), w = new V(), n = new V(), DOOR = new V(2.75, 0.55, 0.3), REACH = 34;
/** What Noor says over the radio: when she asks for it, and when it is on board */
const ASK = ['Tern 2, before you fly that far out, you should have an air bubble maker with you, and one of ours is missing.', 'Dario lost it on a spacewalk. It\u2019s a white ring with a green light on it, and it should still be close to the white tanks.'], THANKS = 'There it is, and you can keep it!';
const CARD = { icon: 'bubble', title: 'You found an air bubble maker!', text: 'Switch it on, and it puts a bubble of air around you that you can breathe in. The crew uses it for spacewalks, and anywhere else where there\u2019s no air to breathe.' };
const WALK = { id: 'walk', name: 'Out in the bubble', hint: 'Stop the shuttle where nothing\u2019s in front of it, and then go outside', cap: 14 };

/** The ring itself: white paint, a dark grip across it, three small nozzles and a lamp */
function ring() {
  const C = new THREE.Color(), part = (g, c, m) => { const k = g.attributes.position.count, a = new Float32Array(k * 3); C.set(c); for (let i = 0; i < k; i++) C.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return m ? g.applyMatrix4(m) : g; }, M = (x, y, z, a = 0, b = 0, c = 0) => new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(a, b, c)), new V(1, 1, 1));
  const l = [part(new THREE.TorusGeometry(0.17, 0.034, 18, 64), 0xd8d6cc), part(new THREE.TorusGeometry(0.17, 0.0355, 10, 64, 0.5), 0xb8562a, M(0, 0, 0, 0, 0, 1.32)), part(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 14), 0x26292c), part(new THREE.CylinderGeometry(0.052, 0.052, 0.046, 28), 0x3a3f43, M(0, 0, 0, Math.PI / 2)), part(new THREE.CylinderGeometry(0.036, 0.040, 0.012, 28), 0x8d9498, M(0, 0, 0.028, Math.PI / 2))];
  for (let i = 0; i < 3; i++) { const a = 0.5 + (i * Math.PI * 2) / 3; l.push(part(new THREE.CylinderGeometry(0.013, 0.020, 0.030, 14), 0x565c60, M(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.044, Math.PI / 2)), part(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 6), 0x7a8084, M(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.030, Math.PI / 2))); }
  const o = new THREE.Group(), m = new THREE.Mesh(mergeGeometries(l), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.15 })), c = document.createElement('canvas'); c.width = c.height = 64; { const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.12, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  o.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.013, 16, 12), new THREE.MeshBasicMaterial({ color: 0x3dff86 })); o.lamp.position.z = 0.036; o.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: 0x46ff90, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); o.halo.position.z = 0.05; o.add(m, o.lamp, o.halo); return o;
}

export class Walk extends Toy {
  constructor(level) {
    super(level, 'walk'); const G = this.game; this.has = !!G.pockets?.has('bubble'); this.t = 0; this.calm = 0; this.on = false; this.exit = ['Click', 'Back into the shuttle']; this.sight = new V(); this.seen = 0;
    if (this.has) { this.#list(); this.#make(); } else { const o = (this.ring = ring()), k = (this.k = level.adrift.add(o, { at: on(-0.7, 30, -15), r: 0.2, heavy: 0.35, how: 'take', wide: 4, name: 'the ring with the green light', long: 80 })); k.end = 'Take it on board'; k.stow = () => { level.beam.give(); level.net.put(k, 6, () => { o.halo.visible = false; o.removeFromParent(); this.#got(); }); }; }
    if (!this.has) level.log.add({ id: 'space:bubble', main: true, title: 'The missing air bubble maker', from: 'Noor', about: 'Noor has a list of everything on board, and one of the air bubble makers is missing. Dario lost it on a spacewalk. You should have one with you before you fly farther out.', begun: () => G.noted('o_bub') || level.leads, done: () => this.has, next: () => 'It\u2019s drifting below the large round window, level with the white tanks. Look for a white ring with a green light', marks: () => [{ x: this.k.pos.x, y: this.k.pos.y, z: this.k.pos.z, near: 7, label: 'The missing air bubble maker' }] });
    // Outside of the boat is a place like any other, only the last one that comes to mind: anything else in sight goes first
    this.spot = { pos: new V(), r: 0.4, near: 9, yields: true, on: () => this.has && !this.on && !this.busy && this.calm > 0.7 && !level.rush?.aimed, label: () => 'Go outside', act: () => this.#leave() }; level.spots.push(this.spot);
    // For the picture mode, see core/snap.js: there is no ground out here, but there is the ship, and the camera must not get into it
    { const ph = level.physics, at = new V(), out = new V(); if (ph) { ph.heightAt = () => -1e5; ph.solid = (x, y, z, pad = 0.12) => this.on && this.clear(at.set(x, y, z), out) < pad; } }
  }
  /** On board. The card first, then Noor, and then how to go outside with it */
  #got() {
    const G = this.game, L = this.level; G.audio.fanfare(); G.found({ ...CARD, then: () => { this.has = true; this.#list(); this.#make(true); G.keep('bubble'); if (G.noted('o_bub') || L.leads) L.log.ended('space:bubble'); L.radio.say(0.8, ['Noor', THANKS], 0.6, () => G.hud.hint('Stop the shuttle, and you can go outside in the bubble', 7)); } });
  }
  /** Noor asks for it once the letters are in and everybody has had a moment with them */
  #ask(dt) { const G = this.game, L = this.level; if (this.has || !G.noted('dish') || G.noted('o_bub') || (G.noted('mat_found') && !G.noted('mat_home')) /* first he has to get home */) return; const near = L.flight.pos.length() < 260; /* and only beside the ship, where it is */ this.quiet = near && G.state === 'play' && !L.radio.busy && !L.mail?.on && !L.world.dive && !L.flight.held && !this.k.held ? (this.quiet || 0) + dt : 0; if (this.quiet < (L.leads ? 1.5 : 7)) return; L.radio.say(...ASK.map((t) => ['Noor', t]), 0.4, () => { if (this.has) return; G.note('o_bub'); L.log.began('space:bubble'); }); }
  #list() { const L = this.level; if (!L.activities.some((a) => a.id === 'walk')) { const got = Math.min(WALK.cap, this.game.progress?.got?.walk || 0); L.activities.push({ ...WALK, got, closed: got >= WALK.cap }); if (L.log) L.log.all = null; } }
  /** How much room there is around the middle of the bubble */
  get room() { const c = this.float.c; return this.#far(c.x, c.y, c.z); }
  /** How far p is from the nearest solid thing, the shuttle with its arms and its railing among them, and in `out` the way that leads away from it. For whoever flies along by himself, see jets.js */
  clear(p, out) { let d = far(p, out); for (const f of this.level.solids) { n.set(0, 0, 0); const k = f(p, n); if (k < d) { d = k; if (n.lengthSq() > 0.01) out.copy(n); } } const T = this.level.tern; T.local(p, v); v.z -= clamp(v.z, -1.7, 3.2); const l = v.length(), k = l - 1.62; if (k < d) { d = k; out.copy(v).divideScalar(l || 1).applyQuaternion(T.group.quaternion); } return d; }
  /** How far the nearest solid thing is: the ship, the small world, the shuttle, and what drifts about */
  #far = (x, y, z) => { w.set(x, y, z); let d = far(w, n); for (const f of this.level.solids) d = Math.min(d, f(w, n)); const T = this.level.tern.local(w, v); T.z -= clamp(T.z, -1.5, 1.5); return Math.min(d, Math.hypot(T.x, T.y, T.z) - 1.42); };
  /** The bubble, and everything that goes outside with her. When she already has it, this happens while the place loads */
  #make(late) {
    if (this.float) return; const G = this.game, P = PLANET.toArray().map((k) => k.toFixed(4)).join(); this.bubble = makeBubble({ env: `vec3 around(vec3 d){ float p = dot(d, vec3(${P})); return vec3(.010,.012,.020) + vec3(.10,.10,.10)*smoothstep(.2, 1., p); }`, sun: SUN.toArray(), rim: 2.2 }); this.bubble.mesh.visible = false; this.level.scene.add(this.bubble.mesh);
    // She does not get far from the boat, and she glides on for a while when she stops paddling
    this.float = new Floater(this.game, this.bubble, this.#far, { pace: [2.3, 4.4], drag: 0.42, grip: 1.3, hold: (c, vel, dt) => { v.copy(this.level.flight.pos).sub(c); const m = v.length(); if (m > REACH) vel.addScaledVector(v.divideScalar(m), Math.min(m - REACH, 8) * 1.1 * dt); }, bump: (k) => { this.float.jolt = Math.min(1.6, k * 0.5); this.game.audio.tone({ f: 190, f1: 96, t: 0.16, g: 0.05 * Math.min(1, k / 4), wet: 0.3 }); } }); this.company = new Company(this); this.wisp = new Wisp(this); if (G.pockets.has('orb')) import('../../entities/orb.js').then((m) => this.#warm(m.makeOrb())); if (G.pockets.has('thread')) import('./yarn.js').then((m) => { this.yarn = new m.Yarn(this); this.#warm(this.yarn.group); if (this.on) this.level.spin = () => this.yarn.cast(); }); if (late) this.#warm(this.level.scene);
  }
  /** Its shaders are made while nobody is waiting for them, but not before the first picture: until then they'd turn out differently, and be made once more */
  #warm(o) { if (!this.ready) { (this.cold ||= []).push(o); return; } const G = this.game, R = G.renderer, was = R.getRenderTarget(); R.setRenderTarget(G.composer?.renderTarget1 ?? null); R.compileAsync(o, G.camera, this.level.scene).catch(() => {}); R.setRenderTarget(was); }
  #dark(f) { const G = this.game, L = this.level; this.busy = true; G.hud.fade(true, '#000'); L.later(0.42, () => { f(); G.hud.fade(false, '#000'); this.busy = false; }); }
  #leave() {
    const L = this.level, G = this.game, F = L.flight, T = L.tern; L.beam.let(true); F.held = () => { F.vel.multiplyScalar(0.8); F.push.set(0, 0, 0); }; G.audio.whump(0.4); G.audio.hiss({ f0: 2600, f1: 500, t: 0.9, g: 0.05 });
    this.#dark(() => { this.#make(); const p = G.player, B = this.float, R = G.rig; this.on = true; this.t = 0; F.vel.set(0, 0, 0); B.put(T.world(DOOR, w), Math.atan2(F.pos.x - w.x, F.pos.z - w.z) + 2.2, 0.12); T.world(v.set(DOOR.x + 1, DOOR.y, DOOR.z), v).sub(w); B.v.copy(v).multiplyScalar(0.7); this.bubble.mesh.visible = true; p.model.group.visible = true; p.attach(this); this.company.start(); L.wisp = this.wisp; if (this.yarn) L.spin = () => this.yarn.cast(); this.was = R.update; R.update = (dt, input, q, ph, set) => { if (p.host === this) B.film(dt, input, set, { most: [1.8, 9] }); }; L.bestTarget = () => this.target; T.inside.visible = false; T.outside.visible = true; });
  }
  /** Back into the seat, however she comes to be there */
  #in() { if (!this.on) return; this.does = null; const L = this.level, G = this.game, F = L.flight; this.on = false; this.company.end(); this.yarn?.stop(); delete L.wisp; delete L.spin; this.home = this.target = null; delete L.bestTarget; if (this.was) G.rig.update = this.was; F.held = null; this.bubble.mesh.visible = false; const g = G.player.model.group; g.rotation.order = 'YXZ'; g.rotation.set(0, 0, 0); G.camera.near = 0.05; F.fresh = true; this.calm = -1.5; if (G.state === 'play') G.player.attach(F); }
  released() { this.#in(); }
  control(dt, p, input) {
    const F = this.float, L = this.level; if (this.busy) { F.steer(dt, STILL); F.dress(p); return true; }
    /* something she does out here can take over for as long as it gives back true: walk.does = (dt, p, input) => true */ if (this.does) { if (this.does(dt, p, input)) { F.dress(p); return true; } this.does = null; }
    if (input.hit('act')) { if (this.target) this.target.act(); else if (!this.home) this.home = { t: 0 }; else this.home = null; }
    // On her way back the bubble goes by itself, round the boat and to its side. Any key of hers stops it
    if (this.home) { const m = input.move, H = this.home; H.t += dt; if (H.t > 0.4 && Math.hypot(m.x, m.y) > 0.3) this.home = null; else { L.tern.world(DOOR, w).sub(F.c); const l = w.length(); if (l < 0.9 || H.t > 25) { this.game.audio.whump(0.4); this.#dark(() => this.#in()); } n.copy(w).divideScalar(l || 1).multiplyScalar(clamp(l * 0.9, 1, 5.5)); F.v.lerp(n, 1 - Math.exp(-2.4 * dt)); F.steer(dt, { move: STILL.move, is: () => false }); F.dress(p); return true; } }
    F.steer(dt, input); F.dress(p); input.asked = !this.target; return true;
  }
  /** Things to do out here without the shuttle put themselves into level.outside: { pos, r, on(), label(), act(walk) }. The nearest one within its reach r counts */
  #nearest() { let best = null, bd = 1e9; for (const o of this.level.outside) { const d = this.float.c.distanceTo(o.pos); if (d < o.r && d < bd && o.on()) { bd = d; best = o; } } return best && { pos: best.pos, label: best.label(), act: () => best.act(this) }; }
  #window() { return (this.pane ||= this.level.toys.find((k) => k instanceof AtTheWindow)); }
  update(dt) {
    const L = this.level, G = this.game, F = L.flight, k = this.k; this.t += dt; this.#ask(dt);
    if (k && !k.gone) { const b = 0.5 + 0.5 * Math.sin(L.time * 2.4), s = smooth(0.55, 0.95, b), d = G.camera.position.distanceTo(k.pos); this.ring.lamp.material.color.setRGB(0.06 + 0.2 * s, 0.35 + 1.4 * s, 0.16 + 0.5 * s); this.ring.halo.material.opacity = 0.12 + 0.88 * s; this.ring.halo.scale.setScalar(0.16 + clamp(d * 0.011, 0, 0.75)); }
    if (this.has && !this.on) { this.calm = F.vel.length() < 0.7 && F.push.lengthSq() < 0.01 && !L.beam.has && !F.held && G.state === 'play' ? this.calm + dt : Math.min(this.calm, 0); const c = G.camera; n.set(0.208, -0.126, -1).normalize().applyQuaternion(c.quaternion); this.spot.pos.copy(c.position).addScaledVector(n, 7); }
    if (this.company && !this.ready && G.state === 'play') { this.ready = true; this.company.prime(); for (const o of this.cold || []) this.#warm(o); this.cold = null; }
    if (!this.on) return; const p = G.player, B = this.float; if (p.host !== this) { this.#in(); return; }
    F.push.set(0, 0, 0); B.settle(dt, p); { const O = G.orb, u = this.bubble.U.uOrb.value; /* it is mirrored in the skin */ if (O && O.k > 0) u.set(O.pos.x, O.pos.y, O.pos.z, O.k); else u.w = 0; } p.model.group.visible = B.dist === undefined || B.dist > 0.55;
    // Whatever drifts in her way is pushed along, and gives her a small push back
    for (const o of L.adrift.list) { if (o.stuck || o.held) continue; v.copy(o.pos).sub(B.line(o.pos, n)); const m = v.length(), over = B.size + o.r - m; if (over <= 0 || m < 1e-3) continue; v.divideScalar(m); const into = B.v.dot(v) - o.vel.dot(v); if (into > 0) { w.copy(o.pos).addScaledVector(v, over - o.r); L.adrift.hit(o, w, n.copy(v).multiplyScalar(into * 0.8 * Math.min(1, o.heavy))); B.v.addScaledVector(v, -into * clamp(o.heavy / 3, 0.05, 0.9)); B.jolt = 1.2; G.audio.tone({ f: 240, f1: 130, t: 0.14, g: 0.04, wet: 0.3 }); if (!this.pushed) { this.pushed = true; this.earn(3, 'It drifts away', o.pos); } } o.pos.addScaledVector(v, over * 0.5); }
    // And nothing drifts through the camera, or stays right between it and her
    { const cam = G.camera.position, y = w.copy(B.c).sub(cam), l = y.lengthSq() || 1; for (const o of L.adrift.list) { if (o.stuck || o.held) continue; v.copy(o.pos).sub(cam); const k = clamp(v.dot(y) / l, 0, 1), near = k < 0.75; v.addScaledVector(y, -k); const m = v.length(), over = o.r * 1.2 + 0.3 - 0.15 * k - m; if (over <= 0 || m < 1e-3 || !near) continue; v.divideScalar(m); o.pos.addScaledVector(v, over * (1 - Math.exp(-(k > 0 ? 3 : 12) * dt))); const e = o.vel.dot(v); if (e < 0.3) o.vel.addScaledVector(v, (0.3 - e) * Math.min(1, 4 * dt)); } }
    this.yarn?.update(dt); if (this.t > 7 && !this.paid) { this.paid = true; this.earn(6, 'Stars all around', B.c); }
    const W = this.#window(); this.target = !this.busy && W && B.c.distanceTo(W.pos) < 3 && !this.waved ? { pos: W.pos, label: 'Tap on the glass', act: () => { this.waved = true; G.player.swat(); for (const s of [0, 0.22]) L.later(s, () => G.audio.tick(1)); L.later(0.9, () => { W.hi = 5; this.earn(5, 'She waves back', W.pos); }); L.later(6, () => { this.waved = false; }); } } : this.busy || this.does ? null : this.#nearest();
    const S = this.sight; if (this.does && L.around?.lies) Floater.look(G.rig, S).multiplyScalar(4).add(B.c); /* she lies somewhere and looks out */ else if (this.does && L.around?.asks) S.copy(L.around.at); else if (this.target) S.copy(this.target.pos); this.seen = this.target || this.waved || (this.does && S.distanceTo(B.c) < 5) ? 2 : Math.max(0, this.seen - dt);
  }
  /** What she has right in front of her: something to click on, and after the click for as long as it takes. Whoever is with her keeps out of the picture there and looks at it as well, see company.js and jets.js */
  get eye() { return this.on && this.seen > 0 ? this.sight : null; }
  markers() { return []; }
}
const STILL = { move: { x: 0, y: 0 }, is: () => false, hit: () => false };
