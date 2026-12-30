const MAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyC: 'stalk', KeyE: 'act', KeyM: 'meow', KeyF: 'sense', KeyQ: 'quests', KeyB: 'map', KeyP: 'snap', KeyT: 'spell', KeyG: 'orb', Tab: 'journal' };

/** Keyboard, mouse and gamepad merged into one set of actions. */
export class Input {
  constructor(el) {
    this.el = el; this.held = new Set(); this.pressed = new Set(); this.lookX = 0; this.lookY = 0; this.zoom = 0; this.pad = {}; this.pads = []; this.move = { x: 0, y: 0 }; this.pace = 0; this.fresh = 0;
    this.locked = false; this.dragging = false; this.enabled = false; this.onLockLost = null; this.paging = false; this.leaf = 0;
    addEventListener('keydown', (e) => {
      const a = MAP[e.code]; if (!a || !this.enabled) return;
      e.preventDefault(); if (e.metaKey) return; if (this.paging && e.code.startsWith('Arrow')) { this.leaf = e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 1; return; } /* the arrow keys turn the pages of the list, she walks with the others */ if (!e.repeat) this.pressed.add(a); this.held.add(a);
    });
    // A Mac never says that a key was let go while Cmd is down, and the cat would run on by herself, so Cmd lets go of everything
    addEventListener('keyup', (e) => { const a = MAP[e.code]; if (a) this.held.delete(a); if (e.key === 'Meta') this.held.clear(); });
    addEventListener('blur', () => this.held.clear());
    el.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (!this.locked) { this.dragging = true; this.lock(); }
      if (e.button === 0) { this.pressed.add('act'); this.held.add('act'); }
      if (e.button === 2) this.held.add('stalk');
    });
    addEventListener('mouseup', (e) => { this.dragging = false; if (e.button === 0) this.held.delete('act'); if (e.button === 2) this.held.delete('stalk'); });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      // While the pointer is held, browsers now and then report one enormous movement out of nowhere, which would spin the view round
      const m = Math.hypot(e.movementX, e.movementY), wild = this.fresh > 0 || (m > 150 && m > this.pace * 6 + 90); this.fresh = Math.max(0, this.fresh - 1); this.pace += (Math.min(m, 400) - this.pace) * 0.25;
      if (!wild && this.enabled && (this.locked || this.dragging)) { this.lookX += e.movementX; this.lookY += e.movementY; }
    });
    // The browser must not use the wheel or trackpad for itself while playing: it would zoom the page, or swipe back to the page before
    addEventListener('wheel', (e) => { if (!this.enabled) return; e.preventDefault(); this.zoom += Math.sign(e.deltaY); }, { passive: false });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked; this.locked = document.pointerLockElement === el; if (this.locked && !was) { this.fresh = 2; this.pace = 0; }
      if (was && !this.locked && this.enabled) this.onLockLost?.();
    });
  }
  lock() { try { this.el.requestPointerLock()?.catch?.(() => {}); } catch { /* dragging still works */ } }
  unlock() { if (this.locked) document.exitPointerLock(); }
  is(a) { return this.enabled && this.held.has(a); }
  /** `asked`: somebody wanted to know about the space bar, see game.#wayOut */
  hit(a) { if (a === 'jump') this.asked = true; return this.enabled && this.pressed.has(a); }

  poll(dt) {
    const m = this.move; m.x = (this.is('right') ? 1 : 0) - (this.is('left') ? 1 : 0); m.y = (this.is('up') ? 1 : 0) - (this.is('down') ? 1 : 0);
    const now = {}, g = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected && p.mapping === 'standard');
    if (g) {
      this.gamepad = true; const dz = (v) => (Math.abs(v) < 0.16 ? 0 : v); m.x += dz(g.axes[0]); m.y -= dz(g.axes[1]);
      this.lookX += dz(g.axes[2]) * dt * 1100; this.lookY += dz(g.axes[3]) * dt * 750;
      const B = { 0: 'jump', 2: 'act', 7: 'act', 1: 'stalk', 6: 'stalk', 5: 'sprint', 10: 'sprint', 3: 'meow', 4: 'sense', 11: 'spell', 8: 'journal', 9: 'pause', 12: 'map', 13: 'quests', ...(!this.paging && { 14: 'orb' }) };
      for (const b in B) now[B[b]] ||= g.buttons[b]?.pressed;
      const turn = (g.buttons[15]?.pressed ? 1 : 0) - (g.buttons[14]?.pressed ? 1 : 0); if (this.paging && turn && turn !== this.turned) this.leaf = turn; this.turned = turn;
    }
    /* also what is not there any more: a gamepad that has been unplugged or has gone to sleep, or a button that does something else while the list is open */
    for (const a of new Set([...Object.keys(this.pad), ...Object.keys(now)])) { if (now[a] && !this.pad[a]) { this.pads.push(a); if (this.enabled || a === 'pause') this.pressed.add(a); this.held.add(a); } else if (!now[a] && this.pad[a]) this.held.delete(a); } this.pad = now;
    const l = Math.hypot(m.x, m.y); if (l > 1) { m.x /= l; m.y /= l; }
  }
  endFrame() { this.pressed.clear(); this.pads.length = 0; this.lookX = this.lookY = this.zoom = this.leaf = 0; }
}
