import * as THREE from 'three';
import { CAT_SCALE } from './catModel.js';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../core/util.js';
import { shared } from '../world/materials.js';
import { end, rubbing } from './rub.js';

const RADIUS = 0.2, HEIGHT = 0.5, STEP = 0.32, GRAVITY = 19, JUMP = 8.3;
const SPEED = { stalk: 1.5, walk: 4.3, sprint: 8.8 };
const dryN = new THREE.Vector3();

/** The cat: movement, jumping, pouncing, and handing control to a toy (rope, sheep, cushion) while playing with it. */
export class Player {
  /** `gifts` is what this cat is good at, see chooser.js. */
  constructor(game, model, gifts) {
    this.game = game; this.model = model; this.gifts = gifts;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.grounded = true; this.host = null; this.pose = 'stand';
    this.coyote = 0; this.buffer = 0; this.idle = 0; this.air = 0; this.lunging = false; this.lungeAim = null; this.swatT = 0; this.happy = 0; this.safe = new THREE.Vector3(); this.safeT = 0; this.fallFrom = 0; this.speed = 0; this.turn = 0; this.slope = 0; this.stepPh = 0; this.surface = null; this.peak = 0; this.n = new THREE.Vector3(); this.wet = 0; this.stalking = false; this.lastLanding = null; this.jammed = 0;
    // Set by the level: something to look at, and a reason to lie down
    this.gaze = null; this.nestle = false; this.rub = null; this.sway = new THREE.Vector3(); this.steady = 0;
  }
  spawn({ x, z, yaw }) {
    end(this); this.host = null; this.lunging = this.flung = false; this.lungeAim = null; this.swatT = 0; this.pos.set(x, this.game.level.physics.ground(x, z, 1e4).y, z); this.vel.set(0, 0, 0); this.yaw = yaw; this.safe.copy(this.pos); this.grounded = true; this.peak = this.pos.y; this.sync(0);
  }
  /** Point in front of the cat's chest, used for reach checks. */
  front(out, d = 0.35) { return out.set(this.pos.x + Math.sin(this.yaw) * d, this.pos.y + 0.25, this.pos.z + Math.cos(this.yaw) * d); }

  attach(host) { end(this); this.host = host; this.lunging = false; this.vel.set(0, 0, 0); this.idle = 0; }
  release(vx = 0, vy = 0, vz = 0) { this.host?.released?.(this); this.host = null; this.vel.set(vx, vy, vz); this.flung = true; this.grounded = false; this.peak = this.pos.y; this.coyote = 0; this.buffer = 0; }

  swat() { this.model.startSwat(); this.swatT = 0.2; this.game.audio.swipe(); this.idle = 0; }
  lunge(aim) {
    if (!this.grounded && this.coyote <= 0) { this.swat(); return; }
    const T = 0.42; let dx = Math.sin(this.yaw), dz = Math.cos(this.yaw), v = this.stalking ? 7.5 : 6 + this.speed * 0.25, vy = 3.6;
    if (aim) { dx = aim.x - this.pos.x; dz = aim.z - this.pos.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; v = clamp(d / T, 3, 10.5); vy = clamp((aim.y - this.pos.y - 0.25) / T + GRAVITY * T * 0.5, 3.2, 8.2); this.yaw = Math.atan2(dx, dz); }
    this.vel.set(dx * v, vy, dz * v); this.lunging = true; this.sneak = this.stalking; this.lungeAim = aim; this.grounded = false; this.coyote = 0; this.air = 0; this.peak = this.pos.y; this.idle = 0; this.game.audio.jump(); this.swatT = 0.5;
  }

  update(dt, input, camYaw) {
    const { level, audio } = this.game, m = input.move, mag = Math.min(1, Math.hypot(m.x, m.y));
    const s = Math.sin(camYaw), c = Math.cos(camYaw), side = this.game.rig?.upside ? -m.x : m.x, wx = side * c - m.y * s, wz = -side * s - m.y * c;
    this.swatT -= dt; this.happy = Math.max(0, this.happy - dt); this.wiggle = false;
    if (this.host) {
      this.lastLanding = null;
      if (!this.host.control(dt, this, input, { x: wx, z: wz, mag })) this.release(this.vel.x, this.vel.y, this.vel.z);
      this.sync(dt); return;
    }
    if (rubbing(this, dt, mag < 0.05 && this.swatT <= 0 && !input.is('stalk') && !input.hit('jump') && !input.hit('act'))) { this.sync(dt); return; }
    this.stalking = input.is('stalk') && this.grounded;
    const top = this.stalking ? SPEED.stalk : input.is('sprint') ? SPEED.sprint : SPEED.walk, off = mag > 0.05 ? wrapAngle(Math.atan2(wx, wz) - this.yaw) : 0;
    // While she is still turning round she does not run backwards or sideways: first the turn, then the speed
    const want = top * this.gifts.run * mag * (this.grounded ? lerp(0.3, 1, smooth(-0.3, 0.6, Math.cos(off))) : 1);
    // Ice has next to no grip
    this.grip = !this.grounded ? 1 : this.surface ? this.surface.grip ?? 1 : level.grip?.(this.pos) ?? 1;
    const rate = this.grounded ? (mag > 0.05 ? 7 : 11) * this.grip : this.lunging ? 0.6 : 4.2;
    if (this.lunging && this.lungeAim) { const d = Math.hypot(this.lungeAim.x - this.pos.x, this.lungeAim.z - this.pos.z) || 1, v = Math.min(10.5, Math.max(2.5, d / 0.2)); this.vel.x = damp(this.vel.x, ((this.lungeAim.x - this.pos.x) / d) * v, 5, dt); this.vel.z = damp(this.vel.z, ((this.lungeAim.z - this.pos.z) / d) * v, 5, dt); }
    else if (this.grounded || mag > 0.05) { this.vel.x = damp(this.vel.x, mag ? (wx / mag) * want : 0, rate, dt); this.vel.z = damp(this.vel.z, mag ? (wz / mag) * want : 0, rate, dt); }
    // Letting go in mid-air brakes gently, so landing on small things is easy
    else if (!this.lunging && !this.flung) { this.vel.x = damp(this.vel.x, 0, 5.5, dt); this.vel.z = damp(this.vel.z, 0, 5.5, dt); }
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    const before = this.yaw;
    // She swings round with some weight, as fast as a cat can put her paws: about half a second for a half turn, less when she runs
    const most = this.grounded ? lerp(6.2, 9.5, smooth(1.5, 6, this.speed)) : 7, steer = mag > 0.05 && !this.lunging;
    this.spin = damp(this.spin || 0, steer ? clamp(off * (this.grounded ? 10 : 5), -most, most) : 0, steer ? 20 : 14, dt);
    this.yaw = wrapAngle(this.yaw + (steer && Math.abs(this.spin * dt) > Math.abs(off) ? off : this.spin * dt));
    this.turn = damp(this.turn, clamp(wrapAngle(this.yaw - before) / Math.max(dt, 0.001) / 5, -1, 1), 14, dt);

    // Jump
    this.buffer = input.hit('jump') ? 0.13 : this.buffer - dt; this.coyote = this.grounded ? 0.11 : this.coyote - dt;
    if (this.buffer > 0 && this.coyote > 0) { this.vel.y = JUMP * this.gifts.jump; this.grounded = false; this.coyote = this.buffer = 0; this.air = 0; this.peak = this.pos.y; this.idle = 0; audio.jump(); }
    if (!this.grounded) { const low = this.vel.y > 0 && !input.is('jump') && !this.lunging; this.vel.y -= GRAVITY * (this.vel.y < 0 ? 1.3 : low ? 1.9 : 1) * dt; this.vel.y = Math.max(this.vel.y, -22); this.air += dt; }

    // Move in small sub-steps so fast falls cannot tunnel through floors
    const ph = level.physics, n = Math.max(1, Math.ceil((Math.max(this.speed, Math.abs(this.vel.y)) * dt) / 0.12)), h = dt / n; this.lastLanding = null;
    for (let i = 0; i < n; i++) {
      const fx = this.pos.x, fz = this.pos.z; this.pos.x += this.vel.x * h; this.pos.z += this.vel.z * h;
      const ox = this.pos.x, oz = this.pos.z, touched = ph.resolve(this.pos, RADIUS, HEIGHT, this.grounded ? STEP : 0.12);
      // Being shoved this far means the push went out the far side of something, such as a wall behind a shelf. Stay put instead.
      if (touched && Math.hypot(this.pos.x - fx, this.pos.z - fz) > 0.45 && this.jammed++ < 40) { this.pos.x = fx; this.pos.z = fz; this.vel.x = this.vel.z = 0; }
      else if (touched) { this.jammed = 0;
        // Slide along whatever we touched: drop only the velocity heading into it
        const px = this.pos.x - ox, pz = this.pos.z - oz, l = Math.hypot(px, pz);
        if (l > 1e-6) { const into = (this.vel.x * px + this.vel.z * pz) / l; if (into < 0) { this.vel.x -= (px / l) * into; this.vel.z -= (pz / l) * into; } }
      }
      if (!this.grounded && this.vel.y > 0) { const cy = ph.ceiling(this.pos.x, this.pos.z, this.pos.y + HEIGHT * 0.6, 0.05); if (this.pos.y + HEIGHT + this.vel.y * h > cy) this.vel.y = 0; }
      this.pos.y += this.grounded ? 0 : this.vel.y * h;
      this.peak = Math.max(this.peak, this.pos.y);
      const g = ph.ground(this.pos.x, this.pos.z, this.pos.y + (this.grounded ? STEP : 0.14), 0.07);
      if (this.grounded) { if (this.pos.y - g.y > 0.36) { this.grounded = false; this.vel.y = 0; this.peak = this.pos.y; } else { this.pos.y = g.y; this.surface = g.col; } }
      else if (this.vel.y <= 0 && this.pos.y <= g.y) {
        this.pos.y = g.y; const v = -this.vel.y; this.vel.y = 0; this.grounded = true; this.surface = g.col; this.lunging = this.flung = false; this.lungeAim = null;
        this.lastLanding = { v, drop: this.peak - g.y, col: g.col }; if (v > 3) { audio.land(v / 9); this.model.squash = clamp(v / 14); if (v > 6 && !g.col) this.game.particles.dust(this.pos, 6, level.dust || [0.4, 0.45, 0.25]); }
        this.vel.x *= 0.8; this.vel.z *= 0.8;
      }
      // A jump up a steep slope: the hill rises faster than she does. She stays on top of it
      else if (!g.col && this.pos.y < g.y && g.y - this.pos.y < 0.6) this.pos.y = g.y;
    }
    // Too steep to stand on: slide
    if (this.grounded && !this.surface) { ph.under?.normal(this.pos, this.n) || level.terrain.normalAt(this.pos.x, this.pos.z, this.n); if (this.n.y < 0.6) { this.vel.x += this.n.x * 38 * dt; this.vel.z += this.n.z * 38 * dt; } }
    this.#bounds(dt, level);

    // Pose
    this.sliding = this.grip < 0.5 && this.grounded && mag < 0.05 && !this.stalking && this.speed > 0.6;
    if (mag > 0.05 || !this.grounded || this.stalking || this.swatT > 0) this.idle = 0; else this.idle += dt;
    if (!this.grounded) this.pose = this.lunging ? 'pounce' : this.vel.y > 1 ? 'rise' : 'fall';
    else if (this.sliding) this.pose = 'sit'; else if (this.stalking) { this.pose = 'stalk'; this.wiggle = mag < 0.05; } else if (this.speed > 5.6) this.pose = 'run'; else if (this.speed > 0.25) this.pose = 'walk'; else this.pose = this.idle > 22 || (this.nestle && this.idle > 0) ? 'loaf' : this.idle > 4.5 ? 'sit' : 'stand';
    if (this.grounded && this.speed > 0.4 && !this.stalking) { const k = Math.floor(this.model.phase * 2); if (k !== this.stepPh) { this.stepPh = k; const bare = level.terrain.coverAt(this.pos.x, this.pos.z, 2); audio.step(this.surface ? this.surface.foot || 'hard' : level.footing?.(this.pos) || (bare > 0.3 ? 'hard' : 'grass')); if (this.speed > 7 && !this.surface && (level.dust || bare > 0.25)) this.game.particles.dust(this.pos, 2, level.dust); } }
    this.sync(dt);
  }

  /** While she rides on the ground: the last dry place is written down on the way too, or after a fall into the water she would be back where she got on. */
  along(dt) {
    if ((this.safeT -= dt) > 0) return; const L = this.game.level, { x, z } = this.pos, g = L.heightAt(x, z); if (g < 0.75 || L.terrain.normalAt(x, z, dryN).y < 0.7) return;
    this.safe.set(x, L.physics.ground(x, z, g + 0.3).y, z); this.safeT = 0.4;
  }

  #bounds(dt, level) {
    this.safeT -= dt;
    const ground = level.heightAt(this.pos.x, this.pos.z);
    if (this.grounded && this.safeT < 0 && (this.surface ? this.pos.y > 0.15 : ground > 0.75 && this.n.y > 0.7)) { this.safe.copy(this.pos); this.safeT = 0.4; }
    if (this.pos.y < -0.12 && ground < -0.1) { const at = this.pos.clone(); this.pos.copy(this.safe); this.vel.set(0, 0, 0); this.grounded = false; this.peak = this.pos.y; this.lunging = false; this.wet = 3; this.sync(0); this.game.splash(at); }
    if (this.wet > 0) { this.wet -= dt; if (Math.random() < 0.5) this.game.particles.splash({ x: this.pos.x, y: this.pos.y + 0.3, z: this.pos.z }, 1); }
    if (level.hold) { if (level.hold(this.pos)) this.game.hud.hint(level.text.far, 3); return; }
    const r = Math.hypot(this.pos.x, this.pos.z), B = level.bound; if (r > B) { this.pos.x *= B / r; this.pos.z *= B / r; this.game.hud.hint(level.text.far, 3); }
  }

  sync(dt) {
    const g = this.model.group; g.position.copy(this.pos); g.rotation.y = this.yaw;
    let slope = 0; const down = this.host ? !!this.host.stands : this.grounded; // whether her paws are on the ground
    if (down) { const d = 0.3, s = Math.sin(this.yaw) * d, c = Math.cos(this.yaw) * d, ph = this.game.level.physics, a = ph.ground(this.pos.x + s, this.pos.z + c, this.pos.y + 0.35).y, b = ph.ground(this.pos.x - s, this.pos.z - c, this.pos.y + 0.35).y; let up = a - b;
      if ((this.host ? this.hostSpeed || 0 : this.speed) < 0.3) { const y = this.pos.y, side = (h, m) => (Math.abs(h - 2 * m) < 0.1 || Math.abs(h) < Math.abs(2 * m) ? h : 2 * m); up = side(a - y, ph.ground(this.pos.x + s / 2, this.pos.z + c / 2, y + 0.35).y - y) - side(b - y, ph.ground(this.pos.x - s / 2, this.pos.z - c / 2, y + 0.35).y - y); } /* standing still in front of a crate or a step is not a hillside: what lies between counts as well */
      if (Math.abs(up) < 0.62) slope = -Math.atan2(up, 2 * d); }
    this.slope = slope;
    // While she goes to and fro at somebody's legs the view stays where it is
    const R = this.rub; this.steady = R ? damp(this.steady, 1, 1.6, dt) : 0; if (R) this.sway.set((R.mid.x - this.pos.x) * this.steady, 0, (R.mid.z - this.pos.z) * this.steady); else this.sway.multiplyScalar(Math.exp(-3.5 * dt));
    this.tuck = this.#tucked(dt); g.position.x -= Math.sin(this.yaw) * this.tuck; g.position.z -= Math.cos(this.yaw) * this.tuck;
    if (dt > 0) this.model.update(dt, { pose: this.pose, speed: this.host ? this.hostSpeed || 0 : this.sliding ? 0 : Math.max(this.speed, Math.abs(this.turn) * 0.9), grounded: down || !!this.host?.spinning, slope: this.slope, lean: R ? -R.side * R.lean * 0.13 : -this.turn * smooth(3, 8, this.speed) * 0.22, turn: this.host?.spinning ? clamp(this.host.spinning * 0.4, -1, 1) : this.turn, spin: this.host?.spinning, wiggle: this.wiggle, curl: this.host?.curls, way: this.host?.curlTo || (Math.sin((this.host?.view?.yaw ?? this.game.rig.yaw) - this.yaw) < 0 ? 1 : -1), /* she curls up so that one sees her face */ happy: this.happy > 0 });
  }
  /** Her head reaches much further forward than the circle that bumps into things. So in front of a wall she is drawn a little further back, by as much as her head would be in it. */
  #tucked(dt) {
    const W = this.game.rig?.walls, old = this.tuck || 0; if (!W || !dt) return this.host ? 0 : old; if (this.host) return damp(old, 0, 9, dt);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), { x, y, z } = this.pos, up = Math.sin(-this.slope), k = Math.cos(this.slope); let d = NOSE + 0.15; for (const [u, h] of HEAD) d = W.ray(x + c * u - s * 0.15, y + h - up * 0.15, z - s * u - c * 0.15, s * k, up, c * k, d);
    if (d > NOSE) { const ph = this.game.level.physics; for (let q = 0.24; q < NOSE && d > NOSE; q += 0.05) if (ph.solid(x + s * k * q, y + 0.32 + up * q, z + c * k * q, 0, true) || ph.solid(x + s * k * q, y + 0.52 + up * q, z + c * k * q, 0, true)) d = q + 0.12; } // posts, trunks, and where only the solid boxes are known
    let want = clamp(NOSE + 0.15 - d, 0, 0.36); if (want > 0) want = Math.min(want, Math.max(0, W.ray(x, y + 0.36, z, -s * k, -up, -c * k, 0.7) - 0.32)); return want > old ? Math.min(want, old + (this.speed + 3) * dt) : damp(old, want, 9, dt);
  }
}

const NOSE = 0.49, HEAD = [[0, 0.3], [0, 0.57], [0, 0.67], [-0.08, 0.47], [0.08, 0.47]]; // how far her nose is in front of her middle, and where to look for a wall in front of it: how far to the side, how high
/** Places on the cat that should be in view: how far to the front, how high. */
const BODY = [[0.3, 0.36], [0.05, 0.28], [-0.25, 0.24]];
/** The moments ahead at which the camera looks for what will come in between, in seconds, and how fast it comes closer for that, in meters per second */
const AHEAD = [0.07, 0.14, 0.21, 0.29, 0.38, 0.48], PULL = 5;
const TILT = new THREE.Euler(0, 0, 0, 'YXZ'), CORNERS = [0, 1, 2, 3].map(() => new THREE.Vector3());

/** Orbit camera that follows the cat and never ends up inside a wall. `walls` is what is drawn, see walls.js. */
export class CameraRig {
  constructor(camera) { this.cam = camera; this.yaw = 0; this.pitch = 0.24; this.dist = 3.3; this.wantDist = 3.3; this.focus = new THREE.Vector3(); this.idle = 9; this.shake = 0; this.v = new THREE.Vector3(); }
  snap(p) { this.hides = this.peek = this.thin = this.veil = this.stay = this.deep = this.over = this.climb = this.spin = this.less = 0; this.was = undefined; this.focus.copy(p.pos); this.focus.y += 0.5; this.yaw = p.yaw + Math.PI; this.pitch = 0.24; this.dist = this.wantDist; }
  update(dt, input, p, physics, set) {
    const moved = Math.abs(input.lookX) + Math.abs(input.lookY) > 0; this.idle = moved ? 0 : this.idle + dt;
    // The whole picture can turn over, for as long as somebody asks for it with every picture (town/overtoys.js). Left is right then, and up is down
    this.turned = clamp((this.turned || 0) + (this.roll ? dt : -dt) / 1.5); this.roll = 0; const Z = smooth(0, 1, this.turned), way = (this.upside = this.turned > 0.5) ? -1 : 1;
    this.yaw -= way * input.lookX * 0.0023 * set.sens; this.pitch = clamp(this.pitch + way * input.lookY * 0.0019 * set.sens * (set.invert ? -1 : 1), -0.32, 1.3);
    this.wantDist = clamp(this.wantDist + input.zoom * 0.35, 1.5, 7);
    // Drift gently behind the cat when the player is not steering the camera: never fast, hardly at all when running sideways, and not when running this way
    let turn = 0; const own = p.host?.free, ride = p.host?.chase && !own; if (this.idle > (p.host ? 0.7 : 1.2) && p.speed > 1.5 && (!p.host || ride || own)) { const d = wrapAngle(p.yaw + Math.PI - this.yaw), ahead = ride ? 1 : smooth(-0.35, 0.75, input.move.y - Math.abs(input.move.x) * 0.25), most = ride ? 1.7 : 0.75; turn = clamp(d * (ride ? 2.4 : 1.1), -most, most) * ahead * smooth(p.host ? 0.7 : 1.2, 2.4, this.idle); this.pitch = damp(this.pitch, 0.26, 0.5, dt); }
    this.swing = damp(this.swing || 0, turn, moved ? 30 : 4, dt); this.yaw += this.swing * dt;
    this.lean = damp(this.lean || 0, this.near || 0, this.near ? 1.5 : 2.4, dt); this.near = 0; // something small right beside her is worth coming closer for, as long as somebody says so with every picture
    const shot = p.host?.view; if (shot && this.idle > 0.8) { this.yaw = dampAngle(this.yaw, shot.yaw, 1.7, dt); this.pitch = damp(this.pitch, shot.pitch, 1.7, dt); }
    const T = this.v.set(p.pos.x + p.sway.x, p.pos.y + (p.stalking ? 0.38 : 0.52), p.pos.z + p.sway.z); if (shot) T.copy(shot.look); else T.y = Math.min(T.y, physics.ceiling(p.pos.x, p.pos.z, p.pos.y + 0.3) - 0.16); // not up inside a low roof
    this.focus.x = damp(this.focus.x, T.x, 16, dt); this.focus.z = damp(this.focus.z, T.z, 16, dt); this.focus.y = damp(this.focus.y, T.y, 9, dt);
    this.room = damp(this.room || 0, p.game.level.indoors?.(p.pos) || 0, 3, dt); const max = shot ? shot.dist : this.wantDist * (1 - this.room * 0.26) * (p.stalking ? 0.8 : 1) * (1 + smooth(5, 9, p.speed) * 0.14) * (1 - this.lean * 0.4), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), F = this.focus; this.deep = clamp((this.deep || 0) + (this.walls?.inside(F.x, F.y, F.z) ? dt : -dt * 2), 0, 0.4); this.lost = this.deep > (this.lost ? 0.05 : 0.25);
    const fixed = shot && !shot.loose, W = this.lost || fixed ? null : this.walls; // while she is in a heap of hay, look at the heap from outside; and a fixed view has been chosen by hand
    // How far back the view can go from the focus, or from `up` above it, or from where it will be `on` seconds from now: as far as the boxes allow, and as far as nothing that is drawn stands in between
    const vx = p.vel.x, vz = p.vel.z, ax = (on, t) => (vx * Math.cos(t) + vz * Math.sin(t)) * on, az = (on, t) => (vz * Math.cos(t) - vx * Math.sin(t)) * on;
    const clear = (a, side = 0, up = 0, on = 0, arc = 0) => { if (shot?.below) return max; /* a room under the ground: for the boxes there is only ground down there */
      const c = Math.cos(a), s = side ? Math.sin(this.yaw + side) : sy, k = side ? Math.cos(this.yaw + side) : cy, x = s * c, y = Math.sin(a), z = k * c, X = F.x + ax(on, arc), Z = F.z + az(on, arc), Y = F.y + up + (on ? Math.max(0, physics.heightAt(X, Z) - physics.heightAt(F.x, F.z)) : 0); /* uphill she will be higher, too */ let room = max; for (let d = 0.12; d <= max; d += 0.09) if (physics.solid(X + x * d, Y + y * d, Z + z * d, 0.13)) { room = Math.max(0.12, d - 0.11); break; } if (!W) return room;
      // Five looks, wider apart further out, as the picture is. Three of them stopped is a wall, fewer is the leg of a chair
      const e = 0.13 / room; let n = 0, l = room; for (let i = 0; i < 5 && n + 5 - i > 2; i++) { const u = i === 1 || i === 2 ? (i * 2 - 3) * e : 0, v = i > 2 ? (i * 2 - 7) * e : 0, dx = x + k * u - s * y * v, dy = y + c * v, dz = z - s * u - k * y * v, m = Math.hypot(dx, dy, dz), r = W.ray(X, Y, Z, dx / m, dy / m, dz / m, room + 0.16); if (r < room + 0.16) { n++; l = Math.min(l, r - 0.16); } } return n > 2 ? Math.max(0.12, l) : room;
    };
    // Rising ground behind the cat: look down from just high enough to see over it. This changes smoothly, because the ground does
    let lift = 0; const H = p.host?.brim || physics.heightAt; if (F.y > H(F.x, F.z)) for (let d = 0.8; d <= max; d += 0.2) lift = Math.max(lift, Math.atan2(H(F.x + sy * d, F.z + cy * d) + 0.24 - F.y, d) - this.pitch);
    lift = Math.min(lift, 0.95, Math.max(0, 1.4 - this.pitch)); const L0 = this.lift || 0, rise = clamp((lift - L0) * 5, -0.55, 1.15); this.rise = damp(this.rise || 0, rise, 12, dt); this.lift = Math.max(0, L0 + this.rise * dt); this.peek = damp(this.peek || 0, this.hides > 0.25 ? 0.6 : 0, this.hides > 0.25 ? 2.2 : 0.9, dt); const pt = Math.min(Math.max(this.pitch, 1.4), this.pitch + this.lift + this.peek);
    // A wall close behind: there is no room back there, so the view climbs and looks over the cat instead of pressing against her
    const back = clear(pt); let over = fixed ? 0 : smooth(1.2, 0.35, back) * smooth(1.35, 0.9, pt) * 0.8, top = 9; if (over > 0.01 || this.over > 0.01) { top = physics.ceiling(F.x, F.z, F.y - 0.1) - F.y; if (W) top = W.ray(F.x, F.y, F.z, 0, 1, 0, Math.min(top, 1.2)); top = Math.max(0, top - 0.24); for (let h = 0.1; h <= Math.min(top, 0.85); h += 0.1) if (physics.solid(F.x + sy * 0.12, F.y + h, F.z + cy * 0.12, 0.04)) { top = h - 0.1; break; } over = Math.min(over, top); } this.climb = damp(this.climb || 0, clamp((over - (this.over || 0)) * 9, -0.8, Math.max(0.3, 1.4 - Math.max(0, this.rise))), 14, dt); this.over = Math.max(0, (this.over || 0) + this.climb * dt); const up = Math.min(this.over, top);
    const free = up > 0.02 ? Math.min(back, clear(pt, 0, up)) : back, cp = Math.cos(pt), dx = sy * cp, dy = Math.sin(pt), dz = cy * cp, Y = F.y + up;
    // Something in between: come closer quickly, but not in one jump unless the camera would be inside it. So look at where she is going to be and which way the view will have turned by then, find the moment when something comes in between, and be as close as that by then, at an even speed
    const w = (this.spin = damp(this.spin || 0, clamp(wrapAngle(this.yaw - (this.was ?? this.yaw)) / Math.max(dt, 1e-3), -5, 5), 15, dt)); this.was = this.yaw; const fast = Math.abs(w) > 0.5, goes = !p.host && p.speed > 1.5; let soft = free, need = 0, most = max;
    if (fast || goes) {
      let last = 0, was = free, t0 = 0; const at = (on) => { const turn = clamp(w, -3, 3) * on; let to = goes ? on : 0; if (goes) { const X = F.x + ax(on, turn / 2), Z = F.z + az(on, turn / 2); if (physics.solid(X, Y + Math.max(0, physics.heightAt(X, Z) - physics.heightAt(F.x, F.z)), Z, 0.05)) to = last; else last = Math.max(last, on); } /* a wall in front of her: she gets no further than that */ return Math.max(0.3, clear(pt, turn, up, to, (turn / 2) * (to / on))); };
      for (const on of AHEAD) { let v = at(on), t = on; if (v < was - 0.3) { let a = t0, b = on; for (let k = 0; k < 5; k++) { const m = (a + b) / 2, q = at(m); if (q < was - 0.3) { b = m; v = Math.min(v, q); } else a = m; } t = a; } /* a corner is closest right when it comes in */ need = Math.max(need, (this.dist - v) / Math.max(t - 0.02, 0.035)); most = Math.min(most, v + PULL * t); was = v; t0 = on; }
    }
    if (!fast) for (const s of goes ? [-0.13, 0.13] : [-0.13, 0.13, -0.28, 0.28]) { const v = clear(pt, s, up); soft = Math.min(soft, Math.max(free * 0.62, lerp(max, v, Math.abs(s) < 0.2 ? 0.85 : 0.5))); } // and feelers to both sides
    this.dip = damp(this.dip || 0, shot?.dip || 0, 2.5, dt); const c = this.cam.position, D = Math.max(this.dist, 2.4), tilt = Math.min(1.45, Math.atan2(D * dy - 0.12 + this.dip, D * cp) + this.over * (0.85 + Math.max(0, 0.15 - pt))), put = (d) => c.set(F.x + dx * d, Y + dy * d, F.z + dz * d); this.tilt = tilt; this.cam.quaternion.setFromEuler(TILT.set(-tilt + Z * 0.27, this.yaw, Z * Math.PI)); // the same angle from near and far
    if (soft < this.dist) this.dist = Math.max(soft, damp(this.dist, soft, fast || goes ? 13 : 5, dt), this.dist - 13 * dt); this.pull = damp(this.pull || 0, need > PULL ? Math.min(need * 1.04, 14) : 0, 60, dt); this.dist = Math.max(0.3, this.dist - this.pull * dt); if (free < this.dist) { const d = damp(this.dist, free, 13, dt); this.dist = physics.solid(F.x + dx * d, Y + dy * d, F.z + dz * d, 0.06) || (put(d), this.#cuts(physics)) ? free : d; } else if (Math.min(soft, most) > this.dist) this.dist = Math.min(most, damp(this.dist, soft, 2.6, dt));
    // In a room a post or a chair can stand between her and the camera for as long as the player likes. Then the view comes round to this side of it, without haste
    let want = 0; if (W && this.room > 0.3) { put(this.dist); const x = c.x - p.pos.x, y = c.y - p.pos.y - 0.3, z = c.z - p.pos.z, l = Math.hypot(x, y, z) || 1, h = Math.min(W.ray(F.x, Y, F.z, dx, dy, dz, this.dist), (W.ray(p.pos.x, p.pos.y + 0.3, p.pos.z, x / l, y / l, z / l, l) / l) * this.dist); if (h < this.dist - 0.04) want = Math.min(this.dist - 0.42, this.dist - h + 0.2);
      // Behind something low, such as a settee, coming closer does not help: then it rises until it can see over it
      const s = Math.sin(p.yaw), k = Math.cos(p.yaw); let n = 0; for (const [f, u] of BODY) { const X = p.pos.x + s * f, U = p.pos.y + u, Z = p.pos.z + k * f, q = Math.hypot(c.x - X, c.y - U, c.z - Z) || 1; if (W.ray(X, U, Z, (c.x - X) / q, (c.y - U) / q, (c.z - Z) / q, q) < q - 0.02) n++; } this.hides = n > 1 ? Math.min(1.2, (this.hides || 0) + dt) : Math.max(0, (this.hides || 0) - dt); } else this.hides = 0;
    this.veil = want > 0 ? (this.veil || 0) + dt : 0; this.stay = want > 0 ? 0.45 : Math.max(0, (this.stay || 0) - dt); this.thin = want > 0 && this.veil > 0.05 ? damp(this.thin || 0, want, 11, dt) : this.stay ? this.thin || 0 : damp(this.thin || 0, 0, 2.4, dt);
    // Something thin, such as a post or a trunk, right where the camera is: stay on this side of it
    let less = 0; put(this.dist); while (this.#cuts(physics) && less < 0.9 && this.dist - less > 0.3) put(this.dist - (less += 0.1)); this.less = Math.max(less, damp(this.less || 0, 0, 3, dt)); put(Math.max(0.12, this.dist - Math.max(this.less, this.thin)));
    this.shake = Math.max(0, this.shake - dt); const k = this.shake * 0.05; if (k) { c.x += (Math.random() - 0.5) * k; c.y += (Math.random() - 0.5) * k; }
    shared.uCatWay.value.set(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    // Nobody wants to see a cat from the inside
    { const s = Math.sin(p.yaw), k = Math.cos(p.yaw), m = p.model.group, q = m.position, t = clamp((c.x - q.x) * s + (c.z - q.z) * k, -0.3, 0.38); m.visible = Math.hypot(c.x - q.x - s * t, c.y - q.y - 0.3, c.z - q.z - k * t) > (m.visible ? 0.3 : 0.34); }
    const f = shot?.fov ?? lerp(54, 63, smooth(5, 9, p.speed)) + (p.host?.wide || 0) + Z * 14; this.cam.fov = damp(this.cam.fov, f, 4, dt); this.cam.near = lerp(0.045, 0.08, smooth(0.5, 1.5, this.dist)); this.cam.updateProjectionMatrix();
  }
  /** Would something cut through the picture here? Looks along the edges and the diagonals of the small pyramid between the eye and the front of the picture. */
  #cuts(physics) {
    const { cam, walls: W } = this, c = cam.position, e = cam.matrix.elements; if (physics.trunk(c.x, c.y, c.z, 0.16)) return true; if (!W) return false; cam.updateMatrix(); const n = cam.near + 0.02, h = n * Math.tan((cam.fov * Math.PI) / 360) + 0.01, w = h * cam.aspect;
    CORNERS.forEach((q, i) => { const a = i === 1 || i === 2 ? w : -w, b = i > 1 ? h : -h; q.set(c.x + e[0] * a + e[4] * b - e[8] * n, c.y + e[1] * a + e[5] * b - e[9] * n, c.z + e[2] * a + e[6] * b - e[10] * n); }); return CORNERS.some((q) => W.between(c, q)) || W.between(CORNERS[0], CORNERS[2]) || W.between(CORNERS[1], CORNERS[3]);
  }
}
