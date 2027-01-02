import * as THREE from 'three';
import { aim } from '../../core/aim.js';
import { STAR } from '../../core/particles.js';
import { each, lerp, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { makeNoiseTexture } from '../../world/synth.js';
import { Frame, R, LANDING, apart, at, onIce } from './ball.js';
import { RoundPhysics } from './physics.js';
import { LAKE, footing, onSalt } from './salt.js';
import { Air, slopes, world } from './air.js';
import { Land } from './land.js';
import { coarse, Things, shuttle } from './things.js';
import { fetchAll, furnish } from './furnish.js';
import { shareLand } from './stone.js';
import { Meadow } from './meadow.js';
import { fetchBody } from './coat.js';
import { Herd } from './mount.js';
import { share } from './walker.js';
import { Compass } from './compass.js';
import { Finds } from './finds.js';
import { Company } from './company.js';
import { Warm } from './warm.js';
import { Seeds } from './seeds.js';
import { Rings } from './rings.js';
import { Tracks } from './tracks.js';
import { Story } from './story.js';
import { Landing, came, eye, fetchModels } from './landing.js';
import { planet } from './look.js';
import { fetchSkin } from './skin.js';
import { surveyed } from './survey.js';
import { standIns } from './early.js';
import { Mirror } from './mirror.js';
import { film } from '../space/film.js';
import { fetchFigure } from '../ship/figure.js';
import { FARTHER, goal } from '../ship/goal.js';
import { napActivity } from '../naps.js';
import { PLANET_NAPS, planetNaps } from './beds.js';
import { Picker } from './picker.js';
import { Cavern } from './cavern.js';
import { CAVERNS as SONG, CRASH, PLUTO, RIDER } from './songs.js';
import { CAVERNS, Under } from './under.js';
import { LANDS, Lands } from './lands.js';
import { Hoppers } from './hoppers.js';
import { Diggers } from './diggers.js';
import { Wanderers } from './wanderers.js';
import { Flyers } from './flyers.js';
import { Glints } from './glints.js';
import { Tripods } from './tripod.js';
import { WILD, Waders } from './waders.js';
import { ASLEEP, Sleepers } from './sleepers.js';
import { LEAVES, Leaves } from './leaftrees.js';
import { BUD, Bud } from './bud.js';
import { STRAY, Stray } from './stray.js';
import { Crown } from './crown.js';
import { Snails } from './snails.js';
import { Volcanoes } from './volcanoes.js';
import { Below } from './below.js';
import { COLD, Drift } from './drift.js';
import { Hollow, Round, hidden } from './yarn.js';
import { WorldMap } from './worldmap.js';
import { bring } from '../corn/has.js';

const V = THREE.Vector3, N = new V();
/** What her paws and somebody who lands throw up. */
const EARTH = [0.44, 0.38, 0.29], SNOW = [0.55, 0.64, 0.75];
/** Nothing but the songs and the wind. */
class Quiet { schedule() {} }

/** The small world: a ball of land that one can run around. Not finished, and not part of the website. ball.js says how the round ground works, and why nobody else has to know. */
export class PlanetLevel {
  constructor(game) {
    this.game = game; this.name = 'Matti\u2019s World'; this.tagline = 'Keep going straight ahead, and you\u2019ll end up where you started'; this.scene = new THREE.Scene(); this.scene.background = null; this.time = 0; this.goal = goal(game); this.worth = FARTHER; /* one meter for all of Level 5 */ this.score = Quiet; this.found = {}; this.beacon = null; this.dust = EARTH; this.toys = []; this.photo = planet.photo = !!game.photo; this.top = new V(0, 1, 0); this.high = 0;
    this.text = { lead: 'You are a cat on a world so small that you can see it curve.', portal: 'Look for the flat stone at the highest point', where: ' at the highest point of Matti\u2019s World', time: 'Time on Matti\u2019s World', stay: 'Stay here', far: '' }; this.walled = { x0: 0, z0: 0, w: 1, d: 1 }; /* core/walls.js finds nothing: things.js answers in its place */ this.portal = { isOpen: false, center: new V() };
    this.activities = [{ id: 'ride', name: 'Around the world', hint: 'There\u2019s a large, calm animal near the place where you landed. Ride it, and keep going straight ahead. If you sit still for a while, one of them will come to you', cap: 28 }, { id: 'places', name: 'An unfinished map', hint: 'Matti drew nine places from far away. Press F to see where they are', cap: 52 }, { id: 'warm', name: 'The last warm stone', hint: 'There are flat stones between the lake and the tall trees, where the evening ends. Some of them are still warm', cap: 24 }, { id: 'seeds', name: 'Flowers in the dark', hint: 'The tall seed heads near the shuttle are open in the sun. Take one with you, and shake it out where it\u2019s always night', cap: 26 }, { id: 'rings', name: 'Walk on the mirror', hint: 'The lake on the evening side has a thin crust of salt. It\u2019ll hold a cat, but none of the large animals', cap: 26 }, { id: 'tracks', name: 'Follow her own tracks', hint: 'Moss keeps a pawprint for a long time. Go far enough, and you\u2019ll come back to your own', cap: 20 }, napActivity(PLANET_NAPS)]; for (const a of this.activities) a.got = 0;
    if (game.noted('lands')) this.activities.push({ ...LANDS });
    if (game.noted('wild')) this.activities.push({ ...WILD });
    this.activities.push({ ...LEAVES }, { ...STRAY }, { ...BUD });
    if (game.noted('asleep')) this.activities.push({ ...ASLEEP });
    if (game.noted('caverns')) this.activities.push({ ...CAVERNS }); /* not a word about them before that */
    // Whatever comes from outside, or is worked out beside the page or by the graphics driver, begins right now: after this the page has more than a second to do for the cats. The lights come first, because the shaders depend on how many there are
    const r = game.renderer, f = this.photo; film(r); this.air = new Air(this); this.#prime(standIns(f)); this.soon = { land: surveyed(), skins: fetchSkin(r, f), ship: fetchModels(r, f), models: fetchAll(r, f), body: fetchBody(r), matti: game.noted('mat_home') ? Promise.resolve() : fetchFigure('matti', r, !f) }; for (const k in this.soon) this.soon[k].catch(() => {}); // whoever waits for it below gets the error
  }
  get cat() { return this.game.player; }
  /** Whoever asks for the beginning gets the world turned back to it. */
  get spawn() { return this.land(this.landing?.mode === 'down' ? this.landing.foot.clone().normalize() : at(0, 0)); }
  /** Turns the ball so that a place is on top, and says where to put her: right there, or as near as there is dry and level ground with nothing on it. It is also how the shuttle will set her down anywhere. */
  land(d, yaw = 0) { const f = this.frame, to = new V(); for (let i = 0; i < 900; i++) { const m = 0.6 * i ** 0.75; f.put(d); to.set(Math.sin(i * 2.4) * m, 0, Math.cos(i * 2.4) * m); if (m) { f.ball(to.x, 0, to.z, to).normalize(); f.put(to); } if (this.dry() && !this.physics.ground(0, 0, 1e4).col && !this.physics.resolve(to.set(0, this.heightAt(0, 0), 0), 0.4, 1, 0.3)) break; } this.keep = null; return { x: 0, z: 0, yaw }; }
  /** Can she stand on the ground here, x and z in her own world? */
  dry(x = this.frame.x, z = this.frame.z) { return this.heightAt(x, z) > 0.8 && this.physics.normalAt(x, z, N).y > 0.75; }
  /** The place she is put back to after falling into the water is written down on the ball, because she may have ridden a long way since. */
  #remember(p, f) { const S = (this.keep ||= { on: new V(1e9, 0, 0), ball: new V() }); if (!S.on.equals(p.safe)) { f.ball(p.safe.x, p.safe.y, p.safe.z, S.ball); const L = (this.steps ||= []), l = L.at(-1), m = l ? l.distanceTo(S.ball) : 9; if (m > 14) L.length = 0; if (m > 0.8) L.push(S.ball.clone()); if (L.length > 16) L.shift(); } return S; }
  /** She has fallen into the water, and in a moment she is put back to where she last stood. If that happens again and again, a bit further back each time, the way she came, or she would run right in once more. Says so, then nobody has to tell her twice. */
  #fell(p) {
    const L = this.steps || []; this.falls = this.time - (this.sunk ?? -9) < 4 ? this.falls + 1 : 0; this.sunk = this.time; if (!this.falls || !L.length) return; this.frame.ball(p.pos.x, p.pos.y, p.pos.z, N); const far = Math.min(9, 1.8 * this.falls); let i = L.length - 1; while (i > 0 && L[i].distanceTo(N) < far) i--; this.frame.here(L[i], p.safe); return 'again';
  }

  async build(step) {
    const { game, scene } = this, r = game.renderer, t0 = performance.now(), time = (n) => (this.times[n] = Math.round(performance.now() - t0)); this.times = {}; await step(0.05); const { land, skins, ship, models, body, matti } = this.soon; this.soon = null; shared.uNoise.value = makeNoiseTexture(r); world.uSlope.value = slopes(shared.uNoise.value); time('noise'); this.frame = new Frame(); this.globe = new THREE.Group(); scene.add(this.globe); { /* from far outside, as behind the title, she is smaller than a dot, but would cost more than the whole world */ let hid = null; scene.onBeforeRender = () => { const g = this.high > 90 && game.player?.model?.group; if (g && g.visible) { hid = g; g.visible = false; } }; scene.onAfterRender = () => { if (hid) hid.visible = true; hid = null; }; } this.env = this.air.mirror(r); this.mirror = new Mirror(this); const cat = game.cats?.[game.who]?.group; if (cat) { cat.traverse((o) => { if (o.material?.isMeshStandardMaterial) o.material.envMap ||= this.env; }); /* as CatModel.skylight does it later */ this.#prime(cat); } this.ground = new Land(this); this.globe.add(this.ground.group); const stars = this.air.sow(); await land; time('survey'); await this.ground.build((k) => step(0.1 + k * 0.3), this.mirror.uniforms); shareLand(); time('land');
    this.things = new Things(this); const all = await models; time('models'); furnish(this.things, all); const rocks = all.skins; this.things.settle(); this.globe.add(this.things.group); await step(0.5); this.meadow = new Meadow(this, all.plants.shapes, this.photo); this.globe.add(this.meadow.group); { const P = (this.parked = new THREE.Group()); this.things.parked.matrix.decompose(P.position, P.quaternion, P.scale); this.globe.add(P); } /* the shuttle stands here from the start. The real one: parked.add(make('boat')), and things.kinds.shuttle.hidden = true, so that the simple shape only stops her */ time('things'); await step(0.65); this.physics = new RoundPhysics(this.frame, this.things, footing); this.heightAt = this.physics.heightAt; this.terrain = { group: this.globe, heightAt: this.heightAt, normalAt: (x, z, o) => this.physics.normalAt(x, z, o), coverAt: () => 0 }; this.water = { ripple: (x, z, k) => { this.ground.ripple(x, z); if (k === 2) return this.#fell(game.player); /* game.splash, right before she is put back */ } }; this.cavern = new Cavern(this); this.compass = new Compass(this);
    { const P = game.particles, emit = P.emit.bind(P); P.emit = (o) => { const k = o.shape >= STAR ? 1 : lerp(lerp(0.12, 1, this.air.day ?? 1), 0.1, this.cavern.k) * this.cavern.gloom; emit({ ...o, r: (o.r ?? 1) * k, gr: (o.gr ?? 1) * k, b: (o.b ?? 1) * k }); }; const dust = P.dust.bind(P); P.dust = (p, ...o) => { if ((p.y > 0.05 || !onSalt(this.top)) && !onIce(this.top)) dust(p, ...o); }; /* a flooded lake has none, and ice neither */ } // dust and drops have no light of their own and would glow at night
    share(await body, all.plants.shapes); this.herd = new Herd(this); this.#prime(this.scene); time('herd'); await step(0.75); await skins; await rocks; await stars; time('skins'); const make = await ship; await matti; this.landing = new Landing(this, make); this.story = new Story(this, make); this.#prime(this.story.group); this.#prime(this.story.matti.wreck); this.toys = [this.herd, this.story, this.story.matti, new Warm(this), new Seeds(this), new Rings(this), this.landing, new Tracks(this), (this.finds = new Finds(this)), new Company(this), new Under(this), (this.worldmap = new WorldMap(this))]; this.toys.push((this.naps = planetNaps(this)), (this.lands = new Lands(this)), (this.waders = new Waders(this)), (this.hoppers = new Hoppers(this)), (this.diggers = new Diggers(this)), (this.wander = new Wanderers(this)), (this.flyers = new Flyers(this)), (this.glints = new Glints(this)), (this.stray = new Stray(this)), (this.tripods = new Tripods(this)), (this.picker = new Picker(this)), (this.crown = new Crown(this, this.picker.tree)), (this.bud = new Bud(this)), (this.swimmers = new Below(this)), new Hollow(this), (this.sleepers = new Sleepers(this)), (this.leaves = new Leaves(this)), (this.snails = new Snails(this)), (this.volcanoes = new Volcanoes(this))); this.round = new Round(this); this.drift = new Drift(this); for (const t of this.toys) if (!t.inside) { const f = t.markers; t.markers = () => (this.cavern.in ? [] : f.call(t)); } /* in the hollow F only shows what is in there */ if (came()) this.landing.arrive(); await bring(this, () => import('./corn.js')); if (this.corn) this.#prime(this.corn.group); time('ship'); await step(0.88);
  }
  /** Hands the shaders of a group over to be translated, while the page goes on building. Translating them is the longest wait of all. They are made for a picture that is drawn into a buffer, as the game does. */
  #prime(group) { const r = this.game.renderer, was = r.getRenderTarget(); r.setRenderTarget((this.buffer ||= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }))); r.compile(group, this.game.camera, this.scene);
    // And what throws a shadow is drawn a second time, with a plain material that turns its inside out, as WebGLShadowMap has it
    const plain = (this.plain ||= [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide].map((side) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side }))), own = []; group.traverse((o) => { if (o.isMesh && o.castShadow && !o.customDepthMaterial && !Array.isArray(o.material)) { own.push([o, o.material]); o.material = plain[o.material.side]; } }); r.compile(group, this.game.camera, this.scene); for (const [o, m] of own) o.material = m; r.setRenderTarget(was); }
  /** The same for whatever is made while she is already here. Ready when the graphics driver says so. */
  prime(...groups) { const r = this.game.renderer, was = r.getRenderTarget(); r.setRenderTarget(this.buffer); const all = groups.map((g) => r.compileAsync(g, this.game.camera, this.scene)); r.setRenderTarget(was); return Promise.all(all); }
  /** How far inside the mountain a place is: 0 outside, 1 when she is properly in there. */
  under(p) { return this.cavern.under(p); }
  orb(p, k, color) { return this.cavern.orb(p, k, color); }
  indoors(p) { return this.cavern.tight(p); }
  arrive(p, other, model) { model?.group.removeFromParent(); }
  setQuality(q) { const low = (this.things.low = q === 'low'), S = this.air.key.shadow, n = this.photo ? 4096 : low ? 1024 : 2048; this.meadow.sizes(low); this.#shades(low); if (S.mapSize.x !== n) { S.mapSize.set(n, n); S.map?.dispose(); S.map = null; } this.air.wide(this.photo ? 34 : low ? 20 : 27); }
  /** What throws a shadow costs as much again as it does in the picture. On a weak computer the hills throw none, and for the many small parts of the shuttle a simple shape does it, a little smaller than they are. */
  #shades(low) { for (const o of this.ground.list) o.m.castShadow = !low; this.#boat(low); }
  /** The many small parts of the shuttle throw their own shadow only while she is near it. */
  #boat(low) { this.plainBoat = low; const S = (this.shades ||= this.#stand(this.landing.boat)); for (const o of S.parts) o.castShadow = !low; S.shape.visible = low; }
  #stand(boat) { const parts = [], shape = new THREE.Mesh(shuttle(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); boat.traverse((o) => { if (o.isMesh && o.castShadow) parts.push(o); }); shape.scale.setScalar(0.95); shape.castShadow = true; boat.add(shape); const all = []; boat.traverse((o) => { if (o.isMesh && o !== shape) all.push({ o, near: o.geometry, far: this.#small(o) }); }); return { parts, shape, all }; }
  /** From thirty meters on a shuttle with a tenth of the triangles stands there, without its writing. */
  #small(o) { const M = (this.smalls ||= new Map()), g = o.geometry; if (!M.has(g)) M.set(g, o.material.defines?.INK ? new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)) : coarse(g, 0.1)); return M.get(g); }
  #afar(far) { this.farBoat = far; for (const s of this.shades.all) s.o.geometry = far ? s.far : s.near; }
  /** The secrets that the old woman's thread leads to, see entities/thread.js and yarn.js. */
  hidden() { return hidden(this); }
  /** Ice has next to no grip, see entities/player.js. */
  grip() { return onIce(this.top) ? 0.1 : 1; }
  footing(p) { return Math.abs(p.y - 0.004) < 0.002 || onIce(this.top) ? 'ice' : p.y > 17 ? 'hard' : 'grass'; }
  /** There is no edge. */
  hold() { return false; }
  openPortal() { this.story.opens(); }
  /** The meter got full somewhere else: then it opens in front of her eyes, once she has landed */
  opensLater() { return (this.story.due = true); }
  bestTarget(p) { return p.host ? null : aim(this, p); }
  /** A mark that leads to a place on the ball, also around the curve. */
  lead(b, label, id = label) { return { pos: this.compass.at(b, id), label }; }

  update(dt) {
    this.time += dt; const p = this.cat, f = this.frame, G = this.game; shared.uTime.value = this.time; if (G.rig.walls !== this.things) { G.rig.walls = this.things; this.physics.rig = G.rig; }
    const S = this.#remember(p, f); f.roll(p.pos); f.here(S.ball, p.safe); S.on.copy(p.safe); this.globe.position.set(f.x, -R, f.z); this.globe.quaternion.copy(f.q); this.top.set(f.m[3], f.m[4], f.m[5]); shared.uCat.value.copy(p.pos); this.dust = apart(this.top, COLD) < 48 ? SNOW : EARTH; this.cavern.update(dt); this.air.update(); this.cavern.shine(); each(this.toys, dt); { const plain = this.things.low || apart(this.top, LANDING) > 22; if (plain !== this.plainBoat && this.shades) this.#boat(plain); const m = apart(this.top, LANDING); if (this.shades && (this.farBoat ? m < 28 : m > 31)) this.#afar(!this.farBoat); } return !!this.story.through;
  }
  /** Right before the picture is drawn, when the camera has its final place. */
  below(renderer, camera) { this.story.film(camera); this.lands?.lift(camera); const low = this.things.low, salt = apart(this.top, LAKE) < 95; /* on the salt the picture is worth more */ this.mirror.clear = salt; this.mirror.scale = low ? 0.4 : salt ? (this.photo ? 0.85 : 0.65) : 0.5; this.air.look(camera); const e = world.uEye.value; this.high = e.length() - R; const deep = this.cavern.look(camera); /* in there nothing of the world outside can be seen */ this.globe.visible = this.air.dome.visible = this.air.stars.visible = !deep; if (!deep) { this.ground.update(e, camera); this.things.update(e, camera); this.meadow.update(e, camera); } this.drift?.update(Math.min(0.1, Math.max(0, this.time - (this.blown || 0))), camera, renderer.domElement.height, low); this.blown = this.time; this.mirror.draw(renderer, camera, !deep && this.ground.sea && this.high < 30 && (!low || salt), [this.air.dome, this.drift?.points || this.air.dome, this.cavern.root, /* from up on a hill nobody sees her and the others in the water */ ...(this.cat.pos.y > 3 && this.cat.model ? [this.cat.model.group, ...[this.game.pup, this.game.kevin].filter((b) => b?.group).map((b) => b.group)] : []), ...(apart(this.top, LANDING) > 40 ? [this.landing.boat] : []), ...(salt && !low ? [] : [this.air.stars]), this.meadow.group, ...this.herd.hairs, ...this.ground.seas]); this.cavern.mirror(renderer, camera); eye(renderer, camera); }
  /** Which songs belong here, see core/soundtrack.js. The first one begins while she comes down. When everything falls silent, they get softer */
  songs = { base: 'ground', places: { ground: [CRASH, PLUTO], under: [SONG], ride: [RIDER] }, loud: () => (this.story?.hush.on ? 0.4 : 1), at: (p) => (this.under(p.pos) > 0.5 ? 'under' : this.herd?.rider ? 'ride' : 'ground') };
  ambience() { return { sea: 0, stream: 0, height: smooth(8, 26, this.cat.pos.y) * (1 - this.cavern.k), wind: 0.12 * (1 - this.cavern.k), birds: 0, indoor: 0, clock: 0, fire: 0 }; }
  /** From outside, slowly around it: day on one side, night on the other. */
  titleCamera(cam, t) { const f = this.frame, w = 0.9 + t * 0.03, d = R * 2.55; cam.position.set(f.x + Math.sin(w) * d, -R + Math.sin(0.35 + Math.sin(t * 0.05) * 0.2) * d, f.z + Math.cos(w) * d); cam.lookAt(f.x, -R, f.z); }
}
