/**
 * Legend: the key to the editor's map. It draws every sample through
 * MapStyle, the same definitions the map draws with, and takes its lists of
 * states and types from the schema, so it needs no upkeep of its own.
 */
(function (Rome) {
  'use strict';

  const S = Rome.mapStyle;
  const { KINDS, GRADES, UNGRADED_COLOR } = Rome.schema;
  const W = 40;
  const H = 20;

  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /** A small canvas for one sample. `draw(ctx)` works in CSS pixels. */
  function swatch(draw, w) {
    const dpr = window.devicePixelRatio || 1;
    const c = document.createElement('canvas');
    c.width = Math.round((w || W) * dpr);
    c.height = Math.round(H * dpr);
    c.style.width = (w || W) + 'px';
    c.style.height = H + 'px';
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineJoin = 'round';
    draw(ctx);
    return c;
  }

  /** A sample of one record, drawn as the map would at its smallest scale. */
  function sample(kind, rec, selected) {
    return swatch((ctx) => {
      const shape = S.shapeOf(kind);
      if (shape === 'point') {
        S.drawMarker(ctx, W / 2, H / 2 + 1, S.marker(kind, rec, selected));
        return;
      }
      ctx.beginPath();
      if (shape === 'polygon') {
        ctx.moveTo(5, 4);
        ctx.lineTo(W - 6, 3);
        ctx.lineTo(W - 4, H - 4);
        ctx.lineTo(7, H - 3);
        ctx.closePath();
      } else {
        ctx.moveTo(2, H / 2);
        ctx.lineTo(W - 2, H / 2);
      }
      S.paint(ctx, S.layers(kind, rec, selected, 0));
    });
  }

  const look = (kind, rec) => JSON.stringify(S.shapeOf(kind) === 'point' ? S.marker(kind, rec, false) : S.layers(kind, rec, false, 0));

  function joinWords(words) {
    return words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' or ' + words[words.length - 1];
  }

  /**
   * The distinct looks of a kind, as [{ rec, label }]. Values of the varying
   * field that draw alike share one row.
   */
  function looks(kind) {
    const style = S.STYLES[kind];
    const base = Object.assign({ grade: S.SAMPLE_GRADE }, style.sample);
    if (!style.vary) return [{ rec: base, label: '' }];
    const rows = new Map();
    for (const option of style.vary.options) {
      const rec = Object.assign({}, base, { [style.vary.field]: option });
      const key = look(kind, rec);
      if (!rows.has(key)) rows.set(key, { rec, names: [] });
      rows.get(key).names.push((style.vary.labels && style.vary.labels[option]) || option);
    }
    return Array.from(rows.values()).map((r) => ({ rec: r.rec, label: joinWords(r.names) }));
  }

  class Legend {
    /** `options.editing: false` leaves out the rows about editing (the in-game map). */
    constructor(root, map, options) {
      this.root = root;
      this.map = map;
      this.editing = !options || options.editing !== false;
      this.render();
    }

    render() {
      const root = this.root;
      root.textContent = '';
      root.appendChild(el('strong', '', 'Legend'));

      this._heading('Evidence grade');
      for (const key of Object.keys(GRADES)) this._chip(GRADES[key].color, GRADES[key].label, GRADES[key].basis);
      this._chip(UNGRADED_COLOR, 'None', 'No grade given yet');
      root.appendChild(el('p', 'hint', 'The samples below are drawn as grade ' + S.SAMPLE_GRADE
        + '. On the map each takes the colour of its own grade. Hover over a sample to see which part.'));

      const grouped = new Set();
      for (const group of S.LEGEND_GROUPS) {
        this._heading(group.title);
        for (const kind of group.kinds) {
          grouped.add(kind);
          this._kind(kind);
        }
      }
      const rest = Object.keys(S.STYLES).filter((kind) => !grouped.has(kind));
      if (rest.length) this._heading('Other');
      rest.forEach((kind) => this._kind(kind));

      if (this.map.relief && this.map.terrain.field) this._relief();

      if (this.editing) {
        this._heading('Editing');
        this._row(sample('footprints', { grade: S.SAMPLE_GRADE }, true), 'Selected record');
        this._row(swatch((ctx) => S.drawHandle(ctx, W / 2, H / 2, false)), 'Corner of the selection');
      } else {
        this._heading('Map');
        this._row(swatch((ctx) => S.drawPlayer(ctx, W / 2, H / 2, 0, 1)), 'You, pointing the way you face');
      }
      this._row(swatch((ctx) => S.drawOrigin(ctx, W / 2, H / 2)), 'Origin of the map, x 0, z 0');
      this._row(this._line(S.BOUNDS), 'Edge of the map');
      this._row(this._line(S.GRID), 'Chunk grid');
    }

    _heading(text) {
      this.root.appendChild(el('h3', '', text));
    }

    _row(symbol, text, title) {
      const row = el('div', 'legend-row');
      row.appendChild(symbol);
      row.appendChild(el('span', '', text));
      if (title) row.title = title;
      this.root.appendChild(row);
    }

    _chip(color, name, basis) {
      const chip = el('span', 'legend-chip');
      chip.style.background = color;
      const row = el('div', 'legend-row');
      row.appendChild(chip);
      const text = el('span');
      text.appendChild(el('b', '', name));
      text.appendChild(document.createTextNode(' ' + basis));
      row.appendChild(text);
      this.root.appendChild(row);
    }

    _kind(kind) {
      const style = S.STYLES[kind];
      const title = [
        style.grade ? 'The ' + style.grade + ' takes the colour of the evidence grade.' : '',
        style.note || '',
      ].filter(Boolean).join(' ');
      for (const l of looks(kind)) {
        this._row(sample(kind, l.rec, false), KINDS[kind].label + (l.label ? ', ' + l.label : ''), title);
      }
    }

    _line(layer) {
      return swatch((ctx) => {
        ctx.beginPath();
        ctx.moveTo(2, H / 2);
        ctx.lineTo(W - 2, H / 2);
        S.paint(ctx, [layer]);
      });
    }

    /** The relief's tints as a bar, with the height at each stop. */
    _relief() {
      this._heading('Ground height');
      const stops = S.RELIEF_STOPS;
      const top = stops[stops.length - 1][0];
      const width = 220;
      const bar = swatch((ctx) => {
        for (let x = 0; x < width; x++) {
          const rgb = S.reliefTint((top * x) / (width - 1));
          ctx.fillStyle = 'rgb(' + rgb.map(Math.round).join(',') + ')';
          ctx.fillRect(x, 0, 1, H);
        }
      }, width);
      bar.className = 'legend-bar';
      this.root.appendChild(bar);
      const ticks = el('div', 'legend-ticks');
      ticks.style.width = width + 'px';
      stops.forEach((stop, i) => {
        const tick = el('span', '', String(stop[0]));
        const at = (stop[0] / top) * 100;
        if (i === stops.length - 1) tick.style.right = '0';
        else tick.style.left = at + '%';
        if (i > 0 && i < stops.length - 1) tick.style.transform = 'translateX(-50%)';
        ticks.appendChild(tick);
      });
      this.root.appendChild(ticks);
      this.root.appendChild(el('p', 'hint', 'Metres above sea level. Slopes are shaded as if lit from the north-west.'));
    }
  }

  Rome.Legend = Legend;
})(window.Rome);
