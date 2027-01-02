import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, rng, smooth, wrapAngle } from '../core/util.js';

// The spell that the old woman with the knitting teaches her at the Christmas market (levels/market/lesson.js). On T a ball of glowing yarn rolls ahead of her, and its thread leads to the nearest thing in this level that she has not played with yet.
// It knows the list on Tab, and the secrets that are not in there. When one of those is close by, or when nothing on the list is new any more, it leads there instead. Then the yarn is silver, it stops a few steps short of the place, and nobody says what it is: the last bit she has to find by herself. The next time it is something from the list again.
// Each level has its secrets in a file of its own, hidden.js, and hands them over as `hidden()`. One of them is { id, far, stop, when, at }
//   far     how near she has to be, in meters, for the thread to choose it before the list      stop   how far in front of it the thread ends
//   when    () => true while it is a secret and can be reached                                 at     () => { x, y, z }, with y where a cat would stand
// On the small world nothing stays where it is for long, because the ground turns under her. There the level hands over `round` (levels/planet/yarn.js), which knows how far it is along the ground, and everything that lies on it is put back to its place before each picture.
//   once    true: nothing in the game remembers whether she has found it, so it counts as known as soon as the thread has led there (the note th_ and its id)
// What nobody is to have a hint of is not in those files, and must not be: the ring in the brush of Salt Cay, diving, and what only happens when a friend is along (levels/visits.js).

const V = THREE.Vector3, N = 84, STEP = 0.24, HIGH = 0.11, TURN = [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3], GOLD = [1.0, 0.56, 0.13], SILVER = [0.44, 0.70, 1.25], NUDGE1 = [[0, 0]], EDGE = [[0.34, 0], [-0.34, 0], [0, 0.34], [0, -0.34]], NUDGE = [[0, 0], [0.16, 0], [-0.16, 0], [0, 0.16], [0, -0.16]], tmp = new V(), axis = new V(), way = new V();

/** The ball: yarn wound round and round, brighter where it lies on top. Radius 1 */
export function makeBall(lum = 1) {
  const R = rng(8), list = []; for (let i = 0; i < 30; i++) { const f = (R() - 0.5) * 0.9, r = Math.sqrt(1 - f * f), k = i / 29, g = new THREE.TorusGeometry(r * (0.9 + 0.1 * k), 0.075, 5, 34); g.translate(0, 0, f); g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6.3, R() * 6.3, 0))); const n = g.attributes.position.count, c = new Float32Array(n * 3), b = (0.55 + 1.5 * k * (0.7 + 0.6 * R())) * lum; for (let j = 0; j < n; j++) { const q = g.attributes.normal, p = g.attributes.position, o = clamp((q.getX(j) * p.getX(j) + q.getY(j) * p.getY(j) + q.getZ(j) * p.getZ(j)) * 0.5 + 0.5), s = b * (0.35 + 0.65 * o * o); c.set([GOLD[0] * s, GOLD[1] * s, GOLD[2] * s], j * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); list.push(g); }
  const m = new THREE.Mesh(mergeGeometries(list), new THREE.MeshBasicMaterial({ vertexColors: true })); m.castShadow = false; return m;
}
/** The light round it: it is drawn over everything, so that she can see where the ball is when a bush stands in between */
export function makeGlow(lum = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, uniforms: { uA: { value: 1 }, uLum: { value: lum }, uC: { value: new V(...GOLD) }, uRim: { value: 0 } }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; vec4 m = modelViewMatrix*vec4(0., 0., 0., 1.); m.xy += position.xy*length(modelMatrix[0].xyz); gl_Position = projectionMatrix*m; }',
    fragmentShader: 'varying vec2 vP; uniform vec3 uC; uniform float uA, uLum, uRim; void main(){ float d = length(vP), a = uA*pow(max(0., 1. - d), 2.6); if (a < .003) discard; gl_FragColor = vec4(uC*a*uLum*(1. - .55*uRim), a*(.28 + .5*uRim)); }' })); m.frustumCulled = false; m.renderOrder = 7; return m;
}

/** The thread itself, a ribbon that always shows its broad side. Light runs along it toward the ball */
export class Strand {
  /** many: out of how many pieces it is, at most */
  constructor(parent, lum, many = N) {
    this.many = many; const g = (this.geo = new THREE.BufferGeometry()), ix = [], put = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(many * 2 * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a.array; }; this.p = put('position', 3); this.d = put('along', 3); this.k = put('at', 3); for (let i = 1; i < many; i++) { const q = i * 2; ix.push(q - 2, q - 1, q, q - 1, q + 1, q); } g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uLum: { value: lum }, uC: { value: new V(...GOLD) }, uRim: { value: 0 } /* 1: a darker edge, for a pale thread on snow */ },
      vertexShader: 'attribute vec3 along, at; varying vec3 vA; varying float vD; void main(){ vA = at; vec4 m = modelViewMatrix*vec4(position, 1.); vec3 d = mat3(modelViewMatrix)*along, s = cross(d, m.xyz); float l = length(s); vD = -m.z; m.xyz += (l > 1e-5 ? s/l : vec3(0.))*at.x*(.030 + .0011*vD); gl_Position = projectionMatrix*m; }',
      fragmentShader: 'varying vec3 vA; varying float vD; uniform vec3 uC; uniform float uT, uA, uLum, uRim; void main(){ float x = abs(vA.x), core = 1. - smoothstep(.10, .24, x), halo = pow(max(0., 1. - x), 2.4)*.34, run = .5 + .5*sin(vA.z*2.6 - uT*7.), a = uA*vA.y*smoothstep(.35, 1.2, vD); if (a < .003) discard; gl_FragColor = vec4(uC*uLum*a*(core*(1. + 1.5*run*run) + halo*(.6 + run)*(1. - .8*uRim)), a*(core*.95 + halo*(.3 + 2.2*uRim))); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; parent.add(this.mesh);
  }
  /** list: from the ball back to her, { x, y, z, s } with s in metres from the beginning. cut: how many of them there still are, not a whole number */
  draw(list, cut, t, a) {
    const M = this.mesh.material.uniforms; M.uT.value = t; M.uA.value = a; const n = Math.min(this.many, list.length); this.mesh.visible = n > 1; if (n < 2) return; const { p, d, k } = this; for (let i = 0; i < n; i++) { const q = list[i], a_ = list[Math.max(0, i - 1)], b = list[Math.min(n - 1, i + 1)], f = clamp((cut - i) / 9) * smooth(0, 1.5, i + 0.5), w = Math.sin(q.s * 1.7 + t * 1.3) * 0.025; for (const m of [0, 1]) { const o = (i * 2 + m) * 3; p[o] = q.x; p[o + 1] = q.y + w; p[o + 2] = q.z; d[o] = a_.x - b.x; d[o + 1] = a_.y - b.y; d[o + 2] = a_.z - b.z; k[o] = m ? 1 : -1; k[o + 1] = f; k[o + 2] = q.s; } }
    this.geo.setDrawRange(0, (n - 1) * 6); for (const c of ['position', 'along', 'at']) this.geo.attributes[c].needsUpdate = true;
  }
}

export class Thread {
  constructor(game) { this.game = game; const L = (this.level = game.level); this.round = L.round; const lum = L.id === 'market' ? 0.7 : 1.15; this.group = new THREE.Group(); this.ball = makeBall(lum); this.glow = makeGlow(lum * 0.8); this.strand = new Strand(this.group, lum); this.group.add(this.ball, this.glow); this.group.visible = false; L.scene.add(this.group); this.pos = new V(); this.goal = new V(); this.was = new V(); this.list = []; this.mode = null; this.t = 0; this.secrets = (L.hidden?.() || []).map((s) => ({ ...s, silver: true, done: () => !s.when(), marks: () => [s.at()] })); this.dust = [2.4, 1.5, 0.5]; }
  get on() { return this.mode === 'run' || this.mode === 'show'; }

  /** Where to: a secret close by, and the time after that the nearest thing on the list that she has not touched yet. If there is none, any secret, and at last something that still has a little to give */
  #find() { const list = this.#listed(), fresh = list.find((k) => !k.g.play.got), S = this.#secret(), s = this.silver ? null : S.find((k) => k.d < k.g.far); return s || fresh || S[0] || list[0]; }
  #secret() {
    const { level: L, game: G } = this, p = G.player.pos, all = []; for (const g of this.secrets) { if (!g.when() || (g.once && G.noted('th_' + g.id))) continue; const m = this.#mark(g), d = this.#off(m, p); if (d > g.stop + 1 && !(L.lead && Math.abs(m.y - p.y) > 1.5)) all.push({ g, m, d: d + (g.id === this.last ? 400 : 0) }); }
    return all.sort((a, b) => a.d - b.d);
  }
  #listed() {
    const { level: L, game: G } = this, p = G.player.pos, all = [], by = L.lead ? 2.5 : 7; /* on board everything is close together, and what is on another deck begins at the hatch */ for (const g of L.log.goals) { if (g.hidden || g.done()) continue; const m = this.#mark(g); if (!m) continue; const d = this.#off(m, p); if (d < by || (!this.round && m.y < L.heightAt(m.x, m.z) - 1.5)) continue; all.push({ g, m, d: d + (g.id === this.last ? 400 : 0) }); }
    return all.sort((a, b) => a.d - b.d);
  }
  /** Where that is. On the small world also where it lies on the ball, as m.B */
  #mark(g) { return this.round ? this.round.mark(() => (g.at ? g.at() : g.marks()[0])) : g.at ? g.at() : g.marks()[0]; }
  /** How far it is from there, x and z */
  #off(m, p) { return this.round ? this.round.far(m.B, p.x, p.z) : Math.hypot(m.x - p.x, m.z - p.z); }
  /** How far the ball still has to go */
  get #left() { const { pos: b, goal: g } = this; return this.round && this.mode === 'run' ? this.round.far(this.B, b.x, b.z) : Math.hypot(g.x - b.x, g.z - b.z); }
  /** The ground has turned since the last picture: everything back to where it lies. And at the end of it, where that is */
  #turned() { const r = this.round, b = this.pos; if (this.bB) { r.here(this.bB, tmp); b.x = tmp.x; b.z = tmp.z; this.y = tmp.y; } for (const q of this.list) if (q.B) r.here(q.B, q); if (this.route) for (const q of this.route) if (q.B) { r.here(q.B, tmp); q[0] = tmp.x; q[1] = tmp.z; q[2] = tmp.y; } if (this.mode === 'run') r.aim(this.B, this.goal); }
  #keeps() { const r = this.round; this.bB = r.ball(this.pos.x, this.y, this.pos.z); for (const q of this.list) q.B ||= r.ball(q.x, q.y, q.z); if (this.route) for (const q of this.route) q.B ||= r.ball(q[0], q[2], q[1]); }
  #dye(on) { const c = on ? SILVER : GOLD; this.silver = on; this.ball.material.color.setRGB(c[0] / GOLD[0], c[1] / GOLD[1], c[2] / GOLD[2]); for (const m of [this.glow, this.strand.mesh]) { const u = m.material.uniforms; u.uC.value.set(...c); u.uRim.value = on && this.level.id === 'alps' ? 1 : 0; } this.dust = on ? [1.3, 1.8, 2.7] : [2.4, 1.5, 0.5]; }
  /** T. Once more, and it winds itself up again */
  cast() {
    const { level: L, game: G } = this, p = G.player, A = G.audio; if (this.on) { this.#end(); A.tone({ f: 620, f1: 410, t: 0.25, g: 0.05, type: 'triangle', wet: 1 }); return; }
    const no = this.round?.no(); if (no) { G.hud.hint(no, 3); return; } if ((p.host && !p.host.chase) || p.swimming || L.id === 'space' || L.corn?.white.on || L.heightAt(p.pos.x, p.pos.z) - p.pos.y > 1.2) { G.hud.hint('The thread needs open ground to roll on', 3); return; }
    const f = this.#find(); this.#dye(!!f?.g.silver); if (!p.host) p.swat(); (this.silver ? [0, 5, 10, 17] : [0, 7, 12, 19]).forEach((s, i) => A.tone({ f: 392 * 2 ** (s / 12), t: 0.7, g: 0.045, delay: i * 0.08, wet: 1, type: 'triangle' })); this.t = 0; this.list.length = 0; this.s = 0; this.cut = 0; this.fade = 1; this.v = 0; this.cat = 0; this.lost = 0; this.stuck = 0; this.best = 1e9; this.over = 0; this.side = 0; this.route = this.hunt = null; this.tried = this.asked = this.stairs = false; this.behind = 0; this.yaw = p.yaw; this.was.copy(p.pos);
    this.pos.set(p.pos.x + Math.sin(p.yaw) * 0.55, p.pos.y, p.pos.z + Math.cos(p.yaw) * 0.55); this.y = this.pos.y; this.group.visible = true; G.particles.sparkle(tmp.copy(this.pos).setY(this.pos.y + 0.2), 10, this.dust, 0.4);
    if (!f) { this.mode = 'none'; G.hud.hint('The thread finds nothing new in this place', 4); return; } this.mode = 'run'; this.what = f.g; this.B = f.m.B; this.bB = null; this.where = L.lead ? f.m.label : null; /* on board what is on another deck begins at the hatch, and then it says how to go on */ this.last = f.g.id; this.goal.set(f.m.x, f.m.y ?? L.heightAt(f.m.x, f.m.z), f.m.z); this.round?.aim(this.B, this.goal); this.look = 0; const W = L.visitors?.ways; this.field = W ? W.field(this.goal.x, this.goal.z) : null; /* it always says what it leads to. Of a secret only that it is one */ G.hud.hint(this.silver ? 'The thread leads to a secret close by. It stops a few steps short of it' : `The thread leads to: ${f.g.title}`, 5); if (!this.told) { this.told = true; L.later?.(5.5, () => { if (this.on) G.hud.hint('T winds the thread up again', 4); }); }
  }
  #end() { this.mode = 'gone'; this.t = 0; }

  /** The ground it rolls on, steps and low walls included, and never under the sea */
  #floor(x, z, y, up = 0.75) { const g = this.level.physics.ground(x, z, y + up).y, w = this.round ? this.round.sea(x, z) : this.level.tide ? 20 + this.level.tide.y : -1e9; return Math.max(g, w); }
  /** The hill is so steep there that she would slide back down (entities/player.js). Down it may go */
  #steep(x, z, y) { return Math.abs(y - this.level.heightAt(x, z)) < 0.06 && this.level.terrain.normalAt(x, z, tmp).y < 0.64; }
  /** Is something in the way there? Not a door that she only has to walk against: `flap` of a level says { x, z, col, open } about it, and the ball pushes it open as she would */
  #solid(x, y, z, pad) { const d = this.level.flap, own = d?.col.on && Math.hypot(x - d.x, z - d.z) < 1.3; if (own) d.col.on = false; const r = this.level.physics.solid(x, y, z, pad, true); if (own) d.col.on = true; return r; }
  /** Is it in a room, with a roof all over it? Then hopping over things would take it through the roof */
  #room() { const { x, z } = this.pos, ph = this.level.physics; return [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].every(([a, b]) => ph.ceiling(x + a, z + b, this.y + 0.3) < this.y + 5); }
  /** Is the place it leads to on another floor, right over it or under it? Then it needs the stairs */
  #storey(y = this.y) { const g = this.goal, ph = this.level.physics; return g.y - y > 1.6 ? ph.ground(g.x, g.z, g.y + 0.1).y - y > 1.6 : y - g.y > 1.6 && ph.ground(g.x, g.z, y + 0.5).y > g.y + 1.2; }
  /** How far it can go in one direction before something is in the way, up to 2.4 m. `low` is how high the floor is `f` meters on */
  #free(a, f = 0) { const ph = this.level.physics, s = Math.sin(a), c = Math.cos(a); let y = (this.low = this.y), y2 = y; for (const d of [0.4, 0.8, 1.3, 1.8, 2.4]) { const x = this.pos.x + s * d, z = this.pos.z + c * d, g = this.#floor(x, z, y); if (Math.abs(g - y) > 0.95 || g - y2 > 1.15 || this.#solid(x, g + 0.42, z, 0.15) || (g > y - 0.1 && this.#steep(x, z, g)) || this.round?.wet(x, z)) return d; y2 = y; y = g; if (d < f + 0.2) this.low = y; } return 3; }
  /** Which way to go on from here: straight to the place, or round what is in between. On the way to another floor it cuts no corners: at the foot of a stair the short way is the one under the steps. In the market along the lanes that the people walk */
  #way(d) {
    const { pos: b, goal: g } = this, base = Math.atan2(g.x - b.x, g.z - b.z); if (this.over > 0) return base;
    const r = this.route; if (r) { const same = (q) => Math.abs(q[2] - this.y) < 1; while (r.length && Math.hypot(r[0][0] - b.x, r[0][1] - b.z) < (this.stairs ? 0.25 : 0.4) && (r.length > 1 || same(r[0]))) { this.step = r.shift()[2]; this.slow = 0; } if (r.length) { let k = Math.min(5, r.length - 1), a = 0; for (; k >= 0; k--) { a = Math.atan2(r[k][0] - b.x, r[k][1] - b.z); if (!k) break; const f = Math.hypot(r[k][0] - b.x, r[k][1] - b.z); if (this.stairs && r.slice(0, k).some((q) => Math.abs((q[0] - b.x) * Math.cos(a) - (q[1] - b.z) * Math.sin(a)) > 0.3)) continue; if (f < 2.8 && same(r[k]) && this.#free(a, f) >= f + 0.1 && Math.abs(this.low - r[k][2]) < 0.75) break; } if (k) { this.step = r.splice(0, k).at(-1)[2]; this.slow = 0; } this.side = 0; return a; } this.route = null; this.best = d; this.stuck = 0; this.tried = false; }
    if (this.field && d > 1.4 && this.level.visitors.ways.down(this.field, b.x, b.z, way)) { const a = Math.atan2(way.x, way.z); if (this.#free(a) > 0.6) return a; } /* else she is in a hut, and it has to get out of there first */
    let best = base, bs = 1e9; for (const o of TURN) { const free = this.#free(base + o); if (free < 0.8 && d > 1) continue; const s = Math.abs(o) + (3 - free) * 0.45 + 0.3 * Math.abs(wrapAngle(base + o - this.yaw)) + (o && this.side && Math.sign(o) !== this.side ? 0.7 : 0); if (s < bs) { bs = s; best = base + o; } if (!o && free >= 3) break; }
    if (bs > 1e8) this.stuck += 1; this.side = Math.abs(wrapAngle(best - base)) > 0.1 ? Math.sign(wrapAngle(best - base)) : 0; return best;
  }

  /** A way round, if it has not come any closer for a while: on squares of half a meter, as many of them in each picture as fit into 4 ms, up to where the goal is or as far as this map goes. Up no higher than onto a counter, down a little more, and through water only if it has to be. `stairs`: it has to come out on the floor where the goal is, so what lies over one another counts by itself, in layers of a meter. If there is none, once more past what she can jump up on and through narrow doors, where it need not stay in the middle of a square. Gives back the places it leads by, or nothing */
  *#search(stairs) { return (yield* this.#paths(stairs, false)) || (yield* this.#paths(stairs, true)); }
  *#paths(stairs, jump) {
    const C = 0.5, M = 56, W = 2 * M + 1, Q = W * W, { pos: b, goal: g } = this, I = stairs ? Math.round((g.x - b.x) / 2 / C) : 0, J = stairs ? Math.round((g.z - b.z) / 2 / C) : 0, x0 = b.x + I * C, z0 = b.z + J * C /* the middle of the squares: she herself, or halfway there */, ph = this.level.physics, stop = Math.max(0.9, (this.what.stop || 0) - 0.2), many = stairs ? 9 : 1, low = Math.min(this.y, g.y) - 1.5, key = (i, j, y) => j * W + i + (stairs ? Q * clamp(Math.floor(y - low), 0, many - 1) : 0), all = () => new Float32Array(Q * many), cost = all().fill(1e9), from = new Int32Array(Q * many).fill(-1), high = all(), rise = all(), px = all(), pz = all(), open = [], off = (x, z) => Math.hypot(x - g.x, z - g.z); let q = 0, n = 0, end = -1, t0 = performance.now();
    // How high the ground is costs the most on Salt Cay, and it is asked for again and again: here each place only once, and `real` is put back whenever it lets go
    const memo = new Map(), real = ph.heightAt, quick = (x, z) => { const m = x * 1e5 + z; let y = memo.get(m); if (y === undefined) memo.set(m, (y = real(x, z))); return y; }, hill = new Int8Array(Q), steep = (to, x, z, y) => { if (!hill[to % Q]) hill[to % Q] = this.level.terrain.normalAt(x, z, tmp).y < 0.64 ? 2 : 1; return hill[to % Q] > 1 && Math.abs(y - quick(x, z)) < 0.06; }; ph.heightAt = quick;
    const wall = (x, y, z) => this.#solid(x, y + 0.42, z, 0.2) && (!jump || this.#solid(x, y + 1.3, z, 0.2) || this.#solid(x, y + 0.42, z, 0.12));
    /* Upstairs it keeps away from where she would fall down: the opening of the stair, a floor without a railing */ const edge = (x, y, z) => y - quick(x, z) > 1 && EDGE.some(([a, e]) => ph.ground(x + a, z + e, y + 0.3).y < y - 1);
    const put = (i, j, x, y, z, c, p, up = 0) => { const k = key(i, j, y); if (c > cost[k] - 1e-3) return; cost[k] = c; from[k] = p; high[k] = y; rise[k] = up; px[k] = x; pz[k] = z; const o = Math.floor((c + off(x, z)) * 4); (open[o] ||= []).push([k, c]); q = Math.min(q, o); }; put(M - I, M - J, b.x, this.y, b.z, 0, -1);
    for (q = 0; q < open.length;) {
      const l = open[q]; if (!l?.length) { q++; continue; } const [k, c] = l.pop(); if (c > cost[k] + 1e-3) continue; const i = k % Q % W, j = ((k % Q) - i) / W, h = high[k], rim = !i || !j || i === W - 1 || j === W - 1; if ((off(px[k], pz[k]) < stop && (!stairs || !this.#storey(h))) || (rim && !stairs)) { end = k; break; } if (rim) continue; if (++n > (stairs ? 18000 : 7000)) break; if (n % 16 === 0 && performance.now() - t0 > 4) { ph.heightAt = real; yield; ph.heightAt = quick; t0 = performance.now(); }
      for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) {
        if (!u && !v) continue; const far = c + C * Math.hypot(u, v); const to = k + v * W + u; if (far > cost[to] - 1e-3 && (!stairs || Math.abs(high[to] - h) < 0.3)) continue;
        for (const [a, e] of jump ? NUDGE : NUDGE1) {
          const x = x0 + (i + u - M) * C + a, z = z0 + (j + v - M) * C + e, y = this.#floor(x, z, h, 1.15), up = y - h; if (stairs && far > cost[key(i + u, j + v, y)] - 1e-3) continue; if (up + Math.max(0, rise[k]) > (jump ? 1.4 : 1.15) || up < -3 || (up > 0.45 && ph.ceiling(px[k], pz[k], h + 0.3) < y + 0.5) || wall(x, y, z) || (up > -0.1 && steep(to, x, z, y)) || ((u && v) || jump ? wall((x + px[k]) / 2, y, (z + pz[k]) / 2) : this.#solid((x + px[k]) / 2, Math.max(y, h) + 0.42, (z + pz[k]) / 2, 0.06) /* a thin wall fits in between two squares */)) continue;
          put(i + u, j + v, x, y, z, far + C * Math.hypot(u, v) * (y - ph.ground(x, z, y + 0.1).y > 0.3 ? (this.round ? 60 : 4) : 0) + Math.abs(up) * (up > 0.6 ? 4 : 1) + (stairs && u && v && up > 0.15 ? 0.6 : 0) /* onto a stair from the front */ + (stairs && edge(x, y, z) ? 0.5 : 0), k, up); break;
        }
      }
    }
    ph.heightAt = real; if (end < 0) return null; const way = []; for (let k = end; k >= 0; k = from[k]) way.unshift([px[k], pz[k], high[k]]); return way;
  }

  update(dt) {
    if (!this.mode) return; const { game: G, level: L, pos: b, goal: g } = this, p = G.player, run = this.mode === 'run', t = (this.t += dt); if (this.round) this.#turned(); this.time = (this.time || 0) + dt; if (dt > 0) this.cat = damp(this.cat, Math.min(70, Math.hypot(p.pos.x - this.was.x, p.pos.z - this.was.z) / dt), 5, dt); this.was.copy(p.pos); let size = smooth(0, 0.35, t);
    if (run) {
      // Animals walk about, and so does what it leads to
      if ((this.look -= dt) < 0) { this.look = 0.6; if (this.what.done() || this.what.hidden) { this.#end(); return; } const m = this.#mark(this.what.at ? { at: () => this.what.marks()[0] } : this.what); if (this.round) { if (m && m.B.distanceTo(this.B) < 9) this.B = m.B; } else if (m && Math.hypot(m.x - g.x, m.z - g.z) < 9) { if (this.field && Math.hypot(m.x - g.x, m.z - g.z) > 0.6) this.field = L.visitors.ways.field(m.x, m.z); g.set(m.x, m.y ?? L.heightAt(m.x, m.z), m.z); } }
      const near = this.what.stop || 0, d = this.#left, far = Math.hypot(b.x - p.pos.x, b.z - p.pos.z, this.stairs ? this.y - p.pos.y : 0), lead = 3.4 + this.cat * 0.55, gap = this.stairs ? Math.max(far, this.behind * 0.7) : far /* a stair and back again is a long way, even if it ends right over her */, want = this.hunt ? 0 : gap < lead ? Math.max(3.2, this.cat * 1.35 + 0.8) : gap < lead + 2 ? this.cat * 0.9 : 0; this.v = damp(this.v, want, 6, dt);
      if (far > 45 + this.cat * 2) { this.#end(); return; } this.lost = far > lead + 8 ? this.lost + dt : 0; if (this.lost > 25) { this.#end(); return; }
      let left = this.v * dt; while (left > 1e-4 && (d > 0.02 || this.route)) { const s = Math.min(left, 0.25); left -= s; const D = this.#left; if (D < Math.max(0.9, this.y - g.y < 2.2 ? near - 0.2 : 0) && !this.route?.length) break; const a = this.#way(D); this.yaw += wrapAngle(a - this.yaw) * (this.field ? 0.5 : 0.7); this.#roll(Math.sin(this.yaw) * s, Math.cos(this.yaw) * s, s); this.over = Math.max(0, this.over - s); }
      const flap = L.flap; if (flap?.col.on && Math.hypot(flap.x - b.x, flap.z - b.z) < 1) flap.open();
      // Not a step closer for a while: then it looks for a way round, and if there is none it hops over whatever is in the way
      const D = this.#left, low = this.y - g.y < 2.2 || D < 1.1; /* over a roof it is not there yet */ if (this.route) { if (this.v > 0.6 && (this.slow += dt) > 3) { this.route = null; this.over = 6; } } else if (D < this.best - 0.4) { this.best = D; this.stuck = 0; this.tried = false; } else if (this.v > 0.6) this.stuck += dt;
      const there = D < Math.max(1.1, near); if (D < 14 && !this.asked && !this.route && !this.hunt && !this.over) { this.asked = true; if ((this.stairs = this.#storey())) this.hunt = this.#search(true); }
      if ((this.stuck > 1.2 && !this.tried && !this.over) || this.hunt) { const r = (this.hunt ||= this.#search()).next(); if (r.done) { this.hunt = null; this.tried = true; this.slow = 0; this.route = r.value; this.step = this.y; } } if (this.stuck > 3.5) { if (this.#room()) { this.#end(); G.hud.hint('The thread can\u2019t find a way out of here', 3); return; } this.stuck = 0; this.best = D; this.over = 6; this.tried = false; } if (low && !(this.stairs && (this.route?.length || this.hunt)) && (there || (D < Math.max(3.2, near + 2) && this.stuck > (this.silver ? 3 : 0.8) && !this.route && !this.hunt))) { this.mode = 'show'; this.t = 0; this.from = b.clone(); this.from.y = this.y; if (this.silver) { g.set(b.x, this.y + 0.3, b.z); if (this.what.once) G.note('th_' + this.what.id); } }
    } else if (this.mode === 'show') { // there it is: the ball goes up to it and comes apart
      const k = smooth(0, 0.9, t), y = g.y + 0.25; b.set(this.from.x + (g.x - this.from.x) * k * 0.8, 0, this.from.z + (g.z - this.from.z) * k * 0.8); this.y = this.from.y + (y - this.from.y) * k + Math.sin(k * Math.PI) * 0.35; this.ball.rotation.y += dt * 9; if (t > 1) { tmp.set(b.x, this.y + 0.17, b.z); G.particles.sparkle(tmp, 34, this.dust, 0.8); (this.silver ? [12, 17, 22, 24] : [12, 16, 19, 24]).forEach((s, i) => G.audio.tone({ f: 392 * 2 ** (s / 12), t: 0.9, g: 0.04, delay: i * 0.07, wet: 1, type: 'triangle' })); G.hud.hint(this.silver ? 'Something is hidden close to here' : this.where && this.where !== this.what.title ? `${this.what.title}. ${this.where}` : this.what.title, 5); this.#end(); this.flash = true; }
    } else if (this.mode === 'none') { this.ball.rotation.y += dt * 5; if (t > 2.4) this.#end(); }
    if (this.mode === 'gone') { size = this.flash ? 0 : 1 - smooth(0, 0.35, t); this.fade = 1 - smooth(0.2, 1.8, t); if (t > 1.9) { this.mode = null; this.flash = false; this.group.visible = false; return; } }
    const bob = Math.sin(this.time * 3.1) * 0.02; this.fly = damp(this.fly ?? 0, this.over > 0 ? 1 : 0, 5, dt); this.ball.position.set(b.x, this.y + 0.16 + bob, b.z); this.glow.position.copy(this.ball.position); this.ball.scale.setScalar(Math.max(0.0001, HIGH * size)); this.glow.scale.setScalar(0.62 + 0.05 * Math.sin(this.time * 4.3)); this.glow.material.uniforms.uA.value = 0.75 * size;
    if (this.round) this.#keeps(); this.#thread(p, dt); if ((this.spark = (this.spark || 0) - dt) < 0 && size > 0.5) { this.spark = 0.09; const r = () => Math.random() - 0.5; G.particles.emit({ x: b.x + r() * 0.16, y: this.y + 0.16 + r() * 0.16, z: b.z + r() * 0.16, vx: r() * 0.3, vy: 0.15 + Math.random() * 0.25, vz: r() * 0.3, life: 0.5 + Math.random() * 0.5, size: 0.022, r: this.dust[0], gr: this.dust[1], b: this.dust[2], a: 0.9 }); }
  }
  #roll(x, z, s) { const b = this.pos, r = this.route?.[0], h = r ? Math.min(this.y, r[2]) : -1e9, from = r && r[2] > this.step ? Math.max(this.y, this.step) : this.y /* it climbs softly, so on high steps it is still lower than the last one */; b.x += x; b.z += z; let y = this.over > 0 ? this.level.physics.ground(b.x, b.z, 1e4).y : this.#floor(b.x, b.z, from, this.route ? 1.15 : 0.75); if (y < h - 0.6) y = h; /* a gap between two boards */ this.y += (y - this.y) * (1 - Math.exp(-(this.over > 0 ? 3 : 9) * s)); if (this.y < y - 0.05 && !this.over) this.y = y - 0.05; this.ball.rotateOnWorldAxis(axis.set(z, 0, -x).normalize(), s / HIGH / 1.6); this.s += s; const l = this.list[0]; if (!l || this.s - l.s > STEP) { this.list.unshift({ x: b.x, y: this.y + 0.1, z: b.z, s: this.s }); if (this.list.length > N) this.list.pop(); this.cut = Math.min(this.cut + 1, N); } }
  /** What she has already followed goes away behind her. The height counts too: under a stair it is not the part that lies on the steps above her */
  #thread(p, dt) {
    const l = this.list; let near = l.length, bd = 1e9; for (let i = 0; i < l.length; i++) { const d = (l[i].x - p.pos.x) ** 2 + (l[i].z - p.pos.z) ** 2 + 4 * (l[i].y - p.pos.y) ** 2; if (d < bd) { bd = d; near = i; } } this.behind = near < l.length ? near * STEP : 0; const want = Math.min(l.length + 2, bd < 6 ? near + 6 : l.length + 2); this.cut = this.cut > want ? Math.max(want, this.cut - dt * (14 + this.cat * 5)) : Math.min(want, this.cut + dt * 20); while (l.length > 2 && l.length > this.cut + 3) l.pop(); this.strand.draw([{ x: this.pos.x, y: this.y + 0.13, z: this.pos.z, s: this.s }, ...l], this.cut, this.time, this.fade);
  }
}
