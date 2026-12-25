/**
 * The switch of the flats one can climb to (flats/flats.js), kept with the settings and on unless it was switched off. Their files are loaded
 * the first time they are on; while they are off nothing of them runs and the houses are as they are without them. `Rome.flats` is there only while they are on.
 */
(function (Rome) {
  'use strict';

  const FILES = ['data/city/flats.js', 'src/flats/flats.js', 'src/flats/fit.js', 'src/flats/furniture.js', 'src/flats/system.js'];

  let part = null; // what the files make (Rome.flatkit), once they are all there: Rome.flats while the flats are on
  let loading = null, system = null;

  function load() {
    if (!loading) {
      loading = FILES.reduce((p, src) => p.then(() => new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = src; s.onload = res; s.onerror = () => rej(new Error('could not load ' + src));
        document.head.append(s);
      })), Promise.resolve()).then(() => { part = Rome.flatkit; });
      loading.catch(() => { loading = null; });
    }
    return loading;
  }

  /** Draws the houses again: the stairs of all near chunks are noted down, or no longer. */
  function redraw(game) {
    const { streaming } = game;
    if (streaming) streaming.refresh([...streaming.levels].filter(([, level]) => level === 'near').map(([key]) => key));
  }

  const flats = {
    get on() { return Rome.quality.saved.flats !== false; },

    async set(on) {
      Rome.quality.save({ flats: on });
      await flats.use();
    },

    /** Puts the choice in force. */
    async use() {
      if (flats.on) await load();
      const game = Rome.game;
      if (!flats.on) {
        if (system) { system.close(); game.world.removeSystem(system); system = null; }
        if (Rome.flats) { part.store.clear(); Rome.flats = undefined; redraw(game); }
        return;
      }
      if (!Rome.flats) { Rome.flats = part; redraw(game); }
      if (!system && game && game.crowd) system = game.world.addSystem(new part.System(game));
    },
  };
  Rome.ui.flats = flats;

  // The files come in while the city is loading; its houses near the start may be drawn before that.
  if (flats.on) {
    const early = load().then(() => {
      if (!flats.on) return;
      Rome.flats = part;
      if (Rome.game && Rome.game.streaming) redraw(Rome.game);
    });
    const wait = setInterval(() => {
      if (!Rome.game || !Rome.game.crowd || !Rome.game.player) return;
      clearInterval(wait);
      early.then(flats.use).catch((err) => console.error(err));
    }, 300);
  }
})(window.Rome);
