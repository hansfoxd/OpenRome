/**
 * LooseSystem: tidies the city while it is edited (`still` in editsession.js) and puts everything back for walking. What only
 * lies about in the streets (dirt, litter, muck carts: `MeshBuilder.loose` in world/massing.js) is at the end of each chunk's
 * mesh, which is simply drawn as far as that, so nothing is built again; the smoke goes too. The people, animals, carts, boats
 * and birds stop and are hidden by their own systems (crowd.js, boats.js, sky.js), which look at `still` themselves.
 */
(function (Rome) {
  'use strict';

  class LooseSystem {
    constructor(edits, factories, particles) {
      this.name = 'Loose';
      this.order = Rome.SystemOrder.Loose;
      this.edits = edits;
      this.factories = factories;
      this.particles = particles;
      this._still = false;
    }

    update() {
      const still = this.edits.still;
      if (still === this._still) return;
      this._still = still;
      this.factories.showLoose(!still);
      this.particles.showSmoke(!still);
    }
  }

  Rome.systems.LooseSystem = LooseSystem;
})(window.Rome);
