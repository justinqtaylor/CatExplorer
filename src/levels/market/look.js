// The Photo picture of the market. The light and the scans are the same in every setting; Photo adds wet stones that mirror the square, rounder cobbles, more snow in the air, and sharper scans.
export const market = { photo: false };
export const able = (r) => r.capabilities.isWebGL2 && r.capabilities.maxTextureSize >= 8192;
export const ease = [(g) => { g.photoRatio = 1.35; }, (g) => { g.photoRatio = 1.1; g.level.mirrorSize = 0.35; }, (g) => { g.photoRatio = 0.95; g.level.mirrorOn = false; }];
export async function enter() { market.photo = true; }
