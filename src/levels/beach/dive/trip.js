import { diveQuests } from './begun.js';
import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../../core/util.js';
import { Islander } from '../../../entities/islander.js';
import { HIGH, WIDE, makeBubble } from '../../../entities/bubble.js';
import { Toy } from '../../toy.js';
import { Chat } from '../reeftoys.js';
import { SEA } from '../layout.js';
import { Crew } from './crew.js';
import { pace, soon } from './pace.js';
import { BACK, OUT, Ride } from './ride.js';
import { Spots } from './spots.js';

// Out on the dive boat. The man at Salt Cay Divers has always wanted to take her along and never could (diverstoys.js). Now she has air of her own: he sees it, goes ahead to his boat, and takes her out to the reef.
// She sits beside him on the roof, goes over the side, and comes back up to him. After the first time she can go under by herself as well (spots.js), and he takes her out as often as she likes.
// This is only there for a cat that has the air for it, see levels/beach/index.js, so nobody else ever sees a word of it.

const V = THREE.Vector3, v = new V(), w = new V(), DARK = '#0a2a3a', WATER = '#0a3c56', HALF = Math.PI / 2, any = (l) => l[Math.floor(Math.random() * l.length)];
const SAY = {
  // She has been here before, or not
  hello: ['Hello again, come and sit down.'], stranger: ['A visitor, how nice! Most people only come for the tanks.', ['I have a boat, and I\u2019d love to take you out for a dive. But I\u2019ve got nothing here that lets a cat breathe under water.', 'Show him']], sees: [['Wait, what\u2019s that you\u2019ve got there?', 'Show him']],
  wow: ['There\u2019s air in there, all around you!', ['I\u2019ve been diving for thirty years, and I\u2019ve never seen anything like it. You could breathe down there with that.', 'Meow']], go: 'Then let\u2019s go! My boat is at the end of Deane\u2019s Dock, so you go ahead and I\u2019ll be right there.', wait: ['You go ahead to the boat, and I\u2019ll be right there.'], more: ['If you want to go out again, just come to the boat. I\u2019ll be there before you are.'],
  board: 'There you are! Hop on, and we\u2019ll go.', off: 'Hold on tight.', town: 'Look back, you can see the whole town.', sea: ['It\u2019s so clear today. You can see the bottom from up here.', 'The wind is with us today.', 'The reef begins where the water gets darker.'],
  there: ['Here we are, with the reef right below us.', ['There\u2019s an old anchor at the end of my line. I lost a yellow glove down there. If you see it, would you bring it up?', 'Meow'], 'Take all the time you want, I\u2019m not going anywhere.'], here: 'Here we are again, so take your time.',
  glove: ['My glove! I never thought I\u2019d see it again, thank you.'], saw: { dleap: 'I saw a young whale jump just now, and something round came up beside it. That was you?', dknot: 'You got a turtle out of an old rope? I take them off the reef whenever I find one, and there are always more.', dcalf: 'You\u2019ve met the whales? In thirty years that has happened to me twice.', ddolphin: 'So the dolphins came to see you, too. I could hear them from up here.', dturtle: 'That turtle swam along with you? It doesn\u2019t do that for everybody.', dplane: 'So you\u2019ve found the plane. There\u2019s still one seat left in it, isn\u2019t there?', squid: 'The squid came to look at you? They change color while they\u2019re making up their minds.', moray: 'So you\u2019ve met the one under the stones. It isn\u2019t angry, it only opens its mouth to breathe.', deels: 'The eels came out for you? Then you must have been very quiet.', dclean: 'Look at you, all clean. The little fish did that, didn\u2019t they?' }, back: ['Well, isn\u2019t it beautiful down there?', 'There you are, how was it?', 'Welcome back, you were gone for quite a while.'],
  meow: ['I know, it\u2019s always like this out here.', 'That\u2019s what I think, too.', 'You\u2019re good company.'], home: 'Nobody is going to believe me.', homes: ['That was a good day.', 'Next time I\u2019ll bring something to eat.', 'You sleep well after a day out here.'],
  none: 'We can come back out here any time you like.', another: 'Another time, then, and I\u2019ll be right here.',
  thanks: 'I haven\u2019t had a day like this in years. Thank you for coming with me.', free: 'You know how it\u2019s done now. You can go under from the end of this dock too, or off the beach in front of the town.', bye: 'And whenever you want to go out with me, I\u2019ll be right here.', byes: ['Thanks for coming along, and see you next time.', 'It\u2019s much nicer with you on board.', 'Any time you like.'],
};

/** All of it: the trip, and the places where she can go under by herself afterwards. */
export const diveToys = (level) => { const him = level.toys.find((t) => t.id === 'divers' && t.man); return level.diveboat && him ? [new Trip(level, him), new Spots(level)] : []; };

class Trip extends Toy {
  constructor(level, him) {
    super(level, 'divers'); const B = (this.boat = level.diveboat), G = this.game, look = him.man.look; this.him = him; this.t = 0; this.ride = new Ride(level, B); this.aboard = false; this.leg = null; this.seat = new V(); this.head = new V();
    // The same man once more, up at the wheel. Only one of the two is there at any time
    const m = (this.man = { g: new Islander(level.env, look, 'drive'), look, talk: 0 }), s = look.size; m.g.group.position.set(B.helm.x, B.helm.y - 0.39 * s + 0.012, B.helm.z); m.g.group.userData.noWall = true; m.g.group.visible = false; B.group.add((B.sitter = m.g.group)); this.hold = { at: [(B.wheel.at.x - B.helm.x) / s, (B.wheel.at.y - m.g.group.position.y) / s, (B.wheel.at.z - B.helm.z) / s], r: B.wheel.r / s, tilt: B.wheel.tilt, turn: 0 }; this.chat = new Chat(G, him.chat.name, him.chat.voice, him.chat.portrait, m);
    // While he is on the boat his bench is empty
    const target = him.target.bind(him), update = him.update.bind(him); him.target = (p) => (this.aboard ? null : target(p)); him.update = (dt) => { update(dt); if (this.aboard) him.man.g.group.visible = false; }; level.divers.ready = () => this.#ready();
    diveQuests(level); this.crew = new Crew(this); this.shell = new Shell(level); this.pat = [new V(), new V()]; this.aside = new V(); this.gaze = this.pet = 0; this.here = [{ pos: this.head, label: 'The man from the dive shop' }];
    level.log.add({ watch: true, id: 'd_trip', title: 'Out on the dive boat', from: 'The man from the dive shop', about: 'He has always wanted to show the reef to somebody like you. Now he can.', begun: () => G.noted('trip0'), done: () => G.noted('trip'), next: () => 'He\u2019s waiting on his boat, at the end of Deane\u2019s Dock', marks: () => [{ x: B.x, z: B.z, y: B.h + 4.2, near: 5, label: 'The dive boat' }] });
  }
  markers() { return this.aboard && !this.leg ? this.here : []; }

  // ---- At the shop
  #ready() {
    const G = this.game, D = this.level.divers; if (this.leg) return false; if (G.noted('trip')) { this.asked = !this.asked; return this.asked ? D.say(SAY.more) : false; } if (G.noted('trip0')) return D.say(SAY.wait);
    const show = () => { this.shell.show(4.6); G.audio.drip(1); return 1.3; }, him = this.him; return D.say([...(G.noted('divers') ? [...SAY.hello, ...SAY.sees] : SAY.stranger), show, () => { him.man.talk = 1; return 0.2; }, ...SAY.wow, SAY.go, () => { G.note('divers'); G.note('trip0'); return 0; }]);
  }
  /** He is where she needs him, and nobody sees him come or go. */
  #where() {
    if (this.leg) { this.was = null; return; } const G = this.game, B = this.boat, d = Math.hypot(this.cat.pos.x - B.x, this.cat.pos.z - B.z), want = G.noted('trip') ? d < (this.aboard ? 95 : 78) : G.noted('trip0'); if (want === this.aboard || this.cat.host === this.him) { (this.was ||= new V()).copy(this.cat.pos); return; } const far = this.was ? Math.hypot(this.cat.pos.x - this.was.x, this.cat.pos.z - this.was.z) : 99; (this.was ||= new V()).copy(this.cat.pos); if (G.state !== 'play' || far > 8 || (this.him.unseen(this.him.man.head, 3) && this.him.unseen(this.head, 3))) this.aboard = want;
  }

  // ---- On the boat
  target(p) {
    if (!this.aboard || this.leg || this.off || this.wait > 0 || p.host || !p.grounded || p.model.held) return null; const B = this.boat, on = B.holds(p.pos), q = B.local(p.pos, v); if (!on && (Math.abs(p.pos.y - SEA - 2.05) > 1 || Math.abs(q.x) > 4.6 || Math.abs(q.z) > 5.4)) return null;
    return { pos: on ? this.head : B.world(w.set(Math.sign(q.x) * 1.9, Math.max(1.3, q.y + 0.2), clamp(q.z, -4.9, 3.6)), this.edge ||= new V()), label: 'Go out on the boat', range: 9, act: () => this.#board(p), weight: on ? -1 : -0.6 };
  }
  #set(leg) { this.leg = leg; this.t = 0; this.told = 0; }
  #board(p) {
    const G = this.game; this.#set('board'); p.attach(this); G.audio.jump(); G.hud.fade(true, DARK); this.said = null; this.first = !G.noted('trip'); this.dives = 0; this.#alone(); if (!this.cast) { this.cast = true; this.man.g.group.traverse((o) => { if (o.isSkinnedMesh) soon(G, o, this.level.scene, o.material); }); } // his shadow, which nobody has seen yet
  }
  /** There is nothing else to click on out here. */
  #alone() { this.level.bestTarget = () => this.offer; this.#quiet(true); }
  /** No other quest calls her while she is out here. What is new or done is told afterwards. */
  #quiet(on) { const L = this.level, l = L.log; if (!l) return; if (!on) { delete l.update; return; } l.update = () => {}; L.beacon = null; this.game.hud.task(this.first ? { title: 'Out on the dive boat', next: 'He\u2019ll take you out to the reef and bring you back' } : null); }
  /** The world below is made while she walks to the boat, from the moment he has said that they will go, a few milliseconds in every picture (pace.js). When she goes somewhere else it lies still, and what is missing when she steps on board is made on the way out. */
  #make(dt, d) { const G = this.game; this.late = (this.late || 0) - dt; if (G.state !== 'play' || !(this.leg || (G.noted('trip') ? d < 45 : G.noted('trip0') && d < 170))) return; if (!this.making && this.late < 0) this.#prepare().catch(() => { this.late = 20; }); pace.frame(this.level.time); }
  #prepare() { return (this.making ||= (async () => { for (const o of this.ride.wake.all) soon(this.game, o, this.level.scene); const [{ Dive, fetchDive }, { Site, ladder, line }] = await Promise.all([import('./dive.js'), import('./site.js')]), D = (this.level.dive ||= new Dive(this.level)); if (!this.steps) { const m = (this.steps = new THREE.Mesh(ladder(), this.level.M.chrome)); m.castShadow = true; m.visible = !!this.hung; m.userData.noWall = true; const l = new THREE.Mesh(line(), this.level.M.rope); l.castShadow = true; l.userData.noWall = true; m.add(l); this.boat.group.add(m); } await D.build(); if (!this.site) { const s = await new Site(D).build(this.boat, await fetchDive()); await D.warm(s.group); this.site = s; } this.site.task = { title: 'Out on the dive boat', next: 'Look around. The way back is up, wherever you are' }; return D; })().catch((e) => { this.making = null; throw e; })); }
  /** The ladder and the line hang over the side only where she dives. It may come later than she does: whoever skips the ride is there before the files are. */
  #ladder(on) { this.hung = on; if (this.steps) this.steps.visible = on; }
  #sit(p) { const B = this.boat; B.world(B.beside, p.pos); p.vel.set(0, 0, 0); p.pose = 'sit'; p.hostSpeed = 0; p.grounded = true; }
  /** The view turns by itself as long as she does not look around: a is counted from the bow. */
  #film(dt, a, pitch = 0.16) { const r = this.game.rig; if (r.idle < 2.5) return; const d = wrapAngle(this.boat.yaw + a - r.yaw); this.pan = damp(this.pan || 0, clamp(d * 0.55, -0.34, 0.34), 1.6, dt); r.yaw += this.pan * dt; r.pitch = damp(r.pitch, pitch, 0.5, dt); }
  /** What Space does here. */
  get exit() { return this.word || ['Leave']; }
  control(dt, p, input) {
    const B = this.boat, G = this.game, t = (this.t += dt), click = input.hit('act'), space = input.hit('jump'); input.asked = false; this.offer = null; this.word = null; const say = (n, at, text) => { if (this.told === n && t > at) { this.told++; this.chat.call(text); } }, ask = (...x) => { this.word = x; input.asked = true; }; this.chat.update(dt); if (click && this.chat.on) this.chat.click(); if (input.hit('meow')) this.#answer(); this.gaze = Math.max(0, this.gaze - dt);
    switch (this.leg) {
      case 'board': if (t > 0.85) { B.castOff(); this.ride.start(OUT); this.#sit(p); p.yaw = B.yaw; G.rig.snap(p); G.rig.yaw = B.yaw + 2.45; G.rig.pitch = 0.2; this.pan = 0; this.crew.start('ride'); G.hud.fade(false, DARK); this.#set('out'); G.audio.whump(0.4); } return true;
      case 'out': case 'home': {
        const out = this.leg === 'out', on = this.ride.step(dt), u = this.ride.far; this.#sit(p); p.yaw = dampAngle(p.yaw, B.yaw + (out && u > 0.3 && u < 0.62 ? -2.3 : 0), 2.5, dt); this.#film(dt, out ? (u < 0.24 ? 2.45 : u < 0.7 ? 0.75 : 2.3) : u < 0.3 ? 2.3 : u < 0.72 ? 0.7 : 2.6);
        say(0, 1.2, out ? SAY.off : !this.dives ? SAY.none : this.first ? SAY.home : (this.pick ||= any(SAY.homes))); if (out && u > 0.33 && this.told === 1 && this.first) this.gaze = 4.4; if (out && u > 0.33) say(1, 0, this.first ? SAY.town : (this.pick ||= any(SAY.sea))); if (this.cut) { if ((this.cut -= dt) <= 0) { this.cut = 0; this.#arrive(p); } return true; }
        if (!on) { if (out) this.#there(); else this.#fadeTo(); return true; } if (t > 3) { ask('Click', 'Skip the ride'); if (click) this.#fadeTo(); } return true; }
      case 'there': {
        this.#sit(p); p.yaw = dampAngle(p.yaw, B.yaw + HALF * 0.8, 2, dt); this.#film(dt, 3.1, 0.2); this.#stroke(dt, p); if (this.chat.on) { ask('Leave'); if (space) { this.chat.stop(); this.#after(); } return true; }
        ask('Back to the dock'); if (this.t > 0.5) this.offer = { pos: this.head, label: this.dives ? 'Dive in again' : 'Dive in' }; if (space && t > 0.5) { this.#home(); G.audio.whump(0.4); } else if (click && this.offer && !this.clicked) { this.#set('jump'); this.from = B.beside.clone(); this.shell.show(9); this.crew.leap(); } this.clicked = false; return true; }
      case 'jump': this.#jump(dt, p, t); return true;
      case 'under': p.pose = 'float'; return true;
      case 'land': this.#sit(p); p.yaw = dampAngle(p.yaw, B.yaw - HALF * 0.7, 2, dt); this.#film(dt, 2.5, 0.2); if (this.chat.on) { ask('Leave'); if (space) { this.chat.stop(); this.#paid(); this.leg = 'done'; } return true; } if (this.leg !== 'done') return true; p.vel.set(0, 2.4, 0); return false;
    }
    if (this.leg === 'done') { p.vel.set(0, 2.4, 0); return false; } return true;
  }
  /** She meows, he looks at her and says something. Not while he is talking anyway, and not every time. */
  #answer() { const now = this.level.time; if (this.chat.on || this.chat.said > 0 || now < (this.heard || 0) || this.leg === 'board' || this.leg === 'jump') return; this.heard = now + 7; this.game.level.later(0.7, () => { if (!this.leg || this.leg === 'under' || this.leg === 'jump' || this.chat.on || this.chat.said > 0) return; this.n = ((this.n ?? Math.floor(Math.random() * 3)) + 1) % SAY.meow.length; this.chat.call(SAY.meow[this.n]); }); }
  /** While they lie there after a dive he strokes her back now and then, and she purrs. */
  #stroke(dt, p) {
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), m = this.man; this.since = (this.since || 0) + dt; const u = this.since - 2.6, on = this.leg === 'there' && this.dives > 0 && u > 0 && u % 17 < 5.2 && !(m.happy > 0); this.pet = on ? 1 : 0; p.model.purr = damp(p.model.purr || 0, this.pet, 3, dt); if (!on) return;
    this.pat[0].set(p.pos.x + s * 0.13, p.pos.y + 0.41, p.pos.z + c * 0.13); this.pat[1].set(p.pos.x - s * 0.02, p.pos.y + 0.3, p.pos.z - c * 0.02); p.happy = Math.max(p.happy, 1);
  }
  #home() { this.#set('home'); this.cat.model.purr = 0; this.pet = 0; this.pick = null; this.#ladder(false); this.ride.start(BACK); this.crew.back(); this.crew.go('ride'); }
  #fadeTo() { if (this.cut) return; this.cut = 0.85; this.game.hud.fade(true, DARK); }
  #arrive(p) { const B = this.boat, G = this.game, out = this.leg === 'out', W = out ? OUT : BACK; this.ride.halt(); this.ride.wake.clear(); if (out) { const e = W.getPointAt(1), a = W.getTangentAt(1); B.place(e.x, e.z, Math.atan2(a.x, a.z)); } else B.moor(); this.#sit(p); p.yaw = B.yaw; G.rig.snap(p); G.rig.yaw = B.yaw + (out ? 2.5 : 2.3); G.rig.pitch = 0.2; this.level.see(G.camera.position); this.crew.go(out ? 'rail' : 'near', true); G.hud.fade(false, DARK); if (out) this.#there(); else this.#land(); }
  #there() { this.#set('there'); this.#ladder(true); this.crew.go('rail'); if (this.first && !this.dives) this.chat.start(SAY.there, () => this.#after()); else this.chat.call(SAY.here); }
  /** After he has talked: what comes with the same click must not count for the next thing. */
  #after() { this.t = 0; this.clicked = true; }
  /** Over the open end of the roof, and off the side with a leap. */
  #jump(dt, p, t) {
    const B = this.boat, G = this.game, E = w.set(1.42, B.beside.y - 0.455, -3.42), y = B.yaw + HALF, r = G.rig; if (r.idle > 0.4) { const d = wrapAngle(y + Math.PI - 0.5 - r.yaw); this.pan = damp(this.pan || 0, clamp(d * 1.8, -1.3, 1.3), 5, dt); r.yaw += this.pan * dt; } r.pitch = Math.max(r.pitch, damp(r.pitch, t < 0.95 ? 0.2 : 0.8, 3, dt));
    if (t < 0.45) { const u = smooth(0, 0.45, t); v.lerpVectors(this.from, E, u); v.y += Math.sin(u * Math.PI) * 0.22; p.pose = 'rise'; } else if (t < 0.95) { v.copy(E); p.pose = 'stalk'; p.hostSpeed = 0; } else { const u = Math.min(1, (t - 0.95) / 0.95); v.set(E.x + u * 3.4, E.y + 3.4 * u - 6.35 * u * u, E.z - u * 0.3); p.pose = u < 0.45 ? 'rise' : 'fall'; if (!this.up) { this.up = true; this.hail = 2.2; G.audio.jump(); G.audio.trill(); } }
    B.world(v, p.pos); p.yaw = dampAngle(p.yaw, y, 9, dt); p.grounded = t < 0.95; if (t > 1.5 && this.told === 0) { this.told = 1; G.hud.fade(true, WATER); } if (t < 1.88) return; this.up = false; this.#set('under'); G.audio.splash(); G.particles.splash(w.copy(p.pos).setY(SEA + this.level.tide.y), 70); this.level.water.ripple(p.pos.x, p.pos.z, 1.6); this.#under(p);
  }
  async #under(p) {
    const G = this.game; pace.hurry(); /* she is waiting for it now */ try { const [D] = await Promise.all([this.#prepare(), new Promise((ok) => setTimeout(ok, 600))]); if (this.leg !== 'under' || p.host !== this) return; this.shell.hide(); this.dives++; this.had = this.#counts(); D.out = () => D.leave(() => this.#up()); D.enter(this.site); this.down = true; G.hud.fade(false, WATER); }
    catch (e) { console.warn('The water stays shut:', e); this.off = true; if (this.leg === 'under') { this.shell.hide(); this.#home(); G.hud.fade(false, WATER); } } pace.hurry(false);
  }
  #counts() { const o = {}; for (const a of this.level.activities) o[a.id] = a.got; return o; }
  /** Back beside him, wet. */
  #up() {
    const G = this.game, p = this.cat, now = this.#counts(), saw = Object.keys(SAY.saw).find((k) => ((now[k] || 0) > (this.had[k] || 0) || this.site.life.saw.has(k)) && k !== this.said); this.down = false; if (p.host) p.host = null; p.model.paddle = 0; p.attach(this); this.#set('there'); this.#sit(p); p.yaw = this.boat.yaw + 1; p.wet = 3; G.rig.snap(p); G.rig.yaw = this.boat.yaw + 2.6; G.rig.pitch = 0.2; this.level.see(G.camera.position); G.hud.fade(false, '#dff4fb'); G.audio.splash(); this.#alone(); this.crew.start('rail'); this.crew.back(); this.man.happy = 2.4; this.since = 0;
    const l = [], glove = this.site.taken && !G.noted('glove'); if (glove) l.push(...SAY.glove, () => { G.note('glove'); G.treat(6, 'He has his glove back', this.head); this.man.happy = 3; G.particles.hearts(v.copy(this.head).setY(this.head.y + 0.35), 4); return 0.7; }); if (saw) { this.said = saw; l.push(SAY.saw[saw]); } if (!l.length) l.push(any(SAY.back)); this.chat.start(l, () => this.#after()); if (glove) this.site.taken = false;
  }
  #land() { this.#set('land'); if (!this.dives) { this.chat.call(SAY.another); this.leg = 'done'; } else if (this.first) this.chat.start([SAY.thanks, () => { this.#paid(); return 0.9; }, SAY.free, SAY.bye], () => { this.leg = 'done'; }); else { this.#paid(); this.chat.call(any(SAY.byes)); this.leg = 'done'; } }
  /** Whoever has been down with him gets something for it, the first time a lot. */
  #paid() { const G = this.game; if (!this.dives || this.thanked) return; this.thanked = true; const first = !G.noted('trip'); G.treat(first ? 14 : 3, first ? 'Out on the reef together' : 'Another good dive', v.copy(this.head).setY(this.head.y + 0.3)); this.cat.happy = 3; if (first) { G.note('trip'); G.particles.hearts(v, 5); } }
  /** Over his shoulder, on the side where the town is. */
  #town() { const B = this.boat, s = Math.sign(B.local(w.set(-10, SEA, 10), w).x) || 1; return B.world(w.set(B.helm.x + s * 6, B.helm.y + 0.7, B.helm.z - 0.6), v); }
  /** Also when she is taken away from here in the middle of it: everything goes back to its place. */
  released() { if (this.leg === 'land') this.#paid(); /* she did not wait for all of his thanks */ this.#end(); }
  #end() {
    if (!this.leg) return; this.cat.model.purr = 0; this.pet = this.gaze = 0; const G = this.game, L = this.level; this.crew.end(this.leg === 'done' && this.boat.tied); this.leg = null; this.thanked = this.down = this.up = false; this.cut = 0; this.pick = null; this.offer = null; this.chat.stop(); this.shell.hide(); this.ride.stop(); this.#ladder(false); if (!this.boat.tied) this.boat.moor(); delete L.bestTarget; G.hud.fade(false, DARK); this.#quiet(false); this.wait = 1.6;
  }
  update(dt) {
    const p = this.cat, B = this.boat, G = this.game, m = this.man; if (this.leg && p.host !== this && !(this.down && (this.level.dive.on || this.level.dive.going))) this.#end(); // she was taken away while she was down there
    B.world(v.copy(B.helm).setY(B.helm.y + 0.8 * m.look.size), this.head); this.#where(); this.shell.near(p); const d = Math.hypot(p.pos.x - this.head.x, p.pos.z - this.head.z), g = m.g; m.talk = Math.max(0, m.talk - dt); m.happy = Math.max(0, (m.happy || 0) - dt); g.group.visible = this.aboard && d < 95; this.chat.gone(dt, d); this.wait = (this.wait || 0) - dt; this.#make(dt, Math.hypot(p.pos.x - B.x, p.pos.z - B.z));
    if (g.group.visible) { g.detail(d); this.lag = (this.lag || 0) + dt; if (d < 24 || this.lag > 0.1) { const go = this.ride.v > 0.8 || this.leg === 'board', near = this.leg ? !go || m.talk > 0 : d < 16; if (!this.leg && d < 26 && !this.waved) { this.waved = true; this.hail = 3.4; } else if (d > 50) this.waved = false; this.hail = (this.hail || 0) - this.lag; const b = this.ride.turn; this.hold.turn = damp(this.hold.turn, clamp(b * -1.6, -0.5, 0.5), 4, this.lag); g.update(this.lag, { mood: this.hail > 0 || m.happy > 0 ? 'hail' : go ? 'drive' : this.pet ? 'pet' : 'sit', pat: this.pet ? this.pat : null, talk: m.talk > 0 ? 1 : 0, cat: this.gaze > 0 ? this.#town() : near ? v.copy(p.pos).setY(p.pos.y + 0.36) : null, wheel: this.hold, ahead: go && !near ? clamp(b * 1.4, -0.5, 0.5) + 0.001 : 0.001, sway: -B.roll }); this.lag = 0; } }
    if (this.aboard && !this.leg && d < 13 && !this.hailed && this.wait <= 0 && G.state === 'play' && !p.host && !G.hud.open) { this.hailed = true; this.chat.call(SAY.board); } else if (d > 60) this.hailed = false;
    this.ride.update(dt, !!this.leg && this.leg !== 'under' && this.leg !== 'there'); this.shell.update(dt, p);
  }
}

/** Her air, for a moment on land: when she shows it to him, and on the way down from the roof. */
class Shell {
  constructor(level) { this.level = level; this.left = 0; this.k = 0; }
  /** It is made before it is seen for the first time, when she comes near the shop or the boat. */
  near(p) { if (this.b) return; const L = this.level, a = L.divers.at, B = L.diveboat; if (Math.hypot(p.pos.x - B.x, p.pos.z - B.z) < 60 || Math.hypot(p.pos.x - a.x, p.pos.z - a.z) < 40) { this.#make(); soon(L.game, this.b.mesh, L.scene); } }
  #make() { this.b = makeBubble({ env: 'vec3 around(vec3 d){ return mix(mix(vec3(.62,.60,.52), vec3(.70,.86,.95), smoothstep(-.15, .1, d.y)), vec3(.26,.50,.86), smoothstep(.05, .9, d.y))*1.15; }', sun: this.level.sunDir.toArray() }); this.b.mesh.userData.noWall = true; this.b.mesh.castShadow = false; this.b.mesh.visible = false; this.level.scene.add(this.b.mesh); }
  show(secs) { if (!this.b) this.#make(); this.left = secs; }
  hide() { this.left = 0; this.k = 0; if (this.b) this.b.mesh.visible = false; }
  update(dt, p) { const b = this.b; if (!b) return; this.left -= dt; this.k = damp(this.k, this.left > 0 ? 1 : 0, this.left > 0 ? 5 : 7, dt); b.mesh.visible = this.k > 0.02; if (!b.mesh.visible) return; const wob = 1 + 0.35 * Math.exp(-4 * Math.max(0, 1 - this.k)) * Math.sin(this.k * 9) * (1 - this.k); b.mesh.position.set(p.pos.x, p.pos.y + HIGH + 0.02, p.pos.z); b.mesh.scale.setScalar(Math.max(0.01, WIDE * this.k * wob)); b.U.uT.value += dt; b.U.uOn.value = this.k; }
}
