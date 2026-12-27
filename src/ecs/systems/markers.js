/**
 * MarkerSystem: an icon floating above each monument, by its `use` (or its own `icon`), and over the door of each public latrine
 * (world/publicrooms.js), drawn on one 2D canvas over the view.
 * Off until switched on (Y). Each frame it projects the monuments in range, keeps the nearest first and drops any
 * whose icon would cover one already placed, scales the icon down with distance and fades it at the far end.
 * The icon that is aimed at, or that a free mouse is on, turns into an i and a click opens the history of its monument (ui/history.js).
 * Of the kinds of icon each can be left out (`choose`, from the legend, ui/iconlegend.js); every other system with pins asks `wants`.
 * The monument list (position, height from its model) is rebuilt every couple of seconds so edits show.
 */
(function (Rome) {
  'use strict';

  const MAX_RANGE = 1500; // m; beyond this no icon
  const FADE_FROM = 1100; // m; fade out between here and the range
  const NEAR = 18; // m; closer than this the icon is gone (you are at its foot)
  const NEAR_FADE = 45;
  const DOOR_NEAR = 6, DOOR_FADE = 9; // m; the same for the pin of a latrine, which has to show one the right door in a row of houses
  const LIFT = 7; // m above the top of the model
  const LATRINE_LIFT = 5; // m above the floor of a latrine, which is a room in a house: the pin is at its door, not over the roof
  const DEFAULT_HEIGHT = 18; // m, for a monument without a model
  const MAX_SHOWN = 80;
  const DISC = 26 / 68, ROUND = 25.5 / 68; // the middle and the radius of a pin's disc, in heights of the pin from its top
  const SLACK = 3; // px round the disc that still count
  const READ_PX = 44, GROW = 1.15; // the icon that can be read is drawn at least this wide, and this much larger

  class MarkerSystem {
    constructor(plan, terrain, render, game) {
      this.name = 'Markers';
      this.order = Rome.SystemOrder.Markers;
      this.plan = plan;
      this.terrain = terrain;
      this.render = render;
      this.game = game;
      this.enabled = false;
      this.off = new Set(); // the kinds that are left out: keys of render/icons.js
      this.onToggle = null; // the legend (ui/iconlegend.js)
      this.onChoose = null; // the settings, which keep the choice (ui/settings.js)
      this.canvas = document.getElementById('markers');
      this.ctx = this.canvas.getContext('2d');
      this.items = [];
      this._since = 1e9;
      this._v = new THREE.Vector3();
      this._placed = [];
      this._wasOn = false;
      this.onRead = null; // opens the history of a record (main.js)
      this._aimed = null; // the placed icon that is pointed at, if there is something to read
    }

    toggle() {
      this.enabled = !this.enabled;
      if (!this.enabled) this.clear();
      else Rome.placeHistory.load().catch(() => {}); // which of them have something to read
      if (this.onToggle) this.onToggle();
      return this.enabled;
    }

    /** The icons are on the screen: switched on, and no edit mode has it. */
    get showing() { return this.enabled && !this._editing(); }

    /** Whether icons of this kind are to be shown, when the icons are. */
    wants(kind) { return !this.off.has(kind); }

    /** Shows or leaves out some kinds of icon. */
    choose(kinds, on) {
      for (const k of kinds) if (on) this.off.delete(k); else this.off.add(k);
      if (this.onChoose) this.onChoose();
      if (this.onToggle) this.onToggle();
    }

    /** The kinds of icon there are over the monuments of the map now, those left out too. */
    kinds() {
      if (!this.items.length) this._rebuild();
      return [...new Set(this.items.map((it) => it.use))];
    }

    /** Wipe every drawn icon at once. */
    clear() {
      const cv = this.canvas;
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, cv.width, cv.height);
      this._wasOn = false;
      this._aimed = null;
    }

    /** What a click on the icon that is pointed at does (ecs/systems/actions.js). An icon under the cursor of a free mouse goes before all else. */
    actions() {
      const p = this._aimed;
      if (!p || !this.showing) return [];
      const free = !this.game.input.locked;
      return [{
        id: 'history ' + p.it.rec.id, rank: free ? -1 : 1, verb: 'Read its history', line: 'History of ' + (p.it.rec.name || Rome.icons.title(p.it.use)), small: true,
        open: () => this.onRead(p.it.rec), at: [p.it.x, p.it.y, p.it.z], tall: p.tall, aimed: true,
      }];
    }

    /** The placed icon that is pointed at, if its monument has a history. The placed ones do not overlap, so it is one at most. */
    _pointed(placed) {
      const { input } = this.game;
      if (!this.onRead || !Rome.ui.gamesOpen(this.game) || !(input.locked || input.pointer.over)) return null;
      const f = this.render.frame, [x, y] = input.locked ? [f.x + f.w / 2, f.y + f.h / 2] : input.pointerPx();
      const p = placed.find((q) => { const h = q.y1 - q.y0; return Math.hypot(x - (q.x0 + q.x1) / 2, y - q.y0 - h * DISC) < h * ROUND + SLACK; });
      return p && Rome.placeHistory.about(p.it.rec.id) ? p : null;
    }

    /** Top of a model's near level above its origin, in metres (cached per model). */
    _modelHeight(id) {
      if (!id) return null;
      if (!MarkerSystem._heights) MarkerSystem._heights = new Map();
      const cache = MarkerSystem._heights;
      if (cache.has(id)) return cache.get(id);
      const m = Rome.models.get(id);
      let top = null;
      if (m && m.L0) {
        top = 0;
        for (const part of m.L0) {
          const p = part.positions;
          for (let i = 1; i < p.length; i += 3) if (p[i] > top) top = p[i];
        }
      }
      cache.set(id, top);
      return top;
    }

    _rebuild() {
      const items = [];
      for (const rec of this.plan.records('landmarks')) {
        if (!Rome.schema.isPoint(rec.position) || !rec.use || rec.unlisted || !this.plan.builtRecord(rec)) continue;
        const [x, z] = rec.position;
        const top = this._modelHeight(rec.modelId);
        items.push({
          rec, x, z, use: rec.icon || rec.use,
          y: this.terrain.heightAt(x, z) + (top === null ? DEFAULT_HEIGHT : Math.min(top, 80)) + LIFT,
        });
      }
      for (const l of Rome.publicRooms ? Rome.publicRooms.latrines(this.plan, this.terrain) : []) items.push({ rec: l.rec, x: l.x, z: l.z, use: 'latrine', y: l.y + LATRINE_LIFT, near: DOOR_NEAR, fade: DOOR_FADE });
      this.items = items;
    }

    _editing() {
      const g = this.game;
      return !!g.edits.active;
    }

    update(dt) {
      const cv = this.canvas, ctx = this.ctx;
      const on = this.showing;
      if (!on) {
        if (this._wasOn) ctx.clearRect(0, 0, cv.width, cv.height);
        this._wasOn = false;
        this._aimed = null;
        return;
      }
      this._wasOn = true;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth, h = window.innerHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      this._since += dt;
      if (this._since > 2 || !this.items.length) { this._since = 0; this._rebuild(); }

      const cam = this.render.camera;
      cam.updateMatrixWorld();
      const cp = cam.position;
      const v = this._v;
      const found = [];
      for (const it of this.items) {
        if (!this.wants(it.use)) continue;
        const dx = it.x - cp.x, dy = it.y - cp.y, dz = it.z - cp.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > MAX_RANGE || d < (it.near || NEAR)) continue;
        v.set(it.x, it.y, it.z).project(cam);
        if (v.z > 1 || v.x < -1.05 || v.x > 1.05 || v.y < -1.05 || v.y > 1.05) continue;
        found.push({ d, sx: (v.x * 0.5 + 0.5) * w, sy: (0.5 - v.y * 0.5) * h, it });
      }
      found.sort((a, b) => a.d - b.d);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const placed = this._placed;
      placed.length = 0;
      for (const f of found) {
        if (placed.length >= MAX_SHOWN) break;
        const wpx = Rome.icons.width(f.d);
        const hpx = (wpx * Rome.icons.H) / Rome.icons.W;
        const x0 = f.sx - wpx / 2, y0 = f.sy - hpx;
        // Skip an icon that would sit on one already shown (nearer ones win); keep a small gap.
        let clash = false;
        for (const p of placed) {
          if (x0 < p.x1 + 3 && x0 + wpx > p.x0 - 3 && y0 < p.y1 + 3 && y0 + hpx > p.y0 - 3) { clash = true; break; }
        }
        if (clash) continue;
        const here = { x0, y0, x1: x0 + wpx, y1: y0 + hpx, it: f.it, d: f.d };
        placed.push(here);
        let a = 1;
        if (f.d > FADE_FROM) a = (MAX_RANGE - f.d) / (MAX_RANGE - FADE_FROM);
        else {
          const near = f.it.near || NEAR, fade = f.it.fade || NEAR_FADE;
          if (f.d < fade) a = (f.d - near) / (fade - near);
        }
        here.a = Math.max(0, Math.min(1, a)) * 0.95;
      }
      const aimed = (this._aimed = this._pointed(placed));
      const now = this.game.actions && this.game.actions.now; // what a click does was chosen in the last frame: the i shows only on the icon it would open
      const read = aimed && now && now.id === 'history ' + aimed.it.rec.id ? aimed : null;
      for (const p of placed) {
        if (p === read) continue;
        ctx.globalAlpha = p.a;
        ctx.drawImage(Rome.icons.sprite(p.it.use), p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0);
      }
      ctx.globalAlpha = 1;
      if (aimed) { // drawn last, over its neighbours, and standing on the same point
        const wide = Math.max(READ_PX, (aimed.x1 - aimed.x0) * GROW), high = (wide * Rome.icons.H) / Rome.icons.W;
        aimed.tall = high * this.render.metresPerPixel(aimed.d);
        if (read) ctx.drawImage(Rome.icons.sprite(aimed.it.use, true), (aimed.x0 + aimed.x1 - wide) / 2, aimed.y1 - high, wide, high);
      }
      const cursor = read && !this.game.input.locked ? 'pointer' : '';
      if (this._cursor !== cursor) { this._cursor = cursor; this.game.canvas.style.cursor = cursor; }
    }
  }

  Object.assign(Rome.systems, { MarkerSystem });
})(window.Rome);
