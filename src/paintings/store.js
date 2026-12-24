/**
 * The paintings and the places given to them by hand. The paintings are in data/city/paintings.js, which the game has loaded for the
 * pins. A place that was adjusted stays in this browser as a draft until it is saved into the game, through PlanFiles like the
 * tours (src/tours/store.js), so that a closed tab loses nothing.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.paintings = Rome.paintings || {});
  const DRAFTS = 'rome.paintings.drafts', FILE = 'paintings';
  const copy = (v) => JSON.parse(JSON.stringify(v));

  class Store {
    constructor() {
      this.files = null;
      try { this.drafts = JSON.parse(window.localStorage.getItem(DRAFTS)) || {}; } catch (e) { this.drafts = {}; }
    }

    get all() { return Rome.data.get(FILE) || []; }
    get(id) { return this.all.find((r) => r.id === id) || null; }
    /** The place of a painting as it was last adjusted here, else as the game has it. */
    pose(rec) { return C.pose(Object.assign({}, rec, this.drafts[rec.id])); }
    changed(rec) { return !!this.drafts[rec.id]; }

    /** Keeps a place as a draft; null forgets it. */
    keep(rec, pose) {
      if (pose) this.drafts[rec.id] = C.written(pose); else delete this.drafts[rec.id];
      try { window.localStorage.setItem(DRAFTS, JSON.stringify(this.drafts)); } catch (e) { /* not kept */ }
    }

    /** Writes the draft of `rec` into the game. Resolves to a line that says what became of it. */
    async publish(rec) {
      if (!this.files) { this.files = new Rome.PlanFiles(); await this.files.restore(); }
      const files = this.files;
      if (!files.dir && files.supported) await files.connect();
      const next = copy(this.all).map((r) => (r.id === rec.id ? Object.assign(r, this.drafts[rec.id]) : r));
      const how = await files.save({ data: { [FILE]: next } }, [FILE]);
      Object.assign(this.get(rec.id), this.drafts[rec.id]);
      this.keep(rec, null);
      return how === 'folder' ? 'Saved into the game.' : 'Downloaded your change. Put the file into the usr folder of the project; the next start of start.sh takes it into the game.';
    }
  }

  C.Store = Store;
})(window.Rome);
