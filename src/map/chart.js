/**
 * The city map on the screen: the drawing under it (map/ground.js) with the names of the areas, the pins of the landmarks,
 * street names, the person's own markers and the player on top. Dragging pans, the wheel zooms.
 *
 * What there is no room for is left out, the least important first (`weight`, map/places.js): a landmark goes from pin and
 * name to pin, and then to a small dot in its colour; coming nearer brings the rest. While the view moves the drawing is
 * shifted and stretched, and made again when it rests.
 */
(function (Rome) {
  'use strict';

  const atlas = Rome.atlas;
  const MARGIN = 220; // px drawn beyond each side, so that a drag has something to show
  const REST = 130; // ms without moving after which the ground is drawn again
  const LEAST = 0.1, MOST = 6; // px a metre
  const HALO = 'rgba(14, 11, 7, 0.86)', TEXT = '#f4ead2', AREA = '#ecd09c', PAPER = '#1b1813', GOLD = '#f0b35c';
  const FACE = 'system-ui, sans-serif', CAPITALS = "Cinzel, Georgia, 'Times New Roman', serif";

  const FAMOUS = 215; // the weight of a landmark that comes before the names of the areas
  const GREAT = 140; // the weight of a landmark whose name comes before the pins of the others
  const OWN = 2500; // m2; on the ground of a larger landmark the travel marker is set where one clicks, not at its door
  const SMALL = new Set(['footpath', 'vicinalis', 'angiportus']); // go without their names

  /** The places on the screen that are taken. */
  class Room {
    constructor(w, h) { this.w = w; this.h = h; this.boxes = []; }
    free(x0, y0, x1, y1) { return x0 > 2 && y0 > 2 && x1 < this.w - 2 && y1 < this.h - 2 && !this.boxes.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]); }
    take(x0, y0, x1, y1) { this.boxes.push([x0, y0, x1, y1]); }
  }

  /** `text` in lines of about the same length, no more than `most`. */
  function lines(text, most) {
    const words = text.split(' '), n = Math.min(most, Math.ceil(text.length / 13), words.length), out = [];
    let left = text.length;
    for (let i = n; i > 0 && words.length; i--) {
      let line = words.shift();
      while (words.length > i - 1 && (i === 1 || line.length + 1 + words[0].length / 2 < left / i)) line += ' ' + words.shift();
      left -= line.length;
      out.push(line);
    }
    return out;
  }

  class Chart {
    /** `on` has { hover(thing, x, y), pick(thing), mark(thing, x, z) }: a landmark, an area or null; `mark` is a click that sets or removes the travel marker, for a landmark or a point. `inset()` gives the px that the panel covers at the left, `over()` what else lies over the map. */
    constructor(canvas, options, settings, inset, over, on) {
      Object.assign(this, { canvas, options, settings, inset, over, on });
      this.plan = options.plan;
      this.ctx = canvas.getContext('2d');
      this.ground = new atlas.Ground(options.plan, options.terrain);
      this.view = null;
      this.picked = null; // the landmark or area whose card is open
      this.lit = null; // the one under the pointer
      this.shown = false;
      this.placing = false; // the next click sets the travel marker
      this.pins = []; // what was drawn: { p, x, y, r, box }
      this._base = { canvas: document.createElement('canvas'), view: null };
      this._drag = null;
      this._bind();
      if (document.fonts && document.fonts.load) document.fonts.load('500 14px Cinzel').then(() => this.redraw(), () => {});
    }

    show(sights, areas, under) {
      this.sights = sights;
      this.under = under; // drawn on the ground, without pins
      this.areas = areas;
      this.names = areas.all.slice().sort((a, b) => b.size - a.size);
      this.ground.read(areas);
      this.shown = true;
      this._size();
      if (!this.view) this.fit(); else if (!this._sees(this.options.playerAt())) this.centre();
      this._stale = true;
      this.redraw();
      this._timer = setInterval(() => this.redraw(), 250); // the player moves on
      this._read();
    }

    hide() {
      this.shown = false;
      this._drag = null;
      this._glide = null;
      clearInterval(this._timer);
      clearTimeout(this._rest);
    }

    /** Houses and monuments are read a little at a time, those near the middle of the view first. */
    _read() {
      if (this._reading) return;
      this._reading = true;
      let drawn = performance.now();
      const step = () => {
        this._reading = false;
        if (!this.shown) return;
        const v = this.view, near = (p) => Math.hypot(p.pos[0] - v.x, p.pos[1] - v.z);
        if (!this._queue || this._queue.of !== this.sights) this._queue = { of: this.sights, list: this.under.concat(this.sights).sort((a, b) => near(a) - near(b)) };
        const more = atlas.roofs.work(this._queue.list, 14) || this.ground.work(14);
        if (!more || performance.now() - drawn > 700) { drawn = performance.now(); this._stale = true; this.redraw(); }
        if (more) { this._reading = true; setTimeout(step, 4); }
      };
      setTimeout(step, 30);
    }

    // ---------------------------------------------------------------- the view

    toScreen(x, z) { const v = this.view; return [(x - v.x) * v.scale + this.mid, (z - v.z) * v.scale + this.h / 2]; }

    toPlan(sx, sy) { const v = this.view; return [(sx - this.mid) / v.scale + v.x, (sy - this.h / 2) / v.scale + v.z]; }

    _sees(p) { const s = this.toScreen(p.x, p.z); return s[0] > this.inset() && s[1] > 0 && s[0] < this.w && s[1] < this.h; }

    _size() {
      const c = this.canvas, dpr = window.devicePixelRatio || 1;
      this.w = c.clientWidth || 800;
      this.h = c.clientHeight || 600;
      this.dpr = dpr;
      this.mid = (this.w + this.inset()) / 2; // the middle of what the panel leaves free
      const w = Math.round(this.w * dpr), h = Math.round(this.h * dpr);
      if (c.width === w && c.height === h) return;
      c.width = w;
      c.height = h;
      this._stale = true;
    }

    /** All of the box [x0, z0, x1, z1] in the free part of the screen, but not nearer than `most`. */
    frame(box, most, glide) {
      const w = this.w - this.inset() - 60, h = this.h - 90;
      const to = { x: (box[0] + box[2]) / 2, z: (box[1] + box[3]) / 2, scale: Math.max(LEAST, Math.min(most || MOST, w / Math.max(1, box[2] - box[0]), h / Math.max(1, box[3] - box[1]))) };
      if (glide && this.view) this._fly(to); else { this.view = to; this._moved(); }
    }

    fit(glide) { const b = this.plan.area || this.plan.config.bounds; this.frame([b.minX, b.minZ, b.maxX, b.maxZ], 1, glide); }

    centre(glide) {
      const p = this.options.playerAt(), to = { x: p.x, z: p.z, scale: Math.max(this.view ? this.view.scale : 0, 0.8) };
      if (glide) this._fly(to); else { this.view = to; this._moved(); }
    }

    /** Goes to a landmark or an area and marks it. */
    goTo(thing) {
      if (thing.area) this.frame(thing.box, 2.2, true);
      else { const r = Math.max(70, Math.hypot(...thing.half) * 2.4); this.frame([thing.pos[0] - r, thing.pos[1] - r, thing.pos[0] + r, thing.pos[1] + r], 2.6, true); }
    }

    _fly(to) {
      const from = Object.assign({}, this.view), t0 = performance.now(), ms = 420;
      const glide = (this._glide = () => {
        if (this._glide !== glide || !this.shown) return;
        const t = Math.min(1, (performance.now() - t0) / ms), e = t * t * (3 - 2 * t), s = from.scale * Math.pow(to.scale / from.scale, e);
        const far = Math.abs(to.scale / from.scale - 1) < 0.01 ? e : (1 / from.scale - 1 / s) / (1 / from.scale - 1 / to.scale); // the target keeps to a straight line on the screen
        this.view = { x: from.x + (to.x - from.x) * far, z: from.z + (to.z - from.z) * far, scale: s };
        this._moved();
        if (t < 1) requestAnimationFrame(glide); else this._glide = null;
      });
      glide();
    }

    zoomAt(sx, sy, factor) {
      const v = this.view, p = this.toPlan(sx, sy);
      this._glide = null;
      v.scale = Math.min(MOST, Math.max(LEAST, v.scale * factor));
      v.x = p[0] - (sx - this.mid) / v.scale;
      v.z = p[1] - (sy - this.h / 2) / v.scale;
      this._moved();
    }

    zoom(factor) { this.zoomAt(this.mid, this.h / 2, factor); }

    _moved() {
      const b = this.plan.config.bounds, v = this.view;
      v.x = Math.max(b.minX, Math.min(b.maxX, v.x));
      v.z = Math.max(b.minZ, Math.min(b.maxZ, v.z));
      clearTimeout(this._rest);
      this._rest = setTimeout(() => { this._stale = true; this.redraw(); }, REST);
      this.redraw();
    }

    _bind() {
      const c = this.canvas, at = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      c.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || !this.view) return;
        c.setPointerCapture(e.pointerId);
        this._glide = null;
        this._drag = { x: e.clientX, y: e.clientY, far: 0 };
      });
      c.addEventListener('pointermove', (e) => {
        if (!this.shown || !this.view) return;
        const d = this._drag, [x, y] = at(e);
        if (d) {
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          d.far += Math.abs(dx) + Math.abs(dy);
          if (d.far < 5) return;
          this.view.x -= dx / this.view.scale;
          this.view.z -= dy / this.view.scale;
          d.x = e.clientX;
          d.y = e.clientY;
          c.classList.add('dragged');
          this._light(null);
          this._moved();
          return;
        }
        this._light(this.thingAt(x, y), x, y);
      });
      const end = (e) => {
        const d = this._drag;
        this._drag = null;
        c.classList.remove('dragged');
        if (d && d.far < 5 && e.type === 'pointerup') { if (this.placing) this._mark(...at(e)); else this.on.pick(this.thingAt(...at(e))); }
      };
      c.addEventListener('pointerup', end);
      c.addEventListener('pointercancel', end);
      c.addEventListener('contextmenu', (e) => { e.preventDefault(); if (this.shown && this.view) this._mark(...at(e)); });
      c.addEventListener('pointerleave', () => this._light(null));
      c.addEventListener('dblclick', (e) => { const [x, y] = at(e); this.zoomAt(x, y, 1.8); });
      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (this.view) this.zoomAt(...at(e), Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)));
      }, { passive: false });
      window.addEventListener('resize', () => { if (this.shown) this.redraw(); });
    }

    _light(thing, x, y) {
      if (thing !== this.lit) { this.lit = thing; this.canvas.classList.toggle('over', !!thing); this.redraw(); }
      this.on.hover(thing, x, y);
    }

    /** The travel marker at a point of the screen: on the flag it is taken away; on a pin, a name or a smaller building it is for that landmark; else for the point itself. */
    _mark(sx, sy) {
      const set = this.options.travelMark.place, f = set && this.toScreen(...set.at);
      if (f && Math.abs(sx - f[0]) < 15 && sy > f[1] - 38 && sy < f[1] + 5) { this.on.mark(null); return; }
      const p = this._pinAt(sx, sy) || this._under(sx, sy), small = p && (p.kind === 'marks' || p === this._pinAt(sx, sy) || p.half[0] * p.half[1] * 4 < OWN);
      this.on.mark(small ? p : null, ...this.toPlan(sx, sy));
    }

    _pinAt(sx, sy) {
      for (let i = this.pins.length - 1; i >= 0; i--) {
        const q = this.pins[i], b = q.box;
        if (Math.hypot(sx - q.x, sy - q.y) < q.r + 2 || (b && sx > b[0] && sx < b[2] && sy > b[1] && sy < b[3])) return q.p;
      }
      return null;
    }

    /** The smallest monument on whose ground a point of the screen lies. */
    _under(sx, sy) {
      const [x, z] = this.toPlan(sx, sy), under = this.sights.filter((p) => p.kind === 'landmarks' && this.wants(p) && atlas.covers(p, x, z));
      return under.length ? under.reduce((a, b) => (a.half[0] * a.half[1] < b.half[0] * b.half[1] ? a : b)) : null;
    }

    /** What is at a point of the screen: a pin or its name, a monument, else the area. */
    thingAt(sx, sy) { return this._pinAt(sx, sy) || this._under(sx, sy) || this.areas.at(...this.toPlan(sx, sy)); }

    /** Whether the kind of a landmark is switched on. The one that is picked always shows. */
    wants(p) { return p === this.picked || !this.settings.off.includes(p.group); }

    // ---------------------------------------------------------------- drawing

    redraw() {
      if (!this.shown || this._queued) return;
      this._queued = true;
      requestAnimationFrame(() => { this._queued = false; if (this.shown) this._draw(); });
    }

    /** The ground has to be drawn anew: a layer was switched. */
    renew() { this._stale = true; this.redraw(); }

    _draw() {
      this._size();
      const ctx = this.ctx, v = this.view, base = this._base, dpr = this.dpr;
      if (this._stale || !base.view) {
        this._stale = false;
        const w = Math.round((this.w + MARGIN * 2) * dpr), h = Math.round((this.h + MARGIN * 2) * dpr);
        if (base.canvas.width !== w || base.canvas.height !== h) { base.canvas.width = w; base.canvas.height = h; }
        const x = v.x + (this.w / 2 - this.mid) / v.scale; // the middle of the canvas
        base.view = { x, z: v.z, scale: v.scale };
        this.ground.draw(base.canvas, base.view, dpr, this.under.concat(this.sights), this.settings);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, this.w, this.h);
      const s = this.toScreen(base.view.x, base.view.z), k = v.scale / base.view.scale, w = (this.w + MARGIN * 2) * k, h = (this.h + MARGIN * 2) * k;
      ctx.drawImage(base.canvas, s[0] - w / 2, s[1] - h / 2, w, h);
      this._limit(ctx);
      if (this.lit && this.lit !== this.picked) this._outline(ctx, this.lit, 1.6, 'rgba(255, 236, 196, 0.09)');
      if (this.picked) this._outline(ctx, this.picked, 3, 'rgba(255, 236, 196, 0.15)');

      const room = new Room(this.w, this.h);
      this.pins = [];
      this._titles = []; // where the names of the areas stand
      room.take(0, this.h - 40, this.inset() + 200, this.h); // the scale
      for (const c of this.over()) if (!c.hidden) room.take(c.offsetLeft - 4, c.offsetTop - 4, c.offsetLeft + c.offsetWidth + 4, c.offsetTop + c.offsetHeight + 4);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      const you = this.options.playerAt(), at = this.toScreen(you.x, you.z);
      room.take(at[0] - 13, at[1] - 13, at[0] + 13, at[1] + 13);
      const goal = this.options.travelMark.place, flag = goal && this.toScreen(...goal.at);
      if (flag) room.take(flag[0] - 15, flag[1] - 54, flag[0] + 15, flag[1]);
      if (flag) this._way(ctx, at, flag);
      // From afar the names of the areas come before all but the most famous landmarks; nearer by they have room to move, and every pin goes before them.
      const names = () => { if (this.settings.areas) this._areaNames(ctx, room, 'quarter'); }, near = v.scale > 0.5;
      const held = (p) => p === this.picked || p === this.lit || p.weight > FAMOUS;
      const pinned = this._pins(ctx, room, near ? () => true : held);
      names();
      if (!near) pinned.push(...this._pins(ctx, room, (p) => !held(p)));
      this._pinNames(ctx, room, pinned);
      this._areaNames(ctx, room, 'ground');
      this._river(ctx, room);
      if (v.scale > 0.75) this._streetNames(ctx, room);
      if (flag) this._goal(ctx, flag, Math.hypot(goal.at[0] - you.x, goal.at[1] - you.z));
      this._player(ctx, at, you.yaw);
      this._scale(ctx);
    }

    /** With a part of the city chosen: what is not built lies under a veil. */
    _limit(ctx) {
      if (!this.plan.limit) return;
      const c = this.plan.config, b = c.bounds, g = Rome.mapGrid.grid(c), at = (i, j) => this.toScreen(g.minX + i * g.size, g.minZ + j * g.size).map(Math.round);
      Rome.cityMap.veil(ctx, g, new Set(this.plan.squares), at, [this.toScreen(b.minX, b.minZ), this.toScreen(b.maxX, b.maxZ)], 'rgba(12, 10, 7, 0.62)', '#a08a5e', 2);
    }

    _outline(ctx, thing, width, fill) {
      if (!thing.area && this._halo(ctx, thing, width)) return;
      ctx.beginPath();
      const rings = thing.area ? thing.rings : [Rome.geom.turnedRect(thing.pos, thing.half[0] * 2 + 4, thing.half[1] * 2 + 4, (thing.turn * 180) / Math.PI)];
      for (const r of rings) { r.forEach((p, i) => { const s = this.toScreen(p[0], p[1]); if (i) ctx.lineTo(...s); else ctx.moveTo(...s); }); ctx.closePath(); }
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = HALO;
      ctx.lineWidth = width + 2;
      ctx.stroke();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    /** A line round a monument along its walls: its shape in one colour, moved a little to every side, and the monument over it. */
    _halo(ctx, p, width) {
      const pic = p.kind === 'landmarks' && atlas.roofs.get(p.rec), k = this.view.scale;
      if (!pic) return false;
      const w = (pic.canvas.width / pic.k) * k, h = (pic.canvas.height / pic.k) * k, s = this.toScreen(p.pos[0], p.pos[1]), shape = atlas.roofs.shape(pic);
      ctx.save();
      ctx.translate(s[0], s[1]);
      ctx.rotate(p.turn);
      for (let i = 0; i < 16; i++) ctx.drawImage(shape, pic.box.x0 * k + Math.cos((i * Math.PI) / 8) * width, pic.box.z0 * k + Math.sin((i * Math.PI) / 8) * width, w, h);
      ctx.drawImage(pic.canvas, pic.box.x0 * k, pic.box.z0 * k, w, h);
      ctx.restore();
      return true;
    }

    _write(ctx, text, x, y, colour, halo) {
      ctx.strokeStyle = HALO;
      ctx.lineWidth = halo || 3.2;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = colour;
      ctx.fillText(text, x, y);
    }

    /** The names of the quarters in capitals, or those of the squares and gardens (`ground`). A name keeps its place while that is on the screen. */
    _areaNames(ctx, room, what) {
      const scale = this.view.scale, quarter = what === 'quarter', left = this.inset();
      for (const a of this.names) {
        if ((a.sort === 'quarter') !== quarter) continue;
        const wide = Math.sqrt(a.size) * scale, held = a === this.picked || a === this.lit;
        if (wide < (quarter ? 46 : 60) && !held) continue;
        if (!quarter && this.pins.some((q) => q.box && Rome.places.fold(q.p.name) === Rome.places.fold(a.name))) continue; // the forum and its square
        const size = quarter ? Math.max(11.5, Math.min(23, 7 + wide * 0.032)) : 11.5, text = quarter ? a.name.toUpperCase() : a.name;
        ctx.font = quarter ? '500 ' + size + 'px ' + CAPITALS : 'italic 600 ' + size + 'px Georgia, "Times New Roman", serif';
        if ('letterSpacing' in ctx) ctx.letterSpacing = quarter ? (size * 0.07).toFixed(1) + 'px' : '0px';
        const rows = lines(text, 3), w = Math.max(...rows.map((r) => ctx.measureText(r).width)) / 2 + 3, high = size * 1.12, h = (rows.length * high) / 2 + 1;
        const fits = (p) => { const s = this.toScreen(p[0], p[1]); return s[0] - w > left && room.free(s[0] - w, s[1] - h, s[0] + w, s[1] + h) ? s : null; };
        let s = a.named && a.namedAt === scale && fits(a.named);
        if (!s) {
          let best = -Infinity;
          for (const c of a.cells) { // deep inside the area, and near its middle when that is no worse
            const good = Math.min(c[2] * scale, w * 1.2) - Math.hypot(c[0] - a.pos[0], c[1] - a.pos[1]) * scale * 0.05;
            if (good <= best) continue;
            const at = fits(c);
            if (at) { best = good; s = at; a.named = c; a.namedAt = scale; }
          }
        }
        if (s) {
          room.take(s[0] - w, s[1] - h, s[0] + w, s[1] + h);
          this._titles.push(room.boxes[room.boxes.length - 1]);
          ctx.globalAlpha = quarter && !held ? 0.92 : 1;
          rows.forEach((r, i) => this._write(ctx, r, s[0], s[1] + (i - (rows.length - 1) / 2) * high, quarter ? AREA : a.sort === 'open' ? '#b9cf96' : '#dcc9a2', quarter ? 4 : 3));
          ctx.globalAlpha = 1;
        }
      }
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }

    /** Finds room for the pins of the landmarks that pass `test` and draws the dots of those that have none. Returns the others, for `_pinNames`. */
    _pins(ctx, room, test) {
      const first = (p) => (p === this.picked ? 2 : p === this.lit ? 1 : 0);
      const list = this.sights.filter((p) => this.wants(p) && test(p)).map((p) => ({ p, s: this.toScreen(p.pos[0], p.pos[1]) })).filter(({ s }) => s[0] > -30 && s[1] > -30 && s[0] < this.w + 30 && s[1] < this.h + 30);
      list.sort((a, b) => first(b.p) - first(a.p) || b.p.weight - a.p.weight);
      const r = this._pinSize(), later = [], dots = [];
      for (const q of list) {
        const [x, y] = q.s, own = q.p.kind === 'marks', e = own ? 9 : r - 1;
        if (!first(q.p) && !own && !(x < 4 || y < 4 || x > this.w - 4 || y > this.h - 4) && room.boxes.some((b) => x - e < b[2] && x + e > b[0] && y - e < b[3] && y + e > b[1])) { dots.push(q); continue; }
        if (own) room.take(x - 11, y - 28, x + 11, y); else room.take(x - e, y - e, x + e, y + e);
        if (first(q.p) || q.p.weight > GREAT) q.name = this._nameSpot(ctx, room, q, r); // the name of a great one goes before the pins of the small
        later.push(q);
      }
      for (const { p, s } of dots) {
        if (this._titles.some((b) => s[0] > b[0] && s[0] < b[2] && s[1] > b[1] && s[1] < b[3])) continue; // it would blot the name of an area
        ctx.beginPath();
        ctx.arc(s[0], s[1], 3.4, 0, 7);
        ctx.fillStyle = Rome.icons.colour(p.icon);
        ctx.fill();
        ctx.strokeStyle = HALO;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        this.pins.push({ p, x: s[0], y: s[1], r: 4.5, box: null });
      }
      return later;
    }

    _pinSize() { return Math.max(8.5, Math.min(13, 7.5 + this.view.scale * 4)); }

    /** Takes room for the name of a landmark: under its pin, at the right, at the left or over it. Null if there is none. */
    _nameSpot(ctx, room, { p, s }, r) {
      const own = p.kind === 'marks', held = p === this.picked || p === this.lit, [x, y] = s, text = this.settings.english ? atlas.english(p) : p.name;
      const size = held || p.weight > 150 ? 13 : p.weight > 90 ? 12 : 11, R = held ? r + 3 : r, font = '600 ' + size + 'px ' + FACE;
      ctx.font = font;
      const rows = lines(text, text.length > 20 ? 2 : 1), w = Math.max(...rows.map((t) => ctx.measureText(t).width)), high = size * 1.15, h = rows.length * high;
      const up = own ? 28 : R, down = own ? 0 : R, side = own ? y - 16 : y;
      const spots = [[x, y + down + 2 + h / 2], [x + R + 4 + w / 2, side], [x - R - 4 - w / 2, side], [x, y - up - 2 - h / 2]];
      const free = spots.find(([a, b]) => a - w / 2 > this.inset() && room.free(a - w / 2 - 2, b - h / 2, a + w / 2 + 2, b + h / 2)) || (held && spots[0]);
      if (!free) return null;
      const box = [free[0] - w / 2 - 2, free[1] - h / 2, free[0] + w / 2 + 2, free[1] + h / 2];
      room.take(...box);
      return { rows, font, high, x: free[0], y: free[1], box };
    }

    /** The pins with their names. */
    _pinNames(ctx, room, later) {
      const r = this._pinSize();
      for (const { p, s, name } of later) {
        const own = p.kind === 'marks', held = p === this.picked || p === this.lit, [x, y] = s, R = held ? r + 3 : r;
        const label = name || this._nameSpot(ctx, room, { p, s }, r);
        this._pin(ctx, p, x, y, R, held);
        if (label) {
          ctx.font = label.font;
          label.rows.forEach((t, i) => this._write(ctx, t, label.x, label.y + (i - (label.rows.length - 1) / 2) * label.high, TEXT));
        }
        this.pins.push({ p, x, y: own ? y - 16 : y, r: own ? 13 : R, box: label && label.box });
      }
    }

    _pin(ctx, p, x, y, r, held) {
      if (p.kind === 'marks') { const w = 24, h = (w * Rome.icons.H) / Rome.icons.W; ctx.drawImage(Rome.icons.sprite('marker'), x - w / 2, y - h, w, h); return; }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fillStyle = Rome.icons.colour(p.icon);
      ctx.fill();
      ctx.strokeStyle = held ? '#ffffff' : p.special ? '#ffd873' : 'rgba(255, 250, 235, 0.8)';
      ctx.lineWidth = held || p.special ? 2.4 : 1.5;
      ctx.stroke();
      const img = this._glyph(p.icon), s = r * 1.35;
      if (img.complete && img.naturalWidth) ctx.drawImage(img, x - s / 2, y - s / 2, s, s);
    }

    _glyph(icon) {
      if (!this._glyphs) this._glyphs = new Map();
      if (!this._glyphs.has(icon)) { const img = new Image(); img.onload = () => this.redraw(); img.src = Rome.icons.glyphUrl(icon); this._glyphs.set(icon, img); }
      return this._glyphs.get(icon);
    }

    /** `text` on a line of the plan, turned as it runs at `d` metres along. False if it bends too much there or there is no room. */
    _along(ctx, room, pts, d, text, colour, lift) {
      const w = ctx.measureText(text).width, half = (w / 2 + 4) / this.view.scale, a = this.toScreen(...Rome.geom.pointAlong(pts, d - half)), b = this.toScreen(...Rome.geom.pointAlong(pts, d + half)), m = this.toScreen(...Rome.geom.pointAlong(pts, d));
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < w * 0.97) return false;
      let turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (Math.abs(turn) > Math.PI / 2 + 0.01) turn += Math.PI;
      const c = Math.cos(turn), s = Math.sin(turn), n = Math.max(2, Math.ceil(w / 14)), boxes = [];
      for (let i = 0; i <= n; i++) { const t = (i / n - 0.5) * w; boxes.push([m[0] + c * t - 6, m[1] + s * t - 6, m[0] + c * t + 6, m[1] + s * t + 6]); }
      if (!boxes.every((q) => q[0] > this.inset() && room.free(...q))) return false;
      for (const q of boxes) room.take(...q);
      ctx.save();
      ctx.translate(m[0], m[1]);
      ctx.rotate(turn);
      this._write(ctx, text, 0, lift || 0, colour, 3);
      ctx.restore();
      return true;
    }

    /** Street names, one for each street that is on the screen, those of the great roads first. */
    _streetNames(ctx, room) {
      if (!this._streets || this._streets.of !== this.areas) {
        const list = this.plan.records('streets').filter((r) => r.name && Array.isArray(r.points) && r.points.length > 1 && r.points.every(Rome.schema.isPoint) && !Rome.roadkinds.of(r.kind).unseen && !SMALL.has(r.kind));
        this._streets = { of: this.areas, list: list.map((r) => ({ r, name: r.name, english: (r.english || '').split(',')[0].trim() || r.name, long: Rome.geom.pathLength(r.points) })).sort((a, b) => (b.r.width || 0) - (a.r.width || 0) || b.long - a.long) };
      }
      const done = new Set();
      ctx.font = 'italic 11.5px Georgia, "Times New Roman", serif';
      for (const s of this._streets.list) {
        const text = this.settings.english ? s.english : s.name;
        if (done.has(text)) continue;
        for (const t of [0.5, 0.3, 0.7, 0.15, 0.85]) {
          const p = this.toScreen(...Rome.geom.pointAlong(s.r.points, s.long * t));
          if (p[0] < this.inset() || p[0] > this.w || p[1] < 0 || p[1] > this.h || s.long * this.view.scale < 60) continue;
          if (this._along(ctx, room, s.r.points, s.long * t, text, '#cdbb94')) { done.add(text); break; }
        }
      }
    }

    /** The name of the river along its reaches, again and again. */
    _river(ctx, room) {
      const reaches = this.plan.records('waters').filter((r) => r.type === 'river' && r.name && (r.state || 'open') === 'open' && Array.isArray(r.polygon) && r.polygon.length > 2);
      const name = reaches.length && reaches[0].name, same = reaches.filter((r) => r.name === name), line = same.map((r) => Rome.geom.centroid(r.polygon));
      if (line.length < 2) return;
      const long = Rome.geom.pathLength(line), gap = 620 / this.view.scale, text = this.settings.english ? ((same.find((r) => r.english) || {}).english || name).split(',')[0] : name;
      ctx.font = 'italic 600 ' + Math.max(12, Math.min(20, 9 + this.view.scale * 12)) + 'px Georgia, "Times New Roman", serif';
      for (let d = gap / 4; d < long; d += gap) for (const e of [0, 0.12, -0.12, 0.24]) if (this._along(ctx, room, line, Math.max(0, Math.min(long, d + e * gap)), text, '#8fc0d2')) break;
    }

    /** A dashed line from the player to the travel marker. */
    _way(ctx, from, s) {
      ctx.beginPath();
      ctx.moveTo(...from);
      ctx.lineTo(...s);
      ctx.strokeStyle = HALO;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.setLineDash([9, 6]);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    /** The travel marker: a flag, and how far it is. */
    _goal(ctx, s, far) {
      const icon = Rome.icons.sprite('travel'), w = 32, h = (w * Rome.icons.H) / Rome.icons.W;
      ctx.drawImage(icon, s[0] - w / 2, s[1] - h, w, h);
      ctx.font = '700 12px ' + FACE;
      this._write(ctx, far < 995 ? Math.round(far / 10) * 10 + ' m' : (far / 1000).toFixed(1) + ' km', s[0], s[1] - h - 8, GOLD);
    }

    _player(ctx, s, yaw) {
      ctx.beginPath();
      ctx.arc(s[0], s[1], 17, 0, 7);
      ctx.fillStyle = 'rgba(232, 65, 44, 0.2)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      Rome.mapStyle.drawPlayer(ctx, s[0], s[1], yaw, 1.45);
    }

    _scale(ctx) {
      const m = [10, 20, 50, 100, 200, 500, 1000, 2000].find((q) => q * this.view.scale >= 70) || 5000, w = m * this.view.scale, x = this.inset() + 18, y = this.h - 16;
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y - 5);
      ctx.strokeStyle = HALO;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.strokeStyle = TEXT;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = '600 11.5px ' + FACE;
      this._write(ctx, m >= 1000 ? m / 1000 + ' km' : m + ' m', x + w / 2, y - 10, TEXT);
    }
  }

  atlas.Chart = Chart;
})(window.Rome);
