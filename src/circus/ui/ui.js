/**
 * The race mode's screens, drawn as DOM over the game: the team choice, the race HUD, the results and the pause card.
 * While the mode runs the city's own HUD is hidden (the `circus-mode` class on body, set in mode.js); nothing here reads
 * or changes the city's interface.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.circus = Rome.circus || {});

  const CSS = `
  body.circus-mode #explore, body.circus-mode #hud, body.circus-mode #crosshair, body.circus-mode #target, body.circus-mode #markers,
  body.circus-mode #hint, body.circus-mode #coords, body.circus-mode #copied, body.circus-mode #settings, body.circus-mode #builder,
  body.circus-mode #docs, body.circus-mode #editbar, body.circus-mode #editcard, body.circus-mode #overlaymap { display: none !important; }
  #circus-ui { position: fixed; inset: 0; z-index: 60; font: 15px/1.35 Georgia, 'Times New Roman', serif; color: #f4ecd8; pointer-events: none; user-select: none; }
  #circus-ui * { box-sizing: border-box; }
  #circus-ui .screen { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(18,12,8,.78); pointer-events: auto; overflow: auto; padding: 18px; }
  #circus-ui h1 { margin: 0 0 4px; font-size: 30px; letter-spacing: .06em; font-weight: normal; }
  #circus-ui .sub { opacity: .8; margin: 0 0 14px; max-width: 760px; text-align: center; }
  #circus-ui .cards { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; }
  #circus-ui .card { width: 210px; border: 2px solid rgba(255,255,255,.18); border-radius: 6px; background: rgba(40,30,22,.92); cursor: pointer; overflow: hidden; transition: transform .1s, border-color .1s; }
  #circus-ui .card:hover { transform: translateY(-3px); }
  #circus-ui .card.on { border-color: #f1d98a; box-shadow: 0 0 0 2px #f1d98a55; }
  #circus-ui .card .band { height: 46px; display: flex; align-items: flex-end; padding: 4px 10px; font-size: 22px; color: #111; }
  #circus-ui .card .body { padding: 8px 10px 10px; font-size: 13px; }
  #circus-ui .card .latin { font-style: italic; opacity: .75; }
  #circus-ui .bar { display: flex; align-items: center; gap: 6px; margin: 2px 0; }
  #circus-ui .bar b { width: 62px; font-weight: normal; opacity: .75; }
  #circus-ui .bar i { display: block; height: 6px; background: #e7d8b0; border-radius: 3px; }
  #circus-ui .row { display: flex; gap: 14px; align-items: center; margin: 14px 0 6px; flex-wrap: wrap; justify-content: center; }
  #circus-ui .seg { display: inline-flex; border: 1px solid rgba(255,255,255,.3); border-radius: 4px; overflow: hidden; }
  #circus-ui .seg button { background: transparent; color: inherit; border: 0; padding: 5px 12px; font: inherit; cursor: pointer; }
  #circus-ui .seg button.on { background: #f1d98a; color: #1a120a; }
  #circus-ui button.go { background: #f1d98a; color: #1a120a; border: 0; padding: 9px 26px; font: inherit; font-size: 17px; border-radius: 4px; cursor: pointer; }
  #circus-ui button.go:disabled { opacity: .4; cursor: default; }
  #circus-ui button.plain { background: transparent; color: inherit; border: 1px solid rgba(255,255,255,.35); padding: 8px 18px; font: inherit; border-radius: 4px; cursor: pointer; }
  #circus-ui .keys { margin-top: 12px; font-size: 12.5px; opacity: .8; text-align: center; max-width: 760px; }
  #circus-ui kbd { background: rgba(255,255,255,.14); border-radius: 3px; padding: 0 5px; font-family: inherit; }
  #circus-ui .hud { position: absolute; inset: 0; }
  #circus-ui .tl { position: absolute; top: 14px; left: 16px; text-shadow: 0 1px 3px #000; }
  #circus-ui .tl .big { font-size: 38px; line-height: 1; }
  #circus-ui .tr { position: absolute; top: 14px; right: 16px; text-align: right; text-shadow: 0 1px 3px #000; min-width: 190px; }
  #circus-ui .tr div { white-space: nowrap; padding: 1px 0; }
  #circus-ui .tr .you { color: #f1d98a; }
  #circus-ui .dot { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 6px; border: 1px solid rgba(0,0,0,.5); }
  #circus-ui .bl { position: absolute; left: 16px; bottom: 16px; width: 250px; text-shadow: 0 1px 3px #000; }
  #circus-ui .meter { height: 9px; background: rgba(0,0,0,.45); border-radius: 5px; overflow: hidden; margin: 4px 0 8px; }
  #circus-ui .meter i { display: block; height: 100%; background: #e7d8b0; }
  #circus-ui .meter.whip i { background: #a9966a; }
  #circus-ui .meter.whip.ready i { background: #e7d8b0; }
  #circus-ui .meter.whip.now { box-shadow: 0 0 10px 2px #f1d98a; }
  #circus-ui .meter.whip.now i { background: #ffd34d; }
  #circus-ui .meter.tip i { background: #e05a3a; }
  #circus-ui .eggs { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); font-size: 22px; letter-spacing: .12em; text-shadow: 0 1px 3px #000; text-align: center; }
  #circus-ui .banner { position: absolute; top: 28%; left: 0; right: 0; text-align: center; text-shadow: 0 2px 6px #000; }
  #circus-ui .banner .t { font-size: 54px; letter-spacing: .05em; }
  #circus-ui .banner .s { font-size: 20px; opacity: .9; }
  #circus-ui .edge { position: absolute; inset: 0; box-shadow: inset 0 0 120px 30px rgba(224,60,40,0); transition: box-shadow .12s; }
  #circus-ui .res { background: rgba(40,30,22,.95); border-radius: 6px; padding: 16px 22px; min-width: 560px; max-width: 760px; }
  #circus-ui .res table { width: 100%; border-collapse: collapse; margin: 8px 0 12px; }
  #circus-ui .res td, #circus-ui .res th { padding: 3px 8px; text-align: left; font-weight: normal; border-bottom: 1px solid rgba(255,255,255,.08); }
  #circus-ui .res tr.you td { color: #f1d98a; }
  `;

  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
  const hex = (n) => '#' + ('000000' + n.toString(16)).slice(-6);
  const fmtTime = (t) => (t == null ? '' : Math.floor(t / 60) + ':' + ('0' + (t % 60).toFixed(1)).slice(-4));
  const sest = (n) => n.toLocaleString('en-GB') + ' HS';

  class Ui {
    constructor() {
      if (!document.getElementById('circus-css')) { const st = el('style'); st.id = 'circus-css'; st.textContent = CSS; document.head.appendChild(st); }
      this.root = el('div'); this.root.id = 'circus-ui'; document.body.appendChild(this.root);
      this.screen = null; this.hudEl = null; this._bannerT = 0; this.keys = {}; this.pauseKeys = null;
    }

    _clear() { if (this.screen) { this.screen.remove(); this.screen = null; } this.keys = {}; }

    /** A key pressed while a screen is up: runs that screen's binding, if it has one. Returns true if one ran. */
    key(code) {
      const f = this._pause ? this.pauseKeys && this.pauseKeys[code] : this.keys[code];
      if (f) { f(); return true; }
      return false;
    }
    get screenUp() { return !!(this.screen || this._pause); }

    /** The team choice. onStart({ faction, laps, difficulty }). */
    team(opts, onStart, onLeave) {
      this._clear(); this.hide();
      const R = C.rules;
      const s = (this.screen = el('div', 'screen'));
      s.appendChild(el('h1', '', 'Ludi Circenses'));
      s.appendChild(el('p', 'sub', 'The Circus Maximus, ' + R.occasion + '. The games are given by ' + R.editor + '. Twelve quadrigae in the twelve carceres, three to a faction, up to seven laps round the spina. Choose your colour.'));
      const cards = el('div', 'cards'); s.appendChild(cards);
      let chosen = opts.faction || null, role = opts.role || 'driver';
      const go = el('button', 'go', 'To the carceres');
      const hint = el('p', 'sub', '');
      const refresh = () => {
        go.disabled = role === 'driver' && !chosen;
        go.textContent = (role === 'driver' ? 'To the carceres' : 'To your seat') + ' (Enter)';
        hint.textContent = role === 'driver' ? 'Choose the colour you will drive for.' : 'You watch from the Aventine side, across the arena from the imperial box. Pick the colour you cheer for, or none.';
      };
      const nodes = [];
      for (const f of C.factions) {
        const col = hex(Rome.palette[f.colour]);
        const bar = (n, v) => '<div class="bar"><b>' + n + '</b><i style="width:' + Math.round(v * 110) + 'px"></i></div>';
        const c = el('div', 'card', '<div class="band" style="background:' + col + '">' + f.name + '</div><div class="body"><div class="latin">' + f.latin + ' · ' + f.god + '</div>'
          + '<div style="margin:4px 0 6px">' + f.blurb + '</div>' + bar('Speed', f.speed) + bar('Stamina', f.stamina) + bar('Nerve', f.nerve)
          + '<div style="margin-top:6px;opacity:.75">Supporters: ' + f.folk + '</div></div>');
        c.addEventListener('click', () => { chosen = f.id; nodes.forEach((n) => n.classList.toggle('on', n === c)); refresh(); });
        if (chosen === f.id) c.classList.add('on');
        nodes.push(c); cards.appendChild(c);
      }
      const row = el('div', 'row'); s.appendChild(row);
      let laps = opts.laps || R.laps, diff = opts.difficulty || 1;
      const seg = (label, items, get, set) => {
        const wrap = el('span', '', label + ' '); const box = el('span', 'seg'); wrap.appendChild(box);
        for (const [text, val] of items) {
          const b = el('button', get() === val ? 'on' : '', text);
          b.addEventListener('click', () => { set(val); for (const x of box.children) x.classList.remove('on'); b.classList.add('on'); });
          box.appendChild(b);
        }
        wrap.btns = box.children;
        return wrap;
      };
      const roleSeg = seg('You', [['Drive a chariot', 'driver'], ['Watch from the stands', 'spectator']], () => role, (v) => { role = v; refresh(); });
      row.appendChild(roleSeg);
      row.appendChild(seg('Laps', R.lapOptions.map((n) => [String(n), n]), () => laps, (v) => { laps = v; }));
      row.appendChild(seg('Drivers', [['Novice', 0.82], ['Driver', 1], ['Champion', 1.12]], () => diff, (v) => { diff = v; }));
      const act = el('div', 'row'); s.appendChild(act);
      const back = el('button', 'plain', 'Back to the city (Esc)');
      back.addEventListener('click', () => onLeave());
      go.addEventListener('click', () => { if (role === 'spectator' || chosen) onStart({ faction: chosen, laps, difficulty: diff, role }); });
      s.insertBefore(hint, act); refresh();
            this.keys = { Enter: () => { if (role === 'spectator' || chosen) onStart({ faction: chosen, laps, difficulty: diff, role }); }, NumpadEnter: null,
        Tab: () => { const b = roleSeg.btns[role === 'driver' ? 1 : 0]; if (b && b.click) b.click(); } };
      ['Digit1', 'Digit2', 'Digit3', 'Digit4'].forEach((k, i) => { this.keys[k] = () => { if (nodes[i] && nodes[i].click) nodes[i].click(); }; });
      this.keys.Numpad1 = this.keys.Digit1; this.keys.Numpad2 = this.keys.Digit2; this.keys.Numpad3 = this.keys.Digit3; this.keys.Numpad4 = this.keys.Digit4;
      this.keys.NumpadEnter = this.keys.Enter;
      act.appendChild(back); act.appendChild(go);
      s.appendChild(el('div', 'keys', Rome.keys.fill('<kbd>1</kbd> to <kbd>4</kbd> choose a faction · <kbd>Tab</kbd> drive or watch · <kbd>Enter</kbd> start · <kbd>Esc</kbd> back to the city.<br>Driving: <kbd>{race.left}</kbd> <kbd>{race.right}</kbd> steer · <kbd>{race.whip}</kbd> whip · <kbd>{race.check}</kbd> check the team · <kbd>{race.leanleft}</kbd> <kbd>{race.leanright}</kbd> lean into the turn · <kbd>{race.cut}</kbd> cut the reins after a wreck · <kbd>{view}</kbd> camera (first person, chase, stands) · mouse: look round in first person · <kbd>Esc</kbd> pause, the sound, or leave. In the stands: mouse or arrows look, <kbd>A</kbd> <kbd>D</kbd> move along the row, <kbd>{zoom}</kbd> or the right mouse button zoom, <kbd>{view}</kbd> follow the leader.<br>'
        + 'Keep to your lane until the white line, then take the turn at the meta as tight as the horses allow, but not tighter: a wheel that lifts means a naufragium.<br>Use the whip as you come out of a turn, when its bar glows gold. Used too soon or in the turn it only tires the horses. Ride close behind another chariot to rest them, and save some strength for the last laps.')));
      this.root.appendChild(s);
    }

    /** Builds the HUD once; `update` fills it. */
    hudShow() {
      this._clear(); this.hide();
      const h = (this.hudEl = el('div', 'hud'));
      h.innerHTML = '<div class="edge"></div><div class="eggs"></div>'
        + '<div class="tl"><div class="big"></div><div class="lap"></div></div><div class="tr"></div>'
        + '<div class="bl"><div class="spd"></div><div class="mt"><div class="stl">Stamina</div><div class="meter st"><i></i></div><div class="whl">Whip</div><div class="meter whip"><i></i></div><div>Balance</div><div class="meter tip"><i></i></div></div><div class="msg" style="opacity:.8"></div></div>'
        + '<div class="banner"><div class="t"></div><div class="s"></div></div>';
      this.q = {
        edge: h.querySelector('.edge'), eggs: h.querySelector('.eggs'), big: h.querySelector('.big'), lap: h.querySelector('.lap'), tr: h.querySelector('.tr'),
        spd: h.querySelector('.spd'), mt: h.querySelector('.mt'), st: h.querySelector('.st i'), stl: h.querySelector('.stl'), whl: h.querySelector('.whl'), whip: h.querySelector('.meter.whip'), whipI: h.querySelector('.meter.whip i'), tip: h.querySelector('.tip i'), msg: h.querySelector('.msg'),
        bt: h.querySelector('.banner .t'), bs: h.querySelector('.banner .s'),
      };
      this.root.appendChild(h);
    }

    update(s) {
      const q = this.q; if (!q) return;
      q.mt.style.display = s.spectator ? 'none' : '';
      q.big.textContent = s.spectator ? s.bigText : (s.place ? ordinal(s.place) + ' of ' + s.total : '');
      q.lap.textContent = s.lapText || '';
      let eggs = '', dol = '';
      for (let i = 0; i < s.laps; i++) { eggs += i < s.lapsDone ? '○' : '●'; }
      q.eggs.innerHTML = '<span title="Eggs: the laps still to run">' + eggs + '</span>';
      q.tr.innerHTML = s.board.map((b) => '<div class="' + (b.you ? 'you' : '') + '"><span class="dot" style="background:' + b.colour + '"></span>' + b.rank + '. ' + b.name + (b.tag ? ' <small>' + b.tag + '</small>' : '') + '</div>').join('');
      q.spd.textContent = s.spectator ? s.hint : Math.round(s.speed * 3.6) + ' km/h · ' + s.cam + ' camera';
      q.st.style.width = Math.round(s.stamina * 100) + '%'; q.tip.style.width = Math.round(Math.min(1, s.tip) * 100) + '%';
      if (!s.spectator) {
        const now = s.whip === 'good', ready = s.whip !== 'poor';
        q.stl.textContent = s.draft > 0.5 ? 'Stamina: resting behind a rival' : 'Stamina';
        q.whl.textContent = now ? 'Whip: now!' : ready ? 'Whip: ready' : s.breath >= 1 ? 'Whip: not in the turn' : 'Whip: they catch their breath';
        q.whip.className = 'meter whip' + (now ? ' now' : ready ? ' ready' : '');
        q.whipI.style.width = Math.round(s.breath * 100) + '%';
      }
      q.edge.style.boxShadow = 'inset 0 0 120px 30px rgba(224,60,40,' + (s.tip > 0.5 ? Math.min(0.7, (s.tip - 0.4)) : 0) + ')';
      q.msg.textContent = s.msg || '';
      if (this._bannerT > 0) { this._bannerT -= s.dt; if (this._bannerT <= 0) { q.bt.textContent = ''; q.bs.textContent = ''; } }
    }

    banner(title, sub, secs) {
      if (!this.q) return;
      this.q.bt.textContent = title || ''; this.q.bs.textContent = sub || ''; this._bannerT = secs || 2;
    }

    pause(on, onResume, onLeave, onRestart) {
      if (this._pause) { this._pause.remove(); this._pause = null; this.pauseKeys = null; }
      if (!on) return;
      const p = (this._pause = el('div', 'screen'));
      p.style.background = 'rgba(18,12,8,.6)';
      p.appendChild(el('h1', '', 'Paused'));
      const r = el('div', 'row'); p.appendChild(r);
      this.pauseKeys = { Enter: onResume, KeyR: onRestart };
      for (const [t, f, cls] of [['Resume (Esc)', onResume, 'go'], ['Run it again (R)', onRestart, 'plain'], ['Sound', () => Rome.ui.openSound(), 'plain'], ['Leave the games', onLeave, 'plain']]) {
        const b = el('button', cls, t); b.addEventListener('click', f); r.appendChild(b);
      }
      p.appendChild(el('div', 'keys', 'Esc or Enter resumes · R runs it again'));
      this.root.appendChild(p);
    }

    /** results: { rows: [{ place, name, faction (name), colour, time, status, prize, you }], you: { place, prize, fee, injury, text } } */
    results(res, onAgain, onTeam, onLeave) {
      this._clear();
      const s = (this.screen = el('div', 'screen'));
      s.style.background = 'rgba(18,12,8,.55)';
      const box = el('div', 'res'); s.appendChild(box);
      box.appendChild(el('h1', '', res.title));
      box.appendChild(el('div', 'sub', res.text));
      let t = '<table><tr><th>#</th><th>Driver</th><th>Faction</th><th>Time</th><th></th><th>Prize</th></tr>';
      for (const r of res.rows) t += '<tr class="' + (r.you ? 'you' : '') + '"><td>' + r.place + '</td><td>' + r.name + '</td><td><span class="dot" style="background:' + r.colour + '"></span>' + r.faction + '</td><td>' + fmtTime(r.time) + '</td><td>' + (r.time == null ? r.status : '') + '</td><td>' + (r.prize ? sest(r.prize) : '') + '</td></tr>';
      box.appendChild(el('div', '', t + '</table>'));
      const row = el('div', 'row'); box.appendChild(row);
      this.keys = { Enter: onAgain, NumpadEnter: onAgain, KeyT: onTeam };
      for (const [txt, f, cls] of [['Race again (Enter)', onAgain, 'go'], ['Change team (T)', onTeam, 'plain'], ['Back to the city (Esc)', onLeave, 'plain']]) {
        const b = el('button', cls, txt); b.addEventListener('click', f); row.appendChild(b);
      }
      this.root.appendChild(s);
    }

    hide() { if (this.hudEl) { this.hudEl.remove(); this.hudEl = null; this.q = null; } if (this._pause) { this._pause.remove(); this._pause = null; } }
    destroy() { this.root.remove(); }
  }

  function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : (n % 10 < 4 ? n % 10 : 0)]); }

  C.Ui = Ui;
  C.fmtTime = fmtTime;
})(window.Rome);
