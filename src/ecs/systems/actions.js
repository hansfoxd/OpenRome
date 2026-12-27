/**
 * ActionSystem: the one thing that one can do here now. Whatever offers something at a place in the world has `actions()`, a list of
 * what is in reach in this frame: the ways in to the games (entrances.js), the paintings (paintings.js), the doors (doors.js), the cats (cats.js) and the icons over the monuments (markers.js). Of
 * all these one is chosen, and ui/actions.js shows its button, which E, Enter or a click works. An action is
 *
 *     { id, rank, verb, line, open,    // what the button says, large and small, and what it does; `open` may return a promise while it loads
 *       at: [x, y, z], tall,           // where the button hangs, and how many metres high the icon over it is, which can be clicked too
 *       aimed,                         // true while the middle of the view is on the thing itself: the crosshair gets its ring, as on the icon and the button
 *       small, idle,                   // a button of one line; a line that says why nothing can be done now
 *       calm, beside }                 // a quiet button with its key only; how many metres beside `at` it hangs, so that it does not cover a person
 *
 * The lowest `rank` comes first: 0 the icon one stands at, 1 a far one that is aimed at, 2 a door or a cat, and -1 what the cursor of a free mouse is on. Of several, the one looked at most
 * straight. Something new to do needs a system with `actions()` in the list of core/game.js, and no key of its own.
 */
(function (Rome) {
  'use strict';

  const HOLD = 0.12; // radians that another one has to be nearer the middle of the view before the button goes over to it

  class ActionSystem {
    constructor(render, game, sources) {
      this.name = 'Actions';
      this.order = Rome.SystemOrder.Actions;
      Object.assign(this, { render, game, sources });
      this.now = null; // the action of the button
      this._to = new THREE.Vector3();
      this._ahead = new THREE.Vector3();
    }

    /** How far from the middle of the view an action is, in radians. */
    _aside(a) {
      return this._to.fromArray(a.at).sub(this.render.camera.position).angleTo(this._ahead);
    }

    _choose() {
      let best = null, least = Infinity;
      this.render.camera.getWorldDirection(this._ahead);
      for (const source of this.sources) for (const a of source.actions()) {
        const off = a.rank * 10 + this._aside(a) - (this.now && this.now.id === a.id ? HOLD : 0);
        if (off < least) { least = off; best = a; }
      }
      return best;
    }

    update() {
      const r = this.render;
      if (!Rome.ui.gamesOpen(this.game)) this.now = null;
      else { r.camera.updateMatrixWorld(); this.now = this._choose(); }
      const a = this.now, at = a && r.toScreen(...a.at), px = at && (a.tall || a.beside) ? 1 / r.metresPerPixel(r.camera.position.distanceTo(this._to.fromArray(a.at))) : 0;
      Rome.ui.showAction(a, at, px * (a && a.tall || 0), px * (a && a.beside || 0));
    }
  }

  Object.assign(Rome.systems, { ActionSystem });
})(window.Rome);
