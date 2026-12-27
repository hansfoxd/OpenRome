/**
 * Graphics quality presets. One choice drives everything that trades looks for frame rate:
 *   pixels  the most device pixels per CSS pixel (render/context.js setPixelRatioCap)
 *   shadows the sun's shadow map in texels, 0 for none (setShadows)
 *   lod     metres up to which a chunk is built near and mid (render/lod.js radius)
 *   lamps   how many lamps near the camera give real light at a time (render/lamplight.js), 16 at most
 *   aloft   metres up to which the city is built when seen from high up (ecs/systems/sight.js); what lies beyond is only coloured on the ground
 *   crowd   the share of the people that may exist and the factor on how far they are drawn (render/crowd.js setQuality)
 * `max` is not one of them: the switch for screenshots (ecs/systems/maxrender.js) puts it in force on top of the preset, and
 * its `reach` is how far the sun's sharp shadows go, `sight` how far one sees and `clear` how thick the air is against the weather's own.
 * It is never kept.
 *   effects the costly effects of the picture, each of which can also be switched by itself (`EFFECTS`, the settings; those marked `always` are on in every preset, as they cost next to nothing)
 * `High` is how the game looked before the presets existed. The choice is kept in localStorage.
 */
(function (Rome) {
  'use strict';

  const presets = {
    low:    { title: 'Low',    pixels: 1,   shadows: 0,    lamps: 6, lod: { near: 140, mid: 420 }, aloft: 1400,   crowd: { pop: 0.25, reach: 0.7 }, effects: false },
    medium: { title: 'Medium', pixels: 1,   shadows: 2048, lamps: 10, lod: { near: 210, mid: 580 }, aloft: 2200,   crowd: { pop: 0.55, reach: 0.85 }, effects: false },
    high:   { title: 'High',   pixels: 2,   shadows: 4096, lamps: 16, lod: { near: 280, mid: 750 }, aloft: 6000,   crowd: { pop: 1,    reach: 1 }, effects: true },
    ultra:  { title: 'Ultra',  pixels: 2,   shadows: 4096, lamps: 16, lod: { near: 380, mid: 1000 }, aloft: 6000, crowd: { pop: 1,    reach: 1.25 }, effects: true },
  };
  const order = ['low', 'medium', 'high', 'ultra'];
  const KEY = 'rome.settings';
  /** The effects a person can switch by themselves; without a choice of theirs the preset says (`effects`). */
  const EFFECTS = {
    leaves: { title: 'Leaves on trees', note: 'near trees have real leaves, and dappled shade' },
    mirrors: { title: 'Reflections', note: 'the city mirrored in the river, basins and wet paving' },
    shading: { title: 'Soft shading', note: 'shade where things meet, and light thrown back by walls' },
    beams: { title: 'Sunbeams', note: 'light and shade in the dust and smoke of the air' },
    skins: { title: 'Painted people', note: 'folds, hair and faces on everybody, in place of plain colours', always: true },
  };
  const asked = new URLSearchParams(window.location.search).get('effects'); // ?effects=leaves,beams: only these, for this visit (?effects= for none)

  function load() {
    try { return JSON.parse(window.localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }

  const quality = {
    presets,
    order,
    current: 'high',
    EFFECTS,

    /** What was kept from the last visit: { quality, showFps }. */
    saved: load(),
    save(patch) {
      Object.assign(quality.saved, patch);
      try { window.localStorage.setItem(KEY, JSON.stringify(quality.saved)); } catch (e) { /* private mode: not kept */ }
    },

    /** Whether effect `name` is on. */
    effect(name) {
      if (asked !== null) return asked.split(',').includes(name);
      const own = quality.saved.effects && quality.saved.effects[name];
      return own === undefined ? presets[quality.current].effects || !!quality.EFFECTS[name].always : own;
    },

    /** Switches effect `name` by the person's wish, whatever the preset, and keeps that. */
    setEffect(game, name, on) {
      quality.save({ effects: Object.assign({}, quality.saved.effects, { [name]: on }) });
      quality.useEffects(game);
    },

    /** Puts the effects in force. */
    useEffects(game) {
      const L = Rome.leaves, leaves = quality.effect('leaves');
      if (game.render.post) for (const name of ['mirrors', 'shading', 'beams']) game.render.post.effects[name] = quality.effect(name);
      if (Rome.skins) Rome.skins.set(quality.effect('skins'));
      if (!L || L.on === leaves) return;
      L.on = leaves;
      const s = game.streaming; // the chunks near by are drawn again, with their crowns or without
      if (s) s.refresh(Array.from(s.levels.keys()).filter((key) => s.levels.get(key) === 'near'));
    },

    /** The values of max render: a clear day on which one sees to the edge of the map, people and props further out, further shadows. */
    max() {
      const lod = presets[quality.current].lod;
      return { pixels: 2, shadows: 4096, reach: 200, sight: 3000, aloft: 6000, clear: 0.4, lamps: 16, lod: { near: lod.near, mid: Math.max(lod.mid, presets.ultra.lod.mid) }, crowd: { pop: 1, reach: 1.6 } };
    },

    /** Applies preset `name` to the running game, and keeps it. */
    apply(game, name) {
      const p = presets[name];
      if (!p) return;
      if (game.maxRender) game.maxRender.set(false);
      quality.current = name;
      quality.use(game, p);
      quality.useEffects(game);
      quality.save({ quality: name });
    },

    /** Puts the values `p` in force. */
    use(game, p) {
      game.render.setPixelRatioCap(p.pixels);
      game.render.setSight(p.sight, p.clear);
      if (game.sight) game.sight.setReach(p.sight || game.options.viewDistance, p.aloft);
      game.render.setShadows(p.shadows, p.reach);
      if (!/[?&]nolod/.test(window.location.search)) Rome.lod.radius = { near: p.lod.near, mid: p.lod.mid };
      if (game.props) game.props.setQuality(p.crowd.reach);
      if (game.fences) game.fences.setQuality(p.crowd.reach);
      if (game.livedin) game.livedin.setQuality(p.crowd.reach);
      if (game.lamplight) game.lamplight.count = p.lamps;
      if (game.crowd) game.crowd.setQuality(p.crowd.pop, p.crowd.reach);
      if (game.vehicles) game.vehicles.setQuality(p.crowd.pop, p.crowd.reach);
      if (game.animals) game.animals.setQuality(p.crowd.pop, p.crowd.reach);
      if (game.boats) game.boats.setQuality(p.crowd.pop, p.crowd.reach);
    },
  };

  if (presets[quality.saved.quality]) quality.current = quality.saved.quality;
  Rome.quality = quality;
})(window.Rome);
