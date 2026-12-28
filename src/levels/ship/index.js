import * as THREE from 'three';
import { clamp, damp, smooth, wrapAngle } from '../../core/util.js';
import { aim } from '../../core/aim.js';
import { makeNoiseTexture } from '../../world/synth.js';
import { shared } from '../../world/materials.js';
import { Portal } from '../../world/portal.js';
import { ShipPhysics } from './physics.js';
import { DECK, LIVE, P, RIM, STORY, TEST, deckAt, structure, walled, where } from './plan.js';
import { ROOMS, furnish, place } from './furnish.js';
import { Drift } from './drift.js';
import { Nets } from './nets.js';
import { Lift } from './lift.js';
import { Intercom } from './intercom.js';
import { Loose } from './loose.js';
import { Boxes } from './boxes.js';
import { Mugs } from './mugs.js';
import { Water } from './water.js';
import { Hatches } from './hatches.js';
import { Sound } from './sound.js';
import { ShipMusic } from './music.js';
import { thing } from './things.js';
import { floaters } from './pals.js';
import { ship } from './look.js';
import { plain } from './plain.js';
import { gear } from './gear.js';
import { Picture } from './picture.js';
import { RAIL } from './light.js';
import { Crew } from './crew.js';
import { Dinner } from './dinner.js';
import { Phone } from './phone.js';
import { Chains } from './chains.js';
import { Chess } from './chess.js';
import { Juno } from './juno.js';
import { Dot } from './dot.js';
import { Chart } from './chart.js';
import { Matti } from './matti.js';
import { Captain } from './captain.js';
import { Keys } from './keys.js';
import { Logbook } from './logbook.js';
import { Arrival } from './arrival.js';
import { Farewell, rehearse } from './farewell.js';

const V = new THREE.Vector3(), DARK = new THREE.Color(0, 0, 0), GLOW = new THREE.Color(), CALM = { hold: 0.36, shaft: 0.36, door: 0.6, commons: 0.8, bridge: 0.7 };

/** Level 5: a large ship a long way out, with 62 people on board who have not seen an animal for eleven years. See LEVEL5.md. */
export class ShipLevel {
  constructor(game) {
    this.game = game; this.name = 'The Kittiwake'; this.tagline = 'A ship a long way out, eleven years from Earth'; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x020203); this.time = 0; this.shared = shared; this.goal = 150; this.score = ShipMusic; this.found = {}; this.beacon = null; this.spawn = TEST === 'in' ? { x: 0, z: 4.7, yaw: 0 } : STORY ? { x: 0, z: 2.85, yaw: 0 } : { x: 4.9, z: 8, yaw: -2.05 }; this.dust = [0.6, 0.6, 0.58]; this.dim = 0.3; this.timers = []; this.toys = []; this.walled = { x0: -14, z0: -14, w: 28, d: 28 }; this.photo = ship.photo = !!game.photo; this.picture = new Picture(this); this.last = new THREE.Vector3();
    this.text = { lead: 'You are a cat on a ship between the stars. Nobody on board has seen an animal for eleven years.', portal: 'Look at the big window on the bridge', time: 'Time on board', stay: 'Stay on board', far: 'There is nothing out there' };
    this.activities = [
      { id: 'boxes', name: 'Open boxes', hint: 'Seven of them in the cargo hold: in front of the workbench, on two crates, and on top of a container, with a gray crate as the step up', cap: 35 },
      { id: 'water', name: 'The tap in the galley', hint: 'In the commons, next to the stove. It is something else while the engines rest', cap: 36 },
      { id: 'mugs', name: 'Six mugs', hint: 'In the commons, on the long tables, on the bar and next to the stove. Push one while the engines rest', cap: 36 },
      { id: 'dinner', name: 'Dinner for sixty-two', hint: 'The cook is in the galley, behind the counter with the four stools', cap: 24 },
      { id: 'juno', name: 'The girl with the book', hint: 'In the commons, on the floor next to the door to the shaft', cap: 18 },
      { id: 'matti', name: 'The man with the little ship', hint: 'In the commons, on the floor at the low table with the model ship, right behind the door to the shaft', cap: 12 },
      { id: 'chess', name: 'A game of chess', hint: 'In the commons somebody sits alone at the chessboard, between the galley and the round window', cap: 16 },
      ...(LIVE.includes('bridge') ? [{ id: 'hold', name: 'Something in the hold', hint: 'On the bridge. The captain sits in the chair in the middle, in front of the big window', cap: 24 }, { id: 'keys', name: 'The keyboard on the bridge', hint: 'On the console in the middle, right under the big window', cap: 10 }] : []),
      { id: 'dot', name: 'The red dot', hint: 'In the shaft, on the gallery in front of the commons', cap: 15 },
      { id: 'phone', name: 'The telephone', hint: 'In the commons, on the pink wall next to the list of dishes. The cord hangs down', cap: 12 },
      { id: 'chains', name: 'Paper chains', hint: 'Three of them, under the ceiling of the commons. She has to come up there first', cap: 12 },
      { id: 'logbook', name: 'The logbook', hint: 'It lies open on the table with the ship', cap: 5 },
    ]; for (const a of this.activities) a.got = 0; if (STORY) rehearse(game);
  }
  get cat() { return this.game.player; }
  later(secs, f) { this.timers.push({ t: secs, f }); }
  /** Where to go for something: straight to it, or if it is on another deck, first to the open hatch and from there to the lift */
  lead(pos, label) {
    const q = this.cat.pos, here = deckAt(q.y + 0.3), there = deckAt(pos.y), fly = this.drift.floating; if (here === there) return { pos, label };
    return { pos: Math.hypot(q.x, q.z) > P.shaft.in ? new THREE.Vector3(0, here.y + 1, P.shaft.out) : fly ? new THREE.Vector3(0, there.y + 1, P.shaft.in) : new THREE.Vector3(P.lift.hx, here.y + 1, (P.lift.z0 + P.lift.z1) / 2), label: `${label}, ${fly ? (there.y > here.y ? 'up' : 'down') + ' the shaft' : 'with the lift'}` };
  }

  async build(step) {
    const { game, scene } = this, r = game.renderer; await step(0.06); shared.uNoise.value = makeNoiseTexture(r); shared.uSun.value.set(0.3, 0.8, 0.5).normalize(); this.sunDir = shared.uSun.value;
    this.heightAt = this.height = () => 0; this.surfaceAt = () => 0; const ph = (this.physics = new ShipPhysics(this.heightAt)), add = (o) => { const c = ph.addBox(o); if (o.tag === 'back') { c.tag = 'nocam'; c.back = true; } c.foot = o.tag === 'sofa' ? 'soft' : 'hard'; return c; }; ph.roof = (TEST === 'in' ? DECK.bridge.y : STORY ? DECK.commons.y : DECK.hold.y) + 2; structure(add); furnish(add);
    this.terrain = { group: new THREE.Group(), normalAt: (x, z, out = new THREE.Vector3()) => out.set(0, 1, 0), coverAt: () => 1, heightAt: this.heightAt };
    await this.picture.load(step); this.drift = new Drift(this); this.nets = new Nets(this); this.sound = new Sound(this); plain(this); this.lift = new Lift(this); gear(this); this.loose = new Loose(this); for (const o of ROOMS.loose) { if (!DECK[o.deck].open) continue; const [m, how] = thing(o.k, this.picture, o.deck), at = place(o.on, o.deck), y = ph.ground(at.x, at.z, DECK[o.deck].y + 1.6).y; m.position.set(at.x, y + how.h[1], at.z); m.rotation.y = Math.random() * 6; scene.add(m); this.loose.add(m, how); }
    this.drift.on.warn.push(() => { this.sound.chime(); game.hud.hint('The engines are about to rest', 5); }); this.drift.on.soon.push(() => { this.sound.chime(true); game.hud.hint('The engines are about to start again', 4); }); this.drift.on.drift.push(() => { if (this.drift.count === 1) game.hud.hint('Nothing has any weight now. Space pushes off and goes up, C goes down, W A S D paddles', 8); });
    const B = P.bow, tilt = Math.atan2(B.z0 - B.z1, B.y1 - B.y0); this.portal = new Portal(game, scene, { pos: new THREE.Vector3(0, DECK.bridge.y + 0.5, B.z0 - 0.6), yaw: Math.PI, w: 2.55, h: 3.35, ice: true }); this.portal.beam.removeFromParent(); this.portal.light.visible = false; this.window = new THREE.Vector3(0, DECK.bridge.y + (B.y0 + B.y1) / 2, (B.z0 + B.z1) / 2); { const d = this.portal.disc; d.position.copy(this.window); d.position.z += 0.05; d.rotation.set(tilt, Math.PI, 0, 'YXZ'); } this.pane = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt)); // It fills the pane in the middle, which leans in. `pane`: the way out of it. `portal.center` is where the marker is: the window itself, or the lift as long as she is on another deck
    this.water = new Water(this); this.crew = new Crew(this); this.chart = new Chart(this); await Promise.all([this.crew.load(), this.chart.load()]); this.dinner = new Dinner(this); this.toys = [this.lift, ...['commons', 'hold', 'bridge'].filter((k) => LIVE.includes(k)).map((k) => new Intercom(this, k)), new Hatches(this), this.dinner].map((t) => Object.assign(t, { jar: true })).concat([new Boxes(this), this.water, new Mugs(this), new Phone(this), new Chains(this), new Chess(this), new Juno(this), new Matti(this), new Dot(this), ...(this.crew.captain ? [new Captain(this), new Keys(this)] : []), new Logbook(this), (this.farewell = new Farewell(this))]); for (const t of this.toys) { const f = t.target.bind(t); t.target = (p) => { const k = f(p); return k && walled(p.pos, k.pos) ? null : k; }; } /* no paw reaches through a wall */ this.arrival = new Arrival(this); this.captain = this.toys.find((t) => t.id === 'hold'); this.crew.portraits(); this.farewell.start(); await step(0.9);
  }
  /** Nobody on board has seen an animal, so the cat who was not chosen is not here either */
  arrive(p, other, model) { model?.group.removeFromParent(); }
  setQuality() {}
  indoors(p) { const u = this.drift.paddler; if (u.under) return clamp((1 - u.back / this.game.rig.wantDist) / 0.26, 0, 3.2); const w = where(p.x, p.y + 0.3, p.z, 0.2); return w === 'shaft' && this.drift.floating ? 1 : CALM[w] ?? 0.4; }
  footing() { return 'hard'; }
  /** She never leaves the ship. If anything goes wrong she is back where she was a moment ago */
  hold(p) { if (where(p.x, p.y + 0.25, p.z, 0.02)) { this.last.copy(p); return false; } if (this.last.y) p.copy(this.last); return false; }
  /** Nobody talks over it */
  openPortal() { this.portal.open(); if (this.game.hud.open) return; this.game.hud.hush(); this.crew.quiet = 9; this.crew.next = null; }
  /** While the portal opens the camera would fly through three decks to get there. Here it gets dark for a moment instead, and then one looks at the big window from inside the bridge */
  below(renderer, camera) {
    // On the gallery the view comes from over the hole in the middle, and the rail is right in front of it. What is that near is left out of the picture
    const e = camera.position, q = this.cat.pos; if (!this.drift.floating && Math.hypot(e.x, e.z) < RIM + 0.3 && Math.hypot(q.x, q.z) > RIM) { camera.near = clamp(e.distanceTo(q) * 0.35, camera.near, 0.5); camera.updateProjectionMatrix(); }
    const g = this.game, t = g.state === 'cutscene' ? g.cut.t : -1, dark = t >= 0 && (t < 1 || t > 5.65); if (dark !== !!this.dark) g.hud.fade((this.dark = dark), '#000'); if (t < 0) return;
    if (t < 1) { camera.position.copy(g.cut.from); camera.lookAt(g.cut.look); return; } const c = this.window, k = smooth(1, 6.6, t); camera.position.set(1.25 - k * 0.55, c.y - 0.05 - k * 0.15, c.z - 6.1 + k * 1.5); camera.lookAt(c.x, c.y - 0.25, c.z);
  }
  /** What throws a soft shadow: she, whoever came along, and the loose things near her */
  shadows(bodies) {
    const m = this.cat.model, b = m.bones; if (b && m.group.visible) { m.group.updateMatrixWorld(true); bodies.bone(b.chest, 0.112, V.set(0, 0, 0.05)); bodies.bone(b.hips, 0.112, V.set(0, 0, 0)); bodies.bone(b.head, 0.082, V.set(0, 0.03, 0.04)); for (const n of ['fFootL', 'fFootR', 'hFootL', 'hFootR']) bodies.bone(b[n], 0.034, V.set(0, -0.02, 0.01)); }
    for (const k of this.game.buddies.all) this.game[k]?.shade?.(bodies); this.loose?.shade(bodies, this.cat.pos);
  }
  /** With a jar in her mouth she can take the lift, call the engine room, scratch at a hatch and bring the jar back, and nothing else */
  bestTarget(p) { return p.host && p.host !== this.drift.paddler ? (p.host.clicks ? { pos: p.gaze || this.window, label: p.host.clicks, act() {} } : null) : aim(this.dinner?.has ? { physics: this.physics, toys: this.toys.filter((t) => t.jar) } : this, p); }

  update(dt) {
    this.time += dt; const p = this.cat; shared.uTime.value = this.time; shared.uCat.value.copy(p.pos); this.physics.roof = deckAt(p.pos.y + 0.3).y + 2;
    for (const k of this.timers) if ((k.t -= dt) <= 0) { k.done = true; k.f(); } if (this.timers.some((k) => k.done)) this.timers = this.timers.filter((k) => !k.done);
    this.drift.update(dt); if (this.drift.phase === 'drift') floaters(this); this.nets.update(dt); for (const t of this.toys) t.update(dt); this.loose.update(dt, this.drift.weight); this.crew.update(dt); this.sound.update(dt); this.dim = damp(this.dim || 0, where(p.pos.x, p.pos.y + 0.3, p.pos.z, 0.2) === 'bridge' ? 1 : 0, 1.5, dt); this.game.renderer.toneMappingExposure = 1.3 + 0.35 * this.dim; /* on the dim bridge the eye opens a little */
    this.arrival.update(dt); if (this.portal.isOpen) this.portal.center.copy(this.game.state === 'cutscene' ? this.window : this.lead(this.window, '').pos); if (this.game.pending > 0 && (this.game.hud.open || this.captain?.phase || this.captain?.line.length || (this.film && !this.film.rests) || this.toys.some((t) => t.answers) || this.crew.list.some((s) => s.word > 0))) this.game.pending = Math.max(this.game.pending, 1); /* the portal waits until a talk is over, until the captain has looked, and until the rain has stopped */ this.picture.update(dt); this.#back(dt, p); this.#rise(dt);
    // In the shaft the view stays inside the hole in the middle, or every gallery she floats past would push it
    if (this.drift.floating && this.game.rig && where(p.pos.x, p.pos.y + 0.3, p.pos.z, 0.2) === 'shaft') this.game.rig.near = 0.55;
    // In the air she has to touch the pane. From the ledge she jumps in by herself as soon as she walks toward it, because the sill is in between. The portal itself only knows places on the floor
    this.portal.update(dt, p); const q = V.set(p.pos.x, p.pos.y + 0.3, p.pos.z).sub(this.window); RAIL.uDay.value.copy(this.film?.day || DARK).add(GLOW.setRGB(0.05, 0.10, 0.17).multiplyScalar(this.portal.amount)); return this.portal.amount > 0.6 && Math.abs(q.x) < 1.2 && Math.abs(q.y) < 1.8 && this.#leaps(p, q);
  }
  /** Is she through? */
  #leaps(p, q) {
    if (p.host && p.host !== this.drift.paddler) return !!this.gone; this.gone = false; if (this.drift.floating) return Math.abs(q.dot(this.pane)) < 0.5; if (p.pos.y < DECK.bridge.y + 0.35 || p.pos.z < 10.95 || p.vel.z < 0.25) return false;
    const from = p.pos.clone(), to = new THREE.Vector3(clamp(p.pos.x, -0.5, 0.5), DECK.bridge.y + 1.2, 11.75); let t = 0; this.game.audio.jump(); p.attach({ exit: [], stands: true, control: (dt) => { const u = smooth(0, 0.55, (t += dt)); p.pos.lerpVectors(from, to, u); p.pos.y += Math.sin(u * Math.PI) * 0.12; p.yaw = Math.atan2(to.x - from.x, to.z - from.z); p.pose = 'rise'; if (u > 0.9) this.gone = true; return true; }, released() {} }); return false;
  }
  /** When she sits down somewhere with a view of its own, that view may be on the other side of a counter. So it first stays with her, and moves over there as fast as it comes round */
  #over(dt, R, h) {
    let S = this.turn; if (S && S.h !== h) { S.h.look = S.to; S = this.turn = null; } if (h !== this.seen) { this.seen = h; if (h?.look && !h.soft && R.focus.distanceTo(h.look) > 0.5) { S = this.turn = { h, to: h.look, from: R.focus.clone(), d: Math.max(0.3, Math.abs(wrapAngle(R.yaw - h.yaw))), k: 0 }; h.look = S.from.clone(); } } if (!S) return;
    const want = 1 - clamp((Math.abs(wrapAngle(R.yaw - h.yaw)) - 0.12) / S.d, 0, 1); S.k += clamp(want - S.k, 0, 1.3 * dt); h.look.lerpVectors(S.from, S.to, smooth(0.25, 1, S.k)); h.look.y = S.from.y + (S.to.y - S.from.y) * smooth(0, 0.5, S.k); /* up first, and then over it */ if (S.k > 0.999) { h.look = S.to; this.turn = null; }
  }
  /** On the bridge a console or the back of a chair between her and the eye would hide her. The view rises over it, a little and slowly, instead of coming close */
  #rise(dt) {
    const R = this.game.rig, F = R?.focus; if (!F) return; this.desks ||= this.physics.colliders.filter((c) => c.tag === 'desk' || c.back); if (R.was === undefined) this.up = 0; /* the view has just been put behind her */ const t = R.pitch - (this.up || 0); let to = 0; const p = this.cat, sy = Math.sin(R.yaw), cy = Math.cos(R.yaw), up = this.up || 0;
    if (this.desks.length && !p.host?.view && !this.drift.floating /* there she goes where the view looks */ && where(p.pos.x, p.pos.y + 0.3, p.pos.z, 0.2) === 'bridge') for (const on of p.speed > 1 ? [0, 0.2, 0.4, 0.6] : [0]) /* and where she will be in a moment, so that it is up there in time */ for (let d = 0.4; d < R.wantDist * 0.85; d += 0.12) for (const c of this.desks) if (c.t0 + (c.back ? -0.1 : 0.16) > F.y && ShipPhysics.over(c, F.x + p.vel.x * on + sy * d, F.z + p.vel.z * on + cy * d, 0.1)) to = Math.max(to, Math.atan2(c.t0 + 0.2 - F.y, d) - t);
    to = clamp(to, 0, 0.7); this.rises = damp(this.rises || 0, clamp((to - up) * (to > up ? 5 : 1), -0.5, 1.6), 10, dt); this.up = clamp(up + this.rises * dt, 0, 0.7); if (this.up < 1e-4) this.up = 0; R.pitch = t + this.up;
  }
  /** When she gets up from where the view was a fixed one and there is nothing but floor around her (`soft`), it comes back to her slowly. The camera itself would be there at once */
  #back(dt, p) {
    const R = this.game.rig, h = p.host?.view; if (!R) return; this.#over(dt, R, h); if (h) { this.shot = h.soft && h.look; this.soft = null; return; } const x = p.pos.x, z = p.pos.z; if (this.shot) { const dx = this.shot.x - x, dz = this.shot.z - z; this.shot = null; if (Math.hypot(dx, dz) < 3) this.soft = { x: dx, z: dz, t: 0 }; } const S = this.soft; if (!S) return;
    const k = (1 - smooth(0, 1, (S.t += dt))) * Math.exp(16 * dt); R.focus.x = x + S.x * k; R.focus.z = z + S.z * k; if (S.t > 1) this.soft = null;
  }
  ambience() { return { sea: 0, stream: 0, height: 0, wind: 0, birds: 0, indoor: 1, clock: 0, fire: 0 }; }
  titleCamera(cam, t) { const a = Math.sin(t * 0.05) * 0.4; cam.position.set(6.9 + a * 0.3, DECK.hold.y + 2.3 + a * 0.2, 7.7 - a); cam.lookAt(-3.4, DECK.hold.y + 1.25, 4.9); }
}
