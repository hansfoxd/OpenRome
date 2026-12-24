/**
 * Panel: the editor's side panel. Forms are generated from Rome.schema, so a
 * field added to the schema appears here without further work.
 */
(function (Rome) {
  'use strict';

  const { KINDS, KIND_NAMES, GRADES } = Rome.schema;
  const F = Rome.frames;

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === 'text') node.textContent = attrs[k];
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== false && attrs[k] !== undefined) node.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    for (const c of children || []) node.append(c);
    return node;
  }

  const fmt = (n, d) => String(Math.round(n * Math.pow(10, d)) / Math.pow(10, d));
  const splitList = (text) => text.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);

  class Panel {
    constructor(root, doc, map) {
      this.root = root;
      this.doc = doc;
      this.map = map;
      this.tab = 'selection';
      this.listKind = 'footprints';
      this.filter = '';
      this.frame = 'world';
      this.message = null;
      doc.onChange(() => this.render());
    }

    show(tab) {
      this.tab = tab;
      this.render();
    }

    render() {
      // Keep typing position if the panel refreshes while a field has focus.
      const active = document.activeElement;
      const focusKey = active && this.root.contains(active) ? active.dataset.key : null;

      this.root.replaceChildren();
      const tabs = [['selection', 'Selection'], ['records', 'Records'], ['issues', 'Issues'], ['settings', 'Settings']];
      this.root.append(el('nav', { class: 'tabs' }, tabs.map(([id, label]) =>
        el('button', { class: id === this.tab ? 'on' : '', text: label, onclick: () => this.show(id) }))));
      const body = el('div', { class: 'body' });
      this.root.append(body);
      this['_' + this.tab](body);

      if (focusKey) {
        const again = this.root.querySelector('[data-key="' + focusKey + '"]');
        if (again) again.focus();
      }
    }

    // ---- selection -------------------------------------------------------

    _selection(body) {
      const sel = this.map.selection;
      const rec = sel && this.doc.get(sel.kind, sel.id);
      if (!rec) {
        body.append(
          el('p', { class: 'hint', text: 'Nothing is selected. Pick a tool above and draw on the map, or click an object to edit it.' }),
          el('p', { class: 'hint', text: 'Footprint, Street, Water and Watercourse: click to add points, then press Enter or double-click to finish. Backspace removes the last point and Esc cancels.' }),
          el('p', { class: 'hint', text: 'Select: drag a square handle to move a point, double-click an edge to add one, and press Delete to remove the chosen point or the whole object.' }),
          el('p', { class: 'hint', text: 'Drag empty map to pan, or drag with the right button anywhere. Scroll to zoom.' })
        );
        return;
      }
      const def = KINDS[sel.kind];
      body.append(el('h2', { text: def.label + ' ' + rec.id }));

      const problems = Rome.schema.validate(sel.kind, rec, (k, id) => this.doc.get(k, id));
      if (problems.length) body.append(el('ul', { class: 'problems' }, problems.map((m) => el('li', { text: m }))));

      for (const f of def.fields) body.append(this._field(sel.kind, rec, f));
      if (def.geometry) body.append(this._geometry(sel.kind, rec, def.geometry));

      body.append(el('div', { class: 'row' }, [
        def.geometry ? el('button', { text: 'Zoom to', onclick: () => this.map.zoomTo(sel.kind, sel.id) }) : '',
        el('button', { class: 'danger', text: 'Delete', onclick: () => this.doc.remove(sel.kind, sel.id) }),
      ]));
    }

    _field(kind, rec, f) {
      const value = rec[f.key];
      const set = (v) => this.doc.update(kind, rec.id, { [f.key]: v });
      const common = { 'data-key': f.key, placeholder: f.hint || '' };
      let input;
      let extra = '';

      if (f.type === 'select') {
        input = el('select', Object.assign({ onchange: (e) => set(e.target.value) }, common),
          [el('option', { value: '', text: '' })].concat(f.options.map((o) =>
            el('option', { value: o, text: f.key === 'grade' ? o + ': ' + GRADES[o].basis : o, selected: o === value }))));
      } else if (f.type === 'longtext') {
        input = el('textarea', Object.assign({ rows: 2, onchange: (e) => set(e.target.value.trim()) }, common));
        input.value = value || '';
      } else if (f.type === 'json') {
        input = el('textarea', Object.assign({ rows: 3, spellcheck: 'false' }, common));
        input.value = value === undefined ? '' : JSON.stringify(value);
        const error = el('div', { class: 'error' });
        extra = error;
        input.addEventListener('change', () => {
          const text = input.value.trim();
          if (!text) return set(undefined);
          try {
            set(JSON.parse(text));
          } catch (err) {
            error.textContent = 'Not valid JSON, so it was not saved.';
          }
        });
      } else if (f.type === 'number' || f.type === 'int') {
        input = el('input', Object.assign({ type: 'number', step: f.type === 'int' ? 1 : 'any', min: f.min, max: f.max,
          onchange: (e) => {
            const n = f.type === 'int' ? parseInt(e.target.value, 10) : parseFloat(e.target.value);
            set(Number.isFinite(n) ? n : undefined);
          } }, common));
        input.value = value === undefined ? '' : value;
      } else if (f.type === 'ids') {
        const ids = f.single ? (value ? [value] : []) : value || [];
        const listId = 'ids-' + f.ref;
        input = el('input', Object.assign({ type: 'text', list: f.single ? listId : undefined,
          placeholder: f.single ? '' : 'ids, separated by commas',
          onchange: (e) => {
            const list = splitList(e.target.value);
            set(f.single ? list[0] : list);
          } }, common));
        input.value = ids.join(', ');
        const refDef = KINDS[f.ref];
        extra = el('div', { class: 'refs' }, ids.map((id) => {
          const target = this.doc.get(f.ref, id);
          return el('div', { class: target ? '' : 'error', text: target ? id + ': ' + (refDef.title(target) || '') : id + ' does not exist' });
        }).concat(f.single ? [el('datalist', { id: listId }, this.doc.list(f.ref).slice(0, 500).map((r) => el('option', { value: r.id })))] : []));
      } else if (f.type === 'ints') {
        input = el('input', Object.assign({ type: 'text',
          onchange: (e) => set(splitList(e.target.value).map((s) => parseInt(s, 10)).filter(Number.isFinite)) }, common));
        input.value = (value || []).join(', ');
      } else {
        input = el('input', Object.assign({ type: 'text', onchange: (e) => set(e.target.value.trim()) }, common));
        input.value = value || '';
      }
      return el('label', { class: 'field' }, [el('span', { text: f.label + (f.required ? ' *' : '') }), input, extra]);
    }

    /** Typed coordinates: one point per line, in a choice of frames. */
    _geometry(kind, rec, g) {
      const anchor = this.doc.config.anchor;
      const frames = g.frame === 'wall'
        ? [['wall', 'Wall metres: u right, v up']]
        : [['world', 'World metres: x east, z south'], ['en', 'Metres: east, north'], ['geo', 'Latitude, longitude']];
      if (!frames.some((f) => f[0] === this.frame)) this.frame = frames[0][0];
      if (this.frame === 'geo' && !F.hasAnchor(anchor)) this.frame = 'world';
      const frame = this.frame;

      const out = (p) => {
        if (frame === 'en') return fmt(p[0], 3) + ', ' + fmt(-p[1], 3);
        if (frame === 'geo') {
          const ll = F.worldToGeo(anchor, p[0], p[1]);
          return fmt(ll[0], 8) + ', ' + fmt(ll[1], 8);
        }
        return fmt(p[0], 3) + ', ' + fmt(p[1], 3);
      };
      const into = (a, b) => {
        const p = frame === 'en' ? [a, -b] : frame === 'geo' ? F.geoToWorld(anchor, a, b) : [a, b];
        return [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000];
      };

      const stored = rec[g.key];
      const pts = g.shape === 'point' ? (stored ? [stored] : []) : stored || [];
      const area = el('textarea', { rows: Math.min(12, Math.max(3, pts.length + 1)), spellcheck: 'false', 'data-key': '_geometry' });
      area.value = pts.map(out).join('\n');
      const error = el('div', { class: 'error' });

      const apply = () => {
        const parsed = [];
        for (const line of area.value.split('\n')) {
          if (!line.trim()) continue;
          const nums = line.split(/[,;\s]+/).filter(Boolean).map(Number);
          if (nums.length !== 2 || !nums.every(Number.isFinite)) {
            error.textContent = 'Each line needs two numbers. Could not read "' + line.trim() + '".';
            return;
          }
          parsed.push(into(nums[0], nums[1]));
        }
        if (g.shape === 'point' && parsed.length !== 1) {
          error.textContent = 'A landmark has exactly one point.';
          return;
        }
        this.doc.update(kind, rec.id, { [g.key]: g.shape === 'point' ? parsed[0] : parsed });
        this.map.redraw();
      };

      const select = el('select', { onchange: (e) => {
        this.frame = e.target.value;
        this.render();
      } }, frames.map(([id, label]) => el('option', {
        value: id, text: label + (id === 'geo' && !F.hasAnchor(anchor) ? ' (set the anchor first)' : ''),
        selected: id === frame, disabled: id === 'geo' && !F.hasAnchor(anchor),
      })));

      const label = g.shape === 'point' ? 'Position' : g.shape === 'polygon' ? 'Outline, one corner per line' : 'Centreline, one point per line';
      return el('div', { class: 'field' }, [
        el('span', { text: label }), select, area, error,
        el('div', { class: 'row' }, [el('button', { text: 'Apply coordinates', onclick: apply })]),
        g.frame === 'wall' ? el('div', { class: 'hint', text: 'Shown on the map once the fit is filled in.' }) : '',
      ]);
    }

    // ---- records ---------------------------------------------------------

    _records(body) {
      const kind = this.listKind;
      const def = KINDS[kind];
      const all = this.doc.list(kind);
      const q = this.filter.toLowerCase();
      const hits = q ? all.filter((r) => (r.id + ' ' + (def.title(r) || '')).toLowerCase().includes(q)) : all;

      body.append(el('div', { class: 'row' }, [
        el('select', { onchange: (e) => {
          this.listKind = e.target.value;
          this.render();
        } }, KIND_NAMES.map((k) => el('option', { value: k, text: KINDS[k].plural + ' (' + this.doc.list(k).length + ')', selected: k === kind }))),
        el('button', { text: 'New', title: 'Create an empty record and type its details', onclick: () => {
          const rec = this.doc.create(kind, Object.assign({}, KINDS[kind].defaults));
          this.map.select({ kind, id: rec.id });
          this.show('selection');
        } }),
      ]));
      const search = el('input', { type: 'search', placeholder: 'Filter by id or name', 'data-key': '_filter', oninput: (e) => {
        this.filter = e.target.value;
        this.render();
      } });
      search.value = this.filter;
      body.append(search);

      if (!hits.length) body.append(el('p', { class: 'hint', text: all.length ? 'No match.' : 'No ' + def.plural.toLowerCase() + ' yet.' }));
      body.append(el('ul', { class: 'list' }, hits.slice(0, 300).map((r) =>
        el('li', { onclick: () => {
          this.map.select({ kind, id: r.id });
          this.map.zoomTo(kind, r.id);
          this.show('selection');
        } }, [el('b', { text: r.id }), ' ' + (def.title(r) || '')]))));
      if (hits.length > 300) body.append(el('p', { class: 'hint', text: 'Showing the first 300 of ' + hits.length + '. Filter to narrow the list.' }));
    }

    // ---- issues ----------------------------------------------------------

    _issues(body) {
      const issues = this.doc.issues(300);
      if (!issues.length) {
        body.append(el('p', { class: 'hint', text: 'No problems found.' }));
        return;
      }
      body.append(el('p', { class: 'hint', text: issues.length >= 300 ? 'First 300 problems:' : issues.length + ' problems:' }));
      body.append(el('ul', { class: 'list' }, issues.map((i) =>
        el('li', { onclick: () => {
          this.map.select({ kind: i.kind, id: i.id });
          this.map.zoomTo(i.kind, i.id);
          this.show('selection');
        } }, [el('b', { text: i.id }), ' ' + i.message]))));
    }

    // ---- settings --------------------------------------------------------

    /** The heightfield's provenance. It is built outside the editor, so this is read-only. */
    _terrain(body) {
      const t = this.doc.data.terrain;
      body.append(el('h2', { text: 'Terrain' }));
      if (!t) {
        body.append(el('p', { class: 'hint', text: 'No heightfield. The ground is flat at 0 m.' }));
        return;
      }
      const refs = (ids) => (ids || []).map((id) => {
        const s = this.doc.get('sources', id);
        return s ? s.ref : id + ' (missing)';
      }).join('; ');
      body.append(el('p', { class: 'hint', text: t.cols + ' by ' + t.rows + ' heights, ' + t.cellSize + ' m apart. ' +
        (t.grade ? 'Grade ' + t.grade + ': ' + GRADES[t.grade].basis + '. ' : 'No grade. ') + (t.datum || '') }));
      if (t.notes) body.append(el('p', { class: 'hint', text: t.notes }));
      if (t.sourceIds) body.append(el('p', { class: 'refs', text: 'Sources: ' + refs(t.sourceIds) }));
      for (const c of t.controls || []) {
        const change = Number.isFinite(c.change) ? (c.change > 0 ? ' +' : ' ') + c.change + ' m' : '';
        const level = Number.isFinite(c.level) ? ', to ' + c.level + ' m' : '';
        body.append(el('p', { class: 'hint' }, [el('b', { text: c.name + change + level + '. ' }), c.notes + ' ', el('i', { text: refs(c.sourceIds) })]));
      }
    }

    _settings(body) {
      const cfg = this.doc.config;
      const num = (label, key, get, put) => {
        const input = el('input', { type: 'number', step: 'any', 'data-key': key, onchange: (e) => {
          const next = JSON.parse(JSON.stringify(this.doc.config));
          const n = parseFloat(e.target.value);
          put(next, Number.isFinite(n) ? n : null);
          this.doc.setConfig(next);
          this.map.redraw();
        } });
        const v = get(cfg);
        input.value = v === null || v === undefined ? '' : v;
        return el('label', { class: 'field' }, [el('span', { text: label }), input]);
      };

      body.append(el('h2', { text: 'Anchor' }));
      body.append(el('p', { class: 'hint', text: 'The surveyed point that is world position 0, 0. Latitude and longitude entry and GeoJSON import need it.' }));
      const name = el('input', { type: 'text', 'data-key': 'anchorName', onchange: (e) => {
        const next = JSON.parse(JSON.stringify(this.doc.config));
        next.anchor.name = e.target.value.trim();
        this.doc.setConfig(next);
      } });
      name.value = cfg.anchor.name || '';
      body.append(el('label', { class: 'field' }, [el('span', { text: 'Name' }), name]));
      body.append(num('Latitude (degrees)', 'lat', (c) => c.anchor.lat, (c, v) => (c.anchor.lat = v)));
      body.append(num('Longitude (degrees)', 'lon', (c) => c.anchor.lon, (c, v) => (c.anchor.lon = v)));

      body.append(el('h2', { text: 'Map extent (world metres)' }));
      for (const [label, key] of [['West edge, x', 'minX'], ['East edge, x', 'maxX'], ['North edge, z', 'minZ'], ['South edge, z', 'maxZ']]) {
        body.append(num(label, key, (c) => c.bounds[key], (c, v) => {
          if (v !== null) c.bounds[key] = v;
        }));
      }

      this._terrain(body);

      body.append(el('h2', { text: 'Player start' }));
      body.append(num('x', 'spawnX', (c) => c.spawn.x, (c, v) => (c.spawn.x = v || 0)));
      body.append(num('z', 'spawnZ', (c) => c.spawn.z, (c, v) => (c.spawn.z = v || 0)));
      body.append(num('Heading (degrees from north)', 'spawnH', (c) => c.spawn.headingDeg, (c, v) => (c.spawn.headingDeg = v || 0)));

      body.append(el('h2', { text: 'Tracing image' }));
      body.append(el('p', { class: 'hint', text: 'A map or plan shown under the drawing, to trace from. It stays on this computer and is not saved with the plan.' }));
      const u = this.map.underlay;
      body.append(el('input', { type: 'file', accept: 'image/*', onchange: (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const img = new Image();
        img.onload = () => {
          u.image = img;
          this.map.redraw();
        };
        img.src = URL.createObjectURL(file);
      } }));
      const under = (label, key, step) => {
        const input = el('input', { type: 'number', step, 'data-key': 'u-' + key, oninput: (e) => {
          const n = parseFloat(e.target.value);
          if (Number.isFinite(n)) {
            u[key] = n;
            this.map.saveUnderlay();
            this.map.redraw();
          }
        } });
        input.value = u[key];
        return el('label', { class: 'field' }, [el('span', { text: label }), input]);
      };
      body.append(under('Centre x (m)', 'x', 'any'), under('Centre z (m)', 'z', 'any'), under('Metres per pixel', 'mpp', 'any'),
        under('Rotation (degrees clockwise)', 'rotationDeg', 'any'), under('Opacity (0 to 1)', 'opacity', 0.1));

      body.append(el('h2', { text: 'Import' }));
      body.append(el('p', { class: 'hint', text: 'GeoJSON in latitude and longitude. Polygons become footprints, lines become streets and points become landmarks.' }));
      const result = el('div', { class: 'hint' });
      body.append(el('input', { type: 'file', accept: '.json,.geojson,application/geo+json', onchange: async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          const s = Rome.importGeoJSON(this.doc, JSON.parse(await file.text()));
          this.message = 'Imported ' + s.footprints + ' footprints, ' + s.streets + ' streets and ' + s.landmarks + ' landmarks.' +
            (s.holes ? ' ' + s.holes + ' inner rings were dropped.' : '') + (s.skipped ? ' ' + s.skipped + ' features were skipped.' : '');
        } catch (err) {
          this.message = 'Import failed: ' + err.message;
        }
        this.render();
      } }), result);
      if (this.message) result.textContent = this.message;
    }
  }

  Rome.Panel = Panel;
})(window.Rome);
