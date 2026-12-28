// The Photo picture of the small world: finer shadows and more points. The light and the materials are the same in every setting.
export const planet = { photo: false };
export const able = (r) => r.capabilities.isWebGL2 && r.capabilities.maxTextureSize >= 8192;
export const ease = [(g) => { g.photoRatio = 1.35; }, (g) => { g.photoRatio = 1.1; }, (g) => { g.photoRatio = 0.95; }];
export async function enter() { planet.photo = true; }
