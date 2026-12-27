/**
 * Processions: now and then, near the walker, one of three comes down the street.
 *
 *   funeral     pipers, wailing women, men in the wax masks of the ancestors, the dead on a bier, the family; out of a gate
 *   wedding     after sunset, by torchlight: the bride under her flame-coloured veil on the way to her husband's door
 *   sacrifice   in the morning: priests with covered heads and an ox with gilded horns, to the altar before a temple
 *   litter      by day, and far more often: somebody rich on the shoulders of six or eight slaves, with a man ahead who clears the way
 *
 * One of the first three at a time in the whole city, and one litter, and only where the walker is. They keep to the streets of the
 * city (`inCity`); only a funeral goes on out of its gate. It is a column like those of the soldiers (`Troop` of
 * world/troops.js) on a way made for this one time: it leads through the street the walker is in and on to a gate, a
 * door or an altar that is found by name in the plan. It sets out where it cannot be seen, and is gone when it has
 * arrived and nobody looks. Its people are rows of the crowd and keep their places in it; the others stand aside
 * (`around`, for `_makeWay` of render/crowd.js) or wait (`Rome.troops.blocked`). The ox is one of render/animals.js.
 *
 * A litter can be hired as well, and carries the player (`hire`): it has a lane of its own, and its bearers trot.
 *
 * To see one: the panel of the hour and the weather (T), or `?procession=funeral|wedding|sacrifice|litter` in the address.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** No procession comes of itself. Those that are called still do. */
    off: false,
    /** While this is set none comes. */
    hushed: false,
    /** Seconds on foot in the streets before the first may come, and from the end of one to the next. */
    first: [150, 420], rest: [420, 1000],
    /** The same for litters. */
    rides: { first: [15, 60], rest: [50, 170] },
    /** Seconds until it is tried again, when there was no way for one. */
    again: 15,
    /** Somebody higher over the ground than this (m) is not on foot. */
    foot: 6,
    /** m: a street this near is the one the walker is in; how far off the head sets out, along the way; how long the way is before the walker. */
    street: 35, lead: [45, 130], before: 240,
    /** m from the camera beyond which it is given up, and seconds that it stands where it has arrived. */
    drop: 260, stay: 90,
    /** Its people step aside this much (m) beyond the edge of the column. */
    room: 0.35,
    /** People in the street speak of the next from so many seconds before it is due, and of one that goes by within so many metres (`spoken`). */
    word: [50, 110],
  };

  /** The hours (from, to) in which each comes of itself, how often it does against the others, its pace (m/s) and its name. */
  const KINDS = {
    funeral: { hours: [7, 18], weight: 3, pace: 0.85, name: 'A funeral', title: 'Funeral procession' },
    sacrifice: { hours: [7, 12.5], weight: 3, pace: 0.8, name: 'A sacrifice', title: 'Procession to a sacrifice' },
    wedding: { hours: [19, 23], weight: 4, pace: 0.95, name: 'A wedding', title: 'Wedding procession' },
    litter: { hours: [7, 19.5], weight: 0, pace: 1.1, name: 'A litter', title: 'Litter' }, // in a lane of its own (`lanes`)
  };
  const FAR = 160; // m beyond a gate to which a funeral goes
  const NARROW = 3; // m: a street narrower than this is taken only if there is no other
  const LONG = 20000; // s: the column stands at the end of its way, and is gone long before this is over

  const between = (r, [a, b]) => a + r * (b - a);
  const within = (h, [a, b]) => h >= a && h < b;

  // ---- who walks in them -------------------------------------------------------------------------------------------
  /**
   * One of the column: `back` m behind the head, `lat` m to the right of the middle. o: { tunic, cloak, trim, trimColour,
   * hair, size, voice }.
   */
  const one = (back, lat, garment, head, holds, o) => Object.assign({ back, lat, role: 0, garment, head, holds }, o);
  const pick = (r, list) => list[Math.floor(r() * list.length)];
  const MEN = ['short hair', 'full hair', 'beard', 'beard', 'bald'], WOMEN = ['hair in a bun', 'waved hair', 'high braids'];

  const PEOPLE = {
    /**
     * After Smith's Dictionary (Funus): lictors in black, musicians, wailing women, the ancestors in their robes of office before
     * the dead, freedmen in the cap of freedom under the bier, sons with covered heads, daughters with loose hair. Under the
     * emperors men wore black for it and women white.
     */
    funeral(r) {
      const dark = { mouth: 'sad', tunic: 'dark', cloak: 'dark' }, white = { mouth: 'sad', tunic: 'white', cloak: 'white' }, out = [
        one(0, 0, 'tunic and cloak', 'short hair', 'staff', Object.assign({ voice: ['funeral herald', 'Herald of a funeral', 'He calls people to the burial with the old words, and keeps the procession in order.'] }, dark)),
        one(1.3, -0.8, 'tunic and cloak', 'beard', 'rods', dark), one(1.3, 0.8, 'tunic and cloak', 'short hair', 'rods', dark),
      ];
      for (let i = 0; i < 4; i++) out.push(one(3 + 1.4 * (i >> 1), i % 2 ? 0.55 : -0.55, 'long-sleeved tunic', pick(r, MEN), 'double pipe', { tunic: 'dark', trimColour: 'grey' }));
      for (const [i, lat] of [-0.95, 0, 0.95].entries()) {
        out.push(one(6.1 + (i % 2) * 0.5, lat, 'dress and shawl', 'loose hair', 'nothing', { mouth: 'wail', tunic: 'grey', cloak: 'dark', hair: i === 1 ? 'grey' : 'dark',
          voice: i === 1 && ['wailing woman', 'Hired mourner', 'A praefica. She is paid to lead the wailing and to sing the praises of the dead.'] }));
      }
      const n = 4 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        out.push(one(8.6 + 1.5 * (i >> 1), i % 2 ? 0.6 : -0.6, 'toga', 'ancestor mask', i < 2 ? 'staff' : 'nothing', { tunic: 'white', cloak: i % 3 === 1 ? 'purple' : 'white', trim: 'broad stripes', trimColour: 'purple' }));
      }
      const at = 8.6 + 1.5 * Math.ceil(n / 2) + 1.2; // the bier: its frame is in the hands of the first bearer (render/garments.js)
      for (let i = 0; i < 6; i++) out.push(one(at + 0.95 * (i >> 1), i % 2 ? 0.5 : -0.5, 'tunic', 'felt cap', i ? 'bier pole' : 'bier', { tunic: 'undyed', skin: 1, size: 1 }));
      const kin = at + 3.6;
      out.push(one(kin, -0.45, 'toga', 'veil', 'nothing', dark), one(kin, 0.45, 'toga', 'veil', 'nothing', dark));
      out.push(one(kin + 1.3, 0, 'stola and mantle', 'veil', 'nothing', Object.assign({ size: 0.94 }, white)));
      out.push(one(kin + 1.6, -0.9, 'long dress', 'loose hair', 'nothing', Object.assign({ size: 0.93 }, white)), one(kin + 1.6, 0.9, 'long dress', 'loose hair', 'nothing', Object.assign({ size: 0.9 }, white)));
      for (let i = 0; i < 7; i++) {
        const woman = i % 3 === 2, lat = [-0.8, 0.1, 0.9][i % 3] + (r() - 0.5) * 0.3;
        out.push(woman ? one(kin + 3.2 + 1.3 * Math.floor(i / 3), lat, 'dress and shawl', pick(r, WOMEN), 'nothing', white) : one(kin + 3.2 + 1.3 * Math.floor(i / 3), lat, 'toga', pick(r, MEN), 'nothing', { tunic: 'dark', cloak: r() < 0.6 ? 'dark' : 'grey' }));
      }
      return out;
    },

    /** Five torches (Plutarch), the first of whitethorn in the hands of a boy; a boy at each side of the bride; nuts for the children; the guests behind. */
    wedding(r) {
      const FINE = ['blue', 'green', 'rose', 'ochre', 'sea green', 'pale blue', 'white'], out = [
        one(0, 0, 'tunic', 'wreath', 'torch', { tunic: 'white', trim: 'broad stripes', trimColour: 'purple', size: 0.74 }),
        one(1.5, -0.85, 'tunic', 'wreath', 'torch', { tunic: 'white', trim: 'hem', trimColour: 'red', size: 0.98 }), one(1.5, 0.85, 'tunic', 'wreath', 'torch', { tunic: 'white', trim: 'hem', trimColour: 'red' }),
        one(2.9, -0.5, 'long-sleeved tunic', 'wreath', 'double pipe', { tunic: 'ochre', trimColour: 'red' }), one(2.9, 0.5, 'long-sleeved tunic', 'wreath', 'double pipe', { tunic: 'green', trimColour: 'yellow' }),
        one(4.6, 0, 'long dress', 'bridal veil', 'nothing', { mouth: 'smile', tunic: 'white', cloak: 'yellow', trim: 'hem', trimColour: 'yellow', size: 0.92 }),
        one(4.6, -0.75, 'tunic', 'wreath', 'nothing', { tunic: 'white', trim: 'narrow stripes', trimColour: 'purple', size: 0.68 }), one(4.6, 0.75, 'tunic', 'wreath', 'nothing', { tunic: 'white', trim: 'narrow stripes', trimColour: 'purple', size: 0.72 }),
        one(5.9, -0.3, 'stola and mantle', 'veil', 'nothing', { tunic: 'rose', cloak: 'purple', hair: 'grey', size: 0.95 }), one(6, 0.6, 'dress and shawl', 'hair in a bun', 'basket', { tunic: 'pale blue', cloak: 'undyed', size: 0.93 }),
        one(7.3, -1, 'tunic', 'wreath', 'torch', { tunic: 'undyed', trim: 'hem', trimColour: 'red' }), one(7.3, 1, 'tunic', 'wreath', 'torch', { tunic: 'undyed', trim: 'hem', trimColour: 'red', size: 0.97 }),
        one(7.4, 0, 'tunic', 'wreath', 'basket', { tunic: 'yellow', trim: 'narrow stripes', trimColour: 'red', voice: ['wedding guest', 'Wedding guest', 'He throws nuts to the children from his basket, an old custom that nobody could explain any more.'] }),
      ];
      for (let i = 0; i < 10; i++) {
        const lat = [-0.9, 0, 0.9][i % 3] + (r() - 0.5) * 0.35, back = 8.8 + 1.2 * Math.floor(i / 3) + (r() - 0.5) * 0.3, tunic = pick(r, FINE), cloak = pick(r, FINE);
        const voice = i === 4 && ['wedding guest', 'Wedding guest', 'The guests sing on the way to the house of the groom. The jokes were rough, and meant to be.'];
        out.push(i % 5 === 1 || i % 5 === 3 ? one(back, lat, r() < 0.5 ? 'two-coloured dress' : 'stola and mantle', pick(r, WOMEN), 'nothing', { mouth: 'sing', tunic, cloak, trim: 'hem', trimColour: 'yellow' })
          : one(back, lat, r() < 0.4 ? 'folded toga' : 'long-sleeved tunic', 'wreath', 'nothing', { mouth: i % 3 ? 'sing' : 'laugh', tunic: r() < 0.5 ? 'white' : tunic, cloak: 'white', trim: 'narrow stripes', trimColour: 'red', voice }));
      }
      for (let i = 0; i < 3; i++) out.push(one(12.8 + 0.7 * i, [-0.7, 0.5, -0.1][i], 'tunic', 'full hair', 'nothing', { tunic: pick(r, ['undyed', 'ochre', 'blue']), size: 0.62 + 0.05 * i }));
      return out;
    },

    /** As on the reliefs: heralds, a piper so that no ill word is heard, boys with the incense box and the meal, the priests with the toga drawn over their heads, the ox between its men, stripped to the waist, one with the axe. */
    sacrifice(r) {
      const out = [
        one(0, 0, 'tunic and cloak', 'wreath', 'staff', { tunic: 'white', cloak: 'red', voice: ['sacrifice herald', 'Herald of a sacrifice', 'He tells people to mind their tongues: a word of ill omen would spoil the rite.'] }),
        one(1.4, -0.55, 'long-sleeved tunic', 'wreath', 'double pipe', { tunic: 'white', trimColour: 'red' }), one(1.4, 0.55, 'long-sleeved tunic', 'wreath', 'double pipe', { tunic: 'white', trimColour: 'red' }),
        one(2.9, -0.6, 'loose tunic', 'wreath', 'incense box', { tunic: 'white', trim: 'hem', trimColour: 'purple', size: 0.78 }), one(2.9, 0.6, 'loose tunic', 'wreath', 'dish', { tunic: 'white', trim: 'hem', trimColour: 'purple', size: 0.76 }),
        one(4.3, 0, 'toga', 'veil', 'scroll', { tunic: 'white', cloak: 'white', trim: 'broad stripes', trimColour: 'purple', hair: 'grey', size: 1.03,
          voice: ['priest', 'Priest', 'A priest with his toga drawn over his head, as the Roman rite asks. The ox was vowed for the safe return of the emperors from Britain.'] }),
        one(5.4, -0.85, 'toga', 'veil', 'nothing', { tunic: 'white', cloak: 'white', trim: 'broad stripes', trimColour: 'purple' }), one(5.4, 0.85, 'toga', 'veil', 'nothing', { tunic: 'white', cloak: 'white', trim: 'broad stripes', trimColour: 'purple' }),
        one(7.1, -0.8, 'loincloth', 'wreath', 'staff', { tunic: 'red' }), one(7.1, 0.8, 'loincloth', 'wreath', 'nothing', { tunic: 'red' }),
        { back: 8.6, lat: 0, role: 0, ox: true },
        one(9.4, -0.95, 'loincloth', 'wreath', 'axe', { tunic: 'white', size: 1.05 }), one(9.4, 0.95, 'loincloth', 'wreath', 'bucket', { tunic: 'white' }),
      ];
      for (let i = 0; i < 9; i++) {
        const lat = [-0.85, 0, 0.85][i % 3] + (r() - 0.5) * 0.3, back = 11.4 + 1.3 * Math.floor(i / 3);
        out.push(i % 4 === 3 ? one(back, lat, 'stola and mantle', 'veil', 'nothing', { tunic: pick(r, ['blue', 'rose', 'green']), cloak: 'undyed' })
          : one(back, lat, r() < 0.6 ? 'toga' : 'long-sleeved tunic', 'wreath', 'nothing', { tunic: r() < 0.5 ? 'white' : 'undyed', cloak: r() < 0.6 ? 'white' : 'undyed', trim: 'narrow stripes', trimColour: 'red' }));
      }
      return out;
    },

    /**
     * Four to eight tall men bore it on their shoulders by poles along its sides, in the colours of the house; the couch had a roof on four posts and
     * curtains. A man went before to clear the way. The rider is one of the crowd as well, and has the litter in its hands (render/garments.js).
     */
    litter(r) {
      const lady = r() < 0.55, livery = pick(r, ['rust', 'red', 'green', 'blue', 'ochre']), hem = pick(r, ['yellow', 'white', 'dark']), cloth = pick(r, ['purple', 'red', 'sea green', 'yellow', 'blue']);
      const slave = (back, lat, holds, o) => one(back, lat, 'tunic', pick(r, ['short hair', 'full hair', 'short hair']), holds, Object.assign({ tunic: livery, trim: 'hem', trimColour: hem }, o));
      const at = 4.2, rows = r() < 0.5 ? [-2.15, -1.45, 1.45, 2.15] : [-1.5, 1.45, 2.15], out = [slave(0, 0, 'staff', { voice: ['litter runner', 'Man before a litter', 'A slave who goes before the litter of his master or mistress and clears the way through the crowd.'] })];
      for (const z of rows) for (const lat of [-0.29, 0.63]) out.push(slave(at + z, lat, 'litter pole', { size: 1 })); // the pole is on the left shoulder
      out.push(one(at, 0, 'in a litter', lady ? pick(r, ['waved hair', 'high braids', 'veil']) : pick(r, ['beard', 'bald', 'short hair']), 'litter',
        { tunic: 'white', cloak: lady ? pick(r, ['rose', 'yellow', 'pale blue', 'sea green']) : 'white', trimColour: cloth, hair: !lady && r() < 0.6 ? 'grey' : 'dark', size: 1, lift: 0.45 }));
      out.push(slave(at + 3.6, -0.4, lady ? 'basket' : 'scroll'));
      if (r() < 0.6) out.push(lady ? one(at + 3.8, 0.5, 'long dress', 'hair in a bun', 'bundle', { tunic: livery, size: 0.92 }) : one(at + 3.8, 0.5, 'toga', pick(r, MEN), 'nothing', { tunic: 'white', cloak: 'undyed' }));
      return out;
    },
  };

  const names = (key) => Rome.schema.CLOTHES[key];
  const at = (key, name) => Math.max(0, names(key).indexOf(name));

  /** One of the crowd who keeps a place in the column. */
  class Follower extends Rome.troops.Marcher {
    constructor(T, m, r) {
      super(T, m, Math.floor(r() * 1e9));
      const draped = /toga|cloak|mantle|shawl|two-coloured/.test(m.garment) || /veil/.test(m.head);
      const skin = m.skin === undefined ? (r() < 0.55 ? 1 : r() < 0.6 ? 0 : 2) : m.skin, hair = m.hair ? at('HAIR', m.hair) : r() < 0.7 ? 0 : 4;
      this.look = [at('WOOLS', m.tunic || 'undyed'), draped ? at('WOOLS', m.cloak || m.tunic) : -1, skin + 3 * hair, m.size || 0.96 + r() * 0.08];
      this.misc = [r() * 6.2832 + Rome.mouths.turns(0, m.mouth), m.holds === 'nothing' ? 0 : 1, 0, 0];
      this.dress = Rome.wardrobe.row(m.garment, m.head, m.holds, m.trim || 'none', m.trimColour || 'dark');
      this.keeps = true; // nobody pushes them out of their place
      if (m.holds === 'torch') this.lantern = 'torch'; // its light after dark: render/crowd.js
      if (T.kind === 'wedding') this.misc[2] = -2; // they walk in it
      if (m.voice) this.voice = voiceOf(T, m.voice);
    }
  }

  /** Whoever is carried: over the ground by `lift` m, and drawn only from near, where the litter is seen too. */
  class Rider extends Follower {
    constructor(T, m, r) { super(T, m, r); this.close = true; }
    next(t) {
      const s = super.next(t);
      s.seg[1] += this.m.lift; s.seg[5] += this.m.lift;
      return s;
    }
  }

  /** The ox: walks as the others do, and has the rows of render/animals.js. */
  class Ox extends Rome.troops.Marcher {
    constructor(T, m, r) {
      super(T, m, 1);
      this.kind = 'ox';
      this.look = [Rome.animalCoats.white, Rome.animalCoats.grey, 1, r() * 6.28];
    }

    next(t) {
      const s = super.next(t);
      s.pose = [0, 3.4, 0, 0];
      return s;
    }
  }

  /** Lines are the `speech` records of `who` (data/city/speech.js). */
  const voiceOf = (T, [who, title, description]) => ({
    title, category: 'person', tag: 'Invented', description, kind: 'speech', recordId: '', height: 1.95, partner: '',
    now: (t) => { const when = T.haltEnd(t + T.offset) === null ? 'procession' : 'arrival'; return { key: when, urgent: false, lines: Rome.speech.linesFor(who, when) }; },
  });

  // ---- the way -------------------------------------------------------------------------------------------------------
  const cost = (e) => e.len * ((Rome.roads.KINDS[e.kind] || {}).stairs ? 40 : 1) * (e.width < NARROW ? 6 : e.width < 4 ? 1.5 : 1) * (e.kind === 'footpath' ? 6 : 1);
  const usable = (e) => !!e.samples && e.samples.length > 2;

  /** Whether a street is one of the city, from end to end: no lane in the country, no road beyond the last houses. They come in no other, but for a funeral on its way out. */
  function inCity(plan, e) {
    const S = e.samples, city = Rome.carts.cityOf(plan);
    return !Rome.roadkinds.of(e.kind).rural && [S[0], S[S.length >> 1], S[S.length - 1]].every((s) => city.isBuilt(s.x, s.z));
  }

  /** The ways to `goal` from every node up to `most` m away: node -> { d, edge, forward, to }. `not`: a street that is not to be used. `city`: by the streets of the city only. */
  function waysTo(goal, plan, most, not, city) {
    const found = new Map([[goal, { d: 0 }]]), done = new Set(), heap = [[0, goal]];
    const push = (it) => { let i = heap.push(it) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= it[0]) break; heap[i] = heap[p]; i = p; } heap[i] = it; };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        let i = 0;
        for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= last[0]) break; heap[i] = heap[k]; i = k; }
        heap[i] = last;
      }
      return top;
    };
    while (heap.length) {
      const [d, n] = pop();
      if (done.has(n)) continue;
      done.add(n);
      if (d > most) break;
      for (const { edge: e, end } of n.ends || []) {
        if (e === not || !usable(e) || (city && !inCity(plan, e))) continue;
        const m = end === 0 ? e.to : e.from;
        if (!m || done.has(m) || !plan.built(m.x, m.z)) continue;
        const to = d + cost(e), had = found.get(m);
        if (!had || to < had.d) { found.set(m, { d: to, edge: e, forward: end === 1, to: n }); push([to, m]); }
      }
    }
    return found;
  }

  /** The streets from `n` to the goal of `ways`: [{ edge, forward }]. */
  function follow(ways, n) {
    const out = [];
    for (let w = ways.get(n); w && w.edge; w = ways.get(w.to)) out.push({ edge: w.edge, forward: w.forward });
    return out;
  }

  /** The street at (x, z): { edge, d }, or null. */
  function streetAt(plan, x, z) {
    let best = null, bd = settings.street;
    for (const e of plan.roads.edges) {
      if (!usable(e) || (Rome.roads.KINDS[e.kind] || {}).stairs) continue;
      const S = e.samples, m = S[S.length >> 1];
      if (Math.hypot(m.x - x, m.z - z) > e.len / 2 + bd + 20) continue;
      for (const s of S) { const d = Math.hypot(s.x - x, s.z - z) + (e.width < NARROW ? 6 : 0); if (d < bd) { bd = d; best = e; } }
    }
    return best;
  }

  /** Where one of `kind` may go to from (x, z), the best first: [{ node, name, end }]; `end` is a last stretch off the street, [[x, z], ...]. */
  function goalsOf(plan, kind, x, z, r) {
    const nodes = plan.roads.nodes.filter((n) => n.ends && n.ends.length && plan.built(n.x, n.z)), out = [];
    const near = (p) => Rome.troops.nearestNode(nodes, p[0], p[1]);
    if (!nodes.length) return out;
    if (kind === 'funeral') {
      for (const g of plan.records('gates')) {
        const p = g.position;
        if (!Rome.schema.isPoint(p) || !plan.built(p[0], p[1])) continue;
        const l = Math.hypot(p[0], p[1]) || 1, node = near([p[0] * (1 + FAR / l), p[1] * (1 + FAR / l)]); // the plan is centred on the Forum, so that is outwards
        if (node && Math.hypot(node.x - p[0], node.z - p[1]) < FAR * 1.6) out.push({ node, name: g.name, d: Math.hypot(p[0] - x, p[1] - z) * (0.8 + r() * 0.6) });
      }
      if (!out.length) for (const n of nodes) { const d = Math.hypot(n.x - x, n.z - z); if (d > 200) out.push({ node: n, name: '', d: -d }); } // only a part of the city is loaded: towards its edge
    } else if (kind === 'sacrifice') {
      const taken = Rome.troops.built() || (() => false);
      for (const rec of plan.records('landmarks')) {
        const d = Rome.schema.isPoint(rec.position) ? Math.hypot(rec.position[0] - x, rec.position[1] - z) : Infinity;
        if (d > 800 || !plan.built(rec.position[0], rec.position[1])) continue;
        const a = Rome.emitters.altarOf(rec, Rome.models.get(rec.modelId)), node = a && near(a);
        if (!node || Math.hypot(node.x - a[0], node.z - a[1]) > 60) continue;
        // the last steps over open ground to the altar, if nothing stands in the way
        const stop = [a[0] - a[2] * 1.6, a[1] - a[3] * 1.6], n = Math.ceil(Math.hypot(stop[0] - node.x, stop[1] - node.z) / 2), way = [];
        for (let i = 1; i <= n; i++) way.push([node.x + ((stop[0] - node.x) * i) / n, node.z + ((stop[1] - node.z) * i) / n]);
        out.push({ node, name: rec.english ? rec.english.split(',')[0] : rec.name, end: way.some((p) => taken(p[0], p[1])) ? null : way, d: d * (0.6 + r() * 0.8) + (d < 60 ? 300 : 0) });
      }
    } else for (const n of nodes) { const d = Math.hypot(n.x - x, n.z - z); if (d > (kind === 'litter' ? 260 : 120) && d < (kind === 'litter' ? 700 : 420) && n.ends.length > 1 && n.ends.some(({ edge: e }) => usable(e) && inCity(plan, e))) out.push({ node: n, name: '', d: r() }); }
    return out.sort((a, b) => a.d - b.d).slice(0, 4);
  }

  /**
   * The points [x, z, y, half width] of a way that comes from elsewhere, leads through street `here` and ends at `goal`; null if
   * there is none. The part before `here` is as long as it can be up to `settings.before`. `out`: it may leave the city.
   */
  function wayBy(plan, terrain, here, goal, out) {
    const ways = waysTo(goal.node, plan, 4000, here, !out), a = ways.get(here.from), b = ways.get(here.to);
    if (!a && !b) return null;
    const forward = !a || (b && b.d <= a.d), start = forward ? here.from : here.to, next = forward ? here.to : here.from;
    if (!start || !next) return null;
    const on = follow(ways, next), used = new Set(on.map((s) => s.edge)), back = waysTo(start, plan, settings.before * 3, here, true);
    let best = null, most = 0;
    for (const n of back.keys()) {
      const steps = follow(back, n);
      if (steps.some((s) => used.has(s.edge))) continue;
      const len = steps.reduce((q, s) => q + s.edge.len, 0), fair = Math.min(len, settings.before) - 0.3 * Math.max(0, back.get(n).d - len);
      if (fair > most) { most = fair; best = steps; }
    }
    return pointsOf((best || []).concat([{ edge: here, forward }], on), terrain, goal.end);
  }

  /** The points [x, z, y, half width] along the streets `steps` and on to `end`, round what stands in the way; null if they are too few. */
  function pointsOf(steps, terrain, end) {
    const pts = [];
    for (const { edge, forward: f } of steps) {
      const S = edge.samples, H = Rome.roads.heights(edge, terrain);
      for (let i = 0; i < S.length; i++) {
        const k = f ? i : S.length - 1 - i, s = S[k], p = pts[pts.length - 1];
        if (!p || Math.hypot(p[0] - s.x, p[1] - s.z) >= 0.4) pts.push([s.x, s.z, H[k], Math.max(0.5, s.carriage > 0 ? s.carriage : s.half)]);
      }
    }
    for (const [x, z] of end || []) pts.push([x, z, terrain.heightAt(x, z), 2.5]);
    const built = Rome.troops.built();
    if (built) {
      const X = pts.map((p) => p[0]), Z = pts.map((p) => p[1]);
      Rome.troops.goRound(X, Z, built);
      pts.forEach((p, i) => { p[0] = X[i]; p[1] = Z[i]; });
    }
    return pts.length > 8 ? pts : null;
  }

  /** The way with its corners cut, a quarter off each side: a litter is long and swings round slowly. */
  const eased = (pts) => [pts[0], ...pts.slice(1).flatMap((q, i) => [0.25, 0.75].map((k) => q.map((v, j) => pts[i][j] + (v - pts[i][j]) * k))), pts[pts.length - 1]];

  /** The column of `kind` on `pts`, its head at `s0` m along them at time `now`; `pace` in m/s if not the usual one. */
  function columnOf(kind, pts, terrain, members, s0, now, pace) {
    const last = pts.length - 1;
    const T = new Rome.troops.Troop('procession', kind, [], 1, terrain, { pts, ends: [last, last], halt: [LONG, LONG], speed: pace || KINDS[kind].pace, width: [1, 1], ranks: [1, 1] });
    T.ch = pts.map((p) => p[3]);
    T.members = members;
    T.length = Math.max(...members.map((m) => m.back)) + 1.5;
    T.maxLat = Math.max(...members.map((m) => Math.abs(m.lat)));
    T.offset = s0 / T.v - now;
    return T;
  }

  // ---- keeping the one there is ------------------------------------------------------------------------------------
  /** One column at a time in each: those that come now and then, the litters, and the one that the player has hired. `live`: { kind, T, name, arrived }. */
  const lane = (key, waits) => ({ key, waits, live: null, nextAt: null, turn: 0 });
  const lanes = [lane('procession', settings), lane('litter', settings.rides), lane('hired litter', settings.rides)], [MAIN, RIDES, HIRED] = lanes, laneOf = (kind) => (kind === 'litter' ? RIDES : MAIN);
  let place = null; // what the last scan knew: { plan, terrain, crowd, animals, camera, now }
  let wanted = (/[?&]procession=(\w+)/.exec(window.location ? window.location.search : '') || [])[1] || '', turn = 0;
  if (!KINDS[wanted]) wanted = '';

  const head = (T, now) => T.place(T.S(now + T.offset), 0);
  /** Can `camera` see somebody who stands at p ([x, y, z])? */
  function seen(camera, p) {
    const c = camera.position, dx = p[0] - c.x, dy = p[1] + 1.2 - c.y, dz = p[2] - c.z, d = Math.hypot(dx, dy, dz);
    if (d > 170) return false;
    const f = camera.getWorldDirection(new THREE.Vector3());
    if ((dx * f.x + dy * f.y + dz * f.z) / d < 0.35) return d < 12; // behind them, or well to the side
    const solid = Rome.game && Rome.game.collision;
    return !solid || solid.clear(c.x, c.y, c.z, p[0], p[1] + 1.2, p[2]);
  }
  const anySeen = (T, now, camera) => { for (let b = 0; b <= T.length; b += 4) if (seen(camera, T.place(T.S(now + T.offset) - b, 0))) return true; return false; };

  /** Sends one of `kind` past the walker. True if there is a way for it. `called`: somebody asked for it, so it may be seen to set out. */
  function launch(kind, called) {
    const { plan, terrain, crowd, animals, camera, now } = place, c = camera.position, L = laneOf(kind), r = Rome.crowdgen.rng(Rome.crowdgen.hash(kind) + turn++ * 7919 + Math.floor(now));
    if (kind === 'sacrifice' && !animals) return false;
    const here = streetAt(plan, c.x, c.z);
    if (!here || !inCity(plan, here)) return false;
    const members = PEOPLE[kind](r), length = Math.max(...members.map((m) => m.back)) + 1.5;
    for (const goal of goalsOf(plan, kind, c.x, c.z, r)) {
      let pts = wayBy(plan, terrain, here, goal, kind === 'funeral');
      if (!pts) continue;
      if (kind === 'litter') pts = eased(eased(pts));
      let s = 0, by = 0, bd = Infinity;
      const cum = pts.map((p, i) => (s += i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0));
      pts.forEach((p, i) => { const d = Math.hypot(p[0] - c.x, p[1] - c.z); if (d < bd) { bd = d; by = cum[i]; } });
      if (cum[cum.length - 1] - by < 25) continue; // it would end where the walker is
      let T = null;
      for (let lead = settings.lead[0]; lead <= settings.lead[1] && by - lead > length; lead += 8) {
        const q = columnOf(kind, pts, terrain, members, by - lead, now);
        if (!anySeen(q, now, camera)) { T = q; break; }
        Rome.troops.forget(q);
      }
      if (!T && called && by > length + 12) T = columnOf(kind, pts, terrain, members, Math.max(length, Math.min(by - 12, by - settings.lead[0])), now);
      if (!T) continue;
      crowd.reserve(L.key);
      for (const m of members) if (m.ox) animals.add(L.key, [new Ox(T, m, r)], now); else crowd.add(L.key, m.lift ? new Rider(T, m, r) : new Follower(T, m, r), now);
      L.turn++;
      L.live = { kind, T, name: goal.name, arrived: 0 };
      return true;
    }
    return false;
  }

  /** Takes the column of lane `L` away. */
  function end(L) {
    if (!L.live) return;
    place.crowd.dropChunk(L.key);
    if (place.animals) place.animals.drop(L.key);
    Rome.troops.forget(L.live.T);
    L.live = null;
    L.nextAt = null;
  }

  /** The column of lane `L` goes when it is far away, or has arrived and nobody looks. */
  function keep(L, crowd, cam, camera, now) {
    const { T } = L.live, p = head(T, now), t = T.place(T.S(now + T.offset) - T.length, 0), d = Math.min(Math.hypot(p[0] - cam.x, p[2] - cam.z), Math.hypot(t[0] - cam.x, t[2] - cam.z));
    if (!L.live.arrived && T.haltEnd(now + T.offset) !== null) L.live.arrived = now;
    if (d > settings.drop || !crowd.has(L.key) || (L.live.arrived && now - L.live.arrived > settings.stay && !anySeen(T, now, camera))) end(L);
  }

  /** The next of lane `L`, one of `kinds`, when it is time. */
  function next(L, kinds, now) {
    if (L.live) return;
    if (L.nextAt === null) L.nextAt = now + between(Math.random(), L.turn ? L.waits.rest : L.waits.first);
    if (now < L.nextAt) return;
    if (L === MAIN && Rome.streettalk && Rome.streettalk.speaksOf()) return; // people in the street speak of the next: it waits until they have done (`bring`)
    const hour = Rome.sky ? Rome.sky.hour : 12, fit = kinds.filter((k) => within(hour, KINDS[k].hours));
    let left = Math.random() * fit.reduce((s, k) => s + (KINDS[k].weight || 1), 0), kind = '';
    for (const k of fit) { kind = kind || ((left -= KINDS[k].weight || 1) <= 0 ? k : ''); }
    if (!kind || !launch(kind)) L.nextAt = now + settings.again;
  }

  /** Called with the other scans of the crowd (ecs/systems/crowd.js): `cam` is where the crowd is kept for, `camera` the eye. */
  function scan(plan, terrain, crowd, animals, cam, camera, now) {
    place = { plan, terrain, crowd, animals, camera, now };
    for (const L of lanes) if (L.live) keep(L, crowd, cam, camera, now);
    if (settings.hushed) { // none sets out, and those that are not in sight yet stay away
      for (const L of [MAIN, RIDES]) if (L.live && !anySeen(L.live.T, now, camera)) end(L);
      return;
    }
    if (!plan.roads || !plan.roads.nodes || cam.x !== camera.position.x) return; // the city is being edited
    if (wanted) {
      const footing = crowd.footing;
      if (footing && !footing.known(cam.x, cam.z)) return; // the streets are still being built
      const kind = wanted;
      wanted = '';
      launch(kind, true);
      return;
    }
    if (settings.off || cam.y - terrain.heightAt(cam.x, cam.z) > settings.foot) return;
    const rain = !!Rome.sky && Rome.sky.weather === 'rain';
    next(MAIN, rain ? [] : ['funeral', 'sacrifice', 'wedding'], now);
    next(RIDES, ['litter'], now);
  }

  /** The columns as things to stand aside for: a row of short carts each (`around` of render/vehicles.js). */
  function around(now) {
    const out = [];
    for (const { key, live } of lanes) {
      if (!live) continue;
      const T = live.T, S = T.S(now + T.offset), v = T.haltEnd(now + T.offset) === null ? T.v : 0;
      for (let b = 1.5; b < T.length; b += 3) {
        const p = T.place(S - b, 0);
        out.push({ x: p[0], z: p[2], fx: p[3], fz: p[4], box: [T.maxLat + settings.room, -1.8, 1.8], v, of: key });
      }
    }
    return out;
  }

  const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  /** Sends one of `kind` past the walker now, in place of the one there is, and says in words where it comes from. */
  function call(kind) {
    if (!place || !KINDS[kind]) return '';
    const L = laneOf(kind);
    end(L);
    place.now = Rome.clock.t;
    if (!launch(kind, true)) return 'No street here is wide enough and long enough. Try it in a street with shops.';
    const live = L.live, p = head(live.T, place.now), c = place.camera.position, dx = p[0] - c.x, dz = p[2] - c.z;
    const to = live.name ? (kind === 'funeral' ? ', on its way out by the ' : ', on its way to the ') + live.name : '';
    return KINDS[kind].name + ' is coming from the ' + COMPASS[Math.round(Math.atan2(dx, -dz) / (Math.PI / 4) + 8) % 8] + ', ' + Math.round(Math.hypot(dx, dz) / 5) * 5 + ' m away' + to + '.';
  }

  /**
   * How people in the street may speak of one of `kind` now (the `procession` of a talks record, world/streettalk.js): 'here' while one
   * is on its way within `settings.word[1]` m of (x, z), 'due' when the next is due within `settings.word[0]` s and can be of this kind, else ''.
   */
  function spoken(kind, x, z) {
    if (!place || !KINDS[kind]) return '';
    const { live, nextAt } = MAIN;
    if (live) {
      const p = live.kind === kind && !live.arrived && head(live.T, place.now);
      return p && Math.hypot(p[0] - x, p[2] - z) < settings.word[1] ? 'here' : '';
    }
    if (settings.off || nextAt === null || place.now < nextAt - settings.word[0] || (Rome.sky && Rome.sky.weather === 'rain') || !Rome.carts.cityOf(place.plan).isBuilt(x, z)) return '';
    return within(Rome.sky ? Rome.sky.hour : 12, KINDS[kind].hours) ? 'due' : '';
  }

  /** Sends the one of `kind` that people spoke of, if it is due: it sets out unseen like any other. True if it is on its way. */
  function bring(kind) {
    if (spoken(kind, 0, 0) !== 'due') return false;
    place.now = Rome.clock.t;
    if (!launch(kind)) MAIN.nextAt = place.now + settings.again;
    return !!MAIN.live;
  }

  // ---- a litter for the player ---------------------------------------------------------------------------------------
  /** The way of a litter from one point to another by the streets, as in `pointsOf`, or null. The points are those of the crossings next to them. */
  function wayBetween(from, to) {
    if (!place || !place.plan.roads || !place.plan.roads.nodes) return null;
    const { plan, terrain } = place, nodes = plan.roads.nodes.filter((n) => n.ends && n.ends.length && plan.built(n.x, n.z));
    const [a, b] = [from, to].map((p) => (nodes.length ? Rome.troops.nearestNode(nodes, p[0], p[1]) : null));
    if (!a || !b || a === b) return null;
    const steps = follow(waysTo(b, plan, 4000), a), pts = steps.length ? pointsOf(steps, terrain) : null;
    return pts && eased(eased(pts));
  }

  /** The player in it: their own lap and mantle, and nothing where the eyes are. */
  const PASSENGER = { garment: 'in a litter', head: 'no head', tunic: 'undyed', cloak: 'undyed', voice: null };

  /**
   * A litter that carries the player from `from` to `to` ([x, z]) at `pace` m/s, or null if no street leads there. What it returns:
   *   long       m of the way           share()    0 to 1: how much of it is done, 1 when they have set it down
   *   seat()     { x, y, z, heading } of who sits in it now, y at the feet of one who stood there    ahead()   [x, y, z] of the man before it
   *   end()      it is gone
   */
  function hire(from, to, pace) {
    const pts = wayBetween(from, to);
    if (!pts) return null;
    end(HIRED);
    const { terrain, crowd } = place, now = Rome.clock.t, r = Rome.crowdgen.rng(Rome.crowdgen.hash('hired') + turn++);
    const members = PEOPLE.litter(r).filter((m) => m.back < 7.5).map((m) => (m.lift ? Object.assign(m, PASSENGER) : m)), me = members.find((m) => m.lift);
    const T = columnOf('litter', pts, terrain, members, 0, now, pace), first = Math.min(T.length + 1, T.cum[T.n - 1] / 2), last = T.cum[T.n - 1];
    T.offset = first / T.v - now;
    crowd.reserve(HIRED.key);
    let rider = null;
    for (const m of members) { const p = m.lift ? new Rider(T, m, r) : new Follower(T, m, r); if (crowd.add(HIRED.key, p, now) && m.lift) rider = p; }
    HIRED.live = { kind: 'litter', T, name: '', arrived: 0 };
    const slot = rider ? crowd.byChunk.get(HIRED.key).find((k) => crowd.people[k] === rider) : -1, along = () => T.S(Rome.clock.t + T.offset);
    return {
      long: last - first,
      share: () => Math.max(0, Math.min(1, (along() - first) / (last - first))),
      seat() { // where the crowd draws it, or else where it should be
        const p = T.place(along() - me.back, 0), at = slot >= 0 && crowd.people[slot] === rider ? crowd.placeOf(slot, Rome.clock.t) : [p[0], p[1] + me.lift, p[2]];
        return { x: at[0], y: at[1], z: at[2], heading: Math.atan2(p[3], -p[4]) };
      },
      ahead: () => T.place(along(), 0).slice(0, 3),
      end: () => { if (HIRED.live && HIRED.live.T === T) end(HIRED); },
    };
  }

  Rome.processions = { settings, KINDS, PEOPLE, scan, around, call, spoken, bring, hire, wayBetween, lanes, get live() { return MAIN.live; } };
})(window.Rome);
