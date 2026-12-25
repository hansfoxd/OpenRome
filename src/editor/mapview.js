/**
 * MapView: the editor's top-down map. North is up. It draws the plan and
 * turns mouse input into edits on the PlanDoc.
 *
 * Tools: select, and one per drawable kind: footprints and waters (polygon),
 * streets, watercourses, aqueducts and walls (line), landmarks, gates and
 * landforms (point).
 * The terrain heightfield is shown underneath as shaded relief.
 *
 * How each kind looks is defined in mapstyle.js, which the legend shares.
 */
(function (Rome) {
  'use strict';

  const { KINDS } = Rome.schema;
  const G = Rome.geom;
  const S = Rome.mapStyle;
  const C = S.COLORS;
  const HANDLE = S.HANDLE;
  const PICK = 7;
  const round = (v) => Math.round(v * 1000) / 1000;
  /** Kinds drawn on the map, by shape. Later in a list is drawn on top. */
  const POLYGONS = ['waters', 'footprints', 'regions', 'neighbourhoods'];
  const LINES = ['watercourses', 'streets', 'aqueducts', 'walls', 'filllines', 'fences'];
  const POINTS = ['props', 'tombs', 'landforms', 'landmarks', 'gates', 'fills', 'statues', 'characters'];

  class MapView {
    constructor(canvas, doc) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.doc = doc;
      this.view = { x: 0, z: 0, scale: 0.2 };
      this.tool = 'select';
      this.selection = null; // { kind, id }
      this.draft = []; // points of the shape being drawn
      this.cursor = null; // world position under the mouse, after snapping
      this.snap = true;
      this.relief = true;
      this.terrain = new Rome.Terrain({ terrain: doc.data.terrain });
      this._reliefImage = null;
      this.underlay = { image: null, x: 0, z: 0, mpp: 1, rotationDeg: 0, opacity: 0.6 };
      this.onSelect = null;
      this.onCursor = null;
      this._drag = null;
      this._dirty = true;

      const b = doc.config.bounds;
      this.fit(b.minX, b.minZ, b.maxX, b.maxZ);
      this._bind();
      doc.onChange(() => {
        if (this.selection && !doc.get(this.selection.kind, this.selection.id)) this.select(null);
        this.redraw();
      });
      new ResizeObserver(() => this.redraw()).observe(canvas);
      const loop = () => {
        if (this._dirty) this._draw();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    // ---- view ------------------------------------------------------------

    redraw() {
      this._dirty = true;
    }

    toScreen(p) {
      const v = this.view;
      return [(p[0] - v.x) * v.scale + this.w / 2, (p[1] - v.z) * v.scale + this.h / 2];
    }

    toWorld(sx, sy) {
      const v = this.view;
      return [(sx - this.w / 2) / v.scale + v.x, (sy - this.h / 2) / v.scale + v.z];
    }

    fit(minX, minZ, maxX, maxZ) {
      const w = this.canvas.clientWidth || 800;
      const h = this.canvas.clientHeight || 600;
      const span = Math.max(maxX - minX, 20);
      const depth = Math.max(maxZ - minZ, 20);
      this.view = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, scale: Math.min(w / span, h / depth) * 0.9 };
      this.redraw();
    }

    /** Geometry of a record as world points, whatever frame it is stored in. */
    worldPoints(kind, rec) {
      const g = KINDS[kind].geometry;
      if (!g) return null;
      const v = rec[g.key];
      if (g.shape === 'point') return Rome.schema.isPoint(v) ? [v] : null;
      if (!Array.isArray(v) || !v.length || !v.every(Rome.schema.isPoint)) return null;
      if (g.frame === 'wall') {
        if (!rec.fit) return null;
        return v.map((p) => Rome.frames.wallToWorld(rec.fit, this.doc.config.wallScale, p[0], p[1]));
      }
      return v;
    }

    zoomTo(kind, id) {
      const rec = this.doc.get(kind, id);
      const pts = rec && this.worldPoints(kind, rec);
      if (!pts) return;
      let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
      for (const p of pts) {
        minX = Math.min(minX, p[0]);
        maxX = Math.max(maxX, p[0]);
        minZ = Math.min(minZ, p[1]);
        maxZ = Math.max(maxZ, p[1]);
      }
      const pad = Math.max(30, (maxX - minX + maxZ - minZ) / 2);
      this.fit(minX - pad, minZ - pad, maxX + pad, maxZ + pad);
    }

    // ---- selection and tools ---------------------------------------------

    select(sel, vertex) {
      this.selection = sel;
      this.vertex = vertex === undefined ? -1 : vertex;
      if (this.onSelect) this.onSelect(sel);
      this.redraw();
    }

    setTool(tool) {
      this.tool = tool;
      this.draft = [];
      this.canvas.style.cursor = tool === 'select' ? 'default' : 'crosshair';
      this.redraw();
    }

    _finishDraft() {
      const kind = this.tool;
      const g = KINDS[kind] && KINDS[kind].geometry;
      if (!g) return;
      const min = g.shape === 'polygon' ? 3 : 2;
      if (this.draft.length >= min) {
        const rec = this.doc.create(kind, Object.assign({}, KINDS[kind].defaults, { [g.key]: this.draft.slice() }));
        this.draft = [];
        this.select({ kind, id: rec.id });
      }
      this.redraw();
    }

    _snapped(world, skip) {
      if (!this.snap) return world;
      const limit = 8 / this.view.scale;
      let best = null;
      let bestD = limit;
      const consider = (p) => {
        const d = Math.hypot(p[0] - world[0], p[1] - world[1]);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      };
      for (const kind of POLYGONS.concat(LINES, POINTS)) {
        for (const rec of this.doc.list(kind)) {
          const pts = this.worldPoints(kind, rec);
          if (!pts || !this._near(pts, world, limit)) continue;
          pts.forEach((p, i) => {
            if (!(skip && skip.id === rec.id && skip.kind === kind && skip.index === i)) consider(p);
          });
        }
      }
      return best ? [best[0], best[1]] : world;
    }

    _near(pts, world, limit) {
      for (const p of pts) {
        if (Math.abs(p[0] - world[0]) < limit && Math.abs(p[1] - world[1]) < limit) return true;
      }
      return false;
    }

    /** The topmost record under a screen position, as { kind, id } or null. */
    _pick(sx, sy) {
      const w = this.toWorld(sx, sy);
      const tol = PICK / this.view.scale;
      for (const kind of POINTS.slice().reverse()) {
        for (const rec of this.doc.list(kind)) {
          const p = rec.position;
          if (Rome.schema.isPoint(p) && Math.hypot(p[0] - w[0], p[1] - w[1]) < tol * 1.3) return { kind, id: rec.id };
        }
      }
      for (const kind of LINES.slice().reverse()) {
        for (const rec of this.doc.list(kind)) {
          const pts = this.worldPoints(kind, rec);
          if (!pts) continue;
          const reach = Math.max(tol, (rec.width || 0) / 2);
          for (let i = 0; i < pts.length - 1; i++) {
            if (G.distToSegment(w[0], w[1], pts[i], pts[i + 1]).d < reach) return { kind, id: rec.id };
          }
        }
      }
      let best = null;
      let bestArea = Infinity;
      for (const kind of POLYGONS.concat(['fragments'])) {
        for (const rec of this.doc.list(kind)) {
          const pts = this.worldPoints(kind, rec);
          if (!pts || pts.length < 3 || !G.pointInRing(w[0], w[1], pts)) continue;
          const area = Math.abs(G.signedArea(pts));
          if (area < bestArea) {
            bestArea = area;
            best = { kind, id: rec.id };
          }
        }
      }
      return best;
    }

    /** Editable points of the selection (world-frame kinds only). */
    _selectedPoints() {
      const s = this.selection;
      if (!s) return null;
      const g = KINDS[s.kind].geometry;
      const rec = this.doc.get(s.kind, s.id);
      if (!g || g.frame !== 'world' || !rec) return null;
      const pts = this.worldPoints(s.kind, rec);
      return pts ? { g, rec, pts } : null;
    }

    _commitPoints(sel, g, pts) {
      const value = g.shape === 'point' ? pts[0].map(round) : pts.map((p) => p.map(round));
      this.doc.update(sel.kind, sel.id, { [g.key]: value });
    }

    // ---- input -----------------------------------------------------------

    _bind() {
      const c = this.canvas;
      const pos = (e) => {
        const r = c.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
      };

      c.addEventListener('contextmenu', (e) => e.preventDefault());

      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        const [sx, sy] = pos(e);
        const before = this.toWorld(sx, sy);
        this.view.scale = Math.min(200, Math.max(0.02, this.view.scale * Math.exp(-e.deltaY * 0.0015)));
        const after = this.toWorld(sx, sy);
        this.view.x += before[0] - after[0];
        this.view.z += before[1] - after[1];
        this.redraw();
      }, { passive: false });

      c.addEventListener('pointerdown', (e) => {
        const [sx, sy] = pos(e);
        c.setPointerCapture(e.pointerId);
        const pan = () => {
          this._drag = { type: 'pan', sx, sy, x: this.view.x, z: this.view.z };
        };
        if (e.button !== 0 || e.altKey) return pan();

        if (this.tool === 'select') {
          const sp = this._selectedPoints();
          if (sp) {
            const i = sp.pts.findIndex((p) => {
              const s = this.toScreen(p);
              return Math.abs(s[0] - sx) <= HANDLE + 2 && Math.abs(s[1] - sy) <= HANDLE + 2;
            });
            if (i >= 0) {
              this.vertex = i;
              this._drag = { type: 'vertex', index: i, pts: sp.pts.map((p) => p.slice()), g: sp.g, moved: false };
              this.redraw();
              return;
            }
          }
          const hit = this._pick(sx, sy);
          if (hit) this.select(hit);
          else {
            this.select(null);
            pan();
          }
          return;
        }

        const p = this._snapped(this.toWorld(sx, sy)).map(round);
        const g = KINDS[this.tool].geometry;
        if (g.shape === 'point') {
          const rec = this.doc.create(this.tool, Object.assign({}, KINDS[this.tool].defaults, { [g.key]: p }));
          this.select({ kind: this.tool, id: rec.id });
          return;
        }
        if (g.shape === 'polygon' && this.draft.length >= 3) {
          const first = this.toScreen(this.draft[0]);
          if (Math.hypot(first[0] - sx, first[1] - sy) < 9) return this._finishDraft();
        }
        const last = this.draft[this.draft.length - 1];
        if (!last || last[0] !== p[0] || last[1] !== p[1]) this.draft.push(p);
        this.redraw();
      });

      c.addEventListener('pointermove', (e) => {
        const [sx, sy] = pos(e);
        const d = this._drag;
        if (d && d.type === 'pan') {
          this.view.x = d.x - (sx - d.sx) / this.view.scale;
          this.view.z = d.z - (sy - d.sy) / this.view.scale;
        } else if (d && d.type === 'vertex') {
          const s = this.selection;
          d.pts[d.index] = this._snapped(this.toWorld(sx, sy), { kind: s.kind, id: s.id, index: d.index });
          d.moved = true;
        }
        this.cursor = this.tool === 'select' ? this.toWorld(sx, sy) : this._snapped(this.toWorld(sx, sy));
        if (this.onCursor) this.onCursor(this.cursor);
        this.redraw();
      });

      c.addEventListener('pointerup', () => {
        const d = this._drag;
        this._drag = null;
        if (d && d.type === 'vertex' && d.moved) this._commitPoints(this.selection, d.g, d.pts);
        this.redraw();
      });

      c.addEventListener('dblclick', (e) => {
        const [sx, sy] = pos(e);
        if (this.tool !== 'select') return this._finishDraft();
        // Double-click an edge of the selected shape to add a vertex there.
        const sp = this._selectedPoints();
        if (!sp || sp.g.shape === 'point') return;
        const w = this.toWorld(sx, sy);
        const n = sp.pts.length;
        const edges = sp.g.shape === 'polygon' ? n : n - 1;
        for (let i = 0; i < edges; i++) {
          if (G.distToSegment(w[0], w[1], sp.pts[i], sp.pts[(i + 1) % n]).d < PICK / this.view.scale) {
            const pts = sp.pts.map((p) => p.slice());
            pts.splice(i + 1, 0, w);
            this._commitPoints(this.selection, sp.g, pts);
            this.vertex = i + 1;
            return;
          }
        }
      });
    }

    /** Keyboard commands. Returns true if the key was used. */
    key(e) {
      if (e.key === 'Escape') {
        if (this.draft.length) this.draft = [];
        else if (this.tool !== 'select') return false;
        else this.select(null);
      } else if (e.key === 'Enter' && this.draft.length) {
        this._finishDraft();
      } else if (e.key === 'Backspace' && this.draft.length) {
        this.draft.pop();
      } else if ((e.key === 'Delete' || (e.key === 'Backspace' && this.vertex >= 0)) && this.selection) {
        const sp = this._selectedPoints();
        const min = sp && (sp.g.shape === 'polygon' ? 3 : sp.g.shape === 'line' ? 2 : 1);
        if (sp && this.vertex >= 0 && sp.pts.length > min) {
          const pts = sp.pts.map((p) => p.slice());
          pts.splice(this.vertex, 1);
          this.vertex = -1;
          this._commitPoints(this.selection, sp.g, pts);
        } else {
          this.doc.remove(this.selection.kind, this.selection.id);
        }
      } else {
        return false;
      }
      this.redraw();
      return true;
    }

    // ---- drawing ---------------------------------------------------------

    _draw() {
      this._dirty = false;
      const c = this.canvas;
      const dpr = window.devicePixelRatio || 1;
      this.w = c.clientWidth;
      this.h = c.clientHeight;
      if (c.width !== Math.round(this.w * dpr) || c.height !== Math.round(this.h * dpr)) {
        c.width = Math.round(this.w * dpr);
        c.height = Math.round(this.h * dpr);
      }
      const ctx = this.ctx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = C.paper;
      ctx.fillRect(0, 0, this.w, this.h);

      const cfg = this.doc.config;
      const b = cfg.bounds;
      const tl = this.toScreen([b.minX, b.minZ]);
      const br = this.toScreen([b.maxX, b.maxZ]);
      ctx.fillStyle = C.ground;
      ctx.fillRect(tl[0], tl[1], br[0] - tl[0], br[1] - tl[1]);

      this._drawRelief(ctx);
      this._drawUnderlay(ctx);
      this._drawGrid(ctx, b, cfg.chunkSize);
      ctx.strokeStyle = S.BOUNDS.stroke;
      ctx.lineWidth = S.BOUNDS.width;
      ctx.strokeRect(tl[0], tl[1], br[0] - tl[0], br[1] - tl[1]);

      const view = [this.toWorld(0, 0), this.toWorld(this.w, this.h)];
      const visible = (pts) => {
        let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
        for (const p of pts) {
          if (p[0] < minX) minX = p[0];
          if (p[0] > maxX) maxX = p[0];
          if (p[1] < minZ) minZ = p[1];
          if (p[1] > maxZ) maxZ = p[1];
        }
        return maxX >= view[0][0] - 20 && minX <= view[1][0] + 20 && maxZ >= view[0][1] - 20 && minZ <= view[1][1] + 20;
      };
      const path = (pts, close) => {
        ctx.beginPath();
        pts.forEach((p, i) => {
          const s = this.toScreen(p);
          if (i) ctx.lineTo(s[0], s[1]);
          else ctx.moveTo(s[0], s[1]);
        });
        if (close) ctx.closePath();
      };
      const isSel = (kind, rec) => this.selection && this.selection.kind === kind && this.selection.id === rec.id;
      const scale = this.view.scale;
      ctx.lineJoin = 'round';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';

      const text = (str, s, dx, dy, color) => {
        ctx.fillStyle = color || C.text;
        ctx.fillText(str, s[0] + dx, s[1] + dy);
      };
      const middle = (pts) => this.toScreen(pts[Math.floor(pts.length / 2)]);

      // Polygons and lines of one kind, styled by mapstyle.js. `label(rec,
      // pts)` adds the kind's name text.
      const shapes = (kind, label) => {
        const closed = S.shapeOf(kind) === 'polygon';
        for (const rec of this.doc.list(kind)) {
          const pts = this.worldPoints(kind, rec);
          if (!pts || !visible(pts)) continue;
          path(pts, closed);
          S.paint(ctx, S.layers(kind, rec, isSel(kind, rec), scale));
          if (label) label(rec, pts);
        }
      };
      // Point symbols of one kind. `label(rec)` returns the text above it.
      const markers = (kind, label, dy) => {
        for (const rec of this.doc.list(kind)) {
          if (!Rome.schema.isPoint(rec.position)) continue;
          const s = this.toScreen(rec.position);
          if (s[0] < -50 || s[1] < -50 || s[0] > this.w + 50 || s[1] > this.h + 50) continue;
          S.drawMarker(ctx, s[0], s[1], S.marker(kind, rec, isSel(kind, rec)));
          const str = label(rec);
          if (str) text(str, s, 0, dy);
        }
      };

      shapes('regions', (rec, pts) => {
        if (rec.title && scale > 0.08 && pts.length) text(rec.title, this.toScreen(G.centroid(pts)), 0, -2, C.density[rec.density] || C.text);
      });
      shapes('neighbourhoods', (rec, pts) => {
        if (rec.title && scale > 0.15 && pts.length) text(rec.title, this.toScreen(G.centroid(pts)), 0, 10, C.neighbourhood);
      });
      shapes('fragments');
      shapes('waters', (rec, pts) => {
        if (rec.name && scale > 0.25 && pts.length) text(rec.name, this.toScreen(G.centroid(pts)), 0, 4, C.waterText);
      });
      shapes('watercourses', (rec, pts) => {
        if (rec.name && scale > 0.25) text(rec.name, middle(pts), 0, -6, C.waterText);
      });
      shapes('aqueducts', (rec, pts) => {
        if (rec.name && scale > 0.25) text(rec.name, middle(pts), 0, -6, C.aqueductText);
      });
      shapes('walls', (rec, pts) => {
        if (rec.stretch && scale > 0.6) text(rec.stretch, middle(pts), 6, -6, C.wall);
      });
      shapes('streets');
      shapes('filllines');
      shapes('footprints', (rec, pts) => {
        if (rec.label && scale > 1.5) text(rec.label, this.toScreen(G.centroid(pts)), 0, 4);
      });

      markers('landforms', (rec) => rec.name && scale > 0.15
        && rec.name + (Number.isFinite(rec.elevation) ? '  ' + Math.round(rec.elevation) + ' m' : ''), -10);
      S.drawPlanned(ctx, this.plan.records('landmarks') || [], (p) => this.toScreen(p));
      markers('landmarks', (rec) => rec.name && scale > 0.25 && rec.name, -9);
      markers('gates', (rec) => rec.name && scale > 0.2 && rec.name, -9);
      markers('fills', (rec) => scale > 0.6 && rec.kit && rec.kit !== 'auto' && rec.kit, -9);

      // Vertex handles of the selection.
      const sp = this._selectedPoints();
      if (sp && this.tool === 'select') {
        const drag = this._drag && this._drag.type === 'vertex' ? this._drag : null;
        const pts = drag ? drag.pts : sp.pts;
        if (drag && sp.g.shape !== 'point') {
          path(pts, sp.g.shape === 'polygon');
          ctx.strokeStyle = '#111';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        pts.forEach((p, i) => {
          const s = this.toScreen(p);
          S.drawHandle(ctx, s[0], s[1], i === this.vertex);
        });
      }

      // Shape being drawn.
      if (this.draft.length) {
        const pts = this.cursor ? this.draft.concat([this.cursor]) : this.draft;
        path(pts, false);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        for (const p of this.draft) {
          const s = this.toScreen(p);
          ctx.fillStyle = '#111';
          ctx.fillRect(s[0] - 3, s[1] - 3, 6, 6);
        }
      }

      this._drawOrigin(ctx);
      this._drawScaleBar(ctx);
    }

    _drawGrid(ctx, b, size) {
      if (size * this.view.scale < 10) return;
      ctx.beginPath();
      const a = this.toWorld(0, 0);
      const z = this.toWorld(this.w, this.h);
      const c0 = Math.max(0, Math.floor((a[0] - b.minX) / size));
      const c1 = Math.min(Math.ceil((b.maxX - b.minX) / size), Math.ceil((z[0] - b.minX) / size));
      const r0 = Math.max(0, Math.floor((a[1] - b.minZ) / size));
      const r1 = Math.min(Math.ceil((b.maxZ - b.minZ) / size), Math.ceil((z[1] - b.minZ) / size));
      for (let c = c0; c <= c1; c++) {
        const x = Math.min(b.minX + c * size, b.maxX);
        const p = this.toScreen([x, b.minZ]);
        const q = this.toScreen([x, b.maxZ]);
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
      }
      for (let r = r0; r <= r1; r++) {
        const zz = Math.min(b.minZ + r * size, b.maxZ);
        const p = this.toScreen([b.minX, zz]);
        const q = this.toScreen([b.maxX, zz]);
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
      }
      ctx.strokeStyle = S.GRID.stroke;
      ctx.lineWidth = S.GRID.width;
      ctx.stroke();
    }

    /**
     * The heightfield as a tinted, hill-shaded image, one pixel per cell. It
     * is built once, since the editor does not change the terrain.
     */
    _reliefCanvas() {
      if (!this._reliefImage) this._reliefImage = S.reliefImage(this.terrain.field);
      return this._reliefImage;
    }

    _drawRelief(ctx) {
      const image = this.relief && this._reliefCanvas();
      if (!image) return;
      const f = this.terrain.field;
      // A height sits at the centre of its pixel.
      const a = this.toScreen([f.originX - f.cellSize / 2, f.originZ - f.cellSize / 2]);
      const k = f.cellSize * this.view.scale;
      const b = this.doc.config.bounds;
      const tl = this.toScreen([b.minX, b.minZ]);
      const br = this.toScreen([b.maxX, b.maxZ]);
      ctx.save();
      ctx.beginPath();
      ctx.rect(tl[0], tl[1], br[0] - tl[0], br[1] - tl[1]);
      ctx.clip();
      ctx.imageSmoothingEnabled = k < 6;
      ctx.drawImage(image, a[0], a[1], f.cols * k, f.rows * k);
      ctx.restore();
    }

    _drawUnderlay(ctx) {
      const u = this.underlay;
      if (!u.image) return;
      const s = this.toScreen([u.x, u.z]);
      ctx.save();
      ctx.globalAlpha = u.opacity;
      ctx.translate(s[0], s[1]);
      ctx.rotate((u.rotationDeg * Math.PI) / 180);
      const k = u.mpp * this.view.scale;
      ctx.scale(k, k);
      ctx.drawImage(u.image, -u.image.width / 2, -u.image.height / 2);
      ctx.restore();
    }

    _drawOrigin(ctx) {
      const o = this.toScreen([0, 0]);
      S.drawOrigin(ctx, o[0], o[1]);
    }

    _drawScaleBar(ctx) {
      const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000];
      const metres = steps.find((m) => m * this.view.scale >= 70) || 5000;
      const px = metres * this.view.scale;
      const x = 14;
      const y = this.h - 16;
      ctx.fillStyle = 'rgba(246, 242, 231, 0.85)';
      ctx.fillRect(x - 6, y - 18, Math.max(px, 130) + 12, 26);
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x, y);
      ctx.lineTo(x + px, y);
      ctx.lineTo(x + px, y - 4);
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#222';
      ctx.textAlign = 'left';
      ctx.fillText(metres + ' m   north is up', x, y - 6);
      ctx.textAlign = 'center';
    }
  }

  Rome.MapView = MapView;
})(window.Rome);
