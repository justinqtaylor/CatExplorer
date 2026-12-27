// The switch for the Photo picture: real scanned surfaces and saved light. Everything heavy sits in index.js next door and is only fetched when it is used,
// so a laptop that plays without it never downloads any of it. The level code asks this object what to do.
export const photo = { on: false, glsl: null, ground: null, town: null, leaves: null, beasts: null, light: null, shadows: 4096, uniforms: {} };
/** A part of a Kit that has a scanned twin: `build` makes it in Kit k, and in Photo the scan called `name` takes its place at every spot of `list` ([x, y, z, turn, size] in the measures of k). See things.js. */
export const scanned = (level, k, name, list, build, o) => (photo.on && name ? photo.things.inKit(level, k, name, list, build, o) : build(k));
