import * as THREE from 'three';
import { rng, TAU } from '../../core/util.js';
import { shared, patch, GLSL_FIELD } from '../../world/materials.js';
import { CLOUD_Y } from './layout.js';

// Everything white: the snow underfoot and the tracks in it, the sky, the sea of cloud in the valley, and falling flakes.

/** Set by the weather, read by the shaders. `uHut` is the hut's position and turn, and `uRoof` has the places with a rock overhead (its height, and how wide), so that it never snows there. */
export const air = { uStorm: { value: 0 }, uFog: { value: new THREE.Color(0.62, 0.76, 0.93) }, uMist: { value: new THREE.Color(0.80, 0.88, 1.0) }, uFall: { value: 0 }, uGust: { value: new THREE.Vector3() }, uHut: { value: new THREE.Vector4() }, uRoof: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -999, 0, 0)) } };
const track = { uTrail: { value: null }, uTrailAt: { value: new THREE.Vector3(0, 0, 80) } };

/** Which way something lies, as a share of a full turn. Without a seam: patterns made with whole multiples of it close up. */
export const TURN = /* glsl */`float turnOf(vec3 d){ float a = atan(d.x, -d.z)/6.2831853, b = atan(-d.x, d.z)/6.2831853 + .5; return fwidth(a) <= fwidth(b) + 1e-5 ? a : b; }`;
const HASH = /* glsl */`float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }`;

/** `cave` is the drift with an opening in it: no bare rock, darker where the sky cannot reach, and turning to blue ice further in. `day` dims that glow in a storm. */
export function snowMaterial(near, cave = false, day = { value: 1 }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 1 });
  return patch(m, {
    key: 'snow' + near + cave, uniforms: { uDay: day, uNoise: shared.uNoise, uField: shared.uField, uFieldSize: shared.uFieldSize, uFieldRes: shared.uFieldRes, uSun: shared.uSun, uStorm: air.uStorm, uMist: air.uMist, uTime: shared.uTime, uGust: air.uGust, ...track },
    vertHead: `varying vec3 vW; varying vec3 vN; varying float vLit; ${near ? '' : 'attribute float aLit;'}${cave ? 'attribute vec2 aCave; varying vec2 vCave;' : ''}`, vert: { begin_vertex: `${cave ? 'vCave = aCave;' : ''}vW = position; vN = normal; vLit = ${near ? '1.' : 'aLit'};` },
    fragHead: `${cave ? 'varying vec2 vCave; uniform float uDay;' : ''}varying vec3 vW; varying vec3 vN; varying float vLit; uniform sampler2D uNoise; uniform sampler2D uTrail; uniform vec3 uTrailAt; uniform vec3 uSun; uniform float uStorm; uniform vec3 uMist; uniform float uTime; uniform vec3 uGust; ${GLSL_FIELD}${HASH}
      vec4 face(vec2 s, vec2 o, vec2 sd, float bed){ return texture2D(uNoise, vec2(vW.z*s.x, bed*s.y)+o)*sd.x + texture2D(uNoise, vec2(vW.x*s.x+.37, bed*s.y)+o)*sd.y; }
      float gul(float o, vec2 sd){ return dot(sd, vec2(texture2D(uNoise, vec2(vW.z*.0105+o, vW.y*.0021)).g*.6 + texture2D(uNoise, vec2(vW.z*.034+o, vW.y*.006)).r*.4, texture2D(uNoise, vec2(vW.x*.0105+o, vW.y*.0021)).g*.6 + texture2D(uNoise, vec2(vW.x*.034+o, vW.y*.006)).r*.4)); }
      float trailAt(vec2 p){ return texture2D(uTrail, p/uTrailAt.z).r; }
      /** Old snow that the wind has carved: thin layers cut back one below the other, drawn out along the wind. In centimetres or so. */
      float carved(vec2 p){ vec2 q = vec2(dot(p, vec2(.92,.392)), dot(p, vec2(-.392,.92))); vec2 w = texture2D(uNoise, q*vec2(.017,.031)).rg - .5; q += w*vec2(5.,2.6); float h = (texture2D(uNoise, q*vec2(.021,.062)).g*.72 + texture2D(uNoise, q*vec2(.05,.17)+.3).r*.28)*15., f = fract(h); return floor(h) + smoothstep(0., .34, f)*.72 + f*.28; }
      /** Shade of clouds going over. */
      float overcast(vec2 p){ return smoothstep(.50, .66, texture2D(uNoise, p*.00062 + uTime*vec2(.00095,.0004)).r*.7 + texture2D(uNoise, p*.0021 + uTime*vec2(.0012,.0005)).g*.3); }`,
    frag: {
      color_fragment: `
        ${near ? '' : 'if (max(abs(vW.x), abs(vW.z)) < uFieldSize*.5 - 4.) discard;'}
        vec3 tn = normalize(vN); float dist = distance(vW, cameraPosition);
        vec4 n1 = texture2D(uNoise, vW.xz*.031), n2 = texture2D(uNoise, vW.xz*.23);
        vec2 wd = vec2(dot(vW.xz, vec2(.8,.6)), dot(vW.xz, vec2(-.6,.8)));
        float path = 0., ice = 0., powder = 0., dent = 0.; vec2 dg = vec2(0.);
        vec3 col = mix(vec3(.79,.83,.87), vec3(.865,.885,.895), n1.g*.6+n2.r*.4); float crust = 0., cut = 0., thin = 0.;
        ${near ? `
          vec4 fd = fieldAt(vW.xz); powder = max(fd.g, 0.); thin = max(-fd.g, 0.); path = fd.b; ice = smoothstep(.35,.65,fd.a + (n2.g-.5)*.5);
          vec4 n3 = texture2D(uNoise, vW.xz*1.3), n4 = texture2D(uNoise, vW.xz*5.9); float nearK = smoothstep(22., 3., dist);
          col *= 1. + (n4.g-.5)*.07*nearK;
          // Loose snow here, crust there, and in places the wind has carved the crust into steps
          crust = smoothstep(.46,.60, n1.r*.65 + n2.g*.35)*(1.-powder); cut = ${cave ? '0.' : 'smoothstep(.41,.50, texture2D(uNoise, vW.xz*.0125+.27).g*.80 + n1.b*.08 + thin*.2)*(1.-powder)*smoothstep(75., 28., dist)'};
          col *= mix(vec3(1.), vec3(.955,.975,1.), crust*.8);
          path = smoothstep(.15,.75, path + (n3.g-.5)*.5);
          col = mix(col, col*mix(vec3(.56,.66,.82), vec3(.94,.96,1.), smoothstep(.3,.7,n3.g*.6+n4.g*.4)), path*.85);
          vec2 q = abs(vW.xz - uTrailAt.xy); float inT = smoothstep(uTrailAt.z*.5, uTrailAt.z*.5-4., max(q.x,q.y));
          if (inT > 0.) { float e = .028; dent = trailAt(vW.xz)*inT; dg = vec2(trailAt(vW.xz+vec2(e,0.))-trailAt(vW.xz-vec2(e,0.)), trailAt(vW.xz+vec2(0.,e))-trailAt(vW.xz-vec2(0.,e)))*inT; }
          col *= mix(vec3(1.), vec3(.62,.72,.88), dent*(1.-ice)*.75);
          vec2 l2 = vec2(dot(vW.xz, vec2(.92,.392)), dot(vW.xz, vec2(-.392,.92))); vec4 i1 = texture2D(uNoise, l2*vec2(.0131,.0297)+.4), i2 = texture2D(uNoise, vec2(l2.x*.047, l2.y*.121) + (i1.rg-.5)*.12); float drifted = smoothstep(.50,.60, i1.r*.62 + i2.r*.38 + (n3.g-.5)*.07 + (n2.r-.5)*.05);
          float ck = texture2D(uNoise, l2.yx*.017 + (i2.rg-.5)*.035).b, c2 = texture2D(uNoise, vW.xz*.5+.3).b, c3 = texture2D(uNoise, l2*.049 + (n1.rg-.5)*.05).b;
          vec3 deep = mix(vec3(.020,.082,.120), vec3(.105,.255,.315), smoothstep(.32,.68, i2.g*.55 + i1.g*.45)); deep *= .86 + n2.g*.28;
          deep += vec3(.55,.68,.74)*(smoothstep(.90,.985,ck)*.75 + smoothstep(.91,.98,c3)*.40) + vec3(.30,.40,.44)*pow(1.-abs(n3.r-.5)*2., 14.)*.30*nearK;
          deep += vec3(.5,.58,.62)*step(.86,n4.a)*smoothstep(.55,.7,c2)*.4*nearK + vec3(.35,.42,.45)*dent*.8;
          float bare = ice*(1.-drifted); col = mix(col, deep, bare);
          // Where the wind keeps the snow off: gravel, frozen earth, dead grass, with snow left in every dip
          float scoured = ${cave ? '0.' : 'smoothstep(.45, .57, thin*.53 + (n3.g-.5)*.8 + (n2.r-.5)*.62 + (texture2D(uNoise, wd*vec2(.035,.16)).g-.5)*.5 + (n4.g-.5)*.14)'}; { vec4 n6 = texture2D(uNoise, vW.xz*2.9+.17); vec3 straw = mix(vec3(.135,.095,.045), vec3(.36,.27,.135), n4.g*.6+n6.r*.5), grit = mix(vec3(.075,.07,.068), vec3(.27,.255,.24), smoothstep(.25,.8,n6.b)*(.55+n4.a*.6)); vec3 soil = mix(grit, straw, smoothstep(.42,.60,n2.g*.6+n6.g*.4)); soil = mix(soil, col*.93, smoothstep(.60,.70,n6.r*.5+n4.r*.5)*.85); col = mix(col, soil*(.8+.2*nearK), scoured*(1.-path)); }` : `float scoured = 0.;
          float bare = 0.; vec4 n3 = texture2D(uNoise, vW.xz*.0071); float nearK = 0.;`}
        // Rock breaks through where it is steep; snow stays on the ledges
        float big = texture2D(uNoise, ${near ? 'vW.xz*.037' : 'vec2(vW.x+vW.z, vW.y*1.7)*.0045'}).g, ledge = texture2D(uNoise, ${near ? 'vW.xz*.13 + vW.y*vec2(.11,.07)' : 'vec2(vW.x*.6-vW.z*.6, vW.y*2.6)*.011'}).g;
        ${near ? `float rock = smoothstep(.605, .565, tn.y + (big-.5)*.30 + (ledge-.5)*.34 + (n3.g-.5)*.22 + (n4.g-.5)*.12);
        vec3 rk = mix(vec3(.075,.072,.078), vec3(.30,.27,.245), ledge*.6 + n4.g*.45) * (.7+big*.6);` : `
        // Seen from afar: tilted beds of rock, snow lying in the gullies and along every bed
        float bed = vW.y + dot(vW.xz, vec2(.16,.10)) + n1.r*30.; vec2 sd = pow(abs(tn.xz), vec2(3.)); sd /= sd.x+sd.y+1e-6;
        vec4 f1 = face(vec2(.0052,.013), vec2(0.), sd, bed), f2 = face(vec2(.021,.047), vec2(0.), sd, bed), f3 = face(vec2(.085,.17), vec2(0.), sd, bed);
        float gully = gul(0., sd), craggy = f1.g*.42 + f2.g*.34 + f3.g*.24;
        float hold = tn.y*1.42 + (craggy-.5)*.95 + (gully-.5)*.62 + smoothstep(420.,620.,vW.y)*.06, rock = smoothstep(.80, .69, hold);
        vec3 rk = mix(vec3(.040,.042,.055), vec3(.215,.19,.175), smoothstep(.25,.75,craggy)) * (.65+f3.r*.7); rk = mix(rk, vec3(.27,.205,.155), smoothstep(.50,.72,f1.r)*.45);`}
        ${cave ? `rock = 0.; { float bd = texture2D(uNoise, vec2(vW.y*.35+n1.g*.6, .3)).g; vec3 iw = mix(vec3(.05,.22,.33), vec3(.30,.58,.70), bd*.7+n3.g*.3); col = mix(col, mix(iw, col*vec3(.80,.90,1.), smoothstep(.45,.8,tn.y)), vCave.x); }` : ''}
        col = mix(col, rk, rock);
        diffuseColor.rgb = col;`,
      roughnessmap_fragment: 'roughnessFactor = mix(mix(roughnessFactor, .50, crust*(1.-scoured)*(1.-rock)*(1.-dent)*.8), .10 + .25*dent, bare);',
      normal_fragment_maps: `
        { vec3 bump = vec3(0.);
          ${near ? `
          vec2 rp = vec2(wd.x*.85, wd.y*.22); float r0 = texture2D(uNoise, rp).g, r1 = texture2D(uNoise, rp+vec2(.016,0.)).g, r2 = texture2D(uNoise, rp+vec2(0.,.016)).g;
          vec2 rg = vec2(r0-r1, r0-r2)*mix(.95,.30,powder)*mix(.45,1.35,crust)*(1.-cut*.7)*(1.-path*.8)*smoothstep(60.,8.,dist);
          { vec2 wq = vW.xz*.052; float w0 = texture2D(uNoise,wq).g; bump.xz += vec2(w0-texture2D(uNoise,wq+vec2(.006,0.)).g, w0-texture2D(uNoise,wq+vec2(0.,.006)).g)*1.9*(1.-bare)*(1.-path)*smoothstep(160.,40.,dist); }
          if (cut > .01) { float e = .035 + dist*.0022, c0 = carved(vW.xz); vec2 cg = vec2(c0-carved(vW.xz+vec2(e,0.)), c0-carved(vW.xz+vec2(0.,e)))*.040/e; cg /= 1.+length(cg)*.55; bump.xz += cg*cut*(1.-bare)*(1.-scoured)*(1.-path)*(1.-dent); }
          bump.xz += vec2(n4.g-texture2D(uNoise, vW.xz*5.9+vec2(.01,0.)).g, n4.g-texture2D(uNoise, vW.xz*5.9+vec2(0.,.01)).g)*3.2*scoured;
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
        { float sun = vLit*(1. - overcast(vW.xz)*${near ? 'smoothstep(30., 130., dist)*.72' : '.72'}); reflectedLight.directDiffuse *= sun; reflectedLight.directSpecular *= sun; } ${cave ? 'reflectedLight.indirectDiffuse *= mix(vec3(.10,.16,.24), vec3(1.), vCave.y); reflectedLight.indirectSpecular *= vCave.y; reflectedLight.indirectDiffuse += diffuseColor.rgb*vec3(.055,.125,.180)*uDay*vCave.x;' : ''}
        // Light that went into the snow and came out blue
        reflectedLight.indirectDiffuse += vec3(.012,.03,.07)*(1.-rock)*(1.-bare)*(1.-scoured)*(1.-uStorm*.7)${cave ? '*vCave.y' : ''};
        ${near ? `
        // Crystals: one facet per cell flashes when it lines up. Cells grow with distance so that sparkles stay about the size of a pixel or two.
        { vec3 V = normalize(cameraPosition - vW); float lv = max(0., floor(log2(max(dist,.6)*.55))), fq = 95./exp2(lv); vec2 gp = vW.xz*fq, gc = floor(gp), gf = fract(gp)-.5; float h1 = hash21(gc), h2 = hash21(gc+17.3), h3 = hash21(gc+41.7);
          float flash = pow(.5+.5*sin(h1*61. + dot(V, vec3(37.*h2+9., 23., 31.*h3+7.))*1.7), 40.) * step(.70,h3) * smoothstep(.34,.10,length(gf-(vec2(h2,h1)-.5)*.4)) * smoothstep(70.,20.,dist);
          reflectedLight.directSpecular += reflectedLight.directDiffuse*flash*10.*(1.-rock)*(1.-bare*.8)*(1.-path*.6)*(1.-scoured); }` : ''}`,
      fog_fragment: `${near && !cave ? `
        // Snow running over the ground before the wind
        { vec2 q = vec2(dot(vW.xz, vec2(.92,.392)), dot(vW.xz, vec2(-.392,.92))); float g = dot(uGust.xz, vec2(.92,.392)), v = texture2D(uNoise, vec2(q.x*.021 - g*.034, q.y*.095 + texture2D(uNoise, q*.02 - g*.006).r*.5)).g, a = texture2D(uNoise, q*.011 - vec2(g*.012, 0.)).r; float veil = smoothstep(.50,.72,v)*smoothstep(.44,.62,a)*smoothstep(3.,14.,dist)*smoothstep(120.,50.,dist); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(.93,.93,.95), uMist, uStorm), veil*mix(.30,.62,uStorm)); }` : ''}
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uMist, smoothstep(${(CLOUD_Y + 34).toFixed(1)}, ${(CLOUD_Y + 4).toFixed(1)}, vW.y));`,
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
      ${TURN} float heap(vec2 q){ float a = texture2D(uNoise, vec2(q.x*2., q.y*.55)).r, b = texture2D(uNoise, vec2(q.x*5., q.y*1.7) + a*.05).r, c = texture2D(uNoise, vec2(q.x*13., q.y*4.9) + b*.04).g; return a*.55 + b*.31 + c*.14; }
      void main(){ vec3 d = normalize(vD); float h = max(d.y,0.), s = max(dot(d,uSun),0.), calm = 1.-uStorm;
        vec3 col = mix(vec3(.62,.76,.93), vec3(.13,.34,.78), 1.-exp(-h*4.2)); col = mix(col, vec3(.028,.115,.42), smoothstep(.22,1.,h)); col = mix(uFog, col, smoothstep(0.,.05,h)*.9+.1);
        col += vec3(1.,.80,.55)*pow(s,7.)*.22 + vec3(1.,.88,.65)*pow(s,90.)*.8;
        if (d.y > .01) {
          // Thin fibres of ice up high, combed by the wind
          vec2 p = d.xz/(d.y+.12), f = mat2(.92,-.392,.392,.92)*p; vec2 w = f + (texture2D(uNoise, f*.035 + uTime*.0004).rg-.5)*vec2(1.5,.5); float ci = texture2D(uNoise, w*vec2(.045,.21) + uTime*vec2(.0007,0.)).g*.5 + texture2D(uNoise, w*vec2(.12,.85)).r*.28 + texture2D(uNoise, f*.028+.2).r*.34; col = mix(col, vec3(1.02,1.,.98), smoothstep(.56,.86,ci)*.62*smoothstep(.02,.22,d.y));
          // Heaped cloud standing behind the peaks: bright toward the sun, blue underneath
          float a = turnOf(d), da = fract(atan(uSun.x,-uSun.z)/6.2831853 - a + .5) - .5, base = .035 + .05*texture2D(uNoise, vec2(a+.6, .2)).r; vec2 q = vec2(a + uTime*.0001, d.y*1.05); vec2 sl = normalize(vec2(da*6.28, uSun.y - d.y) + 1e-4)*vec2(.0045,.030);
          float h0 = heap(q), h1 = heap(q + sl), top = smoothstep(.36, .05, d.y - .10*texture2D(uNoise, vec2(a*2.+.13, .7)).r), den = smoothstep(.545, .63, h0*(.74 + .30*top))*top*smoothstep(base-.03, base+.05, d.y); vec3 body = mix(vec3(.55,.66,.86), vec3(1.10,1.05,.99), clamp(.45 + (h0-h1)*7. + (d.y-base)*1.5, 0., 1.)); body += vec3(.5,.36,.22)*pow(s, 8.); col = mix(col, body, den*.94);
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
    transparent: true, depthWrite: false, uniforms: { ...air, uField: shared.uField, uFieldSize: shared.uFieldSize, uFieldRes: shared.uFieldRes, uTime: shared.uTime, uH: { value: 900 }, uSun: shared.uSun },
    vertexShader: `${GLSL_FIELD} attribute vec3 aRnd; uniform vec3 uGust; uniform float uFall; uniform float uTime; uniform float uH; uniform float uStorm; uniform vec4 uHut; uniform vec4 uRoof[12]; varying float vA; varying float vG;
      void main(){ const float T = ${T.toFixed(1)}; float rank = aRnd.z; vec3 p = position + uGust*(.75+aRnd.x*.5); p += vec3(sin(uTime*(.6+aRnd.y)+aRnd.x*40.), 0., cos(uTime*(.5+aRnd.x)+aRnd.y*40.))*.35;
        p = mod(p - cameraPosition, T) - T*.5 + cameraPosition; vec4 m = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*m; float d = -m.z;
        // Only the first uFall of the flakes are out. None are allowed inside the hut
        vA = smoothstep(uFall, uFall-.04, rank) * smoothstep(T*.5, T*.32, length(p-cameraPosition)) * smoothstep(.25, .9, d);
        vec2 q = p.xz - uHut.xz; float c = cos(uHut.w), s = sin(uHut.w); vec2 l = vec2(q.x*c - q.y*s, q.x*s + q.y*c); if (abs(l.x) < 3.7 && abs(l.y) < 3.6 && p.y < uHut.y + 4.4 - .5*abs(l.y)) vA = 0.; for (int i = 0; i < 12; i++) if (p.y < uRoof[i].y && distance(p.xz, uRoof[i].xz) < uRoof[i].w) vA = 0.; if (max(abs(p.x), abs(p.z)) < 149. && p.y < fieldAt(p.xz).r - .7) vA = 0.;
        vG = aRnd.x; gl_PointSize = (.015 + .022*aRnd.y*aRnd.y + uStorm*.02*aRnd.y) * uH / max(.2,d); if (vA < .01) gl_PointSize = 0.; }`,
    fragmentShader: 'varying float vA; varying float vG; uniform float uStorm; void main(){ vec2 q = gl_PointCoord*2.-1.; float a = pow(max(0.,1.-dot(q,q)),1.3)*vA; if (a < .01) discard; gl_FragColor = vec4(mix(vec3(1.35,1.38,1.45), vec3(.93,.96,1.02), uStorm), a*.92); }',
  });
  const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 5; return m;
}
