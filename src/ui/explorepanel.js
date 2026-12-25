/**
 * ExplorePanel: the ways to see the city, in a small menu over the key bar (R): the travel menu (L), the guided tours (U), the
 * paintings (B) and the lost coins (N), and what can be laid over the city: the icons (Y) and the evidence colours (G). A click, or the
 * arrows and Enter, opens one. The last three have a switch instead, and the menu stays open for them. The coins are off until the
 * player wants to look for them, and their list opens with N while they are on. Their own keys open them as well, with the
 * menu open or not, and the menu presses those, so what opens is up to whoever listens to the key.
 */
(function (Rome) {
  'use strict';

  const { el } = Rome.ui;
  // [drawing of the key bar, key, name, what it is]
  const WAYS = [
    ['travel', 'L', 'Travel', 'Go to any place in the city'],
    ['tours', 'U', 'Tours', 'Fly along a guided tour'],
    ['paintings', 'B', 'Paintings', 'See Rome as painters saw it'],
    ['coins', 'N', 'Coins', ''],
    ['icons', 'Y', 'Icons', 'What each monument is'],
    ['evidence', 'G', 'Evidence', 'How sure each thing is'],
  ];
  const COINS = 3; // their place in it
  // Those of them that are switched on and off here.
  const SWITCHES = {
    coins: { on: (g) => g.coins.on, turn: (g) => g.coins.turn(!g.coins.on) },
    icons: { on: (g) => g.markers.enabled, turn: (g) => g.markers.toggle() },
    evidence: { on: (g) => g.overlay.active, turn: (g) => { g.overlay.active = !g.overlay.active; } },
  };

  class ExplorePanel extends Rome.BarPanel {
    _build() {
      const head = el('header'), close = Rome.ui.button('\u00d7', () => this.close(), 'ui-close');
      close.title = 'Close (R)';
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
        if (icon !== 'coins') b.append(el('kbd', null, key)); // N is for their list
        if (knob) { knob.append(el('i')); b.append(knob); b.setAttribute('role', 'switch'); }
        b.addEventListener('click', () => this._go(i));
        b.addEventListener('pointerenter', () => { this.chosen = i; this.sync(); });
        this.root.append(b);
        return { b, note, knob, turns };
      });
      const foot = el('p', 'bar-foot');
      for (const [key, what] of [['\u2191 \u2193', 'choose'], ['Enter', 'open or switch'], ['R', 'close']]) foot.append(el('kbd', null, key), ' ' + what + ' ');
      this.root.append(foot);
    }

    _go(i) {
      const { turns } = this.rows[i];
      if (turns) { turns.turn(this.game); this.sync(); return; }
      this.close(false);
      for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'Key' + WAYS[i][1], cancelable: true }));
    }

    _key(e) {
      const n = this.rows.length;
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') this.chosen = (this.chosen + (e.code === 'ArrowDown' ? 1 : n - 1)) % n;
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (!e.repeat) this._go(this.chosen); }
      else if (e.code === 'KeyN' && !this.game.coins.on) { if (!e.repeat) this._go(COINS); }
      else if (e.code === 'KeyY' || e.code === 'KeyG') { if (!e.repeat) this._go(WAYS.findIndex((w) => 'Key' + w[1] === e.code)); }
      else if (e.code === 'KeyR' || e.code === 'Escape') { if (!e.repeat) this.close(); }
      else return false;
      return true;
    }

    show() {
      this.chosen = 0;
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
      this.rows[COINS].note.textContent = coins.on ? coins.count + ' of ' + coins.all.length + ' found, N for clues' : 'Look for ' + coins.all.length + ' lost coins';
    }
  }

  Rome.ExplorePanel = ExplorePanel;
})(window.Rome);
