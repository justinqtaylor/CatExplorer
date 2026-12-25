import * as THREE from 'three';
import { Physics } from '../../core/physics.js';
import { damp, lerp, smooth, TAU } from '../../core/util.js';
import { Terrain } from '../../world/terrain.js';
import { skyEnvironment } from '../../world/sky.js';
import { makeNoiseTexture, makeSurfaces } from '../../world/synth.js';
import { shared } from '../../world/materials.js';
import { makeBird } from '../../entities/animals.js';
import { makeMaterials } from '../farm/build.js';
import { Friend } from '../friend.js';
import { SIZE, BOUND, SEA, PLACES, PATHS, TUNNEL, height, cover, outAt, profile, shoreZ, tunnelAt } from './layout.js';
import { Soak, Tide, makeBeachSky, makeSea, sea } from './sea.js';
import { Prints, sandMaterial, stoneMaterial } from './ground.js';
import { buildArch, buildFire, buildPier, buildTower, buildVan, shoreMaterials } from './build.js';
import { buildNature } from './nature.js';
import { Cave, TRENCH } from './cave.js';
import { Buoy, Castles, Dig, Hammock, Pools, Waves } from './toys.js';
import { Chips, Crabs, Pipers, SealPup } from './wild.js';
import { BeachMusic } from './music.js';

/** Level 3: a beach whose sea goes out, uncovers things, and takes them back. See LEVEL3.md. */
export class BeachLevel {
  constructor(game) {
    this.game = game; this.name = 'The Beach'; this.tagline = 'Play while the sea is out'; this.scene = new THREE.Scene(); this.time = 0; this.bound = BOUND; this.shared = shared; this.height = height; this.goal = 150; this.found = { cave: false }; this.beacon = null; this.spawn = PLACES.spawn; this.dust = [0.78, 0.62, 0.42]; this.timers = []; this.tide = new Tide(); this.toys = [];
    this.text = { lead: 'You are a cat on a beach in California. When the sea goes out it leaves things behind. When it comes back, be somewhere else.', portal: 'Look for the stone arch at the west end of the beach', time: 'Time on the beach', stay: 'Stay on the beach', far: 'From here on it is all water, or all cliff.' };
    this.score = BeachMusic; this.activities = [
      { id: 'waves', name: 'The edge of the waves', hint: 'Follow it down, and be gone before it is back', cap: 24, again: true }, { id: 'pipers', name: 'Sandpipers', hint: 'They run along the edge of the water. Join in', cap: 20, again: true },
      { id: 'crabs', name: 'Crabs', hint: 'From behind. Definitely from behind', cap: 24, again: true }, { id: 'dig', name: 'Something in the sand', hint: 'Look for small humps. The sea brings new ones', cap: 30, again: true },
      { id: 'castle', name: 'Sandcastles', hint: 'Somebody took a lot of trouble over these', cap: 15 }, { id: 'chips', name: 'Chips', hint: 'At the end of the pier. They belong to a gull', cap: 24, again: true },
      { id: 'hammock', name: 'A hammock', hint: 'Between two palms, near the van', cap: 14, again: true }, { id: 'friend', name: 'A nap together', hint: 'In the shade beside the van', cap: 10, again: true },
      { id: 'pools', name: 'Rock pools', hint: 'On the flat rocks, while the sea is out', cap: 24, again: true }, { id: 'seal', name: 'Somebody small', hint: 'In the sea cave. It would like some company', cap: 20, behind: 'cave', secret: 'When the sea goes out, it leaves a door open' },
    ];
  }
  get cat() { return this.game.player; }
  /** Do something in a while, in game time. */
  later(secs, f) { this.timers.push({ t: secs, f }); }
  async build(step) {
    const { game, scene } = this, q = game.settings.quality;
    await step(0.05); shared.uNoise.value = makeNoiseTexture(game.renderer); const S = makeSurfaces(game.renderer, q === 'high' ? 1024 : 512); shared.uSun.value.set(-0.50, 0.40, -0.77).normalize(); this.sunDir = shared.uSun.value; scene.fog = new THREE.FogExp2(0xffffff, 0.00095); scene.fog.color.copy(sea.uHaze.value);
    this.sky = makeBeachSky(); scene.add(this.sky); this.env = skyEnvironment(game.renderer, this.sky); scene.environment = this.env;
    this.sun = new THREE.DirectionalLight(0xffcf96, 4.3); this.sun.castShadow = true; const sc = this.sun.shadow; Object.assign(sc.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 240 }); sc.bias = -0.0004; sc.normalBias = 0.035; sc.radius = 2.2; scene.add(this.sun, this.sun.target, (this.hemi = new THREE.HemisphereLight(0xdfe4f2, 0xd8ab78, 0.62))); this.setQuality(q);
    await step(0.16); this.terrain = new Terrain({ size: SIZE, height, cover, paths: PATHS, material: (near) => sandMaterial(near), farGrid: q === 'low' ? 200 : 320, hole: TRENCH }); scene.add(this.terrain.group); this.heightAt = this.terrain.heightAt; this.physics = new Physics(this.heightAt); this.water = makeSea(this.terrain, q); scene.add(this.water); this.prints = new Prints(game.renderer, q === 'low' ? 2048 : 4096); this.cave = new Cave(this);
    await step(0.36); this.M = shoreMaterials(makeMaterials(S, this.env)); this.stone = stoneMaterial(); buildPier(this); buildTower(this); this.van = buildVan(this); buildFire(this); buildArch(this);
    await step(0.55); buildNature(this, q);
    await step(0.75); this.soak = new Soak(this); this.friend = new Friend(this, this.bed, PLACES.van.yaw + 0.3); this.buoy = new Buoy(this); this.toys = [new Waves(this), new Pipers(this), new Crabs(this), new Dig(this), new Castles(this), new Chips(this), new Hammock(this), new Pools(this), new SealPup(this), this.friend]; this.#signs();
    this.gulls = Array.from({ length: 6 }, (_, i) => { const b = makeBird(true); b.o = i * 2.1; b.pos = new THREE.Vector3(); b.group.traverse((o) => { o.castShadow = false; }); scene.add(b.group); return b; });
    if (import.meta.env.DEV) addEventListener('keydown', (e) => { if (e.code === 'KeyN' && game.level === this && game.state === 'play') { this.tide.held = false; this.tide.next(); game.hud.hint(`Testing: the tide is now "${this.tide.phase}"`, 2.5); } });
    await step(0.9);
  }
  arrive(p, other, model) { this.friend.arrive(other, model); this.paws = null; }
  /** What the sea is about to do. Gulls and the buoy say it every time, words only at first. */
  #signs() {
    const { game, tide } = this, A = game.audio, say = (id, text) => { this.said ||= {}; if ((this.said[id] = (this.said[id] || 0) + 1) < 3 && game.state === 'play') game.hud.hint(text, 5); }, gulls = (n) => { for (let i = 0; i < n; i++) this.later(i * 0.55 + Math.random() * 0.25, () => A.voice({ pitch: [900, 1180, 860, 700], form1: [1300, 1700, 1300, 1000], form2: [2700, 3000, 2600, 2200], t: 0.42, g: 0.05, bus: A.air })); };
    tide.when('out', () => { gulls(2); say('out', 'The sea is going out'); }); tide.when('low', () => say('low', 'Low tide. Go and see what it has left behind'));
    tide.when('in', () => { gulls(5); const p = game.player.pos; say('in', outAt(p.x, p.z) > 8 && !this.sheltered(p.x, p.z) ? 'The sea is coming back. Better start walking' : 'The sea is coming back'); });
  }
  setQuality(q) { const size = { high: 4096, medium: 2048, low: 1024 }[q], sh = this.sun.shadow; if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.map?.dispose(); sh.map = null; } }
  /** The waves do not reach in here, only the tide does. */
  sheltered(x, z) { return x > 55 && x < 78 && z > -31 && z < -5 && tunnelAt(x, z).d < 0.8; }
  /** From anywhere on this beach to dry sand: a few points to run to, one after the other. */
  wayHome(p) { const out = []; if (this.sheltered(p.x, p.z)) { const s = tunnelAt(p.x, p.z).s; if (s < 2) for (let i = Math.min(1, Math.floor(s)); i >= 0; i--) out.push({ x: TUNNEL[i][0], z: TUNNEL[i][1] }); else for (let i = Math.ceil(s); i < TUNNEL.length; i++) out.push({ x: TUNNEL[i][0], z: TUNNEL[i][1] }); } const x = Math.max(-58, Math.min(46, p.x)); if (p.x > 50 && p.z < -12 && !(out.length && out[out.length - 1].z > -12)) out.push({ x: 47, z: Math.min(p.z, -30) }); out.push({ x, z: shoreZ(x) + 9 }); return out; }
  indoors(p) { return this.cave.k; }
  footing() { return 'sand'; }
  openPortal() { this.portal.open(); }
  bestTarget(p) { let best = null, bs = Infinity; if (p.host) return null; for (const t of this.toys) { const g = t.target(p); if (!g) continue; const dx = g.pos.x - p.pos.x, dz = g.pos.z - p.pos.z, d = p.pos.distanceTo(g.pos), f = d > 0.3 ? (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / (Math.hypot(dx, dz) || 1) : 1, s = d * (1.6 - f * 0.6) + (g.weight || 0); if (s < bs) { bs = s; best = g; } } return best; }

  update(dt) {
    this.time += dt; const p = this.game.player, cam = this.game.camera, t = this.time; shared.uTime.value = t; shared.uCat.value.copy(p.pos); for (const k of this.timers) if ((k.t -= dt) <= 0) { k.done = true; k.f(); } if (this.timers.some((k) => k.done)) this.timers = this.timers.filter((k) => !k.done);
    const f = this.sun.target.position, px = 76 / this.sun.shadow.mapSize.x; cam.getWorldDirection(this.fd ||= new THREE.Vector3()); f.set(p.pos.x + this.fd.x * 14, p.pos.y, p.pos.z + this.fd.z * 14); if (this.game.state === 'title') f.set(PLACES.van.x + 8, SEA + 2, PLACES.van.z - 8);
    this.sm ||= new THREE.Matrix4().lookAt(this.sunDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); this.si ||= this.sm.clone().invert(); f.applyMatrix4(this.si); f.x = Math.round(f.x / px) * px; f.y = Math.round(f.y / px) * px; f.applyMatrix4(this.sm); this.sun.position.copy(f).addScaledVector(this.sunDir, 120);
    if (this.game.state === 'play' && this.tide.held && this.game.playT > 1) this.tide.held = false; this.tide.update(dt, t); this.cave.update(dt, p); this.soak.update(dt); this.toys.forEach((k) => k.update(dt)); this.buoy.update(dt); if (!this.found.cave && this.cave.k > 0.6 && this.game.state === 'play') { this.found.cave = true; this.game.hud.banner('Found', 'The sea cave', 'It has a dry way out at the back', 5); this.game.audio.gain(4); } this.#prints(dt, p); this.#birds(dt, t);
    this.eye = damp(this.eye ?? 0, this.game.state === 'title' ? 0 : this.cave.k, 2.2, dt); this.game.renderer.toneMappingExposure = lerp(0.74, 1.5, this.eye); p.model.skylight(this.env, 1 - this.cave.k * 0.75); return this.portal.update(dt, p);
  }
  /** A print under every paw as it comes down. */
  #prints(dt, p) {
    const S = this.prints; if (p.grounded && !p.surface && (!p.host || p.host === this.soak)) { this.paws ||= ['fFootL', 'fFootR', 'hFootL', 'hFootR'].map((n) => ({ b: p.model.bones[n], h: n[0] === 'h', at: new THREE.Vector3(), last: new THREE.Vector3(1e6, 0, 0) })); p.model.group.updateMatrixWorld(true);
      for (const k of this.paws) { k.b.localToWorld(k.at.set(0, k.h ? -0.085 : -0.042, 0.02)); const h = k.at.y - p.pos.y, d = k.at.distanceTo(k.last), land = h < 0.052 && !k.down; if (h > 0.062) k.down = false; else if (h < 0.052) k.down = true; if (k.down && d > (land ? 0.1 : p.speed < 0.4 ? 0.14 : 0.45)) { k.last.copy(k.at); const c = Math.cos(p.yaw), s = Math.sin(p.yaw); S.dent(k.at.x, k.at.z, 0.030, 0.028, p.yaw, 0.95); for (const [x, z] of [[-0.024, 0.030], [-0.009, 0.041], [0.009, 0.041], [0.024, 0.030]]) S.dent(k.at.x + x * c + z * s, k.at.z - x * s + z * c, 0.0115, 0.014, p.yaw, 0.8); } } }
    S.update(dt, p.pos);
  }
  #birds(dt, t) { for (const b of this.gulls) { const a = t * 0.13 + b.o, r = 22 + Math.sin(b.o * 3) * 11, x = 10 + Math.cos(a) * r * 1.6, z = -34 + Math.sin(a) * r, dx = x - b.pos.x, dz = z - b.pos.z; b.pos.set(x, SEA + 11 + Math.sin(t * 0.4 + b.o) * 2.5 + (b.o % 4), z); b.group.position.copy(b.pos); b.group.rotation.set(0, Math.atan2(dx, dz), -0.28, 'YXZ'); b.flap(Math.sin(t * 0.5 + b.o * 2) > -0.3 ? 1.35 : t * 8 + b.o, 1); } }
  ambience(p) { const d = Math.max(0, this.tide.edge < outAt(p.pos.x, p.pos.z) ? 0 : this.tide.edge - outAt(p.pos.x, p.pos.z)), b = this.tide.beat(p.pos.x); return { sea: lerp(0.35, 1.5, smooth(60, 3, d)) * (0.75 + 0.5 * smooth(0.35, 0, b.g) + 0.2 * smooth(0.8, 1, b.g)), stream: 0, height: 0.18, wind: 0, birds: 0, indoor: this.cave.k * 0.5, clock: 0, fire: 0 }; }
  titleCamera(cam, t) { const a = Math.sin(t * 0.04) * 0.28; cam.position.set(16 + Math.sin(a) * 9, SEA + 5.4 + Math.sin(t * 0.08) * 0.6, 27 + Math.cos(a) * 3); cam.lookAt(-14 + Math.sin(t * 0.05) * 4, SEA + 2.6, -8); }
}
