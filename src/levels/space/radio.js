import { medal } from '../ship/cameos.js';

/** What comes out of the loudspeaker in the cabin. One after the other, and nothing has to be clicked away: she is flying */
const HORN = medal('#4a5560', '<path d="M34 50h10l14-12v36L44 62H34z" fill="#efe6d0"/><path d="M65 46c4 5 4 15 0 20M72 40c7 9 7 23 0 32" stroke="#efe6d0" stroke-width="4" fill="none" stroke-linecap="round"/>');
/** What the dish hears */
export const MAIL = medal('#7a4a3a', '<path d="M24 42h52v36H24z" fill="#f3ead2"/><path d="M24 42l26 21 26-21M24 78l19-20M76 78L57 58" stroke="#8b7a5c" stroke-width="2.4" fill="none"/>');
const VOICE = { 'Captain Okoro': 172, Noor: 220, Juno: 262, Ines: 196, Tomek: 104, Renzo: 124, 'The galley': 124, Hana: 214, Matti: 132, Dario: 110, 'The garden': 214, 'The captain': 172, 'The man with the mug': 96 };

export class Radio {
  constructor(level) { this.level = level; this.list = []; this.t = 0; document.getElementById('hud').classList.add('radio'); }
  get game() { return this.level.game; }
  get busy() { return this.t > 0 || this.list.length > 0; }
  /** lines: [who, text] or a number of seconds in which nobody says anything */
  say(...lines) { this.list.push(...lines); }
  update(dt) {
    if ((this.t -= dt) > 0 || !this.list.length) return; const x = this.list.shift(); if (typeof x === 'number') { this.t = x; return; } if (typeof x === 'function') { x(); return; } const [who, text] = x, G = this.game, A = G.audio; if (VOICE[who]) A.hiss?.({ f0: 2400, f1: 1500, t: 0.12, g: 0.03, q: 1.4 }); const w = VOICE[who] ? A.murmur(text, VOICE[who], true) : 0, secs = Math.max(2.4, (w || text.length * 0.055) + 1.4); G.hud.say(who, text, secs, { portrait: HORN }); this.who = who; this.t = secs + 0.25;
  }
}
