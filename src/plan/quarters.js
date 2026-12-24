/**
 * Quarters: what makes one neighbourhood unlike the next. Its trades, the people
 * met there, what lies about in its lanes and what is heard. Data only: nothing is drawn or played here.
 *
 *     const q = Rome.quarters.at(plan, x, z)   // the character at a point; never null: `plain` where no area says otherwise
 *     const q = Rome.quarters.of(rec)          // the character of a neighbourhood record, or of a zone of plan/blocks.js
 *     q.id, q.title
 *     q.shops.butcher, q.shops.shop            // factors on the weights of world/shoplife.js; missing: 1
 *     q.benches                                // the same for the bays of a workshop
 *     q.folk.porter                            // factors on the sorts of people of world/wardrobe.js; missing: 1
 *     q.litter.dung                            // always there: dung, refuse, straw, sherds, chips, scraps (1 is the ordinary street)
 *     q.lane.sacks                             // factors on what stands along the walls of a lane (world/lanes.js); missing: 1
 *     q.crowd.fountain                         // always there: fountain, counter, shrine: how many people gather
 *     q.sounds, q.noise                        // the sounds of its work by weight, and how often one is heard (0: never)
 *
 * Which character an area has is the field `character` of its record; blank or `auto` follows from its density and trade.
 * Where a trade stood and how sure that is: the research. All factors are estimates (grade D).
 */
(function (Rome) {
  'use strict';

  const CHARACTERS = {
    plain: { title: 'Ordinary streets', noise: 0.5, sounds: { mallet: 2, pots: 2, door: 2, cloth: 1 } },
    subura: {
      title: 'Crowded market streets', noise: 1.4,
      shops: { shop: 0.5, cobbler: 3, cloth: 2.5, smith: 3, thermopolium: 1.6, tavern: 1.4, butcher: 2.5, greengrocer: 1.8, barber: 3 },
      benches: { smith: 2, cobbler: 3, bakery: 1.3 },
      folk: { townsman: 1.2, craftsman: 1.3, beggar: 1.8, easterner: 1.5, 'house slave': 1.3 },
      litter: { dung: 1.2, refuse: 2, straw: 1, sherds: 1.3, scraps: 1.5 }, lane: { barrels: 1.5, crates: 1.4 },
      crowd: { fountain: 1.4, counter: 1.6, shrine: 1.2 }, sounds: { pots: 4, hammer: 3, tap: 2, door: 2, cloth: 1, knife: 2 },
    },
    books: {
      title: 'Shoemakers and booksellers', noise: 1.1,
      shops: { shop: 0.35, cobbler: 11, bookseller: 55, leather: 5, barber: 3, thermopolium: 0.7, craft: 0.6, potter: 0.4, dyer: 0.3 },
      benches: { cobbler: 9, leather: 5 },
      folk: { scholar: 5, knight: 1.6, citizen: 1.5, craftsman: 1.5 },
      litter: { refuse: 0.9, scraps: 3 }, lane: { crates: 1.6 },
      crowd: { counter: 1.4 }, sounds: { tap: 6, pages: 3, leather: 2, door: 1 },
    },
    incense: {
      title: 'Perfume, incense and fine cloth', noise: 0.8,
      shops: { shop: 0.35, perfumer: 38, cloth: 4, dyer: 1.6, bookseller: 8, jeweller: 5, smith: 0.1, butcher: 0.2, fullery: 0.3, potter: 0.5 },
      folk: { easterner: 2.5, merchant: 1.8, lady: 1.8, matron: 1.5, 'house slave': 1.3, beggar: 0.6 },
      litter: { dung: 0.7, refuse: 0.7 }, lane: { crates: 2, jars: 2, dung: 0.4 },
      crowd: { counter: 1.4 }, sounds: { cloth: 4, scales: 3, pots: 1, door: 1 },
    },
    velabrum: {
      title: 'Food market', noise: 1.3,
      shops: { shop: 0.35, oil: 14, greengrocer: 3, butcher: 4, wine: 2.5, thermopolium: 1.6, grain: 3, perfumer: 5, cloth: 0.7, smith: 0.3 },
      benches: { bakery: 1.6 },
      folk: { countryman: 1.6, porter: 1.6, 'house slave': 1.6, workwoman: 1.3 },
      litter: { dung: 1.3, refuse: 1.9, sherds: 1.5, straw: 1.4 }, lane: { jars: 2.5, dolium: 2.5, sacks: 1.6 },
      crowd: { counter: 1.7, fountain: 1.2 }, sounds: { knife: 3, pots: 3, crate: 3, scales: 1 },
    },
    jewels: {
      title: 'Jewellers, flowers and fruit', noise: 0.8,
      shops: { shop: 0.35, jeweller: 50, florist: 28, greengrocer: 2, perfumer: 10, cloth: 1, potter: 0.2, thermopolium: 0.6, butcher: 0.2, craft: 0.5 },
      folk: { lady: 2, matron: 1.8, knight: 1.4, merchant: 1.6, beggar: 0.7 },
      litter: { dung: 0.7, refuse: 0.6 }, crowd: { counter: 1.3, shrine: 1.2 }, sounds: { scales: 5, chime: 4, cloth: 1 },
    },
    fashion: {
      title: 'Fine goods', noise: 0.7,
      shops: { shop: 0.5, cloth: 2.5, jeweller: 14, perfumer: 9, bookseller: 5, wine: 1.3, smith: 0.3, butcher: 0.5, potter: 0.5, barber: 1.6 },
      folk: { lady: 1.6, knight: 1.5, merchant: 1.4, scholar: 1.4, beggar: 0.7 },
      litter: { dung: 0.8, refuse: 0.7 }, sounds: { cloth: 3, scales: 3, door: 2, chime: 1 },
    },
    produce: {
      title: 'Cattle and vegetable markets', noise: 1.2,
      shops: { shop: 0.4, greengrocer: 4.5, butcher: 5, oil: 3, grain: 3, leather: 4, thermopolium: 1.5, tavern: 1.4, cloth: 0.4 },
      benches: { leather: 5 },
      folk: { countryman: 3, porter: 1.5, workwoman: 1.4 },
      litter: { dung: 2, refuse: 1.8, straw: 2.5 }, lane: { trough: 2, crates: 1.8, dung: 1.6 },
      crowd: { counter: 1.5, fountain: 1.2 }, sounds: { knife: 3, crate: 4, pots: 2 },
    },
    port: {
      title: 'River port and stores', noise: 1.3,
      shops: { shop: 0.5, wine: 4, oil: 8, grain: 12, tavern: 2, carpenter: 3, cloth: 0.3, thermopolium: 1.3, greengrocer: 0.5 },
      benches: { carpenter: 6, smith: 1.5, dyer: 0.3, fullery: 0.3 },
      folk: { porter: 1.8, labourer: 1.2, merchant: 1.3 },
      litter: { dung: 1.3, refuse: 1, straw: 1.8, sherds: 3.5 }, lane: { sacks: 3.5, jars: 2.5, dolium: 2, barrels: 2, crates: 2.5, weeds: 0.7 },
      crowd: { counter: 1.1 }, sounds: { crate: 6, creak: 4, mallet: 2, hammer: 1 },
    },
    marble: {
      title: 'Marble yards and stonecutters', noise: 1.3,
      shops: { shop: 0.5, mason: 26, carpenter: 3, smith: 2, thermopolium: 1.2, cloth: 0.5 },
      benches: { mason: 22, carpenter: 3, smith: 2, dyer: 0.3, fullery: 0.3 },
      folk: { craftsman: 2, labourer: 1.7, porter: 1.2, lady: 0.6 },
      litter: { refuse: 0.8, chips: 5, straw: 1.2 }, lane: { rubble: 2, planks: 1.8 },
      sounds: { chisel: 9, mallet: 2, creak: 1 },
    },
    tanners: {
      title: 'Tanners and dyers', noise: 1,
      shops: { shop: 0.5, leather: 16, dyer: 4, fullery: 4, cobbler: 2.5, tavern: 1.2, cloth: 0.5, greengrocer: 0.5 },
      benches: { leather: 20, dyer: 5, fullery: 5, bakery: 0.3 },
      folk: { labourer: 1.4, craftsman: 1.5, easterner: 1.5, lady: 0.3, matron: 0.4 },
      litter: { dung: 1.7, refuse: 1.7, scraps: 3.5 }, lane: { barrels: 3, dung: 2, hides: 45, wood: 1.4 },
      crowd: { counter: 0.7 }, sounds: { leather: 5, knife: 2, creak: 2, cloth: 2 },
    },
    potters: {
      title: 'Potters', noise: 1,
      shops: { shop: 0.5, potter: 7, thermopolium: 1.1, cloth: 0.5 }, benches: { potter: 8, dyer: 0.3, fullery: 0.3 },
      folk: { craftsman: 1.6, labourer: 1.4 },
      litter: { refuse: 1, sherds: 4.5, straw: 1.6 }, lane: { jars: 3, wood: 2.5, sherds: 1.3 },
      sounds: { crock: 5, mallet: 1, door: 1 },
    },
    mills: {
      title: 'Mills and bakeries', noise: 1.1,
      shops: { shop: 0.6, bakery: 6, grain: 9, potter: 1.8 }, benches: { bakery: 8, potter: 2 },
      folk: { porter: 1.8, labourer: 1.4, countryman: 1.4 },
      litter: { dung: 1.7, straw: 2.6 }, lane: { sacks: 4, trough: 2 }, sounds: { creak: 6, crate: 3, stone: 3 },
    },
    across: {
      title: 'Foreigners, small crafts and peddlers', noise: 1.1,
      shops: { shop: 0.7, potter: 1.6, leather: 4, cobbler: 1.8, tavern: 1.3, dyer: 1.5, jeweller: 1.5, perfumer: 1.5, cloth: 0.7 },
      benches: { leather: 5, carpenter: 2, potter: 1.5 },
      folk: { easterner: 6, porter: 1.3, craftsman: 1.2, beggar: 1.3, knight: 0.4, citizen: 0.6 },
      litter: { dung: 1.2, refuse: 1.5, sherds: 1.6 }, lane: { crates: 1.3 },
      crowd: { fountain: 1.3, shrine: 1.4 }, sounds: { mallet: 3, pots: 2, leather: 1, crock: 1, door: 1 },
    },
    shows: {
      title: 'Taverns round the shows', noise: 1.1,
      shops: { shop: 0.6, tavern: 3, thermopolium: 2.2, bar: 1.5, greengrocer: 1.3, barber: 1.6, cloth: 0.7 },
      folk: { 'soldier off duty': 2.5, traveller: 1.6, beggar: 1.5 },
      litter: { refuse: 1.7, straw: 1.5, dung: 1.2 }, crowd: { counter: 1.7 }, sounds: { pots: 5, door: 2, chime: 1, scales: 1 },
    },
    road: {
      title: 'Carters and inns', noise: 0.9,
      shops: { shop: 0.7, tavern: 2.6, smith: 4, carpenter: 6, grain: 3, bar: 1.4, cloth: 0.5, leather: 3 },
      benches: { smith: 3, carpenter: 6, leather: 3 },
      folk: { traveller: 1.8, countryman: 1.4, 'soldier off duty': 1.2 },
      litter: { dung: 2, straw: 2.8, refuse: 0.8 }, lane: { trough: 3, wood: 1.6, dung: 1.5 }, sounds: { hammer: 4, mallet: 4, creak: 2 },
    },
    quiet: {
      title: 'Great houses', noise: 0.15,
      shops: { cloth: 1.3, wine: 1.3, jeweller: 3, perfumer: 3, thermopolium: 0.6, tavern: 0.5, butcher: 0.7, smith: 0.3 },
      folk: { 'house slave': 1.3, beggar: 0.5 },
      litter: { dung: 0.5, refuse: 0.35, straw: 0.5, sherds: 0.4 }, lane: { dung: 0.2, rubble: 0.3, crates: 0.5 },
      crowd: { fountain: 0.7, counter: 0.6 }, sounds: { door: 3, cloth: 2, pots: 1 },
    },
  };
  /** What an area is like that does not say: by the trade of an industrial one, then by density. */
  const BY_TRADE = { docks: 'port', horrea: 'port', shipyard: 'port', tanning: 'tanners', pottery: 'potters', mills: 'mills', general: 'plain' };
  const BY_DENSITY = { patrician: 'quiet', outskirts: 'road' };
  const LITTER = ['dung', 'refuse', 'straw', 'sherds', 'chips', 'scraps'], RARE = { chips: 0, scraps: 0 }; // chips of stone and scraps of leather lie only where a character says so
  const CROWD = ['fountain', 'counter', 'shrine'];

  for (const id in CHARACTERS) {
    const q = CHARACTERS[id];
    q.id = id;
    for (const k of ['shops', 'benches', 'folk', 'lane']) q[k] = q[k] || {};
    const litter = {}, crowd = {};
    for (const k of LITTER) litter[k] = q.litter && q.litter[k] !== undefined ? q.litter[k] : k in RARE ? RARE[k] : 1;
    for (const k of CROWD) crowd[k] = q.crowd && q.crowd[k] !== undefined ? q.crowd[k] : 1;
    q.litter = litter; q.crowd = crowd;
  }

  const of = (rec) => CHARACTERS[rec && rec.character] || (rec && CHARACTERS[(rec.density === 'industrial' ? BY_TRADE[rec.trade || 'general'] : BY_DENSITY[rec.density])]) || CHARACTERS.plain;

  /** The neighbourhood record at (x, z), the one with the highest id where they overlap (as plan/blocks.js), or null. */
  function recordAt(plan, x, z) {
    const records = plan.records('neighbourhoods') || [];
    let c = plan._quarters;
    if (!c || c.records !== records || c.n !== records.length) {
      c = plan._quarters = { records, n: records.length, list: records.slice().sort((a, b) => (a.id < b.id ? 1 : -1)), boxes: new Map() };
    }
    for (const r of c.list) {
      const ring = r.polygon;
      if (!Array.isArray(ring) || ring.length < 3) continue;
      let b = c.boxes.get(r);
      if (!b || b[4] !== ring) { // a new outline after an edit
        b = [Infinity, Infinity, -Infinity, -Infinity, ring];
        for (const p of ring) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }
        c.boxes.set(r, b);
      }
      if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && Rome.geom.pointInRing(x, z, ring)) return r;
    }
    return null;
  }
  const at = (plan, x, z) => of(recordAt(plan, x, z));

  /** `weights` with each multiplied by its factor in `by`; a new object. */
  function weigh(weights, by) {
    const out = {};
    for (const k in weights) out[k] = weights[k] * (by[k] === undefined ? 1 : by[k]);
    return out;
  }

  Rome.quarters = { CHARACTERS, of, at, recordAt, weigh };
})(window.Rome);
