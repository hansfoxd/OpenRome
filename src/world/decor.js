/**
 * Decor: lettering and paint laid on the faces of named landmarks. Derived like statues
 * (plan/derived.js, 'late' phase) from plan records of kind `decor`; nothing generated is stored.
 *
 * Two types:
 *   inscription  a line or more of capitals set 6 cm proud of a face, in a 3 by 5 block font (the letters are
 *                merged runs of cells, one quad each). Lines are separated by "/" in `text`. The size is the
 *                largest that fits the band, at most 20 cm a cell, and letters under 15 cm tall (`minLetter`) are left out.
 *   gable        a painted triangle inset into a pediment's tympanum (a single triangle).
 * A record names its landmark (or a city gate that stands: gate-…, out of the city is the front) and gives the band in the model's own frame (metres; +X right, +Y up, the front is
 * -Z, as the K29 statues read it): x0, x1, y0, y1 and the plane `z` of the face. `face` is front, back or both;
 * the back face is the mirror (z negated, or `zBack`) and reads the other way round. Ink is a palette key.
 * `translation` is shown under the crosshair (plan/schema.js describe) when it rests on the band (`at`).
 * At the middle and far levels of detail (render/lod.js cheap) the letters are not drawn, the gables are.
 */
(function (Rome) {
  'use strict';

  const LEAD = 0.05; // m proud of the face for letters (coplanar faces fight)
  const GABLE_LEAD = 0.2; // a gable is a large flat field: farther off, it would fight the pediment face at a distance
  const MAX_CELL = 0.2; // m
  const MIN_LETTER = 0.15; // m tall
  const BORDER = 0.4; // m between a gable's edge and its painted field

  // Capitals drawn as strokes, not as blocks: each letter is a few polylines on a 6 by 10 grid (x right, y up; a letter is
  // 3 cells wide and 5 tall, so one grid unit is half a cell), and every segment becomes one quad 1.4 units thick, so
  // diagonals and bowls read smoothly at close range. Centre lines sit 0.7 in from the box so the strokes fill it.
  const L = 0.7, R = 5.3, B = 0.7, T = 9.3, TH = 0.7; // TH: half the stroke
  const STROKES = {
    A: [[[L, B], [3, T], [R, B]], [[1.4, 3.4], [4.6, 3.4]]],
    '\u00c5': [[[L, B], [3, 7.6], [R, B]], [[1.3, 2.6], [4.7, 2.6]], [[3, 8.05], [4.17, 8.72], [4.17, 10.07], [3, 10.75], [1.83, 10.07], [1.83, 8.72], [3, 8.05]]], // A with a ring
    B: [[[L, B], [L, T]], [[L, T], [3.8, T], [5.0, 8.6], [5.0, 6.2], [3.8, 5.2], [L, 5.2]], [[L, 5.2], [4.0, 5.2], [R, 4.4], [R, 1.6], [4.0, B], [L, B]]],
    C: [[[5.2, 8.0], [3.8, T], [2.2, T], [L, 7.5], [L, 2.5], [2.2, B], [3.8, B], [5.2, 2.0]]],
    D: [[[L, B], [L, T], [3.2, T], [R, 7.8], [R, 2.2], [3.2, B], [L, B]]],
    E: [[[R, T], [L, T], [L, B], [R, B]], [[L, 5], [4.4, 5]]],
    F: [[[R, T], [L, T], [L, B]], [[L, 5], [4.4, 5]]],
    G: [[[5.2, 8.0], [3.8, T], [2.2, T], [L, 7.5], [L, 2.5], [2.2, B], [3.8, B], [R, 2.0], [R, 4.8], [3.4, 4.8]]],
    H: [[[L, B], [L, T]], [[R, B], [R, T]], [[L, 5], [R, 5]]],
    I: [[[3, B], [3, T]], [[1.6, T], [4.4, T]], [[1.6, B], [4.4, B]]],
    J: [[[R, T], [R, 2.4], [3.6, B], [1.8, B], [L, 2.0]]],
    K: [[[L, B], [L, T]], [[R, T], [L, 4.6]], [[2.2, 5.6], [R, B]]],
    L: [[[L, T], [L, B], [R, B]]],
    M: [[[L, B], [L, T], [3, 2.8], [R, T], [R, B]]],
    N: [[[L, B], [L, T], [R, B], [R, T]]],
    O: [[[2, T], [4, T], [R, 7.6], [R, 2.4], [4, B], [2, B], [L, 2.4], [L, 7.6], [2, T]]],
    P: [[[L, B], [L, T], [3.8, T], [5.2, 8.6], [5.2, 6.4], [3.8, 5.0], [L, 5.0]]],
    Q: [[[2, T], [4, T], [R, 7.6], [R, 2.4], [4, B], [2, B], [L, 2.4], [L, 7.6], [2, T]], [[3.4, 2.6], [R, 0.4]]],
    R: [[[L, B], [L, T], [3.8, T], [5.2, 8.6], [5.2, 6.4], [3.8, 5.0], [L, 5.0]], [[3.0, 5.0], [R, B]]],
    S: [[[5.0, 8.6], [3.6, T], [2.0, T], [0.8, 8.0], [0.8, 6.6], [5.2, 3.4], [5.2, 2.0], [4.0, B], [2.4, B], [1.0, 1.4]]],
    T: [[[L, T], [R, T]], [[3, T], [3, B]]],
    U: [[[L, T], [L, 2.4], [2, B], [4, B], [R, 2.4], [R, T]]],
    V: [[[L, T], [3, B], [R, T]]],
    W: [[[L, T], [1.6, B], [3, 6.2], [4.4, B], [R, T]]],
    X: [[[L, T], [R, B]], [[R, T], [L, B]]],
    Y: [[[L, T], [3, 5.2], [R, T]], [[3, 5.2], [3, B]]],
    Z: [[[L, T], [R, T], [L, B], [R, B]]],
    '.': [[[3, 1.0], [3, 1.3]]],
    // What players write on the walls (world/graffiti.js) may need more: two more letters, numbers and signs
    '\u00c4': [[[L, B], [3, 7.8], [R, B]], [[1.3, 2.7], [4.7, 2.7]], [[1.8, 9.6], [1.8, 9.9]], [[4.2, 9.6], [4.2, 9.9]]],
    '\u00d6': [[[2, 7.8], [4, 7.8], [R, 6], [R, 2.4], [4, B], [2, B], [L, 2.4], [L, 6], [2, 7.8]], [[1.8, 9.6], [1.8, 9.9]], [[4.2, 9.6], [4.2, 9.9]]],
    0: [[[2.2, T], [3.8, T], [5.1, 7.4], [5.1, 2.6], [3.8, B], [2.2, B], [0.9, 2.6], [0.9, 7.4], [2.2, T]]],
    1: [[[1.4, 7.6], [3.2, T], [3.2, B]]],
    2: [[[0.9, 7.6], [2.2, T], [3.8, T], [5.1, 8.0], [5.1, 6.4], [L, B], [R, B]]],
    3: [[[0.9, T], [5.0, T], [2.7, 5.8], [4.0, 5.6], [5.2, 4.2], [5.2, 2.2], [3.8, B], [2.0, B], [0.8, 2.0]]],
    4: [[[4.0, B], [4.0, T], [L, 3.0], [R, 3.0]]],
    5: [[[5.0, T], [1.1, T], [0.9, 5.4], [3.6, 5.8], [5.2, 4.4], [5.2, 2.2], [3.8, B], [2.0, B], [0.8, 1.8]]],
    6: [[[4.8, 8.6], [3.6, T], [2.2, 8.6], [0.9, 5.4], [0.9, 2.4], [2.2, B], [3.9, B], [5.2, 2.2], [5.2, 4.0], [3.9, 5.4], [2.2, 5.2], [0.9, 3.8]]],
    7: [[[L, T], [R, T], [2.3, B]]],
    8: [[[2.2, 5.2], [1.0, 6.4], [1.0, 8.2], [2.2, T], [3.8, T], [5.0, 8.2], [5.0, 6.4], [3.8, 5.2], [2.2, 5.2], [0.8, 3.8], [0.8, 2.0], [2.2, B], [3.8, B], [5.2, 2.0], [5.2, 3.8], [3.8, 5.2]]],
    9: [[[1.2, 1.4], [2.4, B], [3.8, 1.4], [5.1, 4.6], [5.1, 7.6], [3.8, T], [2.1, T], [0.8, 7.8], [0.8, 6.0], [2.1, 4.6], [3.8, 4.8], [5.1, 6.2]]],
    ',': [[[3.3, 1.2], [2.6, -0.4]]],
    '!': [[[3, T], [3, 3.4]], [[3, 1.0], [3, 1.3]]],
    '?': [[[1.0, 7.8], [2.2, T], [3.8, T], [5.0, 8.0], [5.0, 6.6], [3, 4.8], [3, 3.4]], [[3, 1.0], [3, 1.3]]],
    "'": [[[3, T], [2.8, 7.2]]],
    '-': [[[1.5, 5], [4.5, 5]]],
    '\u2665': [[[3, 1.4], [0.6, 5.0], [0.6, 7.0], [1.7, 8.2], [3, 6.8], [4.3, 8.2], [5.4, 7.0], [5.4, 5.0], [3, 1.4]]],
    // Signs carved on the graves of Christians (world/writing.js SIGNS_CARVED): a fish to the left and to the right, an anchor, a dove with an olive branch
    '\ue000': [[[6.5, 3.9], [5.0, 5.2], [3.7, 6.1], [2.2, 6.5], [0.7, 6.1], [-0.6, 5.0], [0.7, 3.9], [2.2, 3.5], [3.7, 3.9], [5.0, 4.8], [6.5, 6.1], [5.9, 5.0], [6.5, 3.9]], [[0.6, 5.3], [0.7, 5.3]], [[1.6, 5.9], [1.9, 5.0], [1.6, 4.1]]],
    '\ue001': [[[-0.5, 3.9], [1.0, 5.2], [2.3, 6.1], [3.8, 6.5], [5.3, 6.1], [6.6, 5.0], [5.3, 3.9], [3.8, 3.5], [2.3, 3.9], [1.0, 4.8], [-0.5, 6.1], [0.1, 5.0], [-0.5, 3.9]], [[5.3, 5.3], [5.4, 5.3]], [[4.4, 5.9], [4.1, 5.0], [4.4, 4.1]]],
    '\ue002': [[[3, 8.5], [3.65, 8.85], [3.65, 9.55], [3, 9.9], [2.35, 9.55], [2.35, 8.85], [3, 8.5]], [[3, 8.5], [3, 0.2]], [[1.1, 7.3], [4.9, 7.3]],
      [[0, 3.1], [0.4, 1.9], [1.4, 0.8], [3, 0.2], [4.6, 0.8], [5.6, 1.9], [6, 3.1]], [[-0.6, 2.3], [0, 3.2], [0.9, 2.6]], [[5.1, 2.6], [6, 3.2], [6.6, 2.3]]],
    '\ue003': [[[0.5, 7.4], [1.2, 8.0], [2.0, 8.2], [2.8, 7.8], [3.2, 6.9], [3.9, 6.0], [5.3, 5.1], [7.3, 4.3], [7.0, 3.4], [5.6, 3.4], [4.6, 2.8], [3.4, 2.6], [2.3, 3.1], [1.6, 4.2], [1.5, 5.6], [1.3, 6.8], [0.5, 7.4]],
      [[1.9, 7.4], [2.0, 7.4]], [[2.9, 5.2], [3.4, 4.2], [4.5, 3.9], [6.0, 4.2]], [[2.9, 2.8], [2.7, 1.4], [2.2, 1.3]], [[4.2, 2.7], [4.1, 1.4], [3.6, 1.3]],
      [[0.5, 7.3], [-0.3, 6.0], [-0.6, 4.2]], [[-0.1, 6.4], [-1.2, 6.9]], [[-0.4, 5.6], [0.6, 5.1]], [[-0.5, 4.9], [-1.3, 5.2]]],
    // Greek letters with no Latin twin (the graffito of Alexamenos on the Palatine)
    '\u039b': [[[L, B], [3, T], [R, B]]],
    '\u039e': [[[L, T], [R, T]], [[1.4, 5], [4.6, 5]], [[L, B], [R, B]]],
    '\u0398': [[[2, T], [4, T], [R, 7.6], [R, 2.4], [4, B], [2, B], [L, 2.4], [L, 7.6], [2, T]], [[L, 5], [R, 5]]],
  };

  /** The quads ([[x, y] x 4] on the grid) that draw a letter, cached. Joints are mitred, free ends squared off past the centre line. */
  const quadCache = new Map();
  function glyph(ch) {
    if (quadCache.has(ch)) return quadCache.get(ch);
    const out = [];
    for (const line of STROKES[ch] || []) {
      const n = line.length, dirs = [];
      for (let i = 0; i + 1 < n; i++) {
        const dx = line[i + 1][0] - line[i][0], dy = line[i + 1][1] - line[i][1], l = Math.hypot(dx, dy) || 1;
        dirs.push([dx / l, dy / l]);
      }
      // ends[i]: how segment i-1 finishes and segment i starts at vertex i: { l, r } shared (a mitre), or null at a sharp turn
      const ends = [];
      for (let i = 0; i < n; i++) {
        if (i === 0 || i === n - 1) { ends.push(null); continue; }
        const a = dirs[i - 1], b = dirs[i], ax = -a[1], ay = a[0], bx = -b[1], by = b[0];
        let mx = ax + bx, my = ay + by;
        const ml = Math.hypot(mx, my);
        if (ml < 1e-6) { ends.push(null); continue; }
        mx /= ml; my /= ml;
        const cos = mx * ax + my * ay;
        if (cos < 0.7) { ends.push(null); continue; } // sharper than about 90 degrees: overlap two squared ends instead
        const k = TH / cos, p = line[i];
        ends.push({ l: [p[0] + mx * k, p[1] + my * k], r: [p[0] - mx * k, p[1] - my * k] });
      }
      // one quad per segment; a squared end reaches TH past the vertex (0.8 TH at a sharp turn, to keep the outer nub small)
      const edge = (i, d, at, sign) => { // the left (+) and right (-) corner of segment's end at vertex i
        const nx = -d[1], ny = d[0], reach = i === 0 || i === n - 1 ? TH : 0.8 * TH, p = line[i];
        const q = [p[0] + d[0] * reach * sign, p[1] + d[1] * reach * sign];
        return at > 0 ? [q[0] + nx * TH, q[1] + ny * TH] : [q[0] - nx * TH, q[1] - ny * TH];
      };
      for (let i = 0; i + 1 < n; i++) {
        const d = dirs[i], s0 = ends[i], s1 = ends[i + 1];
        const l0 = s0 ? s0.l : edge(i, d, 1, -1), r0 = s0 ? s0.r : edge(i, d, -1, -1);
        const l1 = s1 ? s1.l : edge(i + 1, d, 1, 1), r1 = s1 ? s1.r : edge(i + 1, d, -1, 1);
        out.push([l0, l1, r1, r0]);
      }
    }
    quadCache.set(ch, out);
    return out;
  }

  const pitch = (ch) => (ch === ' ' ? 3 : 4); // cells, gap included

  /** Fits `text` into a w by h band: { c, lines: [{ chars, cells }], total } or null if the letters would be too small. */
  function layout(text, w, h, minLetter) {
    const lines = String(text || '').split('/').map((s) => s.trim().toUpperCase()).filter((s) => s.length)
      .map((s) => { const chars = Array.from(s).filter((ch) => ch === ' ' || STROKES[ch]); return { chars, cells: chars.reduce((a, ch) => a + pitch(ch), 0) - 1 }; });
    if (!lines.length) return null;
    const widest = Math.max(...lines.map((l) => l.cells));
    const c = Math.min(MAX_CELL, h / (lines.length * 8 - 3), w / widest);
    if (c * 5 < (minLetter || MIN_LETTER)) return null;
    return { c, lines, total: (lines.length * 8 - 3) * c };
  }

  const hash = (str) => { let a = 2166136261; for (let i = 0; i < str.length; i++) a = Math.imul(a ^ str.charCodeAt(i), 16777619); return a >>> 0; };

  /** Triangles of one item, as [a, b, c] in the model frame ({ x, y, z } to be turned and moved by the caller). */
  function faceTris(it) {
    const out = [];
    const k = it.k; // -1 front, +1 back (the face's outward side)
    const tan = it.tan || 0, ax = it.axis === 'x';
    // A point on the face: a along the band, height y, and the face plane's coordinate n, which recedes with height on a sloping face.
    const lead = it.type === 'gable' ? GABLE_LEAD : LEAD;
    const nAt = (y) => it.z - k * (y - it.y0) * tan + k * lead;
    const V = (a, y) => (ax ? [nAt(y), y, a] : [a, y, nAt(y)]);
    const cx = (it.x0 + it.x1) / 2, cy = (it.y0 + it.y1) / 2;
    const d = ax ? -k : k; // the text runs towards d along the band (seen from outside: the front (-Z) face runs towards -X)
    if (it.type === 'gable') {
      const w = (it.x1 - it.x0) / 2, H = it.y1 - it.y0;
      const r = (w * H) / (w + Math.hypot(w, H));
      const f = Math.max(0.2, (r - BORDER) / r), my = it.y0 + r;
      const P = (x, y) => V(cx + (x - cx) * f, my + (y - my) * f);
      out.push([P(it.x0, it.y0), P(it.x1, it.y0), P(cx, it.y1)]);
      return out;
    }
    const lay = layout(it.text, it.x1 - it.x0, it.y1 - it.y0, it.min);
    if (!lay) return out;
    const c = lay.c;
    lay.lines.forEach((line, li) => {
      const top = cy + lay.total / 2 - li * 8 * c;
      let cell = 0;
      for (const ch of line.chars) {
        for (const q of glyph(ch)) {
          const P = q.map((g) => V(cx + d * ((cell + g[0] / 2) * c - (line.cells * c) / 2), top - 5 * c + (g[1] / 2) * c));
          out.push([P[0], P[1], P[2]], [P[0], P[2], P[3]]);
        }
        cell += pitch(ch);
      }
    });
    return out;
  }

  // Inscription bands in world terms, so the crosshair can name a text when it rests on the wall between the letters.
  let bands = [];
  const REACH = 0.8; // m in front of or behind the face plane that still counts

  /** The band that holds the world point, or null. */
  function bandAt(x, y, z) {
    for (const b of bands) {
      const dx = x - b.px, dz = z - b.pz;
      const lx = dx * b.c + dz * b.s, lz = -dx * b.s + dz * b.c; // the model frame
      const al = b.axis === 'x' ? lz : lx, nl = b.axis === 'x' ? lx : lz;
      if (al < b.x0 - 0.2 || al > b.x1 + 0.2 || y < b.gy + b.y0 - 0.2 || y > b.gy + b.y1 + 0.2) continue;
      const plane = b.z - b.k * (y - b.gy - b.y0) * b.tan;
      if (Math.abs(nl - plane) <= REACH) return b;
    }
    return null;
  }

  /** The id of the inscription at the world point, or of the street text there (world/writing.js), or ''. */
  function at(x, y, z) {
    const b = bandAt(x, y, z);
    if (b) return b.id;
    return Rome.writing ? Rome.writing.at(x, y, z) : '';
  }

  /**
   * Where the letters of the text `id` stand that `at` found at the point: { top, bottom: its edges in the world, [from, to], out: the
   * face's outward direction [x, z], letter: the height of a letter, m }, or null.
   */
  function fieldOf(id, x, y, z) {
    if (id.startsWith('writing:')) return Rome.writing.fieldOf(id);
    const b = bandAt(x, y, z), lay = b && layout(b.text, b.x1 - b.x0, b.y1 - b.y0, b.min);
    if (!lay) return null;
    const mid = (b.x0 + b.x1) / 2, half = (Math.max(...lay.lines.map((l) => l.cells)) * lay.c) / 2, cy = (b.y0 + b.y1) / 2;
    const P = (al, v) => { const n = b.z - b.k * (v - b.y0) * b.tan, lx = b.axis === 'x' ? n : al, lz = b.axis === 'x' ? al : n; return [b.px + lx * b.c - lz * b.s, b.gy + v, b.pz + lx * b.s + lz * b.c]; };
    const edge = (v) => [P(mid - half, v), P(mid + half, v)];
    return { top: edge(cy + lay.total / 2), bottom: edge(cy - lay.total / 2), out: b.axis === 'x' ? [b.k * b.c, b.k * b.s] : [-b.k * b.s, b.k * b.c], letter: lay.c * 5 };
  }

  /** The record of an id that `at` returned: a plan record, or a stand-in for a street text. */
  function recordOf(plan, id) {
    if (id.startsWith('writing:')) return Rome.writing.recordOf(id);
    return plan.get('decor', id);
  }

  /** A standing city gate as a landmark: it is turned with the wall and centred on the road (CityPlan gateways), so its place is not in its record. */
  const gatePose = (g) => ({ id: g.record.id, position: g.at, headingDeg: (Math.atan2(g.dir[1], g.dir[0]) * 180) / Math.PI });

  /** What an inscription stands on: the landmark or the standing gate of that id, with its position and heading, or null. */
  function host(plan, id) {
    const g = (plan.gateways || []).find((q) => q.record.id === id);
    return g ? gatePose(g) : plan.get('landmarks', id);
  }

  function index(plan, ground) {
    bands = [];
    if (Rome.writing) Rome.writing.usePlan(plan);
    const items = [], standins = new Map(), pieces = new Map();
    const lms = new Map();
    for (const lm of plan.records('landmarks')) lms.set(lm.id, lm);
    for (const g of plan.gateways || []) lms.set(g.record.id, gatePose(g));
    for (const rec of plan.records('decor')) {
      const lm = lms.get(rec.landmarkId);
      if (!lm || !Rome.schema.isPoint(lm.position)) continue;
      if (![rec.x0, rec.x1, rec.y0, rec.y1, rec.z].every(Number.isFinite) || rec.x1 <= rec.x0 || rec.y1 <= rec.y0) continue;
      const type = rec.decorType === 'gable' ? 'gable' : 'inscription';
      const faces = rec.face === 'back' ? [1] : rec.face === 'both' ? [-1, 1] : [-1];
      const axis = rec.axis === 'x' ? 'x' : 'z', tan = Math.tan(((Number.isFinite(rec.tilt) ? rec.tilt : 0) * Math.PI) / 180);
      const [px, pz] = lm.position, gy = ground.heightAt(px, pz);
      const h = ((lm.headingDeg || 0) * Math.PI) / 180;
      const c = Math.cos(h), s = Math.sin(h);
      for (const k of faces) {
        const z = k < 0 ? rec.z : Number.isFinite(rec.zBack) ? rec.zBack : -rec.z;
        if (type === 'inscription' && rec.translation) bands.push({ id: rec.id, px, pz, gy, c, s, z, k, axis, tan, x0: rec.x0, x1: rec.x1, y0: rec.y0, y1: rec.y1, text: rec.text, min: rec.minLetter });
        const it = { type, k, axis, tan, z, x0: rec.x0, x1: rec.x1, y0: rec.y0, y1: rec.y1, text: rec.text || '', min: rec.minLetter, ink: rec.ink || 'painted_red', px, pz, gy, c, s, id: rec.id, gabled: type === 'gable' ? lm.modelId : '' };
        const la = (rec.x0 + rec.x1) / 2, lx = axis === 'x' ? z : la, lz = axis === 'x' ? la : z;
        const wx = px + lx * c - lz * s, wz = pz + lx * s + lz * c;
        const col = plan.chunkCol(wx), row = plan.chunkRow(wz), key = col + ',' + row, pid = rec.id + '@' + key;
        if (!pieces.has(pid)) pieces.set(pid, { id: pid, col, row, record: { id: rec.id }, items: [], sig: 0 });
        const piece = pieces.get(pid);
        piece.items.push(it);
        piece.sig = (Math.imul(piece.sig, 31) + hash(rec.id + type + k + axis + tan + it.text + it.ink + it.z + it.x0 + it.x1 + it.y0 + it.y1 + '@' + px + ',' + pz + ',' + (lm.headingDeg || 0)) + Math.round(gy * 10)) >>> 0;
      }
      standins.set(rec.id, { id: rec.id, kind: 'decor', title: rec.name || 'Decor', category: 'monument', grade: rec.grade || 'D', sourceIds: rec.sourceIds || [],
        description: rec.translation || rec.description || (type === 'gable' ? 'Painted field of a pediment.' : 'Inscription on the monument.') });
    }
    return { pieces: Array.from(pieces.values()), cover: [], standins, shapes: [] };
  }

  /** Draws a piece into `mb`. Letters are left out where the chunk is drawn cheaply (middle and far levels). */
  function draw(mb, piece, terrain, surf, grade) {
    const cheap = Rome.lod ? Rome.lod.cheap(piece) : false;
    const solid = mb.solid;
    mb.solid = false;
    mb.owner('decor', piece.record.id);
    for (const it of piece.items) {
      if (cheap && it.type !== 'gable') continue;
      if (it.gabled && it.ink === 'painted_blue' && Rome.polychromy.hasGable(it.gabled, cheap)) continue; // its own gable carries scrolls and a wreath (world/polychromy.js); another ink is somebody's choice
      const base = surf(it.ink);
      const sinT = Math.sin(Math.atan(it.tan || 0)), cosT = Math.cos(Math.atan(it.tan || 0));
      const ln = it.axis === 'x' ? [it.k * cosT, 0] : [0, it.k * cosT]; // the face's outward normal in the model frame (x, z)
      const nx = ln[0] * it.c - ln[1] * it.s, nz = ln[0] * it.s + ln[1] * it.c;
      const W = (v) => [it.px + v[0] * it.c - v[2] * it.s, it.gy + v[1], it.pz + v[0] * it.s + v[2] * it.c];
      for (const t of faceTris(it)) mb.tri(W(t[0]), W(t[1]), W(t[2]), nx, sinT, nz, base, grade);
    }
    mb.solid = solid;
  }

  Rome.decor = { phase: 'late', index, draw, at, recordOf, fieldOf, host, layout, glyph, faceTris, STROKES };
  if (Rome.derived) Rome.derived.register('decor', Rome.decor);
})(window.Rome);
