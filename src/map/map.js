/**
 * CityAtlas: the city map as a whole, opened by src/overlaymap.js. It gathers the landmarks and areas each time it is opened,
 * and joins the drawing (map/chart.js) to the list and the card beside it (map/panel.js). What is switched on is kept in the
 * browser. Home shows the whole map, H where one is, + and − zoom, F goes to the search box. A right click sets the travel marker (ui/travelmark.js), and so does the button for it.
 */
(function (Rome) {
  'use strict';

  const atlas = Rome.atlas, ui = Rome.ui, el = ui.el;
  const KEY = 'rome.map';

  function kept() {
    const s = { english: false, areas: true, houses: true, off: [] };
    try {
      const was = JSON.parse(window.localStorage.getItem(KEY)) || {};
      for (const k of ['english', 'areas', 'houses']) if (typeof was[k] === 'boolean') s[k] = was[k];
      if (Array.isArray(was.off)) s.off = was.off.filter((g) => Rome.places.GROUPS.some((h) => h[0] === g));
    } catch (e) { /* nothing kept, or the browser refuses */ }
    return s;
  }

  class CityAtlas {
    /** `root` is the empty #overlaymap; `options` are those of OverlayMap. */
    constructor(root, options) {
      this.options = options;
      this.settings = kept();
      const canvas = el('canvas'), side = el('aside', 'map-side'), card = el('aside', 'map-card'), tip = (this.tip = el('div', 'map-tip')), bar = el('div', 'map-buttons');
      card.hidden = tip.hidden = true;
      bar.append(ui.button('−', () => this.chart.zoom(1 / 1.5)), ui.button('+', () => this.chart.zoom(1.5)), ui.button('Whole map', () => this.chart.fit(true)), ui.button('Where I am (H)', () => this.chart.centre(true)),
        (this.marker = ui.button('', () => this._place())), ui.button(Rome.keys.fill('Travel menu ({travel})'), options.openTravel), ui.button(Rome.keys.fill('Close ({map})'), options.close));
      bar.children[0].setAttribute('aria-label', 'Zoom out');
      bar.children[1].setAttribute('aria-label', 'Zoom in');
      root.append(canvas, side, bar, card, tip);
      const save = () => { try { window.localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch (e) { /* not kept */ } };
      this.chart = new atlas.Chart(canvas, options, this.settings, () => side.offsetWidth, () => [bar, card], { hover: (p, x, y) => this._tip(p, x, y), pick: (p) => this.pick(p), mark: (p, x, z) => this.mark(p, x, z) });
      this.panel = new atlas.Panel(side, card, this.settings, {
        pick: (p, go) => this.pick(p, go),
        light: (p) => { this.chart.lit = p; this.chart.redraw(); },
        changed: () => { save(); this.chart.redraw(); },
        renew: () => { save(); this.chart.renew(); },
        travel: (p) => options.travelTo(p),
        marked: (p) => options.travelMark.isFor(p),
        mark: (p) => this.mark(options.travelMark.isFor(p) ? null : p),
      });
    }

    show() {
      const { plan, marks } = this.options, was = this.chart.picked;
      const sights = atlas.sights(plan), areas = atlas.areas(plan);
      atlas.settle(sights, areas);
      this.sights = marks.all.map((m) => Object.assign(Rome.places.ofMark(plan, m), { pos: [m.at[0], m.at[2]], half: [3, 3], turn: 0, weight: 1e4, home: null })).concat(sights);
      this.areas = areas;
      this._placing(false);
      this.panel.show(this.sights, areas);
      this.chart.show(this.sights, areas, atlas.surrounds(plan));
      this.pick((was && this.sights.concat(areas.all).find((p) => p.key === was.key)) || null);
    }

    hide() {
      this.chart.hide();
      this.tip.hidden = true;
    }

    /** Opens the card of a landmark or an area (null: closes it). `go`: the map goes there too. */
    pick(p, go) {
      this.chart.picked = p;
      this.chart.lit = null;
      this.tip.hidden = true;
      this.panel.open(p);
      if (p && go) this.chart.goTo(p);
      this.chart.redraw();
    }

    /** Sets the travel marker for a landmark or an area, or on a point; with neither it is taken away. */
    mark(p, x, z) {
      const mark = this.options.travelMark;
      if (p) { if (p.open) mark.set(p); } else if (x === undefined) mark.clear(); else mark.setAt(x, z);
      this._placing(false);
      this.panel.open(this.chart.picked);
      this.chart.redraw();
    }

    /** The button: takes the marker away, or waits for a click on the map to set one. */
    _place() {
      if (this.options.travelMark.place) this.mark(null); else this._placing(!this.chart.placing);
    }

    _placing(on) {
      this.chart.placing = on;
      this.chart.canvas.classList.toggle('placing', on);
      this.marker.classList.toggle('on', on);
      this.marker.textContent = on ? 'Click where to go' : this.options.travelMark.place ? 'Remove travel marker' : 'Set travel marker';
      this.marker.title = 'Or right-click the map';
      this.marker.blur();
    }

    _tip(p, x, y) {
      this.tip.hidden = !p || p === this.chart.picked;
      if (this.tip.hidden) return;
      if (this._tipped !== p.key + this.settings.english) {
        this._tipped = p.key + this.settings.english;
        const other = this.panel._other(p) || (p.area ? p.about : '');
        this.tip.replaceChildren(el('b', null, this.panel.nameOf(p)));
        if (other) this.tip.append(el('span', null, other));
        if (p.special) this.tip.append(el('em', null, p.special));
      }
      const w = this.tip.offsetWidth, h = this.tip.offsetHeight;
      this.tip.style.left = (x + 18 + w > this.chart.w ? x - 14 - w : x + 18) + 'px';
      this.tip.style.top = Math.max(6, Math.min(this.chart.h - h - 6, y + 14)) + 'px';
    }

    /** A key of the map. Returns whether it was one. */
    key(e) {
      const c = this.chart;
      if (e.code === 'Escape') { if (!c.placing) return false; this._placing(false); } // else it closes the map
      else if (e.code === 'Home') c.fit(true);
      else if (e.code === 'KeyH') c.centre(true);
      else if (Rome.keys.code(e) === 'Plus') c.zoom(1.4);
      else if (Rome.keys.code(e) === 'Dash') c.zoom(1 / 1.4);
      else if (e.key === '/' || e.code === 'KeyF') this.panel.input.focus();
      else return false;
      return true;
    }
  }

  atlas.CityAtlas = CityAtlas;
})(window.Rome);
