/**
 * Graffiti: what the player writes on the walls of the city. Three parts, so that each can be changed without the others:
 *
 *   words        `clean` makes of what was typed the letters that a wall can bear; `PHRASES` are Latin ones that take a name
 *   GraffitiBox  keeps the texts. This one keeps them in this browser (localStorage), and writes them into a file and back. Another
 *                box with the same `all`, `put`, `remove` and `onChange` can keep them elsewhere: nothing below knows where they are
 *   Graffiti     finds room on a wall, and hands the texts near the camera to the writing of the city (world/writing.js), which
 *                draws them and lets the crosshair read them. A text whose wall has gone since, after a change of the city, is not shown
 *
 * A text: { id, x, y, z, ox, oz, k, la, w, h, at }. (x, y, z) is its middle on the wall, (ox, oz) the way the wall faces, `k` the hand of
 * world/writing.js, `la` its lines, w and h the room it takes in metres, `at` when it was written. The game (ecs/systems/graffiti.js)
 * and the phone page (mobile/) use the same files; the form is ui/graffiti.js.
 */
(function (Rome) {
  'use strict';

  const KEY = 'rome.graffiti';
  const LINES = 3, LINE = 22, MOST = 500; // lines of a text, letters of a line, texts kept
  const HANDS = { g: 'Scratched', m: 'Red paint' };
  const LEAD = 0.01; // m the letters stand off the wall
  const REACH = 3; // m from the eye to a wall one can write on
  const SMALLEST = 0.045; // m: no letter lower than this
  const UPRIGHT = 0.12; // the most that a wall may lean (the y of its normal)
  const EVEN = 0.02; // m that the wall may stand out or back behind a text
  const FLOOR = 0.1; // m kept free over the ground
  const NEAR = 34, GONE = 80; // m from the camera at which a text is looked for on its wall, and at which it is let go
  const LOOK = 0.5; // s between two looks
  const CELL = 64; // m: texts of one square go to the letters together

  // ------------------------------------------------------------------ words
  /** [Latin, English]; the star is the name. */
  const PHRASES = [['* HIC FVIT', '* was here'], ['* ROMAM VIDIT', '* saw Rome'], ['* AMAT ROMAM', '* loves Rome'], ['VIVAT *', 'Long live *'], ['SALVE *', 'Hello, *'], ['VALE *', 'Farewell, *']];
  const KNOWN = PHRASES.map(([la, en]) => [new RegExp('^' + la.replace('*', '(.+)') + '$'), en]);
  const SAME = { '\u00c6': 'AE', '\u0152': 'OE', '\u00d8': 'O', '\u00de': 'TH', '\u00d0': 'D', '\u0141': 'L', '\u2018': "'", '\u2019': "'", '\u2013': '-', '\u2014': '-', '\u2026': '...', '\u2764': '\u2665' };
  const letter = (ch) => /[A-Z0-9 .,!?'\u00c5\u00c4\u00d6\u2665-]/.test(ch);

  /** What was typed as a wall bears it: { la: lines, left: letters that have no shape here, over: it was longer than there is room for }. */
  function clean(typed) {
    let left = 0;
    const words = [...String(typed).normalize('NFC').toUpperCase().replace(/\r/g, '')].map((ch) => {
      if (ch === '\n' || letter(ch)) return ch;
      if (/\s/.test(ch)) return ' ';
      if (ch === '\ufe0f') return ''; // follows a heart
      const as = SAME[ch] || ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (as && [...as].every(letter)) return as;
      left++;
      return '';
    }).join('');
    const la = [];
    for (const row of words.split('\n')) {
      let line = '';
      for (let word of row.split(' ').filter(Boolean)) {
        if (line && line.length + 1 + word.length > LINE) { la.push(line); line = ''; }
        while (word.length > LINE) { la.push(word.slice(0, LINE)); word = word.slice(LINE); }
        line += (line ? ' ' : '') + word;
      }
      if (line) la.push(line);
    }
    return { la: la.slice(0, LINES), left, over: la.length > LINES };
  }

  /** The English of a text that follows one of the phrases, or ''. */
  function english(la) {
    const text = la.join(' ');
    for (const [form, en] of KNOWN) {
      const m = form.exec(text);
      if (m) return en.replace('*', () => m[1].toLowerCase().replace(/(^|[ '-])(\S)/g, (all, gap, first) => gap + first.toUpperCase())) + '.';
    }
    return '';
  }

  /** The entry for world/writing.js of the lines `la` in the hand `k`. */
  const entryOf = (k, la) => ({ k, la, en: english(la), mine: true });

  // ------------------------------------------------------------------ where they are kept
  const newId = () => 'text-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);

  /** A text as it is kept, from what storage or a file holds, or null if it is none. */
  function sound(t) {
    if (!t || typeof t !== 'object' || !Object.prototype.hasOwnProperty.call(HANDS, t.k) || !Array.isArray(t.la)) return null;
    const n = [t.x, t.y, t.z, t.ox, t.oz, t.w, t.h], { la } = clean(t.la.join('\n'));
    if (!n.every(Number.isFinite) || !la.length || Math.abs(Math.hypot(t.ox, t.oz) - 1) > 0.01 || !(t.w > 0 && t.w < 10 && t.h > 0 && t.h < 5)) return null;
    return { id: typeof t.id === 'string' && t.id ? t.id : newId(), x: t.x, y: t.y, z: t.z, ox: t.ox, oz: t.oz, k: t.k, la, w: t.w, h: t.h, at: Number.isFinite(t.at) ? t.at : 0 };
  }

  class GraffitiBox {
    constructor() {
      this.all = [];
      this.kept = true; // false when the browser refuses to keep them
      this.onChange = null;
      this._read();
      window.addEventListener('storage', (e) => { if (e.key === KEY) { this._read(); this._tell(); } }); // another tab changed them
    }

    _tell() { if (this.onChange) this.onChange(); }

    _read() {
      let text = null;
      try { text = window.localStorage.getItem(KEY); } catch (e) { this.kept = false; return; }
      if (!text) { this.all = []; return; }
      try {
        this.all = this._parse(text);
      } catch (e) {
        try { window.localStorage.setItem(KEY + '.unread', text); } catch (err) { /* no room for a copy */ } // not lost when the next text is kept
      }
    }

    _parse(text) {
      const json = JSON.parse(text);
      if (!json || json.rome !== 'graffiti' || !Array.isArray(json.texts)) throw new Error('this is not a file of graffiti');
      return json.texts.map(sound).filter(Boolean);
    }

    toText() { return JSON.stringify({ rome: 'graffiti', version: 1, saved: new Date().toISOString(), texts: this.all }, null, 1); }

    /** Makes one change to the list as it is now, which another tab may have changed, and keeps it. */
    _change(fn) {
      if (this.kept) this._read();
      fn();
      try { window.localStorage.setItem(KEY, this.toText()); this.kept = true; } catch (e) { this.kept = false; }
      this._tell();
    }

    get full() { return this.all.length >= MOST; }

    /** Adds a text. Returns it as it is kept. */
    put(text) {
      const t = sound(Object.assign({ at: Date.now() }, text));
      if (t) this._change(() => { this.all.push(t); });
      return t;
    }

    remove(id) { this._change(() => { this.all = this.all.filter((t) => t.id !== id); }); }

    /** Takes in the texts of a file that are not here yet. Returns how many. */
    take(text) {
      const list = this._parse(text);
      let n = 0;
      this._change(() => { for (const t of list) if (this.all.length < MOST && !this.all.some((o) => o.id === t.id)) { this.all.push(t); n++; } });
      return n;
    }
  }

  // ------------------------------------------------------------------ on the walls
  class Graffiti {
    /** `solids` is the CollisionWorld of what stands near the player, `heightAt(x, z)` the height of the ground, `box` keeps the texts. */
    constructor(solids, heightAt, box) {
      Object.assign(this, { solids, heightAt, box });
      this.shown = new Map(); // id -> the text as world/writing.js has it
      this.onShow = null; // the texts on the walls have changed
      this._cells = new Set(); // keys in the store of the letters
      this._wait = 0;
      box.onChange = () => { this._wait = 0; };
    }

    /** The wall that is met from the eye `o` along `d` (a unit vector), if one can write on it: { x, y, z, ox, oz, far }, or null. */
    wall(o, d) {
      const hit = this.solids.meet(o.x, o.y, o.z, o.x + d.x * REACH, o.y + d.y * REACH, o.z + d.z * REACH);
      if (!hit || Math.abs(hit.n[1]) > UPRIGHT || hit.key.startsWith('door:')) return null; // a door opens
      const l = Math.hypot(hit.n[0], hit.n[2]), far = hit.at * REACH;
      return { x: o.x + d.x * far, y: o.y + d.y * far, z: o.z + d.z * far, ox: hit.n[0] / l, oz: hit.n[2] / l, far };
    }

    /** How far the wall lies behind the point (along, up) of the place `p`, in metres; NaN if there is none. */
    _depth(p, along, up) {
      const x = p.x + p.oz * along, y = p.y + up, z = p.z - p.ox * along, OUT = 0.3; // to the right, for someone in front of it
      const hit = this.solids.meet(x + p.ox * OUT, y, z + p.oz * OUT, x - p.ox * OUT, y, z - p.oz * OUT);
      return hit && !hit.key.startsWith('door:') ? hit.at * 2 * OUT - OUT : NaN;
    }

    /** Whether a field w by h round `p` is one even piece of wall, free of other texts. */
    _free(p, w, h) {
      if (this.heightAt(p.x + p.ox * 0.1, p.z + p.oz * 0.1) > p.y - h / 2 - FLOOR) return false;
      const across = Math.max(2, Math.ceil(w / 0.15)), up = Math.max(2, Math.ceil(h / 0.15));
      for (let j = 0; j <= up; j++) for (let i = 0; i <= across; i++) {
        const a = (i / across - 0.5) * w, b = (j / up - 0.5) * h;
        if (!(Math.abs(this._depth(p, a, b)) < EVEN) || Rome.writing.at(p.x + p.oz * a, p.y + b, p.z - p.ox * a)) return false;
      }
      return true;
    }

    /** Room for the lines `la` in the hand `k` at the wall `p`, moved aside or made smaller where it has to be: a text to keep, or null. */
    place(p, k, la) {
      const entry = entryOf(k, la), full = Rome.writing.fit(entry, 9, 9);
      for (const s of [1, 0.85, 0.7, 0.55, 0.42]) {
        if (full.u * 10 * s < SMALLEST) break;
        const w = full.w * s, h = full.h * s;
        for (const [a, b] of [[0, 0], [-0.25, 0], [0.25, 0], [-0.5, 0], [0.5, 0], [0, 0.5], [0, -0.5]]) {
          const q = { x: p.x + p.oz * a * w, y: p.y + b * h, z: p.z - p.ox * a * w, ox: p.ox, oz: p.oz };
          if (this._free(q, w + 0.06, h + 0.06)) return Object.assign(q, { k, la, w, h });
        }
      }
      return null;
    }

    /** Whether the wall behind a text is still there: its middle, its ends and its corners. */
    _stands(t) {
      return [[0, 0], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => Math.abs(this._depth(t, (a * t.w) / 2, (b * t.h) / 2)) < EVEN * 2);
    }

    /** The text of the player's own at a point on a wall, or null. */
    at(x, y, z) {
      const near = this.box.all.filter((t) => this.shown.has(t.id) && Math.hypot(t.x - x, t.y - y, t.z - z) < Math.max(t.w, t.h));
      return near.find((t) => Math.abs(y - t.y) < t.h / 2 + 0.06 && Math.abs((x - t.x) * t.oz - (z - t.z) * t.ox) < t.w / 2 + 0.06 && Math.abs((x - t.x) * t.ox + (z - t.z) * t.oz) < 0.1) || null;
    }

    /** Brings the texts round the camera `c` to their walls, twice a second. */
    update(dt, c) {
      this._wait -= dt;
      if (this._wait > 0) return;
      this._wait = LOOK;
      const now = new Map();
      for (const t of this.box.all) {
        const d = Math.hypot(t.x - c.x, t.y - c.y, t.z - c.z), was = this.shown.get(t.id);
        if (was && d < GONE) now.set(t.id, was);
        else if (d < NEAR && this._stands(t)) now.set(t.id, Rome.writing.onWall(entryOf(t.k, t.la), [t.x + t.ox * LEAD, t.y, t.z + t.oz * LEAD], [t.ox, t.oz], t.w + 1e-6, t.h + 1e-6));
      }
      if (now.size === this.shown.size && [...now.keys()].every((id) => this.shown.has(id))) return;
      this.shown = now;
      const cells = new Map();
      for (const t of now.values()) {
        const key = 'mine/' + Math.floor(t.x / CELL) + '/' + Math.floor(t.z / CELL);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(t);
      }
      for (const key of this._cells) if (!cells.has(key)) Rome.writing.store.remove(key);
      for (const [key, list] of cells) Rome.writing.store.set(key, list);
      this._cells = new Set(cells.keys());
      if (this.onShow) this.onShow(cells);
    }
  }

  Object.assign(Rome, { Graffiti, GraffitiBox, graffiti: { PHRASES, HANDS, LINES, LINE, REACH, clean, english } });
})(window.Rome);
