/**
 * What stands on the screen during a fight of the player's: a small point to aim by, the line of breath, a figure that shows the
 * wounds, the name of the opponent, and the short lines that teach the moves. Plain page elements, as few as will do.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {}), K = (C.play = C.play || {}), R = K.rules;
  const CSS = `
  #arena-play { position: absolute; inset: 0; font: 15px Georgia, serif; color: #efe6d0; text-shadow: 0 1px 3px #000; }
  #arena-play .point { position: absolute; left: 50%; top: 50%; width: 4px; height: 4px; margin: -2px; border-radius: 50%; background: rgba(255,248,228,.75); box-shadow: 0 0 2px #000; transition: transform .16s, background .16s; }
  #arena-play .point.hit { transform: scale(2.6); background: #ffd98a; transition: none; } #arena-play .point.held { transform: scale(1.7); background: #9a9388; transition: none; }
  #arena-play .breath { position: absolute; left: 50%; bottom: 34px; width: 260px; margin-left: -130px; text-align: center; font-size: 13px; transition: opacity .6s; } #arena-play .breath.rest { opacity: .25; }
  #arena-play .breath b { display: block; height: 3px; margin-top: 4px; background: rgba(0,0,0,.45); position: relative; } #arena-play .breath i { position: absolute; left: 50%; top: 0; bottom: 0; background: #e9dcb8; transform: translateX(-50%); } #arena-play .breath.low i { background: #c9773a; }
  #arena-play .body { position: absolute; left: 24px; bottom: 22px; display: flex; align-items: flex-end; gap: 12px; } #arena-play .body svg { width: 40px; height: 88px; filter: drop-shadow(0 1px 2px #000); }
  #arena-play .foe { position: absolute; top: 16px; left: 50%; transform: translateX(-50%); text-align: center; font-size: 16px; white-space: nowrap; } #arena-play .foe span { display: block; font-size: 13px; opacity: .85; font-style: italic; }
  #arena-play .say { position: absolute; left: 50%; bottom: 92px; transform: translateX(-50%); padding: 7px 18px; border-radius: 4px; background: rgba(20,14,9,.6); font-size: 19px; white-space: nowrap; } #arena-play .say:empty { display: none; } #arena-play kbd { padding: 0 6px; border: 1px solid rgba(217,196,143,.7); border-radius: 3px; font: inherit; color: #f3dfa8; }
  #arena-play .word { position: absolute; left: 50%; top: 66%; transform: translateX(-50%); font-size: 19px; font-style: italic; opacity: 0; transition: opacity .3s; white-space: nowrap; }
  #arena-play .move { position: absolute; right: 18px; bottom: 50px; text-align: right; line-height: 1.6; } #arena-play .move .off { opacity: .4; } #arena-play .move b { color: #f3dfa8; font-weight: normal; }
  #arena-play .hurt { position: absolute; inset: 0; opacity: 0; box-shadow: inset 0 0 130px 24px rgba(70,8,5,.8); } #arena-play.calm .hurt { box-shadow: inset 0 0 90px 10px rgba(255,255,255,.3); }
  `;
  const PARTS = ['hurt', 'foe', 'point', 'breath', 'body', 'move', 'say', 'word'];
  const TINT = ['rgba(239,230,208,.8)', '#c58a5a', '#a8432e', '#7a1c14'];
  const FIGURE = { // left and right as one looks down at oneself: the weapon arm on the right
    head: '<ellipse cx="20" cy="8" rx="5.6" ry="7"/>', body: '<path d="M11 18Q20 14 29 18L27 34 26 46H14L13 34Z"/>', arm: '<path d="M30.5 19Q34 21 34.5 32L35 46 31.5 46 30 32Z"/>', legs: '<path d="M14 48H19.4L19 68 18 86H14.5L14 68ZM20.6 48H26L26 68 25.5 86H22L21 68Z"/>',
  };
  const WORDS = { head: 'the head', body: 'the body', arm: 'the arm', legs: 'the legs' };
  /** How someone is, in words. */
  function state(a) {
    if (a.gaveUp) return 'raises a finger'; if (!a.alive) return 'can fight no more';
    const q = a.hp / a.max, w = q > 0.93 ? 'unhurt' : q > 0.68 ? 'lightly wounded' : q > 0.38 ? 'wounded' : q > 0.18 ? 'badly wounded' : 'barely standing'; return w + (a.winded ? ', out of breath' : '');
  }

  class Hud {
    constructor(ui, calm) {
      this.style = document.createElement('style'); this.style.textContent = CSS; document.head.appendChild(this.style);
      this.el = document.createElement('div'); this.el.id = 'arena-play'; if (calm) this.el.className = 'calm';
      this.el.innerHTML = PARTS.map((p) => '<div class="' + p + '"></div>').join(''); ui.root.insertBefore(this.el, ui.root.firstChild);
      this.q = {}; for (const p of PARTS) this.q[p] = this.el.querySelector('.' + p);
      this.q.breath.innerHTML = 'breath<b><i></i></b>'; this.line = this.q.breath.querySelector('i');
      this.q.body.innerHTML = '<svg viewBox="0 0 40 88"><path d="M9.5 19Q6 21 5.5 32L5 46 8.5 46 10 32Z" fill="' + TINT[0] + '"/>' + Object.keys(FIGURE).map((k) => '<g data-k="' + k + '">' + FIGURE[k] + '</g>').join('') + '</svg><div></div>'; this.was = {}; this.wordT = 0; this.markT = 0;
    }
    remove() { this.el.remove(); this.style.remove(); }
    _is(key, v, fn) { if (this.was[key] !== v) { this.was[key] = v; fn(v); } }
    say(html) { this._is('say', html || '', (v) => { this.q.say.innerHTML = v; }); }
    word(text, secs) { if (!text) return; this.q.word.textContent = text; this.q.word.style.opacity = 1; this.wordT = secs || 1.1; }

    /** Answers what the player's blow came to, and what came of a blow on the player: the point to aim by swells for a moment, and a word says where. */
    react(e, me) {
      const byMe = e.by === me && e.who !== me, mine = e.who === me, where = WORDS[e.part] || '';
      switch (e.type) {
        case 'hit': if (byMe) { this._mark('hit'); if (e.who.kind === 'man') this.word(e.dmg > 9 ? 'A wound to ' + where : 'It glances off', 0.9); } break;
        case 'block': if (byMe) { this._mark('held'); this.word('On the shield', 0.7); } break;
        case 'turned': if (byMe) this._mark('held'); if (byMe || mine) this.word(mine ? 'You turn the blade: strike' : 'Your blade is turned aside', 1); break;
        case 'beaten': if (byMe || mine) this.word(mine ? 'Your arm gives way' : 'His guard is down: strike', 1.1); break;
        default: break;
      }
    }
    _mark0() { this._is('mark', '', () => { this.q.point.className = 'point'; }); }
    _mark(kind) { this.markT = 0.12; this._is('mark', kind, (v) => { this.q.point.className = 'point ' + v; }); }

    /** d = { me, foe (or null), title, slots, hidden, tires: false without the line of breath } */
    draw(d, dt) {
      const m = d.me, q = this.q; if (this.markT > 0 && (this.markT -= dt) <= 0) this._mark0(); if (this.wordT > 0 && (this.wordT -= dt) <= 0) q.word.style.opacity = 0;
      this._is('foe', d.title + (d.foe ? '<span>' + state(d.foe) + '</span>' : ''), (v) => { q.foe.innerHTML = v; });
      this._is('tires', d.tires !== false, (v) => { q.breath.style.display = v ? '' : 'none'; });
      this._is('breath', Math.round(m.breath), (v) => { this.line.style.width = v + '%'; q.breath.className = 'breath' + (m.winded ? ' low' : v >= m.full - 2 ? ' rest' : ''); });
      for (const k of Object.keys(FIGURE)) this._is('w' + k, Math.min(3, m.wounds[k]), (v) => { q.body.querySelector('[data-k=' + k + ']').setAttribute('fill', TINT[v]); });
      this._is('state', state(m), (v) => { q.body.lastChild.textContent = v; });
      const S = m.skill, lost = S && S.id === 'net' && m.net !== 'hand', off = S && (lost || m.skillT > 0 || m.breath <= R.breath.low);
      this._is('move', S ? '<div class="' + (off ? 'off' : '') + '"><kbd>F</kbd> ' + (lost ? 'the net lies on the sand' : S.name) + '</div>' : d.slots || '', (v) => { q.move.innerHTML = v; });
      this._is('hurt', Math.round(Math.max(m.hurtT < 0.5 ? (1 - m.hurtT / 0.5) * 0.9 : 0, m.alive ? clampQ(0.4 - m.hp / m.max) : 0) * 20), (v) => { q.hurt.style.opacity = v / 20; });
      this._is('point', !!d.hidden, (v) => { q.point.style.display = v ? 'none' : ''; });
    }
  }
  const clampQ = (v) => Math.max(0, Math.min(0.4, v));
  K.Hud = Hud; K.stateOf = state; K.PART_WORDS = WORDS;
})(window.Rome);
