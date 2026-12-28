import * as THREE from 'three';
import { clamp, damp, lerp, smooth, TAU } from '../../../core/util.js';
import { photo } from '../../../photo/state.js';
import { SEA, outAt } from '../layout.js';
import { CELL, CELLS } from '../grown.js';
import { T } from '../tile.js';
import { AirView } from './view.js';
import { Whales } from './whales.js';

// Two ways to draw the island. On foot it is made of fine squares and single plants that come and go round the camera; that is far too much work at the speed of a plane, and it looks like nothing much from above. So up there
// everything but the buildings is drawn by view.js instead. The change goes from far to near: the picture from the air begins at the horizon and comes closer while the plane rolls, and once it is high enough nothing else is left.
// Coming down it is the other way round. If the pictures are not there yet, or cannot be loaded, the island is drawn as always.

const BASE = import.meta.env.BASE_URL + 'photo/air/', NEAR = 260, GONE = 1300, NONE = 1200, ROLL = 125, OLD = 238, HIGH = 34, C2 = CELLS * CELLS;

export class Air {
  constructor(level, flight) { this.level = level; this.flight = flight; this.game = level.game; this.R = NONE; this.state = 'off'; this.age = 0; this.todo = []; this.cells = []; this.at = [1e9, 0, 0, 0, 0]; this.n = 0; this.mid = new THREE.Vector3(); }
  /** Is everything there that it needs? */
  get ready() { return this.state === 'ready'; }
  #load() {
    const { game } = this, low = game.settings.quality === 'low'; this.state = 'loading'; this.view = new AirView(game.renderer, { low, plain: !photo.on });
    try { this.worker = new Worker(new URL('./air.worker.js', import.meta.url), { type: 'module' }); this.worker.onmessage = ({ data }) => { if (data.kind === 'fail') this.#fail(data.why); else this.view?.take(data); if (data.kind === 'done') this.#stop(); }; this.worker.onerror = (e) => this.#fail(e.message); this.worker.postMessage({ base: new URL(BASE, location.href).href, low }); } catch (e) { this.#fail(e); }
  }
  #stop() { this.worker?.terminate(); this.worker = null; }
  #fail(why) { console.warn('The view from the air could not be loaded', why); this.#stop(); this.out(); this.#drop(); this.state = 'none'; }
  #drop() { this.pod?.dispose(); this.pod = null; this.view?.dispose(); this.view = null; }
  /** The shaders, ahead of time and beside the game where the driver can. */
  async #compile() { this.state = 'compiling'; const { renderer: r, camera, scene, composer } = this.game, V = this.view; this.pod = new Whales(this.level, this.flight, V); scene.add(V.group); this.keep = null; this.sorted = 0; const old = r.getRenderTarget(); r.setRenderTarget(composer.renderTarget1); const done = Promise.all([r.compileAsync(V.group, camera, scene), this.pod.ask(r, camera)]); r.setRenderTarget(old); await Promise.race([done, new Promise((ok) => setTimeout(ok, 8000))]); if (this.view === V && this.state === 'compiling') this.state = 'sorting'; }
  /** Things that came over the network after the level had started have shaders that nobody has asked for yet, and the first time one of them is seen, or throws a shadow, the picture would stand still. A few are looked at with every picture. */
  #meet() {
    const L = this.level, r = this.game.renderer, C = L.scene.children; this.met ||= new Set(); this.pics ||= []; this.#lights(); /* its pictures too, one at a time */ while (this.pics.length) { const t = this.pics.pop(); if (t.image && !r.properties.get(t).__webglTexture) { r.initTexture(t); break; } }
    const ask = (q, scene) => { const old = r.getRenderTarget(); r.setRenderTarget(this.game.composer.renderTarget1); r.compileAsync(q, this.game.camera, scene).catch(() => {}); r.setRenderTarget(old); }; /* the driver finishes a shader only when it is asked about it, and that must not be in the middle of the takeoff: whoever wanted it, one at a time, as long as she is down here */ for (const p of r.info.programs) { if (this.met.has(p) || !p.isReady()) continue; const t0 = performance.now(); this.met.add(p); p.getUniforms(); if (performance.now() - t0 > 1) return; } if (this.look >= C.length || !(this.look >= 0)) this.look = 0;
    for (let k = 0; k < 12 && this.look < C.length; k++) C[this.look++].traverse((q) => {
      if (!q.isMesh || !q.material?.isMaterial) return; const m = q.material; if (!this.met.has(m)) { this.met.add(m); for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap']) { const t = m[k]; if (t?.image && !this.met.has(t)) { this.met.add(t); this.pics.push(t); } } if (!r.properties.get(m).currentProgram) { const p = new q.constructor(q.geometry, m); if (q.isSkinnedMesh) p.skeleton = q.skeleton; if (q.isInstancedMesh) return; ask(p, this.light); } }
      if (!q.isSkinnedMesh || !q.castShadow || q.customDepthMaterial) return; const cut = m.alphaTest > 0 || m.alphaToCoverage, side = m.shadowSide ?? { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }[m.side], key = [cut, !!m.map, side, q.geometry.morphAttributes.position?.length || 0].join(); if (this.met.has(key)) return; this.met.add(key);
      const p = new THREE.SkinnedMesh(q.geometry, new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side, alphaTest: m.alphaToCoverage ? 0.5 : m.alphaTest, map: m.map })); p.skeleton = q.skeleton; this.shades ||= []; this.shades.push(p.material); ask(p, this.dark);
    });
  }
  /** The lights of the island by themselves, with its haze and its sky and without: shaders are made for a certain number of lights. */
  #lights() { if (!this.light) { const L = this.level.scene, s = (this.light = new THREE.Scene()), d = (this.dark = new THREE.Scene()); s.environment = L.environment; s.fog = L.fog; s.children = d.children = []; L.traverseVisible((o) => { if (o.isLight) s.children.push(o); }); } return this; }
  /** What is still drawn up there: what was built, if it is big enough to be seen. A few pieces of the island are looked at with every picture. */
  #sort() {
    const { scene } = this.level, L = this.level, F = this.flight, C = scene.children; if (!this.keep) { this.keep = new Set([L.sky, L.sun, L.sun.target, L.hemi, F.model.group, this.game.particles.points, this.view.group]); this.drop = new Set([L.terrain.group, L.flora.group, L.water, ...Object.values(this.game.cats).map((c) => c.group)]); this.glass = []; }
    const v = this.mid, t0 = performance.now(), size = (o) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9, live = false, all = false; o.traverse((q) => { if (q.isSkinnedMesh) live = true; if (!q.isMesh && !q.isLine) return; const b = (q.isInstancedMesh && q.boundingSphere) || q.geometry.boundingSphere, e = q.matrixWorld.elements; if (!b) { all = true; return; } v.copy(b.center).applyMatrix4(q.matrixWorld); const k = b.radius * 0.8 * Math.hypot(e[0], e[1], e[2]); x0 = Math.min(x0, v.x - k); x1 = Math.max(x1, v.x + k); y0 = Math.min(y0, v.y - k); y1 = Math.max(y1, v.y + k); z0 = Math.min(z0, v.z - k); z1 = Math.max(z1, v.z + k); }); return live ? 0 : all ? 1e5 : Math.max(x1 - x0, y1 - y0, z1 - z0); };
    while (this.sorted < C.length && performance.now() - t0 < 2) { const o = C[this.sorted++]; if (this.keep.has(o) || this.drop.has(o)) continue; if (o.isLight || size(o) > 2.6) this.keep.add(o); }
    // Then every square of crowns once, too small to be seen: so the graphics card has them all
    if (this.sorted >= C.length) { const r = this.game.renderer, n = this.view.fresh.splice(0, 6); if (!n.length && !this.pod.cold) { this.small?.dispose(); this.small = null; this.state = 'ready'; return; } this.small ||= new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }); const S = this.#lights().light, all = S.children, old = r.getRenderTarget(), auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; if (!n.length) { this.pod.warm(r, this.game.camera, S, this.small); r.shadowMap.autoUpdate = auto; return; } S.children = [...all, ...n.map((s) => { s.m.visible = true; s.m.geometry.instanceCount = s.n; return s.m; })]; r.setRenderTarget(this.small); r.render(S, this.game.camera); r.setRenderTarget(old); S.children = all; r.shadowMap.autoUpdate = auto; }
  }

  /** With every picture, right after the plane has moved. */
  update(dt) {
    const F = this.flight, on = F.aboard, p = this.game.player.pos, L = this.level, near = Math.hypot(p.x - F.stand.x, p.z - F.stand.z); this.n++;
    if (this.state === 'off') { if ((on || near < NEAR) && this.game.state === 'play') this.#load(); return; } if (this.state === 'none') return;
    if (this.state === 'loading') { this.view.step(); if (this.view.done && !this.view.queue.length) this.#compile(); return; } if (this.state === 'sorting') { this.#sort(); return; } if (!this.up && (this.n & 1)) this.#meet();
    if (!this.ready) return; if (!on && !this.busy) { this.age = near > GONE ? this.age + dt : 0; if (this.age > 12) { this.#drop(); this.state = 'off'; this.age = 0; } return; }
    const y = F.name === 'round' && F.s > F.way.lift + 400 && F.eta > 1200 ? Math.max(F.pos.y, HIGH + 6) : F.pos.y /* low over the sea it stays as it is */, sits = on && F.phase === 'seat', home = F.st === 'parked' && F.whole, want = !sits || home ? NONE : ROLL * (1 - smooth(9, HIGH - 2, y)) - 1; if (!this.busy) { if (!sits || home) return; this.#begin(); }
    // It comes in from the horizon in a few seconds, and later follows the height of the plane
    if (want >= NONE) { if (this.R < OLD && !this.filled) this.#fill(L.flora, 430, 2, true); else { this.R += Math.max(60, this.R * 1.3) * dt; if (this.R >= NONE) return this.out(true); } } else { this.filled = false; this.R = this.R > ROLL + 1 ? Math.max(want, this.R - Math.max(30, this.R * 1.1) * dt) : damp(this.R, want, 2.4, dt); }
    const up = this.R < 0 && y > HIGH; if (up !== !!this.up) up ? this.#rise() : this.#sink();
    this.pod.update(dt); if (this.up) { if (F.eta < 1500 && !F.landed) this.#ground(); } else this.#low(dt);
  }
  /** Before each picture, with the camera where it will be taken from. */
  draw(cam) {
    if (!this.busy) return; const V = this.view, F = this.flight, R = this.R; V.edge.set(R - Math.max(8, R * 0.3), R); if (R <= 0) V.edge.set(-2, -1); V.U.uBias.value = this.up ? 0 : 3; V.U.uBand.value = R > OLD ? 1e6 : Math.min(R + 130, 240); const g = F.model.group; V.plane.set(g.position.x, g.position.y + 1.6, g.position.z, g.rotation.y); V.update(cam, true); if (this.up) this.pod.draw(cam);
    const k = 1 - smooth(0, OLD, R); this.level.scene.fog.density = lerp(this.fog, 0.00034, k); if (!this.up) this.#cover(cam.position);
  }
  /** What of the old picture is still needed under the new one. */
  #cover(c) { const { terrain: G, flora, water } = this.level, R = this.R, all = R > OLD; G.far.visible = all; for (const p of flora.pieces) for (const s of [p.heap, p.wood]) if (s && !all) s.m.visible = false; water.visible = all || outAt(c.x, c.z) > -R - 40; for (const t of G.slots) if (t) { const d = Math.hypot(Math.max(0, Math.abs(c.x - (t.i + 0.5) * T) - T / 2), Math.max(0, Math.abs(c.z - (t.j + 0.5) * T) - T / 2)); t.mesh.visible = d < R + 130 || all; } }

  /** She sits in the plane. From here on the squares and the plants come in small portions. */
  #begin() {
    const L = this.level, { terrain: G, flora: P, prints: S } = L; this.busy = true; this.R = NONE; this.filled = false; this.fog = L.scene.fog.density; this.wasNear = this.game.camera.near;
    this.order = []; for (const [i, o] of this.view.group.children.entries()) this.order.push([o, o.renderOrder]); this.#over(5);
    P.update = (cam) => this.#plants(P, cam); S.update = () => {}; const one = Object.getPrototypeOf(G).update; G.update = (all) => { if (all) return one.call(G, true); if (this.n % 2 || !G.parts.length) return; const rest = G.parts.splice(1); one.call(G); G.parts.push(...rest); };
  }
  /** The order of the three layers: over the old picture while there are two, and under everything see-through when there is only this one. */
  #over(k) { for (const o of this.view.group.children) o.renderOrder = o.userData.order + k; }
  /** High enough: only the picture from the air is left, and the few things that stand out of it. */
  #rise() {
    const L = this.level, s = L.scene; this.up = true; this.#over(-8); this.far = L.fades.filter((f) => f.to >= 600).map((f) => [f, f.to]); for (const [f] of this.far) f.to = 1e5; /* their shadows are in the ground, so big things may not go away behind the plane */ this.whole = s.children; const cat = this.game.player.model.group, short = s.children.filter((o) => this.keep.has(o) || o === cat), whole = this.whole; s.children = short; this.shortSet = short.slice();
    s.remove = (...l) => { for (const o of l) { THREE.Scene.prototype.remove.call(s, o); const i = whole.indexOf(o); if (i >= 0) { whole.splice(i, 1); if (o.parent === s) { o.parent = null; } } } return s; }; L.terrain.lod = () => {}; this.under = L.under?.off; if (L.under) L.under.off = true; this.game.camera.near = 0.5; this.game.camera.updateProjectionMatrix();
  }
  #sink() {
    const L = this.level, s = L.scene; this.up = false; this.#over(5); for (const [f, to] of this.far) f.to = to; const { whole } = this; for (const o of s.children) if (!whole.includes(o)) whole.push(o); s.children = whole; delete s.remove; this.whole = null; delete L.terrain.lod; if (L.under) L.under.off = this.under; this.game.camera.near = this.wasNear; this.game.camera.updateProjectionMatrix();
  }
  /** Still up, but not for long: the squares round the place where it touches down. Most of them are there from the start. */
  #ground() { const G = this.level.terrain, F = this.flight, W = F.way; if (!this.home) { this.home = F.world(W.at('x', W.touch + 40), 0, W.at('z', W.touch + 40), new THREE.Vector3()); Object.getPrototypeOf(G).lod.call(G, this.home); this.at[0] = 1e9; } this.#fill(this.level.flora, ROLL + 20, 2, false, this.home); }
  /** Are the squares at the runway there? Asked while the picture is dark. */
  landing() { if (!this.busy) return true; this.R = Math.min(this.R, 0); if (!this.up) return true; this.#ground(); const G = this.level.terrain; Object.getPrototypeOf(G).update.call(G); return !G.asked.size && !G.parts.length && !this.todo.length; }
  #low() { this.home = null; }

  /** The plants round the camera, the same as in flora.js, but fewer of them and only some kinds with each picture. */
  #plants(P, cam) { if (this.up) return; if (this.R > OLD && !this.filled) return Object.getPrototypeOf(P).update.call(P, cam, this.game.player.pos); this.#fill(P, this.filled ? 430 : ROLL + 25, 3, false); }
  #fill(P, reach, many, last, from) {
    const cam = this.game.camera, c = from || cam.position, A = this.at, D = cam.getWorldDirection(this.mid), yaw = Math.atan2(D.x, D.z), all = last || !!from; let dy = Math.abs(yaw - A[2]); if (dy > Math.PI) dy = TAU - dy;
    if (!this.todo.length && (Math.hypot(c.x - A[0], c.z - A[1]) > 3.5 || A[3] !== P.turn || A[4] !== reach || (!all && dy > 0.12))) {
      this.at = [c.x, c.z, yaw, P.turn, reach]; const wide = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) * (1 + Math.max(0, Math.abs(D.y) - 0.3)) + 0.3, L = (this.cells = []); for (const t of P.land.slots) { if (!t?.grown) continue; for (let b = 0; b < CELLS; b++) for (let a = 0; a < CELLS; a++) { const x = t.i * T + (a + 0.5) * CELL - c.x, z = t.j * T + (b + 0.5) * CELL - c.z, d = Math.hypot(x, z); if (d > reach) continue; if (!all && d > 44 && Math.abs(D.y) < 0.8) { let e = Math.abs(Math.atan2(x, z) - yaw); if (e > Math.PI) e = TAU - e; if (e > wide + Math.asin(Math.min(1, 13 / d))) continue; } L.push([t.grown, b * CELLS + a, Math.max(0, d - 8)]); } } this.todo = P.sets.slice(); this.fresh = true;
    }
    for (let k = 0; k < many && this.todo.length; ) if (this.#set(P, this.todo.pop())) k++; if (last && this.fresh && !this.todo.length) { this.filled = true; const q = cam.position; P.key = [q.x, q.z, yaw, D.y, P.turn]; }
  }
  /** One kind of plant, as in Flora.update. */
  #set(P, s) {
    let n = 0; const o = s.kind * C2, L = this.cells; for (const q of L) if (q[2] >= s.from && q[2] < s.to) n += q[0].at[o + q[1] + 1] - q[0].at[o + q[1]]; if (n > s.cap) { s.cap = Math.ceil(n * 1.4) + 8; if (s.mesh) { P.group.remove(s.mesh); s.mesh.dispose(); } const m = (s.mesh = new THREE.InstancedMesh(s.geo, s.mat, s.cap)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = !!s.cast; m.receiveShadow = true; m.frustumCulled = false; P.group.add(m); } if (!s.mesh) return false; s.mesh.count = n; s.mesh.visible = n > 0; if (!n) return false;
    const A = s.mesh.instanceMatrix.array; let w = 0; for (const q of L) { if (q[2] < s.from || q[2] >= s.to) continue; const a = q[0].at[o + q[1]], b = q[0].at[o + q[1] + 1]; if (a === b) continue; A.set(q[0].m.subarray(a * 16, b * 16), w); w += (b - a) * 16; } s.mesh.instanceMatrix.clearUpdateRanges(); s.mesh.instanceMatrix.addUpdateRange(0, w); s.mesh.instanceMatrix.needsUpdate = true; return true;
  }

  /** She has left the plane. On the ground the change back may take its time, anywhere else it happens at once: she has been taken to another place. */
  left() { if (this.busy && (this.up || this.flight.st !== 'parked')) this.out(); }
  dispose() { this.#stop(); this.#drop(); this.state = 'none'; this.busy = false; }
  /** Everything as it was. `calm`: the old picture is there already, else it is made anew at once. */
  out(calm) {
    if (!this.busy) return; if (this.up) this.#sink(); this.pod?.end(); const L = this.level, { terrain: G, flora: P, prints: S } = L; this.busy = false; this.R = NONE; this.home = null; this.todo = []; this.at = [1e9, 0, 0, 0, 0]; this.filled = false; delete P.update; delete S.update; delete G.update; G.far.visible = L.water.visible = true; for (const t of G.slots) if (t) t.mesh.visible = true; if (!calm) P.key = [1e9, 0, 0, 0, 0]; for (const p of P.pieces) p.whole = false; P.farTurn = -1; L.scene.fog.density = this.fog; this.view.group.visible = false;
  }
}
