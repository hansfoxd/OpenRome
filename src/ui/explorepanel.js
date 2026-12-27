/**
 * ExplorePanel: the ways to see the city, in a small menu over the key bar (R): the travel menu (L), the guided tours (U), the
 * paintings (B), writing on the walls and the lost coins (N), and what can be laid over the city: the icons (Y) and the evidence colours (G). A click, or the
 * arrows and Enter, opens one. The last three have a switch instead, and the menu stays open for them. Writing is done at a wall: where there is none,
 * its row says how, under itself. The coins are off until the
 * player wants to look for them, and their list opens with N while they are on. Their own keys open them as well, with the
 * menu open or not, and the menu presses those, so what opens is up to whoever listens to the key.
 */
(function (Rome) {
  'use strict';

  const { el } = Rome.ui;
  // [drawing of the key bar, name of the key (core/keys.js) or '', name, what it is]
  const WAYS = [
    ['travel', 'travel', 'Travel', 'Go to any place in the city'],
    ['tours', 'tours', 'Tours', 'Fly along a guided tour'],
    ['paintings', 'paintings', 'Paintings', 'See Rome as painters saw it'],
    ['graffiti', '', 'Graffiti', 'Write on the wall before you'],
    ['coins', 'coins', 'Coins', ''],
    ['icons', 'icons', 'Icons', 'What each monument is'],
    ['evidence', 'evidence', 'Evidence', 'How sure each thing is'],
  ];
  const COINS = 4; // their place in it
  // Those of them that are switched on and off here.
  const SWITCHES = {
    coins: { on: (g) => g.coins.on, turn: (g) => g.coins.turn(!g.coins.on) },
    icons: { on: (g) => g.markers.enabled, turn: (g) => g.markers.toggle() },
    evidence: { on: (g) => g.overlay.active, turn: (g) => { g.overlay.active = !g.overlay.active; } },
  };

  // Those that have nothing to open from here, and what is said of them.
  const ABOUT = {
    graffiti: 'Close by, this lets you write a name or a few words on it. At a text of yours it rubs it out. Only you see them, as they are kept in this browser.',
  };

  class ExplorePanel extends Rome.BarPanel {
    _build() {
      const head = el('header'), close = Rome.ui.button('\u00d7', () => this.close(), 'ui-close');
      close.title = Rome.keys.fill('Close ({explore})');
      head.append(el('b', null, 'Explore'), el('span'), close);
      this.root.append(head);
      this.chosen = 0;
      this.rows = WAYS.map(([icon, key, name, about], i) => {
        const b = el('button', 'explore-way'), picture = el('i'), words = el('span'), note = el('small', null, about);
        b.type = 'button';
        b.tabIndex = -1;
        picture.innerHTML = Rome.KeyBar.drawing(icon);
        words.append(el('b', null, name), note);
        const turns = SWITCHES[icon], knob = turns ? el('span', 'ui-switch') : null;
        b.append(picture, words);
        if (key && icon !== 'coins') b.append(el('kbd', null, Rome.keys.label(key))); // that key is for their list
        const told = ABOUT[icon] ? el('p', 'explore-about', ABOUT[icon]) : null;
        if (told) b.setAttribute('aria-expanded', 'false');
        if (knob) { knob.append(el('i')); b.append(knob); b.setAttribute('role', 'switch'); }
        b.addEventListener('click', () => this._go(i));
        b.addEventListener('pointerenter', () => { this.chosen = i; this.sync(); });
        this.root.append(b);
        if (told) { told.hidden = true; this.root.append(told); }
        return { b, note, knob, turns, told };
      });
      const foot = el('p', 'bar-foot');
      for (const [key, what] of [['\u2191 \u2193', 'choose'], [Rome.keys.label('use'), 'open or switch'], [Rome.keys.label('explore'), 'close']]) foot.append(el('kbd', null, key), ' ' + what + ' ');
      this.root.append(foot);
    }

    _go(i) {
      const { turns, told } = this.rows[i];
      if (told) {
        const why = this.game.graffiti.write();
        if (!why) { this.close(false); return; }
        told.textContent = why + '. ' + ABOUT[WAYS[i][0]];
        this._tell(this.rows[i], true);
        return;
      }
      if (turns) { turns.turn(this.game); this.sync(); return; }
      this.close(false);
      Rome.keys.press(WAYS[i][1]);
    }

    /** Shows or hides what is said of a row. */
    _tell({ b, told }, on) {
      told.hidden = !on;
      b.setAttribute('aria-expanded', String(on));
    }

    _key(e) {
      const n = this.rows.length;
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') this.chosen = (this.chosen + (e.code === 'ArrowDown' ? 1 : n - 1)) % n;
      else if (Rome.keys.is(e, 'use')) { if (!e.repeat) this._go(this.chosen); }
      else if (Rome.keys.is(e, 'coins') && !this.game.coins.on) { if (!e.repeat) this._go(COINS); }
      else if (Rome.keys.is(e, 'icons', 'evidence')) { if (!e.repeat) this._go(WAYS.findIndex((w) => w[1] && Rome.keys.is(e, w[1]))); }
      else if (Rome.keys.is(e, 'explore', 'menu')) { if (!e.repeat) this.close(); }
      else return false;
      return true;
    }

    show() {
      this.chosen = 0;
      for (const row of this.rows) if (row.told) this._tell(row, false);
      super.show();
    }

    sync() {
      const { coins } = this.game;
      this.rows.forEach(({ b, knob, turns }, i) => {
        b.classList.toggle('on', i === this.chosen);
        if (!turns) return;
        const on = turns.on(this.game);
        knob.classList.toggle('on', on);
        b.setAttribute('aria-checked', String(on));
      });
      this.rows[COINS].note.textContent = coins.on ? coins.count + ' of ' + coins.all.length + Rome.keys.fill(' found, {coins} for clues') : 'Look for ' + coins.all.length + ' lost coins';
    }
  }

  Rome.ExplorePanel = ExplorePanel;
})(window.Rome);
