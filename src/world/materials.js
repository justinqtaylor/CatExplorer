import * as THREE from 'three';

/** Uniforms shared by every custom shader. Updated once per frame. */
export const shared = {
  uTime: { value: 0 },
  uSun: { value: new THREE.Vector3(-0.56, 0.44, 0.6).normalize() },
  uCat: { value: new THREE.Vector3() },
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
    fragHead: 'varying vec3 vWP; varying vec3 vWN; uniform sampler2D uNoise;',
    frag: {
      color_fragment: `
        vec3 aw = abs(vWN); aw /= aw.x+aw.y+aw.z;
        vec4 nA = texture2D(uNoise, vWP.zy*.35)*aw.x + texture2D(uNoise, vWP.xz*.35)*aw.y + texture2D(uNoise, vWP.xy*.35)*aw.z;
        vec4 nB = texture2D(uNoise, vWP.zy*1.7)*aw.x + texture2D(uNoise, vWP.xz*1.7)*aw.y + texture2D(uNoise, vWP.xy*1.7)*aw.z;
        diffuseColor.rgb *= .45 + nA.r*.55 + nB.g*.6;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.50,.50,.36), smoothstep(.56,.66,nB.r)*smoothstep(.45,.6,nA.g)*.75);
        float mossy = smoothstep(.25,.9,vWN.y + (nA.r-.5)*1.4) * ${moss.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09,.15,.03)*(.6+nB.g), mossy);`,
    },
  });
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
