/**
 * The screens of the dice mode (plain DOM, injected CSS): the choice of game and stake, the names and words over the players' heads,
 * the last throw, the buttons of one's turn, rules, pause and results. While the mode runs the city's own HUD is hidden (the
 * `dice-mode` class on body, set in mode.js); nothing here reads the city.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.dice = Rome.dice || {});
  const R = C.rules;
  const HIDDEN = ['explore', 'hud', 'crosshair', 'target', 'markers', 'hint', 'coords', 'copied', 'settings', 'builder', 'docs', 'editbar', 'editcard', 'overlaymap'];
  const CSS = `
  ${HIDDEN.map((id) => 'body.dice-mode #' + id).join(', ')} { display: none !important; }
  #dice-ui { position: fixed; inset: 0; z-index: 60; pointer-events: none; font: 15px Georgia, 'Times New Roman', serif; color: #f4ecd8; }
  #dice-ui * { box-sizing: border-box; } #dice-ui [hidden] { display: none !important; }
  #dice-ui .card { pointer-events: auto; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(800px, 94vw); max-height: 92vh; overflow: auto; background: rgba(40,24,14,.94); border: 1px solid rgba(241,217,138,.5); border-radius: 8px; padding: 20px 26px; box-shadow: 0 12px 50px rgba(0,0,0,.6); }
  #dice-ui h1 { font-size: 26px; margin: 0 0 2px; letter-spacing: .04em; color: #f1d98a; font-weight: normal; } #dice-ui h2 { font-size: 17px; margin: 14px 0 6px; color: #e8c98f; font-weight: normal; }
  #dice-ui p { margin: 6px 0; line-height: 1.45; } #dice-ui .dim { color: #cbb9a0; font-size: 13.5px; } #dice-ui ul { margin: 4px 0; padding-left: 20px; line-height: 1.5; }
  #dice-ui .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  #dice-ui button { font: inherit; color: #f4ecd8; background: rgba(98,64,36,.75); border: 1px solid rgba(241,217,138,.35); border-radius: 5px; padding: 6px 12px; cursor: pointer; text-align: left; }
  #dice-ui button:hover, #dice-ui button:focus-visible { background: rgba(140,92,50,.9); outline: none; } #dice-ui button.sel { border-color: #f1d98a; background: rgba(146,84,40,.95); }
  #dice-ui button.opt { flex: 1 1 170px; align-self: stretch; } #dice-ui button.opt small { display: block; color: #dccbb0; margin-top: 2px; line-height: 1.35; } #dice-ui button.big { padding: 9px 18px; font-size: 16px; }
  #dice-ui table { border-collapse: collapse; } #dice-ui td { padding: 3px 18px 3px 0; vertical-align: top; }
  #dice-top { position: absolute; top: 14px; left: 22px; text-shadow: 0 1px 3px #000; line-height: 1.45; } #dice-top b { font-weight: normal; font-size: 19px; color: #f1d98a; }
  #dice-top, #dice-purse { background: rgba(30,20,12,.55); border-radius: 8px; padding: 6px 14px; }
  #dice-purse { position: absolute; top: 14px; right: 22px; text-align: right; text-shadow: 0 1px 3px #000; line-height: 1.45; } #dice-purse b { font-weight: normal; font-size: 19px; color: #f1d98a; }
  .dice-who { position: absolute; transform: translate(-50%, -100%); text-align: center; text-shadow: 0 1px 3px #000, 0 0 6px rgba(0,0,0,.8); white-space: nowrap; font-size: 14px; } .dice-who div { display: inline-block; background: rgba(30,20,12,.62); border-radius: 6px; padding: 3px 11px; line-height: 1.3; } .dice-who b { font-weight: normal; color: #f1d98a; } .dice-who.on b { border-bottom: 1px solid #f1d98a; } .dice-who.out { opacity: .55; }
  .dice-who q { display: inline-block; quotes: none; background: rgba(250,243,226,.95); color: #33231a; text-shadow: none; border-radius: 8px; padding: 5px 11px; margin-bottom: 6px; font-size: 16px; } .dice-who q small { display: block; font-size: 12.5px; color: #6d5845; }
  #dice-low { position: absolute; left: 50%; bottom: 20px; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 9px; text-align: center; max-width: 94vw; } #dice-low button { pointer-events: auto; text-align: center; }
  #dice-faces { display: flex; gap: 8px; align-items: center; background: rgba(30,20,12,.72); border-radius: 8px; padding: 7px 14px; font-size: 18px; } #dice-faces i { font-style: normal; display: inline-grid; place-items: center; width: 34px; height: 34px; border-radius: 6px; background: #efe5cc; color: #3a2a1c; font-size: 21px; } #dice-faces i.bad { background: #c9614c; color: #fff; } #dice-faces i.used { opacity: .3; } #dice-faces i.bone { border-radius: 14px 9px; }
  #dice-note { position: absolute; left: 50%; bottom: 132px; transform: translateX(-50%); font-size: 23px; white-space: nowrap; background: rgba(30,20,12,.6); border-radius: 8px; padding: 4px 16px; text-align: center; color: #f6e6b8; text-shadow: 0 2px 5px #000, 0 0 12px rgba(0,0,0,.7); opacity: 0; transition: opacity .3s; } 
  #dice-hint { font-size: 13px; color: #e6d9b4; text-shadow: 0 1px 3px #000; }`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const money = (n) => (n < 0 ? '\u2212' : '') + Math.abs(n).toLocaleString('en-GB') + (Math.abs(n) === 1 ? ' sesterce' : ' sesterces');

  class Ui {
    constructor() {
      this.style = document.createElement('style'); this.style.textContent = CSS; document.head.appendChild(this.style);
      this.root = document.createElement('div'); this.root.id = 'dice-ui';
      this.root.innerHTML = '<div id="dice-hud" hidden><div id="dice-top"></div><div id="dice-purse"></div><div id="dice-heads"></div><div id="dice-low"><div id="dice-faces" hidden></div><div id="dice-acts" class="row"></div><div id="dice-hint"></div></div></div><div id="dice-note"></div><div id="dice-card"></div>';
      document.body.appendChild(this.root); const q = (id) => this.root.querySelector('#dice-' + id);
      this.hud = q('hud'); this.top = q('top'); this.purseEl = q('purse'); this.headsEl = q('heads'); this.facesEl = q('faces'); this.acts = q('acts'); this.hint = q('hint'); this.noteEl = q('note'); this.card = q('card'); this.heads = []; this.noteT = 0;
    }
    destroy() { this.root.remove(); this.style.remove(); }
    _card(html) { this.card.innerHTML = '<div class="card">' + html + '</div>'; return this.card.firstChild; }
    hideCard() { this.card.innerHTML = ''; }
    _options(name, list, chosen) { return '<div class="row">' + list.map(([k, t, g]) => `<button class="opt ${k === chosen ? 'sel' : ''}" data-${name}="${k}"><b>${esc(t)}</b><small>${esc(g)}</small></button>`).join('') + '</div>'; }

    /** o: the choices, changed in place; h: { start, leave, look }. */
    menu(o, place, house, career, h) {
      this.hud.hidden = true; const el = this._card('');
      const draw = () => {
        const G = R.games, g = G[o.game], n = career.played;
        let t = '<h1>' + esc(place) + '</h1><p class="dim">The back room. Playing for money is against the law, except at the Saturnalia. Nobody here seems to have heard of it.</p><h2>What do you play?</h2>';
        t += this._options('game', Object.keys(G).map((k) => [k, G[k].name + ': ' + G[k].en.toLowerCase(), G[k].gloss]), o.game);
        if (o.game === 'lines') {
          t += '<h2>Against whom?</h2>' + this._options('rival', house.folk.map((f) => [f.id, f.name, f.trade + '. ' + (f.skill > 0.9 ? 'Plays well.' : f.skill > 0.5 ? 'Knows the game.' : 'Careless.')]), o.rival);
          t += '<h2>How long?</h2>' + this._options('size', Object.keys(R.sizes).map((k) => [k, R.sizes[k].name, R.sizes[k].gloss]), o.size);
        } else t += '<p class="dim">At the table: ' + house.folk.map((f) => esc(f.name + ', ' + f.trade)).join('; ') + '.</p>';
        t += '<h2>The stake</h2>' + this._options('stake', Object.keys(R.stakes).map((k) => [k, R.stakes[k].name, (k === 'as' || k === 'denarius' ? R.stakes[k].gloss + ' ' : R.stakes[k].gloss + ' ') + 'You put in ' + money(R.stakes[k].unit * g.ante) + ' to begin.']), o.stake);
        t += '<p>Your purse: ' + money(career.purse) + (career.debt ? '. You owe the keeper ' + money(career.debt) : '') + '.' + (n ? ' <span class="dim">Played ' + n + ', won ' + career.won + '.</span>' : '') + '</p>';
        t += '<div class="row" style="margin-top:12px"><button class="big sel" data-go>Sit down and play</button><button class="big" data-rules>Rules</button><button class="big" data-leave>Back to the city</button></div>';
        el.innerHTML = t;
        for (const k of ['game', 'rival', 'size', 'stake']) el.querySelectorAll('[data-' + k + ']').forEach((b) => { b.onclick = () => { o[k] = b.dataset[k]; draw(); if (k === 'game') h.look(); }; });
        el.querySelector('[data-go]').onclick = h.start; el.querySelector('[data-leave]').onclick = h.leave; el.querySelector('[data-rules]').onclick = () => this.rules(o.game, house, () => this.menu(o, place, house, career, h));
      };
      draw();
    }
    rules(game, house, back) {
      const g = R.games[game];
      this._card('<button class="big sel" style="float:right">Back</button><h1>' + g.name + '</h1><p class="dim">' + g.en + '</p><ul>' + g.rules.map((r) => '<li>' + r + '</li>').join('') + '</ul><h2>What is known, and what is not</h2><p><b>From the sources:</b> ' + g.known + '</p><p><b>Filled in for the game:</b> ' + g.filled + '</p>'
        + (game === 'lines' ? '<p class="dim">The board of this house: ' + house.board.join(' ') + '. \u201c' + esc(house.says) + '\u201d The words are from ' + esc(house.found) + '.</p>' : '')
        + '<h2>Controls</h2><table>' + R.controls[game].map((r) => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + '<tr><td>V</td><td>look at the players or at the table</td></tr><tr><td>P</td><td>the sound: effects, music, mute</td></tr></table>').querySelector('button').onclick = back;
    }
    pause(game, house, h) {
      const el = this._card('<h1>Paused</h1><div class="row"><button class="big sel" data-r>Go on</button><button class="big" data-c>Rules</button><button class="big" data-m>Another game</button><button class="big" data-l>Back to the city</button></div><p class="dim">If you get up now, what you put in stays on the table.</p>');
      for (const [k, f] of [['r', h.resume], ['m', h.menu], ['l', h.leave], ['c', () => this.rules(game, house, () => this.pause(game, house, h))]]) el.querySelector('[data-' + k + ']').onclick = f;
    }
    results(title, html, h) {
      const el = this._card('<h1>' + title + '</h1>' + html + '<div class="row" style="margin-top:12px"><button class="big sel" data-n>Play again</button><button class="big" data-m>Another game</button><button class="big" data-l>Back to the city</button></div>');
      el.firstChild.parentNode.style.top = '62%'; el.style.width = 'min(560px, 94vw)';
      el.querySelector('[data-n]').onclick = h.again; el.querySelector('[data-m]').onclick = h.menu; el.querySelector('[data-l]').onclick = h.leave; el.querySelector('[data-n]').focus();
    }

    // ---- during a game ---------------------------------------------------------------------------------------------------
    begin(names) { this.hud.hidden = false; this.headsEl.innerHTML = ''; this.heads = names.map((n) => { if (!n) return null; const d = document.createElement('div'); d.className = 'dice-who'; d.innerHTML = '<q hidden></q><br><div><b></b><br><span></span></div>'; d.querySelector('b').textContent = n; this.headsEl.appendChild(d); return { el: d, q: d.querySelector('q'), s: d.querySelector('span'), t: 0 }; }); this.faces(null); this.actions([]); }
    title(html) { if (this._t !== html) this.top.innerHTML = this._t = html; }
    purse(html) { if (this._p !== html) this.purseEl.innerHTML = this._p = html; }
    /** Under the name of seat n: how it stands with them. */
    state(n, text, on, out) { const h = this.heads[n]; if (!h) return; if (h.s.textContent !== text) h.s.textContent = text; h.el.classList.toggle('on', !!on); h.el.classList.toggle('out', !!out); }
    say(n, line, secs) { const h = this.heads[n]; if (!h) return; h.q.innerHTML = esc(line[0]) + '<small>' + esc(line[1]) + '</small>'; h.q.hidden = false; h.t = secs || 2.6; }
    place(n, p) { const h = this.heads[n]; if (!h) return; const on = !!p && ((p.y > 60 && p.y < window.innerHeight - 40) || !h.q.hidden); h.el.style.visibility = on ? '' : 'hidden'; if (on) { h.el.style.left = Math.max(110, Math.min(window.innerWidth - 110, p.x)) + 'px'; h.el.style.top = Math.max(h.q.hidden ? 150 : 190, p.y) + 'px'; } }
    /** The last throw: list of { v, bad, used }, with words after it. */
    faces(list, text, bone) { this.facesEl.hidden = !list; if (list) this.facesEl.innerHTML = list.map((f) => '<i class="' + (bone ? 'bone ' : '') + (f.bad ? 'bad ' : '') + (f.used ? 'used' : '') + '">' + f.v + '</i>').join('') + (text ? '<span>' + text + '</span>' : ''); }
    /** list: [[key, label, handler, big]]; the handler of `throw` is called on press, letting go is heard by the mode. */
    actions(list, hint) { this.acts.innerHTML = ''; for (const [key, label, f, big] of list) { const b = document.createElement('button'); b.className = 'big' + (big ? ' sel' : ''); b.innerHTML = label; b.dataset.act = key; b.tabIndex = -1; if (key === 'throw') b.onpointerdown = (e) => { e.preventDefault(); f(); }; else b.onclick = f; this.acts.appendChild(b); } this.hint.innerHTML = hint || ''; }
    note(text, secs) { this.noteEl.innerHTML = text; this.noteEl.style.opacity = 1; this.noteT = secs || 1.6; }
    tick(dt) { if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.noteEl.style.opacity = 0; for (const h of this.heads) if (h && h.t > 0 && (h.t -= dt) <= 0) h.q.hidden = true; }
  }
  Object.assign(C, { Ui, money });
})(window.Rome);
