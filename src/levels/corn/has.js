import { recall } from '../../core/pockets.js';

// Whoever has made friends with somebody on Salt Cay and brought it out onto the island finds it beside her in other levels as well. For everybody else nothing of it is loaded.

/** Does it go with her? What is kept is where it stands on Salt Cay, or `in` as long as it has not come out yet, see beach/corn/index.js. It is only read here. */
const goes = (game) => { if (!game.awards.has('corn')) return false; const [at] = recall('catexplorer_corn').filter(Boolean); return !!at && at !== 'in'; };
/** At the end of build(). `load`: gives back the file with the rules of the level. */
export async function bring(level, load) { if (goes(level.game)) try { level.toys.push(new (await load()).default(level)); } catch (e) { console.warn('It stays on Salt Cay today:', e.message); } }
