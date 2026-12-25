/**
 * The kinds of fence that can be drawn in the builder (records of `fences`): what each is called, how high it is and how long a
 * piece of it. How a kind looks is in world/fencing.js, under the same key; a new kind is one entry here and one there.
 *
 *   height   m, unless the record says otherwise
 *   bay      m from post to post. Every stretch is divided into pieces of the same length, as near to this as it goes
 *   gate     what the gates in it are made of: a style of world/fencing.js; without one there are only open ways
 *   known    what it is known from; `assumed`: why it is likely. One of the two, as for the props (plan/propkinds.js)
 */
(function (Rome) {
  'use strict';

  const KINDS = {
    marble: { title: 'Marble railing', about: 'Crossed bars of marble between posts.', height: 1.05, bay: 1.2, gate: 'bronze',
      known: 'Such rails (transennae) are carved on reliefs, and pieces survive.' },
    slabs: { title: 'Marble slabs', about: 'Upright slabs with a lozenge, between marble posts.', height: 1, bay: 1.5, gate: 'bronze',
      known: 'Slabs like these (plutei) closed off parts of forums, temples and the seats of theatres.' },
    bronze: { title: 'Bronze railing', about: 'Bars of bronze between posts with small heads.', height: 1.1, bay: 1.8, gate: 'bronze',
      known: 'A railing with double heads on its posts was found on the ships of Lake Nemi. The bars are a guess.' },
    iron: { title: 'Iron railing', about: 'Iron bars with points.', height: 1.5, bay: 1.8, gate: 'iron',
      assumed: 'Iron grilles are known from windows; a fence of them is a guess.' },
    timber: { title: 'Wooden fence', about: 'Posts with rails through them.', height: 1.15, bay: 2.4, gate: 'timber',
      known: 'Varro describes thick posts with rails put through bored holes.' },
    stakes: { title: 'Wooden stakes', about: 'Pointed stakes set close together.', height: 1.5, bay: 1.6, gate: 'timber',
      known: 'Varro names a fence of stakes set close.' },
    wattle: { title: 'Wicker fence', about: 'Brushwood woven between stakes.', height: 1.2, bay: 1.8, gate: 'timber',
      known: 'Varro describes stakes with brushwood woven between them; such fences are in garden paintings.' },
    cane: { title: 'Lattice of canes', about: 'A low fence of crossed canes, for a garden.', height: 0.9, bay: 1.6, gate: 'timber',
      known: 'In the painted garden from the villa of Livia.' },
    stone: { title: 'Rubble wall', about: 'A low wall of rough tufa.', height: 1.1, bay: 1, gate: 'timber',
      known: 'Varro names walls of stone round the fields of Tusculum. The height is a guess.' },
    brick: { title: 'Brick wall', about: 'A brick wall with a coping of travertine.', height: 1.6, bay: 1, gate: 'timber',
      known: 'Varro names walls of burnt brick round land. The coping is a guess.' },
    hedge: { title: 'Box hedge', about: 'A clipped hedge.', height: 1, bay: 1, gate: 'timber',
      known: 'Pliny describes clipped box in his garden, and Varro living hedges round land.' },
    chain: { title: 'Stone posts with a chain', about: 'Posts of travertine with an iron chain.', height: 1.1, bay: 2.6,
      known: 'Five of the posts round the Colosseum stand, with a hole for a ring on top and sockets at the sides. That a chain hung there is likely, not certain.' },
    rope: { title: 'Posts with a rope', about: 'A rope of hemp from post to post, for a day or a feast.', height: 0.95, bay: 2.2,
      assumed: 'An ordinary way to keep a crowd back.' },
  };

  const names = Object.keys(KINDS);
  for (const key of names) KINDS[key].key = key;

  Rome.fenceKinds = {
    names,
    get: (key) => KINDS[key] || null,
    /** Limits of the height of a fence, m, and of the width of an opening. */
    HEIGHT: [0.4, 3], WIDTH: [1, 8],
    /** What closes an opening. */
    CLOSERS: [['none', 'Nothing'], ['open', 'A gate, standing open'], ['shut', 'A gate, shut']],
  };
})(window.Rome);
