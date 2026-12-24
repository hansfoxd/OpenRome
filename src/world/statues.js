/**
 * Statues: a small kit of low-poly statue types in marble and bronze, and the rules that
 * stand them where Rome had them. Derived like vegetation and the landmark surrounds (plan/derived.js, 'late'
 * phase): nothing generated is stored, everything is grade D, and a few named statues come from `statues` plan
 * records (data/city/statues.js).
 *
 * Types (palette keys: marble, bronze, bronze_gilt on a travertine base): `standing` (honorific figure on a base),
 * `togate`, `equestrian` (bronze rider on a tall pedestal), `seated` (a god on a throne), `chariot` (a quadriga
 * for the top of an arch) and `lararium` (the pillar shrine of the Lares Compitales at a street corner).
 * Bronze is bare; marble is painted, in one of eight sets of colours (render/ornament.js).
 * The geometry is plain boxes and 6 to 8 sided frusta built once per type; a statue is that template stamped
 * into the chunk's merged mesh (no mesh per statue). Bases are solid, figures are not.
 *
 * Rules, in priority order (a chunk keeps at most CHUNK_TRIS generated triangles, the first rules winning):
 *  1 named      plan records of kind `statues`, as entered;
 *  2 arch tops  a quadriga on the flat top of every landmark named Arcus (the model's own top face);
 *  3 pediments  an acroterion statue on each end of the roof ridge of a large temple on a street or square (a long,
 *               narrow top of the model); never on ordinary buildings;
 *  4 monuments  honorific statues on bases round the outside of a monumental landmark's footprint, but only where
 *               that side faces public ground (a street, a square, a paved precinct) or is a temple's front: honorific
 *               statues stood where people gathered, not along back or side walls that look on empty ground. A god or
 *               two before a temple's front, denser galleries at theatres, baths and porticoes;
 *  5 fora       along the inside of the outline of every paved square (plaza footprint);
 *  6 compita    a lararium at a street corner: at junctions of three or more streets (rural roads do not count) and at the mouths of the
 *               neighbourhood lanes, at most one per COMPITUM_GAP metres, likelier in dense regions. Its slab carries a
 *               dedication chosen by where it stands (world/compita.js).
 * Every spot keeps off whatever stands on the ground (surrounds.blockers) and off steep ground.
 */
(function (Rome) {
  'use strict';

  const CHUNK_TRIS = 6000; // generated statues per chunk (the chunk cap is 60,000)
  const COMPITUM_GAP = 55; // m between lararia
  const WAYSIDE_GAP = 650, WAYSIDE_SHARE = 0.4; // m between altars on the rural roads, and the share of their crossings that may have one
  const ROW_GAP = 9; // m between honorific statues round a monument
  const GALLERY_GAP = 6; // theatres, baths, porticoes
  const FORUM_GAP = 10;
  const OUT = 2.6; // m from a footprint's edge to the base
  const IN = 2.8; // m from a square's outline
  const WAY = 3; // m either side of the way in to a building
  const SEED = 29;
  const PUBLIC_STREET = 7; // m from a street's edge: a frontage this near a street is public
  const PUBLIC_SQUARE = 8; // m from a square's outline
  const isPoint = (p) => Rome.schema.isPoint(p);

  // ------------------------------------------------------------------ templates
  const MAT = { marble: 'marble', bronze: 'bronze', gilt: 'bronze_gilt' };
  const BASE = 'travertine';
  const TABLET = { x0: -0.29, x1: 0.29, y0: 0.32, y1: 0.88, v: 0.375 }; // the lettered band of a lararium, and its front plane

  /** `key`: a palette key, or what is painted there (`dress`). `flat` is the one colour of a painted triangle, for who can't draw the pattern (props, preview pictures). */
  function add(t, key, solid, a, b, c, n) {
    if (typeof key === 'string') { t.push({ k: key, solid, v: [a, b, c], n }); return; }
    let u = [a, b, c].map((p) => Math.atan2(p[0] - key.x, p[2] - key.z) / Math.PI);
    if (Math.max(...u) - Math.min(...u) > 1) u = u.map((q) => (q < 0 ? q + 2 : q)); // across the back
    const head = key.kind === Rome.ornament.KIND.HEAD, flat = head ? (n[1] > 0.5 ? 'paint_hair' : 'paint_skin') : Rome.ornament.CLOTHES[key.variant][1];
    t.push({ k: 'marble', flat, solid, v: [a, b, c], n, paint: [a, b, c].map((p, i) => [u[i], Rome.ornament.at(key.kind, key.variant, (p[1] - key.y0) / (key.y1 - key.y0))]) });
  }
  /**
   * What the parts of a figure at (x, z) are drawn in, its clothes from y0 to y1 and its head from y1 to `top`: { cloth, head, skin, hair, held }.
   * Bronze is bronze all over; marble was painted, and `variant` says in which colours.
   */
  function dress(m, variant, x, z, y0, y1, top) {
    if (m !== 'marble') return { cloth: m, head: m, skin: m, hair: m, held: m };
    const K = Rome.ornament.KIND;
    return {
      cloth: { kind: K.CLOTH, variant, x, z, y0, y1 }, head: { kind: K.HEAD, variant, x, z, y0: y1, y1: top },
      skin: variant < 4 ? 'paint_skin' : 'paint_skin_pale', hair: 'paint_hair', held: 'paint_gold',
    };
  }
  function quad(t, key, solid, a, b, c, d, n) { add(t, key, solid, a, b, c, n); add(t, key, solid, a, c, d, n); }
  function box(t, key, solid, x0, y0, z0, x1, y1, z1) {
    quad(t, key, solid, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]);
    quad(t, key, solid, [x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], [0, -1, 0]);
    quad(t, key, solid, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    quad(t, key, solid, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
    quad(t, key, solid, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
    quad(t, key, solid, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  }
  /** A frustum on y from y0 (radius r0, centre c0) to y1 (radius r1, centre c1); r1 = 0 is a cone. */
  function frust(t, key, solid, c0, c1, r0, r1, y0, y1, sides) {
    const ring = (c, r, y) => {
      const o = [];
      for (let i = 0; i < sides; i++) { const a = (Math.PI * 2 * (i + 0.5)) / sides; o.push([c[0] + r * Math.cos(a), y, c[1] + r * Math.sin(a)]); }
      return o;
    };
    const lo = ring(c0, r0, y0), hi = ring(c1, r1, y1);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const a = (Math.PI * 2 * (i + 1)) / sides;
      const n = [Math.cos(a), 0.2, Math.sin(a)];
      add(t, key, solid, lo[i], lo[j], hi[j], n);
      if (r1 > 0) add(t, key, solid, lo[i], hi[j], hi[i], n);
    }
    for (let i = 1; i < sides - 1; i++) {
      if (r1 > 0) add(t, key, solid, hi[0], hi[i], hi[i + 1], [0, 1, 0]);
      add(t, key, solid, lo[0], lo[i], lo[i + 1], [0, -1, 0]);
    }
  }

  function plinth(t, w, d, h, tall) {
    box(t, BASE, true, -w - 0.1, -0.5, -d - 0.1, w + 0.1, 0.2, d + 0.1);
    box(t, BASE, true, -w, 0.2, -d, w, h, d);
    box(t, BASE, true, -w - 0.08, h, -d - 0.08, w + 0.08, h + 0.15, d + 0.08);
    return h + 0.15 + (tall || 0);
  }

  const BUILD = {
    standing(m, variant) {
      const t = [], y = plinth(t, 0.4, 0.4, 1.2), D = dress(m, variant, 0, 0, y + 0.85, y + 1.55, y + 1.8);
      frust(t, D.skin, false, [-0.1, 0], [-0.1, 0], 0.09, 0.08, y, y + 0.9, 6);
      frust(t, D.skin, false, [0.1, 0], [0.1, 0], 0.09, 0.08, y, y + 0.9, 6);
      frust(t, D.cloth, false, [0, 0], [0, 0], 0.2, 0.26, y + 0.9, y + 1.55, 8);
      frust(t, D.head, false, [0, 0.02], [0, 0.02], 0.1, 0.09, y + 1.55, y + 1.8, 6);
      box(t, D.skin, false, -0.34, y + 0.95, -0.07, -0.26, y + 1.5, 0.07);
      box(t, D.skin, false, 0.26, y + 1.05, -0.07, 0.34, y + 1.5, 0.07);
      box(t, D.held, false, 0.3, y + 1.5, -0.04, 0.36, y + 2.1, 0.04); // a raised spear or sceptre
      return t;
    },
    togate(m, variant) {
      const t = [], y = plinth(t, 0.4, 0.4, 1.2), D = dress(m, variant, 0, 0, y, y + 1.55, y + 1.8);
      frust(t, D.cloth, false, [0, 0], [0, 0], 0.3, 0.27, y, y + 1.0, 8);
      frust(t, D.cloth, false, [0, 0], [0, 0], 0.27, 0.24, y + 1.0, y + 1.55, 8);
      box(t, D.cloth, false, -0.2, y + 0.85, 0.2, 0.26, y + 1.4, 0.3); // the sinus across the chest
      box(t, D.cloth, false, -0.34, y + 0.95, -0.1, -0.26, y + 1.5, 0.1);
      box(t, D.skin, false, 0.2, y + 1.1, 0.16, 0.32, y + 1.5, 0.3);
      frust(t, D.head, false, [0, 0.02], [0, 0.02], 0.1, 0.09, y + 1.55, y + 1.8, 6);
      return t;
    },
    equestrian(m, variant) {
      const t = [];
      box(t, BASE, true, -1.1, -0.5, -2.0, 1.1, 0.3, 2.0);
      box(t, BASE, true, -0.9, 0.3, -1.8, 0.9, 2.4, 1.8);
      box(t, BASE, true, -1.05, 2.4, -1.95, 1.05, 2.6, 1.95);
      const y = 2.6, D = dress(m, variant, 0, -0.05, y + 1.75, y + 2.4, y + 2.65);
      box(t, m, false, -0.3, y + 1.0, -0.95, 0.3, y + 1.75, 0.85); // body
      for (const x of [-0.18, 0.18]) for (const z of [-0.75, 0.65]) box(t, m, false, x - 0.07, y, z - 0.07, x + 0.07, y + 1.0, z + 0.07);
      box(t, m, false, 0.1, y + 0.55, 0.5, 0.24, y + 1.0, 0.8); // raised foreleg
      box(t, m, false, -0.12, y + 1.45, 0.7, 0.12, y + 2.15, 0.98); // neck
      box(t, m, false, -0.1, y + 1.85, 0.9, 0.1, y + 2.15, 1.45); // head
      box(t, m, false, -0.05, y + 1.0, -1.2, 0.05, y + 1.7, -0.95); // tail
      box(t, D.skin, false, -0.4, y + 1.3, -0.15, -0.32, y + 1.8, 0.1);
      box(t, D.skin, false, 0.32, y + 1.3, -0.15, 0.4, y + 1.8, 0.1);
      frust(t, D.cloth, false, [0, -0.05], [0, -0.05], 0.17, 0.2, y + 1.75, y + 2.4, 8);
      frust(t, D.head, false, [0, -0.05], [0, -0.05], 0.09, 0.09, y + 2.4, y + 2.65, 6);
      box(t, D.skin, false, 0.2, y + 2.0, -0.1, 0.27, y + 2.7, 0.0); // the raised right arm
      return t;
    },
    seated(m, variant) {
      const t = [], D = dress(m, variant, 0, -0.1, 1.4, 2.95, 3.3);
      box(t, BASE, true, -0.9, -0.5, -0.8, 0.9, 0.2, 0.8);
      box(t, BASE, true, -0.75, 0.2, -0.65, 0.75, 1.4, 0.65);
      box(t, m, false, -0.55, 1.4, -0.5, 0.55, 1.9, 0.5); // throne seat
      box(t, m, false, -0.55, 1.9, -0.5, 0.55, 3.2, -0.35); // back
      box(t, m, false, -0.55, 1.9, -0.35, -0.42, 2.4, 0.5);
      box(t, m, false, 0.42, 1.9, -0.35, 0.55, 2.4, 0.5);
      box(t, D.cloth, false, -0.34, 1.9, -0.1, 0.34, 2.15, 0.7); // thighs
      box(t, D.cloth, false, -0.3, 1.4, 0.55, -0.1, 1.95, 0.7);
      box(t, D.cloth, false, 0.1, 1.4, 0.55, 0.3, 1.95, 0.7);
      frust(t, D.cloth, false, [0, -0.1], [0, -0.1], 0.3, 0.33, 2.15, 2.95, 8);
      frust(t, D.head, false, [0, -0.1], [0, -0.1], 0.12, 0.11, 2.95, 3.3, 6);
      frust(t, D.held, false, [0.5, 0.15], [0.5, 0.15], 0.03, 0.03, 1.9, 3.5, 4); // sceptre
      box(t, D.skin, false, 0.3, 2.35, -0.05, 0.4, 2.55, 0.2);
      return t;
    },
    chariot(m) {
      const t = [];
      box(t, BASE, false, -2.4, -0.2, -1.3, 2.4, 0.4, 2.0);
      const y = 0.4;
      box(t, m, false, -0.7, y, -1.2, 0.7, y + 0.8, -0.2); // car
      box(t, m, false, 0.7, y, -1.1, 0.8, y + 0.9, -0.3); // wheels, as discs
      box(t, m, false, -0.8, y, -1.1, -0.7, y + 0.9, -0.3);
      for (const x of [-1.5, -0.5, 0.5, 1.5]) {
        box(t, m, false, x - 0.2, y + 0.5, 0.1, x + 0.2, y + 1.1, 1.25);
        box(t, m, false, x - 0.09, y, 0.9, x + 0.09, y + 0.5, 1.1);
        box(t, m, false, x - 0.09, y, 0.15, x + 0.09, y + 0.5, 0.35);
        box(t, m, false, x - 0.08, y + 0.9, 1.05, x + 0.08, y + 1.45, 1.3);
        box(t, m, false, x - 0.08, y + 1.3, 1.25, x + 0.08, y + 1.55, 1.7);
      }
      frust(t, m, false, [0, -0.7], [0, -0.7], 0.2, 0.23, y + 0.8, y + 1.55, 8);
      frust(t, m, false, [0, -0.7], [0, -0.7], 0.1, 0.09, y + 1.55, y + 1.8, 6);
      box(t, m, false, 0.2, y + 1.2, -0.7, 0.3, y + 1.8, -0.6);
      return t;
    },
    lararium(m) {
      const t = [];
      box(t, BASE, true, -0.45, -0.4, -0.45, 0.45, 0.25, 0.45);
      box(t, BASE, true, -0.35, 0.25, -0.35, 0.35, 1.45, 0.35);
      box(t, 'marble', true, TABLET.x0 - 0.04, TABLET.y0 - 0.02, 0.35, TABLET.x1 + 0.04, TABLET.y1 + 0.02, TABLET.v); // the inscribed slab
      box(t, 'painted_red', false, -0.2, 1.0, 0.35, 0.2, 1.4, 0.38); // the painted niche, over a ledge
      box(t, BASE, false, -0.24, 0.94, 0.35, 0.24, 1.0, 0.5);
      box(t, BASE, true, -0.45, 1.45, -0.45, 0.45, 1.6, 0.45);
      frust(t, 'tile', false, [0, 0], [0, 0], 0.62, 0, 1.6, 2.0, 4);
      for (const e of [-1, 1]) { // the two Lares: tunic, head and the arm that lifts the drinking horn
        frust(t, 'bronze', false, [e * 0.09, 0.43], [e * 0.09, 0.43], 0.055, 0.035, 1.0, 1.22, 6);
        frust(t, 'bronze', false, [e * 0.09, 0.43], [e * 0.09, 0.43], 0.028, 0.024, 1.22, 1.29, 6);
        box(t, 'bronze', false, e * 0.135 - 0.012, 1.16, 0.418, e * 0.135 + 0.012, 1.33, 0.442);
      }
      return t;
    },
    wayside(m) {
      const t = [];
      box(t, 'tufa', true, -0.42, -0.4, -0.36, 0.42, 0.16, 0.36);
      box(t, 'tufa', true, -0.32, 0.16, -0.26, 0.32, 0.82, 0.26);
      box(t, 'tufa', true, -0.4, 0.82, -0.34, 0.4, 0.96, 0.34);
      for (const e of [-1, 1]) box(t, 'tufa', true, e * 0.33 - 0.07, 0.96, -0.3, e * 0.33 + 0.07, 1.06, 0.3); // the bolsters either side of the hearth
      return t;
    },
  };

  /** The full and far (base and one block) template of each type and material, built on first use. `look`: a number that settles the colours of a marble one. */
  const made = new Map();
  function template(type, mat, look) {
    const key = type === 'lararium' ? 'bronze' : MAT[mat] || 'marble', variant = key === 'marble' ? (look || 0) % Rome.ornament.VARIANTS : 0;
    const id = type + '|' + mat + '|' + variant;
    if (made.has(id)) return made.get(id);
    const full = BUILD[type](key, variant);
    const far = full.filter((q) => q.solid);
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const q of full) if (!q.solid) for (const v of q.v) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], v[i]); hi[i] = Math.max(hi[i], v[i]); }
    if (hi[0] > lo[0]) box(far, type === 'lararium' ? BASE : full.some((q) => q.paint) ? Rome.ornament.CLOTHES[variant][1] : key, false, lo[0], lo[1], lo[2], hi[0], hi[1], hi[2]);
    const out = { full, far, tris: full.length, farTris: far.length };
    made.set(id, out);
    return out;
  }
  const TYPES = Object.keys(BUILD);

  // ------------------------------------------------------------------ small helpers
  function hash(str) {
    let h = 2166136261 ^ SEED;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const unit = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };

  /** Highest flat top and roof ridge of a model, in the model's own frame, or null. Cached per model. */
  const tops = new Map();
  function topsOf(modelId) {
    if (tops.has(modelId)) return tops.get(modelId);
    const model = Rome.models.get(modelId);
    let out = null;
    if (model && model.L0) {
      let maxY = -Infinity, flatY = -Infinity;
      const ups = [];
      for (const part of model.L0) {
        const p = part.positions, ix = part.indices;
        for (let k = 0; k < ix.length; k += 3) {
          const a = ix[k] * 3, b = ix[k + 1] * 3, c = ix[k + 2] * 3;
          for (const i of [a, b, c]) maxY = Math.max(maxY, p[i + 1]);
          const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
          const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const l = Math.hypot(nx, ny, nz);
          if (l > 0.8 && ny > 0.95 * l) { // an upward face of 0.4 m2 or more
            ups.push([p[a + 1], [p[a], p[a + 2], p[b], p[b + 2], p[c], p[c + 2]]]);
            flatY = Math.max(flatY, p[a + 1]);
          }
        }
      }
      out = { maxY };
      const ext = (pts) => {
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (const q of pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
        return { x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, ex: x1 - x0, ez: z1 - z0 };
      };
      const flat = [];
      for (const [y, v] of ups) if (y > flatY - 0.2) flat.push([v[0], v[1]], [v[2], v[3]], [v[4], v[5]]);
      if (flat.length) out.flat = Object.assign({ y: flatY }, ext(flat));
      // the ridge: vertices within 0.6 m of the highest point
      const hi = [];
      for (const part of model.L0) {
        const p = part.positions;
        for (let i = 0; i < p.length; i += 3) if (p[i + 1] >= maxY - 0.6) hi.push([p[i], p[i + 2]]);
      }
      if (hi.length) out.ridge = Object.assign({ y: maxY }, ext(hi));
    }
    tops.set(modelId, out);
    return out;
  }

  // ------------------------------------------------------------------ index
  const TEMPLE = /^(Templum|Aedes)\b/;
  const GALLERY = /^(Theatrum|Thermae|Porticus|Septem Aulae|Basilica)\b/;
  const SKIP = /^(Amphitheatrum|Circus|Stadium|Castra|Horti|Colosseum|Basalt|Meta|Colossus|Ludus|Armamentarium|Summum|Lapis|Ianus|Lacus|Sacellum|Ficus|Columnae|Mausoleum|Ara Incendii)\b/;

  function index(plan, ground) {
    const items = []; // { pr, t, mat, x, y, z, f, s, id, owner, tris }
    const heightAt = (x, z) => ground.heightAt(x, z);
    const regions = Rome.regions ? Rome.regions.of(plan) : null;
    const levelAt = (x, z) => { const r = regions && regions.at(x, z); return r && Number.isFinite(r.level) ? r.level : 1; };
    const blockers = Rome.surrounds.blockers(plan);
    const flat = (x, z, tol) => {
      const h = heightAt(x, z);
      return Math.abs(heightAt(x + 0.8, z) - h) < tol && Math.abs(heightAt(x - 0.8, z) - h) < tol
        && Math.abs(heightAt(x, z + 0.8) - h) < tol && Math.abs(heightAt(x, z - 0.8) - h) < tol;
    };
    // the ways from the street to the doors (`approach` of a landmark) stay open: no statue on them
    const ways = plan.records('landmarks').map((r) => r.approach).filter((w) => Array.isArray(w) && w.length > 1 && w.every(isPoint));
    // and so do the routes over the squares (road kind `iter`)
    const routes = plan.roads ? Rome.roads.routePolygons(plan.roads) : [];
    const onWay = (x, z) => routes.some((r) => Rome.geom.pointInRing(x, z, r)) || ways.some((w) => w.some((a, i) => {
      const b = w[i + 1] || a, dx = b[0] - a[0], dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < WAY;
    }));
    const clear = (x, z, skip) => !(onWay(x, z) || blockers.hit(x, z, skip) || blockers.hit(x + 0.9, z, skip) || blockers.hit(x - 0.9, z, skip)
      || blockers.hit(x, z + 0.9, skip) || blockers.hit(x, z - 0.9, skip)) && flat(x, z, 0.45);
    // public ground: near a street (any kind but a footpath, a rural road or a stairway) or a paved square
    const PG = 16, streets = new Map();
    for (const e of (plan.roads && plan.roads.edges) || []) {
      if (e.kind === 'footpath' || (Rome.roadkinds && (Rome.roadkinds.of(e.kind).rural || Rome.roadkinds.of(e.kind).draw.stairs))) continue;
      for (const sm of e.samples) {
        const k = Math.floor(sm.x / PG) + ',' + Math.floor(sm.z / PG);
        if (!streets.has(k)) streets.set(k, []);
        streets.get(k).push([sm.x, sm.z, sm.half || 3]);
      }
    }
    const squareRings = plan.records('footprints')
      .filter((r) => r.type === 'plaza' && Array.isArray(r.polygon) && r.polygon.length >= 3 && r.polygon.every(isPoint)).map((r) => r.polygon);
    const squareBoxes = squareRings.map((r) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))]);
    const ringDist = (x, z, r) => {
      if (Rome.geom.pointInRing(x, z, r)) return 0;
      let best = Infinity;
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
      }
      return best;
    };
    const publicAt = (x, z, reach) => {
      const i = Math.floor(x / PG), j = Math.floor(z / PG);
      for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
        for (const q of streets.get(a + ',' + b) || []) if (Math.hypot(q[0] - x, q[1] - z) <= q[2] + (reach || PUBLIC_STREET)) return true;
      }
      const m = PUBLIC_SQUARE + 1e-6;
      return squareRings.some((r, k) => { const b = squareBoxes[k]; return x >= b[0] - m && x <= b[2] + m && z >= b[1] - m && z <= b[3] + m && ringDist(x, z, r) <= PUBLIC_SQUARE; });
    };
    const compita = Rome.compita;
    if (compita) compita.clear('statues');
    const put = (pr, t, mat, x, z, f, s, id, owner, y) => {
      const it = { pr, t, mat, x, y: y === undefined ? heightAt(x, z) : y, z, f, s: s || 1, id, owner, tris: template(t, mat).tris };
      if (t === 'lararium' && compita) {
        it.shrine = compita.add('statues', plan, x, z, id);
        it.tris += compita.tris(it.shrine, TABLET);
      }
      items.push(it);
    };

    // 1 named records
    for (const rec of plan.records('statues')) {
      if (!isPoint(rec.position) || !BUILD[rec.statueType]) continue;
      const h = ((rec.headingDeg || 0) * Math.PI) / 180;
      const [x, z] = rec.position;
      put(0, rec.statueType, rec.material || 'bronze', x, z, [Math.sin(h), -Math.cos(h)], rec.scale || 1, rec.id, rec, heightAt(x, z) + (rec.lift || 0));
    }

    // 2 and 3: arches and temples, from the model's own top
    const hosts = Rome.occupancy.hosts(plan).filter((h) => h.kind === 'landmarks' && isPoint(h.record.position) && plan.builtRecord(h.record, 5));
    for (const host of hosts) {
      const rec = host.record, name = rec.name || '';
      if (!rec.modelId || !Rome.models.get(rec.modelId)) continue;
      const tp = topsOf(rec.modelId);
      if (!tp) continue;
      const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
      const [x, z] = rec.position, y = heightAt(x, z);
      const world = (lx, lz) => [x + lx * c - lz * s, z + lx * s + lz * c];
      const front = [s, -c];
      if (/^Arcus\b/.test(name) && tp.flat && Math.max(tp.flat.ex, tp.flat.ez) >= 3.5 && tp.flat.y >= 6) {
        const f = tp.flat, alongX = f.ex >= f.ez; // the passage runs across the shorter way
        const p = world(f.cx, f.cz);
        put(1, 'chariot', 'gilt', p[0], p[1], alongX ? front : [-front[1], front[0]], Math.min(1.3, Math.max(0.7, Math.max(f.ex, f.ez) / 5.2)),
          'statues-' + rec.id + '-quadriga', rec, y + f.y);
      } else if (TEMPLE.test(name) && tp.ridge) {
        const r = tp.ridge, long = Math.max(r.ex, r.ez), short = Math.min(r.ex, r.ez);
        const [cx, cz] = world(r.cx, r.cz);
        if (r.y >= 8 && long >= 10 && long >= 3 * short && publicAt(cx, cz, 22)) {
          const alongZ = r.ez >= r.ex; // gable end towards the front (the model's -Z)
          const ends = alongZ ? [[r.cx, r.z0 + 0.5], [r.cx, r.z1 - 0.5]] : [[r.x0 + 0.5, r.cz], [r.x1 - 0.5, r.cz]];
          ends.forEach((e, i) => {
            const p = world(e[0], e[1]);
            const out = alongZ ? (i === 0 ? front : [-front[0], -front[1]]) : (i === 0 ? [-front[1], front[0]] : [front[1], -front[0]]);
            put(2, 'standing', 'marble', p[0], p[1], out, 0.8, 'statues-' + rec.id + '-acroterion' + i, rec, y + r.y - 0.3);
          });
        }
      }
    }

    // 4 round monuments
    for (const host of hosts) {
      const rec = host.record, name = rec.name || '';
      if (!rec.modelId || SKIP.test(name) || Rome.occupancy.setting(host) !== 'monumental') continue;
      const fp = Rome.surrounds.footprint(host);
      if (!fp || fp.edge.length < 12) continue;
      const rand = rng(hash(rec.id));
      const h = ((rec.headingDeg || 0) * Math.PI) / 180;
      const front = [Math.sin(h), -Math.cos(h)];
      const gap = GALLERY.test(name) ? GALLERY_GAP : /^Arcus\b/.test(name) ? 14 : ROW_GAP;
      const cap = Math.min(28, Math.round(fp.edge.length / gap));
      const mid = [(fp.box[0] + fp.box[2]) / 2, (fp.box[1] + fp.box[3]) / 2];
      const cands = [];
      for (const e of fp.edge) {
        let nx = 0, nz = 0;
        for (let k = 0; k < 12; k++) {
          const a = (Math.PI * 2 * k) / 12, dx = Math.cos(a), dz = Math.sin(a);
          if (!fp.inside(e[0] + dx * 1.5, e[1] + dz * 1.5)) { nx += dx; nz += dz; }
        }
        if (Math.hypot(nx, nz) < 0.4) continue;
        const n = unit(nx, nz), px = e[0] + n[0] * OUT, pz = e[1] + n[1] * OUT;
        if (fp.inside(px, pz) || fp.inside(px + n[0], pz + n[1])) continue;
        // honorific statues go where people were: a side that looks on a street or square, or a temple's front
        const templeFront = TEMPLE.test(name) && n[0] * front[0] + n[1] * front[1] > 0.5;
        if (!templeFront && !publicAt(px + n[0] * 3, pz + n[1] * 3)) continue;
        cands.push({ x: px, z: pz, n, ang: Math.atan2(pz - mid[1], px - mid[0]) });
      }
      cands.sort((a, b) => a.ang - b.ang);
      const shift = Math.floor(rand() * cands.length);
      const chosen = [];
      for (let i = 0; i < cands.length && chosen.length < cap; i++) {
        const q = cands[(i + shift) % cands.length];
        if (chosen.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < gap)) continue;
        if (!clear(q.x, q.z, rec)) continue;
        chosen.push(q);
      }
      let gods = TEMPLE.test(name) ? 2 : 0;
      chosen.sort((a, b) => (b.n[0] * front[0] + b.n[1] * front[1]) - (a.n[0] * front[0] + a.n[1] * front[1]));
      chosen.forEach((q, i) => {
        const r = rand();
        let t = 'standing', mat = r < 0.4 ? 'bronze' : 'marble';
        if (gods > 0 && q.n[0] * front[0] + q.n[1] * front[1] > 0.5) { t = 'seated'; mat = 'marble'; gods--; }
        else if (r > 0.97 && gap >= ROW_GAP) { t = 'equestrian'; mat = 'bronze'; }
        else if (r > 0.55) t = 'togate';
        put(3, t, mat, q.x, q.z, q.n, 1, 'statues-' + rec.id + '-' + i, rec);
      });
    }

    // 5 fora: inside the outline of each paved square
    for (const rec of plan.records('footprints')) {
      if (rec.type !== 'plaza' || !Array.isArray(rec.polygon) || rec.polygon.length < 3 || !rec.polygon.every(isPoint)) continue;
      if (/Colosseum/.test(rec.name || '')) continue;
      const ring = rec.polygon, rand = rng(hash(rec.id));
      let acc = FORUM_GAP / 2, count = 0;
      for (let i = 0; i < ring.length && count < 60; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 6) { acc = Math.max(0, acc - len); continue; }
        const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
        let nrm = [d[1], -d[0]];
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        if (!Rome.geom.pointInRing(mx + nrm[0] * IN, mz + nrm[1] * IN, ring)) nrm = [-nrm[0], -nrm[1]];
        for (let s = acc; s < len - 2.5 && count < 60; s += FORUM_GAP) {
          if (s < 2.5) continue;
          const x = a[0] + d[0] * s + nrm[0] * IN, z = a[1] + d[1] * s + nrm[1] * IN;
          if (!Rome.geom.pointInRing(x, z, ring) || !clear(x, z, rec)) continue;
          const r = rand();
          const t = r < 0.03 ? 'equestrian' : r < 0.45 ? 'togate' : 'standing';
          put(4, t, t === 'equestrian' || rand() < 0.45 ? 'bronze' : 'marble', x, z, nrm, 1, 'statues-' + rec.id + '-' + count, rec);
          count++;
        }
        acc = ((acc - len) % FORUM_GAP + FORUM_GAP) % FORUM_GAP;
      }
    }

    // 6 compita: lararia at street corners
    const near = new Map();
    const free = (x, z) => {
      const i = Math.floor(x / COMPITUM_GAP), j = Math.floor(z / COMPITUM_GAP);
      for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
        for (const q of near.get(a + ',' + b) || []) if (Math.hypot(q[0] - x, q[1] - z) < COMPITUM_GAP) return false;
      }
      return true;
    };
    const claim = (x, z) => {
      const k = Math.floor(x / COMPITUM_GAP) + ',' + Math.floor(z / COMPITUM_GAP);
      if (!near.has(k)) near.set(k, []);
      near.get(k).push([x, z]);
    };
    const likely = [0.25, 0.5, 0.8];
    let corner = 0;
    // A corner's spot is searched, not fixed: most junction corners are taken by street, kerb or building at the first
    // place tried (about 9 in 10 at 1.5 m past the kerb arc), so each run tries points along its arc and further out.
    const tryCorner = (id, spots, toward) => {
      const first = spots[0];
      const lvl = Math.max(0, Math.min(2, Math.round(levelAt(first[0], first[1]))));
      if (rng(hash(id))() > likely[lvl]) return false;
      for (const [x, z] of spots) {
        if (!free(x, z) || !clear(x, z, null)) continue;
        claim(x, z);
        put(5, 'lararium', 'bronze', x, z, unit(toward[0] - x, toward[1] - z), 1, 'statues-compitum-' + corner++, null);
        return true;
      }
      return false;
    };
    // 7 altars by the way: a plain one at a few of the crossings where only rural roads meet
    const altars = [];
    const tryWayside = (id, spots, toward) => {
      if (rng(hash(id))() > WAYSIDE_SHARE || altars.some((p) => Math.hypot(p[0] - toward[0], p[1] - toward[1]) < WAYSIDE_GAP)) return false;
      const spot = spots.find(([x, z]) => clear(x, z, null));
      if (!spot) return false;
      altars.push(spot);
      put(6, 'wayside', 'bronze', spot[0], spot[1], unit(toward[0] - spot[0], toward[1] - spot[1]), 1, 'statues-wayside-' + altars.length, null);
      items[items.length - 1].about = { title: 'Wayside altar', category: 'altar', description: 'A plain altar of tufa for the gods of the crossroads, where the farm people leave garlands and first fruits.' };
      return true;
    };
    for (const node of (plan.roads && plan.roads.nodes) || []) {
      if (!node.runs || node.ends.length < 3 || (node.streets < 3 && node.streets > 0)) continue;
      const nid = 'n' + Math.round(node.x) + ',' + Math.round(node.z);
      for (let i = 0; i < node.runs.length; i++) {
        const pts = node.runs[i].pts, spots = [];
        for (const out of [1.5, 2.5, 3.8]) for (const f of [0.5, 0.25, 0.75]) {
          const m = pts[Math.min(pts.length - 1, Math.floor(pts.length * f))];
          const o = unit(m[0] - node.x, m[1] - node.z);
          spots.push([m[0] + o[0] * out, m[1] + o[1] * out]);
        }
        if (node.streets ? tryCorner(nid + ':' + i, spots, [node.x, node.z]) : tryWayside(nid, spots, [node.x, node.z])) break;
      }
    }
    const blockfill = plan.derivedSources && plan.derivedSources.blockfill;
    for (const lane of (blockfill && blockfill.lanes) || []) {
      const pts = lane.points;
      if (!pts || pts.length < 2) continue;
      for (const end of [0, 1]) {
        const p = end ? pts[pts.length - 1] : pts[0], q = end ? pts[pts.length - 2] : pts[1];
        const t = unit(q[0] - p[0], q[1] - p[1]);
        const side = (lane.width || 3) / 2 + 0.9;
        const dir = (hash(lane.id + end) & 1) ? 1 : -1;
        if (tryCorner(lane.id + ':' + end, [[p[0] + t[0] * 1.2 - t[1] * side * dir, p[1] + t[1] * 1.2 + t[0] * side * dir]], p)) break;
      }
    }

    return Object.assign(assemble(plan, items), { stood: stands(plan, ground) });
  }

  /** Where each landmark stands: id -> { model, x, y, z, h }, h its heading in radians. */
  function stands(plan, ground) {
    const out = new Map();
    for (const r of plan.records('landmarks')) {
      if (isPoint(r.position)) out.set(r.id, { model: r.modelId || '', x: r.position[0], y: ground.heightAt(r.position[0], r.position[1]), z: r.position[1], h: ((r.headingDeg || 0) * Math.PI) / 180 });
    }
    return out;
  }

  /**
   * The statues of `old` (what `index` returned) after landmarks were moved or turned: those on a monument and those round
   * it go with it. Which of them there is room for is looked at when the page is loaded again. Null if a landmark was added
   * or deleted or has another model, for then `index` has to choose.
   */
  function follow(plan, ground, old) {
    const stood = stands(plan, ground), moved = new Map();
    if (!old.stood || stood.size !== old.stood.size) return null;
    for (const [id, b] of stood) {
      const a = old.stood.get(id);
      if (!a || a.model !== b.model) return null;
      if (a.x !== b.x || a.y !== b.y || a.z !== b.z || a.h !== b.h) moved.set(id, [a, b]);
    }
    if (!moved.size) return old;
    const items = [];
    for (const piece of old.pieces) for (const it of piece.items) {
      const way = it.owner && moved.get(it.owner.id);
      if (!way) { items.push(it); continue; }
      const [a, b] = way, c = Math.cos(b.h - a.h), s = Math.sin(b.h - a.h), dx = it.x - a.x, dz = it.z - a.z;
      const x = b.x + dx * c - dz * s, z = b.z + dx * s + dz * c;
      items.push(Object.assign({}, it, { x, z, y: it.pr < 3 ? it.y + b.y - a.y : ground.heightAt(x, z), f: [it.f[0] * c - it.f[1] * s, it.f[0] * s + it.f[1] * c] }));
    }
    return Object.assign(assemble(plan, items), { stood });
  }

  /** Items to pieces by chunk, keeping each chunk under its triangle budget (named statues are never dropped). */
  function assemble(plan, items) {
    items.sort((a, b) => a.pr - b.pr);
    const byChunk = new Map(), spent = new Map(), pieces = [], standins = new Map(), shapes = [];
    for (const it of items) {
      const col = plan.chunkCol(it.x), row = plan.chunkRow(it.z), key = col + ',' + row;
      const named = it.pr === 0;
      const used = spent.get(key) || 0;
      if (!named && used + it.tris > CHUNK_TRIS) continue;
      spent.set(key, used + it.tris);
      const id = named ? it.id : 'statues@' + key;
      const pid = named ? it.id + '@' + key : it.about ? it.id : id;
      if (!byChunk.has(pid)) byChunk.set(pid, { id: pid, col, row, record: { id: it.about ? it.id : id }, items: [], sig: 0, named });
      const piece = byChunk.get(pid);
      piece.items.push(it);
      piece.sig = (Math.imul(piece.sig, 31) + Math.round(it.x * 10) * 7 + Math.round(it.z * 10) * 13 + Math.round(it.y * 10) * 17 + Math.round(Math.atan2(it.f[1], it.f[0]) * 100) * 19 + it.t.length) >>> 0;
      if (it.shrine) piece.sig = (piece.sig + hash(Rome.compita.textOf(it.shrine).lines.join('/'))) >>> 0; // a renamed street redraws its shrine
      if (it.about) standins.set(it.id, Object.assign({ id: it.id, kind: 'statues', grade: 'D', sourceIds: [] }, it.about));
      else if (!named && !standins.has(id)) {
        standins.set(id, { id, kind: 'statues', title: 'Statues', category: 'monument', grade: 'D', sourceIds: [],
          description: 'Honorific, divine and street-corner statues in marble and bronze.' });
      }
      const r = it.t === 'equestrian' ? 1.2 : 0.7;
      shapes.push({ kind: 'statues', record: null, ring: [[it.x - r, it.z - r], [it.x + r, it.z - r], [it.x + r, it.z + r], [it.x - r, it.z + r]], cover: false });
    }
    for (const p of byChunk.values()) pieces.push(p);
    return { pieces, cover: [], standins, shapes };
  }

  /** True for the pieces that draw the cheap far templates. Chunks beyond the near level (render/lod.js) get them. */
  function far(piece) {
    return Rome.lod ? Rome.lod.cheap(piece) : false;
  }

  /** Draws a piece into `mb`: bases are solid, figures are not. */
  function draw(mb, piece, terrain, surf, grade) {
    const solid = mb.solid;
    const useFar = far(piece);
    for (const it of piece.items) {
      mb.owner(piece.named ? 'statues' : 'statues', piece.record.id);
      const tpl = template(it.t, it.mat, hash(it.id) >>> 7);
      const rx = -it.f[1], rz = it.f[0], fx = it.f[0], fz = it.f[1], s = it.s;
      const pt = (v) => [it.x + (rx * v[0] + fx * v[2]) * s, it.y + v[1] * s, it.z + (rz * v[0] + fz * v[2]) * s];
      for (const q of useFar ? tpl.far : tpl.full) {
        mb.solid = solid && q.solid;
        const n = q.n, p = q.v.map(pt);
        if (q.paint) { mb.mark = Rome.ornament.MARK; q.paint.forEach((o, i) => { p[i][5] = o[0]; p[i][6] = o[1]; }); }
        mb.tri(p[0], p[1], p[2], rx * n[0] + fx * n[2], n[1], rz * n[0] + fz * n[2], surf(q.k), grade);
        mb.mark = 0;
      }
      if (it.t === 'lararium' && !useFar) { const l = pt([0, 1.08, 0.47]); Rome.emitters.oilLamp(mb, l[0], l[1], l[2], 1.2, surf, grade); } // on the ledge before the Lares
      if (it.shrine && !useFar) Rome.compita.letters(mb, it.shrine, TABLET, TABLET.v + 0.008, (x, y, v) => pt([x, y, v]), it.f, surf, grade);
      if (it.t === 'wayside' && mb.detail === 'near') Rome.compita.garland(mb, (x, y, v) => pt([x, y, v]), [-0.4, 0.9, 0.35], [0.4, 0.9, 0.35], 0.16, surf, grade);
      if (it.t === 'lararium' && mb.detail === 'near') {
        Rome.compita.garland(mb, (x, y, v) => pt([x, y, v]), [-0.46, 1.57, 0.47], [0.46, 1.57, 0.47], 0.17, surf, grade);
        Rome.devotion.shrine(mb, (x, y, v) => pt([x, y, v]), surf, grade, hash(piece.record.id + it.x), { y: 0.25, v: 0.4, half: 0.34, foot: 0.62 });
        mb.spot({ t: 'shrine', x: it.x, y: it.y, z: it.z, dx: fx, dz: fz });
      }
    }
    mb.solid = solid;
  }

  Rome.statues = { phase: 'late', index, follow, draw, far, template, TYPES, CHUNK_TRIS };
  if (Rome.derived) Rome.derived.register('statues', Rome.statues);
})(window.Rome);
