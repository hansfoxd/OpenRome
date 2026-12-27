/**
 * TranslationSystem: the English of a written text, close above it, while one aims at it: with the crosshair, or with the
 * cursor when the mouse is free. Inscriptions on monuments (world/decor.js), what is written on walls, shops, tombs and
 * boundary stones (world/writing.js) and the dedications of the crossroads shrines (world/compita.js) each say where their
 * letters stand (`fieldOf`). It is one slim dark strip, like that of what people say (ecs/systems/speech.js).
 *
 * It lies over the text, or under it where there is no room above, and never on it. It comes only where the letters are large enough on the
 * screen to be read, and while it is there the card in the corner leaves the translation out (`shows`, asked by main.js).
 * Hidden while a tool, a panel, the map, a tour or a game mode has the screen.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Pixels a letter is tall on the screen when its translation comes, and when it goes again. */
    letter: [3.2, 2.7],
    /** Seconds the strip stays when the aim slips off the text, and between two looks under a free cursor. */
    linger: 0.3,
    look: 0.12,
    /** Metres a free cursor reaches. */
    range: 110,
    /** Pixels between the text and the strip, and kept free at the top (the compass), at the sides and round panels. */
    lift: 9,
    top: 64,
    side: 10,
    /** Letters from which a translation is a long one: smaller, and broader the longer it is, so that it stays low; pixels for each letter, and at most. */
    long: 170,
    broad: [1.9, 640],
  };

  /** The text at a hit of the view: { id, en, field } or null. `field`: its corners in the world and the height of a letter, m. */
  function textAt(plan, kind, x, y, z) {
    if (kind === 'terrain' || kind === 'landforms') return null;
    const id = Rome.decor.at(x, y, z), rec = id && Rome.decor.recordOf(plan, id);
    if (rec) return rec.translation ? { id, en: rec.translation, field: Rome.decor.fieldOf(id, x, y, z) } : null;
    const shrine = (kind === 'statues' || kind === 'fills') && Rome.compita.at(kind, x, z);
    const field = shrine && Rome.compita.fieldOf(kind, x, z);
    return field && y < field.top[0][1] + 0.1 && y > field.bottom[0][1] - 0.1 ? { id: shrine.id, en: shrine.translation, field } : null; // on the words, not on the picture over them
  }

  class TranslationSystem {
    constructor(game) {
      this.name = 'Translation';
      this.order = Rome.SystemOrder.Translation;
      this.game = game;
      this.render = game.render;
      this.text = null; // what the strip says now
      this.words = null; // fn(text): the text with as much of its English as is to be shown, or null
      this._wait = 0;
      this._left = 0; // seconds until it goes, when nothing is aimed at
      this._under = false; // it lies under its text
      this._near = null; // the text under the crosshair, and where
      this._free = null; // the text under the free cursor
      this._cursor = null;
      this._size = [0, 0];
      this._a = new THREE.Vector3();
      this._b = new THREE.Vector3();
      const el = (this.el = document.createElement('div'));
      el.id = 'translation';
      game.canvas.after(el); // right over the view, under every panel
      window.addEventListener('mousemove', (e) => { this._cursor = e.target === game.canvas ? [e.clientX, e.clientY] : null; });
    }

    /** The translation of the record `id` is on the screen, over its text. */
    shows(id) { return !!this.words || (!!this.text && this.text.id === id && this.el.classList.contains('on')); }

    update(dt, world) {
      const aimed = Rome.ui.gamesOpen(this.game) ? this._aimed(dt, world) : null, text = aimed && this.words ? this.words(aimed) : aimed;
      if (text && (!this.text || this.text.id !== text.id || this.text.en !== text.en)) this._write(text);
      if (text) this.text = text; // an arch has the same words on both sides
      this._left = text ? settings.linger : this._left - dt;
      const on = !!this.text && this._left > 0 && Rome.ui.gamesOpen(this.game) && this._place();
      if (this._on !== on) this.el.classList.toggle('on', (this._on = on));
      if (!on && this._left <= 0) this.text = null;
    }

    /** The text that is aimed at, or null. */
    _aimed(dt, world) {
      const { input, speech } = this.game;
      if (speech && speech.aimed) return null; // somebody stands before it
      if (input.locked) {
        const view = world.first(['CameraTarget', 'Crosshair']), c = view && view[2];
        if (!c || !c.active || !c.hit || !c.translation || !c.recordId) return null;
        if (this._near && this._near.x === c.x && this._near.y === c.y && this._near.z === c.z && this._near.id === c.recordId) return this._near.text; // it looks a few times a second
        const t = textAt(this.game.plan, c.kind === 'decor' ? 'walls' : c.kind, c.x, c.y, c.z);
        this._near = { x: c.x, y: c.y, z: c.z, id: c.recordId, text: t && t.id === c.recordId && t.field ? t : null };
        return this._near.text;
      }
      this._wait -= dt;
      if (this._wait > 0) return this._free;
      this._wait = settings.look;
      const hit = this._cursor && this.render.pickAt(this.render.aim(this._cursor).ndc, settings.range), t = hit && textAt(this.game.plan, hit.kind, hit.x, hit.y, hit.z);
      return (this._free = t && t.field ? t : null);
    }

    _write(text) {
      const long = text.en.length > settings.long, el = this.el;
      this.text = text;
      this._under = false;
      el.textContent = text.en;
      el.classList.toggle('long', long);
      el.style.maxWidth = long ? Math.min(window.innerWidth * 0.6, settings.broad[1], text.en.length * settings.broad[0]) + 'px' : '';
      this._size = [el.offsetWidth, el.offsetHeight]; // read only when the words change
    }

    /** A line of the world, [from, to], on the screen: the part of it that is before the camera, or null. */
    _edge(line) {
      const cam = this.render.camera, f = this.render.frame, near = -cam.near * 1.01;
      const a = this._a.set(...line[0]).applyMatrix4(cam.matrixWorldInverse), b = this._b.set(...line[1]).applyMatrix4(cam.matrixWorldInverse);
      if (a.z > near && b.z > near) return null;
      if (a.z > near) a.lerp(b, (near - a.z) / (b.z - a.z));
      else if (b.z > near) b.lerp(a, (near - b.z) / (a.z - b.z));
      return [a, b].map((v) => { v.applyMatrix4(cam.projectionMatrix); return [f.x + ((v.x + 1) / 2) * f.w, f.y + ((1 - v.y) / 2) * f.h]; }).sort((p, q) => p[0] - q[0]);
    }

    /** Puts the strip over or under its text; false where it has no place, or the letters are too small to read. */
    _place() {
      const S = settings, { field } = this.text, [w, h] = this._size, W = window.innerWidth, H = window.innerHeight, cam = this.render.camera.position;
      const mid = [0, 1, 2].map((i) => (field.top[0][i] + field.bottom[1][i]) / 2), d = Math.hypot(mid[0] - cam.x, mid[1] - cam.y, mid[2] - cam.z);
      if ((cam.x - mid[0]) * field.out[0] + (cam.z - mid[2]) * field.out[1] <= 0) return false; // from behind the wall
      if (field.letter / this.render.metresPerPixel(d) < S.letter[this._on ? 1 : 0]) return false;
      const top = this._edge(field.top), low = this._edge(field.bottom);
      if (!top || !low) return false;
      const x0 = Math.max(0, Math.min(top[0][0], low[0][0])), x1 = Math.min(W, Math.max(top[1][0], low[1][0]));
      if (x1 <= x0) return false;
      const x = Math.max(S.side + w / 2, Math.min(W - S.side - w / 2, (x0 + x1) / 2)), panels = this._panels();
      const at = (e, u) => { const [p, q] = e, k = q[0] - p[0] < 1 ? 0.5 : Math.max(0, Math.min(1, (u - p[0]) / (q[0] - p[0]))); return p[1] + (q[1] - p[1]) * k; };
      const over = Math.min(at(top, x - w / 2), at(top, x + w / 2)) - S.lift - h, under = Math.max(at(low, x - w / 2), at(low, x + w / 2)) + S.lift;
      const free = (y, more) => y >= S.top + more && y + h <= H - S.side - more && !panels.some((p) => x - w / 2 < p.right + S.side && x + w / 2 > p.left - S.side && y < p.bottom + S.side && y + h > p.top - S.side);
      let y;
      if (free(over, this._under ? 24 : 0)) { y = over; this._under = false; } // not to and fro when it just fits
      else if (free(under, 0)) { y = under; this._under = true; }
      else if (this.game.input.locked) return false; // the text fills the view: the card has the translation
      else y = S.top;
      this.el.style.transform = 'translate(' + Math.round(x - w / 2) + 'px,' + Math.round(y) + 'px)'; // on whole pixels, where letters are sharp
      return true;
    }

    /** Where the panels of the page and the button of what one can do here lie. */
    _panels() {
      const now = performance.now();
      if (!this._boxes || now - this._seen > 250) {
        this._seen = now;
        this._boxes = ['action'].concat(Rome.speechSettings.panels).map((id) => document.getElementById(id)).filter((e) => e && !e.hidden)
          .map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height);
      }
      return this._boxes;
    }
  }

  Rome.systems.TranslationSystem = TranslationSystem;
  Rome.translationSettings = settings;
})(window.Rome);
