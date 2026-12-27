/**
 * The screens of the theatre mode (plain DOM, injected CSS): the choice of part, story and seat, the announcer's lines, the lane of
 * signs for the dancer, pause, controls and results. While the mode runs the city's own HUD is hidden (the `theatre-mode` class on
 * body, set in mode.js); nothing here reads the city.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.theatre = Rome.theatre || {});
  const R = C.rules;
  const HIDDEN = ['explore', 'hud', 'crosshair', 'target', 'markers', 'hint', 'coords', 'copied', 'settings', 'builder', 'docs', 'editbar', 'editcard', 'overlaymap'];
  const CSS = `
  ${HIDDEN.map((id) => 'body.theatre-mode #' + id).join(', ')} { display: none !important; }
  #theatre-ui { position: fixed; inset: 0; z-index: 60; pointer-events: none; font: 15px Georgia, 'Times New Roman', serif; color: #f4ecd8; }
  #theatre-ui * { box-sizing: border-box; }
  #theatre-ui .card { pointer-events: auto; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(780px, 94vw); max-height: 92vh; overflow: auto; background: rgba(38,16,28,.94); border: 1px solid rgba(241,217,138,.5); border-radius: 8px; padding: 20px 26px; box-shadow: 0 12px 50px rgba(0,0,0,.6); }
  #theatre-ui h1 { font-size: 26px; margin: 0 0 2px; letter-spacing: .04em; color: #f1d98a; font-weight: normal; } #theatre-ui h2 { font-size: 17px; margin: 14px 0 6px; color: #e8c98f; font-weight: normal; }
  #theatre-ui p { margin: 6px 0; line-height: 1.45; } #theatre-ui .dim { color: #cbb9a6; font-size: 13.5px; }
  #theatre-ui .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  #theatre-ui button { font: inherit; color: #f4ecd8; background: rgba(90,44,62,.7); border: 1px solid rgba(241,217,138,.35); border-radius: 5px; padding: 6px 12px; cursor: pointer; text-align: left; }
  #theatre-ui button:hover, #theatre-ui button:focus-visible { background: rgba(130,62,86,.85); outline: none; } #theatre-ui button.sel { border-color: #f1d98a; background: rgba(140,60,90,.9); }
  #theatre-ui button.opt { flex: 1 1 160px; } #theatre-ui button.opt small { display: block; color: #dccbb4; margin-top: 2px; line-height: 1.35; } #theatre-ui button.big { padding: 9px 18px; font-size: 16px; }
  #theatre-ui table { border-collapse: collapse; } #theatre-ui td { padding: 3px 18px 3px 0; vertical-align: top; } #theatre-ui label { margin-right: 14px; }
  #theatre-say { position: absolute; left: 50%; bottom: 11%; transform: translateX(-50%); width: min(820px, 90vw); text-align: center; text-shadow: 0 1px 4px #000, 0 0 10px rgba(0,0,0,.7); opacity: 0; transition: opacity .5s; } #theatre-ui.dancing #theatre-say { bottom: auto; top: 9%; }
  #theatre-say b { display: block; font-size: 25px; font-weight: normal; color: #f1d98a; letter-spacing: .03em; } #theatre-say span { font-size: 18px; }
  #theatre-top { position: absolute; top: 14px; left: 22px; text-shadow: 0 1px 3px #000; } #theatre-top b { font-weight: normal; font-size: 18px; color: #f1d98a; }
  #theatre-hint { position: absolute; bottom: 14px; left: 50%; transform: translateX(-50%); font-size: 13px; color: #e6d9b4; text-shadow: 0 1px 3px #000; white-space: nowrap; }
  #theatre-note { position: absolute; left: 50%; top: 27%; transform: translateX(-50%); font-size: 21px; text-shadow: 0 2px 5px #000; opacity: 0; transition: opacity .3s; }
  #theatre-lane { position: absolute; left: 50%; bottom: 44px; transform: translateX(-50%); width: min(860px, 94vw); height: 92px; }
  #theatre-house { position: absolute; right: 22px; top: 16px; width: 210px; font-size: 13px; text-shadow: 0 1px 2px #000; } #theatre-house div { height: 10px; margin-top: 4px; background: rgba(0,0,0,.5); border: 1px solid rgba(241,217,138,.5); } #theatre-house i { display: block; height: 100%; width: 0; background: #c0794a; }
  #theatre-fade { position: absolute; inset: 0; background: #000; opacity: 0; }`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  class Ui {
    constructor() {
      this.style = document.createElement('style'); this.style.textContent = CSS; document.head.appendChild(this.style);
      this.root = document.createElement('div'); this.root.id = 'theatre-ui';
      this.root.innerHTML = '<div id="theatre-fade"></div><div id="theatre-hud" hidden><div id="theatre-top"></div><div id="theatre-house">The house<div><i></i></div></div><canvas id="theatre-lane"></canvas><div id="theatre-hint"></div></div><div id="theatre-say"><b></b><span></span></div><div id="theatre-note"></div><div id="theatre-card"></div>';
      document.body.appendChild(this.root);
      const q = (id) => this.root.querySelector('#theatre-' + id);
      this.hud = q('hud'); this.top = q('top'); this.bar = this.root.querySelector('#theatre-house i'); this.lane = q('lane'); this.hint = q('hint'); this.sayEl = q('say'); this.noteEl = q('note'); this.card = q('card'); this.fade = q('fade');
      this.sayT = 0; this.noteT = 0; this.flash = 0;
    }
    destroy() { this.root.remove(); this.style.remove(); }

    _card(html) { this.card.innerHTML = '<div class="card">' + html + '</div>'; return this.card.firstChild; }
    hideCard() { this.card.innerHTML = ''; }
    /** The choices as buttons: list of [key, title, text], the chosen one marked. */
    _options(name, list, chosen) { return '<div class="row">' + list.map(([k, t, g]) => `<button class="opt ${k === chosen ? 'sel' : ''}" data-${name}="${k}"><b>${esc(t)}</b><small>${esc(g)}</small></button>`).join('') + '</div>'; }

    menu(o, career, h) {
      this.hudHide(); const el = this._card('');
      const draw = () => {
        const S = R.stories, dancer = o.role === 'dancer';
        let t = '<h1>Theatrum Pompei</h1><p class="dim">' + R.occasion + '. Pantomime: one masked dancer, who never speaks, plays every part. A chorus sings the story to pipes, lyre and drum.</p><h2>Who will you be?</h2>';
        t += this._options('role', [['spectator', 'Spectator', 'Take a seat among the crowd and watch a whole show.'], ['dancer', 'Dancer (pantomimus)', 'Put on the masks and strike the poses on the beat, before a house that knows good from bad.']], o.role);
        t += '<h2>The story</h2>' + this._options('story', Object.keys(S).map((k) => [k, S[k].title, S[k].gloss]), o.story);
        if (dancer) {
          t += '<h2>How good are you?</h2>' + this._options('level', Object.keys(R.levels).map((k) => [k, R.levels[k].name, R.levels[k].gloss]), o.level);
          if (career.shows) t += '<p class="dim">So far: ' + career.shows + (career.shows === 1 ? ' show, ' : ' shows, ') + career.crowns + (career.crowns === 1 ? ' crown, ' : ' crowns, ') + career.cash.toLocaleString('en-GB') + ' sesterces.</p>';
        } else t += '<h2>Your seat</h2>' + this._options('rank', Object.keys(R.ranks).map((k) => [k, R.ranks[k].name, R.ranks[k].gloss]), o.rank);
        t += '<div class="row" style="margin-top:14px"><button class="big sel" data-go>' + (dancer ? 'Go on stage' : 'Take your seat') + '</button><button class="big" data-help>Controls</button><button class="big" data-leave>Back to the city</button>'
          + '<label><input type="checkbox" data-awning ' + (o.awning ? 'checked' : '') + '> awning</label><label>Look speed <input type="range" min="0.4" max="2.4" step="0.1" value="' + o.sens + '" data-sens></label></div>';
        t += '<p class="dim">Source of the story: ' + esc(S[o.story].source) + '.</p>';
        el.innerHTML = t;
        for (const k of ['role', 'story', 'level', 'rank']) el.querySelectorAll('[data-' + k + ']').forEach((b) => { b.onclick = () => { o[k] = b.dataset[k]; draw(); }; });
        el.querySelector('[data-awning]').onchange = (e) => { o.awning = e.target.checked; h.awning(o.awning); };
        el.querySelector('[data-sens]').oninput = (e) => { o.sens = +e.target.value; };
        el.querySelector('[data-go]').onclick = h.start; el.querySelector('[data-leave]').onclick = h.leave; el.querySelector('[data-help]').onclick = () => this.help(o.role, () => this.menu(o, career, h));
      };
      draw();
    }
    help(role, back) {
      this._card('<h1>Controls</h1><table>' + R.controls[role].map((r) => '<tr><td>' + Rome.keys.fill(r[0]) + '</td><td>' + r[1] + '</td></tr>').join('') + '</table><p class="dim">If the browser does not catch the mouse, hold the left button and drag to look.</p><div class="row"><button class="big sel">Back</button></div>').querySelector('button').onclick = back;
    }
    pause(role, h) {
      const el = this._card('<h1>Paused</h1><div class="row"><button class="big sel" data-r>Go on</button><button class="big" data-c>Controls</button><button class="big" data-q>Sound</button><button class="big" data-s>Start again</button><button class="big" data-m>Another show</button><button class="big" data-l>Back to the city</button></div>');
      for (const [k, f] of [['r', h.resume], ['q', () => Rome.ui.openSound()], ['s', h.restart], ['m', h.menu], ['l', h.leave], ['c', () => this.help(role, () => this.pause(role, h))]]) el.querySelector('[data-' + k + ']').onclick = f;
    }
    results(title, html, h) {
      const el = this._card('<h1>' + title + '</h1>' + html + '<div class="row" style="margin-top:12px"><button class="big sel" data-n>Again</button><button class="big" data-m>Another show</button><button class="big" data-l>Back to the city</button></div>');
      el.querySelector('[data-n]').onclick = h.again; el.querySelector('[data-m]').onclick = h.menu; el.querySelector('[data-l]').onclick = h.leave;
    }

    // ---- during the show -----------------------------------------------------------------------------------------------
    hudShow(dancer) { this.hud.hidden = false; this.lane.hidden = !dancer; this.root.classList.toggle('dancing', dancer); this.root.querySelector('#theatre-house').style.display = dancer ? '' : 'none'; this.hint.innerHTML = dancer ? '' : 'E cheer &nbsp; F clap &nbsp; Z closer &nbsp; C look freely &nbsp; N next scene &nbsp; Esc pause'; this.hint.style.display = dancer ? 'none' : ''; }
    hudHide() { this.hud.hidden = true; this.say(null); }
    title(html) { if (this._title !== html) this.top.innerHTML = this._title = html; }
    house(v) { this.bar.style.width = Math.round(v) + '%'; this.bar.style.background = v < 25 ? '#b3392c' : v > 70 ? '#6fa05a' : '#c0794a'; }
    /** The announcer's line, Latin over English. */
    say(line, secs) { if (!line) { this.sayEl.style.opacity = 0; this.sayT = 0; return; } this.sayEl.querySelector('b').textContent = line.la; this.sayEl.querySelector('span').textContent = line.en; this.sayEl.style.opacity = 1; this.sayT = secs || 5; }
    note(text, secs) { this.noteEl.textContent = text; this.noteEl.style.opacity = 1; this.noteT = secs || 1; }
    fadeTo(a, ms) { this.fade.style.transition = 'opacity ' + (ms || 400) + 'ms'; this.fade.style.opacity = a; }
    tick(dt) {
      if (this.sayT > 0 && (this.sayT -= dt) <= 0) this.sayEl.style.opacity = 0;
      if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.noteEl.style.opacity = 0;
      this.flash = Math.max(0, this.flash - dt * 4);
    }
    /** What came of the last step: the ring lights up. */
    mark(q) { this.flash = 1; this.flashQ = q; }

    /** The signs come from the right; a pose is due when its sign is in the ring. */
    drawLane(show) {
      const cv = this.lane, r = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
      if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
      const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
      const y = h / 2, x0 = 92, px = 92, beat = show.beat; // px: pixels to a beat
      g.fillStyle = 'rgba(38,16,28,.62)'; g.beginPath(); g.roundRect ? g.roundRect(0, y - 34, w, 68, 34) : g.rect(0, y - 34, w, 68); g.fill();
      if (beat == null) { this._ring(g, x0, y, 0); return; }
      g.strokeStyle = 'rgba(241,217,138,.18)'; g.lineWidth = 1;
      for (let b = Math.ceil(beat - 1); b < beat + (w - x0) / px; b++) { const x = x0 + (b - beat) * px; g.globalAlpha = b % 4 ? 0.6 : 1.6 > 1 ? 1 : 1; g.beginPath(); g.moveTo(x, y - (b % 4 ? 12 : 24)); g.lineTo(x, y + (b % 4 ? 12 : 24)); g.stroke(); }
      g.globalAlpha = 1; this._ring(g, x0, y, Math.max(0, 1 - (beat - Math.floor(beat)) * 4));
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '26px "Segoe UI Symbol", "DejaVu Sans", Arial, sans-serif';
      for (const s of show.steps) {
        const x = x0 + (s.b - beat) * px, end = x + s.len * px;
        if (x > w - 24 || (s.state !== 'held' && s.state !== 'coming' && beat - s.b > 0.7) || end < 20) continue;
        const a = s.state === 'coming' ? Math.min(1, (w - x) / 90) : s.state === 'held' ? 1 : Math.max(0, 1 - (beat - s.b) / 0.7);
        g.globalAlpha = a; const c = s.state === 'missed' ? '#8a4038' : s.key === 'turn' ? '#d9b84a' : s.key === 'up' ? '#7fa7c9' : s.key === 'down' ? '#a96aa8' : '#cf8a5a';
        if (s.len) { g.fillStyle = c; g.globalAlpha = a * 0.45; const from = s.state === 'held' ? x0 : x; g.fillRect(from, y - 9, Math.max(0, end - from), 18); g.globalAlpha = a; }
        const X = s.state === 'held' ? x0 : x; g.fillStyle = c; g.beginPath(); g.arc(X, y, 23, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fffaf0'; g.fillText(R.signs[s.key], X, y + 1);
      }
      g.globalAlpha = 1;
    }
    _ring(g, x, y, pulse) {
      const c = this.flash > 0 ? ({ perfect: '#f6e27a', good: '#a9d08a', miss: '#d0493a' })[this.flashQ] : '#f1d98a';
      g.strokeStyle = c; g.lineWidth = 3 + 4 * this.flash + 1.5 * pulse; g.beginPath(); g.arc(x, y, 28 + 5 * this.flash, 0, Math.PI * 2); g.stroke();
    }
  }
  C.Ui = Ui;
})(window.Rome);
