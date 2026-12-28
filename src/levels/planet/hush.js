const $ = (id) => document.getElementById(id);

/**
 * For the few minutes in which something is said that matters, everything else waits: the line at the top, the notices in the corner, the quest under them, the marks, and the voices of the animals.
 * Nothing gets lost. What wanted to be shown in the meantime comes afterwards. Her own voice and those of people can always be heard, and F still shows what is near.
 */
export class Hush {
  constructor(level) {
    this.level = level; this.on = false; this.t = 0; const A = level.game.audio, voice = A.voice.bind(A), hiss = A.hiss.bind(A); let own = false, lost = -1;
    for (const k of ['meow', 'trill', 'murmur']) { const f = A[k].bind(A); A[k] = (...o) => { const was = own; own = true; const r = f(...o); own = was; return r; }; } A.voice = (o) => { if (!this.on || own) voice(o); else lost = level.time; }; A.hiss = (o) => { if (!this.on || lost !== level.time) hiss(o); }; /* the breath that goes with a bark */
  }
  update(dt, want) {
    const G = this.level.game, H = G.hud; if (want) { if (!this.on) this.#begin(H); this.t = 1.5; } else if (!this.on) return; else if (G.pending > 0 || G.state === 'cutscene') { if (G.state === 'cutscene') H.hints.length = 0; /* they are out of date now */ } else if ((this.t -= dt) <= 0) { this.on = false; H.hintT = Math.min(H.hintT, 0.01); this.#veil(false); return; }
    H.medal.t = 0.5; H.hintT = 0.1; H.hintAge = 0; for (const k of H.hints) k.t = 7; this.#veil(H.senseT <= 0);
  }
  #begin(H) { this.on = true; const e = $('hint'); if (H.hintT > 0 && H.hintAge < 2.8 && e.classList.contains('on')) H.hints.unshift({ text: e.textContent, secs: 5, t: 7 }); e.classList.remove('on'); $('markers').style.transition = 'opacity .4s'; }
  #veil(on) { for (const [id, o] of [['task', this.on], ['markers', on]]) { const v = o ? '0' : '', s = $(id).style; if (s.opacity !== v) s.opacity = v; } }
}
