/**
 * Writing: the words on ordinary walls, shops and roadside tombs, and where they stand.
 * World/shoplife.js (notices, graffiti, shop signs) and world/tombs.js (epitaphs) ask here for a text and add it to the
 * chunk with `mb.text`; no letter is part of a chunk's mesh. The pictures of world/wallart.js (kind 'p') travel the same way. render/writing.js draws the letters near the camera from
 * one small shared texture, and the crosshair reads a text out (`at`, `recordOf`, through world/decor.js).
 *
 *   on a wall   `wallText(x, z, bare)`   picked by place: games by the arenas, races by the Circus, stores by the warehouses
 *   on a shop   `signText(kind, x, z)`   picked by trade (Rome.shoplife.TRADES)
 *   on a tomb   `epitaph(seed, o)`       a surviving epitaph, or one put together from the usual formulae
 *
 * What a text's card says of its origin, by a short tag beside the title: `real` names where it was found, for wording (and a catalogue number, if one is
 * given) that was read on a page listed in the design note (no tag); `like` names where a known text comes from whose wording
 * was not checked ("Unchecked"); an entry with neither was made up for the game in the style of the period ("Invented"). No text here is known from its spot; those a
 * building brings itself (world/interiors.js, `texts`) can be. An entry with `own` was given by a person for one tomb (no tag).
 */
(function (Rome) {
  'use strict';

  // ------------------------------------------------------------------ the texts
  // k: n painted notice, m motto, g graffito (scratched, no panel), s shop sign, e epitaph. w: weight. near: the place it belongs to.
  // cut: a `real` text whose words are shortened or their spelling evened out.
  const WALL = [
    { k: 'n', w: 4, la: ['LOCANTVR', 'TABERNAE ET', 'COENACVLA'], en: 'To let: shops and upper-floor flats.' },
    { k: 'n', w: 2, la: ['INSVLA ARRIANA POLLIANA', 'TABERNAE CVM PERGVLIS', 'COENACVLA LOCANTVR'], en: 'The Arrian Pollian block: shops with upper rooms, and flats, to let.', real: 'Pompeii, CIL IV 138', cut: true },
    { k: 'n', w: 1, la: ['VRNA AENEA PERIIT', 'DE TABERNA SI QVIS', 'RETTVLERIT HS LXV'], en: 'A bronze jar has gone from the shop. Whoever brings it back gets 65 sesterces.', like: 'Pompeii' },
    { k: 'n', w: 2, la: ['OTIOSIS LOCVS HIC', 'NON EST DISCEDE', 'MORATOR'], en: 'This is no place for idlers. Be off, loiterer.', like: 'Pompeii' },
    { k: 'n', w: 1, la: ['CACATOR', 'CAVE MALVM'], en: 'Shitter, beware of trouble.', real: 'Pompeii, CIL IV 7714' },
    { k: 'm', w: 2, la: ['HIC HABITAT', 'FELICITAS'], en: 'Here dwells happiness.', real: 'Pompeii, CIL IV 1454' },
    { k: 'm', w: 1, la: ['SALVE LVCRV'], en: 'Welcome, profit!', real: 'the floor of a house entrance at Pompeii' },
    { k: 'm', w: 1, la: ['CAVE CANEM'], en: 'Beware of the dog.', real: 'the floor of a house entrance at Pompeii' },
    { k: 'n', w: 2, near: 'arena', la: ['GLADIATORVM PARIA XX', 'PVGNABVNT', 'VENATIO ET VELA ERVNT'], en: 'Twenty pairs of gladiators will fight. There will be a beast hunt, and awnings.' },
    { k: 'n', w: 2, near: 'arena', la: ['FAMILIA GLADIATORIA', 'PVGNABIT', 'VELA ERVNT'], en: 'The gladiator troupe will fight. There will be awnings.' },
    { k: 'n', w: 2, near: 'circus', la: ['LVDI CIRCENSES', 'MISSVS XXIIII'], en: 'Games in the Circus: twenty-four races.' },
    { k: 'n', w: 2, near: 'theatre', la: ['LVDI SCAENICI', 'IN THEATRO', 'VELA ERVNT'], en: 'Stage shows in the theatre. There will be awnings.' },
    { k: 'n', w: 2, near: 'baths', la: ['BALINEVS LAVAT', 'MORE VRBICO OMNIS', 'HVMANITAS PRAESTATVR'], en: 'Baths in the city style, with every comfort provided.', like: 'the country near Rome' },
    { k: 'n', w: 3, near: 'store', la: ['IN HIS HORREIS', 'LOCANTVR APOTHECAE', 'ARMARIA ET LOCA'], en: 'In these warehouses: storerooms, lockers and floor space to let.', like: 'a warehouse in Rome' },
    { k: 'g', w: 2, la: ['ADMIROR TE PARIES', 'NON CECIDISSE QVI TOT', 'SCRIPTORVM TAEDIA', 'SVSTINEAS'], en: 'I am amazed, wall, that you have not fallen down, with the dull stuff of so many writers to hold up.', real: 'Pompeii, CIL IV 2487', cut: true },
    { k: 'g', w: 2, la: ['QVISQVIS AMAT VALEAT', 'PEREAT QVI NESCIT AMARE', 'BIS TANTO PEREAT', 'QVISQVIS AMARE VETAT'], en: 'May all who love do well. Death to those who cannot love, and twice over to those who forbid it.', real: 'Pompeii, CIL IV 4091' },
    { k: 'g', w: 1, la: ['FVLLONES VLVLAMQVE CANO', 'NON ARMA VIRVMQVE'], en: 'I sing of fullers and an owl, not of arms and the man.', real: 'Pompeii, CIL IV 9131' },
    { k: 'g', w: 1, la: ['VIBIVS RESTITVTVS', 'HIC SOLVS DORMIVIT ET', 'VRBANAM SVAM', 'DESIDERABAT'], en: 'Vibius Restitutus slept here alone and longed for his Urbana.', like: 'Pompeii' },
    { k: 'g', w: 1, la: ['NEMO EST BELLVS', 'NISI QVI AMAVIT'], en: 'Nobody is handsome who has not been in love.', real: 'Pompeii, CIL IV 1883', cut: true },
    { k: 'g', w: 1, la: ['ROTAS', 'OPERA', 'TENET', 'AREPO', 'SATOR'], en: 'The word square, the same in every direction: Arepo the sower holds the wheels with care.', real: 'Pompeii, CIL IV 8623' },
    { k: 'g', w: 7, by: 'fuit' }, // a passer-by's name (`scribble`)
    { k: 'g', w: 5, by: 'love' },
    { k: 'g', w: 2, near: 'arena', la: ['SVSPIRIVM PVELLARVM', 'CELADVS THRAEX'], en: 'The girls\u2019 sigh: Celadus the Thracian.', real: 'the gladiators\u2019 barracks at Pompeii' },
    { k: 'g', w: 2, near: 'arena', la: ['PRIMVS SECVTOR', 'VICIT XII'], en: 'Primus the pursuer: won twelve.' },
    { k: 'g', w: 2, near: 'circus', la: ['VENETE VINCAS'], en: 'May you win, Blue!' },
    { k: 'g', w: 2, near: 'circus', la: ['PRASINE VINCAS'], en: 'May you win, Green!' },
    { k: 'g', w: 2, near: 'circus', la: ['FELIX AVRIGA', 'VICIT CCVI'], en: 'Felix the charioteer: won 206.' },
    { k: 'g', w: 2, near: 'theatre', la: ['ACTI AMOR POPVLI', 'CITO REDI'], en: 'Actius, darling of the people, come back soon.', like: 'Pompeii' },
  ];

  const S = (la, en, real, cut, like) => ({ k: 's', w: 1, la, en, real, cut, like });
  const INN = [
    S(['ASSIBVS HIC BIBITVR', 'DVPONDIVM SI DEDERIS', 'MELIORA BIBES'], 'You can drink here for one as. Pay two and you will drink better.', 'Pompeii, CIL IV 1679', true),
    S(['HOSPITIVM HIC LOCATVR', 'TRICLINIVM CVM', 'TRIBVS LECTIS'], 'Inn. To let here: a dining room with three couches.', 'Pompeii, CIL IV 807', true),
    S(['COPONA', 'CALDA ET VINVM'], 'Inn: hot water and wine.'),
    S(['AD GALLVM'], 'At the Cock.'), S(['AD ROTAM'], 'At the Wheel.'), S(['AD SOLEM'], 'At the Sun.'), S(['AD CAMELVM'], 'At the Camel.'), S(['AD AQVILAM', 'VINVM ET CIBVS'], 'At the Eagle: wine and food.'),
  ];
  /** By trade (Rome.shoplife.TRADES, and `bar` of world/blocks.js). A trade without an entry has no written sign. */
  const SIGNS = {
    tavern: INN, bar: INN,
    thermopolium: [
      S(['ABEMVS IN CENA', 'PVLLVM PISCEM', 'PERNAM PAONEM'], 'We have for dinner: chicken, fish, ham, peacock.', '', false, 'a gaming board in Rome'),
      S(['ISICIA CALIDA', 'PVLS FABATA'], 'Hot meatballs and bean porridge.'),
    ],
    bakery: [
      S(['PISTRINVM', 'PANIS CANDIDVS', 'ET CIBARIVS'], 'Bakery: white bread and coarse bread.'),
      S(['HIC HABITAT', 'FELICITAS'], 'Here dwells happiness.', 'a bakery at Pompeii, CIL IV 1454'),
    ],
    cloth: [S(['VESTIARIVS', 'TVNICAE PAENVLAE'], 'Clothes seller: tunics and hooded cloaks.'), S(['SAGARIVS', 'SAGA LACERNAE'], 'Cloak seller: thick cloaks and light ones.'), S(['LINTEARIVS'], 'Linen seller.')],
    fullery: [S(['FVLLONICA'], 'Fullery: cloth washed and finished.')],
    dyer: [S(['OFFICINA', 'INFECTORIA'], 'Dye works.')],
    potter: [S(['FIGVLVS OLLAE', 'VRCEI LVCERNAE'], 'Potter: cooking pots, jugs, lamps.'), S(['VASA FICTILIA'], 'Earthenware.')],
    smith: [S(['FABER', 'FERRARIVS'], 'Blacksmith.')],
    greengrocer: [S(['HOLERA ET POMA'], 'Greens and fruit.'), S(['POMARIVS', 'FICI VVAE MALA'], 'Fruit seller: figs, grapes, apples.')],
    cobbler: [S(['SVTOR', 'CALCEI SOLEAE'], 'Shoemaker: shoes and sandals.'), S(['CREPIDARIVS'], 'Sandal maker.')],
    butcher: [S(['LANIVS', 'SVILLA AGNINA'], 'Butcher: pork and lamb.')],
    barber: [S(['TONSOR'], 'Barber.')],
    oil: [S(['OLEVM', 'HISPANVM SABINVM'], 'Oil, Spanish and Sabine.'), S(['OLEARIVS'], 'Oil seller.')],
    grain: [S(['FRVMENTVM', 'HORDEVM FABA'], 'Wheat, barley, beans.')],
    carpenter: [S(['FABER', 'TIGNARIVS'], 'Carpenter.')],
    leather: [S(['CORIARIVS', 'CORIA PELLES'], 'Leather seller: hides and skins.')],
    mason: [S(['MARMORARIVS', 'TITVLI HIC', 'SCRIBVNTVR'], 'Marble worker. Inscriptions cut here.')],
    jeweller: [S(['MARGARITARIVS'], 'Pearl seller.'), S(['AVRIFEX', 'ANVLI GEMMAE'], 'Goldsmith: rings and gems.')],
    perfumer: [S(['TVRARIVS', 'TVS MVRRA'], 'Incense seller: frankincense and myrrh.'), S(['VNGVENTARIVS'], 'Perfume seller.')],
    bookseller: [S(['BIBLIOPOLA', 'LIBRI LATINI', 'ET GRAECI'], 'Bookseller: books in Latin and Greek.'), S(['LIBRARIVS', 'MARTIALIS', 'VERGILIVS'], 'Bookseller: Martial, Virgil.')],
    florist: [S(['CORONARIVS', 'ROSAE VIOLAE'], 'Garland maker: roses and violets.')],
    wine: [S(['VINVM VETVS', 'ET NOVVM'], 'Wine, old and new.'), S(['VINARIVS', 'FALERNVM SABINVM'], 'Wine seller: Falernian and Sabine.')],
  };

  const E = (la, en, real, cut) => ({ k: 'e', la, en, real, cut });
  /** Epitaphs of particular people that survive, for a broad stone. Each stands once in the city (world/tombs.js). */
  const PEOPLE = [
    E(['BALNEA VINA VENVS', 'CORRVMPVNT', 'CORPORA NOSTRA', 'SET VITAM FACIVNT'], 'Baths, wine and love ruin our bodies, but they make life.', 'the tomb of Tiberius Claudius Secundus at Rome, CIL VI 15258', true),
    E(['HIC SITA EST AMYMONE', 'MARCI OPTIMA ET PVLCHERRIMA', 'LANIFICA PIA PVDICA', 'FRVGI CASTA DOMISEDA'], 'Here lies Amymone, wife of Marcus, best and most beautiful, a worker in wool, dutiful, modest, thrifty, chaste, a keeper of her home.', 'Rome, CIL VI 11602'),
    E(['HOSPES QVOD DEICO', 'PAVLLVM EST', 'ASTA AC PELLEGE'], 'Stranger, what I have to say is little: stop and read it through.', 'the tomb of Claudia at Rome, CIL VI 15346', true),
  ];
  /** Signs that the Christians of Rome carved on their graves, for a grave set down by hand (world/tombs.js): letters of their own in world/decor.js. */
  const SIGNS_CARVED = {
    anchor: { k: 'y', la: ['\ue000\ue002\ue001'], en: 'An anchor for hope, between two fish for Christ. The Christians of Rome carved these signs on their graves.' },
    dove: { k: 'y', la: ['\ue003'], en: 'A dove with an olive branch, for peace. The Christians of Rome carved this sign on their graves.' },
  };
  const FORMULAE = [
    E(['NON FVI', 'FVI', 'NON SVM', 'NON CVRO'], 'I was not, I was, I am not, I do not care.', 'a formula found on many tombs'),
    E(['SIT TIBI', 'TERRA', 'LEVIS'], 'May the earth lie light on you.', 'a formula found on many tombs'),
  ];

  // The people of the invented ones. A praenomen goes with the family name of the emperor who freed or enfranchised the family.
  const FAMILIES = [['M AVRELI', 'Marcus Aurelius', 'Aurelia'], ['P AELI', 'Publius Aelius', 'Aelia'], ['M VLPI', 'Marcus Ulpius', 'Ulpia'], ['T FLAVI', 'Titus Flavius', 'Flavia'],
    ['TI CLAVDI', 'Tiberius Claudius', 'Claudia'], ['C IVLI', 'Gaius Julius', 'Julia'], ['L SEPTIMI', 'Lucius Septimius', 'Septimia']];
  // nominative, dative, English
  const MEN = [['FELIX', 'FELICI', 'Felix'], ['HERMES', 'HERMETI', 'Hermes'], ['PRIMVS', 'PRIMO', 'Primus'], ['IANVARIVS', 'IANVARIO', 'Januarius'], ['SVCCESSVS', 'SVCCESSO', 'Successus'],
    ['HILARVS', 'HILARO', 'Hilarus'], ['ONESIMVS', 'ONESIMO', 'Onesimus'], ['EVTYCHVS', 'EVTYCHO', 'Eutychus'], ['CRESCENS', 'CRESCENTI', 'Crescens'], ['VITALIS', 'VITALI', 'Vitalis'], ['TROPHIMVS', 'TROPHIMO', 'Trophimus']];
  const WOMEN = [['FORTVNATA', 'FORTVNATAE', 'Fortunata'], ['SVCCESSA', 'SVCCESSAE', 'Successa'], ['PRIMITIVA', 'PRIMITIVAE', 'Primitiva'], ['HILARA', 'HILARAE', 'Hilara'], ['FELICITAS', 'FELICITATI', 'Felicitas'],
    ['SPES', 'SPEI', 'Spes'], ['VICTORIA', 'VICTORIAE', 'Victoria'], ['PROCVLA', 'PROCVLAE', 'Procula'], ['RESTITVTA', 'RESTITVTAE', 'Restituta'], ['SABINA', 'SABINAE', 'Sabina']];
  const ABLATIVE = (w) => ({ FELICITAS: 'FELICITATE', SPES: 'SPE' }[w[0]] || w[0]); // the others end in -a both ways
  const JOBS = [['PISTORI', 'baker'], ['VESTIARIO', 'clothes seller'], ['ARGENTARIO', 'banker'], ['MEDICO', 'doctor'], ['LANIO', 'butcher'], ['VINARIO', 'wine seller'], ['MARMORARIO', 'marble cutter']];
  const FOOT = 0.296; // m

  // ------------------------------------------------------------------ choosing
  /** Landmarks by name, and how far (m) from the nearest point of one its kind of text is common. */
  const PLACES = [['arena', /^(Amphitheatrum Flavium|Ludus )/, 320], ['circus', /^Circus (Maximus|Flaminius)/, 320], ['theatre', /^Theatrum /, 200], ['baths', /^Thermae /, 200], ['store', /^(Horrea |Porticus Aemilia)/, 220]];
  const ELSEWHERE = 0.12, HERE = 6; // factors on the weight of a text with `near`, away from its place and in it
  let places = [];

  /** Tells the texts which plan they stand in. Called by world/decor.js before anything is drawn. */
  function usePlan(plan) {
    places = [];
    for (const rec of plan.records('landmarks')) {
      const kind = PLACES.find((p) => p[1].test(rec.name || ''));
      if (!kind || !Rome.schema.isPoint(rec.position)) continue;
      const h = ((rec.headingDeg || 0) * Math.PI) / 180;
      places.push({ kind: kind[0], reach: kind[2], x: rec.position[0], z: rec.position[1], c: Math.cos(h), s: Math.sin(h), model: rec.modelId, box: null });
    }
  }
  /** The kinds of place that (x, z) is at. */
  function placesAt(x, z) {
    const out = new Set();
    for (const p of places) {
      const dx = x - p.x, dz = z - p.z;
      if (Math.hypot(dx, dz) > 400 + p.reach) continue;
      if (!p.box) p.box = (Rome.modelBox && Rome.modelBox(p.model)) || { x0: -40, x1: 40, z0: -40, z1: 40 }; // now, not at load: it reads the model
      const px = dx * p.c + dz * p.s, pz = -dx * p.s + dz * p.c, b = p.box;
      if (Math.hypot(Math.max(b.x0 - px, 0, px - b.x1), Math.max(b.z0 - pz, 0, pz - b.z1)) < p.reach) out.add(p.kind);
    }
    return out;
  }

  const spot = (x, z) => Math.imul(Math.round(x * 2), 374761393) ^ Math.imul(Math.round(z * 2), 668265263);
  function rng(seed) {
    let s = seed | 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (r, list) => list[Math.floor(r() * list.length)];

  /** What someone scratched in passing: that they were here, or whom they are with. */
  function scribble(kind, r) {
    const man = pick(r, MEN), woman = pick(r, WOMEN);
    return kind === 'fuit' ? { k: 'g', la: [man[0], 'HIC FVIT'], en: man[2] + ' was here.' } : { k: 'g', la: [man[0], 'CVM ' + ABLATIVE(woman), 'HIC'], en: man[2] + ' was here with ' + woman[2] + '.' };
  }

  /** A text for the wall at (x, z). `bare`: only scratched ones, where nobody would pay a sign painter. */
  function wallText(x, z, bare) {
    const here = placesAt(x, z), r = rng(spot(x, z));
    const list = bare ? WALL.filter((t) => t.k === 'g') : WALL;
    const weight = (t) => t.w * (!t.near ? 1 : here.has(t.near) ? HERE : ELSEWHERE);
    let left = r() * list.reduce((a, t) => a + weight(t), 0);
    for (const t of list) { left -= weight(t); if (left <= 0) return t.by ? scribble(t.by, r) : t; }
    return list[0];
  }

  /** A sign for a shop of `kind` at (x, z) that is not in the set `used`, or null. */
  function signText(kind, x, z, used) {
    const all = Object.prototype.hasOwnProperty.call(SIGNS, kind) ? SIGNS[kind] : null, list = all && used ? all.filter((s) => !used.has(s)) : all;
    return list && list.length ? pick(rng(spot(x, z) ^ 7), list) : null;
  }

  function roman(n) {
    let out = '';
    for (const [v, s] of [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { out += s; n -= v; }
    return out;
  }

  /**
   * The epitaph of one tomb. o: { wide: the stone is broad, plot: [frontage, depth] in m if its size may be stated,
   * house: a tomb for a family rather than one grave }.
   */
  function epitaph(seed, o) {
    const r = rng(seed ^ 0x5e91);
    if (r() < 0.07) return pick(r, FORMULAE);
    const family = pick(r, FAMILIES), man = pick(r, MEN), woman = pick(r, WOMEN);
    const name = (a, b) => (o.wide ? [a + ' ' + b] : [a, b]);
    const he = name(family[0] + 'VS', man[0]), him = name(family[0] + 'O', man[1]), she = name(family[0].replace(/^\S+ /, '') + 'A', woman[0]), her = name(family[0].replace(/^\S+ /, '') + 'AE', woman[1]);
    const He = family[1] + ' ' + man[2], She = family[2] + ' ' + woman[2];
    const make = (la, en) => ({ k: 'e', la: ['D M'].concat(la), en: 'To the spirits of the departed. ' + en });
    const x = r();
    if (o.plot && x < 0.25) {
      const f = o.plot.map((m) => Math.max(1, Math.round(m / FOOT)));
      return { k: 'e', la: he.concat('SIBI ET SVIS', 'IN FR P ' + roman(f[0]), 'IN AG P ' + roman(f[1])), en: He + ', for himself and his family. Frontage ' + f[0] + ' feet, depth ' + f[1] + ' feet.' };
    }
    if (o.house && x < 0.55) return make(he.concat('FECIT SIBI ET SVIS', o.wide ? ['LIBERTIS LIBERTABVSQ', 'POSTERISQ EORVM'] : ['LIB LIBQ', 'POSTQ EOR']), He + ' made this for himself and his family, for his freedmen and freedwomen, and for their descendants.');
    const years = (from, to) => from + Math.floor(r() * (to - from));
    if (x < 0.7) { const n = years(17, 48); return make(her.concat('VIX ANN ' + roman(n), he, o.wide ? 'CONIVGI B M FECIT' : ['CONIVGI', 'B M F']), 'To ' + She + ', who lived ' + n + ' years. ' + He + ' made this for his well-deserving wife.'); }
    if (x < 0.82) { const n = years(24, 71); return make(him.concat('VIX ANN ' + roman(n), she, o.wide ? 'CONIVGI B M FECIT' : ['CONIVGI', 'B M F']), 'To ' + He + ', who lived ' + n + ' years. ' + She + ' made this for her well-deserving husband.'); }
    if (x < 0.92) {
      const n = years(2, 13), m = years(1, 12), girl = r() < 0.5;
      return make((girl ? her : him).concat('VIX ANN ' + roman(n) + (o.wide ? ' M ' + roman(m) : ''), 'PARENTES', (girl ? 'FILIAE' : 'FILIO') + ' DVLC'), 'To ' + (girl ? She : He) + ', who lived ' + n + (n === 1 ? ' year' : ' years') + (o.wide ? ' and ' + m + (m === 1 ? ' month' : ' months') : '') + '. The parents, for their sweetest ' + (girl ? 'daughter.' : 'son.'));
    }
    const job = pick(r, JOBS), n = years(28, 69);
    return make(him.concat(job[0], 'VIX ANN ' + roman(n), 'COLLIB FEC'), 'To ' + He + ', ' + job[1] + ', who lived ' + n + ' years. His fellow freedmen made this.');
  }

  // ------------------------------------------------------------------ laying out
  // Units: the stroke capitals of world/decor.js, 6 wide and 10 tall. A letter takes the width of its own strokes and a gap.
  const GAP = 2.9, WORD = 3.8, LINE = 14.6, POINT = '\u00b7';
  const spans = new Map();
  /** { x0, x1 } of a letter's strokes. */
  function span(ch) {
    let s = spans.get(ch);
    if (!s) {
      s = { x0: Infinity, x1: -Infinity };
      for (const line of (ch === POINT ? [[[3, 5]]] : Rome.decor.STROKES[ch] || [])) for (const p of line) { s.x0 = Math.min(s.x0, p[0]); s.x1 = Math.max(s.x1, p[0]); }
      if (s.x0 > s.x1) s = null;
      spans.set(ch, s);
    }
    return s;
  }
  /** How each kind is written: width of a letter against its height, the point between words, letter height (m), half stroke (units), ink. */
  const HANDS = {
    n: { narrow: 0.74, point: true, tall: 0.145, pen: 0.85, ink: 'red' },
    s: { narrow: 0.78, point: true, tall: 0.17, pen: 0.95, ink: 'red' },
    m: { narrow: 0.85, point: true, tall: 0.15, pen: 0.85, ink: 'red' },
    g: { narrow: 0.8, point: false, tall: 0.09, pen: 0.42, ink: 'scratch', loose: true },
    e: { narrow: 0.86, point: true, tall: 0.085, pen: 0.7, ink: 'carved' },
    b: { narrow: 0.84, point: true, tall: 0.07, pen: 0.72, ink: 'carved' }, // a boundary stone of the river (world/bankstones.js)
    y: { narrow: 1, point: false, tall: 0.4, pen: 0.3, ink: 'carved' }, // a carved sign: as large as its field
  };
  /** Letters of `entry` as [ch, x, line]: x in units from the line's left; with the widths of the lines. */
  function rows(entry) {
    if (entry.rows) return entry.rows;
    const hand = HANDS[entry.k], out = { list: [], widths: [], wide: 0, tall: entry.la.length * LINE - (LINE - 10) };
    entry.la.forEach((text, li) => {
      let x = 0;
      for (const raw of text) {
        const ch = raw === ' ' && hand.point ? POINT : raw, s = ch === ' ' ? null : span(ch);
        if (!s) { x += WORD; continue; }
        out.list.push([ch, x - s.x0, li]);
        x += s.x1 - s.x0 + GAP;
      }
      out.widths.push(Math.max(0, x - GAP));
    });
    out.wide = Math.max(...out.widths);
    entry.rows = out;
    return out;
  }
  /** The unit (m) at which `entry` fits a field w by h, no taller than its hand writes, and the size it then has. */
  function fit(entry, w, h) {
    const q = rows(entry), hand = HANDS[entry.k], u = Math.min(hand.tall / 10, w / (q.wide * hand.narrow), h / q.tall);
    return { u, w: q.wide * hand.narrow * u, h: q.tall * u };
  }

  /**
   * One text on a wall, for `mb.text`: its middle p [x, y, z], just clear of the wall, the wall's outward direction o [x, z],
   * and the field w by h it has to fit. Readers standing in front see it run left to right.
   */
  function onWall(entry, p, o, w, h) {
    const f = fit(entry, w, h);
    return { entry, x: p[0], y: p[1], z: p[2], ox: o[0], oz: o[1], u: f.u, w: f.w, h: f.h };
  }

  // ------------------------------------------------------------------ the texts of the chunks drawn near
  const TITLES = { n: 'Painted notice', m: 'Painted motto', g: 'Graffito', s: 'Shop sign', e: 'Epitaph', b: 'Boundary stone of the Tiber' };
  const chunks = new Map(); // chunk key -> [text]
  const store = {
    chunks,
    version: 0, // goes up when a chunk's texts change
    set(key, list) {
      if (list && list.length) chunks.set(key, list);
      else if (!chunks.delete(key)) return;
      store.version++;
    },
    remove(key) { store.set(key, null); },
  };

  /** The id of the text at a world point on or just before its wall, or ''. */
  function at(x, y, z) {
    for (const [key, list] of chunks) for (let i = 0; i < list.length; i++) {
      const t = list[i], dx = x - t.x, dz = z - t.z;
      if (Math.abs(y - t.y) > t.h / 2 + 0.12 || Math.abs(dx * t.ox + dz * t.oz) > 0.25 || Math.abs(dx * t.oz - dz * t.ox) > t.w / 2 + 0.12) continue;
      return 'writing:' + key + ':' + i;
    }
    return '';
  }
  /** The text with an id that `at` returned. */
  function textOf(id) {
    const cut = id.lastIndexOf(':'); // a key may hold colons itself
    return (chunks.get(id.slice('writing:'.length, cut)) || [])[id.slice(cut + 1)];
  }
  /** Where its letters stand, as `fieldOf` of world/decor.js, or null. */
  function fieldOf(id) {
    const t = textOf(id);
    if (!t) return null;
    const edge = (y) => [-1, 1].map((k) => [t.x + (k * t.oz * t.w) / 2, y, t.z - (k * t.ox * t.w) / 2]);
    return { top: edge(t.y + t.h / 2), bottom: edge(t.y - t.h / 2), out: [t.ox, t.oz], letter: t.u * 10 };
  }
  /** The crosshair's record for an id that `at` returned, or null. */
  function recordOf(id) {
    const t = textOf(id);
    if (!t) return null;
    const e = t.entry;
    if (e.k === 'p') return Rome.wallart.recordOf(id, e);
    if (e.k === 'y') return { id, title: 'Carved sign', category: 'roadside tomb', grade: 'D', tag: '', description: e.en };
    if (e.mine) return { id, title: 'Your graffito', category: 'street life', grade: 'D', tag: '', translation: e.en, description: e.la.join(' ') };
    return { id, title: TITLES[e.k], category: e.k === 'e' ? 'roadside tomb' : e.k === 'b' ? 'river' : 'street life', grade: 'D', tag: e.real || e.own ? '' : e.like ? 'Unchecked' : 'Invented', translation: e.en, text: e.la.join(' '),
      description: e.la.join(' ') + (e.real ? '. Found: ' + e.real + (e.cut ? ', shortened' : '') : e.like ? '. After a text from ' + e.like : '') };
  }

  Rome.writing = { WALL, SIGNS, SIGNS_CARVED, PEOPLE, HANDS, POINT, LINE, usePlan, placesAt, wallText, signText, epitaph, rows, fit, onWall, store, at, recordOf, fieldOf };
})(window.Rome);
