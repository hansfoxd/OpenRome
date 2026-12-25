/**
 * Compita: the words on the crossroads shrines of the Lares. The
 * shrines themselves are drawn by world/statues.js (the pillar shrine) and world/edgefill.js (the wall altar); both
 * register where they stand, and this file picks the dedication from what the plan has there:
 *
 *   1 a street called Vicus    LARIBVS AVG / ET GENIS CAES / MAG VICI / TVSCI     the neighbourhood's officers, unnamed
 *   2 another named street     LARIBVS AVG / SACRVM / IN CLIVO / PALATINO
 *   3 a named square, 4 a named hill or valley, 5 a named monument   ... / AD FORVM / HOLITORIVM
 *   6 nothing named near by    LARIBVS AVG / ET GENIS CAES / SACRVM
 *
 * Only names of evidence grade A to C are used, and only those in the tables below, which hold the Latin case each name
 * needs. The shrine stays grade D: the text says where it stands, not that it is a shrine known from antiquity.
 * Every text is a reconstruction, and the crosshair says so (`at`, read by CrosshairSystem). Letters are the stroke
 * capitals of world/decor.js, so there is no texture; the drawing sources leave them out beyond the near level.
 */
(function (Rome) {
  'use strict';

  const STREET_REACH = 13; // m from a street's edge: the shrine stands at its junction
  const SQUARE_REACH = 30;
  const LANDMARK_REACH = 60;
  const LANDFORM_REACH = 60; // a landform is a point
  const HOVER = 1.3; // m round a shrine's middle that the crosshair takes for it
  const NAMED = new Set(['A', 'B', 'C']); // the grades whose names are ancient

  // Plan name -> [Latin lines, English]. Vici in the genitive (magistri vici ...); the rest as a place.
  const VICI = {
    'Vicus Tuscus': [['TVSCI'], 'Vicus Tuscus'],
    'Vicus Iugarius': [['IVGARI'], 'Vicus Iugarius'],
    'Vicus Patricius': [['PATRICI'], 'Vicus Patricius'],
    'Vicus Longus': [['LONGI'], 'Vicus Longus'],
    'Vicus Sabuci': [['SABVCI'], 'Vicus Sabuci'],
    'Vicus Armilustri': [['ARMILVSTRI'], 'Vicus Armilustri'],
    'Vicus Piscinae Publicae': [['PISCINAE', 'PVBLICAE'], 'Vicus Piscinae Publicae'],
    'Vicus Portae Naeviae': [['PORTAE', 'NAEVIAE'], 'Vicus Portae Naeviae'],
  };
  const STREETS = {
    'Via Sacra': [['IN SACRA VIA'], 'on the Via Sacra'],
    'Clivus Palatinus': [['IN CLIVO', 'PALATINO'], 'on the Clivus Palatinus'],
    'Clivus Capitolinus': [['IN CLIVO', 'CAPITOLINO'], 'on the Clivus Capitolinus'],
    'Clivus Argentarius': [['IN CLIVO', 'ARGENTARIO'], 'on the Clivus Argentarius'],
    'Clivus Suburanus': [['IN CLIVO', 'SVBVRANO'], 'on the Clivus Suburanus'],
    'Clivus Victoriae': [['IN CLIVO', 'VICTORIAE'], 'on the Clivus Victoriae'],
    'Clivus Scauri': [['IN CLIVO', 'SCAVRI'], 'on the Clivus Scauri'],
    'Clivus Publicius': [['IN CLIVO', 'PVBLICIO'], 'on the Clivus Publicius'],
    'Clivus Salutis': [['IN CLIVO', 'SALVTIS'], 'on the Clivus Salutis'],
    Argiletum: [['IN ARGILETO'], 'in the Argiletum'],
    'Alta Semita': [['IN ALTA', 'SEMITA'], 'on the Alta Semita'],
    'Via Lata': [['IN VIA LATA'], 'on the Via Lata'],
    'Via Flaminia': [['IN VIA', 'FLAMINIA'], 'on the Via Flaminia'],
    'Via Labicana': [['IN VIA', 'LABICANA'], 'on the Via Labicana'],
    'Via Praenestina': [['IN VIA', 'PRAENESTINA'], 'on the Via Praenestina'],
    'Via Tiburtina': [['IN VIA', 'TIBVRTINA'], 'on the Via Tiburtina'],
    'Via Tusculana': [['IN VIA', 'TVSCVLANA'], 'on the Via Tusculana'],
    'Via Caelimontana': [['IN VIA', 'CAELIMONTANA'], 'on the Via Caelimontana'],
    'Via Appia': [['IN VIA APPIA'], 'on the Via Appia'],
    'Via Latina': [['IN VIA', 'LATINA'], 'on the Via Latina'],
    'Via Ardeatina': [['IN VIA', 'ARDEATINA'], 'on the Via Ardeatina'],
    'Via Ostiensis': [['IN VIA', 'OSTIENSI'], 'on the Via Ostiensis'],
    'Via Portuensis': [['IN VIA', 'PORTVENSI'], 'on the Via Portuensis'],
    'Via Aurelia': [['IN VIA', 'AVRELIA'], 'on the Via Aurelia'],
    'Via Cornelia': [['IN VIA', 'CORNELIA'], 'on the Via Cornelia'],
    'Via Nomentana': [['IN VIA', 'NOMENTANA'], 'on the Via Nomentana'],
    'Via Salaria': [['IN VIA', 'SALARIA'], 'on the Via Salaria'],
  };
  const SQUARES = {
    'Forum Romanum': [['AD FORVM', 'ROMANVM'], 'by the Forum Romanum'],
    'Forum Holitorium': [['AD FORVM', 'HOLITORIVM'], 'by the Forum Holitorium, the vegetable market'],
    'Forum Boarium': [['AD FORVM', 'BOARIVM'], 'by the Forum Boarium, the cattle market'],
  };
  const LANDMARKS = {
    'Amphitheatrum Flavium': [['AD', 'AMPHITHEATRVM'], 'by the amphitheatre'],
    'Theatrum Marcelli': [['AD THEATRVM', 'MARCELLI'], 'by the Theatre of Marcellus'],
    'Theatrum Pompei': [['AD THEATRVM', 'POMPEI'], 'by the Theatre of Pompey'],
    'Circus Maximus': [['AD CIRCVM', 'MAXIMVM'], 'by the Circus Maximus'],
    'Circus Flaminius': [['AD CIRCVM', 'FLAMINIVM'], 'by the Circus Flaminius'],
    'Saepta Iulia': [['AD SAEPTA', 'IVLIA'], 'by the Saepta Iulia'],
    'Thermae Agrippae': [['AD THERMAS', 'AGRIPPAE'], 'by the Baths of Agrippa'],
    'Porticus Liviae': [['AD PORTICVM', 'LIVIAE'], 'by the Portico of Livia'],
    'Ludus Magnus': [['AD LVDVM', 'MAGNVM'], 'by the Ludus Magnus, the great gladiator school'],
    'Horrea Piperataria': [['AD HORREA', 'PIPERATARIA'], 'by the pepper warehouses'],
    'Castra Praetoria': [['AD CASTRA', 'PRAETORIA'], 'by the Praetorian camp'],
    'Templum Pacis': [['AD TEMPLVM', 'PACIS'], 'by the Temple of Peace'],
  };
  const LANDFORMS = {
    Velia: [['IN VELIA'], 'on the Velia'],
    Subura: [['IN SVBVRA'], 'in the Subura'],
    Velabrum: [['IN VELABRO'], 'in the Velabrum'],
    'Insula Tiberina': [['IN INSVLA'], 'on the Island'],
  };

  /** "Via Flaminia (Campus Martius)" -> "Via Flaminia": the plan's own note is not part of the name. */
  const plain = (name) => String(name || '').replace(/\s*\(.*\)$/, '');
  const entry = (table, rec) => (rec && NAMED.has(rec.grade) && Object.prototype.hasOwnProperty.call(table, plain(rec.name)) ? table[plain(rec.name)] : null);

  function ringDistance(x, z, ring) {
    if (Rome.geom.pointInRing(x, z, ring)) return 0;
    let best = Infinity;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
    }
    return best;
  }

  /** The entry of the nearest candidate within `reach`: `list` of [distance, entry]. */
  function nearest(list, reach) {
    let best = null;
    for (const c of list) if (c[1] && c[0] <= reach && (!best || c[0] < best[0])) best = c;
    return best && best[1];
  }

  /** The dedication for a shrine at (x, z): { lines, en }. */
  function choose(plan, x, z) {
    const vici = [], streets = [];
    for (const e of (plan.roads && plan.roads.edges) || []) {
      const vicus = entry(VICI, e.record), street = entry(STREETS, e.record);
      if (!vicus && !street) continue;
      let d = Infinity;
      for (const s of e.samples) d = Math.min(d, Math.hypot(s.x - x, s.z - z) - (s.half || 0));
      if (vicus) vici.push([d, vicus]); else streets.push([d, street]);
    }
    const vicus = nearest(vici, STREET_REACH);
    if (vicus) {
      return { lines: ['LARIBVS AVG', 'ET GENIS CAES', 'MAG VICI'].concat(vicus[0]),
        en: 'To the Augustan Lares and the guardian spirits of the Caesars, from the wardens of the ' + vicus[1] };
    }
    const place = nearest(streets, STREET_REACH)
      || nearest(plan.records('footprints').filter((r) => r.type === 'plaza' && entry(SQUARES, r) && Array.isArray(r.polygon))
        .map((r) => [ringDistance(x, z, r.polygon), entry(SQUARES, r)]), SQUARE_REACH)
      || nearest(plan.records('landforms').filter((r) => entry(LANDFORMS, r) && Rome.schema.isPoint(r.position))
        .map((r) => [Math.hypot(r.position[0] - x, r.position[1] - z), entry(LANDFORMS, r)]), LANDFORM_REACH)
      || nearest(Rome.occupancy.hosts(plan).filter((h) => h.kind === 'landmarks' && entry(LANDMARKS, h.record) && Rome.schema.isPoint(h.record.position))
        .map((h) => {
          const fp = Rome.surrounds.footprint(h), p = h.record.position;
          let d = Math.hypot(p[0] - x, p[1] - z);
          for (const e of (fp && fp.edge) || []) d = Math.min(d, Math.hypot(e[0] - x, e[1] - z));
          return [d, entry(LANDMARKS, h.record)];
        }), LANDMARK_REACH);
    if (place) return { lines: ['LARIBVS AVG', 'SACRVM'].concat(place[0]), en: 'Sacred to the Augustan Lares, ' + place[1] };
    return { lines: ['LARIBVS AVG', 'ET GENIS CAES', 'SACRVM'], en: 'Sacred to the Augustan Lares and the guardian spirits of the Caesars' };
  }

  // ------------------------------------------------------------------ the shrines standing now
  const shrines = new Map(); // drawing source ('statues', 'fills') -> [{ x, z, id, plan, text }]

  /** Forgets a source's shrines; it calls this before it indexes again. */
  function clear(source) { shrines.set(source, []); }

  /** Registers a shrine and returns it. Its text is worked out when first asked for (`textOf`). */
  function add(source, plan, x, z, id) {
    const s = { x, z, id, plan, text: null };
    if (!shrines.has(source)) clear(source);
    shrines.get(source).push(s);
    return s;
  }

  function textOf(shrine) {
    if (!shrine.text) shrine.text = choose(shrine.plan, shrine.x, shrine.z);
    return shrine.text;
  }

  /** The crosshair's record for the shrine of `source` at (x, z), or null. */
  function at(source, x, z) {
    for (const s of shrines.get(source) || []) {
      if (Math.hypot(s.x - x, s.z - z) > HOVER) continue;
      const t = textOf(s);
      return { id: s.id, title: 'Crossroads shrine of the Lares', category: 'street shrine', grade: 'D', tag: 'Invented', translation: t.en,
        description: t.lines.join(' ') };
    }
    return null;
  }

  /** Where the letters of the shrine of `source` at (x, z) stand, as `fieldOf` of world/decor.js, or null while they are not drawn. */
  const fieldOf = (source, x, z) => { const s = (shrines.get(source) || []).find((q) => Math.hypot(q.x - x, q.z - z) <= HOVER); return (s && s.field) || null; };

  /** Whether a shrine of `source` stands within `reach` m of (x, z). */
  const stands = (source, x, z, reach) => (shrines.get(source) || []).some((s) => Math.hypot(s.x - x, s.z - z) < reach);

  // ------------------------------------------------------------------ letters
  /**
   * The letters of a shrine as quads in its own frame (x along the face, y up), centred in `band` { x0, x1, y0, y1 }.
   * Seen from in front the frame's +x points left, so the text runs towards -x.
   */
  function quads(shrine, band) {
    const lay = Rome.decor && Rome.decor.layout(textOf(shrine).lines.join('/'), band.x1 - band.x0, band.y1 - band.y0, 0.03);
    if (!lay) return [];
    const c = lay.c, cx = (band.x0 + band.x1) / 2, cy = (band.y0 + band.y1) / 2, out = [];
    lay.lines.forEach((line, li) => {
      const top = cy + lay.total / 2 - li * 8 * c;
      let cell = 0;
      for (const ch of line.chars) {
        for (const q of Rome.decor.glyph(ch)) out.push(q.map((g) => [cx - ((cell + g[0] / 2) * c - (line.cells * c) / 2), top - 5 * c + (g[1] / 2) * c]));
        cell += ch === ' ' ? 3 : 4;
      }
    });
    return out;
  }

  /** Triangles the letters take, for a source's chunk budget. */
  const tris = (shrine, band) => quads(shrine, band).length * 2;

  /** Draws the letters on the plane `v` of a shrine. `P(x, y, v)` gives the world point, `n` the face's outward normal. */
  function letters(mb, shrine, band, v, P, n, surf, grade) {
    const solid = mb.solid, ink = surf('painted_red');
    mb.solid = false;
    const lay = Rome.decor.layout(textOf(shrine).lines.join('/'), band.x1 - band.x0, band.y1 - band.y0, 0.03);
    if (lay) {
      const edge = (y) => [P(band.x1, y, v), P(band.x0, y, v)], cy = (band.y0 + band.y1) / 2;
      shrine.field = { top: edge(cy + lay.total / 2), bottom: edge(cy - lay.total / 2), out: [n[0], n[1]], letter: lay.c * 5 };
    }
    for (const q of quads(shrine, band)) {
      const p = q.map((g) => P(g[0], g[1], v));
      mb.tri(p[0], p[1], p[2], n[0], 0, n[1], ink, grade);
      mb.tri(p[0], p[2], p[3], n[0], 0, n[1], ink, grade);
    }
    mb.solid = solid;
  }

  /**
   * A garland of leaves and summer flowers from `a` to `b` ([x, y, v], placed by `P`), hanging `drop` m at the middle, with a loose
   * end at each side. Augustus had the Lares of the crossroads crowned twice a year, with spring and with summer flowers
   * (Suetonius, Augustus 31), and the city is shown in early summer. 82 triangles; near only.
   */
  function garland(mb, P, a, b, drop, surf, grade) {
    const solid = mb.solid, leaf = surf('foliage_laurel'), flowers = [surf('painted_red'), surf('stucco_white'), surf('stucco_ochre')], N = 8;
    mb.solid = false;
    const at = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - drop * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
    const tube = (p, q, r, s) => { // three sides: up, out below, in below
      const ring = (c, w) => { const along = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]); return [[0, 1], [0.87, -0.5], [-0.87, -0.5]].map(([v, h]) => (along ? P(c[0], c[1] + h * w, c[2] + v * w) : P(c[0] + h * w, c[1], c[2] + v * w))); };
      const A = ring(p, r), B = ring(q, s);
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3, o = P(...p), m = [0, 1, 2].map((k) => (A[i][k] + A[j][k]) / 2 - o[k]), l = Math.hypot(...m) || 1;
        mb.tri(A[i], A[j], B[j], m[0] / l, m[1] / l, m[2] / l, leaf, grade);
        mb.tri(A[i], B[j], B[i], m[0] / l, m[1] / l, m[2] / l, leaf, grade);
      }
    };
    for (let i = 0; i < N; i++) tube(at(i / N), at((i + 1) / N), 0.03 + 0.018 * Math.sin((i / N) * Math.PI), 0.03 + 0.018 * Math.sin(((i + 1) / N) * Math.PI));
    for (const e of [a, b]) tube(e, [e[0], e[1] - drop * 1.9, e[2]], 0.036, 0.016);
    const o = P(0, 0, 0), f = P(0, 0, 1), n = [f[0] - o[0], f[1] - o[1], f[2] - o[2]];
    for (let i = 0; i < 11; i++) {
      const c = at((i + 0.5) / 11), w = 0.024, v = c[2] + 0.05, y = c[1] + (i % 2 ? 0.014 : -0.012), q = [[-w, 0], [0, -w], [w, 0], [0, w]].map(([x, h]) => P(c[0] + x, y + h, v));
      mb.tri(q[0], q[1], q[2], n[0], n[1], n[2], flowers[i % 3], grade);
      mb.tri(q[0], q[2], q[3], n[0], n[1], n[2], flowers[i % 3], grade);
    }
    mb.solid = solid;
  }

  Rome.compita = { clear, add, at, fieldOf, stands, textOf, choose, tris, letters, garland };
})(window.Rome);
