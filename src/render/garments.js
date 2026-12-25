/**
 * Garments: the shapes of what the people of the crowd wear and carry. render/crowd.js draws every
 * person from one figure of SLOTS blocks; which block is what follows from three tables here, one row per garment, per
 * head and per thing carried, kept in a small texture that the vertex shader reads. So a new garment is a new row: no
 * new geometry, no draw call, and nothing to load. The names, in the same order, are in plan/schema.js CLOTHES, and
 * who wears what is in world/wardrobe.js.
 *
 * A block is a box, or for the slots of BROAD an eight-sided drum, that may narrow and lean towards the top:
 *   block(colour, y0, y1, [width, depth] below, [width, depth] above, { x, z, dx, dz, mark, fold, move })
 * Feet at y 0, the figure faces +z with its left at +x, 1.7 m tall. `colour` is one of COLOURS. `fold` 0 to 1 is how deep the
 * folds are drawn. `mark` is a decoration drawn by the fragment shader, without geometry (MARKS); `move` how it moves (MOVES).
 */
(function (Rome) {
  'use strict';

  /** The first five are the person's own (look and dress of the row), the others the same for everybody. */
  const COLOURS = ['skin', 'hair', 'tunic', 'cloak', 'trim', 'leather', 'shoe', 'bronze', 'iron', 'straw', 'load', 'red', 'lamp', 'clay', 'wood', 'white', 'undyed', 'grey', 'green', 'fur'];
  const FIXED = ['leatherDark', 'shoeRed', 'bronze', 'armourIron', 'hay', 'crowdLoad', 'legionRed', 'lampGlow', 'terracotta', 'timber', 'woolWhite', 'woolUndyed', 'woolGrey', 'crop_green', 'woolBrown'];
  // palette keys, in the order of the names in plan/schema.js CLOTHES
  const SKIN = ['skinLight', 'skinMid', 'skinDark'], HAIR = ['hairDark', 'hairFair', 'hairRed', 'hairGrey', 'hairBrown'];
  const WOOL = ['woolWhite', 'woolUndyed', 'woolBrown', 'woolOchre', 'woolRed', 'woolBlue', 'woolGrey', 'woolGreen', 'woolYellow', 'woolRust', 'woolPurple', 'woolDark', 'woolSky', 'woolRose', 'woolTeal', 'woolTan'];

  /** 1 to 7 are the decorations a person can have (CLOTHES.TRIMS). own: the person's; top: the part of it on the chest; cuff: at the wrist; rank: a border
   *  for whoever has the broad stripes, as on the toga of a magistrate. */
  const MARKS = { stripes: 1, broad: 2, hem: 3, both: 4, patched: 5, checked: 6, banded: 7, border: 8, plates: 9, straps: 10, edge: 11, band: 12, scales: 13, own: 20, top: 21, cuff: 22, rank: 23 };
  const MOVES = { body: 0, legL: 1, legR: 2, armL: 3, armR: 4, skirt: 5, cloak: 6, handL: 7, handR: 8 };

  // slots: 0 to 14 the garment, 15 to 18 the head, 19 to 22 what they carry
  const SLOTS = { garment: 15, head: 4, hand: 4 };
  const CROWN = SLOTS.garment + 1; // hair or hat
  const BROAD = new Set([0, 1, 8, 9, 10, SLOTS.garment, CROWN]);
  const WIDTH = (SLOTS.garment + 1) * 4; // texels in a row: four for a block, and four for the row itself
  const SWING = 99; // an arm that swings

  const block = (colour, y0, y1, low, high, o) => Object.assign({ colour, y0, y1, low, high: high || low }, o);

  // ---- pieces that several garments share ------------------------------------------------------------------------
  const legs = (colour, foot, w) => [
    block(colour, 0.05, 0.64, [0.11, 0.12], [w || 0.15, (w || 0.15) + 0.01], { x: 0.09, move: 'legL' }),
    block(colour, 0.05, 0.64, [0.11, 0.12], [w || 0.15, (w || 0.15) + 0.01], { x: -0.09, move: 'legR' }),
    block(foot, 0, 0.09, [0.115, 0.26], [0.115, 0.17], { x: 0.09, z: 0.045, dz: -0.035, move: 'legL' }),
    block(foot, 0, 0.09, [0.115, 0.26], [0.115, 0.17], { x: -0.09, z: 0.045, dz: -0.035, move: 'legR' }),
  ];
  const arms = (colour) => [
    block(colour, 0.8, 1.39, [0.08, 0.09], [0.1, 0.12], { x: 0.27, dx: -0.02, move: 'armL' }),
    block(colour, 0.8, 1.39, [0.08, 0.09], [0.1, 0.12], { x: -0.27, dx: 0.02, move: 'armR' }),
  ];
  const sleeves = (colour, y, w, o) => [
    block(colour, y, 1.415, [w, w + 0.03], [0.125, 0.16], Object.assign({ x: 0.27, dx: -0.03, move: 'armL', fold: 0.4 }, o)),
    block(colour, y, 1.415, [w, w + 0.03], [0.125, 0.16], Object.assign({ x: -0.27, dx: 0.03, move: 'armR', fold: 0.4 }, o)),
  ];
  const torso = (colour, o) => block(colour, 0.92, 1.43, [0.37, 0.24], [0.37, 0.2], Object.assign({ mark: 'top', fold: 0.35 }, o));
  const skirt = (colour, y, low, o) => block(colour, y, 0.96, low, [0.35, 0.23], Object.assign({ mark: 'own', fold: 0.8, move: 'skirt' }, o));
  const belt = (colour, y) => block(colour, (y || 0.93), (y || 0.93) + 0.045, [0.375, 0.25]);
  const NONE = null;

  /**
   * One row: its blocks by slot and, as `o`, the angles of the left and right arm forward from hanging, in radians (none: they
   * swing), how far the legs swing, and the colour that it has from afar.
   */
  const row = (blocks, o) => ({ blocks, o: Object.assign({ left: SWING, right: SWING, stride: 0.6, far: 'tunic' }, o) });
  /** A garment: torso, skirt, legs and feet (4), arms (2), three drapes, a belt, a small thing, sleeves (2). */
  const wear = (t, s, l, a, sl, drapes, b, small, o) => {
    const d = (drapes || []).concat([NONE, NONE, NONE]).slice(0, 3);
    return row([t, s].concat(l, a, d, [b || NONE, small || NONE], sl || [NONE, NONE]), o);
  };

  /** The eight sides of a hoop that rolls before a runner, 1 m across: `corner` is one of the slanted four, below or above (v) and behind or before (w). */
  const HOOP = (() => {
    const z = 1.02, y = 0.5, r = 0.48, h = 0.2, w = 0.035, t = 0.03;
    const post = (at) => block('bronze', y - h, y + h, [t, w], [t, w], { z: z + at }), bar = (at) => block('bronze', y + at - w / 2, y + at + w / 2, [t, 2 * h + w], [t, 2 * h + w], { z });
    return { low: bar(-r), top: bar(r), front: post(r), back: post(-r),
      corner: (v, u) => block('bronze', v < 0 ? y - r : y + h, v < 0 ? y - h : y + r, [t, w * 1.4], [t, w * 1.4], { z: z + u * (v < 0 ? h : r), dz: u * (v < 0 ? r - h : h - r) }) };
  })();
  const shoes = 'leather';
  const LONG = { stride: 0.26 };

  const GARMENTS = {
    tunic: wear(torso('tunic'), skirt('tunic', 0.54, [0.47, 0.34]), legs('skin', shoes), arms('skin'), sleeves('tunic', 1.14, 0.15), [], belt('leather')),
    'long-sleeved tunic': wear(torso('tunic'), skirt('tunic', 0.36, [0.5, 0.37]), legs('skin', 'shoe'), arms('skin'), sleeves('tunic', 0.87, 0.11, { mark: 'cuff' }), [], belt('trim')),
    'work tunic': wear(torso('tunic'), skirt('tunic', 0.62, [0.45, 0.33]), legs('skin', 'skin'), arms('skin'), [block('tunic', 1.25, 1.415, [0.14, 0.16], [0.125, 0.16], { x: 0.265, dx: -0.03, move: 'armL' }), NONE],
      [block('skin', 1.18, 1.436, [0.16, 0.236], [0.23, 0.212], { x: -0.115, dx: 0.035 })], belt('load')),
    loincloth: wear(torso('skin', { fold: 0, mark: 0 }), skirt('tunic', 0.6, [0.43, 0.31], { mark: 0 }), legs('skin', 'skin'), arms('skin'), null, [], belt('tunic')),
    'tunic and apron': wear(torso('tunic'), skirt('tunic', 0.54, [0.47, 0.34]), legs('skin', shoes), arms('skin'), sleeves('tunic', 1.2, 0.15),
      [block('trim', 0.5, 0.98, [0.37, 0.06], [0.33, 0.05], { z: 0.165, dz: -0.05, fold: 0.25, move: 'skirt' }), block('trim', 0.97, 1.3, [0.32, 0.03], [0.24, 0.03], { z: 0.122, dz: -0.01 })], belt('leather')),
    toga: wear(torso('tunic', { fold: 0.2 }), skirt('cloak', 0.12, [0.5, 0.42], { mark: 0, fold: 1 }), legs('cloak', 'shoe', 0.14), arms('skin'), sleeves('tunic', 1.12, 0.15),
      [block('cloak', 0.62, 1.22, [0.5, 0.4], [0.36, 0.3], { x: -0.01, dx: 0.07, fold: 0.9, mark: 'rank' }), // the sinus, from the right hip up
        block('cloak', 1.02, 1.47, [0.3, 0.34], [0.17, 0.24], { x: 0.1, dx: 0.05, fold: 0.9 }), // over the left shoulder
        block('cloak', 0.34, 1.12, [0.17, 0.3], [0.14, 0.22], { x: 0.3, dx: -0.03, z: 0.05, fold: 1, mark: 'rank' })], // hanging from the left arm
      NONE, NONE, { left: 0.75, stride: 0.26, far: 'cloak' }),
    'folded toga': wear(torso('cloak', { fold: 0.7, mark: 0 }), skirt('cloak', 0.12, [0.49, 0.4], { mark: 0, fold: 1 }), legs('cloak', 'shoe', 0.14), arms('skin'), sleeves('tunic', 0.95, 0.12, { mark: 'cuff' }),
      [block('cloak', 0.7, 1.12, [0.48, 0.38], [0.4, 0.29], { fold: 0.9, mark: 'rank' }),
        block('cloak', 1.06, 1.44, [0.2, 0.33], [0.2, 0.25], { x: -0.1, dx: 0.2, fold: 0.3 }), // the stacked folds across the chest, the fashion of the Severans
        block('cloak', 0.4, 1.14, [0.13, 0.28], [0.12, 0.2], { x: 0.3, dx: -0.03, z: 0.06, fold: 1 })],
      NONE, NONE, { left: 0.75, stride: 0.26, far: 'cloak' }),
    'Greek mantle': wear(torso('tunic', { fold: 0.5 }), skirt('cloak', 0.18, [0.47, 0.37], { mark: 0, fold: 1 }), legs('cloak', shoes, 0.14), arms('skin'), [block('cloak', 0.96, 1.42, [0.15, 0.2], [0.13, 0.17], { x: 0.27, dx: -0.03, move: 'armL', fold: 0.6 }), NONE],
      [block('cloak', 0.86, 1.16, [0.45, 0.33], [0.38, 0.27], { fold: 0.8 }), block('cloak', 1.05, 1.46, [0.34, 0.31], [0.18, 0.23], { x: 0.04, dx: 0.09, fold: 0.8 })],
      NONE, NONE, { left: 0.6, stride: 0.3, far: 'cloak' }),
    'hooded cloak': wear(torso('tunic'), skirt('tunic', 0.52, [0.44, 0.32]), legs('skin', shoes), arms('cloak'), null,
      [block('cloak', 0.6, 1.2, [0.66, 0.54], [0.52, 0.36], { fold: 0.7, move: 'cloak' }), block('cloak', 1.19, 1.47, [0.52, 0.36], [0.22, 0.2], { fold: 0.5 }), block('cloak', 1.32, 1.5, [0.24, 0.16], [0.2, 0.08], { z: -0.13 })],
      NONE, NONE, { left: 0.12, right: 0.12, far: 'cloak' }),
    'tunic and cloak': wear(torso('tunic'), skirt('tunic', 0.54, [0.47, 0.34]), legs('skin', shoes), arms('skin'), sleeves('tunic', 1.14, 0.15),
      [block('cloak', 0.46, 1.43, [0.56, 0.11], [0.42, 0.12], { x: 0.03, z: -0.2, dz: 0.09, fold: 0.8, move: 'cloak' }), block('cloak', 1.3, 1.46, [0.5, 0.3], [0.32, 0.22], { x: 0.02, fold: 0.5 }), block('cloak', 0.84, 1.42, [0.12, 0.27], [0.16, 0.23], { x: 0.28, dx: -0.06, z: -0.03, fold: 0.7 })],
      belt('leather'), block('bronze', 1.36, 1.41, [0.05, 0.04], [0.05, 0.04], { x: -0.14, z: 0.13 })),
    'tunic and trousers': wear(torso('tunic'), skirt('tunic', 0.56, [0.47, 0.34]), legs('trim', shoes, 0.17), arms('skin'), sleeves('tunic', 0.87, 0.11, { mark: 'cuff' }), [], belt('leather')),
    'trousers and cloak': wear(torso('tunic'), skirt('tunic', 0.56, [0.46, 0.33]), legs('trim', shoes, 0.17), arms('skin'), sleeves('tunic', 0.87, 0.11),
      [block('cloak', 0.5, 1.43, [0.58, 0.11], [0.44, 0.12], { x: 0.02, z: -0.2, dz: 0.09, move: 'cloak', mark: 'checked' }), block('cloak', 1.28, 1.46, [0.52, 0.31], [0.34, 0.23], { mark: 'checked' })],
      belt('leather'), block('bronze', 1.36, 1.42, [0.06, 0.04], [0.06, 0.04], { x: -0.14, z: 0.135 })),
    'eastern coat': wear(torso('tunic', { mark: 'band' }), skirt('tunic', 0.42, [0.5, 0.37], { mark: 'band' }), legs('trim', 'shoe', 0.18), arms('skin'), sleeves('tunic', 0.86, 0.13, { mark: 'border' }), [], belt('trim')),
    'loose tunic': wear(block('tunic', 0.98, 1.43, [0.41, 0.27], [0.37, 0.2], { mark: 'top', fold: 0.6 }), block('tunic', 0.46, 0.99, [0.5, 0.36], [0.41, 0.27], { mark: 'own', fold: 0.8, move: 'skirt' }), legs('skin', shoes), arms('skin'), sleeves('tunic', 1.08, 0.17)),
    'long dress': wear(block('tunic', 1.13, 1.43, [0.33, 0.23], [0.35, 0.19], { mark: 'top', fold: 0.5 }), block('tunic', 0.06, 1.16, [0.54, 0.44], [0.31, 0.22], { mark: 'own', fold: 0.9, move: 'skirt' }), legs('tunic', shoes, 0.14), arms('skin'), sleeves('tunic', 1.06, 0.15), [], block('trim', 1.12, 1.165, [0.335, 0.24]), NONE, LONG),
    'stola and mantle': wear(block('tunic', 1.13, 1.43, [0.33, 0.23], [0.35, 0.19], { fold: 0.5 }), block('tunic', 0.03, 1.16, [0.56, 0.46], [0.31, 0.22], { mark: 'border', fold: 1, move: 'skirt' }), legs('tunic', 'white', 0.14), arms('skin'), sleeves('tunic', 1.0, 0.13),
      [block('cloak', 0.52, 1.06, [0.55, 0.45], [0.38, 0.29], { dx: 0.02, fold: 0.9, mark: 'border' }), block('cloak', 1.0, 1.46, [0.34, 0.32], [0.18, 0.24], { x: 0.05, dx: 0.08, fold: 0.8 }), block('cloak', 0.36, 1.08, [0.15, 0.26], [0.13, 0.2], { x: 0.3, dx: -0.03, z: 0.05, fold: 1, mark: 'border' })],
      NONE, NONE, { left: 0.8, stride: 0.2, far: 'cloak' }),
    'dress and shawl': wear(block('tunic', 1.13, 1.43, [0.33, 0.23], [0.35, 0.19], { fold: 0.5 }), block('tunic', 0.06, 1.16, [0.53, 0.43], [0.31, 0.22], { mark: 'own', fold: 0.9, move: 'skirt' }), legs('tunic', shoes, 0.14), arms('skin'), sleeves('tunic', 1.0, 0.13),
      [block('cloak', 0.86, 1.46, [0.56, 0.38], [0.26, 0.22], { fold: 0.8, mark: 'border' }), block('cloak', 0.62, 1.1, [0.13, 0.06], [0.16, 0.08], { x: -0.05, z: 0.2, dz: -0.02, fold: 0.6, mark: 'border' })], NONE, NONE, { left: 0.55, right: 0.55, stride: 0.26 }),
    'dress and apron': wear(block('tunic', 1.13, 1.43, [0.33, 0.23], [0.35, 0.19], { fold: 0.4 }), block('tunic', 0.14, 1.16, [0.5, 0.41], [0.31, 0.22], { mark: 'own', fold: 0.8, move: 'skirt' }), legs('tunic', shoes, 0.14), arms('skin'), sleeves('tunic', 1.16, 0.15),
      [block('trim', 0.36, 1.12, [0.36, 0.07], [0.27, 0.05], { z: 0.19, dz: -0.08, fold: 0.3, move: 'skirt' })], block('leather', 1.09, 1.13, [0.345, 0.25]), NONE, LONG),
    'two-coloured dress': wear(block('cloak', 1.13, 1.43, [0.33, 0.23], [0.35, 0.19], { fold: 0.6 }), block('tunic', 0.05, 0.86, [0.54, 0.44], [0.4, 0.3], { mark: 'own', fold: 0.9, move: 'skirt' }), legs('tunic', 'shoe', 0.14), arms('skin'), sleeves('tunic', 0.96, 0.12, { mark: 'cuff' }),
      [block('cloak', 0.66, 1.16, [0.5, 0.39], [0.31, 0.23], { fold: 0.9, mark: 'border' })], block('trim', 1.12, 1.165, [0.335, 0.24]), NONE, LONG),
    'plate armour': wear(block('iron', 0.94, 1.36, [0.4, 0.29], [0.41, 0.26], { mark: 'plates' }), skirt('tunic', 0.54, [0.47, 0.34], { mark: 0 }), legs('skin', shoes), arms('skin'), sleeves('tunic', 1.1, 0.14),
      [block('iron', 1.3, 1.46, [0.56, 0.27], [0.36, 0.22], { mark: 'plates' }), NONE, block('leather', 0.64, 0.94, [0.12, 0.03], [0.13, 0.03], { z: 0.17, dz: -0.03, mark: 'straps', move: 'skirt' })],
      block('leather', 0.92, 0.975, [0.41, 0.3]), block('red', 1.4, 1.47, [0.2, 0.2], [0.15, 0.15], { z: 0.02 }), { far: 'iron' }),
    'mail armour': wear(block('iron', 0.94, 1.43, [0.4, 0.29], [0.38, 0.22], { mark: 'scales' }), skirt('tunic', 0.54, [0.47, 0.35], { mark: 0 }), legs('trim', shoes, 0.15), arms('skin'), sleeves('tunic', 0.87, 0.115),
      [block('iron', 0.76, 0.95, [0.45, 0.33], [0.4, 0.29], { mark: 'scales' }), block('iron', 1.26, 1.44, [0.5, 0.24], [0.36, 0.21], { mark: 'scales' }), block('bronze', 0.92, 0.985, [0.08, 0.03], [0.08, 0.03], { z: 0.155 })],
      block('leather', 0.925, 0.98, [0.41, 0.3]), block('red', 1.4, 1.47, [0.2, 0.2], [0.15, 0.15], { z: 0.02 }), { far: 'iron' }),
    "officer's armour": wear(block('bronze', 0.92, 1.43, [0.37, 0.27], [0.4, 0.24]), skirt('tunic', 0.54, [0.46, 0.33], { mark: 0 }), legs('bronze', shoes, 0.14), arms('skin'), sleeves('tunic', 1.12, 0.14),
      [block('cloak', 0.36, 1.45, [0.6, 0.12], [0.42, 0.12], { x: 0.04, z: -0.24, dz: 0.11, fold: 0.9, move: 'cloak' }), block('leather', 0.68, 0.95, [0.45, 0.33], [0.38, 0.28], { mark: 'straps', move: 'skirt' }), block('cloak', 1.33, 1.47, [0.46, 0.29], [0.3, 0.22], { x: 0.05, fold: 0.5 })],
      block('red', 1.0, 1.04, [0.375, 0.275]), block('bronze', 1.36, 1.41, [0.05, 0.04], [0.05, 0.04], { x: -0.12, z: 0.135 }), { far: 'cloak' }),
    'soldier off duty': wear(torso('tunic', { mark: 0 }), skirt('tunic', 0.52, [0.47, 0.34], { mark: 'hem' }), legs('trim', shoes, 0.15), arms('skin'), sleeves('tunic', 0.88, 0.11, { mark: 'cuff' }),
      [block('cloak', 0.44, 1.43, [0.56, 0.11], [0.42, 0.12], { x: 0.03, z: -0.2, dz: 0.09, fold: 0.8, move: 'cloak' }), block('cloak', 1.3, 1.46, [0.5, 0.3], [0.32, 0.22], { x: 0.02, fold: 0.5 }), block('bronze', 0.91, 0.995, [0.09, 0.03], [0.09, 0.03], { z: 0.13 })],
      block('leather', 0.915, 0.99, [0.385, 0.255]), block('leather', 0.55, 0.96, [0.05, 0.09], [0.06, 0.1], { x: 0.25, z: -0.04, dz: 0.04 })),
    towel: wear(torso('skin', { fold: 0, mark: 0 }), block('white', 0.56, 0.95, [0.44, 0.31], [0.375, 0.245], { fold: 0.6, move: 'skirt' }), legs('skin', 'skin'), arms('skin'), null, [], NONE, NONE, { far: 'skin' }),
    "woman's towel": wear(torso('skin', { fold: 0, mark: 0 }), block('white', 0.5, 0.97, [0.44, 0.31], [0.365, 0.245], { fold: 0.6, move: 'skirt' }), legs('skin', 'skin'), arms('skin'), null, [], block('white', 1.17, 1.33, [0.385, 0.25]), NONE, { far: 'skin' }),
    'linen robe': wear(torso('skin', { fold: 0, mark: 0 }), block('tunic', 0.08, 1.2, [0.47, 0.37], [0.395, 0.26], { fold: 0.7, move: 'skirt', mark: 'border' }), legs('tunic', 'straw', 0.14), arms('skin'), null, [], block('trim', 1.17, 1.21, [0.4, 0.265]), NONE, LONG),
    // CLOTHES.FIGURES, for world/processions.js and world/play.js: somebody half lying in a `litter` (below), under a mantle, with two of its posts and
    // the curtains drawn back to them in place of legs; a tunic with one half of a hoop (the other half and the stick are the thing in the hand); a ball
    'in a litter': wear(torso('tunic', { fold: 0.5 }), block('cloak', 1.0, 1.13, [0.46, 0.94], [0.36, 0.8], { z: 0.36, fold: 0.9 }),
      [0.39, -0.39].map((x) => block('wood', 0.98, 1.97, [0.045, 0.045], [0.045, 0.045], { x, z: 1.0 })).concat([0.39, -0.39].map((x) => block('trim', 1.0, 1.96, [0.05, 0.2], [0.05, 0.3], { x, z: 0.84, fold: 0.9 }))),
      arms('skin'), sleeves('tunic', 1.06, 0.14), [block('cloak', 1.0, 1.46, [0.42, 0.33], [0.2, 0.23], { x: 0.05, dx: 0.08, fold: 0.8 }), block('white', 1.05, 1.3, [0.6, 0.16], [0.5, 0.12], { z: -0.13 })], NONE, NONE, { left: 0.6, right: 0.9 }),
    'tunic and hoop': wear(torso('tunic'), skirt('tunic', 0.54, [0.47, 0.34]), legs('skin', 'skin'), arms('skin'), sleeves('tunic', 1.14, 0.15),
      [HOOP.low, HOOP.top, HOOP.front], HOOP.back, HOOP.corner(-1, -1)),
    ball: wear(block('trim', 0, 0.08, [0.09, 0.09], [0.17, 0.17]), block('trim', 0.08, 0.16, [0.17, 0.17], [0.09, 0.09]), [NONE, NONE, NONE, NONE], [NONE, NONE]),
  };

  // ---- heads: the head itself, hair or hat (a drum), what is behind, what is in front ------------------------------
  const skull = block('skin', 1.42, 1.68, [0.17, 0.19], [0.205, 0.215], { z: 0.008 });
  const hair = (w, y, h) => block('hair', y || 1.62, h || 1.735, [w || 0.24, 0.28], [0.18, 0.22], { z: -0.005 });
  const nape = (y, colour) => block(colour || 'hair', y || 1.52, 1.68, [0.2, 0.05], [0.22, 0.07], { z: -0.1 });
  const beard = (y, colour) => block(colour || 'hair', y || 1.4, 1.52, [0.13, 0.08], [0.19, 0.1], { z: 0.085 });
  const HEADS = {
    'short hair': row([skull, hair(), nape()]),
    'full hair': row([skull, hair(0.27, 1.59, 1.755), nape(1.48)]),
    beard: row([skull, hair(0.25, 1.61, 1.745), nape(), beard()]),
    bald: row([skull, block('skin', 1.66, 1.7, [0.19, 0.21], [0.13, 0.15]), nape(1.53)]),
    'bald with a beard': row([skull, block('skin', 1.66, 1.7, [0.19, 0.21], [0.13, 0.15]), nape(1.53), beard(1.35)]),
    'felt cap': row([skull, block('undyed', 1.64, 1.82, [0.245, 0.265], [0.09, 0.1]), nape()]),
    'straw hat': row([skull, block('straw', 1.67, 1.71, [0.52, 0.52], [0.24, 0.24]), nape(), block('straw', 1.7, 1.8, [0.23, 0.23], [0.17, 0.17])]),
    hood: row([skull, block('cloak', 1.44, 1.79, [0.28, 0.27], [0.12, 0.16], { z: -0.035, dz: -0.02, fold: 0.3 }), block('cloak', 1.5, 1.8, [0.2, 0.08], [0.07, 0.05], { z: -0.17, dz: 0.01 }), block('skin', 1.48, 1.65, [0.16, 0.04], [0.17, 0.04], { z: 0.112 })]),
    'hair in a bun': row([skull, hair(0.235), nape(1.5), block('hair', 1.52, 1.66, [0.11, 0.1], [0.13, 0.11], { z: -0.165 })]),
    'waved hair': row([skull, block('hair', 1.5, 1.75, [0.3, 0.25], [0.18, 0.2], { z: -0.035 }), block('hair', 1.42, 1.64, [0.22, 0.08], [0.24, 0.1], { z: -0.13 }), block('skin', 1.48, 1.65, [0.15, 0.04], [0.16, 0.04], { z: 0.112 })]),
    veil: row([skull, block('cloak', 1.42, 1.78, [0.35, 0.29], [0.18, 0.2], { z: -0.045, dz: 0.01, fold: 0.4 }), block('cloak', 1.05, 1.5, [0.42, 0.08], [0.3, 0.1], { z: -0.17, dz: 0.03, fold: 0.7 }), block('skin', 1.48, 1.66, [0.17, 0.04], [0.18, 0.04], { z: 0.112 })]),
    headscarf: row([skull, block('trim', 1.6, 1.75, [0.25, 0.265], [0.19, 0.21], { z: -0.012, fold: 0.3 }), block('trim', 1.46, 1.64, [0.13, 0.07], [0.22, 0.08], { z: -0.13 })]),
    'high braids': row([skull, hair(0.24, 1.62, 1.72), nape(1.5), block('hair', 1.71, 1.8, [0.2, 0.13], [0.15, 0.09], { z: 0.02 })]),
    ponytail: row([skull, hair(0.235), nape(), block('hair', 1.24, 1.6, [0.05, 0.05], [0.09, 0.08], { z: -0.17, dz: 0.02 })]),
    'pointed cap': row([skull, block('trim', 1.64, 1.86, [0.245, 0.265], [0.1, 0.1], { dz: 0.06 }), nape(1.46), block('trim', 1.5, 1.66, [0.255, 0.1], [0.25, 0.14], { z: -0.05 })]),
    wreath: row([skull, hair(), nape(), block('green', 1.635, 1.68, [0.255, 0.28], [0.25, 0.27])]),
    helmet: row([skull, block('bronze', 1.61, 1.81, [0.275, 0.3], [0.13, 0.15], { z: -0.005 }), block('bronze', 1.48, 1.63, [0.29, 0.1], [0.27, 0.06], { z: -0.13, dz: 0.02 }), block('bronze', 1.45, 1.63, [0.23, 0.08], [0.255, 0.12], { z: 0.02 })]),
    'crested helmet': row([skull, block('bronze', 1.61, 1.8, [0.275, 0.3], [0.13, 0.15], { z: -0.005 }), block('bronze', 1.48, 1.63, [0.29, 0.1], [0.27, 0.06], { z: -0.13, dz: 0.02 }), block('red', 1.78, 1.96, [0.28, 0.05], [0.38, 0.04])]),
    'wolf skin': row([skull, block('fur', 1.6, 1.81, [0.29, 0.32], [0.17, 0.2], { z: -0.005 }), block('fur', 1.02, 1.62, [0.36, 0.1], [0.29, 0.12], { z: -0.16, dz: 0.03 }), block('fur', 1.65, 1.76, [0.13, 0.12], [0.12, 0.12], { z: 0.17 })]),
    'long hair and moustache': row([skull, hair(0.255, 1.61, 1.75), block('hair', 1.33, 1.68, [0.25, 0.07], [0.235, 0.09], { z: -0.11 }), block('hair', 1.485, 1.52, [0.13, 0.03], [0.11, 0.03], { z: 0.112 })]),
    shaved: row([skull, block('skin', 1.66, 1.71, [0.19, 0.21], [0.13, 0.15])]),
    'leather cap': row([skull, block('leather', 1.62, 1.75, [0.24, 0.27], [0.17, 0.19]), block('leather', 1.46, 1.64, [0.18, 0.05], [0.22, 0.06], { z: -0.11 })]),
    turban: row([skull, block('trim', 1.62, 1.77, [0.3, 0.32], [0.2, 0.22], { z: -0.005, fold: 0.5 }), nape(), beard()]),
    // for processions (world/processions.js): a wax face worn over one's own, with dark slits for the eyes; the flame-coloured veil under a wreath
    'ancestor mask': row([block('undyed', 1.41, 1.7, [0.19, 0.24], [0.225, 0.25], { z: 0.02 }), hair(0.27, 1.65, 1.77), ...[0.052, -0.052].map((x) => block('shoe', 1.565, 1.595, [0.045, 0.03], [0.045, 0.03], { x, z: 0.135 }))]),
    'bridal veil': row([skull, block('cloak', 1.3, 1.79, [0.42, 0.26], [0.2, 0.18], { z: -0.075, dz: 0.02, fold: 0.5 }), block('cloak', 0.78, 1.52, [0.5, 0.09], [0.3, 0.1], { z: -0.21, dz: 0.05, fold: 0.7, move: 'cloak' }), block('green', 1.67, 1.72, [0.28, 0.27], [0.27, 0.26], { z: -0.01 })]),
    'loose hair': row([skull, hair(0.25, 1.6, 1.745), block('hair', 1.18, 1.68, [0.3, 0.07], [0.23, 0.09], { z: -0.13, dz: 0.02 }), block('hair', 1.3, 1.62, [0.26, 0.05], [0.25, 0.12], { z: -0.03, dz: 0.01 })]),
    'no head': row([]),
  };

  // ---- what they carry; `left` and `right`: how the arms are held for it -------------------------------------------
  const HANDS = {
    nothing: row([]),
    lantern: row([block('lamp', 0.62, 0.82, [0.12, 0.12], [0.12, 0.12], { x: 0.27, z: 0.2 })], { left: 0.35 }),
    'load on the back': row([block('load', 0.92, 1.36, [0.36, 0.2], [0.3, 0.2], { z: -0.22 }), block('undyed', 1.34, 1.5, [0.3, 0.2], [0.2, 0.12], { z: -0.21 }), block('leather', 1.0, 1.43, [0.04, 0.03], [0.04, 0.03], { x: 0.11, z: 0.13, dz: -0.02 }), block('leather', 1.0, 1.43, [0.04, 0.03], [0.04, 0.03], { x: -0.11, z: 0.13, dz: -0.02 })], { left: 0.4, right: 0.4 }),
    basket: row([block('load', 0.78, 0.98, [0.22, 0.26], [0.3, 0.34], { x: 0.3, z: 0.14 }), block('green', 0.95, 1.03, [0.24, 0.26], [0.1, 0.12], { x: 0.3, z: 0.14 }), block('load', 0.97, 1.16, [0.02, 0.28], [0.02, 0.06], { x: 0.3, z: 0.14 })], { left: 0.45 }),
    'jar on the head': row([block('undyed', 1.73, 1.77, [0.2, 0.2], [0.16, 0.16]), block('clay', 1.76, 1.98, [0.12, 0.12], [0.3, 0.3]), block('clay', 1.98, 2.1, [0.3, 0.3], [0.11, 0.11]), block('clay', 2.09, 2.18, [0.1, 0.1], [0.15, 0.15])], { left: 2.75 }),
    amphora: row([block('clay', 1.44, 1.68, [0.13, 0.62], [0.13, 0.5], { x: -0.2, z: -0.05 }), block('clay', 1.5, 1.62, [0.08, 0.3], [0.08, 0.3], { x: -0.2, z: 0.35 })], { right: 2.5 }),
    stick: row([block('wood', 0, 0.94, [0.03, 0.03], [0.03, 0.03], { x: -0.29, z: 0.22 })], { right: 0.45 }),
    scroll: row([block('white', 0.84, 1.08, [0.05, 0.05], [0.05, 0.05], { x: 0.25, z: 0.33 })], { left: 0.85 }),
    crate: row([block('wood', 0.88, 1.14, [0.5, 0.3], [0.5, 0.3], { z: 0.36 }), block('load', 1.12, 1.18, [0.44, 0.24], [0.3, 0.16], { z: 0.36 })], { left: 0.85, right: 0.85 }),
    'tool on the shoulder': row([block('wood', 1.1, 1.66, [0.035, 0.035], [0.035, 0.035], { x: -0.24, z: 0.42, dz: -0.8 }), block('iron', 1.56, 1.7, [0.05, 0.22], [0.05, 0.14], { x: -0.24, z: -0.38 })], { right: 1.05 }),
    yoke: row([block('wood', 1.44, 1.49, [1.06, 0.06], [1.06, 0.05], { z: -0.05 }), block('load', 0.5, 0.78, [0.18, 0.2], [0.24, 0.26], { x: 0.45, z: -0.05 }), block('load', 0.5, 0.78, [0.18, 0.2], [0.24, 0.26], { x: -0.45, z: -0.05 })], { left: 0.7, right: 0.7 }),
    bucket: row([block('wood', 0.46, 0.7, [0.17, 0.17], [0.23, 0.23], { x: -0.29, move: 'handR' }), block('iron', 0.7, 0.84, [0.22, 0.015], [0.04, 0.015], { x: -0.29, move: 'handR' })]),
    'shield and spear': row([block('red', 0.62, 1.4, [0.07, 0.46], [0.07, 0.46], { x: 0.36, z: 0.08 }), block('bronze', 0.94, 1.08, [0.05, 0.14], [0.05, 0.14], { x: 0.405, z: 0.08 }), block('wood', 0.02, 2.02, [0.035, 0.035], [0.03, 0.03], { x: -0.32, z: 0.2 }), block('iron', 2.0, 2.24, [0.06, 0.03], [0.01, 0.01], { x: -0.32, z: 0.2 })], { left: 0.25, right: 0.45 }),
    standard: row([block('wood', 0.3, 2.95, [0.045, 0.045], [0.04, 0.04], { x: -0.3, z: 0.24 }), block('red', 2.02, 2.62, [0.5, 0.025], [0.5, 0.025], { x: -0.3, z: 0.27 }), block('bronze', 2.62, 2.66, [0.58, 0.05], [0.58, 0.05], { x: -0.3, z: 0.25 }), block('bronze', 2.9, 3.1, [0.14, 0.12], [0.2, 0.08], { x: -0.3, z: 0.24 })], { right: 0.55 }),
    'vine stick': row([block('wood', 0.5, 1.2, [0.03, 0.03], [0.035, 0.035], { x: -0.3, z: 0.2, dz: 0.12 })], { right: 0.5 }),
    'tray on the head': row([block('undyed', 1.73, 1.77, [0.2, 0.2], [0.16, 0.16]), block('wood', 1.77, 1.82, [0.62, 0.44], [0.66, 0.48]), block('straw', 1.81, 1.9, [0.5, 0.34], [0.4, 0.22])], { left: 2.7 }),
    bundle: row([block('trim', 0.94, 1.14, [0.18, 0.44], [0.2, 0.4], { x: 0.3, z: 0.1, fold: 0.6 })], { left: 0.8 }),
    staff: row([block('wood', 0, 1.62, [0.035, 0.035], [0.03, 0.03], { x: -0.3, z: 0.26 }), block('wood', 1.6, 1.72, [0.03, 0.05], [0.03, 0.16], { x: -0.3, z: 0.26, dz: 0.05 })], { right: 0.7 }),
    sword: row([block('leather', 0.42, 0.95, [0.045, 0.08], [0.05, 0.09], { x: 0.27, z: -0.06, dz: 0.06 }), block('bronze', 0.95, 1.08, [0.05, 0.05], [0.04, 0.04], { x: 0.27 })]),
    rods: row([block('wood', 0.86, 1.86, [0.09, 0.09], [0.09, 0.09], { x: 0.25, z: 0.26, dz: -0.24 }), block('red', 1.1, 1.14, [0.11, 0.11], [0.11, 0.11], { x: 0.25, z: 0.2 }), block('red', 1.5, 1.54, [0.11, 0.11], [0.11, 0.11], { x: 0.25, z: 0.1 })], { left: 0.8 }),
    'writing tablet': row([block('wood', 0.92, 1.12, [0.17, 0.05], [0.17, 0.05], { x: 0.2, z: 0.35, dz: 0.08 })], { left: 0.85, right: 0.7 }),
    // held in both hands and swung with the arms (roles 9 and 10 of render/crowd.js)
    hoe: row([block('wood', 0.02, 0.98, [0.035, 0.035], [0.035, 0.035], { x: -0.22, z: 0.6, dz: -0.72, move: 'armR' }), block('iron', -0.04, 0.07, [0.17, 0.2], [0.13, 0.05], { x: -0.22, z: 0.5, dz: 0.08, move: 'armR' })], { left: 0.5, right: 0.5 }),
    // a bundle of pitch pine, held up before one; its light is that of render/crowd.js `_buildGlow`
    torch: row([block('wood', 0.98, 1.66, [0.04, 0.04], [0.07, 0.07], { x: 0.27, z: 0.36, dz: 0.06 }), block('leather', 1.6, 1.7, [0.085, 0.085], [0.1, 0.1], { x: 0.27, z: 0.42 }), block('lamp', 1.69, 1.92, [0.1, 0.1], [0.03, 0.03], { x: 0.27, z: 0.42 })], { left: 1.2 }),
    // for processions (world/processions.js)
    'double pipe': row([block('wood', 1.2, 1.52, [0.032, 0.032], [0.02, 0.02], { x: 0.1, z: 0.5, dx: -0.09, dz: -0.38 }), block('wood', 1.2, 1.52, [0.032, 0.032], [0.02, 0.02], { x: -0.1, z: 0.5, dx: 0.09, dz: -0.38 })], { left: 1.3, right: 1.3 }),
    /** Held by the bearer in front on its left (`BIER` in world/processions.js): the frame, its cover, the dead under white cloth and the face, feet first. */
    bier: row([block('wood', 1.44, 1.52, [0.8, 2.5], [0.8, 2.5], { x: -0.5, z: -1.05 }), block('red', 1.52, 1.66, [0.76, 2.2], [0.7, 2.1], { x: -0.5, z: -1.05, fold: 0.3 }), block('white', 1.66, 1.88, [0.46, 1.6], [0.34, 1.4], { x: -0.5, z: -0.9, fold: 0.6 }), block('skin', 1.7, 1.93, [0.21, 0.26], [0.17, 0.2], { x: -0.5, z: -1.86 })], { right: 2.6 }),
    'bier pole': row([block('wood', 1.42, 1.48, [0.07, 0.5], [0.07, 0.5], { z: 0.02 })], { left: 2.5 }),
    'incense box': row([block('bronze', 0.98, 1.1, [0.24, 0.16], [0.24, 0.16], { z: 0.38 }), block('bronze', 1.1, 1.13, [0.27, 0.19], [0.23, 0.15], { z: 0.38 })], { left: 0.95, right: 0.95 }),
    dish: row([block('bronze', 1.0, 1.04, [0.18, 0.18], [0.36, 0.36], { z: 0.4 }), block('straw', 1.035, 1.08, [0.28, 0.28], [0.12, 0.12], { z: 0.4 })], { left: 0.95, right: 0.95 }),
    axe: row([block('wood', 1.0, 1.72, [0.035, 0.035], [0.035, 0.035], { x: -0.26, z: 0.3, dz: -0.42 }), block('iron', 1.56, 1.76, [0.03, 0.3], [0.03, 0.12], { x: -0.26, z: -0.13, dz: 0.02 })], { right: 1.1 }),
    /** A street seller's tray, on a strap round the neck; what is on it has the colour of the trim. */
    'pedlar tray': row([block('wood', 0.97, 1.02, [0.58, 0.36], [0.62, 0.4], { z: 0.37 }), block('trim', 1.015, 1.1, [0.5, 0.29], [0.4, 0.19], { z: 0.37 }), ...[1, -1].map((s) => block('leather', 1.0, 1.44, [0.03, 0.03], [0.03, 0.03], { x: 0.24 * s, dx: -0.14 * s, z: 0.24, dz: -0.17 }))], { left: 0.85, right: 0.85 }),
    /** A litter (lectica) round whoever sits in it (`in a litter`): the couch, its cushion, the roof and the curtain drawn round the head of the couch. */
    litter: row([block('wood', 0.68, 0.96, [0.82, 2.1], [0.86, 2.14]), block('trim', 0.95, 1.03, [0.78, 2.0], [0.74, 1.96]), block('trim', 1.95, 2.13, [0.94, 2.24], [0.66, 1.9], { fold: 0.2 }), block('trim', 0.98, 1.96, [0.84, 0.86], [0.82, 0.84], { z: -0.6, fold: 0.9 })], { left: 0.6, right: 0.9 }),
    'litter pole': row([block('wood', 1.42, 1.49, [0.07, 1.16], [0.07, 1.16], { x: 0.17 })], { left: 2.5 }),
    /** For children at play (world/play.js): three nuts and one on top, before one who sits on the ground; the other half of a hoop, and the stick that drives it. */
    nuts: row([...[[0.05, 0.8], [-0.05, 0.8], [0, 0.88]].map(([x, z]) => block('load', 0.82, 0.89, [0.06, 0.06], [0.07, 0.07], { x, z })), block('load', 0.89, 0.96, [0.07, 0.07], [0.05, 0.05], { z: 0.83 })], { left: 0.5, right: 0.95 }),
    hoop: row([HOOP.corner(-1, 1), HOOP.corner(1, -1), HOOP.corner(1, 1), block('wood', 0.86, 0.9, [0.025, 0.42], [0.025, 0.42], { x: -0.2, z: 0.42 })], { right: 0.75 }),
    /** A plank of a ship on the shoulder, the wreck painted on it: sea, hull and sail (world/streetscenes.js). */
    'wreck board': row([block('wood', 0.98, 1.86, [0.42, 0.035], [0.36, 0.035], { x: -0.3, z: 0.2, dz: -0.1 }), block('green', 1.12, 1.34, [0.33, 0.012], [0.33, 0.012], { x: -0.3, z: 0.215, dz: -0.028 }), block('shoe', 1.32, 1.42, [0.1, 0.012], [0.24, 0.012], { x: -0.3, z: 0.192, dz: -0.012 }), block('white', 1.44, 1.7, [0.2, 0.012], [0.06, 0.012], { x: -0.28, z: 0.178, dz: -0.03 })], { right: 1.0 }),
    // for the drill ground (world/drill.js): the shield before the body, over the head and on either side; a wooden sword that goes with the arm, and a wicker shield
    'shield before': row([block('red', 0.52, 1.6, [0.66, 0.07], [0.66, 0.07], { x: 0.05, z: 0.36 }), block('bronze', 0.98, 1.14, [0.17, 0.06], [0.17, 0.06], { x: 0.05, z: 0.41 }), block('wood', 0.02, 2.02, [0.035, 0.035], [0.03, 0.03], { x: -0.36, z: 0.24 }), block('iron', 2.0, 2.24, [0.06, 0.03], [0.01, 0.01], { x: -0.36, z: 0.24 })], { left: 0.75, right: 0.5 }),
    'shield overhead': row([block('red', 1.86, 1.93, [0.72, 1.04], [0.72, 1.04], { z: 0.3 }), block('bronze', 1.93, 1.99, [0.17, 0.17], [0.13, 0.13], { z: 0.3 }), block('bronze', 1.925, 1.945, [0.03, 0.98], [0.03, 0.98], { z: 0.3 })], { left: 2.85, right: 2.85 }),
    'shield to the right': row([block('red', 0.52, 1.6, [0.07, 0.72], [0.07, 0.72], { x: -0.38, z: 0.08 }), block('bronze', 0.98, 1.14, [0.06, 0.17], [0.06, 0.17], { x: -0.43, z: 0.08 })], { right: 0.25 }),
    'shield to the left': row([block('red', 0.52, 1.6, [0.07, 0.72], [0.07, 0.72], { x: 0.38, z: 0.08 }), block('bronze', 0.98, 1.14, [0.06, 0.17], [0.06, 0.17], { x: 0.43, z: 0.08 })], { left: 0.25 }),
    'wooden sword': row([block('straw', 0.66, 1.36, [0.5, 0.06], [0.5, 0.06], { x: 0.16, z: 0.36 }), block('wood', 0.86, 1.02, [0.1, 0.05], [0.1, 0.05], { x: 0.16, z: 0.4 }), block('wood', 0.28, 0.86, [0.035, 0.05], [0.045, 0.06], { x: -0.27, z: 0.36, dz: -0.36, move: 'armR' })], { left: 0.75 }),
    // drawn into the flat figures only, whose picture is 2 m high (render/crowd.js)
    'short standard': row([block('wood', 0.3, 1.98, [0.05, 0.05], [0.05, 0.05], { x: -0.3, z: 0.24 }), block('red', 1.3, 1.92, [0.5, 0.03], [0.5, 0.03], { x: -0.3, z: 0.27 }), block('bronze', 1.92, 1.97, [0.58, 0.05], [0.58, 0.05], { x: -0.3, z: 0.25 })], { right: 0.55 }),
  };

  // ---- the figure --------------------------------------------------------------------------------------------------
  const COUNT = SLOTS.garment + SLOTS.head + SLOTS.hand;

  /** The outline of a block from above, as shares of its width and depth: eight corners, or four. */
  const ringOf = (s) => (BROAD.has(s) ? [[0.5, -0.25], [0.5, 0.25], [0.25, 0.5], [-0.25, 0.5], [-0.5, 0.25], [-0.5, -0.25], [-0.25, -0.5], [0.25, -0.5]] : [[0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5]]);

  /** The figure as indexed arrays: corners of a unit block (x, z -0.5 to 0.5, y 0 to 1), normals and the slot of each. */
  function figure() {
    const pos = [], nrm = [], slot = [], index = [];
    const quad = (s, n, c) => {
      const i = slot.length;
      for (const v of c) { pos.push(v[0], v[1], v[2]); nrm.push(n[0], n[1], n[2]); slot.push(s); }
      for (let k = 1; k < c.length - 1; k++) index.push(i, i + k, i + k + 1);
    };
    for (let s = 0; s < COUNT; s++) {
      const ring = ringOf(s);
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length], n = [b[1] - a[1], 0, a[0] - b[0]], l = Math.hypot(n[0], n[2]);
        quad(s, [n[0] / l, 0, n[2] / l], [[b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], 1, a[1]], [b[0], 1, b[1]]]);
      });
      quad(s, [0, 1, 0], ring.slice().reverse().map((a) => [a[0], 1, a[1]]));
      if (!BROAD.has(s) || s === CROWN) quad(s, [0, -1, 0], ring.map((a) => [a[0], 0, a[1]])); // the drums of the body are open below: nobody sees in
    }
    return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), slot: new Float32Array(slot), index: new Uint16Array(index), count: slot.length };
  }

  const rows = [GARMENTS, HEADS, HANDS].map((t) => Object.values(t));
  const FIRST = { head: rows[0].length, hand: rows[0].length + rows[1].length };
  let texture = null;

  /** The tables as a float texture: a row per garment, then per head, then per thing carried. */
  function table() {
    if (texture) return texture;
    const all = [].concat(...rows), data = new Float32Array(WIDTH * all.length * 4), num = (m, v) => (typeof v === 'string' ? m[v] : v) || 0;
    all.forEach((r, j) => {
      const at = (k, v) => data.set(v, (j * WIDTH + k) * 4);
      r.blocks.forEach((b, i) => {
        if (!b) return;
        at(i * 4, [b.x || 0, b.y0, b.z || 0, b.y1]);
        at(i * 4 + 1, [b.low[0], b.low[1], b.high[0], b.high[1]]);
        at(i * 4 + 2, [b.dx || 0, b.dz || 0, COLOURS.indexOf(b.colour), num(MOVES, b.move)]);
        at(i * 4 + 3, [num(MARKS, b.mark), b.fold || 0, 0, 0]);
      });
      at(SLOTS.garment * 4, [r.o.left, r.o.right, r.o.stride, COLOURS.indexOf(r.o.far)]);
    });
    texture = new THREE.DataTexture(data, WIDTH, all.length, THREE.RGBAFormat, THREE.FloatType);
    texture.needsUpdate = true;
    return texture;
  }

  Rome.garments = { figure, table, FIRST, SLOTS, COLOURS, FIXED, SKIN, HAIR, WOOL, MARKS, ringOf, SWING, GARMENTS, HEADS, HANDS };
})(window.Rome);
