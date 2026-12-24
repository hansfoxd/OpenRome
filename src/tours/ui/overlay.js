/**
 * What the editor draws over the picture: the flight as a line, its points as handles, the feet and ways of the tour's props and the points that
 * names and looks are fixed to. A handle is dragged along the ground, with Shift up and down. It also finds where the flight goes through walls.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.tours = Rome.tours || {});
  const M = C.model;
  const EVERY = 0.25; // s between two points of the line
  const GRIP = 11; // px round a handle in which it is taken
  const SEEN = 420; // m round the camera in which the city is solid enough to look for walls
  const INK = { path: '#ffd27a', wall: '#ff5a4a', on: '#ff8a2b', dim: 'rgba(255,210,122,.55)', edge: 'rgba(20,14,6,.85)', prop: '#9fd8c0', name: '#cfe0ff' };

  class Overlay {
    constructor(editor) {
      this.ed = editor;
      this.game = editor.game;
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'tour-overlay';
      this.g = this.canvas.getContext('2d');
      editor.view.append(this.canvas);
      this.handles = [];
      this.drag = null;
      this.walls = [];
      this.target = this.game.render.renderer.domElement;
      this._down = (e) => this._press(e);
      this._move = (e) => { this.at = [e.clientX, e.clientY]; const tool = this.ed.tool; if (tool && tool.move && e.target === this.target) tool.move(this.game.render.aim(this.at), e); };
      this.target.addEventListener('pointerdown', this._down);
      window.addEventListener('pointermove', this._move);
      this.stale();
    }

    /** The tour has changed: the line is worked out again when it is next drawn, the walls when there is time. */
    stale() {
      this.line = null;
      clearTimeout(this._soon);
      this._soon = setTimeout(() => this._probe(), 600);
    }

    _points() {
      const f = this.ed.show.flight, out = [];
      if (!f.keys.length) return out;
      const every = Math.max(EVERY, f.end / 1500);
      for (let t = f.keys[0].t0; t < f.end; t += every) { const q = f.at(t); out.push([q.x, q.y, q.z, t, f.keys[q.k + 1] && f.keys[q.k + 1].first && t + every > f.keys[q.k + 1].t0]); }
      const q = f.at(f.end);
      out.push([q.x, q.y, q.z, f.end, true]);
      return out;
    }

    /** Stretches of time in which the flight goes through something solid: [[from, to]]. Only near the camera, where the walls are known. */
    _probe() {
      const line = this.line || (this.line = this._points()), c = this.game.collision, p = this.ed.eye().pos, out = [];
      for (let i = 0; i + 1 < line.length; i++) {
        const a = line[i], b = line[i + 1];
        if (a[4] || Math.hypot(a[0] - p[0], a[2] - p[2]) > SEEN) continue;
        if (c.clear(a[0], a[1], a[2], b[0], b[1], b[2]) && a[1] > this.game.terrain.heightAt(a[0], a[2])) continue;
        const last = out[out.length - 1];
        if (last && a[3] - last[1] < 0.6) last[1] = b[3]; else out.push([a[3], b[3]]);
      }
      const same = JSON.stringify(out) === JSON.stringify(this.walls);
      this.walls = out;
      if (!same && !this.ed.timeline.dragging) this.ed.timeline.draw();
      this.ed.inspector.frame(true);
    }

    // ---------------------------------------------------------------- drawing

    draw() {
      const ed = this.ed, r = this.game.render, f = r.frame, k = window.devicePixelRatio || 1, g = this.g, c = this.canvas;
      if (c.width !== Math.round(f.w * k) || c.height !== Math.round(f.h * k)) { c.width = Math.round(f.w * k); c.height = Math.round(f.h * k); }
      c.style.cssText = 'left:' + f.x + 'px;top:' + f.y + 'px;width:' + f.w + 'px;height:' + f.h + 'px';
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, f.w, f.h);
      this.handles = [];
      if (ed.show.playing || ed.show.wait) return;
      const to = (p) => { const s = r.toScreen(p[0], p[1], p[2]); return s && [s[0] - f.x, s[1] - f.y]; };
      this._path(g, to);
      const own = ed.free ? null : ed.show.pose;
      ed.cameras.forEach((key, i) => {
        if (own && Math.hypot(key.p[0] - own.x, key.p[1] - own.y, key.p[2] - own.z) < 1.5) return; // one looks out of it
        const s = to(key.p), on = ed.sel.has(key.item.n);
        if (!s) return;
        const q = [Math.sin(key.aim[0]) * Math.cos(key.aim[1]), Math.sin(key.aim[1]), -Math.cos(key.aim[0]) * Math.cos(key.aim[1])], tip = to(key.p.map((v, j) => v + q[j] * 7));
        if (tip) this._stroke(g, [s, tip], on ? INK.on : INK.dim, 2);
        this._dot(g, s, 9, on ? INK.on : INK.path, String(i + 1));
        this.handles.push({ n: key.item.n, field: 'pos', p: key.p.slice(), s });
      });
      for (const i of ed.tour.items) {
        const on = ed.sel.has(i.n), now = ed.t >= i.t && ed.t <= M.end(i);
        if (!on && !now) continue;
        if (i.track === 'props') this._prop(g, to, i, on);
        const at = i.at && (i.track === 'names' || i.track === 'camera') && on ? i.at : null, s = at && to(at);
        if (s) { this._dot(g, s, 7, INK.name, i.track === 'camera' ? '◎' : ''); this.handles.push({ n: i.n, field: 'at', p: at.slice(), s }); }
      }
    }

    _path(g, to) {
      const line = this.line || (this.line = this._points()), wall = (t) => this.walls.some(([a, b]) => t >= a - 0.01 && t <= b);
      let run = [], bad = null;
      const flush = () => { if (run.length > 1) this._stroke(g, run, bad ? INK.wall : INK.path, 2.5); run = []; };
      for (const p of line) {
        const s = to(p), w = wall(p[3]);
        if (!s) { flush(); continue; }
        if (bad !== null && w !== bad && run.length) { run.push(s); flush(); }
        bad = w;
        run.push(s);
        if (p[4]) flush();
      }
      flush();
    }

    _prop(g, to, i, on) {
      const T = this.game.terrain, foot = (p) => [p[0], T.heightAt(p[0], p[1]) + (i.lift || 0), p[1]], a = foot(i.position), s = to(a);
      if (i.way) {
        const pts = [a].concat(i.way.map(foot)), on2 = pts.map(to);
        for (let k = 0; k + 1 < on2.length; k++) if (on2[k] && on2[k + 1]) this._stroke(g, [on2[k], on2[k + 1]], INK.prop, 2);
        if (on) i.way.forEach((p, k) => { if (on2[k + 1]) { this._dot(g, on2[k + 1], 6, INK.prop, ''); this.handles.push({ n: i.n, field: 'way', k, p: pts[k + 1], s: on2[k + 1] }); } });
      }
      if (!s) return;
      this._dot(g, s, on ? 8 : 5, on ? INK.on : INK.prop, '');
      this.handles.push({ n: i.n, field: 'position', p: a, s });
    }

    _stroke(g, pts, colour, w) {
      g.lineJoin = g.lineCap = 'round';
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.strokeStyle = INK.edge; g.lineWidth = w + 2.5; g.stroke();
      g.strokeStyle = colour; g.lineWidth = w; g.stroke();
    }

    _dot(g, s, r, colour, text) {
      g.beginPath();
      g.arc(s[0], s[1], r, 0, 7);
      g.fillStyle = colour; g.fill();
      g.strokeStyle = INK.edge; g.lineWidth = 1.5; g.stroke();
      if (!text) return;
      g.fillStyle = '#231d12';
      g.font = '700 11px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, s[0], s[1] + 0.5);
    }

    // ---------------------------------------------------------------- the mouse in the picture

    _press(e) {
      if (e.button) return;
      const ed = this.ed, r = this.game.render, f = r.frame, aim = r.aim([e.clientX, e.clientY]);
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      if (ed.tool) { ed.tool.click(aim, e); return; }
      if (ed.show.playing) { ed.toggle(); return; }
      const near = (h) => Math.hypot(h.s[0] + f.x - e.clientX, h.s[1] + f.y - e.clientY), h = this.handles.filter((k) => near(k) < GRIP).sort((a, b) => near(a) - near(b) || ed.sel.has(b.n) - ed.sel.has(a.n))[0];
      if (!h) return;
      const free = ed.free;
      if (!ed.sel.has(h.n) || ed.sel.size > 1) { ed.select([h.n]); }
      this._take(h, e, free);
    }

    _take(h, e) {
      const ed = this.ed, r = this.game.render, x0 = e.clientX, y0 = e.clientY, key = '#' + performance.now(), start = h.p.slice(), i0 = ed.get(h.n), lift0 = i0.lift || 0;
      const cam = r.camera.position, far = Math.hypot(start[0] - cam.x, start[1] - cam.y, start[2] - cam.z), grip = this._level(r.aim([x0, y0]), start);
      if (h.field === 'pos' && !ed.free) { ed.show.free = true; ed._over = false; } // or the picture would move with the point that is held
      let moved = false;
      this.drag = h;
      const move = (m) => {
        if (!moved && Math.hypot(m.clientX - x0, m.clientY - y0) < 4) return;
        moved = true;
        const up = m.shiftKey, dy = -(m.clientY - y0) * r.metresPerPixel(far);
        const q = up ? [start[0], start[1] + dy, start[2]] : this._level(r.aim([m.clientX, m.clientY]), start);
        if (!q) return;
        const p = up ? q : [start[0] + q[0] - (grip || start)[0], start[1], start[2] + q[2] - (grip || start)[2]];
        ed.change(() => {
          const i = ed.get(h.n), v = p.map((n) => Math.round(n * 100) / 100);
          if (h.field === 'pos') i.pos = v;
          else if (h.field === 'at') i.at = v;
          else if (up) i.lift = Math.round((lift0 + dy) * 100) / 100;
          else if (h.field === 'way') i.way[h.k] = [v[0], v[2]];
          else i.position = [v[0], v[2]];
        }, key);
      };
      const end = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', end);
        this.drag = null;
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    }

    /** Where the look through the pointer meets the level of point `p`, or null when it runs along that level. */
    _level(aim, p) {
      const { o, d } = aim;
      if (Math.abs(d[1]) < 0.03) return null;
      const s = (p[1] - o[1]) / d[1];
      return s > 0 && s < 3000 ? [o[0] + d[0] * s, p[1], o[2] + d[2] * s] : null;
    }

    close() {
      clearTimeout(this._soon);
      this.target.removeEventListener('pointerdown', this._down);
      window.removeEventListener('pointermove', this._move);
      this.canvas.remove();
    }
  }

  C.Overlay = Overlay;
})(window.Rome);
