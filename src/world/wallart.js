/**
 * Wall art: the painted signs beside shop doors, the colour band and the pictures inside shops
 * and bars, and which shop has what. world/blocks.js and world/monumental.js ask here while they draw a shop:
 *
 *   beside the door   `sign(E, F, kind, o)`       a god, a charm or the thing that is sold, on a plastered panel
 *   over the street   `board(E, c, u, v, y, ...)`  the thing that is sold, on the board of a blade sign (K31)
 *   the room          `room(kind, tier, rnd)`     what its walls look like: { wall, band, pics }, or null for a plain one
 *                     `hang(E, F, art, o)`        puts the pictures on them
 *   in the street     `portrait(E, F, u, y, w, r)` the emperor or his family, on a wall (world/devotion.js)
 *                     `snakes(E, F, u, y, w)`      two snakes at an altar, on a blank wall of a lane
 *   over the opening  `gods(E, F, u, y, w, ...)`  four gods in a row
 *   on a plaque       `plaque(E, F, kind, ...)`   the sign of a trade, carved in the terracotta plaque beside a shop
 *                     `fountain(x, z)`             the carving over the spout of a street fountain (world/emitters.js)
 *
 * A picture is handed on like a text of world/writing.js (`E.text`, an entry of kind 'p'), so it comes and goes with its
 * chunk and the crosshair can name it. render/wallart.js draws them all from one small texture. In the chunk there is at
 * most a plaster panel of two triangles, never solid, so a prop can be set down in front of it as before.
 */
(function (Rome) {
  'use strict';

  const SIGN = [0.46, 0.552], SCENE = [1.8, 1.125], SHRINE = [1.05, 1.05], MOTIF = [1.28, 1.0], FRIEZE = [1.9, 0.9], RELIEF = [0.4, 0.4], LINTEL = [2.5, 0.46], PLAQUE = [0.42, 0.33]; // m, est; the snakes of Pompeii V 6, 19 have a field of 2.10 by 1.00
  const P = (size, title, about, tag) => ({ k: 'p', w: size[0], h: size[1], title, about, tag });
  const goods = (what) => P(SIGN, 'Painted shop sign', what, 'Inferred');

  const relief = (what) => P(PLAQUE, 'Carved shop sign', what, 'Inferred');
  const carved = (name, what) => P(RELIEF, 'Fountain of the ' + name, 'Its water comes out under ' + what + ', carved in the stone. At Pompeii nearly every street fountain had a carving of its own, and people could tell the way by them; in Rome there were fountains called after Ganymede and Prometheus.', '');

  /** Every picture there is, by the name that render/wallart.js draws it under. `tag` '': after a painting that is known. */
  const PICTURES = {
    mercury: P(SIGN, 'Painted Mercury', 'Mercury, god of trade, with his winged hat, his staff and a full purse, to bring the shop luck. He stands beside the door of the feltmaker Verecundus at Pompeii in the same way.', ''),
    eye: P(SIGN, 'Painted charm', 'The evil eye, pierced by a blade and set upon by a snake, a scorpion and a bird, to keep envy from the door. After mosaics of the second century.', ''),
    plenty: P(SIGN, 'Painted horn of plenty', 'A horn of plenty, for good fortune in trade.', 'Inferred'),
    wine: goods('A wine jar and a cup: wine is sold here.'),
    bread: goods('A round loaf, scored in eight: bread is sold here.'),
    mill: goods('A flour mill turned by hand or by a donkey: a bakery that grinds its own.'),
    food: goods('A ham and a fish on their hooks: hot food is sold here.'),
    dice: goods('A cup and dice: a tavern.'),
    tunic: goods('A tunic with its two stripes: cloth and clothes.'),
    skeins: goods('Hanks of dyed wool: a dye works.'),
    jug: goods('A jug and a bowl: a potter.'),
    anvil: goods('An anvil and a hammer: a smith.'),
    grapes: goods('Grapes and figs: fruit and greens.'),
    sandal: goods('A sandal: a shoemaker.'),
    cleaver: goods('A cleaver and a leg of pork: a butcher.'),
    shears: goods('Shears and a mirror: a barber.'),
    olive: goods('An olive branch and an oil flask: oil is sold here.'),
    modius: goods('A corn measure and ears of wheat: a grain seller.'),
    saw: goods('An axe and a pair of compasses: a carpenter.'),
    hide: goods('A stretched hide: leather is sold here.'),
    mallet: goods('A mallet and a chisel: a stonecutter.'),
    ring: goods('A gold ring with a red stone: a jeweller.'),
    flask: goods('A scent flask: perfumes and incense.'),
    scroll: goods('An open book roll: a bookseller.'),
    wreath: goods('A wreath of roses: a garland maker.'),
    family: P(SIGN, 'Painted portrait of the imperial family', 'Severus with a grey beard, Julia Domna with her heavy waved hair, and their sons Antoninus (Caracalla) and Geta, all with crowns or jewels. After the round wooden panel now in Berlin, the only painted portrait of an emperor that survives; Geta\u2019s face was later scraped off it.', ''),
    severus: P(SIGN, 'Painted portrait of the emperor', 'Septimius Severus, with his forked beard and a gold wreath. In 210 he was at war in Britain and had not been seen in Rome for two years. Fronto wrote that likenesses of the emperors hung in every money-changer\u2019s booth, shop, porch and window, and that most were badly painted.', ''),
    domna: P(SIGN, 'Painted portrait of the empress', 'Julia Domna, wife of Severus, called Mother of the Camps. She went with him to Britain. Women copied her heavy waves of hair, which may have been a wig.', 'Inferred'),
    drinkers: P(SCENE, 'Tavern picture', 'Guests at a table under hanging sausages and onions, and a boy with a jug. After a bar at Pompeii (VI 10, 1), where someone scratched over a soldier who holds out his cup: Da fridam pusillum, a little cold water, please.', ''),
    dicers: P(SCENE, 'Tavern picture', 'Two men at a board with dice, and others looking on. A bar at Pompeii (VI 10, 1) had men gambling among its pictures.', ''),
    cart: P(SCENE, 'Tavern picture', 'Wine is delivered: a great skin of it on a cart, the mules unharnessed, and a man filling jars. After a bar at Pompeii (VI 10, 1).', ''),
    larder: P(SCENE, 'Painted bill of fare', 'Green olives, a turnip, a glass with eggs in it, and two red things on a nail that may be cheeses. After the painting in the bar on the Via di Diana at Ostia.', ''),
    lares: P(SHRINE, 'Painted house shrine', 'The guardian spirit of the house pours an offering at an altar between the two dancing Lares; below, two snakes come to an altar. The bar of Vetutius Placidus at Pompeii has one, with Mercury and Bacchus beside them.', ''),
    peacock: P(SHRINE, 'Painted shrine', 'A peacock in a niche, the bird of Bacchus and of life without end. After the Inn of the Peacock at Ostia, where most of the rooms were painted between about 200 and 220.', ''),
    bird: P(MOTIF, 'Wall painting', 'A small bird on a twig in a frame of thin red lines on white, the cheap and quick fashion of the day.', 'Inferred'),
    dolphin: P(MOTIF, 'Wall painting', 'A dolphin in a frame of thin red lines on white, the cheap and quick fashion of the day.', 'Inferred'),
    flowers: P(MOTIF, 'Wall painting', 'A garland in a frame of thin red lines on white, the cheap and quick fashion of the day.', 'Inferred'),
    mask: P(MOTIF, 'Wall painting', 'A theatre mask in a frame of thin red lines on white, the cheap and quick fashion of the day.', 'Inferred'),
    snakes: P(FRIEZE, 'Painted snakes', 'Two snakes come to an altar with eggs and a pine cone on it: this spot is sacred, so nobody may relieve himself here. Walls in the lanes of Pompeii have such pairs, and the poet Persius jokes that in Rome two painted snakes send boys elsewhere.', ''),
    // over the spouts of the street fountains (world/emitters.js)
    bull: carved('Bull', 'the head of a bull'), lion: carved('Lion', 'the head of a lion'), cockerel: carved('Cockerel', 'a cockerel'), eagle: carved('Eagle', 'an eagle that has caught a hare'),
    hermes: carved('Mercury', 'Mercury with his winged hat'), gorgon: carved('Gorgon', 'the head of a Gorgon, which turned evil away'), silenus: carved('Silenus', 'old Silenus, the companion of Bacchus'),
    comedy: carved('Mask', 'a mask of comedy'), abundance: carved('Horn of Plenty', 'a horn of plenty with fruit'), dove: carved('Dove', 'a dove, the bird of Venus'), rosette: carved('Rosette', 'a rosette'),
    // over the openings of shops
    planets: P(LINTEL, 'Painted gods', 'Apollo with the rays of the sun, Jupiter, Mercury and Diana with the moon watch over the shop. A felt shop at Pompeii (IX 7, 1) had these four over its door.', ''),
    protectors: P(LINTEL, 'Painted gods', 'Venus, Mars, Minerva and Hercules watch over the shop. Seventy-four painted street fronts are known from Pompeii, nearly all with gods or charms.', 'Inferred'),
    // on the terracotta plaques beside them
    porters: P(PLAQUE, 'Carved shop sign', 'Two men carry a wine jar on a pole. A relief like this at Pompeii (VII 4, 16) marked a wine shop, or the meeting place of the porters.', ''),
    donkey: relief('A donkey turns a flour mill: bread is baked here.'), tools: relief('A hammer, a chisel, a square and a plumb line: a craftsman works here.'),
    goat: relief('A goat: milk and cheese are sold here.'), horn: relief('A horn of plenty, for good fortune in trade.'),
  };
  for (const k in PICTURES) PICTURES[k].pic = k;

  /** What a trade paints beside its door (Rome.shoplife.TRADES, and `bar` and `craft` of world/blocks.js). */
  const EMBLEMS = {
    thermopolium: ['food'], bakery: ['bread', 'mill'], tavern: ['dice', 'wine'], bar: ['wine', 'dice'], cloth: ['tunic'], fullery: ['tunic'], dyer: ['skeins'], potter: ['jug'], smith: ['anvil'],
    greengrocer: ['grapes'], wine: ['wine'], cobbler: ['sandal'], butcher: ['cleaver'], barber: ['shears'], oil: ['olive'], grain: ['modius'], carpenter: ['saw'], leather: ['hide'], mason: ['mallet'],
    jeweller: ['ring'], perfumer: ['flask'], bookseller: ['scroll'], florist: ['wreath'],
  };
  /** What a trade has carved on a plaque; the others a horn of plenty, or a goat. */
  const CARVED = {
    wine: 'porters', bar: 'porters', tavern: 'porters', oil: 'porters', bakery: 'donkey', grain: 'donkey',
    mason: 'tools', carpenter: 'tools', smith: 'tools', craft: 'tools', potter: 'tools', greengrocer: 'goat', butcher: 'goat', thermopolium: 'goat',
  };
  const BARS = new Set(['bar', 'tavern', 'thermopolium']);
  const SCENES = ['drinkers', 'dicers', 'cart', 'larder'], MOTIFS = ['bird', 'dolphin', 'flowers', 'mask'];
  const IMPERIAL = [['family', 5], ['severus', 4], ['domna', 1]];

  // Shares, all estimates. By tier of the house: a sign beside the door, a colour band in the room, small motifs over it.
  const SHARE = {
    'well kept': { sign: 0.6, band: 0.85, motif: 0.55, bar: 1 },
    ordinary: { sign: 0.5, band: 0.7, motif: 0.25, bar: 0.9 },
    shabby: { sign: 0.35, band: 0.35, motif: 0.05, bar: 0.6 },
  };
  const ALLEY = 0.6; // of the signs of a street, in an alley
  const GOD = 0.25, CHARM = 0.1; // of the signs of a trade that has a thing to show
  const SECOND = 0.45, SHRINES = { bar: 0.5, shop: 0.12 }; // of the painted bars, a second picture; and a shrine
  const GODS = { 'well kept': 0.16, ordinary: 0.12, shabby: 0.05 }; // of the shops with a free wall over their opening, by tier
  const SNAKES = 0.07; // of the blank bays in lanes and side streets
  const LOYAL = 0.3; // of the shops and bars, a portrait of the emperor or his family
  const BANDS = [['painted_red', 3], ['painted_red_faded', 3], ['stucco_ochre', 1.5], ['painted_black', 1]];

  const pick = (r, list) => list[Math.min(list.length - 1, Math.floor(r() * list.length))];
  function weighed(r, list) {
    let left = r() * list.reduce((a, e) => a + e[1], 0);
    for (const e of list) { left -= e[1]; if (left <= 0) return e[0]; }
    return list[0][0];
  }

  const FOUNTAINS = Object.keys(PICTURES).filter((k) => PICTURES[k].w === RELIEF[0]);
  /** The carving of the street fountain at (x, z). */
  const fountain = (x, z) => FOUNTAINS[Math.floor(Rome.footways.roll((Math.imul(Math.round(x * 2), 374761393) ^ Math.imul(Math.round(z * 2), 668265263)) | 0, 9) * FOUNTAINS.length)];

  /** The painted snakes on a blank wall of a lane or a side street: their middle at u on face F, `y` over its foot, at most `w` wide. */
  function snakes(E, F, u, y, w) {
    const t = entry('snakes', F.P(u, y, 0.03), F.o, Math.min(w, FRIEZE[0])), solid = E.solid;
    E.solid = false;
    E.quad(F.P(u - t.w / 2, y - t.h / 2, 0.02), F.P(u + t.w / 2, y - t.h / 2, 0.02), F.P(u + t.w / 2, y + t.h / 2, 0.02), F.P(u - t.w / 2, y + t.h / 2, 0.02), F.n, 'stucco_white');
    E.solid = solid;
    E.text(t);
  }

  /** Gods over the opening of a shop: their middle at (u, y) on face F, at most `w` wide. Returns whether there are any. */
  function gods(E, F, u, y, w, tier, alley, r) {
    if (r() >= (GODS[tier] || 0) * (alley ? ALLEY : 1) || w < 1.7) return false;
    const t = entry(r() < 0.6 ? 'planets' : 'protectors', F.P(u, y, 0.03), F.o, Math.min(w, LINTEL[0])), a = t.w / 2, b = t.h / 2, solid = E.solid;
    E.solid = false;
    E.quad(F.P(u - a, y - b, 0.02), F.P(u + a, y - b, 0.02), F.P(u + a, y + b, 0.02), F.P(u - a, y + b, 0.02), F.n, 'stucco_white');
    E.solid = solid;
    E.text(t);
    return true;
  }

  /** The carving on the plaque beside a shop of `kind`: its middle at (u, y) on face F, `out` from it. */
  function plaque(E, F, kind, u, y, out, r) {
    E.text(entry(CARVED[kind] || (r() < 0.65 ? 'horn' : 'goat'), F.P(u, y, out), F.o, PLAQUE[0]));
  }

  /** The picture beside the door of a shop of `kind`. */
  function emblem(kind, r) {
    const own = EMBLEMS[kind], x = r();
    if (!own) return x < 0.45 ? 'mercury' : x < 0.8 ? 'plenty' : 'eye';
    return x < GOD ? 'mercury' : x < GOD + CHARM ? 'eye' : pick(r, own);
  }

  /** A picture with its middle at p, on a wall that looks towards o ([x, z]). */
  const entry = (name, p, o, w) => {
    const e = PICTURES[name];
    return { entry: e, x: p[0], y: p[1], z: p[2], ox: o[0], oz: o[1], w, h: (w * e.h) / e.w };
  };

  /**
   * The sign on the wall beside a shop's opening. o: { h: the opening, x0, x1: the bay, y: the higher of floor and street,
   * tier, alley, not: 1 or -1 if that side is taken, r: a generator of its own }.
   */
  function sign(E, F, kind, o) {
    const r = o.r, share = (SHARE[o.tier] || SHARE.ordinary).sign * (o.alley ? ALLEY : 1);
    if (r() >= share) return;
    const side = o.not ? -o.not : r() < 0.5 ? -1 : 1, a = side < 0 ? o.x0 : o.h.x1, b = side < 0 ? o.h.x0 : o.x1;
    const w = Math.min(SIGN[0], b - a - 0.14);
    if (w < 0.34) return; // no wall to speak of
    const u = (a + b) / 2, y = o.y + 1.62, t = entry(emblem(kind, r), F.P(u, y, 0.03), F.o, w), solid = E.solid;
    E.solid = false;
    E.quad(F.P(u - w / 2, y - t.h / 2, 0.02), F.P(u + w / 2, y - t.h / 2, 0.02), F.P(u + w / 2, y + t.h / 2, 0.02), F.P(u - w / 2, y + t.h / 2, 0.02), F.n, 'stucco_white');
    E.solid = solid;
    E.text(t);
  }

  /** The thing that a shop of `kind` sells, on its hanging board (world/shoplife.js): the middle at (u, v, y) of frame `c`. Nothing for a trade that has no picture. */
  function board(E, c, u, v, y, kind, r) {
    if (!EMBLEMS[kind]) return;
    const w = 0.31, t = entry(pick(r, EMBLEMS[kind]), c.P(u, v + 0.01, y), [c.Y[0], c.Y[2]], w), at = (a, b) => c.P(u + (a * w) / 2, v, y + (b * t.h) / 2);
    E.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), c.Y, 'stucco_white');
    E.text(t);
  }

  /**
   * What the walls of the room of a shop of `kind` look like, or null if they are bare: { wall: palette key over the band,
   * band: [key, height, key of the line over it] or null, pics: [{ pic, on: 'back' | 'left' | 'right' }] }.
   */
  function room(kind, tier, r) {
    const s = SHARE[tier] || SHARE.ordinary, bar = BARS.has(kind), banded = r() < s.band, painted = r() < (bar ? s.bar : banded ? s.motif : 0), shrine = r() < (bar ? SHRINES.bar : SHRINES.shop);
    const key = weighed(r, BANDS), high = 0.9 + r() * 0.6, first = Math.floor(r() * 4), left = r() < 0.5, two = r() < SECOND, bird = r() < 0.3;
    const loyal = r() < LOYAL ? weighed(r, IMPERIAL) : '';
    if (!banded && !painted && !shrine && !loyal) return null;
    const pics = [], sides = left ? ['left', 'right'] : ['right', 'left'];
    if (bar && painted) {
      pics.push({ pic: SCENES[first], on: 'back' });
      if (two) pics.push({ pic: SCENES[(first + 1 + (left ? 1 : 0)) % 4], on: sides[1] });
    } else if (painted) for (const on of sides) pics.push({ pic: MOTIFS[(first + (on === 'left' ? 1 : 0)) % 4], on });
    if (shrine) {
      const at = pics.findIndex((p) => p.on === sides[0]);
      if (at >= 0) pics.splice(at, 1);
      pics.push({ pic: bird ? 'peacock' : 'lares', on: sides[0] });
    }
    if (loyal) { // on the wall that is free, the back one first; it takes the place of a small motif
      const on = ['back', sides[1], sides[0]].find((s) => !pics.some((p) => p.on === s && !MOTIFS.includes(p.pic)));
      if (on) {
        const at = pics.findIndex((p) => p.on === on);
        if (at >= 0) pics.splice(at, 1);
        pics.push({ pic: loyal, on });
      }
    }
    return { wall: bar || (Rome.shoplife.TRADES[kind] || {}).soot ? (painted ? 'plaster_cream' : null) : banded ? 'stucco_white' : null, band: banded ? [key, high, key === 'stucco_ochre' ? 'painted_red' : key === 'painted_black' ? 'painted_red_faded' : 'stucco_ochre'] : null, pics };
  }

  /** Hangs the pictures of `art` in a room rx0..rx1 wide and `deep` deep behind face F, floor `fy`, front wall `R` thick. */
  function hang(E, F, art, o) {
    const { rx0, rx1, fy, deep, R } = o, solid = E.solid;
    E.solid = false;
    for (const { pic, on } of art.pics) {
      const e = PICTURES[pic], back = on === 'back', w = Math.min(e.w, (back ? rx1 - rx0 : deep) - 0.5);
      if (w < e.w * 0.6) continue;
      const h = (w * e.h) / e.w, s = on === 'left' ? 1 : -1; // over the shelves on the back wall, at eye height on the others
      const y = fy + (back ? 2.42 : e.w === MOTIF[0] ? 2.1 : 1.8), mid = back ? (rx0 + rx1) / 2 : -R - deep * 0.5;
      const at = (u, v, lift) => {
        const q = back ? F.P(mid + u, v, -R - deep + lift) : F.P((on === 'left' ? rx0 : rx1) + s * lift, v, mid + u);
        q[3] = back ? 0.45 : 0.52; // as the walls round it (`room` in world/blocks.js)
        return q;
      };
      const o2 = back ? F.o : [F.e[0] * s, F.e[1] * s];
      // the thin frames were painted straight on the white wall; the others have a panel of fresh plaster
      if (e.w !== MOTIF[0]) E.quad(at(-w / 2, y - h / 2, 0.02), at(w / 2, y - h / 2, 0.02), at(w / 2, y + h / 2, 0.02), at(-w / 2, y + h / 2, 0.02), [o2[0], 0, o2[1]], 'stucco_white');
      E.text(entry(pic, at(0, y, 0.03), o2, w));
    }
    E.solid = solid;
  }

  /** A portrait of the emperor's house, `w` wide with its middle at (u, y) on face F, on a panel of its own. Returns { w, h }. */
  function portrait(E, F, u, y, w, r) {
    const t = entry(weighed(r, IMPERIAL), F.P(u, y, 0.05), F.o, w), solid = E.solid, a = w / 2, b = t.h / 2;
    const at = (x, v, out) => F.P(u + x, y + v, out);
    E.solid = false;
    E.quad(at(-a, -b, 0.04), at(a, -b, 0.04), at(a, b, 0.04), at(-a, b, 0.04), F.n, 'stucco_white');
    // the edge of the board
    E.quad(at(-a, b, 0), at(-a, b, 0.04), at(a, b, 0.04), at(a, b, 0), [0, 1, 0], 'timber');
    for (const s of [-1, 1]) E.quad(at(s * a, -b, 0), at(s * a, -b, 0.04), at(s * a, b, 0.04), at(s * a, b, 0), [F.e[0] * s, 0, F.e[1] * s], 'timber');
    E.solid = solid;
    E.text(t);
    return t;
  }

  /** The crosshair's record of a picture (world/writing.js `recordOf`). */
  const recordOf = (id, e) => ({ id, title: e.title, category: 'street life', grade: 'D', tag: e.tag, description: e.about });

  Rome.wallart = { SNAKES, gods, plaque, FOUNTAINS, fountain, snakes, entry, PICTURES, EMBLEMS, SHARE, emblem, sign, board, portrait, room, hang, recordOf };
})(window.Rome);
