import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { shared } from '../../world/materials.js';
import { air, TURN } from './snow.js';

// The air between the cat and the mountains: blue distance, mist lying in the valleys, wisps on the rock faces,
// and the soft dark that gathers where things touch. Worked out from the finished picture and how far away each point of it is.

const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const PLACE = /* glsl */`
varying vec2 vU; uniform sampler2D tDepth; uniform mat4 uUnproject;
vec3 viewAt(vec2 u){ vec4 p = uUnproject*vec4(u*2.-1., textureLod(tDepth, u, 0.).x*2.-1., 1.); return p.xyz/p.w; }
${TURN}
float dither(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }`;

export class AirPass extends Pass {
  constructor(camera) {
    super(); this.cam = camera; this.needsSwap = true; const U = { tDepth: { value: null }, uUnproject: { value: new THREE.Matrix4() } };
    this.shade = new THREE.WebGLRenderTarget(2, 2, { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    // Half size: how much of the sky each point cannot see because something stands close by
    this.touch = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: new THREE.Vector2() }, uZoom: { value: 1 } }, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: `${PLACE} uniform vec2 uPx; uniform float uZoom;
      void main(){ vec3 p = viewAt(vU); float d = -p.z; if (d > 90.) { gl_FragColor = vec4(1., d, 0., 1.); return; }
        vec3 l = p - viewAt(vU-vec2(uPx.x,0.)), r = viewAt(vU+vec2(uPx.x,0.)) - p, b = p - viewAt(vU-vec2(0.,uPx.y)), t = viewAt(vU+vec2(0.,uPx.y)) - p; vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
        float R = .55 + d*.018, a = dither(gl_FragCoord.xy)*6.2831853, s = 0.; vec2 ext = R*uZoom/d*vec2(uPx.x/uPx.y, 1.)*.5;
        for (int i = 0; i < 12; i++) { float k = (float(i)+.5)/12.; a += 2.39996; vec3 q = viewAt(vU + vec2(cos(a), sin(a))*ext*k) - p; float m = length(q); s += max(0., dot(q, n)/m - .12)*smoothstep(R*1.6, R*.35, m); }
        gl_FragColor = vec4(clamp(1. - s/12.*2.1, 0., 1.), d, 0., 1.); }` }));
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { ...U, tDiffuse: { value: null }, tShade: { value: this.shade.texture }, uPx: { value: new THREE.Vector2() }, uCam: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uIn: { value: 0 }, uSun: shared.uSun, uNoise: shared.uNoise, uTime: shared.uTime, uStorm: air.uStorm, uFog: air.uFog }, depthTest: false, depthWrite: false, vertexShader: VS,
      fragmentShader: `${PLACE} uniform sampler2D tDiffuse; uniform sampler2D tShade; uniform vec2 uPx; uniform mat4 uCam; uniform vec3 uEye; uniform vec3 uSun; uniform sampler2D uNoise; uniform float uTime; uniform float uStorm; uniform float uIn; uniform vec3 uFog;
      /** Mist passed through on the way to p: thickest in the valley, thin at the height of the hut. Its surface rolls, so it lies in banks. */
      float valley(vec3 d, float L){ float sum = 0.; for (int i = 1; i <= 3; i++) { vec3 p = uEye + d*L*float(i)/3.; vec2 q = p.xz*.00050 + vec2(uTime*.00040, uTime*.00016); float a = texture2D(uNoise, q).r, b = texture2D(uNoise, q*3.3 + a*.10).g; float y0 = 66. + (a-.5)*150. + (b-.5)*50., k = 1./26.; float e = clamp(-(uEye.y-y0)*k, -9., 1.6), u = d.y*L*k; sum += .0040*exp(e)*L*(abs(u) < .001 ? 1. : (1.-exp(-clamp(u,-6.,40.)))/u); } return sum/3.; }
      void main(){
        vec4 c = texture2D(tDiffuse, vU); vec3 v = viewAt(vU); float L = length(v); vec3 d = mat3(uCam)*(v/L); bool sky = texture2D(tDepth, vU).x > .999995; if (sky) L = 2600.; float s = max(dot(d, uSun), 0.), calm = 1.-uStorm;
        // Soften the shade over a few points, but never across an edge
        float z = -v.z, w = 0., o = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = texture2D(tShade, vU + vec2(float(i), float(j))*uPx*2.6).rg; float k = 1./(1.+abs(g.g - z)*24./z*2.); o += g.r*k; w += k; } o /= w;
        if (!sky) c.rgb *= mix(vec3(1.), mix(vec3(.30,.38,.54), vec3(1.), o), smoothstep(90., 45., z)*(1.-uIn*.45));
        if (uIn < .5) {
          // Distance: light is lost, and blue air is added
          float far = 1. - exp(-L*.00042); vec3 blue = mix(vec3(.17,.33,.70), vec3(.85,.66,.50), pow(s, 5.)*.7); if (!sky) c.rgb = mix(c.rgb, blue, far*.72*calm);
          vec3 lit = mix(vec3(.47,.66,.95), vec3(1.20,.98,.78), pow(s, 5.)*.8 + .06), P = uEye + d*L; float m = 1.-exp(-valley(d, L)*smoothstep(20., 260., L));
          // Rags of cloud caught on the rock faces
          float rag = 0.; if (!sky && L > 300.) { vec2 q = vec2(turnOf(d)*4. + uTime*.0005, P.y*.00125); float a = texture2D(uNoise, q).r, b = texture2D(uNoise, q*3. + a*.12 - uTime*.0006).r, e = texture2D(uNoise, q*9. + b*.1).g; rag = smoothstep(.51, .74, a*.52 + b*.36 + e*.14 + .10*smoothstep(300., 130., P.y))*smoothstep(100., 170., P.y)*smoothstep(520., 230., P.y)*smoothstep(300., 700., L)*.9; }
          c.rgb = mix(c.rgb, mix(lit, vec3(1.04,1.03,1.04), .75), rag*calm); c.rgb = mix(c.rgb, lit, m*calm*(sky ? smoothstep(.16,-.02,d.y)*.85 : .92));
          // Looking toward the sun, the air itself is bright
          c.rgb += vec3(1.,.78,.50)*pow(s, 24.)*.10*calm*(sky ? .6 : smoothstep(4., 120., L));
        }
        gl_FragColor = c; }`,
    }));
  }
  setSize(w, h) { this.shade.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.touch.material.uniforms.uPx.value.set(2 / w, 2 / h); this.mix.material.uniforms.uPx.value.set(1 / w, 1 / h); }
  render(renderer, write, read) {
    const c = this.cam, a = this.touch.material.uniforms, b = this.mix.material.uniforms; a.uUnproject.value.copy(c.projectionMatrixInverse); b.uUnproject.value.copy(c.projectionMatrixInverse); a.uZoom.value = c.projectionMatrix.elements[5]; a.tDepth.value = b.tDepth.value = read.depthTexture; b.tDiffuse.value = read.texture; b.uCam.value.copy(c.matrixWorld); b.uEye.value.setFromMatrixPosition(c.matrixWorld);
    renderer.setRenderTarget(this.shade); this.touch.render(renderer); renderer.setRenderTarget(this.renderToScreen ? null : write); this.mix.render(renderer);
  }
  dispose() { this.shade.dispose(); this.touch.material.dispose(); this.mix.material.dispose(); this.touch.dispose(); this.mix.dispose(); }
}
