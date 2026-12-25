/**
 * The map of the whole city, over the view: the game's own drawing as a picture (tools/mobile/gather.js) with the names of the
 * landmarks on it, the most telling first and as many as there is room for. One finger moves it, two make it larger. A tap on a
 * landmark, or anywhere else, offers to go there.
 */
(function (Rome) {
  'use strict';

  const phone = (Rome.phone = Rome.phone || {});
  const $ = (id) => document.getElementById(id);
  const CLOSEST = 3; // pixels of the page a metre
  const FONT = '500 12px Cinzel, Georgia, serif';

  phone.CityMap = class {
    /** `head`: of data/shared.js; `picture`: its bytes; `me()` gives { x, z, yaw }; `go({ x, z, half, n })` is called with where to travel. */
    constructor(head, picture, me, go) {
      Object.assign(this, { head, me, go, open: false, chosen: null });
      const M = head.map;
      this.box = { x: M.x0, z: M.z0, w: M.W * M.cell, h: M.H * M.cell };
      this.canvas = $('chart');
      this.view = null; // { x, z in the middle, k: pixels a metre }
      this.image = new Image();
      this.image.src = URL.createObjectURL(new Blob([picture], { type: 'image/jpeg' }));
      this.image.onload = () => { if (this.open) this.draw(); };
      this.places = head.places.map(([n, x, z, half, weight]) => ({ n, x, z, half, weight, latin: head.names[n][0], english: phone.english(head.names[n]) }));
      this.labels = [];
      this._touch();
      $('mapbutton').addEventListener('click', () => this.show());
      $('mapclose').addEventListener('click', () => this.hide());
      $('mapgo').addEventListener('click', () => { const c = this.chosen; this.hide(); if (c) this.go(c); });
      $('mapme').addEventListener('click', () => { const p = this.me(); Object.assign(this.view, { x: p.x, z: p.z, k: Math.max(this.view.k, 0.8) }); this.draw(); });
      addEventListener('resize', () => { if (this.open) { this.view = null; this.draw(); } });
    }

    show() {
      this.open = true;
      $('map').hidden = false;
      this.choose(null);
      this.draw();
    }

    hide() {
      this.open = false;
      $('map').hidden = true;
    }

    /** The pixels a metre at which the whole city is seen. */
    _least() { return Math.min(innerWidth / this.box.w, innerHeight / this.box.h); }

    _hold() {
      const v = this.view, b = this.box, half = (size, k) => size / 2 / k;
      v.k = Math.max(this._least(), Math.min(CLOSEST, v.k));
      const keep = (at, from, long, over) => (over * 2 >= long ? from + long / 2 : Math.max(from + over, Math.min(from + long - over, at)));
      v.x = keep(v.x, b.x, b.w, half(innerWidth, v.k));
      v.z = keep(v.z, b.z, b.h, half(innerHeight, v.k));
    }

    toScreen(x, z) { const v = this.view; return [innerWidth / 2 + (x - v.x) * v.k, innerHeight / 2 + (z - v.z) * v.k]; }

    toWorld(x, y) { const v = this.view; return [v.x + (x - innerWidth / 2) / v.k, v.z + (y - innerHeight / 2) / v.k]; }

    draw() {
      const c = this.canvas, dpr = Math.min(3, devicePixelRatio || 1), w = innerWidth, h = innerHeight, b = this.box;
      if (!this.view) { const p = this.me(); this.view = { x: p.x, z: p.z, k: Math.max(this._least() * 1.6, h / b.h) }; }
      this._hold();
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const g = c.getContext('2d'), k = this.view.k, [x0, y0] = this.toScreen(b.x, b.z);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = '#16120d';
      g.fillRect(0, 0, w, h);
      g.imageSmoothingQuality = 'high';
      if (this.image.complete && this.image.naturalWidth) g.drawImage(this.image, x0, y0, b.w * k, b.h * k);

      this.labels = [];
      const taken = [], free = (r) => !taken.some((t) => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]);
      const list = this.chosen && this.chosen.n ? [this.chosen].concat(this.places.filter((p) => p !== this.chosen)) : this.places;
      g.font = FONT;
      g.textAlign = 'center';
      g.lineJoin = 'round';
      for (const p of list) {
        const [x, y] = this.toScreen(p.x, p.z);
        if (x < -20 || y < 0 || x > w + 20 || y > h) continue;
        const lit = p === this.chosen, words = p.latin.toUpperCase(), half = g.measureText(words).width / 2, r = [x - half - 6, y - 9, x + half + 6, y + 10];
        if (!lit && !free(r)) { // no room for the name: a dot, if there is room for that
          if (free([x - 5, y - 5, x + 5, y + 5])) { g.fillStyle = 'rgba(244, 239, 226, 0.75)'; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
          continue;
        }
        taken.push(r);
        this.labels.push({ p, r });
        g.lineWidth = 3.5;
        g.strokeStyle = 'rgba(16, 12, 8, 0.85)';
        g.strokeText(words, x, y + 4);
        g.fillStyle = lit ? '#ffc27a' : '#f4efe2';
        g.fillText(words, x, y + 4);
      }
      if (this.chosen && !this.chosen.n) { const [x, y] = this.toScreen(this.chosen.x, this.chosen.z); g.strokeStyle = '#ffc27a'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 8, 0, 7); g.stroke(); }

      const me = this.me(), [mx, my] = this.toScreen(me.x, me.z);
      g.save();
      g.translate(mx, my);
      g.rotate(me.yaw);
      g.fillStyle = '#ff7a4d';
      g.strokeStyle = '#1a0f08';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }

    /** Opens the card below for a place, or a bare point { x, z }, or closes it. */
    choose(p) {
      this.chosen = p;
      $('mapcard').hidden = !p;
      if (!p) return;
      $('mapname').textContent = p.n ? p.latin : 'This spot';
      $('mapenglish').textContent = p.n ? p.english : '';
    }

    _tap(x, y) {
      const hit = this.labels.find(({ r }) => x > r[0] - 4 && x < r[2] + 4 && y > r[1] - 8 && y < r[3] + 8), [wx, wz] = this.toWorld(x, y), b = this.box;
      let p = hit && hit.p;
      if (!p) {
        const near = this.places.map((q) => [Math.hypot(q.x - wx, q.z - wz) - Math.min(q.half * 0.8, 60), q]).sort((a, c) => a[0] - c[0])[0];
        if (near && near[0] < 14 / this.view.k) p = near[1];
      }
      if (!p && wx > b.x && wx < b.x + b.w && wz > b.z && wz < b.z + b.h) p = { x: wx, z: wz, half: 0, n: 0 };
      this.choose(p || null);
      this.draw();
    }

    _touch() {
      const c = this.canvas, held = new Map();
      let far = 0, began = 0;
      const middle = () => { const l = [...held.values()], n = l.length; return { x: l.reduce((a, p) => a + p.x, 0) / n, y: l.reduce((a, p) => a + p.y, 0) / n, wide: n > 1 ? Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) : 0 }; };
      const zoom = (x, y, by) => { const [wx, wz] = this.toWorld(x, y), v = this.view; v.k = Math.max(this._least(), Math.min(CLOSEST, v.k * by)); v.x = wx - (x - innerWidth / 2) / v.k; v.z = wz - (y - innerHeight / 2) / v.k; };
      c.addEventListener('pointerdown', (e) => {
        try { c.setPointerCapture(e.pointerId); } catch (err) { /* a pointer that is already gone */ }
        if (!held.size) { far = 0; began = performance.now(); } else far = 99;
        held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      });
      c.addEventListener('pointermove', (e) => {
        const p = held.get(e.pointerId);
        if (!p) return;
        const was = middle();
        far += Math.hypot(e.clientX - p.x, e.clientY - p.y);
        p.x = e.clientX; p.y = e.clientY;
        const now = middle();
        this.view.x -= (now.x - was.x) / this.view.k;
        this.view.z -= (now.y - was.y) / this.view.k;
        if (was.wide && now.wide) zoom(now.x, now.y, now.wide / was.wide);
        if (far > 8) this.draw();
      });
      const lift = (e) => { if (held.delete(e.pointerId) && !held.size && e.type === 'pointerup' && far < 9 && performance.now() - began < 500) this._tap(e.clientX, e.clientY); };
      c.addEventListener('pointerup', lift);
      c.addEventListener('pointercancel', lift);
      c.addEventListener('wheel', (e) => { zoom(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); this.draw(); }, { passive: true });
    }
  };

  /** The first English name of a landmark that is one. */
  phone.english = ([latin, english]) => { const first = (english || '').split(', ')[0]; return first === latin ? '' : first; };
})(window.Rome);
