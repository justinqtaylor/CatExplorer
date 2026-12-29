import * as THREE from 'three';
import { clamp, damp, smooth } from '../../../core/util.js';
import { photo } from '../../../photo/state.js';
import { Floater, makeBubble, WIDE } from '../../../entities/bubble.js';
import { down, GLSL, makeBlue, makeMotes, makeSurface, setFine, Shafts, SUN, U, Waves } from './water.js';
import { buildReef, fetchReef } from './reef.js';
import { Crowd } from './stock.js';
import { DIVE_ACTIVITIES } from './list.js';
import { rest, shadowSide, soon } from './pace.js';
import { SUBMARINE } from './songs.js';

// Under water. It is a world of its own with its own measures: as long as she is down there, the island is neither drawn nor moved, and it is all put back when she comes up again.
// So that nothing on the island has to know about it, this file takes the place of a few functions of the level and of the camera while she dives, see #take and #give.

const V3 = THREE.Vector3, v = new V3(), col = new THREE.Color(), ALONE = 31; // the layer on which one thing is drawn by itself
let files = null; export const fetchDive = () => (files ||= fetchReef().catch((e) => { files = null; throw e; }));

export class Dive {
  constructor(level) { this.level = level; this.game = level.game; this.on = false; this.time = 0; const S = level.songs, at = S.at; S.places.under = [SUBMARINE]; S.at = (p) => (this.on ? 'under' : at(p)); }
  /** Builds the place, once, in small pieces: see pace.js. */
  async build() { if (!this.scene) await (this.making ||= this.#make().catch((e) => { this.making = null; throw e; })); }
  async #make() {
    const F = await fetchDive(), G = this.game, Q = photo.on ? 2 : { high: 2, medium: 1, low: 0 }[G.settings.quality] ?? 1, scene = new THREE.Scene(); this.Q = Q; setFine(Q > 1);
    await rest(); const W = (this.waves = new Waves(G.renderer, Q)); G.renderer.setRenderTarget(W.slope); const w = [W.one, W.two].map((s) => G.renderer.compileAsync(s, W.cam)); G.renderer.setRenderTarget(null); await Promise.all(w); await rest(); W.draw();
    for (const t of [F.sheet, F.plants, ...Object.values(F.ground), ...Object.values(F.things).flatMap((k) => [k.map, k.relief])]) { await rest(); G.renderer.initTexture(t); }
    this.sun = new THREE.DirectionalLight(0xffffff, 3.1); const sh = this.sun.shadow; this.sun.castShadow = Q > 0; sh.mapSize.setScalar(Q > 1 ? 2048 : 1024); Object.assign(sh.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 70 }); sh.bias = -0.0006; sh.normalBias = 0.05; sh.radius = 3.5; scene.add(this.sun, this.sun.target, (this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1)));
    scene.add(makeBlue(), makeSurface(this.waves), (this.motes = makeMotes(Q))); scene.add(new Shafts(Q).mesh); await rest(); this.reef = await buildReef(scene, F, Q, rest);
    this.bubble = makeBubble({ head: GLSL, env: 'vec3 around(vec3 d){ return uwWater(d, -vP.y)*2.1 + vec3(.55,.80,.85)*smoothstep(.55, 1., d.y)*uwDown(-vP.y*.5); }', uniforms: U, sun: SUN.toArray() }); scene.add(this.bubble.mesh);
    this.float = new Floater(G, this.bubble, this.far, { hold: this.reef.hold, bump: (k) => { this.float.jolt = Math.min(2, k * 0.6); G.audio.tone({ f: 170, f1: 90, t: 0.16, g: 0.05 * Math.min(1, k / 4) }); } }); this.scene = scene; this.#lists();
    for (const c of this.reef.crowds) for (const s of c.sets) { s.visible = true; s.count = 1; } await this.warm(scene);
  }
  /** Whatever the first picture would have to wait for, a small piece at a time: the programs of all materials and of their shadows, and then each thing is drawn once, by itself and very small, so that all of it lies on the graphics card before she goes down. */
  async warm(o) {
    const G = this.game, R = G.renderer, S = this.scene, to = G.composer.renderTarget1, all = [], own = [], wait = [], done = new Set(); o.traverse((k) => { if (k.isMesh || k.isPoints) all.push(k); }); if (o === S) { G.player.model.group.traverse((k) => { if (k.isMesh) own.push(k); }); own.push(G.particles.points); }
    for (const k of [...all, ...own]) {
      const l = [k.material].flat(), how = `${!!k.isInstancedMesh}${!!k.instanceColor}${!!k.isSkinnedMesh}`, a = how + l.map((m) => m.uuid); if (!done.has(a)) { done.add(a); await rest(); wait.push(soon(G, k, S)); }
      if (k.castShadow && this.sun.castShadow) for (const m of l) { const b = `${how}${k.customDepthMaterial?.uuid} ${shadowSide(m)} ${m.alphaTest > 0} ${!!m.map}`; if (!done.has(b)) { done.add(b); await rest(); wait.push(soon(G, k, S, m)); } }
    }
    await Promise.race([Promise.all(wait), new Promise((f) => setTimeout(f, 15000))]);
    const t = new THREE.WebGLRenderTarget(16, 16, { type: to.texture.type, samples: to.samples }), cam = new THREE.PerspectiveCamera(60, 1, 0.1, 400), sh = R.shadowMap; cam.layers.set(ALONE); this.sun.layers.enable(ALONE); this.hemi.layers.enable(ALONE);
    const draw = (k) => { const up = [], cull = k.frustumCulled, n = k.count, auto = sh.autoUpdate, need = sh.needsUpdate; for (let a = k; a && a !== S; a = a.parent) { up.push(a.visible); a.visible = true; } k.frustumCulled = false; if (k.isInstancedMesh) k.count = Math.max(1, n); k.layers.enable(ALONE); sh.autoUpdate = true; R.setRenderTarget(t); R.render(S, cam); R.setRenderTarget(null); sh.autoUpdate = auto; sh.needsUpdate = need; k.layers.disable(ALONE); k.frustumCulled = cull; if (k.isInstancedMesh) k.count = n; for (let a = k, i = 0; a && a !== S; a = a.parent) a.visible = up[i++]; };
    for (const k of all) { await rest(); draw(k); } for (const k of own) { await rest(); let g = k; while (g.parent && !g.parent.isScene) g = g.parent; const home = g.parent; S.add(g); draw(k); home?.add(g); } if (o === S) { const B = this.reef.beasts; for (const b of [B.turtle, B.ray, B.barracuda, B.shark, B.whales.mother]) for (const g of b.lods.slice(1)) { await rest(); const was = b.mesh.geometry; b.mesh.geometry = g; draw(b.mesh); b.mesh.geometry = was; } }
    t.dispose();
  }

  /** How far it is to the nearest solid thing: the reef, and what is only there when she has come with the boat (site.js). */
  far = (x, y, z) => { const d = this.reef.far(x, y, z); return this.site ? Math.min(d, this.site.far(x, y, z)) : d; };

  // ---- in and out
  /** From now on it is in the lists, too. */
  #known() { const G = this.game, L = this.level; if (L.activities.some((a) => a.id === 'dplane')) return; for (const a of DIVE_ACTIVITIES) { const got = Math.min(a.cap, G.progress.got[a.id] || 0); L.activities.push({ ...a, got, closed: got >= a.cap }); } if (L.log) L.log.all = null; G.note('dived'); }
  /** `site`: where the dive boat has brought her. Then she begins there, and the way up leads to the boat. */
  enter(site = null) {
    const p = this.game.player, S = site?.start || this.reef.start; if (this.site && this.site !== site) this.site.show(false); this.site = site; site?.show(true); this.words = site ? ['Back to the boat', 'Up, and back to the boat'] : ['Out of the water', 'Up, and out of the water']; this.toys = site ? [...this.all, site.toy] : this.all; this.#known(); this.#take(); if (site) this.level.beacon = site.mark; p.attach(this); this.float.put(v.set(S.x, S.y, S.z), S.yaw, 0.12); this.float.v.copy(S.go || v.set(0, -1.1, -1.2)); this.float.jolt = 2.5; this.up = 0; this.sit = this.wait = null; this.exit = ['Space', this.words[1]]; this.#burst(this.float.c, 46); this.update(0.016); this.game.rig.update(0.016, this.game.input, p, null, this.game.settings);
  }
  /** Back to the surface. `then` is called when the island is there again. */
  leave(then) { if (this.going) return; this.going = true; const G = this.game; G.hud.fade(true, '#dff4fb'); G.audio.splash(); setTimeout(() => { this.#give(); this.going = false; then(); }, 520); }
  #take() {
    const G = this.game, L = this.level, R = G.rig; this.was = { scene: G.scene, toys: L.toys, physics: L.physics, heightAt: L.heightAt, beacon: L.beacon, walls: R.walls, fov: G.camera.fov, far: G.camera.far, air: G.airPass?.enabled, gi: photo.light && { c: photo.light.U.uGIc.value, open: photo.light.U.uGIopen.value.clone() }, map: document.getElementById('minimap')?.hidden, points: G.particles.points.parent };
    this.on = true; G.scene = this.scene; G.composer.passes[0].scene = this.scene; this.scene.add(G.player.model.group, G.particles.points); L.toys = this.toys; L.beacon = null; R.walls = null; L.physics = this.solid; L.heightAt = this.solid.heightAt; const m = document.getElementById('minimap'); if (m) m.hidden = true;
    L.update = (dt) => { this.update(dt); return false; }; L.bestTarget = () => this.target; L.below = () => this.waves.draw(); L.ambience = () => ({ sea: 0.22, stream: 0, height: 0, wind: 0, birds: 0, indoor: 1, clock: 0, fire: 0 }); L.see = () => {}; L.setQuality = () => {}; L.near = () => true; if (L.log) { L.log.update = () => {}; G.hud.task(this.site?.task || null); } /* no quest marks a place of the island down here */ R.update = (dt, input, p, ph, set) => { if (p.host === this) this.float.film(dt, input, set, { roof: -0.35, look: this.sit?.view }); }; G.buddies.update = () => {}; if (G.airPass) G.airPass.enabled = false; const air = L.airPass; L.airPass = (...a) => { const k = air.apply(L, a); if (k) k.enabled = false; return k; }; // the haze of the island, also when the quality is changed down here
   
  }
  #give() {
    const G = this.game, L = this.level, R = G.rig, w = this.was; if (!this.on) return; this.on = false; for (const k of ['update', 'bestTarget', 'below', 'ambience', 'see', 'setQuality', 'near', 'airPass']) delete L[k]; delete R.update; delete G.buddies.update; if (L.log) delete L.log.update; G.scene = w.scene; G.composer.passes[0].scene = w.scene; w.scene.add(G.player.model.group, G.particles.points); L.toys = w.toys; L.physics = w.physics; L.heightAt = w.heightAt; L.beacon = w.beacon; R.walls = w.walls; if (G.airPass) G.airPass.enabled = true; if (w.gi) { photo.light.U.uGIc.value = w.gi.c; photo.light.U.uGIopen.value.copy(w.gi.open); }
    const m = document.getElementById('minimap'); if (m) m.hidden = !!w.map; G.hud.timer(null); L.setQuality(G.settings.quality); const g = G.player.model.group; g.rotation.order = 'YXZ'; g.rotation.set(0, G.player.yaw, 0); g.visible = true; G.particles.list.fill(null); G.camera.fov = w.fov; G.camera.updateProjectionMatrix();
  }
  /** What the rest of the game asks when it wants to know where something solid is. */
  solid = { heightAt: () => -1e3, ground: () => ({ y: -1e3, col: null }), ceiling: () => 1e3, solid: (x, y, z, pad = 0) => y > -0.2 || this.far(x, y, z) < pad, trunk: () => false, resolve: () => false };

  // ---- while she is down there
  control(dt, p, input) {
    const F = this.float; if (this.going) { F.steer(dt, STILL); F.dress(p); return true; } if (input.hit('act')) { const t = this.target; if (t) t.act(); else { p.swat(); F.jolt = 1.2; } }
    if (this.sit) { const s = this.sit; s.t += dt; const m = input.move, go = Math.hypot(m.x, m.y) > 0.3 || input.is('jump') || input.is('stalk'); if (go && s.t > 0.8) { this.#up(); } else { F.c.lerp(s.at, 1 - Math.exp(-3 * dt)); F.v.set(0, 0, 0); F.steer(dt, STILL); if (s.quiet !== undefined) F.aim.slerp(s.Q, 1 - Math.exp(-3 * dt)); F.dress(p); return true; } }
    F.steer(dt, input); F.dress(p);
    // Up through the surface, if that is where she wants to go
    const top = F.c.y > -0.95; if (F.c.y > -0.75) { F.c.y = Math.min(F.c.y, -0.62); F.v.y = Math.min(F.v.y, 0); } this.up = top && input.is('jump') ? this.up + dt : Math.max(0, this.up - dt * 2); this.exit = ['Space', this.words[top ? 0 : 1]]; input.asked = true; if (this.up > 0.55) { this.up = 0; this.out(); } return true;
  }
  /** Lies or sits down somewhere: { at, view, pose, done, on(dt) }. Any key of hers ends it. */
  #down(s) { s.t = 0; this.sit = s; this.float.pose = s.pose; if (s.yaw !== undefined) { s.Q = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), s.yaw); s.quiet = 0; } }
  #up() { const s = this.sit; this.sit = null; this.float.pose = null; s?.end?.(); this.game.hud.timer(null); }
  released() { if (this.on && !this.going) this.#give(); }
  update(dt) {
    const { game: G, reef: R, float: F } = this, p = G.player, cam = G.camera; this.time += dt; U.uwT.value = this.time % 3600; const t = this.time; U.uwSurge.value.set(Math.sin(t * 0.62) * 0.05, Math.sin(t * 0.9 + 0.4) * 0.24 + Math.sin(t * 0.41) * 0.1); this.sway ||= new THREE.Vector2(); const s0 = U.uwSurge.value.y; this.sway.set(0, ((s0 - (this.s1 ?? s0)) / Math.max(dt, 1e-3)) * 0.8); this.s1 = s0;
    F.settle(dt, p); this.level.time += dt; if (G.pending > 0 && G.pending < 2.5) G.pending = 2.5; // a portal that opens while she is down here waits until she is back
    U.uwLamp.value.set(F.c.x, F.c.y + 0.1, F.c.z, damp(U.uwLamp.value.w, 1.05 + 0.05 * Math.sin(t * 1.3), 2, dt)); this.#light(F.c.y); this.sun.target.position.copy(F.c).addScaledVector(v.set(0, 0, 0).subVectors(F.c, cam.position).setY(0).normalize(), 6); this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 42); this.motes.userData.uH.value = innerHeight * G.renderer.getPixelRatio() * 0.95;
    Crowd.look(cam); for (const c of R.crowds) c.update(cam); for (const s of R.schools) s.update(dt, cam.position, F.c, this.sway);
    const B = R.beasts, puff = (at, n) => this.#sand(at, n); B.turtle.update(dt, F.c); B.ray.update(dt, F.c, puff); B.barracuda.update(dt, F.c); B.shark.update(dt, F.c); const calf = B.whales.update(dt, F.c, (d) => this.#song(d)); if ((this.sings = (this.sings || 0) - dt) > 0) this.game.audio.hark(0.2 + 0.8 * this.faint); for (const b of [B.turtle, B.ray, B.barracuda, B.shark, B.whales]) b.draw(dt, cam.position); R.eels.update(dt, F.c, F.speed, cam.position); this.calfAt = calf;
    for (const k of this.toys) k.update(dt); this.target = this.sit || this.going ? null : this.#aim(); this.#air(dt, F);
  }
  #aim() { let best = null, l = 1e9; for (const k of this.toys) { const t = k.target(); if (!t) continue; const d = t.pos.distanceTo(this.float.c); if (d < l) { l = d; best = t; } } return best; }
  #light(y) { const d = Math.max(0, -y), near = down(d * 0.55, col); this.sun.color.copy(near); U.uwD0.value.copy(near); this.hemi.color.setRGB(0.75, 1.15, 1.3).multiply(near); this.hemi.groundColor.setRGB(0.22, 0.42, 0.5).multiply(near); this.hemi.intensity = 1.15; if (photo.light) { photo.light.U.uGIc.value = 0; photo.light.U.uGIopen.value.set(0.62, 0.88, 0.98).multiply(v.set(near.r, near.g, near.b)); } this.game.renderer.toneMappingExposure = this.exposure ?? 1.2; }

  // ---- what there is to hear and what rises
  #burst(at, n) { const r = () => Math.random() - 0.5; this.game.particles.burst(n, at, () => ({ x: at.x + r() * 1.2, y: at.y + r() * 1.0, z: at.z + r() * 1.2, vx: r() * 0.9, vy: 0.5 + Math.random() * 1.2, vz: r() * 0.9, g: 0.5, drag: 1.2, life: 0.7 + Math.random() * 0.9, size: 0.03 + Math.random() * 0.07, r: 0.62, gr: 0.86, b: 0.92, a: 0.5 })); }
  #sand(at, n) { const r = () => Math.random() - 0.5; this.game.particles.burst(n, at, () => ({ x: at.x + r() * 1.1, y: at.y + 0.05, z: at.z + r() * 1.1, vx: r() * 0.9, vy: 0.15 + Math.random() * 0.5, vz: r() * 0.9, g: -0.12, drag: 1.6, life: 1.4 + Math.random() * 1.6, size: 0.35, grow: 0.5, r: 0.30, gr: 0.52, b: 0.54, a: 0.2 })); if (at.distanceTo(this.float.c) < 9) this.game.audio.hiss({ f0: 420, f1: 180, t: 0.5, g: 0.07, type: 'lowpass' }); }
  #air(dt, F) {
    const G = this.game, A = G.audio; if ((this.a1 = (this.a1 || 0) - dt) < 0) { this.a1 = F.fast ? 0.10 : 0.55 + Math.random() * 0.9; const r = () => Math.random() - 0.5; if (F.speed > 0.8) G.particles.emit({ x: F.c.x + r() * F.size, y: F.c.y + F.size * 0.6, z: F.c.z + r() * F.size, vx: F.v.x * 0.3, vy: 0.9, vz: F.v.z * 0.3, g: 0.3, drag: 0.8, life: 1.3 + Math.random(), size: 0.018 + Math.random() * 0.035, r: 0.6, gr: 0.85, b: 0.9, a: 0.55 }); if (F.fast && Math.random() < 0.3) A.tone({ f: 260 + Math.random() * 240, f1: 620 + Math.random() * 300, t: 0.07, g: 0.012 }); }
    // Every reef crackles: thousands of tiny shrimp
    if ((this.a2 = (this.a2 || 0) - dt) < 0) { this.a2 = 0.05 + Math.random() * 0.22; const near = smooth(14, 2, this.reef.far(F.c.x, F.c.y, F.c.z)) * 0.7 + 0.3; A.hiss({ f0: 3200 + Math.random() * 3800, t: 0.012, g: 0.012 * near * Math.random(), q: 1.4 }); }
  }
  /** A humpback, singing somewhere out there: long glides with an echo. */
  /** The music makes room first, and stays away until the last call is over */
  #song(d) { const A = this.game.audio, g = 0.07 * clamp(1 - d / 130, 0.15, 1), f = [150, 210, 330, 95][Math.floor(Math.random() * 4)], n = 1 + Math.floor(Math.random() * 3); this.sings = n * 1.5 + 1.5; this.faint = smooth(60, 140, d); for (let i = 0; i < n; i++) { const up = Math.random() < 0.6, t = 1.1 + Math.random() * 1.2; A.tone({ f: up ? f : f * 1.7, f1: up ? f * (1.6 + Math.random()) : f * 0.8, t, g, type: 'sine', delay: 0.7 + i * 1.5, wet: 1, a: 0.3 }); A.tone({ f: (up ? f : f * 1.7) * 2.01, f1: (up ? f * 1.9 : f * 0.8) * 2, t, g: g * 0.22, type: 'triangle', delay: 0.7 + i * 1.5, wet: 1, a: 0.35 }); } }

  // ---- what there is to do
  #lists() {
    const G = this.game, F = this.float, R = this.reef, pay = (id, n, text, at) => G.fulfill(id, n, text, at || F.c), toy = (id, pos, label, o) => ({ id, target: () => null, markers: () => [{ pos: typeof pos === 'function' ? pos() : pos, label }], update() {}, ...o }), seat = R.plane.at(-2.06, -0.36, 0.34), W = R.beasts.whales, T = R.beasts.turtle, E = R.eels, C = R.clean, Y = R.plane.group.rotation.y, d = this;
    this.toys = this.all = [
      toy('dplane', seat, 'The plane', { target: () => (F.c.distanceTo(seat) < 1.7 && R.plane.inside(F.c) ? { pos: seat, label: 'Take the last seat', act: () => { R.plane.taken = true; d.#down({ at: R.plane.at(-2.35, -0.12, 0.34), yaw: Y - Math.PI / 2, pose: 'sit', view: { yaw: Y + Math.PI / 2 + 1.3, pitch: 0.12, dist: 1.7 } }); } } : null), update(dt) { if (R.plane.taken && !d.sit && F.c.distanceTo(seat) > 0.85) R.plane.taken = false;  if (d.sit?.pose === 'sit' && d.sit.t > 2.4 && !d.sit.paid) { d.sit.paid = true; pay('dplane', this.once ? 3 : 11, 'She took the last seat'); this.once = true; } if (!this.in && R.plane.inside(F.c)) { this.in = true; pay('dplane', 3, 'Inside the plane'); } } }),
      toy('dturtle', () => T.p, 'A turtle', { update(dt) { const k = T.with; if (k > 1.5 && !this.rest) { G.hud.timer(1 - clamp(k / 14), Math.ceil(14 - k), 'Stay beside it'); this.shown = true; } else if (this.shown) { this.shown = false; G.hud.timer(null); } if (k > 14 && !this.rest) { this.rest = 40; T.with = 0; G.hud.timer(null); this.shown = false; pay('dturtle', this.n ? 5 : 11, 'It swam with her', T.p); this.n = 1; } this.rest = Math.max(0, (this.rest || 0) - dt); } }),
      toy('dclean', C, 'The cleaners', { t: 0, target() { return F.c.distanceTo(C) < 3.1 && !(this.rest > 0) ? { pos: C, label: 'Hold still for the cleaners', act: () => { const at = v.copy(F.c).sub(C); at.y = Math.max(at.y, 0.7); at.normalize().multiplyScalar(1.06 + WIDE + 0.16).add(C); if (R.far(at.x, at.y, at.z) < WIDE) at.copy(C).setY(C.y + 1.06 + WIDE + 0.2); this.k = 0; const yaw = Math.atan2(C.x - at.x, C.z - at.z) + 1.2; d.#down({ clean: true, at: at.clone(), yaw, pose: 'float', view: { yaw: yaw + 1.9, pitch: 0.16, dist: 2.5 }, end: () => { this.k = null; } }); } } : null; },
        update(dt) { this.t += dt; this.rest = Math.max(0, (this.rest || 0) - dt); const on = d.sit?.clean; if (on) { this.k += dt; G.hud.timer(clamp(1 - this.k / 9), Math.ceil(9 - this.k), 'Hold still'); if (this.k > 9) { d.#up(); this.rest = 14; pay('dclean', this.n ? 4 : 8, 'Every spot is clean', F.c); this.n = 1; } } R.gobies.forEach((g) => { const a = g.i * 0.9 + this.t * 0.05, w = Math.sin(this.t * 0.7 + g.i * 2.1); if (on && this.k > 0.8 + g.i * 0.25) { const q = g.i * 2.39 + this.t * 0.35 + w * 0.6, y = 0.75 - ((g.i * 0.37 + this.t * 0.04) % 1) * 1.2, r = Math.sqrt(1 - Math.min(0.98, y * y)); v.set(Math.cos(q) * r, y, Math.sin(q) * r); e1.copy(v); v.multiplyScalar(F.size + 0.035).add(F.c); g.go = 2.2; g.yaw = Math.atan2(-e1.z, e1.x) + w; g.pitch = -e1.y * 0.4; if (Math.random() < dt * 0.5) { F.jolt = Math.max(F.jolt || 0, 0.35); G.audio.drip(0.4); } } else { const y = 0.35 + 0.55 * ((g.i * 0.618) % 1), r = Math.sqrt(1 - y * y) * 1.12; v.set(C.x + Math.cos(a * 2.4 + w * 0.15) * r, C.y + y * 1.12 - 0.02, C.z + Math.sin(a * 2.4 + w * 0.15) * r); g.yaw = a * 3 + w; g.pitch = 0; g.go = 1.2; } if (!g.set) { g.p.copy(v); g.set = true; } g.p.lerp(v, 1 - Math.exp(-g.go * dt)); g.beat = 9; g.amp = 0.35; g.update(dt); });
          const u = R.guest, w = this.t * 0.22; u.p.set(C.x + 1.55 + Math.sin(w) * 0.1, C.y + 0.55 + Math.sin(w * 1.7) * 0.06, C.z + 0.9); const l = u.p.distanceTo(F.c); this.off = damp(this.off || 0, l < 1.7 ? 1 : 0, 1.5, dt); u.p.x += this.off * 1.4; u.p.z += this.off * 0.9; u.yaw = -2.2 + Math.sin(w * 0.8) * 0.25 + this.off; u.roll = 0.22; u.pitch = -0.28; u.beat = 3; u.amp = 0.28; u.update(dt); } }),
      toy('deels', E.mid, 'Garden eels', { update(dt) { const in_ = Math.hypot(F.c.x - E.mid.x, F.c.z - E.mid.z) < E.r * 0.8 && F.c.y < E.mid.y + 2.6; if (in_ && E.out < 0.45) this.hid = true; this.q = in_ && F.still > 0.5 ? (this.q || 0) + dt : 0; if (this.q > 4.5 && E.out > 0.8 && this.hid && !(this.rest > 0)) { this.rest = 30; this.hid = false; pay('deels', this.n ? 4 : 10, 'They came out again, all around her', F.c); this.n = 1; } this.rest = Math.max(0, (this.rest || 0) - dt); if (R.beasts.ray.woke) { R.beasts.ray.woke = false; if (!this.ray) { this.ray = true; pay('deels', 3, 'A stingray, under the sand', R.beasts.ray.p); } } } }),
      toy('dcalf', () => (W.near ? W.calf.p : v2.set(F.c.x, -16, -60)), 'The deep water', { markers() { return W.near ? [{ pos: W.calf.p, label: 'A whale calf' }] : [{ pos: v2.set(6, -14, -52), label: 'The edge' }]; }, update() { if (W.near && W.met && !this.done) { this.done = true; pay('dcalf', this.n ? 6 : 14, 'The calf came to look at her', W.calf.p); this.n = 1; } if (!W.near) { this.done = false; } if (W.near && !this.saw && W.mother.p.distanceTo(F.c) < 30) { this.saw = true; pay('dcalf', 5, 'A humpback and her calf', W.mother.p); } } }),
    ];
  }
}
const e1 = new V3(), v2 = new V3(), STILL = { move: { x: 0, y: 0 }, is: () => false, hit: () => false };
