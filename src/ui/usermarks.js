/**
 * UserMarks: the markers a person places for themselves with the travel menu (ui/travel.js), each with a name, a description,
 * a point in the city and the view it was placed from. They are not city data: they have no record kind, are never in
 * `Rome.data` or in the builder's Save, and nothing in the project writes them. They live in this browser (localStorage), so
 * they need no server and are kept at once; `toText` and `take` put them into a file and back, for a copy or another browser.
 *
 * A marker: { id, name, description, at: [x, y, z], view: { x, y, z, yaw, pitch, flying }, changed }. `at` is the tip of its pin,
 * `view.y` the height of the eye, `changed` the time of the last change.
 */
(function (Rome) {
  'use strict';

  const KEY = 'rome.markers';
  const NAME = 80, TEXT = 1000; // letters

  const num = (list) => list.every(Number.isFinite);

  /** A marker as it is kept, from what storage or a file holds, or null if it is none. */
  function clean(m) {
    if (!m || typeof m !== 'object' || !Array.isArray(m.at) || m.at.length !== 3 || !num(m.at)) return null;
    const v = m.view, name = String(m.name || '').trim().slice(0, NAME);
    if (!name || !v || !num([v.x, v.y, v.z, v.yaw, v.pitch])) return null;
    return { id: typeof m.id === 'string' && m.id ? m.id : newId(), name, description: String(m.description || '').trim().slice(0, TEXT), at: m.at.slice(),
      view: { x: v.x, y: v.y, z: v.z, yaw: v.yaw, pitch: v.pitch, flying: !!v.flying }, changed: Number.isFinite(m.changed) ? m.changed : 0 };
  }

  const newId = () => 'mark-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);

  class UserMarks {
    constructor() {
      this.all = [];
      this.kept = true; // false when the browser refuses to keep them
      this.onChange = null;
      this._read();
      // Another tab of the game changed them.
      window.addEventListener('storage', (e) => { if (e.key === KEY) { this._read(); this._tell(); } });
    }

    _tell() { if (this.onChange) this.onChange(); }

    _read() {
      let text = null;
      try { text = window.localStorage.getItem(KEY); } catch (e) { this.kept = false; return; }
      if (!text) { this.all = []; return; }
      try {
        this.all = this._parse(text);
      } catch (e) {
        try { window.localStorage.setItem(KEY + '.unread', text); } catch (err) { /* no room for a copy */ } // not lost when the next marker is kept
      }
    }

    _parse(text) {
      const json = JSON.parse(text);
      if (!json || json.rome !== 'markers' || !Array.isArray(json.markers)) throw new Error('This is not a file of markers');
      return json.markers.map(clean).filter(Boolean);
    }

    toText() {
      return JSON.stringify({ rome: 'markers', version: 1, saved: new Date().toISOString(), markers: this.all }, null, 1);
    }

    /** Makes one change to the list as it is now, which another tab may have changed, and keeps it. */
    _change(fn) {
      if (this.kept) this._read();
      fn();
      try {
        window.localStorage.setItem(KEY, this.toText());
        this.kept = true;
      } catch (e) { this.kept = false; }
      this._tell();
    }

    /** Adds a marker, or puts another in the place of the one with its id. Returns it. */
    put(mark) {
      const m = clean(Object.assign({}, mark, { changed: Date.now() }));
      if (m) this._change(() => { const i = this.all.findIndex((o) => o.id === m.id); if (i < 0) this.all.push(m); else this.all[i] = m; });
      return m;
    }

    remove(id) {
      this._change(() => { this.all = this.all.filter((m) => m.id !== id); });
    }

    /** Takes in the markers of a file. Of one that is here too the later version stays. Returns how many are new or changed. */
    take(text) {
      const list = this._parse(text);
      let n = 0;
      this._change(() => {
        for (const m of list) {
          const i = this.all.findIndex((o) => o.id === m.id);
          if (i < 0) this.all.push(m); else if (m.changed > this.all[i].changed) this.all[i] = m; else continue;
          n++;
        }
      });
      return n;
    }
  }

  Rome.UserMarks = UserMarks;
})(window.Rome);
