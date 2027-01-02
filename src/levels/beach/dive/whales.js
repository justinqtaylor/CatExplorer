import * as THREE from 'three';
import { clamp, damp, smooth, wrapAngle } from '../../../core/util.js';
import { Beast, SWIM } from './beasts.js';
import { edge, heightAt } from './ground.js';
import { aside } from './pod.js';

// The humpback and her calf. She is thirteen meters long, and nobody should have to look for her. The two of them lie in the deep water just beyond the edge of the reef, where the mother rests and the calf plays, and whoever swims out there finds them. When the cat doesn't they come by after a while, right in front of her, wherever she is,
// but never while somebody else is with her (turns.js). When she stays away for long they come round once more. They winter here, from January to April.

const V3 = THREE.Vector3, d = new V3(), e = new V3(), REST = { x: 10, out: 13, y: -12.5 };
/** Skin like wet rubber with fine marks in it, and an eye that has the light of the surface in it. `young`: paler and smoother. */
const HIDE = (young, reef) => ({ key: 'whale' + young, uniforms: { tR: { value: reef } }, vert: 'uniform vec4 uB; varying vec3 vL;', bend: 'vL = position; ' + SWIM.whale, frag: 'uniform sampler2D tR; varying vec3 vL; float gEye;',
  paint: `{ float a = texture2D(tR, vL.zy*vec2(.55, .9) + .3*sign(vL.x)).g, b = texture2D(tR, vL.zx*vec2(1.7, 2.6)).g; diffuseColor.rgb *= .62 + (a*.9 + b*.8)*${young ? '1.0' : '1.5'}; ${young ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105,.118,.125), .30);' : ''} vec3 e = vec3(abs(vL.x) - .87, vL.y - 1.50, vL.z - 4.21); gEye = smoothstep(.112, .092, length(e)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.050,.028,.014), vec3(.003), smoothstep(.062, .046, length(e.yz*vec2(1.5, 1.)))), gEye); gEye *= smoothstep(.026, .012, length(e.yz - vec2(.034, .016))) + .35*smoothstep(.016, .006, length(e.yz - vec2(-.026, -.030))); }`,
  last: 'outgoingLight += gEye*uwDown(-vUW.y)*vec3(.62,.86,.95)*.9;' });
/** How thick she is: along the body, and how far round. In her own measures, the head at +z. */
const ROUND = [[5.6, 0.75], [4.6, 1.15], [3.3, 1.5], [1.9, 1.68], [0.4, 1.6], [-1.1, 1.3], [-2.6, 0.9], [-4, 0.55], [-5.3, 0.4]];

export class Whales {
  constructor(scene, T, reef, shade) {
    const L = { ...T, lods: T.lods.slice(0, 3) }; this.mother = new Beast(scene, L, 'whale', { size: 1, range: 24, cast: shade, bent: true, skin: HIDE(0, reef) }); this.calf = new Beast(scene, L, 'whale', { size: 0.36, range: 24, cast: shade, bent: true, skin: HIDE(1, reef), lods: this.mother.lods });
    if (T.lods[3]) { const g = T.lods[3].clone().rotateY(Math.PI), b = (this.barnacles = new THREE.Mesh(g, this.mother.mesh.material)); b.frustumCulled = false; this.mother.group.add(b); } this.to = new V3(); this.home = new V3(REST.x, REST.y, edge(REST.x) - REST.out); this.hide();
  }
  hide() { this.state = 'away'; this.t = 0; for (const w of [this.mother, this.calf]) { w.p.set(0, -20, -400); w.group.visible = false; } }
  /** She has gone under. They are out there, beyond the edge. */
  arrive() { this.hide(); this.lead = null; this.state = 'rest'; this.next = 150; this.quiet = 99; this.mother.p.copy(this.home); this.calf.p.copy(this.home).add(d.set(3.6, 2.6, 2.5)); this.mother.yaw = this.calf.yaw = 1.9; this.mother.speed = this.calf.speed = 0.5; this.met = false; this.by = false; this.visit = 0; this.rest = 0; this.up = 40; this.cup = 20; this.p0 = 4; }
  get near() { return this.state !== 'away'; }
  /** They come out of the haze from the side, so far off that one does not see where they come from. `look`: which way the camera looks. */
  #come(cat, look) { const s = (this.side = look.x * look.z > 0 ? 1 : -1), far = 62; this.state = 'pass'; this.t = 0; this.by = false; const z = this.#line(cat); this.mother.p.set(cat.x + s * far, -6.5, z); this.mother.yaw = (-s * Math.PI) / 2; this.calf.p.set(cat.x + s * (far - 3), -4.5, z + 3.4); this.calf.yaw = this.mother.yaw; this.mother.speed = this.calf.speed = 3.2; }
  /** On which line they go by: seven meters and a half in front of her, seaward, but never through the edge of the reef. */
  #line(cat) { const z = cat.z - 7.6, lip = edge(cat.x); if (this.boat && Math.abs(cat.x + 28) < 40) return Math.min(z, 12.5); /* past the anchor and its line, not through them */ return z < lip + 3 && z > lip - 6 ? lip - 6 : z; }
  /** How far it is to one of the two. She gives way to them, and so does the camera. */
  far(x, y, z) { if (this.state === 'away') return 99; let l = 99; for (const w of [this.mother, this.calf]) { const s = w === this.mother ? 1 : 0.36, q = Math.hypot(x - w.p.x, y - w.p.y, z - w.p.z); if (q > 9 * s + 2 || !w.back) { l = Math.min(l, q - 7 * s); continue; } e.set(x, y, z).applyMatrix4(w.back); for (const [a, r] of ROUND) l = Math.min(l, (Math.hypot(e.x, (e.y - 0.25) * (e.y < 0.25 ? 0.95 : 1), (e.z - a) * 0.85) - r) * s); } return l; }
  update(dt, cat, look, song) {
    const m = this.mother, c = this.calf; this.t += dt; if (this.state === 'away') return;
    const l = c.p.distanceTo(cat), near = m.p.distanceTo(cat); if ((this.p0 -= dt) < 0) { this.p0 = 22 + Math.random() * 20; song(near); }
    if (this.state === 'pass') {
      const s = this.side, along = (cat.x - m.p.x) * -s, slow = smooth(20, 7, Math.abs(along)), deep = Math.max(heightAt(m.p.x - s * 5, m.p.z) + 4.4, heightAt(m.p.x, m.p.z) + 4.2); /* how near she is, and whether it is still too far to matter */ this.to.set(m.p.x - s * 15, clamp(Math.max(m.p.z < edge(m.p.x) - 4 ? -99 : deep, cat.y + 0.8), cat.z < -40 ? -22 : -7.4, -4.2), this.#line(cat));
      const gap = this.to.z - m.p.z; this.to.z = m.p.z + clamp(gap, -6, 6); m.swim(dt, this.to, 3.2 - 1.75 * slow, 0.2); if (along < -17) { this.by = true; this.state = 'home'; this.t = 0; } m.B.value.y = damp(m.B.value.y, 0.85, 1, dt); m.beat = 0.6 + m.speed * 0.24;
    } else if (this.state === 'home') { const h = this.home, over = m.p.z > edge(m.p.x) - 7; this.to.copy(h); if (over) { this.to.y = Math.max(-6, heightAt(m.p.x, m.p.z) + 4); this.to.z = edge(m.p.x) - 12; } const q = m.swim(dt, this.to, 2.5, 0.2); m.beat = 0.6 + m.speed * 0.24; if (q < 5) { this.state = 'rest'; this.rest = 0; } }
    else {
      // She hangs there, hardly moving, and goes up for a breath now and then
      this.rest += dt; this.up -= dt; const h = this.home, lift = this.up < 0; if (this.up < -26) this.up = 95; this.to.set(h.x + Math.sin(this.rest * 0.045) * 9, lift ? (this.up > -14 ? -2.6 : h.y) : h.y + Math.sin(this.rest * 0.12) * 0.7, h.z - 4 + Math.cos(this.rest * 0.045) * 6); const q = m.p.distanceTo(this.to); m.swim(dt, this.to, lift ? 1.25 : clamp(q * 0.16, 0.22, 0.9), 0.13); m.beat = damp(m.beat, lift ? 0.95 : 0.5, 0.6, dt); m.B.value.y = damp(m.B.value.y, lift ? 0.8 : 0.28, 0.5, dt); if (lift && m.p.y > -3.6 && !this.blew) { this.blew = true; this.onBreath?.(m.p, 1); } if (!lift) this.blew = false;
      if (near < 34) this.next = 260; /* she has found them herself */ if (this.rest > this.next && near > 34 && !this.hold) { this.next = 260; this.state = 'pass'; this.t = 0; this.side = m.p.x > cat.x ? 1 : -1; if (near > 70) this.#come(cat, look); }
    }
    m.pitch = clamp(m.pitch, -0.3, 0.3); m.B.value.z = 0.40 + 0.24 * Math.sin(this.t * 0.21 + 1); m.B.value.y = Math.max(0.1, m.B.value.y); if (near < 26 && Math.abs(wrapAngle(Math.atan2(cat.x - m.p.x, cat.z - m.p.z) - m.yaw)) > 0.6) { /* she turns an eye to her */ e.set(Math.cos(m.yaw), 0, -Math.sin(m.yaw)); m.roll = damp(m.roll, clamp((cat.x - m.p.x) * e.x + (cat.z - m.p.z) * e.z, -1, 1) * -0.16, 0.5, dt); }
    this.#child(dt, cat, l); for (const w of [m, c]) { w.group.rotation.set(w.pitch, w.yaw, w.roll); w.group.updateMatrixWorld(); w.back = (w.back || new THREE.Matrix4()).copy(w.group.matrixWorld).invert(); }
  }
  /** The calf stays at her side, goes up to breathe more often than she does, and comes over to look at whoever is there. */
  #child(dt, cat, l) {
    if (this.lead) return this.lead(dt); // it is busy with her, see leap.js
    const { mother: m, calf: c } = this, s = Math.sin(m.yaw), k = Math.cos(m.yaw); let sp; this.cup -= dt; this.cool = Math.max(0, (this.cool || 0) - dt);
    if (!this.visit && !this.cool && !this.shy && l < 21 && (this.state !== 'pass' || Math.abs(m.p.x - cat.x) < 12)) { this.visit = 0.01; this.look = 0; this.told = false; this.ang = Math.atan2(c.p.z - cat.z, c.p.x - cat.x); }
    if (this.visit) {
      // Round her in a wide curve, closer and closer, and always with one eye on her
      this.visit += dt; this.ang += dt * 0.34; const r = 4.6 + 5 * smooth(9, 0, this.visit); this.to.set(cat.x + Math.cos(this.ang + 0.5) * r, clamp(cat.y + 0.7 + Math.sin(this.visit * 0.3) * 1.2, -26, -2.4), cat.z + Math.sin(this.ang + 0.5) * r); if (l < 8) this.look += dt; sp = l > 11 ? 3.4 : 1.7; if (l > 34 || this.visit > 44 || this.look > 26) { this.visit = 0; this.cool = 60; }
      if (this.look > 5 && !this.told) this.met = this.told = true;
    } else {
      this.cool = Math.max(0, this.cool); const up = this.cup < 0; if (this.cup < -13) { this.cup = 34; this.puffed = false; } const play = this.state === 'rest' ? 1 : 0, w = this.t * 0.16; this.to.set(m.p.x + k * 3.6 + s * 2.5 + play * Math.cos(w) * 6, up && this.cup > -8 ? -1.3 : m.p.y + 2.6 + Math.sin(this.t * 0.31), m.p.z - s * 3.6 + k * 2.5 + play * Math.sin(w) * 6); const q = c.p.distanceTo(this.to); sp = clamp(m.speed * (play ? 0.5 : 1) + q * 0.22, 0.9, 4.6); if (up && c.p.y > -1.9 && !this.puffed) { this.puffed = true; this.onBreath?.(c.p, 0.4); }
    }
    if (c.p.z > edge(c.p.x) - 2) this.to.y = Math.max(this.to.y, heightAt(c.p.x, c.p.z) + 2.2); if (this.boat) aside(this.boat, c.p, 1.15, 9, this.to); c.swim(dt, this.to, sp, this.visit ? 0.85 : 0.6); c.beat = 1.1 + c.speed * 0.5; c.B.value.y = 0.85; c.B.value.z = 0.45 + 0.3 * Math.sin(this.t * 0.4);
    if (this.visit && l < 12) { d.copy(cat).sub(c.p); c.roll = damp(c.roll, clamp(wrapAngle(Math.atan2(d.x, d.z) - c.yaw) * 0.35, -0.6, 0.6), 1, dt); }
  }
  draw(dt, cam) { if (this.state === 'away') { this.mother.group.visible = this.calf.group.visible = false; return; } this.mother.draw(dt, cam); this.calf.draw(dt, cam); if (this.barnacles) this.barnacles.visible = this.mother.p.distanceTo(cam) < 24; }
}
