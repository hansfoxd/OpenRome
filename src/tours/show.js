/**
 * A tour that runs: its clock, and what of it there is to see and hear at each moment. The player (ui/player.js) and the editor (ui/editor.js)
 * both stand on it, so what is seen while editing is the tour itself.
 *
 * `drive` runs before the city is loaded round the camera (it sets the view), `draw` after the camera has its place (names over things). When
 * the view leaps to where the city is not built yet, the picture stays dark and the clock waits.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.tours = Rome.tours || {});
  const M = C.model;
  const NEAR = 300; // m round the camera that have to be built before one sees anything
  const PATIENCE = 12; // s that are waited for it at most
  const BUDGET = 45; // ms a frame for building in the dark
  const FLYING = 6; // ms a frame for building while the tour flies
  const AHEAD = [0, 2, 4, 6, 8, 11, 14, 17]; // s: the moments for which the city is built in full beforehand, the first also before one sees it after a leap
  const FAR = 2; // times the distance at which the walk has everything in full: as far it is in full where a tour looks
  const MOST = 120; // chunks that are kept in full for it
  const LOOK_AHEAD = 400; // ms between two looks ahead
  const LEAP = 150; // m: a cut that goes farther than this waits for the city
  const FLOOR = 0.6; // m over the ground, the least height of the eye

  /** The sounds of the games are made for a mix that plays them at half. */
  C.soundLevel = (role) => (role.startsWith('city.') ? 1 : 0.5);

  class Show {
    /** `box` is the element for the words, the names and the dark. */
    constructor(game, box) {
      this.game = game;
      this.box = box;
      this.tour = null;
      this.t = 0;
      this.playing = false;
      this.speed = 1;
      this.free = false; // the camera is not the tour's: the editor flies by itself
      this.look = [0, 0]; // radians that whoever watches has turned the view away
      this.wait = null; // the city is being built round the view: { frames, since, then }
      this.pinned = null; // numbers of the items that are shown at any time (editor)
      this.onEnd = null;
      this.halt = null; // (t): true while the clock may not reach t yet, as when a text is still being read aloud
      this.budget = game.streaming.budgetMs;
      const el = (cls) => { const e = document.createElement('div'); e.className = cls; box.append(e); return e; };
      this.dark = el('tour-dark');
      this.names = el('tour-names');
      this.words = el('tour-words');
      this.words.id = 'tour-words'; // the bubbles of the people keep off it (`panels` of ecs/systems/speech.js)
      this.words.hidden = true;
      this.head = document.createElement('h2');
      this.body = document.createElement('p');
      this.words.append(this.head, this.body);
      this.stage = new C.Stage(game, this.names);
    }

    // ---------------------------------------------------------------- the tour and its clock

    /** Takes `tour` as it is now, also after each change of it. */
    use(tour) {
      this.tour = tour;
      this.flight = new C.Flight(M.onTrack(tour, 'camera'), (i) => this.stage.aimOf(i));
      this.texts = M.onTrack(tour, 'text');
      this.sounds = M.onTrack(tour, 'sound');
      this.light = M.onTrack(tour, 'light');
      this.length = M.lengthOf(tour);
      this.stage.prepare(tour);
      this._looked = 0;
      this.t = Math.min(this.t, this.length);
    }

    /** Goes to moment `t`. `wait`: in the dark until the city is built there, if that is far off. */
    seek(t, wait) {
      const was = this.pose;
      this.t = Math.max(0, Math.min(this.length, t));
      if (this.game.audio) this._sung = this.t;
      if (this.onSeek) this.onSeek();
      this.look = [0, 0];
      const now = this.flight.at(this.t);
      if (wait && now && (!was || Math.hypot(now.x - was.x, now.z - was.z) > LEAP)) this.hold();
      this._still = true; // weather at once, not over seconds
    }

    /** Keeps the picture dark until the city stands round the view. */
    hold(then) {
      this.wait = { frames: 0, since: performance.now(), then };
      this._looked = 0;
      this.dark.style.opacity = 1;
      this.game.streaming.budgetMs = BUDGET;
    }

    _built(reach) {
      const s = this.game.streaming;
      return !s._job && !s.queue.some((q) => q.d <= reach) && !(this.first || []).some((key) => s.levels.get(key) !== 'near');
    }

    /**
     * Has the city built in full where the flight is about to be, so that nothing changes before one's eyes: all that will be near, and twice as
     * far what will be in the picture. The nearest moments come first.
     */
    _lookAhead() {
      const now = performance.now(), s = this.game.streaming, plan = s.plan;
      if (this.free) { if (this._sharp) { this._sharp = ''; s.sharpen(null); } return; }
      if (now < this._looked + LOOK_AHEAD) return;
      this._looked = now;
      const near = Rome.lod.radius.near, half = plan.chunkSize * Math.SQRT1_2, cam = this.game.render.camera, wide = Math.tan((cam.fov * Math.PI) / 360) * cam.aspect, found = new Map();
      AHEAD.forEach((more, k) => {
        const q = this.flight.at(Math.min(this.length, this.t + more));
        if (!q) return;
        const h = Math.max(0, q.y - this.game.terrain.heightAt(q.x, q.z)), sin = Math.sin(q.yaw), cos = Math.cos(q.yaw), side = wide / q.zoom, here = [];
        for (const chunk of plan.chunks.values()) {
          if (found.has(chunk.key)) continue;
          const c = plan.chunkCentre(chunk.col, chunk.row), dx = c[0] - q.x, dz = c[1] - q.z;
          if (Math.hypot(dx, dz) > FAR * near + 350) continue; // the widest building reaches that far out of its chunk
          const d = Math.hypot(s.distanceTo(chunk, q.x, q.z), h);
          if (d > near) {
            const reach = chunk.landmarks.reduce((m, l) => { const b = Rome.modelBox(l.modelId); return b ? Math.max(m, b.r) : m; }, half), ahead = dx * sin - dz * cos;
            if (d > FAR * near || ahead < -reach || Math.abs(dx * cos + dz * sin) > side * Math.max(0, ahead) + reach * Math.hypot(1, side)) continue;
          }
          here.push([d, chunk.key]);
        }
        here.sort((a, b) => a[0] - b[0]);
        for (const [, key] of here) if (found.size < MOST) found.set(key, k);
        if (!k) this.first = Array.from(found.keys());
      });
      const keys = Array.from(found.keys()), sharp = keys.join(' ');
      if (sharp !== this._sharp) { this._sharp = sharp; s.sharpen(new Set(keys)); }
    }

    play(on) {
      this.playing = on;
      if (on && this.t >= this.length - 0.01) this.seek(0, true);
    }

    // ---------------------------------------------------------------- before the city follows the camera

    drive(dt) {
      if (!this.tour) return;
      const before = this.t;
      if (this.wait) {
        const w = this.wait;
        w.frames++;
        if (w.frames > 3 && ((this.stage.ready && this._built(NEAR)) || performance.now() - w.since > PATIENCE * 1000)) {
          this.wait = null;
          this.game.streaming.budgetMs = FLYING;
          if (w.then) w.then();
        }
      } else if (this.playing) {
        const from = this.t, to = this.halt && this.halt(from + dt * this.speed) ? from : Math.min(this.length, from + dt * this.speed), cut = this.free ? null : this.flight.cutBetween(from, to), was = this.pose;
        this.t = to;
        if (cut && was && Math.hypot(cut.p[0] - was.x, cut.p[2] - was.z) > LEAP) this.hold();
        this._sing(from, to);
        if (to >= this.length) { this.playing = false; if (this.onEnd) this.onEnd(); }
      }
      this._fly();
      this._lookAhead();
      this._shine();
      this.stage.update(this.tour, this.t, this.pinned);
      this.stage.play(this.tour, this.t, this.playing && !this.wait ? Math.max(0, this.t - before) : 0);
      this._write();
      const dark = this.wait ? 1 : this.free ? 0 : this.flight.dark(this.t);
      if (this._dark !== dark) this.dark.style.opacity = this._dark = dark;
    }

    /** Puts the eye of the player where the tour has it. */
    _fly() {
      const g = this.game, w = g.world, [, player, t, v, body, eye] = w.first(['PlayerControlled', 'Transform', 'Velocity', 'Body', 'CameraTarget']);
      player.flying = true; // whoever flies does not fall
      if (this.free) return;
      const q = (this.pose = this.flight.at(this.t));
      if (!q) return;
      v.x = v.y = v.z = 0;
      body.grounded = false;
      eye.eyeHeight = body.height - body.eyeDrop;
      eye.roll = 0;
      eye.zoom = q.zoom;
      t.x = q.x;
      t.z = q.z;
      t.y = Math.max(q.y, g.terrain.heightAt(q.x, q.z) + FLOOR) - eye.eyeHeight;
      t.yaw = q.yaw + this.look[0];
      t.pitch = Math.max(-1.55, Math.min(1.55, q.pitch + this.look[1]));
    }

    _shine() {
      const l = M.lightAt(this.light, this.t), sky = this.game.sky;
      if (l) {
        sky.hour = l.hour;
        if (sky.weather !== l.weather) sky.setWeather(l.weather, this._still || !this.playing);
      }
      this._still = false;
    }

    /** Plays the sounds that begin between two moments. */
    _sing(from, to) {
      const a = this.game.audio;
      if (!a || !a.live) return;
      for (const s of this.sounds) {
        if (s.t < from || s.t >= to) continue;
        Rome.sounds.work(a.ctx, s.role, a.master, { level: s.level * C.soundLevel(s.role) });
      }
    }

    /** Asks for the recordings the tour uses, once there is sound. */
    async tune() {
      const a = this.game.audio;
      if (!a || !a.ctx) return;
      for (const group of new Set(this.sounds.map((s) => s.role.split('.')[0]))) await Rome.sounds.need(a.ctx, group);
    }

    textAt(t) {
      let found = null;
      for (const i of this.texts) if (i.t <= t && t <= M.end(i)) found = i;
      return found;
    }

    _write() {
      const i = this.wait ? null : this.textAt(this.t), key = i ? i.n + '|' + i.title + '|' + i.text + '|' + i.place : '';
      if (key !== this._said) {
        this._said = key;
        this.words.hidden = !i;
        if (i) {
          this.words.className = 'tour-words ' + i.place;
          this.head.textContent = i.title;
          this.head.hidden = !i.title;
          this.body.textContent = i.text;
          this.body.hidden = !i.text;
        }
        if (this.onText) this.onText(i);
      }
      if (i) this.words.style.opacity = Math.min(1, (this.t - i.t) / 0.4 + (this.playing ? 0 : 1), this.playing ? (M.end(i) - this.t) / 0.4 : 1).toFixed(2);
    }

    // ---------------------------------------------------------------- after the camera

    draw() {
      if (this.tour) this.stage.tags3d(this.tour, this.t, this.pinned);
      const f = this.game.render.frame, key = f.x + ' ' + f.y + ' ' + f.w + ' ' + f.h;
      if (key !== this._framed) { this._framed = key; this.words.style.cssText += ';--x:' + f.x + 'px;--y:' + f.y + 'px;--w:' + f.w + 'px;--h:' + f.h + 'px'; this.dark.style.cssText = 'opacity:' + (this._dark || 0) + ';left:' + f.x + 'px;top:' + f.y + 'px;width:' + f.w + 'px;height:' + f.h + 'px'; }
    }

    dispose() {
      this.stage.dispose();
      this.game.streaming.budgetMs = this.budget;
      this.game.streaming.sharpen(null);
      for (const e of [this.dark, this.names, this.words]) e.remove();
    }
  }

  C.Show = Show;
})(window.Rome);
