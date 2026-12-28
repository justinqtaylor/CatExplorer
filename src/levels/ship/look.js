// The Photo picture of the ship. The light and the materials are the same in every setting; Photo has sharper surfaces.
export const ship = { photo: false };
export const able = (r) => r.capabilities.isWebGL2 && r.capabilities.maxTextureSize >= 8192;
export const ease = [(g) => { g.photoRatio = 1.35; }, (g) => { g.photoRatio = 1.1; }, (g) => { g.photoRatio = 0.95; }];
export async function enter() { ship.photo = true; }
