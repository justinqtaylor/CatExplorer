import * as THREE from 'three';
import { damp } from '../../core/util.js';
import { DECK, P, STEP, depth, level as floorAt } from './plan.js';
import { fetchShip } from './world.js';
import { AMBER, RAIL, WHITE, bodies, fine, lightEverything } from './light.js';
import { LOOK, QUIET, dress, material } from './matter.js';
import { Outside } from './outside.js';
import { Panels } from './panels.js';

// Puts the finished ship into the scene, and keeps its light: calm under way, amber along the handrails before the engines rest.

/** Lamps go to white without a hard edge, and the dark keeps its color */
function film(r) { const C = THREE.ShaderChunk; C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/, 'vec3 CustomToneMapping( vec3 color ) { vec3 x = clamp(AgXToneMapping(color), 0., 1.); x = pow(x, vec3(1.28))*1.12; float l = dot(x, vec3(.2126,.7152,.0722)); return clamp(mix(vec3(l), x, 1.14), 0., 1.); }'); r.toneMapping = THREE.CustomToneMapping; }
const H = DECK.hold, ring = (k) => new THREE.Vector4(k.y, k.y + k.h, P.shaft.out, P.hull), on = (i, d, y) => new THREE.Vector3(Math.sin(i * STEP) * d, y, Math.cos(i * STEP) * d);
// Where pictures of the rooms are taken, for everything that shines
export const PROBES = { hold: [-2, 0, 2].map((i) => ({ at: on(i, 8, H.y + 2.4), room: ring(H) })), shaft: [{ at: new THREE.Vector3(0.6, H.y + 2, 0.6), room: new THREE.Vector4(0, P.shaft.top, 0, P.shaft.in) }], commons: [-1.2, 1.2].map((i) => ({ at: on(i, 8, DECK.commons.y + 1.5), room: ring(DECK.commons) })), bridge: [{ at: on(0, 8, DECK.bridge.y + 1.9), room: ring(DECK.bridge) }] };

export class Picture {
  constructor(level) { this.level = level; lightEverything(); film(level.game.renderer); }
  async load(step) {
    const { level } = this, r = level.game.renderer, w = (this.world = await fetchShip(r, level.photo)); dress(w); this.parts = []; await step(0.5);
    for (const p of w.parts) { const spots = PROBES[p.area]; for (const q of spots) { q.cube ||= { value: null }; q.k ||= { value: 0 }; q.made ||= new Map(); }
      for (const g of p.list) { const c = g.boundingSphere.center, x = p.lo[0] + c.x * p.size[0], z = p.lo[2] + c.z * p.size[2], q = spots.reduce((a, b) => (Math.hypot(b.at.x - x, b.at.z - z) < Math.hypot(a.at.x - x, a.at.z - z) ? b : a)); let m = q.made.get(p); if (!m) q.made.set(p, (m = material(p, q))); const o = new THREE.Mesh(g, m); o.position.fromArray(p.lo); o.scale.fromArray(p.size); o.matrixAutoUpdate = false; o.updateMatrix(); o.name = p.name; o.userData.noWall = true; o.userData.area = p.area; o.renderOrder = p.kind === 'ink' ? 1 : p.kind === 'goods' ? -2 : -1; level.scene.add(o); this.parts.push(o); } }
    this.key = new THREE.DirectionalLight(0xffffff, 1); this.key.position.set(0, 10, 0); level.scene.add(this.key, this.key.target); this.outside = new Outside(level, PROBES.commons[1], DECK.bridge.open && PROBES.bridge[0]); await this.outside.load(); if (w.spots) this.panels = new Panels(level, w.spots, PROBES.bridge[0]); this.#cubes(r, w); this.amber = 0;
  }
  /** One of the things that move, on its deck: its own shape, and the light of wherever it is. solid: it becomes see-through together with whoever holds it */
  piece(name, area = 'hold', solid) { const p = this.world.loose[name], q = PROBES[area][PROBES[area].length >> 1]; q.moves ||= new Map(); let m = solid ? material(p, q, solid) : q.moves.get(name); if (!m) q.moves.set(name, (m = material(p, q))); const o = new THREE.Mesh(p.list[0], m); o.name = name; o.userData.noWall = true; return o; }
  #cubes(r, w) {
    const tm = r.toneMapping, used = new Set(w.parts.map((p) => p.area)); r.toneMapping = THREE.NoToneMapping; LOOK.uPx.value = 2 / 256; for (const a of used) for (const q of PROBES[a]) { const t = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(0.1, 60, t); c.position.copy(q.at); this.level.scene.add(c); c.update(r, this.level.scene); this.level.scene.remove(c); q.cube.value = t.texture; q.t = t; }
    for (const a of used) for (const q of PROBES[a]) q.k.value = 1; r.toneMapping = tm; const pm = new THREE.PMREMGenerator(r), first = PROBES.hold[1]; this.env = pm.fromCubemap(first.t.texture).texture; pm.dispose(); this.level.scene.environment = this.env;
  }
  update(dt) {
    const L = this.level, d = L.drift, cam = L.game.camera, m = L.mood?.[this.from] ?? 0 /* day, evening or night in this room, see computer.js, or late in the evening, see song.js */; this.main = damp(this.main ?? 1, [1, 0.5, 0.15, 0.34][m], 2.2, dt); this.warm = damp(this.warm ?? 0, [0, 0.12, 0.75, 0.5][m], 2.2, dt); this.amber = Math.max(d.amber, this.warm); RAIL.uRail.value.lerpColors(WHITE, AMBER, this.amber); QUIET.value.copy(RAIL.uRail.value).multiplyScalar(0.25 + 0.75 * this.amber); /* on the bridge the lamps along the handrails are turned down until they are needed */ RAIL.uMain.value = (1 - 0.3 * d.amber) * this.main * (L.dip ?? 1); /* dip: the lamps flicker */
    const c = L.lift.car?.position, k = L.lamp /* in an airlock that stands open, see lock.js */; if (k) RAIL.uCar.value.set(k.x, k.y, k.z, 0.9); else if (c) RAIL.uCar.value.set(0, c.y + 2.05, (P.lift.z0 + P.lift.z1) / 2, 0.75);
    // Whoever is in one of the rooms cannot see into the others. From the shaft all of them can be seen
    const room = floorAt(cam.position.y), from = depth(cam.position.x, cam.position.z) > P.shaft.out - 0.1 ? room : null; fine(room); if (from !== this.from) { this.from = from; for (const o of this.parts) o.visible = !from || o.userData.area === 'shaft' || o.userData.area === from; } this.outside.update(cam); this.panels?.update(room === 'bridge', dt);
    LOOK.uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / (L.game.renderer.domElement.height || 900); bodies.start(); L.shadows?.(bodies); bodies.end();
  }
}
