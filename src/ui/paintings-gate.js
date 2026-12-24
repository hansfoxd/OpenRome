/**
 * The way into the paintings: `Rome.ui.openPainting`, which the stand of each in the city offers (ecs/systems/paintings.js, actions.js),
 * and the B key for the list of all of them. The mode is loaded when it is first asked for, and the city never reads `Rome.paintings`.
 */
(function (Rome) {
  'use strict';

  const DIR = 'src/paintings/';
  const FILES = ['frame', 'store', 'gallery', 'names', 'viewer', 'adjust', 'mode'].map((f) => DIR + f + '.js');

  let loading = null;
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

  /** Opens painting `rec`, or without one the list. */
  Rome.ui.openPainting = async function (rec) {
    await loadAll();
    if (Rome.ui.gamesOpen(Rome.game)) Rome.screen.open(() => Rome.paintings.enter(Rome.game, rec && rec.id));
  };

  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyB' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || Rome.Input.typing(e) || !Rome.ui.gamesOpen(Rome.game)) return;
    Rome.ui.act({ line: 'Rome in paintings', open: () => Rome.ui.openPainting(null) });
  });
})(window.Rome);
