/**
 * MarkerSystem: an icon floating above each monument, by its `use` (or its own `icon`), drawn on one 2D canvas over the view.
 * Off until switched on (Y). Each frame it projects the monuments in range, keeps the nearest first and drops any
 * whose icon would cover one already placed, scales the icon down with distance and fades it at the far end.
 * Of the kinds of icon each can be left out (`choose`, from the legend, ui/iconlegend.js); every other system with pins asks `wants`.
 * The monument list (position, height from its model) is rebuilt every couple of seconds so edits show.
 */
(function (Rome) {
  'use strict';

  const MAX_RANGE = 1500; // m; beyond this no icon
  const FADE_FROM = 1100; // m; fade out between here and the range
  const NEAR = 18; // m; closer than this the icon is gone (you are at its foot)
  const NEAR_FADE = 45;
  const LIFT = 7; // m above the top of the model
  const DEFAULT_HEIGHT = 18; // m, for a monument without a model
  const MAX_SHOWN = 80;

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
    }

    toggle() {
      this.enabled = !this.enabled;
      if (!this.enabled) this.clear();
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
          x, z, use: rec.icon || rec.use,
          y: this.terrain.heightAt(x, z) + (top === null ? DEFAULT_HEIGHT : Math.min(top, 80)) + LIFT,
        });
      }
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
        if (d > MAX_RANGE || d < NEAR) continue;
        v.set(it.x, it.y, it.z).project(cam);
        if (v.z > 1 || v.x < -1.05 || v.x > 1.05 || v.y < -1.05 || v.y > 1.05) continue;
        found.push({ d, sx: (v.x * 0.5 + 0.5) * w, sy: (0.5 - v.y * 0.5) * h, use: it.use });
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
        placed.push({ x0, y0, x1: x0 + wpx, y1: y0 + hpx });
        let a = 1;
        if (f.d > FADE_FROM) a = (MAX_RANGE - f.d) / (MAX_RANGE - FADE_FROM);
        else if (f.d < NEAR_FADE) a = (f.d - NEAR) / (NEAR_FADE - NEAR);
        ctx.globalAlpha = Math.max(0, Math.min(1, a)) * 0.95;
        ctx.drawImage(Rome.icons.sprite(f.use), x0, y0, wpx, hpx);
      }
      ctx.globalAlpha = 1;
    }
  }

  Object.assign(Rome.systems, { MarkerSystem });
})(window.Rome);
