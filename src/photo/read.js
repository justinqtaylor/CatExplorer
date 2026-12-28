/** A picture as plain bytes. w, h: how large, if not as it is. flip: upside down, as the graphics card wants it. straight: leave the colors alone where it is not opaque. Runs in the page as well as in pixels.worker.js. */
export async function read(url, { w, h, flip = true, straight = false } = {}) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', ...(straight && { premultiplyAlpha: 'none' }) }), W = w || b.width, H = h || b.height, g = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
  if (flip) g.scale(1, -1); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, flip ? -H : 0, W, H); b.close(); return { d: g.getImageData(0, 0, W, H).data, W, H };
}
