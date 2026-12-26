import * as THREE from 'three';
import { clamp, lerp, smooth, distToSegment } from '../core/util.js';
import { shared, patch, GLSL_FIELD, GLSL_GRASS } from './materials.js';

/** Heightfield with a fine near mesh and a coarse far mesh, plus the data texture grass and water read from. The near part is a square round the middle, or `rect`, a rectangle anywhere: { x0, z0, w, d }. */
export class Terrain {
  constructor({ size, rect = { x0: -size / 2, z0: -size / 2, w: size, d: size }, chunk = 50, height, cover, paths, clearings = [], material = terrainMaterial, farGrid = 220, sun = null, hole = null, thin = false }) {
    this.material = material;
    const N = (this.N = rect.w + 1), D = (this.D = rect.d + 1), { x0, z0 } = rect; // points along x, points along z
    this.x0 = x0; this.z0 = z0; this.size = rect.w; this.half = rect.w / 2; this.chunk = chunk; this.height = height;
    const H = (this.H = new Float32Array(N * D));
    for (let j = 0; j < D; j++) for (let i = 0; i < N; i++) H[j * N + i] = height(i + x0, j + z0);

    const F = (this.F = new Uint16Array(N * D * 4)), half = THREE.DataUtils.toHalfFloat;
    // Skip paths that are nowhere near a cell; most of the map has none.
    for (let j = 0; j < D; j++) for (let i = 0; i < N; i++) {
      const x = i + x0, z = j + z0, k = j * N + i, h = H[k];
      const sx = (H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)]) / 2, sz = (H[Math.min(D - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i]) / 2;
      const c = cover(x, z, h, Math.hypot(sx, sz), paths);
      for (const q of clearings) {
        const dx = x - q.x, dz = z - q.z, co = Math.cos(q.yaw), si = Math.sin(q.yaw);
        const lx = Math.abs(dx * co - dz * si), lz = Math.abs(dx * si + dz * co);
        c[0] *= smooth(0, 0.9, Math.max(lx - q.hx, lz - q.hz));
      }
      F[k * 4] = half(h); F[k * 4 + 1] = half(c[0]); F[k * 4 + 2] = half(c[1]); F[k * 4 + 3] = half(c[2]);
    }
    const tex = new THREE.DataTexture(F, N, D, THREE.RGBAFormat, THREE.HalfFloatType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    shared.uField.value = this.tex = tex; shared.uFieldSize.value = rect.w; shared.uFieldRes.value = N;
    this.heightAt = this.heightAt.bind(this);
    this.group = new THREE.Group();
    this.group.add(this.#near(hole, thin), this.#far(farGrid, sun));
  }

  /** Height of the ground. Pass another grid of the same size to read that instead. */
  heightAt(x, z, H = this.H) {
    const N = this.N, u = x - this.x0, v = z - this.z0;
    if (u < 0 || v < 0 || u >= N - 1 || v >= this.D - 1) return this.height(x, z);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
    // Matches the triangle split used by the mesh, so feet sit exactly on the ground.
    return a + b <= 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + N] - H[k]) * b
      : H[k + N + 1] + (H[k + N] - H[k + N + 1]) * (1 - a) + (H[k + 1] - H[k + N + 1]) * (1 - b);
  }
  normalAt(x, z, out) {
    const e = 0.6;
    return out.set(this.heightAt(x - e, z) - this.heightAt(x + e, z), 2 * e, this.heightAt(x, z - e) - this.heightAt(x, z + e)).normalize();
  }
  slopeAt(x, z) { const e = 0.7; return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e); }
  coverAt(x, z, ch) {
    const i = clamp(Math.round(x - this.x0), 0, this.N - 1), j = clamp(Math.round(z - this.z0), 0, this.D - 1);
    return THREE.DataUtils.fromHalfFloat(this.F[(j * this.N + i) * 4 + ch]);
  }

  /** `hole`, if given, is a rectangle of squares to leave out: { x0, x1, z0, z1 }. */
  #near(hole, thin) {
    const N = this.N, D = this.D, { x0, z0 } = this, pos = new Float32Array(N * D * 3), nor = new Float32Array(N * D * 3), H = this.H;
    for (let j = 0; j < D; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, e = i === 0 || j === 0 || i === N - 1 || j === D - 1;
      pos[k * 3] = i + x0; pos[k * 3 + 1] = H[k] - (e ? 5 : 0); pos[k * 3 + 2] = j + z0;
      const nx = H[j * N + Math.max(0, i - 1)] - H[j * N + Math.min(N - 1, i + 1)], nz = H[Math.max(0, j - 1) * N + i] - H[Math.min(D - 1, j + 1) * N + i], l = 1 / Math.hypot(nx, 2, nz);
      nor[k * 3] = nx * l; nor[k * 3 + 1] = 2 * l; nor[k * 3 + 2] = nz * l;
    }
    // Chunked index so off-screen ground is culled
    const g = new THREE.Group(), C = this.chunk, P = new THREE.BufferAttribute(pos, 3), Q = new THREE.BufferAttribute(nor, 3), mat = this.material(true);
    for (let cj = 0; cj < D - 1; cj += C) for (let ci = 0; ci < N - 1; ci += C) {
      const ix = []; let lo = 1e9, hi = -1e9;
      for (let j = cj; j < cj + C; j++) for (let i = ci; i < ci + C; i++) { const a = j * N + i, b = a + N, x = i + x0, z = j + z0; if (!hole || x < hole.x0 || x >= hole.x1 || z < hole.z0 || z >= hole.z1) ix.push(a, b, a + 1, a + 1, b, b + 1); lo = Math.min(lo, H[a]); hi = Math.max(hi, H[a]); }
      const ball = new THREE.Sphere(new THREE.Vector3(ci + C / 2 + x0, (lo + hi) / 2, cj + C / 2 + z0), Math.hypot(C * 0.72, (hi - lo) / 2 + 5)), shape = (list) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', P); geo.setAttribute('normal', Q); geo.setIndex(list); geo.boundingSphere = ball; return geo; };
      const m = new THREE.Mesh(shape(ix), mat); if (thin && ix.length === C * C * 6) m.userData.lod = [m.geometry, shape(this.#thin(ci, cj, C))]; m.receiveShadow = true; m.castShadow = true; g.add(m);
    }
    return g;
  }

  /** The same square with a sixteenth of the triangles. Along its edges it keeps every point, so that no gap opens to its neighbour. */
  #thin(ci, cj, C) {
    const N = this.N, S = 4, ix = []; for (let j = cj; j < cj + C; j += S) for (let i = ci; i < ci + C; i += S) {
      const a = j * N + i, b = a + S * N, edge = [j === cj, i + S === ci + C, j + S === cj + C, i === ci]; if (!edge.some(Boolean)) { ix.push(a, b, a + S, a + S, b, b + S); continue; }
      const mid = a + (S / 2) * (N + 1), ring = []; for (let k = 0; k < S; k += edge[3] ? 1 : S) ring.push(a + k * N); for (let k = 0; k < S; k += edge[2] ? 1 : S) ring.push(b + k); for (let k = 0; k < S; k += edge[1] ? 1 : S) ring.push(b + S - k * N); for (let k = 0; k < S; k += edge[0] ? 1 : S) ring.push(a + S - k); ring.forEach((p, k) => ix.push(mid, p, ring[(k + 1) % ring.length]));
    } return ix;
  }
  /** Squares further from the camera than `far` metres are drawn thin. */
  lod(cam, far) { for (const m of this.group.children[0].children) { const l = m.userData.lod; if (!l) continue; const s = l[0].boundingSphere, d = Math.hypot(s.center.x - cam.x, s.center.z - cam.z) - s.radius, g = l[d > far + (m.geometry === l[1] ? -6 : 6) ? 1 : 0]; if (m.geometry !== g) m.geometry = g; } }

  #far(S, sun) {
    const ext = 2200, pos = [], ix = [];
    // Vertices bunch up toward the middle so nearby hills keep their shape
    const c = (i) => { const t = (i / S) * 2 - 1; return Math.sign(t) * (Math.abs(t) * 0.25 + Math.abs(t) ** 2.4 * 0.75) * ext; };
    for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) { const x = c(i), z = c(j); pos.push(x, this.height(x, z), z); }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ix); geo.computeVertexNormals(); if (sun) this.#shade(geo, S, c, sun);
    return new THREE.Mesh(geo, this.material(false));
  }
  /** Shadows that far-off mountains throw on each other, worked out once: walk from every vertex toward the sun and see what is in the way. */
  #shade(geo, S, c, sun) {
    const P = geo.attributes.position.array, W = S + 1, lit = new Float32Array(W * W), xs = Array.from({ length: W }, (_, i) => c(i)), ext = -xs[0], lut = new Float32Array(1025);
    for (let k = 0, i = 0; k <= 1024; k++) { const x = (k / 512 - 1) * ext; while (i < S - 1 && xs[i + 1] < x) i++; lut[k] = i + clamp((x - xs[i]) / (xs[i + 1] - xs[i])); }
    const at = (x, z) => { const u = lut[Math.round((x / ext + 1) * 512)], v = lut[Math.round((z / ext + 1) * 512)], i = Math.min(S - 1, u | 0), j = Math.min(S - 1, v | 0), a = u - i, b = v - j, k = j * W + i; return lerp(lerp(P[k * 3 + 1], P[k * 3 + 4], a), lerp(P[(k + W) * 3 + 1], P[(k + W) * 3 + 4], a), b); };
    for (let k = 0; k < W * W; k++) { let x = P[k * 3], y = P[k * 3 + 1] + 6, z = P[k * 3 + 2], l = 1; for (let d = 26, n = 0; n < 26 && l > 0; n++, d *= 1.07) { x += sun.x * d; y += sun.y * d; z += sun.z * d; if (Math.abs(x) >= ext || Math.abs(z) >= ext || y > 900) break; l = Math.min(l, clamp((y - at(x, z)) / 14 + 0.5)); } lit[k] = l; }
    geo.setAttribute('aLit', new THREE.BufferAttribute(lit, 1));
  }
}

function terrainMaterial(near) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.9 });
  return patch(m, {
    key: 'terrain' + near,
    uniforms: { uNoise: shared.uNoise, uField: shared.uField, uFieldSize: shared.uFieldSize, uFieldRes: shared.uFieldRes },
    vertHead: 'varying vec3 vW; varying vec3 vN;',
    vert: { begin_vertex: 'vW = position; vN = normal;' },
    fragHead: 'varying vec3 vW; varying vec3 vN; uniform sampler2D uNoise;' + GLSL_FIELD + GLSL_GRASS,
    frag: {
      color_fragment: `
        ${near ? '' : 'if (max(abs(vW.x), abs(vW.z)) < uFieldSize*.5 - 4.) discard;'}
        vec3 tn = normalize(vN);
        vec3 col = grassTint(vW.xz, uNoise);
        vec4 n1 = texture2D(uNoise, vW.xz*.11), n2 = texture2D(uNoise, vW.xz*.53);
        float path = 0., plough = 0.;
        ${near ? `
          vec4 fd = fieldAt(vW.xz); path = fd.b; plough = fd.a;
          col *= mix(.62, .95, smoothstep(14., 80., distance(vW, cameraPosition)));
          vec4 n3 = texture2D(uNoise, vW.xz*1.9), n4 = texture2D(uNoise, vW.xz*6.7); float nearK = smoothstep(26., 5., distance(vW, cameraPosition));
          col *= 1. + ((n3.g-.5)*.5 + (n4.g-.5)*.7)*nearK;
          vec3 dirt = mix(vec3(.205,.150,.092), vec3(.36,.29,.195), n2.r*.6+n1.g*.4) * (.72+n3.g*.5)*(1.+(n4.g-.5)*.8*nearK);
          dirt = mix(dirt, vec3(.40,.375,.33)*(.75+n3.r*.4), smoothstep(.30,.16,n2.b)*step(.52,n1.b+n3.r*.3)*.42);
          dirt = mix(dirt, mix(vec3(.30,.28,.25),vec3(.52,.49,.44),n4.a), smoothstep(.26,.16,n3.b)*nearK*.75);
          col = mix(col, dirt, smoothstep(.12,.62,path + (n2.g-.5)*.45));
          vec3 soil = vec3(.095,.058,.034)*(.55+n2.g*.9) * (.62+.5*sin(vW.x*5.2+n1.r*1.5));
          col = mix(col, soil, plough);` : `
          vec2 cf; vec2 cc = fieldCell(vW.xz, cf);
          vec2 ed = min(cf, 1.-cf) * vec2(74., 58.);
          float edge = min(ed.x, ed.y) + (n1.g-.5)*3.;
          float farm = smoothstep(105., 50., vW.y);
          col = mix(col, vec3(.028,.062,.018), smoothstep(3.6, 1.2, edge)*farm*.85);
          float bog = smoothstep(45., 130., vW.y + n1.r*30.);
          col = mix(col, mix(vec3(.13,.115,.05), vec3(.17,.10,.10), n1.g), bog);
          col *= .92;`}
        float wet = smoothstep(1.1, .25, vW.y + (n1.r-.5)*.8);
        col = mix(col, mix(vec3(.17,.145,.10), vec3(.33,.30,.23), n2.g)*(.5+.5*smoothstep(-.4,.5,vW.y)), wet);
        float rock = smoothstep(.80, .62, tn.y + (n1.g-.5)*.22);
        float strata = texture2D(uNoise, vec2(vW.x*.03+vW.z*.03, vW.y*.32)).g;
        vec3 rk = mix(vec3(.11,.105,.095), vec3(.36,.34,.30), strata*.8 + n2.r*.35) * (.65+n1.g*.6);
        rk = mix(rk, vec3(.12,.17,.05), smoothstep(.5,.75,n1.r)*smoothstep(3.,9.,vW.y)*.7);
        col = mix(col, rk, rock);
        diffuseColor.rgb = col;`,
      normal_fragment_maps: `
        { float bs = ${near ? '1.' : '.0'};
          vec2 e = vec2(.02,0.); vec2 q = vW.xz*.53;
          float h0 = texture2D(uNoise,q).g, hx = texture2D(uNoise,q+e.xy).g, hz = texture2D(uNoise,q+e.yx).g;
          float amt = mix(.3, 1.5, rock) * mix(1., 1.6, smoothstep(.2,.6,path)) * bs;
          vec3 bump = vec3(h0-hx, 0., h0-hz)*amt;
          ${near ? 'vec2 q4 = vW.xz*6.7; bump += vec3(n4.g-texture2D(uNoise,q4+vec2(.008,0.)).g, 0., n4.g-texture2D(uNoise,q4+vec2(0.,.008)).g)*1.5*nearK;' : ''}
          bump.x += plough * cos(vW.x*5.2+n1.r*1.5)*.55;
          normal = normalize(normal + (viewMatrix*vec4(bump,0.)).xyz); }`,
    },
  });
}
