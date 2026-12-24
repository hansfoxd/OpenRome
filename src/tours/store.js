/**
 * Where tours are kept. Those of the city are in data/city/tours.js, loaded with this mode and not with the game; they are saved like the plan,
 * through PlanFiles (src/editor/files.js): by the server, into the chosen folder, or as a download for usr/. The person's own are in this
 * browser (localStorage) and go to others as a file. What is changed in a tour of the city stays here as a draft until it is saved, so that
 * a closed tab loses nothing.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.tours = Rome.tours || {});
  const M = C.model;
  const MINE = 'rome.tours', DRAFTS = 'rome.tours.drafts', FILE = 'tours';
  const copy = (v) => JSON.parse(JSON.stringify(v));

  function read(key) {
    try { return JSON.parse(window.localStorage.getItem(key)) || {}; } catch (e) { return {}; }
  }

  class Store {
    constructor() {
      this.files = null; // PlanFiles, made when it is first needed
      this.kept = true; // false when the browser refuses to keep anything
      if (!Rome.data.get(FILE)) Rome.data.define(FILE, []);
      this.city = copy(Rome.data.get(FILE)).map(M.clean).filter(Boolean);
      this._load();
      this._heard = (e) => { if (e.key === MINE || e.key === DRAFTS) { this._load(); if (this.onChange) this.onChange(); } }; // another tab
      window.addEventListener('storage', this._heard);
    }

    _load() {
      this.mine = Object.values(read(MINE)).map(M.clean).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
      this.drafts = read(DRAFTS);
    }

    /** Changes one entry of a store of this browser, as it is now: another tab may have written too. */
    _put(key, id, value) {
      const all = read(key);
      if (value) all[id] = value; else delete all[id];
      try { window.localStorage.setItem(key, JSON.stringify(all)); this.kept = true; } catch (e) { this.kept = false; }
      this._load();
    }

    isMine(tour) { return tour.id.startsWith('my-'); }
    /** A tour of the city as it was last changed here. */
    current(tour) { return copy((!this.isMine(tour) && M.clean(this.drafts[tour.id])) || tour); }
    changed(tour) { return !this.isMine(tour) && !!this.drafts[tour.id]; }
    get all() { return this.city.concat(this.mine); }
    get(id) { return this.all.find((t) => t.id === id) || null; }

    newId() { return 'my-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6); }

    /** Keeps what the person did to a tour: one of their own for good, one of the city as a draft. */
    keep(tour) {
      const t = copy(M.clean(tour));
      if (this.isMine(t)) this._put(MINE, t.id, t); else this._put(DRAFTS, t.id, t);
    }

    dropDraft(id) { this._put(DRAFTS, id, null); }

    /** Takes an own tour away, and gives it back for an undo. */
    remove(id) { const was = this.mine.find((t) => t.id === id); this._put(MINE, id, null); return was; }

    /** Writes the tours of the city with `tour` in them (`null` and an id: without that one). Resolves to a line that says what became of it. */
    async publish(tour, id) {
      if (!this.files) { this.files = new Rome.PlanFiles(); await this.files.restore(); }
      const files = this.files;
      if (!files.dir && files.supported) await files.connect();
      const next = copy(this.city).filter((t) => t.id !== (tour ? tour.id : id));
      if (tour) {
        const t = copy(M.clean(tour));
        if (this.isMine(t)) t.id = 'tour-' + String(Math.max(0, ...this.city.map((c) => parseInt(c.id.slice(5), 10) || 0)) + 1).padStart(4, '0');
        next.push(t);
        tour = t;
      }
      next.sort((a, b) => a.id.localeCompare(b.id));
      const doc = { data: { [FILE]: next } }, how = await files.save(doc, [FILE]);
      const ids = files.renamed[FILE] || {};
      if (tour && ids[tour.id]) tour.id = ids[tour.id];
      this.city = doc.data[FILE].map(M.clean).filter(Boolean);
      this.dropDraft(tour ? tour.id : id);
      this.last = tour;
      return (how === 'folder' ? 'Saved into the game.' : 'Downloaded your change. Put the file into the usr folder of the project; the next start of start.sh takes it into the game.') + (files.notes ? ' ' + files.notes : '');
    }

    // ---------------------------------------------------------------- files, to hand on

    save(tours) {
      const text = JSON.stringify({ rome: 'tours', version: 1, saved: new Date().toISOString(), tours }, null, 1);
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.href = url;
      a.download = 'rome-tour-' + (tours.length === 1 ? Rome.places.fold(tours[0].name).replace(/ /g, '-').slice(0, 40) || 'mine' : 'all') + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return a.download;
    }

    /** Takes in the tours of a file as the person's own. One that is here already comes as a second one, so nothing is written over. Returns them. */
    take(text) {
      let json = null;
      try { json = JSON.parse(text); } catch (e) { /* said below */ }
      const list = json && json.rome === 'tours' && Array.isArray(json.tours) ? json.tours.map(M.clean).filter(Boolean) : [];
      if (!list.length) throw new Error('This is not a file of tours');
      for (const t of list) { t.id = this.newId(); this.keep(t); }
      return list;
    }

    close() { window.removeEventListener('storage', this._heard); }
  }

  C.Store = Store;
})(window.Rome);
