/**
 * Polled input. A service owned by the Game and read by systems. Mouse look
 * uses pointer lock, so `lookX` and `lookY` are only filled while locked.
 *
 * While the mouse is captured the keyboard belongs to the game: every key the
 * browser lets a page cancel is cancelled, so Ctrl+S, Ctrl+D, Space and the
 * like do nothing. A page cannot cancel Ctrl+W, Ctrl+T or Ctrl+N. Those are
 * only handed over in full screen, by the Keyboard Lock API (Chrome and Edge)
 * or the `keyboardLock` option of requestFullscreen (Firefox from 151 on), so
 * `fullscreen` makes `lock()` go full screen too. Wherever that is missing,
 * leaving the page while playing asks for confirmation first.
 *
 * Escape can be handed over with them. Then the browser does nothing by itself: a press frees the mouse, and full screen stays.
 * Held down it always leaves, which is the browser's doing. Elsewhere one press does both, as browsers have it. Either way
 * the walk opens its menu (ui/pausemenu.js), as `onLockChange(locked, byHand, esc)` says. Where the press comes to the page as a
 * key (`escReaches`), only that counts: the browser lets go of the mouse for reasons of its own too, and those open nothing.
 * Elsewhere a mouse that is let go may be Escape (`byHand`), but not just after the game asked for it. With the
 * mouse free already, `onMenu` is called for Escape when nothing else has a use for it. But while a page holds Escape, Chrome and Edge show "To exit full
 * screen, press and hold Esc" again whenever the mouse is captured or freed, so with every panel that opens or closes, and
 * no page can stop that. Without Escape they show it once, on going full screen. So there it is held only in the editor,
 * where it steps back all the time and the mouse stays free, or everywhere with `keepEsc` (the settings).
 *
 * While an edit mode is open (`editing`) the mouse can be free instead (`freeMouse`): the cursor is on the
 * screen, `pointer` says where, its buttons over the view count as Mouse0 and Mouse2, and it looks round only while
 * the right button is held. `pointing` is true whenever the mouse acts on the world, either way.
 *
 * A key that is let go while something else has the keyboard is never heard to be let go, and would stay down. So
 * `release()` lets go of everything, and every switch comes through it: the mouse captured or freed, full screen, the
 * window left or come back to, the editor or a panel opened or closed (`endFrame` sees those), another tab of the editor,
 * a click on a panel and a field that takes the keyboard. The browser repeats a key that is still held, which puts it down again.
 *
 * Not every movement that the browser reports was made by the hand. Firefox under Wayland tells how far the cursor is from
 * the middle of the page as if it were a movement: once as the capture ends, and with every move for as long as the
 * desktop has not taken the cursor over, which sent the view spinning on coming back to the tab. `moved(e)` leaves
 * those out, and everything that turns a view by the mouse asks it. So `sensitivity`, which the person chooses in the
 * settings, is counted in there, and holds for the walk, the games and the tours alike.
 */
(function (Rome) {
  'use strict';

  // Keys the browser keeps for itself unless they are locked. F11 and F12 stay
  // with the browser.
  const LOCKED_KEYS = ['ControlLeft', 'ControlRight', 'Tab', 'Space', 'Backspace', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10']
    .concat('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => 'Key' + c))
    .concat('0123456789'.split('').map((c) => 'Digit' + c));
  const BROWSER_KEYS = ['F11', 'F12'];
  // While editing with a free mouse the page keeps its shortcuts, except these.
  const EDIT_KEYS = ['Space', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Quote', 'Slash'];
  const EDIT_CTRL = ['KeyZ', 'KeyY', 'KeyS'];

  const MODIFIERS = [['shiftKey', 'ShiftLeft', 'ShiftRight'], ['ctrlKey', 'ControlLeft', 'ControlRight']]; // every event of the keyboard and of a free mouse says if they are held
  const BUTTONS = [['Mouse0', 1], ['Mouse1', 4], ['Mouse2', 2]]; // and every move of a free mouse which buttons are
  const SILENT = 1000; // ms after which a key that was repeating and stopped counts as let go

  /** The event belongs to a field: its keys are written there. */
  const typing = (e) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement;

  // Movements that no hand made, see `moved`. Sizes in CSS pixels.
  const NEAR = 40; // a report this close to where the cursor stands from the middle is that distance, not a movement
  const LEAP = 450; // a report larger than this, out of nothing, is a fault of the browser
  const LEAP_BACK = 150; // the same just after the window or the capture was come back to
  const BACK = 1000; // ms that lasts
  const GROWS = 4; // times larger than the report before: a hand gathers speed, a leap has none before it
  const STILL = 100; // ms without a report after which the hand lay still

  const SETTLE = 500; // ms after the game asked for the mouse, or full screen came, in which the browser can still let go of it
  const PAUSE = 400; // ms without rolling after which a part of a notch is forgotten

  class Input {
    constructor(target) {
      this.target = target;
      /** Go full screen with the mouse capture, which is what frees Ctrl+W. */
      this.fullscreen = false;
      /** Hold Escape in full screen everywhere, see above (the settings). */
      this.keepEsc = false;
      /** How far the view turns for a movement of the mouse, against 1 as the game has it by itself (the settings). */
      this.sensitivity = 1;
      this.down = new Set();
      this.pressed = new Set();
      this.lookX = 0;
      this.lookY = 0;
      this.wheel = 0; // turns of the wheel over the view while an edit mode is open: positive is away from the person
      this.notches = 0; // the same in whole notches, however many small steps a fine wheel or a touchpad sends for one
      this._part = 0; // of the next notch
      this._rolled = 0;
      this.editing = false; // an edit mode is open (ecs/systems/editsession.js)
      this.freeMouse = false; // and the mouse is a cursor, not captured
      this.pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 }; // the cursor, in CSS pixels of the view
      this.covered = () => false; // main.js: true while the map, the notes or the settings lie over the view
      this.releases = 0; // how often everything was let go
      this.onRelease = null; // the games keep keys of their own (arena/mode.js, circus/mode.js)
      this._beat = null; // the key that repeats: { code, at }
      this.onMenu = null; // Escape was pressed with the mouse free and nothing open
      this._asks = false; // this press of Escape asks for the menu
      this._meant = false; // the game itself lets go of the mouse
      this._calm = 0; // until when a mouse let go is the doing of what the game asked for, not of the player
      this._esc = false; // Escape came to the page, and lets go of it
      this._hears = false; // the browser knows the `keyboardLock` option of full screen
      const free = document.exitPointerLock;
      if (free) document.exitPointerLock = () => { this._meant = this.locked; free.call(document); };
      this._free = () => { if (free) free.call(document); }; // for the hand of the player
      this._caught = false; // the capture has been announced: a move before that can be the browser putting the cursor in the middle
      this._back = 0; // when the window or the capture last changed hands
      this._pace = { size: 0, at: 0 }; // of the last movement that counted
      this._leapt = null; // the leap that was just left out
      this._stray = null; // [x, y, at]: how far the cursor stood from the middle by the last report that said so, and when that was
      this._slack = [0, 0]; // and how far the middle of the window can be from that of the page
      this._move = { e: null, by: [0, 0] }; // what `moved` said of the last event
      this._state = ''; // who has the keys and the mouse, as of the last frame

      // Before anybody else sees the key, and before a panel that it closes is gone.
      window.addEventListener('keydown', (e) => {
        if (document.fullscreenElement && (e.ctrlKey || e.metaKey) && e.code === 'KeyW') e.preventDefault(); // never close the tab, the mouse captured or not
        this._asks = false;
        if (e.code !== 'Escape') return;
        if (this.locked) { // the browser has left it to the page
          e.preventDefault();
          e.stopImmediatePropagation();
          this._esc = true;
          this._free();
        } else this._asks = !e.repeat && !this.editing && !this.covered() && !typing(e);
      }, true);
      window.addEventListener('keydown', (e) => {
        if (this._asks) { // the games and the tours keep their keys from coming this far
          this._asks = false;
          e.preventDefault();
          if (this.onMenu) this.onMenu();
          return;
        }
        this._modifiers(e);
        if (this.locked) {
          if (!BROWSER_KEYS.includes(e.code)) e.preventDefault();
        } else if (typing(e)) {
          return;
        } else if (this.covered()) {
          return; // the keys belong to the map, the notes or the settings, not to the game behind them
        } else if (this.editing) {
          if (EDIT_KEYS.includes(e.code) && !e.altKey) e.preventDefault();
        } else if ((e.ctrlKey || e.metaKey || e.altKey) && !e.code.startsWith('Control')) {
          return; // a shortcut of the browser, such as Ctrl+C or Ctrl+F
        }
        if (this.editing) {
          // Ctrl+Z and its kind are commands of the editor, not a held Z. The arrows nudge, and repeat.
          if ((e.ctrlKey || e.metaKey) && e.code.startsWith('Key')) {
            if (!this.locked && EDIT_CTRL.includes(e.code)) e.preventDefault();
            this.pressed.add('Ctrl+' + (e.shiftKey ? 'Shift+' : '') + e.code);
            return;
          }
          if (e.code.startsWith('Arrow')) { this.pressed.add(e.code); return; }
        }
        if (!e.repeat) this.pressed.add(Rome.keys.code(e)); // + and - by what is printed on them
        this.down.add(e.code);
        this._beat = e.repeat ? { code: e.code, at: performance.now() } : null;
      });
      window.addEventListener('keyup', (e) => {
        this.down.delete(e.code);
        this._beat = null;
        this._modifiers(e);
      });
      window.addEventListener('blur', () => this.release());
      window.addEventListener('focus', () => this.release());
      document.addEventListener('visibilitychange', () => this.release());
      document.addEventListener('focusin', (e) => { if (typing(e)) this.release(); });
      // Mouse buttons are polled like keys, as 'Mouse0' (left), 'Mouse1' (middle), 'Mouse2' (right),
      // and only count while the mouse is captured, or over the view while it is an edit mode's cursor.
      document.addEventListener('mousedown', (e) => {
        this._at(e);
        if (!this.locked && e.target !== this.target) this.release(); // a button, a tab or a list of a panel
        if (!this.locked && !(this.pointing && e.target === this.target)) return;
        this.pressed.add('Mouse' + e.button);
        this.down.add('Mouse' + e.button);
      });
      document.addEventListener('mouseup', (e) => this.down.delete('Mouse' + e.button));
      document.addEventListener('mousemove', (e) => {
        this._at(e);
        // A captured mouse moves by reports that need not say which keys and buttons are held, and Shift would come and go
        // with every move. Nothing is let go unheard then: leaving the window or the capture lets go of everything.
        if (!this.locked) {
          this._modifiers(e);
          for (const [code, bit] of BUTTONS) if (!(e.buttons & bit)) this.down.delete(code);
        }
        if (this.locked ? !this._caught : !(this.pointing && this.down.has('Mouse2'))) return;
        const by = this.moved(e);
        this.lookX += by[0];
        this.lookY += by[1];
      });
      target.addEventListener('contextmenu', (e) => e.preventDefault()); // the right button zooms, and has its own work in the editor
      target.addEventListener('wheel', (e) => {
        if (!this.editing) return;
        if (e.ctrlKey) e.preventDefault(); // Ctrl is fine steps here, not the browser's zoom
        this.wheel -= Math.sign(e.deltaY);
        this._roll(e);
      }, { passive: false });
      document.addEventListener('pointerlockchange', () => {
        this._caught = this.locked;
        this._stray = null;
        this._slack = [(window.outerWidth - window.innerWidth) / 2, (window.outerHeight - window.innerHeight) / 2].map((v) => NEAR + Math.max(0, v));
        this.release();
        const esc = !this.locked && this._esc;
        const byHand = esc || (!this.locked && !this._meant && !this.escReaches && document.hasFocus() && performance.now() > this._calm);
        this._meant = this._esc = false;
        if (this.onLockChange) this.onLockChange(this.locked, byHand, esc);
      });
      // Out of full screen the browser shortcuts are live again, so stop
      // playing rather than carry on unprotected.
      document.addEventListener('fullscreenchange', () => {
        this.release();
        if (document.fullscreenElement) return;
        if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock();
        if (this.fullscreen && this.locked) this._free();
      });
      // Catches what cannot be cancelled: closing or reloading the tab while
      // playing brings up the browser's "leave site?" question.
      window.addEventListener('beforeunload', (e) => {
        if (!this.locked) return;
        e.preventDefault();
        e.returnValue = '';
      });
    }

    /** Lets go of every key and button, and of a turn of the view that no frame has made yet. */
    release() {
      this.releases++;
      this.lookX = this.lookY = 0;
      this._back = performance.now();
      this._leapt = null;
      this.down.clear();
      this.pressed.clear();
      this._beat = null;
      if (this.onRelease) this.onRelease();
    }

    /** How far the view should turn by a mouse or pointer event, [x, y] in CSS pixels times `sensitivity`: [0, 0] for a report that no hand made. */
    moved(e) {
      if (this._move.e !== e) this._move = { e, by: this._byHand(e, e.movementX, e.movementY) ? [e.movementX * this.sensitivity, e.movementY * this.sensitivity] : [0, 0] };
      return this._move.by;
    }

    _byHand(e, x, y) {
      const now = performance.now(), size = Math.hypot(x, y), pace = now - this._pace.at > STILL ? 0 : this._pace.size;
      const sudden = size > GROWS * pace;
      if (this.locked && size > NEAR) {
        const s = this._stray || [e.clientX - window.innerWidth / 2, e.clientY - window.innerHeight / 2, -Infinity]; // where it was captured
        const again = now - s[2] < STILL, slack = again ? [NEAR + 2 * pace, NEAR + 2 * pace] : this._slack;
        if ((sudden || again) && Math.abs(x - s[0]) < slack[0] && Math.abs(y - s[1]) < slack[1]) {
          this._stray = [x, y, now]; // the cursor goes on under the capture, and the next report says where it is then
          return false;
        }
      }
      // One report too large to be true. A hand that is really that fast goes on the same way with the next.
      const was = this._leapt;
      this._leapt = null;
      if (sudden && size > (now - this._back < BACK ? LEAP_BACK : LEAP) && !(was && was[0] * x + was[1] * y > 0)) {
        this._leapt = [x, y];
        return false;
      }
      this._pace = { size, at: now };
      return true;
    }

    /** Shift and Ctrl as the event has them, whatever was heard of them before. */
    _modifiers(e) {
      for (const [flag, left, right] of MODIFIERS) {
        if (e.type === 'keydown' && (e.code === left || e.code === right)) continue;
        if (!e[flag] || (e.type === 'keyup' && (e.code === left || e.code === right))) { this.down.delete(left); this.down.delete(right); }
        else if (!this.down.has(left) && !this.down.has(right)) this.down.add(left);
      }
    }

    /** True where full screen can hand Ctrl+W and its kind to the game. */
    get canLockKeys() {
      return !!(navigator.keyboard && navigator.keyboard.lock);
    }

    /** True where one press of Escape frees the mouse and leaves full screen at once. */
    get escLeaves() {
      return this.canLockKeys && !this.keepEsc && !this.editing;
    }

    /** True where a press of Escape comes to the page as a key, so that a mouse let go without one was not let go by Escape. */
    get escReaches() {
      return !!document.fullscreenElement && (this.canLockKeys ? !this.escLeaves : this._hears);
    }

    /** Takes the keys over in full screen. Asking again for the same ones changes nothing. */
    holdKeys() {
      if (!this.fullscreen || !document.fullscreenElement || !this.canLockKeys) return;
      navigator.keyboard.lock(this.escLeaves ? LOCKED_KEYS : ['Escape', ...LOCKED_KEYS]).catch(() => {});
    }

    get locked() {
      return document.pointerLockElement === this.target;
    }

    /** Counts the notches of a wheel event. Browsers give 120 of `wheelDeltaY` for one, and pixels, lines or pages in `deltaY`. */
    _roll(e) {
      const n = e.wheelDeltaY ? e.wheelDeltaY / 120 : -e.deltaY / [100, 3, 1][e.deltaMode];
      if (Math.abs(n) > 0.8) { this.notches += Math.round(n); this._part = 0; return; }
      if (e.timeStamp - this._rolled > PAUSE || n * this._part < 0) this._part = 0;
      this._rolled = e.timeStamp;
      this._part += n;
      const whole = Math.trunc(this._part + Math.sign(n) * 1e-6);
      this.notches += whole;
      this._part -= whole;
    }

    /** The mouse acts on the world: captured (it is the crosshair), or a free cursor in an edit mode. */
    get pointing() {
      return this.locked || (this.editing && this.freeMouse && !this.covered());
    }

    _at(e) {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.over = e.target === this.target; // on the view itself, not on a button or a panel over it
    }

    /** Where the mouse points on the view, in CSS pixels: the middle while it is captured. */
    pointerPx() {
      return this.locked ? [window.innerWidth / 2, window.innerHeight / 2] : [this.pointer.x, this.pointer.y];
    }

    /** Captures the mouse, but not while it is the cursor of an edit mode: a panel that closes over one asks for it too. */
    lock() {
      if (this.editing && this.freeMouse) return;
      const root = document.documentElement;
      const capture = () => { const p = this.target.requestPointerLock(); if (p && p.catch) p.catch(() => {}); };
      this._calm = performance.now() + SETTLE;
      capture(); // before full screen, which uses up the click that both have to come from
      if (this.fullscreen && !document.fullscreenElement && root.requestFullscreen) {
        this._calm = Infinity;
        const input = this;
        const f = root.requestFullscreen({ get keyboardLock() { input._hears = true; return 'browser'; } }); // a browser that does not know the option never reads it
        if (f && f.then) {
          f.catch((err) => { if (err.name === 'NotSupportedError') { this._hears = false; return root.requestFullscreen(); } throw err; }).then(() => {
            this.holdKeys();
            if (!this.locked && !this.covered() && !(this.editing && this.freeMouse)) capture(); // the switch can shake it off
          }).catch(() => {}).then(() => { this._calm = performance.now() + SETTLE; });
        } else this._calm = performance.now() + SETTLE;
      }
      else this.holdKeys(); // already full screen: make sure the keys are still held
    }

    isDown(code) {
      return this.down.has(code);
    }

    /** True once per key press. */
    wasPressed(code) {
      return this.pressed.has(code);
    }

    /** -1, 0 or 1 from two sets of keys. */
    axis(negative, positive) {
      const n = negative.some((c) => this.down.has(c)) ? 1 : 0;
      const p = positive.some((c) => this.down.has(c)) ? 1 : 0;
      return p - n;
    }

    endFrame() {
      this.lookX = 0;
      this.lookY = 0;
      this.wheel = this.notches = 0;
      this.pressed.clear();
      const state = [this.locked, this.editing, this.freeMouse, this.covered()].join();
      if (state !== this._state) { this.release(); this.holdKeys(); } // the editor holds Escape too
      this._state = state;
      if (this._beat && performance.now() - this._beat.at > SILENT) { this.down.delete(this._beat.code); this._beat = null; }
    }
  }

  Input.typing = typing;
  Rome.Input = Input;
})(window.Rome);
