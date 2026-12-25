/**
 * Camps: the buildings inside a permanent camp. A landmark whose model carries a `layout` (written by
 * the model's build script, tools/models/convert.py) is only the wall and the gates; what stands inside is repeated
 * parts of the kits, placed here. Nothing is stored and no building has a record of its own, so the camp moves and turns
 * as one with its landmark.
 *
 *   layout  { pieces: [[model, part, x, y, turn, name]], campus: ring, posts, gates, inside }   in the model's
 *           frame: x to the right of its front, y towards its front, `turn` in degrees clockwise from there
 *
 * A piece is one building, filed in the chunk that holds its middle. Beyond the near level it is drawn with its cheap twin
 * (`<part>_far`), and what is too small to see from there is left out. Inside the wall everything stands on the camp's own
 * level; on the drill ground outside, on the ground. The soldiers are world/garrison.js, which reads the same layout.
 * The posts and the platform of a drill ground that is a square of its own (world/drill.js) are pieces too.
 */
(function (Rome) {
  'use strict';

  /** What the buildings are called when one looks at them: name -> [title, category, description]. */
  const NAMES = {
    principia: ['Headquarters (principia)', 'public', 'A court with rooms for the arms, a cross hall where the commander spoke to his men from a platform, and behind it the shrine where the standards of the guard stood.'],
    praetorium: ['House of a prefect', 'house', 'The praetorian prefects commanded the guard. Their houses in the camp are not known; these stand where a commander lived in other camps.'],
    armamentarium: ['Armoury (armamentarium)', 'public', 'Inscriptions name the armoury of the guard and the men who kept it. In AD 69 the soldiers broke it open and took what came to hand.'],
    valetudinarium: ['Hospital (valetudinarium)', 'public', 'Small rooms along a corridor round a court. The guard had its own doctors.'],
    horreum: ['Granary (horreum)', 'store', 'Thick buttressed walls and a raised floor kept the grain dry.'],
    mars: ['Shrine of Mars', 'temple', 'An inscription names a shrine of Mars in the camp and its keeper. Where it stood is not known.'],
    fortuna: ['Altar of Fortuna Restitutrix', 'temple', 'An altar to Fortune the Restorer was found in the northern part of the camp.'],
    tribune: ['House of a tribune', 'house', 'Each cohort was led by a tribune. In other camps their houses line the main street.'],
    barrack: ['Barracks', 'house', 'Rooms back to back on two floors, reached from a gallery, with the centurions at the wider end. Excavations found two-storey rows like these in the middle of the camp.'],
    stable: ['Stable', 'store', 'About one guardsman in ten rode. Their horses stood in open stalls either side of a middle wall.'],
    fabrica: ['Workshop (fabrica)', 'store', 'Smiths, leather workers and carpenters mended the arms and gear of the cohorts here.'],
    practice: ['Practice ground', 'public', 'Recruits fenced against a post as tall as a man, with a wooden sword and a wicker shield twice the weight of the real ones.'],
    tribunal: ['Platform of the drill ground', 'public', 'From here the officers watched the drill and spoke to the men. An inscription mentions the platform (tribunal) of the camp.'],
    lacus: ['Fountain basin', 'water', 'Piped water for the men who lived in the rows round it.'],
  };

  /** Parts drawn only near by, and what a wall of the plain barracks may be instead of brick. */
  const SMALL = new Set(['stakes', 'targets', 'altar', 'lacus']);
  const WALLS = ['brick', 'brick', 'stucco_ochre', 'brick', 'plaster_ochre_faded', 'brick', 'plaster_cream'];
  const DADO = ['painted_red_faded', 'painted_red_faded', 'stucco_ochre', 'painted_red_faded', 'brick_pale'];

  function layoutOf(rec) {
    const raw = rec.modelId && Rome.data.get('model/' + rec.modelId);
    return (raw && raw.layout) || null;
  }

  /** The camps of the plan: [{ rec, layout }]. */
  function camps(plan) {
    const out = [];
    for (const rec of plan.records('landmarks')) {
      const layout = Rome.schema.isPoint(rec.position) && layoutOf(rec);
      if (layout) out.push({ rec, layout });
    }
    return out;
  }

  /** From the camp's frame to the plan: (x, y) => [x, z]. */
  function place(rec) {
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), [px, pz] = rec.position;
    return (x, y) => [px + x * c + y * s, pz + x * s - y * c];
  }

  /** The parts of a building: { near, far } (lists of a model's part), `far` null for what is not drawn from afar. */
  function partsOf(model, part) {
    const m = Rome.models.get(model);
    if (!m || !m[part]) return null;
    return { near: m[part], far: SMALL.has(part) ? null : m[part + '_far'] || (part === 'near' && m.far) || m[part] };
  }

  function index(plan, ground) {
    const pieces = [], standins = new Map(), shapes = [];
    for (const { rec, layout } of camps(plan)) {
      const to = place(rec), base = ground.heightAt(rec.position[0], rec.position[1]), [x0, y0, x1, y1] = layout.inside, heading = rec.headingDeg || 0;
      layout.pieces.forEach(([model, part, x, y, turn, name], i) => {
        const p = to(x, y), id = 'camp@' + rec.id + ':' + i, words = NAMES[name];
        if (!partsOf(model, part)) return;
        const inside = x > x0 && x < x1 && y > y0 && y < y1;
        const it = { m: model, p: part, x: p[0], y: inside ? base : ground.heightAt(p[0], p[1]), z: p[1], h: heading + turn, name, n: i };
        const sig = [it.m, it.p, it.x, it.y, it.z, it.h].map((v) => (typeof v === 'number' ? v.toFixed(2) : v)).join(' ');
        pieces.push({ id, col: plan.chunkCol(p[0]), row: plan.chunkRow(p[1]), record: { id }, items: [it], sig });
        standins.set(id, { id, kind: 'camps', title: words[0], category: words[1], description: words[2], grade: 'D', tag: 'Inferred', sourceIds: [] });
      });
      if (layout.campus) shapes.push({ kind: 'camps', record: null, ring: layout.campus.map(([x, y]) => to(x, y)), cover: false });
    }
    for (const F of Rome.drill ? Rome.drill.fieldsOf(plan) : []) {
      F.pieces.forEach(([model, part, x, z, h, name], i) => {
        if (!partsOf(model, part)) return;
        const id = 'drill@' + F.rec.id + ':' + i, words = NAMES[name], it = { m: model, p: part, x, y: ground.heightAt(x, z), z, h, name, n: i };
        pieces.push({ id, col: plan.chunkCol(x), row: plan.chunkRow(z), record: { id }, items: [it], sig: [model, part, x.toFixed(2), it.y.toFixed(2), z.toFixed(2), h.toFixed(2)].join(' ') });
        standins.set(id, { id, kind: 'camps', title: words[0], category: words[1], description: words[2], grade: 'D', tag: 'Inferred', sourceIds: [] });
      });
    }
    return { pieces, cover: [], standins, shapes };
  }

  const STEP = 900; // corners drawn in one step

  function* drawSteps(mb, piece, terrain, surf, grade) {
    const cheap = Rome.lod && Rome.lod.cheap(piece);
    for (const it of piece.items) {
      const found = partsOf(it.m, it.p), parts = found && (cheap ? found.far : found.near);
      if (!parts) continue;
      const h = (it.h * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), swap = {};
      if (it.name === 'barrack') { swap.brick = WALLS[it.n % WALLS.length]; swap.painted_red_faded = DADO[it.n % DADO.length]; }
      let since = 0;
      for (const part of parts) {
        const base = surf(swap[part.key] || part.key), p = part.positions, ix = part.indices, ao = part.ao;
        const v = (k) => {
          const i = ix[k] * 3, q = [it.x + p[i] * c - p[i + 2] * s, it.y + p[i + 1], it.z + p[i] * s + p[i + 2] * c];
          if (ao) q[3] = ao[k] / 255;
          return q;
        };
        for (let k = 0; k < ix.length; k += 3) {
          mb.raw(v(k), v(k + 1), v(k + 2), base, grade);
          if ((since += 3) >= STEP) { since = 0; yield; }
        }
      }
      if (it.name === 'fabrica' && mb.detail !== 'far') for (const u of [-9, 8]) mb.emit({ t: 'smoke', x: it.x + u * c, y: it.y + 9.9, z: it.z + u * s, s: 0.9, rise: 0.7, life: 6, n: 7, soot: 0.8, thick: 0.45, heat: 0.4 }); // the forges
      yield;
    }
  }

  function draw(mb, piece, terrain, surf, grade) {
    for (const _ of drawSteps(mb, piece, terrain, surf, grade)) { /* run to the end */ }
  }

  Rome.camps = { index, draw, drawSteps, layoutOf, place, partsOf, camps };
  if (Rome.derived) Rome.derived.register('camps', Rome.camps, 'blocks'); // in front of the houses, which keep off the drill ground
})(window.Rome);
