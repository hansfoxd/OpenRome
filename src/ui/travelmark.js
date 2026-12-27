/**
 * TravelMark: the travel marker, the one place the person has set out for. It is set on the city map (src/map/), shown on the
 * compass (ui/explore.js) and stands in the world until it is reached (ecs/systems/travelmark.js). It is not one of the
 * person's own markers (ui/usermarks.js), which stay. Like them it is kept in this browser and is never city data.
 *
 * `place` is null or { name, key, at: [x, z], box }: `key` is that of the landmark or area it was set for (plan/places.js),
 * else ''; `box` { pos, half, turn } is the ground of the landmark, in which one is there too, else null.
 */
(function (Rome) {
  'use strict';

  const KEY = 'rome.travelmark';
  const isPoint = (p) => Rome.schema.isPoint(p);

  /** A place as it is kept, from what storage holds, or null if it is none. */
  function clean(p) {
    if (!p || typeof p !== 'object' || !isPoint(p.at) || !p.name) return null;
    const b = p.box, whole = b && isPoint(b.pos) && isPoint(b.half) && Number.isFinite(b.turn);
    return { name: String(p.name), key: String(p.key || ''), at: [p.at[0], p.at[1]], box: whole ? { pos: b.pos.slice(0, 2), half: b.half.slice(0, 2), turn: b.turn } : null };
  }

  class TravelMark {
    /** `landing` (world/landing.js) says where the way in to a place is. */
    constructor(plan, landing) {
      this.plan = plan;
      this.landing = landing;
      this.place = null;
      this.onReach = null; // (place): the person is there; the marker is gone already
      this.place = this._kept();
    }

    /** The one that the browser keeps, if it is in the part of the city that is loaded, else null. */
    _kept() {
      let was = null;
      try { was = clean(JSON.parse(window.localStorage.getItem(KEY))); } catch (e) { /* nothing kept, or the browser refuses */ }
      return was && this.open(was.at) ? was : null;
    }

    /** Whether (x, z) is in the part of the city that is loaded. */
    open(at) { return this.plan.walkable(at[0], at[1]); }

    /** Sets it for a place of the map or the travel menu: before its door if it is a landmark. */
    set(p) {
      const landmark = p.kind === 'landmarks' && p.half;
      this._put({ name: p.name, key: p.key, at: this.landing.guess(p), box: landmark ? { pos: p.pos, half: p.half, turn: p.turn } : null });
    }

    /** Sets it on a point of the ground, named after what lies there. */
    setAt(x, z) {
      if (this.open([x, z])) this._put({ name: Rome.whereabouts.at(this.plan, x, z).name, key: '', at: [x, z], box: null });
    }

    /** Moves it to where one can stand, once that is known (ecs/systems/travelmark.js). */
    move(x, z) {
      if (this.place && this.place.led) this.place = Object.assign({}, this.place, { at: [x, z] });
      else if (this.place) this._put(Object.assign({}, this.place, { at: [x, z] }));
    }

    clear() { this._put(null); }

    /**
     * Sets it for a mode that shows the way, at a point [x, z], or gives it back with null. Such a marker is not kept and does not go when it
     * is reached (`led`); the person's own waits in the browser meanwhile.
     */
    lead(name, at) {
      if (at) { this.place = Object.assign(clean({ name, key: 'led', at }), { led: true }); return; }
      if (!this.place || !this.place.led) return;
      this.place = this._kept();
    }

    reach() {
      const p = this.place;
      this.clear();
      if (p && this.onReach) this.onReach(p);
    }

    /** Whether it was set for this place. */
    isFor(p) { return !!this.place && !!p && this.place.key === p.key; }

    _put(p) {
      this.place = p && clean(p);
      try {
        if (this.place) window.localStorage.setItem(KEY, JSON.stringify(this.place)); else window.localStorage.removeItem(KEY);
      } catch (e) { /* not kept */ }
    }
  }

  Rome.TravelMark = TravelMark;
})(window.Rome);
