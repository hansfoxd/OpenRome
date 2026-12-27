/**
 * Workspace: the builder in the layout of a classic level editor. It is what Tab opens; the simple builder (ui/editpanel.js, ui/builder.js) is
 * in its File menu.
 * Menus and a toolbar at the top, the list of the city at the left, the properties of what is picked at the right, a browser
 * with pictures at the bottom, and the view in the space between them. The panel of the simple builder leads back here; the
 * choice is kept.
 *
 * The areas have a mode of their own, with their colours and names over the city (ui/areaboard.js, *Areas* in the toolbar).
 *
 * It only shows and calls what is there: the edit modes, their history and snapping (ecs/systems/editsession.js), and the
 * fields, pictures and saving of EditPanel, which hands over to it while it is on (`edits.layout`). There are no tabs here:
 * a click in the view picks whatever is under it, in any mode (`session.picker`), and the mode follows from that. The tool
 * that is lit in the toolbar follows from the open mode in the same way, so it is not kept anywhere.
 *
 * To take it out again: this file, areaboard.js, workspace.css, their lines and #workspace in index.html, and the line in main.js. What
 * would be left without use then: `layout` in editpanel.js, `picker` in editsession.js, `setFrame` in render/context.js.
 */
(function (Rome) {
  'use strict';

  const ui = Rome.ui;
  const KEPT = 'rome-edit-layout'; // localStorage: { simple, sizes, hidden }, `simple` if the simple builder is preferred
  const SIZES = { left: 250, right: 310, bottom: 262 };
  const STRIP = 22; // px that a hidden panel leaves at its edge, to bring it back
  const PANELS = { left: ['City', 'toLeft', 'toRight'], right: ['Properties', 'toRight', 'toLeft'], bottom: ['Browser', 'toDown', 'toUp'] }; // title, and the icons that hide it and bring it back
  const LEAST = { left: 170, right: 230, bottom: 120 };
  const ROW = 22; // px of a row of the list
  const DRAG = 6; // px a picture is pulled before it is carried into the view
  const SAY_MS = 9000; // how long a message on saving stands

  // Drawn on a grid of 20, with a line of 1.5.
  const ICONS = {
    save: 'M3 3h11l3 3v11H3zM6 3v5h7V3M6 17v-6h8v6',
    reload: 'M16 5v4h-4M16 9a6.5 6.5 0 1 0 .3 4',
    undo: 'M7 4L3 8l4 4M3 8h8a5 5 0 0 1 0 9H8',
    redo: 'M13 4l4 4-4 4M17 8H9a5 5 0 0 0 0 9h3',
    select: 'M5 2.5l10.5 8.2-4.8.7 2.7 5-2 1.1-2.7-5L5 16z',
    prop: 'M3 6.5L10 3l7 3.5v7L10 17l-7-3.5zM3 6.5L10 10l7-3.5M10 10v7',
    road: 'M7 3L3 17M13 3l4 14M10 4v2.5M10 9v2.5M10 14v2.5',
    fence: 'M4 17V6l1.5-2L7 6v11M13 17V6l1.5-2L16 6v11M1.5 9h17M1.5 13h17',
    roads: 'M2 7c5 0 7 1 9 4s4 4 7 4M12 2c-1 4-1 6-1 9M11 11c-2 2-4 4-5 7',
    build: 'M3 8l7-5 7 5M4 8h12M5.5 8v7M10 8v7M14.5 8v7M3 17h14',
    area: 'M4 5l8-2 5 6-3 8-10-2zM4 5h.01M12 3h.01M17 9h.01M14 17h.01M4 15h.01',
    paint: 'M16.5 3.5L9 11M9 11c-2-1-4 0-4 2.5 0 1.5-1 2.5-2 3 4 1 7-.5 7.5-3.5zM9 11l1.5 2',
    clear: 'M8 16l-5-5 8-8 6 6-7 7zM7 7l6 6M8 16h9',
    terrain: 'M2 16l5-9 3.5 5L13 8l5 8z',
    snap: 'M4 3v7a6 6 0 0 0 12 0V3h-4v7a2 2 0 0 1-4 0V3zM4 6h4M12 6h4',
    zones: 'M3 6V3h3M8.5 3h3M14 3h3v3M17 8.5v3M17 14v3h-3M11.5 17h-3M6 17H3v-3M3 11.5v-3M7 13V9l3-2 3 2v4z',
    frame: 'M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4M7.5 10h5M10 7.5v5',
    remove: 'M3 5.5h14M8 5.5V3h4v2.5M5 5.5l1 11.5h8l1-11.5M8.5 9v5M11.5 9v5',
    houses: 'M2 10l4-4 4 4v7H2zM10 11l4-4 4 4v6h-8',
    play: 'M5 3l12 7-12 7z',
    toLeft: 'M12 5l-5 5 5 5',
    toRight: 'M8 5l5 5-5 5',
    toDown: 'M5 8l5 5 5-5',
    toUp: 'M5 12l5-5 5 5',
  };

  /** What the list calls the kinds of records; those not named here come after, by their own name. */
  const TITLES = [
    ['landmarks', 'Monuments'], ['footprints', 'Buildings and squares'], ['streets', 'Roads and paths'], ['neighbourhoods', 'City areas'], ['props', 'Props'], ['fences', 'Fences'], ['statues', 'Statues'],
    ['characters', 'People who talk'], ['aqueducts', 'Aqueducts'], ['gates', 'Gates'], ['walls', 'City walls'], ['waters', 'Rivers and pools'], ['watercourses', 'Streams and canals'],
    ['plantings', 'Planted grounds'], ['decor', 'Inscriptions and gables'], ['filllines', 'Fill lines'], ['fills', 'Fill markers'], ['regions', 'Regions'], ['landforms', 'Hills and valleys'],
  ];

  /** The new things that the Buildings mode draws: [value of `fresh`, title, what its picture shows]. */
  const BUILDS = [
    ['plaza', 'Paved square', { surface: 'travertine_paving' }], ['open', 'Garden or open ground', { surface: 'pasture' }],
    ['insula', 'Plain building', { model: 'K42_balneum_b' }], ['landmark', 'Monument marker', { statue: 'standing', material: 'marble' }],
  ];

  const SHELVES = [['props', 'Props'], ['roads', 'Roads'], ['fences', 'Fences'], ['ground', 'Ground'], ['builds', 'Squares and buildings']];
  const SHELF_OF = { PropEdit: 'props', RoadEdit: 'roads', FenceEdit: 'fences', PaintEdit: 'ground', BuildEdit: 'builds' };
  const TOOL_OF = { RoadEdit: 'road', BuildEdit: 'build', AreaEdit: 'area', PropEdit: 'prop', FenceEdit: 'fence' };
  const FACING = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

  const KEYS = [
    ['Click', 'pick anything'], ['Drag a handle', 'move, turn or bend it'], ['Right button', 'look round'], ['Middle button', 'slide the view'], ['Wheel', 'nearer, or turn a prop that is held'],
    ['W A S D, Q E', 'fly'], ['Right click', 'cancel, or end a road or a fence that is being drawn'], ['Right click on a picked line', 'add a point, or delete the one there'], ['Delete', 'remove'], ['Arrows', 'nudge'], ['{edit.left} / {edit.right}', 'turn'], ['{edit.snap}', 'snapping'], ['Ctrl+Z / Y', 'undo / redo'], ['Ctrl+S', 'save'], ['{builder}', 'back to the walk'],
  ];

  /** The fields that the modes have a choice of their own for, by its label: not shown a second time among the details. */
  const FIELD_OF = {
    Heading: 'headingDeg', Size: 'scale', 'Height above the ground': 'lift', Clothes: 'look', 'Tied to': 'on', Type: 'kind', Width: 'width', Height: 'height', Ends: 'closed', Floors: 'storeys', Paving: 'paving', 'Kept clear round it': 'clearMargin',
    'Paved strip round it': 'fillEdge', Surface: 'surface', Clearance: 'width', 'What fills the strip': 'kit', Furniture: 'furniture', 'What is built here': 'density', Trade: 'trade', 'State of repair': 'quality', 'Trades and people': 'character',
    'Kind of buildings': 'mix', 'Lanes between the houses': 'lanes', 'Most floors': 'storeysMax',
  };

  const byName = new Intl.Collator('en', { numeric: true }).compare;

  function icon(name) {
    const box = ui.el('i', 'ws-icon');
    box.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="' + ICONS[name] + '"/></svg>';
    return box;
  }

  class Workspace {
    /** `root` is the empty #workspace, `panel` the #builder panel that gets the switch; `calls`: { openMap, openSettings }. */
    constructor(root, panel, game, edits, calls) {
      Object.assign(this, { root, game, edits, calls });
      this.session = game.edits;
      this.plan = game.plan;
      this.modes = Object.fromEntries(this.session.modes.map((m) => [m.name, m]));
      this.areas = null; // what the areas mode puts over the view
      const kept = this._kept();
      this.on = !kept.simple;
      this.sizes = Object.assign({}, SIZES, kept.sizes);
      this.hidden = new Set(kept.hidden); // of left, right and bottom
      this.pictures = new Rome.Previews(game.render.renderer); // of the browser; those of the properties are EditPanel's
      this.shelf = 'props';
      this.query = ''; // of the list
      this.open = new Set(['landmarks']); // groups of the list that are unfolded
      this.rows = [];
      this._drawn = false; // a drawing is on its way
      this._mode = null;
      this._painting = false; // the ground was being painted at the last drawing
      this._picked = null; // the record that the list was last scrolled to
      this._typed = null; // the field that is being written in: the properties wait for it
      this._said = { text: '', at: 0 };
      this._carry = null; // a picture is pressed: { type, x, y, on }
      this._pan = null; // the middle button is down: { x, y, mpp }
      this._menu = null;
      this._build();
      this._listen();
      const box = ui.section('Layout');
      box.append(ui.row('Full editor', ui.button('Open it', () => this.set(true), 'ws-try'), 'menus, a list of the city and a browser with pictures'));
      panel.querySelector('.ui-body').prepend(box);
      if (this.on) this.set(true);
    }

    _kept() {
      try { return JSON.parse(window.localStorage.getItem(KEPT)) || {}; } catch (e) { return {}; }
    }

    _keep() {
      try { window.localStorage.setItem(KEPT, JSON.stringify({ simple: !this.on, sizes: this.sizes, hidden: Array.from(this.hidden) })); } catch (e) { /* storage blocked */ }
    }

    /** Switches between this layout and the simple one. */
    set(on) {
      const s = this.session, input = this.game.input;
      this.on = on;
      this._keep();
      this.edits.layout = on ? this : null;
      s.picker = on ? (mode, ray, g) => this._pick(mode, ray, g) : null;
      if (on) {
        if (!input.freeMouse) this._crosshair = input.freeMouse = true; // a layout like this needs the cursor
        if (s.active && input.locked) document.exitPointerLock();
      } else {
        if (this._crosshair) input.freeMouse = this._crosshair = false;
        this.modes.AreaEdit.setMapping(false);
        this._show(false);
      }
      s.tell();
    }

    get active() { return this.on && !!this.session.active; }

    // ---------------------------------------------------------------- the frame of it, built once

    _build() {
      const part = (name, ...inside) => { const e = ui.el('div', 'ws-' + name); e.append(...inside); return e; };
      this.menuBar = part('menus');
      this.toolBar = part('tools');
      this.filter = ui.el('input');
      this.filter.type = 'search';
      this.filter.placeholder = 'Find in the city';
      this.list = part('list', (this.sheet = ui.el('div')));
      this.props = part('props');
      this.shelfTabs = part('tabs');
      this.finder = ui.el('input');
      this.finder.type = 'search';
      this.finder.placeholder = 'Search all props';
      this.groups = part('groups');
      this.tiles = part('tiles');
      this.view = part('view', (this.note = ui.el('p', 'ws-note')), (this.tip = ui.el('p', 'ws-tip')));
      this.areas = new Rome.AreaBoard(this.view, this.game, this.modes.AreaEdit, () => this._use('select'));
      this.hint = ui.el('span', 'ws-hint');
      this.keys = ui.el('span', 'ws-keys');
      this.where = ui.el('span', 'ws-where');
      this.saves = ui.el('span', 'ws-saves');
      const grip = (side) => { const e = ui.el('div', 'ws-grip ws-grip-' + side); e.addEventListener('pointerdown', (ev) => this._resize(ev, side)); return e; };
      const fold = (side, back) => {
        const [title, away, here] = PANELS[side], b = ui.button('', () => this._side(side), back ? 'ws-strip ws-strip-' + side : 'ws-hide');
        b.title = (back ? 'Show ' : 'Hide ') + title;
        b.setAttribute('aria-label', b.title);
        b.append(icon(back ? here : away));
        if (back) b.append(ui.el('span', null, title));
        return b;
      };
      const title = (side) => { const h = ui.el('h2', 'ws-title', PANELS[side][0]); h.append(fold(side)); return h; };
      this.root.append(
        this.menuBar, this.toolBar,
        part('left', title('left'), this.filter, this.list, grip('left')),
        this.view,
        part('bottom', part('bar', this.shelfTabs, this.finder, fold('bottom')), part('shelf', this.groups, this.tiles), grip('bottom')),
        part('right', title('right'), this.props, grip('right')),
        part('status', this.hint, this.keys, this.where, this.saves),
        ...Object.keys(PANELS).map((side) => fold(side, true)));
      this._menus();
      this._tools();
      this.tabs = ui.choice(SHELVES, (v) => { this.shelf = v; this.render(); });
      this.shelfTabs.append(this.tabs.el);
      this._sizes();
    }

    _listen() {
      const s = this.session, prop = this.modes.PropEdit, canvas = this.game.canvas;
      new ResizeObserver(() => this._fit()).observe(this.view);
      this.root.addEventListener('click', () => { const e = document.activeElement; if (e && e.tagName === 'BUTTON') e.blur(); }); // or Space would press it again
      const clearable = (input, fn, enter) => {
        input.addEventListener('input', () => fn(input.value));
        input.addEventListener('keydown', (e) => {
          if (e.code === 'Escape') { input.value = ''; input.blur(); fn(''); } else if (e.code === 'Enter' || e.code === 'NumpadEnter') { input.blur(); enter(); }
        });
      };
      clearable(this.filter, (v) => { this.query = v; this._listOf = null; this.render(); }, () => { const r = this.query && this.rows.find((x) => x.rec); if (r) this._find(r.kind, r.rec); });
      clearable(this.finder, (v) => { prop.query = v; this.render(); }, () => { const [first] = prop._listed(); if (prop.query && first) this._take(first.key); });
      this.list.addEventListener('scroll', () => this._rows());
      this.list.addEventListener('click', (e) => this._rowOf(e, (r) => { if (r.rec) this._select(r.kind, r.rec, null); else this._fold(r.key); }));
      this.list.addEventListener('dblclick', (e) => this._rowOf(e, (r) => { if (r.rec) this._find(r.kind, r.rec); }));
      // What is being written in a property is not drawn over.
      this.props.addEventListener('input', (e) => { this._typed = e.target; });
      this.props.addEventListener('focusout', () => { this._typed = null; this.render(); });
      window.addEventListener('keydown', (e) => {
        if (!this.active) return;
        if (e.code === 'Escape' && (this._menu || this._help)) { e.stopPropagation(); this._closeMenu(); }
        if (e.code !== 'KeyS' || !(e.ctrlKey || e.metaKey) || !Rome.Input.typing(e)) return;
        e.preventDefault(); // in a field Ctrl+S is the browser's own
        e.target.blur();
        this.edits.save();
      }, true);
      document.addEventListener('pointerdown', (e) => { if ((this._menu || this._help) && !e.target.closest('.ws-menus, .ws-help, .ws-loose')) this._closeMenu(); }, true);

      // A picture can be pulled into the view instead of clicked.
      this.tiles.addEventListener('pointerdown', (e) => {
        const b = e.button === 0 && this.shelf === 'props' && e.target.closest('button[data-type]');
        if (b) this._carry = { type: b.dataset.type, x: e.clientX, y: e.clientY, on: false };
      });
      document.addEventListener('pointermove', (e) => {
        const c = this._carry;
        if (c && !c.on && Math.hypot(e.clientX - c.x, e.clientY - c.y) > DRAG) { c.on = true; this._take(c.type); }
      });
      document.addEventListener('pointerup', (e) => {
        const c = this._carry;
        this._carry = null;
        if (c && c.on && s.active === prop && prop.draft) this._drop(e.target === canvas);
      });

      canvas.addEventListener('mousemove', (e) => {
        const r = this.view.getBoundingClientRect(), left = e.clientX - r.left, back = left > r.width - 200;
        this.tip.style.transform = 'translate(' + (left + (back ? -14 : 14)) + 'px, ' + (e.clientY - r.top + 16) + 'px)' + (back ? ' translateX(-100%)' : '');
      });

      // The middle button slides the view over the ground.
      canvas.addEventListener('mousedown', (e) => {
        if (e.button !== 1 || !this.active) return;
        e.preventDefault(); // the browser would scroll or paste
        const view = this._viewer(), t = view && view[2], c = s.active.cursor;
        const far = !t ? 0 : c ? Math.hypot(c[0] - t.x, this.game.terrain.heightAt(c[0], c[1]) - t.y - view[3].eyeHeight, c[1] - t.z) : 60;
        this._pan = { x: e.clientX, y: e.clientY, mpp: this.game.render.metresPerPixel(far) };
      });
      document.addEventListener('mousemove', (e) => {
        const p = this._pan, view = p && this._viewer();
        if (!view) return;
        const [, player, t, , body] = view;
        if (!(e.buttons & 4) || !this.active) { this._pan = null; return; }
        const dx = (e.clientX - p.x) * p.mpp, dy = (e.clientY - p.y) * p.mpp, sin = Math.sin(t.yaw), cos = Math.cos(t.yaw), down = Math.sin(t.pitch), level = Math.cos(t.pitch);
        s.active.flight.fly(1, player, body, t, { x: -cos * dx - sin * down * dy, y: level * dy, z: cos * down * dy - sin * dx });
        p.x = e.clientX;
        p.y = e.clientY;
      });
    }

    /** Who looks: [id, player, transform, camera, body], or null. */
    _viewer() { return this.game.world.first(['PlayerControlled', 'Transform', 'CameraTarget', 'Body']); }

    // ---------------------------------------------------------------- sizes

    _resize(e, side) {
      const el = e.currentTarget, from = this.sizes[side], at = [e.clientX, e.clientY];
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const by = side === 'left' ? ev.clientX - at[0] : side === 'right' ? at[0] - ev.clientX : at[1] - ev.clientY;
        const most = (side === 'bottom' ? window.innerHeight : window.innerWidth) * (side === 'bottom' ? 0.6 : 0.35);
        this.sizes[side] = Math.round(Math.max(LEAST[side], Math.min(most, from + by)));
        this._sizes();
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('lostpointercapture', () => { el.removeEventListener('pointermove', move); this._keep(); }, { once: true });
    }

    _sizes() {
      for (const side of Object.keys(SIZES)) {
        this.root.style.setProperty('--' + side, (this.hidden.has(side) ? STRIP : this.sizes[side]) + 'px');
        this.root.classList.toggle('no-' + side, this.hidden.has(side));
      }
      this._rows();
    }

    _side(side) {
      if (!this.hidden.delete(side)) this.hidden.add(side);
      this._sizes();
      this._keep();
      this.render(); // the properties hold what a hidden browser can't
    }

    /** The view fills what the panels leave. */
    _fit() {
      if (!this.active || this.root.hidden) return;
      const r = this.view.getBoundingClientRect();
      if (r.width > 1 && r.height > 1) this.game.render.setFrame({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
      this._rows();
    }

    _show(on) {
      if (this.root.hidden === !on) return;
      this.root.hidden = !on;
      document.body.classList.toggle('ws-on', on);
      if (on) this._fit();
      else { this._closeMenu(); this.game.render.setFrame(null); }
    }

    // ---------------------------------------------------------------- menus

    _menus() {
      const s = this.session, e = this.edits, g = this.game, B = this.modes.BuildEdit, R = this.modes.RecordEdit;
      const mode = () => s.active, rec = () => s.active && s.active.record, saved = () => !e.waiting.length;
      const panel = (side) => ({ title: PANELS[side][0], on: () => !this.hidden.has(side), do: () => this._side(side) });
      const hour = (title, h) => ({ title, do: () => g.sky.setHour(h) });
      const all = {
        File: () => [
          { title: 'Save', key: 'Ctrl+S', off: saved(), do: () => e.save() },
          { title: 'Save and reload', off: saved() && !this.plan.derivedStale, do: () => Rome.reloadWithEdits() },
          ...(e.files.server ? [{ title: 'Commit what was saved', off: !saved() || !e.files.savedNames.size, do: () => e.commit() }] : []),
          ...(e.files.supported && !e.files.dir ? [{ title: 'Connect the project folder', do: () => e.connect() }] : []),
          ...(e.files.linked ? [] : [{ title: 'Download the changes', off: saved(), do: () => e.save(true) }]),
          null,
          { title: 'Settings', key: 'O', do: () => this.calls.openSettings() },
          { title: 'Simple builder', do: () => this.set(false) },
          { title: 'Close the editor', key: '{builder}', do: () => s.close() },
        ],
        Edit: () => [
          { title: 'Undo', key: 'Ctrl+Z', off: !s.canUndo, do: () => s.undo() },
          { title: 'Redo', key: 'Ctrl+Y', off: !s.canRedo, do: () => s.redo() },
          null,
          { title: 'Rebuild houses', off: this.modes.AreaEdit.rebuilding().off, do: () => this.modes.AreaEdit.rebuild() },
          { title: 'Go to it', off: !rec(), do: () => this._find(mode().kind, rec()) },
          { title: 'Another like it', key: 'N', off: !rec() || mode().name !== 'PropEdit', do: () => mode().startDraft() },
          { title: 'Let go of it', key: 'Esc', off: !rec(), do: () => mode().select(mode().kind, null) },
          { title: 'Delete', key: 'Del', off: !rec(), do: () => mode().remove() },
          null,
          { title: 'Snapping', key: 'R', on: () => s.snap, do: () => { s.snap = !s.snap; s.tell(); } },
          { title: 'Arrows follow the thing', on: () => s.turned, do: () => { s.turned = !s.turned; s.tell(); } },
        ],
        Create: () => [
          { title: 'Prop', do: () => this._use('prop') }, { title: 'Road', do: () => this._use('road') }, { title: 'Fence', do: () => this._use('fence') }, ...BUILDS.map(([v, title]) => ({ title, do: () => this._draw(B, () => B.setFresh(v)) })),
          { title: 'City area', do: () => { this._use('area'); this.modes.AreaEdit.startDraft(); } },
          null,
          { title: 'Fill line', do: () => this._draw(this.modes.FillEdit) }, { title: 'Fill marker', do: () => this._draw(this.modes.FillOverrideEdit) },
          ...R.kinds.map((kind) => ({ title: this._title(kind, true), do: () => this._draw(R, () => R.setKind(kind)) })),
        ],
        View: () => [
          panel('left'), panel('right'), panel('bottom'),
          { title: 'Panels as they were', do: () => { this.sizes = Object.assign({}, SIZES); this.hidden.clear(); this._sizes(); this._keep(); } },
          null,
          { title: 'People and street clutter', on: () => s.life, do: () => s.setLife(!s.life) },
          { title: 'View clear zones', on: () => s.zones, do: () => s.setZones(!s.zones) },
          { title: 'View all roads', on: () => s.roads, do: () => s.setRoads(!s.roads) },
          { title: 'Evidence colours', key: 'G', on: () => g.overlay.active, do: () => { g.overlay.active = !g.overlay.active; } },
          { title: 'Map', key: 'M', do: () => this.calls.openMap() },
          null,
          hour('Morning light', 8), hour('Midday light', 12.5), hour('Evening light', 18.5), hour('Night', 23),
        ],
        Help: () => [{ title: 'Keys and mouse', do: () => this._showHelp() }, { title: 'Map editor in another tab', key: 'Shift+M', do: () => window.open('editor.html', 'rome-editor') }],
      };
      for (const name of Object.keys(all)) {
        const box = ui.el('div', 'ws-menu'), b = ui.button(name, () => (this._menu === box ? this._closeMenu() : this._openMenu(box, all[name]())));
        b.addEventListener('pointerenter', () => { if (this._menu && this._menu !== box) this._openMenu(box, all[name]()); });
        box.append(b);
        this.menuBar.append(box);
      }
    }

    _openMenu(box, items) {
      this._closeMenu();
      const list = ui.el('div', 'ws-drop');
      for (const it of items) {
        if (!it) { list.append(ui.el('hr')); continue; }
        const b = ui.button('', () => { this._closeMenu(); it.do(); this.render(); });
        b.append(ui.el('i', 'ws-tick', it.on && it.on() ? '✓' : ''), ui.el('span', null, it.title), ui.el('kbd', null, Rome.keys.fill(it.key || '')));
        b.disabled = !!it.off;
        list.append(b);
      }
      box.append(list);
      box.classList.add('on');
      this._menu = box;
    }

    _closeMenu() {
      if (this._help) this._help.remove();
      this._help = null;
      if (!this._menu) return;
      this._menu.classList.remove('on');
      this._menu.lastChild.remove();
      this._menu = null;
    }

    _box(title, ...inside) {
      this._closeMenu();
      const box = this._help = ui.el('div', 'ws-help'), row = ui.el('div', 'ui-buttons');
      row.append(...inside.filter((e) => e.tagName === 'BUTTON'), ui.button('Close', () => this._closeMenu()));
      box.append(ui.el('h2', null, title), ...inside.filter((e) => e.tagName !== 'BUTTON'), row);
      this.view.append(box);
    }

    /** What to do when a save cannot reach the project, by why that is. */
    _showLoose() {
      const f = this.edits.files, say = (text) => ui.el('p', null, text), act = (title, fn) => ui.button(title, () => { this._closeMenu(); fn(); });
      const download = this.edits.waiting.length ? [act('Download the changes', () => this.edits.save(true))] : [];
      if (f.lost) {
        this._box('The server has stopped', say('Run start.sh in the project folder again. This page then connects by itself, with your changes still in it. The second tab that start.sh opens can be closed.'),
          say('Until then Save cannot write anything. Do not close or reload this page while it has unsaved changes.'), ...download);
      } else {
        this._box('Not connected to the project', say('Run start.sh in the project folder and use the game that it opens: there Save writes straight into the project.'),
          say(f.supported ? 'On this page Save first asks for the project folder.' : 'On this page Save downloads a file. Move it into the usr folder of the project; the next start of start.sh puts it into the city.'),
          ...(f.supported ? [act('Choose the project folder', () => this.edits.connect())] : []), ...download);
      }
      this._help.classList.add('ws-why');
    }

    _showHelp() {
      this._box('Keys and mouse', ui.keys(KEYS));
    }

    // ---------------------------------------------------------------- the toolbar

    _tools() {
      const s = this.session, e = this.edits, rec = () => s.active && s.active.record;
      this.buttons = [];
      // `on` and `off` are looked at with every drawing; `label` is written beside the picture.
      const add = (name, tip, run, o) => {
        const b = ui.button('', run, 'ws-tool');
        b.title = tip;
        b.setAttribute('aria-label', tip);
        b.append(icon(name));
        if (o && o.label) b.append(ui.el('span', null, o.label));
        this.buttons.push(Object.assign({ b }, o));
        this.toolBar.append(b);
        return b;
      };
      const gap = () => this.toolBar.append(ui.el('i', 'ws-rule'));
      const tool = (name, label, tip) => add(name, tip, () => this._use(name), { label, on: () => this.tool === name });
      add('save', 'Save (Ctrl+S)', () => e.save(), { off: () => !e.waiting.length });
      add('reload', 'Save and reload: also fits paving, yards and trees to the changes', () => Rome.reloadWithEdits(), { off: () => !e.waiting.length && !this.plan.derivedStale });
      gap();
      add('undo', 'Undo (Ctrl+Z)', () => s.undo(), { off: () => !s.canUndo });
      add('redo', 'Redo (Ctrl+Y)', () => s.redo(), { off: () => !s.canRedo });
      gap();
      tool('select', 'Select', 'Select, move and turn');
      tool('prop', 'Prop', 'Place props');
      tool('road', 'Road', 'Draw a road');
      tool('fence', 'Fence', 'Draw a fence, a railing, a low wall or a hedge');
      tool('build', 'Square', 'Draw a square or building');
      gap();
      tool('area', 'Areas', 'The areas (zones) of the city in colours: what is built where. Draw, reshape, split and join them.');
      gap();
      tool('paint', 'Paint', 'Paint the ground');
      tool('clear', 'Clear', 'Clear away trees, loose things or houses');
      tool('terrain', 'Terrain', 'Raise and lower the ground');
      gap();
      add('snap', Rome.keys.fill('Snapping ({edit.snap})'), () => { s.snap = !s.snap; s.tell(); }, { on: () => s.snap });
      add('zones', 'Show or hide the ground that is kept clear: green round monuments, blue and red where you cleared it. It stays clear either way.', () => s.setZones(!s.zones), { label: 'View clear zones', on: () => s.zones });
      add('roads', 'Show every road in colour, through the houses too: red great roads, blue streets, white alleys and stairs, violet unpaved ways, orange routes through squares', () => s.setRoads(!s.roads), { label: 'View all roads', on: () => s.roads });
      add('frame', 'Go to what is picked', () => this._find(s.active.kind, rec()), { off: () => !rec() });
      add('remove', 'Delete what is picked (Del)', () => s.active.remove(), { off: () => !rec() });
      this.toolBar.append(ui.el('span', 'ws-gap'));
      this.houses = add('houses', 'Rebuild houses', () => this.modes.AreaEdit.rebuild(), { label: 'Rebuild houses' }); // always there: `tick` says how it stands
      this.houses.classList.add('ws-houses');
      this.loose = ui.button('Not connected: changes are not saved to the project', () => (this._help ? this._closeMenu() : this._showLoose()), 'ws-loose');
      this.loose.title = 'What to do about it';
      this.toolBar.append(this.loose);
      add('play', Rome.keys.fill('Close the editor and walk on ({builder})'), () => s.close(), { label: 'Play' }).classList.add('ws-play');
    }

    /** The tool that is in use, by what is open and what is being drawn. */
    get tool() {
      const m = this.session.active;
      if (m === this.modes.PaintEdit) return m.tool === 'clearings' ? 'clear' : 'paint';
      if (m === this.modes.TerrainEdit) return 'terrain';
      if (m === this.modes.AreaEdit && m.mapping) return 'area';
      return m && m.draft ? TOOL_OF[m.name] || '' : 'select';
    }

    _use(tool) {
      const s = this.session, M = this.modes, m = s.active;
      if (tool === 'select') { if (!m.picks) { this._stay = true; s.open(M.BuildEdit); } else if (m === M.AreaEdit && m.mapping) { if (m.draft) m.cancel(); m.setMapping(false); } else if (m.draft) m.letGo(); } else if (tool === 'terrain') s.open(M.TerrainEdit);
      else if (tool === 'area') {
        this._stay = true;
        s.open(M.AreaEdit);
        if (M.AreaEdit.draft) M.AreaEdit.cancel();
        this.open.add('neighbourhoods');
        this._listOf = null;
        M.AreaEdit.setMapping(true);
      }
      else if (tool === 'paint' || tool === 'clear') {
        s.open(M.PaintEdit);
        M.PaintEdit.setTool(tool === 'paint' ? 'groundpaint' : 'clearings');
        if (tool === 'paint') this.shelf = 'ground'; // also when another page was opened meanwhile
      } else this._draw(M[Object.keys(TOOL_OF).find((k) => TOOL_OF[k] === tool)]);
    }

    /** Begins a new thing in `mode`; `set` says first what it is to be. */
    _draw(mode, set) {
      this.session.open(mode);
      if (mode.draft) mode.letGo();
      if (set) set();
      mode.startDraft();
      if (SHELF_OF[mode.name]) this.shelf = SHELF_OF[mode.name];
      this.render();
    }

    // ---------------------------------------------------------------- picking, in all modes at once

    _modeOf(kind) { return this.session.modes.find((m) => m.picks && m.kinds.includes(kind)); }

    _select(kind, rec, g) {
      const s = this.session, to = this._modeOf(kind), from = s.active;
      if (!to) return;
      if (to !== from) {
        this._stay = true; // the browser keeps its page
        s.open(to);
      } else if (to.draft) to.letGo();
      to.select(kind, rec, g);
    }

    _find(kind, rec) {
      this._select(kind, rec, null);
      this.session.active.find(kind + ':' + rec.id);
    }

    /** A click in the view (EditModeSystem.update). True if it was for something else than what the open mode has in hand. */
    _pick(mode, ray, g) {
      if (!this.game.input.wasPressed('Mouse0') || !mode.picks || mode.draft || mode.drag || mode._press || mode.cutting || mode.mapping || mode.handleAt(ray)) return false; // in the areas mode only areas are picked
      const area = mode === this.modes.AreaEdit;
      if (mode.shown && !area && mode.pick(ray, g)) return false; // its marks are on the map
      const found = this._under(ray, g);
      if (!found) {
        if (mode.shown) return false;
        if (mode.record) mode.select(mode.kind, null);
        return true;
      }
      if (found[1] === mode.record || ((found[0] === mode.kind || (mode.through && found[0] !== 'props' && found[0] !== 'fences')) && mode.holds(ray, g))) return false; // pressed again: it may be dragged
      const input = this.game.input, held = input.isDown('Mouse0');
      this._select(found[0], found[1], g);
      if (held) input.down.add('Mouse0'); // another tool lets go of everything, but this press goes on in it
      const now = this.session.active;
      if (found[0] === 'props') now._press = { g: g || found[1].position, px: ray.px }; // held at once, as in the simple builder
      else if (now.grab) now.grab(ray, g);
      return true;
    }

    /** What the pointer is on, of any kind: [kind, record] or null. Bare ground is nothing, though it lies in an area. */
    _under(ray, g) {
      const { AreaEdit, PropEdit, RoadEdit, BuildEdit, FenceEdit } = this.modes, fence = FenceEdit.pick(ray, g), render = this.game.render, seen = this.session.roads && g && !PropEdit.pick(ray, g) && RoadEdit._streetAt(g, 0);
      if (fence) return fence; // also between its bars
      if (seen) return ['streets', seen.rec]; // it lies over the houses then
      const hit = render.pickAt(ray.ndc, render.viewDistance);
      if (hit) {
        const house = hit.kind === 'blocks' && AreaEdit.pick(ray, [hit.x, hit.z]);
        if (house) return house;
        const rec = this._modeOf(hit.kind) && this.plan.records(hit.kind).find((r) => r.id === hit.id);
        if (rec) return [hit.kind, rec];
      }
      if (!g) return null;
      const prop = PropEdit.pick(ray, g), road = !prop && RoadEdit._streetAt(g, 0), other = BuildEdit.pick(ray, g);
      return prop || (road ? ['streets', road.rec] : other && (other[0] === 'footprints' || !other[1].modelId) ? other : null);
    }

    // ---------------------------------------------------------------- drawing: once a frame at most

    /** Asked for by the session whenever something has changed. */
    render() {
      if (this._drawn) return;
      this._drawn = true;
      requestAnimationFrame(() => { this._drawn = false; if (this.on) this._render(); });
    }

    _render() {
      const mode = this.session.active;
      this._show(!!mode);
      if (!mode) return;
      if (mode !== this._mode) {
        if (this._mode && !this._stay && SHELF_OF[mode.name]) this.shelf = SHELF_OF[mode.name];
        this._mode = mode;
        this._stay = false;
      }
      const painting = this.tool === 'paint';
      if (painting && !this._painting) this.shelf = 'ground'; // the only place to choose what to paint with
      this._painting = painting;
      for (const t of this.buttons) {
        if (t.on) t.b.classList.toggle('on', t.on());
        if (t.off) t.b.disabled = t.off();
      }
      const files = this.edits.files;
      this.loose.hidden = !files.ready || files.linked;
      if (this._help && this._help.classList.contains('ws-why') && this.loose.hidden) this._closeMenu();
      this.areas.render();
      this._fill();
      this._shelve();
      this._properties(mode);
      this.tick();
    }

    /** What follows the pointer and the clock (main.js, every few frames). */
    tick() {
      const mode = this.session.active;
      if (!mode || this.root.hidden) return;
      const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
      set(this.hint, this._hintOf(mode));
      // Greyed out but not disabled, so that it still says why when it is pointed at or pressed.
      const build = this.modes.AreaEdit.rebuilding(), b = this.houses;
      set(b.lastChild, build.title + (build.part === null ? '' : ' ' + Math.floor(build.part * 100) + '%'));
      if (b.title !== build.tip) { b.title = build.tip; b.setAttribute('aria-label', build.title + '. ' + build.tip); }
      b.setAttribute('aria-disabled', String(build.off));
      b.classList.toggle('due', build.main);
      // Beside the pointer: what a right click does there.
      set(this.tip, mode.spotText);
      this.tip.hidden = !mode.spotText;
      const help = (this.tool === 'paint' ? [['Next ground', '{edit.before} {edit.after}']] : []).concat(mode.help()), now = JSON.stringify(help);
      if (this.keys.dataset.now !== now) {
        this.keys.dataset.now = now;
        this.keys.replaceChildren(...help.map(([what, k]) => { const e = ui.el('span', null, what); e.append(ui.el('kbd', null, Rome.keys.fill(k))); return e; }));
      }
      const view = this._viewer(), t = view && view[2], c = mode.cursor, deg = t ? (((t.yaw * 180) / Math.PI) % 360 + 360) % 360 : 0;
      set(this.where, (c ? 'x ' + c[0].toFixed(1) + '  z ' + c[1].toFixed(1) + '  height ' + this.game.terrain.heightAt(c[0], c[1]).toFixed(1) + ' m   ' : '')
        + 'facing ' + FACING[Math.round(deg / 45) % 8] + '   ' + this.game.sky.timeString() + '   ' + this.game.fps.toFixed(0) + ' fps');
      const n = this.edits.count, f = this.edits.files;
      set(this.saves, n ? n + (n === 1 ? ' unsaved change' : ' unsaved changes') : f.linked ? 'All saved' : 'No changes');
      this.saves.title = f.lost ? 'The server has stopped: run start.sh again.' : f.server ? 'Saves into the project (server).' : f.dir ? 'Saves into the connected folder.' : f.supported ? 'Save asks for the project folder.' : 'Save downloads a file for the usr folder.';
      this.saves.classList.toggle('on', n > 0);
      // Messages: of the mode for as long as it has one, of saving for a while.
      const said = this.edits.status;
      if (said !== this._said.text) this._said = { text: said, at: performance.now() };
      const text = [mode.message, performance.now() - this._said.at < SAY_MS ? said : ''].filter(Boolean).join('\n');
      set(this.note, text);
      this.note.hidden = !text;
      this.edits.previews.work();
      this.pictures.work();
    }

    /** The mode's own line, with the places of this layout. */
    _hintOf(mode) {
      if (mode.picks && !mode.draft && !mode.drag && !mode.record && !mode.shown) return 'Click anything in the view or the list to pick it. Pull a picture from the browser into the view to place it.';
      return mode.hint().replace('in the card on the left', 'under Properties').replace(/ at the left/g, ' in the browser');
    }

    // ---------------------------------------------------------------- the list of the city

    _title(kind, one) {
      const def = Rome.schema.KINDS[kind], named = TITLES.find((t) => t[0] === kind);
      return one ? def.label : named ? named[1] : def.plural;
    }

    _fold(key) {
      if (!this.open.delete(key)) this.open.add(key);
      this._listOf = null;
      this.render();
    }

    /** The rows of the list, put together again when a record, the search or a fold has changed. */
    _fill() {
      const s = this.session, last = s.done[s.done.length - 1], mode = s.active, rec = mode.record;
      const moved = rec !== this._picked;
      if (moved && rec) for (const key of this._foldsOf(mode.kind, rec)) if (!this.open.has(key)) { this.open.add(key); this._listOf = null; }
      const now = [last, s.done.length, s.undone.length, this.edits.waiting.length];
      if (!this._listOf || now.some((v, i) => v !== this._listOf[i])) {
        this._listOf = now;
        this._gather();
      }
      this._picked = rec;
      if (moved && rec) {
        const i = this.rows.findIndex((r) => r.rec === rec), box = this.list;
        if (i >= 0 && (i * ROW < box.scrollTop || (i + 1) * ROW > box.scrollTop + box.clientHeight)) box.scrollTop = i * ROW - box.clientHeight / 2;
      }
      this._rows();
    }

    /** The groups a record stands in, from the outside in. Props have one more, by what they are. */
    _foldsOf(kind, rec) {
      const k = kind === 'props' && Rome.propKinds.get(rec.type);
      return k && k.hidden ? [] : k ? [kind, kind + '/' + k.group] : [kind];
    }

    _gather() {
      const words = this.query.toLowerCase().split(/\s+/).filter(Boolean), kinds = this.session.modes.filter((m) => m.picks).flatMap((m) => m.kinds);
      const order = TITLES.map((t) => t[0]).filter((k) => kinds.includes(k)), rows = [];
      const put = (key, title, depth, kind, items) => {
        if (words.length && !items.length) return;
        rows.push({ key, title, depth, n: items.length });
        if (!words.length && !this.open.has(key)) return;
        if (kind === 'props' && depth === 0) {
          for (const [group, name] of Rome.propKinds.GROUPS) {
            const own = items.filter((it) => (Rome.propKinds.get(it.rec.type) || {}).group === group);
            if (own.length) put(key + '/' + group, name, 1, kind, own);
          }
          return;
        }
        const mode = this._modeOf(kind);
        items.sort((a, b) => byName(a.title, b.title));
        for (const it of items) rows.push({ kind, rec: it.rec, title: it.title, depth: depth + 1, edited: mode.dirtyKinds.has(kind) && mode.edited.has(kind + ':' + it.rec.id), away: !this._built(kind, it.rec) });
      };
      for (const kind of order.concat(kinds.filter((k) => !order.includes(k)))) {
        const mode = this._modeOf(kind);
        const items = this.plan.records(kind).filter((rec) => kind !== 'props' || !(Rome.propKinds.get(rec.type) || {}).hidden).map((rec) => ({ rec, title: mode.nameOf(kind, rec) }));
        put(kind, this._title(kind), 0, kind, words.length ? items.filter((it) => { const text = (it.title + ' ' + (it.rec.english || '') + ' ' + it.rec.id).toLowerCase(); return words.every((w) => text.includes(w)); }) : items);
      }
      this.rows = rows;
      this.sheet.style.height = rows.length * ROW + 'px';
    }

    /** Is a record in the part of the city that is loaded? */
    _built(kind, rec) {
      const at = this.plan.limit && this._modeOf(kind).placeOf(kind, rec);
      return !at || this.plan.built(at[0], at[1]);
    }

    /** Only the rows that are in sight are in the page. */
    _rows() {
      const box = this.list, from = Math.max(0, Math.floor(box.scrollTop / ROW) - 4), to = Math.min(this.rows.length, from + Math.ceil(box.clientHeight / ROW) + 8), out = [];
      const picked = this.session.active && this.session.active.record;
      for (let i = from; i < to; i++) {
        const r = this.rows[i], e = ui.el('div', 'ws-row' + (r.rec ? '' : ' ws-fold') + (r.rec && r.rec === picked ? ' on' : '') + (r.away ? ' away' : ''));
        e.style.top = i * ROW + 'px';
        e.style.paddingLeft = 8 + r.depth * 14 + 'px';
        e.dataset.i = i;
        e.title = r.rec ? r.title + (r.away ? '\nNot in the part of the city that is loaded' : '\nDouble click to go there') : '';
        if (!r.rec) e.append(ui.el('i', 'ws-twist' + (this.open.has(r.key) || this.query ? ' open' : '')));
        e.append(ui.el('span', null, r.title));
        if (!r.rec) e.append(ui.el('small', null, r.n));
        if (r.edited) e.append(ui.el('i', 'ws-dot'));
        out.push(e);
      }
      this.sheet.replaceChildren(...out);
    }

    _rowOf(e, fn) {
      const row = e.target.closest('.ws-row');
      if (row && this.rows[row.dataset.i]) fn(this.rows[row.dataset.i]);
    }

    // ---------------------------------------------------------------- the browser

    /** Takes a prop into the hand. */
    _take(type) {
      this.session.open(this.modes.PropEdit);
      this.modes.PropEdit._take(type);
    }

    /** A picture was let go: over the view it is set down there and picked, elsewhere it is put away. */
    _drop(here) {
      const prop = this.modes.PropEdit, s = this.session, was = s.done[s.done.length - 1];
      if (here) prop.finishDraft();
      const made = s.done[s.done.length - 1], message = prop.hint();
      prop.cancel();
      if (made !== was) prop.select('props', this.plan.get('props', made.id)); else if (here) { prop.message = message; s.tell(); }
    }

    /** What is on the open page: { options, value, picture, set, groups }; `blank` is the icon of a choice that has no picture. */
    _page() {
      const M = this.modes, s = this.session, prop = M.PropEdit, road = M.RoadEdit, paint = M.PaintEdit, build = M.BuildEdit, now = s.active;
      if (this.shelf === 'props') {
        return { options: prop._listed().map((k) => [k.key, k.title]), picture: (v) => ({ prop: v }), set: (v) => this._take(v), value: now === prop && (prop.draft || prop.record) ? prop.type : '',
          groups: Rome.propKinds.PAGES, group: prop.query ? '' : prop.group, pick: (v) => { this.finder.value = ''; prop.query = ''; prop.group = v; this.render(); } };
      }
      if (this.shelf === 'roads') {
        return { options: road.kindTitles, picture: (v) => ({ road: v }), value: now === road ? (road.record ? road.record.kind || 'vicus' : road.draft ? road.fresh.kind : '') : '',
          set: (v) => { s.open(road); if (road.record) road.select('streets', null); road.setKind(v); } };
      }
      if (this.shelf === 'fences') {
        const fence = M.FenceEdit, kinds = Rome.fenceKinds;
        return { options: kinds.names.map((k) => [k, kinds.get(k).title]), picture: (v) => ({ fence: v }), value: now === fence ? (fence.record ? fence.record.kind : fence.draft ? fence.fresh.kind : '') : '',
          set: (v) => { s.open(fence); if (fence.record) fence.select('fences', null); fence.setKind(v); } };
      }
      if (this.shelf === 'ground') {
        const types = paint.layer('groundpaint').types;
        return { options: [[0, 'Rub out']].concat(types.map((t, i) => [i + 1, t.title])), blank: 'clear', picture: (v) => (v ? { surface: types[v - 1].key || 'ground' } : null), value: now === paint && paint.tool === 'groundpaint' ? paint.type : '',
          set: (v) => { s.open(paint); paint.setTool('groundpaint'); paint._type(v); } };
      }
      return { options: BUILDS.map((b) => [b[0], b[1]]), picture: (v) => BUILDS.find((b) => b[0] === v)[2], value: now === build && build.draft ? build.fresh : '', set: (v) => this._draw(build, () => build.setFresh(v)) };
    }

    _shelve() {
      const p = this._page(), key = this.shelf + JSON.stringify(p.options);
      this.tabs.set(this.shelf);
      this.finder.hidden = this.groups.hidden = this.shelf !== 'props';
      if (p.groups) {
        if (!this.folders) { this.folders = ui.choice(p.groups, (v) => this._page().pick(v)); this.groups.append(this.folders.el); }
        this.folders.set(p.group);
      }
      if (key !== this._shelfOf) {
        this._shelfOf = key;
        this.pictures.begin();
        this.grid = ui.pictures(p.options, (v) => this._page().set(v), (v) => { const spec = p.picture(v); return spec ? this.pictures.of(spec) : p.blank && icon(p.blank); });
        if (this.shelf === 'props') Array.from(this.grid.el.children).forEach((b, i) => { b.dataset.type = p.options[i][0]; });
        this.tiles.replaceChildren(p.options.length ? this.grid.el : ui.el('p', 'ws-empty', 'No prop is called that.'));
        this._shown = undefined;
      }
      this.grid.set(p.value);
      if (p.value !== this._shown) { this._shown = p.value; this.grid.show(p.value); }
    }

    // ---------------------------------------------------------------- the properties

    _properties(mode) {
      const box = this.props, active = document.activeElement;
      if (this._typed && box.contains(this._typed) && this._typed === active) return; // drawn when it is left
      const e = this.edits, rec = mode.record, sel = 'input, select, textarea', same = rec === this._propsOf;
      const at = same && box.contains(active) ? Array.from(box.querySelectorAll(sel)).indexOf(active) : -1, top = same ? box.scrollTop : 0;
      this._propsOf = rec;
      e.begin();
      const parts = [], section = (title, items) => { if (!items.length) return; const s = ui.section(title); s.append(...items); parts.push(s); };
      const say = (text) => (text ? [ui.el('p', 'edit-warn', text)] : []);
      const head = (title, sub, spec) => {
        const h = ui.el('div', 'ws-head'), words = ui.el('div'), img = spec && e.previews.of(spec);
        words.append(ui.el('b', null, title), ui.el('small', null, sub));
        if (img) h.append(img);
        h.append(words);
        parts.push(h);
      };
      // What the browser, the list and the toolbar have already is left out. With the browser hidden, what to paint with is chosen here.
      const elsewhere = (c) => c.search !== undefined || (mode.name === 'PropEdit' && (c.label === 'Group' || c.label === 'Prop' || c.button)) || (c.label === 'Paint with' && !this.hidden.has('bottom')) || (!rec && !mode.draft && mode.picks);
      const choices = mode.controls().filter((c) => !elsewhere(c)).map((c) => (c.note ? ui.el('p', 'edit-warn', c.note) : e.control(c)));
      if (rec) {
        const look = mode.kind === 'props' ? { prop: rec.type, look: rec.look } : mode.kind === 'landmarks' && rec.modelId ? { model: rec.modelId } : mode.kind === 'streets' ? { road: rec.kind || 'vicus' } : mode.kind === 'fences' ? { fence: rec.kind } : null;
        head(mode.summary(), Rome.schema.KINDS[mode.kind].label + ' ' + rec.id + (rec.grade ? ', evidence ' + rec.grade : '') + (mode.name === 'AreaEdit' ? ', ' + (Rome.outlines.area(rec.polygon) / 1e4).toFixed(2) + ' ha' : ''), look);
        if (mode.name === 'AreaEdit' && !mode.mapping) parts.push(ui.button('Show all areas in colours', () => this._use('area')));
        section('Place and settings', choices);
        const above = new Set(mode.controls().map((c) => FIELD_OF[c.label]));
        section('Details', e.fieldList(mode, rec, true, above));
      } else if (mode.draft || !mode.picks) {
        const tool = { paint: 'Paint the ground', clear: 'Clear away', terrain: 'Shape the ground' }[this.tool];
        head(tool || (mode.name === 'PropEdit' ? Rome.propKinds.get(mode.type).title : 'New ' + mode.newNoun), tool ? 'Tool settings' : 'Being placed', mode.name === 'PropEdit' ? { prop: mode.type } : null);
        section('Settings', choices);
      } else parts.push(ui.el('p', 'ws-empty', mode.mapping ? 'Click an area in the view or in the list to see and change what is built there.' : 'Nothing is picked.'));
      parts.push(...say(mode.name === 'PropEdit' ? '' : mode.levelling()), ...say(this.plan.derivedStale && 'Paving, yards and trees round the changes catch up with Save and reload.'));
      box.replaceChildren(...parts);
      box.scrollTop = top;
      for (const b of box.querySelectorAll('button')) b.tabIndex = -1; // the Tab key goes from field to field
      e.settle();
      const field = at >= 0 && box.querySelectorAll(sel)[at];
      if (field) field.focus({ preventScroll: true });
    }
  }

  Rome.Workspace = Workspace;
})(window.Rome);
