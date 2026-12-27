/**
 * Welcome: the word of welcome over the city, the first time somebody plays in this browser: what the city is made from, how sure
 * it is, and the way to the Explore menu. It is due until it has been closed once, which is kept in localStorage; `?welcome` in the
 * address shows it again. It stays away where the start screen does for a script or a test, and after a reload (ui/stay.js).
 * The grades, their colours and names are those of plan/schema.js.
 *
 * While it is open every key is its own, so that nothing happens behind it unseen: Enter walks on, R opens Explore, Esc closes it.
 */
(function (Rome) {
  'use strict';

  const { el, button } = Rome.ui;
  const KEY = 'rome-welcomed';
  const asked = (what) => new RegExp('[?&](' + what + ')\\b').test(window.location.search);

  /** Text with keys in it: 'Press [G] to see' shows the G as a key. */
  function words(tag, cls, text) {
    const e = el(tag, cls);
    text.split(/\[(\w+)\]/).forEach((part, i) => e.append(i % 2 ? el('kbd', null, part) : part));
    return e;
  }

  class Welcome {
    /** `root` is the empty #welcome element; `explore` opens the Explore menu. Made before the panels, to hear the keys before them. */
    constructor(root, game, explore) {
      this.root = root;
      this.game = game;
      this.explore = explore;
      this.open = false;
      this.onToggle = null; // fn(open)
      window.addEventListener('keydown', (e) => this._key(e), true);
    }

    /** Is it still to be shown? */
    get due() {
      if (asked('welcome')) return !window.RomeStay.again;
      if (window.RomeStay.again || navigator.webdriver || asked('bench|flytest|go')) return false;
      try { return window.localStorage.getItem(KEY) === null; } catch (e) { return true; /* storage blocked: every time */ }
    }

    show() {
      if (this.open) return;
      const box = el('div'), title = el('h2', null, 'Welcome to Rome!'), grades = el('ul'), foot = el('footer');
      title.id = 'welcome-title';
      for (const g of Object.values(Rome.schema.GRADES)) {
        const row = el('li'), chip = el('i', null, g.label);
        chip.style.backgroundColor = g.color;
        row.append(chip, g.name);
        grades.append(row);
      }
      const go = button('', () => this.close(), 'main'), more = button('', () => this._explore());
      go.append('Start walking ', el('kbd', null, 'Enter'));
      more.append('Explore ', el('kbd', null, Rome.keys.label('explore')));
      foot.append(more, go);
      box.append(
        title,
        el('p', null, 'It is the summer of AD 210, and the city is yours to explore.'),
        el('h3', null, 'What it is built from'),
        el('p', null, 'The plan follows the Forma Urbis, the map of Rome carved in marble in these very years, along with ruins, ancient texts and modern research. '
          + 'Gaps are filled with what was usual in Rome and in towns like Pompeii and Ostia.'),
        el('h3', null, 'How sure it is'),
        words('p', null, Rome.keys.fill('Every building has a grade for how well its place and ground plan are known. Press [{evidence}] to see it in colour:')),
        grades,
        el('p', 'welcome-note', 'Heights and decoration are often estimates. What is made up for the game is marked when you aim at it.'),
        el('h3', null, 'Where to begin'),
        words('p', null, Rome.keys.fill('Press [{explore}] for Explore: travel, guided tours, old paintings and lost coins. Aim at a monument and press [{history}] for its history. [{use}] opens doors and does what a button before you says, and [{menu}] is the menu.')),
        foot);
      this.root.replaceChildren(box);
      this.root.hidden = false;
      this.open = true;
      if (document.pointerLockElement) document.exitPointerLock();
      go.focus({ preventScroll: true });
      if (this.onToggle) this.onToggle(true);
    }

    /** `back`: take the mouse for looking round (not when something else is about to open). */
    close(back) {
      if (!this.open) return;
      this.open = false;
      this.root.hidden = true;
      this.root.replaceChildren();
      try { window.localStorage.setItem(KEY, '1'); } catch (e) { /* it comes again next time */ }
      if (back !== false) this.game.input.lock();
      if (this.onToggle) this.onToggle(false);
    }

    _explore() {
      this.close(false);
      this.explore();
    }

    _key(e) {
      if (!this.open || e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.code)) return;
      e.stopImmediatePropagation();
      if (e.code === 'Tab') return; // from one button to the other
      const on = document.activeElement, other = on && on.tagName === 'BUTTON' && !on.classList.contains('main');
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && other) return; // that button's
      e.preventDefault();
      if (e.repeat) return;
      if (Rome.keys.is(e, 'use')) this.close();
      else if (e.code === 'Escape') this.close(false); // the browser gives the mouse for a click or a key, but not for this one
      else if (Rome.keys.is(e, 'explore')) this._explore();
    }
  }

  Rome.Welcome = Welcome;
})(window.Rome);
