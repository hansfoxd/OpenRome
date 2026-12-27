/**
 * Whereabouts: what the place at a point is called, for the name of the area on the screen (ui/explore.js). Pure data; nothing is
 * kept, so an area that is renamed or redrawn has its new name at once.
 *
 *     Rome.whereabouts.at(plan, x, z)   // { name, about }, never null
 *
 * The smallest square or large building that one stands in comes first, then the river, the neighbourhood, a garden or other open
 * ground. The strips between them go by the nearest of these; only out in the country is it the nearest hill or valley. A record is called what its field `place` says, else by its own name: many areas have a
 * working title that says where they lie, which is too long for the screen. `about` is a few words under it, or ''.
 */
(function (Rome) {
  'use strict';

  const LARGE = 900; // m2 of ground: a smaller building is a thing in its area, not a place of its own
  const BRIDGE = 200; // m2, the same for bridges
  const REACH = 400; // m from the middle of a building that its walls can be
  const BESIDE = 60; // m: how far from its edge a square or a neighbourhood still gives its name to ground that is in none
  const NEAR = 700; // m from the middle of a hill or valley

  const nameOf = (r) => r.place || r.name || r.title;
  const english = (r) => { const e = (r.english || '').split(',')[0].trim(); return e && e !== nameOf(r) ? e : ''; };

  function within(ring, x, z) {
    return Array.isArray(ring) && ring.length > 2 && Rome.geom.pointInRing(x, z, ring);
  }

  /** The ground a landmark's model takes, in m2, when (x, z) is on it, else 0. */
  function under(rec, x, z) {
    if (!Rome.schema.isPoint(rec.position)) return 0;
    const dx = x - rec.position[0], dz = z - rec.position[1];
    const b = Math.hypot(dx, dz) < REACH && Rome.modelBox(rec.modelId);
    if (!b) return 0;
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), px = dx * c + dz * s, pz = dz * c - dx * s; // in the model's frame
    return px > b.x0 && px < b.x1 && pz > b.z0 && pz < b.z1 ? (b.x1 - b.x0) * (b.z1 - b.z0) : 0;
  }

  /** Whether a landmark lies round another with the same middle: the paving and the boundary stones of the Colosseum. */
  function isRing(plan, rec) {
    const p = rec.position, first = plan.records('landmarks').find((r) => Rome.schema.isPoint(r.position) && Math.hypot(r.position[0] - p[0], r.position[1] - p[1]) < 1);
    return first !== rec;
  }

  /** How far (x, z) is from the edge of a ring, in m. */
  function toEdge(ring, x, z) {
    let d = Infinity;
    if (Array.isArray(ring) && ring.length > 2) for (let i = 0; i < ring.length; i++) d = Math.min(d, Rome.geom.distToSegment(x, z, ring[i], ring[(i + 1) % ring.length]).d);
    return d;
  }

  const ofArea = (r) => ({ name: nameOf(r), about: Rome.quarters.of(r).title });
  const ofGround = (r) => ({ name: nameOf(r), about: english(r) });

  /** The square, open ground or neighbourhood that (x, z) lies beside, or null. */
  function beside(plan, x, z) {
    let best = null, least = BESIDE;
    for (const [kind, say] of [['footprints', ofGround], ['neighbourhoods', ofArea]]) {
      for (const r of plan.records(kind)) {
        if (!nameOf(r) || (kind === 'footprints' && r.type !== 'plaza' && r.type !== 'open')) continue;
        const d = toEdge(r.polygon, x, z);
        if (d < least) { least = d; best = say(r); }
      }
    }
    return best;
  }

  function at(plan, x, z) {
    let best = null, least = Infinity;
    for (const r of plan.records('footprints')) {
      if (r.type !== 'plaza' || !nameOf(r) || !within(r.polygon, x, z)) continue;
      const size = Math.abs(Rome.geom.signedArea(r.polygon));
      if (size < least) { least = size; best = r; }
    }
    for (const r of plan.records('landmarks')) {
      const size = under(r, x, z);
      if (size > (r.use === 'infrastructure' ? BRIDGE : LARGE) && size < least && !isRing(plan, r)) { least = size; best = r; }
    }
    if (!best) best = plan.records('waters').find((r) => r.name && (r.state || 'open') === 'open' && within(r.polygon, x, z));
    if (best) return { name: nameOf(best), about: english(best) || english(plan.records('waters').find((r) => r.name === best.name && r.english) || {}) }; // one reach of a river has the English name of all
    const area = Rome.quarters.recordAt(plan, x, z);
    if (area && nameOf(area)) return ofArea(area);
    best = plan.records('footprints').find((r) => r.type === 'open' && nameOf(r) && within(r.polygon, x, z));
    if (best) return ofGround(best);
    const by = beside(plan, x, z);
    if (by) return by;
    least = NEAR;
    for (const r of plan.records('landforms')) {
      if (r.type === 'spring' || !Rome.schema.isPoint(r.position)) continue;
      const d = Math.hypot(r.position[0] - x, r.position[1] - z);
      if (d < least) { least = d; best = r; }
    }
    if (best && (best.type === 'hill' || best.type === 'spur') && english(best)) return { name: english(best), about: best.name }; // as the areas on the hills are called
    if (best) return ofGround(best);
    return { name: 'Outskirts of Rome', about: '' };
  }

  Rome.whereabouts = { at };
})(window.Rome);
