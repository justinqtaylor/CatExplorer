import * as THREE from 'three';
import { clamp, damp, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { photo } from '../../../photo/state.js';
import KINDS from '../dive/data/fish.json';
import picture from '../dive/data/fish_c.avif?url';
import { shape } from '../dive/shape.js';
import { SEA, outAt } from '../layout.js';

// What swims in the shallows, seen from the back of the donkeycorn: a few shoals of reef fish between the surface and the sand. They go about by themselves. When it stands still for a while they come, one shoal after the other, and swim about under it. When it runs they are off.
// They are loaded when it first goes out on the sea, and are only there while it is.

const V = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), ONE = new V(), tmp = new V();
/** kind; how many; how much bigger than on the photo; how far they spread, across and in height; how fast they swim */
const SHOALS = [['tang', 18, 1.75, 1.45, 0.16, 0.6], ['parrot', 7, 1.9, 1.7, 0.12, 0.5], ['beauty', 9, 1.75, 1.25, 0.14, 0.4], ['grunt', 18, 1.7, 1.4, 0.16, 0.45], ['banded', 7, 2.0, 1.1, 0.14, 0.38], ['goat', 10, 1.6, 1.6, 0.12, 0.55], ['creole', 12, 1.7, 1.4, 0.16, 0.6], ['bluehead', 9, 2.1, 1.1, 0.14, 0.5]];
/** How near and how far away they find a new place, when she has left them behind this far; and so deep it has to be. */
const NEAR = 7, FAR = 16, GONE = 22, WATER = 0.8;

/** The water is painted over the picture. In Photo it looks up what is on layer 7 (photo/under.js), otherwise they are drawn after it, as if they were nearer, and tinted by hand: see also open/ray.js. */
function skin(map) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.42, side: THREE.DoubleSide, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.85 }), on = photo.on; m.customProgramCacheKey = () => 'shoal flock' + on; if (!on) { m.transparent = true; m.opacity = 0.9; }
  m.onBeforeCompile = (s) => {
    s.uniforms.uTop = m.userData.top; s.vertexShader = 'attribute vec3 aF; varying float vDown; uniform float uTop;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float k = clamp(.5 - position.z/aF.z, 0., 1.), w = aF.y*(.012 + .13*k*k); transformed.x += aF.z*w*sin(k*5.2 - aF.x); }')
      .replace('#include <project_vertex>', `#include <project_vertex>\n vDown = max(0., uTop - (modelMatrix*instanceMatrix*vec4(transformed, 1.)).y);${on ? '' : '\n vec4 nearer = projectionMatrix*vec4(mvPosition.xyz*max(.2, 1. - 1.6/length(mvPosition.xyz)), 1.); gl_Position.z = nearer.z/nearer.w*gl_Position.w;'}`);
    if (!on) s.fragmentShader = 'varying float vDown;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(vec3(.02, .30, .38), diffuseColor.rgb*vec3(exp(-vDown*.9), 1., 1.), exp(-vDown*.55));');
  }; m.userData.top = { value: SEA }; return m;
}

export async function makeShoals(level) {
  const t = new THREE.Texture(await createImageBitmap(await (await fetch(picture)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return new Shoals(level, t);
}

class Shoals {
  constructor(level, map) {
    this.level = level; const mat = (this.mat = skin(map)), low = level.game.settings.quality === 'low'; this.t = 0; this.eye = null; this.eyeT = 0;
    this.list = SHOALS.map(([name, n, big, wide, tall, pace], i) => {
      const k = { ...KINDS[name], l: KINDS[name].l * big }, g = shape(k, !low), A = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aF', A); const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.visible = false; m.userData.noWall = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (photo.on) m.layers.enable(7); else m.renderOrder = 2; level.scene.add(m);
      return { m, A: A.array, l: k.l, wide, tall, pace, at: new V(), way: Math.random() * TAU, side: rnd(0, TAU), i, there: false, wait: i * 0.12, down: rnd(0.26, 0.42), fish: Array.from({ length: n }, () => { const r = Math.sqrt(Math.random()), a = Math.random() * TAU; return { x: Math.cos(a) * r, y: Math.random() * 2 - 1, z: Math.sin(a) * r, p: new V(), v: new V(), yaw: Math.random() * TAU, pitch: 0, roll: 0, ph: Math.random() * TAU, s: rnd(0.8, 1.15), r: Math.random(), fear: 0 }; }) };
    });
    level.game.renderer.compileAsync?.(level.scene, level.game.camera).catch(() => {});
  }
  /** How deep it is there. */
  #deep(x, z) { return outAt(x, z) < 5 ? 0 : this.level.tide.y - (this.level.heightAt(x, z) - SEA); }
  /** A new place for a shoal that has been left behind: rather ahead of her than behind her. */
  #place(s, a) {
    for (let i = 0; i < 10; i++) { const w = a.yaw + (a.v > 2 ? rnd(-1.3, 1.3) : rnd(-Math.PI, Math.PI)), r = rnd(NEAR, FAR), x = a.pos.x + Math.sin(w) * r, z = a.pos.z + Math.cos(w) * r; if (this.#deep(x, z) < WATER || this.list.some((o) => o !== s && o.there && Math.hypot(o.at.x - x, o.at.z - z) < 3)) continue;
      s.at.set(x, 0, z); s.there = true; s.way = Math.random() * TAU; const y = SEA + this.level.tide.y - s.down; for (const f of s.fish) { f.p.set(x + f.x * s.wide, y, z + f.z * s.wide); f.v.set(0, 0, 0); } return; }
    s.there = false; s.wait = rnd(0.3, 0.7);
  }
  /** a: the donkeycorn. out: it is on the sea, still: for how long it has been standing. */
  update(dt, a, out, still) {
    this.t += dt; const { t } = this, T = this.level.tide, top = SEA + T.y; this.mat.userData.top.value = top;
    for (const s of this.list) {
      if (!out && s.there && Math.hypot(s.at.x - a.pos.x, s.at.z - a.pos.z) > GONE) s.there = false; if (out && (!s.there || Math.hypot(s.at.x - a.pos.x, s.at.z - a.pos.z) > GONE) && (s.wait -= dt) < 0) this.#place(s, a); s.m.visible = s.there; if (!s.there) continue;
      // Where the whole shoal goes. To her, if she has been still long enough: every one keeps to its own side
      const come = out && still > 1.2 + s.i * 0.9 && s.i < 6, w = a.yaw + (s.i - 2.5) * 0.62 + 0.5 * Math.sin(t * 0.11 + s.side) /* where one sees them, not behind its tail */, R = 1.35 + (s.i % 2) * 0.75 + 0.2 * Math.sin(t * 0.17 + s.i); if (come) tmp.set(a.pos.x + Math.sin(w) * R - s.at.x, 0, a.pos.z + Math.cos(w) * R - s.at.z); else { if (Math.random() < dt * 0.3) s.way += rnd(-1, 1); tmp.set(Math.sin(s.way), 0, Math.cos(s.way)); if (this.#deep(s.at.x + tmp.x * 2, s.at.z + tmp.z * 2) < WATER) { s.way += 2 * dt + 0.3; tmp.set(0, 0, 0); } }
      const l = tmp.length(), pace = s.pace * (come ? smooth(0, 0.6, l) * (1 + 2.4 * smooth(1, 5, l)) : 0.55); if (l > 1e-3) tmp.multiplyScalar(pace / l); s.at.addScaledVector(tmp, dt); const gx = tmp.x, gz = tmp.z, bed = this.level.heightAt(s.at.x, s.at.z), turn = t * 0.11 * (s.i % 2 ? 1 : -1), C = Math.cos(turn), S = Math.sin(turn), B = s.m.instanceMatrix.array;
      s.fish.forEach((f, i) => {
        const u = t * 0.3 + f.r * 40, x = f.x * C - f.z * S, z = f.x * S + f.z * C, low = bed + 0.16, y = clamp(top - s.down + (f.y + 0.4 * Math.sin(u * 1.3)) * s.tall, low, Math.max(low, top - 0.2)); tmp.set(s.at.x + (x + 0.3 * Math.sin(u)) * s.wide - f.p.x, y - f.p.y, s.at.z + (z + 0.3 * Math.cos(u * 0.9)) * s.wide - f.p.z); const d = tmp.length(); tmp.multiplyScalar(Math.min(2.2, d * 0.9 + 0.1) * s.pace / Math.max(d, 1e-3)); tmp.x += gx * 0.8; tmp.z += gz * 0.8;
        // Hooves that come down fast right over them
        const ex = f.p.x - a.pos.x, ez = f.p.z - a.pos.z, e = Math.hypot(ex, ez), scare = 0.5 + clamp(a.v * 0.35, 0, 2.6); if (out && a.v > 1.2 && e < scare) { const k = (1 - e / scare) * 7; tmp.x += (ex / (e || 1)) * k; tmp.z += (ez / (e || 1)) * k; tmp.y -= k * 0.12; f.fear = 1; } f.fear = Math.max(0, f.fear - dt * 0.7);
        f.v.lerp(tmp, 1 - Math.exp(-(1.5 + f.fear * 6) * dt)); f.p.addScaledVector(f.v, dt); if (f.p.y > top - 0.14) f.p.y = top - 0.14; const sp = Math.hypot(f.v.x, f.v.z), q = sp > 0.04 ? wrapAngle(Math.atan2(f.v.x, f.v.z) - f.yaw) : 0, by = clamp(q * 3, -5, 5) * dt; f.yaw += by; f.roll = damp(f.roll, clamp(-q * 0.6, -0.55, 0.55) + 0.75 * Math.sin(u * 0.7 + f.r * 9) /* now and then one shows its side */, 3, dt); f.pitch = damp(f.pitch, clamp(-f.v.y / (sp + 0.3), -0.5, 0.5), 3, dt); f.ph += dt * (4 + (sp / s.l) * 3);
        M.compose(f.p, Q.setFromEuler(E.set(f.pitch, f.yaw, f.roll)), ONE.setScalar(f.s)); M.toArray(B, i * 16); s.A[i * 3] = f.ph; s.A[i * 3 + 1] = 0.45 + Math.min(1, sp / (s.l * 5)); s.A[i * 3 + 2] = s.l;
      }); s.m.instanceMatrix.needsUpdate = true; s.m.geometry.attributes.aF.needsUpdate = true;
    }
    this.eyeT -= dt;
  }
  /** One of them that she can look at from there, for a while the same one. */
  near(p) { const ok = this.eye && this.eyeT > 0 && Math.hypot(this.eye.p.x - p.x, this.eye.p.z - p.z) < 3.4; if (!ok) { this.eye = null; let b = 3; for (const s of this.list) if (s.there) for (const f of s.fish) { const d = Math.hypot(f.p.x - p.x, f.p.z - p.z) + f.r * 0.5; if (d < b && d > 0.6) { b = d; this.eye = f; } } this.eyeT = rnd(2, 4); } return this.eye?.p || null; }
}
