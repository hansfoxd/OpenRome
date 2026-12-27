/**
 * Fill lines: the edit mode of the `filllines` records, handled like roads
 * (ecs/systems/editsession.js has what all modes share). [ and ] switch paved and ground, - and = change the clearance.
 * A fill line has no paving of its own, so nothing is drawn again while a point is dragged: the fill beside it is worked
 * out when the button is released.
 */
(function (Rome) {
  'use strict';

  const SNAP = 6; // m from a line that still picks it

  class FillEditSystem extends Rome.systems.EditModeSystem {
    constructor(services) {
      super(services, { name: 'FillEdit', title: 'Fill lines', noun: 'a fill line', newNoun: 'fill line', kinds: ['filllines'], shown: true, patient: true });
    }

    straight() { return false; }

    pick(ray, g) {
      let best = null, bestD = SNAP;
      for (const rec of g ? this.plan.records('filllines') : []) {
        if (!Array.isArray(rec.points) || rec.points.length < 2) continue;
        const d = Rome.editPath.nearestOnPath(g, Rome.roadnet.curve(rec.points, 2)).d - (rec.width || 1) / 2;
        if (d < bestD) { bestD = d; best = rec; }
      }
      return best ? ['filllines', best] : null;
    }

    reindex(live) { return this.plan.reindexFill(live); }

    _width(v) {
      this.change((rec) => { rec.width = Math.max(0.5, Math.round(v * 2) / 2); });
    }

    keys(input) {
      if (!this.record) return;
      if (Rome.keys.pressed(input, 'edit.before') || Rome.keys.pressed(input, 'edit.after')) this.cycle('surface', ['paved', 'ground'], 1, 'paved');
      if (Rome.keys.pressed(input, 'edit.less')) this._width((this.record.width || 1) - 0.5);
      if (Rome.keys.pressed(input, 'edit.more')) this._width((this.record.width || 1) + 0.5);
    }

    controls() {
      const r = this.record;
      return r ? [
        { label: 'Surface', keys: '{edit.before} {edit.after}', options: [['paved', 'Paved'], ['ground', 'Ground']], picture: (v) => ({ surface: v === 'paved' ? 'basalt_wear' : 'ground' }), value: r.surface || 'paved', set: (v) => this.change((rec) => { rec.surface = v; }) },
        { label: 'Clearance', keys: '{edit.less} {edit.more}', step: 0.5, unit: ' m', value: r.width || 1, set: (v) => this._width(v) },
      ] : [];
    }
  }

  Rome.systems.FillEditSystem = FillEditSystem;
})(window.Rome);
