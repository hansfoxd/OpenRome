/**
 * The lost coins on the screen (ecs/systems/coins.js), once they are switched on in the Explore menu: CoinPanel, the list over the key
 * bar (N), and the notice when one is found. The list shows the twelve in a row of their own; the one picked gives a riddle while it is lost, and
 * its place and its story once it is found.
 */
(function (Rome) {
  'use strict';

  const { el } = Rome.ui;
  const NUMBERS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const STAY = 18000; // ms the notice is up

  const style = document.createElement('style');
  style.textContent = '#coinpanel{width:356px}'
    + '.coin-row{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:9px 0 8px}'
    + '.coin-slot{position:relative;display:block;aspect-ratio:1;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 2px rgba(240,189,85,.35);color:rgba(240,221,176,.75);font:600 15px Cinzel,Georgia,serif;cursor:pointer}'
    + '.coin-slot:hover{box-shadow:inset 0 0 0 2px rgba(240,189,85,.8)}.coin-slot canvas{display:block;width:100%;height:100%;border-radius:50%}'
    + '.coin-slot.found{box-shadow:none;background:none}.coin-slot.on{outline:2px solid #ffcf87;outline-offset:2px}'
    + '.coin-text{min-height:98px;padding:8px 10px;border-radius:9px;background:rgba(255,255,255,.06)}.coin-text b{display:block;font:600 15px/20px Cinzel,Georgia,serif;color:#ffe0a0}'
    + '.coin-text i{display:block;color:var(--ink-dim);font-size:12px;font-style:normal}.coin-text p{margin:4px 0 0;font:14px/1.4 Georgia,serif}'
    + '.coin-all{margin:8px 0 0;font:14px/1.4 Georgia,serif;color:#ffe0a0}.coin-all .ui-button{margin-top:6px}'
    + '#coin-found{position:fixed;left:50%;top:92px;z-index:7;display:flex;align-items:center;gap:14px;box-sizing:border-box;width:430px;max-width:calc(100vw - 24px);padding:12px 18px 12px 13px;transform:translateX(-50%);color:var(--ink,#f4ecd8);background:rgba(26,23,18,.93);border:1px solid rgba(240,189,85,.65);border-radius:14px;box-shadow:0 8px 28px rgba(0,0,0,.4);pointer-events:none;transition:opacity .5s}'
    + '#coin-found[hidden]{display:none}#coin-found.gone{opacity:0}#coin-found canvas{flex:none;width:92px;height:92px}'
    + '#coin-found b{display:block;font:600 19px/24px Cinzel,Georgia,serif;color:#ffe0a0}#coin-found small{font:12px system-ui,sans-serif;color:var(--ink-dim,#c9bfa8)}#coin-found p{margin:3px 0 5px;font:14px/1.4 Georgia,serif}'
    + '#coin-found .coin-next{margin:0 0 6px;padding-top:5px;border-top:1px solid rgba(240,189,85,.3);color:#ffe0a0}#coin-found kbd{padding:0 4px;font:700 10px/14px system-ui,sans-serif;color:#231d12;background:#e9b44a;border-radius:4px}.touring #coin-found{display:none}';
  document.head.append(style);

  /** The picture of a coin, `n` px wide on the screen at most. */
  function picture(rec, n) {
    const from = Rome.coins.face(rec), cv = document.createElement('canvas');
    cv.width = cv.height = n * 2;
    cv.getContext('2d').drawImage(from, 0, 0, n * 2, n * 2);
    return cv;
  }

  class CoinPanel extends Rome.BarPanel {
    constructor(root, game, slot) {
      super(root, game, slot);
      this.game.coins.onFind = (rec, count) => this._found(rec, count);
      Rome.progress.watch('coins', (part) => { if (!part.on) this._up(false); });
    }

    get coins() { return this.game.coins; }

    _build() {
      const head = el('header'), close = Rome.ui.button('\u00d7', () => this.close(), 'ui-close');
      this.count = el('span');
      close.title = Rome.keys.fill('Close ({coins})');
      head.append(el('b', null, 'Lost coins'), this.count, close);
      this.row = el('div', 'coin-row');
      this.slots = this.coins.all.map((rec, i) => {
        const b = el('button', 'coin-slot');
        b.type = 'button';
        b.tabIndex = -1;
        b.addEventListener('click', () => { b.blur(); this.picked = rec; this.sync(); });
        this.row.append(b);
        return { rec, b, number: NUMBERS[i] || String(i + 1), found: null };
      });
      this.text = el('div', 'coin-text');
      this.end = el('div', 'coin-all', 'You have found all twelve Caesars.');
      this.end.append(document.createElement('br'), Rome.ui.button('Hide them again', () => { this.coins.reset(); this.picked = this.slots[0].rec; this.sync(); }));
      const foot = el('p', 'bar-foot');
      foot.append('Walk to a coin to pick it up ', el('kbd', null, Rome.keys.label('coins')), ' close');
      this.root.append(head, this.row, this.text, this.end, foot);
      this.notice = el('div');
      this.notice.id = 'coin-found';
      this.notice.hidden = true;
      document.body.append(this.notice);
    }

    _key(e) {
      const i = this.slots.findIndex((s) => s.rec === this.picked), n = this.slots.length;
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') this.picked = this.slots[(i + (e.code === 'ArrowRight' ? 1 : n - 1)) % n].rec;
      else if (Rome.keys.is(e, 'coins', 'menu')) { if (!e.repeat) this.close(); }
      else return false;
      return true;
    }

    show() {
      const lost = this.slots.find((s) => !this.coins.has(s.rec));
      if (!this.picked) this.picked = (lost || this.slots[0]).rec;
      this._up(false);
      super.show();
    }

    sync() {
      const { coins } = this, n = coins.count;
      this.count.textContent = n + ' of ' + this.slots.length + ' found';
      for (const s of this.slots) {
        const found = coins.has(s.rec);
        if (found !== s.found) {
          s.found = found;
          s.b.classList.toggle('found', found);
          s.b.replaceChildren(found ? picture(s.rec, 52) : s.number);
          s.b.title = found ? s.rec.name : 'Coin ' + s.number + ', not found yet';
        }
        s.b.classList.toggle('on', s.rec === this.picked);
      }
      const at = this.slots.find((s) => s.rec === this.picked), key = at.rec.id + at.found;
      if (this._shown !== key) {
        this._shown = key;
        const r = at.rec;
        this.text.replaceChildren(el('b', null, at.found ? r.name : 'Coin ' + at.number), el('i', null, at.found ? r.place : coins.open(r) ? 'Not found yet' : 'It lies in a part of the city that is not loaded'), el('p', null, at.found ? r.story : '\u201c' + r.clue + '\u201d'));
      }
      this.end.hidden = n < this.slots.length;
    }

    /** The notice comes up, or goes. */
    _up(on) {
      const box = this.notice;
      clearTimeout(this._timer);
      if (!on) { box.classList.add('gone'); this._timer = setTimeout(() => { box.hidden = true; }, 500); return; }
      box.hidden = false;
      box.classList.remove('gone');
      if (box.animate) box.animate([{ opacity: 0, transform: 'translate(-50%, -14px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], 350);
      this._timer = setTimeout(() => this._up(false), STAY);
    }

    _found(rec, count) {
      const words = el('div'), foot = el('small'), all = this.slots.length;
      foot.append(count + ' of ' + all + ' found' + (count === all ? ', and that is all of them ' : ' '), el('kbd', null, Rome.keys.label('coins')), ' the others');
      if (count === all) foot.lastChild.textContent = ' your coins';
      words.append(el('b', null, rec.name), el('p', null, rec.story));
      // every coin gives the clue to the next one that is still lost
      const i = this.slots.findIndex((s) => s.rec === rec), next = this.slots.map((s, k) => this.slots[(i + 1 + k) % all].rec).find((r) => !this.coins.has(r) && this.coins.open(r));
      if (next) words.append(el('p', 'coin-next', 'The next: \u201c' + next.clue + '\u201d'));
      words.append(foot);
      this.notice.replaceChildren(picture(rec, 92), words);
      this.picked = this.open ? rec : next || rec; // the list opens at the coin of the clue
      this._up(true);
      if (this.open) this.sync();
    }
  }

  Rome.CoinPanel = CoinPanel;
})(window.Rome);
