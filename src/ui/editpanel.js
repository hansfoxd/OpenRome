/**
 * EditPanel: everything on the screen while editing (ecs/systems/editsession.js). A bar at the bottom holds what is
 * the same in every mode: the modes as tabs, New, Undo, Redo, Delete, Cancel, Snap, the mouse, Save and Done, with one
 * line on what to do now and the keys for it (`help()` of the mode). A card at the left holds what is picked: its choices (`controls()` of the mode), every
 * field of its record, and what still needs doing. Both are drawn again when the session says something changed.
 *
 * Saving goes through the same PlanFiles as the map editor (src/editor/files.js): into data/city/ through
 * tools/serve.js or the connected project folder, otherwise as a download for the project's usr/ folder.
 *
 * A control is { label, keys, value, set(v) } with one of: `options` [[value, title]] (with `picture(value)`, what
 * render/previews.js is to draw for it, they are pictures; with `menu: true` a drop-down list), `search` (what is typed
 * in a search box; `enter()` when Enter is pressed), `step` (minus and plus, with
 * `unit`; `text` in place of the value), `number` (a typed value, with `unit`), or `button` (its title; `set()` when pressed).
 * `colour(value)` gives an option its colour, as on the map. { note } alone is a line of explanation.
 *
 * `layout` is another way to show the same (ui/workspace.js): while there is one, it draws instead of the bar and the card.
 */
(function (Rome) {
  'use strict';

  const ui = Rome.ui;
  const KEPT = 'rome-save-notes';
  const CHECK_MS = 4000; // how often the server is looked for while the editor is open

  /** 'lm-0027_pantheon' -> 'Pantheon' */
  function plainModel(id) {
    const s = id.replace(/^[A-Za-z]+-?\d*[a-z]?_/, '').replace(/_/g, ' ');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  class EditPanel {
    /** `bar` and `card` are the empty elements of index.html; `previews` draws the pictures of the lists. */
    constructor(bar, card, session, previews) {
      this.bar = bar;
      this.card = card;
      this.session = session;
      this.previews = previews;
      this._lists = new Map(); // label of a list of pictures -> { list, value, first, count, top }: where it was scrolled to
      this._search = null; // the search box; it stays the same one, so that the card can be built again while someone types
      this.files = new Rome.PlanFiles();
      this.draft = new Rome.EditDraft(this); // the unsaved changes, kept through a crash
      this.layout = null;
      this.status = '';
      try {
        this.status = window.sessionStorage.getItem(KEPT) || ''; // from before a reload
        window.sessionStorage.removeItem(KEPT);
      } catch (e) { /* storage blocked */ }
      this.details = false; // the list of all fields is unfolded
      this._hint = null;
      this.files.restore().then(() => {
        if (this.files.imported) this.status = [this.status, this.files.imported].filter(Boolean).join('\n');
        this.render();
      });
      window.setInterval(() => { if (session.active && !document.hidden) this._look(); }, CHECK_MS);
      // A button or list that was clicked gives the keyboard back, or Space, Enter and letters would work it again.
      const release = () => { const e = document.activeElement; if (e && e.tagName === 'BUTTON') e.blur(); };
      for (const root of [bar, card]) root.addEventListener('click', release);
      session.onChange = () => { this.render(); this.draft.later(); };
      session.onSave = () => this.save();
      this.render();
    }

    /** Looks whether the server is still there. */
    async _look() {
      if (this._looking) return;
      this._looking = true;
      if (await this.files.check()) this.render();
      this._looking = false;
    }

    /** The modes with changes that are not saved. */
    get waiting() { return this.session.modes.filter((m) => m.dirty); }

    /** How many things were changed since the last save, for the notice at the top. */
    get count() {
      return this.waiting.reduce((n, m) => n + Math.max(1, Array.from(m.edited).filter((k) => m.dirtyKinds.has(k.split(':')[0])).length), 0);
    }

    async connect() {
      if (document.pointerLockElement) document.exitPointerLock();
      try {
        await this.files.connect();
        this.status = 'Connected to the project folder.';
      } catch (err) {
        this.status = err && err.name === 'AbortError' ? '' : (err.message || String(err));
      }
      this.render();
    }

    /** Writes the changed files; the game goes on. True if they are in the project folder. */
    async save(download) {
      const files = this.files, waiting = this.waiting;
      if (!waiting.length) {
        this.status = 'Nothing to save.';
        this.render();
        return false;
      }
      if (!files.dir && files.supported && !download) {
        await this.connect();
        if (!files.dir) return false;
      }
      const dir = files.dir, names = Array.from(new Set(waiting.flatMap((m) => m.saveNames)));
      const kinds = waiting.map((m) => Array.from(m.dirtyKinds));
      let how = '';
      try {
        for (const m of waiting) m.dirtyKinds.clear(); // what is changed from here on waits for the next save
        if (download) files.dir = null;
        how = await files.save({ data: Object.assign({}, ...waiting.map((m) => m.document().data)) }, names);
        for (const kind of Object.keys(files.renamed)) this.session.renamed(kind, files.renamed[kind]);
        this.status = how === 'folder' ? 'Saved ' + names.map((n) => 'data/city/' + n + '.js').join(', ') + '.' : 'Downloaded your changes as rome-edits-….json. Move that file into the usr folder of the project; the next start of the server puts it into the city.';
        if (how === 'folder') for (const m of this.session.modes) m.saved(!!files.server);
        if (files.notes) this._keep(this.status + '\n' + files.notes);
      } catch (err) {
        waiting.forEach((m, i) => kinds[i].forEach((k) => m.dirtyKinds.add(k)));
        this.status = 'Not saved: ' + (err.message || err);
        this._look();
      }
      files.dir = dir;
      this.draft.keep();
      this.render();
      return how === 'folder';
    }

    /** A message that must not be missed: it is still there after the page is loaded again. */
    _keep(text) {
      this.status = text;
      try { window.sessionStorage.setItem(KEPT, text); } catch (e) { /* storage blocked */ }
    }

    /** Commits what was saved through tools/serve.js (needs the game opened from it). */
    async commit() {
      try {
        const out = await this.files.commit('Edit the city in the game');
        this.status = out.committed ? 'Committed: ' + out.message : out.message;
      } catch (err) {
        this.status = 'Not committed: ' + (err.message || err);
      }
      this.render();
    }

    render() {
      const mode = this.session.active;
      this.bar.hidden = this.card.hidden = !mode || !!this.layout;
      if (this.layout) return this.layout.render();
      if (!mode) return;
      this._renderBar(mode);
      this._renderCard(mode);
    }

    /** The line of the bar follows the pointer, so it is looked at on every few frames (main.js). */
    tick() {
      const mode = this.session.active;
      if (this.layout) return this.layout.tick();
      if (!mode || !this._hint) return;
      const text = mode.hint();
      if (this._hint.textContent !== text) this._hint.textContent = text;
      this._showKeys(mode);
      this.previews.work();
    }

    /** The keys for what is going on now, as the mode's `help()` gives them. */
    _showKeys(mode) {
      const list = mode.help(), key = JSON.stringify(list), box = this._keys;
      if (box.dataset.now === key) return;
      box.dataset.now = key;
      box.hidden = !list.length;
      box.replaceChildren(...list.map(([what, k]) => {
        const e = ui.el('span', null, what);
        e.append(ui.el('kbd', null, Rome.keys.fill(k)));
        return e;
      }));
    }

    _renderBar(mode) {
      const s = this.session, input = s.input;
      const button = (title, key, fn, opts) => {
        const b = ui.button(title, fn, opts && opts.cls);
        if (key) b.append(ui.el('kbd', null, Rome.keys.fill(key)));
        if (opts) {
          b.disabled = opts.off === true;
          b.classList.toggle('on', !!opts.on);
          if (opts.tip) b.title = opts.tip;
        }
        return b;
      };
      const group = (...items) => {
        const g = ui.el('div', 'edit-group');
        g.append(...items.filter(Boolean));
        return g;
      };
      const row = ui.el('div', 'edit-row');
      const tabs = group(...s.modes.map((m, i) => button(m.title, i < 9 ? String(i + 1) : '', () => s.open(m), { on: m === mode, cls: 'edit-tab', tip: m.about })));
      const waiting = this.waiting.length > 0;
      const tools = mode.draft
        ? group(
          mode.shape === 'point' || mode.twoClicks ? null : button('Finish', mode.ends ? 'right click' : 'Enter', () => mode.finishDraft(), { cls: 'main', off: mode.draft.points.length < mode.least }),
          mode.shape === 'point' || mode.twoClicks ? null : button('Take back', 'Del', () => mode.draftBack(), { off: !mode.draft.points.length }),
          button('Cancel', mode.ends && mode.draft.points.length >= mode.least ? 'Esc' : 'right click', () => mode.cancel()))
        : group(
          mode.newNoun ? button('New ' + mode.newNoun, 'N', () => mode.startDraft(), { cls: 'main' }) : null,
          button('Undo', 'Ctrl+Z', () => s.undo(), { off: !s.canUndo }),
          button('Redo', 'Ctrl+Y', () => s.redo(), { off: !s.canRedo }),
          mode.picks ? button(mode.hasVertices && mode.sel >= 0 ? 'Delete point' : 'Delete', 'Del', () => mode.remove(), { off: !mode.record }) : null,
          mode.picks && !mode.plain ? button('Deselect', 'Esc', () => mode.select(mode.kind, null), { off: !mode.record }) : null,
          ...mode.actions().concat(mode.rebuilding ? [] : s.modes.filter((m) => m.rebuilding).map((m) => m.rebuilding())).map((a) => button(a.title, '', a.set, { off: a.off, cls: a.main ? 'main' : '', tip: a.tip })));
      row.append(
        tabs, tools,
        group(
          (!mode.picks && !mode.snaps) || mode.plain ? null : button('Snap', 'R', () => { s.snap = !s.snap; s.tell(); }, { on: s.snap, tip: mode.snaps ? 'Lines keep to streets, buildings, earlier lines and steps of 15 degrees.' : 'Whole metres and 5 degree turns; ends of roads join. Hold Ctrl to switch it for one drag.' }),
          !mode.picks || mode.plain ? null : button(s.turned ? 'Arrows: along it' : 'Arrows: compass', '', () => { s.turned = !s.turned; s.tell(); }, { tip: 'Whether the arrows follow the thing\'s own directions or point east and south.' }),
          button(input.freeMouse ? 'Mouse: cursor' : 'Mouse: crosshair', '', () => s.setFreeMouse(!input.freeMouse), { tip: 'A cursor on the screen (hold the right button to look round), or the crosshair in the middle of the view.' })),
        group(
          button('Save', 'Ctrl+S', () => this.save(), { off: !waiting, cls: waiting ? 'main' : '', tip: 'Writes the changes into data/city and goes on.' }),
          button('Save and reload', '', () => Rome.reloadWithEdits(), { off: !waiting && !(Rome.game && Rome.game.plan.derivedStale), tip: 'Also builds the city again, so that paving, yards and trees fit the changes.' }),
          this.files.server ? button('Commit', '', () => this.commit(), { off: waiting || !this.files.savedNames.size, tip: 'Keeps what was saved as a version in git.' }) : null,
          button('Done', '{builder}', () => s.close())));
      this._hint = ui.el('p', 'edit-hint', mode.hint());
      this._keys = ui.el('div', 'edit-row edit-keys');
      this._showKeys(mode);
      const look = input.freeMouse ? (mode.wheelTurns ? 'Right button: look, and with the wheel nearer.' : 'Right button: look. Wheel: nearer.') + ' W A S D, Q E: fly.' : 'The crosshair is the cursor. W A S D, Q E: fly. Esc frees the mouse for these buttons.';
      const f = this.files;
      const where = ui.el('span', f.linked ? 'edit-linked' : 'edit-loose', f.lost ? 'Not connected: the server has stopped. Run start.sh in the project folder again; your changes stay here.' : f.server ? 'Saves into the project (server).' : f.dir ? 'Saves into the connected folder.'
        : f.supported ? 'Not connected: Save asks for the project folder.' : 'Not connected: Save downloads a file for the usr folder.');
      where.title = f.dir ? '' : 'Start the game with start.sh in the project folder (or node tools/serve.js --open) to save straight into the project.';
      const foot = ui.el('p', 'edit-look', look + ' ');
      foot.append(where);
      this.bar.replaceChildren(row, this._hint, this._keys, foot);
    }

    _renderCard(mode) {
      const card = this.card, rec = mode.record, plan = mode.plan;
      const typing = this._search && document.activeElement === this._search;
      this.begin();
      const parts = [];
      const say = (text, cls) => { if (text) parts.push(ui.el('p', cls, text)); };
      if (rec) {
        parts.push(ui.el('h2', null, mode.summary()));
        say(Rome.schema.KINDS[mode.kind].label + ' ' + rec.id + (rec.grade ? ', evidence ' + rec.grade : ''), 'edit-id');
      } else parts.push(ui.el('h2', null, mode.draft && mode.newNoun ? 'New ' + mode.newNoun : mode.title));
      say(mode.message, 'edit-say'); // before the rest, which may be longer than the card
      say(this.status, 'edit-say');
      for (const c of mode.controls()) parts.push(c.note ? ui.el('p', 'edit-warn', c.note) : this.control(c));
      if (!rec && !mode.draft && mode.picks) parts.push(this._finder(mode));
      if (rec) parts.push(this._fields(mode, rec));
      say(mode.levelling(), 'edit-warn');
      if (plan.derivedStale) say('Paving, yards and trees round the changes catch up with Save and reload.', 'edit-warn');
      const row = ui.el('div', 'ui-buttons');
      if (this.files.supported && !this.files.dir) row.append(ui.button('Connect folder', () => this.connect()));
      if (this.waiting.length && !this.files.dir) row.append(ui.button('Download', () => this.save(true)));
      if (row.children.length) parts.push(row);
      card.replaceChildren(...parts);
      if (typing && this._search.isConnected) this._search.focus({ preventScroll: true });
      this.settle();
      card.hidden = parts.length < 2 && !rec && !mode.draft;
    }

    /** The choices as pictures. The list is scrolled by `settle` once it is in the card. */
    _pictures(label, options, value, picture, set) {
      const list = ui.pictures(options, set, (v) => { const spec = picture(v); return spec && this.previews.of(spec); });
      list.set(value);
      this._shown.set(label, { list, value, first: options.length ? options[0][0] : '', count: options.length, top: 0 });
      return list.el;
    }

    /** Before the controls and fields are put together again, and `settle` once they are in the page. */
    begin() {
      for (const l of this._lists.values()) l.top = l.list.el.scrollTop;
      this._shown = new Map();
      this.previews.begin();
    }

    /** Puts the lists of pictures where they were before the card was built again; another choice is brought in sight. */
    settle() {
      for (const [label, l] of this._shown) {
        const was = this._lists.get(label), same = was && was.first === l.first && was.count === l.count;
        if (same) l.list.el.scrollTop = was.top;
        if (!same || was.value !== l.value) l.list.show(l.value);
      }
      this._lists = this._shown;
    }

    _searchBox(c) {
      const input = this._search || (this._search = ui.el('input'));
      input.type = 'search';
      input.placeholder = c.label;
      if (document.activeElement !== input) input.value = c.search;
      input.oninput = () => c.set(input.value);
      input.onkeydown = (e) => {
        if (e.code === 'Escape') { input.value = ''; input.blur(); c.set(''); }
        else if (e.code === 'Enter' || e.code === 'NumpadEnter') { input.blur(); c.enter(); }
      };
      return input;
    }

    /** The list of all things the mode edits, by name: choosing one picks it and brings the camera there. */
    _finder(mode) {
      const box = ui.el('div', 'edit-control'), list = mode.findable(), input = ui.el('select');
      box.append(ui.el('span', 'edit-label', 'Find by name'), input);
      const add = (value, text) => { const o = ui.el('option', null, text); o.value = value; input.append(o); };
      add('', list.length ? list.length + ' in the city' : 'None yet');
      for (const [key, name] of list) add(key, name);
      input.disabled = !list.length;
      input.addEventListener('change', () => { input.blur(); if (input.value) mode.find(input.value); });
      return box;
    }

    control(c) {
      const box = ui.el('div', 'edit-control');
      if (c.search !== undefined) { box.append(this._searchBox(c)); return box; }
      const label = ui.el('span', 'edit-label', c.label);
      if (c.keys) label.append(ui.el('kbd', null, Rome.keys.fill(c.keys)));
      box.append(label);
      if (c.options && c.picture) {
        box.append(this._pictures(c.label, c.options, c.value, c.picture, (v) => c.set(v)));
      } else if (c.options) {
        const list = (c.menu ? ui.menu : ui.choice)(c.options, (v) => c.set(v));
        list.set(c.value);
        if (!c.menu) list.el.classList.add('edit-options');
        if (c.colour) c.options.forEach(([v], i) => { list.el.children[i].style.boxShadow = 'inset 4px 0 ' + c.colour(v); });
        box.append(list.el);
      } else if (c.step) {
        const row = ui.el('div', 'edit-step');
        row.append(ui.button('−', () => c.set(c.value - c.step)), ui.el('b', null, c.text || c.value + (c.unit || '')), ui.button('+', () => c.set(c.value + c.step)));
        box.append(row);
      } else if (c.button) {
        box.append(ui.button(c.button, () => c.set()));
      } else {
        const row = ui.el('label', 'edit-number');
        const input = ui.el('input');
        input.type = 'number';
        input.step = 'any';
        input.value = c.number;
        this._typed(input, () => { const n = parseFloat(input.value); if (Number.isFinite(n)) c.set(n); });
        row.append(input, ui.el('span', null, c.unit || ''));
        box.append(row);
      }
      return box;
    }

    /** `apply` when the person has typed a new value: on Enter or on leaving the box. Escape leaves it as it was. */
    _typed(input, apply) {
      const was = input.value;
      input.addEventListener('change', () => { if (input.value !== was) apply(); });
      input.addEventListener('keydown', (e) => {
        if (e.code === 'Escape') { input.value = was; input.blur(); }
        else if (e.code === 'Enter' && input.tagName !== 'TEXTAREA') input.blur();
      });
    }

    /** Every field of the record, as plan/schema.js describes them. */
    _fields(mode, rec) {
      const box = ui.el('details', 'edit-fields');
      box.open = this.details;
      box.addEventListener('toggle', () => {
        if (this.details === box.open) return;
        this.details = box.open;
        this.render(); // the pictures are only put in while it is open
      });
      box.append(ui.el('summary', null, 'All details'), ...this.fieldList(mode, rec, this.details));
      return box;
    }

    /** One element for each field but those in `but` (a Set of keys); `looks`: with pictures where the choices have a look. */
    fieldList(mode, rec, looks, but) {
      const out = [];
      const put = (key, v) => mode.change((r) => { if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) delete r[key]; else r[key] = v; });
      const list = (text) => text.split(/[\s,;]+/).filter(Boolean);
      for (const f of Rome.schema.KINDS[mode.kind].fields) {
        if (but && but.has(f.key)) continue;
        const look = looks && Rome.fieldPicture(mode.kind, f.key);
        const label = ui.el(look ? 'div' : 'label', 'edit-field');
        label.append(ui.el('span', null, f.label));
        const v = rec[f.key];
        let input;
        // A list to choose from: of the field's own values, of the records it names one of, or of the models there are.
        const names = f.type === 'select' ? f.options.map((o) => [o, String(o)])
          : f.type === 'ids' && f.single && f.ref ? mode.plan.records(f.ref).map((r) => [r.id, mode.nameOf(f.ref, r)]).sort((a, b) => a[1].localeCompare(b[1]))
            : f.key === 'modelId' ? Rome.models.names().map((n) => [n, plainModel(n)]) : null;
        if (names) {
          if (v !== undefined && !names.some((n) => n[0] === v)) names.push([v, String(v)]);
          if (look) {
            input = this._pictures(f.label, [['', 'None']].concat(names), v === undefined ? '' : v, (o) => (o === '' ? null : look(o, rec)), (o) => put(f.key, o));
            if (f.hint) label.title = f.hint;
            label.append(input);
            out.push(label);
            continue;
          }
          input = ui.el('select');
          for (const [o, text] of [['', '']].concat(names)) {
            const opt = ui.el('option', null, text);
            opt.value = o;
            input.append(opt);
          }
          input.value = v === undefined ? '' : v;
          input.addEventListener('change', () => { input.blur(); put(f.key, input.value); });
        } else {
          const long = f.type === 'longtext' || f.type === 'json';
          input = ui.el(long ? 'textarea' : 'input');
          if (long) input.rows = 2;
          else input.type = f.type === 'number' || f.type === 'int' ? 'number' : 'text';
          if (f.type === 'number') input.step = 'any';
          input.value = v === undefined ? '' : f.type === 'json' ? JSON.stringify(v) : Array.isArray(v) ? v.join(', ') : v;
          this._typed(input, () => {
            const text = input.value.trim();
            if (!text) return put(f.key, undefined);
            if (f.type === 'number' || f.type === 'int') {
              const n = f.type === 'int' ? parseInt(text, 10) : parseFloat(text);
              return Number.isFinite(n) ? put(f.key, n) : undefined;
            }
            if (f.type === 'ints') return put(f.key, list(text).map((n) => parseInt(n, 10)).filter(Number.isFinite));
            if (f.type === 'ids') return put(f.key, f.single ? list(text)[0] : list(text));
            if (f.type !== 'json') return put(f.key, text);
            try { put(f.key, JSON.parse(text)); } catch (err) { mode.message = f.label + ': not valid, so it was not changed.'; this.render(); }
          });
        }
        if (f.hint) label.title = f.hint;
        label.append(input);
        out.push(label);
      }
      return out;
    }
  }

  Rome.EditPanel = EditPanel;
})(window.Rome);
