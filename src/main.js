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
    const showHint = () => { hint.hidden = game.input.locked || (game.input.editing && game.input.freeMouse) || !!(settings && settings.open) || !!(docs && docs.open) || !!(travel && travel.covers) || !!(overlay && overlay.open) || !!(skyPanel && skyPanel.open) || !!(soundPanel && soundPanel.open) || !!(coinPanel && coinPanel.open) || !!(explorePanel && explorePanel.open) || !!(game.graffiti.form && game.graffiti.form.open) || welcome.open; };
    game.input.onLockChange = showHint;
    // The word of welcome, the first time in this browser (ui/welcome.js); shown at the end of this, when there is an Explore menu to go to.
    const welcome = new Rome.Welcome($('welcome'), game, () => explorePanel.show());
    welcome.onToggle = showHint;

    // M shows the map over the view and M or Esc hides it; the mouse is released
    // while it is open. Shift+M opens the plan editor in a tab of its own, so the
    // walk is not lost.
    let overlay = null;
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (Rome.Input.typing(e)) return;
      if (document.pointerLockElement) document.exitPointerLock();
      if (e.shiftKey) {
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
        window.open('editor.html', 'rome-editor');
        return;
      }
      overlay.toggle();
    });

    // Sound: the browser starts it on the first click or key. P opens its panel (below).
    const audio = game.audio;
    const typing = Rome.Input.typing;
    const plain = (e) => !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (audio) {
      const unlock = () => { audio.unlock(); game.music.unlock(); };
      window.addEventListener('pointerdown', unlock);
      window.addEventListener('keydown', unlock);
      audio.onMute = () => { if (settings) settings.sync(); };
    }

    // Icons over the monuments: Y (or the settings) turns them on and off; off at the start.
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyY' || !plain(e) || typing(e)) return;
      game.markers.toggle();
      if (settings) settings.sync();
    });
    // Ctrl+Y frees the mouse to choose among them in the legend, without leaving full screen as Esc does, and captures it again.
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyY' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.repeat || typing(e) || !Rome.ui.gamesOpen(game)) return;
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
    const keybar = new Rome.KeyBar($('keybar'), game);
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
    skyPanel = new Rome.SkyPanel($('skypanel'), game, (c) => settings.setClock(c), () => keybar.slotOf('KeyT'));
    skyPanel.onToggle = () => { showHint(); keybar.sync(); };
    keybar.skyOpen = () => skyPanel.open;
    keybar.waiting = () => (edits.waiting.length ? edits.count : 0);
    // P: how loud the effects and the music are, in a panel like it, in the games too.
    if (audio) {
      soundPanel = new Rome.SoundPanel($('soundpanel'), game, () => keybar.slotOf('KeyO'), skyPanel);
      soundPanel.onToggle = showHint;
    }
    // R: the menu of travel, tours, paintings, coins, icons and evidence colours. N: the lost coins, found on foot once they are switched on in that menu (ecs/systems/coins.js).
    explorePanel = new Rome.ExplorePanel($('explorepanel'), game, () => keybar.slotOf('KeyR'));
    explorePanel.onToggle = () => { showHint(); keybar.sync(); };
    coinPanel = new Rome.CoinPanel($('coinpanel'), game, () => keybar.slotOf('KeyR'));
    coinPanel.onToggle = () => { showHint(); keybar.sync(); };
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
      if (!(e.code === 'F5' && !e.ctrlKey) && !(e.code === 'KeyR' && (e.ctrlKey || e.metaKey))) return;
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
    // J: the form for writing on the wall ahead (ecs/systems/graffiti.js).
    const form = (game.graffiti.form = new Rome.GraffitiForm(game.graffiti.graffiti, (open, back) => { if (back) game.input.lock(); showHint(); }));
    const openTravel = () => {
      if (overlay.open) overlay.hide();
      if (settings.open) settings.close(false);
      if (docs.open) docs.close(false);
      travel.show();
    };
    game.input.covered = () => overlay.open || docs.open || settings.open || travel.covers || skyPanel.open || !!(soundPanel && soundPanel.open) || coinPanel.open || explorePanel.open || form.open || welcome.open;
    $('gear').addEventListener('click', () => settings.toggle());
    // Every key has one meaning (Extended-readme.md lists them): what a letter does while walking it also does in the builder, or nothing.
    window.addEventListener('keydown', (e) => {
      if ((e.code === 'Pause' || e.code === 'Backspace') && !typing(e) && plain(e)) {
        e.preventDefault();
        Rome.clock.toggle();
        say(Rome.clock.paused ? 'Time paused' : 'Time running');
        settings.sync();
        return;
      }
      if (typing(e) || !plain(e) || e.shiftKey) return;
      if (e.code === 'Escape' && docs.open) { docs.close(false); return; }
      if (e.code === 'KeyI' && docs.open) { docs.close(); return; }
      if (e.code === 'KeyI' && !builder.editing && !game.input.covered()) {
        const aimed = game.world.first(['CameraTarget', 'Crosshair']);
        if (!docs.showFor(aimed && aimed[2])) say('Aim at a monument and press I for its history');
        return;
      }
      if (e.code === 'Escape' && settings.open) { settings.close(false); return; }
      if (e.code === 'KeyT' && !game.edits.active && !game.input.covered()) { skyPanel.show(); return; }
      if (e.code === 'KeyN' && Rome.ui.gamesOpen(game)) { if (game.coins.on) coinPanel.show(); else say('The lost coins are off. Switch them on in the Explore menu (R)'); return; }
      if (e.code === 'KeyR' && Rome.ui.gamesOpen(game)) { explorePanel.show(); return; }
      if (e.code === 'KeyJ' && Rome.ui.gamesOpen(game)) {
        e.preventDefault(); // or the form gets a j
        const why = !e.repeat && game.graffiti.write();
        if (why) say(why, 2500);
        return;
      }
      if (e.code === 'KeyO') { settings.toggle(); return; }
      if (e.code === 'KeyH' && !e.repeat && Rome.ui.gamesOpen(game)) {
        settings.showBar(!keybar.wanted);
        if (!keybar.wanted) say('Bar hidden. Press H to bring it back', 3000);
        return;
      }
      if (e.code === 'KeyL' && (!game.edits.active || overlay.open)) { e.preventDefault(); openTravel(); return; }
      if (e.code === 'Tab') {
        e.preventDefault();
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
     * K copies the name of the object under the crosshair (its own name when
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
      if (e.code !== 'KeyK' || builder.editing || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !game.input.locked) return;
      const aimed = game.world.first(['CameraTarget', 'Crosshair']);
      const cross = aimed && aimed[2];
      if (!cross || !cross.active || !cross.hit) return;
      const rec = cross.recordId && plan.get(cross.kind, cross.recordId);
      const name = (rec && rec.name) || cross.title;
      copyText(name).then((ok) => say(ok ? 'Copied: ' + name : 'Could not copy'));
    });

    /** What is told of it stands in the strip if two lines are enough, else in a box over it. */
    function fitTarget() {
      const p = $('target-description'), key = p.textContent + window.innerWidth;
      if (fitTarget.key === key) return;
      fitTarget.key = key;
      target.classList.remove('more');
      target.classList.toggle('more', p.scrollHeight > p.clientHeight + 2);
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
      if (on && !atEdge) say('The loaded part of the city ends here. Choose more of it in the settings (O)', 4000);
      atEdge = on;
    }

    // Slow flying (Z) in the builder: said when it is switched, and on opening while it is still on. Elsewhere there is a mark for it (ui/explore.js).
    let slow = null; // null outside the builder
    function slowFlight() {
      const p = game.world.get(game.player, 'PlayerControlled');
      const now = game.edits.active && p.flying ? !!p.slowFlight : null;
      if (now) { if (!slow) say('Slow flying on (Z)'); } else if (now === false && slow) say('Slow flying off');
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

    window.RomeStay.resume(game);
    if (welcome.due) welcome.show();
    game.start();
  }
})(window.Rome);
