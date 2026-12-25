/**
 * MapStyle: how the editor's map draws each kind of record. The map
 * (mapview.js) and its legend (legend.js) both draw through this file, so the
 * legend always shows what the map shows. Change a colour, a dash or a symbol
 * here and both follow.
 *
 * A polygon or line kind has `layers(rec, selected, scale)`: the fills and
 * strokes laid on its path, bottom first. A point kind has
 * `marker(rec, selected)`. `vary` names the field whose value changes the
 * look, and the legend shows one row for each distinct look. `grade` says
 * which part takes the colour of the record's evidence grade.
 */
(function (Rome) {
  'use strict';

  const X = Rome.schema;
  const { GRADES, UNGRADED_COLOR, KINDS } = X;

  const COLORS = {
    paper: '#e9e4d6',
    ground: '#f6f2e7',
    bounds: '#6f6850',
    grid: 'rgba(111, 104, 80, 0.25)',
    water: '#6fa3c4',
    waterText: '#1d3b4f',
    aqueduct: '#8a4b2a',
    aqueductText: '#4a2f1c',
    wall: '#3b3630',
    fragment: '#7a5ea8',
    landmarkRing: '#fff',
    selected: '#111',
    text: '#222',
    origin: '#9a3b2e',
    planned: '#c0271a', // a landmark without a model yet
    density: { high: '#c0392b', medium: '#d9a21b', low: '#4f9a52' },
    neighbourhood: '#8a5a3c', // ordinary quarters (S14): brick brown
    patrician: '#7a4a8c', // the quarters of the rich (K10): imperial purple
    industrial: '#5f7f86', // warehouses and trades (S15): slate blue
  };
  const C = COLORS;
  /** Half the side of a corner handle, in pixels. */
  const HANDLE = 5;

  const gradeColor = (rec) => (GRADES[rec.grade] ? GRADES[rec.grade].color : UNGRADED_COLOR);
  /** A landmark that has a size but no model yet. */
  const isPlanned = (rec) => Array.isArray(rec.planned) && !Rome.models.get(rec.modelId);
  const outline = (rec, sel) => ({ stroke: sel ? C.selected : gradeColor(rec), width: sel ? 2.5 : 1.2 });
  /** Dashes of water that was covered or gone by the plan's date. */
  const waterDash = (rec) => (rec.state === 'open' ? null : [6, 4]);

  const STYLES = {
    footprints: {
      grade: 'fill and outline',
      layers: (rec, sel) => [{ fill: gradeColor(rec), alpha: 0.3 }, outline(rec, sel)],
    },
    streets: {
      grade: 'line',
      layers: (rec, sel, scale) => [
        rec.kind === 'iter' ? { stroke: gradeColor(rec), alpha: 0.7, width: 1.5, dash: [6, 5] } // a route through a square: no road is seen
          : { stroke: gradeColor(rec), alpha: 0.55, width: Math.max((rec.width || 0) * scale, 2) },
      ].concat(sel ? [{ stroke: C.selected, width: 1.5 }] : []),
    },
    landmarks: {
      grade: 'fill',
      note: 'The tick shows which way it faces.',
      sample: { headingDeg: 45 },
      marker: (rec, sel) => ({
        shape: 'circle', heading: rec.headingDeg, fill: isPlanned(rec) ? C.planned : gradeColor(rec),
        stroke: sel ? C.selected : C.landmarkRing, width: sel ? 2.5 : 1.2,
      }),
    },
    fragments: {
      note: 'Outline of a group of marble plan fragments.',
      layers: (rec, sel) => [{ stroke: sel ? C.selected : C.fragment, width: sel ? 2.5 : 1.2, dash: [5, 4] }],
    },
    // Water is blue whatever its grade. Water that was covered or gone by
    // the plan's date is dashed and faint.
    waters: {
      grade: 'outline',
      vary: { field: 'state', options: X.WATER_STATES },
      layers: (rec, sel) => [
        { fill: C.water, alpha: rec.state === 'open' ? 0.75 : 0.25 },
        Object.assign(outline(rec, sel), { dash: waterDash(rec) }),
      ],
    },
    watercourses: {
      grade: 'centre line',
      vary: { field: 'state', options: X.WATER_STATES },
      layers: (rec, sel, scale) => [
        { stroke: C.water, width: Math.max((rec.width || 0) * scale, 3), dash: waterDash(rec) },
        { stroke: sel ? C.selected : gradeColor(rec), width: sel ? 2 : 1, dash: waterDash(rec) },
      ],
    },
    // Aqueducts: a solid line above ground, dashed underground, on a casing
    // in the colour of the evidence grade.
    aqueducts: {
      grade: 'casing',
      vary: {
        field: 'structure', options: X.AQUEDUCT_STRUCTURES,
        labels: { arcade: 'on arches', substruction: 'on a solid wall', underground: 'underground' },
      },
      layers: (rec, sel, scale) => {
        const wide = Math.max((rec.width || 0) * scale, 2);
        return [
          { stroke: sel ? C.selected : gradeColor(rec), width: wide + (sel ? 4 : 2.5) },
          { stroke: C.aqueduct, width: wide, dash: rec.structure === 'underground' ? [7, 5] : null },
        ];
      },
    },
    // City walls: a dark line on a band of the grade colour. Solid where the
    // wall stands, long dashes where it is absorbed, dots where gone.
    walls: {
      grade: 'band',
      vary: { field: 'state', options: X.WALL_STATES },
      layers: (rec, sel, scale) => {
        const wide = Math.max((rec.width || 0) * scale, 2.5);
        const dash = rec.state === 'absorbed' ? [10, 4] : rec.state === 'gone' ? [2, 5] : null;
        return [
          { stroke: sel ? C.selected : gradeColor(rec), width: wide + (sel ? 4 : 3) },
          { stroke: C.wall, width: wide, dash },
        ];
      },
    },
    // Gates: a square across the wall line.
    gates: {
      grade: 'fill',
      marker: (rec, sel) => ({
        shape: 'square', fill: gradeColor(rec), stroke: sel ? C.selected : C.wall, width: sel ? 2.5 : 1.5,
      }),
    },
    // Fill overrides: a small square in the grade colour (always D), outlined in the wall colour.
    fills: {
      grade: 'fill',
      vary: { field: 'kit', options: X.FILL_KITS },
      marker: (rec, sel) => ({
        shape: 'square', fill: gradeColor(rec), stroke: sel ? C.selected : C.fragment, width: sel ? 2.5 : 1.2,
      }),
    },
    // Named statues: a small circle in the grade colour.
    statues: {
      grade: 'fill',
      vary: { field: 'statueType', options: X.STATUE_TYPES },
      marker: (rec, sel) => ({
        shape: 'circle', fill: gradeColor(rec), stroke: sel ? C.selected : C.wall, width: sel ? 2.5 : 1.2,
      }),
    },
    // Props set down by hand: small, there can be thousands; no grade.
    props: {
      marker: (rec, sel) => ({ shape: 'square', fill: sel ? C.selected : C.aqueduct, stroke: C.landmarkRing, width: 0.8 }),
    },
    // Fences drawn in the builder: a thin line; no grade.
    fences: {
      layers: (rec, sel) => [{ stroke: sel ? C.selected : C.wall, width: sel ? 2.5 : 1.2 }],
    },
    // Tombs set down by hand: as small as props; no grade.
    tombs: {
      marker: (rec, sel) => ({ shape: 'square', fill: sel ? C.selected : C.wall, stroke: C.landmarkRing, width: 0.8 }),
    },
    // Characters: a small upright mark in the grade colour.
    characters: {
      grade: 'fill',
      marker: (rec, sel) => ({
        shape: 'triangle', fill: gradeColor(rec), stroke: sel ? C.selected : C.wall, width: sel ? 2.5 : 1.2,
      }),
    },
    // Fill lines: a teal dashed line; no grade colour (always D).
    filllines: {
      note: 'The street-edge fill treats it like the edge of a street.',
      layers: (rec, sel, scale) => [
        { stroke: sel ? C.selected : '#2a8f8a', width: sel ? 3 : 2, dash: rec.surface === 'ground' ? [2, 4] : [10, 4] },
      ],
      vary: { field: 'surface', options: X.FILL_SURFACES, labels: { paved: 'paved', ground: 'bare ground' } },
    },
    // Density regions: a wash of one colour per density, under everything else. Always grade D, so the
    // outline is dashed grey instead of grade-coloured.
    regions: {
      note: 'A wash of colour by density; the dashed outline is the region.',
      vary: { field: 'density', options: X.DENSITIES, labels: { high: 'high density', medium: 'medium density', low: 'low density' } },
      layers: (rec, sel) => [
        { fill: C.density[rec.density] || C.density.medium, alpha: 0.2 },
        { stroke: sel ? C.selected : C.density[rec.density] || C.density.medium, width: sel ? 2.5 : 1.5, dash: [8, 5] },
      ],
    },
    // Neighbourhoods (S14): a brick-brown hatch-like wash with a dotted outline. Always grade D.
    neighbourhoods: {
      note: 'Free ground inside becomes lanes, insulae, tabernae and houses (derived in the game).',
      vary: { field: 'density', options: X.NB_DENSITIES, labels: { auto: 'density from the region', dense: 'dense', ordinary: 'ordinary', sparse: 'sparse', outskirts: 'outskirts', patrician: 'upper class', industrial: 'warehouses and trades', central: 'central blocks', monumental: 'monumental street front' } },
      layers: (rec, sel) => [
        { fill: C[rec.density] && (rec.density === 'patrician' || rec.density === 'industrial') ? C[rec.density] : C.neighbourhood, alpha: { dense: 0.34, ordinary: 0.24, sparse: 0.14, outskirts: 0.08, patrician: 0.22, industrial: 0.3, central: 0.3, monumental: 0.42 }[rec.density] || 0.2 },
        { stroke: sel ? C.selected : C[rec.density] && (rec.density === 'patrician' || rec.density === 'industrial') ? C[rec.density] : C.neighbourhood, width: sel ? 2.5 : 1.5, dash: [3, 3] },
      ],
    },
    landforms: {
      grade: 'outline, and the fill unless it is a spring,',
      vary: { field: 'type', options: X.LANDFORM_TYPES },
      marker: (rec, sel) => ({
        shape: 'triangle', fill: rec.type === 'spring' ? C.water : gradeColor(rec),
        stroke: sel ? C.selected : gradeColor(rec), width: sel ? 2.5 : 1.2,
      }),
    },
  };

  /** The legend's sections. A styled kind that is in none is listed last. */
  const LEGEND_GROUPS = [
    { title: 'Buildings and streets', kinds: ['footprints', 'streets', 'landmarks', 'statues', 'fragments'] },
    { title: 'People', kinds: ['characters'] },
    { title: 'Props', kinds: ['props', 'fences', 'tombs'] },
    { title: 'Water', kinds: ['waters', 'watercourses'] },
    { title: 'Aqueducts', kinds: ['aqueducts'] },
    { title: 'City walls', kinds: ['walls', 'gates'] },
    { title: 'Landforms', kinds: ['landforms'] },
    { title: 'Street-edge fill', kinds: ['fills', 'filllines'] },
    { title: 'Density regions', kinds: ['regions'] },
    { title: 'Neighbourhoods', kinds: ['neighbourhoods'] },
  ];
  /** Grade the legend's samples are drawn in. */
  const SAMPLE_GRADE = 'A';

  /** Ground tint by height: [metres above sea level, red, green, blue]. */
  const RELIEF_STOPS = [[0, 150, 178, 160], [12, 196, 205, 160], [25, 226, 220, 172], [45, 219, 196, 148], [65, 196, 164, 124], [100, 170, 138, 112]];

  function reliefTint(h) {
    const stops = RELIEF_STOPS;
    let i = 1;
    while (i < stops.length - 1 && h > stops[i][0]) i++;
    const a = stops[i - 1];
    const b = stops[i];
    const t = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0])));
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
  }

  /**
   * The heightfield as a tinted, hill-shaded canvas, one pixel per cell, lit
   * from the north-west as on a printed map. Null when there is no field.
   * The editor map and the in-game map both draw it.
   */
  function reliefImage(f) {
    if (!f || !Array.isArray(f.heights) || f.heights.length !== f.cols * f.rows) return null;
    const c = document.createElement('canvas');
    c.width = f.cols;
    c.height = f.rows;
    const g = c.getContext('2d');
    const img = g.createImageData(f.cols, f.rows);
    const at = (i, j) => f.heights[Math.min(f.rows - 1, Math.max(0, j)) * f.cols + Math.min(f.cols - 1, Math.max(0, i))];
    for (let j = 0; j < f.rows; j++) {
      for (let i = 0; i < f.cols; i++) {
        const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * f.cellSize);
        const dz = (at(i, j + 1) - at(i, j - 1)) / (2 * f.cellSize);
        const shade = Math.min(1.25, Math.max(0.55, 1 + (dx + dz) * 1.6));
        const rgb = reliefTint(at(i, j));
        const o = (j * f.cols + i) * 4;
        img.data[o] = Math.min(255, rgb[0] * shade);
        img.data[o + 1] = Math.min(255, rgb[1] * shade);
        img.data[o + 2] = Math.min(255, rgb[2] * shade);
        img.data[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  function layers(kind, rec, selected, scale) {
    return STYLES[kind].layers(rec, selected, scale);
  }

  function marker(kind, rec, selected) {
    return STYLES[kind].marker(rec, selected);
  }

  /** Lay fills and strokes on the path the context currently holds. */
  function paint(ctx, list) {
    for (const l of list) {
      ctx.globalAlpha = l.alpha === undefined ? 1 : l.alpha;
      if (l.fill) {
        ctx.fillStyle = l.fill;
        ctx.fill();
      }
      if (l.stroke) {
        ctx.setLineDash(l.dash || []);
        ctx.strokeStyle = l.stroke;
        ctx.lineWidth = l.width;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }

  /** Draw a point symbol at a screen position. */
  function drawMarker(ctx, x, y, m) {
    if (m.shape === 'circle' && Number.isFinite(m.heading)) {
      const r = (m.heading * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(r) * 14, y - Math.cos(r) * 14);
      ctx.strokeStyle = C.text;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.beginPath();
    if (m.shape === 'circle') {
      ctx.arc(x, y, 5, 0, Math.PI * 2);
    } else if (m.shape === 'square') {
      ctx.rect(x - 4.5, y - 4.5, 9, 9);
    } else {
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 6, y + 5);
      ctx.lineTo(x - 6, y + 5);
      ctx.closePath();
    }
    ctx.fillStyle = m.fill;
    ctx.fill();
    ctx.strokeStyle = m.stroke;
    ctx.lineWidth = m.width;
    ctx.stroke();
  }

  /** The outlines of the landmarks that have no model yet; `toScreen` turns plan coordinates into pixels. */
  function drawPlanned(ctx, records, toScreen) {
    for (const rec of records) {
      if (!isPlanned(rec) || !X.isPoint(rec.position)) continue;
      ctx.beginPath();
      for (const p of Rome.geom.turnedRect(rec.position, rec.planned[0], rec.planned[1], rec.headingDeg)) ctx.lineTo(...toScreen(p));
      ctx.closePath();
      paint(ctx, [{ fill: C.planned, alpha: 0.2 }, { stroke: C.planned, width: 1.5 }]);
    }
  }

  /** A corner of the selected shape. */
  function drawHandle(ctx, x, y, active) {
    ctx.fillStyle = active ? C.selected : '#fff';
    ctx.strokeStyle = C.selected;
    ctx.lineWidth = 1.2;
    ctx.fillRect(x - HANDLE, y - HANDLE, HANDLE * 2, HANDLE * 2);
    ctx.strokeRect(x - HANDLE, y - HANDLE, HANDLE * 2, HANDLE * 2);
  }

  /** The cross at the map's origin. */
  function drawOrigin(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.lineTo(x + 8, y);
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x, y + 8);
    ctx.strokeStyle = C.origin;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  /** The player: an arrow at a screen position, `heading` in radians clockwise from north. */
  function drawPlayer(ctx, x, y, heading, k) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fillStyle = '#e8412c';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }

  const shapeOf = (kind) => KINDS[kind].geometry.shape;

  Rome.mapStyle = {
    COLORS, HANDLE, STYLES, LEGEND_GROUPS, SAMPLE_GRADE, RELIEF_STOPS,
    BOUNDS: { stroke: C.bounds, width: 1.5 },
    GRID: { stroke: C.grid, width: 1 },
    gradeColor, reliefTint, reliefImage, layers, marker, shapeOf, paint, drawMarker, drawPlanned, drawHandle, drawOrigin, drawPlayer,
  };
})(window.Rome);
