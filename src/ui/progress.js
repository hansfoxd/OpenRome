/**
 * Progress: how far the player has come in what the game keeps count of, such as the lost coins (ecs/systems/coins.js). One entry of this
 * browser holds it all, a part for each: { rome: 'progress', version: 1, parts: { coins: {...} } }. A part is a plain object that
 * only its owner reads and writes. It is no city data and no setting (ui/quality.js): it is never in the builder's Save.
 *
 *   Rome.progress.get('coins')            the part, {} if there is none; a copy, so changing it keeps nothing
 *   Rome.progress.keep('coins', {...})    puts it in the place of the old one, at once; null forgets it
 *   Rome.progress.watch('coins', fn)      fn(part) after every change, from here or from another tab of the game
 *
 * The tab has a copy (sessionStorage), and each says when it was written (`at`, ms). A browser that opens the game from disk may give the next page an empty
 * localStorage, or an old one, when the game loads itself again. Then the newer copy is put back.
 */
(function (Rome) {
  'use strict';

  const KEY = 'rome.progress';

  class Progress {
    constructor() {
      this.parts = {};
      this.kept = true; // false when the browser refuses to keep it: then it lasts as long as the page
      this.watchers = [];
      this._restore();
      this._read();
      window.addEventListener('storage', (e) => { if (e.key === KEY) { this._read(); for (const w of this.watchers) w.fn(this.get(w.part)); } });
    }

    _restore() {
      try {
        const at = (text) => (text ? JSON.parse(text).at || 1 : 0), copy = window.sessionStorage.getItem(KEY);
        if (at(copy) > at(window.localStorage.getItem(KEY))) window.localStorage.setItem(KEY, copy);
      } catch (e) { /* storage blocked */ }
    }

    _read() {
      try {
        const json = JSON.parse(window.localStorage.getItem(KEY));
        this.parts = json && json.rome === 'progress' && json.parts && typeof json.parts === 'object' ? json.parts : {};
      } catch (e) { this.parts = {}; }
    }

    get(part) {
      const p = this.parts[part];
      return p && typeof p === 'object' ? JSON.parse(JSON.stringify(p)) : {};
    }

    keep(part, value) {
      if (this.kept) this._read(); // another tab may have changed another part
      if (value) this.parts[part] = JSON.parse(JSON.stringify(value)); else delete this.parts[part];
      const text = JSON.stringify({ rome: 'progress', version: 1, at: Date.now(), parts: this.parts });
      try {
        window.localStorage.setItem(KEY, text);
        this.kept = true;
      } catch (e) { this.kept = false; }
      try { window.sessionStorage.setItem(KEY, text); } catch (e) { /* storage blocked */ }
      for (const w of this.watchers) if (w.part === part) w.fn(this.get(part));
    }

    watch(part, fn) { this.watchers.push({ part, fn }); }
  }

  Rome.progress = new Progress();
})(window.Rome);
