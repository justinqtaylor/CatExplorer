import * as THREE from 'three';
import { Physics } from '../../core/physics.js';
import { clamp, damp, each, lerp, smooth } from '../../core/util.js';
import { aim } from '../../core/aim.js';
import { makeNoiseTexture } from '../../world/synth.js';
import { shared } from '../../world/materials.js';
import { Portal } from '../../world/portal.js';
import { Friend } from '../friend.js';
import { market } from './look.js';
import { LIGHT, lightEverything, brightAt, bodies } from './light.js';
import { fetchWide, fetchWorld } from './world.js';
import { LOOK, dress, material } from './matter.js';
import { makeBulbs, makeNight, Mirror, Prints, Snowfall } from './air.js';
import { fetchFolk, makeFolk, portraits } from './folk.js';
import { fetchCrowd } from './crowd.js';
import { Visitors } from './visitors.js';
import { Chestnuts, Errand, Fireside, Glass, Wheel } from './stalls.js';
import { Cheese, Ginger, Toys, Wool } from './stalls2.js';
import { Grill, Heat, Sled, Wine, sellersFaces } from './tries.js';
import { Box, Clay, Eyes, Watch } from './tries2.js';
import { smokeStall } from './scale.js';
import { UnderTable } from './kevin.js';
import { MarketMusic } from './music.js';
import { Board } from './quests/board.js';
import { Giver } from './quests/giver.js';
import { Quests } from './quests/quests.js';
import { wallsOf } from '../../core/walls.js';
import { places } from './wide/kids.js';
import { South } from './wide/south.js';
import { TOWN, EDGE, WIDE, SPAWN, HEART, ARCH } from './place.js';
import { COUNTERS, Counters } from './under/finds.js';
import { Tomb } from './under/tomb.js';
import { TOMB } from './under/secrets.js';
import { CHILIS, SANTIVO } from './songs.js';
import { MARKET_NAPS, marketNaps } from './beds.js';
import { napActivity } from '../naps.js';
import { hidden } from './hidden.js';
import { bring } from '../corn/has.js';

const V = new THREE.Vector3(), W = new THREE.Vector3(), quarter = Math.PI / 2, COOL = { pup: new THREE.Color().setRGB(0.6, 0.78, 1.15), kevin: new THREE.Color().setRGB(0.86, 0.96, 1.14) };

/** How a camera set for lamplight turns brightness into a picture: lamps go to white without a hard edge, and the dark keeps its color. */
function film(renderer) {
  const C = THREE.ShaderChunk; C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/, 'vec3 CustomToneMapping( vec3 color ) { vec3 x = clamp(AgXToneMapping(color*vec3(.93, 1., 1.24)), 0., 1.); x = pow(x, vec3(1.36))*1.15; float l = dot(x, vec3(.2126,.7152,.0722)); return clamp(mix(vec3(l), x, 1.12), 0., 1.); }'); renderer.toneMapping = THREE.CustomToneMapping;
}

/** Level 4: a Christmas market at night on the great square of an old town in Transylvania. Small, and full of stalls. See LEVEL4.md. */
export class MarketLevel {
  constructor(game) {
    this.game = game; this.name = 'The Christmas Market'; this.tagline = `${TOWN.square}, ${TOWN.town}, on a night in December`; this.scene = new THREE.Scene(); this.time = 0; this.shared = shared; this.goal = 140; this.before = 100; this.found = {}; this.beacon = null; this.spawn = SPAWN; this.score = MarketMusic; this.dust = [0.8, 0.84, 0.92]; this.dim = 0.3; this.timers = []; this.hush = 0; this.toys = []; this.walled = { x0: 30, z0: -62, w: 60, d: 88 }; this.edge = EDGE; this.photo = market.photo = !!game.photo; this.mirrorOn = true; this.mirrorSize = 0.5; this.sight = 1; lightEverything();
    this.text = { lead: `You are a cat at a Christmas market in ${TOWN.country}. It is dark and snowing, and everybody at the stalls is short of something.`, portal: 'Look under the tower', time: 'Time at the market', stay: 'Stay at the market', far: 'You cannot go any farther this way. The market is behind you' };
    const level = this; this.activities = [
      { id: 'favors', name: 'From stall to stall', hint: 'Everybody here is short of something', cap: 40 }, { id: 'chestnuts', name: 'Hot chestnuts', hint: 'They jump out of the pan at the fire', cap: 15 }, { id: 'wool', name: 'Yarn on the run', hint: 'A thread lies on the stones, and it leads somewhere', cap: 15 }, { id: 'parcels', name: 'A paw on the string', hint: 'Where the gingerbread hearts hang', cap: 15 }, { id: 'cheese', name: 'The rind behind the dog', hint: 'Somebody is snoring beside the cheese', cap: 15 }, { id: 'top', name: 'The spinning top', hint: 'On the round board among the wooden toys', cap: 15 }, { id: 'plate', name: 'Prints in the clay', hint: 'At the potter\'s wheel', cap: 15 }, { id: 'glass', name: 'The glass balls', hint: 'Up on the counter, on the way to the tower', cap: 20 }, { id: 'stories', get name() { return level.fire?.known ? 'Nea Costel' : 'The man by the fire'; }, hint: 'He tells one thing each time you sit with him', cap: 15 }, { id: 'friend', name: 'A nap together', hint: 'On the lambskin beside the old woman with the knitting', cap: 10 }, { id: 'tries', name: 'Worth a try', hint: 'Eight things around the stalls. The first time goes well, and the second time even better', cap: 28 }, { id: 'cans', name: 'The tin cans', hint: 'South of the entrance somebody is calling: three balls!', cap: 15 }, { id: 'snow', name: 'Out of the air', hint: 'Two children throw snowballs on the open square in the south', cap: 15 }, { id: 'corners', name: 'Behind the closed huts', hint: 'Where nobody sells tonight. Walk all the way round, and look up as well', cap: 27 }, COUNTERS, TOMB, ...(game.pockets.has('kevin') ? [] : [{ id: 'kevin', name: 'Under the table', hint: 'Near the candles, where somebody is whimpering', cap: 15 }]), napActivity(MARKET_NAPS)];     for (const a of this.activities) a.got = 0;
  }
  get cat() { return this.game.player; }
  /** Its secrets, for the spell with the ball of yarn (entities/thread.js) */
  hidden() { return hidden(this); }
  later(secs, f) { this.timers.push({ t: secs, f }); }

  async build(step) {
    const { game, scene } = this, r = game.renderer; film(r); await step(0.06); shared.uNoise.value = makeNoiseTexture(r); shared.uSun.value.set(0.3, 0.8, 0.5).normalize(); this.sunDir = shared.uSun.value;
    const w = (this.world = await fetchWorld(r, this.photo ? 1024 : 512)); await step(0.55); dress(w); this.mesh = {};
    this.bits = []; this.#show(w.parts); const wide = fetchWide(r).catch((e) => console.warn('market: the wide part did not come', e)); // it comes while the people are fetched
    this.night = makeNight(); this.bulbs = makeBulbs(w.bulbs); this.snow = new Snowfall(this.photo ? 5200 : 3000, w.col.filter((c) => c.roof)); this.prints = new Prints(w); scene.add(this.night, this.bulbs, this.snow.mesh, this.prints.mesh);
    this.key = new THREE.DirectionalLight(0xffffff, 1); this.key.position.set(0, 10, 0); scene.add(this.key, this.key.target);
    this.heightAt = (x, z) => { const h = w.snowAt(x, z); return h > 0.02 ? Math.max(h * 0.72, h - 0.09) : h * 0.4; }; this.height = this.heightAt; this.surfaceAt = w.snowAt; this.physics = new Physics(this.heightAt); this.#walls(w.col);
    this.terrain = { group: new THREE.Group(), normalAt: (x, z, out = new THREE.Vector3()) => { const e = 0.15, h = this.heightAt; return out.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(); }, coverAt: (x, z, k) => (k === 2 ? (w.snowAt(x, z) < 0.02 ? 1 : 0) : 0), heightAt: this.heightAt };
    await step(0.6); await Promise.all([fetchFolk(r, !this.photo), fetchCrowd(r, this.photo ? 1024 : 512)]); const got = await Promise.race([wide, new Promise((f) => setTimeout(f, 900))]); if (got) this.#widen(got); else wide.then((q) => q && (this.late = this.#lately(q))); await step(0.7); this.#cube(); this.mirror = this.photo ? new Mirror() : null; if (this.mirror) { this.#unseen(); for (const o of this.flat) o.onBeforeRender = (rr, s, c) => this.#reflect(rr, s, c); }
    this.portal = new Portal(game, scene, { pos: new THREE.Vector3(ARCH.x, 0, ARCH.z), yaw: ARCH.yaw, w: ARCH.w, h: ARCH.h }); this.portal.light.visible = false; this.folk = makeFolk(this); this.faces = portraits(this); this.friend = this.#bed(); this.under = new UnderTable(this); this.board = new Board(this); this.visitors = new Visitors(this); this.fire = new Fireside(this); this.wheel = new Wheel(this); this.glass = new Glass(this); this.nuts = new Chestnuts(this); this.wool = new Wool(this); this.ginger = new Ginger(this); this.cheese = new Cheese(this); this.toys_ = new Toys(this); this.errand = new Errand(this); this.tries = [new Grill(this), new Wine(this), new Sled(this), new Heat(this), new Box(this), new Clay(this), new Watch(this), new Eyes(this)]; this.givers = [new Giver(this, 'candles', 'kevin')]; sellersFaces(this, ['grill', 'wine', 'honey', ...this.givers.map((g) => g.who)]); this.quests = new Quests(this); new Counters(this); new Tomb(this); this.toys = [...this.counters.list, this.errand, this.nuts, this.fire, this.wheel, this.glass, this.wool, this.ginger, this.cheese, this.toys_, ...this.tries, this.friend, this.under, this.board, ...this.givers, ...this.tomb.list]; this.toys.push((this.naps = marketNaps(this))); this.every = this.toys; const D = w.mark.drum; LIGHT.uGlow.value.set(D.x + Math.sin(D.yaw) * 0.42, 0.34, D.z + Math.cos(D.yaw) * 0.42, 0); LIGHT.uTree.value.set(this.errand.tree.x, 1.5, this.errand.tree.z, 0); if (this.wide) for (const f of new South(this).steps) f(); await bring(this, () => import('./corn.js')); await step(0.9);
  }
  #show(parts) {
    const w = this.world, plain = (this.plain ||= new THREE.MeshStandardMaterial()); for (const [k, p] of Object.entries(parts)) {
      const m = material(p, w, { deep: this.photo && !!p.tracks }), n = k.replace(/\d$/, ''); this.mesh[k] = p.pieces.map((q) => { const o = new THREE.Mesh(q.g, m); o.position.fromArray(q.lo); o.scale.fromArray(q.size); o.matrixAutoUpdate = false; o.updateMatrix(); o.name = k; o.renderOrder = n === 'near' || n === 'goods' ? -3 : p.flat ? 1 : -1; this.scene.add(o); if (q.cls < 2) this.bits.push({ o, q }); if (p.flat) (this.flat ||= []).push(o); return o; });
      // What the camera must not get into: the same shapes, never drawn
      if (n === 'house' || n === 'near' || n === 'far') for (const o of this.mesh[k]) { const b = new THREE.Mesh(o.geometry, plain); b.position.copy(o.position); b.scale.copy(o.scale); b.layers.set(30); this.scene.add(b); }
    }
  }
  /** The wide part of the market: its shapes, what stops a cat there, its lamps, and more room to walk */
  #widen(q) { const w = this.world, b = makeBulbs(q.bulbs); this.wide = true; b.material.dispose(); b.material = this.bulbs.material; this.scene.add(b); this.#show(q.parts); this.#walls(q.col); w.col.push(...q.col); Object.assign(w.mark, q.mark, places(q.mark.walls)); smokeStall(this); this.snow.roofs = w.col.filter((c) => c.roof); this.edge = WIDE; LOOK.uIce.value.fromArray(w.mark.ice); LOOK.uIceW.value = w.mark.ice[4]; }
  /** The same on a slow line, when she is already walking about: one step after the other, a few frames apart, so that the picture never stops for long */
  #lately(q) {
    return [() => { const n = this.scene.children.length; this.#widen(q); const New = this.scene.children.slice(n).filter((o) => o.isMesh && o.visible && !this.bits.some((b) => b.o === o)); for (const o of New) o.visible = false; this.late.splice(0, 0, ...Array.from({ length: Math.ceil(New.length / 3) }, (_, i) => () => { for (const o of New.slice(i * 3, i * 3 + 3)) o.visible = true; })); if (this.mirror) this.#unseen(); },
      () => this.visitors.widen(), () => { this.late.splice(0, 0, ...new South(this).steps); }, () => { if (this.game.rig) this.game.rig.walls = wallsOf(this); }];
  }
  /** What does not show in the wet stones */
  #unseen() { this.mirror.hide = [...this.flat, this.snow.mesh, this.prints.mesh, ...this.bits.map((b) => b.o), ...(this.mesh.farf ?? [])]; }
  #walls(list) {
    const ph = this.physics, S = 0.1; /* the snow that lies on every roof: a cat walks on it, not in it */ for (const c of list) {
      if (!c.roof) { if (c.tag === 'trunk') ph.addCylinder({ x: c.x, z: c.z, r: c.hx * 0.8, top: c.top, bottom: c.bottom, tag: 'trunk' }); else ph.addBox({ ...c, tag: c.tag }).foot = 'hard'; continue; }
      const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); if (c.roof === 1) for (const s of [-1, 1]) ph.addBox({ x: c.x + (s * cs * c.hx) / 2, z: c.z - (s * sn * c.hx) / 2, hx: c.hz, hz: c.hx / 2, yaw: c.yaw + s * quarter, top: [c.y1 + S, c.y0 + S], bottom: [c.y1 - 0.14, c.y0 - 0.14] });
      else if (c.roof === 2) ph.addBox({ x: c.x, z: c.z, hx: c.hx, hz: c.hz, yaw: c.yaw, top: [c.y0 + S, c.y1 + S], bottom: [c.y0 - 0.1, c.y1 - 0.1] }); else ph.addBox({ x: c.x, z: c.z, hx: c.hz, hz: c.hx, yaw: c.yaw + quarter, top: [c.y0 + S, c.y1 + S], bottom: [c.y0 - 0.1, c.y1 - 0.1] });
    }
  }
  /** A picture of the square from the middle of the corner, for everything that shines */
  #cube() {
    const r = this.game.renderer, t = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(0.1, 400, t); c.position.set(HEART.x, HEART.y, HEART.z); this.scene.add(c); this.snow.mesh.visible = false; this.bulbs.material.uniforms.uH.value = 256; this.bulbs.material.uniforms.uK.value = 16; const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; c.update(r, this.scene); r.toneMapping = tm; this.scene.remove(c); this.snow.mesh.visible = true; this.bulbs.material.uniforms.uK.value = 9;
    const pm = new THREE.PMREMGenerator(r); this.env = pm.fromCubemap(t.texture).texture; pm.dispose(); this.scene.environment = this.env; LOOK.uCube.value = t.texture; LOOK.uCubeK.value = 1; this.cube = t;
  }
  #reflect(r, scene, cam) {
    if (!this.mirrorOn || cam !== this.game.camera || this.seenFrame === this.frame) { return; } this.seenFrame = this.frame; const s = r.getDrawingBufferSize(this.px ||= new THREE.Vector2()), k = this.mirrorSize; if (this.mirror.w !== s.x * k) { this.mirror.w = s.x * k; this.mirror.size(s.x * k, s.y * k); LOOK.uMirror.value = this.mirror.target.texture; }
    LOOK.uPx.value.copy(s); const u = this.bulbs.material.uniforms.uH, h = u.value; u.value = s.y * k; this.mirror.draw(r, scene, cam); u.value = h; LOOK.uMirrorK.value = 1;
  }
  /** The cat who was not chosen sleeps beside Baba Reghina, out of everybody's way */
  #bed() { const x = 50.55, z = -32.25, f = new Friend(this, new THREE.Vector3(x, this.world.snowAt(x, z) + 0.01, z), this.world.mark.huts.wool[2]); f.shade = (b) => { if (this.cat.pos.distanceTo(f.at) < 6) for (let i = 0; i < 4; i++) b.add(x + Math.cos(i * quarter + 0.4) * 0.36, f.at.y + 0.1, z + Math.sin(i * quarter + 0.4) * 0.36, 0.17); }; return f; }
  arrive(p, other, model) { this.friend.arrive(other, model); this.paws = null; }
  /** Lamplight turns the red coat of the fox pup into neon, so it gets a cooler one here, and so does the dog */
  #tone() { for (const k in COOL) this.game[k]?.group?.traverse((o) => { for (const m of [o.material].flat()) if (m?.color && !m.userData.toned) { m.userData.toned = true; m.color.multiply(COOL[k]); } }); }
  setQuality(q) { if (this.snow) this.snow.mesh.geometry.instanceCount = Math.round(this.snow.n * { high: 1, medium: 0.7, low: 0.4 }[q]); this.visitors?.set(q); this.sight = { high: 1, medium: 0.8, low: 0.6 }[q]; }
  indoors() { return this.tomb.below ? 1 : 0; }
  /** Which songs belong here, see core/soundtrack.js. Under the ground the old tunes are heard */
  songs = { base: 'market', places: { market: [SANTIVO, CHILIS] }, at: () => (this.tomb?.below ? null : 'market') };
  footing(p) { return this.tomb.below ? 'hard' : this.world.snowAt(p.x, p.z) > 0.02 ? 'snow' : 'hard'; }
  /** Keeps her inside the finished part */
  /** The slide of the children is ice, and a cat has next to no hold on it either */
  grip(p) { if (!this.wide) return 1; const [ax, az, bx, bz, w] = this.world.mark.ice, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), s = ((p.x - ax) * dx + (p.z - az) * dz) / l; return s > 0.1 && s < l - 0.1 && Math.abs((p.x - ax) * dz - (p.z - az) * dx) / l < w * 0.46 ? 0.1 : 1; }
  hold(p) { if (this.tomb.inside(p.x, p.y, p.z)) return false; let inn = false, best = 1e9, bx = 0, bz = 0, wall = 0; const E = this.edge; for (let i = 0, j = E.length - 1; i < E.length; j = i++) { const [ax, az] = E[j], [x, z] = E[i]; if (z > p.z !== az > p.z && p.x < ((ax - x) * (p.z - z)) / (az - z) + x) inn = !inn; const dx = x - ax, dz = z - az, t = clamp(((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz)), qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(p.x - qx, p.z - qz); if (d < best) { best = d; bx = qx; bz = qz; wall = E[j][2]; } } if (inn) return false; p.x = bx; p.z = bz; return best > 0.02 && !wall; }
  openPortal() { this.portal.open(); }
  bestTarget(p) { return p.host ? (p.host.clicks ? { pos: p.gaze || p.pos, label: p.host.clicks, act() {} } : null) : aim(this, p); }

  update(dt) {
    if (this.late?.length && this.game.state === 'play' && this.frame % 4 === 0) this.late.shift()();
    this.time += dt; this.hush -= dt; this.frame = (this.frame || 0) + 1; const p = this.cat, cam = this.game.camera, r = this.game.renderer; shared.uTime.value = LOOK.uTime.value = this.time; shared.uCat.value.copy(p.pos); LOOK.uSee.value.copy(p.pos).y += 0.26; this.night.material.uniforms.uTime.value = this.time; const B = this.bulbs.material.uniforms; B.uTime.value = this.time; B.uH.value = this.snow.mat.uniforms.uH.value = r.domElement.height;
    for (const k of this.timers) if ((k.t -= dt) <= 0) { k.done = true; k.f(); } if (this.timers.some((k) => k.done)) this.timers = this.timers.filter((k) => !k.done);
    for (const { o, q } of this.bits) o.visible = q.mid.distanceTo(cam.position) - q.r < (q.cls ? 24 : 12) * this.sight; this.snow.update(dt, cam); each(this.every, dt); for (const n in this.folk) { const f = this.folk[n], d = f.group.position.distanceTo(cam.position); f.detail(d, cam.position); f.update(dt, { ...this.talks[n].acts, cat: p.pos.distanceTo(f.group.position) < 3 ? V.copy(p.pos).setY(p.pos.y + 0.25) : null }); } this.visitors.update(dt, cam); this.#fires(dt, p); this.#tone(); if (!this.tomb.below) this.prints.walk(p); this.#shadows(p); this.#eye(dt, p, cam); return this.portal.update(dt, p);
  }
  get talks() { return { costel: this.fire, toma: this.wheel, ilinca: this.glass, reghina: this.wool, smaranda: this.ginger, ion: this.cheese, matei: this.toys_ }; }
  /** The embers in the drum, breath in the cold, and the lamps of the tree once they are on */
  #fires(dt, p) {
    const t = this.time, G = LIGHT.uGlow.value; const D0 = this.world.mark.drum, eye = this.game.camera.position, K0 = this.lantern, K1 = this.south?.chest?.lantern, K = K1 && (!K0 || K1.distanceToSquared(eye) < K0.distanceToSquared(eye)) ? K1 : K0, near = K ? smooth(21, 15, K.distanceTo(eye)) * (K === K1 ? 0.45 : 1) : 0; const flick = 0.8 + 0.2 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + 0.15 * Math.sin(t * 2.3); /* the lamp that flickers is the drum, or the lantern of the stable or of the old chest when she is over there */ LIGHT.uGlowC.value.setRGB(1, near > 0 ? 0.60 : 0.36, near > 0 ? 0.27 : 0.08); if (near > 0) { G.set(K.x, K.y, K.z, 0.62 * near * (0.9 + flick * 0.1)); } else G.set(D0.x + Math.sin(D0.yaw) * 0.42, 0.34, D0.z + Math.cos(D0.yaw) * 0.42, 0.035 * flick); LIGHT.uTree.value.w = 1.5 * this.tree; this.bulbs.material.uniforms.uGroup.value.z = this.tree; if (this.game.state === 'choose') return;
    for (const n in this.folk) { const f = this.folk[n], d = f.group.position.distanceTo(p.pos); if (d > 9) continue; const talk = this.talks[n].acts.talk; f.air = (f.air ?? Math.random() * 3) - dt * (talk ? 2.2 : 1); if (f.air < 0) f.air = 3.1; if (f.air > 2.2 && Math.random() < dt * 24) { f.lips(V, W); this.game.particles.emit({ x: V.x, y: V.y, z: V.z, vx: W.x * (0.25 + Math.random() * 0.2), vy: Math.max(-0.03, W.y * 0.2) + 0.06 + Math.random() * 0.06, vz: W.z * (0.25 + Math.random() * 0.2), drag: 1.2, life: 0.8 + Math.random() * 0.7, size: 0.035, grow: 0.19, r: 0.32, gr: 0.275, b: 0.225, a: 0.026 }); } }
    const D = this.world.mark.drum; if (p.pos.distanceTo(this.fire.drum) < 16 && Math.random() < dt * 20) this.game.particles.emit({ x: D.x + (Math.random() - 0.5) * 0.4, y: D.y + 0.06, z: D.z + (Math.random() - 0.5) * 0.4, vx: 0.06, vy: 0.42 + Math.random() * 0.2, vz: (Math.random() - 0.5) * 0.06, drag: 0.35, life: 1.9 + Math.random(), size: 0.07, grow: 0.26, r: 0.36, gr: 0.32, b: 0.28, a: 0.032 });
    // Steam over the kettles, smoke over the grill
    for (const [x, y, z, kind] of this.world.mark.steam) { const d = Math.hypot(x - p.pos.x, z - p.pos.z); if (d > 17 || Math.random() > dt * (kind > 1 ? 16 : 11)) continue; const s = kind > 1 ? 1.5 : 1; this.game.particles.emit({ x: x + (Math.random() - 0.5) * 0.14 * s, y, z: z + (Math.random() - 0.5) * 0.14 * s, vx: 0.05, vy: 0.3 + Math.random() * 0.16, vz: (Math.random() - 0.5) * 0.08, drag: 0.45, life: 1.7 + Math.random() * 0.9, size: 0.05 * s, grow: 0.21 * s, r: 0.36, gr: 0.32, b: 0.27, a: 0.034 }); }
  }
  /** Clay on clay: short and warm */
  clink(pos, k = 1) { const A = this.game.audio, f = 1180; if (!A.ctx) return; for (const [m, g, t] of [[1, 0.07, 0.5], [2.32, 0.03, 0.22], [3.9, 0.014, 0.1]]) for (const d of k > 0.6 ? [0, 0.21, 0.46] : [0]) A.tone({ f: f * m * (1 + Math.random() * 0.01), t, g: g * k, wet: 1, a: 0.002, delay: d }); }
  /** The cat and her buddies, as a few round shapes that stand in the way of the light */
  #shadows(p) {
    const m = p.model, b = m.bones; bodies.start(); if (b && m.group.visible) { m.group.updateMatrixWorld(true); bodies.bone(b.chest, 0.112, V.set(0, 0, 0.05)); bodies.bone(b.body, 0.108); bodies.bone(b.hips, 0.108, V.set(0, 0, -0.03)); bodies.bone(b.head, 0.082, V.set(0, 0.03, 0.04)); for (const n of ['fFootL', 'fFootR', 'hFootL', 'hFootR']) bodies.bone(b[n], 0.034, V.set(0, -0.02, 0.01)); } for (const t of this.toys) t.shade?.(bodies); for (const k of this.game.buddies.all) this.game[k]?.shade?.(bodies); bodies.end();
  }
  /** The eye gets used to the dark, but not all the way */
  #eye(dt, p, cam) {
    cam.getWorldDirection(W); let s = 0, n = 0; for (const [d, k] of [[2, 0.4], [6, 0.35], [14, 0.25]]) { V.copy(cam.position).addScaledVector(W, d); V.y = clamp(V.y, 0.5, 6); s += Math.log(brightAt(V) + 0.02) * k; n += k; } const m = Math.exp(s / n), want = this.tomb.eye ?? 2.0 * (0.12 / m) ** 0.25; this.seen = damp(this.seen ?? want, want, 1.2, dt); this.game.renderer.toneMappingExposure = clamp(this.seen, 1.2, 3.6);
  }
  ambience(p) { return this.tomb.hear({ sea: 0, stream: 0, height: 0.1, wind: 0.12, birds: 0, indoor: 0, clock: 0, fire: smooth(7, 1.2, p.pos.distanceTo(this.fire.drum)) }); }
  titleCamera(cam, t) { const a = Math.sin(t * 0.05) * 0.12; cam.position.set(56.7 + a * 7, 2.1 + Math.sin(t * 0.08) * 0.25, -12.4 + Math.sin(t * 0.06) * 0.8); cam.lookAt(58 - a * 5, 3.3, -30); }
}
