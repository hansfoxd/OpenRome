/**
 * The drawing under the names of the city map: relief, the colours of the areas, water, streets, every house of the saved
 * layout (data/city/plots.js) with its roof, squares, gardens, aqueducts and the monuments from above (map/roofs.js).
 * Shapes are kept as paths in metres and drawn through the view, so a new view costs only the drawing.
 */
(function (Rome) {
  'use strict';

  const atlas = Rome.atlas;
  const INK = { paper: '#1b1813', water: '#1f4351', green: '#3d4d2c', greenEdge: '#6d8349', square: '#6b614b', squareEdge: '#9a8a68', monument: '#a4967a',
    street: '#887b60', edge: 'rgba(14, 11, 7, 0.7)', path: '#5f543f', aqueduct: '#d9925c', arcadeEdge: '#241a10', planned: '#e0805f', border: '#6b5c42' };
  const ROOFS = ['#4c2f23', '#58372a', '#654133', '#734c3b', '#825945']; // shade to sun
  const LIGHT = [-0.72, -0.69]; // where the light comes from: x east, z south

  const whole = (v, n) => Array.isArray(v) && v.length >= n && v.every(Rome.schema.isPoint);
  const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));

  function trace(path, pts, closed) {
    pts.forEach((p, i) => { if (i) path.lineTo(p[0], p[1]); else path.moveTo(p[0], p[1]); });
    if (closed) path.closePath();
  }

  class Ground {
    constructor(plan, terrain) {
      this.plan = plan;
      this.field = terrain.field;
      this.relief = Rome.mapStyle.reliefImage(terrain.field);
      this.houses = null; // [{ box, roofs: [Path2D of each shade], walls: Path2D }], one for each neighbourhood
      this._waiting = null;
      this._wash = document.createElement('canvas');
    }

    /** The shapes again, as the records are now. */
    read(areas) {
      const plan = this.plan, records = (k) => plan.records(k) || [];
      this.areas = areas.all.filter((a) => a.sort === 'quarter').map((a) => {
        const path = new Path2D();
        for (const r of a.rings) trace(path, r, true);
        return { path, colour: atlas.COLOURS[a.colour] };
      });
      const all = (kind, test, closed) => { const path = new Path2D(); for (const r of records(kind)) { const pts = r.polygon || r.points; if (whole(pts, 2) && test(r)) trace(path, pts, closed); } return path; };
      const open = (r) => (r.state || 'open') === 'open';
      this.water = all('waters', open, true);
      this.streams = records('watercourses').filter((r) => open(r) && whole(r.points, 2)).map((r) => { const path = new Path2D(); trace(path, r.points); return { path, width: r.width || 2 }; });
      this.green = all('footprints', (r) => r.type === 'open', true);
      this.squares = all('footprints', (r) => r.type === 'plaza', true);
      this.arcades = all('aqueducts', (r) => r.structure !== 'underground');
      this.tunnels = all('aqueducts', (r) => r.structure === 'underground');
      const byWidth = new Map();
      for (const r of records('streets')) {
        const kind = Rome.roadkinds.of(r.kind);
        if (kind.unseen || !whole(r.points, 2)) continue;
        const small = r.kind === 'footpath' || r.kind === 'vicinalis', key = (small ? 'p' : 's') + Math.round(r.width || kind.width);
        if (!byWidth.has(key)) byWidth.set(key, { path: new Path2D(), small, width: Math.max(1.5, Math.round(r.width || kind.width)) });
        trace(byWidth.get(key).path, r.points);
      }
      this.streets = Array.from(byWidth.values()).sort((a, b) => a.width - b.width);
      if (!this.houses) this._waiting = (this.houses = []) && records('neighbourhoods').slice();
    }

    /** Reads the houses of the next neighbourhoods for about `ms` milliseconds. Returns whether more are to come. */
    work(ms) {
      const until = performance.now() + ms, saved = Rome.data.get('plots') || {};
      while (this._waiting && this._waiting.length) {
        if (performance.now() > until) return true;
        const zone = this._waiting.shift(), got = Rome.plots.unpack(zone, saved[zone.id]);
        if (got && got.lots.length) this.houses.push(this._roofs(got.lots));
      }
      return false;
    }

    /** Two slopes for each house, along its front, each in the shade its side of the roof has. */
    _roofs(lots) {
      const roofs = ROOFS.map(() => new Path2D()), walls = new Path2D(), box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const l of lots) {
        const [A, B, C, D] = l.ring, k = Math.min(1, l.built / (l.depth || 1)), to = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        const c = to(B, C, k), d = to(A, D, k), m = to(B, C, k / 2), n = to(A, D, k / 2), w = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
        const out = [A[0] - d[0], A[1] - d[1]], deep = Math.hypot(...out) || 1, sun = (out[0] * LIGHT[0] + out[1] * LIGHT[1]) / deep, own = ((l.seed >>> 3) % 100) / 100 - 0.5;
        const shade = (s) => Math.max(0, Math.min(ROOFS.length - 1, Math.round(2 + s * 1.5 + own * 1.6)));
        trace(roofs[shade(sun)], [A, B, m, n], true);
        trace(roofs[shade(-sun)], [n, m, c, d], true);
        if (w > 1) trace(walls, [A, B, c, d], true);
        for (const p of [A, B, c, d]) { box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], p[1]); box[2] = Math.max(box[2], p[0]); box[3] = Math.max(box[3], p[1]); }
      }
      return { roofs, walls, box };
    }

    /** Draws on `canvas` (its size in pixels) what `view` { x, z, scale } shows, `dpr` pixels to a pixel of the page. */
    draw(canvas, view, dpr, sights, show) {
      const ctx = canvas.getContext('2d'), k = view.scale * dpr, b = this.plan.config.bounds, far = view.scale;
      const x0 = view.x - canvas.width / 2 / k, z0 = view.z - canvas.height / 2 / k, x1 = view.x + canvas.width / 2 / k, z1 = view.z + canvas.height / 2 / k;
      const px = 1 / far; // a pixel of the page in metres
      const seen = (q) => q[2] > x0 && q[0] < x1 && q[3] > z0 && q[1] < z1;
      const place = (g) => g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = INK.paper;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      place(ctx);
      ctx.save();
      ctx.beginPath();
      ctx.rect(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
      ctx.clip();
      ctx.lineJoin = 'round';
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (this.relief) { const f = this.field; ctx.drawImage(this.relief, f.originX - f.cellSize / 2, f.originZ - f.cellSize / 2, f.cols * f.cellSize, f.rows * f.cellSize); }
      ctx.globalAlpha = 0.74; // the relief of the editor, by night
      ctx.fillStyle = '#15120d';
      ctx.fillRect(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
      ctx.globalAlpha = 1;

      if (show.areas) this._areas(ctx, canvas, place, far, px);
      ctx.fillStyle = INK.green;
      ctx.globalAlpha = 0.85;
      ctx.fill(this.green);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = INK.greenEdge;
      ctx.lineWidth = 0.8 * px;
      ctx.stroke(this.green);
      ctx.fillStyle = INK.water;
      ctx.fill(this.water);
      ctx.strokeStyle = INK.water;
      ctx.lineWidth = px;
      ctx.stroke(this.water); // closes the seams between the reaches of the river
      for (const s of this.streams) { ctx.lineWidth = Math.max(s.width, 1.6 * px); ctx.stroke(s.path); }

      ctx.lineCap = 'round';
      const roads = this.streets.filter((s) => (s.small ? far > 0.45 : s.width > 3 || far > 0.3));
      ctx.strokeStyle = INK.edge;
      if (far > 0.3) for (const s of roads) if (!s.small) { ctx.lineWidth = Math.max(s.width, 1.2 * px) + 1.4 * px; ctx.stroke(s.path); }
      for (const s of roads) {
        ctx.strokeStyle = s.small ? INK.path : INK.street;
        ctx.lineWidth = Math.max(s.width, (far > 0.3 ? 1.2 : 0.9) * px);
        ctx.stroke(s.path);
      }
      ctx.lineCap = 'butt';

      if (show.houses) {
        ctx.globalAlpha = show.areas ? mix(0.42, 0.92, (far - 0.25) / 0.9) : mix(0.7, 0.95, (far - 0.25) / 0.9);
        for (const h of this.houses) {
          if (!seen(h.box)) continue;
          h.roofs.forEach((path, i) => { ctx.fillStyle = ROOFS[i]; ctx.fill(path); });
          if (far > 0.9) { ctx.strokeStyle = 'rgba(18, 11, 7, 0.75)'; ctx.lineWidth = 0.6 * px; ctx.stroke(h.walls); }
        }
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = INK.square;
      ctx.fill(this.squares);
      ctx.strokeStyle = INK.squareEdge;
      ctx.lineWidth = 0.8 * px;
      ctx.stroke(this.squares);
      ctx.strokeStyle = INK.aqueduct;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1.2 * px;
      ctx.setLineDash([5 * px, 5 * px]);
      ctx.stroke(this.tunnels);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      for (const p of sights) if (p.kind === 'landmarks') this._monument(ctx, p, seen, px);
      ctx.strokeStyle = INK.arcadeEdge;
      ctx.lineWidth = Math.max(2.6, 3.4 * px);
      ctx.stroke(this.arcades);
      ctx.strokeStyle = INK.aqueduct;
      ctx.lineWidth = Math.max(1.6, 1.8 * px);
      ctx.stroke(this.arcades);
      ctx.restore();
      ctx.strokeStyle = INK.border;
      ctx.lineWidth = 1.5 * px;
      ctx.strokeRect(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
    }

    /** The colours of the areas. They are laid on one sheet first, so that the pieces of one area run into one another. */
    _areas(ctx, canvas, place, far, px) {
      const w = this._wash, g = w.getContext('2d');
      if (w.width !== canvas.width || w.height !== canvas.height) { w.width = canvas.width; w.height = canvas.height; }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w.width, w.height);
      place(g);
      g.lineJoin = 'round';
      for (const a of this.areas) {
        g.strokeStyle = '#0d0a06';
        g.lineWidth = 2.4 * px;
        g.stroke(a.path);
        g.fillStyle = a.colour;
        g.fill(a.path, 'nonzero');
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = mix(0.42, 0.26, (far - 0.3) / 1.2);
      ctx.drawImage(w, 0, 0);
      ctx.restore();
    }

    _monument(ctx, p, seen, px) {
      const r = Math.hypot(p.half[0], p.half[1]) + 6, [x, z] = p.pos;
      if (!seen([x - r, z - r, x + r, z + r])) return;
      const pic = atlas.roofs.get(p.rec);
      ctx.save();
      ctx.translate(x, z);
      ctx.rotate(p.turn);
      if (pic) { ctx.globalAlpha = 0.86; ctx.drawImage(pic.canvas, pic.box.x0, pic.box.z0, pic.canvas.width / pic.k, pic.canvas.height / pic.k); }
      else {
        const [a, c] = p.half;
        if (p.rec.modelId) { ctx.fillStyle = INK.monument; ctx.fillRect(-a, -c, a * 2, c * 2); } else { // not built yet
          ctx.strokeStyle = INK.planned;
          ctx.lineWidth = 1.2 * px;
          ctx.setLineDash([4 * px, 3 * px]);
          ctx.strokeRect(-a, -c, a * 2, c * 2);
        }
      }
      ctx.restore();
    }
  }

  atlas.Ground = Ground;
})(window.Rome);
