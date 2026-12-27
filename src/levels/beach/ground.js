import * as THREE from 'three';
import { shared, patch, GLSL_BUMP } from '../../world/materials.js';
import { POND, SEA } from './layout.js';
import { sea, GLSL_SURF } from './sea.js';
import { photo } from '../../photo/state.js';

// What the cat walks on: white sand, dry or wet and shining, the grey rock they call ironshore, the floor of the salt ponds, and the prints that everybody leaves until the next wave.

const track = { uPrints: { value: null }, uPrintsAt: { value: new THREE.Vector3(0, 0, 64) } };

/** Ironshore: old grey coral rock, eaten into pits and blades by the salt. p in the world, n its slope. */
const GLSL_STONE = /* glsl */`
vec4 tri(vec3 p, vec3 w){ return texture2D(uNoise, p.zy)*w.x + texture2D(uNoise, p.xz)*w.y + texture2D(uNoise, p.xy)*w.z; }
vec3 stoneAt(vec3 p, vec3 n, float dist, out float relief){
  vec3 w = pow(abs(n), vec3(4.)); w /= w.x+w.y+w.z; vec4 a = tri(p*.045, w), b = tri(p*.13, w), c = tri(p*.42, w), d = tri(p*1.9, w), e = tri(p*.16 + .3, w); float close = smoothstep(22., 3., dist), mid = smoothstep(60., 14., dist);
  vec3 col = mix(vec3(.31,.285,.235), vec3(.590,.555,.480), smoothstep(.30,.68, b.g*.55 + c.g*.45)); col = mix(col, vec3(.52,.42,.28), smoothstep(.50,.68,b.r)*(1.-smoothstep(.3,.8,n.y))*.55);
  // A dark skin where it has stood in the sun for long
  col = mix(col, vec3(.175,.170,.160), smoothstep(.50,.64, a.r*.45 + b.b*.35 + c.r*.2)*smoothstep(.25,.75,n.y)*.72);
  float pit = smoothstep(.34,.14, e.b + (b.r-.42)*1.1)*(.45+.55*mid), tiny = smoothstep(.34,.18, d.b + (c.r-.42)*.9)*close, bed = p.y*1.15 + a.g*2.2 + b.g*.7, band = tri(vec3(p.x*.06, bed*.21, p.z*.06), w).g, crack = smoothstep(.055,.0, abs(fract(bed) - .5 + (c.g-.5)*.5))*(1.-smoothstep(.55,.85,abs(n.y)))*(.5+.5*mid);
  #ifdef PHOTO_ROCK
  pit *= .22; tiny = 0.;
  #else
  pit *= .6;
  #endif
  col *= (1.-pit*.42)*(1.-tiny*.30)*(.86 + c.b*.28)*(1.-crack*.5)*(.78 + band*.44);
  relief = (b.g*.20 + c.g*.085*(.4+.6*mid) + d.g*.018*close - pit*.10*mid - tiny*.016 - crack*.10); return col;
}
/** Where the sea keeps coming back, rock is brown, and slippery with weed further down. */
vec3 tideline(vec3 col, vec3 p, float nz, inout float rough){ float y = p.y - ${SEA.toFixed(1)}, k = smoothstep(1.15, .35, y + (nz-.5)*.7); vec3 weed = mix(vec3(.135,.105,.045), vec3(.235,.200,.095), nz); rough = mix(rough, .5, k*.7); return mix(col, mix(col*vec3(.66,.58,.44), weed, smoothstep(.5,-.4,y)*.6), k); }`;

/** Metres to the side of the middle of a road, for the tracks of the wheels. */
const GLSL_ROAD = 'float roadOff(vec2 p){ return loaded(p) ? linesAt(p).r : 9.; }';

const PAINTED = /* glsl */`
          // Beach sand: nearly white, ground from shell and coral, with a few darker grains from close by
          vec3 dry = mix(vec3(.645,.580,.470), vec3(.745,.690,.585), n1.g*.55 + n2.r*.45); dry *= 1. + (n3.g-.5)*.12 + (n4.g-.5)*.20*nearK; dry = mix(dry, mix(vec3(.52,.40,.29), vec3(1.,.97,.90), step(.45,n5.b)), smoothstep(.30,.0,abs(n5.a-.5)-.18)*step(.62,n5.g)*.34*grainK);
          // Its surface: soft dimples, and fine ripples where the wind has been at work
          float up = smoothstep(.75,1.3,y); vec2 e1 = vec2(.045,0.), e2 = vec2(.014,0.); vec4 d0 = texture2D(uNoise, p*.19), f0 = texture2D(uNoise, p*.83+.4); slope = (vec2(texture2D(uNoise,(p+e1.xy)*.19).g, texture2D(uNoise,(p+e1.yx)*.19).g) - d0.g)*(.034/e1.x)*up*smoothstep(60.,25.,dist)*(1.-bare*.8);
          slope += (vec2(texture2D(uNoise,(p+e2.xy)*.83+.4).g, texture2D(uNoise,(p+e2.yx)*.83+.4).g) - f0.g)*(.0055/e2.x)*(.35+.65*up)*nearK; float dune = smoothstep(2.0,2.6,y)*smoothstep(26.,16.,inland)*smoothstep(.50,.62,n1.g*.6+d0.r*.4)*smoothstep(16.,4.,dist)*(1.-bare), wp = p.x*19. + p.y*41. + n2.r*7.; slope += vec2(19.,41.)*cos(wp)*.0026*dune; dry *= 1. - (sin(wp)*.5+.5)*.07*dune;
          // Behind the beach: trodden limestone dust, tan and grey, with small rubble in it
          float waste = max(smoothstep(9., 17., inland + (n1.r-.5)*9.), smoothstep(3.4,4.4,y)*.55)*(1.-bare)*(1.-sal); vec3 dirt = mix(vec3(.50,.415,.305), vec3(.70,.625,.505), smoothstep(.35,.65,n1.b*.4+n2.g*.6)); dirt *= .86 + n3.g*.28; float peb = smoothstep(.60,.74, n3.b*.6 + n4.b*.4)*smoothstep(26.,5.,dist); dirt = mix(dirt, vec3(.80,.77,.70)*(.75+n4.g*.5), peb*.5); relief += peb*.0014; dry = mix(dry, dirt, waste*.92);
          // Roads and lanes: white sand pressed hard, two paler tracks where the wheels go
          float rd = roadOff(p), wheel = smoothstep(.40,.10, abs(abs(rd + (n1.r-.5)*.8) - .72)); vec3 lane = mix(vec3(.62,.565,.475), vec3(.73,.685,.60), n2.g*.5 + n1.g*.3 + wheel*.3)*(.90 + n3.g*.18); lane = mix(lane, vec3(.86,.83,.77), smoothstep(.66,.74,n4.b)*.5*nearK); dry = mix(dry, lane, smoothstep(.15,.6,bare + (n2.g-.5)*.4 + (n3.g-.5)*.2)); 
`;

/** `roof` is for the top of the rock over the cave, where the data of the ground below does not count. */
export function sandMaterial(near, roof = false, fine = false) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 1 }), {
    key: 'beach' + near + roof + fine, uniforms: { ...photo.ground, uNoise: shared.uNoise, uTime: shared.uTime, ...sea, ...track },
    vertHead: `varying vec3 vW; varying vec3 vN;${fine ? 'attribute vec3 aRock; varying vec3 vR;' : ''}`, vert: { begin_vertex: `vW = (modelMatrix*vec4(position, 1.)).xyz; vN = normal;${fine ? 'vR = aRock;' : ''}` },
    fragHead: `varying vec3 vW; varying vec3 vN;${fine ? 'varying vec3 vR;' : ''} uniform sampler2D uNoise; uniform float uTime; uniform sampler2D uPrints; uniform vec3 uPrintsAt; ${photo.on ? '\n#define PHOTO_ROCK\n' + photo.glsl.scan : ''}${GLSL_BUMP}${GLSL_SURF}${GLSL_STONE}${GLSL_ROAD}
      float printAt(vec2 p){ return texture2D(uPrints, p/uPrintsAt.z).r; }`,
    frag: {
      color_fragment: `
        ${near ? '' : 'if (loaded(vW.xz)) discard; // the fine ground is there'}
        vec3 tn = normalize(vN); float dist = distance(vW, cameraPosition), y = vW.y - ${SEA.toFixed(1)}, relief = 0., rk = 0., gloss = 0., rockRough = .95, dent = 0.; vec2 p = vW.xz, slope = vec2(0.);
        vec4 n1 = texture2D(uNoise, p*.031), n2 = texture2D(uNoise, p*.23), n3 = texture2D(uNoise, p*1.3), n4 = texture2D(uNoise, p*6.1), n5 = texture2D(uNoise, p*19.), m2 = texture2D(uNoise, mat2(.80,.60,-.60,.80)*p*.0737); /* the same noise turned and larger: where two of them meet, nothing repeats */ vec4 t2 = texture2D(uNoise, mat2(.80,.60,-.60,.80)*p*.47 + .19), t3 = texture2D(uNoise, mat2(.28,.96,-.96,.28)*p*1.17 + .43); float nearK = smoothstep(24., 3., dist), grainK = smoothstep(7., 1., dist), inland = -outSea(p);
          vec4 fd = ${roof ? 'vec4(0.,.35,1.,0.)' : near ? 'fineAt(p)' : 'vec4(coarseAt(p).rgb, 0.)'}; float green = max(fd.g, 0.), bare = max(-fd.g, 0.), stone = fd.b, under = fd.a, sal = smoothstep(-.6,.5, salina(p) + (n2.g-.5)*1.2)*(1.-bare); ${fine ? 'stone = mix(stone, vR.x, vR.z); under = mix(under, vR.y, vR.z);' : ''} rk = smoothstep(.35, .65, stone + (n2.g-.5)*.5 + (n3.g-.5)*.25);
${photo.on ? photo.glsl.sand : PAINTED}
          // Wet sand, by how high the water has been lately. Behind a wave it shines like glass for a moment
          vec2 roll, run; float eta = surf(p, y, uTime, roll, run), soak = uTide.z - y + (n2.g-.5)*.10 + (n3.g-.5)*.03, shore = step(inland, 22.), wet = smoothstep(-.07, .07, soak)*shore, film = smoothstep(-.02,.03, uTide.x + .26*sizeOf(floor(uTime/7.5 + uTide.y/15. + .35*sin(p.x*.045)), p.x)*step(.05,run.y) - y)*(1.-run.y*.55)*shore;
          float puddle = smoothstep(.02,-.05, y + .30 + (n1.g-.5)*.5 + (n2.g-.5)*.5)*wet; vec3 col = mix(dry, dry*vec3(.66,.60,.52), wet); gloss = wet*(.42 + .34*puddle) + film*.4;
          // Under water it is bright again, and the light plays on it in nets
          float sunk = smoothstep(.02,.30, uTide.x - y)*shore, net = 1.-abs(texture2D(uNoise, p*.31 + uTime*.021).g + texture2D(uNoise, p*.37 - uTime*.026).r - 1.)*2.; col = mix(col, dry*(.92 + .55*smoothstep(.72,1.,net)*smoothstep(40.,8.,dist)), sunk); gloss *= 1.-sunk;
          // Ripples that the tide has combed into the flat floor
          float flatK = smoothstep(.15,-.35,y)*smoothstep(.60,.42,n1.r*.7+n2.b*.2)*shore, rw = p.y*15. + p.x*3. + n1.r*30. + n2.r*3.4 + sin(p.x*1.3 + n1.g*8.)*1.3, rip = sin(rw)*.5+.5; slope = mix(slope, slope*.4 + vec2(3.,15.)*cos(rw)*.0085*smoothstep(48.,10.,dist), flatK); col *= mix(1., .86 + rip*.20, flatK*smoothstep(40.,8.,dist)); gloss += flatK*(1.-rip)*.20*wet;
          // The line that the last high tide drew: brown sargassum weed, froth and splinters
          float wr = y - 1.02 - (n1.g-.5)*.22 - (n2.g-.5)*.12, wrack = smoothstep(.055,.0,abs(wr))*smoothstep(.54,.66, n3.r*.5+n4.g*.35+n2.r*.25)*(1.-rk)*shore; col = mix(col, mix(vec3(.16,.080,.028), vec3(.30,.175,.065), n4.r), wrack*.8);
          // The floor of the salt ponds: brown mud, grey where it has dried, and white crust along the edge of the water
          if (sal > .001) { float w = y - ${POND.toFixed(3)} + (n2.g-.5)*.10 + (n3.g-.5)*.035; vec3 mud = mix(vec3(.225,.150,.110), vec3(.345,.245,.185), n2.r*.6+n1.g*.4); mud = mix(mud, mix(vec3(.46,.385,.31), vec3(.60,.54,.46), n2.g), smoothstep(.03,.16,w)); mud *= .85 + n3.g*.3; float crust = smoothstep(-.050,-.012,w)*smoothstep(.10,.035,w), old = smoothstep(.60,.72,n2.b*.6+n3.g*.4)*.55*smoothstep(-.02,.05,w);
            mud = mix(mud, vec3(.93,.92,.91)*(.86+n4.g*.28), clamp(crust*(.72+n3.b*.6) + old, 0., 1.)); float crack = smoothstep(.10,.0, abs(texture2D(uNoise, p*.9).b - .5))*smoothstep(.06,.14,w)*smoothstep(22.,6.,dist); mud *= 1.-crack*.22; col = mix(col, mud, sal); slope *= 1.-sal*.6; relief += (crust*.012 + n4.g*.004*nearK)*sal; gloss = mix(gloss, smoothstep(.02,-.04,w)*.45, sal); }
          // Low creeping green under the bushes, more yellow than green
          col = mix(col, mix(vec3(.330,.290,.095), vec3(.205,.225,.070), n2.g)*(.70+n4.g*.6), green*.72*mix(smoothstep(.36,.60,t2.g*.34+t3.g*.30+n4.r*.16+n2.b*.24), .30+.55*smoothstep(.38,.60,n1.b*.35+n2.r*.25+m2.g*.40), smoothstep(6.,26.,dist)));
          // So far off that the bushes themselves are not drawn any more
          col = mix(col, vec3(.150,.165,.060)*(.8+n1.g*.5), green*.62*smoothstep(260.,480.,dist));
          // Prints
          ${near ? `vec2 q = abs(p - uPrintsAt.xy); float inT = smoothstep(uPrintsAt.z*.5, uPrintsAt.z*.5-4., max(q.x,q.y))*(1.-rk)*(1.-bare*.6); if (inT > 0.) { dent = printAt(p)*inT; float e = .022; slope += vec2(printAt(p-vec2(e,0.))-printAt(p+vec2(e,0.)), printAt(p-vec2(0.,e))-printAt(p+vec2(0.,e)))*.30*inT; col *= 1.-dent*mix(.16,.30,wet); gloss *= 1.-dent*.5; }` : ''}
        if (rk > .01) { float rr; vec3 st = stoneAt(vW, tn, dist, rr); ${photo.on ? 'float rockH = .5;' + photo.glsl.rock + ' rr *= smoothstep(.15, .85, rk); rk = smoothstep(.36, .64, rk + (rockH-.5)*4.4*rk*(1.-rk)); /* its highest parts come out of the sand first */' : ''} st = tideline(st, vW, n2.g*.5+n3.g*.5, rockRough); st = mix(st, st*vec3(.50,.46,.46), under); float top = smoothstep(.62,.85,tn.y + (n2.g-.5)*.3)*smoothstep(3.2,4.4,y); st = mix(st, mix(dry, mix(vec3(.300,.270,.085), vec3(.170,.195,.055), n2.g)*(.75+n3.g*.45), smoothstep(.455,.585,n2.r*.16+t3.g*.16+t2.r*.20+m2.r*.28+n1.a*.20)*.62), top*.96); col = mix(col, st, rk); relief = mix(relief, rr, rk*(1.-top)); ${photo.on ? 'rockS *= rk*(1.-top);' : ''} slope *= 1.-rk*(1.-top); rk *= 1.-top*.9; } // on top lies the same ground as elsewhere, and fills the pits
        slope *= 1.-gloss*.45; gloss *= 1.-rk;
        diffuseColor.rgb = col;`,
      roughnessmap_fragment: 'roughnessFactor = mix(mix(.97, .085, clamp(gloss,0.,1.)), rockRough, rk);',
      normal_fragment_maps: `if (rk > .01 || relief > 0.) normal = bumpN(-vViewPosition, normal, relief${near ? '' : '*0.'}); normal = normalize(normal + (viewMatrix*vec4(slope.x, 0., slope.y, 0.)).xyz*-1.);${photo.on ? ' if (rk > .01) normal = leant(normal, 1.);' : ''}`,
      // Under the rock the sky does not reach in
      ...(near ? { lights_fragment_end: 'reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(.46,.46,.48), under); reflectedLight.indirectSpecular *= 1.-under*.75;' } : {}),
    },
  });
}

/** The same rock for everything that is not ground. `inside` is for the roof of the cave. */
export function stoneMaterial({ inside = false, ...o } = {}) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.95, ...o }), {
    key: 'ironshore' + inside, uniforms: { ...photo.ground, uNoise: shared.uNoise }, vertHead: 'varying vec3 vW; varying vec3 vN;',
    vert: { begin_vertex: `mat4 sm = modelMatrix;
      #ifdef USE_INSTANCING
        sm = modelMatrix*instanceMatrix;
      #endif
      vW = (sm*vec4(position,1.)).xyz; vN = normalize(mat3(sm)*normal);` },
    fragHead: `varying vec3 vW; varying vec3 vN; uniform sampler2D uNoise; ${photo.on ? '\n#define PHOTO_ROCK\n' + photo.glsl.scan : ''}${GLSL_BUMP}${GLSL_STONE}`,
    frag: { color_fragment: `float relief, rockRough = .95; vec3 tn = normalize(vN); float dist = distance(vW, cameraPosition); vec3 col = stoneAt(vW, tn, dist, relief); ${photo.on ? '{ vec3 st = col; float rr = relief, rockH;' + photo.glsl.rock + ' col = st; relief = rr; }' : ''} vec4 n2 = texture2D(uNoise, vW.xz*.23 + vW.y*.17), n3 = texture2D(uNoise, vW.xz*1.3 + vW.y*.9);
        col = tideline(col, vW, n2.g*.5+n3.g*.5, rockRough); ${inside ? 'col *= vec3(.50,.46,.46);' : ''} diffuseColor.rgb *= col;`,
      roughnessmap_fragment: 'roughnessFactor = rockRough;', normal_fragment_maps: photo.on ? 'normal = leant(normal, 1.);' : 'normal = bumpN(-vViewPosition, normal, relief);', ...(inside ? { lights_fragment_end: 'reflectedLight.indirectDiffuse *= vec3(.46,.46,.48); reflectedLight.indirectSpecular *= .25;' } : {}) },
  });
}

/** For the scanned edge of the rock (KIND.ledge): its own pictures, with the grain of the stone in them and the weed where the tide comes. */
export function coastMaterial({ map, normalMap }, env) {
  return patch(new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(1, -1), roughness: 1, envMap: env, envMapIntensity: 0.6, side: THREE.DoubleSide }), {
    key: 'coast', uniforms: { ...photo.ground, uNoise: shared.uNoise }, vertHead: 'varying vec3 vW; varying vec3 vN;', vert: { begin_vertex: 'mat4 sm = modelMatrix*instanceMatrix; vW = (sm*vec4(position,1.)).xyz; vN = normalize(mat3(sm)*normal);' },
    fragHead: `varying vec3 vW; varying vec3 vN; uniform sampler2D uNoise; ${photo.glsl.scan}${GLSL_BUMP}${GLSL_STONE}`,
    frag: { color_fragment: `float rockRough = 1., relief = 0.; { float dist = distance(vW, cameraPosition); vec3 tn = normalize(vN), st = diffuseColor.rgb, own = st; ${photo.glsl.grain} st = own*mix(vec3(1.), mix(vec3(lum(rc)), rc, .5)*(.62 + rh*.76), smoothstep(22., 5., dist)*.9)*1.9; st = mix(st, vec3(dot(st, vec3(.35,.5,.15)))*vec3(1.05,1.,.90), .35);
        vec4 n2 = texture2D(uNoise, vW.xz*.23 + vW.y*.17), n3 = texture2D(uNoise, vW.xz*1.3 + vW.y*.9), n4 = texture2D(uNoise, vW.xz*.05); st *= .84 + .32*n4.g; relief = tri(vW*1.9, vec3(abs(tn.x), abs(tn.y), abs(tn.z))/(abs(tn.x)+abs(tn.y)+abs(tn.z))).g*.010*smoothstep(12., 3., dist); rockS *= .55*smoothstep(30.,5.,dist); { /* its top is the same rock as the ground behind it */ float lies = smoothstep(.45, .85, tn.y + (rh-.5)*.4); if (lies > 0.) { vec3 side = st, own = rockS; float rr = 0., rockH; ${photo.glsl.rock} st = mix(side, st, lies); rockS = mix(own, rockS, lies); } } float y = vW.y - ${SEA.toFixed(1)}, nz = n2.g*.5 + n3.g*.5, wet = smoothstep(.95, .1, y + (nz-.5)*.9); /* only the foot is dark, and green-brown at the very bottom */ rockRough = 1. - wet*.42; diffuseColor.rgb = mix(st, st*mix(vec3(.62,.54,.42), vec3(.30,.27,.13), smoothstep(.25,-.7,y + (nz-.5)*.6)), wet); }` },
    fragReplace: { normal_fragment_maps: 'vec4 tN = texture2D(normalMap, vNormalMapUv); vec3 mN = vec3((tN.xy*2. - 1.)*normalScale, 0.); mN.z = sqrt(max(.05, 1. - dot(mN.xy, mN.xy))); normal = leant(bumpN(-vViewPosition, normalize(tbn*mN), relief), 1.); roughnessFactor = clamp(rockRough*tN.b*1.1, .05, 1.);' },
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
    for (const m of [this.dots, this.wipe, this.wash]) m.frustumCulled = false; track.uPrints.value = this.rt.texture; track.uPrintsAt.value.z = this.T; for (const m of [this.dots, this.wipe, this.wash]) this.#draw(m); this.#draw(null, true); // each of them once now, while loading, and not at the first step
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
