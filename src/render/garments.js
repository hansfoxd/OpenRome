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
  const ARMS = new Set([6, 7, 13, 14]); // arms and sleeves: in two parts, which meet at the elbow
  const BEND = [0.49, 0.51]; // `y` of the corners there, of the lower and of the upper part; the shader puts both at the height of the elbow
  const WIDTH = (SLOTS.garment + 1) * 4; // texels in a row: four for a block, and four for the row itself
  const SWING = 99; // an arm that swings
  const SHOULDER = [0.25, 1.38], BONE = 0.29; // m: where the arms begin, and the length of the upper arm and of the forearm with the hand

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
   * How an arm is held that has its hand at `at`: [x out from the middle on its own side, y up, z forward], in metres; `s` 1 the left, -1 the right.
   * [the angle of the line from shoulder to hand, forward from hanging; half the bend of the elbow; the way it goes, to the left], in radians. A fourth
   * number, -1, puts the elbow on the other side of that line, as of a hand on the head.
   */
  function held(at, s) {
    if (!at) return [SWING, 0, 0];
    const x = at[0] - SHOULDER[0], y = at[1] - SHOULDER[1], z = Math.max(at[2], 0.001), far = Math.min(1.97 * BONE, Math.max(0.12, Math.hypot(x, y, z)));
    return [Math.atan2(Math.hypot(x, z), -y), Math.acos(far / (2 * BONE)) * (at[3] || 1), Math.atan2(s * x, z)];
  }

  /**
   * One row: its blocks by slot and, as `o`, where the left and the right hand are held (`held` above; none: they are free, and render/crowd.js moves
   * them), how far the legs swing, and the colour that it has from afar. `o.left` and `o.right` become angles, `o.bends` the elbows.
   */
  const row = (blocks, o) => {
    const l = held(o && o.left, 1), r = held(o && o.right, -1);
    return { blocks, o: Object.assign({ stride: 0.6, far: 'tunic' }, o, { left: l[0], right: r[0], bends: [l[1], l[2], r[1], r[2]] }) };
  };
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
      NONE, NONE, { left: [0.2, 1.06, 0.27], stride: 0.26, far: 'cloak' }),
    'folded toga': wear(torso('cloak', { fold: 0.7, mark: 0 }), skirt('cloak', 0.12, [0.49, 0.4], { mark: 0, fold: 1 }), legs('cloak', 'shoe', 0.14), arms('skin'), sleeves('tunic', 0.95, 0.12, { mark: 'cuff' }),
      [block('cloak', 0.7, 1.12, [0.48, 0.38], [0.4, 0.29], { fold: 0.9, mark: 'rank' }),
        block('cloak', 1.06, 1.44, [0.2, 0.33], [0.2, 0.25], { x: -0.1, dx: 0.2, fold: 0.3 }), // the stacked folds across the chest, the fashion of the Severans
        block('cloak', 0.4, 1.14, [0.13, 0.28], [0.12, 0.2], { x: 0.3, dx: -0.03, z: 0.06, fold: 1 })],
      NONE, NONE, { left: [0.2, 1.06, 0.27], stride: 0.26, far: 'cloak' }),
    'Greek mantle': wear(torso('tunic', { fold: 0.5 }), skirt('cloak', 0.18, [0.47, 0.37], { mark: 0, fold: 1 }), legs('cloak', shoes, 0.14), arms('skin'), [block('cloak', 0.96, 1.42, [0.15, 0.2], [0.13, 0.17], { x: 0.27, dx: -0.03, move: 'armL', fold: 0.6 }), NONE],
      [block('cloak', 0.86, 1.16, [0.45, 0.33], [0.38, 0.27], { fold: 0.8 }), block('cloak', 1.05, 1.46, [0.34, 0.31], [0.18, 0.23], { x: 0.04, dx: 0.09, fold: 0.8 })],
      NONE, NONE, { left: [0.12, 1.08, 0.25], stride: 0.3, far: 'cloak' }),
    'hooded cloak': wear(torso('tunic'), skirt('tunic', 0.52, [0.44, 0.32]), legs('skin', shoes), arms('cloak'), null,
      [block('cloak', 0.6, 1.2, [0.66, 0.54], [0.52, 0.36], { fold: 0.7, move: 'cloak' }), block('cloak', 1.19, 1.47, [0.52, 0.36], [0.22, 0.2], { fold: 0.5 }), block('cloak', 1.32, 1.5, [0.24, 0.16], [0.2, 0.08], { z: -0.13 })],
      NONE, NONE, { left: [0.24, 0.84, 0.1], right: [0.24, 0.84, 0.1], far: 'cloak' }),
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
      NONE, NONE, { left: [0.19, 1.07, 0.27], stride: 0.2, far: 'cloak' }),
    'dress and shawl': wear(block('tunic', 1.13, 1.43, [0.33, 0.23], [0.35, 0.19], { fold: 0.5 }), block('tunic', 0.06, 1.16, [0.53, 0.43], [0.31, 0.22], { mark: 'own', fold: 0.9, move: 'skirt' }), legs('tunic', shoes, 0.14), arms('skin'), sleeves('tunic', 1.0, 0.13),
      [block('cloak', 0.86, 1.46, [0.56, 0.38], [0.26, 0.22], { fold: 0.8, mark: 'border' }), block('cloak', 0.62, 1.1, [0.13, 0.06], [0.16, 0.08], { x: -0.05, z: 0.2, dz: -0.02, fold: 0.6, mark: 'border' })], NONE, NONE, { left: [0.1, 1.05, 0.25], right: [0.04, 1.0, 0.27], stride: 0.26 }),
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
      arms('skin'), sleeves('tunic', 1.06, 0.14), [block('cloak', 1.0, 1.46, [0.42, 0.33], [0.2, 0.23], { x: 0.05, dx: 0.08, fold: 0.8 }), block('white', 1.05, 1.3, [0.6, 0.16], [0.5, 0.12], { z: -0.13 })], NONE, NONE, { left: [0.14, 1.17, 0.28], right: [0.2, 1.16, 0.34] }),
    'tunic and hoop': wear(torso('tunic'), skirt('tunic', 0.54, [0.47, 0.34]), legs('skin', 'skin'), arms('skin'), sleeves('tunic', 1.14, 0.15),
      [HOOP.low, HOOP.top, HOOP.front], HOOP.back, HOOP.corner(-1, -1)),
    ball: wear(block('trim', 0, 0.08, [0.09, 0.09], [0.17, 0.17]), block('trim', 0.08, 0.16, [0.17, 0.17], [0.09, 0.09]), [NONE, NONE, NONE, NONE], [NONE, NONE]),
  };

  // ---- heads: the head itself, hair or hat (a drum), what is behind, what is in front ------------------------------
  const skull = block('skin', 1.42, 1.68, [0.17, 0.19], [0.205, 0.215], { z: 0.008 });
  const hair = (w, y, h) => block('hair', y || 1.62, h || 1.735, [w || 0.24, 0.28], [0.2, 0.24], { z: -0.005 }); // wide enough at the top that no corner of the head comes through
  // what hangs down beside the face, a little behind it, under a crown that covers the brow
  const sides = (colour, y, w) => block(colour, y, 1.64, [w, 0.19], [0.255, 0.19], { z: -0.045, fold: 0.3 });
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
    hood: row([skull, block('cloak', 1.6, 1.81, [0.27, 0.285], [0.17, 0.2], { z: 0.002, dz: -0.012, fold: 0.3 }), block('cloak', 1.5, 1.8, [0.2, 0.08], [0.07, 0.05], { z: -0.17, dz: 0.01 }), sides('cloak', 1.42, 0.29)]),
    'hair in a bun': row([skull, hair(0.235), nape(1.5), block('hair', 1.52, 1.66, [0.11, 0.1], [0.13, 0.11], { z: -0.165 })]),
    'waved hair': row([skull, hair(0.255, 1.61, 1.75), block('hair', 1.42, 1.64, [0.22, 0.08], [0.24, 0.1], { z: -0.13 }), sides('hair', 1.48, 0.29)]),
    veil: row([skull, block('cloak', 1.615, 1.78, [0.265, 0.285], [0.18, 0.2], { z: -0.01, fold: 0.4 }), block('cloak', 1.05, 1.5, [0.42, 0.08], [0.3, 0.1], { z: -0.17, dz: 0.03, fold: 0.7 }), sides('cloak', 1.4, 0.35)]),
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

  // ---- what they carry; `left` and `right`: where the hands are for it -------------------------------------------
  const HANDS = {
    nothing: row([]),
    lantern: row([block('lamp', 0.62, 0.82, [0.12, 0.12], [0.12, 0.12], { x: 0.27, z: 0.2 })], { left: [0.27, 0.84, 0.2] }),
    'load on the back': row([block('load', 0.92, 1.36, [0.36, 0.2], [0.3, 0.2], { z: -0.22 }), block('undyed', 1.34, 1.5, [0.3, 0.2], [0.2, 0.12], { z: -0.21 }), block('leather', 1.0, 1.43, [0.04, 0.03], [0.04, 0.03], { x: 0.11, z: 0.13, dz: -0.02 }), block('leather', 1.0, 1.43, [0.04, 0.03], [0.04, 0.03], { x: -0.11, z: 0.13, dz: -0.02 })], { left: [0.13, 1.2, 0.19], right: [0.13, 1.2, 0.19] }),
    basket: row([block('load', 0.78, 0.98, [0.22, 0.26], [0.3, 0.34], { x: 0.3, z: 0.14 }), block('green', 0.95, 1.03, [0.24, 0.26], [0.1, 0.12], { x: 0.3, z: 0.14 }), block('load', 0.97, 1.16, [0.02, 0.28], [0.02, 0.06], { x: 0.3, z: 0.14 })], { left: [0.27, 1.12, 0.3] }),
    'jar on the head': row([block('undyed', 1.73, 1.77, [0.2, 0.2], [0.16, 0.16]), block('clay', 1.76, 1.98, [0.12, 0.12], [0.3, 0.3]), block('clay', 1.98, 2.1, [0.3, 0.3], [0.11, 0.11]), block('clay', 2.09, 2.18, [0.1, 0.1], [0.15, 0.15])], { left: [0.15, 1.88, 0.04, -1] }),
    amphora: row([block('clay', 1.44, 1.68, [0.13, 0.62], [0.13, 0.5], { x: -0.2, z: -0.05 }), block('clay', 1.5, 1.62, [0.08, 0.3], [0.08, 0.3], { x: -0.2, z: 0.35 })], { right: [0.27, 1.7, 0.18] }),
    stick: row([block('wood', 0, 0.94, [0.03, 0.03], [0.03, 0.03], { x: -0.29, z: 0.22 })], { right: [0.28, 0.94, 0.22] }),
    scroll: row([block('white', 0.95, 1.19, [0.05, 0.05], [0.05, 0.05], { x: 0.2, z: 0.3 })], { left: [0.2, 1.08, 0.3] }),
    crate: row([block('wood', 0.92, 1.18, [0.5, 0.3], [0.5, 0.3], { z: 0.31 }), block('load', 1.16, 1.22, [0.44, 0.24], [0.3, 0.16], { z: 0.31 })], { left: [0.26, 0.96, 0.3], right: [0.26, 0.96, 0.3] }),
    'tool on the shoulder': row([block('wood', 1.1, 1.66, [0.035, 0.035], [0.035, 0.035], { x: -0.24, z: 0.42, dz: -0.8 }), block('iron', 1.56, 1.7, [0.05, 0.22], [0.05, 0.14], { x: -0.24, z: -0.38 })], { right: [0.24, 1.22, 0.25] }),
    yoke: row([block('wood', 1.44, 1.49, [1.06, 0.06], [1.06, 0.05], { z: -0.05 }), block('load', 0.5, 0.78, [0.18, 0.2], [0.24, 0.26], { x: 0.45, z: -0.05 }), block('load', 0.5, 0.78, [0.18, 0.2], [0.24, 0.26], { x: -0.45, z: -0.05 })], { left: [0.4, 1.02, 0.1], right: [0.4, 1.02, 0.1] }),
    bucket: row([block('wood', 0.46, 0.7, [0.17, 0.17], [0.23, 0.23], { x: -0.29, move: 'handR' }), block('iron', 0.7, 0.84, [0.22, 0.015], [0.04, 0.015], { x: -0.29, move: 'handR' })], { right: [0.29, 0.82, 0.02] }),
    'shield and spear': row([block('red', 0.62, 1.4, [0.07, 0.46], [0.07, 0.46], { x: 0.36, z: 0.08 }), block('bronze', 0.94, 1.08, [0.05, 0.14], [0.05, 0.14], { x: 0.405, z: 0.08 }), block('wood', 0.02, 2.02, [0.035, 0.035], [0.03, 0.03], { x: -0.32, z: 0.2 }), block('iron', 2.0, 2.24, [0.06, 0.03], [0.01, 0.01], { x: -0.32, z: 0.2 })], { left: [0.27, 1.02, 0.18], right: [0.3, 1.08, 0.2] }),
    standard: row([block('wood', 0.3, 2.95, [0.045, 0.045], [0.04, 0.04], { x: -0.3, z: 0.24 }), block('red', 2.02, 2.62, [0.5, 0.025], [0.5, 0.025], { x: -0.3, z: 0.27 }), block('bronze', 2.62, 2.66, [0.58, 0.05], [0.58, 0.05], { x: -0.3, z: 0.25 }), block('bronze', 2.9, 3.1, [0.14, 0.12], [0.2, 0.08], { x: -0.3, z: 0.24 })], { right: [0.29, 1.12, 0.24] }),
    'vine stick': row([block('wood', 0.5, 1.2, [0.03, 0.03], [0.035, 0.035], { x: -0.3, z: 0.2, dz: 0.12 })], { right: [0.29, 0.98, 0.27] }),
    'tray on the head': row([block('undyed', 1.73, 1.77, [0.2, 0.2], [0.16, 0.16]), block('wood', 1.77, 1.82, [0.62, 0.44], [0.66, 0.48]), block('straw', 1.81, 1.9, [0.5, 0.34], [0.4, 0.22])], { left: [0.3, 1.77, 0.08] }),
    bundle: row([block('trim', 0.94, 1.14, [0.18, 0.44], [0.2, 0.4], { x: 0.3, z: 0.1, fold: 0.6 })], { left: [0.29, 0.95, 0.28] }),
    staff: row([block('wood', 0, 1.62, [0.035, 0.035], [0.03, 0.03], { x: -0.3, z: 0.26 }), block('wood', 1.6, 1.72, [0.03, 0.05], [0.03, 0.16], { x: -0.3, z: 0.26, dz: 0.05 })], { right: [0.29, 1.14, 0.26] }),
    sword: row([block('leather', 0.42, 0.95, [0.045, 0.08], [0.05, 0.09], { x: 0.27, z: -0.06, dz: 0.06 }), block('bronze', 0.95, 1.08, [0.05, 0.05], [0.04, 0.04], { x: 0.27 })]),
    rods: row([block('wood', 0.86, 1.86, [0.09, 0.09], [0.09, 0.09], { x: 0.25, z: 0.26, dz: -0.24 }), block('red', 1.1, 1.14, [0.11, 0.11], [0.11, 0.11], { x: 0.25, z: 0.2 }), block('red', 1.5, 1.54, [0.11, 0.11], [0.11, 0.11], { x: 0.25, z: 0.1 })], { left: [0.25, 0.97, 0.25] }),
    'writing tablet': row([block('wood', 0.99, 1.19, [0.17, 0.05], [0.17, 0.05], { x: 0.1, z: 0.32, dz: 0.08 })], { left: [0.17, 1.02, 0.31], right: [0.02, 1.1, 0.31] }),
    // held in both hands and swung with the arms (roles 9 and 10 of render/crowd.js)
    hoe: row([block('wood', 0.02, 0.98, [0.035, 0.035], [0.035, 0.035], { x: -0.22, z: 0.6, dz: -0.72, move: 'armR' }), block('iron', -0.04, 0.07, [0.17, 0.2], [0.13, 0.05], { x: -0.22, z: 0.5, dz: 0.08, move: 'armR' })], { left: [0.24, 0.95, 0.24], right: [0.24, 0.95, 0.24] }),
    // a bundle of pitch pine, held up before one; its light is that of render/crowd.js `_buildGlow`
    torch: row([block('wood', 0.98, 1.66, [0.04, 0.04], [0.07, 0.07], { x: 0.27, z: 0.36, dz: 0.06 }), block('leather', 1.6, 1.7, [0.085, 0.085], [0.1, 0.1], { x: 0.27, z: 0.42 }), block('lamp', 1.69, 1.92, [0.1, 0.1], [0.03, 0.03], { x: 0.27, z: 0.42 })], { left: [0.27, 1.2, 0.37] }),
    // for processions (world/processions.js)
    'double pipe': row([block('wood', 1.2, 1.52, [0.032, 0.032], [0.02, 0.02], { x: 0.1, z: 0.5, dx: -0.09, dz: -0.38 }), block('wood', 1.2, 1.52, [0.032, 0.032], [0.02, 0.02], { x: -0.1, z: 0.5, dx: 0.09, dz: -0.38 })], { left: [0.08, 1.3, 0.36], right: [0.08, 1.3, 0.36] }),
    /** Held by the bearer in front on its left (`BIER` in world/processions.js): the frame, its cover, the dead under white cloth and the face, feet first. */
    bier: row([block('wood', 1.44, 1.52, [0.8, 2.5], [0.8, 2.5], { x: -0.5, z: -1.05 }), block('red', 1.52, 1.66, [0.76, 2.2], [0.7, 2.1], { x: -0.5, z: -1.05, fold: 0.3 }), block('white', 1.66, 1.88, [0.46, 1.6], [0.34, 1.4], { x: -0.5, z: -0.9, fold: 0.6 }), block('skin', 1.7, 1.93, [0.21, 0.26], [0.17, 0.2], { x: -0.5, z: -1.86 })], { right: [0.16, 1.44, 0.2] }),
    'bier pole': row([block('wood', 1.42, 1.48, [0.07, 0.5], [0.07, 0.5], { z: 0.02 })], { left: [0.08, 1.42, 0.22] }),
    'incense box': row([block('bronze', 0.98, 1.1, [0.24, 0.16], [0.24, 0.16], { z: 0.32 }), block('bronze', 1.1, 1.13, [0.27, 0.19], [0.23, 0.15], { z: 0.32 })], { left: [0.14, 1.03, 0.31], right: [0.14, 1.03, 0.31] }),
    dish: row([block('bronze', 1.0, 1.04, [0.18, 0.18], [0.36, 0.36], { z: 0.34 }), block('straw', 1.035, 1.08, [0.28, 0.28], [0.12, 0.12], { z: 0.34 })], { left: [0.17, 1.02, 0.32], right: [0.17, 1.02, 0.32] }),
    axe: row([block('wood', 1.0, 1.72, [0.035, 0.035], [0.035, 0.035], { x: -0.26, z: 0.3, dz: -0.42 }), block('iron', 1.56, 1.76, [0.03, 0.3], [0.03, 0.12], { x: -0.26, z: -0.13, dz: 0.02 })], { right: [0.25, 1.1, 0.24] }),
    /** A street seller's tray, on a strap round the neck; what is on it has the colour of the trim. */
    'pedlar tray': row([block('wood', 0.97, 1.02, [0.58, 0.36], [0.62, 0.4], { z: 0.37 }), block('trim', 1.015, 1.1, [0.5, 0.29], [0.4, 0.19], { z: 0.37 }), ...[1, -1].map((s) => block('leather', 1.0, 1.44, [0.03, 0.03], [0.03, 0.03], { x: 0.24 * s, dx: -0.14 * s, z: 0.24, dz: -0.17 }))], { left: [0.3, 1.0, 0.33], right: [0.3, 1.0, 0.33] }),
    /** A litter (lectica) round whoever sits in it (`in a litter`): the couch, its cushion, the roof and the curtain drawn round the head of the couch. */
    litter: row([block('wood', 0.68, 0.96, [0.82, 2.1], [0.86, 2.14]), block('trim', 0.95, 1.03, [0.78, 2.0], [0.74, 1.96]), block('trim', 1.95, 2.13, [0.94, 2.24], [0.66, 1.9], { fold: 0.2 }), block('trim', 0.98, 1.96, [0.84, 0.86], [0.82, 0.84], { z: -0.6, fold: 0.9 })], { left: [0.14, 1.17, 0.28], right: [0.2, 1.16, 0.34] }),
    'litter pole': row([block('wood', 1.42, 1.49, [0.07, 1.16], [0.07, 1.16], { x: 0.17 })], { left: [0.19, 1.42, 0.25] }),
    /** For children at play (world/play.js): three nuts and one on top, before one who sits on the ground; the other half of a hoop, and the stick that drives it. */
    nuts: row([...[[0.05, 0.8], [-0.05, 0.8], [0, 0.88]].map(([x, z]) => block('load', 0.82, 0.89, [0.06, 0.06], [0.07, 0.07], { x, z })), block('load', 0.89, 0.96, [0.07, 0.07], [0.05, 0.05], { z: 0.83 })], { left: [0.18, 0.96, 0.26], right: [0.08, 1.0, 0.42] }),
    hoop: row([HOOP.corner(-1, 1), HOOP.corner(1, -1), HOOP.corner(1, 1), block('wood', 0.86, 0.9, [0.025, 0.42], [0.025, 0.42], { x: -0.2, z: 0.42 })], { right: [0.2, 0.92, 0.24] }),
    /** A plank of a ship on the shoulder, the wreck painted on it: sea, hull and sail (world/streetscenes.js). */
    'wreck board': row([block('wood', 0.98, 1.86, [0.42, 0.035], [0.36, 0.035], { x: -0.3, z: 0.2, dz: -0.1 }), block('green', 1.12, 1.34, [0.33, 0.012], [0.33, 0.012], { x: -0.3, z: 0.215, dz: -0.028 }), block('shoe', 1.32, 1.42, [0.1, 0.012], [0.24, 0.012], { x: -0.3, z: 0.192, dz: -0.012 }), block('white', 1.44, 1.7, [0.2, 0.012], [0.06, 0.012], { x: -0.28, z: 0.178, dz: -0.03 })], { right: [0.28, 1.02, 0.24] }),
    // for the drill ground (world/drill.js): the shield before the body, over the head and on either side; a wooden sword that goes with the arm, and a wicker shield
    'shield before': row([block('red', 0.52, 1.6, [0.66, 0.07], [0.66, 0.07], { x: 0.05, z: 0.36 }), block('bronze', 0.98, 1.14, [0.17, 0.06], [0.17, 0.06], { x: 0.05, z: 0.41 }), block('wood', 0.02, 2.02, [0.035, 0.035], [0.03, 0.03], { x: -0.36, z: 0.24 }), block('iron', 2.0, 2.24, [0.06, 0.03], [0.01, 0.01], { x: -0.36, z: 0.24 })], { left: [0.08, 1.08, 0.29], right: [0.33, 1.1, 0.24] }),
    'shield overhead': row([block('red', 1.86, 1.93, [0.72, 1.04], [0.72, 1.04], { z: 0.3 }), block('bronze', 1.93, 1.99, [0.17, 0.17], [0.13, 0.13], { z: 0.3 }), block('bronze', 1.925, 1.945, [0.03, 0.98], [0.03, 0.98], { z: 0.3 })], { left: [0.22, 1.86, 0.1], right: [0.22, 1.86, 0.1] }),
    'shield to the right': row([block('red', 0.52, 1.6, [0.07, 0.72], [0.07, 0.72], { x: -0.38, z: 0.08 }), block('bronze', 0.98, 1.14, [0.06, 0.17], [0.06, 0.17], { x: -0.43, z: 0.08 })], { right: [0.28, 1.06, 0.12] }),
    'shield to the left': row([block('red', 0.52, 1.6, [0.07, 0.72], [0.07, 0.72], { x: 0.38, z: 0.08 }), block('bronze', 0.98, 1.14, [0.06, 0.17], [0.06, 0.17], { x: 0.43, z: 0.08 })], { left: [0.28, 1.06, 0.12] }),
    'wooden sword': row([block('straw', 0.66, 1.36, [0.5, 0.06], [0.5, 0.06], { x: 0.16, z: 0.36 }), block('wood', 0.86, 1.02, [0.1, 0.05], [0.1, 0.05], { x: 0.16, z: 0.4 }), block('wood', 0.28, 0.86, [0.035, 0.05], [0.045, 0.06], { x: -0.27, z: 0.36, dz: -0.36, move: 'armR' })], { left: [0.16, 1.0, 0.3] }),
    /** The hands of a rower; the oar is the boat's, and so are the paddles further down. */
    oar: row([], { left: [0.1, 1.16, 0.36], right: [0.1, 1.16, 0.36] }),
    // tools and goods of the shops (world/trades.js), held by who is at a task of render/tasks.js: `armR` goes with the forearm, `handR` stays upright in the hand
    ...(() => {
      const L = (o) => Object.assign({ x: 0.27, move: 'handL' }, o), R = (o) => Object.assign({ x: -0.27, move: 'handR' }, o), A = (o) => Object.assign({ x: -0.26, move: 'armR' }, o);
      const hammer = (head) => [block('wood', 0.66, 0.85, [0.03, 0.03], [0.03, 0.03], A({ z: 0.27, dz: -0.28 })), block(head, 0.6, 0.72, [0.07, 0.16], [0.07, 0.16], A({ z: 0.27 }))];
      return {
        hammer: row(hammer('iron')),
        knife: row([block('wood', 0.74, 0.86, [0.03, 0.035], [0.03, 0.035], A()), block('iron', 0.54, 0.75, [0.015, 0.1], [0.015, 0.08], A({ z: 0.03 }))]),
        ladle: row([block('bronze', 0.52, 0.88, [0.02, 0.02], [0.02, 0.02], R()), block('bronze', 0.46, 0.53, [0.07, 0.07], [0.1, 0.1], R())]),
        'jug and cup': row([block('bronze', 0.72, 0.87, [0.09, 0.09], [0.14, 0.14], R()), block('bronze', 0.87, 0.97, [0.07, 0.07], [0.09, 0.1], R()), block('clay', 0.8, 0.9, [0.05, 0.05], [0.09, 0.09], L())]),
        'wiping cloth': row([block('undyed', 0.76, 0.82, [0.2, 0.15], [0.16, 0.12], R({ fold: 0.5 }))]),
        'cloth to fold': row([block('trim', 0.56, 0.85, [0.24, 0.04], [0.22, 0.05], L({ x: 0.2, fold: 0.6 })), block('trim', 0.56, 0.85, [0.24, 0.04], [0.22, 0.05], R({ x: -0.2, fold: 0.6 }))]),
        scales: row([block('bronze', 0.73, 0.86, [0.012, 0.012], [0.012, 0.012], R()), block('bronze', 0.71, 0.735, [0.42, 0.02], [0.42, 0.02], R()), ...[0.19, -0.19].map((x) => block('bronze', 0.52, 0.71, [0.13, 0.13], [0.01, 0.01], R({ x: x - 0.27 })))]),
        'shoe and hammer': row([block('leather', 0.8, 0.88, [0.085, 0.25], [0.07, 0.13], L({ dz: -0.05 })), ...hammer('iron')]),
        'mallet and chisel': row([block('iron', 0.62, 0.92, [0.02, 0.03], [0.028, 0.028], { x: 0.27, move: 'armL' }), ...hammer('wood')]),
        'stirring pole': row([block('wood', 0.1, 1.2, [0.04, 0.04], [0.04, 0.04], R({ z: 0.24, dz: -0.36 }))]),
        plane: row([block('wood', 0.77, 0.85, [0.08, 0.32], [0.08, 0.32], R({ x: -0.21 })), block('iron', 0.84, 0.9, [0.05, 0.03], [0.05, 0.03], R({ x: -0.21, dz: -0.03 }))]),
        'open scroll': row([block('white', 0.72, 0.96, [0.34, 0.012], [0.34, 0.012], L({ x: 0.1 })), block('undyed', 0.7, 0.98, [0.045, 0.045], [0.045, 0.045], L()), block('undyed', 0.7, 0.98, [0.045, 0.045], [0.045, 0.045], R())]),
        pot: row([block('clay', 0.8, 0.94, [0.1, 0.1], [0.21, 0.21], L()), block('clay', 0.94, 1.03, [0.21, 0.21], [0.1, 0.1], L()), block('clay', 1.03, 1.06, [0.13, 0.13], [0.13, 0.13], L())]),
        dough: row([block('undyed', 0.955, 1.05, [0.3, 0.24], [0.2, 0.15], { z: 0.42 })]), // it lies on the counter
        bowl: row([block('clay', 0.81, 0.89, [0.07, 0.07], [0.16, 0.16], L())]),
        garland: row([block('green', 0.72, 0.83, [0.24, 0.07], [0.24, 0.07], L({ x: 0.2 })), block('trim', 0.74, 0.85, [0.07, 0.09], [0.07, 0.09], L({ x: 0.2 })), block('green', 0.72, 0.83, [0.24, 0.07], [0.24, 0.07], R({ x: -0.2 })), block('trim', 0.74, 0.85, [0.07, 0.09], [0.07, 0.09], R({ x: -0.2 }))]),
      };
    })(),
    // the hands of who sits with a paddle at that side: the upper one on its head, the other lower down the shaft
    'paddle to the right': row([], { left: [-0.18, 1.4, 0.36], right: [0.42, 1.15, 0.36] }),
    'paddle to the left': row([], { left: [0.42, 1.15, 0.36], right: [-0.18, 1.4, 0.36] }),
    // the right hand on the paddle that steers, close beside one who sits at the stern; the left is free
    'steering paddle': row([], { right: [0.46, 1.0, 0.06] }),
    // drawn into the flat figures only, whose picture is 2 m high (render/crowd.js)
    'short standard': row([block('wood', 0.3, 1.98, [0.05, 0.05], [0.05, 0.05], { x: -0.3, z: 0.24 }), block('red', 1.3, 1.92, [0.5, 0.03], [0.5, 0.03], { x: -0.3, z: 0.27 }), block('bronze', 1.92, 1.97, [0.58, 0.05], [0.58, 0.05], { x: -0.3, z: 0.25 })], { right: [0.29, 1.12, 0.24] }),
  };

  /** Garments and heads that only women have: their faces and their hair are painted as such (render/skins.js). */
  const WOMEN = new Set(['long dress', 'stola and mantle', 'dress and shawl', 'dress and apron', 'two-coloured dress', "woman's towel", 'hair in a bun', 'waved hair', 'veil', 'headscarf', 'high braids', 'ponytail', 'bridal veil', 'loose hair']);

  // ---- the figure --------------------------------------------------------------------------------------------------
  const COUNT = SLOTS.garment + SLOTS.head + SLOTS.hand;

  /** The outline of a block from above, as shares of its width and depth: eight corners, or four. */
  const ringOf = (s) => (BROAD.has(s) ? [[0.5, -0.25], [0.5, 0.25], [0.25, 0.5], [-0.25, 0.5], [-0.5, 0.25], [-0.5, -0.25], [-0.25, -0.5], [0.25, -0.5]] : [[0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5]]);

  /** The figure as indexed arrays: corners of a unit block (x, z -0.5 to 0.5, y 0 to 1; BEND at an elbow), normals, the slot of each and how far round its block it is, 0 to 1. */
  function figure() {
    const pos = [], nrm = [], slot = [], around = [], index = [];
    const quad = (s, n, c, share) => {
      const i = slot.length;
      for (const v of c) { pos.push(v[0], v[1], v[2]); nrm.push(n[0], n[1], n[2]); slot.push(s); }
      around.push(...(share || c.map(() => 0)));
      for (let k = 1; k < c.length - 1; k++) index.push(i, i + k, i + k + 1);
    };
    for (let s = 0; s < COUNT; s++) {
      const ring = ringOf(s), parts = ARMS.has(s) ? [[0, BEND[0]], [BEND[1], 1]] : [[0, 1]];
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length], n = [b[1] - a[1], 0, a[0] - b[0]], l = Math.hypot(n[0], n[2]);
        for (const [y0, y1] of parts) quad(s, [n[0] / l, 0, n[2] / l], [[b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]], [i + 1, i, i, i + 1].map((k) => k / ring.length));
      });
      quad(s, [0, 1, 0], ring.slice().reverse().map((a) => [a[0], 1, a[1]]));
      if (!BROAD.has(s) || s === CROWN) quad(s, [0, -1, 0], ring.map((a) => [a[0], 0, a[1]])); // the drums of the body are open below: nobody sees in
    }
    return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), slot: new Float32Array(slot), around: new Float32Array(around), index: new Uint16Array(index), count: slot.length };
  }

  const rows = [GARMENTS, HEADS, HANDS].map((t) => Object.values(t)), rowNames = [GARMENTS, HEADS, HANDS].flatMap((t) => Object.keys(t));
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
      at(SLOTS.garment * 4 + 1, [WOMEN.has(rowNames[j]) ? 1 : 0, 0, 0, 0]);
      at(SLOTS.garment * 4 + 2, r.o.bends);
    });
    texture = new THREE.DataTexture(data, WIDTH, all.length, THREE.RGBAFormat, THREE.FloatType);
    texture.needsUpdate = true;
    return texture;
  }

  Rome.garments = { figure, table, FIRST, SLOTS, COLOURS, FIXED, SKIN, HAIR, WOOL, MARKS, ringOf, SWING, BONE, held, WOMEN, GARMENTS, HEADS, HANDS };
})(window.Rome);
