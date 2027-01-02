import * as THREE from 'three';
import { Physics } from '../../core/physics.js';
import { rng, clamp, damp, dampAngle, lerp, noise2, smooth, TAU, each } from '../../core/util.js';
import { aim } from '../../core/aim.js';
import { Terrain } from '../../world/terrain.js';
import { makeSky, skyEnvironment, makeRainbow } from '../../world/sky.js';
import { makeWater } from '../../world/water.js';
import { makeGrass } from '../../world/grass.js';
import { makeNoiseTexture, makeSurfaces } from '../../world/synth.js';
import { shared, FOG_COLOR } from '../../world/materials.js';
import { Friend } from '../friend.js';
import { Portal } from '../../world/portal.js';
import { makeHen, makeBird } from '../../entities/animals.js';
import { makeCow } from '../../entities/cattle.js';
import { cowFriend, heed } from '../../entities/rub.js';
import { Stance } from '../../entities/stance.js';
import { SIZE, YARD_Y, BOUND, PLACES, PATHS, STACK, height, cover, riverX, riverW, coastX } from './layout.js';
import { makeMaterials, buildBarn, buildWalls, buildCircle, buildBridge, buildPlants } from './build.js';
import { buildCottage, HOUSE, roofAt } from './cottage.js';
import { buildTower, TOWER } from './tower.js';
import * as SONGS from './songs.js';
import * as Toys from './toys.js';
import * as House from './housetoys.js';
import { Babies } from './babies.js';
import { Visits } from '../visits.js';
import { Climb } from '../climb.js';
import { Thimble } from './thimble.js';
import { Spelled } from '../spells.js';
import { Puffins } from './puffins.js';
import { Robin } from './robin.js';
import { FARM_NAPS, farmNaps } from './beds.js';
import { napActivity } from '../naps.js';
import { hidden } from './hidden.js';
import { Loft } from './loft.js';
import { RIVER, river } from './river/index.js';
import { bring } from '../corn/has.js';
import { Stack } from './stack.js';

const FOG = 0.0021;

export class FarmLevel {
  constructor(game) {
    this.flowers = [];
    this.game = game; this.name = 'The Irish Farm'; this.tagline = 'Find things to play with'; this.text = { lead: 'You are a cat on a farm in the west of Ireland. Chase, climb, pounce and nap until you are completely fulfilled.', portal: 'Find the stone circle at the end of the rainbow', time: 'Time on the farm', stay: 'Stay on the farm', far: 'That is far enough from home. The farm is behind you.' }; this.scene = new THREE.Scene(); this.time = 0; this.bound = BOUND; this.shared = shared; this.height = height; this.found = { house: false, tower: false }; this.beacon = null; this.spawn = PLACES.spawn;
    // The points that open the portal. `cap` stops one toy from filling the whole meter; together they are worth about twice the goal, and enough of that is outdoors that nobody has to find the key.
    this.goal = 150;
    this.activities = [
      { id: 'mice', name: 'Mice', hint: 'Creep up (hold C), then pounce', cap: 21 }, { id: 'rope', name: 'Rope in the rafters', hint: 'In the barn: bat it, or jump and swing', cap: 16 },
      { id: 'hay', name: 'Piles of hay', hint: 'The higher the jump, the better', cap: 14 }, { id: 'yarn', name: 'Ball of yarn', hint: 'By the cottage gate', cap: 12 },
      { id: 'pots', name: 'Flowerpots', hint: 'On the garden wall, for now', cap: 12 }, { id: 'box', name: 'Cardboard box', hint: 'In the yard. You know what to do', cap: 8 },
      { id: 'nap', name: 'Nap in the sun', hint: 'The red cushion by the front door', cap: 12 }, { id: 'scratch', name: 'Scratching posts', hint: 'Barn posts and big trees', cap: 8 },
      { id: 'butterflies', name: 'Butterflies', hint: 'The flower meadow to the north-east', cap: 15 }, { id: 'sheep', name: 'Ride a sheep', hint: 'South-west field: land on its back', cap: 15 },
      { id: 'fish', name: 'Fish', hint: 'Stepping stones at the pond, south-east', cap: 15 }, { id: 'crows', name: 'Crows', hint: 'Charge the ploughed field, south', cap: 14 },
      { id: 'doors', name: 'Closed doors', hint: 'An insult to cats everywhere', cap: 10 }, { id: 'lap', name: 'A warm lap', hint: 'In the cottage, by the fire', cap: 18, behind: 'house' },
      { id: 'shelves', name: 'Things on shelves', hint: 'Nudge the crockery until gravity takes over', cap: 18, behind: 'house' },
      { id: 'high', name: 'High places', hint: 'Beams, rafters, ridges and dressers', cap: 16 }, { id: 'dog', name: 'The dog\u2019s tail', hint: 'Find the dog asleep, then pounce', cap: 16 },
      { id: 'tower', name: 'The round tower', hint: '', cap: 15 }, { id: 'rats', name: 'Rats', hint: 'In the tower, and worth more than mice', cap: 36, behind: 'tower' },
      { id: 'puffins', name: 'Puffins', hint: 'On the cliff by the sea, between the round tower and the cows', cap: 20 }, { id: 'babies', name: 'Baby animals', hint: 'Stand still and let them come to you', cap: 20 }, { id: 'friend', name: 'A nap together', hint: 'In the round white bed, out in the sun', cap: 8 }, { ...RIVER }, napActivity(FARM_NAPS),
    ];
  }

  async build(step) {
    const { game, scene } = this, q = game.settings.quality;
    await step(0.05);
    shared.uNoise.value = makeNoiseTexture(game.renderer); const S = makeSurfaces(game.renderer, q === 'high' ? 1024 : 512);
    this.sunDir = shared.uSun.value; scene.fog = new THREE.FogExp2(FOG_COLOR, FOG);
    this.sky = makeSky(); scene.add(this.sky); this.env = skyEnvironment(game.renderer, this.sky); scene.environment = this.env; scene.environmentIntensity = 1.1;
    this.sun = new THREE.DirectionalLight(0xffdfb0, 3.7); this.sun.castShadow = true; const sc = this.sun.shadow; Object.assign(sc.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 220 }); sc.bias = -0.0004; sc.normalBias = 0.035; sc.radius = 2.2; scene.add(this.sun, this.sun.target, new THREE.HemisphereLight(0xfff0d8, 0x7a8a4a, 0.4)); this.setQuality(q, true);

    await step(0.16);
    const pad = (p, hx, hz) => ({ ...p, hx, hz });
    this.terrain = new Terrain({ size: SIZE, height, cover, paths: PATHS, clearings: [pad(PLACES.barn, 7.3, 5.3), pad(PLACES.cottage, 5.7, 2.9), pad({ ...PLACES.tower, yaw: 0 }, 2.7, 2.7), pad({ ...PLACES.tower, yaw: Math.PI / 4 }, 2.7, 2.7)] }); scene.add(this.terrain.group);
    this.heightAt = this.terrain.heightAt; this.physics = new Physics(this.heightAt); this.water = makeWater(FOG); scene.add(this.water);

    await step(0.38);
    const M = (this.M = makeMaterials(S, this.env)); this.green = new THREE.MeshStandardMaterial({ color: 0x4f7d2c }); const pg = (this.petal = new THREE.CircleGeometry(0.028, 7)); pg.rotateX(-Math.PI / 2 + 0.3); this.petalMats = [0xe0457b, 0xf3c623, 0xffffff, 0x7a56c8, 0xe8542f].map((color) => new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide }));
    this.barn = buildBarn(this, M); this.cottage = buildCottage(this, M); buildWalls(this, M); buildBridge(this, M); this.tower = buildTower(this, M);
    this.lamp = new THREE.PointLight(0xffa858, 9, 11, 1.7); this.lampOn = 'barn'; this.lamp.position.copy(this.lampAt.barn); scene.add(this.lamp); this.room = { house: 0, tower: 0, barn: 0 }; const circle = buildCircle(this, M);

    await step(0.52);
    this.leaves = buildPlants(this, M, q).mats;
    this.grass = [makeGrass({ count: 190000, tile: 30, width: 0.0098 }), makeGrass({ count: 130000, tile: 118, width: 0.02, segments: 2, inner: 15 })]; this.grassCount = this.grass.map((g) => g.geometry.instanceCount); scene.add(...this.grass); this.setQuality(q);

    await step(0.7);
    this.portal = new Portal(game, scene, { pos: circle.pos });
    this.rainbow = makeRainbow(); this.#placeRainbow(circle.pos); scene.add(this.rainbow);
    this.#livestock();
    this.toys = [Toys.Mice, Toys.Rope, Toys.Hay, Toys.Butterflies, Toys.Yarn, Toys.Sheep, Toys.Fish, Toys.Pots, Toys.Scratch, Toys.Box, Toys.Nap, Toys.Crows, House.Doors, House.Lap, House.Shelves, House.Heights, House.DogTail, House.Tower, Toys.Rats, Babies, Puffins].map((T) => new T(this)); this.journal();
    { const c = this.cottage, at = c.world(3.3, 0, 4.3); at.y = this.physics.ground(at.x, at.z, 1e4).y; this.friend = new Friend(this, at, c.yaw + 0.5); this.toys.push(this.friend, (this.visits = new Visits(this, () => import('./visitors.js')))); this.toys.push((this.naps = farmNaps(this)), new Spelled(this, 'orb', () => ({ x: riverX(PLACES.pondZ), y: 0, z: PLACES.pondZ }), 26, () => import('./pond.js')), new Spelled(this, 'thread', () => this.lap.pos, 9, () => import('./wool.js'), () => game.pockets.has('thread') || game.noted('sp_wool'))); }
    this.toys.push(new Loft(this), ...river(this), new Stack(this), new Robin(this), (this.thimble = new Thimble(this)), (this.climb = new Climb(this, { finds: [this.thimble.find] }))); this.#scarecrow(M); this.#ribbons(); await bring(this, () => import('./corn.js')); if (game.pockets?.has('rope')) this.toys.push(new (await import('./tug.js')).Tug(this));
    await step(0.9);
  }

  /** Where the level ends for her: a circle, and round the rock in the sea a bit more. */
  hold(p) { const r = Math.hypot(p.x, p.z); if (r <= BOUND || Math.hypot(p.x - STACK.x, p.z - STACK.z) < 26) return false; p.x *= BOUND / r; p.z *= BOUND / r; return true; }

  /** Somebody has been chosen; the other cat goes to bed. */
  arrive(p, other, model) { this.friend.arrive(other, model); this.toys.find((t) => t.id === 'shelves').arrive(p); }

  setQuality(q, early) {
    this.quality = q; this.scarecrow?.setQuality(q);
    const part = { high: 1, medium: 0.7, low: 0.35 }[q]; for (const [m, n] of this.flowers) m.count = Math.ceil(n * part);
    const size = { high: 4096, medium: 2048, low: 1024 }[q], sh = this.sun.shadow; if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.bias = -0.41 / size; /* no more than it takes: shadows begin at the feet, or everybody floats */ sh.map?.dispose(); sh.map = null; }
    if (!early && this.grass) { const k = { high: 1, medium: 0.6, low: 0.28 }[q]; this.grass.forEach((g, i) => { g.geometry.instanceCount = Math.round(this.grassCount[i] * k); }); }
  }

  /** The arch stands facing away from the sun, with its near foot in the stone circle. */
  #placeRainbow(p) { const R = 110; this.rainbow.scale.setScalar(R); this.rainbow.position.set(p.x + R * 0.92, p.y - 4, p.z - 6); this.rainbow.rotation.y = 0.06; }

  #livestock() {
    this.hens = Array.from({ length: 7 }, (_, i) => { const h = makeHen(i % 3); Object.assign(h, { brood: i === 0, pos: new THREE.Vector3(-3 + Math.cos(i) * 5, YARD_Y, 5 + Math.sin(i * 2) * 3.5), yaw: i, want: i, v: 0, t: i * 0.6, state: 'peck', ph: i }); this.scene.add(h.group); return h; });
    this.cows = Array.from({ length: 6 }, (_, i) => { const c = makeCow(i), mum = i === 5, home = mum ? PLACES.calf : PLACES.cows, k = mum ? 0 : 1; Object.assign(c, { mum, home, roam: mum ? 9 : 22, pos: new THREE.Vector3(home.x + k * Math.cos(i * 1.4) * (6 + i * 1.8), 0, home.z + k * Math.sin(i * 1.4) * (5 + i * 1.5)), yaw: i * 2.1, v: 0, t: 3 + i * 2, walk: false }); this.scene.add(c.group); c.col = this.physics.addCylinder({ x: c.pos.x, z: c.pos.z, r: 0.55, top: 0, bottom: 0, tag: 'nocam' }); c.pos.y = this.heightAt(c.pos.x, c.pos.z); c.col.t0 = c.pos.y + 1.42; c.col.b0 = c.pos.y; return c; });
    this.friends = this.cows.map((c) => cowFriend(c, () => !c.walk && c.v < 0.08, () => { c.t = Math.max(c.t, 2.5); }));
    this.gulls = Array.from({ length: 9 }, (_, i) => { const g = makeBird(true); g.o = i * 1.7; this.scene.add(g.group); return g; });
  }

  /** A plain one for the first moments; the real one comes over the network, see scarecrow.js. */
  #scarecrow(M) {
    const { x, z } = PLACES.plough, y = this.heightAt(x, z), g = new THREE.Group(), add = (geo, m, px, py, pz, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.rotation.z = rz; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    add(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 7), M.wood, 0, 1, 0); add(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 7), M.wood, 0, 1.6, 0, Math.PI / 2 + 0.06);
    const coat = new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: 1, side: THREE.DoubleSide }); add(new THREE.CylinderGeometry(0.22, 0.36, 0.95, 12, 1, true), coat, 0, 1.3, 0); for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.09, 0.13, 0.62, 9, 1, true), coat, s * 0.45, 1.6, 0, s * 1.5); add(new THREE.ConeGeometry(0.09, 0.26, 7), M.hay, s * 0.84, 1.6 + s * -0.05, 0, s * 1.6); }
    add(new THREE.SphereGeometry(0.17, 14, 10), M.card, 0, 1.98, 0); add(new THREE.CylinderGeometry(0.36, 0.38, 0.03, 18), M.black, 0, 2.1, 0, 0.08); add(new THREE.CylinderGeometry(0.15, 0.19, 0.24, 14), M.black, 0.01, 2.22, 0, 0.08);
    g.position.set(x, y, z); g.rotation.y = -0.4; this.scene.add(g); this.physics.addCylinder({ x, z, r: 0.15, top: y + 2.2, bottom: y, tag: 'nocam' });
    import('./scarecrow.js').then((k) => k.dress(this, g)).then((k) => { this.scarecrow = k; k.setQuality(this.quality); }).catch((e) => console.warn('The scarecrow keeps his old clothes:', e.message));
  }

  /** Wishes tied to the fairy tree. */
  #ribbons() {
    const R = rng(12), cols = [0xe23b4e, 0xf4c430, 0x3b8ad8, 0xffffff, 0x9a4fc4, 0x3fae68], geo = new THREE.PlaneGeometry(0.06, 0.8, 1, 7); geo.translate(0, -0.4, 0);
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }); mat.onBeforeCompile = (s) => { s.uniforms.uTime = shared.uTime; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; float rk = instanceMatrix[3].x*7.+instanceMatrix[3].z*5.; transformed.z += position.y*(sin(uTime*2.4+rk+position.y*5.)*.35-.25); transformed.x += position.y*sin(uTime*1.7+rk)*.2;'); };
    const pts = this.fairyTips.filter((p) => p.y < this.heightAt(p.x, p.z) + 3.4 && Math.hypot(p.x - PLACES.fairyTree.x, p.z - PLACES.fairyTree.z) > 1.1), n = 60, m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const p = R.pick(pts); o.position.set(p.x + R.range(-0.3, 0.3), p.y - 0.45, p.z + R.range(-0.3, 0.3)); o.rotation.y = R() * TAU; o.scale.setScalar(R.range(0.7, 1.3)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color(R.pick(cols))); } m.castShadow = true; m.computeBoundingSphere(); this.scene.add(m);
  }

  /** Its secrets, for the spell with the ball of yarn (entities/thread.js) */
  hidden() { return hidden(this); }
  /** A world position in the coordinates of one of the buildings. */
  local(kit, p) { const x = p.x - kit.o.x, z = p.z - kit.o.z, c = Math.cos(kit.yaw), s = Math.sin(kit.yaw); return { x: x * c - z * s, y: p.y - kit.o.y, z: x * s + z * c }; }
  /** How far inside each building a point is, from 0 at the door to 1. */
  #rooms(p) {
    const R = this.room, h = this.local(this.cottage, p), b = this.local(this.barn, p), t = Math.hypot(p.x - PLACES.tower.x, p.z - PLACES.tower.z), ty = p.y - this.tower.o.y;
    R.house = !this.found.house ? 0 : smooth(HOUSE.ix + 0.3, HOUSE.ix - 0.1, Math.abs(h.x)) * smooth(HOUSE.d / 2 + 0.7, HOUSE.iz - 0.35, Math.abs(h.z)) * (h.y > -0.3 && h.y < roofAt(h.z) ? 1 : 0); R.tower = smooth(TOWER.r + 1, TOWER.r - 0.4, t) * (ty > 0 && ty < 10 ? 1 : 0); R.barn = smooth(7, 6, Math.abs(b.x)) * smooth(5.6, 4, Math.abs(b.z)) * (b.y < 7.4 - Math.abs(b.z) * 0.68 ? 1 : 0); return R;
  }
  indoors(p) { const R = this.#rooms(p); return Math.max(R.house, R.tower); }
  /** Which songs belong here, see core/soundtrack.js */
  songs = { base: 'farm', places: { farm: [SONGS.MORNING, SONGS.DUBLIN], barn: [SONGS.FARMER, SONGS.HAY], cottage: [SONGS.RAIL], tower: [SONGS.ROYALTY] }, at: (p) => { const R = this.#rooms(p.pos); return R.house > 0.5 ? 'cottage' : R.tower > 0.5 ? 'tower' : R.barn > 0.5 ? 'barn' : 'farm'; } };
  /** Hints that change as the cat finds things out. */
  journal() { const a = this.activities.find((k) => k.id === 'tower'); a.hint = this.looted ? 'Unlocked, and very well dressed' : this.towerOpen ? 'There is a chest at the top of the stair' : this.hasKey ? 'Your gold key might fit, out west past the sheep' : this.found.house ? 'It is locked, and the key is somewhere in the cottage' : 'It is locked, but somebody must have the key'; }

  openPortal() { this.portal.open(); }

  /** Best thing to do from where the cat is standing: nearest, favouring what it is facing. */
  bestTarget(p) {
    return p.host ? null : aim(this, p);
  }

  update(dt) {
    this.time += dt; const p = this.game.player, cam = this.game.camera, t = this.time;
    shared.uTime.value = t; shared.uCat.value.copy(p.pos);
    // Snap the shadow frustum to whole texels so shadows do not shimmer while walking
    const f = this.sun.target.position, px = 76 / this.sun.shadow.mapSize.x; cam.getWorldDirection(this.fd ||= new THREE.Vector3()); f.set(p.pos.x + this.fd.x * 14, p.pos.y, p.pos.z + this.fd.z * 14); if (this.game.state === 'title') f.set(0, YARD_Y, -8);
    this.sm ||= new THREE.Matrix4().lookAt(this.sunDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); this.si ||= this.sm.clone().invert(); f.applyMatrix4(this.si); f.x = Math.round(f.x / px) * px; f.y = Math.round(f.y / px) * px; f.applyMatrix4(this.sm); this.sun.position.copy(f).addScaledVector(this.sunDir, 110);
    this.grass.forEach((g) => g.follow(cam)); this.#light(dt, t, p); each(this.toys, dt); this.#animals(dt, t, p); this.#air(dt, p);
    const full = this.game.fulfillment / this.game.goal; this.rainbow.material.uniforms.uAmount.value = damp(this.rainbow.material.uniforms.uAmount.value, this.portal.isOpen ? 0.55 : 0.06 + full * 0.2, 0.8, dt);
    return this.portal.update(dt, p);
  }

  /** One lamp moves to whichever room the cat is nearest, the fire flickers, and eyes adjust to the gloom. */
  #light(dt, t, p) {
    const inn = this.indoors(p.pos), L = this.lamp, D = (k) => p.pos.distanceTo(this.lampAt[k]), high = p.pos.y - this.tower.o.y > 4.2, want = ['barn', 'cottage', high ? 'tower' : 'towerLow'].reduce((a, b) => (D(b) < D(a) ? b : a)), same = want === this.lampOn;
    this.lampK = damp(this.lampK ?? 1, same ? 1 : 0, 7, dt); if (!same && this.lampK < 0.04) { this.lampOn = want; L.position.copy(this.lampAt[want]); } L.intensity = { barn: 14, cottage: 10, tower: 9, towerLow: 12 }[this.lampOn] * this.lampK * (0.94 + noise2(t * 7, 3) * 0.12);
    this.fire.light.intensity = 6.5 * (0.72 + noise2(t * 5.5, 1.5) * 0.36 + noise2(t * 13, 8.5) * 0.18); this.eye = damp(this.eye ?? 0, this.game.state === 'title' ? 0 : inn, 2.2, dt); this.game.renderer.toneMappingExposure = lerp(0.82, 1.12, this.eye); p.model.skylight(this.env, 1 - Math.max(inn, this.room.barn * 0.6));
  }

  #animals(dt, t, p) {
    const dog = this.dog, run = dog.v > 5;
    for (const h of this.hens) {
      h.t -= dt; const d = Math.hypot(h.pos.x - p.pos.x, h.pos.z - p.pos.z), dd = run ? Math.hypot(h.pos.x - dog.pos.x, h.pos.z - dog.pos.z) : 99, from = dd < d ? dog.pos : p.pos; let v = 0;
      // A hen with chicks puts up with a gentle cat, and comes over when they go visiting
      if (h.call && h.state !== 'flee') { if (d > 1.5) { h.state = 'walk'; h.t = 0.3; h.want = Math.atan2(p.pos.x - h.pos.x, p.pos.z - h.pos.z); } else if (h.state === 'walk') h.t = -1; }
      if (!h.drive && (d < (p.speed > 5 ? 2.6 : h.brood ? (p.speed > 2 ? 0.7 : 0) : 1.1) || dd < 3) && h.state !== 'flee') { h.state = 'flee'; h.t = 1.4; this.game.audio.cluck(); this.game.particles.burst(3, h.pos, () => ({ y: h.pos.y + 0.3, vx: Math.random() - 0.5, vy: 1.2, vz: Math.random() - 0.5, g: -1, drag: 1.5, life: 1.6, size: 0.1, r: 0.8, gr: 0.65, b: 0.5, shape: 1, spin: 3 })); }
      if (h.state === 'flee') { v = 3.6; h.want = Math.atan2(h.pos.x - from.x, h.pos.z - from.z) + Math.sin(t * 6 + h.ph) * 0.6; if (h.t < 0) { h.state = 'peck'; h.t = 1; } } else if (h.state === 'walk') { v = 0.65; if (h.t < 0) { h.state = 'peck'; h.t = 1 + Math.random() * 3; } } else if (h.t < 0) { h.state = 'walk'; h.t = 0.6 + Math.random() * 2; h.want = Math.hypot(h.pos.x + 1, h.pos.z - 5) > 9 ? Math.atan2(-1 - h.pos.x, 5 - h.pos.z) : Math.random() * TAU; }
      if (h.drive) { v = h.drive.v; h.want = h.drive.yaw; h.state = 'walk'; h.t = 0.3; if (v < 0.1) h.yaw = dampAngle(h.yaw, h.want, 8, dt); } /* somebody has made her angry, see visitors.js */
      h.v = damp(h.v, v, 8, dt); if (h.v > 0.05) h.yaw = dampAngle(h.yaw, h.want, 7, dt); h.pos.x += Math.sin(h.yaw) * h.v * dt; h.pos.z += Math.cos(h.yaw) * h.v * dt; if (this.physics.resolve(h.pos, 0.16, 0.4, 0.15)) h.want += 1.5; h.pos.y = this.heightAt(h.pos.x, h.pos.z); h.ph += dt * (2 + h.v * 5);
      h.group.position.copy(h.pos); if (h.drive?.up) h.group.position.y += h.drive.up; h.group.rotation.y = h.yaw; const w = Math.min(1, h.v * 1.6), s = Math.sin(h.ph * 2); h.bones.l.rotation.x = s * 0.6 * w; h.bones.r.rotation.x = -s * 0.6 * w; h.bones.body.rotation.z = s * 0.05 * w; const peck = h.drive ? h.drive.tip : h.state === 'peck' ? Math.max(0, Math.sin(h.ph * 1.7)) : 0; h.bones.body.rotation.x = peck * 0.75; h.bones.neck.rotation.x = peck * 1.0 + Math.sin(h.ph * 4) * 0.13 * w;
      const k = (h.puff = damp(h.puff || 0, h.drive?.puff || 0, 9, dt)); if (k > 0.004) { const z = (h.size ||= h.group.scale.x); h.group.scale.set(z * (1 + 0.24 * k), z * (1 + 0.12 * k), z * (1 + 0.06 * k)); h.wings.forEach((q, i) => q.rotation.set(0, (i ? 0.42 : -0.42) * k, (i ? -0.75 : 0.75) * k)); }
    }
    for (const c of this.cows) {
      c.t -= dt; if (c.t < 0) { c.walk = !c.walk; c.t = c.walk ? 5 + Math.random() * 6 : (c.mum ? 7 : 10) + Math.random() * 11; c.want = Math.atan2(c.home.x - c.pos.x + (Math.random() - 0.5) * c.roam, c.home.z - c.pos.z + (Math.random() - 0.5) * c.roam); if (Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z) < 45 && Math.random() < 0.4) this.game.audio.moo(); }
      c.v = damp(c.v, c.walk ? 0.6 : 0, 2, dt); if (c.walk) c.yaw = dampAngle(c.yaw, c.want, 0.8, dt);
      // Walk round walls and each other, and carry a cat that is sitting on top
      if (c.v > 0.02) { const x = c.pos.x, y = c.pos.y, z = c.pos.z, on = p.surface === c.col && p.grounded && !p.host; c.pos.x += Math.sin(c.yaw) * c.v * dt; c.pos.z += Math.cos(c.yaw) * c.v * dt; c.col.on = false; if (this.physics.resolve(c.pos, 0.6, 1.4, 0.3)) c.want += dt * 1.6; c.col.on = true; c.pos.y = this.heightAt(c.pos.x, c.pos.z); this.physics.move(c.col, c.pos.x, c.pos.z); if (on) { p.pos.x += c.pos.x - x; p.pos.y += c.pos.y - y; p.pos.z += c.pos.z - z; } }
      c.col.t0 = c.pos.y + 1.42; c.col.b0 = c.pos.y;
      const S = (c.stand ||= new Stance(this, 0.5, 0.75, 0.18, { up: 0.5 })).update(dt, c.pos.x, c.pos.y, c.pos.z, c.yaw, { upright: 0.15, moved: c.v * dt }); c.group.position.set(c.pos.x, S.y, c.pos.z); c.group.rotation.set(S.pitch, c.yaw, S.roll, 'YXZ'); c.animate(dt, c.v, !c.walk && Math.sin(t * 0.13 + c.home.x) > -0.4 && !(c.heeds > 0.05)); heed(c, dt, p);
    }
    for (const g of this.gulls) { const a = t * 0.16 + g.o, r = 16 + Math.sin(g.o * 3) * 9, x = -134 + Math.cos(a) * r, z = 20 + Math.sin(g.o * 2) * 55 + Math.sin(a) * r; g.group.position.set(x, 19 + Math.sin(t * 0.5 + g.o) * 4, z); g.group.rotation.set(0, -a, -0.35, 'YXZ'); g.flap(t * 7 + g.o, 1); if (Math.sin(t * 0.7 + g.o * 2) > 0) g.flap(1.2, 1); }
  }

  /** Chimney smoke, drifting pollen, and dust in the barn light. */
  #air(dt, p) {
    const P = this.game.particles, r = Math.random; if (r() < dt * 7) P.emit({ x: this.chimney.x, y: this.chimney.y, z: this.chimney.z, vx: 0.35 + r() * 0.2, vy: 0.75, vz: -0.25, life: 6, size: 0.35, grow: 0.42, r: 0.78, gr: 0.79, b: 0.82, a: 0.17 });
    const inn = Math.max(this.room.house, this.room.tower); if (inn > 0.5 && r() < dt * 12) { const a = r() * TAU, d = r() * 2.4; P.emit({ x: p.pos.x + Math.cos(a) * d, y: p.pos.y + 0.2 + r() * 2, z: p.pos.z + Math.sin(a) * d, vx: (r() - 0.5) * 0.08, vy: 0.02, vz: (r() - 0.5) * 0.08, life: 6, size: 0.012 + r() * 0.008, r: 1.5, gr: 1.15, b: 0.7, a: 0.5 }); }
    if (inn < 0.5 && r() < dt * 16) { const a = r() * TAU, d = 2 + r() * 11; P.emit({ x: p.pos.x + Math.cos(a) * d, y: p.pos.y + 0.3 + r() * 2.6, z: p.pos.z + Math.sin(a) * d, vx: 0.4, vy: (r() - 0.4) * 0.2, vz: -0.25, life: 4.5, size: 0.022 + r() * 0.02, r: 1.35, gr: 1.2, b: 0.8, a: 0.75 }); }
    if (Math.hypot(p.pos.x - PLACES.barn.x, p.pos.z - PLACES.barn.z) < 11 && r() < dt * 22) { const w = this.barn.world((r() - 0.5) * 9, 0.4 + r() * 3, (r() - 0.3) * 8); P.emit({ x: w.x, y: w.y, z: w.z, vx: (r() - 0.5) * 0.1, vy: 0.03, vz: (r() - 0.5) * 0.1, life: 6, size: 0.02, r: 1.7, gr: 1.35, b: 0.8, a: 0.6 }); }
  }

  /** Mix for the ambient sound beds. */
  ambience(p) { const x = p.pos.x, z = p.pos.z; return { sea: smooth(70, 0, x - coastX(z)), stream: smooth(24, 2, Math.abs(x - riverX(z)) - riverW(z)), height: clamp((p.pos.y - 7) / 14), indoor: Math.max(this.room.house, this.room.tower * 0.9), clock: this.room.house, fire: smooth(9, 1.5, p.pos.distanceTo(this.fire.pos)) * (0.25 + this.room.house * 0.75) }; }

  /** Slow fly-past behind the title. */
  titleCamera(cam, t) { const a = -0.35 + Math.sin(t * 0.045) * 0.5, r = 34 + Math.sin(t * 0.07) * 5; cam.position.set(Math.sin(a) * r + 2, YARD_Y + 5.5 + Math.sin(t * 0.09) * 1.4, Math.cos(a) * r - 4); cam.lookAt(0, YARD_Y + 3.4, -14); }
}
