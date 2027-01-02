import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { Beast, Turtle } from './beasts.js';
import { edge, heightAt } from './ground.js';
import { wet } from './water.js';

// More of those who live on these reefs: spotted eagle rays that fly along the edge in a row, nurse sharks asleep on the sand, a green turtle, a black grouper who goes along with whoever comes by, and a cloud of big-eyed scad that opens around her.

const V3 = THREE.Vector3, a = new V3(), b = new V3();
const floor = (x, z, h) => heightAt(x, z) + h;

/** Four eagle rays behind each other, each a little to the side of the one before. The first one knows the way, the others come after it. */
export class Rays {
  constructor(scene, T, way, Q) {
    this.all = Array.from({ length: Q ? 4 : 3 }, (_, i) => Object.assign(new Beast(scene, T, 'eagle', { size: [1, 0.86, 0.94, 0.72][i], range: 7, cast: Q > 0, bent: true }), { i, ph: i * 1.9 })); this.way = way.map((p) => new V3(...p)); this.n = 1; this.t = 0; for (const k of this.all) { k.p.copy(this.way[0]).add(a.set(-k.i * 1.9, k.i * 0.3, k.i * 1.1)); k.beat = 2; k.yaw = 1.2; } this.to = new V3();
  }
  update(dt, cat) {
    this.t += dt; const l0 = this.all[0], W = this.way; this.min = 99; for (const k of this.all) {
      const l = k.p.distanceTo(cat); this.min = Math.min(this.min, l); if (k.i === 0) { if (k.p.distanceTo(W[this.n]) < 4) this.n = (this.n + 1) % W.length; this.to.copy(W[this.n]); } else { const o = this.all[k.i - 1], s = Math.sin(o.yaw), c = Math.cos(o.yaw), e = k.i % 2 ? 1 : -1; this.to.set(o.p.x - s * 2.0 + c * 1.5 * e + s * 3, o.p.y + 0.35 * e, o.p.z - c * 2.0 - s * 1.5 * e + c * 3); }
      if (l < 2.3) { a.copy(k.p).sub(cat); a.y *= 0.5; this.to.copy(k.p).addScaledVector(a.normalize(), 5); } /* they bank away from whoever is too close */ const g = k.p.z > edge(k.p.x) ? heightAt(k.p.x + Math.sin(k.yaw) * 3, k.p.z + Math.cos(k.yaw) * 3) + 1.7 : -40; this.to.y = clamp(this.to.y, g, -1.6);
      const gap = k.i ? k.p.distanceTo(this.to) - 3 : 0, flap = 0.5 + 0.5 * Math.sin(this.t * 0.37 + k.ph); k.swim(dt, this.to, clamp(1.75 + gap * 0.5, 1.2, 3.4) * (l < 2.3 ? 1.6 : 1), 0.9); k.beat = damp(k.beat, 1.5 + k.speed * 0.9, 2, dt); k.B.value.y = damp(k.B.value.y, l < 2.3 ? 1 : 0.28 + 0.62 * smooth(0.25, 0.6, flap), 1.4, dt); k.roll = clamp(k.roll * 1.0, -0.8, 0.8); k.B.value.z = damp(k.B.value.z, clamp(k.roll, -0.6, 0.6), 2, dt);
    }
  }
  get at() { return this.all[0].p; }
  draw(dt, cam) { for (const k of this.all) k.draw(dt, cam); }
}

/** A nurse shark. It sleeps on the sand most of the day. Whoever comes too near wakes it, and it swims off to another place, slowly, and lies down again. */
export class Sleeper extends Beast {
  constructor(scene, T, spots, o) { super(scene, T, 'fish', { size: 1, range: 7, long: 2.3, ...o }); this.spots = spots; this.n = 0; this.lie = 20; const [x, z, w] = spots[0]; this.p.set(x, floor(x, z, 0.13), z); this.yaw = w; this.to = new V3(); this.B.value.y = 0; this.beat = 1; }
  update(dt, cat, puff) {
    const [x, z, w] = this.spots[this.n], l = (this.near = this.p.distanceTo(cat)); if (this.lie) { this.lie += dt; const { x: px, z: pz } = this.p, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.p.y = damp(this.p.y, floor(px, pz, 0.13), 3, dt); this.pitch = damp(this.pitch, -Math.atan2(heightAt(px + s, pz + c) - heightAt(px - s, pz - c), 2), 2, dt); this.roll = damp(this.roll, 0, 3, dt); this.yaw = dampAngle(this.yaw, w, 0.5, dt); this.B.value.y = damp(this.B.value.y, 0.03, 2, dt); this.beat = 1.6; if (this.lie > 6 && l < 1.9) { this.lie = 0; this.n = (this.n + 1) % this.spots.length; puff(this.p, 16); } return; }
    const h = Math.hypot(x - this.p.x, z - this.p.z), g = Math.max(heightAt(this.p.x, this.p.z), heightAt(this.p.x + Math.sin(this.yaw) * 1.6, this.p.z + Math.cos(this.yaw) * 1.6)); this.to.set(x, g + (h > 4 ? 0.75 : 0.2 + h * 0.13), z); this.swim(dt, this.to, h > 4 ? 1.35 : 0.65, 0.75); this.pitch = clamp(this.pitch, -0.4, 0.4); this.beat = 1.6 + this.speed * 2.1; this.B.value.y = damp(this.B.value.y, 0.85, 2, dt); const low = floor(this.p.x, this.p.z, 0.16); if (this.p.y < low) this.p.y = low; if (h < 0.7) { this.lie = 1; this.speed = 0; puff(this.p, 10); }
  }
}

/** The green turtle is a grazer. It is larger and slower than the hawksbill. */
export const greenTurtle = (scene, T, way) => new Turtle(scene, T, way, 'green', { size: 1.05, range: 8 });

/** A black grouper, a big old one, and curious: when she comes by it goes along with her for a while, a little behind her, and looks at whatever she looks at. */
export class Grouper extends Beast {
  constructor(scene, T, home) { super(scene, T, 'fish', { size: 1.1, range: 5, long: 0.95 }); this.home = new V3(...home); this.p.copy(this.home); this.to = new V3(); this.t = 0; this.with = 0; this.B.value.y = 0.3; this.beat = 3; }
  update(dt, F) {
    this.t += dt; const c = F.c, l = this.p.distanceTo(c), h = this.home.distanceTo(c), k = F.v.length(); this.along = this.along ? h < 24 && l < 12 : h < 24 && l < 4.5; if (this.along) { this.with += dt; if (k > 0.5) b.copy(F.v).divideScalar(k); else b.copy(c).sub(this.p).setY(0).normalize(); (this.dir ||= b.clone()).lerp(b, 1 - Math.exp(-1.2 * dt)); this.to.copy(c).addScaledVector(this.dir, -1.75); this.to.x += this.dir.z * 0.7; this.to.z -= this.dir.x * 0.7; this.to.y -= 0.25; } else { this.with = 0; this.to.copy(this.home); this.to.x += Math.sin(this.t * 0.13) * 1.2; this.to.z += Math.cos(this.t * 0.17) * 1.2; }
    const g = heightAt(this.to.x, this.to.z); if (this.to.z > edge(this.to.x) && this.to.y < g + 0.4) this.to.y = g + 0.4; const q = this.p.distanceTo(this.to); if (q > 0.55) { this.swim(dt, this.to, clamp(q * 1.1, 0.25, this.along ? 5.5 : 1.6), 2.2); this.pitch = clamp(this.pitch, -0.5, 0.5); } else { // It hangs there and looks at her
      this.speed = damp(this.speed, 0, 3, dt); this.go(dt); if (l < 7) this.yaw = dampAngle(this.yaw, Math.atan2(c.x - this.p.x, c.z - this.p.z), 1.6, dt); this.pitch = damp(this.pitch, l < 7 ? clamp(-Math.atan2(c.y - this.p.y, Math.hypot(c.x - this.p.x, c.z - this.p.z)), -0.4, 0.4) : 0, 1.5, dt); this.roll = damp(this.roll, 0, 2, dt); } if (l < 1.2) { a.copy(this.p).sub(c).normalize(); this.p.addScaledVector(a, (1.2 - l) * Math.min(1, dt * 4)); } this.beat = 2.6 + this.speed * 5; this.B.value.y = 0.28 + Math.min(0.6, this.speed * 0.3);
  }
}

/** A few hundred silver fish that turn round and round over one place. All of it is done on the graphics card: where each of them is, which way it looks, and how they make room for her and for the whale. */
export class Silver {
  /** `o`: another coat for it, see LANTERN in deeplife.js. */
  constructor(scene, at, Q, o = {}) {
    const n = Math.round([140, 300, 440][Q] * (o.few || 1)), r = rng(8), g = new THREE.InstancedBufferGeometry(), P = [], X = [], N = 9, S = 8; for (let i = 0; i <= N; i++) { const t = i / N, z = 0.11 - t * 0.19, h = 0.030 * Math.sin(Math.PI * Math.min(1, t * 1.0 + 0.03) ** 0.72) ** 0.8 + 0.0035, w = h * 0.52; for (let j = 0; j < S; j++) { const e = (j / S) * TAU; P.push(Math.cos(e) * w, Math.sin(e) * h, z); if (i < N) { const k = i * S + j, m = i * S + ((j + 1) % S); X.push(k, k + S, m, m, k + S, m + S); } } }
    const tail = P.length / 3; P.push(0, 0, -0.072, 0, 0.038, -0.125, 0, 0.004, -0.100, 0, -0.038, -0.125); X.push(tail, tail + 1, tail + 2, tail, tail + 2, tail + 3); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(X); { const q = new THREE.BufferGeometry(); q.setAttribute('position', g.attributes.position); q.setIndex(X); q.computeVertexNormals(); const M = q.attributes.normal; for (let i = tail; i < tail + 4; i++) M.setXYZ(i, 1, 0, 0); g.setAttribute('normal', M); }
    const A = new Float32Array(n * 4); for (let i = 0; i < n; i++) A.set([r(), r(), r(), r()], i * 4); g.setAttribute('aR', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n; this.at = new V3(...at); const u = (this.u = { uMid: { value: this.at }, uCat: { value: new V3(0, 50, 0) }, uBig: { value: new V3(0, -90, 0) }, uRun: { value: 0 } });
    this.m = new THREE.Mesh(g, wet(new THREE.MeshStandardMaterial({ roughness: 0.3, side: THREE.DoubleSide }), { key: o.key || 'silver', uniforms: u, vert: `attribute vec4 aR; uniform vec3 uMid, uCat, uBig; uniform float uRun; varying vec3 vL; varying vec3 vNs; vec3 gC, gX, gY, gZ;
      vec3 room(vec3 p, vec3 c, float r){ vec3 d = p - c; float l = max(length(d), .01); return c + d/l*pow(l*l*l + r*r*r, 1./3.); }
      vec3 spot(float t){ float a = aR.x*6.2832 + t*(.30 + .07*aR.y), r = mix(1.0, 3.5, sqrt(aR.y)) + .25*sin(t*.7 + aR.w*9.); vec3 p = uMid + vec3(cos(a)*r*1.35, (aR.z - .5)*2.8*(1.15 - .16*r) + .35*sin(a*2. + t*.35) + .12*sin(t*1.1 + aR.w*20.), sin(a)*r); return room(room(p, uCat, 2.25), uBig, 4.6); }
      void place(){ gC = spot(uRun); gZ = normalize(spot(uRun + .25) - gC); gX = normalize(cross(vec3(0.,1.,0.), gZ)); float w = .32*sin(uRun*1.7 + aR.w*6.2832 + aR.x*12.); gY = cross(gZ, gX); vec3 x = gX*cos(w) + gY*sin(w); gY = cross(gZ, x); gX = x; }`,
      normal: 'place(); vL = position; objectNormal = gX*objectNormal.x + gY*objectNormal.y + gZ*objectNormal.z; vNs = objectNormal;', bend: '{ float s = .85 + .4*aR.w, k = clamp((.06 - position.z)/.18, 0., 1.); vec3 q = position*s; q.x += .020*k*k*sin(uRun*11. + aR.w*40. - k*2.6); transformed = gC + gX*q.x + gY*q.y + gZ*q.z; }', frag: 'varying vec3 vL; varying vec3 vNs;',
      paint: o.paint || '{ float u = vL.y/.030; diffuseColor.rgb = mix(vec3(.50,.55,.56), vec3(.085,.16,.18), smoothstep(.25, .75, u)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.40,.16), smoothstep(.16, .0, abs(u - .28))*.5); float e = length(vL.yz - vec2(.004, .093)); if (e < .0085) diffuseColor.rgb = e < .0052 ? vec3(.006) : vec3(.55,.56,.50); if (vL.z < -.078) diffuseColor.rgb = vec3(.20,.24,.20); }',
      last: o.last || '{ vec3 n = normalize(vNs), v = normalize(vUW - cameraPosition); float s = pow(max(dot(reflect(v, n*sign(-dot(v, n))), uwSun), 0.), 7.); outgoingLight += vec3(.75,.88,.90)*s*1.5*uwDown(-vUW.y*1.1)*step(-.078, vL.z); }' })); this.m.frustumCulled = false; scene.add(this.m);
  }
  update(dt, cat, big, cam) { this.m.visible = this.at.distanceTo(cam) < 50; if (!this.m.visible) return; const l = this.at.distanceTo(cat); this.hurry = damp(this.hurry || 1, l < 4.2 ? 2.1 : 1, 1.2, dt); this.u.uRun.value += dt * this.hurry; this.u.uCat.value.copy(cat); this.u.uBig.value.copy(big); }
}

const ALL = ['dolphin', 'eagleray', 'nurse', 'green', 'grouper'];
export const MORE = ALL;
/** All of them but the dolphins, built one after the other. */
export async function makeMore(scene, T, Q, rest) {
  await rest(); const rays = new Rays(scene, T.eagleray, [[-30, -8, 24], [-10, -7.2, 24], [10, -7.6, 21], [27, -8, 19], [44, -8.5, 6], [46, -8, -16], [30, -8, -34], [12, -11, -50], [-14, -12, -50], [-38, -9, -38], [-46, -7.5, -14], [-44, -8, 8]], Q);
  await rest(); const nurses = [new Sleeper(scene, T.nurse, [[-7.5, 20.5, 2.3], [14.5, 17, -0.9], [2.5, 27.5, 1.2]]), new Sleeper(scene, T.nurse, [[21, 8.3, 2.1], [-19, 1.2, 0.5], [-2, -3.5, 1.9]], { size: 0.84 })];
  await rest(); const P = (x, z, h, eat) => [x, floor(x, z, h), z, eat], green = greenTurtle(scene, T.green, [P(12, 26, 0.30, 1), P(4, 34, 2.4), [-10, -1.15, 33], [-22, -3.4, 24], P(-20, 14, 0.30, 1), P(-6, 10, 3.4), [6, -3.2, 12], [18, -1.15, 20]]); await rest();
  return { rays, nurses, green, grouper: new Grouper(scene, T.grouper, P(6.4, 23.4, 0.9)), silver: new Silver(scene, [-5.5, -7.6, 15.5], Q) };
}
