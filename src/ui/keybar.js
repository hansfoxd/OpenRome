/**
 * KeyBar: the strip along the foot of the view, which holds all there is to read and to press while walking and flying. At the left
 * where one is, and the clock, which is the button of time and weather too; in the middle of the window the compass between
 * the buttons; at the right what the crosshair is on. A red cord lies along its top edge (ui/barcord.js). The parts are in index.html, and ui/explore.js and main.js
 * write what they say. This file adds the buttons: a picture (ui/baricons.js) over its key; the name shows when a free mouse rests on it. They are
 * the switches one needs on the way and the doors to everything else: what there is
 * to see is under Explore (ui/explorepanel.js), how it looks and sounds under Settings, which also lists all the keys. H
 * hides the strip and brings it back (main.js); while it is hidden a small button in its place says so. A switch that is on is filled, and the key of a panel that is open is lit; a key with
 * nothing to do now is faint; edits that wait to be saved are counted on Builder. While the mouse is free a button can also be
 * clicked, which presses its key. The strip is away while the builder is open, which lists its own keys, and with the rest
 * of #explore in the games and the tours. `--foot` on the body is the room it takes: whatever stands at the foot of the
 * view adds it to its own distance (game.css). A long text on the thing aimed at stands over the strip.
 */
(function (Rome) {
  'use strict';

  const { el } = Rome.ui;

  // Line drawings on a 24 by 24 grid, for the menu of explore. Those of the strip itself are in Rome.barIcons.
  const ICONS = {
    icons: 'M12 21.5C8 16 5.5 13 5.5 9.5a6.5 6.5 0 0 1 13 0C18.5 13 16 16 12 21.5zM12 7a2.5 2.5 0 1 0 .1 0',
    evidence: 'M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 16.5l9 5 9-5',
    travel: 'M12 3v18M12 5h6l2.5 2.5L18 10h-6M12 11.5H6L3.5 14 6 16.5h6M9 21h6', // a signpost
    tours: 'M5 17a2 2 0 1 0 .1 0M7.5 19H15a3.5 3.5 0 0 0 0-7H9a3 3 0 0 1 0-6h4M16 2v7M16 2.5l5 2-5 2',
    paintings: 'M3 5h18v14H3zM6 16l4.5-5.5 3 3.5 2-2 2.5 4M15.5 8.2a1 1 0 1 0 .1 0',
    photo: 'M4 7.5h3.5L9 5h6l1.5 2.5H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1zM12 9.5a3.5 3.5 0 1 0 .1 0',
    coins: 'M12 3a9 9 0 1 0 .1 0M8 16.5c-2.5-3-2.3-7 .8-9.3M16 16.5c2.5-3 2.3-7-.8-9.3M10.3 9.5h3.4M12 9.5v5M10.3 14.5h3.4', // a I in a wreath
    graffiti: 'M3 20.5h18M5 16.5l1-4L16.5 2l3 3L9 15.5zM14 4.5l3 3', // a stylus on a line
  };

  /**
   * The slots, in groups: `one` is [icon, name of the key (core/keys.js), word] and, where the word is short for something, the whole of it, both shown on hover.
   * A click presses the key. `on(bar)`: the switch is on (`flips`), or the panel of the key open. `ready(bar)`: there is something for it to do.
   * `count(bar)`: a number to show on it, if it is not 0.
   */
  const GROUPS = [
    [ // left of the compass
      { one: ['slow', 'slow', 'Slow', 'Go slowly, on foot or in the air'], on: (b) => (b.player.flying ? b.player.slowFlight : b.player.slowWalk), flips: true },
      { one: ['fly', 'fly', 'Fly', Rome.keys.fill('Fly, with {rise} for up and {sink} for down')], on: (b) => b.player.flying, flips: true },
      { one: ['map', 'map', 'Map'] },
      { one: ['explore', 'explore', 'Explore', 'Explore: travel, tours, paintings, coins, and the icons and evidence colours over the city'], on: (b) => b.exploreOpen() },
    ],
    [ // right of it
      { one: ['photo', 'photo', 'Photo', 'Photo mode: a free camera, with the hour and the weather to choose'] },
      { one: ['settings', 'settings', 'Settings'] },
      { one: ['builder', 'builder', 'Builder'], count: (b) => b.waiting() },
      { one: ['menu', 'menu', 'Menu', 'The menu, which also frees the mouse'] },
    ],
  ];

  // The drawn ones are filled shapes, whatever the style round them says of lines; the thin line round them makes them a little bolder.
  const drawing = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (Rome.barIcons[name] ? Rome.barIcons[name] + '" style="fill:currentColor;stroke:currentColor;stroke-width:.35' : ICONS[name]) + '"/></svg>';

  const CORD = 8; // px that the cord stands over the strip

  class KeyBar {
    /** `root` is the #keybar element, `back` the small button that stands there while the strip is hidden. */
    constructor(root, back, game) {
      this.root = root;
      this.back = back;
      back.addEventListener('click', () => this._press(back, 'bar'));
      this.game = game;
      this.skyOpen = () => false; // main.js: the panel of T is open
      this.exploreOpen = () => false; // and that of R, or of the coins that it leads to
      this.waiting = () => 0; // main.js: how many edits wait to be saved
      this.wanted = true; // the setting
      this.clock = root.querySelector('#chip');
      this.light = el('i'); // the sun or the moon
      this.clock.prepend(this.light);
      this.clock.addEventListener('click', () => this._press(this.clock, 'time'));
      this.slots = [];
      const groups = GROUPS.map((group) => {
        const box = el('div', 'key-group');
        for (const def of group) box.append(this._slot(def));
        return box;
      });
      const compass = root.querySelector('#compass');
      compass.before(groups[0]);
      compass.after(groups[1]);
      this.cord = Rome.barCord = new Rome.BarCord(root);
      const resized = new ResizeObserver(() => this._foot()); // also when they come and go
      resized.observe(root);
      resized.observe(back);
      window.addEventListener('resize', () => this._foot());
    }

    get player() { return this.game.world.get(this.game.player, 'PlayerControlled'); }

    _slot(def) {
      const box = el('button', 'key-slot' + (def.flips ? ' flips' : ''));
      const slot = { def, box, icon: el('i'), key: el('kbd'), label: '' };
      slot.icon.innerHTML = drawing(def.one[0]);
      box.append(slot.icon, slot.key);
      box.type = 'button';
      box.tabIndex = -1;
      box.addEventListener('click', () => this._press(box, def.one[1]));
      if (def.count) box.append(slot.count = el('em'));
      this.slots.push(slot);
      return box;
    }

    /** What a click on `box` does: the key of `name`. */
    _press(box, name) {
      box.blur();
      Rome.keys.press(name);
    }

    /** The element of the button of `name`. */
    slotOf(name) {
      if (name === 'time') return this.clock;
      return this.slots.find((s) => s.def.one[1] === name).box;
    }

    setWanted(on) {
      this.wanted = on;
      this.sync();
    }

    /** Follows the game; called a few times a second. */
    sync() {
      const player = this.player;
      const building = !!this.game.edits.active;
      this.root.hidden = !this.wanted || building;
      this.back.hidden = this.wanted || building;
      if (this.root.hidden || !player) return;
      this.clock.classList.toggle('on', this.skyOpen());
      this.clock.classList.toggle('paused', Rome.clock.paused);
      const light = this.game.sky.sunElevation > -1 ? 'sun' : 'moon';
      if (light !== this._light) this.light.innerHTML = drawing(this._light = light);
      for (const s of this.slots) {
        const d = s.def, face = d.one, key = Rome.keys.label(face[1]);
        if (s.label !== key) { // the browser may tell later what is printed on it
          s.label = s.key.textContent = key;
          s.box.title = (face[3] || face[2]) + ' (' + key + ')';
          s.box.setAttribute('aria-label', s.box.title);
        }
        s.box.classList.toggle('on', !!d.on && !!d.on(this));
        s.box.classList.toggle('faint', !!d.ready && !d.ready(this));
        if (d.count) {
          const n = d.count(this), text = n ? String(n) : '';
          if (s.count.textContent !== text) {
            s.count.textContent = text;
            s.box.title = face[2] + ' (' + key + ')' + (n ? ': ' + n + (n === 1 ? ' edit waits' : ' edits wait') + ' to be saved' : '');
          }
        }
      }
    }

    _foot() {
      const h = this.root.offsetHeight;
      document.body.classList.toggle('with-keybar', h > 0);
      document.body.style.setProperty('--foot', (h ? h + CORD : this.back.offsetHeight) + 'px');
    }
  }

  KeyBar.drawing = drawing;
  Rome.KeyBar = KeyBar;
})(window.Rome);
