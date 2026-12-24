#!/usr/bin/env node
/**
 * Furnishes the rooms of the temples: works out where the things stand and writes them as `props` records, which
 * the person can then move in the builder. Each is tied to its temple (`on`) and goes along when that is moved. No browser. From the repository root:
 *
 *     node tools/furnish.js                    says what it would set down, temple by temple
 *     node tools/furnish.js lm-0008 lm-0014    only these
 *     node tools/furnish.js --write            adds the records to data/city/props.js; a temple that has any furnishing already is left alone
 *     node tools/furnish.js --json file        writes the records there instead
 *
 * The size of a room comes from the room boxes in models/<id>.glb (`<name>_rooms`, models/lm_cella.py) or from `box` in the table below; what stands in it
 * already (image, columns, benches) from the model itself. Everything is set down only where the floor is free, and the way from the door to the image stays open.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..'), DATA = path.join(ROOT, 'data/city/props.js');
globalThis.window = globalThis; globalThis.location = { search: '' };
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });

const MOST = 30; // props for one landmark, all its rooms together

// ------------------------------------------------------------------ what a temple has of its own
// rooms: which boxes of the model, or boxes of their own (dir: where the door is; from: how far from the door the image may begin); hearth: where a fire
// burns in place of an image; lettered: the base has an inscription, so nothing stands before it; cave: of Mithras; hang: another lamp
// [type, wall it stands at (L and R as one looks at the image, F beside the door, B behind; W: on the wall), name, description, scale]
const DEIFIED = (who) => [['bust', 'L', 'Portrait of ' + who], ['bust', 'R', 'Portrait of the family'], ['triumph_crowns', 'L', 'Golden crowns', 'Wreaths given in honour of a deified emperor.']];
const ISIS = [['isis_things', 'L'], ['horned_altar', 'R'], ['sphinx', 'L'], ['sphinx', 'R']];
const MITHRAS = { cave: true };
const T = {
  'lm-0008': { own: [['weights_standard', 'L', 'Official weights', 'Weights and measures were checked in this temple.'], ['wall_safe', 'L', 'Strongbox', 'Citizens left their money here for safe keeping.'], ['wall_safe', 'L', 'Strongbox', 'Citizens left their money here for safe keeping.'], ['shields', 'R', 'Shields of the cavalry', 'The horsemen of Rome honoured the twins as their patrons.'], ['spear_stand', 'R']] },
  'lm-0009': { round: true, hearth: [0, 0], own: [['chest', 'L', 'Chest of the Vestals', 'Wills and treaties were given to the Vestals to keep.'], ['water_jars', 'R', 'Water for the goddess', 'The Vestals fetched it from a spring every day.']] },
  'lm-0010': { own: [['triumph_crowns', 'L', 'Golden crowns'], ['standard', 'R'], ['trophy', 'R', 'Spoils of Egypt', 'Augustus gave part of the spoils to this temple.']] },
  'lm-0011': { own: DEIFIED('the emperor Antoninus Pius') },
  'lm-0013': { rooms: [{ box: [-13, 13, -29.4, -1.5, 3.6, 23], dir: 'S' }, { box: [-13, 13, 1.5, 29.4, 3.6, 23], dir: 'N' }], own: [[['marble_vase', 'L'], ['marble_vase', 'R'], ['garlands_table', 'L', 'Garlands for Venus']], [['standard', 'L'], ['eagle', 'L'], ['trophy', 'R', 'Trophy for the goddess Rome']]] },
  'lm-0014': { own: [[['loom', 'L', 'Loom for Minerva', 'She was the goddess of weaving and of every craft.']], [['triumph_crowns', 'L', 'Golden crowns', 'Generals in triumph laid their wreath in the lap of Jupiter.'], ['law_tablets', 'R', 'Treaties on bronze', 'Thousands of bronze tablets hung on the Capitol.']], [['marble_vase', 'R']]] },
  'lm-0017': { rooms: [0], own: [['sibyl_books', 'L', 'Books of the Sibyl', 'Augustus had the books of prophecy moved to this temple.'], ['great_lyre', 'R', 'Lyre of Apollo'], ['tripod', 'L'], ['tripod', 'R']], hang: 'hanging_tree' },
  'lm-0018': { own: [['great_mother_things', 'L'], ['lion_statue', 'L', 'Lion of the Great Mother'], ['lion_statue', 'R', 'Lion of the Great Mother']] },
  'lm-0023': { own: [['standard', 'L', 'Standard won back', 'Parthia gave back the lost standards of Crassus. They were kept in this temple.'], ['eagle', 'L', 'Eagle won back', 'Parthia gave back the lost standards of Crassus. They were kept in this temple.'], ['standard', 'L', 'Standard won back'], ['trophy', 'R', 'Trophy for Mars the Avenger'], ['parade_armour', 'R']] },
  'lm-0024': { own: [['wall_panel', 'WL', 'Painting of Medea', 'Caesar bought two famous pictures for this temple.', 2], ['wall_panel', 'WR', 'Painting of Ajax', 'Caesar bought two famous pictures for this temple.', 2], ['cupboard', 'L', 'Cabinet of gems', 'Caesar gave six cabinets of cut stones.'], ['cupboard', 'L', 'Cabinet of gems', 'Caesar gave six cabinets of cut stones.'], ['parade_armour', 'R', 'Breastplate of pearls', 'Caesar gave one made of pearls from Britain.']] },
  'lm-0025': { rooms: [{ box: [-16.6, 16.6, -52, -34.2, 2.35, 20.9], dir: 'N' }], own: [['spoils_gold', 'L', 'Gold from Jerusalem', 'Vespasian showed the treasure of the Temple of Jerusalem here.'], ['bronze_statue', 'R', 'Greek bronze'], ['bronze_statue', 'L', 'Greek bronze'], ['wall_panel', 'WR', 'Greek painting', '', 2], ['wall_panel', 'WL', 'Greek painting', '', 2]] },
  'lm-0026': { own: DEIFIED('the emperor Claudius') },
  'lm-0027': { round: true, rooms: [{ box: [-21.4, 21.4, -21.4, 21.4, 0, 30], dir: 'N', high: true, image: ['seated_god', 'Jupiter', 1.8] }], own: [['bronze_statue', 'L', 'Statue of a god'], ['bronze_statue', 'R', 'Statue of a god'], ['painted_statue', 'L', 'Statue of a god'], ['painted_statue', 'R', 'Statue of a god']] },
  'lm-0032': { rooms: [0], own: [['trophy', 'L', 'Trophy of Pompey'], ['marble_vase', 'R']] },
  'lm-0037': { rooms: [0, 1], own: [[['anchor', 'L', 'Anchor for Portunus', 'He was the god of harbours.', 0.7]], [['trophy', 'R', 'Trophy for Hercules the Victor']]] },
  'lm-0063': { own: [['trophy', 'L', 'Trophy for Jupiter the Stayer'], ['law_tablets', 'R']] },
  'lm-0072': { own: DEIFIED('the emperor Hadrian') },
  'lm-0076': { own: [[['basin_stand', 'L']], [['basket_fruit', 'L']], [['ship_beak', 'L', 'Beak of a warship', 'Thanks for a victory at sea.']], [['fortuna', 'L', 'Fortuna', '', 0.8]]] },
  'lm-0078': { own: [[['marble_vase', 'L']], [['trophy', 'L']]] },
  'lm-0082': { own: [['bronze_statue', 'L', 'Greek bronze', 'The temple was full of famous Greek statues and paintings.'], ['bronze_statue', 'R', 'Greek bronze', 'The temple was full of famous Greek statues and paintings.'], ['wall_panel', 'WL', 'Greek painting', '', 2], ['wall_panel', 'WR', 'Greek painting', '', 2], ['marble_vase', 'L'], ['bust', 'R']] },
  'lm-0083': { own: DEIFIED('the emperor Vespasian') },
  'lm-0087': { own: [['loom', 'L', 'Loom for Minerva', 'She was the goddess of weaving and of every craft.'], ['scroll_shelf', 'R'], ['parade_armour', 'L']] },
  'lm-0088': { own: [['coin_anvil', 'L', 'Tools of the mint', 'Coins were struck beside this temple. Our word money comes from Moneta.'], ['scales', 'L'], ['book_cabinet', 'R', 'The linen books', 'Old lists of magistrates, written on linen, were kept here.']] },
  'lm-0091': { own: [[['calendar', 'L', 'Calendar', 'Janus opened the year.']], [['flower_pots', 'L', 'Flowers for Hope'], ['cradle', 'R', 'Cradle', 'Parents prayed to Hope for their newborn.']], [['shields', 'L', 'Shields for Juno', 'Juno of Lanuvium was shown with spear and shield.']]] },
  'lm-0094': { own: [['great_lyre', 'L', 'Lyre of Apollo'], ['tripod', 'R'], ['wall_panel', 'WL', 'Greek painting', '', 2], ['doctor_table', 'R', 'Gifts for Apollo the Healer']] },
  'lm-0095': { own: DEIFIED('the emperor Augustus') },
  'lm-0097': { own: DEIFIED('the emperor Trajan').concat([['trophy', 'R', 'Trophy of the Dacian war']]) },
  'lm-0098': { own: [[['amphora_oil', 'L'], ['wine_mixer', 'R', 'Wine for Liber']], [['basket_bread', 'L', 'Bread for Ceres'], ['sheaves', 'R', 'First ears of the harvest']], [['basket_fruit', 'L']]] },
  'lm-0100': { own: [['law_tablets', 'L'], ['geese', 'R']] },
  'lm-0101': { own: [['lightning_well', 'L', 'A struck place', 'Augustus built the temple after lightning just missed him.'], ['bronze_statue', 'R']] },
  'lm-0102': { own: [['law_tablets', 'L', 'Treaties on bronze', 'Agreements with other peoples were kept with Good Faith.']] },
  'lm-0104': { own: [['amphora_oil', 'L', 'Stores of the house', 'The Penates watched over the larder of every home, and here over that of Rome.'], ['lararium', 'R']] },
  'lm-0111': { own: [['trophy', 'L'], ['hercules', 'R']] },
  'lm-0112': { own: [['sack', 'L', 'Grain for Ops', 'She was the goddess of plenty.'], ['sack', 'L', 'Grain for Ops'], ['wall_safe', 'R', 'Treasure of Caesar', 'He left 700 million sesterces in this temple.']] },
  'lm-0118': { own: [['spear_stand', 'L', 'Spears for Bellona', 'War was declared by throwing a spear at a column before this temple.'], ['shields', 'R'], ['trophy', 'L']] },
  'lm-0142': { rooms: [{ i: 0, dir: 'S' }], own: ISIS },
  'lm-0143': { rooms: [{ i: 0, dir: 'E' }, { i: 1, dir: 'W' }], own: [[['bust', 'L', 'Portrait of the emperor Vespasian']], [['bust', 'L', 'Portrait of the emperor Titus']]] },
  'lm-0144': { own: [['law_tablets', 'L', 'Treaty of the Latins', 'A bronze tablet with the law of the league stood in this temple.'], ['spear_stand', 'R', 'Hunting spears for Diana']] },
  'lm-0145': { own: [['mask_stand', 'L', 'Masks of the actors', 'The guild of writers and actors met in this temple.'], ['writing_desk', 'R', 'Desk of the writers’ guild', 'The guild of writers and actors met in this temple.'], ['loom', 'L']] },
  'lm-0147': { round: true, own: [['great_lyre', 'L', 'Lyre for the Muses'], ['mask_stand', 'R', 'Masks for the Muses'], ['calendar', 'B', 'Calendar of Fulvius', 'The founder of the temple set up a calendar in it.'], ['music_case', 'L']] },
  'lm-0152': { rooms: [4, 5], own: [[['fortuna', 'L']], [['cradle', 'L', 'Cradle', 'Mothers prayed to Mater Matuta for their children.'], ['baby_things', 'R']]] },
  'lm-0153': { own: ISIS.concat([['bronze_statue', 'L'], ['bronze_statue', 'R']]) },
  'lm-0155': { rooms: [0], own: [['bust', 'L', 'Portrait of Matidia', 'The mother-in-law of Hadrian, who made her a goddess.'], ['bust', 'R', 'Portrait of Marciana'], ['silver_table', 'L']] },
  'lm-0159': { own: [['doctor_table', 'L', 'Medicines of the priests'], ['votives', 'R', 'Thanks for healing', 'Clay limbs and heads, given for the part that was cured.'], ['votives', 'R', 'Thanks for healing', 'Clay limbs and heads, given for the part that was cured.'], ['votives', 'L', 'Thanks for healing', 'Clay limbs and heads, given for the part that was cured.']] },
  'lm-0160': { round: true, own: [['shields', 'L'], ['loom', 'R']] },
  'lm-0168': { own: ISIS.slice(0, 2) },
  'lm-0171': { rooms: [{ box: [-3.2, 3.45, -7.6, 1.6, 0.03, 3.7], dir: 'N' }], own: [], ...MITHRAS },
  'lm-0175': { rooms: [{ box: [6.3, 10.6, -12.2, -1.2, 0.05, 3.3], dir: 'N' }], own: [], ...MITHRAS },
  'lm-0216': { own: [], ...MITHRAS },
  'lm-0184': { own: [['triumph_crowns', 'L', 'Golden crowns for Victory'], ['marble_vase', 'R']] },
  'lm-0185': { own: [['trophy', 'L']] },
  'lm-0188': { own: [['leaping_shields', 'L'], ['myrtle', 'R', 'Myrtle', 'Two sacred myrtles grew before this temple, for nobles and people.', 0.7]] },
  'lm-0189': { round: true, own: [['ash_urn', 'L', 'Ashes of the Flavian family', 'The temple was also the tomb of the family.'], ['ash_urn', 'R', 'Ashes of the Flavian family', 'The temple was also the tomb of the family.'], ['bust', 'L', 'Portrait of the emperor Vespasian'], ['bust', 'R', 'Portrait of the emperor Titus']] },
  'lm-0190': { own: DEIFIED('the emperor Marcus Aurelius') },
  'lm-0191': { own: [['silver_table', 'L'], ['marble_vase', 'R', 'Gift of the matrons', 'The women of Rome gave a golden bowl to Queen Juno in the war with Hannibal.']] },
  'lm-0197': { rooms: [{ i: 1, from: 6.5 }], lettered: true, own: [['standard', 'L', '', 'Soldiers brought this god from Syria.'], ['wine_mixer', 'R'], ['bronze_statue', 'F']] },
  'lm-0201': { own: [['sheaves', 'L', 'Ears of grain for the Earth'], ['basket_fruit', 'R'], ['sack', 'L']] },
  'lm-0202': { own: [['cradle', 'L', 'Cradle', 'Women prayed to Juno Lucina for a safe birth.'], ['birth_chair', 'R'], ['baby_things', 'L']] },
  'lm-0203': { own: [['herb_bed', 'L', 'Healing herbs', 'The priestesses kept a store of herbs here.'], ['amphora_oil', 'R', 'The honey jar', 'Wine was brought to the Good Goddess, but had to be called milk, in a honey jar.']] },
  'lm-0204': { own: [['doctor_table', 'L', 'Medicines for Health', 'Salus was the goddess of health and safety.'], ['basin_stand', 'R']] },
  'lm-0205': { own: [['flower_pots', 'L', 'Flowers for Flora'], ['garlands_table', 'R', 'Garlands for Flora'], ['flower_pots', 'R', 'Flowers for Flora']] },
  'lm-0206': { rooms: [{ box: [-6, 6, -12.2, 3.3, 1.8, 40], dir: 'N', open: true, from: 9 }], own: [['law_tablets', 'R', 'Oaths on bronze'], ['bronze_statue', 'L']] },
  'lm-0207': { own: [[['marble_vase', 'R', '', '', 0.8]], [['eagle', 'L', 'Eagle of Jupiter']], [['loom', 'L']]] },
  'lm-0212': { own: [['census_table', 'L', 'Lists of the census', 'The rolls of the citizens were kept in this temple. Clodius once burned them.'], ['scroll_shelf', 'L', 'Rolls of the citizens'], ['scroll_shelf', 'L', 'Rolls of the citizens'], ['water_jars', 'R', 'Water for the Nymphs']] },
  'lm-0213': { own: [['trophy', 'L'], ['spear_stand', 'R'], ['shields', 'L']] },
};

// ------------------------------------------------------------------ the model as a set of heights
/** The room boxes of a model, [x0, x1, y0, y1, z0, z1]: x east, y north, z up. The three crossed boxes of a round room come out as one; the others keep their order in the file. */
function roomBoxes(file) {
  const b = fs.readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + n)), bin = 20 + n + 8, out = [];
  for (const node of j.nodes) if (/_rooms$/.test(node.name || '')) for (const p of j.meshes[node.mesh].primitives) {
    const at = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView]; return [a, bin + (v.byteOffset || 0) + (a.byteOffset || 0)]; };
    const [pa, po] = at(p.attributes.POSITION), [ia, io] = at(p.indices), P = [], up = new Map();
    for (let i = 0; i < pa.count; i++) P.push([0, 4, 8].map((k) => Math.round(b.readFloatLE(po + i * 12 + k) * 100) / 100).join());
    const find = (k) => { while (up.has(k) && up.get(k) !== k) k = up.get(k); return k; };
    const I = (i) => P[ia.componentType === 5125 ? b.readUInt32LE(io + i * 4) : b.readUInt16LE(io + i * 2)];
    for (let i = 0; i < ia.count; i += 3) { const [a, c, d] = [I(i), I(i + 1), I(i + 2)]; for (const k of [a, c, d]) if (!up.has(k)) up.set(k, k); up.set(find(a), find(c)); up.set(find(c), find(d)); }
    const g = new Map();
    for (const k of up.keys()) { const r = find(k); if (!g.has(r)) g.set(r, []); g.get(r).push(k.split(',').map(Number)); }
    for (const q of g.values()) { const r = (k, s) => { const v = q.map((c) => s * c[k]); return [Math.min(...v), Math.max(...v)]; }; out.push([...r(0, 1), ...r(2, -1), ...r(1, 1)]); }
  }
  const same = [];
  for (const r of out) {
    const mid = (q) => [(q[0] + q[1]) / 2, (q[2] + q[3]) / 2], hit = same.find((q) => Math.hypot(mid(q)[0] - mid(r)[0], mid(q)[1] - mid(r)[1]) < 0.05);
    if (hit) { hit[0] = Math.min(hit[0], r[0]); hit[1] = Math.max(hit[1], r[1]); hit[2] = Math.min(hit[2], r[2]); hit[3] = Math.max(hit[3], r[3]); hit.round = true; } else same.push(r);
  }
  return same;
}

/** Every surface of model `id` over a point of its plan, from the ground up: [height, does it look up]. */
class Heights {
  constructor(id) {
    this.grid = new Map();
    for (const p of Rome.models.get(id).L0) {
      const P = p.positions, I = p.indices;
      for (let i = 0; i < I.length; i += 3) {
        const v = [0, 1, 2].map((k) => { const q = I[i + k] * 3; return [P[q], -P[q + 2], P[q + 1]]; });
        const n = (v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[0][0]);
        if (Math.abs(n) < 1e-7) continue;
        const [x0, x1, y0, y1] = [0, 1].flatMap((k) => [Math.min(...v.map((c) => c[k])), Math.max(...v.map((c) => c[k]))]).map((c) => Math.floor(c / 2));
        for (let a = x0; a <= x1; a++) for (let b = y0; b <= y1; b++) { const k = a + ',' + b; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push([v, n]); }
      }
    }
  }

  over(x, y) {
    x += 0.0037; y += 0.0053; // not along an edge
    const out = [];
    for (const [v, n] of this.grid.get(Math.floor(x / 2) + ',' + Math.floor(y / 2)) || []) {
      const e = (a, b) => ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / n, w = [e(v[1], v[2]), e(v[2], v[0]), e(v[0], v[1])];
      if (Math.min(...w) >= 0) out.push([w[0] * v[0][2] + w[1] * v[1][2] + w[2] * v[2][2], n > 0]);
    }
    return out.sort((a, b) => a[0] - b[0]);
  }
}
/** In how many solids height `z` of a column of surfaces lies. A roof without an underside counts everywhere, so it is compared with the open floor. */
const depthAt = (col, z) => col.reduce((n, s) => n + (s[0] > z ? (s[1] ? 1 : -1) : 0), 0);

// ------------------------------------------------------------------ one room
const TURN = { N: 0, E: 90, S: 180, W: 270 };
const STEP = 0.1;

/** A room seen from its door: `u` to the side, `v` from the image to the door, both in metres of the model's plan, turned so that the door is at the far end of v. */
class Room {
  constructor(heights, box, dir, how) {
    Object.assign(this, { heights, dir, how, floor: box[4], things: [] });
    const [x0, x1, y0, y1] = box;
    const uv = [[x0, y0], [x1, y1]].map(([x, y]) => this.turned(x, y, -1)), pick = (k, f) => f(uv[0][k], uv[1][k]);
    this.u0 = pick(0, Math.min); this.u1 = pick(0, Math.max); this.v0 = pick(1, Math.min); this.v1 = pick(1, Math.max);
    this.uc = (this.u0 + this.u1) / 2;
    this.round = !!how.round;
    if (this.round) { this.r = Math.min(this.u1 - this.u0, this.v1 - this.v0) / 2 - 0.05; this.vc = (this.v0 + this.v1) / 2; }
    const tally = new Map();
    for (let u = this.u0 + 0.3; u < this.u1; u += 0.7) for (let v = this.v0 + 0.3; v < this.v1 - 1; v += 0.7) { const d = depthAt(this.col(u, v), this.floor + 1.2); tally.set(d, (tally.get(d) || 0) + 1); }
    this.air = [...tally].sort((a, b) => b[1] - a[1])[0][0];
    // the floor lies a little over the podium
    const floors = [];
    for (let v = this.v0 + 0.5; v < this.v1; v += 0.4) for (const s of [-1, 1]) { const f = this.under(this.uc + s * 0.6, v); if (f !== null) floors.push(f); }
    this.floor = floors.sort((a, b) => a - b)[floors.length >> 1];
    // inner face of the wall with the door, and the door in it
    this.vf = this.v1;
    const side = this.round ? null : this.u0 + 0.5;
    if (side !== null) for (let v = this.v1 - 0.05; v > this.v1 - 2.5; v -= 0.05) if (depthAt(this.col(side, v), this.floor + 1.2) > this.air) this.vf = v - 0.05;
    if (this.round) this.vf = this.vc + this.r;
    const mid = this.round ? this.vf + 0.3 : (this.v1 + this.vf) / 2;
    this.door = 0.4;
    while (this.door < 5 && this.isAir(this.uc + this.door, mid)) this.door += 0.05; // half its width
    // the image on its base: the first thing on the way from the door
    this.vb = this.v0; this.base = null;
    for (let v = this.vf - (how.from || 1.5); v > this.v0 + 0.3; v -= 0.1) if (!this.isAir(this.uc, v, 0.5)) {
      let half = 0;
      while (half < 12 && !this.isAir(this.uc + half, v - 0.2, 0.5)) half += 0.1;
      const top = this.col(this.uc, v - 0.15).filter((s) => s[1] && s[0] < this.floor + 3).pop();
      this.vb = v; this.base = { half, top: top ? top[0] - this.floor : 0 };
      break;
    }
    this.taken = new Set();
    if (how.image) { // it has none: a statue at the back takes its place
      const [type, name, scale] = how.image, box = Rome.propkit.template(type, 0, {}).box;
      this.way = new Set();
      for (let v = this.v0 + 1.2; v < this.v0 + 6 && !this.things.length; v += 0.25) this.put(type, this.uc, v, 0, { name, scale });
      this.vb = this.things[0].v - box.z0 * scale; this.base = { half: box.x1 * scale, top: 0 };
    }
    this.way = new Set();
    this.mark(this.way, this.uc, (this.vf + this.vb + 2.4) / 2, 0.75, Math.max(0, (this.vf - this.vb - 2.4) / 2)); // from the door to the table
    this.mark(this.way, this.uc, this.vf - this.door / 2, this.door + 0.25, this.door / 2 + 0.2); // the leaves of the door
    this.mark(this.way, this.uc, this.v1 + 1.5, this.door + 0.1, 1.5); // and before it
  }

  /** (x, y) of the model to (u, v), or back. */
  turned(a, b, sign) {
    const h = (TURN[this.dir] * Math.PI) / 180, c = Math.round(Math.cos(h)), s = Math.round(Math.sin(h)) * sign;
    return [a * c + b * s, b * c - a * s];
  }

  col(u, v) { return this.heights.over(...this.turned(u, v, 1)); }
  under(u, v) { const f = this.col(u, v).filter((s) => s[1] && Math.abs(s[0] - this.floor) < 0.3).pop(); return f ? f[0] : null; }
  isAir(u, v, h) { return depthAt(this.col(u, v), this.floor + (h || 1.2)) <= this.air; }
  inside(u, v) { return this.round ? Math.hypot(u - this.uc, v - this.vc) < this.r : u > this.u0 && u < this.u1 && v > this.v0 && v < this.vf; }

  /** Is there open floor at (u, v), and room for something `tall` metres high? */
  open(u, v, tall) {
    const col = this.col(u, v), f = col.filter((s) => s[1] && Math.abs(s[0] - this.floor) < 0.12).pop();
    return !!f && !col.some((s) => s[0] > f[0] + 0.05 && s[0] < f[0] + tall) && depthAt(col, f[0] + 0.4) <= this.air;
  }

  mark(set, u, v, hu, hv) { for (let a = -hu; a <= hu + 0.01; a += STEP / 1.5) for (let b = -hv; b <= hv + 0.01; b += STEP / 1.5) set.add(Math.round((u + a) / STEP) + ',' + Math.round((v + b) / STEP)); }

  /** The points under a prop of `box` at (u, v) turned to `head`, `pad` wider. */
  foot(box, k, u, v, head, pad) {
    const h = (head * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), out = [];
    const nx = Math.ceil(((box.x1 - box.x0) * k + 2 * pad) / 0.12), nz = Math.ceil(((box.z1 - box.z0) * k + 2 * pad) / 0.12);
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const x = box.x0 * k - pad + (((box.x1 - box.x0) * k + 2 * pad) * i) / nx, z = box.z0 * k - pad + (((box.z1 - box.z0) * k + 2 * pad) * j) / nz;
      out.push([u + x * c - z * s, v - x * s - z * c]); // front (-z) towards `head`
    }
    return out;
  }

  /** Sets `type` down at (u, v) if it fits. `how`: { scale, flat, out: outside the room, name, about, burns }. */
  put(type, u, v, head, how) {
    how = how || {};
    const k = how.scale || 1, box = Rome.propkit.template(type, 0, {}).box, pts = this.foot(box, k, u, v, head, how.flat ? 0 : 0.05);
    const key = (p) => Math.round(p[0] / STEP) + ',' + Math.round(p[1] / STEP);
    for (const p of pts) {
      if (!how.out && !this.inside(p[0], p[1])) return false;
      if (!this.open(p[0], p[1], how.flat ? 0.3 : box.y1 * k + 0.05)) return false;
      if (!how.flat && (this.taken.has(key(p)) || (!how.inWay && this.way.has(key(p))))) return false;
    }
    if (!how.flat) for (const p of pts) this.taken.add(key(p));
    this.things.push(Object.assign({ type, u, v, z: this.under(u, v) }, how, { head }));
    return true;
  }

  /** Against wall L, R, B (behind the image) or F (with the door), as near to `at` metres from the back as there is room. */
  wall(type, side, at, how) {
    how = how || {};
    const k = how.scale || 1, box = Rome.propkit.template(type, 0, {}).box, back = box.z1 * k + 0.12, half = ((box.x1 - box.x0) * k) / 2;
    for (const inset of [0, 0.5, 1, 1.5, 2, 2.6, 3.2]) for (let d = 0; d <= (how.reach || 9); d += 0.25) for (const s of d ? [1, -1] : [1]) {
      if (this.round) {
        const r = this.r - back - (half * half) / (2 * this.r) - inset, a = { L: 90, R: 270, B: 180, F: 38 }[side] + ((s * d) / this.r) * 57.3, q = (a * Math.PI) / 180;
        if (r > 1.2 && this.put(type, this.uc + r * Math.sin(q), this.vc + r * Math.cos(q), (a + 180) % 360, how)) return true;
      } else if (side === 'L' || side === 'R') {
        // as one looks at the image L is the side of +u
        if (this.put(type, side === 'L' ? this.u1 - back - inset : this.u0 + back + inset, this.v0 + at + s * d, side === 'L' ? 270 : 90, how)) return true;
      } else if (this.put(type, this.uc + at + s * d, side === 'B' ? this.v0 + back + inset : this.vf - back - inset, side === 'B' ? 0 : 180, how)) return true;
    }
    return false;
  }

  /** Fixed to a wall, `h` over the floor. */
  hung(type, u, v, head, h, how) { this.things.push(Object.assign({ type, u, v, z: this.floor + h }, how, { head })); return true; }

  /** From the ceiling, its light `low` metres over the floor. */
  lamp(type, u, v, low) {
    const top = this.col(u, v).find((s) => !s[1] && s[0] > this.floor + 1.8);
    if (!top || !this.isAir(u, v, low)) return false;
    const drop = Math.round((top[0] - this.floor - low) * 10) / 10;
    if (drop < 0.2 || drop > 40) return false;
    this.things.push({ type, u, v, z: top[0], head: 0, drop });
    return true;
  }
}

// ------------------------------------------------------------------ what goes into it
/** The things of a room in the order of their weight; the first `most` that find a place stay. */
function furnish(room, spec, own, most, first, n) {
  const W = room.u1 - room.u0, D = room.vf - room.vb, big = W > 9.5, { uc, vb, vf } = room;
  const tasks = [], add = (count, fn) => tasks.push([count, fn]);
  const pair = (type, du, v, how) => { const at = room.things.length; if (!(room.put(type, uc - du, v, 0, how) && room.put(type, uc + du, v, 0, how))) room.things.length = at; };
  const half = room.base ? room.base.half : 1.5;
  if (spec.cave) { // of Mithras: a narrow aisle between two couches, dim, with cushions for the feast
    const v = (vb + vf) / 2;
    add(2, () => { room.lamp('hanging_lamp', uc, vb + D * 0.3, 2.35); room.lamp('hanging_lamp', uc, vb + D * 0.72, 2.35); });
    add(2, () => { for (const s of [-1, 1]) for (const back of [0.6, 0.9, 1.3]) if (room.put('incense_stand', uc + s * 0.75, vb + back, 0, { inWay: true })) break; });
    add(6, () => { for (const s of [-1, 1]) for (const k of [0.2, 0.5, 0.8]) couch(room, 'cushions', s, vb + D * k); });
    add(2, () => { for (const s of [-1, 1]) couch(room, 'oil_lamps', s, v - D * 0.14, 0.25); });
    add(1, () => couch(room, 'basket_bread', 1, v + D * 0.16));
  } else {
    if (spec.hearth) add(1, () => { const [u, v] = spec.hearth, top = room.col(u, v).filter((s) => s[1] && s[0] < room.floor + 2).pop(); room.things.push({ type: 'altar_fire', u, v, z: top[0], head: 0, name: 'Fire of Vesta', about: 'It was never allowed to go out. If it did, the Vestal on duty was whipped.' }); });
    else if (D > 3 && !spec.lettered) add(1, () => { for (const d of [1.25, 1, 1.6, 2, 2.6]) if (room.put('offering_table', uc, vb + d, 0, { inWay: true })) return; });
    if (!spec.hearth && !spec.lettered) add(2, () => pair(n % 3 === 1 ? 'tripod' : 'incense_stand', Math.min(1.5, W / 2 - 0.6), vb + 1.25, { inWay: true }));
    add(2, () => { for (const d of [half + 1.1, half + 0.6, W / 2 - 0.6, W / 2 - 1.4]) { const was = room.things.length; pair(big ? 'lampstand_marble' : 'lampstand_tall', d, vb + (room.round ? 0.9 : 0.1)); if (room.things.length > was) return; } });
    const hang = spec.hang || (big ? 'hanging_spouts' : 'hanging_lamp');
    if (!room.how.open && !room.how.high && !spec.hearth) add(big ? 2 : 1, () => { const v = vb + D * 0.42; if (!big) return void [0, 0.4, 0.8, -0.4].some((d) => room.lamp(hang, uc, v + d, 3.3)); for (const s of [-1, 1]) [0, 0.4, 0.8, -0.4].some((d) => room.lamp(hang, uc + s * Math.min(4, W * 0.2), v + d, 4)); });
    own.forEach(([type, side, name, about, scale], i) => add(1, () => {
      const how = { name, about, scale }, at = vb - room.v0 + 1.4 + Math.floor(i / 2) * 1.6;
      if (side[0] === 'W') return room.hung(type, side === 'WL' ? room.u1 - 0.03 : room.u0 + 0.03, room.v0 + at + D * 0.25, side === 'WL' ? 270 : 90, 2.1, how);
      return room.wall(type, side, side === 'F' ? 2.5 : side === 'B' ? 0 : at, how);
    }));
    add(1, () => room.wall('offering_box', 'F', room.door + 0.9, { reach: 5 }));
    if (room.base && room.base.half > 1.15 && room.base.top > 1 && !room.round && !spec.lettered) add(1, () => room.hung('wall_garland', uc, vb + 0.1, 0, Math.min(1.45, room.base.top - 0.35)));
    add(2, () => { room.wall('votives', 'L', 0.9, { reach: 6 }); if (big || !own.length) room.wall('votives', 'R', 0.9, { reach: 6 }); });
    if (W > 5.8 && D > 6 && !spec.hearth && !room.how.high) add(1, () => { const type = n % 2 ? 'floor_mosaic' : 'marble_floor', k = Math.min(1.5, W / 7); for (const d of [0.38, 0.45, 0.52]) if (room.put(type, uc, vb + 2 + (D - 2) * d, 0, { flat: true, scale: k })) return; });
    if (first) add(1, () => { for (const s of [-1, 1]) for (const d of [1, 1.4, 1.9, 2.5]) for (const w of [1.1, 0.8, 1.6]) if (room.put('holy_water', uc + s * (room.door + d), room.v1 + w, 0, { out: true })) return; });
    add(2, () => { for (const s of [-1, 1]) for (const d of [W / 2 - 0.6, W / 2 - 1.1, W / 2 - 2]) if (room.put('lampstand_tall', uc + s * d, vf - 0.7, 180)) break; });
    if (!room.round && !room.how.open && !(room.dir === 'S' && room.how.box) && W / 2 > room.door + 2.6) add(2, () => { for (const s of [-1, 1]) if (!room.isAir(uc + s * (room.door + 1.9), room.v1 - 0.3, 3)) room.hung('wall_garland', uc + s * (room.door + 1.9), room.v1, 0, 3.4, { scale: 1.2, outer: true }); });
    add(1, () => room.wall('libation_bowls', 'R', vb - room.v0 + 1.2, { reach: 6 }));
    if (first && big) add(2, () => {
      let edge = room.v1 + 1; // the head of the stairs
      while (edge < room.v1 + 30 && room.under(uc, edge) !== null) edge += 0.1;
      const v = edge - 0.95;
      for (let d = W * 0.5; d > 2; d -= 0.4) { const at = room.things.length; pair('fire_bowl', d, v, { out: true, burns: 'dark' }); if (room.things.length > at) return; }
    });
    if (D > 14 || room.how.high) add(8, () => { for (let v = vb + 4.5, i = 0; v < vf - 2.5 && i < 4; v += Math.max(5, D / 4), i++) for (const d of [Math.min(5, W * 0.3), W * 0.25, W * 0.36]) { const at = room.things.length; pair('lampstand_tall', d, v); if (room.things.length > at) break; } });
  }
  if (most < 10) tasks.push(...tasks.splice(1, 1)); // a small share: what is its own goes before the burners
  for (const [count, fn] of tasks) if (room.things.length + count <= most || count > 2) { fn(); if (room.things.length > most) room.things.length = most; }
  return room.things;
}

/** On the couch along one side of a cave: its top lies about 0.85 over the floor. */
function couch(room, type, side, v, edge) {
  for (let d = 0.6; d < (room.u1 - room.u0) / 2; d += 0.05) {
    const top = room.col(room.uc + side * d, v).filter((s) => s[1] && s[0] > room.floor + 0.6 && s[0] < room.floor + 1.1).pop();
    if (top) { room.things.push({ type, u: room.uc + side * (d + (edge || 0.75)), v, z: top[0], head: side > 0 ? 270 : 90 }); return true; }
  }
  return false;
}

/** Which way the door of a room box looks: past that end of the box there is no wall. */
function doorOf(heights, box) {
  const [x0, x1, y0, y1, z] = box, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, air = depthAt(heights.over(mx, y1 - 2), z + 1.2);
  for (const [d, x, y] of [['N', mx, y1 + 0.2], ['S', mx, y0 - 0.2], ['E', x1 + 0.2, my], ['W', x0 - 0.2, my]]) if ([0.3, 1.2].every((h) => depthAt(heights.over(x, y), z + h) <= Math.min(0, air) || depthAt(heights.over(x, y), z + h) <= air) && !heights.over(x, y).some((s) => s[0] > z + 0.3 && s[0] < z + 1.9)) return d;
  return 'N';
}

// ------------------------------------------------------------------ all of it
function main() {
  const args = process.argv.slice(2), only = args.filter((a) => /^lm-/.test(a)), file = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
  load('vendor/three.min.js'); load('src/rome.js');
  for (const d of ['data/city', 'data/models']) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.js')) load(d + '/' + f);
  load('data/textures.js');
  const SKIP = /src\/(rome|main|loading|overlaymap|bench|report)\.js|core\/|render\/(context|post|atmosphere|particles)|ui\/|editor\/|audio\/|ecs\/systems\/(?!order|player)|world\/(roadhandles|gizmo)/;
  for (const m of fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="(src\/[^"]+)"/g)) if (!SKIP.test(m[1])) { try { load(m[1]); } catch (e) { if (!/^src\/render\//.test(m[1])) throw e; } }
  const plan = new Rome.CityPlan(Rome.data.snapshot()), terrain = new Rome.Terrain(plan), props = plan.records('props'), out = [], kinds = new Set();
  plan.useGround(terrain);
  Object.keys(T).forEach((id, n) => {
    if (only.length && !only.includes(id)) return;
    const spec = T[id], rec = plan.get('landmarks', id), heights = new Heights(rec.modelId), glb = path.join(ROOT, 'models', rec.modelId + '.glb');
    const boxes = (spec.rooms || []).some((r) => r.box) ? [] : roomBoxes(glb);
    const list = (spec.rooms || boxes.map((b, i) => i)).map((r) => { const q = r.box ? r : { ...(r.i === undefined ? { i: r } : r) }; return r.box ? q : Object.assign(q, { box: boxes[q.i], round: boxes[q.i].round }); });
    const base = terrain.heightAt(rec.position[0], rec.position[1]), place = Rome.interiors.frame(rec, base), found = [];
    const areas = list.map((r) => (r.box[1] - r.box[0]) * (r.box[3] - r.box[2])), middle = list.length >> 1;
    list.forEach((r, i) => {
      const room = new Room(heights, r.box, r.dir || doorOf(heights, r.box), { round: !!(r.round || spec.round), open: r.open, high: r.high, from: r.from, image: r.image, box: !!(spec.rooms || [])[0] && !!spec.rooms[0].box });
      const own = Array.isArray((spec.own[0] || [])[0]) ? spec.own[i] : spec.own, A = areas[i];
      const most = Math.min(Math.floor(MOST / list.length), A < 35 ? 10 : A < 65 ? 14 : A < 110 ? 18 : A < 200 ? 23 : 30);
      const things = furnish(room, spec, own, most, i === middle || list.length === 2, n);
      const near = Math.min(75, Math.max(45, Math.ceil(room.vf - room.v0) + 18));
      console.log(id + ' ' + rec.name + (list.length > 1 ? ' ' + (i + 1) : '') + ': ' + (room.u1 - room.u0).toFixed(1) + ' by ' + (room.vf - room.v0).toFixed(1) + ' m, door ' + room.dir + ' ' + (room.door * 2).toFixed(1) + ', image ' +
        (room.base ? (room.vf - room.vb).toFixed(1) + ' m in, base ' + (room.base.half * 2).toFixed(1) + ' by ' + room.base.top.toFixed(1) : 'none') + '; ' + things.length + ' of ' + most + '\n    ' + things.map((t) => t.type).join(' '));
      for (const o of own) if (!things.some((t) => t.type === o[0])) console.log('    no room for ' + o[0]);
      for (const t of things) {
        const [x, y] = room.turned(t.u, t.v, 1), p = place(x, y, t.z), at = [p[0], p[2]].map((c) => Math.round(c * 100) / 100);
        const r2 = { type: t.type, on: id, position: at, headingDeg: Math.round((((rec.headingDeg || 0) + TURN[room.dir] + t.head) % 360) * 10) / 10, lift: Math.round((p[1] - terrain.heightAt(at[0], at[1])) * 100) / 100 };
        if (t.scale && t.scale !== 1) r2.scale = Math.round(t.scale * 100) / 100;
        if (t.drop) r2.drop = t.drop;
        if (t.burns) r2.burns = t.burns;
        if (!t.out && !t.outer) r2.within = near;
        if (t.name) r2.name = t.name;
        if (t.about) r2.description = t.about;
        if (r2.description && r2.description.length > 140) throw new Error('too long: ' + r2.description);
        found.push(plan.ties.stamp(r2) || r2); kinds.add(t.type);
      }
    });
    // what somebody has set down there already stays, and then nothing is added
    const there = props.filter((q) => q.on === id).length;
    if (there) { console.log('    left alone: ' + there + ' props belong to it already'); return; }
    out.push(...found);
  });
  console.log(out.length + ' props of ' + kinds.size + ' kinds, ' + out.reduce((s, r) => s + Rome.propkit.template(r.type, 0, { drop: r.drop }).tris, 0) + ' triangles');
  if (!file && !args.includes('--write')) return;
  let next = Math.max(...props.map((r) => Number(r.id.split('-')[1])));
  const lines = out.map((r) => JSON.stringify(Object.assign({ id: 'prop-' + String(++next).padStart(4, '0') }, r)));
  if (file) { fs.writeFileSync(file, '[\n' + lines.join(',\n') + '\n]\n'); return; }
  const text = fs.readFileSync(DATA, 'utf8').trimEnd();
  if (!text.endsWith('}\n]);')) throw new Error('data/city/props.js does not end as expected');
  fs.writeFileSync(DATA, text.slice(0, -4) + ',\n' + lines.join(',\n') + '\n]);\n');
}

main();
