import * as THREE from 'three';
import { shared, FOG_COLOR, GLSL_FIELD } from './materials.js';
import { GLSL_SKY } from './sky.js';

/** One sheet of water at y = 0 serves as sea, river and pond. Depth comes from the terrain data. */
export function makeWater(fogDensity) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: shared.uTime, uSun: shared.uSun, uNoise: shared.uNoise, uField: shared.uField, uFieldSize: shared.uFieldSize, uFieldRes: shared.uFieldRes,
      uFog: { value: FOG_COLOR }, uFogD: { value: fogDensity }, uRipple: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vW; uniform float uTime; uniform float uFogD; uniform sampler2D uNoise; uniform vec4 uRipple[6];
      ${GLSL_FIELD} ${GLSL_SKY}
      void main(){
        vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
        float sea = smoothstep(-60., -110., vW.x);
        bool inside = max(abs(vW.x),abs(vW.z)) < uFieldSize*.5 - 1.;
        float depth = inside ? -fieldAt(vW.xz).r : 6.;
        if (depth < -.35) discard;
        vec2 flow = mix(vec2(.0,.45), vec2(.35,.12), sea) * uTime;
        vec2 p = vW.xz; float sc = mix(.10, .045, sea);
        // Each layer is turned to a different angle so the repeating texture never lines up into a grid
        vec2 p1 = mat2(.83,.56,-.56,.83)*p, p2 = mat2(.42,-.91,.91,.42)*p, p3 = mat2(.96,-.28,.28,.96)*p;
        vec2 n = texture2D(uNoise, p1*sc - flow*sc).rg + texture2D(uNoise, p2*sc*2.7 + flow.yx*sc*1.6 + .3).rg - 1.;
        n += (texture2D(uNoise, p3*sc*7. - flow*sc*4.).rg - .5)*.55;
        n *= mix(1., .45 + texture2D(uNoise, p2*.0031).r, sea);
        float amp = mix(.055, .34, sea) * mix(1., .3, smoothstep(30., 400., dist));
        vec2 rip = vec2(0.);
        for (int i=0;i<6;i++){ vec2 d = p-uRipple[i].xy; float age = uTime-uRipple[i].z, l = length(d);
          float w = sin((l-age*1.7)*9.)*exp(-abs(l-age*1.7)*2.2)*exp(-age*1.1)*uRipple[i].w; rip += d/max(l,.05)*w; }
        vec3 N = normalize(vec3(n.x*amp + rip.x*.35, 1., n.y*amp + rip.y*.35));
        float fres = .025 + .975*pow(clamp(1.-dot(N,V),0.,1.), 5.);
        vec3 R = reflect(-V, N); R.y = abs(R.y);
        vec3 refl = skyBase(R)*.92 + vec3(1.,.82,.56)*pow(max(dot(R,uSun),0.), 420.)*14.;
        vec3 deep = mix(vec3(.030,.070,.062), vec3(.012,.085,.115), sea), shallow = mix(vec3(.13,.14,.075), vec3(.05,.27,.27), sea);
        vec3 body = mix(shallow, deep, smoothstep(0., mix(1.2,5.,sea), depth));
        body += vec3(.02,.10,.09)*sea*max(n.x+n.y,0.);
        vec3 col = mix(body, refl, clamp(fres*1.05,0.,1.));
        float wave = sin(depth*mix(5.,1.6,sea) - uTime*mix(.8,1.3,sea) + texture2D(uNoise,p*.06).r*7.)*.5+.5;
        float fo = texture2D(uNoise, p2*.42 - flow*.05).g*.6 + texture2D(uNoise, p*1.3 + uTime*.03).a*.5;
        float foam = smoothstep(mix(.34,2.6,sea), 0., depth) * smoothstep(.45,.8, fo*.75 + wave*.45*sea + .05);
        foam += sea*smoothstep(.80,.95, texture2D(uNoise,p1*.021-flow*.01).r*.6+fo*.55)*.5;
        foam = clamp(foam,0.,1.);
        col = mix(col, vec3(.92,.95,.95), foam*.85);
        float a = mix(smoothstep(-.05, mix(.9,2.4,sea), depth)*.9 + .05, 1., max(fres, foam*.8));
        float f = 1.-exp(-uFogD*uFogD*dist*dist);
        gl_FragColor = vec4(mix(col, uFog, f), max(a*smoothstep(-.35,-.02,depth), f*step(1.,depth)));
      }`,
  });
  const g = new THREE.PlaneGeometry(4400, 4400); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  let i = 0;
  m.ripple = (x, z, strength = 1) => mat.uniforms.uRipple.value[i++ % 6].set(x, z, shared.uTime.value, strength);
  return m;
}
