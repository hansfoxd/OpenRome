/** Entry point for index.html: starts the game and drives the HUD. */
(function (Rome) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const canvas = $('view');
  const loading = window.RomeLoading;
  const game = new Rome.Game(canvas, { staged: true });
  Rome.game = game;

  // First the start screen asks what to build (ui/start.js). The loading screen then runs until the world is ready: the data scripts are in by now, then
  // textures, the derived features (fill, waterworks, yards, vegetation) and the first chunks round the
  // spawn are built in steps that yield to the browser, so the bar moves. It then fades out into the
  // start step below (click to look around).
  Rome.start.ask().then(() => {
    loading.begin();
    loading.set(0.01, 'data');
    return game.load((stage, at) => loading.set(at, stage));
  }).then(() => {
    // The loading screen goes once the first picture is drawn: `run` has asked for it, and this comes right after it.
    try { run(); } finally { requestAnimationFrame(() => loading.done()); }
  }, (err) => {
    const report = window.RomeReport;
    report.add('start', err);
    window.RomeStay.forget();
    loading.fail(report.isMemory(err) ? 'the browser has run out of memory. Close every OpenRome tab, or the whole browser, and open the game again.' : report.text(err));
    throw err;
  });

  function run() {
    // No title screen: the game is running at once. The first click captures
    // the mouse, and with it goes full screen so Ctrl+W and its kind are held.
    const hint = $('hint');
    game.input.fullscreen = true;
    canvas.addEventListener('click', () => { if (!game.input.editing || !game.input.freeMouse) game.input.lock(); });
    hint.addEventListener('click', () => game.input.lock());
    let settings = null;
    let builder = null;
    let docs = null;
    let travel = null;
    let skyPanel = null;
    let soundPanel = null;
    let coinPanel = null;
    let explorePanel = null;
    let pauseMenu = null;
    for (const e of document.querySelectorAll('[data-does]')) e.textContent = Rome.keys.label(e.dataset.does);
    const showHint = () => { hint.hidden = game.input.locked || (game.input.editing && game.input.freeMouse) || !!(settings && settings.open) || !!(docs && docs.open) || !!(travel && travel.covers) || !!(overlay && overlay.open) || !!(skyPanel && skyPanel.open) || !!(soundPanel && soundPanel.open) || !!(coinPanel && coinPanel.open) || !!(explorePanel && explorePanel.open) || !!(pauseMenu && pauseMenu.open) || !!(game.graffiti.form && game.graffiti.form.open) || welcome.open; };
    /** The menu of Esc (ui/pausemenu.js), in the walk: the games and the tours have their own. */
    const showMenu = () => {
      const { holder } = Rome.screen;
      if (pauseMenu && !holder && !game.input.covered() && !game.edits.active && !game.travel.busy && $('reloading').hidden) pauseMenu.show();
    };
    // A mouse that is let go without a key of Escape opens nothing over whatever has the screen: a click takes it back.
    game.input.onLockChange = (locked, byHand, esc) => { if (esc || (byHand && !Rome.screen.holder)) showMenu(); showHint(); };
    game.input.onMenu = showMenu;
    // The word of welcome, the first time in this browser (ui/welcome.js); shown at the end of this, when there is an Explore menu to go to.
    const welcome = new Rome.Welcome($('welcome'), game, () => explorePanel.show());
    welcome.onToggle = showHint;

    // M shows the map over the view and M or Esc hides it; the mouse is released
    // while it is open. The plan editor opens in a tab of its own, so the walk is not lost.
    let overlay = null;
    window.addEventListener('keydown', (e) => {
      if (!Rome.keys.hit(e, 'map', 'plan') || Rome.Input.typing(e)) return;
      if (document.pointerLockElement) document.exitPointerLock();
      if (Rome.keys.is(e, 'plan')) {
        e.preventDefault();
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
        window.open('editor.html', 'rome-editor');
        return;
      }
      overlay.toggle();
    });

    // Sound: the browser starts it on the first click or key.
    const audio = game.audio;
    const typing = Rome.Input.typing;
    const plain = (e) => !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (audio) {
      const unlock = () => audio.unlock();
      window.addEventListener('pointerdown', unlock);
      window.addEventListener('keydown', unlock);
      audio.onMute = () => { if (settings) settings.sync(); };
    }

    // Icons over the monuments: Y (or the settings) turns them on and off; off at the start.
    window.addEventListener('keydown', (e) => {
      if (!Rome.keys.is(e, 'icons') || !plain(e) || typing(e)) return;
      game.markers.toggle();
      if (settings) settings.sync();
    });
    // Ctrl+Y frees the mouse to choose among them in the legend, without leaving full screen as Esc does, and captures it again.
    window.addEventListener('keydown', (e) => {
      if (!Rome.keys.is(e, 'icons') || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.repeat || typing(e) || !Rome.ui.gamesOpen(game)) return;
      e.preventDefault();
      if (!game.markers.enabled) game.markers.toggle();
      else if (!game.input.locked) { game.input.lock(); return; }
      if (game.input.locked) document.exitPointerLock();
      if (settings) settings.sync();
    });

    const plan = game.plan;
    plan.deferDerived = true; // moved roads and buildings wait for Reload to refresh the fill, yards and trees round them
    overlay = new Rome.OverlayMap($('overlaymap'), plan, game.terrain, () => {
      const view = game.world.first(['CameraTarget', 'Transform']);
      const t = view ? view[2] : game.world.get(game.player, 'Transform');
      return { x: t.x, z: t.z, yaw: t.yaw };
    }, () => openTravel(), (place) => {
      overlay.hide();
      game.input.lock();
      travel.go(place);
    }, game.marks, game.travelMark);
    game.travelMark.onReach = (place) => say('You have reached your marker: ' + place.name, 3000);
    overlay.onToggle = showHint;
    const edits = new Rome.EditPanel($('editbar'), $('editcard'), game.edits, new Rome.Previews(game.render.renderer));
    const explore = new Rome.ExploreHud($('explore'), game);
    const keybar = new Rome.KeyBar($('keybar'), $('bar-back'), game);
    const iconLegend = new Rome.IconLegend($('icon-legend'), game);
    const gradeLegend = new Rome.GradeLegend($('grade-legend'), game);
    /** The frame rate with the coordinates and the legends of Y and G, side by side at the top left (game.css), or under the readout, which has the same corner. */
    function showLegends() {
      const hud = $('hud'), top = hud.hidden ? '' : hud.offsetTop + hud.offsetHeight + 8 + 'px';
      if ($('legends').style.top !== top) $('legends').style.top = top;
      iconLegend.sync();
      gradeLegend.sync();
    }
    const speechLog = new Rome.SpeechLog($('speechlog'), game);
    settings = new Rome.SettingsPanel($('settings'), game, explore, keybar, speechLog, {
      openBuilder: () => game.edits.toggle(),
      openMap: () => overlay.toggle(),
      openTravel: () => openTravel(),
    });
    settings.onToggle = showHint;
    // T: the hour and the weather, in a small panel over the bar. In the builder T still moves the hour (ecs/systems/sky.js).
    skyPanel = new Rome.SkyPanel($('skypanel'), game, (c) => settings.setClock(c), () => keybar.slotOf('time'));
    skyPanel.onToggle = () => { showHint(); keybar.sync(); };
    keybar.skyOpen = () => skyPanel.open;
    keybar.waiting = () => (edits.waiting.length ? edits.count : 0);
    // How loud the effects and the music are, in a panel like it, opened from the menu of Esc and in the games.
    if (audio) {
      soundPanel = new Rome.SoundPanel($('soundpanel'), game, () => keybar.slotOf('settings'), skyPanel);
      soundPanel.onToggle = showHint;
    }
    // R: the menu of travel, tours, paintings, coins, icons and evidence colours. N: the lost coins, found on foot once they are switched on in that menu (ecs/systems/coins.js).
    explorePanel = new Rome.ExplorePanel($('explorepanel'), game, () => keybar.slotOf('explore'));
    explorePanel.onToggle = () => { showHint(); keybar.sync(); };
    coinPanel = new Rome.CoinPanel($('coinpanel'), game, () => keybar.slotOf('explore'));
    coinPanel.onToggle = () => { showHint(); keybar.sync(); };
    // Esc: the menu, whose rows are what there is now.
    pauseMenu = new Rome.PauseMenu($('pausemenu'), game, () => {
      const press = (name) => () => Rome.keys.press(name);
      return [
        ['map', 'Map', press('map')],
        ['explore', 'Explore', press('explore')],
        ['settings', 'Settings', () => settings.show()],
        ...(soundPanel ? [['', 'Sound', () => soundPanel.show()]] : []),
        ['', 'All keys', () => settings.showKeys()],
        ...(document.fullscreenElement ? [['', 'Leave full screen', () => document.exitFullscreen().catch(() => {})]] : []),
      ];
    });
    pauseMenu.onToggle = showHint;
    keybar.exploreOpen = () => explorePanel.open || coinPanel.open;
    builder = new Rome.BuilderPanel($('builder'), $('hud'), game);
    edits.draft.offer();
    new Rome.Workspace($('workspace'), $('builder'), game, edits, { openMap: () => overlay.toggle(), openSettings: () => settings.toggle() }); // the editor layout, if it is switched on
    // Edits change the game in place and wait; this writes the files and reloads once, so that what is derived is built again.
    let reloading = false;
    Rome.reloadWithEdits = async () => {
      if (reloading) return;
      if (edits.files.lost) { say('Not reloaded: the server has stopped. Run start.sh first'); return; } // there would be no page to load
      if (!edits.waiting.length) { await again(); return; }
      const files = edits.files;
      if (!files.dir && files.supported) await edits.connect();
      if (!files.dir && files.supported) { say('Not reloaded: no project folder chosen'); return; }
      const box = $('reloading'), text = $('reloading-text');
      if (document.pointerLockElement) document.exitPointerLock();
      text.textContent = 'Saving your edits';
      box.hidden = false;
      await new Promise((res) => requestAnimationFrame(() => setTimeout(res, 30))); // let the popup paint before the writes
      const written = await edits.save();
      if (edits.waiting.length) { box.hidden = true; say('Not saved: see the edit panel'); return; }
      if (!written) { box.hidden = true; say('Downloaded your changes; move the file into the usr folder and start with start.sh'); return; }
      await again();
    };
    /** Loads the page again; the player stays in their place (ui/stay.js). */
    async function again() {
      reloading = true;
      // With the mouse still captured the browser would ask whether to leave (core/input.js).
      if (document.pointerLockElement) await new Promise((res) => { document.addEventListener('pointerlockchange', res, { once: true }); document.exitPointerLock(); });
      $('reloading-text').textContent = 'Reloading the city';
      $('reloading').hidden = false;
      await new Promise((res) => requestAnimationFrame(() => setTimeout(res, 30)));
      Rome.start.reload();
    }
    // F5 and Ctrl+R, with the mouse captured too, in the games and tours too. Edits are not saved unasked. With Shift they are the browser's.
    window.addEventListener('keydown', (e) => {
      if (!(Rome.keys.is(e, 'reload') && !e.ctrlKey) && !(e.code === 'KeyR' && (e.ctrlKey || e.metaKey))) return;
      if (e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (edits.waiting.length) say('Not reloaded: you have edits that are not saved. Use Save and reload', 4000);
      else Rome.reloadWithEdits();
    }, true);
    $('pending').addEventListener('click', () => Rome.reloadWithEdits());
    window.addEventListener('beforeunload', (e) => {
      if (reloading || !edits.waiting.length) return;
      e.preventDefault();
      e.returnValue = '';
    });
    docs = new Rome.DocsPanel($('docs'), game);
    docs.onToggle = showHint;
    game.markers.onRead = (rec) => docs.show(rec, { kind: 'landmarks', title: rec.name, category: rec.category, tag: '', description: rec.description });
    // L: the travel menu, over the walk or the map. The builder has its own lists for finding things.
    travel = new Rome.TravelPanel($('travel'), $('travelling'), game, say, docs);
    travel.onToggle = showHint;
    // The form for writing on the wall ahead (ecs/systems/graffiti.js).
    const form = (game.graffiti.form = new Rome.GraffitiForm(game.graffiti.graffiti, (open, back) => { if (back) game.input.lock(); showHint(); }));
    const openTravel = () => {
      if (overlay.open) overlay.hide();
      if (settings.open) settings.close(false);
      if (docs.open) docs.close(false);
      travel.show();
    };
    game.input.covered = () => overlay.open || docs.open || settings.open || travel.covers || skyPanel.open || !!(soundPanel && soundPanel.open) || coinPanel.open || explorePanel.open || pauseMenu.open || form.open || welcome.open;
    $('gear').addEventListener('click', () => settings.toggle());
    // Which key does what is in core/keys.js. What a letter does while walking it also does in the builder, or nothing.
    window.addEventListener('keydown', (e) => {
      const K = Rome.keys, walks = Rome.ui.gamesOpen(game);
      if (K.hit(e, 'pause') && !typing(e)) {
        e.preventDefault();
        Rome.clock.toggle();
        say(Rome.clock.paused ? 'Time paused' : 'Time running');
        settings.sync();
        return;
      }
      if (e.code === 'Tab' && walks && !typing(e)) e.preventDefault(); // it would move on to the buttons
      if (typing(e) || !plain(e) || e.shiftKey) return;
      if (K.is(e, 'menu') && docs.open) { docs.close(false); return; }
      if (K.is(e, 'history') && docs.open) { docs.close(); return; }
      if (K.is(e, 'history') && !builder.editing && !game.input.covered()) {
        const aimed = game.world.first(['CameraTarget', 'Crosshair']);
        if (!docs.showFor(aimed && aimed[2])) say(K.fill('Aim at a monument and press {history} for its history'));
        return;
      }
      if (K.is(e, 'menu') && settings.open) { settings.close(false); return; }
      if (K.is(e, 'time') && !game.edits.active && !game.input.covered()) { skyPanel.show(); return; }
      if (K.is(e, 'coins') && walks) { if (game.coins.on) coinPanel.show(); else say(K.fill('The lost coins are off. Switch them on in the Explore menu ({explore})')); return; }
      if (K.is(e, 'explore') && walks) { explorePanel.show(); return; }
      if (K.is(e, 'settings')) { settings.toggle(); return; }
      if (K.is(e, 'bar') && walks) {
        settings.showBar(!keybar.wanted);
        if (!keybar.wanted) say(K.fill('Bar hidden. Press {bar} to bring it back'), 3000);
        return;
      }
      if (K.is(e, 'travel') && (!game.edits.active || overlay.open)) { e.preventDefault(); openTravel(); return; }
      if (K.is(e, 'builder')) {
        e.preventDefault();
        if (Rome.screen.holder || game.travel.busy) return;
        if (overlay.open) overlay.hide();
        if (settings.open) settings.close(false);
        if (docs.open) docs.close(false);
        game.edits.toggle();
      }
    });
    const counts = Rome.schema.KIND_NAMES.map((k) => plan.records(k).length);
    const total = counts.reduce((a, b) => a + b, 0);
    $('empty').hidden = total > 0;

    const crosshair = $('crosshair');
    const target = $('target');
    const metres = (d) => (d < 10 ? d.toFixed(1) : d.toFixed(0)) + ' m';
    /**
     * F6 copies the name of the object under the crosshair (its own name when
     * the record has one, else the title shown) and says so for a moment.
     * It works while walking or flying, but not while editing.
     */
    const copied = $('copied');
    let copiedTimer = 0;
    function say(text, ms) {
      copied.textContent = text;
      copied.hidden = false;
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => { copied.hidden = true; }, ms || 1500);
    }
    function copyText(text) {
      const fallback = () => {
        const box = document.createElement('textarea');
        box.value = text;
        document.body.append(box);
        box.select();
        const ok = document.execCommand && document.execCommand('copy');
        box.remove();
        return ok;
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(() => true, () => fallback());
      }
      return Promise.resolve(fallback());
    }
    window.addEventListener('keydown', (e) => {
      if (!Rome.keys.hit(e, 'copyname')) return;
      e.preventDefault();
      if (builder.editing || !game.input.locked || Rome.screen.holder) return;
      const aimed = game.world.first(['CameraTarget', 'Crosshair']);
      const cross = aimed && aimed[2];
      if (!cross || !cross.active || !cross.hit) return;
      const rec = cross.recordId && plan.get(cross.kind, cross.recordId);
      const name = (rec && rec.name) || cross.title;
      copyText(name).then((ok) => say(ok ? 'Copied: ' + name : 'Could not copy'));
    });

    /** What is told of it stands in the strip if one line is enough, else in a box over it. */
    function fitTarget() {
      const p = $('target-description'), key = p.textContent + window.innerWidth;
      if (fitTarget.key === key) return;
      fitTarget.key = key;
      target.classList.remove('more');
      target.classList.toggle('more', p.scrollWidth > p.clientWidth + 1);
    }

    /** The crosshair and the name, category and description of what it is on. */
    function showTarget(cross) {
      const on = !!cross && cross.active && game.input.locked;
      crosshair.hidden = !on;
      crosshair.classList.toggle('cross', game.input.editing); // there it is the cursor
      crosshair.classList.toggle('usable', on && !game.input.editing && (Rome.ui.onAction() || !!(game.speech && game.speech.aimed)));
      target.hidden = !on || !cross.hit;
      if (target.hidden) return;
      $('target-title').textContent = cross.title;
      const badge = $('target-category');
      const use = (cross.category || '').split(' ')[0];
      const known = Rome.icons.uses.includes(use);
      const label = Rome.ui.plainCategory(cross.category);
      badge.textContent = label;
      badge.hidden = !label;
      badge.style.backgroundColor = known ? Rome.icons.colour(use) : '';
      badge.style.setProperty('--glyph', known ? 'url(' + Rome.icons.glyphUrl(use) + ')' : 'none');
      badge.classList.toggle('with-icon', known);
      $('target-tag').textContent = cross.tag;
      $('target-tag').hidden = !cross.tag;
      $('target-tag').classList.toggle('invented', cross.tag === 'Invented');
      const about = cross.translation && game.translation.shows(cross.recordId) ? cross.about : cross.description; // no translation twice on the screen
      $('target-description').textContent = about;
      $('target-description').hidden = !about;
      fitTarget();
      const hasNotes = cross.kind === 'landmarks' && !!docs && (() => {
        const f = docs.filesFor(plan.get('landmarks', cross.recordId));
        return f.specs.length > 0 || !!f.research;
      })();
      $('target-research').hidden = !hasNotes;
      $('target-distance').textContent = metres(cross.distance) + ' away'
        + (cross.near === null ? '' : ', ' + metres(cross.near) + ' from its marked point');
    }

    // X: the photo mode, in and out, and in it the picture.
    const shot = new Rome.Shot(game, say);
    Rome.photo = new Rome.PhotoMode($('photopanel'), game, shot, say);

    // The keys for the time and the weather (ecs/systems/sky.js): the HUD says what they did, unless the panel shows it.
    game.sky.onChange = (sky) => { if (!skyPanel.open) say(sky.describe()); };

    // The coordinates for screenshots, at the top left under the frame rate: where the eye is and what the crosshair is on, in the plan's own
    // coordinates (x metres east, z metres south, the same as in data/city), with the id of the record aimed at. The compass has the heading, and the name beside it the distance.
    const debug = $('debug'), coords = $('coords');
    function showCoords(cross) {
      debug.hidden = !(explore.showFps || explore.coordsOn) || builder.readout || builder.editing; // the readout and the edit card lie there
      if (debug.hidden || !explore.coordsOn) return;
      const view = game.world.first(['CameraTarget', 'Transform']);
      if (!view) return;
      const t = view[2];
      let text = 'eye x ' + t.x.toFixed(1) + ' z ' + t.z.toFixed(1) + ' y ' + (t.y + view[1].eyeHeight).toFixed(1);
      if (cross && cross.active && cross.hit) {
        text += '\naim x ' + cross.x.toFixed(1) + ' z ' + cross.z.toFixed(1) + ' y ' + cross.y.toFixed(1)
          + '\n' + (cross.recordId ? cross.recordId + ' (' + cross.kind + ')' : 'ground');
      } else text += '\nground ' + game.terrain.heightAt(t.x, t.z).toFixed(1);
      coords.textContent = text;
    }

    // At the end of a limited map: said once each time it is reached.
    let atEdge = false;
    function edge(t) {
      const on = !plan.walkable(t.x, t.z, 1);
      if (on && !atEdge) say('The loaded part of the city ends here. Choose more of it in the settings (' + Rome.keys.label('settings') + ')', 4000);
      atEdge = on;
    }

    // Slow flying (Z) in the builder: said when it is switched, and on opening while it is still on. Elsewhere there is a mark for it (ui/explore.js).
    let slow = null; // null outside the builder
    function slowFlight() {
      const p = game.world.get(game.player, 'PlayerControlled');
      const now = game.edits.active && p.flying ? !!p.slowFlight : null;
      if (now) { if (!slow) say(Rome.keys.fill('Slow flying on ({slow})')); } else if (now === false && slow) say('Slow flying off');
      slow = now;
    }

    let tick = 0;
    game.onFrame = () => {
      shot.tick();
      explore.slowed();
      if (tick++ % 5 === 0) {
        const aimed = game.world.first(['CameraTarget', 'Crosshair']);
        showTarget(aimed && aimed[2]);
        showCoords(aimed && aimed[2]);
        slowFlight();
        edits.tick();
      }
      if ((tick - 1) % 10) return;
      const view = game.world.first(['CameraTarget', 'Transform']);
      const t = view ? view[2] : game.world.get(game.player, 'Transform');
      explore.update(t);
      if (plan.limit) edge(game.world.get(game.player, 'Transform'));
      const pending = $('pending');
      pending.hidden = !edits.waiting.length || !!game.edits.active; // the edit bar has its own button
      if (!pending.hidden) {
        const n = edits.count;
        pending.textContent = n + (n === 1 ? ' edit' : ' edits') + ' waiting \u00b7 Save and reload';
      }
      builder.sync();
      keybar.sync();
      builder.updateReadout(t, view);
      showLegends();
      speechLog.sync();
      if (settings.open) settings.sync();
      if (skyPanel.open) skyPanel.sync();
      if (soundPanel && soundPanel.open) soundPanel.sync();
      if (coinPanel.open) coinPanel.sync();
    };

    /** Runs `fn`, which loads the page again, unless there are edits that would be lost. */
    Rome.reloadInto = (fn) => { if (edits.waiting.length) say('Not opened: you have edits that are not saved. Use Save and reload', 4000); else fn(); };

    window.RomeStay.resume(game);
    if (welcome.due) welcome.show();
    game.start();
  }
})(window.Rome);
