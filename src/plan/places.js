/**
 * Places: every named place of the plan as one list, for the travel menu (ui/travel.js), and the search in it. The list is
 * made from the records each time it is asked for, so a place that is added, renamed or moved is in it by itself. Pure data:
 * where the player is set down is worked out by world/landing.js.
 *
 * A place: { key, kind, rec, group, icon, name, english, about, near, special, pos: [x, z], pts, spot, open }. `spot` is how one stands
 * at it (world/landing.js; 'view' is a view that is given in `view`), `icon` a glyph of render/icons.js, `open` false when it lies outside a limited map.
 * `special` is what there is to do at a special place, in a few words, else ''. Those are listed under Special places as well as in
 * their own group: a landmark with a game mode, with furnished rooms (world/interiors.js) or with a text in its field `special`,
 * and the door of a mode that has a name of its own (`travel` in ui/gamesgate.js). The flats one can climb to (flats/flats.js) are only there.
 */
(function (Rome) {
  'use strict';

  const G = Rome.geom;

  /** The kinds of place in the order of the menu: [id, title, icon]. Those of the monuments are their `use`. */
  const GROUPS = [
    ['marks', 'My markers', 'marker'],
    ['special', 'Special places', 'special'], // not a group of its own: places of the others (`special`)
    ['religious', 'Temples and shrines', 'religious'],
    ['civic', 'Public buildings', 'civic'],
    ['palace', 'Palaces', 'palace'],
    ['entertainment', 'Games and theatres', 'entertainment'],
    ['baths', 'Baths', 'baths'],
    ['commercial', 'Markets and stores', 'commercial'],
    ['gardens', 'Gardens', 'gardens'],
    ['military', 'Barracks', 'military'],
    ['commemorative', 'Arches and columns', 'commemorative'],
    ['funerary', 'Tombs', 'funerary'],
    ['infrastructure', 'Bridges and works', 'infrastructure'],
    ['squares', 'Squares', 'square'],
    ['streets', 'Streets', 'road'],
    ['gates', 'Gates and walls', 'gate'],
    ['hills', 'Hills and valleys', 'hill'],
    ['districts', 'Districts', 'quarter'],
    ['water', 'Water and aqueducts', 'stream'],
    ['statues', 'Statues and inscriptions', 'sculpture'],
    ['people', 'People', 'figure'],
  ];
  const ICONS = new Map(GROUPS.map(([id, , icon]) => [id, icon]));

  /**
   * The kinds of record that are places. Of two with the same name the one listed first is kept (the Subura is a valley, a
   * region and a neighbourhood), and records of one kind with the same name are the pieces of one place (the Via Sacra).
   */
  const SOURCES = [
    ['landmarks', (r) => (ICONS.has(r.use) ? r.use : 'civic'), () => 'landmark'],
    ['landforms', () => 'hills', () => 'ground'],
    ['footprints', () => 'squares', () => 'square'],
    ['gates', () => 'gates', () => 'round'],
    ['statues', () => 'statues', () => 'statue'],
    ['decor', () => 'statues', () => 'writing'],
    ['props', (r) => (r.category === 'water supply' ? 'water' : 'statues'), () => 'statue'], // those with a name of their own
    ['walls', () => 'gates', () => 'ground'], // the game draws the gates, but not the wall lines (world/massing.js)
    ['waters', () => 'water', (r) => ((r.state || 'open') === 'open' ? 'bank' : 'ground')],
    ['watercourses', () => 'water', (r) => ((r.state || 'open') === 'open' ? 'beside' : 'ground')],
    ['aqueducts', () => 'water', (r) => (r.structure === 'underground' ? 'ground' : 'beside')],
    ['streets', () => 'streets', () => 'street'],
    ['regions', () => 'districts', () => 'ground'],
    ['neighbourhoods', () => 'districts', () => 'ground'],
    ['characters', () => 'people', () => 'person'],
  ];

  const NEAR = 150; // m: a place is said to be near a monument this close

  // ------------------------------------------------------------------ the list

  function pointsOf(kind, rec) {
    const g = Rome.schema.KINDS[kind].geometry, v = g && rec[g.key], ok = Rome.schema.isPoint;
    if (!v) return null;
    if (g.shape === 'point') return ok(v) ? [v] : null;
    return Array.isArray(v) && v.length > 1 && v.every(ok) ? v : null;
  }

  /** The place an inscription or a painted gable is at, on the face of its monument, and the way the face looks. */
  function onFace(plan, rec) {
    const lm = Rome.decor.host(plan, rec.landmarkId);
    if (!lm || !Rome.schema.isPoint(lm.position) || ![rec.x0, rec.x1, rec.z].every(Number.isFinite)) return null;
    const h = ((lm.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), k = rec.face === 'back' ? 1 : -1;
    const along = (rec.x0 + rec.x1) / 2, z = k < 0 ? rec.z : Number.isFinite(rec.zBack) ? rec.zBack : -rec.z;
    const turn = (a, b) => (rec.axis === 'x' ? [b * c - a * s, b * s + a * c] : [a * c - b * s, a * s + b * c]); // world/decor.js
    const [dx, dz] = turn(along, z), out = turn(0, k);
    return { pos: [lm.position[0] + dx, lm.position[1] + dz], out };
  }

  /** The middle of a record: half way along a line, the centre of an outline. */
  function middle(kind, pts) {
    if (pts.length === 1) return pts[0];
    return Rome.schema.KINDS[kind].geometry.shape === 'line' ? G.pointAlong(pts, G.pathLength(pts) / 2) : G.centroid(pts);
  }

  /** What there is to do at a landmark that is more than something to look at, in a few words, else ''. */
  function specialOf(plan, rec) {
    const inside = !!Rome.interiors && Rome.interiors.has(rec.modelId), words = [];
    if (inside) words.push('interior');
    if (rec.special) words.push(rec.special);
    if ((Rome.gamesDoors || []).some((d) => d.record === rec.id)) words[0] = 'game' + (words.length ? ': ' + words[0] : '');
    if (words.length && peopleIn(plan, rec)) words.push('conversations');
    return words.join(', ');
  }

  /** Whether a talking character has their place in the building or its courts. */
  function peopleIn(plan, rec) {
    const box = Rome.modelBox && Rome.modelBox(rec.modelId);
    if (!box) return false;
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
    return plan.records('characters').some((r) => {
      const p = !r.unlisted && (pointsOf('characters', r) || [])[0];
      if (!p) return false;
      const dx = p[0] - rec.position[0], dz = p[1] - rec.position[1], x = dx * c + dz * s, z = -dx * s + dz * c; // as in world/landing.js
      return x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1;
    });
  }

  /** Whether a place is listed under `group`. */
  const inGroup = (p, group) => !group || p.group === group || (group === 'special' && !!p.special);

  /** The doors of the game modes that are places themselves. Their `rec` is made here: `door`, and `host`, the landmark it is in. */
  function doorsOf(plan) {
    const out = [];
    for (const door of Rome.gamesDoors || []) {
      const host = door.travel && plan.get('landmarks', door.record);
      if (!host || !Rome.schema.isPoint(host.position) || !plan.builtRecord(host)) continue;
      const { name, english, about, special } = door.travel, h = ((host.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), [x, y] = door.at;
      const pos = [host.position[0] + x * c + y * s, host.position[1] + x * s - y * c]; // model frame to world, as in ecs/systems/entrances.js
      out.push({ key: 'doors:' + door.record + ':' + door.glyph, kind: 'doors', rec: { id: door.record + ':' + door.glyph, name, special, door, host }, group: host.use, icon: 'special', name, english, about, near: host.name,
        special, pos, pts: [pos], spot: 'door', open: plan.walkable(pos[0], pos[1], 4) });
    }
    return out;
  }

  /** Every named place, by name. */
  function list(plan) {
    const found = new Map(), out = [], landmarks = [];
    for (const [kind, groupOf, spotOf] of SOURCES) {
      for (const rec of plan.records(kind) || []) {
        const name = rec.name || rec.title || rec.label;
        if (!name || rec.unlisted || (kind === 'characters' && !rec.notable) || (kind === 'props' && Rome.propKinds && (Rome.propKinds.get(rec.type) || {}).hidden)) continue;
        const face = kind === 'decor' ? onFace(plan, rec) : null, pts = face ? [face.pos] : pointsOf(kind, rec);
        if (!pts) continue;
        let pos = middle(kind, pts);
        // Of a street or a river that runs out of a limited map, the part that is in it.
        if (!plan.walkable(pos[0], pos[1], 4)) pos = pts.find((p) => plan.walkable(p[0], p[1], 4)) || pos;
        const place = { key: kind + ':' + rec.id, kind, rec, group: groupOf(rec), name, english: rec.english || '', about: rec.description || '', near: '',
          special: kind === 'landmarks' ? specialOf(plan, rec) : '', pos, pts, spot: spotOf(rec), out: face && face.out, open: plan.walkable(pos[0], pos[1], 4) };
        place.icon = ICONS.get(place.group);
        if (kind === 'landmarks') landmarks.push(place);
        const id = kind === 'characters' ? place.key : fold(name), was = found.get(id);
        if (!was) { found.set(id, place); out.push(place); continue; }
        if (was.kind !== kind) continue;
        // another piece of the same: the best one stands for the whole
        const english = was.english || place.english, about = was.about || place.about;
        if (rank(place) < rank(was)) Object.assign(was, place);
        was.english = english;
        was.about = about;
      }
    }
    for (const p of out) if (p.kind !== 'landmarks') p.near = beside(p, landmarks);
    return out.concat(doorsOf(plan), Rome.flats ? Rome.flats.places(plan) : []).sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Which piece of a place one goes to: one that is on the map and still to be seen, nearest the Forum; of a river a wide one. */
  function rank(p) {
    return (p.open ? 0 : 1e6) + (p.spot === 'ground' ? 1e5 : 0) + Math.hypot(p.pos[0], p.pos[1]) - (p.spot === 'bank' ? Math.sqrt(Math.abs(G.signedArea(p.pts))) * 8 : 0);
  }

  function beside(p, landmarks) {
    let best = NEAR, name = '';
    for (const l of landmarks) {
      const d = Math.hypot(l.pos[0] - p.pos[0], l.pos[1] - p.pos[1]);
      if (d < best) { best = d; name = l.name; }
    }
    return name;
  }

  /** A marker of the person's own (ui/usermarks.js) as a place. It brings back the view it was placed from. */
  function ofMark(plan, m) {
    const pos = [m.view.x, m.view.z];
    return { key: 'marks:' + m.id, kind: 'marks', rec: m, group: 'marks', icon: 'marker', name: m.name, english: '', about: m.description, near: '', special: '',
      pos, spot: 'view', view: m.view, open: !plan.limit || plan.walkable(pos[0], pos[1]) };
  }

  // ------------------------------------------------------------------ the search

  /** Text as it is compared: small letters without accents, j as i and v as u, as the Romans wrote them, and words only. */
  function fold(text) {
    return String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['\u2019]s\b/g, '').replace(/j/g, 'i').replace(/v/g, 'u')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }

  const SMALL = new Set(['the', 'of', 'in', 'at', 'on', 'to', 'and', 'a', 'et']);

  /**
   * How many letters `typed` is off the beginning of `word` (wrong, missing, added or two swapped), at most `max` + 1. The
   * beginning, so that a word is found while it is still being typed.
   */
  function offBy(typed, word, max) {
    const n = Math.min(word.length, typed.length + max);
    let old = null, row = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= typed.length; i++) {
      const next = [i];
      for (let j = 1; j <= n; j++) {
        const same = typed[i - 1] === word[j - 1];
        next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (same ? 0 : 1));
        if (old && i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]) next[j] = Math.min(next[j], old[j - 2] + 1);
      }
      old = row;
      row = next;
    }
    return Math.min(max + 1, ...row);
  }

  /** How well one typed word fits one of `words`, 0 to 1. `loose`: spelling mistakes are forgiven. */
  function fit(typed, words, loose) {
    let best = 0;
    for (const w of words) {
      if (w === typed) return 1;
      const longer = Math.min(8, Math.abs(w.length - typed.length)) * 0.01; // of two alike the one nearer in length
      if (w.startsWith(typed)) best = Math.max(best, 0.9 - longer);
      else if (typed.length > 2 && w.includes(typed)) best = Math.max(best, 0.6);
      else if (loose && best < 0.5 && typed.length > 3) {
        const max = typed.length > 6 ? 2 : 1, off = offBy(typed, w, max);
        if (off <= max) best = Math.max(best, 0.6 - off * 0.12 - longer);
      }
    }
    return best;
  }

  const titles = new Map(GROUPS.map(([id, title]) => [id, fold(title).split(' ')]));

  function wordsOf(p) {
    if (!p.words) {
      const names = [p.name].concat(p.english.split(',')).map(fold).filter(Boolean);
      p.words = { names, name: names.join(' ').split(' '), near: fold(p.near).split(' '), about: fold(p.about).split(' '), group: titles.get(p.group),
        special: p.special ? titles.get('special').concat(fold(p.special).split(' ')) : [] };
    }
    return p.words;
  }

  /** How well a place fits what was typed (already folded), 0 for not at all. Every word has to fit something. */
  function score(p, typed) {
    const w = wordsOf(p);
    let words = typed.split(' ');
    if (words.some((t) => !SMALL.has(t))) words = words.filter((t) => !SMALL.has(t));
    let sum = 0;
    for (const t of words) {
      const best = Math.max(fit(t, w.name, true), fit(t, w.group, false) * 0.45, fit(t, w.special, false) * 0.75, fit(t, w.near, false) * 0.4, t.length > 2 ? fit(t, w.about, false) * (p.kind === 'marks' ? 0.8 : 0.35) : 0);
      if (!best) return 0;
      sum += best;
    }
    let s = sum / words.length;
    if (w.names.includes(typed)) s += 1;
    else if (w.names.some((n) => n.startsWith(typed))) s += 0.5;
    return s;
  }

  /** The places that fit `text`, best first. Weak ones are left out when there are much better ones. */
  function search(places, text) {
    const typed = fold(text);
    if (!typed) return places;
    const hits = [];
    for (const p of places) { const s = score(p, typed); if (s) hits.push([s, p]); }
    // equally good: monuments before the rest, footpaths and lanes last, then by name
    const order = (p) => (p.kind === 'marks' ? -1 : p.kind === 'landmarks' || p.kind === 'doors' ? 0 : p.rec.kind === 'footpath' || p.rec.kind === 'vicinalis' ? 2 : 1);
    hits.sort((a, b) => b[0] - a[0] || order(a[1]) - order(b[1]) || a[1].name.localeCompare(b[1].name));
    const least = hits.length ? Math.min(hits[0][0], 1) * 0.33 : 0;
    return hits.filter((h) => h[0] >= least).map((h) => h[1]);
  }

  Rome.places = { GROUPS, list, ofMark, inGroup, search, fold };
})(window.Rome);
