import * as THREE from 'three';
import { clamp, damp, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { skin } from './stock.js';
import { wet } from './water.js';
import { heightAt } from './ground.js';

// The big ones. Each is one mesh; how it swims is a wave that runs through it, written in GLSL. Their heads are at +z.

const V3 = THREE.Vector3, d = new V3(), e = new V3();
const SWIM = {
  whale: '{ float k = clamp((2.2 - position.z)/8.7, 0., 1.); transformed.y += uB.y*(k*k*1.25*sin(uB.x - k*1.5) - .06*sin(uB.x + 1.)); float f = smoothstep(1.02, 1.55, abs(position.x))*step(-.4, position.z), a = f*(uB.z + .12*sin(uB.x*.5)), s = sign(position.x); vec2 q = vec2(abs(position.x) - 1.05, position.y - .25); transformed.x += s*(q.x*(cos(a) - 1.) - q.y*sin(a)); transformed.y += q.y*(cos(a) - 1.) + q.x*sin(a); }',
  turtle: '{ float s = sign(position.x), ax = abs(position.x), f = smoothstep(.20, .46, ax)*smoothstep(-.02, .12, position.z), w = sin(uB.x), h = smoothstep(.10, .24, ax)*smoothstep(-.26, -.40, position.z); transformed.y += f*(w*.24*uB.y + .02); transformed.z += f*(-cos(uB.x)*.10*uB.y - .05); transformed.x -= s*f*abs(w)*.05*uB.y; transformed.y += h*sin(uB.x*.5 + s)*.035; }',
  ray: '{ float ax = abs(position.x); transformed.y += uB.y*(pow(ax*1.6, 1.6)*.30*sin(uB.x - ax*3.2 - position.z*1.4) + pow(ax*1.6, 2.)*.03); }',
  fish: '{ float k = clamp(.5 - position.z/uB.w, 0., 1.); transformed.x += uB.w*uB.y*(.014*cos(uB.x) + .115*k*k*sin(uB.x - k*3.6)); }',
};
export class Beast {
  constructor(scene, T, how, o = {}) { this.B = { value: new THREE.Vector4(0, 0.6, 0, o.long || 1) }; const g = o.lods || T.lods.map((q) => { const c = q.clone(); if (!o.turned) c.rotateY(Math.PI); return c; }); this.group = new THREE.Group(); this.mesh = new THREE.Mesh(g[0], skin(T, { key: how, uniforms: { uB: this.B }, vert: 'uniform vec4 uB;', bend: SWIM[how], shade: o.shade, ...o.skin })); this.mesh.castShadow = o.cast ?? true; this.mesh.frustumCulled = false; this.lods = g; this.group.add(this.mesh); this.group.rotation.order = 'YXZ'; this.group.scale.setScalar(o.size || 1); scene.add(this.group); this.p = this.group.position; this.yaw = this.pitch = this.roll = 0; this.beat = 1.5; this.speed = 0; this.range = o.range || 14; }
  /** Heads for a place at this speed. Returns how far it still is. */
  swim(dt, to, speed, turn = 0.8) { d.copy(to).sub(this.p); const l = d.length(), q = wrapAngle(Math.atan2(d.x, d.z) - this.yaw), r = clamp(q * 1.5, -turn, turn); this.yaw += r * dt; this.roll = damp(this.roll, clamp(-r * 0.6, -0.6, 0.6), 1.5, dt); this.pitch = damp(this.pitch, clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z) + 0.01), -0.8, 0.8), turn * 1.4, dt); this.speed = damp(this.speed, speed, 1.2, dt); this.go(dt); return l; }
  go(dt) { const c = Math.cos(this.pitch); this.p.x += Math.sin(this.yaw) * c * this.speed * dt; this.p.y -= Math.sin(this.pitch) * this.speed * dt; this.p.z += Math.cos(this.yaw) * c * this.speed * dt; }
  draw(dt, cam) { this.B.value.x += this.beat * dt; this.group.rotation.set(this.pitch, this.yaw, this.roll); const l = this.p.distanceTo(cam), far = this.range; this.group.visible = l < 78; this.mesh.geometry = this.lods[Math.min(this.lods.length - 1, l < far ? 0 : l < far * 2.6 ? 1 : 2)]; }
}

/** A hawksbill on its round over the reef. It eats, swims on, and goes up for a breath of air now and then. Whoever swims beside it without crowding it may come along. */
export class Turtle extends Beast {
  constructor(scene, T, way) { super(scene, T, 'turtle', { size: 0.95, range: 9 }); this.way = way.map(([x, y, z, eat]) => Object.assign(new V3(x, y, z), { eat })); this.n = 0; this.p.copy(this.way[0]); this.state = 'eat'; this.t = 0; this.with = 0; this.rest = 0; }
  update(dt, cat, still) {
    this.t += dt; const l = this.p.distanceTo(cat), W = this.way; if (this.state === 'eat') { this.speed = damp(this.speed, 0, 2, dt); this.go(dt); this.pitch = damp(this.pitch, 0.35 + 0.08 * Math.sin(this.t * 1.7), 2, dt); this.roll = damp(this.roll, 0, 2, dt); this.beat = 1.1; this.B.value.y = damp(this.B.value.y, 0.12, 2, dt); if (l < 3.4 || this.t > 26) { this.state = 'go'; this.t = 0; this.n = (this.n + 1) % W.length; } }
    else { const to = W[this.n], near = this.swim(dt, to, l < 1.4 ? 2.1 : to.y > -2 ? 1.5 : 1.25, 0.7); this.beat = damp(this.beat, 1.7 + this.speed * 1.1, 2, dt); this.B.value.y = damp(this.B.value.y, 0.62 + 0.38 * Math.sin(this.t * 0.35), 1.5, dt); if (near < 1.6) { this.t = 0; this.n = (this.n + 1) % W.length; if (to.eat) this.state = 'eat'; } }
    this.with = l < 5.2 && this.state === 'go' ? this.with + dt : Math.max(0, this.with - dt * 0.7); return l;
  }
}

/** A stingray under a thin layer of sand. If she comes too near it lifts off, glides to another place and digs itself in. */
export class Ray extends Beast {
  constructor(scene, T, spots) { super(scene, T, 'ray', { size: 1, range: 9 }); this.spots = spots; this.n = 0; this.lie = 1; const [x, z] = spots[0]; this.p.set(x, heightAt(x, z) + 0.05, z); this.yaw = 1; this.to = new V3(); }
  update(dt, cat, puff) {
    const [x, z] = this.spots[this.n], g = heightAt(x, z); if (this.lie) { this.lie += dt; this.pitch = damp(this.pitch, 0, 3, dt); this.roll = damp(this.roll, 0, 3, dt); this.p.y = damp(this.p.y, heightAt(this.p.x, this.p.z) + 0.045, 3, dt); this.B.value.y = damp(this.B.value.y, 0.05, 3, dt); this.beat = 2; if (this.lie > 3 && this.p.distanceTo(cat) < 2.6) { this.lie = 0; this.n = (this.n + 1) % this.spots.length; this.fl = 0; puff(this.p, 26); this.woke = true; } return; }
    this.fl += dt; const h = Math.hypot(x - this.p.x, z - this.p.z); this.to.set(x, Math.max(heightAt(this.p.x, this.p.z), g) + (h > 3 ? 0.9 : 0.12 + h * 0.15), z); const l = this.swim(dt, this.to, h > 3 ? 2.3 : 0.9, 1.3); this.pitch = clamp(this.pitch, -0.35, 0.35); this.beat = 3 + this.speed * 1.7; this.B.value.y = damp(this.B.value.y, 0.9, 3, dt); if (this.p.y < heightAt(this.p.x, this.p.z) + 0.1) this.p.y = heightAt(this.p.x, this.p.z) + 0.1; if (l < 0.6 || h < 0.5) { this.lie = 1; this.speed = 0; puff(this.p, 18); }
  }
}

/** A round that never ends, for a barracuda that hangs about or a shark along the edge. It keeps away from her. */
export class Rover extends Beast {
  constructor(scene, T, way, { pace = 1, beat = 3, amp = 0.7, shy = 5, ...o }) { super(scene, T, 'fish', o); this.way = way.map((p) => new V3(...p)); this.n = 1; this.p.copy(this.way[0]); this.pace = pace; this.bt = beat; this.amp = amp; this.shy = shy; this.to = new V3(); }
  update(dt, cat) { this.to.copy(this.way[this.n]); const l = this.p.distanceTo(cat); if (l < this.shy) { e.copy(this.p).sub(cat).setY(0).normalize(); this.to.lerp(d.copy(this.p).addScaledVector(e, 6), 0.7); } if (this.swim(dt, this.to, this.pace * (l < this.shy ? 1.8 : 1), 0.6) < 2) this.n = (this.n + 1) % this.way.length; this.beat = this.bt * (0.5 + this.speed / this.pace * 0.5); this.B.value.y = this.amp; }
}

/** The humpback and her calf. They come along the wall out of the haze, big and slow, and the calf is curious. */
/** Skin like wet rubber with fine marks in it, and an eye that has the light of the surface in it. `young`: paler and smoother. */
const HIDE = (young, reef) => ({ key: 'whale' + young, uniforms: { tR: { value: reef } }, vert: 'uniform vec4 uB; varying vec3 vL;', bend: 'vL = position; ' + SWIM.whale, frag: 'uniform sampler2D tR; varying vec3 vL; float gEye;',
  paint: `{ float a = texture2D(tR, vL.zy*vec2(.55, .9) + .3*sign(vL.x)).g, b = texture2D(tR, vL.zx*vec2(1.7, 2.6)).g; diffuseColor.rgb *= .62 + (a*.9 + b*.8)*${young ? '1.0' : '1.5'}; ${young ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105,.118,.125), .30);' : ''} vec3 e = vec3(abs(vL.x) - .87, vL.y - 1.50, vL.z - 4.21); gEye = smoothstep(.112, .092, length(e)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.050,.028,.014), vec3(.003), smoothstep(.062, .046, length(e.yz*vec2(1.5, 1.)))), gEye); gEye *= smoothstep(.026, .012, length(e.yz - vec2(.034, .016))) + .35*smoothstep(.016, .006, length(e.yz - vec2(-.026, -.030))); }`,
  last: 'outgoingLight += gEye*uwDown(-vUW.y)*vec3(.62,.86,.95)*.9;' });
export class Whales {
  constructor(scene, T, reef) { const L = { ...T, lods: T.lods.slice(0, 3) }; this.mother = new Beast(scene, L, 'whale', { size: 1, range: 24, cast: false, skin: HIDE(0, reef) }); this.calf = new Beast(scene, L, 'whale', { size: 0.36, range: 24, cast: false, skin: HIDE(1, reef), lods: this.mother.lods }); if (T.lods[3]) { const g = T.lods[3].clone().rotateY(Math.PI), b = (this.barnacles = new THREE.Mesh(g, this.mother.mesh.material)); b.frustumCulled = false; this.mother.group.add(b); } this.state = 'away'; this.t = 0; this.wait = 14; this.to = new V3(); this.side = 1; this.hide(); }
  hide() { for (const w of [this.mother, this.calf]) { w.p.set(0, -20, -400); w.group.visible = false; } }
  get near() { return this.state !== 'away'; }
  come(cat) { this.state = 'pass'; this.t = 0; const s = (this.side = cat.x > 0 ? 1 : -1); this.mother.p.set(cat.x + s * 66, -19, -66); this.mother.yaw = -s * Math.PI / 2; this.calf.p.set(cat.x + s * 63, -15, -62); this.calf.yaw = this.mother.yaw; this.mother.speed = 1.9; this.calf.speed = 2; this.met = false; this.look = 0; }
  update(dt, cat, song) {
    const { mother: m, calf: c } = this; this.t += dt; if (this.state === 'away') { if (this.t > this.wait && cat.z < -16) this.come(cat); return 0; }
    // She goes by, just inside of what one can see, and slows down where the cat is
    const s = this.side, along = (cat.x - m.p.x) * -s, by = along < -46; /* once she is past */ this.to.set(m.p.x - s * 14, -18 + 2.5 * Math.sin(this.t * 0.07), -59 + 4 * smooth(26, 6, Math.abs(m.p.x - cat.x))); m.swim(dt, this.to, 1.75 - 0.6 * smooth(24, 8, Math.abs(along)), 0.16); m.pitch = clamp(m.pitch, -0.22, 0.22); m.beat = 0.95; m.B.value.y = 0.85; m.B.value.z = 0.42 + 0.22 * Math.sin(this.t * 0.21);
    const l = c.p.distanceTo(cat), edge = cat.z < -28 && cat.y > -34; let sp = 2; if (this.state === 'pass' && !this.met && edge && l < 34 && Math.abs(along) < 20) { this.state = 'visit'; this.v = 0; }
    if (this.state === 'visit') { this.v += dt; const a = this.v * 0.24 * s + (s > 0 ? 0.5 : 2.6), r = 6.4 + 5 * smooth(9, 0, this.v); this.to.set(cat.x + Math.cos(a) * r, clamp(cat.y + 1.2, -26, -3.2), Math.min(cat.z - 2.4 + Math.sin(a) * -r * 0.8, -42.5)); if (l < 9.5) this.look += dt; sp = l > 12 ? 3.4 : 1.5; if ((this.look > 7 || this.v > 34) && this.v > 9) { this.met = this.look > 3; this.state = 'pass'; } }
    else this.to.set(m.p.x + s * 9, m.p.y + 3.6 + Math.sin(this.t * 0.31), m.p.z + 3.4 + Math.sin(this.t * 0.23) * 1.2); const far = c.p.distanceTo(this.to); if (this.state === 'pass') sp = clamp(m.speed + ((m.p.x - s * 1.2 - c.p.x) * s) * 0.35, 0.9, 4.2); c.swim(dt, this.to, sp, this.state === 'visit' ? 0.62 : 0.4); c.beat = 1.2 + c.speed * 0.42; c.B.value.y = 0.8; c.B.value.z = 0.45 + 0.3 * Math.sin(this.t * 0.4); if (this.state === 'visit' && l < 12) { d.copy(cat).sub(c.p); c.roll = damp(c.roll, clamp(wrapAngle(Math.atan2(d.x, d.z) - c.yaw) * 0.35, -0.55, 0.55), 1, dt); }
    if (this.p0 === undefined || (this.p0 -= dt) < 0) { this.p0 = 5 + Math.random() * 6; song(m.p.distanceTo(cat)); }
    if (by && Math.abs(m.p.x - cat.x) > 58) { this.state = 'away'; this.t = 0; this.wait = 110; this.hide(); return 0; } return l;
  }
  draw(dt, cam) { if (this.state === 'away') return; this.mother.draw(dt, cam); this.calf.draw(dt, cam); if (this.barnacles) this.barnacles.visible = this.mother.p.distanceTo(cam) < 24; }
}

/** Garden eels: thin, half out of the sand, all with their heads into the current. Whoever moves among them sees nothing but holes. */
export class Eels {
  constructor(scene, x0, z0, n, r) {
    const R = rng(31), rows = [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.7, 0.78, 0.85, 0.9, 0.935, 0.96, 0.98, 0.993, 1], g = new THREE.CylinderGeometry(1, 1, 1, 8, rows.length - 1); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const j = Math.round((p.getY(i) + 0.5) * (rows.length - 1)), y = rows[j], h = y > 0.9 ? Math.sqrt(Math.max(0, 1 - ((y - 0.945) / 0.056) ** 2)) * 0.0118 : 0, w = y > 0.985 ? h : Math.max(0.0088, h); p.setXYZ(i, p.getX(i) * w, y, p.getZ(i) * w * (y > 0.95 ? 1.25 : 1)); } g.computeVertexNormals(); }
    this.list = Array.from({ length: n }, (_, i) => { const a = i * 2.4 + R(), d = r * Math.sqrt((i + 0.5) / n) * R.range(0.92, 1.08), x = x0 + Math.cos(a) * d * 1.25, z = z0 + Math.sin(a) * d; return { x, z, y: heightAt(x, z), h: 0, top: R.range(0.26, 0.46), wait: 0, dare: R.range(0.6, 1.5) }; }); this.mid = new V3(x0, heightAt(x0, z0), z0); this.r = r; this.A = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('aE', this.A); const u = { uTurn: { value: 2.7 } };
    this.m = new THREE.InstancedMesh(g, wet(new THREE.MeshStandardMaterial({ roughness: 0.6 }), { key: 'eel', uniforms: u, vert: 'attribute vec3 aE; varying vec4 vE;', bend: '{ float y = position.y, h = aE.x; float s = (y - 1.)*.55 + h; vE = vec4(y, aE.y, normalize(position.xz + 1e-5)); float up = max(s, 0.), t = clamp(up/max(h, .02), 0., 1.), c = t*t*(.5 + .16*sin(uwT*1.1 + aE.y*9.)); transformed.y = s - c*h*.28; transformed.z += c*h*.62; transformed.x += t*t*.035*sin(uwT*1.6 + aE.y*20.); }', frag: 'varying vec4 vE;', paint: 'vec2 q = vec2(vE.x*120., atan(vE.z, vE.w)*2.2); float sp = smoothstep(.45, .2, length(fract(q) - .5 + .3*(fract(sin(dot(floor(q), vec2(12.98,78.2)) + vE.y)*vec2(437.5,913.1)) - .5))); diffuseColor.rgb = mix(vec3(.46,.40,.28), vec3(.13,.09,.06), sp*.8*step(vE.x, .97)); if (length(vec2((vE.x - .968)*90., (abs(vE.z) - .93)*4.)) < .55) diffuseColor.rgb = vec3(.01);' }), n); const M = new THREE.Matrix4(); this.list.forEach((k, i) => this.m.setMatrixAt(i, M.makeRotationY(2.7 + R.range(-0.3, 0.3)).setPosition(k.x, k.y, k.z))); this.m.castShadow = true; this.m.frustumCulled = false; scene.add(this.m); this.calm = 0;
  }
  /** Returns how many are out, 0 to 1. */
  update(dt, cat, speed, cam) {
    this.m.visible = this.mid.distanceTo(cam) < 46; let n = 0; const A = this.A.array, near = this.mid.distanceTo(cat); this.list.forEach((k, i) => { const l = Math.hypot(k.x - cat.x, (k.y - cat.y) * 0.7, k.z - cat.z), scare = (1.3 + Math.min(speed, 4) * 1.15) * k.dare; if (l < scare && speed > 0.5) k.wait = 2.2 + k.dare * 2.6; k.wait -= dt; const want = k.wait > 0 ? -0.03 : l < 0.8 ? 0.10 : k.top; k.h = damp(k.h, want, want < k.h ? 9 : 0.9, dt); if (k.h > k.top * 0.6) n++; A[i * 3] = k.h; A[i * 3 + 1] = i * 0.37; }); this.A.needsUpdate = true; this.out = n / this.list.length; this.at = near; return this.out;
  }
}
