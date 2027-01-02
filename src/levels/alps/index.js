import * as THREE from 'three';
import { Physics } from '../../core/physics.js';
import { rng, clamp, damp, dampAngle, lerp, noise2, smooth, distToPath, TAU, each } from '../../core/util.js';
import { aim } from '../../core/aim.js';
import { Terrain } from '../../world/terrain.js';
import { skyEnvironment } from '../../world/sky.js';
import { makeNoiseTexture, makeSurfaces } from '../../world/synth.js';
import { shared, detail } from '../../world/materials.js';
import { scatter, scatterTiled } from '../../world/plants.js';
import { Portal } from '../../world/portal.js';
import { makeBird } from '../../entities/animals.js';
import { makeMaterials } from '../farm/build.js';
import { SIZE, BOUND, HUT_Y, TOOTH_UP, PLACES, PATHS, FOXWAY, ROCKS, free, quiet, scour, height, cover, lakeAt, powderAt, warmAt } from './layout.js';
import { Railway, Under } from './under.js';
import { air, snowMaterial, Trail, makeAlpineSky, makeCloudSea } from './snow.js';
import { AirPass } from './air.js';
import { Weather, Warmth } from './weather.js';
import { Cave } from './cave.js';
import { CUT, DOOR } from './cavern.js';
import { Grotto } from './grotto.js';
import { Colony } from './colony.js';
import { Belly } from './piste.js';
import { Sledge } from './sledge.js';
import { Washing } from './washing.js';
import { Horn } from './horn.js';
import { Peep } from './ermine.js';
import { Wood } from './wood.js';
import { Tooth } from './tooth.js';
import { Warm } from './warm.js';
import { GOLDEN, SUMMIT } from './songs.js';
import { Secrets } from './secrets.js';
import { hidden } from './hidden.js';
import { Friend } from '../friend.js';
import { napActivity } from '../naps.js';
import { ALPS_NAPS, alpsNaps } from './beds.js';
import { Visits } from '../visits.js';
import { Climb } from '../climb.js';
import { whistle } from './whistle.js';
import { Spelled } from '../spells.js';
import { buildHut } from './hut.js';
import { Urs } from './urs.js';
import { AlpineMusic } from './music.js';
import { Melt } from './melt.js';
import { spruce, midSpruce, pine, farTree, treeMaterials, stones, tuft, twig, drift, iceShard, iceMaterial } from './nature.js';
import { buildRocks } from './rocks.js';
import * as Toys from './toys.js';
import { Cheese, Crockery, Cuckoo } from './huttoys.js';
import { bring } from '../corn/has.js';

/** Level 2: a hut on a snowy mountain, the man who lives in it, and weather that sends the cat indoors. See LEVEL2.md. */
export class AlpsLevel {
  constructor(game) {
    this.game = game; this.name = 'The Mountain Hut'; this.tagline = 'Play while the sun is out'; this.scene = new THREE.Scene(); this.time = 0; this.bound = BOUND; this.shared = shared; this.height = height; this.goal = 150; this.nooks = []; this.found = { hut: false, cave: false, get card() { return game.pockets.has('card'); } }; this.beacon = null; this.spawn = PLACES.spawn; this.score = AlpineMusic; this.frame = 'papercut'; this.dust = [0.95, 0.98, 1.04]; this.timers = []; this.deeds = new Set(); // what the cat has done that the man in the hut may mention
    this.text = { lead: 'You are a cat on a mountain in the Swiss Alps. Play while the sun is out, and when the storm comes, find somebody warm.', portal: 'Look for the ring of ice on the ridge above the hut', time: 'Time on the mountain', stay: 'Stay on the mountain', far: 'You cannot go any farther this way. The hut is behind you.' };
    this.activities = [
      { id: 'urs', name: 'The man in the hut', get hint() { return game.level.urs.hint; }, cap: 18, behind: 'hut' },
      { id: 'lap', name: 'A warm lap', hint: 'He needs a little time first, so visit him more than once', cap: 20, again: true, behind: 'hut' }, { id: 'milk', name: 'A saucer of milk', hint: 'He was going to put it there anyway', cap: 6, behind: 'hut' },
      { id: 'cuckoo', name: 'The cuckoo clock', hint: 'On the back wall of the hut. Bat the weights, then be quick', cap: 13, again: true, behind: 'hut' }, { id: 'cheese', name: 'A wheel of cheese', hint: 'On top of the rack in the hut. It is round', cap: 16, again: true, behind: 'hut' }, { id: 'crockery', name: 'Things near the edge', hint: 'On the table in the hut, and on the shelf over the bed', cap: 16, behind: 'hut' },
      { id: 'bells', name: 'Cowbells', hint: 'On a beam in the hut. Ring them all', cap: 16, again: true, behind: 'hut' }, { id: 'door', name: 'The hut door', hint: 'It is closed, but we shall see about that', cap: 4 }, { id: 'icicles', name: 'Icicles', hint: 'Under the eaves of the hut', cap: 16, again: true },
      { id: 'washing', name: 'Frozen washing', hint: 'Beside the hut, where it has been out for a while', cap: 14 }, { id: 'horn', name: 'The alphorn', hint: 'In front of the hut, for somebody to blow', cap: 14, again: true },
      { id: 'sledge', name: 'The sledge', hint: 'At the top of the slope down to the lake', cap: 16, again: true }, { id: 'ermine', name: 'Somebody small', hint: 'Round holes in the snow, on the way to the old wood', cap: 14, again: true },
      { id: 'powder', name: 'Deep powder', hint: 'Jump into a hollow from a boulder', cap: 21, again: true }, { id: 'snowball', name: 'A snowball', hint: 'By the path, and it grows', cap: 18, again: true },
      { id: 'slide', name: 'The frozen lake', hint: 'Run, let go, and slide', cap: 16, again: true }, { id: 'tracks', name: 'Untouched snow', hint: 'Go where nobody has been', cap: 10, again: true }, { id: 'trees', name: 'Loaded spruces', hint: 'Rub against one and see', cap: 9, again: true },
      { id: 'penguins', name: 'The penguin colony', hint: 'Down the hole in the snow, and they have very good manners', cap: 26, behind: 'cave', secret: 'Some things only show from one side' }, { id: 'belly', name: 'The penguin run', hint: 'Run on snow, press C, and mind the trees. Flags near the Tooth', cap: 22, again: true, behind: 'card', secret: 'Somebody would have to teach you first' },
      { id: 'wood', name: 'The old wood', hint: 'South-west of the hut. Go in deep, because somebody needs help', cap: 24 }, { id: 'summit', name: 'The Tooth', hint: 'A tower of rock, north-east, with ledges all the way up', cap: 16 },
      { id: 'secrets', name: 'Small secrets', hint: 'Seven of them, and no further help', cap: 18 }, { id: 'friend', name: 'A nap together', hint: 'By the stove in the hut', cap: 8, again: true, behind: 'hut' }, napActivity(ALPS_NAPS),
    ];
  }

  get cat() { return this.game.player; }
  /** Its secrets, for the spell with the ball of yarn (entities/thread.js) */
  hidden() { return hidden(this); }
  /** The door of the hut, for the ball of yarn, see entities/thread.js */
  get flap() { const d = this.door; return { x: d.pos.x, z: d.pos.z, col: this.hut.doorCol, open: () => d.known && d.push() }; }
  /** Do something in a while, in game time. */
  later(secs, f) { this.timers.push({ t: secs, f }); }
  local(kit, p) { const x = p.x - kit.o.x, z = p.z - kit.o.z, c = Math.cos(kit.yaw), s = Math.sin(kit.yaw); return { x: x * c - z * s, y: p.y - kit.o.y, z: x * s + z * c }; }

  async build(step) {
    const { game, scene } = this, q = game.settings.quality;
    await step(0.05); shared.uNoise.value = makeNoiseTexture(game.renderer); const S = makeSurfaces(game.renderer, q === 'high' ? 1024 : 512);
    shared.uSun.value.set(0.76, 0.43, 0.40).normalize(); this.sunDir = shared.uSun.value; scene.fog = new THREE.FogExp2(0xffffff, 0.0005); scene.fog.color.copy(air.uFog.value);
    this.sky = makeAlpineSky(); scene.add(this.sky); this.env = skyEnvironment(game.renderer, this.sky); scene.environment = this.env;
    this.sun = new THREE.DirectionalLight(0xffdfb8, 4.1); this.sun.castShadow = true; const sc = this.sun.shadow; Object.assign(sc.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 240 }); sc.bias = -0.0004; sc.normalBias = 0.035; sc.radius = 2.2; this.hemi = new THREE.HemisphereLight(0xdfe9fb, 0xb9c4d6, 0.32); scene.add(this.sun, this.sun.target, this.hemi); this.setQuality(q);

    await step(0.16); const paths = PATHS;
    this.terrain = new Terrain({ size: SIZE, height, cover, paths, material: (near) => snowMaterial(near), hole: CUT, farGrid: q === 'low' ? 240 : 400, sun: this.sunDir }); scene.add(this.terrain.group); this.clouds = makeCloudSea(); scene.add(this.clouds);
    // Paws sink in: a little everywhere, a lot in the hollows, not at all on ice
    const T = this.terrain, N = T.N, W = (this.walk = new Float32Array(N * N)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i - T.half, z = j - T.half; W[j * N + i] = T.H[j * N + i] - (warmAt(x, z) < 8 ? -0.03 : (0.035 + 0.17 * powderAt(x, z)) * (1 - lakeAt(x, z))); }
    this.heightAt = (x, z) => Math.max(T.heightAt(x, z, W), this.hut?.drift ? this.hut.drift(x, z) - 0.035 : -Infinity); this.surfaceAt = (x, z) => Math.max(T.heightAt(x, z), this.hut?.drift ? this.hut.drift(x, z) : -Infinity); this.physics = new Physics(this.heightAt); this.trail = new Trail(game.renderer, q === 'low' ? 2048 : 4096); this.weather = new Weather(this);

    await step(0.36); const M = (this.M = makeMaterials(S, this.env)), P = PLACES.hut; this.snowMat = detail(new THREE.MeshStandardMaterial({ color: 0xdfe6f0, roughness: 0.95 }), { scale: 1.1, amount: 0.12, relief: 5 });
    this.hut = buildHut(this, M, { ...P, y: HUT_Y }); air.uHut.value.set(P.x, HUT_Y, P.z, P.yaw);
    this.lamp = new THREE.PointLight(0xffa858, 9, 11, 1.7); this.lampAt = { hut: this.hut.lamp.clone(), lantern: new THREE.Vector3() }; this.lamp.position.copy(this.lampAt.hut); this.fire = new THREE.PointLight(0xff7a2c, 6, 8, 1.6); this.fire.position.copy(this.hut.fire); this.fire.position.x += Math.cos(P.yaw) * 0.25; scene.add(this.lamp, this.fire); this.carry = 0;
    await step(0.44); this.cave = new Cave(this); this.grotto = new Grotto(this);

    await step(0.5); this.#nature(q);
    await step(0.72); this.#ring(); this.warmth = new Warmth(this);
    this.choughs = Array.from({ length: 8 }, (_, i) => { const b = makeBird(false); b.o = i * 1.9; b.pos = new THREE.Vector3(); b.group.scale.setScalar(0.8); b.group.traverse((o) => { o.castShadow = false; }); scene.add(b.group); return b; }); this.flown = 0;
    this.toys = [Urs, Toys.Door, Toys.Bells, Toys.Icicles, Toys.Powder, Toys.Snowball, Toys.Slide, Toys.Tracks, Toys.Shake, Belly].map((K) => new K(this, this.snowMat)); this.toys.push(this.urs.milk, this.urs.model, new Colony(this), new Secrets(this), (this.wood = new Wood(this)), new Tooth(this), (this.warm = new Warm(this)), (this.horn = new Horn(this)), new Washing(this), new Sledge(this), new Peep(this, this.snowMat), new Cuckoo(this), new Cheese(this), new Crockery(this), (this.friend = new Friend(this, this.hut.world(-0.05, 0.215, -2.05), 0.2 + PLACES.hut.yaw)), new Under(this), new Railway(this), (this.climb = new Climb(this, { where: (p) => this.hut.inside(p.pos) > 0.5, area: (at) => this.hut.inside(at) > 0.1, finds: [whistle(this)] })), (this.visits = new Visits(this, () => import('./visitors.js')))); this.toys.push((this.naps = alpsNaps(this)), new Spelled(this, 'orb', () => this.urs.pos, 9, () => import('./shadows.js')), new Spelled(this, 'thread', () => (this.colony.stage >= 5 && this.colony.near ? this.cat.pos : null), 1, () => import('./row.js'), () => this.game.pockets.has('thread'))); this.door = this.toys[1]; this.toys.push(new Melt(this));
    this.weather.when('warning', () => { this.game.audio.caw(); }); this.weather.when('storm', () => { if (!this.found.hut && this.cave.k < 0.5) this.game.hud.banner('Snowstorm', 'Find shelter', 'There is a light on the mountain', 4.5); }); this.weather.when('clearing', () => { this.game.audio.gain(3); if (this.cave.k < 0.5) this.game.hud.hint('The storm has blown itself out and left fresh snow everywhere', 5); });
    // For testing: N skips to the next kind of weather, P goes to the one place from which the cave can be seen, U lets the man's next chapter begin without the wait, and without the bench or the finds it needs
    if (import.meta.env.DEV) addEventListener('keydown', (e) => { if (e.code === 'KeyO' && game.level === this && game.state === 'play' && !this.cat.host) { this.cat.spawn({ x: DOOR.x - 13, z: DOOR.z - 0.3, yaw: Math.PI / 2 }); game.rig.snap(this.cat); } if (e.code === 'KeyN' && game.level === this && game.state === 'play') { this.weather.held = false; this.weather.next(); game.hud.hint(`Testing: weather is now "${this.weather.phase}"`, 2.5); } if (e.code === 'KeyU' && game.level === this && game.state === 'play') { this.urs.out = 99; this.urs.far = this.urs.skip = true; this.urs.turn = false; game.hud.hint('Testing: go in, and his next chapter begins', 2.5); } });
    this.journal(); await bring(this, () => import('./corn.js')); await step(0.9);
  }
  journal() {}
  arrive(p, other, model) { this.friend.arrive(other, model); this.paws = null; this.cave.free(model); }
  /** See air.js. The lowest setting does without. */
  airPass(camera, q) { this.air = q === 'low' ? null : new AirPass(camera); return this.air; }

  setQuality(q) { const size = { high: 4096, medium: 2048, low: 1024 }[q], sh = this.sun.shadow; if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.bias = -0.41 / size; /* no more than it takes: shadows begin at the feet, or everybody floats */ sh.map?.dispose(); sh.map = null; } if (this.weather) this.weather.snow.geometry.setDrawRange(0, Math.round(this.weather.count * { high: 1, medium: 0.7, low: 0.45 }[q])); this.woods?.forEach((g) => { g.visible = true; }); }

  /** Trees and rocks. The banks of snow round the rocks are in the ground itself, see layout.js. */
  #nature(q) {
    const R = rng(2024), { scene, physics: ph } = this, M = (this.treeMats = treeMaterials(this.env)), H = this.terrain.heightAt, near = [];
    // A few on their own by the path to begin with, then groups that get thicker toward the edges
    for (const [x, z] of [[-9.5, 26], [13.5, 30], [-15, 12.5], [18.5, -11], [-21, -8], [34, 30]]) near.push({ x, z });
    for (let i = 0; i < 6000 && near.length < 74; i++) { const x = R.range(-118, 118), z = R.range(-86, 100), r = Math.hypot(x, z); if (r > 120 || !free(x, z, 0)) continue; const wood = noise2(x * 0.03 + 50, z * 0.03 + 11) + smooth(30, 110, r) * 0.3 - smooth(-40, -86, z) * 0.45; if (wood < 0.62 || near.some((t) => Math.hypot(t.x - x, t.z - z) < 3.4)) continue; near.push({ x, z }); }
    // The old wood: close together, except where the fox goes
    const W = PLACES.wood, old = []; for (let i = 0; i < 5000 && old.length < 98; i++) { const a = R() * TAU, r = Math.sqrt(R()), x = W.x + Math.cos(a) * r * W.rx, z = W.z + Math.sin(a) * r * W.rz; if (Math.hypot(x, z) > 121 || PATHS.some((p) => distToPath(x, z, p) < 1.7) || distToPath(x, z, FOXWAY) < 1.6 || [[PLACES.glade, 8.4], [PLACES.hollow, 3.6], [{ x: -62, z: 55.4 }, 2.6], [{ x: -86.4, z: 60.2 }, 3.2], [PLACES.den, 5.2], ...ROCKS.map((b) => [b, b.s * 0.7 + 0.8])].some(([p, d]) => Math.hypot(x - p.x, z - p.z) < d) || [...near, ...old].some((t) => Math.hypot(t.x - x, t.z - z) < 2.7)) continue; old.push({ x, z, k: 4 + (old.length % 3) }); }
    const kinds = [spruce(1, { h: 9.5 }), spruce(2, { h: 7.5 }), spruce(3, { h: 11 }), pine(4, { h: 7 }), midSpruce(1, { h: 10 }), midSpruce(2, { h: 12.5 }), midSpruce(3, { h: 7 })], sets = kinds.map(() => []); this.lowTrees = [];
    [...near, ...old].forEach((t, i) => { const high = H(t.x, t.z) > HUT_Y + 14, k = t.k ?? (high || i % 9 === 5 ? 3 : i % 3), s = R.range(0.8, 1.15) * (i < 6 ? 1.05 : 1), K = kinds[k]; t.y = H(t.x, t.z) - 0.12; t.s = s; t.ry = R() * TAU; if (quiet(t.x, t.z) || warmAt(t.x, t.z) < 15) return; sets[k].push(t); ph.addCylinder({ x: t.x, z: t.z, r: K.r * s, top: t.y + K.top * s * 0.8, bottom: t.y - 1, tag: 'trunk' }); if (k !== 3) this.lowTrees.push({ x: t.x, y: t.y, z: t.z, r: K.r * s, skirt: K.skirt * s * 0.92 }); });
    this.woods = kinds.flatMap((K, k) => ['wood', 'needles', 'snow'].map((n) => { const g = scatterTiled(K[n], M[n], sets[k], 60, { cast: true, receive: true }); scene.add(g); return g; }));
    // Forest on the far slopes, down to where the cloud begins
    const far = []; for (let i = 0; i < 60000 && far.length < (q === 'low' ? 2200 : 5200); i++) { const a = R() * TAU, r = 118 + 480 * R() ** 1.4, x = Math.cos(a) * r, z = Math.sin(a) * r, y = height(x, z); if (y < 66 || y > 196 || Math.hypot(height(x + 3, z) - y, height(x, z + 3) - y) > 3.6 || noise2(x * 0.012 + 3, z * 0.012 + 8) < 0.47 || warmAt(x, z) < 16) continue; far.push({ x, y: y - 0.3, z, s: R.range(0.75, 1.35), ry: R() * TAU }); }
    const put = (geo, mat, list, tile, o) => { const g = scatterTiled(geo, mat, list.filter((t) => warmAt(t.x, t.z) > 10.5), tile, o); scene.add(g); this.woods.push(g); }, third = (list, k, n = 3) => list.filter((_, i) => i % n === k); for (const k of [0, 1, 2]) put(farTree(k + 1), M.far, third(far.filter((t) => Math.hypot(t.x, t.z) > 152), k), 200, { cast: false, receive: false });
    // Just past the edge they are seen from close by
    const edge = far.filter((t) => Math.hypot(t.x, t.z) <= 152); for (const k of [0, 1, 2]) for (const n of ['wood', 'needles', 'snow']) put(kinds[4 + k][n], M[n], third(edge, k).map((t) => ({ ...t, s: t.s * [0.85, 0.75, 1.1][k] })), 60, { cast: false, receive: true });

    // Loose rocks and outcrops. What the cat walks on is measured from the shapes themselves
    buildRocks(this);
    // Where the wind keeps the snow off: dead grass, twigs, and chips of stone
    const grass = [], brush = [], chips = [], keep = (x, z) => Math.hypot(x, z) < 121 && Math.hypot((x - PLACES.lake.x) / 29, (z - PLACES.lake.z) / 21) > 1 && !quiet(x, z) && Math.hypot(x - PLACES.hut.x, z - PLACES.hut.z) > 10 && PATHS.every((p) => distToPath(x, z, p) > 0.9), item = (x, z, s, d) => ({ x, y: H(x, z) - d, z, s, ry: R() * TAU });
    for (let i = 0; i < 30000 && grass.length < 900; i++) { const x = R.range(-118, 118), z = R.range(-112, 112), b = scour(x, z); if (b < 0.12 || !keep(x, z)) continue; const n = 1 + Math.floor(R() * 3); for (let k = 0; k < n; k++) grass.push(item(x + R.range(-0.5, 0.5), z + R.range(-0.5, 0.5), R.range(0.8, 1.5), 0.02)); if (b > 0.4 && R() < 0.42) chips.push(item(x + R.range(-1, 1), z + R.range(-1, 1), R.range(0.4, 1.3), 0.01)); }
    for (let i = 0; i < 4000 && brush.length < 150; i++) { const x = R.range(-112, 112), z = R.range(-98, 108); if (!keep(x, z) || powderAt(x, z) > 0.02 || noise2(x * 0.06 + 70, z * 0.06 + 20) < 0.55) continue; brush.push(item(x, z, R.range(0.9, 1.7), 0.02)); }
    if (q !== 'low') { for (const k of [0, 1, 2]) put(tuft(k + 1), M.stalk, third(grass, k), 32, { cast: false, receive: true }); [1, 2, 3, 5, 6].forEach((s, k) => put(twig(s), M.stalk, third(brush, k, 5), 48, { cast: true, receive: true })); } for (const k of [0, 1]) put(stones(k + 1), M.rock, third(chips, k, 2), 48, { cast: true, receive: true });
  }

  /** A ring of ice on the ridge. It sleeps until the cat has had enough of this level. */
  #ring() {
    const { x, z } = PLACES.portal, y = this.terrain.heightAt(x, z), R = rng(3), g = new THREE.Group(), ice = (this.ice = iceMaterial(this.env)), rad = 1.62, base = new THREE.TorusGeometry(rad, 0.3, 16, 84), P = base.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const a = Math.atan2(v.y, v.x); c.set(Math.cos(a) * rad, Math.sin(a) * rad, 0); const k = 0.72 + noise2(Math.cos(a) * 5 + 9, Math.sin(a) * 5 + v.z * 4 + 9) * 0.75; v.sub(c).multiplyScalar(k).add(c); P.setXYZ(i, v.x, v.y, v.z); } const ring = new THREE.Mesh(base.toNonIndexed(), ice); ring.geometry.computeVertexNormals(); g.add(ring);
    const shard = [1, 2, 3, 4].map(iceShard); for (let i = 0; i < 120; i++) { const a = R() * TAU, m = new THREE.Mesh(shard[i % 4], ice), out = R.range(0.02, 0.2); m.position.set(Math.cos(a) * (rad + out), Math.sin(a) * (rad + out), R.range(-0.14, 0.14)); m.rotation.set(R.range(-0.5, 0.5), R.range(-0.5, 0.5), a - Math.PI / 2); const s = R.range(3, 8.5); m.scale.set(s * 0.7, s * R.range(1.1, 2), s * 0.7); g.add(m); }
    // Snow has settled along the lower part and drifted against the foot
    const cap = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.2, 12, 60, 2.3).rotateZ(Math.PI / 2 - 1.15), this.snowMat); cap.position.y = 0.2; cap.scale.z = 1.25; { const Q = cap.geometry.attributes.position; for (let i = 0; i < Q.count; i++) { v.fromBufferAttribute(Q, i); const a = Math.atan2(v.y, v.x), e = Math.abs(a - Math.PI / 2) / 1.15; c.set(Math.cos(a) * rad, Math.sin(a) * rad, 0); v.sub(c).multiplyScalar(Math.sqrt(Math.max(0, 1 - e ** 3)) * (0.85 + noise2(a * 6, 4) * 0.4)).add(c); v.y -= e * e * 0.1; Q.setXYZ(i, v.x, v.y, v.z); } cap.geometry.computeVertexNormals(); } g.add(cap); g.position.set(x, y + rad - 0.12, z); g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); this.scene.add(g); const d = drift(3); for (const [dx, dz, s] of [[-1.3, 0.2, 1.9], [1.2, -0.1, 2.2], [0, 0.1, 1.4]]) { const m = new THREE.Mesh(d, this.snowMat); m.position.set(x + dx, y - 0.05, z + dz); m.scale.set(s * 1.25, s * 0.5, s * 1.1); m.receiveShadow = true; this.scene.add(m); }
    for (const s of [-1, 1]) this.physics.addCylinder({ x: x + s * rad, z, r: 0.3, top: y + 2.2, bottom: y, tag: 'nocam' }); this.portal = new Portal(this.game, this.scene, { pos: new THREE.Vector3(x, y - 0.1, z), w: rad * 2 - 0.3, h: rad * 2, ice: true });
  }

  indoors(p) { return Math.max(this.hut.inside(p), this.cave.k, this.under?.k || 0); }
  /** Which songs belong here, see core/soundtrack.js. In the hut and under the snow the old tunes are heard. On the Tooth the song begins with the climb and stays until she is all the way down again */
  songs = { base: 'out', places: { out: [GOLDEN], tooth: [SUMMIT] }, loud: () => 1 - 0.55 * this.weather.amount * (1 - this.indoors(this.cat.pos)), at: (p) => { if (this.indoors(p.pos) > 0.5) return null; const T = PLACES.tooth, up = p.pos.y - HUT_Y - TOOTH_UP, d = Math.hypot(p.pos.x - T.x, p.pos.z - T.z); this.climbs = d < 16 && up > (this.climbs ? 1 : 3); return this.climbs ? 'tooth' : 'out'; } };
  /** Everything that cannot be seen from the hall under the snow. */
  outdoors() { return [this.terrain.group, this.clouds, ...this.woods]; }
  grip(p) { return lakeAt(p.x, p.z) > 0.55 ? 0.1 : 1; }
  footing(p) { return lakeAt(p.x, p.z) > 0.55 ? 'ice' : this.warm.on(p) ? 'grass' : 'snow'; }
  /** If the cat is under the snow, the picture goes white for a moment while the camera passes through the roof, both ways. */
  openPortal() { this.portal.open(); if (this.urs.part) this.later(16, () => { if (!this.game.past.has('bye')) this.game.hud.hint('There is still a light in the hut. Somebody may want to say goodbye', 6); }); if (this.cave.k < 0.5) return; const H = this.game.hud; for (const [t, on] of [[0, true], [0.7, false], [5.1, true], [6.7, false]]) if (t) this.later(t, () => H.fade(on, '#dfe9f5')); else H.fade(on, '#dfe9f5'); }
  bestTarget(p) {
    if (p.host) return p.host === this.urs ? this.urs.chin : null; const talk = this.colony.prompt() || this.urs.prompt(); return talk || aim(this, p);
  }

  update(dt) {
    this.time += dt; const p = this.game.player, cam = this.game.camera, t = this.time; shared.uTime.value = t; shared.uCat.value.copy(p.pos);
    for (const k of this.timers) if ((k.t -= dt) <= 0) { k.done = true; k.f(); } if (this.timers.some((k) => k.done)) this.timers = this.timers.filter((k) => !k.done);
    const f = this.sun.target.position, px = 76 / this.sun.shadow.mapSize.x; cam.getWorldDirection(this.fd ||= new THREE.Vector3()); f.set(p.pos.x + this.fd.x * 14, p.pos.y, p.pos.z + this.fd.z * 14); if (this.game.state === 'title') f.set(PLACES.hut.x, HUT_Y, PLACES.hut.z + 14);
    this.sm ||= new THREE.Matrix4().lookAt(this.sunDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); this.si ||= this.sm.clone().invert(); f.applyMatrix4(this.si); f.x = Math.round(f.x / px) * px; f.y = Math.round(f.y / px) * px; f.applyMatrix4(this.sm); this.sun.position.copy(f).addScaledVector(this.sunDir, 120);
    // The first storm waits until the cat has had time to look round
    if (this.game.state === 'play' && this.weather.held && this.game.playT > 4) this.weather.held = false; this.weather.update(this.game.state === 'play' ? dt : dt * 0.001); each(this.toys, dt); this.warmth.update(dt); this.#prints(dt, p); this.#light(dt, t, p); this.cave.update(dt, t, p); this.under.light(dt); if (this.cave.k > 0.5) this.grotto.update(dt, t); this.#birds(dt, t); this.#air(dt, p); return this.portal.update(dt, p);
  }

  /** A dent under every paw as it comes down, and a furrow where the snow is deep. */
  #prints(dt, p) {
    const T = this.terrain, S = this.trail, w = this.weather; if (w.phase === 'storm' && w.amount > 0.6) S.fill(dt, 1 / 34);
    if (p.grounded && !p.surface && !p.host) { this.paws ||= ['fFootL', 'fFootR', 'hFootL', 'hFootR'].map((n) => ({ b: p.model.bones[n], h: n[0] === 'h', at: new THREE.Vector3(), last: new THREE.Vector3(1e6, 0, 0) })); p.model.group.updateMatrixWorld(true); const deep = powderAt(p.pos.x, p.pos.z) * (1 - (this.firmAt?.(p.pos.x, p.pos.z) || 0));
      for (const k of this.paws) { k.b.localToWorld(k.at.set(0, k.h ? -0.085 : -0.042, 0.02)); const h = k.at.y - p.pos.y, d = k.at.distanceTo(k.last), land = h < 0.052 && !k.down; if (h > 0.062) k.down = false; else if (h < 0.052) k.down = true; if (k.down && d > (land ? 0.1 : p.speed < 0.4 ? 0.14 : 0.45)) { k.last.copy(k.at); S.dent(k.at.x + Math.sin(p.yaw) * 0.02, k.at.z + Math.cos(p.yaw) * 0.02, 0.046, 0.054, p.yaw, 0.92); } }
      if (deep > 0.15) S.dent(p.pos.x, p.pos.z, 0.15, 0.3, p.yaw, deep * 0.85); else if (p.pose === 'loaf' || p.pose === 'sit') S.dent(p.pos.x, p.pos.z, 0.15, 0.24, p.yaw, 0.45); }
    S.update(p.pos);
  }

  #light(dt, t, p) {
    const inn = this.indoors(p.pos), a = this.weather.amount, L = this.lamp, out = this.carry > 0, k = out ? this.carry : 1; L.position.copy(out ? this.lampAt.lantern : this.lampAt.hut); L.intensity = (out ? 16 : 7) * k * (0.94 + noise2(t * 7, 3) * 0.12); const fl = 0.72 + noise2(t * 5.5, 1.5) * 0.36 + noise2(t * 13, 8.5) * 0.18; this.fire.intensity = 6 * fl;
    this.treeMats.wind.value = 1 + this.weather.wind * 3.4; for (const [i, g] of this.hut.glow.entries()) g.mat.emissiveIntensity = g.base * (i === 2 ? fl : 1 + a * 1.6); this.eye = damp(this.eye ?? 0, this.game.state === 'title' ? 0 : inn, 2.2, dt); this.game.renderer.toneMappingExposure = lerp(lerp(0.70, 0.80, a), 1.12, this.eye); p.model.skylight(this.env, 1 - inn * 0.9); if (this.air) this.air.mix.material.uniforms.uIn.value = this.game.state === 'title' ? 0 : inn;
  }

  /** Alpine choughs: they play in the updraught until the weather turns, then go down the valley. */
  #birds(dt, t) {
    const leave = this.weather.phase === 'warning' || this.weather.phase === 'storm'; this.flown = clamp(this.flown + dt * (leave ? 1 / 11 : -1 / 9)); const H = PLACES.horn, c = (this.called = damp(this.called || 0, this.horn.flock > 0 ? 1 : 0, 0.7, dt)); // the alphorn brings them down
    for (const b of this.choughs) { const a = t * 0.34 + b.o, r = 13 + Math.sin(b.o * 3) * 7, k = smooth(0, 1, this.flown), x = lerp(16 + Math.cos(a) * r, H.x + 2 + Math.cos(a * 1.6) * (5 + (b.o % 4)), c), z = lerp(-26 + Math.sin(a * 1.3) * r * 0.8, H.z + 5 + Math.sin(a * 1.6) * (5 + (b.o % 4)), c), y = HUT_Y + lerp(20, 4.6, c) + Math.sin(t * 0.6 + b.o) * lerp(4, 1, c) + (b.o % 3) * lerp(1, 0.5, c), X = lerp(x, x * 0.5 - 30, k), Z = lerp(z, 260, k * k), Y = lerp(y, HUT_Y - 40, k * k); const dx = X - b.pos.x, dz = Z - b.pos.z; b.pos.set(X, Y, Z); b.group.visible = this.flown < 0.98; b.group.position.copy(b.pos); if (dx * dx + dz * dz > 1e-6) b.yaw = dampAngle(b.yaw ?? 0, Math.atan2(dx, dz), 5, dt); b.group.rotation.set(0, b.yaw || 0, -0.3, 'YXZ'); b.flap(Math.sin(t * 0.8 + b.o * 2) > 0.1 && !leave ? 1.2 : t * 11 + b.o, 1); }
    if (!leave && Math.random() < dt * 0.09 && this.game.state === 'play') this.game.audio.chough();
  }

  /** Smoke, breath, dust in the lamplight, and snow blowing off the ridge. */
  #air(dt, p) {
    const P = this.game.particles, r = Math.random, w = this.weather.wind, c = this.hut.chimney, inn = this.indoors(p.pos); if (r() < dt * 8) P.emit({ x: c.x, y: c.y, z: c.z, vx: 0.3 + w * 3 + r() * 0.2, vy: 0.9 - w * 0.5, vz: 0.1 + w * 1.4, life: 5, size: 0.32, grow: 0.45, r: 0.84, gr: 0.87, b: 0.93, a: 0.22 });
    if (inn < 0.5 && (this.puffT = (this.puffT || 0) - dt) < 0 && !p.host) { this.puffT = p.speed > 5 ? 0.9 : 2.4; const n = p.model.noseWorld(new THREE.Vector3()); P.emit({ x: n.x, y: n.y, z: n.z, vx: Math.sin(p.yaw) * 0.35 + p.vel.x * 0.5, vy: 0.12, vz: Math.cos(p.yaw) * 0.35 + p.vel.z * 0.5, drag: 1.2, life: 1.3, size: 0.05, grow: 0.16, r: 1, gr: 1.02, b: 1.06, a: 0.28 }); }
    if (inn > 0.5 && r() < dt * 12) { const a = r() * TAU, d = r() * 2.4; P.emit({ x: p.pos.x + Math.cos(a) * d, y: p.pos.y + 0.2 + r() * 1.8, z: p.pos.z + Math.sin(a) * d, vx: (r() - 0.5) * 0.08, vy: 0.02, vz: (r() - 0.5) * 0.08, life: 6, size: 0.006 + r() * 0.005, r: 1.4, gr: 1.05, b: 0.6, a: 0.32 }); }
    if (this.weather.amount < 0.5 && r() < dt * 10) { const x = (r() - 0.5) * 150; P.emit({ x, y: this.terrain.heightAt(x, -104) + 0.4, z: -104, vx: 2.5 + r() * 2, vy: 0.8, vz: 2, life: 3.5, size: 1.2, grow: 1.3, r: 1, gr: 1.02, b: 1.06, a: 0.10 }); }
  }

  ambience(p) { const inn = this.indoors(p.pos), w = this.weather.wind * (1 - this.cave.k * 0.9); return { sea: 0, stream: 0, height: 0.35 * (1 - this.cave.k), wind: w, birds: 0, indoor: inn, clock: this.hut.inside(p.pos), fire: smooth(5, 1, p.pos.distanceTo(this.hut.fire)) * (0.2 + inn * 0.8) }; }
  titleCamera(cam, t) { const a = 0.22 + Math.sin(t * 0.045) * 0.42, r = 27 + Math.sin(t * 0.07) * 4; cam.position.set(Math.sin(a) * r, HUT_Y + 3.4 + Math.sin(t * 0.09) * 1.1, PLACES.hut.z + Math.cos(a) * r); cam.lookAt(PLACES.hut.x - Math.cos(a) * 12, HUT_Y + 6.2, PLACES.hut.z - 6 + Math.sin(a) * 12); }
}
