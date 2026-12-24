/**
 * What stands on the city map: the landmarks and gates of the plan, and the doors that are places themselves, as places (plan/places.js, so that one can travel to them),
 * each with how much it counts when there is no room for all. Made from the records each time the map opens, so a landmark
 * that is added, moved or renamed is on it by itself. Pure data.
 */
(function (Rome) {
  'use strict';

  const atlas = (Rome.atlas = {});
  const SHOWN = new Set(['landmarks', 'gates', 'doors']);

  /** The half sides of the ground a landmark takes, in m: of its model, else of its pad or of the size it is planned with. */
  function halfOf(rec) {
    const box = rec.modelId && atlas.roofs.box(rec.modelId), pad = rec.pad;
    if (box) return [(box.x1 - box.x0) / 2, (box.z1 - box.z0) / 2];
    if (Array.isArray(rec.planned)) return [rec.planned[0] / 2, rec.planned[1] / 2];
    return pad ? [pad.a, pad.b || pad.a] : [4, 4];
  }

  /** Whether a landmark lies round an earlier one with the same middle: the paving and the masts of the Colosseum. */
  function rings(plan) {
    const first = new Map(), out = new Set();
    for (const r of plan.records('landmarks')) {
      if (!Rome.schema.isPoint(r.position)) continue;
      const key = r.position.map(Math.round).join();
      if (first.has(key)) out.add(r.id); else first.set(key, r.id);
    }
    return out;
  }

  /**
   * How much a landmark counts: its size, and how well it is known, for which the number of English names it goes by stands.
   * One with something to do there (`special` in its record) counts more, the small baths and taverns of no fame less.
   */
  function weightOf(p, half) {
    if (p.kind === 'gates') return 24;
    if (p.kind === 'doors') return 150; // it waits for some room, as it lies on its building
    const names = p.english ? p.english.split(',').length : 0;
    return Math.sqrt(half[0] * half[1] * 4) + names * 18 + (p.rec.special ? 130 : 0) - (p.rec.grade === 'D' ? 120 : 0);
  }

  const turnOf = (rec) => ((rec.headingDeg || 0) * Math.PI) / 180;

  /** What lies round a landmark, for the drawing only. */
  atlas.surrounds = function (plan) {
    const ring = rings(plan);
    return plan.records('landmarks').filter((r) => ring.has(r.id) && r.modelId).map((rec) => ({ kind: 'landmarks', rec, pos: rec.position, half: halfOf(rec), turn: turnOf(rec) }));
  };

  /** The landmarks and gates, those that count most first. A place has `half`, `turn` (radians) and `weight` besides. */
  atlas.sights = function (plan) {
    const ring = rings(plan);
    return Rome.places.list(plan).filter((p) => SHOWN.has(p.kind) && !ring.has(p.rec.id)).map((p) => {
      const half = p.kind === 'landmarks' ? halfOf(p.rec) : [6, 6];
      return Object.assign(p, { icon: p.rec.icon || p.icon, half, turn: turnOf(p.rec), weight: weightOf(p, half) });
    }).sort((a, b) => b.weight - a.weight);
  };

  /** The first English name of a place, or its own. */
  atlas.english = (p) => (p.english || '').split(',')[0].trim() || p.name;

  /** Whether (x, z) is on the ground a landmark takes. */
  atlas.covers = function (p, x, z) {
    const dx = x - p.pos[0], dz = z - p.pos[1], c = Math.cos(p.turn), s = Math.sin(p.turn);
    return Math.abs(dx * c + dz * s) < p.half[0] && Math.abs(dz * c - dx * s) < p.half[1];
  };
})(window.Rome);
