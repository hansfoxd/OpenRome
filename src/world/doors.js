/**
 * Doors: the doors and gates that shut a building one can walk into, and that the player
 * opens with V. A door is not part of its building's mesh: it is a pair of leaves (or one) that swings, drawn by
 * render/doors.js, moved and made solid by ecs/systems/doors.js. This file says where the doors are:
 *
 *   of a landmark   `MODELS`, by model id, in the model's own frame (x east, y north, z up), so they move with the building.
 *   of the houses   what world/blocks.js hands on for a near chunk (`mb.door`, in `mesh.userData.doors`), kept in `store`.
 *
 * Both come out as the same plain object, in the world:
 *   { id, kind, rec (what the crosshair names), of, one, noun, x, y, z (middle of the opening on its floor, in the plane the
 *     leaves shut in), ax, az (along the opening), ox, oz (out of the building), w, h, style, leaves (1 or 2), day, arch }
 * `day`: it stands open from settings.opens to settings.shuts; any other door is shut until somebody opens it.
 *
 * Many models were built with their leaves folded back beside the opening. Those of a door in the table are taken out of
 * the decoded model (`strip`, called by world/models.js), since the moving ones take their place.
 */
(function (Rome) {
  'use strict';

  const settings = { opens: 6, shuts: 18.5 };

  // ------------------------------------------------------------------ the table
  /** A door that is only an opening in the model: (x, y) the middle of it in the plane it shuts in, z its floor, `w` by `h`. */
  const gap = (x, y, z, w, h, style, how) => Object.assign({ x, y, z, w, h, style, out: [0, 1] }, how);
  const SILL = 0.06; // m outside the end of the folded leaves, which is the inner face of the wall: under the lintel
  /** A room's door (models/lm_cella.py): the model has its leaves folded back inside the wall, `len` long from `y` on both sides, `free` between them. */
  const room = (x, y, z0, z1, free, len, style, how) => Object.assign(gap(x, y + len / 2 + SILL, z0 - 0.08, free - 0.04, z1 - z0 + 0.13, style, how), { fold: [x, y, z0, z1, free, len] });
  /** The same where the leaves were folded inside the opening itself (models/lm_ways.py, round temples): it is wider than what they left free. */
  const way = (x, y, z0, z1, free, len, style, how) => Object.assign(gap(x, y + len / 2 + SILL, z0 - 0.05, free + 0.28, z1 - z0 + 0.11, style, how), { fold: [x, y, z0, z1, free, len] });
  const both = (list, make) => list.map(make);
  const BACK = [0, -1], WEST = [-1, 0], EAST = [1, 0];
  const GILT = 'gilt', BRONZE = 'bronze', TIMBER = 'timber', GRILLE = 'grille', GARDEN = 'garden';
  const gate = { noun: 'gate' }, day = { noun: 'gate', day: true };

  // Left open: gates that a road of the plan runs through (the camps, the precinct of Hadrian's tomb, the Lamian Gardens). Not here: the buildings of the
  // Forum Romanum, which stay as they are.
  const MODELS = {
    // temples
    'lm-0014_templum_iovis_optimi_maximi': both([-13.6, 0, 13.6], (x) => room(x, 3.92, 4.58, 13.95, 4.04, 2.04, GILT)),
    'lm-0017_templum_apollinis_palatini': [room(10, -2.02, 4.78, 12.65, 3.64, 1.84, GILT)],
    'lm-0018_templum_magnae_matris': [room(0, 1.91, 4.28, 9.75, 2.84, 1.44, GILT)],
    'lm-0023_forum_augusti': [room(0, -30.48, 3.58, 12.45, 4.04, 2.04, GILT, { of: 'the Temple of Mars Ultor' })],
    'lm-0024_forum_iulii': [room(0, -35.58, 3.48, 9.85, 2.44, 1.24, GILT, { of: 'the Temple of Venus Genetrix' })],
    'lm-0026_templum_divi_claudii': [room(0, -28.23, 3.68, 12.55, 3.84, 1.94, BRONZE)],
    'lm-0032_theatrum_pompei': [room(0, -63.11, 32.51, 38.88, 2.44, 1.24, GILT, { of: 'the Temple of Venus Victrix' })],
    'lm-0037_aedes_herculis_victoris_et_portuni': [
      room(-5, -12.78, 2.48, 6.35, 2.04, 1.04, BRONZE, { of: 'the Temple of Portunus' }),
      way(4, 17.53, 1.68, 5.75, 1.72, 1.04, BRONZE, { of: 'the Temple of Hercules Victor' }),
    ],
    'lm-0063_aedes_iovis_statoris': [room(0, 2.67, 3.28, 7.75, 2.24, 1.14, BRONZE)],
    'lm-0072_hadrianeum': [room(0, -17.02, 4.48, 11.35, 3.24, 1.64, GILT)],
    'lm-0076_area_sacra_argentina': [
      room(-42, -9.08, 2.68, 6.27, 1.98, 1.0, BRONZE, { of: 'the temple' }),
      way(-17, -4.46, 2.48, 6.35, 1.72, 1.04, BRONZE, { of: 'the round temple' }),
      room(9, -11, 3.08, 6.98, 2.2, 1.11, BRONZE, { of: 'the temple' }),
      room(42, -14.58, 3.68, 8.2, 3.04, 1.54, BRONZE, { of: 'the temple' }),
    ],
    'lm-0078_porticus_octaviae': both([12.82, -23.18], (y) => room(0, y, 3.08, 8.45, 2.44, 1.24, GILT, { of: 'the temple' })),
    'lm-0087_templum_minervae': [room(0, 0.91, 4.08, 10.45, 3.04, 1.54, GILT)],
    'lm-0088_aedes_iunonis_monetae': [room(0, 0.02, 3.58, 9.95, 3.04, 1.54, GILT)],
    'lm-0091_templa_forum_holitorium': [
      room(-20.6, 8.09, 2.88, 7.35, 2.04, 1.04, GILT, { of: 'the temple' }),
      room(0, 7.76, 3.08, 8.35, 2.44, 1.24, GILT, { of: 'the temple' }),
      room(19.5, 9.89, 2.48, 5.95, 1.64, 0.84, GILT, { of: 'the temple' }),
    ],
    'lm-0094_templum_apollinis_sosiani': [room(0, 7.2, 4.08, 12.45, 3.64, 1.84, GILT)],
    'lm-0095_templum_divi_augusti': [room(0, 7.84, 3.68, 11.55, 3.64, 1.84, GILT)],
    'lm-0097_templum_divi_traiani': [room(0, 7.07, 4.28, 15.15, 5.04, 2.54, GILT)],
    'lm-0098_aedes_cereris': both([-6.93, 0, 6.93], (x) => room(x, -0.82, 3.28, 9.15, 2.44, 1.24, GILT)),
    'lm-0100_aedes_veiovis': [room(0, 0.15, 2.08, 5.35, 1.84, 0.94, GILT)],
    'lm-0101_aedes_iovis_tonantis': [room(0, 1.42, 2.68, 7.95, 2.44, 1.24, GILT)],
    'lm-0102_aedes_fidei': [room(0, -0.09, 2.48, 6.15, 1.64, 0.84, GILT)],
    'lm-0104_aedes_penatium': [room(0, -0.46, 2.08, 5.75, 1.64, 0.84, GILT)],
    'lm-0111_aedes_herculis_pompeiani': [room(0, 1.81, 2.68, 6.95, 2.24, 1.13, GILT)],
    'lm-0112_aedes_opis': [room(0, -0.26, 2.28, 5.95, 1.64, 0.84, GILT)],
    'lm-0118_templum_bellonae': [room(0, 2.62, 2.88, 7.75, 2.24, 1.14, GILT)],
    'M13b_temple_of_venus_and_roma': [gap(0, 29.4, 3.6, 6, 12, GILT), gap(0, -29.4, 3.6, 6, 12, GILT, { out: BACK })],
    'lm-0027_pantheon': [gap(0, 29.5, 0.12, 5.8, 6.48, BRONZE, { arch: true, day: true, of: 'the Pantheon' })],

    // the schools, barracks and stores round the Colosseum
    'lm-0040_ludus_magnus': [
      way(0, 40.77, 0.1, 3.24, 3.52, 1.95, TIMBER, gate), way(-30, 40.77, 0.1, 3.24, 0.92, 1.95, TIMBER, { leaves: 1 }),
      Object.assign(gap(-49.58 - 2.35 / 2 + 0.04, -30, 0.05, 4.8, 3.25, TIMBER, { out: WEST, noun: 'gate' }), { fold: [-49.58, -30, 0.1, 3.24, 4.52, 2.35] }),
    ],
    'lm-0041_ludus_matutinus': [way(0, 29.18, 0.1, 3.24, 2.52, 1.95, TIMBER, gate)],
    'lm-0042_summum_choragium': [way(0, 14.13, 0.1, 3.24, 2.12, 1.25, TIMBER, gate)],
    'lm-0043_castra_misenatium': [way(0, 26.57, 0.1, 3.24, 2.72, 1.55, TIMBER, gate)],
    'lm-0047_ludus_dacicus': [way(0, 25.52, 0.1, 3.24, 2.52, 1.95, TIMBER, gate)],
    'lm-0048_ludus_gallicus': [way(0, 23.02, 0.1, 3.24, 2.52, 1.95, TIMBER, gate)],
    'lm-0049_armamentarium': [way(0, 13.13, 0.1, 3.24, 2.12, 1.25, TIMBER, gate)],

    // the emperor's houses and the gardens
    'lm-0015_domus_augustana_et_flavia': [
      gap(-57.75, 49.7, 0, 5.2, 9, GILT, { of: 'the audience hall' }), gap(-68.15, 49.7, 0, 2.4, 5, BRONZE, { of: 'the audience hall' }), gap(-47.35, 49.7, 0, 2.4, 5, BRONZE, { of: 'the audience hall' }),
      gap(-85.75, 49.7, 0, 3.2, 5.6, BRONZE, { of: 'the basilica of the palace' }), gap(-29, 49.7, 0, 3.2, 5.4, BRONZE, { of: 'the palace shrine' }),
      gap(15, 52.5, 0, 4.2, 6, BRONZE, { of: 'the private wing of the palace' }),
    ],
    'lm-0016_stadium_palatinum': [gap(79.3, 0, 0, 6.4, 4.3, GRILLE, { out: EAST, noun: 'gate' })],
    'lm-0059_horti_sallustiani': [
      gap(0, 13.4, 0.1, 5, 3.4, BRONZE, { arch: true, of: 'the garden palace' }), gap(0, -13.4, 0.1, 4.2, 3.4, BRONZE, { arch: true, out: BACK, of: 'the garden palace' }),
      ...both([-18.3, 18.3], (x) => gap(x, 13.5, 0.1, 3, 3.4, TIMBER, { arch: true, of: 'the garden palace' })),
    ],
    'lm-0060_horti_maecenatis': [gap(-28, 13.5, 0.1, 3.4, 3.6, BRONZE, { arch: true, of: 'the Auditorium of Maecenas' })],
    'lm-0062_horti_luculliani': [gap(46, 7.5, 0.1, 3.4, 3.4, TIMBER, { arch: true, of: 'the garden baths' })],

    // libraries, a tomb, storehouses, a house
    'lm-0022_forum_traiani': both([1, -1].flatMap((s) => [-74.05, -79.05, -84.05].map((y) => [s, y])), ([s, y]) => gap(s * 13.4, y, 0.04, 4, 5.46, BRONZE, { out: [-s, 0], arch: true, day: true, of: 'Trajan’s library' })),
    'lm-0025_templum_pacis': both([-48.75, 48.75], (x) => gap(x, -34.1, 0.35, 4, 8.05, BRONZE, { of: 'the end room of the Temple of Peace' })),
    'lm-0028_mausoleum_hadriani': [gap(0, 43.6, 0.06, 5.4, 6.2, BRONZE, { arch: true, of: 'the Mausoleum of Hadrian' })],
    'lm-0086_horrea_piperataria': [gap(0, 31, 0.02, 4, 4.03, TIMBER, day)],
    'lm-0106_horrea_agrippiana': [gap(0, 12.6, 0.12, 4, 3.75, TIMBER, day)],
    'K45_house_gathering': [Object.assign(gap(-3.7, -0.2, 0.2, 1.2, 2.35, TIMBER, { leaves: 1 }), { boxes: [[-4.5, -4.4, -1.62, -0.46, 0.2, 2.52]] })],
  };

  /** What the prompt calls the house of a landmark without `of`: its first English name. */
  function called(rec) {
    const n = String(rec.english || rec.name || '').split(',')[0].trim();
    return /^\S+['’]s /.test(n) || !rec.english ? n : 'the ' + n;
  }

  /** The doors of landmark `rec`, in the world; none if its model is not in the table. */
  function ofLandmark(rec, terrain) {
    const list = MODELS[rec.modelId];
    if (!list) return [];
    const place = Rome.interiors.frame(rec, terrain.heightAt(rec.position[0], rec.position[1]));
    return list.map((d, i) => {
      const [x, y, z] = place(d.x, d.y, d.z), [ox, oz] = Rome.interiors.turned(rec, d.out[0], d.out[1]), leaves = d.leaves || 2;
      return { id: rec.id + ':' + i, kind: 'landmarks', rec: rec.id, of: d.of || called(rec), noun: d.noun || 'door', x, y, z, ox, oz, ax: -oz, az: ox, w: d.w, h: d.h, style: d.style, leaves, day: !!d.day, arch: !!d.arch };
    });
  }

  // ------------------------------------------------------------------ the leaves a model was built with
  const EPS = 0.03;
  /** The boxes [x0, x1, y0, y1, z0, z1] (model frame) that hold the folded leaves of door `d`. */
  function folded(d) {
    if (d.boxes) return d.boxes;
    if (!d.fold) return [];
    const [x, y, z0, z1, free, len] = d.fold, across = d.out[0] !== 0;
    return [-1, 1].map((s) => {
      const p = [(s * free) / 2, (s * (free / 2 + 0.16))].sort((a, b) => a - b);
      return across ? [x - len / 2, x + len / 2, y + p[0], y + p[1], z0, z1] : [x + p[0], x + p[1], y - len / 2, y + len / 2, z0, z1];
    });
  }

  /** `parts` of model `id` (decoded, world/models.js) without the triangles of folded leaves that lie wholly in their boxes. */
  function strip(id, parts) {
    const boxes = (MODELS[id] || []).flatMap(folded);
    if (!boxes.length) return parts;
    return parts.map((part) => {
      const p = part.positions, ix = part.indices;
      // a decoded model has x east, y up and -z north
      const inside = (v, b) => { const x = p[v * 3], y = -p[v * 3 + 2], z = p[v * 3 + 1]; return x > b[0] - EPS && x < b[1] + EPS && y > b[2] - EPS && y < b[3] + EPS && z > b[4] - EPS && z < b[5] + EPS; };
      const keep = [];
      for (let k = 0; k < ix.length; k += 3) if (!boxes.some((b) => inside(ix[k], b) && inside(ix[k + 1], b) && inside(ix[k + 2], b))) keep.push(k);
      if (keep.length * 3 === ix.length) return part;
      const indices = new Uint16Array(keep.length * 3), ao = part.ao && new Uint8Array(keep.length * 3);
      keep.forEach((k, i) => { for (let j = 0; j < 3; j++) { indices[i * 3 + j] = ix[k + j]; if (ao) ao[i * 3 + j] = part.ao[k + j]; } });
      return Object.assign({}, part, { indices, ao });
    });
  }

  // ------------------------------------------------------------------ how a door stands
  const LEAN = Math.PI / 2; // an open leaf stands square to the wall
  /** m of thickness of a leaf. */
  const thick = (d) => (d.style === GRILLE ? 0.08 : Math.min(0.14, 0.07 + d.h * 0.008));
  /** m from the hinge to the free edge. */
  const reach = (d) => (d.leaves === 1 ? d.w - thick(d) / 2 - 0.02 : d.w / 2 - thick(d) / 2 - 0.004);

  /** Where leaf `i` of door `d` hangs when it is `open` (0 shut to 1): { x, y, z of the hinge at the floor, dx, dz: the way it reaches from there }. */
  function leaf(d, i, open) {
    const s = i ? 1 : -1, off = s * (d.w / 2 - thick(d) / 2), a = open * LEAN, c = Math.cos(a) * -s, n = -Math.sin(a);
    return { x: d.x + d.ax * off, y: d.y, z: d.z + d.az * off, dx: d.ax * c + d.ox * n, dz: d.az * c + d.oz * n };
  }

  /** The leaves of door `d` as solid triangles for the CollisionWorld. */
  function solid(d, open) {
    const out = [], t = thick(d), len = reach(d);
    for (let i = 0; i < d.leaves; i++) {
      const l = leaf(d, i, open), c = [];
      for (const y of [l.y, l.y + d.h]) for (const [u, v] of [[-t / 2, -t / 2], [len, -t / 2], [len, t / 2], [-t / 2, t / 2]]) c.push([l.x + l.dx * u - l.dz * v, y, l.z + l.dz * u + l.dx * v]);
      for (const [p, q, r, s] of [[0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0], [4, 7, 6, 5]]) out.push(...c[p], ...c[q], ...c[r], ...c[p], ...c[r], ...c[s]);
    }
    return new Float32Array(out);
  }

  // ------------------------------------------------------------------ the doors of the houses
  /** By chunk key, as a near chunk comes and goes (world/factories.js). */
  const store = {
    chunks: new Map(),
    set(key, list) { if (list && list.length) this.chunks.set(key, list); else this.chunks.delete(key); },
    remove(key) { this.chunks.delete(key); },
  };

  /** Lets somebody in: the house door within 7 m of `at` ({ x, z }) stands open until time `until` (ecs/systems/doors.js). */
  function call(at, until) {
    let best = null, bd = 7;
    for (const list of store.chunks.values()) for (const d of list) { const q = Math.hypot(d.x - at.x, d.z - at.z); if (q < bd && /house$/.test(d.of || '')) { bd = q; best = d; } }
    if (best) best.called = until;
  }

  Rome.doors = { call, settings, MODELS, ofLandmark, folded, strip, thick, reach, leaf, solid, store };
})(window.Rome);
