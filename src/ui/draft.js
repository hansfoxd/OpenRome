/**
 * EditDraft: the changes that are not saved yet, kept in this browser so that they outlive a crash. A moment after a change
 * what differs from the files is written to localStorage (only the records that differ, `Rome.merge.changes`), and it is
 * taken away again when it is saved. The next page that opens offers what it finds there (`offer`): to save it into the
 * city, or to throw it away.
 *
 * Each page keeps its own. A page that is open holds a lock with its name (navigator.locks), so that another tab neither
 * offers nor deletes what is still being worked on there; where the browser has no locks, all that is found is offered.
 */
(function (Rome) {
  'use strict';

  const KEY = 'rome-draft:', LOCK = 'rome-page:';
  const WAIT_MS = 1500; // after the last change

  class EditDraft {
    /** `edits` is the EditPanel. */
    constructor(edits) {
      this.edits = edits;
      this.page = edits.files.page;
      this._timer = 0;
      this._kept = false;
      const locks = window.navigator.locks;
      if (locks) locks.request(LOCK + this.page, () => new Promise(() => {})); // held until the page goes
    }

    /** Something may have changed: written once it has been quiet for a moment. */
    later() {
      if (!this._kept && !this.edits.waiting.length) return;
      window.clearTimeout(this._timer);
      this._timer = window.setTimeout(() => this.keep(), WAIT_MS);
    }

    keep() {
      const { waiting, files } = this.edits, names = new Set(waiting.flatMap((m) => m.saveNames));
      try {
        if (!names.size) {
          window.localStorage.removeItem(KEY + this.page);
          this._kept = false;
          return;
        }
        const data = Object.assign({}, ...waiting.map((m) => m.document().data)), changed = {};
        for (const name of names) changed[name] = Rome.merge.changes(files.baseOf(name), data[name]);
        window.localStorage.setItem(KEY + this.page, JSON.stringify({ at: Date.now(), count: this.edits.count, files: changed }));
        this._kept = true;
      } catch (err) {
        window.RomeReport.add('keeping the unsaved changes', err); // no room, or storage blocked
      }
    }

    /** The names of the other pages of the game that are open. */
    async _open() {
      const locks = window.navigator.locks;
      if (!locks) return [];
      const now = await locks.query();
      return now.held.map((l) => l.name).filter((n) => n.startsWith(LOCK) && n !== LOCK + this.page).map((n) => n.slice(LOCK.length));
    }

    /** What pages that are gone left behind, the oldest first: [{ key, at, count, files }]. */
    _left(open) {
      const out = [];
      for (const key of Object.keys(window.localStorage)) {
        if (!key.startsWith(KEY) || key === KEY + this.page || open.includes(key.slice(KEY.length))) continue;
        try { out.push(Object.assign(JSON.parse(window.localStorage.getItem(key)), { key })); } catch (e) { /* cut off: left alone */ }
      }
      return out.filter((d) => d.files).sort((a, b) => a.at - b.at);
    }

    /** At the start: offers what was left behind, or says that the game is open in another tab too. */
    async offer() {
      let open = [], left = [];
      try {
        open = await this._open();
        left = this._left(open);
      } catch (e) { return; /* storage blocked */ }
      const tell = window.RomeReport.tell;
      if (left.length) {
        const n = left.reduce((sum, d) => sum + d.count, 0), last = new Date(left[left.length - 1].at);
        const when = last.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        tell((n === 1 ? 'One change was' : n + ' changes were') + ' not saved when the game last closed (' + when + ').',
          [['Save into the city', () => this._save(left)], ['Throw away', () => this._drop(left)]]);
      } else if (open.length) {
        tell('OpenRome is also open in another tab. Two at a time can use up the memory of the browser, so close one of them.');
      }
    }

    _drop(left) { for (const d of left) window.localStorage.removeItem(d.key); }

    /** Puts what was left into the files as they are now, and loads the city again. */
    async _save(left) {
      const { files } = this.edits, tell = window.RomeReport.tell, data = {};
      if (this.edits.waiting.length) { tell('Save what you have changed since first; the older changes are offered again the next time the game is opened.'); return; }
      try {
        for (const d of left) {
          for (const [name, c] of Object.entries(d.files)) data[name] = Rome.merge.three(c.base, c.mine, data[name] || Rome.data.get(name)).value;
        }
        const how = await files.save({ data }, Object.keys(data));
        this._drop(left);
        if (files.notes) this.edits._keep(files.notes);
        if (how === 'folder') Rome.start.reload();
        else tell('The changes were downloaded as a file. Move it into the usr folder of the project; the next start of start.sh puts it into the city.');
      } catch (err) {
        window.RomeReport.add('saving what was left', err);
        tell('Not saved: ' + window.RomeReport.text(err) + '. The changes are still kept and are offered again the next time the game is opened.');
      }
    }
  }

  Rome.EditDraft = EditDraft;
})(window.Rome);
