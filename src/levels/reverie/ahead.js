// The ship takes long to open. While she is thinking there is nothing else to do for the network, so everything the ship is going to ask for is fetched now, one thing after another and after everything that is needed here. Nothing is done with it: it only has to lie in the browser's cache.

const FILES = import.meta.glob(['../ship/data/*.{bin,avif,png}', '../ship/people/*.{bin,avif}'], { eager: true, query: '?url', import: 'default' });
/** Rain on the big window: only if somebody asks for it */
const LATER = /pond\.avif$/;

export async function ahead(photo) {
  if (navigator.connection?.saveData) return; const half = (k) => k.replace(/people\/(\w+_[cn]\.avif)$/, 'people/m_$1'); /* without Photo the people have pictures of half the size */
  const list = Object.entries(FILES).filter(([k, u]) => !u.startsWith('data:') && !LATER.test(k) && (photo ? !/\/m_/.test(k) : half(k) === k || !FILES[half(k)])).sort(([a], [b]) => /ship\.bin$/.test(b) - /ship\.bin$/.test(a)), n = list.length;
  const work = async () => { for (let f; (f = list.shift()); ) try { await (await fetch(f[1], { priority: 'low' })).blob(); } catch { /* then the ship fetches it itself */ } };
  await Promise.all([work(), work(), work()]); return n;
}
