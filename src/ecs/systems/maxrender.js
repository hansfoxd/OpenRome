/**
 * MaxRenderSystem: everything the game can show at once, for a screenshot. It is a switch in the settings (ui/settings.js) and
 * not a quality preset: it is slow, it is never kept for the next visit, and the builder turns it off.
 *
 * While it is on, `quality.max` (ui/quality.js) is in force, and the chunks in the view are built in full however far they are
 * (`sharpen` of ChunkStreamingSystem), the nearest first and those with a monument before others, until MOST of them or TRIANGLES are
 * reached; the next FAIR of the view get the middle level. That limit is what keeps the browser and the graphics card from running
 * out of memory. Chunks that leave the view stay in full while there is room, so that turning the head to and fro does not build them
 * again. A painting's view names its own chunks, and this steps aside for it. Once all is there, render/still.js works out the picture.
 */
(function (Rome) {
  'use strict';

  const MOST = 320; // chunks in full, besides those round the camera that always are
  const TRIANGLES = 4.5e6; // in those chunks; 120 bytes each on the graphics card, 540 MB
  const FAIR = 300; // chunks at the middle level beyond those
  const MONUMENT = 0.5; // a chunk with a monument counts as this much nearer than it is
  const RUSH = 30; // ms a frame for building while the view is not whole yet
  const COOL = 12; // and for building it all back to normal afterwards
  const REST = 0.3, LATEST = 1.5; // s the view has to rest before the chunks are named anew, and at the latest while it moves
  const STEP = 8; // m the camera moves before the view counts as another
  const HIGH = 60; // m, about how tall a chunk's buildings are, for what the view holds
  const SAID = 4; // s that the view is said to be ready

  class MaxRenderSystem {
    constructor(streaming, render, edits, game) {
      this.name = 'MaxRender';
      this.order = Rome.SystemOrder.MaxRender;
      this.streaming = streaming;
      this.render = render;
      this.edits = edits;
      this.game = game;
      this.on = false;
      /** Why it went off by itself, for the settings; '' if the person did it. */
      this.why = '';
      this._keys = null; // the chunks it has asked for, a Set
      this._aimed = this._seen = ''; // the view they were named for, and the one of the last frame
      this._rest = this._late = this._ready = 0; // s
      this._cooling = false;
      const ground = streaming.plan.ground;
      render.still.heightAt = (x, z) => (ground ? ground.heightAt(x, z) : 0);
      render.still.onBegin = () => { this._check = 2; }; // its maps take room too
      this._fair = null; // the chunks in the view beyond the limit, a Set
      this._check = 0; // frames until the graphics card is asked whether it had the room
    }

    /** Turns it on or off. `why`: the reason, if the person did not ask for it. */
    set(on, why) {
      if (this.on === on) return;
      const s = this.streaming, q = Rome.quality;
      this.on = on;
      this.why = why || '';
      if (on) {
        q.use(this.game, q.max());
        s.rush = RUSH;
        this._aimed = '';
        this._ready = 0;
        this._cooling = false;
        this._check = 3;
      } else {
        q.use(this.game, q.presets[q.current]);
        this.render.still.want = false;
        this.render.still.dispose();
        if (this._keys && s.sharp === this._keys) s.sharpen(null);
        else s.sharpen(s.sharp, s.fair); // a painting's: only look again, for the preset's distances
        this._keys = this._fair = null;
        s.rush = COOL;
        this._cooling = true;
      }
    }

    /** What to say on the screen: how much is still to come, then for a moment that all is there; else ''. */
    get words() {
      if (!this.on) return '';
      const n = this.streaming.sharp ? this.streaming.blunt() : 0, still = this.render.still;
      if (n) return 'Max render: ' + n + (n === 1 ? ' block' : ' blocks') + ' to go';
      if (still.done < 1 && this.render.post) return still.count ? 'Max render: working out the picture, ' + Math.round(still.done * 100) + '%' : 'Max render: hold still';
      return this._ready < SAID ? 'Max render: ready' : '';
    }

    update() {
      const s = this.streaming, now = performance.now() / 1000, dt = Math.min(1, now - (this._now || now)); // real time: it goes on while the game is paused
      this._now = now;
      if (this._cooling && !s.queue.length && !s._job && s._lastKey) { s.rush = 0; this._cooling = false; }
      if (!this.on) return;
      if (this.edits.active) { this.set(false, 'Turned off for the builder.'); return; }
      if (this._check && !--this._check && this.render.outOfMemory()) { this.set(false, 'Turned off: the graphics card has too little memory for it.'); return; }
      if (s.sharp && s.sharp !== this._keys) { this._aimed = ''; this._work(dt); return; } // a painting is open
      const view = this._view();
      this._rest = view === this._seen ? this._rest + dt : 0;
      this._seen = view;
      this._late += dt;
      if (s.sharp !== this._keys || !this._aimed || (view !== this._aimed && (this._rest > REST || this._late > LATEST))) this._aim(view);
      this._trim();
      this._work(dt);
    }

    /** Lets the picture be worked out once all that was asked for is there. */
    _work(dt) {
      const s = this.streaming, still = this.render.still;
      still.want = !s.blunt() && !s.queue.length && !s._job;
      this._ready = still.want && (still.done === 1 || !this.render.post) ? this._ready + dt : 0;
    }

    /** The view in rough numbers: it is another when these change. */
    _view() {
      const c = this.render.camera, p = c.position, r = c.rotation;
      return [p.x / STEP, p.y / STEP, p.z / STEP, r.x * 20, r.y * 20, c.fov / 4].map(Math.round).join();
    }

    /** Names the chunks to be built in full: those in the view, the nearest first, then those that were in it before. */
    _aim(view) {
      const s = this.streaming, plan = s.plan, p = this.render.camera.position, half = plan.chunkSize * Math.SQRT1_2, seen = [];
      const sees = this.render.viewTest();
      for (const chunk of plan.chunks.values()) {
        const d = s.distanceTo(chunk, p.x, p.z);
        if (d > s.loadRadius) continue;
        const c = plan.chunkCentre(chunk.col, chunk.row);
        const wide = chunk.landmarks.reduce((m, l) => { const b = Rome.modelBox(l.modelId); return b ? Math.max(m, b.r, b.top) : m; }, half);
        if (sees(c[0], plan.ground ? plan.ground.heightAt(c[0], c[1]) + HIGH / 3 : 0, c[1], Math.max(wide, HIGH))) seen.push([chunk.landmarks.length ? d * MONUMENT : d, chunk.key]);
      }
      seen.sort((a, b) => a[0] - b[0]);
      const keys = new Set(seen.map((e) => e[1]));
      this._inView = [...keys];
      if (this._keys) for (const key of this._keys) if (s.levels.get(key) === 'near') keys.add(key);
      this._keys = new Set([...keys].slice(0, MOST));
      this._full = false;
      this._aimed = view;
      this._late = 0;
      this._name();
      this._trim();
    }

    /** Once the triangles built reach the limit, the chunks farthest down the list are given up. */
    _trim() {
      const s = this.streaming;
      if (this._full || !this._keys) return;
      let n = 0;
      const keep = new Set();
      for (const key of this._keys) {
        if (n >= TRIANGLES) { this._full = true; break; }
        n += s.trianglesOf(key, 'near');
        keep.add(key);
      }
      if (!this._full) return;
      this._keys = keep;
      this._name();
    }

    _name() {
      this._fair = new Set(this._inView.filter((key) => !this._keys.has(key)).slice(0, FAIR));
      this.streaming.sharpen(this._keys, this._fair);
    }
  }

  Rome.systems.MaxRenderSystem = MaxRenderSystem;
})(window.Rome);
