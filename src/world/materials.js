import * as THREE from 'three';

/** Uniforms shared by every custom shader. Updated once per frame. */
export const shared = {
  uTime: { value: 0 },
  uSun: { value: new THREE.Vector3(-0.56, 0.44, 0.6).normalize() },
  uCat: { value: new THREE.Vector3() }, uCatWay: { value: new THREE.Vector3(0, 0, 1) }, // where she is, and which way she looks
  uPals: { value: [new THREE.Vector4(), new THREE.Vector4()] }, // the animals that come along with her: where they are, and 1 if they are there. See core/buddies.js
  uNoise: { value: null },
  uField: { value: null },       // terrain data: height, grass length, path, ploughed
  uFieldSize: { value: 400 },
  uFieldRes: { value: 401 },
};

export const FOG_COLOR = new THREE.Color(0.70, 0.80, 0.86);

export const GLSL_FIELD = /* glsl */`
uniform sampler2D uField; uniform float uFieldSize; uniform float uFieldRes;
vec4 fieldAt(vec2 xz){
  vec2 uv = (xz + uFieldSize*.5) / uFieldSize * ((uFieldRes-1.)/uFieldRes) + .5/uFieldRes;
  return texture2D(uField, uv);
}`;

/** Ireland's patchwork: each field gets its own green. Shared by terrain and grass so they match. */
export const GLSL_GRASS = /* glsl */`
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
vec2 fieldCell(vec2 xz, out vec2 f){
  vec2 q = mat2(.94,.34,-.34,.94) * xz + vec2(13.*sin(xz.y*.011), 11.*sin(xz.x*.013));
  q /= vec2(74., 58.); f = fract(q); return floor(q);
}
vec3 grassTint(vec2 xz, sampler2D nt){
  vec2 f; vec2 c = fieldCell(xz, f);
  float h = hash21(c), k = hash21(c+7.);
  float far = smoothstep(90., 260., length(xz));
  vec3 a = vec3(.095,.225,.026), b = vec3(.175,.270,.040), d = vec3(.055,.165,.030);
  vec3 col = mix(a, h>.5 ? b : d, abs(h-.5)*2.*mix(.35, 1., far));
  col = mix(col, vec3(.30,.27,.07), step(.86, k)*far*.75);
  float n = texture2D(nt, xz*.013).r, m = texture2D(nt, xz*.06).g;
  col *= .72 + n*.42 + m*.18;
  col = mix(col, vec3(.21,.25,.05), smoothstep(.55,.75,texture2D(nt, xz*.021+.3).r)*.55);
  return col;
}`;

export const GLSL_WIND = /* glsl */`
uniform float uTime;
vec2 windAt(vec2 xz){
  float g = sin(xz.x*.09 + uTime*1.3) * sin(xz.y*.07 - uTime*.9) * .5 + .5;
  return vec2(.7,-.5) * (g*g*.9 + .12) + vec2(sin(uTime*3.1 + xz.x*1.7 + xz.y), cos(uTime*2.7 + xz.y*1.9)) * .10;
}`;

/** Patch a standard material. `v`/`f` map a chunk name to replacement source placed after that chunk. */
export function patch(mat, { uniforms = {}, vertHead = '', fragHead = '', vert = {}, frag = {}, vertReplace = {}, fragReplace = {}, key }) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = vertHead + '\n' + s.vertexShader;
    s.fragmentShader = fragHead + '\n' + s.fragmentShader;
    const inc = (n) => `#include <${n}>`;
    for (const k in vertReplace) s.vertexShader = s.vertexShader.replace(inc(k), vertReplace[k]);
    for (const k in fragReplace) s.fragmentShader = s.fragmentShader.replace(inc(k), fragReplace[k]);
    for (const k in vert) s.vertexShader = s.vertexShader.replace(inc(k), inc(k) + '\n' + vert[k]);
    for (const k in frag) s.fragmentShader = s.fragmentShader.replace(inc(k), inc(k) + '\n' + frag[k]);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/** Same as three's chunk but without flipping back faces: foliage should shade like its volume, not its cards. */
export const FOLIAGE_NORMAL = `
float faceDirection = 1.0;
vec3 normal = normalize( vNormal );
vec3 nonPerturbedNormal = normal;`;

/** Light glowing through leaves and grass when looking toward the sun. Uses the shadowed sun colour already computed. */
export const translucency = (amount) => `
{
  vec3 sunV = normalize((viewMatrix * vec4(uSun, 0.)).xyz);
  float back = pow(max(dot(normalize(-vViewPosition), sunV), 0.), 4.);
  reflectedLight.directDiffuse *= 1. + back * ${amount.toFixed(2)};
}`;

/** Bends a normal by a height (in metres) worked out per pixel, so procedural materials get real relief. */
export const GLSL_BUMP = /* glsl */`
vec3 bumpN(vec3 p, vec3 n, float h){
  vec3 sx = dFdx(p), sy = dFdy(p), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1);
  return normalize(abs(det)*n - sign(det)*(dFdx(h)*r1 + dFdy(h)*r2) + n*1e-9);
}`;

/**
 * Surface detail for materials that have no texture of their own: mottled colour, uneven shine and fine relief.
 * It sticks to the object, so it works on anything, moving or not, without UVs.
 *  scale   repeats per metre      amount  colour variation
 *  relief  height in millimetres  tex     optional cloth texture used instead of noise
 */
export function detail(mat, { scale = 1.6, amount = 0.3, relief = 1.2, rough = 0.25, tex = null } = {}) {
  return patch(mat, {
    // Settings are uniforms, not constants, so every material shares one compiled shader
    key: 'detail' + !!tex, uniforms: { uNoise: shared.uNoise, uCloth: { value: tex }, uDet: { value: new THREE.Vector4(scale, amount, relief * 0.001, rough) } },
    vertHead: 'varying vec3 vDP; varying vec3 vDN;', vert: { begin_vertex: 'vDP = position; vDN = normal;' },
    fragHead: `varying vec3 vDP; varying vec3 vDN; uniform sampler2D uNoise; uniform sampler2D uCloth; uniform vec4 uDet; ${GLSL_BUMP}
      vec4 tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.zy)*w.x + texture2D(t, p.xz)*w.y + texture2D(t, p.xy)*w.z; }`,
    frag: {
      color_fragment: `
        vec3 dw = pow(abs(normalize(vDN)), vec3(5.)); dw /= dw.x+dw.y+dw.z;
        vec4 dA = tri(uNoise, vDP*uDet.x, dw), dB = tri(uNoise, vDP*uDet.x*4.7, dw); float dH = dA.g*.45 + dB.g*.4 + dB.a*.15;
        diffuseColor.rgb *= 1. + ((dA.r-.5)*1.1 + (dB.g-.5)*.9)*uDet.y;
        ${tex ? `vec3 cl = tri(uCloth, vDP*uDet.x*2., dw).rgb; dH = cl.g; diffuseColor.rgb *= mix(vec3(1.), pow(cl, vec3(.4545))*1.35, .85);` : ''}`,
      roughnessmap_fragment: `roughnessFactor = clamp(roughnessFactor + (dA.g+dB.r-1.)*uDet.w, .05, 1.);`,
      normal_fragment_maps: `normal = bumpN(-vViewPosition, normal, dH*uDet.z);`,
    },
  });
}

/** Weathered stone: world-space mottling, lichen, and moss on top faces. */
export function rockMaterial(opts = {}) {
  const { moss = 0.6, ...rest } = opts;
  const m = new THREE.MeshStandardMaterial({ color: 0xa8a398, roughness: 0.95, ...rest });
  return patch(m, {
    key: 'rock' + moss,
    uniforms: { uNoise: shared.uNoise },
    vertHead: 'varying vec3 vWP; varying vec3 vWN;',
    vert: {
      begin_vertex: `
        mat4 rockM = modelMatrix;
        #ifdef USE_INSTANCING
          rockM = modelMatrix * instanceMatrix;
        #endif
        vWP = (rockM * vec4(position,1.)).xyz; vWN = normalize(mat3(rockM) * normal);`,
    },
    fragHead: 'varying vec3 vWP; varying vec3 vWN; uniform sampler2D uNoise;' + GLSL_BUMP,
    frag: {
      color_fragment: `
        vec3 aw = abs(vWN); aw /= aw.x+aw.y+aw.z;
        vec4 nA = texture2D(uNoise, vWP.zy*.35)*aw.x + texture2D(uNoise, vWP.xz*.35)*aw.y + texture2D(uNoise, vWP.xy*.35)*aw.z;
        vec4 nB = texture2D(uNoise, vWP.zy*1.7)*aw.x + texture2D(uNoise, vWP.xz*1.7)*aw.y + texture2D(uNoise, vWP.xy*1.7)*aw.z;
        vec4 nC = texture2D(uNoise, vWP.zy*5.3)*aw.x + texture2D(uNoise, vWP.xz*5.3)*aw.y + texture2D(uNoise, vWP.xy*5.3)*aw.z;
        float crev = smoothstep(.34,.20,nB.r)*.45; float rockH = nA.g*.5 + nB.g*.34 + nC.g*.16 - crev*.22;
        diffuseColor.rgb *= (.42 + nA.r*.52 + nB.g*.46 + nC.g*.22) * (1.-crev);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.50,.50,.36), smoothstep(.56,.66,nB.r)*smoothstep(.45,.6,nA.g)*.75);
        float mossy = smoothstep(.25,.9,vWN.y + (nA.r-.5)*1.4) * ${moss.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09,.15,.03)*(.45+nB.g*.8+nC.r*.5), mossy);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62,.43,.13)*(.7+nC.g*.5), smoothstep(.66,.72,nA.b*.4+nB.g*.62)*.45);`,
      normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, rockH*.045);',
    },
  });
}

/** Leaves that hang between the camera and the cat thin out just where they would cover her: as long and as high as she is and no more, with an edge as ragged as the leaves. For materials with an alpha test; comes last, after `patch`. */
export function seeThrough(mat) {
  const f = mat._shape || mat.onBeforeCompile, own = Object.hasOwn(mat, '_shape') || Object.hasOwn(mat, '_key'), key = (own ? mat._key?.call(mat) || '' : mat.customProgramCacheKey()) + '|see'; /* photo/light.js keeps the material's own ones under these names */ mat.onBeforeCompile = function (s, r) {
    f.call(this, s, r); s.uniforms.uCat = shared.uCat; s.uniforms.uCatWay = shared.uCatWay; const at = s.fragmentShader.includes('#include <color_fragment>') ? '#include <color_fragment>' : '#include <alphatest_fragment>'; s.fragmentShader = 'uniform vec3 uCat, uCatWay;\n' + s.fragmentShader.replace(at, `#ifndef DEPTH_PACKING
      { vec3 sC = (viewMatrix*vec4(uCat.x, uCat.y + .25, uCat.z, 1.)).xyz, sP = -vViewPosition; float sL = dot(sC, sC), sT = dot(sP, sC)/max(sL, .01);
        if (sT > .02 && sT < .98 && sL < 100.) { /* this leaf as it is seen on her, and how far it is there from the line between her hips and her chest */
          vec3 sQ = sP/sT - sC, sD = mat3(viewMatrix)*uCatWay*.2; sD -= sC*dot(sD, sC)/sL; float sR = length(sQ - sD*clamp(dot(sQ, sD)/max(dot(sD, sD), 1e-4), -1., 1.));
          if (sR < .45) { vec3 sW = (cameraPosition + sP*mat3(viewMatrix))*23.; sR += .055*sin(sW.x + 1.7*sin(sW.y*1.3))*sin(sW.z + 1.9*sin(sW.x*.7)) + .03*sin(sW.y*2.9 + sW.x*2.3)*sin(sW.z*2.7);
            diffuseColor.a *= max(smoothstep(.15, .31, sR), smoothstep(.88, .98, sT)); } } }
      #endif
      ${at}`);
  };
  mat.customProgramCacheKey = () => key; return mat;
}

/** Make any material sway in the wind. Height above the object's origin controls how far it moves. */
export function swayMaterial(mat, amount, key, foliage = false, glow = 0) {
  return patch(mat, {
    key: 'sway' + key,
    uniforms: { uTime: shared.uTime, uSun: shared.uSun },
    vertHead: GLSL_WIND,
    vert: {
      begin_vertex: `
        #ifdef USE_INSTANCING
          vec2 swayAt = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xz;
        #else
          vec2 swayAt = modelMatrix[3].xz;
        #endif
        { float hgt = max(position.y, 0.);
          vec2 w = windAt(swayAt + position.xz*.6);
          transformed.xz += w * hgt * ${amount.toFixed(4)};
          transformed.y += sin(uTime*2.6 + position.x*2.3 + position.z*1.7) * hgt * ${(amount * 0.3).toFixed(4)}; }`,
    },
    fragHead: 'uniform vec3 uSun;',
    fragReplace: foliage ? { normal_fragment_begin: FOLIAGE_NORMAL } : {},
    frag: glow ? { lights_fragment_end: translucency(glow) } : {},
  });
}
