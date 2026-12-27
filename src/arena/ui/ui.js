/**
 * The mode's screens and HUD (plain DOM, injected CSS): role and type choice, the programme card, the spectator's HUD, banners, the pause and results cards, the controls card. While the mode runs the city's own HUD
 * is hidden (the `arena-mode` class on body, set in mode.js); nothing here reads the city.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const R = C.rules;
  const CSS = `
  body.arena-mode #explore, body.arena-mode #hud, body.arena-mode #crosshair, body.arena-mode #target, body.arena-mode #markers,
  body.arena-mode #hint, body.arena-mode #coords, body.arena-mode #copied, body.arena-mode #settings, body.arena-mode #builder,
  body.arena-mode #docs, body.arena-mode #editbar, body.arena-mode #editcard, body.arena-mode #overlaymap { display: none !important; }
  #arena-ui { position: fixed; inset: 0; z-index: 60; pointer-events: none; font: 15px Georgia, 'Times New Roman', serif; color: #f4ecd8; }
  #arena-ui * { box-sizing: border-box; }
  #arena-ui .card { pointer-events: auto; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(760px, 94vw); max-height: 92vh; overflow: auto; background: rgba(28,20,12,.93); border: 1px solid rgba(241,217,138,.6); border-radius: 8px; padding: 18px 24px; box-shadow: 0 8px 40px rgba(0,0,0,.6); }
  #arena-ui h1 { font-size: 26px; margin: 0 0 2px; letter-spacing: .04em; color: #f1d98a; font-weight: normal; }
  #arena-ui h2 { font-size: 17px; margin: 14px 0 6px; color: #e8cf86; font-weight: normal; }
  #arena-ui p { margin: 4px 0; line-height: 1.4; } #arena-ui .dim { color: #bfae86; font-size: 13px; }
  #arena-ui .row { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0; }
  #arena-ui button { pointer-events: auto; font: inherit; color: #f4ecd8; background: rgba(120,84,40,.55); border: 1px solid rgba(241,217,138,.5); border-radius: 5px; padding: 7px 14px; cursor: pointer; }
  #arena-ui button:hover { background: rgba(160,112,52,.75); } #arena-ui button.sel { background: rgba(190,140,50,.85); border-color: #fff0b0; color: #1a1209; }
  #arena-ui button.big { padding: 10px 22px; font-size: 17px; } #arena-ui .opt { flex: 1 1 200px; text-align: left; }
  #arena-ui .opt b { display: block; color: #f1d98a; } #arena-ui .opt.sel b { color: #1a1209; } #arena-ui .opt small { display: block; opacity: .85; font-size: 12.5px; line-height: 1.25; margin-top: 2px; }
  #arena-ui table { border-collapse: collapse; width: 100%; font-size: 14px; } #arena-ui td { padding: 2px 8px 2px 0; vertical-align: top; } #arena-ui td:first-child { color: #f1d98a; white-space: nowrap; }
  #arena-ui .ticket { display: inline-block; background: #d9c48f; color: #2b1d0c; padding: 6px 14px; border-radius: 4px; border: 2px dashed #7a5a2c; font-family: monospace; }
  #arena-ui label { margin-right: 14px; }
  #arena-hud { position: absolute; inset: 0; }
  #arena-hud .bars { position: absolute; left: 22px; bottom: 22px; width: 250px; }
  #arena-hud .bar { height: 10px; background: rgba(0,0,0,.5); border: 1px solid rgba(241,217,138,.5); margin: 4px 0; position: relative; }
  #arena-hud .bar i { position: absolute; left: 0; top: 0; bottom: 0; background: #b3392c; } #arena-hud .bar.st i { background: #d9b84a; } #arena-hud .bar.fav i { background: #6fa05a; } #arena-hud .bar.mood i { background: #c0794a; }
  #arena-hud .lbl { font-size: 12px; color: #d9c48f; text-shadow: 0 1px 2px #000; }
  #arena-hud .top { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); text-align: center; text-shadow: 0 1px 3px #000; font-size: 16px; }
  #arena-hud .foe { position: absolute; top: 14px; right: 22px; width: 220px; text-align: right; text-shadow: 0 1px 3px #000; }
  #arena-hud .hint { position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%); font-size: 13px; color: #e6d9b4; text-shadow: 0 1px 3px #000; text-align: center; max-width: 60vw; }
  #arena-hud .msg { position: absolute; bottom: 70px; left: 50%; transform: translateX(-50%); font-size: 20px; text-shadow: 0 2px 4px #000; text-align: center; }
  #arena-hud .ammo { position: absolute; bottom: 54px; right: 22px; text-align: right; font-size: 16px; text-shadow: 0 1px 3px #000; }
  #arena-banner { position: absolute; left: 50%; top: 18%; transform: translateX(-50%); text-align: center; text-shadow: 0 2px 6px #000; transition: opacity .5s; opacity: 0; }
  #arena-banner b { display: block; font-size: 34px; color: #f1d98a; letter-spacing: .05em; font-weight: normal; } #arena-banner span { font-size: 17px; }
  #arena-fade { position: absolute; inset: 0; background: #000; pointer-events: none; opacity: 0; }
  `;

  class Ui {
    constructor() {
      this.style = document.createElement('style'); this.style.textContent = CSS; document.head.appendChild(this.style);
      this.root = document.createElement('div'); this.root.id = 'arena-ui';
      this.root.innerHTML = '<div id="arena-hud" hidden></div><div id="arena-banner"><b></b><span></span></div><div id="arena-fade"></div><div id="arena-card"></div>';
      document.body.appendChild(this.root);
      this.hud = this.root.querySelector('#arena-hud'); this.card = this.root.querySelector('#arena-card'); this.bannerEl = this.root.querySelector('#arena-banner');
      this.fade = this.root.querySelector('#arena-fade');
      this.bannerT = 0; this.built = null; this.cache = {};
    }
    destroy() { this.root.remove(); this.style.remove(); }

    _card(html) { this.card.innerHTML = '<div class="card">' + html + '</div>'; return this.card.firstChild; }
    hideCard() { this.card.innerHTML = ''; }

    // ---- the choice screen ------------------------------------------------------------------------------------------
    /** o = remembered options; onStart(options); onLeave(). */
    menu(o, onStart, onLeave, career) {
      this.hud.hidden = true;
      const el = this._card('');
      const draw = () => {
        const S = C.play.rules.skills, types = Object.keys(R.types).filter((k) => k !== 'venator');
        let h = '<h1>Munera et Venationes</h1><p class="dim">' + R.occasion + '. Septimius Severus is in Britain; his sons Caracalla and Geta sit in the imperial box.</p>';
        h += '<h2>Who will you be?</h2><div class="row">';
        for (const [id, n, g] of [['gladiator', 'Gladiator', 'Fight one on one under a referee, with shield, blade and breath. The crowd and the editor judge the one who falls.'], ['hunter', 'Beast hunter (venator)', 'The morning hunt: spear, javelins and bow against lions, bears, boars and bulls.'], ['spectator', 'Spectator', 'Take your seat by rank and watch a full day of games. Cheer, call for mercy, catch a token.']])
          h += '<button class="opt ' + (o.role === id ? 'sel' : '') + '" data-role="' + id + '"><b>' + n + '</b><small>' + g + '</small></button>';
        h += '</div>';
        if (o.role === 'gladiator') {
          h += '<h2>Your type</h2><div class="row">';
          for (const k of types) h += '<button class="opt ' + (o.type === k ? 'sel' : '') + '" data-type="' + k + '"><b>' + R.types[k].name + '</b><small>' + R.types[k].gloss + ' <b>F: ' + S[k].name + '</b>' + S[k].tip + '.</small></button>';
          h += '</div><h2>Rules and opponents</h2><div class="row">';
          for (const k of ['novice', 'fighter', 'champion']) h += '<button class="' + (o.difficulty === k ? 'sel' : '') + '" data-diff="' + k + '">' + k[0].toUpperCase() + k.slice(1) + '</button>';
          h += '<span style="width:14px"></span>';
          h += '<button class="' + (o.rules === 'mercy' ? 'sel' : '') + '" data-rules="mercy">Mercy: you are never killed</button><button class="' + (o.rules === 'authentic' ? 'sel' : '') + '" data-rules="authentic">Authentic: the editor may refuse missio</button></div>';
          if (career && career.bouts) h += '<p class="dim">Your career so far: ' + career.bouts + ' bouts, ' + career.wins + ' won, ' + career.cash.toLocaleString('en-GB') + ' sesterces' + (career.free ? ', free by the rudis.' : '. The rudis, the wooden sword of freedom, comes at ' + R.prizes.rudisWins + ' wins.') + '</p>';
        } else if (o.role === 'hunter') {
          h += '<h2>The hunt</h2><p>Three waves, with other animals each time, and venatores of the Ludus Matutinus beside you. The animals rise through the hatches: use the javelins and the bow while they are far, and the spear up close. Do not stand before a charge: spring aside, or put a rock between.</p><div class="row">';
          for (const k of ['novice', 'fighter', 'champion']) h += '<button class="' + (o.difficulty === k ? 'sel' : '') + '" data-diff="' + k + '">' + ({ novice: 'Easier', fighter: 'Normal', champion: 'Harder' })[k] + '</button>';
          h += '</div>';
        } else {
          h += '<h2>Your ticket</h2><div class="row">';
          for (const [k, r] of Object.entries(R.ranks)) h += '<button class="opt ' + (o.rank === k ? 'sel' : '') + '" data-rank="' + k + '"><b>' + r.name + '</b><small>' + r.gloss + '</small></button>';
          h += '</div><p>Your tessera: <span class="ticket">' + this.ticket(o) + '</span></p>';
        }
        h += '<h2>Mouse and display</h2><div class="row"><label>Look speed <input type="range" min="0.4" max="2.4" step="0.1" value="' + o.sens + '" data-sens></label><label><input type="checkbox" data-invert ' + (o.invert ? 'checked' : '') + '> invert Y</label><label><input type="checkbox" data-calm ' + (o.calm ? 'checked' : '') + '> reduced violence (no red)</label><label><input type="checkbox" data-velarium ' + (o.velarium ? 'checked' : '') + '> velarium (the awning)</label></div>';
        h += '<div class="row" style="margin-top:14px"><button class="big sel" data-go>' + ({ gladiator: 'Enter the Ludus Magnus passage', hunter: 'Go to the hatches', spectator: 'Climb to your seat' })[o.role] + '</button><button class="big" data-help>Controls</button><button class="big" data-leave>Leave the Colosseum</button></div><p class="dim">Esc pauses once you are in. The mouse is captured; click the view to take it back.</p>';
        el.innerHTML = h;
        el.querySelectorAll('[data-role]').forEach((b) => b.onclick = () => { o.role = b.dataset.role; draw(); });
        el.querySelectorAll('[data-type]').forEach((b) => b.onclick = () => { o.type = b.dataset.type; draw(); });
        el.querySelectorAll('[data-diff]').forEach((b) => b.onclick = () => { o.difficulty = b.dataset.diff; draw(); });
        el.querySelectorAll('[data-rules]').forEach((b) => b.onclick = () => { o.rules = b.dataset.rules; draw(); });
        el.querySelectorAll('[data-rank]').forEach((b) => b.onclick = () => { o.rank = b.dataset.rank; draw(); });
        el.querySelector('[data-sens]').oninput = (e) => { o.sens = +e.target.value; };
        el.querySelector('[data-invert]').onchange = (e) => { o.invert = e.target.checked; };
        el.querySelector('[data-calm]').onchange = (e) => { o.calm = e.target.checked; };
        el.querySelector('[data-velarium]').onchange = (e) => { o.velarium = e.target.checked; };
        el.querySelector('[data-go]').onclick = () => onStart(o);
        el.querySelector('[data-leave]').onclick = onLeave;
        el.querySelector('[data-help]').onclick = () => this.help(o.role, draw);
      };
      draw();
    }
    ticket(o) {
      const rank = o.rank || 'citizen', s = (rank.length * 7 + (o.ticketSeed || 3)) % 17 + 1, row = (rank.length * 3 + 2) % 9 + 2, seat = (rank.length * 11 + 5) % 40 + 1;
      return { senator: 'PODIUM', eques: 'MAEN. I', citizen: 'MAEN. II', poor: 'MAEN. SUMMUM' }[rank] + ' · CUN. ' + 'ABCDEFGHIKLMNOPQR'[s % 17] + ' · GRAD. ' + row + ' · LOC. ' + seat;
    }
    help(role, back) {
      const rows = (role === 'spectator' ? R.controls : C.play.rules.controls)[role];
      this._card('<h1>Controls</h1><table>' + rows.map((r) => '<tr><td>' + Rome.keys.fill(r[0]) + '</td><td>' + r[1] + '</td></tr>').join('') + '</table><p class="dim">If the browser refuses to capture the mouse, hold the left button and drag to look.</p><div class="row"><button class="big sel" data-ok>Back</button></div>').querySelector('[data-ok]').onclick = back;
    }

    // ---- the HUD -----------------------------------------------------------------------------------------------------
    hudShow(kind) {
      this.kind = kind; this.hud.hidden = false; this.cache = {};
      this.hud.innerHTML = '<div class="top"></div><div class="foe"></div><div class="bars"></div><div class="ammo"></div><div class="msg"></div><div class="hint"></div>';
      this.q = { top: this.hud.querySelector('.top'), foe: this.hud.querySelector('.foe'), bars: this.hud.querySelector('.bars'), ammo: this.hud.querySelector('.ammo'), msg: this.hud.querySelector('.msg'), hint: this.hud.querySelector('.hint') };
    }
    hudHide() { this.hud.hidden = true; }
    _set(key, el, html) { if (this.cache[key] !== html) { this.cache[key] = html; el.innerHTML = html; } }
    /** d = { top, foe, bars: [{label, v (0..1), cls}], ammo, msg, hint } */
    update(d) {
      if (this.hud.hidden || !this.q) return;
      this._set('top', this.q.top, d.top || ''); this._set('foe', this.q.foe, d.foe || '');
      let b = '';
      for (const x of d.bars || []) b += '<div class="lbl">' + x.label + '</div><div class="bar ' + (x.cls || '') + '"><i style="width:' + Math.round(Math.max(0, Math.min(1, x.v)) * 100) + '%"></i></div>';
      this._set('bars', this.q.bars, b); this._set('ammo', this.q.ammo, d.ammo || ''); this._set('msg', this.q.msg, d.msg || ''); this._set('hint', this.q.hint, d.hint || '');
    }
    banner(title, text, secs) {
      this.bannerEl.querySelector('b').textContent = title || ''; this.bannerEl.querySelector('span').textContent = text || '';
      this.bannerEl.style.opacity = 1; this.bannerT = secs || 3;
    }
    tick(dt) { if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.bannerEl.style.opacity = 0; } }
    fadeTo(a, ms) { this.fade.style.transition = 'opacity ' + (ms || 400) + 'ms'; this.fade.style.opacity = a; }

    // ---- cards ---------------------------------------------------------------------------------------------------------
    pause(on, h) {
      if (!on) { this.hideCard(); return; }
      const el = this._card('<h1>Paused</h1><p>Click to return to the arena.</p><div class="row"><button class="big sel" data-r>Resume</button><button class="big" data-c>Controls</button><button class="big" data-q>Sound</button><button class="big" data-s>Restart</button><button class="big" data-m>Change role</button><button class="big" data-l>Leave the Colosseum</button></div>');
      el.querySelector('[data-r]').onclick = h.resume; el.querySelector('[data-s]').onclick = h.restart; el.querySelector('[data-m]').onclick = h.menu; el.querySelector('[data-l]').onclick = h.leave;
      el.querySelector('[data-q]').onclick = () => Rome.ui.openSound();
      el.querySelector('[data-c]').onclick = () => { this.help(h.role, () => this.pause(true, h)); };
    }
    results(d, h) {
      const el = this._card('<h1>' + d.title + '</h1>' + d.html + '<div class="row" style="margin-top:12px">' + (h.next ? '<button class="big sel" data-n>' + (d.nextLabel || 'Next') + '</button>' : '') + '<button class="big" data-m>Change role</button><button class="big" data-l>Leave the Colosseum</button></div>');
      if (h.next) el.querySelector('[data-n]').onclick = h.next; el.querySelector('[data-m]').onclick = h.menu; el.querySelector('[data-l]').onclick = h.leave;
    }
    placard(p) {
      const t = (x) => '<td><b>' + x.name + '</b> <span class="dim">' + R.types[x.type].name + '</span><br><span class="dim">' + x.ludus + ', ' + x.record + '</span></td>';
      this.banner('Pair ' + p.index + ' of ' + p.of, p.a.name + ' (' + R.types[p.a.type].name + ') against ' + p.b.name + ' (' + R.types[p.b.type].name + ')', 6);
    }
    note(html, secs) { this.banner('', html, secs || 4); }
  }
  C.Ui = Ui;
})(window.Rome);
