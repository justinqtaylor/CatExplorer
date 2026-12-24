import * as THREE from 'three';
import { rng, TAU } from '../../core/util.js';
import { shared, patch, GLSL_FIELD } from '../../world/materials.js';
import { CLOUD_Y } from './layout.js';

// Everything white: the snow underfoot and the tracks in it, the sky, the sea of cloud in the valley, and falling flakes.

/** Set by the weather, read by the shaders. `uHut` is the hut's position and turn, so that it never snows indoors. */
export const air = { uStorm: { value: 0 }, uFog: { value: new THREE.Color(0.62, 0.76, 0.93) }, uMist: { value: new THREE.Color(0.80, 0.88, 1.0) }, uFall: { value: 0 }, uGust: { value: new THREE.Vector3() }, uHut: { value: new THREE.Vector4() } };
const track = { uTrail: { value: null }, uTrailAt: { value: new THREE.Vector3(0, 0, 80) } };

const HASH = /* glsl */`float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }`;

export function snowMaterial(near) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 1 });
  return patch(m, {
    key: 'snow' + near, uniforms: { uNoise: shared.uNoise, uField: shared.uField, uFieldSize: shared.uFieldSize, uFieldRes: shared.uFieldRes, uSun: shared.uSun, uStorm: air.uStorm, uMist: air.uMist, ...track },
    vertHead: `varying vec3 vW; varying vec3 vN; varying float vLit; ${near ? '' : 'attribute float aLit;'}`, vert: { begin_vertex: `vW = position; vN = normal; vLit = ${near ? '1.' : 'aLit'};` },
    fragHead: `varying vec3 vW; varying vec3 vN; varying float vLit; uniform sampler2D uNoise; uniform sampler2D uTrail; uniform vec3 uTrailAt; uniform vec3 uSun; uniform float uStorm; uniform vec3 uMist; ${GLSL_FIELD}${HASH}
      vec4 face(vec2 s, vec2 o, vec2 sd, float bed){ return texture2D(uNoise, vec2(vW.z*s.x, bed*s.y)+o)*sd.x + texture2D(uNoise, vec2(vW.x*s.x+.37, bed*s.y)+o)*sd.y; }
      float gul(float o, vec2 sd){ return dot(sd, vec2(texture2D(uNoise, vec2(vW.z*.0105+o, vW.y*.0021)).g*.6 + texture2D(uNoise, vec2(vW.z*.034+o, vW.y*.006)).r*.4, texture2D(uNoise, vec2(vW.x*.0105+o, vW.y*.0021)).g*.6 + texture2D(uNoise, vec2(vW.x*.034+o, vW.y*.006)).r*.4)); }
      float trailAt(vec2 p){ return texture2D(uTrail, p/uTrailAt.z).r; }`,
    frag: {
      color_fragment: `
        ${near ? '' : 'if (max(abs(vW.x), abs(vW.z)) < uFieldSize*.5 - 4.) discard;'}
        vec3 tn = normalize(vN); float dist = distance(vW, cameraPosition);
        vec4 n1 = texture2D(uNoise, vW.xz*.031), n2 = texture2D(uNoise, vW.xz*.23);
        vec2 wd = vec2(dot(vW.xz, vec2(.8,.6)), dot(vW.xz, vec2(-.6,.8)));
        float path = 0., ice = 0., powder = 0., dent = 0.; vec2 dg = vec2(0.);
        vec3 col = mix(vec3(.74,.79,.86), vec3(.83,.86,.90), n1.g*.6+n2.r*.4);
        ${near ? `
          vec4 fd = fieldAt(vW.xz); powder = fd.g; path = fd.b; ice = smoothstep(.35,.65,fd.a + (n2.g-.5)*.5);
          vec4 n3 = texture2D(uNoise, vW.xz*1.3), n4 = texture2D(uNoise, vW.xz*5.9); float nearK = smoothstep(22., 3., dist);
          col *= 1. + (n4.g-.5)*.10*nearK;
          path = smoothstep(.15,.75, path + (n3.g-.5)*.5);
          col = mix(col, col*mix(vec3(.56,.66,.82), vec3(.94,.96,1.), smoothstep(.3,.7,n3.g*.6+n4.g*.4)), path*.85);
          vec2 q = abs(vW.xz - uTrailAt.xy); float inT = smoothstep(uTrailAt.z*.5, uTrailAt.z*.5-4., max(q.x,q.y));
          if (inT > 0.) { float e = .028; dent = trailAt(vW.xz)*inT; dg = vec2(trailAt(vW.xz+vec2(e,0.))-trailAt(vW.xz-vec2(e,0.)), trailAt(vW.xz+vec2(0.,e))-trailAt(vW.xz-vec2(0.,e)))*inT; }
          col *= mix(vec3(1.), vec3(.62,.72,.88), dent*(1.-ice)*.75);
          float drifted = smoothstep(.50,.62, n2.r*.55 + n1.r*.5 + (n3.r-.5)*.15) ;
          vec2 cq = vW.xz*.21; float ck = texture2D(uNoise, cq + (n2.rg-.5)*.05).b, c2 = texture2D(uNoise, vW.xz*.5+.3).b;
          vec3 deep = mix(vec3(.035,.115,.155), vec3(.12,.27,.33), n2.g*.7+n1.r*.4);
          deep += vec3(.30,.40,.44)*pow(1.-abs(n3.r-.5)*2., 14.)*.55 + vec3(.5,.6,.65)*smoothstep(.80,.97,ck)*.35;
          deep += vec3(.5,.58,.62)*step(.86,n4.a)*smoothstep(.55,.7,c2)*.4*nearK + vec3(.35,.42,.45)*dent*.8;
          float bare = ice*(1.-drifted); col = mix(col, deep, bare);` : `
          float bare = 0.; vec4 n3 = texture2D(uNoise, vW.xz*.0071); float nearK = 0.;`}
        // Rock breaks through where it is steep; snow stays on the ledges
        float big = texture2D(uNoise, vec2(vW.x+vW.z, vW.y*1.7)*${near ? '.05' : '.0045'}).g, ledge = texture2D(uNoise, vec2(vW.x*.6-vW.z*.6, vW.y*2.6)*${near ? '.16' : '.011'}).g;
        ${near ? `float rock = smoothstep(.70, .56, tn.y + (big-.5)*.34 + (ledge-.5)*.42);
        vec3 rk = mix(vec3(.085,.085,.10), vec3(.30,.28,.27), ledge*.75 + n2.r*.35) * (.7+big*.6);` : `
        // Seen from afar: tilted beds of rock, snow lying in the gullies and along every bed
        float bed = vW.y + dot(vW.xz, vec2(.16,.10)) + n1.r*30.; vec2 sd = pow(abs(tn.xz), vec2(3.)); sd /= sd.x+sd.y+1e-6;
        vec4 f1 = face(vec2(.0052,.013), vec2(0.), sd, bed), f2 = face(vec2(.021,.047), vec2(0.), sd, bed), f3 = face(vec2(.085,.17), vec2(0.), sd, bed);
        float gully = gul(0., sd), craggy = f1.g*.42 + f2.g*.34 + f3.g*.24;
        float hold = tn.y*1.15 + (craggy-.5)*1.05 + (gully-.5)*1.1 + smoothstep(420.,620.,vW.y)*.10, rock = smoothstep(.60, .50, hold);
        vec3 rk = mix(vec3(.055,.058,.075), vec3(.27,.245,.23), smoothstep(.25,.75,craggy)) * (.75+f3.r*.5); rk = mix(rk, vec3(.33,.27,.22), smoothstep(.55,.75,f1.r)*.35);`}
        col = mix(col, rk, rock);
        diffuseColor.rgb = col;`,
      roughnessmap_fragment: 'roughnessFactor = mix(roughnessFactor, .10 + .25*dent, bare);',
      normal_fragment_maps: `
        { vec3 bump = vec3(0.);
          ${near ? `
          vec2 rp = vec2(wd.x*.85, wd.y*.22); float r0 = texture2D(uNoise, rp).g, r1 = texture2D(uNoise, rp+vec2(.016,0.)).g, r2 = texture2D(uNoise, rp+vec2(0.,.016)).g;
          vec2 rg = vec2(r0-r1, r0-r2)*mix(1.5,.35,powder)*(1.-path*.8)*smoothstep(60.,8.,dist);
          bump.xz += (vec2(.8,.6)*rg.x + vec2(-.6,.8)*rg.y)*(1.-bare);
          bump.xz += vec2(n4.g-texture2D(uNoise, vW.xz*5.9+vec2(.01,0.)).g, n4.g-texture2D(uNoise, vW.xz*5.9+vec2(0.,.01)).g)*.8*nearK*(1.-bare);
          bump.xz += vec2(n3.g-texture2D(uNoise, vW.xz*1.3+vec2(.012,0.)).g, n3.g-texture2D(uNoise, vW.xz*1.3+vec2(0.,.012)).g)*2.6*path;
          bump.xz += dg*mix(1.15, .2, bare);
          bump.xz += (n2.rg-.5)*.02*bare;` : `
          vec2 bq = vW.xz*.0071; bump.xz += vec2(n3.g-texture2D(uNoise,bq+vec2(.004,0.)).g, n3.g-texture2D(uNoise,bq+vec2(0.,.004)).g)*2.2*(1.-rock);
          vec3 along = vec3(sd.y, 0., sd.x); vec2 ex = vec2(.012,0.), ey = vec2(0.,.012); float sx = f2.g - face(vec2(.021,.047), ex, sd, bed).g + (f3.g - face(vec2(.085,.17), ex, sd, bed).g)*.7 + (gully - gul(.012, sd))*1.2, sy = f2.g - face(vec2(.021,.047), ey, sd, bed).g + (f3.g - face(vec2(.085,.17), ey, sd, bed).g)*.7;
          bump += (along*sx + vec3(0.,1.,0.)*sy)*mix(1.2, 5., rock);`}
          normal = normalize(normal + (viewMatrix*vec4(bump,0.)).xyz); }`,
      lights_fragment_end: `
        reflectedLight.directDiffuse *= vLit; reflectedLight.directSpecular *= vLit;
        // Light that went into the snow and came out blue
        reflectedLight.indirectDiffuse += vec3(.012,.03,.07)*(1.-rock)*(1.-bare)*(1.-uStorm*.7);
        ${near ? `
        // Crystals: one facet per cell flashes when it lines up. Cells grow with distance so that sparkles stay about the size of a pixel or two.
        { vec3 V = normalize(cameraPosition - vW); float lv = max(0., floor(log2(max(dist,.6)*.55))), fq = 95./exp2(lv); vec2 gp = vW.xz*fq, gc = floor(gp), gf = fract(gp)-.5; float h1 = hash21(gc), h2 = hash21(gc+17.3), h3 = hash21(gc+41.7);
          float flash = pow(.5+.5*sin(h1*61. + dot(V, vec3(37.*h2+9., 23., 31.*h3+7.))*1.7), 40.) * step(.70,h3) * smoothstep(.34,.10,length(gf-(vec2(h2,h1)-.5)*.4)) * smoothstep(70.,20.,dist);
          reflectedLight.directSpecular += reflectedLight.directDiffuse*flash*10.*(1.-rock)*(1.-bare*.8)*(1.-path*.6); }` : ''}`,
      fog_fragment: `gl_FragColor.rgb = mix(gl_FragColor.rgb, uMist, smoothstep(${(CLOUD_Y + 34).toFixed(1)}, ${(CLOUD_Y + 4).toFixed(1)}, vW.y));`,
    },
  });
}

/** Paw prints, furrows and slide marks: a picture of the snow around the cat, painted over as it walks. It wraps round, so it follows the cat for ever. */
export class Trail {
  constructor(renderer, px) {
    this.r = renderer; this.T = 80; const o = { format: THREE.RedFormat, type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(px, px, o); this.cam = new THREE.OrthographicCamera(0, this.T, this.T, 0, -1, 1); this.scene = new THREE.Scene(); this.N = 96; this.n = 0; this.c = null; this.fadeT = 0;
    const g = new THREE.PlaneGeometry(2, 2); this.dep = new THREE.InstancedBufferAttribute(new Float32Array(this.N), 1); g.setAttribute('aDep', this.dep);
    const vs = 'attribute float aDep; varying vec2 vU; varying float vD; void main(){ vU = position.xy; vD = aDep; gl_Position = projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }';
    this.dots = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: vs, fragmentShader: 'varying vec2 vU; varying float vD; void main(){ float d = length(vU); if (d > 1.) discard; gl_FragColor = vec4(vD*smoothstep(1.,.45,d)); }' }), this.N); this.dots.frustumCulled = false;
    this.wipe = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0, depthTest: false, depthWrite: false })); this.fade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.ReverseSubtractEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { k: { value: 0 } }, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float k; void main(){ gl_FragColor = vec4(k); }' })); this.fade.scale.set(this.T, this.T, 1); this.fade.position.set(this.T / 2, this.T / 2, 0);
    for (const m of [this.wipe, this.fade]) m.frustumCulled = false; track.uTrail.value = this.rt.texture; track.uTrailAt.value.z = this.T; this.o = new THREE.Object3D(); this.#draw(null, true);
  }
  #draw(mesh, clear) { const r = this.r, a = r.autoClear, s = r.shadowMap.autoUpdate, t = r.getRenderTarget(), n = r.shadowMap.needsUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(this.rt); if (clear) { const c = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.setClearColor(0, 0); r.clear(); r.setClearColor(c, al); } if (mesh) { this.scene.add(mesh); r.render(this.scene, this.cam); this.scene.remove(mesh); } r.setRenderTarget(t); r.autoClear = a; r.shadowMap.autoUpdate = s; r.shadowMap.needsUpdate = n; }
  /** A dent at x, z: half-width and half-length in metres, how deep from 0 to 1. */
  dent(x, z, w, l, yaw = 0, depth = 1) {
    const T = this.T, u = ((x % T) + T) % T, v = ((z % T) + T) % T, r = Math.max(w, l), us = [u], vs = [v]; if (u < r) us.push(u + T); else if (u > T - r) us.push(u - T); if (v < r) vs.push(v + T); else if (v > T - r) vs.push(v - T);
    for (const a of us) for (const b of vs) { if (this.n >= this.N) return; this.o.position.set(a, b, 0); this.o.rotation.z = -yaw; this.o.scale.set(w, l, 1); this.o.updateMatrix(); this.dots.setMatrixAt(this.n, this.o.matrix); this.dep.array[this.n++] = depth; }
  }
  /** Fresh snow fills everything in. rate is how much per second. */
  fill(dt, rate) { this.fadeT += dt * rate; if (this.fadeT > 1 / 250) { this.fade.material.uniforms.k.value = Math.min(1, this.fadeT); this.fadeT = 0; this.#draw(this.fade); } }
  update(p) {
    const T = this.T, S = 2, x = Math.round(p.x / S) * S, z = Math.round(p.z / S) * S;
    if (!this.c || Math.abs(x - this.c.x) > T / 2 || Math.abs(z - this.c.z) > T / 2) { if (this.c) this.#draw(null, true); this.c = { x, z }; }
    // Wipe the strip that has just come into range: it still holds tracks from the far side
    const strip = (at, w, along) => { const u = ((at % T) + T) % T; for (const k of [0, -T]) { this.wipe.scale.set(along ? w : T, along ? T : w, 1); this.wipe.position.set(along ? u + k + w / 2 : T / 2, along ? T / 2 : u + k + w / 2, 0); this.#draw(this.wipe); } };
    const dx = x - this.c.x, dz = z - this.c.z; if (dx) strip(dx > 0 ? this.c.x + T / 2 : x - T / 2, Math.abs(dx), true); if (dz) strip(dz > 0 ? this.c.z + T / 2 : z - T / 2, Math.abs(dz), false); this.c.x = x; this.c.z = z; track.uTrailAt.value.set(x, z, T);
    if (this.n) { this.dots.count = this.n; this.dots.instanceMatrix.needsUpdate = true; this.dep.needsUpdate = true; this.#draw(this.dots); this.n = 0; }
  }
}

/** High, thin, very blue air. In a storm it all turns the colour of the snow. */
export function makeAlpineSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uSun: shared.uSun, uFog: air.uFog, uStorm: air.uStorm, uNoise: shared.uNoise, uTime: shared.uTime, uSunDisc: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform vec3 uFog; uniform float uStorm; uniform sampler2D uNoise; uniform float uTime; uniform float uSunDisc;
      void main(){ vec3 d = normalize(vD); float h = max(d.y,0.), s = max(dot(d,uSun),0.), calm = 1.-uStorm;
        vec3 col = mix(vec3(.62,.76,.93), vec3(.13,.34,.78), 1.-exp(-h*4.2)); col = mix(col, vec3(.028,.115,.42), smoothstep(.22,1.,h)); col = mix(uFog, col, smoothstep(0.,.05,h)*.9+.1);
        col += vec3(1.,.80,.55)*pow(s,7.)*.22 + vec3(1.,.88,.65)*pow(s,90.)*.8;
        if (d.y > .01) {
          // Mares' tails up high, and a few smooth lens-shaped clouds that stand over the peaks
          vec2 p = d.xz/(d.y+.16); vec2 w = p + (texture2D(uNoise, p*.06+uTime*.0006).rg-.5)*.9; float ci = texture2D(uNoise, vec2(w.x*.05 + w.y*.03 + uTime*.0009, w.y*.30 - w.x*.12)).g*.6 + texture2D(uNoise, w*vec2(.21,.9)).r*.4; col = mix(col, vec3(1.02,1.,.98), smoothstep(.52,.85,ci)*.55*smoothstep(.02,.25,d.y));
          float a = atan(d.x,-d.z), l = texture2D(uNoise, vec2(a*.16+uTime*.0004+.37, d.y*2.3)).r*.62 + texture2D(uNoise, vec2(a*.5+.1, d.y*7.)).g*.3, lens = smoothstep(.55,.70,l)*smoothstep(.10,.20,d.y)*smoothstep(.62,.36,d.y); col = mix(col, mix(vec3(.62,.70,.84), vec3(1.12,1.06,1.), smoothstep(.50,.75,l+s*.12)), lens*.8);
          col += vec3(1.,.93,.80)*smoothstep(.99955,.99975,s)*32.*uSunDisc*calm;
        } else col = mix(uFog, vec3(.70,.78,.90), smoothstep(0.,-.4,d.y));
        float q = texture2D(uNoise, d.xz/(abs(d.y)+.3)*.35 + uTime*vec2(.05,.02)).r; col = mix(col, uFog*(.90+q*.18), smoothstep(0.,.75,uStorm*1.05 - h*.12));
        gl_FragColor = vec4(col, 1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}

/** The valley is full of cloud, with the sun on top of it. */
export function makeCloudSea() {
  const pos = [], ix = [], A = 140, B = 70; for (let j = 0; j <= B; j++) { const r = 60 + 2300 * (j / B) ** 2; for (let i = 0; i <= A; i++) { const a = (i / A) * TAU; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix);
  const mat = patch(new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 1, envMapIntensity: 1.1, emissive: 0xc9d6ea, emissiveIntensity: 0.34 }), {
    key: 'cloudsea', uniforms: { uNoise: shared.uNoise, uTime: shared.uTime, uMist: air.uMist },
    vertHead: 'uniform sampler2D uNoise; uniform float uTime; varying vec2 vC; float puff(vec2 p){ vec2 q = p*.00085 + vec2(uTime*.00035, uTime*.00012); return texture2D(uNoise, q).r*52. + texture2D(uNoise, q*3.1+.4).g*22.; }',
    vertReplace: { beginnormal_vertex: 'float pe = 9.; float p0 = puff(position.xz); vec3 objectNormal = normalize(vec3(p0-puff(position.xz+vec2(pe,0.)), pe, p0-puff(position.xz+vec2(0.,pe)))); vC = position.xz;' }, vert: { begin_vertex: 'transformed.y += p0 - 46.;' },
    fragHead: 'uniform sampler2D uNoise; uniform float uTime; uniform vec3 uMist; varying vec2 vC;',
    frag: { normal_fragment_maps: '{ vec2 q = vC*.0046 + uTime*.0006; float a = texture2D(uNoise,q).g; normal = normalize(normal + (viewMatrix*vec4(a-texture2D(uNoise,q+vec2(.012,0.)).g, 0., a-texture2D(uNoise,q+vec2(0.,.012)).g, 0.)).xyz*1.1); }', fog_fragment: 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uMist, smoothstep(300., 1500., length(vC))*.8);' },
  });
  const m = new THREE.Mesh(g, mat); m.position.y = CLOUD_Y; m.receiveShadow = false; return m;
}

/** Flakes in a box that travels with the camera. In a storm there are more of them, they are bigger, and they fly sideways. */
export function makeSnowfall(count) {
  const R = rng(5), T = 20, g = new THREE.BufferGeometry(), a = new Float32Array(count * 3), b = new Float32Array(count * 3); for (let i = 0; i < count * 3; i++) { a[i] = R() * T; b[i] = R(); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aRnd', new THREE.BufferAttribute(b, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...air, uTime: shared.uTime, uH: { value: 900 }, uSun: shared.uSun },
    vertexShader: `attribute vec3 aRnd; uniform vec3 uGust; uniform float uFall; uniform float uTime; uniform float uH; uniform float uStorm; uniform vec4 uHut; varying float vA; varying float vG;
      void main(){ const float T = ${T.toFixed(1)}; float rank = aRnd.z; vec3 p = position + uGust*(.75+aRnd.x*.5); p += vec3(sin(uTime*(.6+aRnd.y)+aRnd.x*40.), 0., cos(uTime*(.5+aRnd.x)+aRnd.y*40.))*.35;
        p = mod(p - cameraPosition, T) - T*.5 + cameraPosition; vec4 m = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*m; float d = -m.z;
        // Only the first uFall of the flakes are out. None are allowed inside the hut
        vA = smoothstep(uFall, uFall-.04, rank) * smoothstep(T*.5, T*.32, length(p-cameraPosition)) * smoothstep(.25, .9, d);
        vec2 q = p.xz - uHut.xz; float c = cos(uHut.w), s = sin(uHut.w); vec2 l = vec2(q.x*c - q.y*s, q.x*s + q.y*c); if (abs(l.x) < 3.7 && abs(l.y) < 3.6 && p.y < uHut.y + 4.4 - .5*abs(l.y)) vA = 0.;
        vG = aRnd.x; gl_PointSize = (.015 + .022*aRnd.y*aRnd.y + uStorm*.02*aRnd.y) * uH / max(.2,d); if (vA < .01) gl_PointSize = 0.; }`,
    fragmentShader: 'varying float vA; varying float vG; uniform float uStorm; void main(){ vec2 q = gl_PointCoord*2.-1.; float a = pow(max(0.,1.-dot(q,q)),1.3)*vA; if (a < .01) discard; gl_FragColor = vec4(mix(vec3(1.35,1.38,1.45), vec3(.93,.96,1.02), uStorm), a*.92); }',
  });
  const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 5; return m;
}
