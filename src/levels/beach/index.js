import * as THREE from 'three';
import { Physics } from '../../core/physics.js';
import { damp, each, lerp, smooth } from '../../core/util.js';
import { aim } from '../../core/aim.js';
import { skyEnvironment } from '../../world/sky.js';
import { photo } from '../../photo/state.js';
import { folk } from '../../photo/folk.js';
import { makeNoiseTexture, makeSurfaces } from '../../world/synth.js';
import { shared } from '../../world/materials.js';
import { makeMaterials } from '../farm/build.js';
import { Friend } from '../friend.js';
import { AT, LAND, SEA, PLACES, TUNNEL, bluffAt, height, inLand, outAt, salinaAt, tunnelAt } from './layout.js';
import { seaward } from './island.js';
import { Land } from './land.js';
import { site } from './sites.js';
import { Soak, Tide, makeBeachSky, makeSea, sea } from './sea.js';
import { Prints, sandMaterial, stoneMaterial } from './ground.js';
import { Boats, buildBreakwater, buildDock, buildDoorway, shoreMaterials } from './build.js';
import { buildSalina } from './salina.js';
import { buildNature } from './nature.js';
import { Cave, TRENCH } from './cave.js';
import { ShyAnole } from './anole.js';
import { Buoy, Dig, Hammock, Pools, SeaGlass } from './toys.js';
import { Crabs, Fritters, Hunt, Lizards, Oysters, Turtle } from './wild.js';
import { Terns } from './terns.js';
import { Mosaic } from './mosaic.js';
import { Ponds, Waders } from './ponds.js';
import { Flamingos } from './flamingos.js';
import { Elder } from './elder.js';
import { SeaWall } from './wall.js';
import { HallRug } from './rug.js';
import { Covers } from './quilt.js';
import { INDOOR_ACTIVITIES, indoorToys } from './indoors.js';
import { Nest } from './nest.js';
import { Hermits } from './hermits.js';
import { Carts } from './carts.js';
import { Afar } from './afar.js';
import { MiniMap } from './minimap.js';
import { HIDE_ACTIVITIES, hideToys } from './hidetoys.js';
import { SCHOOL_ACTIVITIES, schoolToys } from './schooltoys.js';
import { HOME_ACTIVITIES, homeToys } from './hometoys.js';
import { STORE_ACTIVITIES, storeToys } from './storetoys.js';
import { MapPage } from './bigmap.js';
import { Aim } from './aim.js';
import { ownQuests } from './quests/own.js';
import { ahead } from './ahead.js';
import { Corn } from './corn/index.js';
import { adrift } from './adrift/index.js';
import { STOMP } from './songs.js';
import { DIVE_ACTIVITIES } from './dive/list.js';
import { BOAT_ACTIVITY, DiveBoat, OnBoard } from './town/diveboat.js';
import { Blowhole, HOLE_ACTIVITY } from './blowhole.js';
import { SPIT_ACTIVITY, SpitPool } from './spitpool.js';
import { FAR_ACTIVITIES, Kite, Lookout, LostFoal, Places, wind } from './far.js';
import { AIRPORT_ACTIVITIES, buildAirport } from './airport.js';
import { POWER_ACTIVITIES, buildPower } from './power.js';
import { ISLE_ACTIVITIES, isleToys } from './isle/index.js';
import { OPEN_ACTIVITIES, openToys } from './open/index.js';
import { WIDE_ACTIVITIES, wideToys } from './wide/index.js';
import { REEF_ACTIVITIES, reefToys } from './reeftoys.js';
import { Letter } from './letter.js';
import { Visits } from '../visits.js';
import { Climb } from '../climb.js';
import { Rival, wallGlass } from './rivals.js';
import { BeachMusic } from './music.js';
import { QUEST_ACTIVITY, Quests, questToys } from './quests/index.js';
import { CHICK_ACTIVITY } from './quests/chick.js';
import { WELL_ACTIVITY } from './quests/well.js';
import { CALF_ACTIVITY } from './roamers.js';
import { GROCERY_ACTIVITY } from './quests/groceries.js';
import { napActivity } from '../naps.js';
import { BEACH_NAPS, beachNaps } from './beds.js';
import { hidden } from './hidden.js';

// The buildings, and the animals that belong to them, come from town.js. The level also runs without that file.
const Town = Object.values(import.meta.glob('./town.js', { eager: true }))[0] || {};

/** Level 3: Salt Cay in the Turks and Caicos Islands. A small flat island with salt ponds, and a sea that goes out, uncovers things, and takes them back. See LEVEL3.md. */
export class BeachLevel {
  constructor(game) {
    this.game = game; this.name = 'Salt Cay'; this.tagline = 'Salt ponds, white sand and turquoise water'; this.scene = new THREE.Scene(); this.time = 0; this.shared = shared; this.height = height; this.goal = 400; this.before = 150; this.found = { cave: false }; this.beacon = null; this.spawn = PLACES.spawn; this.dust = [0.90, 0.84, 0.72]; this.timers = []; this.copies = () => this.town?.homes.village.copies() || []; this.walled = [{ x0: -915, z0: -60, w: 1070, d: 200 }, ...['airport', 'power'].map((id) => { const s = site(id); return { x0: Math.floor(s.x) - 90, z0: Math.floor(s.z) - 90, w: 180, d: 180 }; }), { x0: -1504, z0: 90, w: 74, d: 64 }]; this.tide = new Tide(); this.toys = []; this.fades = [];
    this.text = { lead: 'You are a cat on Salt Cay, one of the Turks and Caicos Islands. People raked salt here for three hundred years. It is quiet now, and you can go almost anywhere you like.', portal: 'Look for the old stone doorway on the grass south of the church', time: 'Time on the island', stay: 'Stay on the island', far: 'From here on it is all water, or all scrub.' };
    this.score = BeachMusic; const level = this; this.activities = [
      { id: 'elder', get name() { return level.elder.name; }, get hint() { return level.elder.hint; }, cap: 70 }, ...(Town.TOWN_ACTIVITIES ? [{ ...QUEST_ACTIVITY, name: 'What he would like to know', get hint() { return level.quests.hint; } }, CHICK_ACTIVITY, GROCERY_ACTIVITY, WELL_ACTIVITY, CALF_ACTIVITY] : []),
      { id: 'cart', name: 'Catch a ride', hint: 'On Victoria Street, where they stop if you wait', cap: 14, again: true }, { id: 'glass', name: 'Sea glass', hint: 'On the beaches, and most of it where the waves run up. The beach below the school has the most', cap: 30, again: true }, { id: 'mosaic', name: 'The glass window', hint: 'By the road, next to the Brown House', cap: 30 }, { id: 'ponds', name: 'The salt ponds', hint: 'Walk the walls, and keep your paws dry', cap: 30, again: true },
      { id: 'waders', name: 'Egrets and herons', hint: 'In the ponds, if you creep up to them', cap: 22, again: true }, { id: 'dig', name: 'Buried things', hint: 'Small humps in the sand', cap: 26, again: true },
      { id: 'hermits', name: 'Hermit crabs', hint: 'Behind the beach, where you bat ten before time is up', cap: 24, again: true }, { id: 'crabs', name: 'Ghost crabs', hint: 'On the beach. The claws are at the front', cap: 20, again: true }, { id: 'lizards', name: 'Curly-tailed lizards', hint: 'On the walls along the road', cap: 20, again: true }, ...(game.pockets?.has('pup') ? [{ id: 'hunt', name: 'The pup goes hunting', hint: 'Take it for a walk along the walls', cap: 24, again: true }] : []),
      ...(game.pockets?.has('anole') ? [] : [{ id: 'anole', name: 'A silver key anole', hint: 'Beside the path up Little Bluff. It is shy, but it likes grasshoppers', cap: 18 }]),
      { id: 'whale', name: 'Whales', hint: 'Sit still at the west coast and watch the deep water. They blow first, and then they jump', cap: 20, again: true },
      { id: 'flamingos', name: 'Flamingos', hint: 'In the shallow bay at the far south end. Go slowly', cap: 24, again: true },
      { id: 'terns', name: 'Royal terns', hint: 'They rest at the low end of the sea wall, in front of the Brown House', cap: 9, again: true },
      { id: 'chips', name: 'Conch fritters', hint: 'On the dock, and they belong to a gull', cap: 20, again: true }, ...(Town.TOWN_ACTIVITIES || []), ...(Town.TOWN_ACTIVITIES ? [...INDOOR_ACTIVITIES, ...HIDE_ACTIVITIES, ...STORE_ACTIVITIES, ...SCHOOL_ACTIVITIES, ...HOME_ACTIVITIES] : []), ...AIRPORT_ACTIVITIES, ...POWER_ACTIVITIES, ...FAR_ACTIVITIES, HOLE_ACTIVITY, SPIT_ACTIVITY, ...(Town.TOWN_ACTIVITIES ? [...REEF_ACTIVITIES, ...ISLE_ACTIVITIES, ...OPEN_ACTIVITIES, ...WIDE_ACTIVITIES, { ...BOAT_ACTIVITY }] : []),
      { id: 'wall', name: 'The sea wall', hint: 'In front of the Brown House, where the waves end', cap: 14, again: true }, { id: 'rug', name: 'The long hall', hint: 'Upstairs in the Brown House, where the boards are polished', cap: 16, again: true },
      { id: 'quilt', name: 'The four-poster', hint: 'Upstairs in the Brown House, where somebody has made the bed', cap: 10, again: true }, { id: 'nest', name: 'Under the Brown House', hint: 'Look among the old things down there', cap: 12, again: true }, { id: 'hammock', name: 'A hammock', hint: 'In the shade by the Brown House', cap: 14, again: true }, { id: 'friend', name: 'A nap together', hint: 'In the shade of the parked golf cart', cap: 10, again: true },
      ...(game.noted('dived') ? DIVE_ACTIVITIES.filter((a) => !a.deep || game.noted('deep')).map((a) => ({ ...a })) : []),
      { id: 'pools', name: 'Rock pools', hint: 'On the flat rocks, while the sea is out', cap: 22, again: true }, { id: 'turtle', name: 'Somebody small', hint: 'In the sea cave, where it would like some company', cap: 20, behind: 'cave', secret: 'When the sea goes out, it leaves a door open' },
      ...(Town.TOWN_ACTIVITIES ? [napActivity(BEACH_NAPS)] : []),
    ];
  }
  get cat() { return this.game.player; }
  /** Its secrets, for the spell with the ball of yarn (entities/thread.js) */
  hidden() { return hidden(this); }
  /** Things that are only drawn from `from` to `to` metres away from the camera: `g` is a group of pieces, or one. */
  fade(g, from, to) { g.updateWorldMatrix(true, true); g.traverse((m) => { if (!m.isMesh) return; if (m.isInstancedMesh) m.computeBoundingSphere(); else if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const b = (m.boundingSphere || m.geometry.boundingSphere).clone().applyMatrix4(m.matrixWorld); this.fades.push({ m, x: b.center.x, z: b.center.z, r: b.radius, from, to }); }); }
  /** What the camera at this place needs: fine ground and fine sea near it, and the right pieces of everything that comes in two kinds. */
  see(cam) { this.water.follow(cam); this.terrain.lod(cam); this.#fades(cam); }
  #fades(cam) { for (const f of this.fades) { const d = Math.hypot(f.x - cam.x, f.z - cam.z) - f.r; f.m.visible = d < f.to && (f.from === 0 || d >= f.from); } }
  /** Do something in a while, in game time. */
  later(secs, f) { this.timers.push({ t: secs, f }); }
  async build(step) {
    folk.quick = photo.on || this.game.settings.quality === 'high';
    const { game, scene } = this, q = game.settings.quality;
    await step(0.05); shared.uNoise.value = makeNoiseTexture(game.renderer); const S = makeSurfaces(game.renderer, q === 'high' ? 1024 : 512); shared.uSun.value.set(-0.46, 0.74, -0.50).normalize(); this.sunDir = shared.uSun.value; scene.fog = new THREE.FogExp2(0xffffff, 0.00055); scene.fog.color.copy(sea.uHaze.value);
    this.sky = makeBeachSky(); scene.add(this.sky); this.env = skyEnvironment(game.renderer, this.sky); scene.environment = this.env; scene.environmentIntensity = 0.46; // the rest is light that comes back from the white sand
    this.sun = new THREE.DirectionalLight(0xfff0d8, 4.6); this.sun.castShadow = true; const sc = this.sun.shadow; Object.assign(sc.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 240 }); sc.bias = -0.0004; sc.normalBias = 0.035; sc.radius = 2.2; scene.add(this.sun, this.sun.target, (this.hemi = new THREE.HemisphereLight(0xf1ebe2, 0xf0dcb8, 1.48))); this.setQuality(q);
    await step(0.16); this.terrain = new Land(game.renderer, { low: q === 'low', hole: TRENCH, material: (near) => sandMaterial(near) }); scene.add(this.terrain.group); await this.terrain.ready(new THREE.Vector3(this.spawn.x, SEA + 3, this.spawn.z)); this.heightAt = this.terrain.heightAt; this.physics = new Physics(this.heightAt); this.water = makeSea(q); scene.add(this.water); this.prints = new Prints(game.renderer, q === 'low' ? 2048 : 4096); this.cave = new Cave(this);
    await step(0.36); this.M = shoreMaterials(makeMaterials(S, this.env)); this.stone = stoneMaterial(); buildDock(this); buildBreakwater(this, q); this.boats = new Boats(this); buildDoorway(this);
    await step(0.46); if (Town.buildTown) this.town = Town.buildTown(this); this.places = this.town ? [buildAirport(this, this.town.mats), buildPower(this, this.town.mats)] : []; if (this.town) this.diveboat = new DiveBoat(this);
    await step(0.58); this.salina = buildSalina(this, q); buildNature(this, q);
    await step(0.75); this.soak = new Soak(this); const c = this.cart || (() => { const s = site('cart'); return { x: s.x, z: s.z, y: this.heightAt(s.x, s.z) + 0.02, yaw: 0.3 }; })(); this.friend = new Friend(this, new THREE.Vector3(c.x, c.y, c.z), c.yaw);
    this.glass = new SeaGlass(this); this.buoy = new Buoy(this); this.afar = new Afar(this); this.toys = [this.glass, (this.mosaic = new Mosaic(this)), new Ponds(this), new Waders(this), (this.flamingos = new Flamingos(this)), new Dig(this), new Crabs(this), new Hermits(this), (this.lizards = new Lizards(this)), ...(this.activities.some((a) => a.id === 'hunt') ? [new Hunt(this, this.lizards)] : []), new Fritters(this), new Hammock(this), new Pools(this), new Turtle(this), new Oysters(this), (this.anole = new ShyAnole(this)), new Terns(this), (this.elder = new Elder(this)), (this.wall = new SeaWall(this)), ...(this.town ? [new HallRug(this, this.town.brown.hall), new Covers(this, this.town.brown.bed), new Nest(this, this.town.brown.nest)] : []), (this.carts = new Carts(this)), this.friend, (this.letter = new Letter(this)), (this.climb = new Climb(this, { guest: new Rival(this), finds: wallGlass(this) })), (this.visits = new Visits(this, () => import('./guests.js'))), ...(this.town?.toys || []), ...indoorToys(this, this.town?.house?.rooms), ...hideToys(this, this.town?.hide), ...reefToys(this, this.town?.reef), ...storeToys(this, this.town?.store), ...schoolToys(this, this.town?.school), ...homeToys(this, this.town?.open), ...this.places.flatMap((k) => k.toys), new Kite(this), new LostFoal(this), new Blowhole(this), new SpitPool(this), (this.lookout = new Lookout(this)), new Places(this), ...(this.town ? [new Quests(this), ...questToys(this), ...isleToys(this), ...openToys(this), ...wideToys(this), new OnBoard(this)] : [])]; if (game.pockets?.has('bubble')) this.toys.push(...(await import('./dive/trip.js')).diveToys(this)); ownQuests(this); this.toys.push((this.corn = new Corn(this)), ...adrift(this)); if (game.pockets?.has('whales')) this.tails = new (await import('./tails.js')).Tails(this, wind); if (game.pockets?.has('kevin') || game.noted('dug')) this.toys.push(...await (await import('./dug/dug.js')).dugToys(this)); if (this.town) this.toys.push((this.naps = beachNaps(this))); ahead(this); this.aim = new Aim(this); this.along = (s, riding) => this.corn?.along(s, riding); this.chart = new MiniMap(this); this.pages = [new MapPage(this)]; this.#signs();
    if (import.meta.env.DEV) addEventListener('keydown', (e) => { if (e.code === 'KeyN' && game.level === this && game.state === 'play') { this.tide.held = false; this.tide.next(); game.hud.hint(`Testing: the tide is now "${this.tide.phase}"`, 2.5); } if (e.code === 'KeyL' && game.level === this && game.state === 'play') { this.letter.come(); game.hud.hint('Testing: the letter from Urs has arrived', 2.5); } });
    await step(0.9); if (photo.on) this.under = new photo.Under(this);
  }
  /** Brings the ground around a place up to its full detail. True when it is all there. */
  near(at) { const T = this.terrain; this.see(at); T.update(true); return !T.asked.size && !T.parts.length; }
  /** What the sea is about to do. Gulls and the buoy say it every time, words only at first. */
  #signs() {
    const { game, tide } = this, A = game.audio, say = (id, text) => { this.said ||= {}; if (game.hud.open) return; if ((this.said[id] = (this.said[id] || 0) + 1) < 3 && game.state === 'play' && outAt(game.player.pos.x, game.player.pos.z) > -60) game.hud.hint(text, 5); }, gulls = (n) => { for (let i = 0; i < n; i++) this.later(i * 0.5 + Math.random() * 0.25, () => { for (let k = 0; k < 4; k++) A.voice({ pitch: [820, 1040, 760], form1: [1300, 1600, 1200], form2: [2700, 2900, 2400], t: 0.2, g: 0.045 * smooth(-110, -35, outAt(game.player.pos.x, game.player.pos.z)), delay: k * 0.24, bus: A.air }); }); };
    tide.when('out', () => { gulls(2); say('out', 'The sea is going out'); }); tide.when('low', () => say('low', 'Low tide. Go and see what it has left behind'));
    tide.when('in', () => { gulls(4); const p = game.player.pos; say('in', outAt(p.x, p.z) > 8 && !game.player.host && !this.sheltered(p.x, p.z) ? 'The sea is coming back, so better start walking' : 'The sea is coming back'); });
  }
  /** The first time she comes near one of the places everybody here knows: its name, and one thing about it. */
  #landmarks(dt, p) {
    if (this.game.state !== 'play' || this.game.playT < 6 || this.long?.on || (this.quiet = (this.quiet || 0) - dt) > 0 || this.found.cave !== this.caveTold) { this.caveTold = this.found.cave; return; }
    const near = (q, id, d) => { const s = site(id), dx = Math.max(0, Math.abs(q.x - s.x) - s.hw), dz = Math.max(0, Math.abs(q.z - s.z) - s.hd); return Math.hypot(dx, dz) < d; };
    this.marks ||= [['White House', 'A salt trader\u2019s house, built of limestone in the 1820s', (q) => near(q, 'whitehouse', 4)], ['St. John\u2019s Church', 'Built in the 1790s, one of the oldest churches in these islands', (q) => near(q, 'church', 3.4)], ['Pirates Hideaway', 'A holiday house, and the apartment upstairs is open', (q) => near(q, 'hideaway', 3)], ['Coral Reef Bar & Grill', 'You order at the window and eat on the porch', (q) => near(q, 'reefunder', 9) || near(q, 'reefside', 7)], ['Salt Cay Divers', 'The dive shop, right beside the Coral Reef', (q) => near(q, 'divers', 4)], ['Willy\u2019s Place', 'A little bar under the trees, with chairs toward the sea', (q) => near(q, 'willy', 3)], ['Salt Raker House', 'Salt rakers stood in the brine and raked the salt by hand. Until 1834 many of them were enslaved people', (q) => near(q, 'raker', 2)], ['Little Bluff Lookout', 'The cannon up here is from the late 1700s', (q) => bluffAt(q.x, q.z).L > 3 && q.y > SEA + 5.6], ['Taylor\u2019s Hill', 'The highest place on the island, where whalers once kept watch', (q) => Math.hypot(q.x - this.lookout.pos.x, q.z - this.lookout.pos.z) < 9], ['Town Salina', 'Salt was raked here from the 1600s to the 1960s, at first by enslaved people', (q) => salinaAt(q.x, q.z) > 0.5], ...this.places.flatMap((k) => k.marks)];
    const m = this.marks.find((k) => k[2](p.pos)); if (!m) return; this.marks.splice(this.marks.indexOf(m), 1); this.quiet = 7; this.game.hud.banner('Salt Cay', m[0], m[1], 5.5);
  }
  arrive(p, other, model) { this.friend.arrive(other, model); this.paws = null; }
  airPass(cam) { return photo.on ? photo.pass(cam) : null; }
  /** Before each picture: what stands in the sea, for the water to show, and what is seen in the mirror. */
  below(renderer, cam) { this.air?.draw(cam); this.under?.draw(renderer, cam); this.mirror?.draw(renderer, cam); }
  setQuality(q) { const size = Math.min(photo.on ? photo.shadows : 4096, { high: 4096, medium: 2048, low: 1024 }[q]), sh = this.sun.shadow; if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.bias = -0.41 / size; /* no more than it takes: shadows begin at the feet, or everybody floats */ sh.map?.dispose(); sh.map = null; } }
  /** The sea is the edge of this level. Only if somebody gets past that, by whatever way, the end of the ground is. */
  hold(p) { if (inLand(p.x, p.z, 4)) return false; p.x = Math.min(LAND.x0 + LAND.w - 4, Math.max(LAND.x0 + 4, p.x)); p.z = Math.min(LAND.z0 + LAND.d - 4, Math.max(LAND.z0 + 4, p.z)); return true; }
  /** The waves do not reach in here, only the tide does. */
  sheltered(x, z) { const a = x - AT.bluff[0], b = z - AT.bluff[1]; return a > 55 && a < 78 && b > -31 && b < -5 && tunnelAt(x, z).d < 0.8; }
  /** From anywhere at the sea to dry sand: a few points to run to, one after the other. */
  wayHome(p) {
    const out = [], [BX, BZ] = AT.bluff, [YX, YZ] = AT.yard; if (p.x > 18 + YX && p.x < 38 + YX && p.z < 0.5 + YZ && p.z > -14 + YZ) return [{ x: 16.8 + YX, z: -5.5 + YZ }, { x: 15.6 + YX, z: 1 + YZ }, { x: 15.2 + YX, z: 6 + YZ }]; let q = { x: p.x, z: p.z };
    if (this.sheltered(p.x, p.z)) { const s = tunnelAt(p.x, p.z).s; if (s < 2) for (let i = Math.min(1, Math.floor(s)); i >= 0; i--) out.push({ x: TUNNEL[i][0], z: TUNNEL[i][1] }); else for (let i = Math.ceil(s); i < TUNNEL.length; i++) out.push({ x: TUNNEL[i][0], z: TUNNEL[i][1] }); q = { ...out[out.length - 1] }; }
    // Under Little Bluff there is only rock: first along it to the beach beside it
    if (q.x > BX + 50 && q.x < BX + 125 && q.z < BZ - 12) { const side = q.x > BX + 100 ? 128 : 44; q = { x: BX + side, z: Math.min(q.z, BZ - 30) }; out.push({ ...q }); }
    const go = () => { const [a, b] = seaward(q.x, q.z); q.x -= a * 2; q.z -= b * 2; }; for (let i = 1; i < 90; i++) { const u = outAt(q.x, q.z); if (u < -30 || (u <= -10 && this.firm(q))) break; go(); if (i % 6 === 0) out.push({ ...q }); } out.push({ ...q });
    // Where she can be put down if she cannot get there on foot: nothing may stand there either
    for (let i = 0; i < 20 && !(this.firm(q) && this.physics.ground(q.x, q.z, 1e4).y - this.heightAt(q.x, q.z) < 0.1); i++) go(); out.safe = q; out.clear = this.#clear(p, out); return out;
  }
  /** Ground to stand on: level enough, and higher than any wave gets, or so far inland that none gets there. */
  firm(q) { return this.heightAt(q.x, q.z) - SEA > (outAt(q.x, q.z) < -26 ? 0.4 : 1.7) && this.terrain.slopeAt(q.x, q.z) < 0.7; }
  /** How much of the end of this way a cat could walk by herself, in metres. What comes before that has a face in it that she cannot get up. */
  #clear(p, way) {
    const line = [{ x: p.x, z: p.z }, ...way], H = (x, z) => this.heightAt(x, z), last = []; let sum = 0; for (let i = line.length - 1; i > 0; i--) { const a = line[i], b = line[i - 1], l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(l / 0.5)); for (let k = 0; k < n; k++) { last.push(H(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n)); const m = last.length - 1; if (m > 2 && last[m - 3] - last[m] > 1.4) return Math.max(1.5, sum - 1.5); sum += l / n; } } return Infinity;
  }
  /** How far inside a building: 0 outdoors, 1 in the middle of a room. */
  room(at) { let k = Math.max(this.town?.indoors?.(at) || 0, this.town?.house?.rooms?.indoors(at) || 0); for (const q of this.places) k = Math.max(k, q.indoors(at)); return k; }
  indoors(p) { return Math.max(this.cave.k, this.room(p.pos || p)); }
  /** Which song belongs here, see core/soundtrack.js: only one, for whoever she rides on. Everywhere else the tunes of the island are heard */
  songs = { places: { ride: [STOMP] }, at: (p) => (p.host && p.host === this.corn ? 'ride' : null) };
  footing(p) { return (p?.surface && this.town?.footing?.(p)) || 'sand'; }
  openPortal() { this.portal.open(); }
  bestTarget(p) { return p.host ? null : aim(this, p); }

  /** The very first picture, behind the loading screen, has everything in it, seen or not, and all of it throws a shadow. Otherwise the graphics card meets a shape or a shadow for the first time in the middle of a run, and stumbles. */
  #whole(on) {
    const c = this.sun.shadow.camera, r = on ? 150 : 38; Object.assign(c, { left: -r, right: r, top: r, bottom: -r, far: on ? 420 : 240 }); c.updateProjectionMatrix(); if (!on) { for (const [o, seen, cull, cast] of this.all) { o.visible = seen; o.frustumCulled = cull; o.castShadow = cast; } this.all = null; return; }
    this.all = []; this.scene.traverse((o) => { if (o.isLight || o.isCamera || (!o.visible && o.getObjectByProperty('isLight', true))) return; this.all.push([o, o.visible, o.frustumCulled, o.castShadow]); o.visible = true; o.frustumCulled = false; if (o.customDepthMaterial) o.castShadow = true; });
  }
  update(dt) {
    if (this.all) this.#whole(false); this.time += dt; const p = this.game.player, cam = this.game.camera, t = this.time; shared.uTime.value = t; shared.uCat.value.copy(p.pos); for (const k of this.timers) if ((k.t -= dt) <= 0) { k.done = true; k.f(); } if (this.timers.some((k) => k.done)) this.timers = this.timers.filter((k) => !k.done);
    const f = this.sun.target.position, px = 76 / this.sun.shadow.mapSize.x; cam.getWorldDirection(this.fd ||= new THREE.Vector3()); f.set(p.pos.x + this.fd.x * 14, p.pos.y, p.pos.z + this.fd.z * 14); if (this.game.state === 'title') f.set(20, SEA + 2, 0);
    this.sm ||= new THREE.Matrix4().lookAt(this.sunDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); this.si ||= this.sm.clone().invert(); f.applyMatrix4(this.si); f.x = Math.round(f.x / px) * px; f.y = Math.round(f.y / px) * px; f.applyMatrix4(this.sm); this.sun.position.copy(f).addScaledVector(this.sunDir, 120); if (photo.on) photo.followSun(this.sun);
    if (this.game.state === 'play' && this.tide.held && this.game.playT > 1) this.tide.held = false; this.tide.update(dt, t); if ((this.lodT = (this.lodT || 0) - dt) < 0) { this.lodT = 0.2; this.see(cam.position); } this.terrain.update(); this.flora.update(cam, p.pos); this.cave.update(dt, p); this.soak.update(dt); each(this.toys, dt); this.boats.update(dt); this.diveboat?.update(dt); this.buoy.update(dt); this.afar.update(dt); this.aim.update(); this.chart.update(dt); this.town?.update(dt); each(this.places, dt); folk.update(dt, this.game); this.#landmarks(dt, p); if (!this.found.cave && this.cave.k > 0.6 && this.game.state === 'play') { this.found.cave = true; this.game.hud.banner('Found', 'The sea cave', 'It has a dry way out at the back', 5); this.game.audio.gain(4); } this.#prints(dt, p);
    const room = this.room(p.pos); this.eye = damp(this.eye ?? 0, this.game.state === 'title' ? 0 : Math.max(this.cave.k, room * 0.38), 2.2, dt); this.game.renderer.toneMappingExposure = photo.on ? (this.seen = damp(this.seen ?? photo.exposure(cam, p.pos), photo.exposure(cam, p.pos), 1.4, dt)) : lerp(0.72, 1.4, this.eye); p.model.skylight(this.env, 1 - Math.max(this.cave.k * 0.75, room * 0.6)); const out = this.portal.update(dt, p); if (!this.shown) { this.shown = true; this.#whole(true); } return out;
  }
  /** A print under every paw as it comes down. */
  #prints(dt, p) {
    const S = this.prints; if (p.grounded && !p.surface && (!p.host || p.host === this.soak)) { this.paws ||= ['fFootL', 'fFootR', 'hFootL', 'hFootR'].map((n) => ({ b: p.model.bones[n], h: n[0] === 'h', at: new THREE.Vector3(), last: new THREE.Vector3(1e6, 0, 0) })); p.model.group.updateMatrixWorld(true);
      for (const k of this.paws) { k.b.localToWorld(k.at.set(0, k.h ? -0.085 : -0.042, 0.02)); const h = k.at.y - p.pos.y, d = k.at.distanceTo(k.last), land = h < 0.052 && !k.down; if (h > 0.062) k.down = false; else if (h < 0.052) k.down = true; if (k.down && d > (land ? 0.1 : p.speed < 0.4 ? 0.14 : 0.45)) { k.last.copy(k.at); const c = Math.cos(p.yaw), s = Math.sin(p.yaw); S.dent(k.at.x, k.at.z, 0.030, 0.028, p.yaw, 0.95); for (const [x, z] of [[-0.024, 0.030], [-0.009, 0.041], [0.009, 0.041], [0.024, 0.030]]) S.dent(k.at.x + x * c + z * s, k.at.z - x * s + z * c, 0.0115, 0.014, p.yaw, 0.8); } } }
    S.update(dt, p.pos);
  }
  ambience(p) { const d = Math.max(0, this.tide.edge < outAt(p.pos.x, p.pos.z) ? 0 : this.tide.edge - outAt(p.pos.x, p.pos.z)), b = this.tide.beat(p.pos.x); return { sea: lerp(0.35, 1.5, smooth(60, 3, d)) * (0.75 + 0.5 * smooth(0.35, 0, b.g) + 0.2 * smooth(0.8, 1, b.g)), stream: 0, height: 0.18, wind: 0, birds: 0, indoor: Math.max(this.cave.k * 0.5, this.room(p.pos) * 0.8), clock: 0, fire: 0 }; }
  titleCamera(cam, t) { const a = Math.sin(t * 0.04) * 0.28; cam.position.set(2 + Math.sin(a) * 10, SEA + 5.6 + Math.sin(t * 0.08) * 0.6, -36 + Math.cos(a) * 3); cam.lookAt(24 + Math.sin(t * 0.05) * 3, SEA + 3.8, 8); }
  dispose() { this.game.hud.timer(null); this.air?.dispose(); this.terrain.dispose(); this.chart.dispose(); this.under?.dispose(); }
}
