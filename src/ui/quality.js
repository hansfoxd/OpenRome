/**
 * Graphics quality presets. One choice drives everything that trades looks for frame rate:
 *   pixels  the most device pixels per CSS pixel (render/context.js setPixelRatioCap)
 *   shadows the sun's shadow map in texels, 0 for none (setShadows)
 *   lod     metres up to which a chunk is built near and mid (render/lod.js radius)
 *   lamps   how many lamps near the camera give real light at a time (render/lamplight.js), 16 at most
 *   crowd   the share of the people that may exist and the factor on how far they are drawn (render/crowd.js setQuality)
 * `max` is not one of them: the switch for screenshots (ecs/systems/maxrender.js) puts it in force on top of the preset, and
 * its `reach` is how far the sun's sharp shadows go, `sight` how far one sees and `clear` how thick the air is against the weather's own.
 * It is never kept.
 * `High` is how the game looked before the presets existed. The choice is kept in localStorage.
 */
(function (Rome) {
  'use strict';

  const presets = {
    low:    { title: 'Low',    pixels: 1,   shadows: 0,    lamps: 6, lod: { near: 140, mid: 420 },  crowd: { pop: 0.25, reach: 0.7 } },
    medium: { title: 'Medium', pixels: 1,   shadows: 2048, lamps: 10, lod: { near: 210, mid: 580 },  crowd: { pop: 0.55, reach: 0.85 } },
    high:   { title: 'High',   pixels: 2,   shadows: 4096, lamps: 16, lod: { near: 280, mid: 750 },  crowd: { pop: 1,    reach: 1 } },
    ultra:  { title: 'Ultra',  pixels: 2,   shadows: 4096, lamps: 16, lod: { near: 380, mid: 1000 }, crowd: { pop: 1,    reach: 1.25 } },
  };
  const order = ['low', 'medium', 'high', 'ultra'];
  const KEY = 'rome.settings';

  function load() {
    try { return JSON.parse(window.localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }

  const quality = {
    presets,
    order,
    current: 'high',

    /** What was kept from the last visit: { quality, fps }. */
    saved: load(),
    save(patch) {
      Object.assign(quality.saved, patch);
      try { window.localStorage.setItem(KEY, JSON.stringify(quality.saved)); } catch (e) { /* private mode: not kept */ }
    },

    /** The values of max render: a clear day on which one sees to the edge of the map, people and props further out, further shadows. */
    max() {
      const lod = presets[quality.current].lod;
      return { pixels: 2, shadows: 4096, reach: 200, sight: 3000, clear: 0.4, lamps: 16, lod: { near: lod.near, mid: Math.max(lod.mid, presets.ultra.lod.mid) }, crowd: { pop: 1, reach: 1.6 } };
    },

    /** Applies preset `name` to the running game, and keeps it. */
    apply(game, name) {
      const p = presets[name];
      if (!p) return;
      if (game.maxRender) game.maxRender.set(false);
      quality.current = name;
      quality.use(game, p);
      quality.save({ quality: name });
    },

    /** Puts the values `p` in force. */
    use(game, p) {
      game.render.setPixelRatioCap(p.pixels);
      game.render.setSight(p.sight, p.clear);
      if (game.streaming) game.streaming.setReach(p.sight || game.options.viewDistance);
      game.render.setShadows(p.shadows, p.reach);
      if (!/[?&]nolod/.test(window.location.search)) Rome.lod.radius = { near: p.lod.near, mid: p.lod.mid };
      if (game.props) game.props.setQuality(p.crowd.reach);
      if (game.livedin) game.livedin.setQuality(p.crowd.reach);
      if (game.lamplight) game.lamplight.count = p.lamps;
      if (game.crowd) game.crowd.setQuality(p.crowd.pop, p.crowd.reach);
      if (game.vehicles) game.vehicles.setQuality(p.crowd.pop, p.crowd.reach);
      if (game.animals) game.animals.setQuality(p.crowd.pop, p.crowd.reach);
      if (game.boats) game.boats.setQuality(p.crowd.pop, p.crowd.reach);
    },
  };

  Rome.quality = quality;
})(window.Rome);
