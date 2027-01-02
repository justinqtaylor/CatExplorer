import * as THREE from 'three';
import { each } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { makeNoiseTexture } from '../../world/synth.js';
import { Physics } from '../../core/physics.js';
import { ShipMusic } from '../ship/music.js';
import { SUNNY } from './songs.js';
import { AWAY, FARTHER, goal } from '../ship/goal.js';
import P from './plan.json';
import { PLANET, SUN, Sky } from './sky.js';
import { far, kittiwake, on } from './hull.js';
import { film } from './film.js';
import { eye, fetchModels } from './model.js';
import { Tern } from './tern.js';
import { Flight } from './flight.js';
import { Adrift } from './adrift.js';
import { Beam } from './beam.js';
import { AtTheWindow, Dish, Dock, LIST, Lost, Net, Paws } from './tasks.js';
import { Lounge } from './window.js';
import { Home } from './home.js';
import { Radio } from './radio.js';
import { PLACE, World } from './world.js';
import { Rush } from './rush.js';
import { Walk } from './walk.js';
import { Outside } from './outside/index.js';
import { space } from './look.js';

const V = THREE.Vector3, v = new V();

/** Level 5, outside: Tern 2, the Kittiwake, and whatever drifts around her. The points and the notes are those of the ship. See LEVEL5.md */
export class SpaceLevel {
  constructor(game) {
    this.game = game; this.name = 'Outside'; this.tagline = 'Tern 2, night watch on board'; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0); this.time = 0; this.shared = shared; this.goal = goal(game); this.worth = FARTHER; this.score = ShipMusic; this.found = {}; this.beacon = null; this.spawn = { x: 0, z: 0, yaw: 0 }; this.dust = [0.6, 0.6, 0.58]; this.timers = []; this.walled = { x0: -8, z0: -8, w: 16, d: 16 }; this.photo = space.photo = !!game.photo; this.solids = []; this.middle = new V(0, 5, 0); this.wide = 260; this.toys = [];
    this.text = { lead: 'You are a cat in a very small shuttle, with a whole lot of nothing around it.', portal: '', time: 'Time outside', stay: 'Stay out here', far: '' }; this.spots = []; /* what she can do out there without the shuttle, see walk.js */ this.outside = []; this.every = []; this.far = far; this.activities = LIST.map((a) => ({ ...a, got: 0 })); /* it stands on the small world, never out here */ const L = this; this.portal = { isOpen: false, get elsewhere() { return AWAY(game); }, amount: 0, center: new V(0, P.hull.y1 + 2.4, P.hull.r - 0.8), update() {}, open() {} };
  }
  get cat() { return this.game.player; }
  /** The dish is turned around and Matti has not been found: one thing leads to the next, and she always knows which */
  get leads() { const G = this.game; return !!G.noted('dish') && !G.noted('mat_found'); }
  /** Matti is home: now there is time for everything else out here */
  get after() { return !!this.game.noted('mat_home'); }
  later(secs, f) { this.timers.push({ t: secs, f }); }
  /** With every picture, until it gives back false */
  each(f) { this.every.push(f); }
  async build(step) {
    const { game, scene } = this, r = game.renderer; film(r); await step(0.1); shared.uNoise.value = makeNoiseTexture(r); shared.uSun.value.copy(SUN); this.sunDir = SUN; this.heightAt = this.height = () => 0; this.surfaceAt = () => 0; this.physics = new Physics(this.heightAt); this.terrain = { group: new THREE.Group(), normalAt: (x, z, out = new V()) => out.set(0, 1, 0), coverAt: () => 1, heightAt: this.heightAt };
    this.sky = new Sky(this); await this.sky.load(); await step(0.3);
    // One hard light, a little of it back from the planet, and next to nothing from everywhere else
    const S = (this.sun = new THREE.DirectionalLight(new THREE.Color(1, 0.80, 0.58), 5.2)); S.castShadow = true; S.shadow.mapSize.setScalar(space.photo ? 4096 : 2048); S.shadow.bias = -0.0004; S.shadow.normalBias = 0.03; scene.add(S, S.target); const p = new THREE.DirectionalLight(new THREE.Color(0.62, 0.74, 0.86), 0.34); p.position.copy(PLANET); scene.add(p, new THREE.AmbientLight(0x9fb0c8, 0.10));
    const pm = new THREE.PMREMGenerator(r), t = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), c = new THREE.CubeCamera(0.1, 100, t); c.position.set(0, 0, 0); scene.add(c); this.sky.update({ position: c.position }); const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; c.update(r, scene); r.toneMapping = tm; scene.remove(c); scene.environment = pm.fromCubemap(t.texture).texture; scene.environmentIntensity = 1; pm.dispose(); t.dispose();
    this.make = await fetchModels(r, space.photo); this.hull = kittiwake(this.make); scene.add(this.hull); await step(0.6); this.window = new Lounge(this); await this.window.load(r); await step(0.7); this.tern = new Tern(this); this.flight = new Flight(this); this.adrift = new Adrift(this); this.beam = new Beam(this); this.radio = new Radio(this); this.net = new Net(this); this.home = new Home(this); await this.home.load(r, space.photo); const paws = new Paws(this); this.batted = (k) => paws.hit(k); this.toys = [this.home, new Dish(this), new Lost(this), new AtTheWindow(this), paws, new Dock(this), (this.world = new World(this)), new Walk(this)]; this.rush = new Rush(this); this.around = new Outside(this); this.toys.push(...(await this.around.load(r, space.photo))); let by = ''; try { by = sessionStorage.getItem('catexplorer.by'); sessionStorage.removeItem('catexplorer.by'); } catch { /* the same */ } if (by === 'planet') { /* she has just come up from the small world: behind her the ground, in front of her, far away, the ship */ const at = PLACE.clone().addScaledVector(v.copy(PLACE).negate().normalize(), 250 + 420); this.flight.put(at, Math.atan2(-at.x, -at.z), Math.asin(at.y / at.length())); this.told = true; if (this.home.up()) this.later(9, () => game.hud.hint('Press B to fly back to the ship', 6)); else this.later(6, () => game.hud.hint(game.noted('mat_found') ? 'The warm light straight ahead is the Kittiwake. Press B to fly back' : 'The clicks are still coming from Matti\u2019s World, behind you', 6)); } else { const at = on(P.dock.side, P.hull.r + 16, P.dock.y); this.flight.put(at, Math.atan2(-at.x, -at.z) + 0.5, 0); } await step(0.85);
  }
  arrive(p, other, model) { model?.group.removeFromParent(); }
  setQuality() {}
  /** What the keys do in the shuttle, for the lists of keys */
  does = { move: 'Fly', mouse: 'Steer (scroll to see the shuttle from outside)', sprint: 'Faster', jump: 'Up', act: 'Beam and arms', stalk: 'Down' };
  footing() { return 'hard'; }
  hold() { return false; }
  openPortal() {}
  bestTarget() { const l = this.beam.label; return l ? { pos: this.beam.at, label: l, act() {} } : null; }
  update(dt) {
    this.time += dt; shared.uTime.value = this.time; const G = this.game, p = this.cat; shared.uCat.value.copy(p.pos); for (const k of this.timers) if ((k.t -= dt) <= 0) { k.done = true; k.f(); } if (this.timers.some((k) => k.done)) this.timers = this.timers.filter((k) => !k.done);
    if (G.rig && !G.rig.outside) { G.rig.outside = true; G.rig.snap = () => { this.flight.fresh = true; }; G.rig.update = (d) => this.flight.camera(G.camera, d); } if (G.state === 'play' && !p.host) p.attach(this.flight); if (G.state !== 'title' && G.state !== 'choose') { this.beam.update(dt); this.net.update(dt); if (this.every.length) this.every = this.every.filter((f) => f(dt) !== false); each(this.toys, dt); this.rush.update(dt); this.around.update(dt); if (!this.told && this.time > 2.5 && G.state === 'play') { this.told = true; if (!G.noted('o_out')) { G.note('o_out'); this.radio.say(['Captain Okoro', 'Tern 2, this is the bridge. We can see you.'], ['Tomek', 'I\u2019m leaving the engines off until you\u2019re back in. Take all the time you need.'], 1.2, ['Captain Okoro', 'The satellite dish is on its long arm, on the other side of the ship. Take a look at the joint behind it.']); G.hud.hint('The mouse steers. W A S D, Space and C move the shuttle, and Shift makes it faster', 8); this.later(9, () => G.hud.hint('Turn the mouse wheel to see the shuttle from outside', 4)); } else if (!this.home.up()) this.radio.say(['Noor', ['I\u2019ve closed the hatch behind you.', 'You know the way.', 'I\u2019ve written down that you\u2019re outside.'][(Math.random() * 3) | 0]]); } this.radio.update(dt); this.tern.update(dt, this.flight.push); this.adrift.update(dt); } this.#shine(); G.renderer.toneMappingExposure = 1.15; return false;
  }
  /** Near the ship the shadows are those of the whole ship. Far away from her only the boat has one */
  #shine() { if (this.game.settings.quality === 'low') { const show = this.flight.pos.length() < 48; for (const m of this.hull.small) m.visible = show; } const S = this.sun, c = S.shadow.camera, d = this.flight.pos.length(), at = this.around?.shade(this.flight.pos), near = !at && d < 150, w = at ? 13 : near ? 62 : 7; if (this.wideShadow !== w) { this.wideShadow = w; c.left = c.bottom = -w; c.right = c.top = w; c.near = 1; c.far = near ? 320 : 60; c.updateProjectionMatrix(); } if (near) S.target.position.set(0, -8, 0); else S.target.position.copy(at || this.flight.pos); S.position.copy(S.target.position).addScaledVector(SUN, near ? 160 : 30); S.updateMatrixWorld(); S.target.updateMatrixWorld(); }
  below(renderer, camera) { this.sky.update(camera); this.world.look(camera); this.window?.see(renderer, camera); this.around?.see(renderer, camera); eye(renderer, camera); }
  /** Which song belongs here, see core/soundtrack.js */
  songs = { base: 'shuttle', places: { shuttle: [SUNNY] }, at: () => 'shuttle' };
  ambience() { return { sea: 0, stream: 0, height: -0.5, wind: 0, birds: 0, indoor: 1, clock: 0, fire: 0 }; } // nothing is heard out here: the hum belongs to the ship
  titleCamera(cam, t) { const a = -0.9 + Math.sin(t * 0.03) * 0.25; cam.position.set(Math.sin(a) * 74, 20, Math.cos(a) * 74); cam.lookAt(0, -4, 0); cam.fov = 50; cam.far = 9000; cam.updateProjectionMatrix(); }
}
