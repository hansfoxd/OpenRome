/**
 * The way into the paintings: a pin in the city (ecs/systems/paintings.js) that is clicked, or J while one
 * aims at it or stands there, and the B key for the list of all of them. The mode is loaded when it is first asked for, and
 * the city never reads `Rome.paintings`.
 */
(function (Rome) {
  'use strict';

  const DIR = 'src/paintings/';
  const FILES = ['frame', 'store', 'gallery', 'names', 'viewer', 'adjust', 'mode'].map((f) => DIR + f + '.js');

  const box = document.createElement('div'); // the prompt, in the look of the games' (ui/gamesgate.js)
  box.id = 'painting-gate'; box.className = 'games-gate'; box.hidden = true;
  document.body.append(box);

  let loading = null, busy = false, failed = 0;
  function add(tag, fields) {
    return new Promise((res, rej) => {
      const e = Object.assign(document.createElement(tag), fields);
      e.onload = res;
      e.onerror = () => rej(new Error('could not load ' + (fields.src || fields.href)));
      document.head.append(e);
    });
  }
  function loadAll() {
    if (!loading) {
      loading = FILES.reduce((p, src) => p.then(() => add('script', { src })), add('link', { rel: 'stylesheet', href: DIR + 'paintings.css' }));
      loading.catch(() => { loading = null; });
    }
    return loading;
  }

  const game = () => Rome.game;
  /** The painting that J or a click opens now. */
  function offered() {
    const g = game();
    if (!Rome.ui.gamesOpen(g) || !g.paintings) return null;
    return g.paintings.offered;
  }

  /** Opens painting `rec`, or without one the list. */
  async function open(rec) {
    if (busy || !Rome.ui.gamesOpen(game())) return;
    busy = true;
    try {
      await loadAll();
      if (Rome.ui.gamesOpen(game())) Rome.paintings.enter(game(), rec && rec.id);
    } catch (err) {
      console.error(err);
      failed = Date.now() + 4000;
      box.textContent = 'The paintings could not be opened: ' + err.message;
      box.hidden = false;
    }
    busy = false;
  }

  setInterval(() => {
    if (Date.now() < failed) return;
    const rec = busy ? null : offered();
    box.hidden = !rec;
    if (!rec || box._for === rec.id + game().input.locked) return;
    box._for = rec.id + game().input.locked;
    box.innerHTML = (game().input.locked ? 'Click or press' : 'Press') + ' <kbd>J</kbd> to see this place painted: <i></i>';
    box.lastChild.textContent = rec.title + ', ' + rec.artist + ', ' + rec.year;
  }, 150);

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || Rome.Input.typing(e)) return;
    if (e.code === 'KeyB') open(null);
    else if (e.code === 'KeyJ') { const rec = offered(); if (rec) open(rec); }
  });

  // A captured mouse clicks what the crosshair is on; a free one what is under the cursor, before the click captures the mouse.
  window.addEventListener('click', (e) => {
    const g = game();
    if (!g || !g.paintings || e.button || e.target !== g.canvas || !Rome.ui.gamesOpen(g)) return;
    const f = g.render.frame, rec = g.input.locked ? g.paintings.under(f.x + f.w / 2, f.y + f.h / 2) : g.paintings.under(e.clientX, e.clientY);
    if (!rec) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    open(rec);
  }, true);
})(window.Rome);
