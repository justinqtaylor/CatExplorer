import * as THREE from 'three';
import { TIGHT, WIDE } from '../../entities/bubble.js';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { Jets } from './jets.js';
import { Tease } from './tease.js';

// Her buddies out here. The fox pup and Kevin float in the bubble with her, the lizard holds on to her back as always, and the robot needs no air: it flies along on its own thrusters, see jets.js.
// Nobody has any weight, so nobody stands anywhere. Everybody has a place in the bubble (PLACES), drifts about near it, turns slowly and paddles now and then. The bubble is as large as those who are in it need, and where it is narrow they roll up beside her.
// Whoever is in there is a handful of balls, on the bones: balls of two animals push each other away, and the skin of the bubble pushes them back in. So nobody touches anybody, however fast she turns.

const V = THREE.Vector3, Q = THREE.Quaternion, UP = new V(0, 1, 0), a = new V(), b = new V(), f = new V(), n = new V(), t3 = new V(), q = new Q(), q2 = new Q(), E = new THREE.Euler(0, 0, 0, 'YXZ'), rnd = (x, y) => x + (y - x) * Math.random();
/**
 * Who floats where. Seen from the middle of the bubble: x to her left, y up, z the way she looks. `wide`: how large the bubble is in the open. `round`: how small it can get as a ball. Where it is still narrower than that it is drawn out by `row` to both sides, and only `tight` thick.
 * For each: `at` in the open, `turn` which way it looks from there, `in` and `round` the same where it is tight, `line`: where in the row, `play`: how far it drifts about
 */
export const PLACES = {
  '': { wide: WIDE, round: TIGHT, tight: TIGHT, row: 0, cat: { at: [0, 0, 0], in: [0, 0, 0], line: 0 } },
  pup: { wide: 0.82, round: 0.56, tight: 0.45, row: 0.24, cat: { at: [0.17, -0.1, 0], in: [0.09, -0.02, -0.02], line: 0.17 }, pup: { at: [-0.36, 0.26, 0.04], turn: 0.5, in: [-0.27, 0.14, 0.08], round: 0.6, line: -0.37, play: 0.07 } },
  kevin: { wide: 0.98, round: 0.72, tight: 0.46, row: 0.34, cat: { at: [0.33, 0.1, 0.06], in: [0.02, 0.16, 0], line: 0.29 }, kevin: { at: [-0.36, -0.08, -0.04], turn: 0.3, in: [0, -0.32, 0.02], round: 1.2, line: -0.40, play: 0.05 } },
  'pup,kevin': { wide: 1.02, round: 0.76, tight: 0.46, row: 0.56, cat: { at: [0.36, -0.06, 0.06], in: [0.02, 0.14, -0.04], line: 0.07 }, kevin: { at: [-0.4, -0.2, -0.02], turn: 0.3, in: [0, -0.35, 0], round: 1.2, line: -0.63, play: 0.05 }, pup: { at: [-0.02, 0.5, 0.02], turn: -0.5, in: [-0.05, 0.2, 0.42], round: 0.4, line: 0.68, play: 0.07 } },
};
/** The balls each of them is made of: [bone, where on it, radius], in the animal's own measures. `mid`: its middle, around which it turns, in meters over its feet. `size`: how large it is drawn */
const SHAPES = {
  cat: { size: 1, balls: [['chest', [0, 0, 0.05], 0.12], ['hips', [0, 0, 0], 0.12], ['head', [0, 0.02, 0.06], 0.13], ['fFootL', [0, 0, 0], 0.05], ['fFootR', [0, 0, 0], 0.05], ['hFootL', [0, 0, 0], 0.05], ['hFootR', [0, 0, 0], 0.05], ['tail4', [0, 0, 0], 0.05], ['tail8', [0, 0, 0], 0.05]] },
  kevin: { mid: [0, 0.38, 0.0], balls: [['body', [0, 0, 0.02], 0.17], ['waist', [0, 0, 0], 0.15], ['hips', [0, 0, 0], 0.15], ['head', [0, 0.02, 0.05], 0.17], ['fl3', [0, -0.03, 0.01], 0.07], ['fr3', [0, -0.03, 0.01], 0.07], ['bl3', [0, -0.03, 0.01], 0.085], ['br3', [0, -0.03, 0.01], 0.085], ['t2', [0, 0, 0], 0.1], ['t4', [0, 0, -0.04], 0.12], ['earl2', [0, 0, 0], 0.1], ['earr2', [0, 0, 0], 0.1]] },
  pup: { mid: [0, 0.19, 0.0], balls: [['body', [0, 0, 0], 0.07], ['hips', [0, 0, 0], 0.07], ['head', [0, 0.04, 0.05], 0.085], ['fl3', [0, 0, 0], 0.03], ['fr3', [0, 0, 0], 0.03], ['bl3', [0, 0, 0], 0.03], ['br3', [0, 0, 0], 0.03], ['t3', [0, 0, 0], 0.04], ['t6', [0, 0, 0], 0.04]] },
};
/** How much air stays between two of them, and between them and the skin */
const APART = 0.08, SKIN = 0.045;
/** Where she lies down they curl up beside her: how far from her, x to the side, y up from the ground she lies on, z the way she looks, and how they are turned */
const NAP = { '': {}, pup: { pup: [-0.27, -0.02, 0.05, 1.9] }, kevin: { kevin: [-0.43, 0.02, -0.02, 1.5] }, 'pup,kevin': { kevin: [-0.43, 0.02, -0.02, 1.5], pup: [0.27, -0.02, 0.06, -1.9] } };

/** One of them. p: where its middle is, seen from the middle of the bubble, v: how fast it goes, q: how it lies in the air, w: how fast it turns */
class Rider {
  constructor(k, buddy, bones) { this.k = k; this.b = buddy; this.shape = SHAPES[k]; this.p = new V(); this.v = new V(); this.q = new Q(); this.w = new V(); this.t = rnd(0, 60); this.look = new V(); this.eye = new V(); this.at = 0; this.stroke = 0; this.strokeT = rnd(1, 4); this.paddle = 0; this.roll = 0; this.rollT = rnd(12, 26); this.how = {}; this.mid = this.shape.mid && new V(...this.shape.mid); this.balls = this.shape.balls.filter(([o]) => bones[o]).map(([o, at, r]) => ({ o: bones[o], at: new V(...at), r, c: new V() })); }
  /** Where its balls are now, seen from the middle of the bubble c */
  feel(c) { for (const k of this.balls) k.c.copy(k.at).applyMatrix4(k.o.matrixWorld).sub(c); }
}

export class Company {
  constructor(walk) { this.walk = walk; this.level = walk.level; this.game = walk.game; this.list = []; /* the way she looks, and the way their places lie */ this.K = new Q(); this.S = new Q(); /* and how far their places lean over with the view, so that nobody is in front of her when it looks up or down */ this.T = new Q(); this.up = new V(0, 1, 0); this.was = new V(); this.acc = new V(); this.seat = new V(); this.back = new V(); /* which side of her they are on: 1 as in PLACES, -1 the other way round */ this.half = this.side = 1; this.on = false; this.jets = new Jets(this); this.tease = new Tease(this); }
  get float() { return this.walk.float; }
  get key() { return ['pup', 'kevin'].filter((k) => this.list.some((r) => r.k === k)).join(); }
  get place() { return PLACES[this.key]; }
  /** What throws a shadow is drawn a second time with a plain material, as WebGLShadowMap has it. These shaders are made beforehand, so that nothing stops when it gets light again out there */
  prime() {
    const G = this.game, R = G.renderer, own = [], skins = new Set(), made = (this.plain ||= []), was = R.getRenderTarget(), L = [this.level.tern.outside, ...['pup', 'kevin', 'robot', 'anole'].map((k) => G[k]?.group)].filter(Boolean); R.setRenderTarget(G.composer?.renderTarget1 ?? null); for (const g of L) {
      g.traverse((o) => { const m = o.material; if (m) for (const x of [m].flat()) for (const t of [x.map, x.normalMap, x.roughnessMap, x.aoMap, x.emissiveMap]) if (t?.isTexture && t.image) skins.add(t); if (!o.isMesh || !o.castShadow || Array.isArray(m) || own.some(([k]) => k === o)) return; own.push([o, m]); if (o.customDepthMaterial) { o.material = o.customDepthMaterial; return; } const side = m.shadowSide ?? [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide][m.side]; let d = made.find((k) => k.side === side && k.map === m.map && k.alphaMap === m.alphaMap && k.alphaTest === m.alphaTest); if (!d) made.push((d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side, map: m.map, alphaMap: m.alphaMap, alphaTest: m.alphaTest }))); o.material = d; });
      R.compileAsync(g, G.camera, this.level.scene).catch(() => {});
    } for (const [o, m] of own) o.material = m; R.setRenderTarget(was); let t = 0; for (const s of skins) this.level.later((t += 0.12), () => R.initTexture(s)); /* and their pictures go to the graphics card, one after the other */
  }
  /** She goes out. It is dark: everybody is in place already when it gets light again */
  start() { const F = this.float; this.on = true; this.list.length = 0; this.cat = this.model = null; this.#yaw(this.K); this.S.copy(this.K); this.was.copy(F.v); this.acc.set(0, 0, 0); this.half = this.side = 1; this.dark = true; this.#who(); this.dark = false; F.size = F.wide; this.game.buddies.update = (dt) => this.update(dt); for (const o of shared.uPals.value) o.w = 0; this.jets.start(); this.tease.start(); this.update(1 / 60); }
  /** And in again: from here on they are where they always are on the shuttle */
  end() { if (!this.on) return; this.on = false; delete this.game.buddies.update; const F = this.float; F.wide = WIDE; F.round = F.tight = TIGHT; F.row = F.long = 0; F.seat.set(0, 0, 0); for (const r of this.list) this.#rest(r.b); this.list.length = 0; this.tease.stop(); this.jets.end(); }
  #rest(o) { o.group.visible = false; o.group.rotation.set(0, 0, 0); if (o.on) o.join(0.9); }
  #yaw(out) { f.set(0, 0, 1).applyQuaternion(this.float.Q); return out.setFromAxisAngle(UP, Math.atan2(f.x, f.z)); }

  /** Who is with her. Somebody may be called or sent home on the pause screen while she is out here */
  #who() {
    const G = this.game, F = this.float; for (const k of ['pup', 'kevin']) {
      const o = G[k], i = this.list.findIndex((r) => r.k === k); if (o?.on && i < 0) { /* not where it is narrow: there he has to wait */ const P = PLACES[['pup', 'kevin'].filter((x) => x === k || this.list.some((r) => r.k === x)).join()]; if (!this.dark && this.walk.room < P.round + 0.12) continue; this.#join(k, o); }
      else if (i >= 0 && !o.on) { this.#pop(o); o.bye = false; o.job = null; o.group.visible = false; this.list.splice(i, 1); }
    }
    const P = this.place; F.wide = P.wide; F.round = P.round; F.tight = P.tight; F.row = P.row;
  }
  #join(k, o) {
    const r = new Rider(k, o, k === 'kevin' ? o.dog.b : o.fox.b); this.list.push(r); o.job = o.play = null; o.bye = o.far = o.loose = false; o.gone = 0; if (o.act) o.act = null; const s = this.place[k]; r.p.fromArray(s.at).applyQuaternion(this.K); r.q.copy(this.K).multiply(q.setFromAxisAngle(UP, s.turn)); this.#eyes(r, true); r.look.copy(r.eye); r.fresh = true; o.group.visible = true; if (k === 'kevin') o.dog.settle();
    this.#show(r, 0.05); if (!this.dark) this.#pop(o);
  }
  #pop(o) { this.game.particles.sparkle(a.copy(o.group.position).setY(o.group.position.y + 0.2), 8, undefined, 0.3); if (o.on) o.hello(0.6); }

  /** Everything after her: she has been put where she is, and the camera as well */
  update(dt) {
    const F = this.float, c = F.c, G = this.game, p = G.player; if (!this.on) return; this.#who(); if (dt <= 0) return; dt = Math.min(dt, 0.05);
    // The bubble starts and stops, and the air takes them along a little later
    a.copy(F.v).sub(this.was).divideScalar(dt).clampLength(0, 9); this.was.copy(F.v); this.acc.lerp(a, 1 - Math.exp(-6 * dt)); this.#yaw(q); this.K.slerp(q, 1 - Math.exp(-5 * dt)); /* when she turns right round, nobody has to change sides: their places are the same seen from behind, only the other way about */ if (Math.abs(this.S.dot(q)) < 0.64) { q2.setFromAxisAngle(UP, Math.PI); this.S.multiply(q2); } if (this.S.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); this.S.slerp(q, 1 - Math.exp(-3.4 * dt)); this.up.set(0, 1, 0).applyQuaternion(G.camera.quaternion); q.setFromUnitVectors(UP, this.up); this.T.slerp(q, 1 - Math.exp(-3 * dt));
    if (this.model !== p.model) { this.model = p.model; this.cat = new Rider('cat', null, p.model.bones); } const C = this.cat, P = this.place, open = (this.open = this.list.length ? smooth(0.2, 0.75, (F.size - F.round) / (F.wide - F.round)) : 1); this.thin = F.row ? clamp(F.long / F.row) : 0;
    // In front of a window, or of anything else she wants to see, they float on the other side of her
    const eye = (this.eye = this.walk.eye); if (eye && this.list.length) { b.copy(G.camera.position).sub(c); a.copy(eye).sub(c).sub(b); const k = clamp(-b.dot(a) / (a.lengthSq() || 1), 0, 1); b.addScaledVector(a, k); a.set(1, 0, 0).applyQuaternion(this.S); const x = b.dot(a), l = this.list.find((r) => r.k === 'kevin') || this.list[0], own = P[l.k].at[0]; if (Math.abs(x) > 0.18) this.half = x * own > 0 ? -1 : 1; } this.side = damp(this.side, this.half, 2.2, dt);
    this.nap = damp(this.nap || 0, this.walk.does && this.level.around?.lies ? 1 : 0, 1.5, dt); if (this.nap < 0.004) this.nap = 0;
    // Her own place moves over to make room for them
    t3.fromArray(P.cat.in).lerp(b.fromArray(P.cat.at), open); t3.x *= this.side; t3.applyQuaternion(this.S).applyQuaternion(this.T).lerp(b.copy(F.way).multiplyScalar(P.cat.line), this.thin); { const T = this.tease; /* while Kevin turns about she makes a little more room */ if (T.r?.k === 'kevin') t3.addScaledVector(a.copy(t3).sub(T.r.p).normalize(), 0.12 * T.k); } this.seat.lerp(t3, 1 - Math.exp(-(open < 0.8 ? 7 : 2.2) * dt)); F.seat.copy(this.seat); p.model.group.updateMatrixWorld(true); C.feel(c);
    const s = G.input.hit('meow') && G.state === 'play'; if (s) this.call = 0.5; if (this.call > 0 && (this.call -= dt) <= 0) this.#answer();
    { const r = this.list.find((k) => k.k === 'kevin') || this.list[0]; if (r) { F.tail.copy(this.up).multiplyScalar(r.k === 'kevin' ? -0.8 : -0.4).add(r.p); } }
    this.met = (this.met ?? rnd(6, 20)) - dt; this.tease.update(dt); for (const r of this.list) { if (r.hello > 0 && (r.hello -= dt) <= 0 && r.live === 'robot' && G.state === 'play') { this.jets.greet(a.copy(r.p).add(c)); if (r.k === 'kevin') r.b.hello(0.45); else r.b.yip(0.4); } this.#move(r, dt, open, P[r.k]); this.#show(r, dt); }
    this.#lizard(dt); this.jets.update(dt);
  }
  /** M: whoever is with her says something, too */
  #answer() { this.jets.answer(); let k = 0; for (const r of this.list) { const o = r.b; if (!k++) { if (r.k === 'kevin') { if (!(o.fear > 0)) o.hello(1); } else o.yip(0.9); } r.look.copy(this.game.player.pos).y += 0.35; r.at = 2.5; r.strokeT = 0; } }
  #lizard(dt) { const o = this.game.anole; if (!o) return; o.wait = 3; if (!o.on && o.group.visible) { this.#pop(o); o.group.visible = false; o.mode = 'free'; return; } if (o.on && o.mode !== 'ride' && o.mode !== 'lent') o.ride(); o.update(dt); }

  #move(r, dt, open, s) {
    const t = (r.t += dt), F = this.float, R = F.size, { p, v, w } = r, small = r.k === 'pup' ? 1.5 : 1, play = s.play * lerp(0.25, 1, open);
    // Where it wants to be
    a.fromArray(s.in).lerp(b.fromArray(s.at), open); a.x *= this.side; a.x += Math.sin(t * 0.31) * play; a.y += Math.sin(t * 0.43 + 1) * play; a.z += Math.sin(t * 0.26 + 2) * play * 1.3; a.applyQuaternion(this.S).applyQuaternion(this.T).lerp(b.copy(F.way).multiplyScalar(s.line), this.thin).addScaledVector(this.acc, -0.022 * open); const nap = this.nap, bed = nap && (this.level.around?.beds /* a place to lie that is laid out differently, see outside/hand.js */ || NAP[this.key])[r.k]; if (bed) a.lerp(b.set(bed[0] * this.side, bed[1], bed[2]).applyQuaternion(F.Q).add(this.cat.balls[0].c), nap); const T = this.tease.of(r); /* it plays with the orb */ if (T) a.lerp(b.copy(T.to).multiplyScalar(R - T.reach), T.k * T.goes); a.sub(p); const far = a.length(); v.addScaledVector(a, (open < 0.8 ? 46 : 9) * dt); v.multiplyScalar(Math.exp(-(open < 0.8 ? 9 : 3.4) * dt));
    // Out of the way when the camera has to be close and looks at her past it
    { const cam = this.game.camera.position; a.copy(F.c).add(F.seat).sub(cam); const l = a.length(); if (l < 2.6 && l > 0.1) { n.copy(p).add(F.c).sub(cam); const k = clamp(n.dot(a) / (l * l), 0, 1); if (k > 0.05 && k < 0.95) { n.addScaledVector(a, -k); const d = n.length(); if (d > 1e-3 && d < 0.42) v.addScaledVector(n, ((0.42 - d) / d) * 30 * smooth(2.6, 1.8, l) * dt); } } }
    if (this.eye) { const cam = this.game.camera.position; a.copy(this.eye).sub(cam); n.copy(p).add(F.c).sub(cam); const k = clamp(n.dot(a) / (a.lengthSq() || 1), 0, 1), wide = r.k === 'kevin' ? 0.55 : 0.34; if (k > 0.05) { n.addScaledVector(a, -k); const d = n.length(); if (d > 1e-3 && d < wide) v.addScaledVector(n, ((wide - d) / d) * 16 * dt); } }
    // How it wants to lie: it looks about the way she goes, and turns this way and that. Once in a while all the way around its long axis
    if ((r.rollT -= dt) < 0) { if (open > 0.95 && !r.roll) r.roll = Math.random() < 0.5 ? 1e-3 : -1e-3; r.rollT = rnd(24, 50) / small; } if (r.roll) { r.roll += Math.sign(r.roll) * dt * 0.8 * small; if (Math.abs(r.roll) >= Math.PI * 2) r.roll = 0; }
    let turn = s.turn, sway = 0.55; if (this.eye) { /* it turns to what she looks at */ a.copy(this.eye).sub(F.c).sub(p); f.set(0, 0, 1).applyQuaternion(this.K); turn = wrapAngle(Math.atan2(a.x, a.z) - Math.atan2(f.x, f.z)); sway = 0.25; } r.turn = r.turn === undefined ? turn : dampAngle(r.turn, turn, 2, dt);
    E.set(Math.sin(t * 0.37 + 1) * 0.24 * open, lerp(s.round, r.turn, open) + Math.sin(t * 0.21) * sway * open, Math.sin(t * 0.29 + 2) * 0.32 * open + r.roll); q.copy(this.K).multiply(q2.setFromEuler(E)); if (bed) q.slerp(q2.setFromAxisAngle(UP, bed[3] * this.side).premultiply(F.Q), nap); if (T) q.slerp(T.face(r, q2), T.k); const quick = open < 0.8 || T; q2.copy(r.q).invert().premultiply(q); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w); w.addScaledVector(a.set(q2.x, q2.y, q2.z), (quick ? 46 : 7) * dt); w.multiplyScalar(Math.exp(-(quick ? 8 : 3) * dt));
    // Its balls against hers, against those of the other one, and against the skin
    let deep = 0, out = 0; const push = (k, d, gap) => { const e = gap - d; if (e <= 0) return; v.addScaledVector(n, e * 75 * dt); w.addScaledVector(b.copy(k.c).sub(p).cross(n), e * 130 * dt); if (e > gap * 0.7 && e > deep) { deep = e; t3.copy(n).multiplyScalar(e - gap * 0.7); } };
    r.feel(this.float.c); for (const k of r.balls) { n.copy(F.way).multiplyScalar(clamp(k.c.dot(F.way), -F.long, F.long)).sub(k.c); const l = n.length(); if (l > 1e-3) { n.divideScalar(l); push(k, R - l - k.r, SKIN); if (l + k.r - R > out) { out = l + k.r - R; this.back.copy(n); } } for (const o of [this.cat, ...this.list]) if (o !== r) for (const m of o.balls) { n.copy(k.c).sub(m.c); const d = n.length() || 1e-3; n.divideScalar(d); push(k, d - k.r - m.r, lerp(APART, 0.015, nap)); } }
    v.clampLength(0, 4); w.clampLength(0, 5); p.addScaledVector(v, dt); if (deep) p.addScaledVector(t3, 1 - Math.exp(-14 * dt)); if (out) p.addScaledVector(this.back, out * (1 - Math.exp(-30 * dt))); /* the skin comes first */ const l = w.length(); if (l > 1e-5) r.q.premultiply(q.setFromAxisAngle(n.copy(w).divideScalar(l), l * dt)).normalize();
    // Its legs: a few strokes every now and then, more of them when it has to catch up, and Kevin helps her paddle
    if ((r.strokeT -= dt) < 0) { r.stroke = r.stroke ? 0 : 1; r.strokeT = r.stroke ? rnd(0.9, 2.2) : rnd(2.5, 7); } r.paddle = damp(r.paddle, Math.max(r.stroke * 0.55, T ? T.k * T.paddles : 0, smooth(0.12, 0.4, far), r.k === 'kevin' ? this.float.legs * 0.9 : this.float.legs * 0.35) * open * (1 - nap), 4, dt); this.#eyes(r); if ((r.at -= dt) < 0) r.at = 0; r.eye.lerp(r.look, 1 - Math.exp(-5 * dt));
  }
  /** What moves about out here by itself: her orb, and the ball of yarn as long as it is close by */
  sees(k) { const G = this.game, Y = this.walk.yarn, J = this.jets; if (k === 'robot') return J.st === 'fly' && J.p.distanceTo(this.float.c) < 3.2 ? J.p : null; return k === 'orb' ? (G.orb?.on && G.orb.k > 0.9 && this.level.wisp ? G.orb.pos : null) : Y?.mode && Y.mode !== 'gone' && Y.at.distanceTo(this.float.c) < 8 ? Y.at : null; }
  /** What it looks at: her, the way they go, something that drifts by, the ship, the planet */
  #eyes(r, now) {
    if (this.eye && !now) { r.look.copy(this.eye); r.hers = false; r.at = Math.max(r.at, 0.5); return; }
    if (r.at > 0 && !now) { const o = r.live && this.sees(r.live); if (o) r.look.copy(o); else if (r.hers) r.look.copy(this.game.player.pos).y += 0.36; return; } r.at = rnd(1.8, 5); r.live = now ? null : this.sees('ball') && Math.random() < 0.75 ? 'ball' : this.sees('orb') && Math.random() < 0.4 ? 'orb' : this.sees('robot') && Math.random() < 0.25 ? 'robot' : null; if (r.live === 'robot' && !(this.met > 0) && !this.tease.r) { /* now and then they say hello to each other through the skin */ this.met = rnd(40, 75); r.at = 3.2; r.hello = 0.7; } if (r.live) { r.hers = false; r.look.copy(this.sees(r.live)); return; } r.hers = Math.random() < 0.4; const c = this.float.c; if (r.hers) { r.look.copy(this.game.player.pos).y += 0.36; if (now) r.eye.copy(r.look); return; }
    let best = null, d = 12; for (const o of this.level.adrift.list) { const l = o.pos.distanceTo(c); if (l < d) { d = l; best = o; } } if (best && Math.random() < 0.6) r.look.copy(best.pos); else { f.set(rnd(-0.8, 0.8), rnd(-0.4, 0.5), 1).applyQuaternion(this.K); r.look.copy(c).addScaledVector(f, 6); } if (now) r.eye.copy(r.look);
  }
  /** On the screen, and its own numbers in case somebody asks for them */
  #show(r, dt) {
    const o = r.b, g = o.group, c = this.float.c, h = r.how; if (o.fear > 0) o.fear = Math.max(0, o.fear - dt); (o.dog || o.fox).paddle = r.paddle; h.pose = this.nap > 0.93 ? 'nap' : (this.open < 0.8 || this.nap > 0.3) && !r.fresh ? 'ball' : 'float'; h.speed = 0; h.look = r.eye; h.soles = null; h.wag = r.hers || r.live || r.at > 2.4 || this.eye ? 0.5 : 0.15; h.cock = undefined; h.jaw = 0; this.tease.of(r)?.shows(h); g.quaternion.copy(r.q); g.position.copy(r.mid).applyQuaternion(r.q).negate().add(r.p).add(c); g.visible = true; o.pos.copy(g.position); o.off.set(0, 0, 0); o.yaw = g.rotation.y; o.low = undefined; g.updateMatrixWorld(); const y = g.position.y; o.show(dt, h); if (r.fresh) { r.fresh = false; for (let i = 0; i < 40; i++) o.show(0.05, h); } g.position.y = y; g.updateMatrixWorld(true);
    /* only gone while the camera is inside of it. Kevin's own way of telling counts on his feet being on the ground */ let near = 9; a.copy(this.game.camera.position).sub(c); for (const k of r.balls) near = Math.min(near, k.c.distanceTo(a) - k.r); r.hid = near < (r.hid ? 0.08 : 0.02); g.visible = !r.hid;
  }
}
