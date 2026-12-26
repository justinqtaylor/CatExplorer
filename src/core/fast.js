// Is this a computer that Photo graphics run well on? Only asked when nobody has chosen in the menu. Where the browser does not say, the answer is no.

/** The name of the graphics chip, as far as the browser gives it away. */
export function chip(renderer) { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); }

export function fast(name, { touch = matchMedia('(pointer: coarse)').matches, saver = !!navigator.connection?.saveData, cores = navigator.hardwareConcurrency || 0 } = {}) {
  if (touch || saver) return false;
  const m = name.match(/Apple M(\d+)( Pro| Max| Ultra)?/); if (m) return +m[1] > 1 || !!m[2];
  if (/Apple GPU/.test(name)) return cores >= 8; // Safari says no more than this. If it is an old one, Photo steps down by itself
  return /RTX (?!2050|3050|4050)[A-Z]?\d{4}|Radeon(?:\(TM\)| )* ?RX (?:6[6-9]|7[6-9]|9\d)\d\d/.test(name);
}
