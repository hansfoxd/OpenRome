/**
 * PauseMenu: the menu of Esc in the walk: go on, the map, Explore, the settings, the sound and the keys. The world stands still while it is open. The browser frees the mouse by itself when Esc is pressed, so the menu opens
 * whenever the mouse was let go by hand (core/input.js, main.js). The games have pause cards of their own.
 *
 * Up and down choose a row, Enter or E opens it, Esc closes the menu. The browser does not give the mouse back for Esc, so a click does it then.
 */
(function (Rome) {
  'use strict';

  const { el } = Rome.ui;
  const CALM = 250; // ms in which the Esc that opened it does not close it again

  class PauseMenu extends Rome.BarPanel {
    /** `ways()`: the rows that there are now, [name of the key or '', words, fn]. */
    constructor(root, game, ways) {
      super(root, game, () => null);
      this.ways = ways;
      this._at = 0;
    }

    _build() {
      const head = el('header');
      this.title = el('b');
      head.append(this.title);
      this.list = el('div');
      const foot = el('p', 'bar-foot');
      for (const [key, what] of [['\u2191 \u2193', 'choose'], [Rome.keys.label('use'), 'open'], [Rome.keys.label('menu'), 'close']]) foot.append(el('kbd', null, key), ' ' + what + ' ');
      this.root.append(head, this.list, foot);
      this.rows = [];
    }

    show() {
      if (this.open) return;
      this.chosen = 0;
      this._at = performance.now();
      this.title.textContent = 'Paused';
      this.rows = [['', 'Go on', () => this.close()], ...this.ways()].map(([key, words, run], i) => {
        const b = el('button', 'pause-way');
        b.type = 'button';
        b.tabIndex = -1;
        b.append(el('span', null, words));
        if (key) b.append(el('kbd', null, Rome.keys.label(key)));
        const go = i ? () => { this.close(false); run(); } : run;
        b.addEventListener('click', go);
        b.addEventListener('pointerenter', () => { this.chosen = i; this.sync(); });
        return { b, go };
      });
      this.list.replaceChildren(...this.rows.map((r) => r.b));
      this.held = Rome.clock.held;
      Rome.clock.held = true;
      super.show();
    }

    close(back) {
      if (this.open) Rome.clock.held = this.held;
      super.close(back);
    }

    _key(e) {
      const n = this.rows.length;
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp' || e.code === 'KeyS' || e.code === 'KeyW') this.chosen = (this.chosen + (e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : n - 1)) % n;
      else if (Rome.keys.is(e, 'use')) { if (!e.repeat) this.rows[this.chosen].go(); }
      else if (Rome.keys.is(e, 'menu')) { if (!e.repeat && performance.now() - this._at > CALM) this.close(false); }
      else return false;
      return true;
    }

    sync() { this.rows.forEach(({ b }, i) => b.classList.toggle('on', i === this.chosen)); }
  }

  Rome.PauseMenu = PauseMenu;
})(window.Rome);
