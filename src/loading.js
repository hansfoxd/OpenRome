/**
 * Loading screen: a classic script loaded first, so the overlay in index.html can be driven while the
 * rest loads. `RomeLoading.set(fraction, text)` lights the columns of the ring one by one (after a reload there is a bar
 * instead, ui/stay.js), `done()` fades the screen out and
 * `fail(message)` shows an error on it. The overlay is plain HTML and CSS (game.css), no three.js.
 */
(function (global) {
  'use strict';

  const el = (id) => document.getElementById(id);
  const STAGES = {
    data: 'Reading the plan data',
    plan: 'Indexing streets and buildings',
    textures: 'Building textures',
    ground: 'Shaping the seven hills',
    fill: 'Filling the streets between buildings',
    regions: 'Marking the fourteen regions',
    surrounds: 'Walling the horti and tombs',
    waterworks: 'Laying aqueducts and fountains',
    yards: 'Setting out yards and lots',
    quays: 'Building the river quays',
    towpaths: 'Treading the towpaths',
    canals: 'Digging the Euripus',
    drains: 'Cutting street drains',
    blocks: 'Laying out neighbourhood blocks',
    cartyards: 'Parking the carts outside the city',
    camps: 'Pitching the camps',
    tombs: 'Lining the roads with tombs',
    streetlife: 'Setting out the life of the streets',
    ruts: 'Wearing down the paving',
    streetdirt: 'Dirtying the streets',
    publicrooms: 'Opening the public rooms',
    farms: 'Marking farmland',
    groundcover: 'Growing grass and weeds',
    statues: 'Placing statues',
    decor: 'Carving inscriptions and decor',
    vegetation: 'Planting gardens and trees',
    planting: 'Planting the precincts',
    systems: 'Raising the world',
    meshes: 'Building terrain and the Tiber',
    chunks: 'Building the city around you',
    graphics: 'Preparing the graphics',
    ready: 'Ready',
  };
  // Stages that can stand still for long, and what to say of it.
  const WAITS = {
    graphics: /Windows/.test(navigator.userAgent) ? 'On Windows this can take a minute or two, and the screen may stand still. The city appears by itself.' : '',
  };

  let shown = 0;
  // The log: one line per stage as it starts, with the time since the page opened, and how long the stage before it took.
  let t0 = performance.now();
  let lastStage = null, lastAt = t0, lastLine = null;
  const seconds = (ms) => (ms / 1000).toFixed(1) + ' s';
  function log(stage, label) {
    const box = el('loading-log');
    if (!box || stage === lastStage) return;
    const now = performance.now();
    if (lastLine) lastLine.append(' \u00b7 ' + seconds(now - lastAt));
    lastStage = stage;
    lastAt = now;
    lastLine = document.createElement('div');
    lastLine.textContent = seconds(now - t0).padStart(7) + '  ' + label;
    box.append(lastLine);
    box.scrollTop = box.scrollHeight;
  }

  global.RomeLoading = {
    /** Starts the clock of the log: the start screen (ui/start.js) was left. */
    begin() { t0 = lastAt = performance.now(); },
    /** `stage` is a key of STAGES or free text. */
    set(fraction, stage) {
      shown = Math.max(shown, Math.min(1, fraction));
      const fill = el('loading-fill');
      const text = el('loading-stage');
      if (fill) fill.style.width = (shown * 100).toFixed(1) + '%';
      const columns = el('ring-columns');
      if (columns) {
        columns.classList.add('counting');
        Array.from(columns.children).forEach((c, i, all) => c.classList.toggle('lit', shown >= (i + 1) / all.length));
      }
      if (text) text.textContent = (STAGES[stage] || stage) + (shown < 1 ? '…' : '');
      const wait = el('loading-wait');
      if (wait) wait.textContent = WAITS[stage] || '';
      log(stage, STAGES[stage] || stage);
    },
    /** Fades out, then removes the overlay and calls `then`. */
    done(then) {
      log('end', 'Loaded in ' + seconds(performance.now() - t0));
      const box = el('loading');
      if (!box) { if (then) then(); return; }
      box.classList.add('loading-out');
      setTimeout(() => { box.remove(); if (then) then(); }, 700);
    },
    fail(message) {
      log('error', 'Failed: ' + message);
      const text = el('loading-stage');
      if (text) { text.textContent = 'The game could not start: ' + message; text.classList.add('loading-error'); }
    },
  };
})(window);
