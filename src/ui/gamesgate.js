/**
 * The way into a game mode from the city, shared by the Colosseum (arena-gate.js), the Circus Maximus (circus-gate.js), Pompey's
 * Theatre (theatre-gate.js) and the dice tables (dice-gate.js): the line in the corner that says what Esc does, and the
 * loading of the mode's files on demand (classic script tags, one after another, so it works from file://). The stand with the icon is
 * drawn, the game offered at it (ecs/systems/actions.js), and the player brought back afterwards, by ecs/systems/entrances.js.
 */
(function (Rome) {
  'use strict';

  const doors = (Rome.gamesDoors = []);

  const style = document.createElement('style');
  style.textContent = '#games-leave[hidden]{display:none}'
    + '#games-leave{position:fixed;right:16px;bottom:14px;z-index:70;padding:3px 8px;border-radius:5px;color:#fff6dc;font:17px Georgia,serif;text-shadow:0 1px 3px #000,0 0 2px #000;pointer-events:none}#games-leave kbd{border:1px solid rgba(241,217,138,.8);border-radius:3px;padding:0 6px;font-family:inherit;color:#f1d98a}';
  document.head.appendChild(style);

  // The way out is Esc: it pauses a game that runs, and on the card of the pause one goes on or leaves; on the first and the last screen it
  // leaves. The modes do that themselves, and a short line in the corner says so. P pauses too, as in the walk. This listener is added
  // before any mode adds its own, so it comes first. It also keeps the repeats of a key that is still held from pressing a button of the mode it opened.
  const corner = document.createElement('div');
  corner.id = 'games-leave'; corner.hidden = true;
  document.body.appendChild(corner);
  const running = () => { const d = doors.find((x) => x.active()), m = d && d.mode().active; return m && !m.told ? m : null; }; // what is `told` is only shown, and left by whoever shows it
  const paused = (m) => m.paused || m.state === 'paused';

  function showCorner() {
    const m = running();
    corner.hidden = !m;
    if (!m) return;
    const what = paused(m) ? 'go on' : m.inPlay ? 'pause' : document.pointerLockElement ? 'free the mouse' : doors.find((x) => x.active()).leave;
    const html = '<kbd>' + Rome.keys.label('menu') + '</kbd> ' + what;
    if (corner._html !== html) corner.innerHTML = corner._html = html;
  }
  setInterval(showCorner, 200);
  window.addEventListener('keydown', (e) => {
    const held = e.repeat && Rome.keys.is(e, 'use'), stops = Rome.keys.hit(e, 'pause') && !Rome.Input.typing(e);
    const m = (held || stops) && !e.ctrlKey && !e.metaKey && !e.altKey && running();
    if (!m || (held && m.inPlay)) return; // in play a key held may mean something: to cheer
    e.preventDefault(); e.stopImmediatePropagation();
    if (!stops) return;
    if (m.inPlay && !paused(m)) { if (m.standStill) m.standStill(); } else if (paused(m)) Rome.keys.press('menu');
  }, true);

  /** The city walk has the screen: no mode has it (ui/screen.js) and no tool, map or panel is in use. */
  Rome.ui.gamesOpen = function (game) {
    return !!game && !!game.world && !!game.player && !Rome.screen.holder && !Rome.ui.busyElsewhere(game);
  };

  /**
   * def: { record (landmark id), at and out ([x, y] in the model frame: the entrance and the way out of the
   * building), glyph (render/emblems.js), post ([x, y], where the stand with the icon is, if the usual place beside the entrance is not free), title and place (what is played and where, on the button), files, mode() (the mode's global once loaded) }. A game played at a
   * place inside a house (dice-gate.js) also gives `reach`, m round `at` in which one can play, `lift`, m from the floor of the house to the
   * top of the stand with the icon, `foot`, the same to the table it is on, if it is not on the floor, and `back`, where one comes out again, looking at `at`.
   * What is no game (ides-gate.js) gives `verb`, the word on the button, and `leave`, what the line in the corner says of Esc.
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
    /** Loads the mode and goes in, if the player is still there. */
    function open() {
      return load().then(() => {
        if (!Rome.ui.gamesOpen(Rome.game) || !Rome.game.entrances.at(door)) return;
        for (const d of doors) d.used = d === door;
        Rome.screen.open(() => door.mode().enter(Rome.game));
      });
    }
    const { record, at, out, reach, lift, foot, post, back, glyph, title, place, mode, verb = 'Play', leave = 'back to the city', travel } = def;
    const door = { record, at, out, reach, lift, foot, post, back, glyph, title, place, mode, verb, leave, travel, load, open, active: () => { const m = mode(); return !!m && !!m.active; } };
    doors.push(door);
  };
})(window.Rome);
