/**
 * The painted emblems of the ways in to the games (ui/gamesgate.js): a medallion with a gold rim, and on it a gladiator's
 * helmet before crossed swords, a race horse before a chariot wheel, the two masks of the stage, a pair of dice,
 * a dagger in a wreath of laurel for a moment of history (ui/ides-gate.js), and a framed picture for a painting (ecs/systems/paintings.js). The other icons are flat
 * glyphs (render/icons.js), which draws these too. An emblem is a list of layers, painted one over the other on a 64 by 64 grid:
 * [colour, SVG path, place, line width]. The colour is a key of the palette without its `icon`. `place` is [x, y, scale, degrees] of the
 * path's origin, if it is not drawn in the grid itself. With a line width the path is drawn as a line instead of filled.
 */
(function (Rome) {
  'use strict';

  const GRID = 64;
  const dot = (x, y, r, ry = r, turn = 0) => {
    const a = (turn * Math.PI) / 180, dx = r * Math.cos(a), dy = r * Math.sin(a);
    return `M${x - dx} ${y - dy}A${r} ${ry} ${turn} 1 0 ${x + dx} ${y + dy}A${r} ${ry} ${turn} 1 0 ${x - dx} ${y - dy}z`;
  };

  /** A short sword, its point up, about the origin. */
  const sword = (deg) => [
    ['Steel', 'M-3.4 9V-23L0-29.5 3.4-23V9z', [32, 33, 1, deg]],
    ['SteelDark', 'M0 9V-29.5L3.4-23V9z', [32, 33, 1, deg]],
    ['Gold', 'M-7 11H7v3.4H-7zM-1.9 14.4h3.8v5h-3.8z' + dot(0, 21.5, 2.9), [32, 33, 1, deg]],
  ];

  /** A mask of the stage, about the origin: its skin, its hair, its eyes and mouth. */
  const mask = (at, skin, shade, hair, eyes, mouth) => [
    [hair, [[-11.5, -5], [-11.5, -10], [-7.5, -13.5], [-2.6, -15.2], [2.6, -15.2], [7.5, -13.5], [11.5, -10], [11.5, -5]].map(([x, y]) => dot(x, y, 3.6)).join(''), at],
    [skin, 'M-11-10C-7-13 7-13 11-10V2C11 10 6 16 0 16S-11 10-11 2z', at],
    [shade, 'M4-12C7-11.7 9.5-11 11-10V2C11 10 6 16 0 16 5 12 7 6 6-1 5.6-5 5-9 4-12z', at],
    ['Ink', eyes, at],
    ['Ink', mouth, at],
  ];

  /** A die that stands on a corner, about the origin. `pips` are those of its top, its left and its right side, each [across, along] from -1 to 1. */
  const die = (at, pips) => {
    const [top, left, right] = pips;
    return [
      ['Ivory', 'M0-15 13-7.5 0 0-13-7.5z', at],
      ['IvoryMid', 'M-13-7.5 0 0V15L-13 7.5z', at],
      ['IvoryDark', 'M13-7.5 0 0V15L13 7.5z', at],
      ['Ink', top.map(([a, b]) => dot(4.1 * (a - b), -7.5 + 2.4 * (a + b), 2.1, 1.25)).join('')
        + left.map(([a, b]) => dot(-6.5 + 3.9 * a, 3.75 + 2.25 * a + 4.4 * b, 1.35, 2, -14)).join('')
        + right.map(([a, b]) => dot(6.5 + 3.9 * a, 3.75 - 2.25 * a + 4.4 * b, 1.35, 2, 14)).join(''), at],
    ];
  };
  const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };

  const spokes = [0, 45, 90, 135].map((a) => ['GoldDark', 'M-1.7-23H1.7V23H-1.7z', [32, 32, 1, a]]);

  /** Two branches of laurel, open at the top: a leaf outside and a leaf inside at each step. */
  const laurel = [-1, 1].flatMap((side) => [
    ['GoldDark', side < 0 ? 'M31 54A22 22 0 0 1 17 16' : 'M33 54A22 22 0 0 0 47 16', null, 1.8],
    ['GoldLight', [0, 1, 2, 3, 4, 5].map((i) => {
      const a = ((168 - i * 23) * Math.PI) / 180, at = (r) => [32 + side * r * Math.sin(a), 33 - r * Math.cos(a)], lean = side * (78 - i * 23);
      return dot(...at(24.5), 5, 2.2, lean - 22 * side) + dot(...at(18), 4.4, 2, lean + 22 * side);
    }).join('')],
  ]);

  const ART = {
    games: [
      ...sword(50), ...sword(-50),
      ['Crest', 'M32 6.5c6.5 0 10.5 5 11 11.5L39 22c-1-4.5-3.5-6-7-6s-6 1.5-7 6l-4-4C21.5 11.5 25.5 6.5 32 6.5z'],
      ['Gold', 'M19.5 34C19 23 24 15.5 32 15.5S45 23 44.5 34z'],
      ['Gold', 'M20.5 34h23v8c0 7.5-5 12.5-11.5 15.5C25.5 54.5 20.5 49.5 20.5 42z'],
      ['GoldDark', 'M34 15.7C41 17 45 24 44.5 34H43.5v8c0 7.5-5 12.5-11.5 15.5 4-6 5-14 4.5-23C36.3 27 35.5 21 34 15.7z'],
      ['GoldLight', 'M12.5 34.5C17 30.5 24 29 32 29s15 1.5 19.5 5.5L49 38.5c-4-2.5-10-3.7-17-3.7s-13 1.2-17 3.7z'],
      ['Ink', dot(26.3, 41, 4.1) + dot(37.7, 41, 4.1) + 'M27.5 48.3h2.2v3.6h-2.2zM34.3 48.3h2.2v3.6h-2.2z'],
      ['GoldLight', 'M26.3 36.9v8.2M22.2 41h8.2M37.7 36.9v8.2M33.6 41h8.2', null, 1.1],
      ['GoldLight', 'M30.9 15.5h2.2V29h-2.2zM30.9 35h2.2v22l-1.1.5-1.1-.5z'],
    ],
    races: [
      ['GoldDark', dot(32, 32, 20.5), null, 3.4],
      ...spokes,
      ['Crest', 'M35.5 14C31.5 6.5 37 3.5 44 6c-3 1-4 3.5-3.5 8z'],
      ['Ivory', 'M36 9.5 39 15C47 18.5 51.5 28 51.5 39.5V55C45 59.5 34 60 27 56.5 27 49.5 31.5 45.5 31 40.5 28.5 41.8 26 41 23.8 42 21.5 45.5 18 46 15.5 44 13 42 12.8 38.5 15 35.5L23.5 21.5C25.5 18 29 15.8 33 14.8z'],
      ['IvoryMid', 'M31 40.5C36 38 37 33 36.5 29 40 36 39 46 33.5 58.3 31 58 29 57.5 27 56.5 27 49.5 31.5 45.5 31 40.5z'],
      ['Mane', 'M37 11.5 39 15C47 18.5 52.5 28 52.5 39.5V54.4C50 56 47.5 57 45 57.7 48 52 47 48 44.5 45.5 47 43 46 38.5 42.8 36.5 44.5 33.5 43 29.5 39.5 28 40.5 24.5 38.5 21 35 19.5 36 17 36.5 14 37 11.5z'],
      ['Crest', 'M33.5 15.5C33 24 31 32 27 40.5M18 31C21 32 24.5 35 25.5 40M27.5 40.5C32 46 38 49.5 47 50', null, 1.9],
      ['Gold', dot(27, 40.3, 2.2) + dot(32.8, 21.5, 1.9)],
      ['Ink', dot(26.4, 24.8, 1.9, 1.5, -35) + dot(17.3, 38.6, 1.3, 1.1, -50) + 'M14.8 42.6c2 .6 3.7.3 5-.9l.7 1c-1.5 1.7-3.5 2.1-5.2 1.3z'],
    ],
    shows: [
      ...mask([41.5, 27, 0.98, 12], 'Gold', 'GoldDark', 'Mane', 'M-8.5-1.5C-7-4.5-4-5.8-1.5-5.8-1.8-2.5-5-.3-8.5-1.5zM8.5-1.5C7-4.5 4-5.8 1.5-5.8 1.8-2.5 5-.3 8.5-1.5z', 'M-6.5 11.5C-6.5 5.5-3.5 3 0 3S6.5 5.5 6.5 11.5C3 9-3 9-6.5 11.5z'),
      ...mask([23.5, 35.5, 1.08, -10], 'Ivory', 'IvoryMid', 'Crest', 'M-8.5-2C-7.5-6-2.8-6-1.6-2-3.8-3.4-6.3-3.4-8.5-2zM8.5-2C7.5-6 2.8-6 1.6-2 3.8-3.4 6.3-3.4 8.5-2z', 'M-8.5 3C-3.5 5 3.5 5 8.5 3 8 10 4.5 13 0 13S-8 10-8.5 3z'),
    ],
    painting: [
      ['Gold', 'M20 16 32 7.5 44 16', null, 1.7],
      ['Gold', dot(32, 7.8, 2.1)],
      ['Gold', 'M9.5 15H54.5V51H9.5z'],
      ['GoldLight', 'M9.5 15H54.5L49.5 20H14.5V46L9.5 51z'],
      ['GoldDark', 'M54.5 15V51H9.5L14.5 46H49.5V20z'],
      ['Dice', 'M14.5 20H49.5V46H14.5z'],
      ['GoldLight', dot(43, 26, 3)],
      ['Painting', 'M14.5 37 21 32 28 36 37 30.5 49.5 37.5V46H14.5z'],
      ['Mane', 'M14.5 41.5C24 39 40 39 49.5 41.5V46H14.5z'],
      ['Ivory', 'M18.5 31 27 25.5 35.5 31zM19.5 32h15v1.8h-15zM20.3 33.8h2.4V41h-2.4zM25.8 33.8h2.4V41h-2.4zM31.3 33.8h2.4V41h-2.4z'],
    ],
    history: [
      ...laurel,
      ...sword(180),
    ],
    dice: [
      ...die([43, 23.5, 0.92, 14], [PIPS[2], PIPS[3], PIPS[1]]),
      ...die([24.5, 37.5, 1.2, -7], [PIPS[5], PIPS[6], PIPS[3]]),
    ],
  };

  const paths = new Map(); // SVG path to Path2D
  const path = (d) => { if (!paths.has(d)) paths.set(d, new Path2D(d)); return paths.get(d); };
  const css = (key) => '#' + Rome.palette['icon' + key].toString(16).padStart(6, '0');

  /** Paints the emblem alone, `size` wide with its middle at (x, y): first a dark edge round all of it, then the layers. */
  function paint(g, key, x, y, size) {
    const s = size / GRID;
    for (const edge of [true, false]) {
      for (const [colour, d, at, line] of ART[key]) {
        g.save();
        g.translate(x - size / 2, y - size / 2);
        g.scale(s, s);
        if (at) { g.translate(at[0], at[1]); g.rotate(((at[3] || 0) * Math.PI) / 180); g.scale(at[2], at[2]); }
        g.lineJoin = 'round';
        if (edge) { g.strokeStyle = css('Ink'); g.lineWidth = (line || 0) + 3; g.stroke(path(d)); } else if (line) { g.strokeStyle = css(colour); g.lineWidth = line; g.stroke(path(d)); } else { g.fillStyle = css(colour); g.fill(path(d)); }
        g.restore();
      }
    }
  }

  /** Paints the medallion of radius `r` round (x, y) with the emblem on it. */
  function medallion(g, key, x, y, r) {
    const disc = (radius, fill) => { g.beginPath(); g.arc(x, y, radius, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); };
    const gold = g.createLinearGradient(x - r * 0.7, y - r, x + r * 0.7, y + r);
    gold.addColorStop(0, css('GoldLight')); gold.addColorStop(0.45, css('Gold')); gold.addColorStop(1, css('GoldDark'));
    disc(r, css('Ink'));
    disc(r * 0.95, gold);
    disc(r * 0.84, css('Ink'));
    const field = g.createRadialGradient(x - r * 0.2, y - r * 0.35, 0, x, y, r * 0.82);
    disc(r * 0.8, css(key[0].toUpperCase() + key.slice(1)));
    field.addColorStop(0, 'rgba(255,255,255,0.3)'); field.addColorStop(0.55, 'rgba(255,255,255,0)'); field.addColorStop(1, 'rgba(0,0,0,0.42)');
    disc(r * 0.8, field);
    paint(g, key, x, y, r * 1.72);
  }

  Rome.emblems = { has: (key) => Object.hasOwn(ART, key), paint, medallion };
})(window.Rome);
