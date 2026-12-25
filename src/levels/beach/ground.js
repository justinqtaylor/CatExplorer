import * as THREE from 'three';
import { shared, patch, GLSL_FIELD, GLSL_BUMP } from '../../world/materials.js';
import { SEA } from './layout.js';
import { sea, GLSL_SURF } from './sea.js';

// What the cat walks on: sand that is dry and pale, or wet and shining, sandstone in layers, and the prints that everybody leaves until the next wave.

const track = { uPrints: { value: null }, uPrintsAt: { value: new THREE.Vector3(0, 0, 64) } };

/** Sandstone, laid down in beds: which colour at which height, with long stains running down. p in the world, n its slope. */
const GLSL_STONE = /* glsl */`
vec4 tri(vec3 p, vec3 w){ return texture2D(uNoise, p.zy)*w.x + texture2D(uNoise, p.xz)*w.y + texture2D(uNoise, p.xy)*w.z; }
vec3 stoneAt(vec3 p, vec3 n, float dist, out float relief){
  vec3 w = pow(abs(n), vec3(4.)); w /= w.x+w.y+w.z; vec4 a = tri(p*.045, w), b = tri(p*.21, w), c = tri(p*.95, w), d = tri(p*3.7, w); float close = smoothstep(30., 4., dist);
  float along = p.x + p.z, y = p.y + (a.r-.5)*1.1 + dot(p.xz, vec2(.040,-.022)), bed = texture2D(uNoise, vec2(y*.043, .37 + along*.0006)).g, thin = texture2D(uNoise, vec2(y*.23 + (b.r-.5)*.012, .71 + along*.004)).g, seam = smoothstep(.36, .24, texture2D(uNoise, vec2(y*.13 + (b.g-.5)*.012, .13 + along*.002)).r)*smoothstep(.40,.55,b.r);
  vec3 col = mix(vec3(.52,.335,.175), vec3(.70,.525,.335), smoothstep(.32,.68,bed)); col = mix(col, vec3(.45,.235,.115), smoothstep(.60,.74,thin)*.55); col = mix(col, vec3(.74,.62,.46), smoothstep(.60,.72,bed)*smoothstep(.45,.6,b.g)*.6);
  float side = 1.-smoothstep(.55,.85,n.y), run = mix(texture2D(uNoise, vec2(p.x*.05, p.y*.016)).g*.65 + texture2D(uNoise, vec2(p.x*.19, p.y*.05)).r*.35, texture2D(uNoise, vec2(p.z*.05+.3, p.y*.016)).g*.65 + texture2D(uNoise, vec2(p.z*.19+.3, p.y*.05)).r*.35, smoothstep(.3,.7,w.x)); col *= mix(1., .72 + .46*smoothstep(.34,.64,run), side);
  col *= (.70 + b.g*.36 + c.g*.24)*(1.-seam*.42*side); col *= 1. + (d.g-.5)*.45*close;
  // Honeycomb hollows that the salt has eaten, here and there
  float pit = smoothstep(.34,.14, tri(p*.33, w).b)*smoothstep(.56,.66,a.g*.7+b.r*.3)*smoothstep(45.,18.,dist); col *= 1.-pit*.45*side;
  relief = (b.g*.14 + c.g*.040 + d.g*.006*close - pit*.08 - seam*.09 + thin*.06)*(.55+.45*side); return col;
}
/** Where the sea keeps coming back, rock is dark and grows a fur of weed and mussels. */
vec3 tideline(vec3 col, vec3 p, float nz, inout float rough){ float y = p.y - ${SEA.toFixed(1)}, k = smoothstep(1.25, .35, y + (nz-.5)*.7); vec3 weed = mix(vec3(.045,.050,.022), vec3(.10,.105,.035), nz); weed = mix(weed, vec3(.022,.024,.032), smoothstep(.52,.62,nz)); rough = mix(rough, .42, k*.8); return mix(col, mix(col*.42, weed, smoothstep(.9,-.1,y)*.78), k); }`;

/** `roof` is for the top of the rock over the cave, where the data of the ground below does not count. */
export function sandMaterial(near, roof = false, fine = false) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 1 }), {
    key: 'beach' + near + roof + fine, uniforms: { uNoise: shared.uNoise, uTime: shared.uTime, uField: shared.uField, uFieldSize: shared.uFieldSize, uFieldRes: shared.uFieldRes, ...sea, ...track },
    vertHead: `varying vec3 vW; varying vec3 vN;${fine ? 'attribute vec3 aRock; varying vec3 vR;' : ''}`, vert: { begin_vertex: `vW = position; vN = normal;${fine ? 'vR = aRock;' : ''}` },
    fragHead: `varying vec3 vW; varying vec3 vN;${fine ? 'varying vec3 vR;' : ''} uniform sampler2D uNoise; uniform float uTime; uniform sampler2D uPrints; uniform vec3 uPrintsAt; ${GLSL_FIELD}${GLSL_BUMP}${GLSL_SURF}${GLSL_STONE}
      float printAt(vec2 p){ return texture2D(uPrints, p/uPrintsAt.z).r; }`,
    frag: {
      color_fragment: `
        ${near ? '' : 'if (max(abs(vW.x), abs(vW.z)) < uFieldSize*.5 - 4.) discard;'}
        vec3 tn = normalize(vN); float dist = distance(vW, cameraPosition), y = vW.y - ${SEA.toFixed(1)}, relief = 0., rk = 0., gloss = 0., rockRough = .95, dent = 0.; vec2 p = vW.xz, slope = vec2(0.);
        vec4 n1 = texture2D(uNoise, p*.031), n2 = texture2D(uNoise, p*.23), n3 = texture2D(uNoise, p*1.3), n4 = texture2D(uNoise, p*6.1), n5 = texture2D(uNoise, p*19.); float nearK = smoothstep(24., 3., dist), grainK = smoothstep(7., 1., dist);
        ${near ? `
          vec4 fd = ${roof ? 'vec4(0.,0.,1.,0.)' : 'fieldAt(p)'}; float green = fd.g, stone = fd.b, under = fd.a; ${fine ? 'stone = mix(stone, vR.x, vR.z); under = mix(under, vR.y, vR.z);' : ''} rk = smoothstep(.35, .65, stone + (n2.g-.5)*.5 + (n3.g-.5)*.25);
          // Dry sand: pale, trampled by nobody in particular, with grains of every colour from close by
          vec3 dry = mix(vec3(.565,.420,.262), vec3(.690,.545,.365), n1.g*.55 + n2.r*.45); dry *= 1. + (n3.g-.5)*.22 + (n4.g-.5)*.30*nearK; dry = mix(dry, mix(vec3(.30,.20,.12), vec3(.95,.86,.72), step(.5,n5.b)), smoothstep(.30,.0,abs(n5.a-.5)-.18)*step(.60,n5.g)*.42*grainK);
          // Its surface: soft dimples, and fine ripples on the dunes where the wind has been at work
          float up = smoothstep(.75,1.3,y); vec2 e1 = vec2(.045,0.), e2 = vec2(.014,0.); vec4 d0 = texture2D(uNoise, p*.19), f0 = texture2D(uNoise, p*.83+.4); slope = (vec2(texture2D(uNoise,(p+e1.xy)*.19).g, texture2D(uNoise,(p+e1.yx)*.19).g) - d0.g)*(.040/e1.x)*up*smoothstep(60.,25.,dist);
          slope += (vec2(texture2D(uNoise,(p+e2.xy)*.83+.4).g, texture2D(uNoise,(p+e2.yx)*.83+.4).g) - f0.g)*(.0055/e2.x)*(.35+.65*up)*nearK; float dune = smoothstep(2.0,2.8,y)*smoothstep(.50,.62,n1.g*.6+d0.r*.4)*smoothstep(16.,4.,dist), wp = p.x*41. + p.y*19. + n2.r*7.; slope += vec2(41.,19.)*cos(wp)*.0030*dune; dry *= 1. - (sin(wp)*.5+.5)*.10*dune;
          // Wet sand, by how high the water has been lately. Behind a wave it shines like glass for a moment
          vec2 roll, run; float eta = surf(p, y, uTime, roll, run), soak = uTide.z - y + (n2.g-.5)*.10 + (n3.g-.5)*.03, wet = smoothstep(-.07, .07, soak), film = smoothstep(-.02,.03, uTide.x + .26*sizeOf(floor(uTime/7.5 + uTide.y/15. + .35*sin(p.x*.045)), p.x)*step(.05,run.y) - y)*(1.-run.y*.55);
          float puddle = smoothstep(.02,-.05, y + .30 + (n1.g-.5)*.5 + (n2.g-.5)*.5)*wet; dry = mix(dry, dry*vec3(.94,1.,1.02), wet); vec3 col = mix(dry, dry*vec3(.47,.415,.365), wet); gloss = wet*(.50 + .32*puddle) + film*.4;
          // Ripples that the tide has combed into the flat floor
          float flatK = smoothstep(.15,-.35,y)*smoothstep(.60,.42,n1.r*.7+n2.b*.2), rw = p.y*15. + p.x*3. + n1.r*30. + n2.r*3.4 + sin(p.x*1.3 + n1.g*8.)*1.3, rip = sin(rw)*.5+.5; slope = mix(slope, slope*.4 + vec2(3.,15.)*cos(rw)*.0085*smoothstep(48.,10.,dist), flatK); col *= mix(1., .82 + rip*.26, flatK*smoothstep(40.,8.,dist)); gloss += flatK*(1.-rip)*.20*wet;
          // The line that the last high tide drew: weed, froth and splinters
          float wr = y - 1.02 - (n1.g-.5)*.22 - (n2.g-.5)*.12, wrack = smoothstep(.055,.0,abs(wr))*smoothstep(.50,.62, n3.r*.5+n4.g*.35+n2.r*.25)*(1.-rk); col = mix(col, mix(vec3(.050,.034,.016), vec3(.16,.105,.045), n4.r), wrack*.85); 
          float fine = smoothstep(.10,.55,wr)*smoothstep(1.6,.7,wr)*smoothstep(.70,.80,n4.b*.4+n3.b*.6)*nearK; col = mix(col, vec3(.88,.82,.74), fine*.5*(1.-rk));
          col = mix(col, mix(vec3(.30,.27,.115), vec3(.17,.20,.065), n2.g)*(.65+n4.g*.6), green*.55*smoothstep(.35,.6,n3.g*.6+n4.r*.45));
          // Prints
          vec2 q = abs(p - uPrintsAt.xy); float inT = smoothstep(uPrintsAt.z*.5, uPrintsAt.z*.5-4., max(q.x,q.y))*(1.-rk); if (inT > 0.) { dent = printAt(p)*inT; float e = .022; slope += vec2(printAt(p-vec2(e,0.))-printAt(p+vec2(e,0.)), printAt(p-vec2(0.,e))-printAt(p+vec2(0.,e)))*.30*inT; col *= 1.-dent*mix(.20,.34,wet); gloss *= 1.-dent*.5; }
          ` : `
          float green = 0., stone = smoothstep(.90,.78,tn.y + (n1.g-.5)*.2), under = 0.; rk = stone; vec3 col = vec3(.60,.46,.29);
          // Hills of dry gold grass, dark oaks in the folds
          vec4 h1 = texture2D(uNoise, p*.0031), h2 = texture2D(uNoise, p*.013); vec3 hill = mix(vec3(.36,.27,.105), vec3(.235,.225,.085), smoothstep(.40,.62,h1.g*.6+h2.g*.4)); hill = mix(hill, vec3(.045,.070,.030), smoothstep(.55,.63, h1.r*.55+h2.r*.45)*.85); col = mix(col, hill, smoothstep(3., 9., y));`}
        // On top of the cliffs: dry grass, and mats of ice plant hanging over the edge, some of it in flower
        float top = smoothstep(.72,.86,tn.y + (n2.g-.5)*.25)*smoothstep(4.6,6.6,y); vec3 mat1 = mix(vec3(.38,.29,.12), vec3(.21,.215,.075), n2.g); ${near ? 'float ice = smoothstep(.45,.56,n1.r*.5+n2.r*.5); mat1 = mix(mat1, mix(vec3(.105,.155,.055), vec3(.30,.10,.07), n3.g*.7), ice*.85); mat1 = mix(mat1, vec3(.78,.075,.36), ice*smoothstep(.60,.68,n3.b*.35+n3.r*.7)*.9);' : ''} 
        if (rk > .01) { float rr; vec3 st = stoneAt(vW, tn, dist, rr); st = tideline(st, vW, n2.g*.5+n3.g*.5, rockRough); ${near ? 'st = mix(st, st*vec3(.42,.38,.40), under);' : ''} col = mix(col, st, rk); relief = rr*rk; slope *= 1.-rk; }
        col = mix(col, mat1*(.75+n3.g*.5), top); relief = mix(relief, n2.g*.05, top); slope *= 1.-gloss*.45; gloss *= 1.-rk;
        diffuseColor.rgb = col;`,
      roughnessmap_fragment: 'roughnessFactor = mix(mix(.97, .085, clamp(gloss,0.,1.)), rockRough, rk);',
      normal_fragment_maps: `if (rk > .01 || relief > 0.) normal = bumpN(-vViewPosition, normal, relief${near ? '' : '*0.'}); normal = normalize(normal + (viewMatrix*vec4(slope.x, 0., slope.y, 0.)).xyz*-1.);`,
      // Under the rock the sky does not reach in
      ...(near ? { lights_fragment_end: 'reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(.46,.46,.48), under); reflectedLight.indirectSpecular *= 1.-under*.75;' } : {}),
    },
  });
}

/** The same sandstone for everything that is not ground. `inside` is for the roof of the cave. */
export function stoneMaterial({ inside = false, ...o } = {}) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.95, ...o }), {
    key: 'sandstone' + inside, uniforms: { uNoise: shared.uNoise }, vertHead: 'varying vec3 vW; varying vec3 vN;',
    vert: { begin_vertex: `mat4 sm = modelMatrix;
      #ifdef USE_INSTANCING
        sm = modelMatrix*instanceMatrix;
      #endif
      vW = (sm*vec4(position,1.)).xyz; vN = normalize(mat3(sm)*normal);` },
    fragHead: `varying vec3 vW; varying vec3 vN; uniform sampler2D uNoise; ${GLSL_BUMP}${GLSL_STONE}`,
    frag: { color_fragment: `float relief, rockRough = .95; vec3 tn = normalize(vN); float dist = distance(vW, cameraPosition); vec3 col = stoneAt(vW, tn, dist, relief); vec4 n2 = texture2D(uNoise, vW.xz*.23 + vW.y*.17), n3 = texture2D(uNoise, vW.xz*1.3 + vW.y*.9);
        col = tideline(col, vW, n2.g*.5+n3.g*.5, rockRough); ${inside ? 'col *= vec3(.42,.38,.40);' : ''} diffuseColor.rgb *= col;`,
      roughnessmap_fragment: 'roughnessFactor = rockRough;', normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, relief);', ...(inside ? { lights_fragment_end: 'reflectedLight.indirectDiffuse *= vec3(.46,.46,.48); reflectedLight.indirectSpecular *= .25;' } : {}) },
  });
}

/** Prints in the sand round the cat. They stay until a wave has been over them. A picture of the ground that wraps round and travels along. */
export class Prints {
  constructor(renderer, px) {
    this.r = renderer; this.T = 64; this.N = 128; this.n = 0; this.c = null; const o = { format: THREE.RedFormat, type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(px, px, o); this.cam = new THREE.OrthographicCamera(0, this.T, this.T, 0, -1, 1); this.scene = new THREE.Scene(); this.o = new THREE.Object3D(); this.washT = 0; const flat = { depthTest: false, depthWrite: false };
    const g = new THREE.PlaneGeometry(2, 2); this.dep = new THREE.InstancedBufferAttribute(new Float32Array(this.N), 1); g.setAttribute('aDep', this.dep);
    this.dots = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ ...flat, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'attribute float aDep; varying vec2 vU; varying float vD; void main(){ vU = position.xy; vD = aDep; gl_Position = projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; varying float vD; void main(){ float d = length(vU); if (d > 1.) discard; gl_FragColor = vec4(vD*smoothstep(1.,.5,d)); }' }), this.N);
    this.wipe = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0, ...flat }));
    // Where there is water now, whatever was in the sand goes
    this.wash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ ...flat, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.ReverseSubtractEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...sea, ...track, uTime: shared.uTime }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vU; uniform float uTime; uniform vec3 uPrintsAt; ${GLSL_SURF} void main(){ float T = uPrintsAt.z; vec2 at = vU*T, p = uPrintsAt.xy + mod(at - uPrintsAt.xy + T*.5, T) - T*.5, a, b; float h = bedAt(p); gl_FragColor = vec4(smoothstep(.0,.05, surf(p, h, uTime, a, b) - h)*.30); }` })); this.wash.scale.set(this.T, this.T, 1); this.wash.position.set(this.T / 2, this.T / 2, 0);
    for (const m of [this.dots, this.wipe, this.wash]) m.frustumCulled = false; track.uPrints.value = this.rt.texture; track.uPrintsAt.value.z = this.T; this.#draw(null, true);
  }
  #draw(mesh, clear) { const r = this.r, a = r.autoClear, s = r.shadowMap.autoUpdate, t = r.getRenderTarget(), n = r.shadowMap.needsUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(this.rt); if (clear) { const c = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.setClearColor(0, 0); r.clear(); r.setClearColor(c, al); } if (mesh) { this.scene.add(mesh); r.render(this.scene, this.cam); this.scene.remove(mesh); } r.setRenderTarget(t); r.autoClear = a; r.shadowMap.autoUpdate = s; r.shadowMap.needsUpdate = n; }
  /** A dent at x, z: half-width and half-length in metres, how deep from 0 to 1. */
  dent(x, z, w, l, yaw = 0, depth = 1) {
    const T = this.T, u = ((x % T) + T) % T, v = ((z % T) + T) % T, r = Math.max(w, l), us = [u], vs = [v]; if (u < r) us.push(u + T); else if (u > T - r) us.push(u - T); if (v < r) vs.push(v + T); else if (v > T - r) vs.push(v - T);
    for (const a of us) for (const b of vs) { if (this.n >= this.N) return; this.o.position.set(a, b, 0); this.o.rotation.z = -yaw; this.o.scale.set(w, l, 1); this.o.updateMatrix(); this.dots.setMatrixAt(this.n, this.o.matrix); this.dep.array[this.n++] = depth; }
  }
  update(dt, p) {
    const T = this.T, S = 2, x = Math.round(p.x / S) * S, z = Math.round(p.z / S) * S; if (!this.c || Math.abs(x - this.c.x) > T / 2 || Math.abs(z - this.c.z) > T / 2) { if (this.c) this.#draw(null, true); this.c = { x, z }; }
    const strip = (at, w, along) => { const u = ((at % T) + T) % T; for (const k of [0, -T]) { this.wipe.scale.set(along ? w : T, along ? T : w, 1); this.wipe.position.set(along ? u + k + w / 2 : T / 2, along ? T / 2 : u + k + w / 2, 0); this.#draw(this.wipe); } };
    const dx = x - this.c.x, dz = z - this.c.z; if (dx) strip(dx > 0 ? this.c.x + T / 2 : x - T / 2, Math.abs(dx), true); if (dz) strip(dz > 0 ? this.c.z + T / 2 : z - T / 2, Math.abs(dz), false); this.c.x = x; this.c.z = z; track.uPrintsAt.value.set(x, z, T);
    if (this.n) { this.dots.count = this.n; this.dots.instanceMatrix.needsUpdate = true; this.dep.needsUpdate = true; this.#draw(this.dots); this.n = 0; }
    if ((this.washT += dt) > 0.12) { this.washT = 0; this.#draw(this.wash); }
  }
}
