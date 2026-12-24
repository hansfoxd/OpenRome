/**
 * KeyBar: the keys of walking and flying, in a bar at the foot of the view. Folded, as it is at first, it has the main ones
 * alone, each a picture with its key as a small badge on the corner, and beside it the door or the notes while there is one to use. H opens it to all
 * the keys with their names and folds it again, and the choice is kept. The moves have the same place on foot and in the air and change their words with F. A switch that is on is lit; a key with
 * nothing to work on now (no door near, no notes on what is aimed at) is faint. While the mouse is free a slot can also be
 * clicked, which presses its key. The bar is away while the builder is open, which lists its own keys, and with the rest
 * of #explore in the games and the tours. `--foot` on the body is the room it takes: whatever stands at the foot of the
 * view adds it to its own distance (game.css). `--foot-side` is the same for the
 * coordinates at the left, 0 while they fit beside the bar, and `--foot-card` for the card at the right of what is aimed at.
 * That card stays beside the bar if it can: `--beside` is how wide it may be there, and the bar moves to the left for it.
 */
(function (Rome) {
  'use strict';

  const { el } = Rome.ui;
  const GAP = 10; // px between the bar and the edge of the window, as in game.css
  const COORDS = 690; // px to the left of the bar that the coordinates need, with the long name of a made-up thing in them
  const CARD = { most: 384, good: 300, least: 210 }; // px: the width of the card of what is aimed at; the bar moves only for less than `good`
  const EDGES = 20; // px of air on both sides of that card
  const PASSING = 92; // px beside the folded bar for the door and the notes
  const KEY = 'KeyH'; // opens and folds the bar

  // Line drawings on a 24 by 24 grid.
  const ICONS = {
    move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
    sprint: 'M15 3.5a1.8 1.8 0 1 0 .1 0M7 9l4-2.5 4 2-3 5 4 3-1 5M12 13.5l-2 3.5-5 .5M15 8.5l2 3 3.5-.5',
    faster: 'M4 5l7 7-7 7M12 5l7 7-7 7',
    slow: 'M2.5 16a7.5 9 0 0 1 15 0zM17.5 16c3 0 5-.9 5-3.6 0-1.6-1.1-2.7-2.5-2.7-1.5 0-2.4 1-3 2.3M5 16v3.5h2M13 16v3.5h2M7.2 7.8L10 11.5l2.8-3.7M10 11.5V16', // a turtle
    jump: 'M12 15V4M7.5 8.5L12 4l4.5 4.5M4 20c2-3 14-3 16 0',
    up: 'M12 20V5M6 11l6-6 6 6',
    crouch: 'M12 3v9M7.5 8L12 12.5 16.5 8M4 20c0-5 16-5 16 0z',
    down: 'M12 4v15M6 13l6 6 6-6',
    zoom: 'M10.5 4a6.5 6.5 0 1 0 .1 0M15.3 15.3L21 21M10.5 7.5v6M7.5 10.5h6',
    fly: 'M2 10c3.5-4.5 8-3.5 10 2.5 2-6 6.5-7 10-2.5-4-1-7.5 1.5-10 7.5-2.5-6-6-8.5-10-7.5z',
    walk: 'M8 3c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM6 15.5h4v1.5a2 2 0 0 1-4 0zM16 7c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM14 19.5h4v.5a2 2 0 0 1-4 0z',
    door: 'M5 21V8a7 7 0 0 1 14 0v13M3 21h18M12 1.5V21M9.5 13v2M14.5 13v2',
    notes: 'M5 5c0-1.5 1-2 2-2h12v14H7c-1 0-2 .7-2 2s1 2 2 2h12M5 5v14M9 7h6M9 10.5h6',
    sky: 'M8.3 16.8A7 7 0 1 1 16.9 8.7M10 6v4l-2.7 1.5M11.5 21.5a3 3 0 0 1-.3-6 4.3 4.3 0 0 1 8.2-.4 3.2 3.2 0 0 1-.4 6.4z', // a clock and a cloud
    pause: 'M8.5 5v14M15.5 5v14',
    icons: 'M12 21.5C8 16 5.5 13 5.5 9.5a6.5 6.5 0 0 1 13 0C18.5 13 16 16 12 21.5zM12 7a2.5 2.5 0 1 0 .1 0',
    evidence: 'M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 16.5l9 5 9-5',
    sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.5 4.5 0 0 1 0 6M18 6a9 9 0 0 1 0 12',
    muted: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
    map: 'M3 6l6-2.5 6 2.5 6-2.5V18l-6 2.5L9 18l-6 2.5zM9 3.5V18M15 6v14.5',
    travel: 'M12 3a9 9 0 1 0 .1 0M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z',
    tours: 'M5 17a2 2 0 1 0 .1 0M7.5 19H15a3.5 3.5 0 0 0 0-7H9a3 3 0 0 1 0-6h4M16 2v7M16 2.5l5 2-5 2',
    paintings: 'M3 5h18v14H3zM6 16l4.5-5.5 3 3.5 2-2 2.5 4M15.5 8.2a1 1 0 1 0 .1 0',
    shot: 'M4 7.5h3.5L9 5h6l1.5 2.5H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1zM12 9.5a3.5 3.5 0 1 0 .1 0',
    settings: 'M4 7h9M17 7h3M15 5a2 2 0 1 0 .1 0M4 17h3M11 17h9M9 15a2 2 0 1 0 .1 0',
    builder: 'M12.5 8.5l-9 9a1.8 1.8 0 0 0 0 2.5l.5.5a1.8 1.8 0 0 0 2.5 0l9-9M9.5 4.5c3-2 6-1.5 8.5 1l3.5 3.5-4 4z',
    more: 'M6 14l6-6 6 6',
    less: 'M6 10l6 6 6-6',
    full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    mouse: 'M12 3a6 6 0 0 1 6 6v6a6 6 0 0 1-12 0V9a6 6 0 0 1 6-6zM12 3v7M6 10h12',
  };

  /** Keys that are drawn on the badge, being too long to write there. */
  const DRAWN = {
    'Right click': '<svg viewBox="0 0 10 13" aria-hidden="true"><path d="M5 .7a4.3 4.3 0 0 1 4.3 4.3v3a4.3 4.3 0 0 1-8.6 0V5A4.3 4.3 0 0 1 5 .7z"/><path class="full" d="M5 .7a4.3 4.3 0 0 1 4.3 4.3v1H5z"/></svg>', // a mouse with its right button filled
  };

  /**
   * The slots, in groups. On foot and in the air: `walk` and `fly`, each [icon, key, word] and, where the word is short for something, the whole of it, shown on hover; `one` where they are the same.
   * `held` and `free`: while the mouse is captured, and while it is not. `heard` and `muted`: while the sound is on, and while it is off.
   * `press` is the code of the key a click presses, left out for keys that are held. `on(bar)`: the switch is on. `ready(bar)`: there is something to use it on.
   * `main`: also in the folded bar, always or only on foot or in the air ('walk', 'fly'). Left out, a slot with `ready` is there while it is ready; false keeps it away.
   */
  const GROUPS = [
    [
      { one: ['move', 'WASD', 'Move'], main: true },
      { walk: ['sprint', 'Shift', 'Sprint'], fly: ['faster', 'Shift', 'Faster'], main: true },
      { one: ['slow', 'Z', 'Slow'], press: 'KeyZ', on: (b) => (b.player.flying ? b.player.slowFlight : b.player.slowWalk) },
      { walk: ['jump', 'Space', 'Jump'], fly: ['up', 'E', 'Up'], main: true },
      { walk: ['crouch', 'C', 'Crouch'], fly: ['down', 'Q', 'Down'], main: 'fly' },
      { one: ['zoom', 'Right click', 'Zoom'] },
      { walk: ['fly', 'F', 'Fly'], fly: ['walk', 'F', 'Walk'], press: 'KeyF', main: true },
    ],
    [
      { one: ['door', 'V', 'Door'], press: 'KeyV', ready: (b) => !!b.game.doors && !!b.game.doors.near },
      { one: ['notes', 'I', 'Notes'], press: 'KeyI', ready: (b) => b.hasNotes() },
    ],
    [
      { one: ['sky', 'T', 'Sky', 'Time and weather'], press: 'KeyT', on: (b) => b.skyOpen() },
      { one: ['pause', 'Bksp', 'Pause'], press: 'Backspace', on: () => Rome.clock.paused },
    ],
    [
      { one: ['icons', 'Y', 'Icons'], press: 'KeyY', on: (b) => b.game.markers.enabled },
      { one: ['evidence', 'G', 'Evidence'], press: 'KeyG', on: (b) => b.game.overlay.active },
      { heard: ['sound', 'P', 'Sound', 'Sound and music'], muted: ['muted', 'P', 'Muted', 'Sound and music, switched off now'], press: 'KeyP', on: (b) => b.soundOpen() },
    ],
    [
      { one: ['map', 'M', 'Map'], press: 'KeyM', main: true },
      { one: ['travel', 'L', 'Travel'], press: 'KeyL', main: true },
      { one: ['tours', 'U', 'Tours'], press: 'KeyU' },
      { one: ['paintings', 'B', 'Paintings'], press: 'KeyB' },
      { one: ['shot', 'X', 'Screenshot', 'Save a picture of the view without the interface'], press: 'KeyX' },
    ],
    [
      { one: ['settings', 'O', 'Settings'], press: 'KeyO', main: true },
      { one: ['builder', 'Tab', 'Builder'], press: 'Tab', main: true },
      { held: ['mouse', 'Esc', 'Mouse', 'Free the mouse'], free: ['full', 'Esc', 'Exit', 'Leave full screen'], press: 'Escape', on: (b) => !b.game.input.locked && !!document.fullscreenElement, ready: (b) => b.game.input.locked || !!document.fullscreenElement, main: false },
    ],
    [
      { folded: ['more', 'H', 'More'], open: ['less', 'H', 'Less'], press: KEY, main: true },
    ],
  ];

  const drawing = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[name] + '"/></svg>';

  class KeyBar {
    /** `root` is the empty #keybar element. `hasNotes()` says whether there are research notes on what is aimed at. */
    constructor(root, game, hasNotes) {
      this.root = root;
      this.game = game;
      this.hasNotes = hasNotes;
      this.skyOpen = () => false; // main.js: the panel of T is open
      this.soundOpen = () => false; // and that of P
      this.wanted = true; // the setting
      this.full = !!Rome.quality.saved.keybarFull;
      this.slots = [];
      this.groups = [];
      for (const group of GROUPS) {
        const box = el('div', 'key-group' + (group.some((d) => d.main) ? '' : ' passing'));
        for (const def of group) box.append(this._slot(def));
        root.append(box);
        this.groups.push(box);
      }
      new ResizeObserver(() => this._foot()).observe(root); // also when it comes and goes
      window.addEventListener('resize', () => this._foot());
      window.addEventListener('keydown', (e) => {
        if (e.code !== KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || Rome.Input.typing(e)) return;
        if (!root.offsetHeight || game.input.covered()) return; // H is the map's while that is open
        this.full = !this.full;
        Rome.quality.save({ keybarFull: this.full });
        this.sync();
      });
    }

    get player() { return this.game.world.get(this.game.player, 'PlayerControlled'); }

    _slot(def) {
      const works = !!def.press, box = el(works ? 'button' : 'div', 'key-slot');
      const slot = { def, box, icon: el('i'), key: el('kbd'), word: el('span'), face: null };
      const top = el('div', 'key-top');
      top.append(slot.icon, slot.key);
      box.append(top, slot.word);
      if (works) {
        box.type = 'button';
        box.tabIndex = -1; // Tab is the builder's
        box.addEventListener('click', () => {
          box.blur();
          for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: def.press, cancelable: true }));
        });
      }
      this.slots.push(slot);
      return box;
    }

    /** The element of the slot whose key is `press`. */
    slotOf(press) {
      return this.slots.find((s) => s.def.press === press).box;
    }

    setWanted(on) {
      this.wanted = on;
      this.sync();
    }

    /** Whether a slot is in the bar now. */
    _shown(d, player) {
      if (this.full || d.main === true) return true;
      if (d.main === undefined) return !!d.ready && !!d.ready(this);
      return d.main === (player.flying ? 'fly' : 'walk');
    }

    /** Follows the game; called a few times a second. */
    sync() {
      const player = this.player;
      this.root.hidden = !this.wanted || !!this.game.edits.active;
      if (this.root.hidden || !player) return;
      this.root.classList.toggle('folded', !this.full);
      for (const s of this.slots) {
        const d = s.def, face = d.one || (d.heard ? (this.game.audio && !this.game.audio.muted ? d.heard : d.muted) : d.open ? (this.full ? d.open : d.folded) : d.held ? (!this.game.input.locked && document.fullscreenElement ? d.free : d.held) : player.flying ? d.fly : d.walk);
        s.box.hidden = !this._shown(d, player);
        if (s.face !== face) {
          s.face = face;
          s.icon.innerHTML = drawing(face[0]);
          if (DRAWN[face[1]]) s.key.innerHTML = DRAWN[face[1]]; else s.key.textContent = face[1];
          s.key.classList.toggle('long', !DRAWN[face[1]] && face[1].length > 1);
          s.word.textContent = face[2];
          s.box.title = (face[3] || face[2]) + ' (' + face[1] + ')';
        }
        s.box.classList.toggle('on', !!d.on && !!d.on(this));
        s.box.classList.toggle('faint', !!d.ready && !d.ready(this));
      }
      for (const g of this.groups) g.hidden = !g.querySelector('.key-slot:not([hidden])');
    }

    _foot() {
      const h = this.root.offsetHeight, body = document.body, side = (window.innerWidth - this.root.offsetWidth) / 2;
      const middle = side - EDGES - (this.full ? 0 : PASSING); // the room for the card with the bar in the middle
      let shift = middle >= CARD.good ? 0 : Math.max(0, Math.min(CARD.most - middle, side - GAP));
      if (middle + shift < CARD.least) shift = 0; // no use: the card goes over the bar
      const room = Math.floor(middle + shift), beside = room >= CARD.least, over = h + GAP + 'px';
      this.root.style.marginLeft = -shift + 'px';
      body.classList.toggle('with-keybar', h > 0);
      body.style.setProperty('--foot', (h ? h + GAP : 0) + 'px');
      body.style.setProperty('--foot-side', h && side - shift < COORDS ? over : '0px');
      body.style.setProperty('--foot-card', h && !beside ? over : '0px');
      body.style.setProperty('--beside', (h && beside ? Math.min(room, CARD.most) : CARD.most) + 'px');
    }
  }

  KeyBar.drawing = drawing;
  Rome.KeyBar = KeyBar;
})(window.Rome);
