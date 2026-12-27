/**
 * TravelPanel: the travel menu, opened with L or from the map. A search box, the kinds of place at the left with the icons and
 * colours of the monument pins, and the places that fit with a button to go there. The list is plan/places.js, read again each
 * time the menu opens; the journey is ecs/systems/travel.js, behind the cover that is drawn here. While the menu is open every
 * key is its own: the letters go into the search box and nothing reaches the game.
 * A place that has a history (ui/history.js) has an i, which opens it over the menu (ui/docs.js), and can be sifted by what is left of it.
 * The person's own markers (ui/usermarks.js) are a kind of place too: placed, edited and deleted here, and kept in a file.
 */
(function (Rome) {
  'use strict';

  const FADE = 350; // ms in which the cover goes, as in game.css
  const ui = Rome.ui;
  const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const LARGER = Rome.keys.fill('Not in the part of the city you loaded. Choose more of it in the settings ({settings}).');

  /** What one can sift the places by: [key, title, tip, whether a place fits]. Both ask the history of the place. */
  const SIFTS = [
    ['stands', 'Still standing today', 'Something of it can still be seen in Rome, if only a ruin', (h) => h.stands],
    ['photos', 'Has photos', 'Its history has photos of what is left', (h) => h.photos > 0],
  ];

  const sizeOf = (p) => (Rome.modelBox(p.rec.modelId) || { r: 0 }).r;
  const hours = (h) => Math.floor(h) + ':' + String(Math.round((h % 1) * 60)).padStart(2, '0');

  class TravelPanel {
    /** `root` and `cover` are the empty #travel and #travelling. `say` shows a line for a moment. `docs` is the window with the history. */
    constructor(root, cover, game, say, docs) {
      this.docs = docs;
      this.root = root;
      this.cover = cover;
      this.game = game;
      this.say = say;
      this.open = false;
      this.group = ''; // the kind that is chosen, '' for all
      this.sifts = new Set(); // the keys of SIFTS that are on
      this.places = [];
      this.shown = [];
      this.at = 0; // the row that Enter goes to
      this._build();
      game.travel.onArrive = (place) => this._arrived(place);
      window.addEventListener('keydown', (e) => this._key(e), true); // before anyone else hears it
    }

    /** The menu or the cover lies over the view. */
    get covers() { return this.open || this.game.travel.busy; }

    _build() {
      const box = (this.box = ui.el('div', 'travel-box')), head = ui.el('header');
      this.input = ui.el('input');
      this.input.type = 'search';
      this.input.placeholder = 'Search a place, in Latin or English';
      this.input.setAttribute('aria-label', 'Search a place');
      this.input.spellcheck = false;
      this.input.autocomplete = 'off';
      this.input.addEventListener('input', () => { this.at = 0; this._show(); });
      head.append(ui.el('h2', null, 'Travel'), this.input, ui.button('Place a marker', () => this._write(null), 'main'), ui.button('Close', () => this.close(), 'ui-close'));
      const body = ui.el('div', 'travel-body');
      this.kinds = ui.el('nav', 'travel-kinds');
      this.list = ui.el('div', 'travel-list');
      this.bar = ui.el('div', 'travel-sifts');
      this.chips = SIFTS.map(([key, title, tip]) => {
        const b = ui.el('button', null, title);
        b.type = 'button';
        b.title = tip;
        b.addEventListener('click', () => { if (!this.sifts.delete(key)) this.sifts.add(key); this.at = 0; this._show(); });
        return b;
      });
      this.bar.append(...this.chips);
      const main = ui.el('div', 'travel-main');
      main.append(this.bar, this.list);
      body.append(this.kinds, main);
      this.foot = ui.el('p', 'travel-foot');
      box.append(head, body, this.foot);
      this.root.append(box);
      this.root.addEventListener('mousedown', (e) => { if (e.target === this.root) this.close(); });
      this.root.addEventListener('click', () => { if (this.open && !this.form && !this.docs.open) this.input.focus({ preventScroll: true }); });
      this.file = ui.el('input');
      this.file.type = 'file';
      this.file.accept = '.json,application/json';
      this.file.addEventListener('change', () => this._load());
      this.message = ui.el('p');
      const logo = ui.el('div', 'travel-logo'), wait = ui.el('div', 'travel-wait');
      for (const [file, alt] of [['logo', ''], ['name', 'OpenRome']]) { // as on the start screen
        const img = ui.el('img');
        img.src = 'src/ui/' + file + '.svg';
        img.alt = alt;
        logo.append(img);
      }
      wait.append(ui.el('i'), this.message);
      this.film = ui.el('video', 'film'); // that of the loading screen (loading.js)
      Object.assign(this.film, { src: 'src/ui/loading-loop.webm', poster: 'src/ui/loading-still.webp', preload: 'none', muted: true, loop: true, playsInline: true, tabIndex: -1 });
      this.film.setAttribute('aria-hidden', 'true');
      this.cover.append(this.film, logo, wait);
    }

    _key(e) {
      if (this.game.travel.busy) { e.stopImmediatePropagation(); if (!e.ctrlKey && !e.metaKey) e.preventDefault(); return; }
      if (!this.open || document.querySelector('.photo-veil')) return; // a photo over it all takes the keys itself
      e.stopImmediatePropagation();
      if (this.docs.open) { // the history of a place over the menu: the rest of the keys scroll it
        if (e.code === 'Escape' || (Rome.keys.is(e, 'history') && !e.ctrlKey && !e.metaKey)) { this.docs.close(); e.preventDefault(); }
        return;
      }
      if (this.form) { // writing a marker: the keys are those of its fields
        if (e.code === 'Escape') this._show();
        else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && (e.target === this.form.name || e.ctrlKey || e.metaKey)) this.form.keep();
        else return;
        e.preventDefault();
        return;
      }
      if (e.target.closest && e.target.closest('.travel-box button') && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space')) return; // a button reached with Tab
      const move = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.code];
      if (e.code === 'Escape') this.close(false);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (!e.repeat) this.go(this.shown[this.at]); }
      else if (move) this._mark(Math.max(0, Math.min(this.shown.length - 1, this.at + move)), true);
      else {
        if (e.target !== this.input && e.code !== 'Tab') this.input.focus({ preventScroll: true }); // the letter is typed there
        return;
      }
      e.preventDefault();
    }

    _where() {
      const view = this.game.world.first(['CameraTarget', 'Transform']);
      return view ? view[2] : this.game.world.get(this.game.player, 'Transform');
    }

    show() {
      if (this.open || this.game.travel.busy) return;
      this.open = true;
      this.city = Rome.places.list(this.game.plan);
      const aimed = this.game.world.first(['CameraTarget', 'Crosshair']), c = aimed && aimed[2];
      this.aim = c && c.active && c.hit ? { at: [c.x, c.y, c.z], text: c.title + ', ' + Math.round(c.distance) + ' m away' } : null; // before the mouse is let go
      this._gather();
      this.input.value = this.group = '';
      this.sifts.clear();
      this.at = 0;
      this.said = null;
      this.root.hidden = false;
      if (document.pointerLockElement) document.exitPointerLock();
      this._show();
      this.input.focus({ preventScroll: true });
      if (!this.told) Rome.placeHistory.load().then(() => { this.told = true; if (this.open && !this.form) this._show(); }, () => {});
      if (this.onToggle) this.onToggle(true);
    }

    /** The places of the city and the person's own markers, with how far off they are. */
    _gather() {
      const t = this._where();
      this.places = this.game.marks.all.map((m) => Rome.places.ofMark(this.game.plan, m)).sort((a, b) => a.name.localeCompare(b.name)).concat(this.city);
      for (const p of this.places) {
        const dx = p.pos[0] - t.x, dz = p.pos[1] - t.z, d = Math.hypot(dx, dz);
        p.far = d < 25 ? 'here' : (d < 950 ? Math.round(d / 10) * 10 + ' m ' : (d / 1000).toFixed(1) + ' km ') + WINDS[(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8];
      }
    }

    /** `relock`: take the mouse back for looking round. */
    close(relock) {
      if (!this.open) return;
      this.open = false;
      this.form = null;
      this.root.hidden = true;
      this.input.blur();
      if (relock !== false && !this.game.edits.active) this.game.input.lock();
      if (this.onToggle) this.onToggle(false);
    }

    /** What is written about a place, else null: { stands, photos }. A door is in a building that has the history. */
    _history(p) { return this.told ? Rome.placeHistory.about((p.rec.host || p.rec).id) : null; }

    /** The history of a place, over the menu. */
    _read(p) {
      const rec = p.rec.host || p.rec, kind = p.rec.host ? 'landmarks' : p.kind;
      this.docs.show(rec, { kind, title: p.name, category: rec.category, tag: '', description: rec.description },
        { go: p.open ? () => this.go(p) : null, back: () => { if (this.open) this.input.focus({ preventScroll: true }); } });
      this.docs.body.focus({ preventScroll: true });
    }

    go(place) {
      if (!place || !place.open) return;
      this.message.textContent = 'Travelling to ' + place.name;
      clearTimeout(this._fading); // of the journey before
      this.cover.classList.remove('gone');
      this.cover.hidden = false;
      window.RomeLoading.film(this.film, true);
      this.game.travel.go(place);
      this.close();
    }

    _arrived(place) {
      this.cover.classList.add('gone'); // it fades, and nothing in it takes the mouse any more
      this._fading = setTimeout(() => { this.cover.hidden = true; window.RomeLoading.film(this.film, false); }, FADE);
      if (this.onToggle) this.onToggle(false);
      const away = this._away(place);
      this.say(away ? place.name + ': not here now. Comes out from ' + away + '. T moves the hour' : place.name, away ? 6000 : 2500);
    }

    /** The hours of a talking character who is not out now, else ''. */
    _away(place) {
      const r = place.rec;
      return place.kind !== 'characters' || Rome.characters.awake(r, this.game.sky.hour) ? '' : hours(r.hourFrom) + ' to ' + hours(r.hourTo);
    }

    /** Draws the kinds and the list for what is typed and chosen. */
    _show() {
      if (this.form) this.input.focus({ preventScroll: true });
      this.form = null;
      this.box.classList.remove('writing');
      this.bar.hidden = !this.told;
      SIFTS.forEach(([key], i) => { const on = this.sifts.has(key); this.chips[i].classList.toggle('on', on); this.chips[i].setAttribute('aria-pressed', on); });
      const sifts = SIFTS.filter(([key]) => this.sifts.has(key)), fits = (p) => { const h = this._history(p); return !!h && sifts.every((s) => s[3](h)); };
      const all = Rome.places.search(this.places, this.input.value), found = sifts.length ? all.filter(fits) : all, count = new Map();
      for (const [id] of Rome.places.GROUPS) count.set(id, found.filter((p) => Rome.places.inGroup(p, id)).length);
      this.shown = found.filter((p) => Rome.places.inGroup(p, this.group));
      if (this.group === 'special' && !this.input.value) this.shown.sort((a, b) => sizeOf(b) - sizeOf(a)); // the great ones before the small baths
      const kind = (id, title, icon, n) => {
        const b = ui.el('button', this.group === id ? 'on' : '');
        b.type = 'button';
        b.disabled = !n && this.group !== id && id !== 'marks';
        b.append(this._icon(icon), ui.el('span', null, title), ui.el('small', null, String(n)));
        b.addEventListener('click', () => { this.group = this.group === id ? '' : id; this.at = 0; this._show(); });
        return b;
      };
      this.kinds.replaceChildren(kind('', 'All places', '', found.length), ...Rome.places.GROUPS.map(([id, title, icon]) => kind(id, title, icon, count.get(id) || 0)));
      this.rows = this.shown.map((p, i) => this._row(p, i));
      this.list.replaceChildren(...(this.group === 'marks' ? [this._tools()] : []), ...this.rows);
      if (!this.rows.length && this.group === 'marks' && !this.input.value) this.list.append(ui.el('p', 'travel-none', 'No markers yet. Place a marker puts one where you are or where you aim.'));
      else if (!this.rows.length) this.list.append(ui.el('p', 'travel-none', 'No place fits. Try fewer letters' + (this.group ? ', or choose All places' : '') + (sifts.length ? ', or switch off ' + sifts.map((s) => s[1]).join(' and ') + '.' : '.')));
      this.list.scrollTop = 0;
      const off = this.shown.filter((p) => !p.open).length;
      this.foot.textContent = '↑ ↓ choose · Enter teleport · Esc close' + (off ? ' · ' + off + ' lie outside the map you loaded; the settings (' + Rome.keys.label('settings') + ') have larger ones' : '');
      if (this.said) this.foot.replaceChildren(...this.said);
      this._mark(Math.min(this.at, Math.max(0, this.rows.length - 1)));
    }

    _icon(icon) {
      const i = ui.el('i', 'travel-icon');
      if (icon) {
        i.style.backgroundColor = Rome.icons.colour(icon);
        i.style.backgroundImage = 'url(' + Rome.icons.glyphUrl(icon) + ')';
      }
      return i;
    }

    _row(p, i) {
      const row = ui.el('div', 'travel-row' + (p.open ? '' : ' off')), words = ui.el('div', 'travel-words');
      const away = this._away(p), first = p.english.split(',')[0].trim();
      const under = [first, p.near && 'near ' + p.near, away && 'out from ' + away + ', not there now'].filter(Boolean).join(' · ');
      words.append(ui.el('b', null, p.name));
      if (p.special) words.firstChild.append(ui.el('em', null, p.special));
      if (under || p.kind === 'marks') words.append(ui.el('span', null, p.kind === 'marks' ? p.about : under));
      row.title = p.open ? p.about : LARGER;
      row.append(this._icon(p.icon), words, ui.el('small', null, p.open ? p.far : 'not on this map'));
      if (p.kind === 'marks') row.append(ui.button('Edit', () => this._write(p.rec)), ui.button('Delete', () => this._delete(p.rec)));
      if (this._history(p)) {
        const i = ui.button('i', () => this._read(p), 'travel-info');
        i.title = 'History and photos';
        i.setAttribute('aria-label', 'History of ' + p.name);
        row.append(i);
      }
      const b = ui.button('Teleport', () => this.go(p));
      b.disabled = !p.open;
      b.setAttribute('aria-label', 'Teleport to ' + p.name);
      row.append(b);
      row.addEventListener('mousedown', () => this._mark(i));
      row.addEventListener('dblclick', () => this.go(p));
      return row;
    }

    // ---------------------------------------------------------------- the person's own markers

    /** Where the view is now, as a marker keeps it. */
    _view() {
      const w = this.game.world, [, eye, t] = w.first(['CameraTarget', 'Transform']);
      const flying = !!w.get(this.game.player, 'PlayerControlled').flying;
      return { x: t.x, y: t.y + eye.eyeHeight, z: t.z, yaw: t.yaw, pitch: t.pitch, flying };
    }

    /** The form of a new marker (null) or of one that is there. */
    _write(mark) {
      const name = ui.el('input'), text = ui.el('textarea'), form = ui.el('div', 'travel-form'), view = mark ? mark.view : this._view();
      const field = (title, input) => { const l = ui.el('label', null, title); l.append(input); return l; };
      name.maxLength = 80;
      text.maxLength = 1000;
      text.rows = 5;
      if (mark) { name.value = mark.name; text.value = mark.description; this.game.pins.hold(mark.id); }
      form.append(ui.el('h3', null, mark ? 'Edit the marker' : 'New marker'));
      let at = mark ? mark.at : [view.x, view.flying ? view.y - 0.3 : view.y + 0.6, view.z]; // over the head of who stands there
      if (!mark && this.aim) {
        const here = at, where = ui.choice([['here', 'Where I am'], ['aim', 'Where I aim']], (v) => { at = v === 'aim' ? this.aim.at : here; where.set(v); });
        where.set('here');
        form.append(where.el, ui.el('p', 'ui-note', 'You aim at: ' + this.aim.text));
      }
      const keep = () => {
        if (!name.value.trim()) { name.placeholder = 'Give it a name first'; name.focus(); return; }
        const m = this.game.marks.put(Object.assign({}, mark, { name: name.value, description: text.value, at, view }));
        this.game.pins.hold(m.id);
        this.said = this.game.marks.kept ? [(mark ? 'Changed “' : 'Placed “') + m.name + '”.' + (this.game.markers.enabled ? '' : ' Y shows your markers, with the other icons.')] : ['This browser does not keep “' + m.name + '” after you close the game. Save your markers to a file.'];
        this.group = 'marks';
        this.sifts.clear();
        this.input.value = '';
        this.at = 0;
        this._gather();
        this._show();
      };
      const buttons = ui.el('div', 'ui-buttons');
      buttons.append(ui.button(mark ? 'Save' : 'Place it', keep, 'main'), ui.button('Cancel', () => this._show()));
      form.append(field('Name', name), field('Description', text), buttons);
      this.form = { name, keep };
      this.box.classList.add('writing');
      this.list.replaceChildren(form);
      this.foot.textContent = 'Enter in the name, or Ctrl+Enter, ' + (mark ? 'saves' : 'places it') + ' · Esc cancel · teleporting brings back the view you ' + (mark ? 'had' : 'have now');
      name.focus();
    }

    _delete(mark) {
      const marks = this.game.marks;
      marks.remove(mark.id);
      this.said = ['Deleted “' + mark.name + '”.', ui.button('Undo', () => { marks.put(mark); this.said = null; this._gather(); this._show(); })];
      this._gather();
      this._show();
    }

    /** Over the list of markers: a file of them, for a copy or another browser. */
    _tools() {
      const bar = ui.el('div', 'travel-tools'), save = ui.button('Save to a file', () => this._save());
      save.disabled = !this.game.marks.all.length;
      bar.append(ui.el('small', null, 'Kept in this browser only, apart from the city’s own data.'), save, ui.button('Load from a file', () => { this.file.value = ''; this.file.click(); }));
      return bar;
    }

    _save() {
      const url = URL.createObjectURL(new Blob([this.game.marks.toText()], { type: 'application/json' })), a = ui.el('a');
      a.href = url;
      a.download = 'my-rome-markers-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      this.said = ['Saved as ' + a.download + ' in your downloads.'];
      this._show();
    }

    async _load() {
      const file = this.file.files[0];
      if (!file) return;
      try {
        const n = this.game.marks.take(await file.text());
        this.said = [n ? n + (n === 1 ? ' marker' : ' markers') + ' loaded.' : 'Nothing new in that file: all its markers are here already.'];
      } catch (err) {
        this.said = ['Not loaded: ' + (err instanceof SyntaxError ? 'this is not a file of markers' : err.message) + '.'];
      }
      if (!this.open) return;
      this._gather();
      this._show();
    }

    _mark(i, scroll) {
      if (this.rows[this.at]) this.rows[this.at].classList.remove('on');
      this.at = i;
      const row = this.rows[i];
      if (!row) return;
      row.classList.add('on');
      if (scroll) row.scrollIntoView({ block: 'nearest' });
    }
  }

  Rome.TravelPanel = TravelPanel;
})(window.Rome);
