import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// The last touches on the Photo picture: the soft dark where things meet, worked out from the depth of each point, and the way a camera turns bright light into white.

const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const PLACE = /* glsl */`
varying vec2 vU; uniform sampler2D tDepth; uniform mat4 uUnproject;
/** Where the point behind a pixel lies, seen from the camera. Always the middle of the pixel: a little beside it, and a flat wall seen at a slant would get stripes. */
vec3 viewAt(vec2 u){ vec2 s = vec2(textureSize(tDepth, 0)), t = clamp(floor(u*s), vec2(0.), s-1.); vec4 p = uUnproject*vec4((t+.5)/s*2.-1., texelFetch(tDepth, ivec2(t), 0).x*2.-1., 1.); return p.xyz/p.w; }`;

export class PhotoPass extends Pass {
  constructor(camera) {
    super(); this.cam = camera; this.needsSwap = true; /** true: no contact shade */ this.light = false; const U = { tDepth: { value: null }, uUnproject: { value: new THREE.Matrix4() } };
    this.shade = new THREE.WebGLRenderTarget(2, 2, { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    // Half size. Two circles round every point: a wide one for corners and one as wide as a hand for whatever stands on the ground. Nine neighbours each turn them another way, and below exactly nine are put together again, so that no pattern is left
    this.touch = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: new THREE.Vector2() }, uZoom: { value: 1 } }, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: `${PLACE} uniform vec2 uPx; uniform float uZoom;
      float ring(vec3 p, vec3 n, float d, float R, float a, float lift){ float s = 0.; vec2 ext = min(R*uZoom/d, .5)*vec2(uPx.x/uPx.y, 1.)*.5; for (int i = 0; i < 9; i++) { float k = (float(i)+.5)/9.; a += 2.39996; vec3 q = viewAt(vU + vec2(cos(a), sin(a))*ext*k) - p; float m = length(q); s += max(0., dot(q, n)/m - lift)*smoothstep(R*1.6, R*.3, m); } return s/9.; }
      void main(){ vec3 p = viewAt(vU); float d = -p.z; if (d > 140.) { gl_FragColor = vec4(1., d, 0., 1.); return; }
        vec3 l = p - viewAt(vU-vec2(uPx.x,0.)), r = viewAt(vU+vec2(uPx.x,0.)) - p, b = p - viewAt(vU-vec2(0.,uPx.y)), t = viewAt(vU+vec2(0.,uPx.y)) - p; vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
        vec2 g = mod(floor(gl_FragCoord.xy), 3.); float a = (g.x + g.y*3.)*.6981317; float wide = ring(p, n, d, .85 + d*.02, a, .10), near = d < 18. ? ring(p, n, d, .16 + d*.012, a+1.3, .14)*smoothstep(18., 10., d) : 0.;
        gl_FragColor = vec4(clamp(1. - wide*1.75, 0., 1.)*clamp(1. - near*1.5, 0., 1.), d, 0., 1.); }` }));
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { ...U, tDiffuse: { value: null }, tShade: { value: this.shade.texture }, uPx: { value: new THREE.Vector2() }, uAO: { value: 1 }, uHaze: { value: 0 } }, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: `${PLACE} uniform sampler2D tDiffuse; uniform sampler2D tShade; uniform vec2 uPx; uniform float uAO, uHaze;
      void main(){ vec4 c = texture2D(tDiffuse, vU); float z = -viewAt(vU).z;
        if (z < 140.) { float w = 0., o = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = texture2D(tShade, vU + vec2(float(i), float(j))*uPx*2.).rg; float k = 1./(1.+abs(g.g - z)*40./z); o += g.r*k; w += k; } o = mix(1., o/w, uAO*smoothstep(140., 80., z)*exp(-uHaze*uHaze*z*z)); /* in fog there is no dark corner far away */
          // Only the light of the sky is held back in a corner. What the sun shines on stays bright
          float lit = smoothstep(.8, 3., max(c.r, max(c.g, c.b))); vec3 dark = mix(vec3(o), pow(vec3(o), vec3(.80,.90,1.)), .8); c.rgb *= mix(dark, vec3(1.), lit*.72); }
        gl_FragColor = c; }` }));
  }
  setSize(w, h) { this.shade.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.touch.material.uniforms.uPx.value.set(2 / w, 2 / h); this.mix.material.uniforms.uPx.value.set(1 / w, 1 / h); }
  render(renderer, write, read) {
    const c = this.cam, a = this.touch.material.uniforms, b = this.mix.material.uniforms; a.uUnproject.value.copy(c.projectionMatrixInverse); b.uUnproject.value.copy(c.projectionMatrixInverse); a.uZoom.value = c.projectionMatrix.elements[5]; a.tDepth.value = b.tDepth.value = read.depthTexture; b.tDiffuse.value = read.texture;
    b.uAO.value = this.light ? 0 : 1; b.uHaze.value = this.haze || 0; if (!this.light) { renderer.setRenderTarget(this.shade); this.touch.render(renderer); } renderer.setRenderTarget(this.renderToScreen ? null : write); this.mix.render(renderer);
  }
  dispose() { this.shade.dispose(); this.touch.material.dispose(); this.mix.material.dispose(); this.touch.dispose(); this.mix.dispose(); }
}

/** A curve with a long straight middle, like a good camera: shade stays open, and white sand still has its grain. */
export function film(renderer) {
  const C = THREE.ShaderChunk; C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/, /* glsl */`
vec3 filmCurve(vec3 x){ const float P = 1.02, a = 1.06, m = .20, l = .42, c = 1.10; float l0 = ((P-m)*l)/a, S0 = m+l0, S1 = m+a*l0, C2 = (a*P)/(P-S1), CP = -C2/P; vec3 w0 = 1.-smoothstep(0., m, x), w2 = step(S0, x), w1 = 1.-w0-w2; vec3 T = m*pow(x/m, vec3(c)), S = P-(P-S1)*exp(CP*(x-S0)), L = m+a*(x-m); return T*w0 + L*w1 + S*w2; }
vec3 CustomToneMapping( vec3 color ) { color = max(color*toneMappingExposure, 0.); float l = dot(color, vec3(.2126,.7152,.0722)); vec3 a = filmCurve(color), b = color*(filmCurve(vec3(l)).x/max(l, 1e-4)); return clamp(mix(a, min(b, 1.), .25), 0., 1.); }`);
  renderer.toneMapping = THREE.CustomToneMapping;
}
