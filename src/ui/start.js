/**
 * StartScreen: what is built is chosen here, before anything is: which part of the map, and whether the generated
 * neighbourhoods are in it. It stands beside the map in the ring (index.html #start) until Enter is pressed: a button to enter,
 * a cogwheel that opens the options, and switches for the music and the sound (audio/switches.js). Then the picture takes its place while the city loads (`picture` on #loading). The part is one of the sizes round the Forum (AREAS) or squares of the person's own, picked on
 * the map in the ring (ui/ringmap.js, plan/mapgrid.js) or in the settings (ui/citymap.js). The
 * choice is kept with the settings (ui/quality.js: `mapLimit`, `mapSquares`, `monumentsOnly`), and the settings panel
 * changes the same.
 *
 * `Rome.start.choice()` is what is to be built, the options of CityPlan and `monumentsOnly`: the address wins (`?area=400`,
 * `?area=0` for all, `?squares=8,6;9,6`, `?monuments`, `?neighbourhoods=on|off`), then what was kept. The screen is passed
 * over when the address says what to build or asks for a test (`?bench`, `?flytest`, `?go`), when a script drives the page,
 * and when the page is loaded again while the game ran, which goes on in the same place (ui/stay.js).
 */
(function (Rome) {
  'use strict';

  const ui = Rome.ui;
  const WHAT = ['area', 'squares', 'monuments', 'neighbourhoods']; // in the address: what to build
  // `limit`: metres from the Forum Romanum, each way (CityPlan `limit`), 0 for all. `load` and `memory`: shares of the whole
  // city with its neighbourhoods, [with them, without], measured in Chrome with the plan of 22 Dec 2026.
  const AREAS = [
    { limit: 400, title: 'Forum', words: 'The Forum, the Capitol, the imperial fora and the near side of the Palatine.', load: [0.51, 0.41], memory: [0.54, 0.37] },
    { limit: 750, title: 'Centre', words: 'From the Pantheon to the Colosseum and the Circus Maximus.', load: [0.78, 0.43], memory: [0.71, 0.42] },
    { limit: 1200, title: 'Inner city', words: 'Also the Baths of Trajan, the Stadium of Domitian and the Ara Pacis.', load: [0.88, 0.51], memory: [0.84, 0.45] },
    { limit: 0, title: 'Whole city', words: 'Everything, out to the camps, the gardens and the farms.', load: [1, 0.55], memory: [1, 0.48] },
  ];
  const LEAST = { load: [0.28, 0.2], memory: [0.27, 0.21] }; // the same for a single square
  const OWN = 'own'; // the `limit` of squares picked on the map
  const areaOf = (limit) => AREAS.find((a) => a.limit === limit) || AREAS[AREAS.length - 1];
  const asked = (key) => new URLSearchParams(window.location.search).get(key); // null if it is not in the address
  const config = () => Rome.data.get('config');
  /** The keys of the squares a choice builds. */
  const squaresOf = (c) => (c.limit === OWN ? c.squares : Rome.mapGrid.within(config(), c.limit));

  function choice() {
    const saved = Rome.quality.saved, area = asked('area'), list = asked('squares'), houses = asked('neighbourhoods');
    const monumentsOnly = asked('monuments') !== null || houses === 'off' || (houses !== 'on' && !!saved.monumentsOnly);
    const squares = Rome.mapGrid.valid(config(), list !== null ? list.split(';') : saved.mapSquares);
    if (area !== null) return { limit: Math.max(0, parseFloat(area) || 0), squares: [], monumentsOnly };
    const own = squares.length && (list !== null || saved.mapLimit === OWN);
    return own ? { limit: OWN, squares, monumentsOnly } : { limit: areaOf(saved.mapLimit).limit, squares: [], monumentsOnly };
  }

  let weights = null;
  /** How much of the city is in the squares `keys`, 0 to 1: a square counts for its ground, its houses and its monuments. */
  function share(keys) {
    if (!weights) {
      const g = Rome.mapGrid.grid(config()), N = 4;
      const quarters = (Rome.data.get('neighbourhoods') || []).map((r) => r.polygon).filter((p) => Array.isArray(p) && p.length > 2);
      weights = new Map(Rome.mapGrid.within(config(), 0).map((key) => [key, 2]));
      const add = (x, z, w) => { const key = Math.floor((x - g.minX) / g.size) + ',' + Math.floor((z - g.minZ) / g.size); if (weights.has(key)) weights.set(key, weights.get(key) + w); };
      for (let j = 0; j < g.rows * N; j++) {
        for (let i = 0; i < g.cols * N; i++) {
          const x = g.minX + ((i + 0.5) * g.size) / N, z = g.minZ + ((j + 0.5) * g.size) / N;
          if (quarters.some((p) => Rome.geom.pointInRing(x, z, p))) add(x, z, 1);
        }
      }
      for (const r of Rome.data.get('landmarks') || []) if (Rome.schema.isPoint(r.position)) add(r.position[0], r.position[1], 2);
      weights.all = Array.from(weights.values()).reduce((a, b) => a + b, 0);
    }
    return keys.reduce((sum, key) => sum + (weights.get(key) || 0), 0) / weights.all;
  }

  /** A choice's part of the loading time or the memory (`what`) of the whole city: between those measured for the sizes in AREAS. */
  function part(what, c) {
    const k = c.monumentsOnly ? 1 : 0, at = share(squaresOf(c)), known = [[0, LEAST[what][k]]].concat(AREAS.map((a) => [share(squaresOf(a)), a[what][k]]));
    let i = 1;
    while (i < known.length - 1 && at > known[i][0]) i++;
    const [a, b] = [known[i - 1], known[i]];
    return a[1] + ((b[1] - a[1]) * (at - a[0])) / (b[0] - a[0]);
  }

  /** What is in a choice and what it costs, in words. */
  function describe(c) {
    if (c.limit === OWN && !c.squares.length) return 'Nothing is chosen yet. Pick at least one square on the map.';
    const n = c.squares.length, pc = (v) => Math.round(v * 20) * 5 + '%', load = part('load', c), memory = part('memory', c);
    return (c.limit === OWN ? n + (n === 1 ? ' square' : ' squares') + ' of ' + Rome.mapGrid.within(config(), 0).length + '.' : areaOf(c.limit).words)
      + (load > 0.97 ? ' The longest load, and the most memory.' : ' About ' + pc(load) + ' of the loading time and ' + pc(memory) + ' of the memory of the whole city.');
  }

  /**
   * The controls and the line under them, for the start screen and the settings: { map, rows, note, clear, set({ limit, squares, monumentsOnly }) }.
   * `mapOf(pick)` makes the map: `pick(keys)` is to be called with the squares picked on it.
   */
  function controls(onChange, mapOf = Rome.cityMap.picker) {
    let now = null, own = Rome.mapGrid.valid(config(), Rome.quality.saved.mapSquares); // `own`: the squares last picked, to come back to
    const pick = (squares) => { own = squares; onChange({ limit: OWN, squares }); };
    const area = ui.choice(AREAS.map((a) => [a.limit, a.title]).concat([[OWN, 'My own']]), (limit) => {
      if (limit === OWN) { if (now.limit !== OWN) pick(own.length ? own : squaresOf(now)); } else onChange({ limit, squares: [] });
    });
    const map = mapOf(pick);
    const houses = ui.toggle((on) => onChange({ monumentsOnly: !on }));
    const note = ui.el('p', 'ui-note'), clear = ui.button('Clear the map', () => pick([]));
    area.el.classList.add('citymap-sizes');
    return {
      map: map.el,
      rows: [area.el, ui.row('Neighbourhoods', houses.el, 'houses, shops, yards and farms between the monuments')],
      note,
      clear,
      set(c) {
        now = c;
        area.set(c.limit === OWN ? OWN : areaOf(c.limit).limit);
        map.set(squaresOf(c), c);
        houses.set(!c.monumentsOnly);
        const text = describe(c);
        if (note.textContent !== text) note.textContent = text;
      },
    };
  }

  /** Can this be loaded: is anything chosen? */
  const some = (c) => c.limit !== OWN || c.squares.length > 0;

  let chosen = false; // something else than what the address says
  function keep(c) {
    chosen = true;
    const patch = { mapLimit: c.limit, monumentsOnly: c.monumentsOnly };
    if (c.limit === OWN) patch.mapSquares = c.squares;
    if (some(c)) Rome.quality.save(patch);
  }

  /** Is `c` what `plan` was built with? */
  const isBuilt = (c, plan) => c.monumentsOnly === !!plan.monumentsOnly && squaresOf(c).join(' ') === plan.squares.join(' ');

  function passed() {
    return window.RomeStay.again || navigator.webdriver || WHAT.concat(['bench', 'flytest', 'go']).some((k) => asked(k) !== null);
  }

  const COG = '<svg viewBox="-16 -16 32 32" aria-hidden="true"><path d="M9.6 -2.7L13.8 -2.4L13.8 2.4L9.6 2.7L8.7 4.9L11.4 8.1L8.1 11.4L4.9 8.7L2.7 9.6L2.4 13.8L-2.4 13.8L-2.7 9.6L-4.9 8.7L-8.1 11.4L-11.4 8.1L-8.7 4.9L-9.6 2.7L-13.8 2.4L-13.8 -2.4L-9.6 -2.7L-8.7 -4.9L-11.4 -8.1L-8.1 -11.4L-4.9 -8.7L-2.7 -9.6L-2.4 -13.8L2.4 -13.8L2.7 -9.6L4.9 -8.7L8.1 -11.4L11.4 -8.1L8.7 -4.9Z"/><circle r="4.4"/></svg>';

  const NOTE = '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>', HORN = '<path d="M3 9.5v5h4l5 4.5V5L7 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6a8.5 8.5 0 0 1 0 12"/>';
  /** The switches for the music and for all other sound: a round icon with its name, struck through while it is off. */
  function sounds() {
    const row = ui.el('div', 'start-sounds'), switches = new Rome.SoundSwitches();
    const all = [['music', 'Music', NOTE], ['sound', 'Sound', HORN]].map(([which, name, icon]) => {
      const b = ui.button('', () => { switches.set(which, !switches.on(which)); show(); }), word = ui.el('span'), round = ui.el('i');
      round.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icon + '<path class="under" d="M3 3l18 18"/><path class="strike" d="M3 3l18 18"/></svg>';
      b.append(round, word);
      b.setAttribute('role', 'switch');
      b.setAttribute('aria-label', name);
      row.append(b);
      return () => {
        const on = switches.on(which);
        b.classList.toggle('off', !on);
        b.setAttribute('aria-checked', String(on));
        b.title = 'Switch the ' + which + (on ? ' off' : ' on');
        word.textContent = name + (on ? '' : ' off');
      };
    });
    const show = () => { for (const f of all) f(); }; // both, as the mute of the game covers both
    show();
    return row;
  }

  /** Shows the screen and resolves with the choice, at once if there is nothing to ask. */
  function ask() {
    const box = document.getElementById('start'), ring = document.getElementById('ring'), now = choice();
    const pass = passed() && asked('start') === null;
    if (!box || pass) { window.RomeLoading.picture(); return Promise.resolve(now); }
    let map = null, open = false;
    const change = (patch) => { Object.assign(now, patch); show(); };
    const c = controls(change, (pick) => (map = Rome.ringMap.picker(ring, AREAS, (limit) => change({ limit, squares: [] }), pick)));
    const show = () => { c.set(now); enter.disabled = !some(now); };
    let go = () => {};
    const enter = ui.button('Enter Rome', () => go(), 'start-go'), cog = ui.button('', () => turn(!open), 'start-cog'), options = ui.el('div', 'start-options');
    function turn(on) {
      open = on;
      options.hidden = !on;
      cog.classList.toggle('on', on);
      cog.setAttribute('aria-expanded', String(on));
      map.open(on);
    }
    return new Promise((resolve) => {
      const progress = document.getElementById('loading-progress');
      go = () => {
        if (!some(now)) return;
        keep(now);
        window.removeEventListener('keydown', key);
        turn(false);
        map.close();
        box.hidden = true;
        window.RomeLoading.picture();
        progress.hidden = false;
        resolve(now);
      };
      const key = (e) => {
        if (e.code === 'Escape' && open) { turn(false); return; }
        if (e.code !== 'Enter' && e.code !== 'NumpadEnter') return;
        const on = document.activeElement; // Enter on another button is for that button
        if (on && on !== enter && on.tagName === 'BUTTON') return;
        e.preventDefault();
        go();
      };
      cog.innerHTML = COG;
      cog.title = 'Options: what to load';
      cog.setAttribute('aria-label', 'Options: what to load');
      options.id = 'start-options';
      cog.setAttribute('aria-controls', options.id);
      options.append(ui.el('p', 'start-lead', 'Which part of the city should be loaded?'), ...c.rows, c.note, map.el, c.clear);
      box.append(enter, cog, sounds(), options);
      window.addEventListener('keydown', key);
      progress.hidden = true;
      box.hidden = false;
      show();
      turn(false);
    });
  }

  /** Loads the page again without stopping at the start screen, in the same place (ui/stay.js). */
  function reload() {
    window.RomeStay.mark();
    // an address that says what to build would win over a new choice
    const url = new URL(window.location.href);
    if (chosen) for (const k of WHAT) url.searchParams.delete(k);
    if (url.href === window.location.href) window.location.reload(); else window.location.replace(url.href);
  }

  /**
   * Where the city is entered: after a reload where the player was. Else, in a limited one, the plan's own place if the player can be there, else in the air before the front of the
   * largest monument that is loaded, or over the middle of what is loaded.
   */
  function place(game) {
    if (window.RomeStay.place(game)) return;
    const plan = game.plan, t = game.world.get(game.player, 'Transform');
    if (!plan.limit || plan.walkable(t.x, t.z)) return;
    const middle = { x: 0, z: 0 }, S = Rome.mapGrid.grid(plan.config);
    for (const key of plan.squares) {
      const [i, j] = key.split(',').map(Number);
      middle.x += (S.minX + (i + 0.5) * S.size) / plan.squares.length;
      middle.z += (S.minZ + (j + 0.5) * S.size) / plan.squares.length;
    }
    let best = null, reach = 0;
    for (const r of plan.records('landmarks')) {
      const box = Rome.schema.isPoint(r.position) && plan.walkable(r.position[0], r.position[1]) && Rome.modelBox(r.modelId);
      if (box && box.r > reach) { best = r; reach = box.r; }
    }
    const at = Object.assign({}, middle), to = best ? { x: best.position[0], z: best.position[1] } : { x: 0, z: 0 }; // without one: towards the Forum
    if (best) {
      const h = ((best.headingDeg || 0) * Math.PI) / 180, far = Math.min(220, reach + 80);
      at.x = to.x + Math.sin(h) * far;
      at.z = to.z - Math.cos(h) * far;
    }
    plan.hold(at, 4);
    const up = 40, away = Math.max(1, Math.hypot(to.x - at.x, to.z - at.z)), ground = game.terrain.heightAt(at.x, at.z);
    t.x = at.x;
    t.z = at.z;
    t.y = ground + up;
    t.yaw = Math.atan2(to.x - at.x, at.z - to.z);
    t.pitch = best ? Math.max(-0.9, Math.atan2(game.terrain.heightAt(to.x, to.z) + 10 - t.y, away)) : -0.35;
  }

  Rome.start = { AREAS, choice, controls, keep, some, isBuilt, ask, reload, place };
})(window.Rome);
