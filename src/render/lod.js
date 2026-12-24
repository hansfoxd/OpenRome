/**
 * Levels of detail. A chunk is built at one of three levels, chosen by how far its centre is from the camera,
 * and built again when the camera moves it into another (world.js ChunkStreamingSystem). Only one mesh per
 * chunk exists at a time, so the cost of the city is the cost of what is near plus a cheap shell beyond.
 *
 *   near  everything: fittings, yard props, rooms, full monuments and statues.   Up to `radius.near` m.
 *   mid   structure only: block roofs and walls without fittings, yard and street props left out, monuments at
 *         their L1, statues and trees as their cheap `far` templates.            Up to `radius.mid` m.
 *   far   the same with the block shells flattened (blocks.js `far`) and the sources in `skip.far` left out.
 *         Beyond, to the view distance.
 *
 * The level reaches the generators as `mb.detail` ('near', 'mid', 'far') and, for derived sources, as
 * `piece.detail`. A generator that has cheaper parts reads it and nothing else changes: a new derived source or
 * a new prop in `fills`/`yards`/`surrounds` plugs in like this:
 *
 *   - Small things (props, fittings, furniture): draw them only when `mb.detail === 'near'`, or mark the item
 *     `keep: true` if it must show from afar (a fountain with a plume, a monument). The generic yard, surround
 *     and fill drawers already skip every prop that does not set `keep` beyond near.
 *   - Things with a cheap twin (trees, statues, models with an L1): pick the twin when `Rome.lod.cheap(piece)`.
 *
 * `budget` is the triangle ceiling of one chunk at each level. `node tools/perf.js --budget` (run by
 * tools/check.js) fails a build that goes over, so new detail cannot quietly slow the zoomed-out view down.
 */
(function (Rome) {
  'use strict';

  const lod = {
    levels: ['near', 'mid', 'far'],
    /** Distance of a chunk's centre from the camera, in metres, up to which each level is used. */
    radius: { near: 280, mid: 750 },
    /** A chunk changes level only this much (m) past the edge, so walking along an edge does not rebuild it every step. */
    hysteresis: 60,
    /** Derived sources not drawn at all at a level: too small to see from there (statues, the tinted floors round buildings). */
    skip: { far: ['statues', 'surrounds', 'yards'] },
    /** Triangles of one chunk at each level (checked by tools/perf.js --budget). */
    budget: { near: 60000, mid: 20000, far: 12000 },

    /** The level for a chunk `d` metres away that is now drawn at `current` (or null if not drawn yet). */
    levelFor(d, current) {
      const r = lod.radius, h = current ? lod.hysteresis : 0;
      const at = lod.levels.indexOf(current);
      const nearEdge = r.near + (at === 0 ? h : at > 0 ? -h : 0);
      const midEdge = r.mid + (at === 1 ? h : at === 2 ? -h : 0);
      return d <= nearEdge ? 'near' : d <= midEdge ? 'mid' : 'far';
    },

    /** True for a piece of a derived source built at mid or far: use the cheap parts. */
    cheap(piece) {
      return !!piece && !!piece.detail && piece.detail !== 'near';
    },
  };

  // ?nolod draws every chunk at full detail, as the game did before the levels existed (for src/bench.js to compare against).
  if (/[?&]nolod/.test(window.location.search)) lod.radius = { near: 1e9, mid: 1e9 };

  Rome.lod = lod;
})(window.Rome);
