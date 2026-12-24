/**
 * Density regions: polygons of the plan that say how built-up and how busy a part of
 * the city is, so that other systems can ask "what is here?" instead of each keeping its own map. A region
 * carries a density level (high, medium, low), an open ambient `sound`, open visual `effects` (smoke, haze,
 * dust ...) and per-system `modifiers` that change how one system behaves inside it.
 *
 *     const region = Rome.regions.of(plan).at(x, z);   // always a region: unmapped ground is 'medium'
 *     region.density                                    // 'high' | 'medium' | 'low'
 *     region.mod('edgefill', 'clutter')                 // number: the record's modifier, else the density's, else 1
 *     region.sound, region.effects                      // as entered, for the systems that play them
 *
 * It is a derived source (plan/derived.js): no pieces, no ground cover, nothing drawn. It stands under nothing,
 * so it is not in world/occupancy.js. These are not the 14 Augustan regions (footprint `region`, component
 * `RegionMember`); those are administrative, these describe how the ground feels.
 *
 * Medium is the baseline (every modifier 1). Overlaps go to the higher `priority`, then to the smaller polygon.
 */
(function (Rome) {
  'use strict';

  const DEFAULT_DENSITY = 'medium';

  /**
   * What each density does to each system, by modifier key. A key a system does not read is ignored, and a
   * region record's own `modifiers` overrule these one key at a time. Keys of `edgefill`:
   *  clutter  spacing of props along a street: 2 puts twice as many;
   *  stalls   weight of stalls, carts, crates and amphora stacks among the props;
   *  awnings  chance of an awning over a shop front;
   *  counters chance of a counter in a shop front;
   *  shut     chance of a shop shuttered;
   *  shops    1 lets lean-to shops stand where a margin would, under taller walls and beside doors.
   *
   * Keys of `surrounds` (world/surrounds.js), the ground around a landmark:
   *  ring       width of the paved apron round the building (m);
   *  props      chance per 2 m of apron that a prop stands there;
   *  paths      how many entrances (each with a forecourt) the building is given, towards the nearest streets;
   *  forecourt  radius of the travertine forecourt where a path meets the building (m);
   *  open       how far from the apron small markets and benches are scattered over open ground (m; 0 none);
   *  clusters   how many of them, per 100 m of the building's edge.
   * Keys of `yards` (world/yards.js), the lots of carts, cargo, stalls, tents and sheds that
   * cover open ground round a building:
   *  fill       share of the lots that are packed (the rest hold only a few carts, beasts and heaps; the ground is
   *             covered either way; 0 leaves the ground natural);
   *  reach      how far from a building's edge the yards go (m; 0 none).
   * Keys of `blocks` (plan/blocks.js, world/blocks.js), the ordinary quarters
   * inside a neighbourhood record:
   *  cover      share of lots built (the rest are vacant: burnt, building site, garden plot, timber yard);
   *  storeys    multiplies the mean storey count (K09);
   *  shops      multiplies the share of street bays that are shops;
   *  lanes      multiplies TRIGGER, the distance from a street at which a lane is cut (below 1: more lanes);
   *  grain      multiplies lot frontage;
   *  life       laundry, planters, signs, roof huts, court props;
   *  quality    multiplies the mean state of repair when the record says `auto`.
   */
  const DENSITY = {
    high: { level: 2, edgefill: { clutter: 1.3, stalls: 1.6, awnings: 2, counters: 1.5, shut: 0.5, shops: 1 },
      surrounds: { ring: 6, props: 0.1, paths: 2, forecourt: 8, open: 30, clusters: 0.5 },
      yards: { fill: 0.75, reach: 80 },
      blocks: { cover: 0.97, storeys: 1.3, shops: 1.4, lanes: 0.85, grain: 0.85, life: 1.8, quality: 0.85 } },
    medium: { level: 1, edgefill: { clutter: 1, stalls: 1, awnings: 1, counters: 1, shut: 1, shops: 0 },
      surrounds: { ring: 4, props: 0.05, paths: 1, forecourt: 7, open: 20, clusters: 0.25 },
      yards: { fill: 0.5, reach: 50 },
      blocks: { cover: 0.88, storeys: 1, shops: 1, lanes: 1, grain: 1, life: 1, quality: 1 } },
    low: { level: 0, edgefill: { clutter: 0.4, stalls: 0.25, awnings: 0.3, counters: 0.5, shut: 1.5, shops: 0 },
      surrounds: { ring: 1.5, props: 0.02, paths: 1, forecourt: 4, open: 0, clusters: 0 },
      yards: { fill: 0, reach: 0 },
      blocks: { cover: 0.6, storeys: 0.65, shops: 0.5, lanes: 1.3, grain: 1.25, life: 0.5, quality: 1.1 } },
  };

  class Region {
    constructor(rec) {
      this.id = rec.id || null;
      this.title = rec.title || null;
      this.density = DENSITY[rec.density] ? rec.density : DEFAULT_DENSITY;
      this.level = DENSITY[this.density].level;
      this.priority = rec.priority || 0;
      this.sound = rec.sound || null;
      this.effects = Array.isArray(rec.effects) ? rec.effects : [];
      this.modifiers = rec.modifiers && typeof rec.modifiers === 'object' ? rec.modifiers : {};
      this.mapped = !!rec.id;
    }

    /** A system's modifier: the record's own, else the density's, else `fallback` (1). */
    mod(system, key, fallback) {
      const own = this.modifiers[system];
      if (own && Number.isFinite(own[key])) return own[key];
      const base = DENSITY[this.density][system];
      if (base && Number.isFinite(base[key])) return base[key];
      return fallback === undefined ? 1 : fallback;
    }
  }

  /** The ground that no region covers. */
  const UNMAPPED = new Region({ density: DEFAULT_DENSITY, title: 'Unmapped ground' });

  function area(ring) {
    return Math.abs(Rome.geom.signedArea(ring));
  }

  function index(plan) {
    const isPoint = Rome.schema.isPoint;
    const list = [];
    for (const rec of plan.records('regions')) {
      if (!Array.isArray(rec.polygon) || rec.polygon.length < 3 || !rec.polygon.every(isPoint)) continue;
      const xs = rec.polygon.map((p) => p[0]), zs = rec.polygon.map((p) => p[1]);
      list.push({
        region: new Region(rec), ring: rec.polygon, area: area(rec.polygon),
        box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)],
      });
    }
    // Most specific last, so the first hit in `order` is the winner.
    list.sort((a, b) => b.region.priority - a.region.priority || a.area - b.area);

    return {
      pieces: [], cover: [], standins: new Map(),
      regions: list.map((e) => e.region),
      /** The region at world position (x, z); `UNMAPPED` (medium) where none covers it. */
      at(x, z) {
        for (const e of list) {
          const b = e.box;
          if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && Rome.geom.pointInRing(x, z, e.ring)) return e.region;
        }
        return UNMAPPED;
      },
    };
  }

  Rome.regions = {
    DENSITY, DEFAULT_DENSITY, UNMAPPED, Region, index,
    /** The region lookup of a plan whose ground is set (`plan.useGround`). */
    of(plan) {
      return (plan.derivedSources && plan.derivedSources.regions) || NONE;
    },
  };
  const NONE = { pieces: [], cover: [], standins: new Map(), regions: [], at: () => UNMAPPED };
  if (Rome.derived) Rome.derived.register('regions', Rome.regions);
})(window.Rome);
