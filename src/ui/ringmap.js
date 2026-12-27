/**
 * RingMap: the map of the start screen, in the ring of the OpenRome logo (index.html #ring). It is drawn from the plan data and
 * the models alone, before anything is built: the river, the streets, every house of the saved layout (data/city/plots.js) and
 * the walls of each monument cut through a little above its floor, like the marble plan. So a new monument needs nothing done here.
 * That takes about a second, a few milliseconds at a time, and the map fills in meanwhile.
 *
 * What will be loaded is light and the rest dim. While the options are open there is a circle with a name for each size round the
 * Forum (AREAS of ui/start.js) to click on; these show the reach of a size, as what is built are the squares that lie in it at least
 * in part. With squares of the person's own, the whole grid is in the ring, and they are picked as on the map of the settings (ui/citymap.js).
 */
(function (Rome) {
  'use strict';

  const RING = 502; // the outer edge of the ring in the drawing in index.html, and
  const DISC = 392; // the edge of the map in it
  const REACH = 2000; // m from the Forum to the edge of the map
  const FINE = 0.4, FINEST = 0.6; // pixels a metre in the drawing, at least and at most
  const CUTS = [1.53, 2.53, 3.57, 4.61, 5.63, 6.67, 8.03]; // m above its foot where a monument may be cut: off the round numbers, where its floors and sills are
  const SLICE = 9; // ms of drawing at a time
  const BACK = '#16181b', LIT = '#1b1d21', RED = '#c4402f', THIN = '#8c8b87';
  const BRIGHT = { water: '#34424e', street: '#4a4a49', house: '#5b5955', wall: '#eceae4', ink: '#eceae4' };
  const DIM = { water: '#2b333b', street: '#3a3d41', house: '#3b3e42', wall: '#5a5b5a', ink: '#7a7b7c' };

  /** Where the plane `y` cuts the faces of a model: [x0, z0, x1, z1, ...] in its own frame. */
  function cut(parts, y) {
    const out = [], q = [0, 0, 0, 0];
    for (const { positions: p, indices: ix } of parts) {
      for (let t = 0; t < ix.length; t += 3) {
        let n = 0;
        for (let e = 0; e < 3; e++) {
          const a = ix[t + e] * 3, b = ix[t + ((e + 1) % 3)] * 3, ya = p[a + 1] - y, yb = p[b + 1] - y;
          if (ya > 0 === yb > 0) continue;
          const f = ya / (ya - yb);
          q[n++] = p[a] + (p[b] - p[a]) * f;
          q[n++] = p[a + 2] + (p[b + 2] - p[a + 2]) * f;
        }
        if (n === 4) out.push(q[0], q[1], q[2], q[3]);
      }
    }
    return out;
  }

  /** The ground plan of a model: the cut that shows the most, as temples stand on podiums of any height. */
  function planOf(id) {
    const parts = Rome.models.part(id, 'L0') || Rome.models.part(id, 'L1');
    if (!parts) return [];
    let top = 0, best = [];
    for (const { positions: p } of parts) for (let i = 1; i < p.length; i += 3) if (p[i] > top) top = p[i];
    for (const y of CUTS) {
      if (y > CUTS[0] && y > top * 0.45) break;
      const lines = cut(parts, y);
      if (lines.length > best.length * 1.15) best = lines;
    }
    return best;
  }

  /** Draws the city into two canvases of the whole map, bright and dim; stops after each small step. */
  function* drawing(config, k, layers) {
    const data = (name) => Rome.data.get(name) || [], b = config.bounds, fine = k / FINE;
    const whole = (v) => Array.isArray(v) && v.length > 1 && v.every(Rome.schema.isPoint);
    const trace = (path, pts, closed) => {
      pts.forEach((p, i) => { if (i) path.lineTo((p[0] - b.minX) * k, (p[1] - b.minZ) * k); else path.moveTo((p[0] - b.minX) * k, (p[1] - b.minZ) * k); });
      if (closed) path.closePath();
    };
    const stroke = (path, what, width) => { for (const l of layers) { l.ctx.strokeStyle = l.look[what]; l.ctx.lineWidth = width; l.ctx.stroke(path); } };
    for (const l of layers) l.ctx.lineJoin = l.ctx.lineCap = 'round';
    for (const r of data('waters')) {
      if (r.type !== 'river' || !whole(r.polygon)) continue;
      const path = new Path2D();
      trace(path, r.polygon, true);
      for (const l of layers) { l.ctx.fillStyle = l.look.water; l.ctx.fill(path); }
      stroke(path, 'water', 1.5); // closes the seams between its reaches
    }
    for (const r of data('streets')) {
      if (r.kind === 'footpath' || !whole(r.points)) continue;
      const path = new Path2D();
      trace(path, r.points);
      stroke(path, 'street', Math.max(1.2 * fine, (r.width || 4) * k * 0.7));
    }
    yield;
    const saved = data('plots');
    for (const zone of data('neighbourhoods')) {
      const got = Rome.plots.unpack(zone, saved[zone.id]);
      if (!got) continue;
      const path = new Path2D();
      for (const l of got.lots) {
        const [A, B, C, D] = l.ring, f = Math.min(1, l.built / (l.depth || 1)), to = (p, q) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
        trace(path, [A, B, to(B, C), to(A, D)], true);
      }
      stroke(path, 'house', 0.7 * fine);
      yield;
    }
    for (const r of data('walls')) {
      if (!whole(r.points)) continue;
      const path = new Path2D();
      trace(path, r.points);
      stroke(path, 'wall', 3 * fine);
    }
    const plans = new Map(); // of models that stand in more than one place
    for (const r of data('landmarks')) {
      if (!r.modelId || !Rome.schema.isPoint(r.position)) continue;
      if (!plans.has(r.modelId)) plans.set(r.modelId, planOf(r.modelId));
      const s = plans.get(r.modelId), a = ((r.headingDeg || 0) * Math.PI) / 180, c = Math.cos(a) * k, d = Math.sin(a) * k, path = new Path2D();
      const x = (r.position[0] - b.minX) * k, z = (r.position[1] - b.minZ) * k;
      for (let i = 0; i < s.length; i += 4) {
        path.moveTo(x + s[i] * c - s[i + 1] * d, z + s[i] * d + s[i + 1] * c);
        path.lineTo(x + s[i + 2] * c - s[i + 3] * d, z + s[i + 2] * d + s[i + 3] * c);
      }
      stroke(path, 'ink', 1.1 * fine);
      yield;
    }
  }

  /**
   * The map as a control in `host`, the ring. `areas`: the sizes to choose from ({ limit, title }); `onArea(limit)` and `onPick(keys)` get
   * what is clicked. Returns { el, set(keys, choice), open(on), close() }; `el` is a line that says what is under the mouse.
   */
  function picker(host, areas, onArea, onPick) {
    const ui = Rome.ui, config = Rome.data.get('config'), g = Rome.mapGrid.grid(config), b = config.bounds;
    const canvas = ui.el('canvas'), ctx = canvas.getContext('2d'), here = ui.el('p', 'ring-here'), names = ui.el('div', 'ring-areas');
    const HELP = 'Click or drag over the squares on the map to load or leave out.';
    const middle = [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2], wide = Math.hypot(b.maxX - b.minX, b.maxZ - b.minZ) / 2;
    const sights = Rome.cityMap.sights(g);
    let has = new Set(), own = false, limit = 0, open = false, over = null, layers = null, k = 0;
    here.textContent = HELP;
    host.prepend(canvas);
    host.append(names);

    const buttons = areas.map((a) => {
      const e = ui.button(a.title, () => onArea(a.limit)), at = a.limit ? (a.limit / REACH) * DISC : DISC + 7; // the whole city: on the ring itself
      e.style.top = 50 + (at / RING) * 50 + '%';
      names.append(e);
      return [a.limit, e];
    });

    /** The view: metres in the middle and pixels a metre. The squares of one's own need the whole map in the ring. */
    const view = () => (own ? { x: middle[0], z: middle[1], s: canvas.width / 2 / wide } : { x: 0, z: 0, s: canvas.width / 2 / REACH });

    function draw() {
      const w = canvas.width, h = w / 2, v = view(), X = (x) => (x - v.x) * v.s + h, Z = (z) => (z - v.z) * v.s + h, px = w / (canvas.clientWidth || w);
      const layer = (l) => { if (layers) ctx.drawImage(layers[l].canvas, X(b.minX), Z(b.minZ), (b.maxX - b.minX) * v.s, (b.maxZ - b.minZ) * v.s); };
      const circle = (r) => { ctx.beginPath(); ctx.arc(h, h, r * v.s, 0, 7); };
      ctx.fillStyle = BACK;
      ctx.fillRect(0, 0, w, w);
      ctx.imageSmoothingQuality = 'high';
      if (!own && !limit) layer(0);
      else {
        layer(1);
        ctx.save();
        if (own) {
          ctx.beginPath();
          for (const key of has) { const [i, j] = key.split(',').map(Number); ctx.rect(X(g.minX + i * g.size), Z(g.minZ + j * g.size), g.size * v.s, g.size * v.s); }
        } else circle(limit);
        ctx.clip();
        ctx.fillStyle = LIT;
        ctx.fillRect(0, 0, w, w);
        layer(0);
        ctx.restore();
      }
      if (!open) return;
      if (own) {
        const cell = g.size * v.s, x0 = X(g.minX), z0 = Z(g.minZ), x1 = x0 + g.cols * cell, z1 = z0 + g.rows * cell;
        ctx.beginPath();
        for (let i = 0; i <= g.cols; i++) { ctx.moveTo(x0 + i * cell, z0); ctx.lineTo(x0 + i * cell, z1); }
        for (let j = 0; j <= g.rows; j++) { ctx.moveTo(x0, z0 + j * cell); ctx.lineTo(x1, z0 + j * cell); }
        ctx.strokeStyle = 'rgba(236, 234, 228, 0.16)';
        ctx.lineWidth = px;
        ctx.stroke();
        Rome.cityMap.veil(ctx, g, has, (i, j) => [x0 + i * cell, z0 + j * cell], [[x0, z0], [x1, z1]], 'transparent', RED, 2.5 * px);
        if (over) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * px; ctx.strokeRect(x0 + over[0] * cell, z0 + over[1] * cell, cell, cell); }
        return;
      }
      ctx.strokeStyle = THIN;
      ctx.lineWidth = 1.2 * px;
      for (const a of areas) if (a.limit && a.limit !== limit) { circle(a.limit); ctx.stroke(); }
      if (limit) { ctx.strokeStyle = RED; ctx.lineWidth = 4 * px; circle(limit); ctx.stroke(); }
    }

    function size() {
      const w = Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1));
      if (w && w !== canvas.width) { canvas.width = canvas.height = w; draw(); }
    }

    /** Metres on the plan under the mouse. */
    function under(e) {
      const r = canvas.getBoundingClientRect(), v = view(), s = canvas.width / r.width;
      return [v.x + ((e.clientX - r.left) * s - canvas.width / 2) / v.s, v.z + ((e.clientY - r.top) * s - canvas.width / 2) / v.s];
    }
    const squareAt = (e) => {
      if (!open || !own) return null;
      const p = under(e), i = Math.floor((p[0] - g.minX) / g.size), j = Math.floor((p[1] - g.minZ) / g.size);
      return i >= 0 && j >= 0 && i < g.cols && j < g.rows ? [i, j] : null;
    };
    Rome.cityMap.strokes(canvas, squareAt, () => has, onPick, (q) => { over = q; here.textContent = q ? sights(q) : HELP; draw(); });
    canvas.addEventListener('click', (e) => {
      if (!open || own) return;
      const p = under(e), d = Math.hypot(p[0], p[1]), a = areas.find((c) => c.limit > d) || areas.find((c) => !c.limit);
      onArea(a.limit);
    });
    const watch = new ResizeObserver(size);
    watch.observe(canvas);

    function show() {
      host.classList.toggle('choosing', open);
      host.classList.toggle('own', own);
      here.hidden = !own;
      for (const [l, e] of buttons) { e.classList.toggle('on', l === limit); e.setAttribute('aria-pressed', String(!own && l === limit)); }
      draw();
    }

    // The drawing, a little at a time.
    k = Math.max(FINE, Math.min(FINEST, ((canvas.clientWidth || 700) / 2 / REACH) * Math.max(2, window.devicePixelRatio || 1)));
    layers = [BRIGHT, DIM].map((look) => {
      const c = document.createElement('canvas');
      c.width = Math.round((b.maxX - b.minX) * k);
      c.height = Math.round((b.maxZ - b.minZ) * k);
      return { canvas: c, ctx: c.getContext('2d'), look };
    });
    const steps = drawing(config, k, layers);
    let shown = 0, closed = false;
    (function work() {
      if (closed) return;
      const until = performance.now() + SLICE;
      let end = false;
      while (!end && performance.now() < until) end = steps.next().done;
      if (end || performance.now() - shown > 120) { draw(); shown = performance.now(); }
      if (!end) setTimeout(work, 0);
    })();
    size();

    return {
      el: here,
      /** Shows `keys` as what will be loaded; `c` is the choice they come from (ui/start.js). */
      set(keys, c) {
        has = new Set(keys);
        own = typeof c.limit !== 'number';
        const area = !own && areas.find((a) => a.limit === c.limit);
        limit = area ? area.limit : 0;
        show();
      },
      /** The options are open: the map can be clicked. */
      open(on) { open = on; over = null; show(); },
      /** The choice is made, and the picture covers the map. */
      close() { closed = true; open = false; over = null; show(); watch.disconnect(); },
    };
  }

  Rome.ringMap = { picker };
})(window.Rome);
