/**
 * RomeStay: reloading the page without losing one's place. When the page goes, where the player is, how they look and what
 * the hour and the weather are is put in sessionStorage (this tab only) with a small picture of the view. The page that
 * comes after a reload takes it out again: it shows the picture while it loads, passes the start screen over (ui/start.js),
 * and puts the player back before the first of the city is built, so that what is built first is what is round them.
 *
 * Any reload counts: F5 and the button in the settings (`Rome.reloadWithEdits`, main.js), Save and reload, and the browser's
 * own. A page that is opened anew has no place, and neither has one whose last load failed: both show the start screen.
 * A classic script like loading.js, before all the others, so that the picture is there from the start.
 */
(function (global) {
  'use strict';

  const PLACE = 'rome.place', ONCE = 'rome.start.skip';
  const WIDE = 1600; // px: the most the picture is wide
  const MOVED = ['tours', 'paintings', 'ides', 'photo']; // modes that move the player about; `was` in them is how the walk was left

  let kept = null; // the place this page was loaded with
  let again = false; // the page was loaded again: there is nothing to ask
  let game = null; // once it runs

  function take() {
    const store = global.sessionStorage, once = !!store.getItem(ONCE), text = store.getItem(PLACE);
    store.removeItem(ONCE);
    store.removeItem(PLACE);
    const nav = global.performance.getEntriesByType('navigation')[0];
    if (text && (once || (nav && nav.type === 'reload')) && !/[?&](bench|flytest|go)\b/.test(global.location.search)) kept = JSON.parse(text);
    again = once || !!kept;
    const page = kept && kept.picture && document.getElementById('loading');
    if (!page) return;
    page.classList.add('staying');
    page.style.backgroundImage = 'linear-gradient(rgba(15, 12, 8, 0.3), rgba(15, 12, 8, 0.3)), url(' + kept.picture + ')';
  }

  function write(place) {
    const store = global.sessionStorage;
    try { store.setItem(PLACE, JSON.stringify(place)); } catch (e) {
      try { store.setItem(PLACE, JSON.stringify(Object.assign({}, place, { picture: '' }))); } catch (err) { /* storage blocked */ }
    }
  }

  /** The view as it is now, without icons and handles; '' if it cannot be had. */
  function picture() {
    try {
      const from = game.render.renderer.domElement, k = Math.min(1, WIDE / from.width), to = document.createElement('canvas');
      to.width = Math.round(from.width * k);
      to.height = Math.round(from.height * k);
      game.render.unsigned(() => game.render.render()); // a canvas can only be read right after it was drawn
      to.getContext('2d').drawImage(from, 0, 0, to.width, to.height);
      return to.toDataURL('image/jpeg', 0.8);
    } catch (e) { return ''; }
  }

  /** Where the player is and how the city is seen, as plain data. */
  function now() {
    const Rome = global.Rome, w = game.world, id = game.player, sky = game.sky, trip = game.travel.trip, edits = game.edits;
    const p = w.get(id, 'PlayerControlled'), t = w.get(id, 'Transform');
    const mode = MOVED.map((k) => Rome[k] && Rome[k].active).find((m) => m && m.was), was = mode && mode.was;
    const shows = Rome.theatre && Rome.theatre.active; // has an hour of its own
    const at = was ? was.at : trip ? trip.spot || trip.at : t, flying = was ? was.flying : trip ? !!(trip.spot && trip.spot.flying) : p.flying;
    const light = was && was.hour !== undefined ? was : (shows && shows.wasSky) || { hour: sky.hour, day: sky.day, clock: sky.clock, hold: sky._hold };
    return {
      x: at.x, y: at.y, z: at.z, yaw: at.yaw, pitch: at.pitch, flying, slowWalk: !!p.slowWalk, slowFlight: !!(was && was.slow !== undefined ? was.slow : p.slowFlight),
      hour: light.hour, day: light.day, clock: light.clock, hold: !!light.hold, weather: (was && was.weather) || sky.weather, paused: was && was.paused !== undefined ? was.paused : Rome.clock.paused,
      icons: game.markers.enabled, grades: game.overlay.active, tab: edits.active ? edits.active.name : '', stood: edits.active ? edits.stood : null,
      picture: Rome.gamesDoors.some((d) => d.active()) || mode ? '' : picture(), // a game or a painting is not what one comes back to
    };
  }

  const stay = (global.RomeStay = {
    /** The page was loaded again, by itself or by the person, and goes on where it was. */
    get again() { return again; },

    /** The page is about to load itself again: no start screen, whatever happens. */
    mark() { try { global.sessionStorage.setItem(ONCE, '1'); } catch (e) { /* the screen shows, with the choice kept */ } },

    /** The load failed: the next one starts from the start screen. */
    forget() { kept = null; },

    /** Puts the player where they were. False if there is no such place, or it is not in the part of the city that is loaded. */
    place(g) {
      if (!kept || ![kept.x, kept.y, kept.z, kept.yaw, kept.pitch].every(Number.isFinite) || !g.plan.walkable(kept.x, kept.z)) return false;
      const t = g.world.get(g.player, 'Transform'), p = g.world.get(g.player, 'PlayerControlled'), body = g.world.get(g.player, 'Body');
      const { x, z, yaw, pitch, flying } = kept;
      // The ground may have been raised since; under a building it is cut away, and the floor there may well be lower.
      const y = flying || g.terrain.covered(x, z) ? kept.y : Math.max(kept.y, g.terrain.heightAt(x, z));
      Object.assign(t, { x, y, z, yaw, pitch });
      p.flying = flying;
      body.grounded = !flying;
      return true;
    },

    /** The game is about to run: the hour, the weather and the rest as they were. From here on the place is kept when the page goes. */
    resume(g) {
      game = g;
      const k = kept, sky = g.sky;
      kept = null;
      if (!k) return;
      const p = g.world.get(g.player, 'PlayerControlled'), said = sky.onChange;
      p.slowWalk = k.slowWalk;
      p.slowFlight = k.slowFlight;
      sky.onChange = null; // nobody changed anything
      sky.setWeather(k.weather, true);
      sky.onChange = said;
      Object.assign(sky, { hour: k.hour, day: k.day, clock: k.clock, _hold: k.hold });
      if (global.Rome.clock.paused !== k.paused) global.Rome.clock.toggle();
      if (g.markers.enabled !== k.icons) g.markers.toggle();
      g.overlay.active = k.grades;
      const tab = k.tab && g.edits.modes.find((m) => m.name === k.tab);
      if (tab) { g.edits.open(tab); g.edits.stood = k.stood; }
    },
  });

  try { take(); } catch (e) { /* storage blocked: every load starts at the start screen */ }
  if (global.addEventListener) global.addEventListener('pagehide', () => {
    try { if (game) write(now()); else if (kept) write(kept); } catch (e) { /* the place is lost, nothing else */ } // reloaded while it was still loading
  });
})(window);
