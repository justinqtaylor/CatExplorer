// The recorded songs. A level says which ones belong to which of its places, and where the cat is right now:
//
//   level.songs = { base: 'farm', places: { farm: [SONG, SONG], barn: [SONG] }, at: (player) => 'barn', loud: () => 1 }
//
// `base`: the place she is in when she is in no other one, out in the open. `at` may also answer null: then no song belongs there, and the tunes the game makes by itself (music.js) are heard as before.
// There is always some music, unless it is switched off in the menu: one song follows the other after a breath, over and over, and on the pause screen as well. `loud`: how much of it there is, from 0 to 1, for a storm or a silence. `pan`: from which side it comes, -1 to 1, and `breath`: how long it is quiet between two songs, if somebody plays them who can be seen. Songs are in the `songs.js` of each level, and what they are is on the credits page (credits.js).
//
// What it sounds like when she goes from one place to another:
//   - Nothing changes before she has stayed for a moment, and a little longer when she goes out, so that running in and out of a barn is not heard.
//   - The old song gets softer and duller, as if one were walking away from it. Two songs in two keys never play over each other: the next one begins when almost nothing is left of the first.
//   - If she comes back soon, the song goes on where it was, from the beat before it, and not from its beginning.
//   - Between two levels, while the next one loads, the song it begins with is there already, or the last one goes on: see carry().
//   - While somebody speaks it steps back, on the pause screen it is heard as if through a wall, and when there is something to listen for (audio.hark) it goes away.
//
// The songs have a sound system of their own beside the one in audio.js, because that one stops on the pause screen. They are played while they load, so nobody waits for them.

import { clamp, damp } from './util.js';

/** All songs are brought to the same loudness. Seconds: how long one takes to go and to come back in, and for how long one remembers where it was. How long nothing plays between two songs. */
const LOUD = -21.5, OUT = 3.4, BACK = 2.6, SOON = 160, BREATH = 0.7, KEEP = 'catexplorer.song';

export class Soundtrack {
  constructor(audio) { this.audio = audio; this.decks = []; this.t = 0; this.place = this.asked = undefined; this.since = 0; this.now = null; this.rest = {}; this.turn = {}; this.left = new Map(); this.fails = 0; this.bus = 0; this.dull = 1; document.addEventListener('visibilitychange', () => this.#hidden(document.hidden)); }
  /** Has to be called while a click or a key is being handled: before that no browser lets anything be heard, and some of them want to see it for every single player. */
  unlock() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext({ latencyHint: 'playback' })); this.wall = c.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.frequency.value = 20000; this.out = c.createGain(); this.out.gain.value = 0; this.side = c.createStereoPanner?.() || c.createGain(); this.wall.connect(this.side).connect(this.out).connect(c.destination);
      for (let i = 0; i < 3; i++) { const el = document.createElement('audio'), air = c.createBiquadFilter(), gain = c.createGain(); el.preload = 'auto'; air.type = 'lowpass'; air.frequency.value = 20000; gain.gain.value = 0; c.createMediaElementSource(el).connect(air).connect(gain).connect(this.wall); this.decks.push({ el, air, gain, song: null, g: 0, to: 0, soft: true }); }
    }
    this.ctx.resume(); for (const d of this.decks) { if (d.song) { this.#play(d); continue; } d.el.src = silence(); d.el.play().then(() => { if (!d.song) d.el.pause(); }).catch(() => {}); }
  }
  #play(d) { d.el.play().catch((e) => { if (e.name !== 'NotAllowedError' || this.waits) return; this.waits = true; const go = () => { removeEventListener('pointerdown', go); removeEventListener('keydown', go); this.waits = false; this.unlock(); }; addEventListener('pointerdown', go); addEventListener('keydown', go); }); }
  /** Another window is in front: it fades and stops, and goes on when one is back */
  #hidden(on) { const c = this.ctx; if (!c) return; if (on) { this.out.gain.cancelScheduledValues(c.currentTime); this.out.gain.setTargetAtTime(0, c.currentTime, 0.2); this.bus = 0; setTimeout(() => { if (document.hidden) for (const d of this.decks) d.el.pause(); }, 900); } else for (const d of this.decks) if (d.song) this.#play(d); }
  /** The first of the songs of this place that is next. One marked `once` is only heard at the very beginning. */
  #next(place, list) {
    const n = this.turn[place] || 0, once = list.filter((s) => s.once), more = list.filter((s) => !s.once), song = n < once.length ? once[n] : (more.length ? more : list)[(n - once.length) % (more.length || list.length)], was = this.left.get(song); let at = song.start;
    if (was && this.t - was.t < SOON) for (const m of song.marks) if (m < was.at - 0.2) at = m; this.left.delete(song); this.#begin(song, at);
  }
  #begin(song, at) {
    let d = this.decks.find((k) => k.song === song); if (d) { d.to = 1; this.now = d; return; } /* it had not quite gone yet */ d = this.decks.reduce((a, b) => (b.g < a.g ? b : a)); d.song = song; d.g = 0; d.to = 1; d.done = false; d.soft = at > song.start; d.level = clamp(10 ** ((LOUD - song.lufs) / 20), 0.1, 1.5); d.el.src = song.file; d.el.currentTime = at; this.#play(d); this.now = d;
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: song.name, artist: song.artist, album: 'CatExplorer' }); } catch { /* only for the small player some computers show */ }
  }
  /** She is somewhere else now */
  #go(place, places) {
    const d = this.now, was = this.place; this.place = place; if (!d) return; if (place && places[place]?.includes(d.song)) return; const at = d.el.currentTime; if (at > d.song.end - 15) this.#ended(was, true); else { this.left.set(d.song, { at, t: this.t }); d.to = 0; this.now = null; }
  }
  /** `short`: it was not quite over yet, or could not be played */
  #ended(place, short) { this.turn[place] = (this.turn[place] || 0) + 1; this.rest[place] = this.t + (this.breath ?? BREATH); if (this.now) { this.now.to = 0; this.now.done = !short; } this.now = null; }
  /** She leaves for another level: the page is loaded afresh, so what is playing is written down */
  leave() { const d = this.now || this.decks.find((k) => k.song); if (d) this.last = { name: d.song.name, at: d.el.currentTime }; try { if (this.last) sessionStorage.setItem(KEEP, JSON.stringify(this.last)); } catch { /* then it is quiet while the level loads */ } }
  /** While a level loads: `first` is the song it begins with, and simply goes on when it is there. A level without one has the last song of the level before, from `all`. No browser plays anything before the first click on a page it does not know yet; then it begins with that click. */
  carry(first, all, or, Calm) {
    let was = null; try { was = JSON.parse(sessionStorage.getItem(KEEP)); } catch { /* none */ } const song = first || all.find((s) => s.name === was?.name) || or; if (!song && Calm) try { sessionStorage.removeItem(KEEP); } catch { /* the same */ } if (!song && !Calm) return; if (!song) { this.load = { songs: { places: {}, at: () => null } }; this.unlock(); this.#calm(Calm); this.#beat(); return; } if (was?.name === song.name && Number.isFinite(was.at)) this.left.set(song, { at: was.at, t: this.t }); this.last = was;
    this.load = { songs: { base: 'load', places: { load: [song] }, at: () => 'load' } }; this.unlock(); this.#beat();
  }
  #beat() {
    let t = performance.now(); this.beat = setInterval(() => { const n = performance.now(); this.update(Math.min(0.25, (n - t) / 1000), { level: this.load, state: 'loading' }); t = n; }, 80); /* the game itself does not run yet */
  }
  /** Chords instead of a song, until the level plays its own music */
  #calm(Calm) {
    const c = this.ctx, G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, n = c.sampleRate * 3, room = c.createConvolver(), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-i / n) * 6); }
    room.buffer = b; const all = G(0, this.wall), out = G(1, all); room.connect(G(0.5, all)); this.lull = { all, music: new Calm(c, out, room) };
  }
  /** With every picture, on the pause screen as well. `speaks`: somebody is talking. `dark`: the picture is fading out, she is about to be somewhere else */
  update(dt, { level, player, state, speaks, dark }) {
    const A = this.audio, S = level.songs, c = this.ctx; this.t += dt; if (this.beat && state !== 'loading') { clearInterval(this.beat); this.beat = 0; } const play = state === 'play' || state === 'dialog' || state === 'cutscene' || state === 'snap', on = !!S && A.music; this.places = S?.places; this.breath = S?.breath; /* somebody who plays in front of her takes longer between two songs */ this.side?.pan?.setTargetAtTime(play ? S?.pan?.() || 0 : 0, c?.currentTime ?? 0, 0.1);
    const at = !S ? null : play ? S.at(player) : state === 'pause' ? this.asked : S.base ?? this.asked; /* before it begins, the song from the loading screen stays */ if (at !== this.asked) { this.asked = at; this.since = 0; } else this.since += dt; if (at !== this.place && (this.place === undefined || this.since > (at === S?.base || at === null ? 2.6 : 1.1))) this.#go(at, S?.places || {});
    A.own = !!S && this.fails < 3 && ((this.place !== null && this.place !== undefined) || this.decks.some((k) => k.song && k.g > 0.4)); /* if the songs do not load, the old tunes are there again */ if (play && !this.plays && this.now?.el.paused) this.#play(this.now); /* somebody has stopped it with a key of the computer */ this.plays = play; if (!c || document.hidden) return;
    if (this.lull) { const L = this.lull; if (play && !L.gone) { L.gone = this.t; L.music.end(); } else if (!L.gone && A.music && c.state === 'running') L.music.schedule(c.currentTime + 0.9); L.all.gain.setTargetAtTime(A.music && !L.gone ? 0.62 : 0, c.currentTime, L.gone ? 1.1 : 0.3); if (L.gone && this.t - L.gone > 7) { L.all.disconnect(); this.lull = null; } }
    const list = S?.places?.[this.place] || (this.place === 'load' ? this.load.songs.places.load : null), d = this.now; if (d && !on) { this.left.set(d.song, { at: d.el.currentTime, t: this.t }); d.to = 0; this.now = null; } else if (d) { if (d.el.currentTime >= d.song.end || d.el.ended) this.#ended(this.place); else if (d.el.error) { this.fails++; this.#ended(this.place, true); } } else if (on && list?.length && this.t > (this.rest[this.place] || 0) && this.decks.every((k) => k.g < 0.3)) this.#next(this.place, list);
    for (const k of this.decks) {
      if (!k.song) continue; const v = k.to > k.g ? 1 / (k.soft ? BACK : 0.25) : -1 / (k.done ? 0.5 : OUT); k.g = clamp(k.g + v * dt, Math.min(k.g, k.to), Math.max(k.g, k.to)); const g = Math.sin((k.g * Math.PI) / 2) ** (k.to ? 1 : 1.6) * k.level, f = k.to && !k.soft ? 20000 : 700 * 28 ** k.g; k.gain.gain.setTargetAtTime(g, c.currentTime, 0.03); k.air.frequency.setTargetAtTime(f, c.currentTime, 0.05); if (!k.to && k.g <= 0) { k.el.pause(); k.song = null; k.soft = true; }
    }
    const pause = state === 'pause', want = A.volume * A.part * (A.staged || dark ? 0 : Math.min(play ? A.room : 1, speaks ? 0.62 : 1) * (S?.loud?.() ?? 1) * (pause ? 0.5 : 1)); this.bus = damp(this.bus, want, want < this.bus ? 3.2 : 1.6, dt); this.out.gain.setTargetAtTime(this.bus, c.currentTime, 0.03); this.dull = damp(this.dull, pause ? 0 : 1, 5, dt); this.wall.frequency.setTargetAtTime(850 * 23.5 ** this.dull, c.currentTime, 0.03);
  }
}
let quiet; /** A twentieth of a second of nothing */
function silence() { if (quiet) return quiet; const n = 2205, b = new DataView(new ArrayBuffer(44 + n * 2)), w = (at, s) => { for (let i = 0; i < s.length; i++) b.setUint8(at + i, s.charCodeAt(i)); }; w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 44100, true); b.setUint32(28, 88200, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 2, true); return (quiet = URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); }
