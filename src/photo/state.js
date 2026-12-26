// The switch for the Photo picture: real scanned surfaces and saved light. Everything heavy sits in index.js next door and is only fetched when it is used,
// so a laptop that plays without it never downloads any of it. The level code asks this object what to do.
export const photo = { on: false, glsl: null, ground: null, town: null, leaves: null, light: null, shadows: 4096, uniforms: {} };
