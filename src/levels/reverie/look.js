// The Photo picture of the void: sharper, and more grains in every memory. The light is the same in every setting.
export const dream = { photo: false };
export const able = (r) => r.capabilities.isWebGL2;
export const ease = [(g) => { g.photoRatio = 1.35; }, (g) => { g.photoRatio = 1.1; }, (g) => { g.photoRatio = 0.95; }];
export async function enter() { dream.photo = true; }
