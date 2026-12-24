/**
 * PlanDoc: the editor's working copy of the plan. Every change goes through
 * here, so undo, the unsaved-draft backup and saving all see the same thing.
 */
(function (Rome) {
  'use strict';

  const { KINDS, KIND_NAMES, FILES } = Rome.schema;
  const DRAFT_KEY = 'rome.plan.draft.v1';
  const clone = (v) => JSON.parse(JSON.stringify(v));

  class PlanDoc {
    constructor(snapshot) {
      this.data = {};
      for (const name of FILES) {
        const v = snapshot[name];
        this.data[name] = v === undefined ? (KINDS[name] ? [] : null) : v;
      }
      this.dirty = new Set();
      this.undoStack = [];
      this.redoStack = [];
      this.listeners = [];
      this.restoredDraft = this._loadDraft();
      this.draftError = '';
    }

    get config() {
      return this.data.config;
    }

    list(kind) {
      return this.data[kind];
    }

    get(kind, id) {
      return this.data[kind].find((r) => r.id === id);
    }

    onChange(fn) {
      this.listeners.push(fn);
    }

    _emit(change) {
      this._saveDraft();
      for (const fn of this.listeners) fn(change);
    }

    // ---- edits -----------------------------------------------------------

    create(kind, fields) {
      const rec = Object.assign({ id: Rome.schema.nextId(kind, this.data[kind]) }, fields);
      this._apply({ file: kind, id: rec.id, before: null, after: rec }, true);
      return rec;
    }

    /** Sets the given fields. A field set to undefined, null, '' or [] is removed. */
    update(kind, id, patch) {
      const before = this.get(kind, id);
      if (!before) return;
      const after = clone(before);
      for (const k in patch) {
        const v = patch[k];
        if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) delete after[k];
        else after[k] = v;
      }
      if (JSON.stringify(before) === JSON.stringify(after)) return;
      this._apply({ file: kind, id, before, after }, true);
    }

    remove(kind, id) {
      const before = this.get(kind, id);
      if (before) this._apply({ file: kind, id, before, after: null }, true);
    }

    setConfig(next) {
      if (JSON.stringify(next) === JSON.stringify(this.data.config)) return;
      this._apply({ file: 'config', before: this.data.config, after: clone(next) }, true);
    }

    _apply(op, record) {
      if (op.file === 'config') {
        this.data.config = op.after;
      } else {
        const list = this.data[op.file];
        const i = list.findIndex((r) => r.id === op.id);
        if (op.after === null) list.splice(i, 1);
        else if (i < 0) list.push(op.after);
        else list[i] = op.after;
      }
      this.dirty.add(op.file);
      if (record) {
        this.undoStack.push(op);
        if (this.undoStack.length > 500) this.undoStack.shift();
        this.redoStack.length = 0;
      }
      this._emit(op);
    }

    undo() {
      const op = this.undoStack.pop();
      if (!op) return;
      this.redoStack.push(op);
      this._apply({ file: op.file, id: op.id, before: op.after, after: op.before }, false);
    }

    redo() {
      const op = this.redoStack.pop();
      if (!op) return;
      this.undoStack.push(op);
      this._apply(op, false);
    }

    // ---- validation ------------------------------------------------------

    /** All problems in the plan, as { kind, id, message }. */
    issues(limit) {
      const out = [];
      const lookup = (kind, id) => this.get(kind, id);
      for (const kind of KIND_NAMES) {
        const seen = new Set();
        for (const rec of this.data[kind]) {
          const messages = Rome.schema.validate(kind, rec, lookup);
          if (seen.has(rec.id)) messages.push('Id is used more than once.');
          seen.add(rec.id);
          for (const message of messages) {
            out.push({ kind, id: rec.id, message });
            if (out.length >= limit) return out;
          }
        }
      }
      return out;
    }

    // ---- unsaved draft ---------------------------------------------------

    _saveDraft() {
      try {
        if (this.dirty.size === 0) {
          localStorage.removeItem(DRAFT_KEY);
        } else {
          const files = {};
          const base = {}; // the files these changes were made to
          for (const name of this.dirty) {
            files[name] = this.data[name];
            base[name] = Rome.data.get(name);
          }
          localStorage.setItem(DRAFT_KEY, JSON.stringify({ files, base }));
        }
        this.draftError = '';
      } catch (err) {
        this.draftError = 'Unsaved changes are too large to back up in the browser. Save soon.';
      }
    }

    _loadDraft() {
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (!raw) return false;
        const { files, base } = JSON.parse(raw);
        for (const name in files) {
          if (FILES.includes(name)) {
            // The files may have changed since: only what the draft changed is put into them.
            this.data[name] = base && base[name] !== undefined ? Rome.merge.three(base[name], files[name], this.data[name]).value : files[name];
            this.dirty.add(name);
          }
        }
        return this.dirty.size > 0;
      } catch (err) {
        return false;
      }
    }

    /** Throws away unsaved changes. The caller reloads the page afterwards. */
    discardDraft() {
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch (err) {
        /* nothing to discard */
      }
    }

    markSaved(names) {
      for (const n of names) this.dirty.delete(n);
      this._emit({ saved: true });
    }
  }

  Rome.PlanDoc = PlanDoc;
})(window.Rome);
