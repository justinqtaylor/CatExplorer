import * as THREE from 'three';

const MAX = 2600;
export const SOFT = 0, STRAW = 1, STAR = 2, HEART = 3;

/** One pooled point cloud for straw, dust, splashes, smoke and sparkles. */
export class Particles {
  constructor(scene) {
    const g = (this.geo = new THREE.BufferGeometry()); this.p = new Float32Array(MAX * 3); this.c = new Float32Array(MAX * 4); this.d = new Float32Array(MAX * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('aDat', new THREE.BufferAttribute(this.d, 3));
    this.list = new Array(MAX).fill(null); this.i = 0;
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 900 } },
      vertexShader: 'attribute vec4 aCol; attribute vec3 aDat; varying vec4 vC; varying vec2 vS; uniform float uH; void main(){ vC=aCol; vS=aDat.yz; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=aDat.x*uH*(1.+.52*max(0.,projectionMatrix[1][1]-2.5))/max(.1,-m.z); }', // in a picture that is zoomed in (less than 44 degrees) they grow along with everything else
      fragmentShader: `varying vec4 vC; varying vec2 vS; void main(){ vec2 q=gl_PointCoord*2.-1.; float a;
        if (vS.x < .5) a = pow(max(0.,1.-dot(q,q)),1.5);
        else if (vS.x < 1.5) { float c=cos(vS.y), s=sin(vS.y); q=vec2(q.x*c-q.y*s, q.x*s+q.y*c); a = step(abs(q.y),.075)*step(abs(q.x),.9); }
        else if (vS.x > 2.5) { float c=cos(vS.y), s=sin(vS.y); q=vec2(q.x*c-q.y*s, q.x*s+q.y*c); a = smoothstep(.72, .6, length(vec2(q.x*1.05, -q.y - sqrt(abs(q.x))*.62 + .16))); }
        else { float c=cos(vS.y), s=sin(vS.y); q=vec2(q.x*c-q.y*s, q.x*s+q.y*c); a = max(0., .12/(abs(q.x*q.y)*22.+.12)*(1.-length(q))) + exp(-dot(q,q)*14.); }
        a *= vC.a; if (a < .01) discard; gl_FragColor=vec4(vC.rgb, min(a,1.)); }` }));
    this.points.frustumCulled = false; this.points.renderOrder = 6; scene.add(this.points);
  }
  emit(o) { const k = this.i = (this.i + 1) % MAX; this.list[k] = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: 1, t: 0, size: 0.05, grow: 0, r: 1, gr: 1, b: 1, a: 1, shape: SOFT, rot: Math.random() * 6.28, spin: 0, ...o }; }
  burst(n, pos, f) { for (let i = 0; i < n; i++) this.emit({ x: pos.x, y: pos.y, z: pos.z, ...f(i) }); }
  straw(pos, n = 40, power = 1, spread = 0.6) {
    const C = [[0.85, 0.66, 0.27], [0.72, 0.52, 0.18], [0.92, 0.78, 0.42]], r = () => Math.random() - 0.5;
    this.burst(n, pos, (i) => { const c = C[i % 3]; return { x: pos.x + r() * spread * 2, y: pos.y + Math.random() * 0.3, z: pos.z + r() * spread * 2, vx: r() * 4 * power, vy: (1.5 + Math.random() * 3.5) * power, vz: r() * 4 * power, g: -6, drag: 1.6, life: 0.9 + Math.random() * 1.2, size: 0.12 + Math.random() * 0.12, r: c[0], gr: c[1], b: c[2], shape: STRAW, spin: r() * 12 }; });
  }
  sparkle(pos, n = 18, color = [2.6, 2.0, 0.7], power = 1) { const r = () => Math.random() - 0.5; this.burst(n, pos, () => ({ vx: r() * 3 * power, vy: (0.6 + Math.random() * 2) * power, vz: r() * 3 * power, g: -1.5, drag: 1.5, life: 0.6 + Math.random() * 0.8, size: 0.1 + Math.random() * 0.12, r: color[0], gr: color[1], b: color[2], shape: STAR, spin: r() * 5 })); }
  /** Hearts drifting up from someone who is pleased. */
  hearts(pos, n = 4) { const r = () => Math.random() - 0.5; this.burst(n, pos, (i) => ({ x: pos.x + r() * 0.3, y: pos.y + r() * 0.1, z: pos.z + r() * 0.3, vx: r() * 0.35, vy: 0.45 + Math.random() * 0.35, vz: r() * 0.35, drag: 0.5, life: 1.3 + i * 0.12, size: 0.1 + Math.random() * 0.05, r: 1.25, gr: 0.16, b: 0.3, a: 0.95, shape: HEART, rot: r() * 0.5, spin: r() * 0.6 })); }
  splash(pos, n = 40) { const r = () => Math.random() - 0.5; this.burst(n, pos, () => ({ vx: r() * 3, vy: 1.5 + Math.random() * 3.5, vz: r() * 3, g: -11, life: 0.7 + Math.random() * 0.4, size: 0.05 + Math.random() * 0.06, r: 0.85, gr: 0.93, b: 0.96, a: 0.85 })); }
  dust(pos, n = 8, c = [0.55, 0.47, 0.34]) { const r = () => Math.random() - 0.5; this.burst(n, pos, () => ({ x: pos.x + r() * 0.3, z: pos.z + r() * 0.3, vx: r() * 1.4, vy: 0.2 + Math.random() * 0.6, vz: r() * 1.4, drag: 2.5, life: 0.5 + Math.random() * 0.4, size: 0.16, grow: 0.5, r: c[0], gr: c[1], b: c[2], a: 0.32 })); }
  update(dt) {
    for (let i = 0; i < MAX; i++) {
      const o = this.list[i]; if (!o) { this.d[i * 3] = 0; continue; }
      o.t += dt; if (o.t >= o.life) { this.list[i] = null; this.d[i * 3] = 0; this.c[i * 4 + 3] = 0; continue; }
      const k = Math.exp(-o.drag * dt); o.vx *= k; o.vz *= k; o.vy = o.vy * k + o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.rot += o.spin * dt; o.size += o.grow * dt;
      const u = o.t / o.life; this.p[i * 3] = o.x; this.p[i * 3 + 1] = o.y; this.p[i * 3 + 2] = o.z;
      this.c[i * 4] = o.r; this.c[i * 4 + 1] = o.gr; this.c[i * 4 + 2] = o.b; this.c[i * 4 + 3] = o.a * Math.min(1, u * 8) * Math.min(1, (1 - u) * 2.5); this.d[i * 3] = o.size; this.d[i * 3 + 1] = o.shape; this.d[i * 3 + 2] = o.rot;
    }
    for (const n of ['position', 'aCol', 'aDat']) this.geo.attributes[n].needsUpdate = true;
  }
}
