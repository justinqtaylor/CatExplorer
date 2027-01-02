import * as THREE from 'three';
import { clamp, damp, each, smooth, wrapAngle } from '../../core/util.js';
import { aim } from '../../core/aim.js';
import { makeNoiseTexture } from '../../world/synth.js';
import { shared } from '../../world/materials.js';
import { ShipPhysics } from './physics.js';
import { DECK, LIVE, P, RIM, STORY, TEST, deckAt, structure, walled, where } from './plan.js';
import { ROOMS, furnish, place } from './furnish.js';
import { Drift } from './drift.js';
import { Nets } from './nets.js';
import { Lift } from './lift.js';
import { Intercom } from './intercom.js';
import { Loose } from './loose.js';
import { Boxes } from './boxes.js';
import { Mugs } from './mugs.js';
import { CARD as CHEESE, Cheese } from './cheese.js';
import { CARD as BUBBLES, Bubbles } from './bubbles.js';
import { CARD as SHEET, Sheet } from './sheet.js';
import { CARD as BALL, Ball } from './ball.js';
import { Stars, CARD as STARS } from './stars.js';
import { Landing, CARD as LANDING } from './landing.js';
import { Water } from './water.js';
import { Hatches } from './hatches.js';
import { Sound } from './sound.js';
import { ShipMusic } from './music.js';
import { thing } from './things.js';
import { floaters } from './pals.js';
import { ship } from './look.js';
import { plain } from './plain.js';
import { gear } from './gear.js';
import { Picture } from './picture.js';
import { RAIL } from './light.js';
import { Crew } from './crew.js';
import { Dinner } from './dinner.js';
import { Ham } from './ham.js';
import { Phone } from './phone.js';
import { Chains } from './chains.js';
import { Hoops } from './hoops.js';
import { Chess } from './chess.js';
import { Juno } from './juno.js';
import { Dot } from './dot.js';
import { Chart } from './chart.js';
import { Matti } from './matti.js';
import { Home } from './home.js';
import { Captain } from './captain.js';
import { Keys } from './keys.js';
import { Logbook } from './logbook.js';
import { Arrival } from './arrival.js';
import { Farewell, STARTS, rehearse } from './farewell.js';
import { CARD, Inquiry } from './inquiry.js';
import { CARD as RATTLES, Lint } from './lint.js';
import { CARD as FIRST, When } from './when.js';
import { CARD as SECOND, How } from './how.js';
import { CARD as THIRD, Why } from './why.js';
import { CARD as FOURTH, Table } from './table.js';
import { Recap } from './recap.js';
import { Garden, beds, cards as greens } from './garden.js';
import { Computer } from './computer.js';
import { Love } from './love.js';
import { Adrift } from './adrift.js';
import { Out } from './out.js';
import { Company } from './company.js';
import { Guitar } from './guitar.js';
import { Chat } from './chat.js';
import { shipNaps } from './beds.js';
import { Mitten } from './mitten.js';
import { hidden } from './hidden.js';
import { AWAY, goal } from './goal.js';
import { Engines, beds as machines, cards as engineRoom } from './engines.js';
import { Cabins, beds as berths, cards as cabinDeck } from './cabins.js';
import { Lab, beds as tables, cards as labDeck } from './lab.js';

/** How many seconds ahead the view looks for something that it has to rise over */
const AHEAD = [0, 0.15, 0.3, 0.45, 0.6];
const V = new THREE.Vector3(), DARK = new THREE.Color(0, 0, 0), CALM = { hold: 0.36, shaft: 0.36, door: 0.6, commons: 0.8, bridge: 0.7, garden: 0.5, engines: 0.5, cabins: 0.5, lab: 0.5 };

/** Level 5: a large ship a long way out, with 62 people on board who have not seen an animal for eleven years. See LEVEL5.md. */
export class ShipLevel {
  constructor(game) {
    this.game = game; /* the deck where she was last, if that was not the hold. Out of the shuttle she always comes into the hold */ this.left = STORY || TEST || game.through ? null : ['commons', 'bridge'].find((k) => game.noted('at_' + k)); this.name = 'The Kittiwake'; this.tagline = 'A spaceship, four light years from Earth'; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x020203); this.time = 0; this.shared = shared; this.goal = goal(game); this.score = ShipMusic; this.found = {}; this.beacon = null; this.spawn = TEST === 'in' ? { x: 0, z: 4.7, yaw: 0 } : STARTS[STORY] ? { x: STARTS[STORY][1], z: STARTS[STORY][2], yaw: STARTS[STORY][3] } : STORY || this.left === 'commons' ? { x: 0, z: 2.85, yaw: 0 } : this.left ? { x: 0, z: 4.7, yaw: 0 } : { x: 4.9, z: 8, yaw: -2.05 }; this.dust = [0.6, 0.6, 0.58]; this.dim = 0.3; this.timers = []; this.toys = []; this.walled = { x0: -14, z0: -14, w: 28, d: 28 }; this.photo = ship.photo = !!game.photo; this.picture = new Picture(this); this.last = new THREE.Vector3();
    if (STORY) rehearse(game, STORY); this.text = { lead: 'You are a cat on a ship between the stars. Nobody on board has seen a cat for eleven years.', time: 'Time on board', stay: 'Stay on board', far: 'There\u2019s nothing out there' };
    this.activities = [
      { id: 'boxes', name: 'Open boxes', hint: 'Seven of them in the cargo hold: in front of the workbench, on two crates, and on top of a container. The gray crate is the way up', cap: 28 },
      { id: 'water', name: 'The tap in the galley', hint: 'In the commons, next to the stove. Try it while the engines rest', cap: 28 },
      { id: 'mugs', name: 'Six mugs', hint: 'In the commons, on the long tables, on the bar and next to the stove. Push one while the engines rest', cap: 24 },
      CHEESE, BALL, BUBBLES, SHEET, STARS, LANDING,
      { id: 'dinner', name: 'Dinner for sixty-two', hint: 'The cook is in the galley, behind the counter with the four stools', cap: 24 },
      { id: 'juno', name: 'The girl with the book', hint: 'In the commons, on the floor next to the door to the shaft', cap: 18 },
      { id: 'matti', name: 'The man with the little ship', hint: 'In the commons, on the floor at the low table with the model ship, right behind the door to the shaft', cap: 12 },
      { id: 'chess', name: 'A game of chess', hint: 'In the commons somebody\u2019s sitting alone at the chessboard, between the galley and the round window', cap: 16 },
      ...(LIVE.includes('bridge') ? [{ id: 'hold', name: 'Something in the hold', hint: 'On the bridge. The captain\u2019s sitting in the chair in the middle, in front of the big window', cap: 24 }, { id: 'keys', name: 'The keyboard on the bridge', hint: 'On the console in the middle, right under the big window', cap: 10 }] : []),
      { id: 'dot', name: 'The red dot', hint: 'In the shaft, on the gallery in front of the commons', cap: 15 },
      { id: 'phone', name: 'The telephone', hint: 'In the commons, on the pink wall next to the dishwashing list. The cord hangs down', cap: 12 },
      { id: 'chains', name: 'Paper chains', hint: 'Three of them, up under the ceiling of the commons', cap: 12 },
      { id: 'hoops', name: 'Juno\u2019s hoops', hint: 'Five of them hang on the railings in the shaft, from the deck above the commons down to the cargo hold. Fly through them while the engines rest. All five in one go count extra', cap: 16 },
      { id: 'logbook', name: 'The ship\u2019s log', hint: 'In the commons, on the tablet that lies on the table with the ship', cap: 5 },
      ...(game.noted('case_call') ? [CARD()] : []), ...(game.noted('when_call') ? [FIRST()] : []), ...(game.noted('two_call') ? [SECOND()] : []), ...(game.noted('two_ask') || game.noted('when_done') ? [THIRD()] : []), ...(game.noted('tab_call') ? [FOURTH()] : []), ...(game.noted('lint_call') ? [RATTLES()] : []), ...greens(game), ...engineRoom(game), ...cabinDeck(game), ...labDeck(game),
    ]; for (const a of this.activities) a.got = 0;
    // How the list of them (Tab) is put together, see core/todo.js
    this.groups = [['The cargo hold and the shaft', 'boxes:toy sheet:toy lint:sound dot:toy'], ['The commons', 'water:water mugs:toy cheese:food ball:toy bubbles:toy stars:find landing:toy dinner:food juno:person matti:person chess:toy phone:sound chains:toy logbook:look'], ['The bridge', 'hold:person keys:sound'], ['The garden', 'garden:house hana:animal fish:animal tree:high dig:find birds:sound'], ['Juno\u2019s questions', 'case:find when:look how:look why:look table:person'], ['The engine room', 'lever:toy tomek:person parts:find pane:look steam:toy'], ['The cabins', 'mouse:toy pillow:toy photos:look emil:person'], ['The laboratory', 'sen:person']];
  }
  get cat() { return this.game.player; }
  /** Its secrets, for the spell with the ball of yarn (entities/thread.js) */
  hidden() { return hidden(this); }
  later(secs, f) { this.timers.push({ t: secs, f }); }
  /** Where to go for something: straight to it, or if it is on another deck, first to the open hatch and from there to the lift */
  lead(pos, label) {
    const q = this.cat.pos, here = deckAt(q.y + 0.3), there = deckAt(pos.y), fly = this.drift.floating; if (here === there) return { pos, label }; const via = fly ? (there.y > here.y ? 'up' : 'down') + ' the shaft' : 'with the lift';
    return { pos: Math.hypot(q.x, q.z) > P.shaft.in ? new THREE.Vector3(0, here.y + 1, P.shaft.out) : fly ? new THREE.Vector3(0, there.y + 1, P.shaft.in) : new THREE.Vector3(P.lift.hx, here.y + 1, (P.lift.z0 + P.lift.z1) / 2), label: `${label}, ${via}`, via };
  }

  async build(step) {
    const { game, scene } = this, r = game.renderer; await step(0.06); shared.uNoise.value = makeNoiseTexture(r); shared.uSun.value.set(0.3, 0.8, 0.5).normalize(); this.sunDir = shared.uSun.value;
    this.heightAt = this.height = () => 0; this.surfaceAt = () => 0; const ph = (this.physics = new ShipPhysics(this.heightAt)), add = (o) => { const c = ph.addBox(o); if (o.tag === 'back') { c.tag = 'nocam'; c.back = true; } c.foot = o.tag === 'sofa' ? 'soft' : 'hard'; return c; }; ph.roof = (TEST === 'in' ? DECK.bridge.y : STORY ? DECK[STARTS[STORY]?.[0] || 'commons'].y : DECK[this.left || 'hold'].y) + 2; structure(add); furnish(add); beds(add); machines(add); berths(add); tables(add);
    this.terrain = { group: new THREE.Group(), normalAt: (x, z, out = new THREE.Vector3()) => out.set(0, 1, 0), coverAt: () => 1, heightAt: this.heightAt };
    await this.picture.load(step); this.drift = new Drift(this); this.nets = new Nets(this); this.sound = new Sound(this); plain(this); this.lift = new Lift(this); gear(this); this.loose = new Loose(this); for (const o of ROOMS.loose) { if (!DECK[o.deck].open) continue; const [m, how] = thing(o.k, this.picture, o.deck), at = place(o.on, o.deck), y = ph.ground(at.x, at.z, DECK[o.deck].y + 1.6).y; m.position.set(at.x, y + how.h[1], at.z); m.rotation.y = Math.random() * 6; scene.add(m); this.loose.add(m, how); }
    this.drift.on.warn.push(() => { this.sound.chime(); if (!this.love?.on) game.hud.hint('The engines are about to rest', 5); }); this.drift.on.soon.push(() => { this.sound.chime(true); if (!this.love?.on) game.hud.hint('The engines are about to come back on', 4); }); this.drift.on.drift.push(() => { if (this.drift.count === 1 && !this.love?.on) game.hud.hint('The engines are resting, so everything floats. Space pushes off and goes up, C goes down, W A S D paddles', 8); });
    const B = P.bow; this.window = new THREE.Vector3(0, DECK.bridge.y + (B.y0 + B.y1) / 2, (B.z0 + B.z1) / 2); this.portal = { isOpen: false, get elsewhere() { return AWAY(game); }, amount: 0, center: this.window, update() {}, open() {} }; // the portal of this level stands on the small world, see goal.js
    this.water = new Water(this); this.crew = new Crew(this); this.starChart = new Chart(this); await Promise.all([this.crew.load(), this.starChart.load()]); this.dinner = new Dinner(this); this.toys = [this.lift, ...['commons', 'hold', 'bridge', 'garden'].filter((k) => LIVE.includes(k)).map((k) => new Intercom(this, k)), new Hatches(this), this.dinner].map((t) => Object.assign(t, { jar: true })).concat([new Boxes(this), this.water, new Mugs(this), new Cheese(this), new Ball(this), new Bubbles(this), (this.sheet = new Sheet(this)), new Stars(this), new Landing(this), new Phone(this), new Chains(this), new Hoops(this), new Chess(this), new Juno(this), new Matti(this), new Dot(this), ...(this.crew.captain ? [new Captain(this), new Keys(this)] : []), new Logbook(this), (this.farewell = new Farewell(this)), (this.inquiry = new Inquiry(this)), (this.when = new When(this)), (this.how = new How(this)), (this.why = new Why(this)), (this.table = new Table(this)), (this.recap = new Recap(this)), (this.lint = new Lint(this)), (this.garden = new Garden(this)), (this.love = new Love(this)), (this.computer = new Computer(this)), (this.out = new Out(this)), (this.home = new Home(this)), (this.engines = new Engines(this)), (this.cabins = new Cabins(this)), (this.lab = new Lab(this)), (this.company = new Company(this)), (this.ham = new Ham(this)), new Guitar(this), new Mitten(this), new Chat(this), (this.naps = shipNaps(this))]); for (const t of this.toys) { const f = t.target.bind(t); t.target = (p) => { const k = f(p); return k && walled(p.pos, k.pos) ? null : k; }; } /* no paw reaches through a wall */ this.arrival = new Arrival(this); this.captain = this.toys.find((t) => t.id === 'hold'); this.crew.portraits(); this.farewell.start(); this.home.first(); this.inquiry.start(); this.when.start(); this.how.start(); this.why.start(); await this.lint.start(); await this.garden.start(); this.table.start(); this.home.start(); this.love.start(); await this.engines.start(); await this.cabins.start(); await this.lab.start(); await step(0.9);
    await import('./nooks.js').then((m) => m.nooks(this)); // two small things that only Lint gets to
    this.adrift = new Adrift(this);
  }
  /** Nobody on board has seen an animal, so the cat who was not chosen is not here either */
  arrive(p, other, model) { model?.group.removeFromParent(); }
  setQuality() {}
  indoors(p) { const u = this.drift.paddler; if (u.under) return clamp((1 - u.back / this.game.rig.wantDist) / 0.26, 0, 3.2); const w = where(p.x, p.y + 0.3, p.z, 0.2); return w === 'shaft' && this.drift.floating ? 1 : CALM[w] ?? 0.4; }
  footing() { return 'hard'; }
  /** She never leaves the ship. If anything goes wrong she is back where she was a moment ago */
  hold(p) { if (where(p.x, p.y + 0.25, p.z, 0.02)) { this.last.copy(p); return false; } if (this.last.y) p.copy(this.last); return false; }
  openPortal() {}
  /** On the gallery the view comes from over the hole in the middle, and the rail is right in front of it. What is that near is left out of the picture */
  below(renderer, camera) {
    this.love?.three.draw(renderer, camera); this.sheet?.late();
    const e = camera.position, q = this.cat.pos; if (!this.drift.floating && Math.hypot(e.x, e.z) < RIM + 0.3 && Math.hypot(q.x, q.z) > RIM) { camera.near = clamp(e.distanceTo(q) * 0.35, camera.near, 0.5); camera.updateProjectionMatrix(); }
  }
  /** What throws a soft shadow: she, whoever came along, and the loose things near her */
  shadows(bodies) {
    const m = this.cat.model, b = m.bones; if (b && m.group.visible) { m.group.updateMatrixWorld(true); bodies.bone(b.chest, 0.112, V.set(0, 0, 0.05)); bodies.bone(b.hips, 0.112, V.set(0, 0, 0)); bodies.bone(b.head, 0.082, V.set(0, 0.03, 0.04)); for (const n of ['fFootL', 'fFootR', 'hFootL', 'hFootR']) bodies.bone(b[n], 0.034, V.set(0, -0.02, 0.01)); }
    for (const k of this.game.buddies.all) this.game[k]?.shade?.(bodies); this.loose?.shade(bodies, this.cat.pos);
  }
  /** With a jar, a ribbon or a battery in her mouth she can take the lift, call the engine room, scratch at a hatch and bring it to whom it is for, and nothing else */
  /** The three questions, what led to them, and the evening at the long table. While one of their scenes runs, while everybody sits there, while the girl talks over the loudspeaker, and while the cat carries something for them, nobody else begins with anything of their own */
  get case() { return [this.inquiry, this.when, this.how, this.why, this.table]; }
  get asking() { return !!this.recap?.on || this.case.some((q) => q.on || q.has) || !!this.when.run || !!this.inquiry.free_ || this.when.air.length > 0 || this.table.busy || !!this.computer?.on || !!this.love?.on; }
  /** With something in her mouth, or while everybody sits at the long table, there is only what `jar` stands for */
  /** Has she met this one properly? The story waits for three of them (arrival.js, farewell.js) */
  knows(who) { const G = this.game, m = who === 'matti' && this.toys.find((t) => t.id === 'matti'); return G.noted('met_' + who) && (!m || !m.yes || m.over || G.noted('matti3')); }
  bestTarget(p) { return p.host && p.host !== this.drift.paddler ? (p.host.clicks ? { pos: p.gaze || this.window, label: p.host.clicks, act() {} } : null) : aim(this.cabins?.has ? { physics: this.physics, toys: this.toys.filter((t) => t.jar && t !== this.dinner && t !== this.lint) } : this.love?.has ? { physics: this.physics, toys: this.toys.filter((t) => t.jar && t !== this.dinner && t !== this.lint && !this.case.includes(t)) } : this.dinner?.has || this.lint?.has || this.case.some((q) => q?.has) || this.table.up ? { physics: this.physics, toys: this.toys.filter((t) => t.jar) } : this, p); }

  update(dt) {
    this.time += dt; const p = this.cat; shared.uTime.value = this.time; shared.uCat.value.copy(p.pos); const on = deckAt(p.pos.y + 0.3); this.physics.roof = on.y + 2; if (on !== this.on && this.game.state === 'play') { this.on = on; const N = this.game.progress.notes, k = { garden: 'commons', commons: 'commons', bridge: 'bridge' }[on.key]; N.delete('at_commons'); N.delete('at_bridge'); if (k) N.add('at_' + k); this.game.remember(); }
    for (const k of this.timers) if ((k.t -= dt) <= 0) { k.done = true; k.f(); } if (this.timers.some((k) => k.done)) this.timers = this.timers.filter((k) => !k.done);
    this.drift.update(dt); if (this.drift.phase === 'drift') floaters(this); this.nets.update(dt); each(this.toys, dt); this.loose.update(dt, this.drift.weight); this.#waits(); this.crew.update(dt); this.love.after(dt); this.adrift.update(dt); this.sound.update(dt); this.dim = damp(this.dim || 0, where(p.pos.x, p.pos.y + 0.3, p.pos.z, 0.2) === 'bridge' ? 1 : 0, 1.5, dt); this.game.renderer.toneMappingExposure = 1.3 + 0.35 * this.dim; /* on the dim bridge the eye opens a little */
    this.arrival.update(dt); this.picture.update(dt); this.#back(dt, p); this.#rise(dt);
    // In the shaft the view stays inside the hole in the middle, or every gallery she floats past would push it
    if (this.drift.floating && this.game.rig && where(p.pos.x, p.pos.y + 0.3, p.pos.z, 0.2) === 'shaft') this.game.rig.near = 0.55;
    RAIL.uDay.value.copy(this.film?.day || DARK); /* the film on the big window lights the rails of the bridge */
  }
  /** See `asking`. Whoever would call begins to count again when it is over. What rattles waits until the question she is at has its answer, because its call takes the marker along */
  #waits() {
    const I = this.inquiry, W = this.when, H = this.how, open = (I.n && I.n < 7) || (W.n && W.n < 9) || (H.n && (H.n < 5 || this.why.n < 7 || this.table.n < 7)); if (open && !this.lint.n) this.lint.age = 0; if (!this.asking) return;
    if (!this.case.some((q) => q.on) && this.table.n < 7) this.crew.quiet = Math.max(this.crew.quiet, 1); if (!this.lint.n) this.lint.age = 0; if (!H.n) H.age = 0; if (!W.n) W.age = Math.min(W.age, 45);
  }
  /** When she sits down somewhere with a view of its own, that view may be on the other side of a counter. So it first stays with her, and moves over there as fast as it comes round */
  #over(dt, R, h) {
    let S = this.turn; if (S && S.h !== h) { S.h.look = S.to; S = this.turn = null; } if (h !== this.seen) { this.seen = h; if (h?.look && !h.soft && R.focus.distanceTo(h.look) > 0.5) { S = this.turn = { h, to: h.look, from: R.focus.clone(), d: Math.max(0.3, Math.abs(wrapAngle(R.yaw - h.yaw))), k: 0 }; h.look = S.from.clone(); } } if (!S) return;
    const want = 1 - clamp((Math.abs(wrapAngle(R.yaw - h.yaw)) - 0.12) / S.d, 0, 1); S.k += clamp(want - S.k, 0, 1.3 * dt); h.look.lerpVectors(S.from, S.to, smooth(0.25, 1, S.k)); h.look.y = S.from.y + (S.to.y - S.from.y) * smooth(0, 0.5, S.k); /* up first, and then over it */ if (S.k > 0.999) { h.look = S.to; this.turn = null; }
  }
  /** A console, a crate or the counter between her and the eye would hide her, or push the view right up to her. So it rises over whatever is low enough, a little and slowly. It looks half a second ahead: where she will be by then, and where the view is turning to */
  #rise(dt) {
    const R = this.game.rig, F = R?.focus; if (!F) return; this.lows ||= this.physics.colliders.filter((c) => c.back || (c.low && c.t0 - deckAt(c.t0).y < 1.3)); if (R.was === undefined) this.up = 0; /* the view has just been put behind her */ const p = this.cat, up = this.up || 0, t = R.pitch - up, spin = R.spin || 0, far = R.wantDist * 0.85, D = this.drift; let to = 0;
    if (!p.host?.view && (!D.floating || D.phase === 'back') /* without weight she goes where the view looks */) for (const c of this.lows) {
      const h = c.t0 - F.y; if (h < (c.back ? 0.1 : -0.16) || h > 1.3 || Math.abs(c.x - F.x) + Math.abs(c.z - F.z) > far + c.reach + 3) continue;
      for (const on of AHEAD) { const d = this.#gap(c, F.x + p.vel.x * on, F.z + p.vel.z * on, R.yaw + spin * Math.min(on, 0.3)); if (d < far) to = Math.max(to, Math.atan2(h + 0.2, Math.max(d, 0.25)) - t); }
    }
    to = clamp(to, 0, Math.max(0, Math.min(0.75, 0.95 - t))); this.rises = damp(this.rises || 0, clamp((to - up) * (to > up ? 6 : 1), -0.5, 1.6 + Math.min(1.2, Math.abs(spin) * 0.5)), 10, dt); this.up = clamp(up + this.rises * dt, 0, 0.75); if (this.up < 1e-4) this.up = 0; R.pitch = t + this.up;
  }
  /** How far it is from a place to something on the floor, in the direction of the view */
  #gap(c, x, z, yaw) {
    const s = Math.sin(yaw), k = Math.cos(yaw), X = x - c.x, Z = z - c.z, px = X * c.cos - Z * c.sin, pz = X * c.sin + Z * c.cos, dx = s * c.cos - k * c.sin, dz = s * c.sin + k * c.cos; let a = 0, b = 99; for (const [q, e, h] of [[px, dx, c.hx + 0.14], [pz, dz, c.hz + 0.14]]) { if (Math.abs(e) < 1e-5) { if (Math.abs(q) > h) return 99; continue; } const m = -q / e, w = h / Math.abs(e); a = Math.max(a, m - w); b = Math.min(b, m + w); } return a < b ? a : 99;
  }
  /** When she gets up from where the view was a fixed one and there is nothing but floor around her (`soft`), it comes back to her slowly. The camera itself would be there at once */
  #back(dt, p) {
    const R = this.game.rig, h = p.host?.view; if (!R) return; this.#over(dt, R, h); if (h) { this.shot = h.soft && h.look; this.soft = null; return; } const x = p.pos.x, z = p.pos.z; if (this.shot) { const dx = this.shot.x - x, dz = this.shot.z - z; this.shot = null; if (Math.hypot(dx, dz) < 3) this.soft = { x: dx, z: dz, t: 0 }; } const S = this.soft; if (!S) return;
    const k = (1 - smooth(0, 1, (S.t += dt))) * Math.exp(16 * dt); R.focus.x = x + S.x * k; R.focus.z = z + S.z * k; if (S.t > 1) this.soft = null;
  }
  ambience() { return { sea: 0, stream: 0, height: -0.5, wind: 0, birds: 0, indoor: 1, clock: 0, fire: 0 }; } // height: no wind at all, not even the last bit of it
  titleCamera(cam, t) { const a = Math.sin(t * 0.05) * 0.4; cam.position.set(6.9 + a * 0.3, DECK.hold.y + 2.3 + a * 0.2, 7.7 - a); cam.lookAt(-3.4, DECK.hold.y + 1.25, 4.9); }
}
