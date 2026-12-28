// The Photo picture out here: sharper surfaces and sharper shadows. The light is the same in every setting.
export const space = { photo: false };
export const able = (r) => r.capabilities.isWebGL2 && r.capabilities.maxTextureSize >= 8192;
export const ease = [(g) => { g.photoRatio = 1.35; }, (g) => { g.photoRatio = 1.1; }, (g) => { g.photoRatio = 0.95; }];
export async function enter() { space.photo = true; }
