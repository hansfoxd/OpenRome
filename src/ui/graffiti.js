/**
 * GraffitiForm: where the player types what to write on a wall (world/graffiti.js): a phrase that takes a name or words of one's own, scratched
 * or in paint, with a look at how it comes out. Under it are all the texts, to take away or to put in a file. The phone page uses it too, so it
 * brings its own style and needs none of the game's panels.
 */
(function (Rome) {
  'use strict';

  const G = Rome.graffiti;
  const style = document.createElement('style');
  style.textContent = '#graffiti{position:fixed;inset:0;z-index:40;display:grid;place-items:center;padding:14px;background:rgba(10,8,5,.55);font:15px/1.45 system-ui,sans-serif;color:#f4efe2}#graffiti[hidden]{display:none}'
    + '#graffiti>div{box-sizing:border-box;width:min(460px,100%);max-height:100%;overflow:auto;padding:18px 20px;background:#26211a;border:1px solid rgba(250,246,236,.2);border-radius:14px;overscroll-behavior:contain;touch-action:pan-y}'
    + '#graffiti h2{margin:0 0 12px;font:500 20px/1.25 Cinzel,Georgia,serif}#graffiti p{margin:8px 0 0}#graffiti .row{justify-content:flex-start;min-height:0;font-size:inherit;display:flex;flex-wrap:wrap;gap:7px;margin:10px 0 0}#graffiti .row.end{justify-content:flex-end;margin-top:16px}'
    + '#graffiti button{min-width:0;height:auto;min-height:36px;padding:6px 13px;font:inherit;line-height:1.2;color:inherit;background:rgba(255,255,255,.09);border:1px solid rgba(250,246,236,.24);border-radius:9px;cursor:pointer}#graffiti button:hover{background:rgba(255,255,255,.17)}'
    + '#graffiti button[aria-pressed=true],#graffiti button.main{color:#231d12;background:#d9a45b;border-color:#d9a45b;font-weight:600}#graffiti button:disabled{opacity:.4;cursor:default}'
    + '#graffiti textarea{display:block;box-sizing:border-box;width:100%;margin-top:12px;padding:9px 11px;font:17px/1.4 system-ui,sans-serif;color:#f4efe2;background:rgba(0,0,0,.3);border:1px solid rgba(250,246,236,.3);border-radius:9px;resize:none;-webkit-user-select:text;user-select:text}'
    + '#graffiti canvas{display:block;width:100%;height:120px;margin-top:12px;border-radius:9px}#graffiti small{color:#c9bfa9}#graffiti .note{min-height:1.45em;font-size:13px;color:#ffcf87}'
    + '#graffiti details{margin-top:14px;border-top:1px solid rgba(250,246,236,.16);padding-top:10px}#graffiti summary{cursor:pointer}#graffiti .text{display:flex;gap:10px;align-items:center;justify-content:space-between;margin-top:8px}#graffiti .text span{min-width:0;overflow-wrap:anywhere}'
    + '#graffiti .mine{margin:0 0 12px;padding-bottom:12px;border-bottom:1px solid rgba(250,246,236,.16)}#graffiti .mine[hidden]{display:none}'
    + '@media (hover:none) and (pointer:coarse){#graffiti button{min-height:44px}#graffiti{place-items:start center}}';
  document.head.appendChild(style);

  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const button = (title, fn, cls) => { const b = el('button', title, cls); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const SURFACE = '#d2c5a8', INK = { g: '#5d5444', m: '#a83e2c' }; // of the look: plaster, and the two hands on it

  class GraffitiForm {
    /** `graffiti` is a Rome.Graffiti, `onToggle(open, back)` hears when the form comes and goes, `back` when the walk goes on at once. */
    constructor(graffiti, onToggle) {
      Object.assign(this, { graffiti, onToggle, open: false, wall: null, hand: 'g', phrase: 0 });
      this._build();
    }

    _build() {
      const root = (this.root = el('div')), box = el('div');
      root.id = 'graffiti';
      root.hidden = true;
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-label', 'Write on the wall');
      this.phrases = G.PHRASES.concat([['', 'Your own words']]).map(([la, en], i) => {
        const b = button(la ? la.replace('*', '\u2026') : en, () => { this.phrase = i; this._sync(); this.input.focus(); });
        if (la) b.title = en.replace('*', '\u2026');
        return b;
      });
      this.hands = Object.entries(G.HANDS).map(([k, title]) => [k, button(title, () => { this.hand = k; this._sync(); })]);
      this.input = el('textarea');
      this.input.spellcheck = false;
      this.input.maxLength = 120;
      this.input.addEventListener('input', () => this._sync());
      this.look = el('canvas');
      this.english = el('small');
      this.note = el('p', '', 'note');
      this.note.setAttribute('role', 'status');
      this.write = button('Write it', () => this._write(), 'main');
      this.list = el('details');
      this.file = el('input');
      this.file.type = 'file';
      this.file.accept = '.json,application/json';
      this.file.addEventListener('change', () => this._load());
      const row = (cls, ...what) => { const r = el('div', '', cls); r.append(...what); return r; };
      this.mine = el('div', '', 'text mine');
      box.append(this.mine, el('h2', 'Write on the wall'), row('row', ...this.phrases), this.input, this.look, this.english, row('row', ...this.hands.map(([, b]) => b)), this.note,
        row('row end', button('Cancel', () => this.close(true)), this.write), this.list);
      root.append(box);
      document.body.append(root);
      root.addEventListener('pointerdown', (e) => { if (e.target === root) this.close(true); });
      for (const type of ['keydown', 'keyup', 'keypress']) root.addEventListener(type, (e) => { e.stopPropagation(); if (type === 'keydown') this._key(e); }); // no key of the form reaches the game
    }

    _key(e) {
      if (e.code === 'Escape') { e.preventDefault(); this.close(); }
      else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && e.target === this.input && (e.ctrlKey || e.metaKey || G.PHRASES[this.phrase])) { e.preventDefault(); if (!e.isComposing && !this.write.disabled) this._write(); }
    }

    /** Opens it for a place on a wall, as `Graffiti.wall` gives it. `mine` is the player's own text there, if any, which can be rubbed out. */
    show(wall, mine) {
      this.wall = wall;
      this.mine.hidden = !mine;
      if (mine) this.mine.replaceChildren(el('span', mine.la.join(' ')), button('Rub it out', () => { this.graffiti.box.remove(mine.id); this.close(true); }));
      this.open = true;
      this.root.hidden = false;
      this.list.open = false;
      this._say('');
      if (document.pointerLockElement) document.exitPointerLock();
      this._sync();
      this._texts();
      this.input.focus();
      this.input.select();
      if (this.onToggle) this.onToggle(true);
    }

    /** `back`: the player goes on walking, not by Escape, after which a browser does not give the mouse back. */
    close(back) {
      if (!this.open) return;
      this.open = false;
      this.root.hidden = true;
      this.input.blur();
      if (this.onToggle) this.onToggle(false, !!back);
    }

    _say(text) { this.note.textContent = this.said = text; }

    /** The lines to write now. */
    _words() {
      const form = G.PHRASES[this.phrase], typed = this.input.value;
      return G.clean(form ? (typed.trim() ? form[0].replace('*', () => typed.replace(/\n/g, ' ')) : '') : typed);
    }

    _sync() {
      const form = G.PHRASES[this.phrase], { la, left, over } = this._words();
      this.phrases.forEach((b, i) => b.setAttribute('aria-pressed', String(i === this.phrase)));
      for (const [k, b] of this.hands) b.setAttribute('aria-pressed', String(k === this.hand));
      this.input.rows = form ? 1 : 3;
      this.input.placeholder = form ? 'A name' : 'Up to ' + G.LINES + ' lines of ' + G.LINE + ' letters';
      this.input.setAttribute('aria-label', form ? 'Name' : 'Your words');
      this.write.disabled = !la.length || this.graffiti.box.full;
      this.english.textContent = G.english(la);
      this._say(this.graffiti.box.full ? 'There is no room for more texts. Remove one first.' : over ? 'That is too long. Only what you see here is written.' : left ? 'Some of the letters cannot be written on a wall here, and are left out.' : '');
      this._draw(la);
    }

    /** Shows how the lines come out. */
    _draw(la) {
      const c = this.look, k = window.devicePixelRatio || 1, W = c.clientWidth || 400, H = 120, ctx = c.getContext('2d');
      c.width = W * k;
      c.height = H * k;
      ctx.scale(k, k);
      ctx.fillStyle = SURFACE;
      ctx.fillRect(0, 0, W, H);
      if (!la.length) return;
      const S = Rome.writing, hand = S.HANDS[this.hand], q = S.rows({ k: this.hand, la }), u = Math.min(4, (W - 36) / (q.wide * hand.narrow), (H - 26) / q.tall);
      Object.assign(ctx, { strokeStyle: INK[this.hand], lineWidth: 2 * hand.pen * u, lineCap: 'round', lineJoin: 'round' });
      for (const [ch, x, li] of q.list) {
        const x0 = W / 2 + ((hand.loose ? -q.wide / 2 : -q.widths[li] / 2) + x) * hand.narrow * u, y0 = H / 2 - (q.tall / 2 - li * S.LINE - 10) * u;
        for (const line of ch === S.POINT ? [[[3, 5], [3, 5]]] : Rome.decor.STROKES[ch]) {
          ctx.beginPath();
          line.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](x0 + a * hand.narrow * u, y0 - b * u));
          ctx.stroke();
        }
      }
    }

    _write() {
      const { la } = this._words(), { box } = this.graffiti, text = la.length && this.graffiti.place(this.wall, this.hand, la);
      if (!text) { this._say('There is no room for it here. Try fewer letters, or an emptier piece of wall.'); return; }
      box.put(text);
      if (!box.kept) { this._sync(); this._texts(); this._say('It is on the wall, but this browser does not keep it after you close the game.'); this.list.open = true; return; }
      this.input.value = '';
      this.close(true);
    }

    /** The list of all texts, and the file. */
    _texts() {
      const { box } = this.graffiti, n = box.all.length, save = button('Save to a file', () => this._save()), tools = el('div', '', 'row');
      save.disabled = !n;
      tools.append(save, button('Load from a file', () => { this.file.value = ''; this.file.click(); }));
      this.list.replaceChildren(el('summary', 'Your texts (' + n + ')'), el('p', 'They are kept in this browser, and only you see them.'), tools, ...box.all.slice().reverse().map((t) => {
        const line = el('div', '', 'text');
        line.append(el('span', t.la.join(' ')), button('Remove', () => { box.remove(t.id); this._sync(); this._texts(); }));
        return line;
      }));
    }

    _save() {
      const url = URL.createObjectURL(new Blob([this.graffiti.box.toText()], { type: 'application/json' })), a = el('a');
      a.href = url;
      a.download = 'my-rome-graffiti-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      this._say('Saved as ' + a.download + ' in your downloads.');
    }

    async _load() {
      const file = this.file.files[0];
      if (!file) return;
      let said;
      try {
        const n = this.graffiti.box.take(await file.text());
        said = n ? n + (n === 1 ? ' text' : ' texts') + ' loaded.' : 'Nothing new in that file.';
      } catch (err) {
        said = 'Not loaded: ' + (err instanceof SyntaxError ? 'this is not a file of graffiti' : err.message) + '.';
      }
      this._sync();
      this._texts();
      this._say(said);
    }
  }

  Rome.GraffitiForm = GraffitiForm;
})(window.Rome);
