/** The list of all paintings, with a small picture of each. A painting whose place is not in the loaded part of the city says so. */
(function (Rome) {
  'use strict';
  const C = (Rome.paintings = Rome.paintings || {});
  const ui = Rome.ui;

  const GROUPS = [['events', 'Great events, in the order they happened'], ['games', 'The games'], [undefined, 'Views of the city']];

  class Gallery {
    constructor(mode) {
      this.mode = mode;
      this.el = ui.el('div', 'pt-gallery');
      const card = ui.el('div', 'pt-card'), head = ui.el('header'), list = ui.el('div', 'pt-list');
      head.append(ui.el('h2', null, 'ROME IN PAINTINGS'), ui.button('Close', () => mode.leave(), 'ui-close'));
      card.append(head, ui.el('p', 'ui-note', 'Pick a painting to go to where it happened or where its painter stood, and compare it with the city of AD 210. Paintings in the city, in the settings (O), sets up a post at each of these places.'), list);
      for (const [group, title] of GROUPS) {
        const rows = mode.store.all.filter((r) => r.group === group);
        if (rows.length) list.append(ui.el('h3', null, title), ...rows.map((r) => this._row(r)));
      }
      this.el.append(card);
      this.el.addEventListener('mousedown', (e) => { if (e.target === this.el) mode.leave(); });
      mode.root.append(this.el);
    }

    _row(rec) {
      const open = this.mode.reachable(rec), b = ui.el('button', 'pt-row'), img = ui.el('img'), text = ui.el('span');
      b.type = 'button';
      b.disabled = !open;
      Object.assign(img, { src: rec.image, alt: '', loading: 'lazy', decoding: 'async' });
      text.append(ui.el('b', null, rec.title), ...(rec.when ? [ui.el('small', 'pt-when', rec.when)] : []), ui.el('small', null, rec.artist + ', ' + rec.year), ui.el('small', 'pt-where', open ? rec.place : rec.place + '. Not in the loaded part of the city: load more of it in the settings (O).'));
      b.append(img, text);
      b.addEventListener('click', () => this.mode.view(rec));
      return b;
    }

    key(e) {
      if ((e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyB') && !e.repeat) { this.mode.leave(); return true; }
      return false;
    }

    close() { this.el.remove(); }
  }

  C.Gallery = Gallery;
})(window.Rome);
