import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, rng, smooth, wrapAngle } from '../core/util.js';

// The spell that the old woman with the knitting teaches her at the Christmas market (levels/market/lesson.js). On T a ball of glowing yarn rolls ahead of her, and its thread leads to the nearest thing in this level that she has not played with yet.
// It knows exactly what the list on Tab knows, and no more: what is still hidden there it does not look for, and nothing that is meant to be stumbled upon has a place in that list.

const V = THREE.Vector3, N = 84, STEP = 0.24, HIGH = 0.11, TURN = [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3], GOLD = [1.0, 0.56, 0.13], tmp = new V(), axis = new V(), way = new V();

/** The ball: yarn wound round and round, brighter where it lies on top. Radius 1 */
export function makeBall(lum = 1) {
  const R = rng(8), list = []; for (let i = 0; i < 30; i++) { const f = (R() - 0.5) * 0.9, r = Math.sqrt(1 - f * f), k = i / 29, g = new THREE.TorusGeometry(r * (0.9 + 0.1 * k), 0.075, 5, 34); g.translate(0, 0, f); g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6.3, R() * 6.3, 0))); const n = g.attributes.position.count, c = new Float32Array(n * 3), b = (0.55 + 1.5 * k * (0.7 + 0.6 * R())) * lum; for (let j = 0; j < n; j++) { const q = g.attributes.normal, p = g.attributes.position, o = clamp((q.getX(j) * p.getX(j) + q.getY(j) * p.getY(j) + q.getZ(j) * p.getZ(j)) * 0.5 + 0.5), s = b * (0.35 + 0.65 * o * o); c.set([GOLD[0] * s, GOLD[1] * s, GOLD[2] * s], j * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); list.push(g); }
  const m = new THREE.Mesh(mergeGeometries(list), new THREE.MeshBasicMaterial({ vertexColors: true })); m.castShadow = false; return m;
}
/** The light round it: it is drawn over everything, so that she can see where the ball is when a bush stands in between */
export function makeGlow(lum = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, uniforms: { uA: { value: 1 }, uLum: { value: lum } }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; vec4 m = modelViewMatrix*vec4(0., 0., 0., 1.); m.xy += position.xy*length(modelMatrix[0].xyz); gl_Position = projectionMatrix*m; }',
    fragmentShader: `varying vec2 vP; uniform float uA, uLum; void main(){ float d = length(vP), a = uA*pow(max(0., 1. - d), 2.6); if (a < .003) discard; gl_FragColor = vec4(vec3(${GOLD.join(', ')})*a*uLum, a*.28); }` })); m.frustumCulled = false; m.renderOrder = 7; return m;
}

/** The thread itself, a ribbon that always shows its broad side. Light runs along it toward the ball */
export class Strand {
  constructor(parent, lum) {
    const g = (this.geo = new THREE.BufferGeometry()), ix = [], put = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(N * 2 * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a.array; }; this.p = put('position', 3); this.d = put('along', 3); this.k = put('at', 3); for (let i = 1; i < N; i++) { const q = i * 2; ix.push(q - 2, q - 1, q, q - 1, q + 1, q); } g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uLum: { value: lum } },
      vertexShader: 'attribute vec3 along, at; varying vec3 vA; varying float vD; void main(){ vA = at; vec4 m = modelViewMatrix*vec4(position, 1.); vec3 d = mat3(modelViewMatrix)*along, s = cross(d, m.xyz); float l = length(s); vD = -m.z; m.xyz += (l > 1e-5 ? s/l : vec3(0.))*at.x*(.030 + .0011*vD); gl_Position = projectionMatrix*m; }',
      fragmentShader: `varying vec3 vA; varying float vD; uniform float uT, uA, uLum; void main(){ float x = abs(vA.x), core = 1. - smoothstep(.10, .24, x), halo = pow(1. - x, 2.4)*.34, run = .5 + .5*sin(vA.z*2.6 - uT*7.), a = uA*vA.y*smoothstep(.35, 1.2, vD); if (a < .003) discard; gl_FragColor = vec4(vec3(${GOLD.join(', ')})*uLum*a*(core*(1. + 1.5*run*run) + halo*(.6 + run)), a*(core*.95 + halo*.3)); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; parent.add(this.mesh);
  }
  /** list: from the ball back to her, { x, y, z, s } with s in metres from the beginning. cut: how many of them there still are, not a whole number */
  draw(list, cut, t, a) {
    const M = this.mesh.material.uniforms; M.uT.value = t; M.uA.value = a; const n = Math.min(N, list.length); this.mesh.visible = n > 1; if (n < 2) return; const { p, d, k } = this; for (let i = 0; i < n; i++) { const q = list[i], a_ = list[Math.max(0, i - 1)], b = list[Math.min(n - 1, i + 1)], f = clamp((cut - i) / 9) * smooth(0, 1.5, i + 0.5), w = Math.sin(q.s * 1.7 + t * 1.3) * 0.025; for (const m of [0, 1]) { const o = (i * 2 + m) * 3; p[o] = q.x; p[o + 1] = q.y + w; p[o + 2] = q.z; d[o] = a_.x - b.x; d[o + 1] = a_.y - b.y; d[o + 2] = a_.z - b.z; k[o] = m ? 1 : -1; k[o + 1] = f; k[o + 2] = q.s; } }
    this.geo.setDrawRange(0, (n - 1) * 6); for (const c of ['position', 'along', 'at']) this.geo.attributes[c].needsUpdate = true;
  }
}

export class Thread {
  constructor(game) { this.game = game; const L = (this.level = game.level), lum = L.id === 'market' ? 0.7 : 1.15; this.group = new THREE.Group(); this.ball = makeBall(lum); this.glow = makeGlow(lum * 0.8); this.strand = new Strand(this.group, lum); this.group.add(this.ball, this.glow); this.group.visible = false; L.scene.add(this.group); this.pos = new V(); this.goal = new V(); this.was = new V(); this.list = []; this.mode = null; this.t = 0; }
  get on() { return this.mode === 'run' || this.mode === 'show'; }

  /** The nearest thing she has not touched yet, and if there is none, one that still has something to give */
  #find() {
    const { level: L, game: G } = this, p = G.player.pos, all = [], by = L.lead ? 2.5 : 7; /* on board everything is close together, and what is on another deck begins at the hatch */ for (const g of L.log.goals) { if (g.hidden || g.done()) continue; const m = g.marks()[0]; if (!m) continue; const d = Math.hypot(m.x - p.x, m.z - p.z); if (d < by || m.y < L.heightAt(m.x, m.z) - 1.5) continue; all.push({ g, m, d: d + (g.id === this.last ? 400 : 0) }); }
    all.sort((a, b) => a.d - b.d); return all.find((k) => !k.g.play.got) || all[0];
  }
  /** T. Once more, and it winds itself up again */
  cast() {
    const { level: L, game: G } = this, p = G.player, A = G.audio; if (this.on) { this.#end(); A.tone({ f: 620, f1: 410, t: 0.25, g: 0.05, type: 'triangle', wet: 1 }); return; }
    if (L.spin) { L.spin(); return; } /* a place where it does something of its own */ if ((p.host && !p.host.chase) || p.swimming || L.id === 'space' || L.corn?.white.on || L.heightAt(p.pos.x, p.pos.z) - p.pos.y > 1.2) { G.hud.hint('The thread needs open ground to roll on', 3); return; }
    const f = this.#find(); if (!p.host) p.swat(); [0, 7, 12, 19].forEach((s, i) => A.tone({ f: 392 * 2 ** (s / 12), t: 0.7, g: 0.045, delay: i * 0.08, wet: 1, type: 'triangle' })); this.t = 0; this.list.length = 0; this.s = 0; this.cut = 0; this.fade = 1; this.v = 0; this.cat = 0; this.lost = 0; this.stuck = 0; this.best = 1e9; this.over = 0; this.side = 0; this.yaw = p.yaw; this.was.copy(p.pos);
    this.pos.set(p.pos.x + Math.sin(p.yaw) * 0.55, p.pos.y, p.pos.z + Math.cos(p.yaw) * 0.55); this.y = this.pos.y; this.group.visible = true; G.particles.sparkle(tmp.copy(this.pos).setY(this.pos.y + 0.2), 10, [2.4, 1.5, 0.5], 0.4);
    if (!f) { this.mode = 'none'; G.hud.hint('The thread finds nothing new in this place', 4); return; } this.mode = 'run'; this.what = f.g; this.last = f.g.id; this.goal.set(f.m.x, f.m.y ?? L.heightAt(f.m.x, f.m.z), f.m.z); this.look = 0; const W = L.visitors?.ways; this.field = W ? W.field(this.goal.x, this.goal.z) : null; if (!this.told) { this.told = true; G.hud.hint('Follow the thread. T winds it up again', 4); }
  }
  #end() { this.mode = 'gone'; this.t = 0; }

  /** The ground it rolls on, steps and low walls included, and never under the sea */
  #floor(x, z, y) { const g = this.level.physics.ground(x, z, y + 0.75).y, w = this.level.tide ? 20 + this.level.tide.y : -1e9; return Math.max(g, w); }
  /** How far it can go in one direction before something is in the way, up to 2.4 m */
  #free(a) { const ph = this.level.physics, s = Math.sin(a), c = Math.cos(a); let y = this.y; for (const d of [0.4, 0.8, 1.3, 1.8, 2.4]) { const x = this.pos.x + s * d, z = this.pos.z + c * d, g = this.#floor(x, z, y); if (Math.abs(g - y) > 0.95 || ph.solid(x, g + 0.42, z, 0.15)) return d; y = g; } return 3; }
  /** Which way to go on from here: straight to the place, or round what is in between. In the market along the lanes that the people walk */
  #way(d) {
    const { pos: b, goal: g } = this, base = Math.atan2(g.x - b.x, g.z - b.z); if (this.field && d > 1.4 && this.level.visitors.ways.down(this.field, b.x, b.z, way)) return Math.atan2(way.x, way.z); if (this.over > 0) return base;
    let best = base, bs = 1e9; for (const o of TURN) { const free = this.#free(base + o); if (free < 0.8 && d > 1) continue; const s = Math.abs(o) + (3 - free) * 0.45 + 0.3 * Math.abs(wrapAngle(base + o - this.yaw)) + (o && this.side && Math.sign(o) !== this.side ? 0.7 : 0); if (s < bs) { bs = s; best = base + o; } if (!o && free >= 3) break; }
    if (bs > 1e8) this.stuck += 1; this.side = Math.abs(wrapAngle(best - base)) > 0.1 ? Math.sign(wrapAngle(best - base)) : 0; return best;
  }

  update(dt) {
    if (!this.mode) return; const { game: G, level: L, pos: b, goal: g } = this, p = G.player, run = this.mode === 'run', t = (this.t += dt); this.time = (this.time || 0) + dt; if (dt > 0) this.cat = damp(this.cat, Math.min(70, Math.hypot(p.pos.x - this.was.x, p.pos.z - this.was.z) / dt), 5, dt); this.was.copy(p.pos); let size = smooth(0, 0.35, t);
    if (run) {
      // Animals walk about, and so does what it leads to
      if ((this.look -= dt) < 0) { this.look = 0.6; if (this.what.done() || this.what.hidden) { this.#end(); return; } const m = this.what.marks()[0]; if (m && Math.hypot(m.x - g.x, m.z - g.z) < 9) { if (this.field && Math.hypot(m.x - g.x, m.z - g.z) > 0.6) this.field = L.visitors.ways.field(m.x, m.z); g.set(m.x, m.y ?? L.heightAt(m.x, m.z), m.z); } }
      const d = Math.hypot(g.x - b.x, g.z - b.z), far = Math.hypot(b.x - p.pos.x, b.z - p.pos.z), lead = 3.4 + this.cat * 0.55, want = far < lead ? Math.max(3.2, this.cat * 1.35 + 0.8) : far < lead + 2 ? this.cat * 0.9 : 0; this.v = damp(this.v, want, 6, dt);
      if (far > 45 + this.cat * 2) { this.#end(); return; } this.lost = far > lead + 8 ? this.lost + dt : 0; if (this.lost > 25) { this.#end(); return; }
      let left = this.v * dt; while (left > 1e-4 && d > 0.02) { const s = Math.min(left, 0.25); left -= s; const D = Math.hypot(g.x - b.x, g.z - b.z); if (D < 0.9) break; const a = this.#way(D); this.yaw += wrapAngle(a - this.yaw) * (this.field ? 0.5 : 0.7); this.#roll(Math.sin(this.yaw) * s, Math.cos(this.yaw) * s, s); this.over = Math.max(0, this.over - s); }
      // Not a step closer for a while: then it hops over whatever is in the way
      const D = Math.hypot(g.x - b.x, g.z - b.z); if (D < this.best - 0.4) { this.best = D; this.stuck = 0; } else if (this.v > 0.6) this.stuck += dt; if (this.stuck > 3.5) { this.stuck = 0; this.best = D; this.over = 6; } if (D < 1.1 || (D < 3.2 && this.stuck > 0.8)) { this.mode = 'show'; this.t = 0; this.from = b.clone(); this.from.y = this.y; }
    } else if (this.mode === 'show') { // there it is: the ball goes up to it and comes apart
      const k = smooth(0, 0.9, t), y = g.y + 0.25; b.set(this.from.x + (g.x - this.from.x) * k * 0.8, 0, this.from.z + (g.z - this.from.z) * k * 0.8); this.y = this.from.y + (y - this.from.y) * k + Math.sin(k * Math.PI) * 0.35; this.ball.rotation.y += dt * 9; if (t > 1) { tmp.set(b.x, this.y + 0.17, b.z); G.particles.sparkle(tmp, 34, [2.6, 1.6, 0.5], 0.8); [12, 16, 19, 24].forEach((s, i) => G.audio.tone({ f: 392 * 2 ** (s / 12), t: 0.9, g: 0.04, delay: i * 0.07, wet: 1, type: 'triangle' })); G.hud.hint(this.what.title, 4); this.#end(); this.flash = true; }
    } else if (this.mode === 'none') { this.ball.rotation.y += dt * 5; if (t > 2.4) this.#end(); }
    if (this.mode === 'gone') { size = this.flash ? 0 : 1 - smooth(0, 0.35, t); this.fade = 1 - smooth(0.2, 1.8, t); if (t > 1.9) { this.mode = null; this.flash = false; this.group.visible = false; return; } }
    const bob = Math.sin(this.time * 3.1) * 0.02; this.fly = damp(this.fly ?? 0, this.over > 0 ? 1 : 0, 5, dt); this.ball.position.set(b.x, this.y + 0.16 + bob, b.z); this.glow.position.copy(this.ball.position); this.ball.scale.setScalar(Math.max(0.0001, HIGH * size)); this.glow.scale.setScalar(0.62 + 0.05 * Math.sin(this.time * 4.3)); this.glow.material.uniforms.uA.value = 0.75 * size;
    this.#thread(p, dt); if ((this.spark = (this.spark || 0) - dt) < 0 && size > 0.5) { this.spark = 0.09; const r = () => Math.random() - 0.5; G.particles.emit({ x: b.x + r() * 0.16, y: this.y + 0.16 + r() * 0.16, z: b.z + r() * 0.16, vx: r() * 0.3, vy: 0.15 + Math.random() * 0.25, vz: r() * 0.3, life: 0.5 + Math.random() * 0.5, size: 0.022, r: 2.4, gr: 1.5, b: 0.5, a: 0.9 }); }
  }
  #roll(x, z, s) { const b = this.pos; b.x += x; b.z += z; const y = this.over > 0 ? this.level.physics.ground(b.x, b.z, 1e4).y : this.#floor(b.x, b.z, this.y); this.y += (y - this.y) * (1 - Math.exp(-(this.over > 0 ? 3 : 9) * s)); if (this.y < y - 0.05 && !this.over) this.y = y - 0.05; this.ball.rotateOnWorldAxis(axis.set(z, 0, -x).normalize(), s / HIGH / 1.6); this.s += s; const l = this.list[0]; if (!l || this.s - l.s > STEP) { this.list.unshift({ x: b.x, y: this.y + 0.1, z: b.z, s: this.s }); if (this.list.length > N) this.list.pop(); this.cut = Math.min(this.cut + 1, N); } }
  /** What she has already followed goes away behind her */
  #thread(p, dt) {
    const l = this.list; let near = l.length, bd = 1e9; for (let i = 0; i < l.length; i++) { const d = (l[i].x - p.pos.x) ** 2 + (l[i].z - p.pos.z) ** 2; if (d < bd) { bd = d; near = i; } } const want = Math.min(l.length + 2, bd < 6 ? near + 6 : l.length + 2); this.cut = this.cut > want ? Math.max(want, this.cut - dt * (14 + this.cat * 5)) : Math.min(want, this.cut + dt * 20); while (l.length > 2 && l.length > this.cut + 3) l.pop(); this.strand.draw([{ x: this.pos.x, y: this.y + 0.13, z: this.pos.z, s: this.s }, ...l], this.cut, this.time, this.fade);
  }
}
