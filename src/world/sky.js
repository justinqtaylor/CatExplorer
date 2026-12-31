import * as THREE from 'three';
import { shared, FOG_COLOR } from './materials.js';

export const GLSL_SKY = /* glsl */`
uniform vec3 uSun; uniform vec3 uFog;
vec3 skyBase(vec3 d){
  float h = max(d.y, 0.), s = max(dot(d, uSun), 0.);
  vec3 col = mix(uFog, vec3(.20,.42,.78), 1.-exp(-h*3.6));
  col = mix(col, vec3(.085,.215,.56), smoothstep(.25, 1., h));
  col += vec3(1.,.62,.28) * pow(s, 5.) * .30 * exp(-h*1.6);
  col += vec3(1.,.80,.50) * pow(s, 60.) * .7;
  return col;
}`;

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { uSun: shared.uSun, uFog: { value: FOG_COLOR }, uNoise: shared.uNoise, uTime: shared.uTime, uSunDisc: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform sampler2D uNoise; uniform float uTime; uniform float uSunDisc; ${GLSL_SKY}
      float dens(vec2 p){
        float a = texture2D(uNoise, p*.055).r, b = texture2D(uNoise, p*.17 + .37).r, c = texture2D(uNoise, p*.52).g;
        return a*.58 + b*.29 + c*.16;
      }
      void main(){
        vec3 d = normalize(vD); vec3 col = skyBase(d);
        float s = max(dot(d,uSun),0.);
        if (d.y > .004) {
          vec2 p = d.xz/(d.y+.10)*1.25 + vec2(uTime*.006, uTime*.002);
          float n = dens(p), cov = smoothstep(.50,.70,n);
          float toward = dens(p + normalize(uSun.xz)*.22);
          float lit = clamp(.62 + (n - toward)*4.2, 0., 1.);
          vec3 cloud = mix(vec3(.46,.53,.66), vec3(1.18,1.08,.96), lit);
          cloud += vec3(1.,.75,.45) * pow(s, 9.) * (1.-cov*.7) * .9;
          float thin = smoothstep(.52,.80, texture2D(uNoise, p*vec2(.03,.12)+.6).r)*.28;
          cloud = mix(uFog*1.06, cloud, smoothstep(0., .20, d.y));
          col = mix(col, vec3(1.,.97,.93), thin*(1.-cov)*smoothstep(.02,.3,d.y));
          col = mix(col, cloud, cov*.93*smoothstep(.004,.10,d.y));
          col += vec3(1.,.86,.62)*smoothstep(.99955,.99975,s)*28.*(1.-cov*.95)*uSunDisc;
        } else col = mix(uFog, vec3(.16,.22,.12), smoothstep(0.,-.35,d.y));
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

/** Image-based light from the sky itself. */
export function skyEnvironment(renderer, sky, ground = null) { // `ground`: what the land reflects from below, if not grass
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  const copy = new THREE.Mesh(sky.geometry, sky.material.clone());
  Object.assign(copy.material.uniforms, { uSun: shared.uSun, uNoise: shared.uNoise, uTime: { value: 0 }, uSunDisc: { value: 0 }, uFog: sky.material.uniforms.uFog });
  if (ground) copy.material.fragmentShader = copy.material.fragmentShader.replace('vec3(.16,.22,.12)', `vec3(${ground})`); copy.frustumCulled = false; s.add(copy);
  const env = pm.fromScene(s, 0.02, 0.1, 10).texture;
  pm.dispose();
  return env;
}

/** A rainbow standing in the landscape. It ends where the portal will open. */
export function makeRainbow() {
  const g = new THREE.RingGeometry(0.915, 1, 128, 1, 0, Math.PI);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uAmount: { value: 0.12 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vP; uniform float uAmount;
      vec3 hue(float t){ return clamp(abs(mod(t*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
      void main(){ float r = (length(vP)-.915)/.085; vec3 c = hue((1.-r)*.80);
        float a = smoothstep(0.,.22,r)*smoothstep(1.,.78,r); gl_FragColor = vec4(mix(c,vec3(1.),.04)*a*uAmount, 1.); }`,
  });
  return new THREE.Mesh(g, mat);
}
