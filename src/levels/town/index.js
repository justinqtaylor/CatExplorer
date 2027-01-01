import * as THREE from 'three';
import { Physics } from '../../core/physics.js';
import { clamp, distToPath, each, rng, smooth } from '../../core/util.js';
import { aim } from '../../core/aim.js';
import { brightAt, lightEverything, loadLight, PAST, shadowAt } from './light.js';
import { film, PhotoPass } from '../../photo/pass.js';
import { GLSL_PHOTOSKY, loadScans, photoEnvironment, photoSky, SCAN, setSky } from './scan.js';
import { makeNoiseTexture } from '../../world/synth.js';
import { shared } from '../../world/materials.js';
import { loadTreeLeaves, Trees } from './trees.js';
import { Portal } from '../../world/portal.js';
import { Music } from '../../core/music.js';
import { groundMaterial } from './matter.js';
import { buildHouses, finishBlocks } from './houses.js';
import { gallery } from './gallery.js';
import { candy } from './candy.js';
import { overhead } from './overhead.js';
import { Overhead } from './overtoys.js';
import { CandyShop } from './candytoys.js';
import { Visit } from './gallerytoys.js';
import { lewis } from './lewis.js';
import { Scoops } from './scoops.js';
import { Benches, harborGulls } from './bench.js';
import { clearRooms, level as leveled, roomOf } from './rooms.js';
import { church, townHall } from './hall.js';
import { byHarbor, buildStreet, inStreet } from './street.js';
import { Away, cameBy } from './away.js';
import { farLand } from './far.js';
import farUrl from './data/far.bin?url';
import { Dogs, fetchDogs } from './dogs.js';
import { Jake } from './jake.js';
import { townNapActivity, townNaps } from './beds.js';
import { onBeach } from './canteen.js';
import { Canteen } from './canteentoys.js';
import { Drag } from './drag.js';
import { Pedicabs } from './pedicab.js';
import { Folk, loadFolk } from './folk.js';
import { Fog } from './fog.js';
import { bare, buildHill, grade, inTower, onHill } from './hill.js';
import { buildWharf, deckAt, gradeWharf, onWharf, pierAt } from './wharf.js';
import { Parking } from './parking.js';
import { blades } from './blades.js';
import { Clutter } from './clutter.js';
import TOWN from './data/town.json';
import groundUrl from './data/ground.bin?url';
import waysUrl from './data/edges.png';

const FOG = 0.0013, FOG_COLOR = new THREE.Color(0.66, 0.74, 0.84), SEA = 0.2, [RX, RZ, RW, RD] = TOWN.rect, N = RW / 2 + 1, D = RD / 2 + 1;

/** Level 6, being built: Provincetown, Commercial and Bradford streets, true to scale. See LEVEL6.md. */
export class TownLevel {
  constructor(game) {
    this.game = game; this.name = 'Provincetown'; this.tagline = 'Massachusetts, at the tip of Cape Cod'; this.scene = new THREE.Scene(); this.time = 0; this.shared = shared; this.goal = 170; this.found = {}; this.beacon = null; this.score = Music; this.toys = []; this.timers = []; this.dust = [0.5, 0.45, 0.38];
    this.spawn = cameBy('race') ? { x: 245, z: -393.5, yaw: 0.69 } : { x: 47, z: 17, yaw: -2.0 }; this.activities = []; this.now = { objs: [], cols: [] }; /* what is only there today, see fog.js */ this.fogColor = FOG_COLOR; this.text = { lead: 'You are a cat in Provincetown, at the very tip of Cape Cod.', portal: 'Look at the very end of the wharf', time: 'Time in Provincetown', stay: 'Stay in Provincetown', far: 'There is nothing for a cat over there. The street is behind you.' };
  }
  later(secs, f) { this.timers.push({ t: secs, f }); }
  async build(step) {
    const { game, scene } = this, r = game.renderer; await step(0.05); shared.uNoise.value = makeNoiseTexture(r); this.sunDir = shared.uSun.value; lightEverything(); film(r); await Promise.all([loadLight(), loadScans(r, game.settings.quality === 'low'), loadTreeLeaves(Math.min(8, r.capabilities.getMaxAnisotropy())), loadFolk(this), fetchDogs()]); setSky(this.sunDir, 0.62); await step(0.15);
    scene.fog = new THREE.FogExp2(FOG_COLOR, FOG); this.sky = photoSky(FOG_COLOR); scene.add(this.sky); this.env = photoEnvironment(r, this.sky, [0.34, 0.31, 0.27]); scene.environment = this.env; scene.environmentIntensity = 1;
    this.sun = new THREE.DirectionalLight(new THREE.Color(1, 0.94, 0.82), 8.4); this.sun.castShadow = true; Object.assign(this.sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 }); this.sun.shadow.normalBias = 0.07; this.sun.shadow.radius = 2; scene.add(this.sun, this.sun.target); this.setQuality(game.settings.quality);
    const [bin, ways] = await Promise.all([fetch(groundUrl).then((q) => q.arrayBuffer()), new THREE.TextureLoader().loadAsync(waysUrl)]); ways.flipY = false; ways.anisotropy = 8; this.H = Float32Array.from(new Int16Array(bin), (v) => v / 100); grade(this.H, TOWN.rect, N, D); gradeWharf(this.H, TOWN.rect, N, D); this.town = TOWN; this.#heights(); await step(0.3);
    clearRooms(); this.heightAt = this.height = leveled((x, z) => { const u = clamp((x - RX) / 2, 0, N - 1.001), v = clamp((z - RZ) / 2, 0, D - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i, H = this.H; return a + b <= 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + N] - H[k]) * b : H[k + N + 1] + (H[k + N] - H[k + N + 1]) * (1 - a) + (H[k + 1] - H[k + N + 1]) * (1 - b); });
    this.terrain = { group: this.#ground(ways), heightAt: this.heightAt, coverAt: (x, z, k) => (k === 2 ? 1 : 0), normalAt: (x, z, out = new THREE.Vector3()) => { const e = 0.6, h = this.heightAt; return out.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(); } }; scene.add(this.terrain.group);
    this.physics = new Physics(this.heightAt); await step(0.4); buildHouses(this, TOWN); townHall(this, TOWN.houses[571]); church(this, TOWN.houses[32]); buildWharf(this); buildStreet(this, TOWN, ways); buildHill(this); lewis(this, TOWN); gallery(this); candy(this); overhead(this); finishBlocks(this); await step(0.7); this.#trees(); this.#sea(); this.grass = blades(this, ways, game.settings.quality === 'low'); this.edge = TOWN.rect; await farLand(this, farUrl, { low: game.settings.quality === 'low' }); await step(0.85); this.portal = (() => { const q = pierAt(384, -5); /* at the very end of the wharf, and behind it only the harbor */ return new Portal(game, scene, { pos: new THREE.Vector3(q.x, deckAt(384, -5), q.z), yaw: Math.atan2(q.d[0], q.d[1]) }); })(); this.paths = TOWN.streets.map((s) => s.line); const n0 = scene.children.length, c0 = this.physics.colliders.length, t0 = this.toys.length; this.lots = new Parking(this, game.settings.quality === 'low'); this.drag = new Drag(this); this.jake = new Jake(this); this.visit = new Visit(this); this.sweets = new CandyShop(this); this.scoops = new Scoops(this); this.over = new Overhead(this); this.sitters = new Benches(this); this.canteen = new Canteen(this, game.settings.quality === 'low'); this.toys.push(harborGulls(this, game.settings.quality === 'low')); this.activities.push(townNapActivity()); this.toys.push((this.naps = townNaps(this))); this.activities.push({ id: 'road', name: 'The beach at the end of the road', hint: 'On Bradford Street, a long way past the back of Town Hall, a brown sign points up Conwell Street', cap: 3, got: 0 }); this.toys.push(new Away(this, [{ x: 236, z: -404.5, r: 10.5, name: 'The road to Race Point', label: 'Follow the road to Race Point Beach', to: 'race', sign: { x: 253.4, z: -392.6, turn: -0.69, w: 2.5, h: 1.05, lines: [['Race Point Beach', 1.1], ['Cape Cod National Seashore', 0.62, 400]] }, then: () => { if (!game.noted('ra_road')) { this.toys.find((t) => t.id === 'road').earn(3, 'To the beach', game.player.pos); game.note('ra_road'); } } }])); this.cabs = new Pedicabs(this); this.clutter = new Clutter(this); this.folk = new Folk(this); this.cabs.join(this.folk); this.drag.join(this.folk.crowd); this.visit.join(this.folk.crowd); this.sweets.join(this.folk.crowd); this.scoops.join(this.folk.crowd); this.over.join(this.folk.crowd); this.sitters.join(this.folk.crowd); this.canteen.join(this.folk.crowd); this.jake.join(this.folk.crowd); this.dogs = new Dogs(this, this.folk); this.now.objs.push(...scene.children.slice(n0)); this.now.cols.push(...this.physics.colliders.slice(c0)); void t0; this.fog = new Fog(this); await step(0.95);
  }
  #ground(ways) {
    const g = new THREE.Group(), mat = groundMaterial(ways, TOWN.rect), H = this.H, C = 40, pos = new Float32Array(N * D * 3), nor = new Float32Array(N * D * 3), sand = (this.sand = new Float32Array(N * D)); for (let j = 0; j < D; j++) for (let i = 0; i < N; i++) { const k = j * N + i, a = H[j * N + Math.max(0, i - 1)] - H[j * N + Math.min(N - 1, i + 1)], b = H[Math.max(0, j - 1) * N + i] - H[Math.min(D - 1, j + 1) * N + i], l = 1 / Math.hypot(a, 4, b); pos.set([RX + i * 2, H[k], RZ + j * 2], k * 3); nor.set([a * l, 4 * l, b * l], k * 3); sand[k] = byHarbor(RX + i * 2, RZ + j * 2, H[k], TOWN.streets); }
    const P = new THREE.BufferAttribute(pos, 3), Q = new THREE.BufferAttribute(nor, 3), S = new THREE.BufferAttribute(sand, 1); for (let cj = 0; cj < D - 1; cj += C) for (let ci = 0; ci < N - 1; ci += C) { const ix = [], box = new THREE.Box3(); for (let j = cj; j < Math.min(D - 1, cj + C); j++) for (let i = ci; i < Math.min(N - 1, ci + C); i++) { const a = j * N + i, b = a + N; ix.push(a, b, a + 1, a + 1, b, b + 1); box.expandByPoint(new THREE.Vector3(RX + i * 2, H[a], RZ + j * 2)); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', P); geo.setAttribute('normal', Q); geo.setAttribute('aSand', S); geo.setIndex(ix); geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); geo.boundingSphere.radius += 3; const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; g.add(m); } return g;
  }
  #trees() {
    const R = rng(5), spots = [], low = []; for (let [x, z, h, r] of TOWN.trees) { /* none grows through a bench: then it stands behind it */ for (const q of this.benches || []) { const c = Math.cos(q.yaw), n = Math.sin(q.yaw), u = (x - q.x) * c - (z - q.z) * n, v = (x - q.x) * n + (z - q.z) * c; if (Math.abs(u) < 2.3 && v > -0.62 && v < 0.5) { x -= (v + 0.8) * n; z -= (v + 0.8) * c; } } const y = this.heightAt(x, z); if (y < 1.4 || inStreet(x, z, h) || bare(x, z) || onWharf(x, z)) continue; spots.push([x, y, z, h, r]); if (r > 1) this.physics.addCylinder({ x, z, r: (0.18 * h) / 8, top: y + h * 0.5, bottom: y - 0.3, tag: 'trunk' }); }
    // Undergrowth on the slopes of the hill
    for (let i = 0; i < 700; i++) { const a = R() * 6.28, d = 34 + R() * 62, x = -84 + Math.sin(a) * d, z = -112 + Math.cos(a) * d, y = this.heightAt(x, z); if (y > 5 && y < 25.4 && !bare(x, z)) low.push([x, y - 0.1, z, R.range(0.8, 1.5)]); }
    this.trees = new Trees(this.scene, spots, low, this.game.settings.quality === 'low');
  }
  #heights() { const F = new Uint16Array(N * D), half = THREE.DataUtils.toHalfFloat; for (let i = 0; i < F.length; i++) F[i] = half(this.H[i]); const t = new THREE.DataTexture(F, N, D, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; SCAN.uGh.value = t; SCAN.uGr.value.set(RX - 1, RZ - 1, N * 2, D * 2); /* the points sit in the middle of their pixels */ }
  #sea() {
    const mat = new THREE.ShaderMaterial({ transparent: true, uniforms: { uTime: shared.uTime, uSun: shared.uSun, uNoise: shared.uNoise, uFog: { value: FOG_COLOR }, uFogD: { value: FOG }, uH: SCAN.uGh, uRect: { value: new THREE.Vector4(...TOWN.rect) }, uSky: SCAN.uSky, uSkyA: SCAN.uSkyA, uPast: PAST.k, uRipple: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) } }, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vW; uniform float uTime; uniform float uFogD, uPast; uniform sampler2D uNoise; uniform sampler2D uH; uniform vec4 uRect; uniform vec3 uSun, uFog; uniform vec4 uRipple[6]; ${GLSL_PHOTOSKY}
        void main(){ vec2 p = vW.xz, u = (p-uRect.xy)/uRect.zw; bool inn = all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.))); float depth = inn ? vW.y - texture2D(uH, u).r : 5.; if (depth < -.05) discard;
          vec3 V = cameraPosition - vW; float dist = length(V); V /= dist; vec2 fl = vec2(.25,-.12)*uTime; vec2 n = texture2D(uNoise, p*.07 - fl*.07).rg + texture2D(uNoise, mat2(.42,-.91,.91,.42)*p*.19 + fl*.11).rg - 1.; n += (texture2D(uNoise, mat2(.83,.56,-.56,.83)*p*.55 - fl*.3).rg - .5)*.6;
          for (int i = 0; i < 6; i++) { vec4 r = uRipple[i]; float age = uTime - r.z; if (r.w > 0. && age < 3.5) { vec2 q = p - r.xy; float d = length(q) + .001, k = d - age*1.7; n += q/d*sin(k*8.)*exp(-abs(k)*2.2)*(1. - age/3.5)*r.w*2.2; } }
          vec3 Nn = normalize(vec3(n.x, 1./mix(.16,.05,smoothstep(30.,400.,dist)), n.y)); float fres = .025 + .975*pow(clamp(1.-dot(Nn,V),0.,1.),5.); vec3 R = reflect(-V,Nn); R.y = abs(R.y); vec3 refl = skyPhoto(R)*.92 + vec3(1.,.85,.6)*pow(max(dot(R,uSun),0.),500.)*12.; refl = mix(refl, uFog*.9, uPast);
          vec3 body = mix(vec3(.10,.16,.13), vec3(.018,.075,.085), smoothstep(0.,3.2,depth)), col = mix(body, refl, fres); float wash = smoothstep(.5,0.,depth)*smoothstep(.45,.75, texture2D(uNoise,p*.6+uTime*.03).g*.7 + (sin(depth*14.-uTime*1.4)*.5+.5)*.4); col = mix(col, vec3(.9,.93,.92), wash*.7);
          float f = 1.-exp(-uFogD*uFogD*dist*dist); gl_FragColor = vec4(mix(col,uFog,f), max(mix(smoothstep(-.05,1.6,depth)*.9+.06, 1., max(fres,wash*.8)), f*step(1.,depth))); }` });
    const g = new THREE.PlaneGeometry(5000, 5000); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.y = SEA; m.renderOrder = 2; let i = 0; m.ripple = (x, z, k = 1) => mat.uniforms.uRipple.value[i++ % 6].set(x, z, shared.uTime.value, k); this.scene.add((this.water = m));
  }
  arrive() {}
  /** Right before each picture, when the camera stands */
  below(r, cam) { this.grass?.see(cam); if (this.gardens) for (const m of this.gardens) m.visible = m.boundingSphere.center.distanceTo(cam.position) < m.boundingSphere.radius + 150; this.trees?.see(cam, this.game.player.pos); this.woods?.see(cam, this.game.player.pos); if (this.fog?.past) this.fog.see(cam); else { this.lots?.see(cam); this.folk?.see(cam); this.dogs?.see(); } }
  /** The soft dark where things meet, only on High */
  airPass(cam, q) { return (this.air = q === 'high' ? new PhotoPass(cam) : null); }
  setQuality(q) { this.folk?.set(q); const size = { high: 4096, medium: 2048, low: 1024 }[q], sh = this.sun.shadow; if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.bias = -0.5 / size; sh.map?.dispose(); sh.map = null; } }
  indoors(p) { return inTower(p) || !!roomOf(p.x, p.z, p.y); }
  footing(p) { return p.y < 2 ? 'grass' : 'hard'; }
  /** She stays near one of the two streets, and out of the harbor */
  hold(p) {
    const far = Math.min(...this.paths.map((l) => distToPath(p.x, p.z, l))), wet = this.heightAt(p.x, p.z) < SEA - 0.25 && p.y < SEA + 0.6, out = p.x < RX + 30 || p.x > RX + RW - 30 || p.z < RZ + 30 || p.z > RZ + RD - 30, sand = p.x > 214 && p.x < 330 && p.z > -165 && p.z < -38, pier = sand || (p.x > 180 && p.z > -40 && p.y > 0.6 && p.x < 600 && p.z < 330); if ((far < 75 || pier || onBeach(p.x, p.z) || onHill(p.x, p.z, p.y)) && !wet && (!out || pier)) { (this.last ||= new THREE.Vector3()).copy(p); return false; } if (this.last) { p.x = this.last.x; p.z = this.last.z; } return !wet;
  }
  openPortal() { this.portal.open(); }
  bestTarget(p) { return p.host ? null : aim(this, p); }
  update(dt) {
    this.time += dt; const p = this.game.player, cam = this.game.camera; shared.uTime.value = this.time; shared.uCat.value.copy(p.pos); for (const k of this.timers) if ((k.t -= dt) <= 0) { k.done = true; k.f(); } if (this.timers.some((k) => k.done)) this.timers = this.timers.filter((k) => !k.done);
    const f = this.sun.target.position, px = 90 / this.sun.shadow.mapSize.x; cam.getWorldDirection(this.fd ||= new THREE.Vector3()); f.set(p.pos.x + this.fd.x * 20, p.pos.y, p.pos.z + this.fd.z * 20); if (this.game.state === 'title') f.set(30, 4, 10); this.sm ||= new THREE.Matrix4().lookAt(this.sunDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); this.si ||= this.sm.clone().invert(); f.applyMatrix4(this.si); f.x = Math.round(f.x / px) * px; f.y = Math.round(f.y / px) * px; f.applyMatrix4(this.sm); this.sun.position.copy(f).addScaledVector(this.sunDir, 130); shadowAt.set(f.x, f.z, 45);
    each(this.toys, dt); this.fog.blow(dt); if (!this.fog.past) { this.folk.update(dt); this.dogs.walk(dt); } this.#eye(dt, cam); return this.portal.update(dt, p);
  }
  /** The eye gets used to shade and sun: wider in a porch, narrower on the open square */
  #eye(dt, cam) { const d = this.fd, h = Math.max(0.3, cam.position.y - this.heightAt(cam.position.x, cam.position.z)); let s = 0; for (const [k, w] of [[2, 0.3], [7, 0.4], [16, 0.3]]) s += Math.log(brightAt(cam.position.x + d.x * k, cam.position.z + d.z * k, Math.min(h, 2.5)) + 0.15) * w; let e = 0.56 * clamp((3.4 / Math.exp(s)) ** 0.34, 0.86, 1.7); this.open ??= e; e += (0.92 - e) * PAST.k.value; this.open += (e - this.open) * Math.min(1, dt * 1.6); this.game.renderer.toneMappingExposure = this.open; }
  ambience(p) { return { sea: smooth(3.2, 1.2, this.heightAt(p.pos.x, p.pos.z)) * 0.8 + 0.1, stream: 0, height: clamp((p.pos.y - 7) / 14), indoor: 0, clock: 0, fire: 0 }; }
  titleCamera(cam, t) { const a = -0.8 + Math.sin(t * 0.05) * 0.25; cam.position.set(60 + Math.cos(a) * 26, 13 + Math.sin(t * 0.08), 30 + Math.sin(a) * -12); cam.lookAt(18, 8, -4); }
}
