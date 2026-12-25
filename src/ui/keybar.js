/**
 * KeyBar: the strip along the foot of the view, which holds all there is to read and to press while walking and flying. At the left
 * where one is, and the clock, which is the button of time and weather too; in the middle the compass between
 * the buttons; at the right what the crosshair is on. The parts are in index.html, and ui/explore.js and main.js
 * write what they say. This file adds the buttons: a picture with its key as a small badge on the corner, and a name. They are
 * the switches one needs on the way and the doors to everything else: what there is
 * to see is under Explore (ui/explorepanel.js), how it looks and sounds under Settings, which also lists all the keys. H
 * hides the strip and brings it back (main.js). A switch that is on is filled, and the key of a panel that is open is lit; a key with
 * nothing to do now is faint; edits that wait to be saved are counted on Builder. While the mouse is free a button can also be
 * clicked, which presses its key. The strip is away while the builder is open, which lists its own keys, and with the rest
 * of #explore in the games and the tours. `--foot` on the body is the room it takes: whatever stands at the foot of the
 * view adds it to its own distance (game.css). A long text on the thing aimed at stands over the strip.
 */
(function (Rome) {
  'use strict';

  const { el } = Rome.ui;

  // Line drawings on a 24 by 24 grid.
  const ICONS = {
    slow: 'M2.5 16a7.5 9 0 0 1 15 0zM17.5 16c3 0 5-.9 5-3.6 0-1.6-1.1-2.7-2.5-2.7-1.5 0-2.4 1-3 2.3M5 16v3.5h2M13 16v3.5h2M7.2 7.8L10 11.5l2.8-3.7M10 11.5V16', // a turtle
    fly: 'M2 10c3.5-4.5 8-3.5 10 2.5 2-6 6.5-7 10-2.5-4-1-7.5 1.5-10 7.5-2.5-6-6-8.5-10-7.5z',
    time: 'M12 3a9 9 0 1 0 .1 0M12 7v5.2l3.5 2',
    icons: 'M12 21.5C8 16 5.5 13 5.5 9.5a6.5 6.5 0 0 1 13 0C18.5 13 16 16 12 21.5zM12 7a2.5 2.5 0 1 0 .1 0',
    evidence: 'M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 16.5l9 5 9-5',
    map: 'M3 6l6-2.5 6 2.5 6-2.5V18l-6 2.5L9 18l-6 2.5zM9 3.5V18M15 6v14.5',
    explore: 'M12 3a9 9 0 1 0 .1 0M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z', // a compass
    // these are in the menu of explore, and so are icons and evidence (ui/explorepanel.js)
    travel: 'M12 3v18M12 5h6l2.5 2.5L18 10h-6M12 11.5H6L3.5 14 6 16.5h6M9 21h6', // a signpost
    tours: 'M5 17a2 2 0 1 0 .1 0M7.5 19H15a3.5 3.5 0 0 0 0-7H9a3 3 0 0 1 0-6h4M16 2v7M16 2.5l5 2-5 2',
    paintings: 'M3 5h18v14H3zM6 16l4.5-5.5 3 3.5 2-2 2.5 4M15.5 8.2a1 1 0 1 0 .1 0',
    photo: 'M4 7.5h3.5L9 5h6l1.5 2.5H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1zM12 9.5a3.5 3.5 0 1 0 .1 0',
    coins: 'M12 3a9 9 0 1 0 .1 0M8 16.5c-2.5-3-2.3-7 .8-9.3M16 16.5c2.5-3 2.3-7-.8-9.3M10.3 9.5h3.4M12 9.5v5M10.3 14.5h3.4', // a I in a wreath
    graffiti: 'M3 20.5h18M5 16.5l1-4L16.5 2l3 3L9 15.5zM14 4.5l3 3', // a stylus on a line
    settings: 'M4 7h9M17 7h3M15 5a2 2 0 1 0 .1 0M4 17h3M11 17h9M9 15a2 2 0 1 0 .1 0',
    builder: 'M12.5 8.5l-9 9a1.8 1.8 0 0 0 0 2.5l.5.5a1.8 1.8 0 0 0 2.5 0l9-9M9.5 4.5c3-2 6-1.5 8.5 1l3.5 3.5-4 4z',
    full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    mouse: 'M12 3a6 6 0 0 1 6 6v6a6 6 0 0 1-12 0V9a6 6 0 0 1 6-6zM12 3v7M6 10h12',
  };

  /**
   * The slots, in groups: `one` is [icon, key, word] and, where the word is short for something, the whole of it, shown on hover.
   * `held` and `free`: while the mouse is captured, and while it is not.
   * `press` is the code of the key a click presses, `on(bar)`: the switch is on (`flips`), or the panel of the key open. `ready(bar)`: there is something for it to do.
   * `count(bar)`: a number to show on it, if it is not 0.
   */
  const GROUPS = [
    [ // left of the compass
      { one: ['slow', 'Z', 'Slow', 'Go slowly, on foot or in the air'], press: 'KeyZ', on: (b) => (b.player.flying ? b.player.slowFlight : b.player.slowWalk), flips: true },
      { one: ['fly', 'F', 'Fly'], press: 'KeyF', on: (b) => b.player.flying, flips: true },
      { one: ['map', 'M', 'Map'], press: 'KeyM' },
      { one: ['explore', 'R', 'Explore', 'Explore: travel, tours, paintings, coins, and the icons and evidence colours over the city'], press: 'KeyR', on: (b) => b.exploreOpen() },
    ],
    [ // right of it
      { one: ['photo', 'X', 'Photo', 'Photo mode: a free camera, with the hour and the weather to choose'], press: 'KeyX' },
      { one: ['settings', 'O', 'Settings'], press: 'KeyO' },
      { one: ['builder', 'Tab', 'Builder'], press: 'Tab', count: (b) => b.waiting() },
      { held: ['mouse', 'Esc', 'Mouse', 'Free the mouse'], free: ['full', 'Esc', 'Exit', 'Leave full screen'], press: 'Escape', on: (b) => !b.game.input.locked && !!document.fullscreenElement, ready: (b) => b.game.input.locked || !!document.fullscreenElement },
    ],
  ];

  const drawing = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[name] + '"/></svg>';

  class KeyBar {
    /** `root` is the #keybar element. */
    constructor(root, game) {
      this.root = root;
      this.game = game;
      this.skyOpen = () => false; // main.js: the panel of T is open
      this.exploreOpen = () => false; // and that of R, or of the coins that it leads to
      this.waiting = () => 0; // main.js: how many edits wait to be saved
      this.wanted = true; // the setting
      this.clock = root.querySelector('#chip');
      this.clock.insertAdjacentHTML('afterbegin', drawing('time'));
      this.clock.addEventListener('click', () => this._press(this.clock, 'KeyT'));
      this.slots = [];
      const groups = GROUPS.map((group) => {
        const box = el('div', 'key-group');
        for (const def of group) box.append(this._slot(def));
        return box;
      });
      const compass = root.querySelector('#compass');
      compass.before(groups[0]);
      compass.after(groups[1]);
      new ResizeObserver(() => this._foot()).observe(root); // also when it comes and goes
      window.addEventListener('resize', () => this._foot());
    }

    get player() { return this.game.world.get(this.game.player, 'PlayerControlled'); }

    _slot(def) {
      const box = el('button', 'key-slot' + (def.flips ? ' flips' : ''));
      const slot = { def, box, icon: el('i'), key: el('kbd'), word: el('span'), face: null };
      const top = el('div', 'key-top');
      top.append(slot.icon, slot.key);
      box.append(top, slot.word);
      box.type = 'button';
      box.tabIndex = -1; // Tab is the builder's
      box.addEventListener('click', () => this._press(box, def.press));
      if (def.count) box.append(slot.count = el('em'));
      this.slots.push(slot);
      return box;
    }

    /** What a click on `box` does: the key `code`. */
    _press(box, code) {
      box.blur();
      for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code, cancelable: true }));
    }

    /** The element of the button whose key is `press`. */
    slotOf(press) {
      if (press === 'KeyT') return this.clock;
      return this.slots.find((s) => s.def.press === press).box;
    }

    setWanted(on) {
      this.wanted = on;
      this.sync();
    }

    /** Follows the game; called a few times a second. */
    sync() {
      const player = this.player;
      this.root.hidden = !this.wanted || !!this.game.edits.active;
      if (this.root.hidden || !player) return;
      this.clock.classList.toggle('on', this.skyOpen());
      this.clock.classList.toggle('paused', Rome.clock.paused);
      for (const s of this.slots) {
        const d = s.def, face = d.one || (document.fullscreenElement && (!this.game.input.locked || this.game.input.escLeaves) ? d.free : d.held);
        if (s.face !== face) {
          s.face = face;
          s.icon.innerHTML = drawing(face[0]);
          s.key.textContent = face[1];
          s.key.classList.toggle('long', face[1].length > 1);
          s.word.textContent = face[2];
          s.box.title = (face[3] || face[2]) + ' (' + face[1] + ')';
        }
        s.box.classList.toggle('on', !!d.on && !!d.on(this));
        s.box.classList.toggle('faint', !!d.ready && !d.ready(this));
        if (d.count) {
          const n = d.count(this), text = n ? String(n) : '';
          if (s.count.textContent !== text) {
            s.count.textContent = text;
            s.box.title = face[2] + ' (' + face[1] + ')' + (n ? ': ' + n + (n === 1 ? ' edit waits' : ' edits wait') + ' to be saved' : '');
          }
        }
      }
    }

    _foot() {
      const h = this.root.offsetHeight;
      document.body.classList.toggle('with-keybar', h > 0);
      document.body.style.setProperty('--foot', h + 'px');
    }
  }

  KeyBar.drawing = drawing;
  Rome.KeyBar = KeyBar;
})(window.Rome);
