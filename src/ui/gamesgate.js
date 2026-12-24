/**
 * The way into a game mode from the city, shared by the Colosseum (arena-gate.js), the Circus Maximus (circus-gate.js), Pompey's
 * Theatre (theatre-gate.js) and the dice tables (dice-gate.js): the Play button at the entrance, the Enter key, which does the same,
 * the J key, which leaves again, and the loading of the mode's files on demand (classic script tags, one after another, so it
 * works from file://). The stand with the icon is drawn, the button's place in the view found, and the player brought back afterwards, by ecs/systems/entrances.js.
 */
(function (Rome) {
  'use strict';

  const KEY = 'KeyJ'; // leaves
  const ENTER = ['Enter', 'NumpadEnter'];
  const doors = (Rome.gamesDoors = []);

  const style = document.createElement('style');
  style.textContent = '.games-gate{position:fixed;left:50%;bottom:calc(74px + var(--foot,0px));transform:translateX(-50%);padding:9px 18px;border-radius:6px;background:rgba(30,22,14,.82);color:#f4ecd8;font:15px Georgia,serif;z-index:40;pointer-events:none;border:1px solid rgba(241,217,138,.6)}.games-gate kbd{background:rgba(255,255,255,.16);border-radius:3px;padding:0 6px;font-family:inherit}.games-gate[hidden],#games-leave[hidden]{display:none}'
    // The button stands under the crosshair (game.css), which is the cursor while the mouse is captured.
    + '#games-play{left:0;top:0;bottom:auto;transform:none;z-index:3;display:flex;align-items:center;gap:12px;box-sizing:border-box;height:54px;padding:4px 12px 5px 14px;white-space:nowrap;text-align:left;border:2px solid #e9b44a;border-radius:9px;background:linear-gradient(#8f2430,#5a121c);box-shadow:0 3px 10px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,230,163,.45);cursor:pointer;pointer-events:auto;will-change:transform}#games-play[hidden]{display:none}'
    + '#games-play b{display:block;font:600 19px/22px Cinzel,Georgia,serif;letter-spacing:.06em;color:#ffe6a3}#games-play small{display:block;font:13px/17px Georgia,serif;color:#f4ecd8}'
    + '#games-play kbd{padding:2px 9px 3px;font:600 13px/17px system-ui,sans-serif;color:#231d12;background:#e9b44a;border-radius:5px;box-shadow:0 2px 0 rgba(0,0,0,.45)}'
    + '#games-play:hover,#games-play.aimed{border-color:#fff6dc;background:linear-gradient(#c23a45,#861c29);box-shadow:0 0 0 3px rgba(255,230,163,.35),0 4px 14px rgba(0,0,0,.55)}#games-play:active{filter:brightness(.85)}#games-play.busy{cursor:progress}#games-play.busy kbd,#games-play.failed kbd{display:none}'
    + '#games-leave{position:fixed;right:16px;bottom:14px;z-index:70;padding:3px 8px;border-radius:5px;color:#fff6dc;font:17px Georgia,serif;text-shadow:0 1px 3px #000,0 0 2px #000;pointer-events:none}#games-leave.sure{background:#8e1f3c;text-shadow:none}#games-leave kbd{border:1px solid rgba(241,217,138,.8);border-radius:3px;padding:0 6px;font-family:inherit;color:#f1d98a}';
  document.head.appendChild(style);

  // The way out: J, with a short line in the corner that says so on every screen of both modes. While a fight, a race or a
  // show runs it takes a second press, so a slip does not end it. This listener is added before any mode adds its own, so
  // it comes first. It also keeps the repeats of an Enter that is still held from pressing a button of the mode it opened.
  const SURE = 3000; // ms in which the second press counts
  const leave = document.createElement('div');
  leave.id = 'games-leave'; leave.hidden = true;
  document.body.appendChild(leave);
  let sureUntil = 0;
  const running = () => { const d = doors.find((x) => x.active()); return d ? d.mode().active : null; };

  function showLeave() {
    const on = !!running(), sure = on && Date.now() < sureUntil;
    if (!on) sureUntil = 0;
    leave.hidden = !on;
    leave.classList.toggle('sure', sure);
    const html = sure ? '<kbd>J</kbd> again to leave' : '<kbd>J</kbd> ' + (on ? doors.find((x) => x.active()).leave : '');
    if (leave._html !== html) leave.innerHTML = leave._html = html;
  }
  function askLeave() {
    const mode = running();
    if (!mode) return;
    if (mode.inPlay && Date.now() >= sureUntil) sureUntil = Date.now() + SURE;
    else { sureUntil = 0; mode.leave(); }
    showLeave();
  }
  setInterval(showLeave, 200);
  window.addEventListener('keydown', (e) => {
    const held = e.repeat && ENTER.includes(e.code);
    if ((e.code !== KEY && !held) || e.ctrlKey || e.metaKey || e.altKey || !running()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) askLeave();
  }, true);

  /** Makes the game that is being played stand still, for the panel of P (ui/soundpanel.js): gives back what lets it go on, or null. */
  Rome.ui.gamesHold = function () {
    const mode = running();
    return mode && mode.inPlay && mode.standStill ? mode.standStill() : null;
  };

  /** The city walk has the screen: no game mode runs and no tool, map or panel is in use. */
  Rome.ui.gamesOpen = function (game) {
    return !!game && !!game.world && !!game.player && !doors.some((d) => d.active()) && !Rome.ui.busyElsewhere(game);
  };

  // The one button, for whichever entrance the player stands at.
  const play = document.createElement('button');
  play.id = 'games-play'; play.className = 'games-gate'; play.type = 'button'; play.tabIndex = -1; play.hidden = true;
  play.innerHTML = '<span><b></b><small></small></span><kbd>Enter</kbd>';
  document.body.appendChild(play);
  const EDGE = 14; // px between the button and the sides of the view
  const GAP = 3; // px under the icon
  const TOP = 120, FOOT = 70, WAIT = 170; // px kept free over it, for the compass, and under it, more of them where it waits, for the lines at the foot of the view
  let door = null; // the entrance it is for now
  let opening = false, failed = 0; // the mode is being loaded; until when an error stays up

  function label(name, line) {
    play.querySelector('b').textContent = name;
    play.querySelector('small').textContent = line;
    play.classList.toggle('busy', opening);
    play.classList.toggle('failed', !!failed);
    play.title = failed ? line : '';
  }

  /**
   * Shows the button for an entrance, or none. Called in every frame (ecs/systems/entrances.js). `at` is the point of the view, in
   * pixels, that it hangs from, under the icon on the stand; outside the view, or without one, the button waits at the edge.
   */
  Rome.ui.gamesPlay = function (to, at) {
    if (failed && Date.now() >= failed) { failed = 0; door = null; }
    if (to !== door && !opening) {
      door = to; failed = 0;
      if (door) label(door.verb, door.title + ' \u00b7 ' + door.place);
    }
    play.hidden = !door || !to;
    if (play.hidden) return;
    const W = window.innerWidth, H = window.innerHeight, w = play.offsetWidth, h = play.offsetHeight;
    const foot = parseFloat(document.body.style.getPropertyValue('--foot')) || 0, low = Math.max(0, H - foot - (at ? FOOT : WAIT) - h);
    const x = Math.max(EDGE, Math.min(W - w - EDGE, (at ? at[0] : W / 2) - w / 2)), y = at ? Math.max(Math.min(TOP, low), Math.min(low, at[1] + GAP)) : low;
    play.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    play.classList.toggle('aimed', Rome.game.input.locked && Math.abs(W / 2 - x - w / 2) < w / 2 && Math.abs(H / 2 - y - h / 2) < h / 2);
  };

  /** The button is on the screen and can be pressed: a tour or a painting hides it in its own style sheet. */
  const ready = () => !!door && !opening && play.getClientRects().length > 0 && Rome.ui.gamesOpen(Rome.game);

  function open() {
    if (!ready()) return;
    const to = door;
    opening = true; failed = 0;
    label('Opening\u2026', to.title);
    to.load().then(() => {
      opening = false;
      if (!Rome.ui.gamesOpen(Rome.game) || !Rome.game.entrances.at(to)) { door = null; return; }
      for (const d of doors) d.used = d === to;
      door = null; play.hidden = true;
      to.mode().enter(Rome.game);
    }).catch((err) => {
      opening = false; failed = Date.now() + 4000;
      label('It did not open', err.message);
      console.error(err);
    });
  }

  play.addEventListener('mousedown', (e) => e.preventDefault()); // it never takes the keyboard
  play.addEventListener('click', open);
  // A captured mouse clicks what the crosshair was on when the button went down: the hand moves a little before it lets go.
  let pressed = false;
  window.addEventListener('mousedown', (e) => { pressed = !e.button && play.classList.contains('aimed') && ready(); }, true);
  window.addEventListener('click', (e) => {
    if (!pressed || e.button || !Rome.game.input.locked) return;
    pressed = false;
    e.preventDefault(); e.stopImmediatePropagation();
    open();
  }, true);
  window.addEventListener('keydown', (e) => {
    if (!ENTER.includes(e.code) || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || Rome.Input.typing(e) || !ready()) return;
    e.preventDefault();
    open();
  });

  /**
   * def: { record (landmark id), at and out ([x, y] in the model frame: the entrance and the way out of the
   * building), glyph (render/emblems.js), post ([x, y], where the stand with the icon is, if the usual place beside the entrance is not free), title and place (what is played and where, on the button), files, mode() (the mode's global once loaded) }. A game played at a
   * place inside a house (dice-gate.js) also gives `reach`, m round `at` in which one can play, `lift`, m from the floor of the house to the
   * top of the stand with the icon, `foot`, the same to the table it is on, if it is not on the floor, and `back`, where one comes out again, looking at `at`.
   * What is no game (ides-gate.js) gives `verb`, the word on the button, and `leave`, what the line of the J key says.
   * `travel` puts the door in the travel menu and on the map as a place of its own (plan/places.js): { name, english, about, special }. One is set down at `back`.
   * A mode may have several doors (theatre-gate.js): one def each, and `used` marks the one gone in by, where one comes out again.
   */
  Rome.ui.gamesGate = function (def) {
    let loading = null;
    function load() {
      if (def.mode() && def.mode().enter) return Promise.resolve();
      if (loading) return loading;
      loading = def.files.reduce((p, src) => p.then(() => new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = src; s.onload = res; s.onerror = () => rej(new Error('could not load ' + src));
        document.head.appendChild(s);
      })), Promise.resolve());
      loading.catch(() => { loading = null; });
      return loading;
    }
    const { record, at, out, reach, lift, foot, post, back, glyph, title, place, mode, verb = 'Play', leave = 'leave the games', travel } = def;
    doors.push({ record, at, out, reach, lift, foot, post, back, glyph, title, place, mode, verb, leave, travel, load, active: () => { const m = mode(); return !!m && !!m.active; } });
  };
})(window.Rome);
