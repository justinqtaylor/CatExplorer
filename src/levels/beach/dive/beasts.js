import * as THREE from 'three';
import { clamp, damp, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { skin } from './stock.js';
import { wet } from './water.js';
import { heightAt } from './ground.js';

// The big ones (the whales: whales.js, the dolphins: pod.js, and some more: more.js). Each is one mesh; how it swims is a wave that runs through it, written in GLSL. Their heads are at +z.

const V3 = THREE.Vector3, d = new V3(), e = new V3();
export const SWIM = {
  whale: '{ float k = clamp((2.2 - position.z)/8.7, 0., 1.); transformed.y += uB.y*(k*k*1.25*sin(uB.x - k*1.5) - .06*sin(uB.x + 1.)); float f = smoothstep(1.02, 1.55, abs(position.x))*step(-.4, position.z), a = f*(uB.z + .12*sin(uB.x*.5)), s = sign(position.x); vec2 q = vec2(abs(position.x) - 1.05, position.y - .25); transformed.x += s*(q.x*(cos(a) - 1.) - q.y*sin(a)); transformed.y += q.y*(cos(a) - 1.) + q.x*sin(a); }',
  turtle: '{ float s = sign(position.x), ax = abs(position.x), f = smoothstep(.20, .46, ax)*smoothstep(-.02, .12, position.z), w = sin(uB.x), h = smoothstep(.10, .24, ax)*smoothstep(-.26, -.40, position.z); transformed.y += f*(w*.24*uB.y + .02); transformed.z += f*(-cos(uB.x)*.10*uB.y - .05); transformed.x -= s*f*abs(w)*.05*uB.y; transformed.y += h*sin(uB.x*.5 + s)*.035; }',
  ray: '{ float ax = abs(position.x); transformed.y += uB.y*(pow(ax*1.6, 1.6)*.30*sin(uB.x - ax*3.2 - position.z*1.4) + pow(ax*1.6, 2.)*.03); }',
  dolphin: '{ float z = position.z, k = clamp((.45 - z)/1.75, 0., 1.); transformed.y += uB.y*(k*k*.34*sin(uB.x - k*1.7) - .022*sin(uB.x + .9)*(1. - k)) + uB.w*z*z*.15; transformed.x += uB.z*z*z*.15; }',
  eagle: '{ float ax = abs(position.x), u = smoothstep(.10, .95, ax), w = uB.x - ax*1.5 - position.z*.7; transformed.y += uB.y*(u*(.2 + .8*u)*.44*sin(w) + u*u*.05 - .045*sin(uB.x)); transformed.x -= sign(position.x)*uB.y*u*u*.07*(.5 - .5*cos(2.*w)); float t = clamp((-.45 - position.z)/1.9, 0., 1.); transformed.y += t*t*.30*sin(uB.x*.45 + t*3.); transformed.x += t*t*(.7*uB.z + .12*sin(uB.x*.31 - t*4.)); }',
  green: '{ float s = sign(position.x), ax = abs(position.x), f = smoothstep(.22, .50, ax)*smoothstep(-.16, .04, position.z), w = sin(uB.x), h = smoothstep(.10, .26, ax)*smoothstep(-.26, -.42, position.z); transformed.y += f*(w*.27*uB.y + .03); transformed.z += f*(-cos(uB.x)*.11*uB.y - .03); transformed.x -= s*f*abs(w)*.05*uB.y; transformed.y += h*sin(uB.x*.5 + s)*.035; }',
  fish: '{ float k = clamp(.5 - position.z/uB.w, 0., 1.); transformed.x += uB.w*uB.y*(.014*cos(uB.x) + .115*k*k*sin(uB.x - k*3.6)); }',
};
/** The shadow of something that the graphics card bends has to be bent in the same way. */
function bentShadow(how, B) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = (s) => { s.uniforms.uB = B; s.vertexShader = 'uniform vec4 uB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWIM[how]); }; m.customProgramCacheKey = () => 'uwshade' + how; return m; }
export class Beast {
  constructor(scene, T, how, o = {}) { this.B = { value: new THREE.Vector4(0, 0.6, 0, o.long || 1) }; const g = o.lods || T.lods.map((q) => { const c = q.clone(); if (!o.turned) c.rotateY(Math.PI); return c; }); this.group = new THREE.Group(); this.mesh = new THREE.Mesh(g[0], skin(T, { key: how, uniforms: { uB: this.B }, vert: 'uniform vec4 uB;', bend: SWIM[how], shade: o.shade, ...o.skin })); this.mesh.castShadow = o.cast ?? true; if (o.bent && this.mesh.castShadow) this.mesh.customDepthMaterial = bentShadow(how, this.B); this.mesh.frustumCulled = false; this.lods = g; this.group.add(this.mesh); this.group.rotation.order = 'YXZ'; this.group.scale.setScalar(o.size || 1); scene.add(this.group); this.p = this.group.position; this.yaw = this.pitch = this.roll = 0; this.beat = 1.5; this.speed = 0; this.range = o.range || 14; }
  /** Heads for a place at this speed. Returns how far it still is. */
  swim(dt, to, speed, turn = 0.8) { d.copy(to).sub(this.p); const l = d.length(), q = wrapAngle(Math.atan2(d.x, d.z) - this.yaw), r = clamp(q * 1.5, -turn, turn); this.yaw += r * dt; this.roll = damp(this.roll, clamp(-r * 0.6, -0.6, 0.6), 1.5, dt); this.pitch = damp(this.pitch, clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z) + 0.01), -0.8, 0.8), turn * 1.4, dt); this.speed = damp(this.speed, speed, 1.2, dt); this.go(dt); return l; }
  go(dt) { const c = Math.cos(this.pitch); this.p.x += Math.sin(this.yaw) * c * this.speed * dt; this.p.y -= Math.sin(this.pitch) * this.speed * dt; this.p.z += Math.cos(this.yaw) * c * this.speed * dt; }
  draw(dt, cam) { this.B.value.x += this.beat * dt; this.group.rotation.set(this.pitch, this.yaw, this.roll); const l = this.p.distanceTo(cam), far = this.range; this.group.visible = l < 78; this.mesh.geometry = this.lods[Math.min(this.lods.length - 1, l < far ? 0 : l < far * 2.6 ? 1 : 2)]; }
}

/** A hawksbill on its round over the reef. It eats, swims on, and goes up for a breath of air now and then. Whoever swims beside it without crowding it may come along. */
export class Turtle extends Beast {
  constructor(scene, T, way, how = 'turtle', o = { size: 0.95, range: 9 }) { super(scene, T, how, o); this.way = way.map(([x, y, z, eat]) => Object.assign(new V3(x, y, z), { eat })); this.n = 0; this.p.copy(this.way[0]); this.state = 'eat'; this.t = 0; this.with = 0; this.rest = 0; }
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
