import { smooth } from '../../core/util.js';
import { V, flat } from './isle/base.js';
import { Chat, Stay, portrait } from './reeftoys.js';
import { BAR } from './town/willy.js';

// The man in the blue shirt at Willy's Place has had a few, and there is something he tells to everybody. What he says happened to him does happen on this island, but he has no idea what it was, and he doesn't say where. The things to do at the bar are in willytoys.js, and he is made there too.

const BOARDS = '<stop offset="0" stop-color="#7fb67c"/><stop offset=".6" stop-color="#6ca56a"/><stop offset=".61" stop-color="#5b3a26"/><stop offset="1" stop-color="#4c301f"/>';
/** A high forehead, red cheeks, and lids that are half closed. */
const PIC = portrait('wlt', { sky: BOARDS, skin: ['#8a5a40', '#744732', '#51301f'], hair: '#1a120d', shirt: '#2f4a78', print: '#8fb0d8', hat: 'none' }).replace('</g><ellipse cx="50" cy="60" rx="41" ry="51" fill="none"', '<ellipse cx="50" cy="43.500" rx="13.500" ry="9.500" fill="url(#wlts)"/><g fill="#c4553f" opacity=".42"><ellipse cx="39.5" cy="66" rx="4.200" ry="2.800"/><ellipse cx="60.500" cy="66" rx="4.200" ry="2.800"/><ellipse cx="50" cy="67" rx="2.600" ry="1.800"/></g><g fill="#744732"><path d="M39.600 58.700c0-3.400 6.800-3.400 6.800 0z"/><path d="M53.600 58.700c0-3.400 6.800-3.400 6.800 0z"/></g></g><ellipse cx="50" cy="60" rx="41" ry="51" fill="none"');
const CALL = 'Hey, cat! Come and sit here, I want to tell you something.', FIRST = 'You know what happened to me once?', AGAIN = ['Did I ever tell you about the rainbows?', 'Hey, I know you! Did I tell you about the rainbows?'];
const STORY = ['I was walking home from here one night, and I got lost, way over on the other side of the island.', 'So I’m standing there in the bushes, and I start seeing rainbows. I mean it, rainbows, in the middle of the night.', 'And then I could only see white. Everything was white, wherever I looked.', 'The next thing I know, I’m lying on the ground, and I’ve still got my glass in my hand.'];
const tmp = new V();

export class Tipsy extends Stay {
  exit = 'Hop down';
  /** `man`: who he is, made by the round counter. */
  constructor(level, S, man) {
    const [x, z] = BAR.free[0]; super(level, 'willy', S, x, z, BAR.stool); this.man = man; this.spot = this.w(x, BAR.stool + 0.002, z); this.chat = new Chat(this.game, 'The man in the blue shirt', 96, PIC, man); this.t0 = 0; this.hic = 5; this.jerk = 9; this.n = 0; this.near = 0;
    const [mx, mz] = BAR.guests[1]; this.turn = S.at.yaw + Math.atan2(mx - x, mz - z); this.cam = { yaw: S.at.yaw + 1.18, pitch: 0.10, dist: 2.6, look: this.w((x + mx) / 2, BAR.stool + 0.1, (z + mz) / 2 + 0.05) };
  }
  target(p) { return this.rest > 0 || !p.grounded || p.model.held || flat(p.pos, this.spot) > 1.5 || Math.abs(p.pos.y - this.spot.y) > 1 ? null : { pos: this.man.head, label: 'Listen to the man in the blue shirt', range: 2.4, act: () => { this.go(p, this.spot, this.turn, 'sit'); this.view = this.cam; this.over = false; const G = this.game, heard = G.noted('wil_rain'); this.chat.start([heard ? AGAIN[this.n++ % AGAIN.length] : FIRST, ...STORY, () => { G.note('wil_rain'); p.happy = 2; return 0.1; }], () => { this.over = true; }); } }; }
  control(dt, p, input, mv) { const there = this.settle(p, dt); p.gaze = this.man.head; if (!there) return true; if (this.t > 0.7) { this.chat.update(dt); if (input.hit('act')) this.chat.click(); } return !(this.over || this.leaving(input, mv)); }
  released(p) { super.released(p); this.chat.stop(); }
  update(dt) {
    this.rest -= dt; this.t0 += dt; const p = this.cat, G = this.game, m = this.man, d = this.far, t = this.t0, talks = m.talk > 0; this.chat.gone(dt, d); if (d > 30) return;
    // He is never quite still, and every now and then he hiccups
    this.jerk += dt; if ((this.hic -= dt) < 0 && !(talks && this.chat.age < 1)) { this.hic = 5 + Math.random() * 8; this.jerk = 0; if (d < 12 && G.state !== 'pause') { const f = 190 + Math.random() * 30; G.audio.voice({ pitch: [f, f * 1.9, f * 1.5], form1: [420, 620, 500], form2: [1300, 1700, 1500], t: 0.085, g: 0.085 * smooth(12, 2, d) }); } }
    const jolt = Math.exp(-this.jerk * 9) * Math.sin(Math.min(this.jerk * 30, Math.PI)); m.sway = Math.sin(t * 0.83) * 0.055 + Math.sin(t * 0.37 + 1) * 0.04; m.nod = 0.05 + 0.05 * Math.sin(t * 0.55) - 0.2 * jolt;
    // He calls her over, once, when she has been about for a moment and nobody else is talking
    this.near = d < 4.5 && !p.host && G.state === 'play' && !G.hud.open && (this.boss ||= this.level.toys.find((t) => t.keeper))?.hailed ? this.near + dt : 0; if (this.near > 5 /* the man behind the counter says hello first */ && !this.asked && !G.noted('wil_rain') && !(this.level.quiet > 1.4)) { this.asked = true; this.chat.call(CALL); }
  }
}
