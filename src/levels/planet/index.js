import * as THREE from 'three';
import { aim } from '../../core/aim.js';
import { STAR } from '../../core/particles.js';
import { lerp, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { makeNoiseTexture } from '../../world/synth.js';
import { Toy } from '../toy.js';
import { Frame, R, apart, at } from './ball.js';
import { RoundPhysics } from './physics.js';
import { Air, slopes, world } from './air.js';
import { Land } from './land.js';
import { Things } from './things.js';
import { fetchAll, furnish } from './furnish.js';
import { shareLand } from './stone.js';
import { Meadow } from './meadow.js';
import { Herd } from './mount.js';
import { Compass } from './compass.js';
import { Landing, came, eye, fetchModels } from './landing.js';
import { planet } from './look.js';
import { fetchSkin } from './skin.js';
import { Mirror } from './mirror.js';
import { film } from '../space/film.js';

const V = THREE.Vector3, N = new V();
/** No music yet: only the wind. */
class Quiet { schedule() {} }

/** The places that can be told apart. For now being there is all there is to it; it shows that the marks lead somewhere. */
class Places extends Toy {
  constructor(level) { super(level, 'places'); this.been = new Set(['start']); this.t = 0; }
  markers() { const T = this.level.things, left = T.places.filter((p) => !this.been.has(p.id)); return (left.length ? left : T.places).map((p) => ({ pos: this.level.compass.place(p.d, p.high, p.id), label: p.name })); }
  update(dt) { if ((this.t -= dt) > 0) return; this.t = 0.3; for (const p of this.level.things.places) if (!this.been.has(p.id) && apart(p.d, this.level.top) < 13) { this.been.add(p.id); this.earn(3, p.name, this.cat.pos); } }
}

/** The small world: a ball of land that one can run around. Not finished, and not part of the website. ball.js says how the round ground works, and why nobody else has to know. */
export class PlanetLevel {
  constructor(game) {
    this.game = game; this.name = 'A small world'; this.tagline = 'Whoever goes straight ahead comes back'; this.scene = new THREE.Scene(); this.scene.background = null; this.time = 0; this.goal = 150; /* the same as on the ship, whose points these are */ this.score = Quiet; this.found = {}; this.beacon = null; this.dust = [0.44, 0.38, 0.29]; this.toys = []; this.photo = planet.photo = !!game.photo; this.top = new V(0, 1, 0); this.high = 0;
    this.text = { lead: 'You are a cat on a world so small that you can see it curve.', portal: '', time: 'Time on the small world', stay: 'Stay here', far: '' }; this.walled = { x0: 0, z0: 0, w: 1, d: 1 }; /* core/walls.js finds nothing: things.js answers in its place */ this.portal = { isOpen: false, center: new V() };
    this.activities = [{ id: 'ride', name: 'Around the world', hint: 'A large calm animal stands near the place where you began. Ride it, and keep straight ahead', cap: 28 }, { id: 'places', name: 'Places on the way', hint: 'Nine of them, all around the world. Press F to see where they are', cap: 27 }]; for (const a of this.activities) a.got = 0;
  }
  get cat() { return this.game.player; }
  /** Whoever asks for the beginning gets the world turned back to it. */
  get spawn() { return this.land(this.landing?.mode === 'down' ? this.landing.foot.clone().normalize() : at(0, 0)); }
  /** Turns the ball so that a place is on top, and says where to put her: right there, or as near as there is dry and level ground with nothing on it. It is also how the shuttle will set her down anywhere. */
  land(d, yaw = 0) { const f = this.frame, to = new V(); for (let i = 0; i < 900; i++) { const m = 0.6 * i ** 0.75; f.put(d); to.set(Math.sin(i * 2.4) * m, 0, Math.cos(i * 2.4) * m); if (m) { f.ball(to.x, 0, to.z, to).normalize(); f.put(to); } if (this.dry() && !this.physics.ground(0, 0, 1e4).col && !this.physics.resolve(to.set(0, this.heightAt(0, 0), 0), 0.4, 1, 0.3)) break; } this.keep = null; return { x: 0, z: 0, yaw }; }
  /** Can she stand on the ground here, x and z in her own world? */
  dry(x = this.frame.x, z = this.frame.z) { return this.heightAt(x, z) > 0.8 && this.physics.normalAt(x, z, N).y > 0.75; }
  /** The place she is put back to after falling into the water is written down on the ball, because she may have ridden a long way since. */
  #remember(p, f) { const S = (this.keep ||= { on: new V(1e9, 0, 0), ball: new V() }); if (!S.on.equals(p.safe)) f.ball(p.safe.x, p.safe.y, p.safe.z, S.ball); return S; }

  async build(step) {
    const { game, scene } = this, r = game.renderer, t0 = performance.now(), time = (n) => (this.times[n] = Math.round(performance.now() - t0)); this.times = {}; film(r); await step(0.05); const skins = fetchSkin(r, this.photo), ship = fetchModels(r, this.photo), models = fetchAll(r, this.photo); shared.uNoise.value = makeNoiseTexture(r); world.uSlope.value = slopes(shared.uNoise.value); this.frame = new Frame(); this.globe = new THREE.Group(); scene.add(this.globe); this.air = new Air(this); this.env = this.air.mirror(r); this.mirror = new Mirror(this); this.ground = new Land(this); this.globe.add(this.ground.group); await this.ground.build((k) => step(0.05 + k * 0.6), this.mirror.uniforms); time('land'); shareLand(); await skins; time('skins'); await this.air.sow(); time('stars');
    this.things = new Things(this); const all = await models; time('models'); furnish(this.things, all); this.meadow = new Meadow(this, all.plants.shapes, this.photo); this.globe.add(this.meadow.group); this.things.settle(); this.globe.add(this.things.group); { const P = (this.parked = new THREE.Group()); this.things.parked.matrix.decompose(P.position, P.quaternion, P.scale); this.globe.add(P); } /* the shuttle stands here from the start. The real one: parked.add(make('boat')), and things.kinds.shuttle.hidden = true, so that the simple shape only stops her */ time('things'); await step(0.75); this.physics = new RoundPhysics(this.frame, this.things); this.heightAt = this.physics.heightAt; this.terrain = { group: this.globe, heightAt: this.heightAt, normalAt: (x, z, o) => this.physics.normalAt(x, z, o), coverAt: () => 0 }; this.water = { ripple: (x, z) => this.ground.ripple(x, z) }; this.compass = new Compass(this);
    { const P = game.particles, emit = P.emit.bind(P); P.emit = (o) => { const k = o.shape >= STAR ? 1 : lerp(0.12, 1, this.air.day ?? 1); emit({ ...o, r: (o.r ?? 1) * k, gr: (o.gr ?? 1) * k, b: (o.b ?? 1) * k }); }; } // dust and drops have no light of their own and would glow at night
    this.herd = new Herd(this); this.landing = new Landing(this, await ship); this.toys = [this.herd, new Places(this), this.landing]; if (came()) this.landing.arrive(); time('ship'); await step(0.88);
  }
  arrive(p, other, model) { model?.group.removeFromParent(); }
  setQuality(q) { const low = (this.things.low = q === 'low'), S = this.air.key.shadow, n = this.photo ? 4096 : low ? 1024 : 2048; this.meadow.sizes(low); if (S.mapSize.x !== n) { S.mapSize.set(n, n); S.map?.dispose(); S.map = null; } this.air.wide(this.photo ? 34 : low ? 20 : 27); }
  footing(p) { return p.y > 17 ? 'hard' : 'grass'; }
  /** There is no edge. */
  hold() { return false; }
  openPortal() {}
  bestTarget(p) { return p.host ? null : aim(this, p); }
  /** A mark that leads to a place on the ball, also around the curve. */
  lead(b, label, id = label) { return { pos: this.compass.at(b, id), label }; }

  update(dt) {
    this.time += dt; const p = this.cat, f = this.frame, G = this.game; shared.uTime.value = this.time; if (G.rig.walls !== this.things) { G.rig.walls = this.things; this.physics.rig = G.rig; }
    const S = this.#remember(p, f); f.roll(p.pos); f.here(S.ball, p.safe); S.on.copy(p.safe); this.globe.position.set(f.x, -R, f.z); this.globe.quaternion.copy(f.q); this.top.set(f.m[3], f.m[4], f.m[5]); shared.uCat.value.copy(p.pos); this.air.update(); for (const t of this.toys) t.update(dt); return false;
  }
  /** Right before the picture is drawn, when the camera has its final place. */
  below(renderer, camera) { this.air.look(camera); const e = world.uEye.value; this.high = e.length() - R; this.ground.update(e, camera); this.things.update(e); this.meadow.update(e, camera); this.mirror.draw(renderer, camera, this.ground.sea && this.high < 30 && !this.things.low, [this.air.dome, this.air.stars, this.meadow.group, ...this.ground.seas]); eye(renderer, camera); }
  ambience() { return { sea: 0, stream: 0, height: smooth(8, 26, this.cat.pos.y), wind: 0.12, birds: 0, indoor: 0, clock: 0, fire: 0 }; }
  /** From outside, slowly around it: day on one side, night on the other. */
  titleCamera(cam, t) { const f = this.frame, w = 0.9 + t * 0.03, d = R * 2.55; cam.position.set(f.x + Math.sin(w) * d, -R + Math.sin(0.35 + Math.sin(t * 0.05) * 0.2) * d, f.z + Math.cos(w) * d); cam.lookAt(f.x, -R, f.z); }
}
