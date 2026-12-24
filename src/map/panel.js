/**
 * Beside the city map: the list at the left, with a search box, the landmarks by kind (each kind can be switched off) and the
 * areas with their colours; and the card at the right of what was picked, with the button that takes one there.
 */
(function (Rome) {
  'use strict';

  const atlas = Rome.atlas, ui = Rome.ui, el = ui.el;
  const MOST = 60; // rows of search results
  const SORTS = [['quarter', 'Quarters'], ['square', 'Squares'], ['open', 'Gardens and open ground']];

  const button = (cls, run, title) => { const b = el('button', cls); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', run); return b; };

  class Panel {
    /** `on` has { pick(thing, go), light(thing), changed(), renew(), travel(place), marked(place), mark(place) }. */
    constructor(root, card, settings, on) {
      Object.assign(this, { root, card, settings, on });
      this.tab = 'landmarks';
      this.unfolded = new Set();
      this.picked = null;
      this.input = el('input');
      this.input.type = 'search';
      this.input.placeholder = 'Find a landmark or an area';
      this.input.setAttribute('aria-label', 'Find a landmark or an area');
      this.input.spellcheck = false;
      this.input.autocomplete = 'off';
      this.input.addEventListener('input', () => this.render());
      this.input.addEventListener('keydown', (e) => {
        e.stopPropagation(); // the letters are not keys of the map or the game
        if (e.code === 'Escape') { if (this.input.value) { this.input.value = ''; this.render(); } this.input.blur(); }
        else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && this.found && this.found.length) { this.on.pick(this.found[0], true); this.input.blur(); }
        else return;
        e.preventDefault();
      });
      this.tabs = ui.choice([['landmarks', 'Landmarks'], ['areas', 'Areas']], (v) => { this.tab = v; this.input.value = ''; this.render(); });
      this.list = el('div', 'map-list');
      const names = ui.choice([[false, 'Latin'], [true, 'English']], (v) => { settings.english = v; names.set(v); this.on.changed(); this.render(); this.open(this.picked); });
      names.set(!!settings.english);
      const layers = el('div', 'map-layers');
      layers.append(this._layer('areas', 'Area colours'), this._layer('houses', 'Houses'));
      const foot = el('div', 'map-foot'), row = el('div', 'map-names');
      row.append(el('span', null, 'Names'), names.el);
      foot.append(row, layers);
      this.root.append(this.input, this.tabs.el, this.list, foot);
    }

    _layer(key, title) {
      const l = el('label'), box = el('input');
      box.type = 'checkbox';
      box.checked = this.settings[key];
      box.addEventListener('change', () => { this.settings[key] = box.checked; box.blur(); this.on.renew(); });
      l.append(box, el('span', null, title));
      return l;
    }

    show(sights, areas) {
      this.sights = sights;
      this.areas = areas;
      this.render();
    }

    nameOf(p) { return this.settings.english && !p.area ? atlas.english(p) : p.name; }

    /** The other name of a place: English under Latin, Latin under English. */
    _other(p) {
      if (p.area) return p.english ? p.english.split(',')[0].trim() : '';
      const e = atlas.english(p);
      return e === p.name ? '' : this.settings.english ? p.name : e;
    }

    _icon(p) {
      const i = el('i', 'map-icon');
      if (p.area && p.sort === 'quarter') { i.classList.add('swatch'); i.style.backgroundColor = atlas.COLOURS[p.colour]; return i; }
      i.style.backgroundColor = Rome.icons.colour(p.icon);
      i.style.backgroundImage = 'url(' + Rome.icons.glyphUrl(p.icon) + ')';
      return i;
    }

    _row(p, icon) {
      const b = button('map-row' + (p === this.picked ? ' on' : ''), () => { b.blur(); this.on.pick(p, true); }), words = el('span'), other = this._other(p) || (p.area && p.sort === 'quarter' ? p.about : '');
      words.append(el('b', null, this.nameOf(p)));
      if (other) words.append(el('small', null, other));
      if (icon) b.append(this._icon(p));
      b.append(words);
      b.addEventListener('pointerenter', () => this.on.light(p));
      b.addEventListener('pointerleave', () => this.on.light(null));
      b.thing = p;
      return b;
    }

    render() {
      const text = this.input.value.trim(), byName = (a, b) => this.nameOf(a).localeCompare(this.nameOf(b)), top = this.list.scrollTop;
      this.found = null;
      this.tabs.set(text ? null : this.tab);
      if (text) {
        this.found = Rome.places.search(this.areas.all.concat(this.sights), text).slice(0, MOST);
        this.list.replaceChildren(...this.found.map((p) => this._row(p, true)));
        if (!this.found.length) this.list.append(el('p', 'map-none', 'Nothing on the map fits. The travel menu (L) also has streets and people.'));
        return;
      }
      if (this.tab === 'areas') this.list.replaceChildren(...SORTS.flatMap(([sort, title]) => [el('h3', null, title), ...this.areas.all.filter((a) => a.sort === sort).sort(byName).map((a) => this._row(a, sort === 'quarter'))]));
      else this.list.replaceChildren(...this._kinds(byName));
      this.list.scrollTop = top;
    }

    _kinds(byName) {
      const out = [], off = this.settings.off, groups = Rome.places.GROUPS.filter(([id]) => this.sights.some((p) => p.group === id));
      const all = off.length === 0, whole = button('map-all', () => { this.settings.off = all ? groups.map((g) => g[0]) : []; this.on.changed(); this.render(); });
      whole.textContent = all ? 'Hide all' : 'Show all';
      out.push(whole);
      for (const [id, title, icon] of groups) {
        const list = this.sights.filter((p) => p.group === id), shown = !off.includes(id), open = this.unfolded.has(id), row = el('div', 'map-kind' + (shown ? '' : ' off') + (open ? ' open' : ''));
        const fold = button('map-fold', () => { if (open) this.unfolded.delete(id); else this.unfolded.add(id); this.render(); }, open ? 'Close the list' : 'List them');
        fold.setAttribute('aria-expanded', String(open));
        fold.append(this._icon({ icon }), el('span', null, title), el('small', null, String(list.length)));
        const eye = button('map-eye', () => { this.settings.off = shown ? off.concat(id) : off.filter((g) => g !== id); this.on.changed(); this.render(); }, shown ? 'Hide them on the map' : 'Show them on the map');
        eye.setAttribute('role', 'switch');
        eye.setAttribute('aria-checked', String(shown));
        eye.setAttribute('aria-label', title + ' on the map');
        row.append(fold, eye);
        out.push(row);
        if (open) out.push(...list.sort(byName).map((p) => this._row(p, p.icon !== icon)));
      }
      return out;
    }

    /** The card of a landmark or an area, or none. */
    open(p) {
      this.picked = p || null;
      for (const r of this.list.querySelectorAll('.map-row')) r.classList.toggle('on', r.thing === p);
      this.card.hidden = !p;
      if (!p) return;
      const head = el('header'), words = el('div'), own = p.kind === 'marks', group = Rome.places.GROUPS.find((g) => g[0] === p.group);
      words.append(el('h2', null, this.nameOf(p)));
      const others = p.area ? this._other(p) : [this.settings.english ? p.name : ''].concat((p.english || '').split(',').map((t) => t.trim())).filter((t, i, l) => t && t !== this.nameOf(p) && l.indexOf(t) === i).slice(0, 4).join(' · ');
      if (others) words.append(el('p', 'map-other', others));
      head.append(this._icon(p), words, button('map-close', () => this.on.pick(null), 'Close'));
      head.lastChild.textContent = '×';
      const parts = [head];
      const kind = p.area ? { quarter: 'Quarter', square: 'Square', open: 'Open ground' }[p.sort] : group ? group[1] : '';
      const tags = el('p', 'map-tags');
      tags.append(el('span', null, kind));
      if (p.special) tags.append(el('span', 'special', p.special));
      if (p.kind === 'landmarks' && !p.rec.modelId) tags.append(el('span', null, 'not built in the game yet'));
      if (!own) parts.push(tags);
      if (p.about) parts.push(el('p', 'map-about', p.about));
      if (p.home) {
        const line = el('p', 'map-in', 'In or beside '), to = button('map-link', () => this.on.pick(p.home, true));
        to.textContent = p.home.name;
        line.append(to);
        parts.push(line);
      }
      const go = ui.button('Travel here', () => this.on.travel(p), 'main');
      go.disabled = !p.open;
      const mark = ui.button(this.on.marked(p) ? 'Remove travel marker' : 'Set travel marker', () => this.on.mark(p), 'second');
      mark.disabled = !p.open;
      parts.push(go, mark);
      if (!p.open) parts.push(el('p', 'map-in', 'Not in the part of the city you loaded. Choose more of it in the settings (O).'));
      if (p.area && p.sights.length) {
        const list = el('div', 'map-inside');
        list.append(...p.sights.slice().sort((a, b) => b.weight - a.weight).map((q) => this._row(q, true)));
        parts.push(el('h3', null, p.sights.length === 1 ? 'One landmark here' : p.sights.length + ' landmarks here'), list);
      }
      this.card.replaceChildren(...parts);
      this.card.scrollTop = 0;
    }
  }

  atlas.Panel = Panel;
})(window.Rome);
