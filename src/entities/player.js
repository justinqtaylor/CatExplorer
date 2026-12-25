import * as THREE from 'three';
import { CAT_SCALE } from './catModel.js';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../core/util.js';

const RADIUS = 0.2, HEIGHT = 0.5, STEP = 0.32, GRAVITY = 19, JUMP = 8.3;
const SPEED = { stalk: 1.5, walk: 4.3, sprint: 8.8 };

/** The cat: movement, jumping, pouncing, and handing control to a toy (rope, sheep, cushion) while playing with it. */
export class Player {
  /** `gifts` is what this cat is good at, see chooser.js. */
  constructor(game, model, gifts) {
    this.game = game; this.model = model; this.gifts = gifts;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.grounded = true; this.host = null; this.pose = 'stand';
    this.coyote = 0; this.buffer = 0; this.idle = 0; this.air = 0; this.lunging = false; this.lungeAim = null; this.swatT = 0; this.happy = 0; this.safe = new THREE.Vector3(); this.safeT = 0; this.fallFrom = 0; this.speed = 0; this.turn = 0; this.slope = 0; this.stepPh = 0; this.surface = null; this.peak = 0; this.n = new THREE.Vector3(); this.wet = 0; this.stalking = false; this.lastLanding = null; this.jammed = 0;
    // Set by the level: something to look at, and a reason to lie down
    this.gaze = null; this.nestle = false;
  }
  spawn({ x, z, yaw }) {
    this.host = null; this.lunging = this.flung = false; this.lungeAim = null; this.swatT = 0; this.pos.set(x, this.game.level.physics.ground(x, z, 1e4).y, z); this.vel.set(0, 0, 0); this.yaw = yaw; this.safe.copy(this.pos); this.grounded = true; this.peak = this.pos.y; this.sync(0);
  }
  /** Point in front of the cat's chest, used for reach checks. */
  front(out, d = 0.35) { return out.set(this.pos.x + Math.sin(this.yaw) * d, this.pos.y + 0.25, this.pos.z + Math.cos(this.yaw) * d); }

  attach(host) { this.host = host; this.lunging = false; this.vel.set(0, 0, 0); this.idle = 0; }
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
    const s = Math.sin(camYaw), c = Math.cos(camYaw), wx = m.x * c - m.y * s, wz = -m.x * s - m.y * c;
    this.swatT -= dt; this.happy = Math.max(0, this.happy - dt); this.wiggle = false;
    if (this.host) {
      this.lastLanding = null;
      if (!this.host.control(dt, this, input, { x: wx, z: wz, mag })) this.release(this.vel.x, this.vel.y, this.vel.z);
      this.sync(dt); return;
    }
    this.stalking = input.is('stalk') && this.grounded;
    const top = this.stalking ? SPEED.stalk : input.is('sprint') ? SPEED.sprint : SPEED.walk, want = top * this.gifts.run * mag;
    // Ice has next to no grip
    this.grip = !this.grounded ? 1 : this.surface ? this.surface.grip ?? 1 : level.grip?.(this.pos) ?? 1;
    const rate = this.grounded ? (mag > 0.05 ? 7 : 11) * this.grip : this.lunging ? 0.6 : 4.2;
    if (this.lunging && this.lungeAim) { const d = Math.hypot(this.lungeAim.x - this.pos.x, this.lungeAim.z - this.pos.z) || 1, v = Math.min(10.5, Math.max(2.5, d / 0.2)); this.vel.x = damp(this.vel.x, ((this.lungeAim.x - this.pos.x) / d) * v, 5, dt); this.vel.z = damp(this.vel.z, ((this.lungeAim.z - this.pos.z) / d) * v, 5, dt); }
    else if (this.grounded || mag > 0.05) { this.vel.x = damp(this.vel.x, mag ? (wx / mag) * want : 0, rate, dt); this.vel.z = damp(this.vel.z, mag ? (wz / mag) * want : 0, rate, dt); }
    // Letting go in mid-air brakes gently, so landing on small things is easy
    else if (!this.lunging && !this.flung) { this.vel.x = damp(this.vel.x, 0, 5.5, dt); this.vel.z = damp(this.vel.z, 0, 5.5, dt); }
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    const before = this.yaw;
    if (mag > 0.05 && !this.lunging) this.yaw = dampAngle(this.yaw, Math.atan2(wx, wz), this.grounded ? 9 : 5, dt);
    this.turn = damp(this.turn, clamp(wrapAngle(this.yaw - before) / Math.max(dt, 0.001) / 4, -1, 1), 10, dt);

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

  #bounds(dt, level) {
    this.safeT -= dt;
    const ground = level.heightAt(this.pos.x, this.pos.z);
    if (this.grounded && this.safeT < 0 && (this.surface ? this.pos.y > 0.15 : ground > 0.75 && this.n.y > 0.7)) { this.safe.copy(this.pos); this.safeT = 0.4; }
    if (this.pos.y < -0.12 && ground < -0.1) { this.game.splash(this.pos); this.pos.copy(this.safe); this.vel.set(0, 0, 0); this.grounded = false; this.peak = this.pos.y; this.lunging = false; this.wet = 3; this.sync(0); }
    if (this.wet > 0) { this.wet -= dt; if (Math.random() < 0.5) this.game.particles.splash({ x: this.pos.x, y: this.pos.y + 0.3, z: this.pos.z }, 1); }
    const r = Math.hypot(this.pos.x, this.pos.z), B = level.bound; if (r > B) { this.pos.x *= B / r; this.pos.z *= B / r; this.game.hud.hint(level.text.far, 3); }
  }

  sync(dt) {
    const g = this.model.group; g.position.copy(this.pos); g.rotation.y = this.yaw;
    let slope = 0; const down = this.host ? !!this.host.stands : this.grounded; // whether her paws are on the ground
    if (down) { const d = 0.3, s = Math.sin(this.yaw) * d, c = Math.cos(this.yaw) * d, ph = this.game.level.physics, a = ph.ground(this.pos.x + s, this.pos.z + c, this.pos.y + 0.35).y, b = ph.ground(this.pos.x - s, this.pos.z - c, this.pos.y + 0.35).y; if (Math.abs(a - b) < 0.62) slope = -Math.atan2(a - b, 2 * d); }
    this.slope = slope;
    if (dt > 0) this.model.update(dt, { pose: this.pose, speed: this.host ? this.hostSpeed || 0 : this.sliding ? 0 : this.speed, grounded: down, slope: this.slope, lean: -this.turn * smooth(3, 8, this.speed) * 0.22, turn: this.turn, wiggle: this.wiggle, happy: this.happy > 0 });
  }
}

/** Orbit camera that follows the cat and never ends up inside a wall. */
export class CameraRig {
  constructor(camera) { this.cam = camera; this.yaw = 0; this.pitch = 0.24; this.dist = 3.3; this.wantDist = 3.3; this.focus = new THREE.Vector3(); this.idle = 9; this.shake = 0; this.v = new THREE.Vector3(); }
  snap(p) { this.focus.copy(p.pos); this.focus.y += 0.5; this.yaw = p.yaw + Math.PI; this.pitch = 0.24; this.dist = this.wantDist; }
  update(dt, input, p, physics, set) {
    const moved = Math.abs(input.lookX) + Math.abs(input.lookY) > 0; this.idle = moved ? 0 : this.idle + dt;
    this.yaw -= input.lookX * 0.0023 * set.sens; this.pitch = clamp(this.pitch + input.lookY * 0.0019 * set.sens * (set.invert ? -1 : 1), -0.32, 1.3);
    this.wantDist = clamp(this.wantDist + input.zoom * 0.35, 1.5, 7);
    // Drift gently behind the cat when the player is not steering the camera: never fast, hardly at all when running sideways, and not when running this way
    let turn = 0; const ride = p.host?.chase; if (this.idle > (p.host ? 0.7 : 1.2) && p.speed > 1.5 && (!p.host || ride)) { const d = wrapAngle(p.yaw + Math.PI - this.yaw), ahead = ride ? 1 : smooth(-0.35, 0.75, input.move.y - Math.abs(input.move.x) * 0.25), most = ride ? 1.7 : 0.75; turn = clamp(d * (ride ? 2.4 : 1.1), -most, most) * ahead * smooth(p.host ? 0.7 : 1.2, 2.4, this.idle); this.pitch = damp(this.pitch, 0.26, 0.5, dt); }
    this.swing = damp(this.swing || 0, turn, moved ? 30 : 4, dt); this.yaw += this.swing * dt;
    const shot = p.host?.view; if (shot && this.idle > 0.8) { this.yaw = dampAngle(this.yaw, shot.yaw, 1.7, dt); this.pitch = damp(this.pitch, shot.pitch, 1.7, dt); }
    const T = this.v.set(p.pos.x, p.pos.y + (p.stalking ? 0.38 : 0.52), p.pos.z); if (shot) T.copy(shot.look); else T.y = Math.min(T.y, physics.ceiling(p.pos.x, p.pos.z, p.pos.y + 0.3) - 0.16); // not up inside a low roof
    this.focus.x = damp(this.focus.x, T.x, 16, dt); this.focus.z = damp(this.focus.z, T.z, 16, dt); this.focus.y = damp(this.focus.y, T.y, 9, dt);
    this.room = damp(this.room || 0, p.game.level.indoors?.(p.pos) || 0, 3, dt); const max = shot ? shot.dist : this.wantDist * (1 - this.room * 0.26) * (p.stalking ? 0.8 : 1) * (1 + smooth(5, 9, p.speed) * 0.14); const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), clear = (a, side = 0) => { const c = Math.cos(a), x = (side ? Math.sin(this.yaw + side) : sy) * c, y = Math.sin(a), z = (side ? Math.cos(this.yaw + side) : cy) * c; for (let d = 0.12; d <= max; d += 0.09) if (physics.solid(this.focus.x + x * d, this.focus.y + y * d, this.focus.z + z * d, 0.1)) return Math.max(0.12, d - 0.13); return max; };
    // Rising ground behind the cat: look down from just high enough to see over it. This changes smoothly, because the ground does
    let lift = 0; const F = this.focus, H = physics.heightAt; if (F.y > H(F.x, F.z)) for (let d = 0.8; d <= max; d += 0.2) lift = Math.max(lift, Math.atan2(H(F.x + sy * d, F.z + cy * d) + 0.24 - F.y, d) - this.pitch);
    // A wall close behind, and it stays there: go up slowly instead of pressing against the cat
    const near = clear(this.pitch + Math.min(lift, 0.9)); this.tight = near < 0.95 ? Math.min(0.6, (this.tight || 0) + dt) : Math.max(0, (this.tight || 0) - dt * 0.5); if (this.tight > 0.3) { let best = near; for (const k of [0.3, 0.6, 0.9]) { const v = this.pitch + k < 1.4 ? clear(this.pitch + k) : 0; if (v > best + 0.15) { best = v; lift = Math.max(lift, k); if (v > 1.3) break; } } }
    lift = Math.min(lift, 0.95, Math.max(0, 1.4 - this.pitch)); const L0 = this.lift || 0, rise = clamp((lift - L0) * 5, -0.55, 1.15); this.rise = damp(this.rise || 0, rise, 12, dt); this.lift = Math.max(0, L0 + this.rise * dt); const pt = this.pitch + this.lift, free = Math.min(max, clear(pt)), cp = Math.cos(pt), dx = sy * cp, dy = Math.sin(pt), dz = cy * cp;
    // Something in between: come closer quickly, but not in one jump unless the camera would be inside it
    let soft = free; for (const w of [0.13, 0.28]) for (const s of [-w, w]) soft = Math.min(soft, Math.max(free * 0.62, lerp(max, clear(pt, s), w < 0.2 ? 0.85 : 0.5))); // feelers to both sides see it coming
    if (free >= this.dist && soft < this.dist) this.dist = damp(this.dist, soft, 5, dt); else if (free < this.dist) { const d = damp(this.dist, free, 13, dt); this.dist = physics.solid(F.x + dx * d, F.y + dy * d, F.z + dz * d, 0.06) ? free : d; } else this.dist = damp(this.dist, soft, 2.6, dt);
    this.shake = Math.max(0, this.shake - dt); const k = this.shake * 0.05;
    this.cam.position.set(this.focus.x + dx * this.dist + (Math.random() - 0.5) * k, this.focus.y + dy * this.dist + (Math.random() - 0.5) * k, this.focus.z + dz * this.dist);
    this.dip = damp(this.dip || 0, shot?.dip || 0, 2.5, dt); this.cam.lookAt(F.x, F.y + (0.12 - this.dip) * Math.min(1, this.dist / 2.4), F.z); // the same angle from near and far
    p.model.group.visible = this.dist > 0.4; // nobody wants to see a cat from the inside
    const f = lerp(54, 63, smooth(5, 9, p.speed)); this.cam.fov = damp(this.cam.fov, f, 4, dt); this.cam.updateProjectionMatrix();
  }
}
