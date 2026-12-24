/**
 * ExplorePanel: the ways to see the city, in a small menu over the key bar (R): the travel menu (L), the guided tours (U), the
 * paintings (B) and the lost coins (N). A click, or the arrows and Enter, opens one. Their own keys open them as well, with the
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
  ];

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
        b.append(picture, words, el('kbd', null, key));
        b.addEventListener('click', () => this._go(i));
        b.addEventListener('pointerenter', () => { this.chosen = i; this.sync(); });
        this.root.append(b);
        return { b, note };
      });
      const foot = el('p', 'bar-foot');
      for (const [key, what] of [['\u2191 \u2193', 'choose'], ['Enter', 'open'], ['R', 'close']]) foot.append(el('kbd', null, key), ' ' + what + ' ');
      this.root.append(foot);
    }

    _go(i) {
      this.close(false);
      for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'Key' + WAYS[i][1], cancelable: true }));
    }

    _key(e) {
      const n = this.rows.length;
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') this.chosen = (this.chosen + (e.code === 'ArrowDown' ? 1 : n - 1)) % n;
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (!e.repeat) this._go(this.chosen); }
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
      this.rows.forEach(({ b }, i) => b.classList.toggle('on', i === this.chosen));
      this.rows[3].note.textContent = coins.count + ' of ' + coins.all.length + ' lost coins found';
    }
  }

  Rome.ExplorePanel = ExplorePanel;
})(window.Rome);
