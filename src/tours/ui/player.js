/**
 * Watching a tour: the picture with its words, and a bar with the controls that goes away while nobody moves the mouse. Dragging looks round;
 * let go, the view turns back to where the tour looks.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.tours = Rome.tours || {});
  const ui = Rome.ui, M = C.model;
  const REST = 2.6; // s without the mouse after which the bar goes
  const CALM = 2; // s from the first picture in which the mouse does not bring the bar: a hand that still leaves the Start button would spoil a recording
  const LOOK = 0.0032; // radians a pixel
  const BACK = 1.6; // 1/s with which the view turns back
  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
  const VOICE = 'rome.tours.voice';
  const ICONS = { play: 'M7 4l13 8-13 8z', pause: 'M6 4h4v16H6zM14 4h4v16h-4z', back: 'M18 5v14l-10-7zM5 5h2.5v14H5z', next: 'M6 5v14l10-7zM16.5 5H19v14h-2.5z' };
  const icon = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[name] + '"/></svg>';

  class Player {
    constructor(mode, tour, from, back, scene) {
      this.mode = mode;
      this.tour = tour;
      this.out = back || (() => mode.menu());
      this.back = back;
      this.scene = scene || null; // it is shown as a scene: nobody steers it
      const el = (this.el = ui.el('div', 'tour-player'));
      this._clear();
      mode.root.append(el);
      this.glass = ui.el('div', 'tour-glass'); // takes the mouse, so that the city does not
      el.append(this.glass);
      const show = (this.show = new C.Show(mode.game, el));
      const brand = ui.el('div', 'tour-brand');
      brand.append(Object.assign(ui.el('img'), { src: 'src/tours/logo.png', alt: '' }), ui.el('span', null, 'OpenRome'));
      el.append(brand);
      this.chapters = M.chapters(tour, !!Rome.flats);
      this._bar();
      this._mouse();
      if (scene) this._asScene();
      show.use(tour);
      mode.speech(!!tour.speech);
      show.onEnd = () => this._end();
      show.onText = (i) => this._read(i);
      show.onSeek = () => { this._quiet(); this._reading = null; };
      show.halt = (t) => !!this._reading && t >= M.end(this._reading) - 0.05 && window.speechSynthesis.speaking;
      show.tune();
      show.t = from || 0;
      show.hold();
      show.play(true);
    }

    /** A scene is no tour that one steers: no bar and no sign, only how to pass it over. */
    _asScene() {
      this.bar.remove();
      this.el.querySelector('.tour-brand').remove();
      this.el.append(ui.el('div', 'tour-skip', 'Enter to skip'));
    }

    // ---------------------------------------------------------------- the bar

    _bar() {
      const bar = (this.bar = ui.el('div', 'tour-bar')), b = (name, title, run) => { const e = ui.button('', run); e.innerHTML = icon(name); e.title = title; e.setAttribute('aria-label', title); return e; };
      this.playButton = b('pause', 'Pause (Space)', () => this.toggle());
      this.line = ui.el('div', 'tour-line');
      this.fill = ui.el('i');
      this.line.append(this.fill);
      const length = M.lengthOf(this.tour) || 1;
      for (const c of this.chapters) { const m = ui.el('u'); m.style.left = (c.t / length) * 100 + '%'; m.title = c.title; this.line.append(m); }
      this.tip = ui.el('span', 'tour-tip');
      this.tip.hidden = true;
      this.line.append(this.tip);
      const at = (e) => { const r = this.line.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * length; };
      this.line.addEventListener('pointerdown', (e) => { this.line.setPointerCapture(e.pointerId); this._go(at(e)); });
      this.line.addEventListener('pointermove', (e) => {
        const t = at(e), c = this.chapters.filter((k) => k.t <= t + 0.01).pop();
        this.tip.hidden = false;
        this.tip.textContent = M.clock(t) + (c ? '  ' + c.title : '');
        this.tip.style.left = (t / length) * 100 + '%';
        if (e.buttons & 1) this._go(t);
      });
      this.line.addEventListener('pointerleave', () => { this.tip.hidden = true; });
      this.time = ui.el('span', 'tour-time');
      this.speed = ui.menu(SPEEDS.map((v) => [String(v), v + '×']), (v) => { this.show.speed = +v; });
      this.speed.set('1');
      this.speed.el.title = 'Speed';
      bar.append(b('back', 'Previous chapter (left arrow)', () => this.skip(-1)), this.playButton, b('next', 'Next chapter (right arrow)', () => this.skip(1)), this.line, this.time, this.speed.el);
      this._voice(bar);
      if (Rome.ui.openSound) bar.append(ui.button('Sound', () => Rome.ui.openSound()));
      bar.append(ui.button(this.back ? 'Back to the editor' : 'End tour', () => this.out()));
      this.el.append(bar);
    }

    /** Reading aloud, where the browser has an English voice. */
    _voice(bar) {
      const talk = window.speechSynthesis;
      this.aloud = false;
      if (!talk) return;
      const button = ui.button('Read aloud', () => {
        this.aloud = !this.aloud;
        try { window.localStorage.setItem(VOICE, this.aloud ? '1' : ''); } catch (e) { /* not essential */ }
        button.classList.toggle('on', this.aloud);
        if (this.aloud) this._read(this.show.textAt(this.show.t)); else this._quiet();
      });
      const find = (this._voices = () => {
        this.voice = talk.getVoices().filter((v) => /^en/i.test(v.lang)).sort((a, b) => /GB/.test(b.lang) - /GB/.test(a.lang))[0] || null;
        button.hidden = !this.voice;
        if (this.voice && this.aloud === false) { try { this.aloud = !!window.localStorage.getItem(VOICE); } catch (e) { /* none */ } button.classList.toggle('on', this.aloud); }
      });
      find();
      talk.addEventListener('voiceschanged', find);
      bar.append(button);
    }

    _read(i) {
      if (!this.aloud || !this.voice || !this.show.playing || (i && i === this._reading)) return;
      this._quiet();
      this._reading = i;
      if (!i) return;
      const u = new SpeechSynthesisUtterance([i.title, i.text].filter(Boolean).join('. '));
      u.voice = this.voice;
      u.lang = this.voice.lang;
      u.rate = Math.min(1.4, this.show.speed);
      window.speechSynthesis.speak(u);
    }

    _quiet() { if (window.speechSynthesis && window.speechSynthesis.speaking) window.speechSynthesis.cancel(); }

    // ---------------------------------------------------------------- the mouse

    _mouse() {
      this.el.addEventListener('pointermove', (e) => { // the browser also sends one when something appears under a mouse that lies still
        const at = e.screenX + ' ' + e.screenY;
        if (this._lay && at !== this._lay && this.calm <= 0) this.idle = 0;
        this._lay = at;
      });
      this.glass.addEventListener('pointerdown', (e) => { this.glass.setPointerCapture(e.pointerId); this.held = true; this.moved = 0; });
      this.glass.addEventListener('pointermove', (e) => {
        if (!e.buttons) this.held = false; // let go outside the window
        if (!this.held) return;
        const l = this.show.look, [x, y] = this.show.game.input.moved(e);
        this.moved += Math.abs(x) + Math.abs(y);
        l[0] -= x * LOOK;
        l[1] = Math.max(-1.2, Math.min(1.2, l[1] + y * LOOK));
      });
      const up = (e) => { if (this.held && this.moved < 5 * this.show.game.input.sensitivity && e.type === 'pointerup') this.toggle(); this.held = false; };
      this.glass.addEventListener('pointerup', up);
      this.glass.addEventListener('pointercancel', up);
      this.glass.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // ---------------------------------------------------------------- playing

    _go(t) { if (this.card) this._again(t); else this.show.seek(t, true); this.idle = 0; }

    toggle() {
      if (this.scene) return;
      if (this.card) { this._again(0); return; }
      this.show.play(!this.show.playing);
      if (window.speechSynthesis) { if (this.show.playing) window.speechSynthesis.resume(); else window.speechSynthesis.pause(); }
      this.idle = 0;
    }

    skip(by) {
      const t = this.show.t, at = [0].concat(this.chapters.map((c) => c.t)), to = by > 0 ? at.find((v) => v > t + 0.05) : at.filter((v) => v < t - 2).pop();
      if (to === undefined && by > 0) return;
      this._go(to || 0);
    }

    _again(t) {
      this.card.remove();
      this.card = null;
      this._clear();
      this.show.seek(t, true);
      this.show.play(true);
    }

    /** A tour begins with nothing over the picture: the bar waits until it is asked for. */
    _clear() {
      this.idle = REST;
      this.calm = CALM;
      this.el.classList.add('idle');
    }

    _end() {
      this._quiet();
      if (this.scene) { this.over = true; return; } // left in the next frame, not in the middle of this one
      const card = (this.card = ui.el('div', 'tours-card tour-end')), acts = ui.el('div', 'ui-buttons');
      if (this.back) acts.append(ui.button('Watch again', () => this._again(0)), ui.button('Back to the editor', () => this.out(), 'main'));
      else acts.append(ui.button('Watch again', () => this._again(0), 'main'), ui.button('Explore from here', () => this.mode.leave(true)), ui.button('Back to where I was', () => this.mode.leave()), ui.button('Other tours', () => this.mode.menu()));
      card.append(ui.el('h2', null, this.tour.name.toUpperCase()), ui.el('p', null, 'The tour ends here.'), acts);
      this.el.append(card);
    }

    // ---------------------------------------------------------------- each frame

    frame(dt) {
      if (this.over) { this.out(); return; }
      const s = this.show, k = this.held ? 0 : Math.min(1, dt * BACK);
      s.look[0] -= s.look[0] * k;
      s.look[1] -= s.look[1] * k;
      s.drive(dt);
      if (this.scene && !s.wait) this.scene.onTime(s.t);
      this.idle += dt;
      if (!s.wait) this.calm -= dt; // not while it is still dark
      const awake = (this.awake = !s.playing || this.idle < REST || (this.awake && this.bar.matches(':hover'))); // not while a new place is being built: the bar would come up at each cut
      this.el.classList.toggle('idle', !awake);
      this.fill.style.width = (s.t / (s.length || 1)) * 100 + '%';
      const time = M.clock(s.t) + ' / ' + M.clock(s.length);
      if (this.time.textContent !== time) this.time.textContent = time;
      if (this._drawn !== s.playing) { this._drawn = s.playing; this.playButton.innerHTML = icon(s.playing ? 'pause' : 'play'); this.playButton.title = s.playing ? 'Pause (Space)' : 'Play (Space)'; }
    }

    late() { this.show.draw(); }

    key(e) {
      const k = e.code;
      if (this.scene) { if (Rome.keys.is(e, 'pass', 'menu') && !e.repeat) this.over = true; return true; }
      if (k === 'Escape') { if (!e.repeat) this.out(); }
      else if (k === 'Space' || Rome.keys.is(e, 'pause')) { if (!e.repeat) this.toggle(); }
      else if (k === 'ArrowLeft') this.skip(-1);
      else if (k === 'ArrowRight') this.skip(1);
      else return false;
      return true;
    }

    close() {
      if (window.speechSynthesis) { window.speechSynthesis.cancel(); if (this._voices) window.speechSynthesis.removeEventListener('voiceschanged', this._voices); }
      this.mode.speech(false);
      this.show.dispose();
      this.el.remove();
    }
  }

  C.Player = Player;
})(window.Rome);
