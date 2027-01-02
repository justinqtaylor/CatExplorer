import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../core/util.js';
import { LAMP, SIDES, lamp } from '../world/lamp.js';
import { flat } from './follower.js';
import { woof } from './kevinMoves.js';

// The other spell: a glowing orb that goes around her, on G. G once more, and it goes out. It is written on a wall in the caverns of the small world (levels/planet).
// It keeps out of walls, the ground and her, trails a little behind when she runs, and comes along wherever she goes, on foot or on somebody's back. Where it would only be in the way it goes out for a while and comes back by itself, see #out.
// Its light is worked out in the materials, see world/lamp.js. A level that lights itself with it has orb(pos, strength, color), which says true as long as it does.
// Now and then Kevin runs after it, or the fox pup takes a ride on it: #plays.
// Where there is no ground at all a level can say itself which way it goes: level.wisp has begin(player) and move(dt, out), see levels/space/wisp.js.

const V = THREE.Vector3, PI = Math.PI, UP = new V(0, 1, 0), tmp = new V(), at = new V(), want = new V(), rnd = (a, b) => a + (b - a) * Math.random();
/** How far it goes around her, how high, how far its light reaches, how large it is, and its color */
const ROUND = 0.66, HIGH = 0.48, OVER = 0.9, REACH = 4.6, SIZE = 0.055, WARM = [1, 0.78, 0.48];
/** How much of its light is left in the open by day, where the sun shines on everything, and how much more it takes between all the lights of the market */
const DAY = { farm: 0.3, alps: 0.3, beach: 0.3, market: 2.5 };

/** A ball of light with something slowly turning in it, and the glow around it. One flat picture that always faces the eye, and lies a little closer to it than the middle of the ball, or a wall behind it would cut the glow off in a line */
export function makeOrb() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, uniforms: { uS: { value: new THREE.Vector2(0.4, SIZE) }, uA: { value: 1 }, uLum: { value: 1 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vP; uniform vec2 uS; void main(){ vP = position.xy*uS.x/uS.y; vec4 m = modelViewMatrix*vec4(0., 0., 0., 1.); vec4 q = projectionMatrix*(m + vec4(position.xy*uS.x, 0., 0.)), n = projectionMatrix*(m + vec4(0., 0., min(.1, -m.z*.4), 0.)); gl_Position = vec4(q.xy, n.z/n.w*q.w, q.w); }',
    fragmentShader: /* glsl */`varying vec2 vP; uniform vec2 uS; uniform float uA, uLum, uT; void main(){ float d = length(vP), R = uS.x/uS.y, e = max(fwidth(d), .02); vec3 col = vec3(0.); float a = 0.;
      if (d < 1.) { vec3 n = vec3(vP, sqrt(1. - d*d)); float c = cos(uT*.5), s = sin(uT*.5); n.xz = mat2(c, -s, s, c)*n.xz; vec3 q = n*2.6 + vec3(0., uT*.22, 0.); q += .75*sin(q.yzx*1.7 + uT*.6); q += .5*sin(q.zxy*2.3 - uT*.45); float w = .5 + .5*sin(q.x + q.y*1.3 + q.z), v = smoothstep(.45, .98, w);
        col = mix(mix(vec3(1., .42, .07), vec3(1., .70, .26), pow(1. - d*d, .7)), vec3(1.5, 1.35, 1.), v*.8)*(.95 + .3*v); a = 1. - smoothstep(1. - e, 1., d); col *= a; }
      float o = max(d - 1., 0.), h = clamp(1. - d/R, 0., 1.); vec3 g = (1. - a)*(vec3(1., .62, .24)*exp(-o*2.1)*.62 + vec3(1., .52, .18)*h*h*exp(-o*.42)*.26); float k = uA; if (k < .003 || d > R) discard; gl_FragColor = vec4((col + g)*uLum*k, (a*.96 + (1. - a)*exp(-o*2.1)*.35)*k); }` }));
  m.frustumCulled = false; m.renderOrder = 7; m.userData.noWall = true; return m;
}

export class Orb {
  constructor(game) {
    const L = game.level; this.game = game; this.level = L; this.mesh = makeOrb(); this.mesh.visible = false; L.scene.add(this.mesh); this.pos = new V(); this.o = new V(0, 0.3, 0); this.v = new V(); this.lag = new V(); this.was = new V(); this.see = new V(); this.far = new Float32Array(SIDES).fill(REACH);
    this.on = false; this.k = 0; this.a = 0; this.up = 0; this.sy = 0; this.t = 0; this.wide = ROUND; this.pace = 1; this.big = this.grow = 1; this.day = 1; this.next = rnd(30, 55); this.turn = 0; this.look = 0;
  }
  /** G. `from`: the first one comes out of there, see game.orbit() */
  cast(from) {
    const G = this.game, L = this.level, p = G.player, A = G.audio; if (this.on && !from) { this.on = false; this.#keep(); this.stop(); [12, 7, 0].forEach((s, i) => A.tone({ f: 440 * 2 ** (s / 12), t: 0.5, g: 0.028, delay: i * 0.07, wet: 1, a: 0.03 })); G.particles.sparkle(this.pos, 6, this.#hue(1.6), 0.25); return; }
    if (this.#out(p) && !from && !L.dive?.on) return; this.on = true; this.#keep(); this.a = p.yaw + 0.6; this.up = 0; this.look = from ? 3 : 1.6; if (from) { this.o.set(from.x, from.y, from.z).sub(p.pos); this.slow = 2.2; } else { this.o.set(Math.sin(p.yaw) * 0.42, 0.34, Math.cos(p.yaw) * 0.42); if (!p.host && p.grounded) p.swat(); }
    this.t = 0; this.k = Math.max(this.k, 0.01); this.fresh = false; this.was.copy(p.pos); if (L.wisp) { L.wisp.begin(p); this.o.subVectors(L.wisp.p, p.pos); } [0, 7, 12, 16].forEach((s, i) => A.tone({ f: 440 * 2 ** (s / 12), t: 0.9 + i * 0.12, g: 0.03, delay: i * 0.09, wet: 1, a: 0.05 })); A.hiss({ f0: 1400, f1: 4200, t: 0.5, g: 0.012, q: 1.2, wet: 1 }); G.particles.sparkle(tmp.copy(p.pos).add(this.o), 10, this.#hue(1.8), 0.35);
  }
  /** It stays on when she goes somewhere else, and until the next visit */
  #keep() { this.game.settings.orb = this.on; this.game.save(); }
  #hue(k) { const x = k / (this.ex || 1); return [WARM[0] * x, WARM[1] * x, WARM[2] * x * 0.8]; }
  /** Where it would be in the way, or would show nothing: while a scene has the picture to itself, in between two places, outside in the shuttle, under water, and in the white. `noOrb`: a level says so itself */
  #out(p) { /* `orb` on whoever holds her: it is needed there, see levels/market/under/painting.js */ const G = this.game, L = this.level; return (G.state !== 'play' && G.state !== 'dialog') || G.scene !== L.scene || L.noOrb || L.id === 'reverie' || (L.id === 'space' && !L.wisp) || !!L.corn?.white.on || !!(p.host?.view && !p.host.orb) || G.hud.dark; }

  update(dt) {
    if (this.level.dive?.on) { if (this.now) this.stop(); this.k = 0; this.fresh = true; this.mesh.visible = false; this.was.copy(this.game.player.pos); return; } /* under water it goes round the bubble, see levels/beach/dive/deep.js */
    if (!this.on && !(this.k > 0)) return; const G = this.game, L = this.level, p = G.player, M = this.mesh.material.uniforms, show = this.on && !this.#out(p); if (dt <= 0) return;
    if (show && this.fresh) { this.fresh = false; this.o.set(0, 0.4, 0); this.v.set(0, 0, 0); this.lag.set(0, 0, 0); this.sy = 0; L.wisp?.begin(p); } if (!show && this.now) this.stop(); this.k = clamp(this.k + (show ? dt / 0.6 : -dt / 0.4)); this.t += dt;
    if (this.k <= 0) { this.fresh = true; this.mesh.visible = false; LAMP.uLamp.value.w = 0; this.was.copy(p.pos); return; }
    // How she moves. If she is suddenly somewhere else, so is the orb
    tmp.subVectors(p.pos, this.was); this.was.copy(p.pos); if (tmp.lengthSq() < 16) { this.sy = clamp(this.sy - tmp.y, -0.45, 0.45); tmp.divideScalar(dt).setY(0); this.v.lerp(tmp, 1 - Math.exp(-8 * dt)); } this.sy = damp(this.sy, 0, 9, dt);
    const s = this.v.length(), back = Math.min(0.42, s * 0.05); this.lag.lerp(tmp.copy(this.v).multiplyScalar(s > 0.01 ? -back / s : 0), 1 - Math.exp(-5 * dt)); this.slow = Math.max(0, (this.slow || 0) - dt);
    const P = this.pos, own = L.wisp; if (own) { if (show) own.move(dt, P); this.o.subVectors(P, p.pos); } else this.#along(dt, p, P);

    // How it looks. The picture is exposed quite differently from place to place, and it should always look the same
    const ex = (this.ex = damp(this.ex ?? G.renderer.toneMappingExposure, G.renderer.toneMappingExposure, 4, dt)), k = smooth(0, 1, this.k), c = G.camera.position.distanceTo(P), near = smooth(0.28, 0.75, c), pulse = 1 + 0.035 * Math.sin(this.t * 2.3) + 0.02 * Math.sin(this.t * 5.1); this.big = damp(this.big, this.grow, 6, dt);
    this.mesh.visible = near > 0.01; this.mesh.position.copy(P); M.uS.value.set(0.42 * this.big, SIZE * this.big * (0.4 + 0.6 * k)); M.uA.value = k * near; M.uLum.value = (lerp(0.92, 1.3, clamp((this.day - 0.3) / 0.7)) * pulse) / ex; /* in the sun it needs its color more than its light */ M.uT.value = this.t;
    if ((this.spark = (this.spark || 0) - dt) < 0 && k > 0.9 && near > 0.5) { this.spark = s > 3 ? 0.05 : 0.16; const r = () => Math.random() - 0.5, h = this.#hue(1.3); G.particles.emit({ x: P.x + r() * 0.07, y: P.y + r() * 0.07, z: P.z + r() * 0.07, vx: r() * 0.12, vy: -0.05 + r() * 0.12, vz: r() * 0.12, life: 0.5 + Math.random() * 0.6, size: 0.014, r: h[0], gr: h[1], b: h[2], a: 0.7 }); }

    // And what it does to everything else
    if ((this.peek = (this.peek || 0) - dt) < 0) { this.peek = 0.3; this.roof = L.id !== 'planet' && !own && L.physics.ceiling(p.pos.x, p.pos.z, p.pos.y + 0.6) < p.pos.y + 9; } const inn = Math.max(this.roof ? 1 : 0, smooth(0, 0.6, L.indoors?.(p.pos) || 0)), open = own ? own.day : L.id === 'planet' ? lerp(1, 0.3, L.air?.day ?? 0) : DAY[L.id] ?? 1; this.day = damp(this.day, lerp(open, 1, inn), 2, dt); if (this.look > 0) { this.look -= dt; if (!p.gaze || p.gaze === this.see) p.gaze = this.look > 0 ? this.see : null; } this.see.copy(P);
    const U = LAMP.uLamp.value; if (L.orb?.(P, k, WARM) === true || !lamp.on) { U.w = 0; return; } U.set(P.x, P.y, P.z, REACH * (0.5 + 0.5 * k)); const l = ((G.settings.quality === 'low' ? 0.4 : 0.85) /* where nothing is really dark, less is enough */ * k * pulse * this.day) / ex ** 0.9; LAMP.uLampC.value.set(WARM[0] * l, WARM[1] * l * 0.94, WARM[2] * l * 0.9); if (!own) this.#feel(P); else if (this.felt !== own) { this.felt = own; this.far.fill(REACH); lamp.walls.fill(255); LAMP.uLampW.value.needsUpdate = true; }
  }

  /** On her way: around her, or wherever it is led to */
  #along(dt, p, P) {
    this.#plays(dt, p); this.#round(dt, p); const lead = this.lead, rate = this.slow > 0 ? 1.6 : lead ? this.rate || 9 : 6; want.copy(this.w || (this.w = new V())); if (lead) want.subVectors(lead, p.pos); this.o.lerp(want, 1 - Math.exp(-rate * dt));
    P.copy(p.pos).add(this.o); if (!lead) { P.add(this.lag); P.y += this.sy; } this.#keepOut(dt, p, P);
  }
  /** Is it free from her in this direction, at this height, and how far? */
  #free(p, a, h, max) {
    const ph = this.level.physics, W = this.game.rig.walls, { x, y, z } = p.pos, s = Math.sin(a), c = Math.cos(a); let r = max; for (let d = 0.16; d < max; d += 0.1) if (ph.solid(x + s * d, y + h, z + c * d, 0.07, true)) { r = d - 0.05; break; } return W ? Math.min(r, W.ray(x, y + h, z, s, 0, c, max) - 0.06) : r;
  }
  /** Its place on the way around her. If something is in the way it goes over it, and if there is a wall it goes past her above her back */
  #round(dt, p) {
    const L = this.level, ph = L.physics, h = p.host, ride = !!(h && (h.chase || h.feet)), R = ride ? Math.max(1.05, this.wide) : this.wide, H = HIGH + (ride ? 0.1 : 0) + 0.05 * Math.sin(this.t * 1.7) + 0.02 * Math.sin(this.t * 3.1) + (L.drift?.floating ? 0.2 * Math.sin(this.t * 0.6) : 0), w = (this.w ||= new V()); this.a += dt * 1.25 * this.pace;
    const look = (y) => Math.min(this.#free(p, this.a, y, R + 0.13), this.#free(p, this.a + 0.28, y, R + 0.13) + 0.04, this.#free(p, this.a + 0.56, y, R + 0.13) + 0.12) - 0.13; let r = look(H), over = 0; if (r < R - 0.02) { const q = look(OVER); if (r < 0.44 || q > r + 0.1) { over = 1; r = q; } }
    let a = this.a, y = OVER; this.tight = over && r < 0.44 ? (this.tight || 0) + dt : 0; if (this.tight) { const top = ph.ceiling(p.pos.x, p.pos.z, p.pos.y + 0.45) - p.pos.y; if (top > 1.02) { y = Math.min(OVER, top - 0.13); r = clamp(r, 0, 0.3); } else { /* no room above her either: it waits in front of her, or behind */ over = 0; a = this.#free(p, p.yaw, H, 0.9) > 0.72 ? p.yaw : p.yaw + PI; r = clamp(this.#free(p, a, H, 0.8) - 0.12, 0.2, 0.66); } }
    this.up = damp(this.up, over, over ? 7 : 3, dt); w.set(Math.sin(a) * r, lerp(H, y, this.up), Math.cos(a) * r); const g = ph.ground(p.pos.x + w.x, p.pos.z + w.z, p.pos.y + w.y + 0.1).y - p.pos.y; if (w.y < g + 0.2 && g < 1.2) w.y = g + 0.2;
    const K = this.game.kevin; if (K?.on && !this.lead && K.group.visible) { const y = K.pos.y - p.pos.y, d = Math.hypot(w.x + p.pos.x - K.pos.x, w.z + p.pos.z - K.pos.z); if (Math.abs(y) < 0.6) w.y = Math.max(w.y, lerp(OVER + y, w.y, smooth(0.34, 0.66, d))); } // over Kevin as well
  }
  /** Whatever comes too close all of a sudden pushes it toward her, at once, and it takes its time to go out again */
  #keepOut(dt, p, P) {
    const ph = this.level.physics, top = ph.ceiling(P.x, P.z, p.pos.y + 0.3) - 0.11; if (P.y > top) P.y = Math.max(top, p.pos.y + 0.16); at.copy(P); tmp.copy(p.pos).setY(Math.min(p.pos.y + 0.5, top)); let f = damp(this.pull || 0, 0, 3, dt); if (f < 0.01) f = 0;
    for (;; f += 0.07) { P.lerpVectors(at, tmp, Math.min(f, 1)); if (f >= 1 || !ph.solid(P.x, P.y, P.z, 0.06, true)) break; } this.pull = Math.min(f, 1);
  }
  /** Feels its way around, a quarter of all directions in every picture, so that its light ends at the walls */
  #feel(P) {
    const ph = this.level.physics, W = ph.colliders?.length ? null : this.game.rig.walls, all = !this.felt; this.felt = true; this.n = ((this.n || 0) + 1) % 4; const from = [0, 2, 1, 3][this.n]; for (let i = all ? 0 : from; i < SIDES; i += all ? 1 : 4) {
      const a = ((i + 0.5) / SIDES - 0.5) * 2 * PI, s = Math.sin(a), c = Math.cos(a); let r = REACH; for (let d = 0.14; d < REACH; d += 0.17) if (ph.solid(P.x + s * d, P.y, P.z + c * d, 0.02)) { r = d - 0.05; break; } if (W) r = Math.min(r, W.ray(P.x, P.y, P.z, s, 0, c, REACH)); const f = (this.far[i] = all ? r : lerp(this.far[i], r, 0.55)); lamp.walls[i] = Math.round((f / REACH) * 255); }
    LAMP.uLampW.value.needsUpdate = true;
  }

  // ---- What Kevin and the fox pup make of it
  /** Once in a minute or two, while she stands about or strolls, and nobody has anything better to do */
  #plays(dt, p) {
    const G = this.game, S = this.now; if (S) { if (!S.ok()) this.stop(); return; } if (this.k < 1 || !this.on || G.state !== 'play') return; if (!p.host && p.speed < 5) this.next -= dt; if (this.next > 0) return;
    if (p.host || !p.grounded || p.speed > 2.4 || G.hud.open || G.hud.leave || G.hud.listed || this.level.drift?.floating || G.buddies.pairs?.now || this.level.visits?.now || this.slow > 0) return; const L = ['kevin', 'pup'].filter((k) => this.#ready(k)); this.next = 2.5; if (!L.length) return; if (this.play(L[this.turn++ % L.length])) this.next = rnd(65, 115);
  }
  #ready(k) { const b = this.game[k], p = this.game.player; return !!b?.on && b.group.visible && !b.held && b.gone <= 0 && (!b.job || (b.loose === true && !b.act)) && !(b.fear > 0) && !(b.soaked > 0.6) && flat(b.pos, p.pos) < 3.4 && Math.abs(b.pos.y - p.pos.y) < 0.4; }
  /** Is there open ground all around her, and how far out? */
  #ring(b, list) { const p = this.game.player.pos; return list.find((r) => { for (let i = 0; i < 16; i++) if (b.footing(p.x + Math.sin(i * PI / 8) * r, p.z + Math.cos(i * PI / 8) * r, p.y) === null) return false; return true; }) || 0; }
  /** Begins one of the two. For testing: game.orb.play('kevin') */
  play(k) { const b = this.game[k]; return !!b && (k === 'kevin' ? this.#chase(b) : this.#ride(b)); }
  /** Over, one way or the other: it goes around her as before */
  stop() { const S = this.now, p = this.game.player; this.now = null; this.lead = null; this.wide = ROUND; this.pace = 1; this.grow = 1; if (p.gaze === this.see && !(this.look > 0)) p.gaze = null; S?.end?.(); }
  #gaze() { const p = this.game.player; if (!p.gaze && this.now) p.gaze = this.see; }

  /** He wants to have it. It lets him come close and then it is somewhere else, and in the end he sits down and is just as happy */
  #chase(K) {
    const G = this.game, p = G.player, P = K.pos, R = this.#ring(K, [1.5, 1.25]), how = {}, eye = new V(), mid = p.pos.clone(), q = new V(), A = G.audio, c = G.camera.position; let t = 0, step = 'see', v = 0, turned = 0, lost = 0, hop = 0, done = 0, said = false, high = 0; const dir = Math.sign(wrapAngle(K.yaw - Math.atan2(P.x - mid.x, P.z - mid.z))) || 1, lead = P.clone().setY(P.y + 0.6);
    const h = (o) => Object.assign(how, { pose: 'stand', speed: 0, look: eye.copy(this.pos), nose: null, paw: null, wag: 1, pant: undefined, cock: undefined, eyes: undefined, jaw: 0, cross: 0, shiver: undefined, up: 0, tilt: 0, lean: 0, lying: false, quiet: false, free: false, then: null }, o), to = (s) => { step = s; t = 0; }, face = (a, dt, k = 9) => { K.yaw = dampAngle(K.yaw, Math.atan2(a.x - P.x, a.z - P.z), k, dt); }, bark = (g) => { woof(A, g); K.dog.bark(); };
    /** How far out: closer to her on the side of the camera, so that nobody fills the picture */
    const out = (w) => { const x = c.x - mid.x, z = c.z - mid.z, d = Math.hypot(x, z) || 1; return R + (clamp(d - 1.65, 0.8, R) - R) * smooth(0.1, 0.8, (Math.sin(w) * x + Math.cos(w) * z) / d); }, before = (d, y) => lead.set(P.x + Math.sin(K.yaw) * d, P.y + y, P.z + Math.cos(K.yaw) * d);
    const S = { who: 'kevin', ok: () => K.act === act && !!K.job }, act = (dt) => {
      t += dt; this.#gaze(); if (this.now !== S && step !== 'glad') { said = false; to('glad'); } /* she has put it out */ if (step === 'see') { // what is that?
        this.lead = lead; this.rate = 4; const x = this.pos.x - P.x, z = this.pos.z - P.z, l = Math.hypot(x, z) || 1; lead.set(P.x + (x / l) * 0.78, P.y + 0.6 + 0.05 * Math.sin(t * 6), P.z + (z / l) * 0.78); if (t > 0.3) face(this.pos, dt); if (!said && t > 0.9) { said = true; bark(0.55); } if (t > 1.3) to(R ? 'run' : 'jump'); return h({ cock: t > 0.35 && t < 0.95 ? 0.42 : 0, quiet: t < 0.5 }); }
      if (step === 'run') { // round her, and it is always a little faster
        this.rate = lerp(7, 26, smooth(0, 0.7, t)); mid.x = damp(mid.x, p.pos.x, 4, dt); mid.z = damp(mid.z, p.pos.z, 4, dt); const a = Math.atan2(P.x - mid.x, P.z - mid.z); if (this.last !== undefined && t > dt * 1.5) turned += Math.abs(wrapAngle(a - this.last)); this.last = a; const w = a + dir * 0.62, r = out(w), gap = lerp(1.05, 0.62, smooth(0, 1, t % 1.9)) / R, u = a + dir * gap; q.set(mid.x + Math.sin(w) * r, P.y, mid.z + Math.cos(w) * r); v = damp(v, 5, 3, dt); lost = K.walk(q, v, dt, true) ? Math.max(0, lost - dt) : lost + dt;
        if (!hop && turned > (done ? 8.4 : 3.6) && done < 2) { hop = 0.001; done++; } if (hop) { hop += dt; if (hop > 0.5) hop = 0; } high = damp(high, hop ? 0.55 : 0, hop ? 11 : 4, dt); const o = out(u); lead.set(mid.x + Math.sin(u) * o, P.y + 0.46 + high + 0.05 * Math.sin(t * 5), mid.z + Math.cos(u) * o); if (lost > 0.3 || turned > 11.6 || t > 8) { to(lost > 0.3 ? 'glad' : 'jump'); done = 1; if (step === 'glad') this.lead = null; }
        const e = clamp(hop / 0.46); return hop && e < 1 ? h({ pose: 'leap', free: true, speed: v, up: Math.sin(e * PI) * 0.24, jaw: 0.5 }) : h({ speed: v, wag: 0.3, lean: -dir * 0.16 * smooth(2, 5, v) }); }
      if (step === 'jump') { // and once more from the spot
        this.rate = 8; if (t < 0.75) { v = damp(v, 0, 8, dt); if (v > 0.4) K.walk(q, v, dt, true); face(this.pos, dt, 7); before(0.62, 0.62 + 0.03 * Math.sin(t * 9)); return h({ pose: t > 0.3 ? 'bow' : 'stand', speed: v }); }
        const e = (t - 0.75) / 0.52; if (e < 1) { if (e < 0.35) before(0.45, 0.8); else { this.rate = 14; before(0.1, 1.5); } return h({ pose: 'leap', free: true, up: Math.sin(e * PI) * 0.34, jaw: e > 0.3 && e < 0.62 ? 0.8 : 0.2 }); }
        if (e < 1.5) { before(0.1, 1.45); return h({ quiet: true, cock: 0.3 }); } if (done++ < 1) { to('jump'); return h({}); } to('glad'); this.lead = null; }
      // It is back with her. That was good
      const lit = this.now === S; face(t < 1.6 && lit ? this.pos : p.pos, dt, 5); if (said && t > 0.5) { said = false; bark(0.4); } if (t > (lit ? 3.4 : 1.6)) return null; return h({ pose: t < 0.4 ? 'stand' : 'sit', look: t < 1.6 && lit ? eye.copy(this.pos) : eye.set(p.pos.x, p.pos.y + 0.42, p.pos.z), pant: 0.8, cock: t > 0.8 && t < 1.7 ? 0.4 : 0 });
    };
    this.last = undefined; if (!K.plays('orb', act, { pace: 4.7, hold: 0.9 })) return false; this.now = S; return true;
  }

  /** Up it jumps, and is carried around her like a king. It would stay up there forever, if it were not so round */
  #ride(F) {
    const G = this.game, p = G.player, P = F.pos, A = G.audio; let n = 0; for (let i = 0; i < 16; i++) if (Math.max(this.#free(p, i * PI / 8, HIGH, 1.25), this.#free(p, i * PI / 8, OVER, 1.25)) > 1.1) n++; if (n < 12) return false; const how = {}, eye = new V(), lead = new V(), from = new V(), down = new V(), long = rnd(5.5, 7.5); let t = 0, step = 'see', dip = 0, sunk = 0, quick = 0, yip = 0;
    const h = (o) => Object.assign(how, { pose: 'stand', speed: 0, look: eye.copy(this.pos), up: 0, tilt: 0, lean: 0, lying: false, free: false, then: null }, o), to = (s) => { step = s; t = 0; }, top = () => this.pos.y + SIZE * this.big * 0.86, turn = (a, dt, k = 8) => { F.yaw = dampAngle(F.yaw, a, k, dt); };
    const S = { who: 'pup', ok: () => F.job === job && F.on, end: () => { if (F.act === 'orb') F.act = null; } }, job = (dt) => {
      t += dt; this.#gaze(); const gone = this.now !== S; if (gone && step === 'see') return null; if (step === 'see') { // it comes over, and waits
        const x = p.pos.x - P.x, z = p.pos.z - P.z, l = Math.hypot(x, z) || 1; this.lead = lead.set(P.x + (x / l) * 0.42 - (z / l) * 0.2, P.y + 0.4 + 0.03 * Math.sin(t * 4), P.z + (z / l) * 0.42 + (x / l) * 0.2); this.rate = 3.5; this.grow = 1.55; turn(Math.atan2(this.pos.x - P.x, this.pos.z - P.z), dt); if (!yip && t > 0.5) { yip = 1; F.yip(0.5); } if (p.speed > 2.6 || p.host) return null; if (t > 1.35 && flat(this.pos, P) < 0.75) { to('up'); from.copy(P); } else if (t > 4) return null; return h({ pose: t > 0.85 ? 'crouch' : 'sit' }); }
      if (step === 'up') { const e = Math.min(1, t / 0.4); P.set(lerp(from.x, this.pos.x, e), lerp(from.y, top(), e) + Math.sin(e * PI) * 0.16, lerp(from.z, this.pos.z, e)); if (gone) to('ride'); else if (e >= 1) { this.lead = null; this.wide = 1.02; this.pace = 0.62; this.a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); dip = -1.1; to('ride'); A.tone({ f: 520, f1: 380, t: 0.3, g: 0.022, wet: 1, a: 0.02 }); } return h({ pose: 'pounce', free: true }); }
      if (step === 'ride') { // it gives a little under the weight, as a ball in the water does
        dip += (-sunk * 60 - dip * 5) * dt; sunk += dip * dt; this.o.y += clamp(sunk, -0.12, 0.08) * dt * 10; if (!gone) P.set(this.pos.x, top(), this.pos.z); const w = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); turn(w + PI / 2, dt, 5); if (yip === 1 && t > 1.6) { yip = 2; F.yip(0.45); } quick = p.speed > 3.2 || p.host || !p.grounded ? quick + dt : this.up > 0.6 ? quick + dt * 0.25 : 0;
        if (t > long || quick > 0.25 || gone) { let y = null; for (const [d, b] of [[0.5, 0], [0.5, 0.8], [0.5, -0.8], [0.35, 2.4], [0.35, -2.4], [0, 0]]) { const X = P.x + Math.sin(w + b) * d, Z = P.z + Math.cos(w + b) * d; y = F.footing(X, Z, p.pos.y, 0.5); if (y !== null) { down.set(X, y, Z); break; } } if (y === null) down.set(p.pos.x, p.pos.y, p.pos.z); from.copy(P); to('off'); F.yip(0.35); }
        const s = Math.sin(t * 2.6); return h({ pose: 'sit', free: true, look: t % 3.4 < 1.9 ? eye.set(P.x + Math.sin(F.yaw) * 3, P.y + 0.35, P.z + Math.cos(F.yaw) * 3) : eye.set(p.pos.x, p.pos.y + 0.4, p.pos.z), lean: s * 0.07 - 0.05, tilt: Math.sin(t * 3.7) * 0.05 }); }
      const e = Math.min(1, t / 0.4); this.grow = 1; this.wide = ROUND; this.pace = 1; if (t < dt * 1.5) { this.o.y += 0.1; } P.set(lerp(from.x, down.x, e), lerp(from.y, down.y, e) + Math.sin(e * PI) * 0.12, lerp(from.z, down.z, e)); F.yaw = dampAngle(F.yaw, Math.atan2(down.x - from.x, down.z - from.z), 10, dt); if (e >= 1) { P.copy(down); A.footstep?.(this.level.footing?.(P) || 'grass', 0.3); return null; } return h({ pose: 'pounce', free: true });
    };
    F.roam(job, 8); F.apart = 1.3; F.act = 'orb'; this.now = S; return true;
  }
}
