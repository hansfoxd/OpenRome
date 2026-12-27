/**
 * The first screen of the guided tours: those of the game and the person's own, each with what one can do with it.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.tours = Rome.tours || {});
  const ui = Rome.ui, M = C.model;

  class Menu {
    constructor(mode, said) {
      this.mode = mode;
      this.store = mode.store;
      this.el = ui.el('div', 'tours-menu');
      this.box = ui.el('div', 'tours-card');
      this.el.append(this.box);
      this.el.addEventListener('mousedown', (e) => { if (e.target === this.el) mode.leave(); });
      this.file = Object.assign(ui.el('input'), { type: 'file', accept: '.json,application/json', hidden: true });
      this.file.addEventListener('change', () => this._load());
      mode.root.append(this.el, this.file);
      this.store.onChange = () => this.draw();
      this.said = said || '';
      this.draw();
    }

    draw() {
      const top = this.list ? this.list.scrollTop : 0, head = ui.el('header');
      head.append(ui.el('h2', null, 'GUIDED TOURS'), ui.button('Close', () => this.mode.leave(), 'ui-close'));
      const list = (this.list = ui.el('div', 'tours-list'));
      list.append(ui.el('h3', null, 'Tours of the city'));
      for (const t of this.store.city) list.append(this._row(t));
      if (!this.store.city.length) list.append(ui.el('p', 'ui-note', 'There is none yet.'));
      list.append(ui.el('h3', null, 'My tours'));
      for (const t of this.store.mine) list.append(this._row(t));
      if (!this.store.mine.length) list.append(ui.el('p', 'ui-note', 'Make your own: fly to a place, set a camera point, write a text. Or copy a tour of the city and change it.'));
      const foot = ui.el('footer');
      foot.append(ui.button('New tour', () => this._new(), 'main'), ui.button('Load from a file', () => this.file.click()));
      if (this.store.mine.length > 1) foot.append(ui.button('Save all mine to a file', () => this._saved(this.store.mine)));
      this.line = ui.el('p', 'ui-note', this.store.kept ? this.said : 'This browser does not keep your tours. Save them to a file.');
      foot.append(this.line);
      this.box.replaceChildren(head, list, foot);
      list.scrollTop = top;
    }

    _row(stored) {
      const s = this.store, mode = this.mode, t = s.current(stored), mine = s.isMine(t), row = ui.el('article'), text = ui.el('div'), open = mode.reachable(t);
      const chapters = M.chapters(t, !!Rome.flats).length, facts = [M.clock(M.lengthOf(t)), chapters + (chapters === 1 ? ' chapter' : ' chapters')];
      if (t.by) facts.push('by ' + t.by);
      if (s.changed(t)) facts.push('changed here, not saved into the game');
      text.append(ui.el('b', null, t.name), ui.el('small', null, facts.join(' · ')));
      if (t.about) text.append(ui.el('p', null, t.about));
      if (!open) text.append(ui.el('p', 'ui-note', 'It leaves the part of the city that is loaded. Load all of it in the settings to fly it.'));
      const acts = ui.el('div', 'ui-buttons');
      const play = ui.button('Start', () => mode.play(t), 'main');
      play.disabled = !open || !t.items.some((i) => i.track === 'camera');
      const edit = ui.button('Edit', () => mode.edit(t));
      edit.disabled = !open;
      acts.append(play, edit, ui.button('Copy', () => this._copy(t)), ui.button('Save to a file', () => this._saved([t])));
      if (mine) acts.append(ui.button('Delete', () => this._delete(t)));
      row.append(text, acts);
      return row;
    }

    say(text, act) {
      this.said = text;
      this.draw();
      if (act) this.line.append(' ', ui.button(act[0], act[1]));
    }

    _new() { this.mode.edit(M.clean({ id: this.store.newId(), name: 'My tour', items: [] })); }

    _copy(t) {
      const c = JSON.parse(JSON.stringify(t));
      c.id = this.store.newId();
      c.name = (t.name + ' (copy)').slice(0, 80);
      this.store.keep(c);
      this.say('Copied to your tours.');
    }

    _delete(t) {
      const was = this.store.remove(t.id);
      this.say('Deleted ' + t.name + '.', ['Undo', () => { this.store.keep(was); this.say('It is back.'); }]);
    }

    _saved(tours) { this.say('Saved as ' + this.store.save(tours) + '. Anyone can load it here from the file.'); }

    async _load() {
      const f = this.file.files[0];
      this.file.value = '';
      if (!f) return;
      try {
        const got = this.store.take(await f.text());
        this.say('Loaded ' + got.map((t) => t.name).join(', ') + '.');
      } catch (err) { this.say(err.message + '.'); }
    }

    key(e) {
      if (Rome.keys.is(e, 'menu', 'tours') && !e.repeat) { this.mode.leave(); return true; }
      return e.code === 'Escape';
    }

    close() {
      this.store.onChange = null;
      this.el.remove();
      this.file.remove();
    }
  }

  C.Menu = Menu;
})(window.Rome);
