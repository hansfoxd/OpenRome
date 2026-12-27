/**
 * Rome.keys: every key of the game, in one table. The code asks for what a key does, never for the key:
 *
 *     Rome.keys.is(event, 'use')            // a keydown or keyup is one of the keys of `use`; any of several names will do
 *     Rome.keys.pressed(input, 'fly')       // it was pressed since the last frame (core/input.js); `held` while it is down
 *     Rome.keys.has(set, 'race.whip')       // one of its codes is in a Set of codes, as the games keep them
 *     Rome.keys.label('use')                // 'E', for a sign on the screen
 *     Rome.keys.fill('Close ({map})')       // 'Close (M)': the same inside a text
 *
 * The settings, the bar and the other help texts are written from it, so a key that is changed here is changed everywhere. To
 * give something new a key, add a line, and a word for the settings if the player has to know of it. What one can do at a place in
 * the world needs none: it is offered by `actions()` (ecs/systems/actions.js) and worked by `use`.
 *
 * One key does one kind of thing in the whole game: E uses, Esc is the menu or the way back, P pause, C the view in the
 * games, and the F keys are for those who build. The arrows, Enter and Esc of a field or a list are not in here.
 *
 * A key is named by its place on the keyboard (`code`), so that W, A, S and D lie together on every keyboard. But + and - are meant by
 * what is printed on them, as they lie elsewhere on nearly every keyboard: `code(event)` calls them Plus and Dash. What stands on the other
 * keys is asked of the browser, where it tells, or learned as they are pressed: the [ of an English keyboard is an Å on a Swedish one.
 */
(function (Rome) {
  'use strict';

  const ENTER = 'Enter NumpadEnter';

  // [name, its codes, what the settings say of it]. Without a name: a line of the settings only, with the keys as they are shown.
  const GROUPS = [
    ['Walking and flying', [
      ['', 'Mouse', 'look'],
      ['', 'Right button', 'zoom in (hold)'],
      ['', 'W A S D', 'move'],
      ['', 'Shift', 'sprint, or fly faster'],
      ['use', 'KeyE ' + ENTER, 'do what the button before you says: talk, open a door, play a game, see a painting; so does a click'],
      ['up', 'Space', 'jump'],
      ['down', 'KeyC', 'crouch (hold), and a cat lets you come near'],
      ['fly', 'KeyF', 'fly, and land again'],
      ['rise', 'KeyE Space', 'in the air: up; there only Enter or a click does what the button says'], // while one flies `rise` goes before `use`
      ['sink', 'KeyQ KeyC', 'in the air: down'],
      ['slow', 'KeyZ', 'slow walking or slow flying, on and off'],
      ['menu', 'Escape', 'the menu: go on, map, settings, sound; in a game: pause, and leave it'],
      ['pause', 'KeyP Pause', 'pause time, people and weather, or the game or the tour that is running'],
    ]],
    ['The city', [
      ['map', 'KeyM', 'map; right-click it to set a travel marker'],
      ['explore', 'KeyR', 'explore: a menu of all below, and of writing on the walls'],
      ['travel', 'KeyL', 'travel: search every place and go there'],
      ['tours', 'KeyU', 'guided tours: fly along one, or make your own'],
      ['paintings', 'KeyB', 'paintings of Rome, each seen from where its painter stood'],
      ['coins', 'KeyN', 'the lost coins, once you switch them on in the explore menu'],
      ['icons', 'KeyY', 'icons over monuments and your markers'],
      ['', 'Ctrl+Y', 'free the mouse to choose which icons to show'],
      ['evidence', 'KeyG', 'evidence colours: how sure each thing is'],
      ['history', 'KeyI', 'history and photos of the monument aimed at'],
      ['time', 'KeyT', 'time and weather, in a small panel'],
      ['hourback', 'Shift+KeyT', 'an hour back'],
      ['clock', 'Digit0', 'clock: stopped, running, fast'],
      ['photo', 'KeyX', 'photo mode: a free camera, with the hour and the weather to choose'],
      ['settings', 'KeyO', 'these settings'],
      ['bar', 'KeyH', 'hide or show the bar at the bottom'],
    ]],
    ['For building', [
      ['reload', 'F5', 'reload the game and stay where you are'],
      ['copyname', 'F6', 'copy the name aimed at'],
      ['builder', 'F7', 'open or close the builder, which lists its own keys'],
      ['plan', 'Shift+F7', 'the plan editor, in a tab of its own'],
    ]],
    // The builder and the games tell their own keys where they are played.
    [null, [
      ['edit.snap', 'KeyR'], ['edit.new', 'KeyN'], ['edit.point', 'KeyB'], ['edit.undo', 'KeyU'],
      ['edit.left', 'Comma'], ['edit.right', 'Period'], // turn
      ['edit.less', 'Dash'], ['edit.more', 'Plus'], // size
      ['edit.before', 'BracketLeft'], ['edit.after', 'BracketRight'], // type
      ['edit.group-', 'Semicolon'], ['edit.group+', 'Quote'],
      ['view', 'KeyC'], ['zoom', 'KeyZ'], ['skip', 'KeyN'], ['cheer', 'KeyE'], ['clap', 'KeyF'], ['catch', 'KeyF'],
      ['race.whip', 'Space KeyW ArrowUp'], ['race.check', 'KeyS ArrowDown'], ['race.left', 'KeyA ArrowLeft'], ['race.right', 'KeyD ArrowRight'],
      ['race.leanleft', 'KeyQ'], ['race.leanright', 'KeyE'], ['race.cut', 'KeyF'],
      ['fight.step', 'Space'], ['fight.move', 'KeyF'], ['fight.yield', 'KeyQ'],
      ['dice.double', 'KeyD'], ['dice.match', 'KeyM Enter'], ['dice.yield', 'KeyY'], ['dice.undo', 'KeyU'],
    ]],
  ];

  const SHOWN = {
    Escape: 'Esc', Dash: '\u2212', Plus: '+', ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192',
    BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: '\'', Comma: ',', Period: '.', NumpadEnter: 'Enter',
  };
  const KEPT = 'rome.keyboard'; // what was learned of the keyboard, in localStorage

  const table = new Map();
  for (const [, rows] of GROUPS) for (const [name, codes] of rows) if (name) table.set(name, codes.split(' '));

  const codes = (name) => {
    const list = table.get(name);
    if (!list) throw new Error('No key is called ' + name + ' (src/core/keys.js)');
    return list;
  };

  // ---- what is printed on the keys
  const printed = new Map();
  const LETTER = /^(Key[A-Z]|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period)$/;
  let asked = false; // the browser has told
  if (typeof window !== 'undefined' && window.addEventListener) {
    try { for (const [c, k] of Object.entries(JSON.parse(window.localStorage.getItem(KEPT) || '{}'))) printed.set(c, k); } catch (e) { /* storage blocked */ }
    const nav = typeof navigator !== 'undefined' && navigator.keyboard;
    if (nav && nav.getLayoutMap) nav.getLayoutMap().then((map) => { asked = true; for (const [c, k] of map) if (LETTER.test(c)) printed.set(c, k); }, () => {});
    window.addEventListener('keydown', (e) => {
      if (asked || !LETTER.test(e.code) || !e.isTrusted || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key === 'Dead' && e.code === 'BracketRight' ? '\u00a8' : e.key;
      if (!k || k.length !== 1 || (printed.get(e.code) || '').toLowerCase() === k.toLowerCase()) return;
      printed.set(e.code, k);
      try { window.localStorage.setItem(KEPT, JSON.stringify(Object.fromEntries(printed))); } catch (err) { /* storage blocked */ }
    }, true);
  }

  /** A code as the player knows the key: 'KeyE' is E, 'Shift+F7' stays as it is. */
  function shown(code) {
    if (code.includes('+')) return code.split('+').map(shown).join('+');
    const k = printed.get(code);
    if (k) return k.toUpperCase();
    return SHOWN[code] || code.replace(/^(Key|Digit)/, '');
  }

  /** The code of an event, with + and - called Plus and Dash wherever they lie. A digit is always a digit. */
  function codeOf(e) {
    const { code, key } = e;
    if (/^Digit/.test(code)) return code;
    if (key === '+' || code === 'NumpadAdd' || (code === 'Equal' && (!key || key === '=' || key === 'Unidentified'))) return 'Plus';
    if (key === '-' || code === 'NumpadSubtract' || (code === 'Minus' && (!key || key === '_' || key === 'Unidentified'))) return 'Dash';
    return code;
  }

  const keys = (Rome.keys = {
    codes,
    code: codeOf,
    is(e, ...names) {
      const c = codeOf(e);
      return names.some((n) => codes(n).some((k) => (k.startsWith('Shift+') ? e.shiftKey && k.slice(6) === c : k === c)));
    },
    /** The keydown of a command: not held on, and with nothing else held. Shift counts only for a key that is given with it. */
    hit(e, ...names) {
      return !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && names.some((n) => keys.is(e, n) && (!e.shiftKey || codes(n).some((k) => k.startsWith('Shift+'))));
    },
    has: (set, name) => codes(name).some((c) => set.has(c)),
    pressed: (input, name) => codes(name).some((c) => input.wasPressed(c)),
    held: (input, name) => codes(name).some((c) => input.isDown(c)),
    shown,
    label: (name) => shown(codes(name)[0]),
    /** Writes the keys into a text: {use} becomes E. */
    fill: (text) => String(text).replace(/\{([a-z][\w.+-]*)\}/g, (all, name) => (table.has(name) ? keys.label(name) : all)),
    /** [title, [[key, what it does]]] for the settings. */
    help: () => GROUPS.filter((g) => g[0]).map(([title, rows]) => [title, rows.map(([name, c, what]) => [name ? [...new Set(c.split(' ').map(shown))].join(', ') : c, what])]),
    /** Presses the key of `name` for the player: a click on a button that shows it. */
    press(name) {
      const c = codes(name)[0], shiftKey = c.startsWith('Shift+');
      for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: shiftKey ? c.slice(6) : c, shiftKey, cancelable: true }));
    },
  });
})(window.Rome);
