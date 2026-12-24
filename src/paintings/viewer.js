/**
 * One painting beside the city, seen from the painter's place. The view of the city has the sides of the painting (`setFrame`), its width of view and
 * its shift, so the two can be compared side by side, faded into each other or wiped. Until the city stands round the
 * place, its half is dark. The view stands still, so all that is in it is built in full (`_sharpen`), however far off; the
 * line under the buttons counts down what is still to come.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.paintings = Rome.paintings || {});
  const ui = Rome.ui;
  const NEAR = 300, PATIENCE = 12, BUDGET = 45; // m that have to be built, s that are waited, ms a frame meanwhile (as in tours/show.js)
  const ROOMS = 25; // ms a frame for what stands in the rooms of a building (world/interiors.js), for the paintings set in one
  const SHARP = 1100, MOST = 110; // m and number of chunks in the view that are built in full, the nearest first
  const REST = 400; // ms the view has to rest while it is adjusted, before the city follows
  const GAP = 14, EDGE = 18; // px
  const KEPT = 'rome.paintings.layout';
  const FITS = { spot: 'Painted from this spot', match: 'Closest match to the view', imagined: 'Imagined view, placed where it is set' };
  const EVENT = 'Painted from imagination, shown where it happened';

  class Viewer {
    constructor(mode, rec) {
      this.mode = mode;
      this.rec = rec;
      this.pose = mode.store.pose(rec);
      this.mix = 0.5; // of the painting, in the fade and the wipe
      let kept = 'side';
      try { kept = window.localStorage.getItem(KEPT) || kept; } catch (e) { /* the browser keeps nothing */ }
      this.kind = C.LAYOUTS.some((l) => l[0] === kept) ? kept : 'side';
      this.el = ui.el('div', 'pt-view');
      this.back = ui.el('div', 'pt-back'); // the wall round the two pictures: four strips, as the view of the city shows through between them
      this.strips = [0, 1, 2, 3].map(() => { const s = ui.el('i'); this.back.append(s); return s; });
      this.img = Object.assign(ui.el('img', 'pt-painting'), { src: rec.image, alt: rec.title, draggable: false });
      this.glass = ui.el('div', 'pt-glass');
      this.line = ui.el('i', 'pt-line');
      this.dark = ui.el('div', 'pt-dark', 'Building the city round the painter…');
      this.el.append(this.back, this.glass, this.dark, this.img);
      this.names = new C.Names(mode.game, this.el);
      this.el.append(this.line);
      this._foot();
      mode.root.append(this.el);
      this._mouse();
      this._size = () => this.arrange();
      window.addEventListener('resize', this._size);
      this.wait = { frames: 0, since: performance.now() };
      this.budget = mode.game.streaming.budgetMs;
      mode.game.streaming.budgetMs = BUDGET;
      this.rooms = Rome.interiors.settings.budget;
      Rome.interiors.settings.budget = ROOMS;
      this._sharpen();
      mode.light(rec.hour);
      this.arrange();
    }

    _foot() {
      const r = this.rec, foot = (this.foot = ui.el('footer', 'pt-foot')), text = ui.el('div', 'pt-text'), acts = (this.acts = ui.el('div', 'pt-acts'));
      const head = ui.el('h2', null, r.title), by = ui.el('p', 'pt-by', r.artist + (r.life ? ' (' + r.life + ')' : '') + ', ' + r.year + (r.collection ? '. ' + r.collection : ''));
      const words = ui.el('p'), other = ui.el('p');
      words.append(ui.el('b', null, (r.when ? r.when + '. ' : '') + r.place + '. '), r.shows);
      other.append(ui.el('b', null, 'The city of AD 210: '), r.differs);
      const credit = ui.el('p', 'pt-credit', (r.group === 'events' && r.fit === 'imagined' ? EVENT : FITS[r.fit]) + '. Picture: '), link = Object.assign(ui.el('a', null, 'Wikimedia Commons'), { href: r.source, target: '_blank', rel: 'noopener' });
      credit.append(link, ', ' + r.licence + '.');
      text.append(head, by, words, other, credit);
      this.layouts = ui.choice(C.LAYOUTS, (k) => this.set(k));
      this.slide = ui.slider(0, 100, 1, (v) => v + '%', (v) => { this.mix = v / 100; this.show(); });
      this.slide.el.title = 'How much of the painting is seen';
      this.line2 = ui.el('p', 'ui-note');
      const row = ui.el('div', 'ui-buttons');
      row.append(ui.button('Previous', () => this.next(-1)), ui.button('Next', () => this.next(1)), ui.button('All paintings', () => this.mode.gallery()), (this.named = ui.button('', () => this.name())), ui.button('Adjust the view', () => this.adjust(true)),
        ui.button('Walk from here', () => this.mode.leave(true)), ui.button('Close', () => this.mode.leave(), 'main'));
      this.row = row;
      this._named();
      this.count = ui.el('p', 'ui-note pt-count');
      acts.append(this.layouts.el, this.slide.el, row, this.line2, this.count);
      foot.append(text, acts);
      this.el.append(foot);
    }

    set(kind) {
      this.kind = kind;
      try { window.localStorage.setItem(KEPT, kind); } catch (e) { /* not kept */ }
      this.arrange();
    }

    /** Shows the names of the monuments, or hides them. */
    name() {
      this.names.toggle();
      this._named();
    }
    _named() { this.named.textContent = this.names.on ? 'Hide names' : 'Show names'; }

    /** The painting before or after this one, of those that can be reached. */
    next(step) {
      const all = this.mode.store.all.filter((r) => this.mode.reachable(r)), i = all.findIndex((r) => r.id === this.rec.id);
      if (all.length > 1) this.mode.view(all[(i + step + all.length) % all.length]);
    }

    /** Puts the two pictures where the layout has them. */
    arrange() {
      const W = window.innerWidth, H = window.innerHeight, foot = this.foot.offsetHeight || 150;
      const at = (this.at = C.layout(this.kind, this.rec.size, { x: EDGE, y: EDGE, w: W - 2 * EDGE, h: Math.max(80, H - foot - EDGE - 10) }, GAP)), c = at.city;
      const put = (e, r) => Object.assign(e.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
      put(this.img, at.painting);
      for (const e of [this.glass, this.dark, this.names.el]) put(e, c);
      put(this.strips[0], { x: 0, y: 0, w: W, h: c.y });
      put(this.strips[1], { x: 0, y: c.y + c.h, w: W, h: H - c.y - c.h });
      put(this.strips[2], { x: 0, y: c.y, w: c.x, h: c.h });
      put(this.strips[3], { x: c.x + c.w, y: c.y, w: W - c.x - c.w, h: c.h });
      this.mode.game.render.setFrame(c);
      this.names.rect = c;
      this.layouts.set(this.kind);
      this.slide.set(Math.round(this.mix * 100));
      this.slide.el.style.visibility = this.kind === 'side' ? 'hidden' : '';
      this.show();
    }

    /** How the painting lies over the city. */
    show() {
      const s = this.img.style, p = this.at.painting, wipe = this.kind === 'wipe';
      s.opacity = this.kind === 'fade' ? this.mix : 1;
      s.clipPath = wipe ? 'inset(0 ' + (100 - this.mix * 100) + '% 0 0)' : '';
      this.names.cover(wipe ? this.mix : 0);
      this.line.hidden = !wipe;
      if (wipe) Object.assign(this.line.style, { left: p.x + p.w * this.mix + 'px', top: p.y + 'px', height: p.h + 'px' });
    }

    /** In the wipe the line follows a drag; while adjusting, a drag turns the view (adjust.js). */
    _mouse() {
      const g = this.glass;
      const wipe = (e) => { this.mix = Math.max(0, Math.min(1, (e.clientX - this.at.painting.x) / this.at.painting.w)); this.slide.set(Math.round(this.mix * 100)); this.show(); };
      g.addEventListener('pointerdown', (e) => { if (e.button) return; g.setPointerCapture(e.pointerId); if (this.hand) this.hand.down(e); else if (this.kind === 'wipe') wipe(e); });
      g.addEventListener('pointermove', (e) => { if (!(e.buttons & 1)) return; if (this.hand) this.hand.drag(e); else if (this.kind === 'wipe') wipe(e); });
      g.addEventListener('wheel', (e) => { if (this.hand) { e.preventDefault(); this.hand.wheel(e); } }, { passive: false });
    }

    adjust(on) {
      if (on === !!this.hand) return;
      if (on) {
        if (this.kind === 'side') this.set('fade');
        this.hand = new C.Adjust(this);
      } else { this.hand.close(); this.hand = null; }
      this.foot.classList.toggle('adjusting', on);
      this.arrange();
    }

    /** Asks for every chunk in the view in full. */
    _sharpen() {
      const s = this.mode.game.streaming, plan = s.plan, p = this.pose, seen = [], reach = plan.chunkSize * Math.SQRT1_2;
      for (const chunk of plan.chunks.values()) {
        const c = plan.chunkCentre(chunk.col, chunk.row), d = s.distanceTo(chunk, p.pos[0], p.pos[2]);
        if (d > SHARP) continue;
        const wide = chunk.landmarks.reduce((m, l) => { const b = Rome.modelBox(l.modelId); return b ? Math.max(m, b.r) : m; }, reach);
        if (C.framed(p, c[0], c[1], wide)) seen.push([d, chunk.key]);
      }
      seen.sort((a, b) => a[0] - b[0]);
      s.sharpen(new Set(seen.slice(0, MOST).map((e) => e[1])));
      this.aim = JSON.stringify(p);
      this.detail = true;
    }

    /** Says how much of the view is still coarse, and goes back to building slowly once all is there. */
    _detail() {
      const now = JSON.stringify(this.pose);
      if (now !== this.aim) { // moved by hand: look again once it rests
        if (now !== this.moved) { if (this.names.spots.length || this.names.job) this.names.clear(); this.moved = now; this.rested = performance.now(); }
        else if (performance.now() - this.rested > REST) this._sharpen();
      }
      if (!this.detail) return;
      const s = this.mode.game.streaming, n = s.blunt();
      s.budgetMs = n ? BUDGET : this.budget;
      this.count.textContent = n ? 'Adding detail to the buildings, ' + n + (n === 1 ? ' block' : ' blocks') + ' to go…' : '';
      this.detail = n > 0;
      if (!n) this.names.find(this.rec.marks);
    }

    /** Before the city follows the camera: the eye of the player is the painter's. */
    frame(dt) {
      const g = this.mode.game, w = this.wait;
      if (w) {
        w.frames++;
        const s = g.streaming, built = !s._job && !s.queue.some((q) => q.d <= NEAR);
        if (w.frames > 3 && (built || performance.now() - w.since > PATIENCE * 1000)) {
          this.wait = null;
          this.dark.hidden = true;
        }
      } else { this._detail(); this.names.frame(); }
      if (this.hand) this.hand.fly(dt);
      if (Number.isFinite(this.rec.hour)) g.sky.hour = this.rec.hour; // a painting has one hour, however fast the clock runs
      this.mode.look(this.pose, this.rec.size);
    }

    key(e) {
      if (this.hand && this.hand.key(e)) return true;
      if (e.repeat) return ['Escape', 'Backspace', 'KeyB', 'Space'].includes(e.code);
      if (e.code === 'Escape' || e.code === 'Backspace') this.mode.leave();
      else if (e.code === 'KeyB') this.mode.gallery();
      else if (e.code === 'KeyN') this.name();
      else if (e.code === 'ArrowLeft') this.next(-1);
      else if (e.code === 'ArrowRight') this.next(1);
      else if (e.code === 'Space') this.set(C.LAYOUTS[(C.LAYOUTS.findIndex((l) => l[0] === this.kind) + 1) % C.LAYOUTS.length][0]);
      else return false;
      return true;
    }

    close() {
      if (this.hand) this.hand.close();
      window.removeEventListener('resize', this._size);
      this.mode.game.streaming.budgetMs = this.budget;
      this.mode.game.streaming.sharpen(null);
      Rome.interiors.settings.budget = this.rooms;
      this.mode.game.render.setFrame(null);
      this.el.remove();
    }
  }

  C.Viewer = Viewer;
})(window.Rome);
