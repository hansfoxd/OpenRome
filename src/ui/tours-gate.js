/**
 * The way into the guided tours: the U key, its place in the menu of R (ui/explorepanel.js), and a button under the settings while that bar is away. The mode and the tours themselves
 * (data/city/tours.js) are loaded when they are first asked for, and the city never reads `Rome.tours`.
 */
(function (Rome) {
  'use strict';

  const KEY = 'KeyU';
  const DIR = 'src/tours/';
  const FILES = ['data/city/tours.js'].concat(['model', 'store', 'render/games', 'render/stage', 'show', 'ui/menu', 'ui/player', 'ui/timeline', 'ui/overlay', 'ui/inspector', 'ui/editor', 'mode'].map((f) => DIR + f + '.js'));

  const button = document.createElement('button');
  button.id = 'tours-open';
  button.type = 'button';
  button.title = 'Fly along a guided tour, or make one';
  button.innerHTML = 'Guided tours <kbd>U</kbd>';
  document.getElementById('side').prepend(button);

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
      loading = FILES.reduce((p, src) => p.then(() => add('script', { src })), add('link', { rel: 'stylesheet', href: DIR + 'tours.css' }));
      loading.catch(() => { loading = null; });
    }
    return loading;
  }

  let busy = false;
  async function open() {
    if (busy || !Rome.ui.gamesOpen(Rome.game)) return;
    busy = true;
    button.classList.add('busy');
    try {
      await loadAll();
      if (Rome.ui.gamesOpen(Rome.game)) Rome.screen.open(() => Rome.tours.enter(Rome.game));
    } catch (err) {
      console.error(err);
      button.title = 'The tours could not be opened: ' + err.message;
      button.classList.add('failed');
    }
    busy = false;
    button.classList.remove('busy');
  }
  button.addEventListener('click', () => { button.blur(); open(); });
  window.addEventListener('keydown', (e) => {
    if (e.code !== KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || Rome.Input.typing(e)) return;
    open();
  });
})(window.Rome);
