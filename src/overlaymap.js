/**
 * OverlayMap: the way into the city map. M shows it over the 3D view and M or Esc hides it. The map itself is src/map/, which
 * is loaded the first time it is asked for (classic script tags, so it works from file://) and must never be listed in
 * index.html; the city never reads `Rome.atlas`. This file only opens and closes it.
 */
(function (Rome) {
  'use strict';

  const DIR = 'src/map/';
  const FILES = ['places', 'areas', 'roofs', 'ground', 'chart', 'panel', 'map'].map((f) => DIR + f + '.js');

  function add(tag, fields) {
    return new Promise((res, rej) => {
      const e = Object.assign(document.createElement(tag), fields);
      e.onload = res;
      e.onerror = () => rej(new Error('could not load ' + (fields.src || fields.href)));
      document.head.append(e);
    });
  }

  class OverlayMap {
    /**
     * `root` is the empty #overlaymap. `playerAt()` returns { x, z, yaw } for the player, `openTravel()` closes the map and
     * opens the travel menu, `travelTo(place)` closes it and takes the player to a place (plan/places.js), `marks` are the
     * person's own markers (ui/usermarks.js), `travelMark` is the place set out for (ui/travelmark.js).
     */
    constructor(root, plan, terrain, playerAt, openTravel, travelTo, marks, travelMark) {
      this.root = root;
      this.options = { plan, terrain, playerAt, openTravel, travelTo, marks, travelMark, close: () => this.hide() };
      this.open = false;
      this.onToggle = null; // the map was opened or closed
      this.map = null; // Rome.atlas.CityAtlas, once it is loaded
      this._loading = null;
      // Before the others hear it, but after a field: Escape in the search box empties it first (map/panel.js).
      window.addEventListener('keydown', (e) => {
        if (!this.open || e.ctrlKey || e.metaKey || e.altKey || Rome.Input.typing(e)) return;
        if (!this.map || !this.map.key(e)) { if (e.code === 'Escape') this.hide(); else return; }
        e.preventDefault();
      });
    }

    _load() {
      if (!this._loading) {
        this._loading = FILES.reduce((p, src) => p.then(() => add('script', { src })), add('link', { rel: 'stylesheet', href: DIR + 'map.css' }));
        this._loading.catch(() => { this._loading = null; });
      }
      return this._loading;
    }

    show() {
      if (this.open) return;
      this.open = true;
      this.root.hidden = false;
      if (this.onToggle) this.onToggle();
      if (this.map) { this.map.show(); return; }
      this.root.textContent = 'Unrolling the map…';
      this._load().then(() => {
        if (!this.map) {
          this.root.textContent = '';
          this.map = new Rome.atlas.CityAtlas(this.root, this.options);
        }
        if (this.open) this.map.show();
      }).catch((err) => {
        console.error(err);
        this.root.textContent = 'The map could not be opened: ' + err.message;
      });
    }

    hide() {
      if (!this.open) return;
      this.open = false;
      this.root.hidden = true;
      if (this.onToggle) this.onToggle();
      if (this.map) this.map.hide();
    }

    toggle() {
      if (this.open) this.hide();
      else this.show();
    }
  }

  Rome.OverlayMap = OverlayMap;
})(window.Rome);
