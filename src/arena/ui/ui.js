/**
 * The mode's screens and HUD (plain DOM, injected CSS): role and type choice, the programme card, the HUD (stamina,
 * vitality, wounds, favour), banners, the pause and results cards, the controls card. While the mode runs the city's own HUD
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
  #arena-hud .wounds { display: flex; gap: 6px; margin-top: 4px; } #arena-hud .wounds span { font-size: 12px; padding: 1px 6px; border-radius: 3px; background: rgba(0,0,0,.5); color: #cfc3a0; }
  #arena-hud .top { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); text-align: center; text-shadow: 0 1px 3px #000; font-size: 16px; }
  #arena-hud .foe { position: absolute; top: 14px; right: 22px; width: 220px; text-align: right; text-shadow: 0 1px 3px #000; }
  #arena-hud .hint { position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%); font-size: 13px; color: #e6d9b4; text-shadow: 0 1px 3px #000; text-align: center; max-width: 60vw; }
  #arena-hud .msg { position: absolute; bottom: 70px; left: 50%; transform: translateX(-50%); font-size: 20px; text-shadow: 0 2px 4px #000; text-align: center; }
  #arena-hud .dot { position: absolute; left: 50%; top: 50%; width: 5px; height: 5px; margin: -2px 0 0 -2px; border-radius: 50%; background: rgba(255,245,210,.85); box-shadow: 0 0 2px #000; }
  #arena-hud .dot { box-sizing: border-box; transition: width .07s, height .07s, margin .07s, background .07s, opacity .1s; }
  #arena-hud .dot.reach { width: 7px; height: 7px; margin: -3px 0 0 -3px; background: #f0b45a; box-shadow: 0 0 7px rgba(255,150,40,.9); }
  #arena-hud .dot.swing { width: 9px; height: 9px; margin: -4px 0 0 -4px; background: #f1d98a; }
  #arena-hud .dot.guard { width: 22px; height: 22px; margin: -11px 0 0 -11px; background: transparent; border: 2px solid rgba(255,245,210,.9); }
  #arena-hud .dot.hit { width: 13px; height: 13px; margin: -6px 0 0 -6px; background: #e8483a; }
  #arena-hud .dot.tired { opacity: .4; }
  #arena-hud .line, #arena-hud .cue { position: absolute; left: 50%; width: 0; height: 0; border: solid transparent; opacity: 0; }
  #arena-hud .line { margin-left: -6px; border-width: 0 6px 5px; } #arena-hud .line.high { opacity: .8; top: calc(50% - 24px); border-bottom-color: #f4ecd8; } #arena-hud .line.low { opacity: .8; top: calc(50% + 19px); border-width: 5px 6px 0; border-top-color: #f4ecd8; }
  #arena-hud .line.fast { filter: drop-shadow(0 0 5px #ffd75a) brightness(1.3); transform: scale(1.7); }
  #arena-hud .cue { margin-left: -26px; border-width: 0 26px 16px; } #arena-hud .cue.high { opacity: .9; top: calc(50% - 74px); border-bottom-color: #f0a83a; } #arena-hud .cue.low { opacity: .9; top: calc(50% + 58px); border-width: 16px 26px 0; border-top-color: #f0a83a; }
  #arena-hud .cue.high.heavy { border-bottom-color: #e8483a; } #arena-hud .cue.low.heavy { border-top-color: #e8483a; }
  #arena-hud .ammo { position: absolute; bottom: 54px; right: 22px; text-align: right; font-size: 16px; text-shadow: 0 1px 3px #000; }
  #arena-banner { position: absolute; left: 50%; top: 18%; transform: translateX(-50%); text-align: center; text-shadow: 0 2px 6px #000; transition: opacity .5s; opacity: 0; }
  #arena-banner b { display: block; font-size: 34px; color: #f1d98a; letter-spacing: .05em; font-weight: normal; } #arena-banner span { font-size: 17px; }
  #arena-edge { position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 0 0 rgba(122,29,24,0); transition: box-shadow .12s; }
  #arena-eyes { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse 46% 36% at 50% 50%, transparent 88%, rgba(8,6,4,.9) 100%); display: none; }
  #arena-fade { position: absolute; inset: 0; background: #000; pointer-events: none; opacity: 0; }
  #arena-flash { position: absolute; inset: 0; background: #fff; pointer-events: none; opacity: 0; }
  `;

  class Ui {
    constructor() {
      this.style = document.createElement('style'); this.style.textContent = CSS; document.head.appendChild(this.style);
      this.root = document.createElement('div'); this.root.id = 'arena-ui';
      this.root.innerHTML = '<div id="arena-eyes"></div><div id="arena-hud" hidden></div><div id="arena-edge"></div><div id="arena-banner"><b></b><span></span></div><div id="arena-flash"></div><div id="arena-fade"></div><div id="arena-card"></div>';
      document.body.appendChild(this.root);
      this.hud = this.root.querySelector('#arena-hud'); this.card = this.root.querySelector('#arena-card'); this.bannerEl = this.root.querySelector('#arena-banner');
      this.edge = this.root.querySelector('#arena-edge'); this.eyes = this.root.querySelector('#arena-eyes'); this.fade = this.root.querySelector('#arena-fade'); this.flashEl = this.root.querySelector('#arena-flash');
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
        const types = Object.keys(R.types).filter((k) => k !== 'venator');
        let h = '<h1>Munera et Venationes</h1><p class="dim">' + R.occasion + '. Septimius Severus is in Britain; his sons Caracalla and Geta sit in the imperial box.</p>';
        h += '<h2>Who will you be?</h2><div class="row">';
        for (const [id, n, g] of [['gladiator', 'Gladiator', 'Fight one-on-one under a referee, play to the crowd, win or earn mercy.'], ['hunter', 'Beast hunter (venator)', 'The morning hunt: spear, javelins and bow against lions, bears, boars and bulls.'], ['spectator', 'Spectator', 'Take your seat by rank and watch a full day of games. Cheer, call for mercy, catch a token.']])
          h += '<button class="opt ' + (o.role === id ? 'sel' : '') + '" data-role="' + id + '"><b>' + n + '</b><small>' + g + '</small></button>';
        h += '</div>';
        if (o.role === 'gladiator') {
          h += '<h2>Your type</h2><div class="row">';
          for (const k of types) h += '<button class="opt ' + (o.type === k ? 'sel' : '') + '" data-type="' + k + '"><b>' + R.types[k].name + '</b><small>' + R.types[k].gloss + '</small></button>';
          h += '</div><h2>Rules and opponents</h2><div class="row">';
          for (const k of ['novice', 'fighter', 'champion']) h += '<button class="' + (o.difficulty === k ? 'sel' : '') + '" data-diff="' + k + '">' + k[0].toUpperCase() + k.slice(1) + '</button>';
          h += '<span style="width:14px"></span>';
          h += '<button class="' + (o.rules === 'mercy' ? 'sel' : '') + '" data-rules="mercy">Mercy: you are never killed</button><button class="' + (o.rules === 'authentic' ? 'sel' : '') + '" data-rules="authentic">Authentic: the editor may refuse missio</button></div>';
          if (career && career.bouts) h += '<p class="dim">Your career so far: ' + career.bouts + ' bouts, ' + career.wins + ' won, ' + career.cash.toLocaleString('en-GB') + ' sesterces' + (career.free ? ', free by the rudis.' : '. The rudis, the wooden sword of freedom, comes at ' + R.prizes.rudisWins + ' wins.') + '</p>';
        } else if (o.role === 'hunter') {
          h += '<h2>The hunt</h2><p>Three missus (waves) in the morning, with two or three venatores of the Ludus Matutinus beside you. Animals rise through the hatches; the rocks, trees and the sea-monster prop are cover. Plant the spear against a charging boar or bull.</p><div class="row">';
          for (const k of ['novice', 'fighter', 'champion']) h += '<button class="' + (o.difficulty === k ? 'sel' : '') + '" data-diff="' + k + '">' + ({ novice: 'Easier', fighter: 'Normal', champion: 'Harder' })[k] + '</button>';
          h += '</div>';
        } else {
          h += '<h2>Your ticket</h2><div class="row">';
          for (const [k, r] of Object.entries(R.ranks)) h += '<button class="opt ' + (o.rank === k ? 'sel' : '') + '" data-rank="' + k + '"><b>' + r.name + '</b><small>' + r.gloss + '</small></button>';
          h += '</div><p>Your tessera: <span class="ticket">' + this.ticket(o) + '</span></p>';
        }
        h += '<h2>Mouse and display</h2><div class="row"><label>Look speed <input type="range" min="0.4" max="2.4" step="0.1" value="' + o.sens + '" data-sens></label><label><input type="checkbox" data-invert ' + (o.invert ? 'checked' : '') + '> invert Y</label><label><input type="checkbox" data-calm ' + (o.calm ? 'checked' : '') + '> reduced violence (no red, a white flash)</label><label><input type="checkbox" data-velarium ' + (o.velarium ? 'checked' : '') + '> velarium (the awning)</label></div>';
        h += '<div class="row" style="margin-top:14px"><button class="big sel" data-go>' + ({ gladiator: 'Enter the Ludus Magnus passage', hunter: 'Go to the hatches', spectator: 'Climb to your seat' })[o.role] + '</button><button class="big" data-help>Controls</button><button class="big" data-leave>Leave the Colosseum</button></div><p class="dim">Enter in the city opens this; Esc pauses once you are in. The mouse is captured; click the view to take it back.</p>';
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
      const rows = (R.controls[role === 'gladiator' ? 'gladiator' : role === 'hunter' ? 'hunter' : 'spectator']);
      this._card('<h1>Controls</h1><table>' + rows.map((r) => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + '</table><p class="dim">If the browser refuses to capture the mouse, hold the left button and drag to look. P is for the sound.</p><div class="row"><button class="big sel" data-ok>Back</button></div>').querySelector('[data-ok]').onclick = back;
    }

    // ---- the HUD -----------------------------------------------------------------------------------------------------
    hudShow(kind) {
      this.kind = kind; this.hud.hidden = false; this.cache = {};
      this.hud.innerHTML = '<div class="top"></div><div class="foe"></div><div class="bars"></div><div class="ammo"></div><div class="msg"></div><div class="hint"></div>' + (kind === 'spectator' ? '' : '<div class="line"></div><div class="cue"></div><div class="dot"></div>');
      this.q = { top: this.hud.querySelector('.top'), foe: this.hud.querySelector('.foe'), bars: this.hud.querySelector('.bars'), ammo: this.hud.querySelector('.ammo'), msg: this.hud.querySelector('.msg'), hint: this.hud.querySelector('.hint') };
    }
    hudHide() { this.hud.hidden = true; }
    _set(key, el, html) { if (this.cache[key] !== html) { this.cache[key] = html; el.innerHTML = html; } }
    /** d = { top, foe, bars: [{label, v (0..1), cls}], wounds: {head, body, arm, legs}, ammo, msg, hint } */
    update(d) {
      if (this.hud.hidden || !this.q) return;
      this._set('top', this.q.top, d.top || ''); this._set('foe', this.q.foe, d.foe || '');
      let b = '';
      for (const x of d.bars || []) b += '<div class="lbl">' + x.label + '</div><div class="bar ' + (x.cls || '') + '"><i style="width:' + Math.round(Math.max(0, Math.min(1, x.v)) * 100) + '%"></i></div>';
      if (d.wounds) { const w = d.wounds; b += '<div class="wounds">' + ['head', 'body', 'arm', 'legs'].map((k) => '<span style="' + (w[k] ? 'background:rgba(' + (90 + w[k] * 45) + ',20,16,.85);color:#fff' : '') + '">' + k + (w[k] ? ' ' + 'I'.repeat(w[k]) : '') + '</span>').join('') + '</div>'; }
      this._set('bars', this.q.bars, b); this._set('ammo', this.q.ammo, d.ammo || ''); this._set('msg', this.q.msg, d.msg || ''); this._set('hint', this.q.hint, d.hint || '');
    }
    banner(title, text, secs) {
      this.bannerEl.querySelector('b').textContent = title || ''; this.bannerEl.querySelector('span').textContent = text || '';
      this.bannerEl.style.opacity = 1; this.bannerT = secs || 3;
    }
    tick(dt) { if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.bannerEl.style.opacity = 0; } }
    /** Red edge of the view for wounds (or a white flash in the calm setting); a = 0..1. */
    edgeFlash(a, calm) {
      if (calm) { this.flashEl.style.opacity = a * 0.25; setTimeout(() => { this.flashEl.style.opacity = 0; }, 90); return; }
      this.edge.style.boxShadow = 'inset 0 0 ' + Math.round(40 + a * 120) + 'px ' + Math.round(a * 30) + 'px rgba(122,29,24,' + Math.min(0.85, a) + ')';
      setTimeout(() => { this.edge.style.boxShadow = 'inset 0 0 0 0 rgba(122,29,24,0)'; }, 140);
    }
    /** The crosshair dot's state: '' plain, reach (a blow would land), swing, guard (a ring), hit (a blow landed), tired. */
    dot(cls) { const el = this.hud.querySelector('.dot'); if (el && el._c !== cls) { el.className = 'dot' + (cls ? ' ' + cls : ''); el._c = cls; } }
    /** The player's own line (fast: a riposte or counter is ready) and the blow coming: '' | 'high' | 'low', heavy = do not block. */
    lines(own, fast, cue, heavy) {
      const a = this.hud.querySelector('.line'), b = this.hud.querySelector('.cue'), ca = 'line ' + own + (fast ? ' fast' : ''), cb = 'cue ' + cue + (heavy ? ' heavy' : '');
      if (a && a._c !== ca) a.className = a._c = ca; if (b && b._c !== cb) b.className = b._c = cb;
    }
    /** A faint white pulse over the view (a parry: the shield flashes). */
    pulse(a) { this.flashEl.style.opacity = a; setTimeout(() => { this.flashEl.style.opacity = 0; }, 70); }
    vision(head, eyes, calm) {      // a head wound narrows the view; the secutor looks out through two holes
      if (calm && !eyes) { this.edge.style.background = ''; return; }
      this.eyes.style.display = eyes ? 'block' : 'none';
      this.edge.style.background = head >= 2 && !calm ? 'radial-gradient(ellipse at center, transparent ' + (head >= 3 ? 25 : 45) + '%, rgba(30,0,0,.8) 100%)' : '';
    }
    fadeTo(a, ms) { this.fade.style.transition = 'opacity ' + (ms || 400) + 'ms'; this.fade.style.opacity = a; }

    // ---- cards ---------------------------------------------------------------------------------------------------------
    pause(on, h) {
      if (!on) { this.hideCard(); return; }
      const el = this._card('<h1>Paused</h1><p>Click to return to the arena.</p><div class="row"><button class="big sel" data-r>Resume</button><button class="big" data-c>Controls</button><button class="big" data-s>Restart</button><button class="big" data-m>Change role</button><button class="big" data-l>Leave the Colosseum</button></div>');
      el.querySelector('[data-r]').onclick = h.resume; el.querySelector('[data-s]').onclick = h.restart; el.querySelector('[data-m]').onclick = h.menu; el.querySelector('[data-l]').onclick = h.leave;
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
