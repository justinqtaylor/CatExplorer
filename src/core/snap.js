import * as THREE from 'three';
import { clamp, damp } from './util.js';
import { CATS } from './chooser.js';

// Taking a picture. P stops the game and hides everything that is written on the screen. The camera can then go anywhere near the cat, and she looks into it. A click saves what there is to see, with a white edge and the name of the place, like a postcard.

const V = THREE.Vector3, $ = (id) => document.getElementById(id), to = new V(), eye = new V(), POSES = [null, 'sit', 'loaf', 'stand', 'stalk', 'sleep'], KEYS = [['Mouse', 'Look'], ['Scroll', 'Nearer or further'], ['W A S D', 'Move the picture'], ['Space', 'Another pose'], ['Click', 'Take it'], ['P', 'Done']];

export class Snap {
  constructor(game) { this.game = game; this.pos = new V(); }
  open() {
    const G = this.game, r = G.rig, p = G.player; if (G.state !== 'play' || G.going) return; G.state = 'snap'; G.audio.trill(); this.t = 0; this.yaw = r.yaw; this.pitch = clamp(r.pitch, -0.3, 1.3); this.dist = this.want = clamp(r.dist, 1.1, 7); this.side = this.up = 0; this.wantSide = this.wantUp = 0; this.pose = 0; this.free = p.grounded && !p.host; this.was = { pose: p.pose, at: G.camera.position.clone(), turn: G.camera.quaternion.clone() }; this.ask = false; this.base = p.pos.clone(); this.base.y += 0.42;
    this.el ||= document.body.appendChild(Object.assign(document.createElement('div'), { id: 'snap' })); this.el.innerHTML = `<p>${KEYS.filter(([k]) => this.free || k !== 'Space').map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('')}</p><i></i>`; this.el.className = 'on';
  }
  /** Back to the game, which goes on where it stood still. */
  close() { const G = this.game; if (G.state !== 'snap') return; this.el.className = ''; clearTimeout(this.kt); G.state = 'play'; G.player.pose = this.was.pose; G.camera.position.copy(this.was.at); G.camera.quaternion.copy(this.was.turn); G.input.held.clear(); G.input.endFrame(); G.player.model.lookT.yaw = G.player.model.lookT.pitch = 0; }
  update(dt) {
    const G = this.game, I = G.input, p = G.player, s = G.settings, m = I.move, ph = G.level.physics, cam = G.camera; this.t += dt; if (I.hit('snap') && this.t > dt) { this.close(); return; } if (I.hit('act') && this.t > 0.25) this.ask = true; if (I.hit('jump') && this.free) { this.pose = (this.pose + 1) % POSES.length; }
    this.yaw -= I.lookX * 0.0023 * s.sens; this.pitch = clamp(this.pitch + I.lookY * 0.0019 * s.sens * (s.invert ? -1 : 1), -0.45, 1.4); this.want = clamp(this.want * (1 + I.zoom * 0.09), 0.75, 11); this.wantSide = clamp(this.wantSide + m.x * dt * 1.3, -3, 3); this.wantUp = clamp(this.wantUp + m.y * dt * 1.1, -0.3, 2.4); this.side = damp(this.side, this.wantSide, 9, dt); this.up = damp(this.up, this.wantUp, 9, dt); this.dist = damp(this.dist, this.want, 9, dt);
    // Where the picture is aimed at, and how far back there is room
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), at = to.copy(this.base), walls = G.rig.walls; for (const [x, y, z, l] of [[0, 1, 0, this.up], [cy, 0, -sy, this.side]]) { const g = Math.sign(l); let q = 0; while (q < Math.abs(l) && !ph.solid(at.x + x * g * (q + 0.12), at.y + y * g * (q + 0.12), at.z + z * g * (q + 0.12), 0.08)) q += 0.05; q = Math.min(q, Math.abs(l)); at.x += x * g * q; at.y += y * g * q; at.z += z * g * q; }
    let room = this.dist; for (let d = 0.2; d < room; d += 0.07) if (ph.solid(at.x + sy * cp * d, at.y + sp * d, at.z + cy * cp * d, 0.12)) { room = Math.max(0.25, d - 0.1); break; } if (walls) room = Math.max(0.25, Math.min(room, walls.ray(at.x, at.y, at.z, sy * cp, sp, cy * cp, room + 0.15) - 0.15));
    cam.position.set(at.x + sy * cp * room, at.y + sp * room, at.z + cy * cp * room); const low = ph.heightAt(cam.position.x, cam.position.z) + 0.09; if (at.y > low - 0.4 && cam.position.y < low) cam.position.y = low; cam.lookAt(at); cam.updateMatrixWorld();
    // She looks into the camera, as long as it is not behind her
    const L = p.model.lookT, dx = cam.position.x - p.pos.x, dz = cam.position.z - p.pos.z, a = Math.atan2(dx, dz) - p.yaw, w = Math.atan2(Math.sin(a), Math.cos(a)); eye.set(p.pos.x, p.pos.y + 0.5, p.pos.z); L.yaw = Math.abs(w) < 1.9 ? clamp(w, -1.1, 1.1) : 0; L.pitch = Math.abs(w) < 1.9 ? -Math.atan2(cam.position.y - eye.y, Math.hypot(dx, dz)) : 0;
    p.model.update(dt, { pose: POSES[this.pose] || this.was.pose, speed: 0, grounded: true, slope: p.slope, lean: 0, turn: 0 }); G.level.see?.(cam.position);
  }
  /** Right after the picture has been drawn, while it is still there. */
  taken() {
    if (!this.ask) return; this.ask = false; const G = this.game, c = G.renderer.domElement, k = Math.min(1, 2800 / c.width), w = Math.round(c.width * k), h = Math.round(c.height * k), e = Math.round(w * 0.022), foot = Math.round(w * 0.055), o = document.createElement('canvas'), x = o.getContext('2d'), serif = getComputedStyle(document.documentElement).getPropertyValue('--serif') || 'serif', name = G.level.name; o.width = w + e * 2; o.height = h + e + foot;
    x.fillStyle = '#fbf8f0'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, e, e, w, h); x.fillStyle = '#3a3128'; x.textBaseline = 'middle'; x.font = `600 ${Math.round(foot * 0.46)}px ${serif}`; x.fillText(name, e, h + e + foot * 0.52); x.textAlign = 'right'; x.font = `${Math.round(foot * 0.34)}px ${serif}`; x.fillStyle = '#7a6d5c'; x.fillText(`${CATS[G.who].name}, ${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`, w + e, h + e + foot * 0.53);
    const A = G.audio; A.hiss({ f0: 3200, f1: 1400, t: 0.04, g: 0.14, q: 0.9 }); A.hiss({ f0: 2100, f1: 900, t: 0.06, g: 0.12, q: 0.9, delay: 0.09 }); this.el.classList.remove('flash'); void this.el.offsetWidth; this.el.classList.add('flash');
    o.toBlob((b) => { if (!b) return; const url = URL.createObjectURL(b), n = (G.settings.shots = (G.settings.shots || 0) + 1), a = document.createElement('a'); G.save(); a.href = url; a.download = `${CATS[G.who].name}, ${name} ${n}.jpg`; a.click(); this.last = b; this.#show(url); }, 'image/jpeg', 0.93);
  }
  #show(url) { this.el.querySelector('figure')?.remove(); const f = document.createElement('figure'); f.innerHTML = '<img alt=""><figcaption>Saved with your downloads</figcaption>'; f.firstChild.src = url; this.el.append(f); clearTimeout(this.kt); this.kt = setTimeout(() => f.remove(), 4200); setTimeout(() => URL.revokeObjectURL(url), 20000); }
}
