/**
 * TravelSystem: takes the player to a place (plan/places.js) and sets them down there on foot, looking at it. The city is built
 * only round the camera, so the player is first held still at the place, behind a cover that the menu draws (ui/travel.js),
 * until the chunks there are built; then the spot is chosen (world/landing.js), as that needs the walls and floors, and the
 * cover goes when the view has settled. A marker of the person's own (ui/usermarks.js) brings its own view, in the air too. `busy` is true all the while.
 */
(function (Rome) {
  'use strict';

  const NEAR = 300; // m round the player that have to be built before they are set down
  const WIDE = 750; // m that are waited for as well, but no longer than PATIENCE
  const PATIENCE = 2.5; // s
  const BUDGET = 45; // ms a frame for building while the view is covered
  const SETTLE = 4; // frames at the spot before the cover goes: shadows, people and the sky's height map catch up

  class TravelSystem {
    constructor(streaming, landing, edits) {
      this.name = 'Travel';
      this.order = Rome.SystemOrder.Travel;
      this.streaming = streaming;
      this.landing = landing;
      this.edits = edits;
      this.trip = null;
      this.onArrive = null; // (place, spot): the player stands there and the cover can go
    }

    get busy() { return !!this.trip; }

    /** Sets out for `place`. */
    go(place) {
      if (this.trip) return;
      if (this.edits.active) this.edits.close();
      const p = place.view ? [place.view.x, place.view.z] : this.landing.guess(place);
      this.trip = { place, at: { x: p[0], y: this.landing.terrain.heightAt(p[0], p[1]) + 1, z: p[1], yaw: 0, pitch: 0 }, spot: null, frames: 0, waited: 0, budget: this.streaming.budgetMs };
      this.streaming.budgetMs = BUDGET;
    }

    /** Every chunk within `reach` metres is built as it should be. */
    built(reach) {
      const s = this.streaming;
      return !s._job && !s.queue.some((q) => q.d <= reach);
    }

    /** The view of a marker, for the feet of the player. Whoever stood is not put under ground that was raised since. */
    _asPlaced(view, body) {
      const y = view.y - (body.height - body.eyeDrop);
      return Object.assign({}, view, { y: view.flying ? y : Math.max(y, this.landing.terrain.heightAt(view.x, view.z)) });
    }

    update(dt, world) {
      const trip = this.trip;
      if (!trip) return;
      const found = world.first(['PlayerControlled', 'Transform', 'Velocity', 'Body']);
      if (!found) return;
      const [, player, t, v, body] = found;
      player.flying = true; // held in the air: nothing falls while the ground is not there yet
      v.x = v.y = v.z = 0;
      Object.assign(t, { x: trip.at.x, y: trip.at.y, z: trip.at.z, yaw: trip.at.yaw, pitch: trip.at.pitch });
      trip.frames++;
      trip.waited += dt;
      if (trip.frames < 3 || !this.built(NEAR)) return; // the streaming looks where the player is after this system has run
      if (!trip.spot) {
        const spot = (trip.spot = trip.place.view ? this._asPlaced(trip.place.view, body) : this.landing.find(trip.place));
        trip.at = spot;
        trip.frames = trip.waited = 0;
        return;
      }
      if (trip.frames < SETTLE || (!this.built(WIDE) && trip.waited < PATIENCE)) return;
      player.flying = !!trip.spot.flying;
      body.grounded = !player.flying;
      body.fastFall = false;
      body.wishX = body.wishZ = body.stepOffset = 0;
      this.streaming.budgetMs = trip.budget;
      this.trip = null;
      if (this.onArrive) this.onArrive(trip.place, trip.spot);
    }
  }

  Object.assign(Rome.systems, { TravelSystem });
})(window.Rome);
