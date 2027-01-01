import * as THREE from 'three';
import { Physics } from '../../core/physics.js';
import { clamp, each, smooth } from '../../core/util.js';
import { aim } from '../../core/aim.js';
import { Music } from '../../core/music.js';
import { lightEverything, openLight, shadowAt } from '../town/light.js';
import { film, PhotoPass } from '../../photo/pass.js';
import { loadScans, photoEnvironment, photoSky, setSky } from '../town/scan.js';
import { makeNoiseTexture } from '../../world/synth.js';
import { shared } from '../../world/materials.js';
import { clearRooms, level as leveled, roomOf } from '../town/rooms.js';
import { townMaterial } from '../town/matter.js';
import { loadTreeLeaves } from '../town/trees.js';
import { groundMesh, loadGround, RD, RW, RX, RZ } from './ground.js';
import { buildSea, edgeAt, SEA, swellAt } from './surf.js';
import { Grass } from './grass.js';
import { Kit } from './kit.js';
import { Signs } from '../town/signs.js';
import { station } from './station.js';
import { lot } from './lot.js';
import { boats } from './boats.js';
import { Drill } from './drill.js';
import { beach, Edge, Finds, raceNaps } from './beach.js';
import { raceGulls, Plovers, Terns } from './birds.js';
import { BeachFolk } from './people.js';
import { Seals } from './seals.js';
import { Whales } from './whales.js';
import { fetchFolk } from '../town/wear.js';
import { Away } from '../town/away.js';
import { farLand } from '../town/far.js';
import farUrl from './data/far.bin?url';

const FOG = 0.0008, HAZE = new THREE.Color(0.95, 1.10, 1.30);

/** Race Point Beach, a place of Level 6: the end of the road, at the very tip of Cape Cod. See LEVEL6.md. */
export class RaceLevel {
  constructor(game) {
    this.game = game; this.name = 'Race Point Beach'; this.tagline = 'Where the road ends'; this.scene = new THREE.Scene(); this.time = 0; this.shared = shared; this.goal = 170; this.found = {}; this.beacon = null; this.score = Music; this.toys = []; this.timers = []; this.dust = [0.62, 0.52, 0.38]; this.haze = HAZE; this.portal = { isOpen: false, elsewhere: 'A portal has opened in Provincetown, at the very end of the wharf', amount: 0, center: new THREE.Vector3(0, -50, 0), update() {}, open() {} };
    this.spawn = { x: -66, z: -31, yaw: Math.PI - 0.5 }; this.activities = []; this.text = { lead: 'You are at Race Point, where Cape Cod ends and the ocean begins.', portal: 'It stands in Provincetown, at the very end of the wharf', time: 'Time in Provincetown', stay: 'Stay at Race Point', far: 'The beach is behind you, and over there it\u2019s only dunes for miles.' };
  }
  later(secs, f) { this.timers.push({ t: secs, f }); }
  async build(step) {
    const { game, scene } = this, r = game.renderer, low = game.settings.quality === 'low'; await step(0.05); shared.uNoise.value = makeNoiseTexture(r); this.sunDir = shared.uSun.value; lightEverything(); openLight(); film(r); await Promise.all([loadScans(r, low), loadTreeLeaves(Math.min(8, r.capabilities.getMaxAnisotropy())), fetchFolk(r, low)]); setSky(this.sunDir, 0.62); await step(0.3);
    scene.fog = new THREE.FogExp2(HAZE, FOG); this.sky = photoSky(HAZE); scene.add(this.sky); this.env = photoEnvironment(r, this.sky, [0.4, 0.36, 0.3]); scene.environment = this.env; scene.environmentIntensity = 1;
    this.sun = new THREE.DirectionalLight(new THREE.Color(1, 0.94, 0.82), 8.4); this.sun.castShadow = true; Object.assign(this.sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 }); this.sun.shadow.normalBias = 0.07; this.sun.shadow.radius = 2; scene.add(this.sun, this.sun.target); this.setQuality(game.settings.quality);
    const G = (this.ground = await loadGround()); clearRooms(); this.heightAt = this.height = leveled(G.heightAt); this.townMat = townMaterial(); await step(0.5);
    this.terrain = { group: groundMesh(G), heightAt: this.heightAt, coverAt: (x, z, k) => (k === 2 ? 1 : 0), normalAt: (x, z, out = new THREE.Vector3()) => { const e = 0.6, h = this.heightAt; return out.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(); } }; scene.add(this.terrain.group);
    this.physics = new Physics(this.heightAt); this.water = buildSea(this, G.line, [RX, RZ, RW, RD], low); this.grass = new Grass(this, G.ways, low); const kit = (this.kit = new Kit(this)); station(kit); lot(kit, low); boats(kit); this.drill = new Drill(this, kit); beach(this, kit, low); const whales = new Whales(this, kit); kit.finish(); { const [x, y, z] = this.flagAt; new Signs().build(this, [{ name: 'us', pole: [[x, y - 3, z], [x, y - 0.1, z]], w: 2.9, h: 1.55 }]); } await step(0.7); this.toys.push(this.drill, whales, new Seals(this, low), new Plovers(this), new Finds(this), new Edge(this), raceGulls(this, low), raceNaps(this), new Away(this, [{ x: -37, z: 116, r: 11, name: 'The road back to town', label: 'Follow the road back to Provincetown', to: 'town', sign: { x: -45.6, z: 115.4, turn: 2.46, w: 2.2, h: 0.9, lines: [['Provincetown', 1.15], ['Commercial Street', 0.7, 400]] } }])); this.edge = [RX, RZ, RW, RD]; await farLand(this, farUrl, { low, mid: [-2442.1, -3084.02], near: 130, mul: [0.92, 1.0, 0.8], tower: [2442.1 - 83.5, 3084 - 107.1, 30] }); this.terns = new Terns(this, low); this.folk = new BeachFolk(this, low); await step(0.95);
  }
  /** Meters from the edge of the water at rest; on land positive */
  shore(x, z) { return (z - this.water.zs(x)) * this.water.tilt(x); }
  /** How high the water stands here now, or -99 where there is none */
  waterAt(x, z) { const s = this.shore(x, z), { e } = edgeAt(x, this.time); return s > e ? -99 : s > -3 ? Math.max(SEA, this.ground.heightAt(x, z) + 0.05) : SEA + swellAt(s, x, this.time); }
  arrive() {}
  below(r, cam) { this.grass?.see(cam); this.cars?.see(cam); this.woods?.see(cam, this.game.player.pos); this.folk?.see(cam); }
  airPass(cam, q) { return q === 'high' ? new PhotoPass(cam) : null; }
  setQuality(q) { this.folk?.set(q); const size = { high: 4096, medium: 2048, low: 1024 }[q], sh = this.sun.shadow; if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.bias = -0.5 / size; sh.map?.dispose(); sh.map = null; } }
  indoors(p) { return !!roomOf(p.x, p.z, p.y); }
  footing(p) { return this.ground.road(p.x, p.z) > 0 ? 'hard' : this.ground.grass(p.x, p.z) > 0.4 ? 'grass' : 'sand'; }
  hold(p) { const s = this.shore(p.x, p.z), wet = s < -5, far = p.x < -330 || p.x > 345 || p.z > 128 || (p.z > 60 && p.x > 60); if (!wet && !far) { (this.last ||= new THREE.Vector3()).copy(p); return false; } if (this.last) { p.x = this.last.x; p.z = this.last.z; } return far; }
  openPortal() {}
  bestTarget(p) { return p.host ? null : aim(this, p); }
  update(dt) {
    this.time += dt; const p = this.game.player, cam = this.game.camera; shared.uTime.value = this.time; shared.uCat.value.copy(p.pos); for (const k of this.timers) if ((k.t -= dt) <= 0) { k.done = true; k.f(); } if (this.timers.some((k) => k.done)) this.timers = this.timers.filter((k) => !k.done);
    const f = this.sun.target.position, px = 90 / this.sun.shadow.mapSize.x; cam.getWorldDirection(this.fd ||= new THREE.Vector3()); f.set(p.pos.x + this.fd.x * 20, p.pos.y, p.pos.z + this.fd.z * 20); if (this.game.state === 'title') f.copy(cam.position).addScaledVector(this.fd, 25).setY(8); this.sm ||= new THREE.Matrix4().lookAt(this.sunDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); this.si ||= this.sm.clone().invert(); f.applyMatrix4(this.si); f.x = Math.round(f.x / px) * px; f.y = Math.round(f.y / px) * px; f.applyMatrix4(this.sm); this.sun.position.copy(f).addScaledVector(this.sunDir, 130); shadowAt.set(f.x, f.z, 45);
    each(this.toys, dt); this.terns?.update(dt); this.folk?.update(dt); this.#eye(dt, cam); return false;
  }
  /** The eye gets used to the dim inside of the station, and to the glare outside */
  #eye(dt, cam) { const r = roomOf(cam.position.x, cam.position.z, cam.position.y), e = r ? 0.86 : 0.47; this.open ??= e; this.open += (e - this.open) * Math.min(1, dt * 1.6); this.game.renderer.toneMappingExposure = this.open; }
  ambience(p) { const s = this.shore(p.pos.x, p.pos.z); return { sea: 0.16 + 0.84 * smooth(75, 4, s), stream: 0, height: clamp((p.pos.y - 9) / 14), indoor: this.indoors(p.pos) ? 1 : 0, clock: 0, fire: 0 }; }
  titleCamera(cam, t) { const a = Math.sin(t * 0.05) * 6; cam.position.set(20 + a, 15.5, -96); cam.lookAt(60, 11, -140); }
}
