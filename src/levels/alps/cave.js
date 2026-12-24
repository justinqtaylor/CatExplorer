import * as THREE from 'three';
import { clamp, damp, lerp, rng, smooth, TAU } from '../../core/util.js';
import { shared, patch, GLSL_BUMP } from '../../world/materials.js';
import { snowMaterial } from './snow.js';
import { CUT, DEEP, DOOR, Grid, PILLARS, POOL, TUNNEL, along, floor, hall, mouth, slick } from './cavern.js';

const V = THREE.Vector3, tmp = new V(), n3 = [0, 0, 0];
/** What the cat stands on in there. */
const FLOOR = { tag: 'cave', foot: 'snow' }, ICE = { tag: 'cave', foot: 'ice', grip: 0.1 };
/** Where the roof is thin and the day comes through, and the lamps: position, then colour. */
export const SKYLIGHT = new V(-51.4, 132.1, -66.4);
export const LAMPS = [[-58.3, 128.95, -59.7, 1], [-61.9, 126.72, -66.9, 1], [-48.6, 127.0, -75.2, 1], [-55.9, 127.0, -75.4, 1], [-42.2, 126.8, -67.9, 0.8]];
const BLOBS = 18, blob = { value: Array.from({ length: BLOBS }, () => new THREE.Vector4(0, 0, 1, 0)) }, day = { value: 1 };

/** The cave under the drift: what it looks like, what the cat bumps into, and how dark it is. */
export class Cave {
  constructor(level) {
    this.level = level; const T = level.terrain, ground = (x, z) => T.heightAt(x, z); this.group = new THREE.Group(); this.inner = new THREE.Group(); this.group.add(this.inner); level.scene.add(this.group); this.k = 0; this.deep = 0; this.lamps = LAMPS.map(([x, y, z]) => new V(x, y, z)); this.env = caveEnvironment(level.game.renderer);
    this.A = new Grid([CUT.x0 - 0.75, 126.6, CUT.z0 - 0.75], [CUT.x1 + 0.75, 133.6, CUT.z1 + 0.75], 0.125, (x, z) => mouth(x, z, ground)); this.B = new Grid([-70.5, 124.5, -80.6], [-38, 133.7, CUT.z0 + 0.6], 0.27, hall);
    this.#drift(ground); this.#hall(ground); this.#beam(); this.home = { lamp: level.lampAt.hut, fire: level.fire.position.clone(), fireColor: level.fire.color.clone(), lampD: level.lamp.distance, fireD: level.fire.distance }; level.physics.under = this;
  }
  /** The fine piece of snow with the opening in it, and the first bend of the tunnel. */
  #drift(ground) {
    const { pos, ix } = this.A.mesh(), n = pos.length / 3, nor = new Float32Array(n * 3), cave = new Float32Array(n * 2), A = this.A, dirs = rays(22);
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], d = A.slope(x, y, z, n3, 0.11); nor.set(d, i * 3); const top = mouth.top?.(x, z) ?? ground(x, z), under = ground(x, z) - y; let open = 1;
      if (Math.abs(x - DOOR.x + 1) < 8 && Math.abs(z - DOOR.z) < 6) { open = 0; let w = 0; for (const [a, b, c] of dirs) { const k = a * d[0] + b * d[1] + c * d[2]; if (k <= 0.05) continue; w += k; const far = A.ray(x + d[0] * 0.06, y + d[1] * 0.06, z + d[2] * 0.06, a, b, c, 4); open += k * (far >= 4 ? 1 : b < 0 ? 0.55 * smooth(0, 3, far) : 0.3 * smooth(0, 4, far)); } open = clamp((open / w) * 1.12); }
      cave[i * 2] = smooth(-60.7, -58.3, x) * smooth(0.35, 1.05, under) + (z < -46.6 && under > 0.8 ? 1 : 0); cave[i * 2] = clamp(cave[i * 2]); cave[i * 2 + 1] = open;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aCave', new THREE.BufferAttribute(cave, 2)); g.setIndex(ix); this.drift = new THREE.Mesh(g, snowMaterial(true, true, day)); this.drift.receiveShadow = this.drift.castShadow = true; this.group.add(this.drift);
  }
  /** The hall. All the light that does not move is worked out here, once, and kept in the points of the mesh. */
  #hall(ground) {
    const { pos, ix } = this.B.mesh(), B = this.B, n = pos.length / 3, nor = new Float32Array(n * 3), light = new Float32Array(n * 3), mat = new Float32Array(n * 3), dirs = rays(20), warm = [1.0, 0.56, 0.24], cold = [0.50, 0.80, 1.06];
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], d = B.slope(x, y, z, n3); nor.set(d, i * 3); const px = x + d[0] * 0.2, py = y + d[1] * 0.2, pz = z + d[2] * 0.2; let ao = 0, w = 0, L = light, o = i * 3;
      for (const [a, b, c] of dirs) { const k = a * d[0] + b * d[1] + c * d[2]; if (k <= 0.05) continue; w += k; ao += k * smooth(0, 3.2, B.ray(px, py, pz, a, b, c, 3.2)); } ao /= w; const base = 0.055 + 0.1 * ao * smooth(-52, -62, z); L[o] = base * 0.42; L[o + 1] = base * 0.86; L[o + 2] = base * 1.18;
      const add = (lx, ly, lz, col, I, wrap) => { let dx = lx - px, dy = ly - py, dz = lz - pz; const r = Math.hypot(dx, dy, dz); if (r > 17) return; dx /= r; dy /= r; dz /= r; const face = (dx * d[0] + dy * d[1] + dz * d[2] + wrap) / (1 + wrap); if (face <= 0) return; const s = B.ray(px, py, pz, dx, dy, dz, r - 0.3) >= r - 0.31 ? 1 : 0.1, e = (I * face * s * smooth(17, 11, r)) / (r * r + 0.55); for (let q = 0; q < 3; q++) L[o + q] += col[q] * e; };
      add(SKYLIGHT.x, SKYLIGHT.y - 0.5, SKYLIGHT.z, cold, 17, 0.25); for (const [lx, ly, lz, k] of LAMPS) add(lx, ly, lz, warm, 3.1 * k, 0.35); for (let q = 0; q < 3; q++) L[o + q] *= 0.42 + ao * 0.58;
      const f = floor(x, z), sl = y - f < 0.4 && d[1] > 0.3 ? clamp(0.5 + slick(x, z) / 1.1) : 0; mat[o] = clamp(smooth(0.35, 0.8, d[1]) + smooth(0.8, 0.15, y - f) * (d[1] > 0.2 ? 1 : 0.6)); mat[o + 1] = sl; mat[o + 2] = d[1] < 0.35 ? Math.exp(-Math.max(0, ground(x, z) - y - 0.9) / 1.25) * smooth(-54, -60, z) : 0;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); for (const [k, a] of [['normal', nor], ['aLight', light], ['aMat', mat]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3)); g.setIndex(ix); this.wall = new THREE.Mesh(g, (this.ice = caveMaterial(this.env))); this.wall.castShadow = this.wall.receiveShadow = true; this.inner.add(this.wall);
  }
  /** Daylight falling through the thin place in the roof. */
  #beam() {
    const g = new THREE.CylinderGeometry(0.75, 2.5, 7.4, 40, 12, true), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uDay: day, uNoise: shared.uNoise, uTime: shared.uTime }, vertexShader: 'varying vec3 vP; varying vec3 vN; varying float vH; void main(){ vH = uv.y; vP = (modelMatrix*vec4(position,1.)).xyz; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }', fragmentShader: 'varying vec3 vP; varying vec3 vN; varying float vH; uniform float uDay; uniform sampler2D uNoise; uniform float uTime; void main(){ vec3 V = normalize(cameraPosition-vP); float e = abs(dot(normalize(vN.xz), normalize(V.xz))); float st = texture2D(uNoise, vec2(atan(vN.x,vN.z)*.32+uTime*.004, .3+vH*.05)).g; float a = pow(e, 2.2)*smoothstep(0.,.35,vH)*(.25+.75*vH)*smoothstep(.25,.75,st+.1)*smoothstep(.8,3.5,distance(cameraPosition,vP)); gl_FragColor = vec4(vec3(.42,.78,1.05)*a*.17*uDay, 1.); }' });
    const b = (this.beam = new THREE.Mesh(g, m)); b.position.set(SKYLIGHT.x - 0.4, SKYLIGHT.y - 3.45, SKYLIGHT.z - 0.8); b.rotation.x = 0.2; b.rotation.z = -0.1; b.renderOrder = 4; this.inner.add(b);
  }

  // ---- What the cat, the camera and falling things bump into ----
  #cut(x, z) { return x > CUT.x0 && x < CUT.x1 && z > CUT.z0 && z < CUT.z1; }
  #grid(x, y, z, gap) { return this.#cut(x, z) ? (y < 133.5 && y > 126.8 ? this.A : null) : y < this.level.terrain.heightAt(x, z) - gap && this.B.has(x, y, z) ? this.B : null; }
  ground(x, z, maxY) {
    if (this.#cut(x, z)) {
      const A = this.A; let y = Math.min(maxY, 133.45); if (A.at(x, y, z) < 0) { while (y < 133.4 && A.at(x, y, z) < 0) y += 0.06; } else while (y > 126.8 && A.at(x, y - 0.06, z) > 0) y -= 0.06; let a = y - 0.06, b = y; for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (A.at(x, m, z) > 0) b = m; else a = m; }
      return { y: b - 0.02, col: b < this.level.terrain.heightAt(x, z) - 0.55 && x > -61 ? FLOOR : null };
    }
    return maxY < this.level.terrain.heightAt(x, z) - 0.45 && this.B.has(x, 126, z) ? { y: floor(x, z), col: slick(x, z) > 0 ? ICE : FLOOR } : null;
  }
  ceiling(x, z, minY) { const g = this.#grid(x, minY, z, 0.5); if (!g) return Infinity; for (let y = minY; y < minY + 2.5; y += 0.07) if (g.at(x, y, z) < 0) return y; return Infinity; }
  resolve(p, r) {
    let hit = false; for (let i = 0; i < 2; i++) for (const h of [0.3, 0.48]) { const g = this.#grid(p.x, p.y + h, p.z, 0.4); if (!g) continue; const d = g.at(p.x, p.y + h, p.z); if (d >= r) continue; const s = g.slope(p.x, p.y + h, p.z, n3), l = Math.hypot(s[0], s[2]); if (l < 0.3) continue; const k = Math.min(0.12, (r - d) / l) / l; p.x += s[0] * k; p.z += s[2] * k; hit = true; } return hit;
  }
  /** Is this point inside snow or ice? Undefined means: nothing to do with the cave, look at the ground instead. */
  solid(x, y, z, pad) { const g = this.#grid(x, y, z, 0.3); return g ? g.at(x, y, z) < pad : undefined; }
  normal(p, out) { if (!this.#cut(p.x, p.z)) return null; const s = this.A.slope(p.x, p.y + 0.06, p.z, n3, 0.3); return out.set(s[0], s[1], s[2]); }

  /** How far in: 0 in the open, 1 in the hall. */
  depth(p) { if (p.x < (p.z < -57 ? -71 : -61.5) || p.x > -38 || p.z < -80.6 || p.z > -42) return 0; const g = this.#grid(p.x, p.y + 0.25, p.z, 0.45); if (!g || (g === this.A && p.y > this.level.terrain.heightAt(p.x, p.z) - 0.6)) return 0; return p.z < -57 ? 1 : along(p.x, p.z, TUNNEL).u; }
  /** Soft shadows under things that move, painted on the floor. */
  shade(i, x, z, r, k) { if (i < BLOBS) blob.value[i].set(x, z, r, k); }

  /** This cat is no longer the one in here: it gets the daylight back in its coat, and the next one is lit afresh. */
  free(model) { if (this.swap) for (const [m] of model.lit || []) m.envMap = this.level.env; this.swap = false; }
  /** Everything here goes by where the cat is, except while the camera is off looking at the portal. */
  update(dt, t, p) {
    const L = this.level, G = L.game, cut = G.state === 'cutscene', u = cut ? this.depth(G.camera.position) : (this.u = this.depth(p.pos)), near = u > 0 || Math.hypot(p.pos.x - DOOR.x, p.pos.z - DOOR.z) < 16; this.k = cut ? Math.round(u) : damp(this.k, smooth(0.2, 0.6, u), 4, dt); if (this.k < 0.002) this.k = 0; const k = this.k, deep = u > 0.85 && k > 0.97; this.inner.visible = near; day.value = lerp(1, 0.3, L.weather.amount);
    if (deep !== this.wasDeep) { this.wasDeep = deep; for (const o of L.outdoors()) o.visible = !deep; }
    if (k > 0) { L.sun.intensity *= 1 - k; L.hemi.intensity *= 1 - k * 0.86; L.scene.environmentIntensity *= 1 - k * 0.88; L.scene.fog.density *= 1 - k * 0.96; const inHall = smooth(0.4, 0.7, k), F = L.fire, M = L.lamp, H = this.home;
      if (k > 0.4) { M.position.copy(this.lamps[2]).lerp(this.lamps[3], 0.5); M.position.z += 1.2; M.position.y += 0.7; M.distance = 14; M.intensity = 10 * inHall * (0.95 + 0.05 * Math.sin(t * 6)); F.position.copy(SKYLIGHT); F.position.y -= 1.1; F.color.setRGB(0.55, 0.82, 1.05); F.distance = 26; F.intensity = 46 * inHall * lerp(1, 0.45, L.weather.amount); this.lit = true; } }
    if (this.lit && k <= 0.4) { this.lit = false; L.fire.position.copy(this.home.fire); L.fire.color.copy(this.home.fireColor); L.fire.distance = this.home.fireD; L.lamp.distance = this.home.lampD; }
    if (p.model.lit && (k > 0.5) !== !!this.swap) { this.swap = k > 0.5; for (const [m] of p.model.lit) m.envMap = this.swap ? this.env : L.env; } if (this.swap) for (const [m, v] of p.model.lit) m.envMapIntensity = v * 1.6;
    this.shade(0, p.pos.x, p.pos.z, 0.34, near && u > 0.5 ? clamp(1 - (p.pos.y - floor(p.pos.x, p.pos.z)) * 0.7) * 0.75 : 0);
  }
}

/** Evenly spread directions. */
function rays(n) { return Array.from({ length: n * 2 }, (_, i) => { const y = 1 - ((i + 0.5) / (n * 2)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; }); }

/** What ice sees when it reflects the cave: blue, brightest overhead, with a few lamps. */
function caveEnvironment(renderer) {
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vD; void main(){ vec3 d = normalize(vD); float h = d.y; vec3 c = mix(vec3(.05,.13,.20), vec3(.035,.12,.20), smoothstep(-.6,.2,h)); c += vec3(.55,.95,1.25)*smoothstep(.80,.97,h)*2.2 + vec3(.06,.16,.24)*smoothstep(.1,.9,h); c += vec3(.02,.05,.07)*sin(d.x*9.+d.z*4.)*sin(h*7.+d.z*6.);
    for (int i = 0; i < 5; i++) { float a = float(i)*1.31+.4; c += vec3(1.,.55,.22)*3.2*smoothstep(.988,.998, dot(d, normalize(vec3(cos(a),.06,sin(a))))); } gl_FragColor = vec4(max(c, 0.), 1.); }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), mat); s.add(m); const env = pm.fromScene(s, 0.01, 0.1, 20).texture; pm.dispose(); m.geometry.dispose(); mat.dispose(); return env;
}

/** Old, clear, blue ice with snow on whatever lies flat. It is lit by what was worked out when the level was built; lamps and sky add only their sparkle. */
function caveMaterial(env) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, envMap: env, envMapIntensity: 1 });
  return patch(m, {
    key: 'cave-ice', uniforms: { uNoise: shared.uNoise, uTime: shared.uTime, uDay: day, uBlob: blob }, vertHead: 'attribute vec3 aLight; attribute vec3 aMat; varying vec3 vW; varying vec3 vWN; varying vec3 vL; varying vec3 vM;', vert: { begin_vertex: 'vW = position; vWN = normal; vL = aLight; vM = aMat;' },
    fragHead: `varying vec3 vW; varying vec3 vWN; varying vec3 vL; varying vec3 vM; uniform sampler2D uNoise; uniform float uTime; uniform float uDay; uniform vec4 uBlob[${BLOBS}]; ${GLSL_BUMP}
      // Smoother than the graphics card's own blending, for shapes much bigger than a dot of the picture
      float cup(vec2 p){ p = p*512. + .5; vec2 i = floor(p), f = p-i; f = f*f*(3.-2.*f); return texture2D(uNoise, (i+f-.5)/512.).b; }
      float cups(vec3 p, vec3 w){ return cup(p.zy)*w.x + cup(p.xz)*w.y + cup(p.xy)*w.z; }
      vec4 tri(vec3 p, vec3 w){ return texture2D(uNoise, p.zy)*w.x + texture2D(uNoise, p.xz)*w.y + texture2D(uNoise, p.xy)*w.z; }`,
    fragReplace: { lights_fragment_begin: THREE.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0') },
    frag: {
      color_fragment: `
        vec3 cw = pow(abs(normalize(vWN)), vec3(4.)); cw /= cw.x+cw.y+cw.z; float cd = distance(vW, cameraPosition), near = smoothstep(14., 2., cd);
        vec4 a = tri(vW*vec3(.085,.12,.085), cw), b = tri(vW*.30, cw), c = tri(vW*1.5, cw), e = tri(vW*6.3, cw);
        // Meltwater and wind leave smooth hollows with sharp rims
        vec3 cp = vW*vec3(.052,.062,.052) + (a.rgb-.5)*.03; float s1 = cups(cp, cw), s2 = cups(cp*2.3+.31, cw), hollow = s1*s1*.75 + s2*s2*.25;
        float bed = vW.y*.62 + (a.g-.5)*.9 + sin(vW.x*.31 + vW.z*.23)*.3, band = texture2D(uNoise, vec2(bed*.17, a.r*.10)).g, thin = texture2D(uNoise, vec2(bed*.75, a.r*.12+.5)).g;
        vec3 ice = mix(vec3(.022,.118,.200), vec3(.085,.330,.460), smoothstep(.30,.70, band*.7+a.g*.3)); ice = mix(ice, vec3(.38,.68,.80), smoothstep(.56,.78, thin)*.42 + smoothstep(.45,1.,hollow)*.38);
        float crack = pow(1.-abs(b.r-.5)*2., 40.)*smoothstep(.46,.6,a.r), fizz = smoothstep(.26,.10,e.b)*smoothstep(.55,.7,b.g)*near; ice += vec3(.42,.52,.55)*crack*.07 + vec3(.35,.45,.48)*fizz*.25;
        float sn = smoothstep(.38,.58, vM.x + (b.g-.5)*.5 + (c.g-.5)*.15), slick = smoothstep(.44,.56, vM.y + (b.g-.5)*.22); sn *= 1.-slick;
        vec3 snow = mix(vec3(.70,.79,.90), vec3(.86,.91,.97), b.g*.5+c.g*.5)*(.93+e.g*.14); snow *= mix(1., .93, smoothstep(.55,.40,c.g)*near);
        vec3 pond = mix(vec3(.010,.050,.085), vec3(.045,.170,.230), a.g*.5+b.g*.5) + vec3(.40,.52,.56)*(pow(1.-abs(b.g-.5)*2., 46.)*.3 + pow(1.-abs(c.r-.5)*2., 34.)*.08*near + smoothstep(.62,.80,b.r)*.10);
        vec3 col = mix(ice, snow, sn); col = mix(col, pond, slick); float bs = 1.; for (int i = 0; i < ${BLOBS}; i++) { vec4 q = uBlob[i]; if (q.w > .01) bs *= 1. - q.w*smoothstep(q.z, q.z*.15, distance(vW.xz, q.xy)); } bs = mix(1., bs, smoothstep(.4,.8,vWN.y)); diffuseColor.rgb = col;`,
      roughnessmap_fragment: 'roughnessFactor = mix(mix(.17+b.g*.20, .95, sn), .05+c.g*.07, slick);',
      normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, mix(hollow*.34 + b.g*.028 + c.g*.006*near, c.g*.022 + e.g*.008*near, sn) * (1.-slick) + slick*b.g*.006);',
      emissivemap_fragment: `roughnessFactor = min(1., roughnessFactor + min(dot(fwidth(normal), vec3(1.))*.55, .5)); { float gl = vM.z*uDay; float rim = pow(1.-abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.);
        totalEmissiveRadiance += diffuseColor.rgb*vL*mix(uDay, 1., .45)*bs*1.0 + vec3(.05,.30,.46)*gl*(.35+.9*band) + vec3(.55,.85,1.)*gl*gl*.55 + ice*vL*(1.-sn)*(1.-slick)*rim*.8; }`,
      lights_fragment_end: 'reflectedLight.directDiffuse *= 0.; reflectedLight.indirectDiffuse *= .35*bs; { float occ = clamp(dot(vL, vec3(1.))*1.3, .12, 1.); reflectedLight.indirectSpecular *= occ*mix(1.,.35,sn)*bs; reflectedLight.directSpecular *= occ; }',
    },
  });
}
