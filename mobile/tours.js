/**
 * The guided tours on the phone page: the game's own tours (data/city/tours.js) by the game's own files (src/tours/, and for the races, the
 * gladiators and the killing of Caesar src/circus/, src/arena/ and src/ides/), loaded when the list is opened first. Here is what stands
 * between them and this page: the list, the way in and out, and how the tour is told what of the city is there. There is no editor.
 */
(function (Rome) {
  'use strict';

  const phone = Rome.phone;
  const $ = (id) => document.getElementById(id);
  const FILES = ['data/city/tours.js', 'src/world/seating.js', 'src/world/velarium.js', 'src/tours/model.js', 'src/tours/render/games.js', 'src/tours/render/stage.js', 'src/tours/show.js', 'src/tours/ui/player.js'];
  const AHEAD = [3, 6, 10]; // s: where the flight will be then, the city is brought in already
  const CLOSE = 60, SHARP = 5000; // m round the view that are to be there in full after a leap, and the ms that are waited for it at most
  const SETTLE = 350; // ms in the dark after a leap before it is asked whether the city is there

  const script = (src) => new Promise((res, rej) => document.head.append(Object.assign(document.createElement('script'), { src, onload: res, onerror: () => rej(new Error('could not load ' + src)) })));
  const style = (href) => new Promise((res) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: res, onerror: res })));

  /** The page's screen takes light as it is on it: what is painted for the game's gets its curve here. */
  function onScreen(material) {
    if (material.onScreen) return;
    material.onScreen = true;
    const before = material.onBeforeCompile;
    material.onBeforeCompile = (s, r) => {
      before.call(material, s, r);
      s.fragmentShader = s.fragmentShader.replace(/\}\s*$/, 'vec3 raw = clamp(gl_FragColor.rgb, 0.0, 1.0); gl_FragColor.rgb = mix(raw * 12.92, 1.055 * pow(raw, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, raw)); }');
    };
  }

  /** Brings what the tours need, once. */
  async function load(game, tiles) {
    await Promise.all([style('src/tours/tours.css'), style('mobile/tours.css')]);
    for (const src of FILES) await script(src);
    const { kinds, glow } = await phone.part('tours', 'tours');
    phone.keepShapes(kinds);
    // the models of the monuments that light up, as world/models.js would give them
    const lit = new Map(glow.map(({ key, mesh: c }) => {
      const n = c.pos.length / 4, positions = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) positions[i * 3 + k] = c.min[k] + c.pos[i * 4 + k] * c.s[k];
      return [game.plan.get('landmarks', key).modelId, { L0: [{ positions, indices: c.index }] }];
    }));
    Rome.models = { get: (id) => lit.get(id) };

    const C = Rome.tours, Show = C.Show.prototype, bring = C.games.load;
    C.games.load = async (kind) => {
      await bring(kind);
      if (kind !== 'killing' || Rome.ides.onScreen) return;
      Rome.ides.onScreen = true;
      const scene = Rome.ides.Scene.prototype, mesh = scene._mesh;
      scene._mesh = function (p, material) { onScreen(material); mesh.call(this, p, material); };
    };
    Show._built = function () { const since = performance.now() - this.wait.since; return since > SETTLE && tiles.share(130) === 1 && tiles.share(400) > 0.9 && (since > SHARP || tiles.share(CLOSE, true) === 1); };
    Show._lookAhead = function () { tiles.ahead = AHEAD.map((s) => this.flight.at(Math.min(this.length, this.t + s))).filter(Boolean); };
    return Rome.data.get('tours').map(C.model.clean).filter((t) => t.items.some((i) => i.track === 'camera'));
  }

  phone.Tours = class {
    /** `page`: { game, me, sky, tiles, things, high, sure (the uniform that shows the evidence colours), mode (shows which of walking and flying is on) }. */
    constructor(page) {
      Object.assign(this, page);
      this.player = null; // while a tour is on
      this.list = $('tours-list');
      let last = null;
      const { game, sure } = this;
      Object.assign(game, { streaming: { budgetMs: 0, sharpen() {} }, overlay: { get active() { return sure.value > 0; }, set active(on) { sure.value = on ? 1 : 0; } } });
      Object.defineProperty(game, 'doors', { get: () => this.things.doors });
      Object.assign(this.game.input, {
        sensitivity: 5, // a tap may slip this much further than a click
        /** How far the finger went since it was asked last; the view turns the way it goes, as when one walks. */
        moved(e) {
          const from = last && last.id === e.pointerId && e.timeStamp - last.t < 400 ? last : null;
          last = { id: e.pointerId, t: e.timeStamp, x: e.clientX, y: e.clientY };
          return from ? [(from.x - e.clientX) * 2, (from.y - e.clientY) * 2] : [0, 0];
        },
      });
      $('tours-open').addEventListener('click', () => { if (this.list.hidden) this.open(); else this.list.hidden = true; });
      for (const id of ['more', 'about', 'mapbutton']) $(id).addEventListener('click', () => { this.list.hidden = true; });
      this.list.querySelector('.shut').addEventListener('click', () => { this.list.hidden = true; });
    }

    get wait() { return !!(this.player && this.player.show.wait); }

    /** Shows the list, and brings the tours the first time. */
    async open() {
      const box = this.list.querySelector('div.text');
      this.list.hidden = false;
      for (const id of ['card', 'options']) $(id).hidden = true;
      if (this.tours) return;
      box.textContent = 'Loading the tours';
      try {
        this.tours = await (this.loading = this.loading || this.things.load().then(() => load(this.game, this.tiles)));
      } catch (e) {
        console.warn(e);
        this.loading = null;
        box.textContent = 'The tours could not be loaded. Check your connection and try again.';
        return;
      }
      const M = Rome.tours.model, { el } = Rome.ui;
      box.replaceChildren(...this.tours.map((t) => {
        const row = el('article'), start = el('button', null, 'Start');
        start.setAttribute('aria-label', 'Start the tour ' + t.name);
        start.addEventListener('click', () => this.play(t));
        row.append(el('b', null, t.name), el('small', null, M.clock(M.lengthOf(t)) + ' · ' + M.chapters(t, false).length + ' chapters'), el('p', null, t.about.replace(/\s*Test\.$/, '')), start);
        return row;
      }));
    }

    /** Starts tour `t`; the first one of a row keeps where the walk was. */
    play(t) {
      const { me, sky, game } = this;
      this.list.hidden = true;
      if (!this.root) {
        this.root = document.createElement('div');
        this.root.id = 'tours';
        this.root.addEventListener('pointerdown', (e) => game.input.moved(e), true); // from here on it counts
        document.body.append(this.root);
        document.body.classList.add('touring');
        this.was = { at: { x: me.t.x, y: me.t.y, z: me.t.z, yaw: me.t.yaw, pitch: me.t.pitch }, flying: me.flying, eye: { eyeHeight: me.eye.eyeHeight, zoom: me.eye.zoom, roll: me.eye.roll }, hour: sky.hour, clock: sky.clock, weather: sky.weather };
        Object.assign(me.wish, { x: 0, y: 0, up: 0, jump: false });
        sky.clock = 0;
        game.touring = true;
      }
      if (this.player) this.player.close();
      this._sky();
      const player = (this.player = new Rome.tours.Player({ game, root: this.root, speech() {}, menu: () => { this.leave(); this.open(); }, leave: (here) => this.leave(here) }, t));
      player.bar.matches = () => false; // a finger that has left still counts as over the button it touched
      for (const b of player.bar.querySelectorAll('[aria-label]')) { b.title = ''; b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/ \(.*\)$/, '')); }
      this._awake(true);
    }

    _sky() {
      const { sky, was } = this;
      sky.setHour(was.hour);
      if (sky.weather !== was.weather) sky.setWeather(was.weather, true);
    }

    /** Keeps the screen of the device lit while nobody touches it. */
    async _awake(on) {
      if (this.lamp) this.lamp.release().catch(() => {});
      this.lamp = null;
      if (!on || !navigator.wakeLock) return;
      try { const lamp = await navigator.wakeLock.request('screen'); if (this.player) this.lamp = lamp; else lamp.release(); } catch (e) { /* not allowed now, as with a low battery */ }
    }

    /** Back to the walk: where one was, or on foot below the view (`here`). */
    leave(here) {
      const { me, sky, was, game } = this, t = me.t;
      this.player.close();
      this.player = null;
      this._awake(false);
      this.root.remove();
      this.root = null;
      document.body.classList.remove('touring');
      game.touring = false;
      this.tiles.ahead = null;
      this._sky();
      sky.clock = was.clock;
      Object.assign(me.eye, was.eye);
      if (here) this._land(); else { Object.assign(t, was.at); me.flying = was.flying; }
      me.v.x = me.v.y = me.v.z = 0;
      this.mode(!here);
    }

    /** On foot in the open, near where the view is. */
    _land() {
      const { t } = this.me, open = (x, z) => this.high(x, z) < this.game.terrain.heightAt(x, z) + 1.6;
      let at = [t.x, t.z];
      for (let r = 0; r <= 48; r += 4) {
        const found = Array.from({ length: r ? 12 : 1 }, (_, k) => [t.x + r * Math.sin(k * 0.5236), t.z - r * Math.cos(k * 0.5236)]).find((p) => open(...p));
        if (found) { at = found; break; }
      }
      [t.x, t.z] = at;
      t.y = this.high(...at) + 0.3;
      t.pitch = 0;
      this.me.flying = false;
    }

    /** Before the camera is set, and after it. */
    frame(dt) { this.player.frame(dt); }
    late() { if (this.player) { this.player.late(); this.game.still.updateMatrixWorld(true); } }
  };
})(window.Rome);
