/**
 * CityMap: the small map on which the squares of the city to load are picked in the settings (ui/settings.js; plan/mapgrid.js has
 * the grid). The start screen has a map of its own (ui/ringmap.js), which uses the clicking and dragging of this one. It draws from the plan data alone, so it is there before anything is built.
 * A click on a square takes it in or leaves it out, and dragging does the same to every square on the way.
 */
(function (Rome) {
  'use strict';

  const W = 960; // px across the drawing; on the page it is as wide as its box
  const INK = '#2b2419', ACCENT = '#d9a45b';
  const NIGHT = 'rgba(20, 17, 12, 0.66)'; // over what is not loaded

  /**
   * Covers the squares of grid `g` that are not in `has` with `fill`, and draws a line round those that are. `at(i, j)` gives
   * the screen position of a corner of the grid and `box` the corners of the map there.
   */
  function veil(ctx, g, has, at, box, fill, stroke, width) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(box[0][0], box[0][1], box[1][0] - box[0][0], box[1][1] - box[0][1]);
    ctx.clip();
    ctx.beginPath();
    const lines = [], on = (i, j) => has.has(i + ',' + j);
    for (let j = 0; j < g.rows; j++) {
      for (let i = 0; i < g.cols; i++) {
        const p = at(i, j), q = at(i + 1, j + 1);
        if (!on(i, j)) { ctx.rect(p[0], p[1], q[0] - p[0], q[1] - p[1]); continue; }
        if (!on(i - 1, j)) lines.push([p[0], p[1], p[0], q[1]]);
        if (!on(i + 1, j)) lines.push([q[0], p[1], q[0], q[1]]);
        if (!on(i, j - 1)) lines.push([p[0], p[1], q[0], p[1]]);
        if (!on(i, j + 1)) lines.push([p[0], q[1], q[0], q[1]]);
      }
    }
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.beginPath();
    for (const l of lines) { ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); }
    ctx.lineCap = 'square';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.restore();
  }

  let ground = null; // the map without the squares, drawn once

  function drawGround(config) {
    const S = Rome.mapStyle, data = (k) => Rome.data.get(k) || [], b = config.bounds, k = W / (b.maxX - b.minX), f = Rome.data.get('terrain');
    const c = document.createElement('canvas');
    c.width = W;
    c.height = Math.round((b.maxZ - b.minZ) * k);
    const ctx = c.getContext('2d'), at = (p) => [(p[0] - b.minX) * k, (p[1] - b.minZ) * k];
    const line = (pts, closed) => {
      ctx.beginPath();
      pts.forEach((p, i) => { const s = at(p); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); });
      if (closed) ctx.closePath();
    };
    const whole = (v) => Array.isArray(v) && v.length > 1 && v.every(Rome.schema.isPoint);
    ctx.fillStyle = S.COLORS.ground;
    ctx.fillRect(0, 0, c.width, c.height);
    const relief = f && S.reliefImage(f);
    if (relief) {
      const o = at([f.originX - f.cellSize / 2, f.originZ - f.cellSize / 2]);
      ctx.drawImage(relief, o[0], o[1], f.cols * f.cellSize * k, f.rows * f.cellSize * k);
    }
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.fillStyle = 'rgba(166, 74, 40, 0.3)'; // houses
    for (const r of data('neighbourhoods')) if (whole(r.polygon)) { line(r.polygon, true); ctx.fill(); }
    ctx.fillStyle = '#7fa9b8';
    for (const r of data('waters')) if (whole(r.polygon) && (r.state || 'open') === 'open') { line(r.polygon, true); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255, 250, 238, 0.85)';
    for (const r of data('streets')) if (whole(r.points)) { line(r.points); ctx.lineWidth = Math.max(1.6, (r.width || 0) * k); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(70, 58, 44, 0.8)';
    ctx.lineWidth = 2.5;
    for (const r of data('walls')) if (whole(r.points) && !r.fit) { line(r.points); ctx.stroke(); }
    ctx.fillStyle = INK;
    for (const r of data('landmarks')) if (Rome.schema.isPoint(r.position) && !r.unlisted) { const s = at(r.position); ctx.beginPath(); ctx.arc(s[0], s[1], 4, 0, 7); ctx.fill(); }
    // The hills, for finding one's way.
    ctx.font = 'italic 600 21px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(246, 242, 231, 0.8)';
    const taken = [];
    for (const r of data('landforms')) {
      if (!r.name || !Rome.schema.isPoint(r.position)) continue;
      const s = at(r.position), w = ctx.measureText(r.name).width / 2 + 6, x = Math.max(w, Math.min(W - w, s[0]));
      if (taken.some((t) => Math.abs(t[0] - x) < t[2] + w && Math.abs(t[1] - s[1]) < 26)) continue;
      taken.push([x, s[1], w]);
      ctx.strokeText(r.name, x, s[1]);
      ctx.fillText(r.name, x, s[1]);
    }
    return c;
  }

  /** Says which monuments stand in a square [column, row] of grid `g`. */
  function sights(g) {
    const names = new Map(); // key -> the monuments there
    for (const r of Rome.data.get('landmarks') || []) {
      if (!r.name || r.unlisted || !Rome.schema.isPoint(r.position)) continue;
      const key = Math.floor((r.position[0] - g.minX) / g.size) + ',' + Math.floor((r.position[1] - g.minZ) / g.size);
      if (!names.has(key)) names.set(key, []);
      names.get(key).push(r.name);
    }
    return (q) => {
      const list = names.get(q.join());
      return list ? list.slice(0, 4).join(', ') + (list.length > 4 ? ' and ' + (list.length - 4) + ' more' : '') : 'No monuments here';
    };
  }

  /**
   * Clicking and dragging over the squares on `canvas`. `squareAt(event)` gives the one under the mouse, [column, row] or null, and `has()`
   * the set of those that are taken; `onPick(keys)` gets them after each change, and `onOver(square)` the one the mouse has come to.
   */
  function strokes(canvas, squareAt, has, onPick, onOver) {
    let over = null, taking = null, last = null;
    /** Takes in or leaves out the squares from the last one to `to`, so that a quick drag skips none. */
    function paint(to) {
      const from = last || to, n = Math.max(1, Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
      const next = new Set(has());
      for (let s = 0; s <= n; s++) {
        const key = Math.round(from[0] + ((to[0] - from[0]) * s) / n) + ',' + Math.round(from[1] + ((to[1] - from[1]) * s) / n);
        if (taking) next.add(key); else next.delete(key);
      }
      last = to;
      onPick(Rome.mapGrid.valid(Rome.data.get('config'), Array.from(next)));
    }
    canvas.addEventListener('pointerdown', (e) => {
      const q = e.button === 0 && squareAt(e);
      if (!q) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      taking = !has().has(q.join());
      last = null;
      paint(q);
    });
    canvas.addEventListener('pointermove', (e) => {
      const q = squareAt(e);
      if (String(q) === String(over)) return;
      over = q;
      onOver(q);
      if (q && taking !== null) paint(q);
    });
    const stop = () => { taking = last = null; };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('pointerleave', () => { over = null; onOver(null); });
  }

  /** The map as a control: { el, set(keys) }. `onPick(keys)` gets the new squares after each change. */
  function picker(onPick) {
    const ui = Rome.ui, config = Rome.data.get('config'), g = Rome.mapGrid.grid(config), b = config.bounds;
    const k = W / (b.maxX - b.minX), H = Math.round((b.maxZ - b.minZ) * k), cell = g.size * k;
    const box = ui.el('div', 'citymap'), canvas = ui.el('canvas'), here = ui.el('p', 'citymap-here');
    const HELP = 'Click or drag over the squares to load or leave out.';
    canvas.width = W;
    canvas.height = H;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Map of the city. ' + HELP);
    here.textContent = HELP;
    box.append(canvas, here);
    const ctx = canvas.getContext('2d');
    let has = new Set(), over = null, stale = true;

    const said = sights(g);

    function draw() {
      if (!ground) ground = drawGround(config);
      ctx.drawImage(ground, 0, 0);
      veil(ctx, g, has, (i, j) => [i * cell, j * cell], [[0, 0], [W, H]], NIGHT, ACCENT, 6);
      ctx.beginPath();
      for (let i = 1; i < g.cols; i++) { ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, H); }
      for (let j = 1; j < g.rows; j++) { ctx.moveTo(0, j * cell); ctx.lineTo(W, j * cell); }
      ctx.strokeStyle = 'rgba(43, 36, 25, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (!over) return;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.strokeRect(over[0] * cell + 2, over[1] * cell + 2, cell - 4, Math.min(cell, H - over[1] * cell) - 4);
    }

    const squareAt = (e) => {
      const r = canvas.getBoundingClientRect();
      const i = Math.floor(((e.clientX - r.left) / r.width) * W / cell), j = Math.floor(((e.clientY - r.top) / r.height) * H / cell);
      return i >= 0 && j >= 0 && i < g.cols && j < g.rows ? [i, j] : null;
    };
    strokes(canvas, squareAt, () => has, onPick, (q) => { over = q; here.textContent = q ? said(q) : HELP; draw(); });

    return {
      el: box,
      /** Shows `keys` as chosen. Nothing is drawn while the box is hidden. */
      set(keys) {
        if (keys.length !== has.size || !keys.every((key) => has.has(key))) { has = new Set(keys); stale = true; }
        if (!stale || !canvas.offsetParent) return;
        stale = false;
        draw();
      },
    };
  }

  Rome.cityMap = { picker, veil, sights, strokes };
})(window.Rome);
