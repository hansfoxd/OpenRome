/**
 * Fills: the edit mode of the `fills` records, points that
 * overrule the street-edge fill of the strip or junction pocket nearest them, within 10 m (ecs/systems/editsession.js has
 * what all modes share). [ and ] change the kit, ; and ' the furniture. The paving of the streets themselves is
 * changed with the roads.
 */
(function (Rome) {
  'use strict';

  const REACH = 10; // m: the record's own reach (world/edgefill.js), and how near a click must be to pick it
  const title = (v) => v.charAt(0).toUpperCase() + v.slice(1);

  /** What the choices look like (render/previews.js): a part of the kit they are built from. */
  const PICTURES = {
    margin: { surface: 'travertine_paving' }, tabernae: { model: 'K09_insula', part: 'shop_arch_0300' }, portico: { model: 'K21_portico', part: 'span_0400' },
    square: { model: 'K22_pocket_square', part: 'base' }, wall: { model: 'K24_retaining', part: 'substruction_bay_0400' },
    lacus: { model: 'K13_lacus', part: 'lacus' }, shrine: { model: 'K23_compitum', part: 'aedicula' }, bench: { model: 'K19_street_clutter', part: 'bench_0200' }, tree: { model: 'V01_vegetation', part: 'plane_a' },
  };

  class FillOverrideEditSystem extends Rome.systems.EditModeSystem {
    constructor(services) {
      super(services, { name: 'FillOverrideEdit', title: 'Fills', noun: 'near a fill marker', newNoun: 'fill marker', kinds: ['fills'], shown: true });
    }

    pick(ray, g) {
      let best = null, bestD = REACH;
      for (const rec of g ? this.plan.records('fills') : []) {
        if (!Rome.schema.isPoint(rec.position)) continue;
        const d = Math.hypot(rec.position[0] - g[0], rec.position[1] - g[1]);
        if (d < bestD) { bestD = d; best = rec; }
      }
      return best ? ['fills', best] : null;
    }

    make(kind, points) {
      return Object.assign(super.make(kind, points), { kit: 'auto', furniture: 'auto', grade: 'D' });
    }

    reindex(live) { return this.plan.reindexFill(live); }

    keys(input) {
      if (!this.record) return;
      const { FILL_KITS, FILL_FURNITURE } = Rome.schema;
      if (Rome.keys.pressed(input, 'edit.before')) this.cycle('kit', FILL_KITS, -1, 'auto');
      if (Rome.keys.pressed(input, 'edit.after')) this.cycle('kit', FILL_KITS, 1, 'auto');
      if (Rome.keys.pressed(input, 'edit.group-')) this.cycle('furniture', FILL_FURNITURE, -1, 'auto');
      if (Rome.keys.pressed(input, 'edit.group+')) this.cycle('furniture', FILL_FURNITURE, 1, 'auto');
    }

    controls() {
      const r = this.record;
      if (!r) return [];
      const choice = (label, keys, key, options) => ({ label, keys, options: options.map((v) => [v, title(v)]), picture: (v) => PICTURES[v] || null, value: r[key] || 'auto', set: (v) => this.change((rec) => { rec[key] = v; }) });
      return [choice('What fills the strip', '{edit.before} {edit.after}', 'kit', Rome.schema.FILL_KITS), choice('Furniture', '{edit.group-} {edit.group+}', 'furniture', Rome.schema.FILL_FURNITURE)];
    }
  }

  Rome.systems.FillOverrideEditSystem = FillOverrideEditSystem;
})(window.Rome);
