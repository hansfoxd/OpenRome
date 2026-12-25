/**
 * Wardrobe: who wears what in the Rome of AD 210. Pure data and a few functions, no three.js.
 *
 * SORTS are the sorts of people: a rank, a trade or an origin, with the garments, heads, things carried and colours they
 * choose from, each with a weight. MIX says how common each sort is in each kind of place: togas in the fora, bare
 * chests on the quays. A person's clothes come out as the `dress` row of the crowd (render/crowd.js):
 *   [garment, head, hand, colour of the trim + 16 x decoration + 256 x flat figure]
 * the first three counted in plan/schema.js CLOTHES and drawn by the tables of render/garments.js. Shares are estimates (grade D).
 */
(function (Rome) {
  'use strict';

  const C = Rome.schema.CLOTHES;
  const G = C.GARMENTS, H = C.HEADS.concat(C.HEADLESS), K = C.HANDS, T = C.TRIMS, W = C.WOOLS, ALL = G.concat(C.FIGURES);

  // ---- colours: weights by name ------------------------------------------------------------------------------------
  const PLAIN = { undyed: 5, brown: 3, grey: 2, tan: 3, dark: 1, ochre: 1 };
  const DYED = { red: 2, blue: 2, green: 2, ochre: 2, rust: 3, yellow: 1, 'pale blue': 1, 'sea green': 1, white: 2, undyed: 4, tan: 2 };
  const FINE = { white: 4, rose: 2, purple: 1, 'sea green': 2, yellow: 2, 'pale blue': 2, red: 2, blue: 1 };
  const MANTLE = { undyed: 2, brown: 2, grey: 2, green: 1, blue: 1, red: 1, dark: 1, rust: 1 };
  const STRIPE = { purple: 4, red: 2, dark: 2, blue: 1 };
  const LEATHER = { undyed: 3, brown: 3, tan: 2 };

  const MAN = { 'short hair': 4, 'full hair': 3, beard: 5, bald: 1, 'bald with a beard': 1 };
  const WORKER = { 'short hair': 5, 'full hair': 3, beard: 3, bald: 1, 'felt cap': 2, 'straw hat': 1 };
  const WOMAN = { 'hair in a bun': 5, 'waved hair': 2, 'high braids': 1, headscarf: 2 };
  const LADY = { 'waved hair': 5, 'high braids': 2, 'hair in a bun': 1, veil: 3 };

  /**
   * garment, head, holds, tunic, cloak, trim, trimColour: a name, or { name: weight }. old: the chance of grey hair. size: [least, most].
   * load: their hands are full, so they carry no lantern.
   */
  const SORTS = {
    // --- men, from the top down
    senator: { garment: { toga: 2, 'folded toga': 3 }, head: { beard: 4, 'short hair': 2, bald: 1, 'bald with a beard': 1 }, holds: { nothing: 5, scroll: 1 }, tunic: 'white', cloak: 'white', trim: 'broad stripes', trimColour: 'purple', old: 0.5 },
    knight: { garment: { toga: 2, 'folded toga': 2, 'long-sleeved tunic': 1 }, head: MAN, holds: { nothing: 4, scroll: 1 }, tunic: 'white', cloak: 'white', trim: 'narrow stripes', trimColour: 'purple', old: 0.25 },
    citizen: { garment: { toga: 4, 'folded toga': 1 }, head: MAN, tunic: { white: 2, undyed: 3 }, cloak: { white: 3, undyed: 2 }, trim: { none: 3, 'narrow stripes': 2 }, trimColour: STRIPE, old: 0.25 },
    mourner: { garment: 'toga', head: MAN, tunic: 'dark', cloak: { dark: 2, grey: 1 }, old: 0.3 },
    merchant: { garment: { 'long-sleeved tunic': 4, 'tunic and cloak': 2, 'loose tunic': 1 }, head: MAN, holds: { nothing: 5, 'writing tablet': 1, stick: 1 }, tunic: FINE, cloak: MANTLE, trim: { 'stripes and hem': 4, hem: 2, 'narrow stripes': 2 }, trimColour: STRIPE, old: 0.25 },
    townsman: { garment: { tunic: 7, 'long-sleeved tunic': 2, 'loose tunic': 1, 'tunic and cloak': 0.6 }, head: Object.assign({ 'felt cap': 0.7 }, MAN), holds: { nothing: 9, basket: 1, bundle: 1, stick: 0.5 }, tunic: DYED, cloak: MANTLE, trim: { none: 4, 'narrow stripes': 4, hem: 1 }, trimColour: STRIPE, old: 0.15 },
    scholar: { garment: 'Greek mantle', head: { beard: 4, 'bald with a beard': 2, 'full hair': 1 }, holds: { scroll: 2, stick: 2, nothing: 2 }, tunic: { undyed: 2, white: 2, brown: 1 }, cloak: { undyed: 2, brown: 2, grey: 2, white: 1 }, old: 0.45 },
    craftsman: { garment: { 'tunic and apron': 5, tunic: 1 }, head: WORKER, holds: { nothing: 4, 'tool on the shoulder': 1, bucket: 1 }, tunic: Object.assign({ rust: 2, green: 1, blue: 1 }, PLAIN), trimColour: LEATHER, old: 0.12 },
    labourer: { garment: { 'work tunic': 5, tunic: 1, loincloth: 1 }, head: WORKER, holds: { nothing: 4, 'tool on the shoulder': 3, bucket: 2 }, tunic: PLAIN, trim: { none: 3, patched: 1 }, trimColour: { tan: 1, brown: 1, dark: 1 } },
    porter: { garment: { 'work tunic': 4, loincloth: 2, tunic: 2 }, head: WORKER, holds: { 'load on the back': 4, amphora: 3, crate: 2, yoke: 2, 'tray on the head': 1 }, tunic: PLAIN, load: true },
    'house slave': { garment: { 'loose tunic': 3, tunic: 3 }, head: { 'short hair': 4, 'full hair': 2, shaved: 1 }, holds: { nothing: 2, basket: 3, bundle: 3, 'tray on the head': 0.5 }, tunic: { undyed: 5, tan: 2, 'pale blue': 1, green: 1 }, trim: { none: 4, hem: 1 }, trimColour: { red: 1, blue: 1 } },
    beggar: { garment: { 'loose tunic': 2, 'work tunic': 2, 'hooded cloak': 1 }, head: { beard: 3, 'bald with a beard': 2 }, holds: { stick: 2, nothing: 1 }, tunic: { brown: 2, dark: 2, grey: 2 }, cloak: { dark: 1, brown: 1 }, trim: 'patched', trimColour: { tan: 1, grey: 1, undyed: 1 }, old: 0.5 },
    traveller: { garment: { 'hooded cloak': 3, 'tunic and cloak': 1 }, head: { hood: 2, 'straw hat': 1, 'full hair': 1, beard: 1 }, holds: { staff: 2, stick: 1, bundle: 1, nothing: 1 }, tunic: PLAIN, cloak: { brown: 3, dark: 1, grey: 2, rust: 1, tan: 1 }, old: 0.1 },
    countryman: { garment: { tunic: 2, 'work tunic': 2, 'tunic and cloak': 1 }, head: { 'straw hat': 5, 'felt cap': 2, beard: 1 }, holds: { staff: 2, basket: 2, 'tool on the shoulder': 2, nothing: 2 }, tunic: PLAIN, cloak: { brown: 2, grey: 1, undyed: 1 }, old: 0.2 },
    easterner: { garment: { 'eastern coat': 4, 'long-sleeved tunic': 1 }, head: { turban: 2, 'pointed cap': 3, beard: 2 }, holds: { nothing: 4, bundle: 1 }, tunic: { purple: 1, yellow: 2, 'sea green': 2, rose: 1, blue: 2, white: 1 }, trim: { none: 1, 'stripes and hem': 1 }, trimColour: { red: 2, yellow: 2, purple: 1, white: 1, green: 1 }, skin: [0.15, 0.6, 0.25] },
    northerner: { garment: { 'trousers and cloak': 2, 'tunic and trousers': 3 }, head: { 'long hair and moustache': 3, beard: 2, 'full hair': 1 }, tunic: { undyed: 2, green: 2, blue: 2, ochre: 1, brown: 1 }, cloak: { green: 2, brown: 2, blue: 1, rust: 1 }, trim: { none: 1, hem: 2 }, trimColour: { brown: 2, tan: 1, ochre: 1, dark: 1 } },
    'soldier off duty': { garment: 'soldier off duty', head: { 'short hair': 4, beard: 3 }, tunic: { undyed: 3, white: 2, red: 2 }, cloak: { rust: 3, brown: 2, red: 1 }, trimColour: { dark: 2, brown: 2, red: 1 }, size: [0.98, 1.06] },
    'priest of Isis': { garment: 'linen robe', head: 'shaved', holds: { nothing: 1, bucket: 1 }, tunic: 'white', trimColour: 'yellow' },
    // --- women
    matron: { garment: 'stola and mantle', head: LADY, tunic: FINE, cloak: Object.assign({ undyed: 2 }, FINE), trimColour: { purple: 3, yellow: 1, red: 1 }, old: 0.2 },
    lady: { garment: { 'two-coloured dress': 3, 'stola and mantle': 1 }, head: LADY, tunic: FINE, cloak: FINE, trim: { none: 1, hem: 2 }, trimColour: { purple: 2, yellow: 2, red: 1 }, old: 0.05 },
    townswoman: { garment: { 'long dress': 5, 'dress and shawl': 3, 'two-coloured dress': 1 }, head: WOMAN, holds: { nothing: 5, basket: 2 }, tunic: DYED, cloak: DYED, trim: { none: 3, hem: 1, 'narrow stripes': 1 }, trimColour: { red: 2, blue: 1, undyed: 1, purple: 1, green: 1 }, old: 0.12 },
    workwoman: { garment: { 'dress and apron': 4, 'long dress': 1 }, head: { headscarf: 3, 'hair in a bun': 2 }, holds: { nothing: 2, basket: 3, 'jar on the head': 2, bundle: 1 }, tunic: Object.assign({ blue: 1, rust: 2, green: 1 }, PLAIN), trimColour: { undyed: 3, tan: 1, 'pale blue': 1, red: 1 }, old: 0.1 },
    'slave woman': { garment: { 'long dress': 2, 'dress and apron': 1 }, head: { 'hair in a bun': 3, headscarf: 1, 'short hair': 1 }, holds: { basket: 3, 'jar on the head': 2, bundle: 2, nothing: 1 }, tunic: { undyed: 4, tan: 2, grey: 2 }, trimColour: { undyed: 1, brown: 1 } },
    widow: { garment: { 'dress and shawl': 1, 'stola and mantle': 1 }, head: { veil: 3, headscarf: 1 }, holds: { nothing: 2, stick: 1 }, tunic: { dark: 3, grey: 2 }, cloak: { dark: 3, grey: 1 }, trimColour: { dark: 2, grey: 1 }, old: 0.8, size: [0.86, 0.94] },
    // --- children
    boy: { garment: { tunic: 3, 'loose tunic': 2 }, head: { 'short hair': 2, 'full hair': 3 }, tunic: DYED, trim: { none: 2, 'narrow stripes': 1 }, trimColour: STRIPE },
    'boy of rank': { garment: 'toga', head: { 'short hair': 1, 'full hair': 2 }, tunic: 'white', cloak: 'white', trim: 'broad stripes', trimColour: 'purple' },
    girl: { garment: 'long dress', head: { ponytail: 3, 'hair in a bun': 1 }, tunic: DYED, trim: { none: 2, hem: 1 }, trimColour: { red: 1, yellow: 1, blue: 1, white: 1 } },
  };

  /** How common each sort is, by the kind of place (`placeOf`). */
  const MIX = {
    forum: {
      men: { senator: 5, knight: 9, citizen: 26, mourner: 1, merchant: 12, townsman: 24, scholar: 5, 'house slave': 9, porter: 2, craftsman: 2, traveller: 2, easterner: 2, northerner: 1, 'soldier off duty': 2, beggar: 1, 'priest of Isis': 0.5 },
      women: { matron: 7, lady: 5, townswoman: 6, 'slave woman': 4, widow: 1 }, children: { boy: 3, 'boy of rank': 3, girl: 2 },
    },
    senate: { men: { senator: 1 }, women: { matron: 1 }, children: { 'boy of rank': 1 } }, // a meeting in the Curia
    court: { // the judges, the parties and those who come to hear them
      men: { senator: 3, knight: 14, citizen: 46, mourner: 1, merchant: 5, townsman: 12, scholar: 6, 'house slave': 4 },
      women: { matron: 5, lady: 3, townswoman: 3, widow: 2 }, children: { boy: 2, girl: 1 },
    },
    rich: {
      men: { senator: 3, knight: 5, citizen: 7, merchant: 12, townsman: 24, scholar: 4, 'house slave': 22, porter: 4, craftsman: 5, labourer: 2, traveller: 2, easterner: 1, 'soldier off duty': 1 },
      women: { matron: 6, lady: 7, townswoman: 5, 'slave woman': 7, widow: 1 }, children: { boy: 3, 'boy of rank': 3, girl: 4 },
    },
    ordinary: {
      men: { knight: 0.6, citizen: 3, mourner: 0.3, merchant: 7, townsman: 42, scholar: 2, craftsman: 13, labourer: 7, porter: 7, 'house slave': 9, beggar: 1, traveller: 3, countryman: 2, easterner: 2, northerner: 1, 'soldier off duty': 2, 'priest of Isis': 0.2 },
      women: { matron: 2, lady: 2, townswoman: 12, workwoman: 6, 'slave woman': 4, widow: 1 }, children: { boy: 6, 'boy of rank': 0.4, girl: 4 },
    },
    market: {
      men: { citizen: 3, merchant: 14, townsman: 26, craftsman: 10, labourer: 7, porter: 18, 'house slave': 12, countryman: 9, easterner: 4, traveller: 2, beggar: 2, 'soldier off duty': 1 },
      women: { matron: 1, lady: 1, townswoman: 9, workwoman: 11, 'slave woman': 7, widow: 1 }, children: { boy: 5, girl: 3 },
    },
    poor: {
      men: { citizen: 1, merchant: 3, townsman: 34, craftsman: 17, labourer: 16, porter: 9, 'house slave': 4, beggar: 5, traveller: 2, countryman: 2, easterner: 3, northerner: 1, 'soldier off duty': 2, 'priest of Isis': 0.3 },
      women: { townswoman: 9, workwoman: 12, 'slave woman': 3, widow: 2 }, children: { boy: 6, girl: 4 },
    },
    docks: {
      men: { merchant: 7, townsman: 11, craftsman: 13, labourer: 30, porter: 27, 'house slave': 3, countryman: 2, easterner: 5, traveller: 2, beggar: 2, 'soldier off duty': 1 },
      women: { townswoman: 2, workwoman: 6, 'slave woman': 3 }, children: { boy: 1 },
    },
    country: {
      men: { townsman: 10, traveller: 22, countryman: 36, labourer: 10, porter: 8, merchant: 4, beggar: 2, northerner: 1, 'soldier off duty': 3 },
      women: { townswoman: 4, workwoman: 9, 'slave woman': 2, widow: 1 }, children: { boy: 3, girl: 2 },
    },
  };

  // ---- flat figures ------------------------------------------------------------------------------------------------
  /** The figures that render/crowd.js draws flat for people further off: one per garment, then these for what shows from afar. */
  const AFAR = [
    ['tunic', 'short hair', 'load on the back'], ['work tunic', 'short hair', 'amphora'], ['work tunic', 'short hair', 'crate'], ['work tunic', 'short hair', 'yoke'], ['tunic', 'short hair', 'tray on the head'],
    ['long dress', 'hair in a bun', 'jar on the head'], ['stola and mantle', 'veil', 'nothing'], ['plate armour', 'helmet', 'shield and spear'], ['mail armour', 'helmet', 'shield and spear'], ['mail armour', 'wolf skin', 'standard'],
    ['work tunic', 'straw hat', 'hoe'], ['work tunic', 'straw hat', 'nothing'], // at work in the fields: swinging a hoe, and bent to the ground (`atWork`)
    ['mail armour', 'helmet', 'shield before'], ['mail armour', 'helmet', 'shield overhead'], ['mail armour', 'helmet', 'shield to the right'], ['mail armour', 'helmet', 'shield to the left'], ['work tunic', 'short hair', 'wooden sword'], // on the drill ground
  ];
  const USUAL = { 'hooded cloak': 'hood', 'eastern coat': 'pointed cap', 'trousers and cloak': 'long hair and moustache', 'plate armour': 'helmet', 'mail armour': 'helmet', "officer's armour": 'crested helmet', 'linen robe': 'shaved', 'Greek mantle': 'beard' };
  const WOMENS = new Set(['long dress', 'stola and mantle', 'dress and shawl', 'dress and apron', 'two-coloured dress', "woman's towel"].map((g) => G.indexOf(g)));
  const at = (list, name) => Math.max(0, list.indexOf(name));
  /** [garment, head, hand] of each flat figure. */
  const FLAT = G.map((g, i) => [i, at(H, USUAL[g] || (WOMENS.has(i) ? 'hair in a bun' : 'short hair')), 0]).concat(AFAR.map(([g, h, k]) => [at(G, g), at(H, h), at(K, k)]));
  const byHand = new Map(AFAR.map((f, i) => [f, G.length + i]).filter(([f]) => f[2] !== 'nothing' && f[2] !== 'hoe' && f[0] !== 'plate armour').map(([f, i]) => [at(K, f[2]), i]));
  const VEILED = G.length + 6, PLATED = G.length + 7, SPEAR = at(K, 'shield and spear');

  /** The flat figures drawn in a pose of their own: [figure, role of a crowd row]. */
  const POSED = [[G.length + 10, 9], [G.length + 11, 10]];

  /** Dress row `d` of somebody whose role is 9 or 10 (render/crowd.js), with the flat figure that shows it. */
  function atWork(d, role) {
    const f = POSED.find((q) => q[1] === role);
    return [d[0], d[1], role === 9 ? at(K, 'hoe') : 0, (d[3] % 256) + 256 * f[0]];
  }

  function flat(g, h, k) {
    if (k === SPEAR && G[g] === 'plate armour') return PLATED;
    if (byHand.has(k)) return byHand.get(k);
    if (g >= G.length) return 0; // no figure of its own from afar
    return H[h] === 'veil' && G[g] === 'stola and mantle' ? VEILED : g;
  }

  // ---- rows --------------------------------------------------------------------------------------------------------

  /** A dress row from names; what is missing or unknown is plain. */
  function row(garment, head, holds, trim, trimColour) {
    const g = at(ALL, garment), h = at(H, head), k = at(K, holds);
    return [g, h, k, at(W, trimColour) + 16 * at(T, trim) + 256 * flat(g, h, k)];
  }

  const KEYS = ['garment', 'head', 'holds', 'tunic', 'cloak', 'trim', 'trimColour'];
  const FALL = { garment: 'tunic', head: 'short hair', holds: 'nothing', tunic: 'undyed', cloak: 'undyed', trim: 'none', trimColour: 'red' };

  function choose(from, r) {
    if (typeof from === 'string') return from;
    let total = 0, last = null;
    for (const k in from) total += from[k];
    let x = r * total;
    for (const k in from) { last = k; x -= from[k]; if (x <= 0) return k; }
    return last;
  }

  /** The clothes of one of `sort`: { look: [tunic, cloak], dress, old, load, sort }. */
  function outfit(sort, rand) {
    const S = SORTS[sort], c = {};
    for (const k of KEYS) c[k] = choose(S[k] || FALL[k], rand());
    return { look: [at(W, c.tunic), at(W, c.cloak)], dress: row(c.garment, c.head, c.holds, c.trim, c.trimColour), old: rand() < (S.old || 0), load: !!S.load, size: S.size, skin: S.skin, toga: /toga/.test(c.garment), sort };
  }

  const mixes = new Map();
  /** The row of MIX for `place`; `poor/tanners` is the one of `poor` as the quarter `tanners` has it (plan/quarters.js `folk`). */
  function mixOf(place) {
    if (MIX[place]) return MIX[place];
    let m = mixes.get(place);
    if (!m) {
      const [base, id] = place.split('/'), row = MIX[base] || MIX.ordinary, q = id && Rome.quarters.CHARACTERS[id];
      m = {};
      for (const who in row) m[who] = q ? Rome.quarters.weigh(row[who], q.folk) : row[who];
      mixes.set(place, m);
    }
    return m;
  }

  /** Somebody to be met at `place` (a key of MIX, or one with a quarter: `placeOf`): `who` is 'men', 'women' or 'children'. */
  const somebody = (place, who, rand) => outfit(choose(mixOf(place)[who], rand()), rand);

  // what the roles of a crowd row wear when nobody says more (render/crowd.js `misc`)
  const ROLE = {
    2: row('plate armour', 'helmet', 'shield and spear', 'none', 'brown'), 3: row("officer's armour", 'crested helmet', 'vine stick'), 4: row('mail armour', 'wolf skin', 'standard', 'none', 'brown'),
    towel: row('towel', 'short hair'), womansTowel: row("woman's towel", 'hair in a bun'), toga: row('toga', 'short hair'), long: row('long dress', 'hair in a bun', 'nothing', 'none', 'undyed'), shawl: row('dress and shawl', 'hair in a bun', 'nothing', 'none', 'undyed'),
    load: row('tunic', 'short hair', 'load on the back'), cloak: row('tunic and cloak', 'short hair'), plain: row('tunic', 'short hair'),
  };

  /** The dress row of somebody whose rows are `look` and `misc`; `own` is the one they have of themselves, if any. Undressed, one keeps one's hair. */
  function dressOf(look, misc, own) {
    const role = misc[3];
    if (role > 4.5 && role < 7.5) {
      const r = look[1] >= 0 ? ROLE.womansTowel : ROLE.towel, bare = own && !/cap|hat|hood|veil|scarf|turban/.test(H[own[1]]);
      return bare ? [r[0], own[1], 0, r[3]] : r;
    }
    if (own) return role > 10.5 ? [own[0], own[1], 0, own[3]] : own; // asleep: nothing in the hands
    if (ROLE[role]) return ROLE[role];
    if (role > 0.5 && role < 1.5) return look[1] >= 0 ? ROLE.shawl : ROLE.long;
    if (misc[2] > 0.5) return ROLE.toga;
    if (misc[1] > 0.5 && misc[1] < 1.5) return ROLE.load;
    return look[1] >= 0 ? ROLE.cloak : ROLE.plain;
  }

  /** The share of the soldiers of each kind in plate armour; the others wear mail. The legions on the Danube had turned to mail by the time Severus filled the Guard from them. */
  const PLATE = { praetorian: 0.8, guard: 0, 'from the legions': 0.25 };

  /** The dress row of a soldier of `kind` (a key of PLATE, or cohort) in `role` (0: off duty); `r` from 0 to 1 picks the armour. `holds`: something else than shield and spear. */
  function soldier(kind, role, r, holds) {
    if (role === 3 || role === 4) return ROLE[role];
    if (role !== 2) return row('soldier off duty', r < 0.5 ? 'short hair' : r < 0.8 ? 'beard' : 'full hair', r * 7 % 1 < 0.6 ? 'sword' : 'nothing', 'none', 'dark');
    return row(r < (kind in PLATE ? PLATE[kind] : 0.35) ? 'plate armour' : 'mail armour', 'helmet', holds || 'shield and spear', 'none', r * 5 % 1 < 0.5 ? 'brown' : 'dark');
  }

  /** The dress row of a character (plan/schema.js `characters`), or null if the record leaves it to its plain dress. */
  function ofRecord(rec) {
    if (!rec.garment && !rec.head && !rec.holds && !rec.trim) return null;
    const plain = { toga: 'toga', 'long dress': 'long dress', soldier: 'mail armour', officer: "officer's armour", towel: 'towel' }[rec.dress] || (rec.cloak ? 'tunic and cloak' : 'tunic');
    return row(rec.garment || plain, rec.head || 'short hair', rec.holds || (rec.carries === 'load' ? 'load on the back' : 'nothing'), rec.trim, rec.trimColour || 'dark');
  }

  // ---- where one is ------------------------------------------------------------------------------------------------
  const FORUM = /^forum (romanum|iulium|augustum|transitorium|traiani)|capitolin|curia|templum pacis|palatina|apollinis/i, MARKET = /boarium|holitorium|macell/i, QUAYS = /empori|quay|dock|horrea|wharf|navalia|porphyry|marble/i;

  /** Which row of MIX holds at (x, z): the square one stands in, then the neighbourhood (with its quarter, `mixOf`), the region, then town or country. */
  function placeOf(plan, x, z, square) {
    const name = square ? square.name || square.title || '' : '';
    if (FORUM.test(name)) return 'forum';
    if (MARKET.test(name)) return 'market';
    const r = Rome.quarters.recordAt(plan, x, z);
    if (r) {
      const d = r.density, t = r.title || '';
      const place = d === 'industrial' || QUAYS.test(t) ? 'docks' : d === 'patrician' ? 'rich' : d === 'monumental' ? 'forum' : d === 'outskirts' ? 'country'
        : r.quality === 'shabby' ? 'poor' : r.quality === 'well kept' ? 'rich' : 'ordinary';
      return place + '/' + Rome.quarters.of(r).id;
    }
    if (/\bfor(um|a)\b/i.test(Rome.regions.of(plan).at(x, z).title || '')) return 'forum';
    const bu = Rome.carts && Rome.carts.builtUp ? Rome.carts.builtUp(plan) : null;
    return bu && bu.dist(x, z) > Rome.carts.settings.buffer ? 'country' : 'ordinary';
  }

  Rome.wardrobe = { SORTS, MIX, mixOf, FLAT, POSED, atWork, WOMENS, row, outfit, somebody, dressOf, soldier, ofRecord, placeOf };
})(window.Rome);
