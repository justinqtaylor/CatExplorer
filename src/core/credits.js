// Who made what: a page of the menu. Every recorded song in the game has to be here. They are taken from the `songs.js` of the levels, so a new one appears by itself.
import * as farm from '../levels/farm/songs.js';
import * as alps from '../levels/alps/songs.js';
import * as beach from '../levels/beach/songs.js';
import * as market from '../levels/market/songs.js';
import * as dive from '../levels/beach/dive/songs.js';
import * as space from '../levels/space/songs.js';
import * as planet from '../levels/planet/songs.js';
import { ReverieMusic } from '../levels/reverie/music.js';
import * as under from '../levels/beach/dive/sources.js';

/** `text` stands under the name. What is not by a friend is from the Free Music Archive, and says under which license */
const ARTISTS = {
  jake: { name: 'Jake Wildwood', text: 'With many thanks, and with his permission' },
  midair: { name: 'Mid-Air Machine', text: 'From the <a href="https://freemusicarchive.org/music/Ask%20Again/">Free Music Archive</a>, under the license <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. The recording is unchanged' },
  holizna: { name: 'HoliznaCC0', text: 'From the <a href="https://freemusicarchive.org/music/holiznacc0/">Free Music Archive</a>, given to everybody under <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>' },
};
/** [id of the level, its songs] */
export const LISTS = [['farm', farm], ['alps', alps], ['beach', beach], ['beach', dive], ['market', market], ['ship', space], ['ship', planet]];
/** What is heard while a level loads: the song it begins with, if it has one, and all there are */
const FIRST = { farm: farm.MORNING, alps: alps.GOLDEN, market: market.SANTIVO, space: space.SUNNY, planet: planet.CRASH };
/** For those without one, if no other has been playing before */
const ELSE = { beach: alps.GOLDEN };
/** These make their own music. While they load the wide chords of the white are heard (reverie/music.js), and never a song from another level; only one from out in space goes on */
const CALM = { reverie: ReverieMusic, ship: ReverieMusic };
export const opening = (id) => [FIRST[id], LISTS.filter(([l]) => !CALM[id] || l === 'ship').flatMap(([, l]) => Object.values(l)), ELSE[id], CALM[id]];
/** More works by others, in places that are a surprise: { SECRET, TEXT }. They are shown to those who have found the place */
export const MORE = [under];

const sk = (id, name) => `<a href="https://sketchfab.com/3d-models/${id}">${name}</a>`;
/** Everything else that somebody made and gave away. The full lists are in public/photo/things/LICENSE.txt, public/photo/people/LICENSE.txt and the folders called data */
const OTHERS = `Most surfaces and many things in the Photo setting are from <a href="https://polyhaven.com">Poly Haven</a> and <a href="https://ambientcg.com">ambientCG</a> (CC0). Many of the people are made from the <a href="https://github.com/microsoft/Microsoft-Rocketbox">Microsoft Rocketbox</a> library (MIT). From Sketchfab, and changed for the game (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>): ${sk('3858726afd4444b88952049d1c68e2fa', 'the conch')} by Kathrin&amp;Christian, ${sk('afe3221922ef4bdbb0cb25a2656e1afb', 'the coconut')} by matousekfoto, ${sk('bcda7ff91d73417f9ec43aa6849f7a64', 'the cooler')} by Caboose3d, ${sk('05e73047c10c4e2bb99f19878436074a', 'the driftwood')} by nick_clicks and ${sk('5fd13a5303af4f3bbbba993dad35f788', 'the golf cart')} by maxdragonn. The houses round the square of the Christmas market stand where they do on the map. Map data: <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>.`;

/** What a song says about its place waits until she has been to that level. If the place is a surprise (`secret`: an achievement or a note), it waits until she has found it, and a song whose name would give it away (`hides`) is not listed before that */
const found = (G, s) => !s.secret || G.awards.has(s.secret) || G.noted?.(s.secret), row = (s, been) => `<li><b>${s.name}</b>${been ? `<span>${s.where}</span>` : ''}</li>`;
export const credits = {
  id: 'credits', name: 'Credits',
  html(G) {
    const all = LISTS.flatMap(([id, L]) => Object.values(L).filter((s) => !s.hides || found(G, s)).map((s) => ({ s, been: G.reached.has(id) && found(G, s) })));
    return `<h3>Songs</h3><div class="makers">${Object.entries(ARTISTS).map(([k, a]) => { const mine = all.filter((x) => x.s.by === k); return mine.length ? `<section><h4>${a.name}</h4><p class="small">${a.text}</p><ul>${mine.map((x) => row(x.s, x.been)).join('')}</ul></section>` : ''; }).join('')}</div><h3>Pictures, models and maps</h3><p class="small">${OTHERS}</p>${MORE.filter((m) => found(G, { secret: m.SECRET })).map((m) => `<p class="small">${m.TEXT}</p>`).join('')}`;
  },
  wire(el) { for (const a of el.querySelectorAll('a')) { a.target = '_blank'; a.rel = 'noopener'; } },
};
