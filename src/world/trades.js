/**
 * Trades: where the people of an open shop stand and what they do there: the baker at the counter with the dough, the smith at the anvil,
 * the fuller in the tub. One entry of WORK for each kind of shop of world/shoplife.js, beside the things that its `interior` sets out: whoever
 * moves a counter there moves its keeper here. world/errands.js puts the people in the crowd; what the hands do is a task of
 * render/tasks.js, and the tools are HANDS of plan/schema.js. Grade D.
 */
(function (Rome) {
  'use strict';

  const OUT = [0, 1], LEFT = [-1, 0];

  /**
   * kind -> function of { L: width of the opening, back: v of the back wall, bar: u of the counter of a bar, r: random numbers }, which gives a
   * list of people, the keeper first:
   *   u, v   where, in m: along the front from the left edge of the opening, and out of the wall, so inside it is below 0; `up` above the floor
   *   to     the way they face, [u, v]; the street if there is none
   *   does, holds, mouth   a task, a thing of HANDS, and a way of the mouth (render/mouths.js); `sits`: on a seat; `sort`: of world/wardrobe.js
   */
  const WORK = {
    thermopolium: ({ L, r }) => { const w = Math.max(1, L - 1), n = w > 2.2 ? 3 : 2; return [{ u: 0.05 + (w * (Math.floor(r() * n) + 0.5)) / n, v: -0.36, does: 'stir', holds: 'ladle' }]; },
    bakery: ({ L }) => [{ u: 0.05 + Math.min(1.6, L - 0.9) / 2, v: -0.42, does: 'knead', holds: 'dough' }],
    bar: ({ bar, r }) => [Object.assign({ u: bar + 2.25, v: -1.54 }, r() < 0.5 ? { does: 'pour', holds: 'jug and cup' } : { does: 'wipe', holds: 'wiping cloth' })],
    fullery: ({ L, back, r }) => [0, 1].filter((i) => !i || (L > 2.2 && r() < 0.5)).map((i) => ({ u: 0.55 + i, v: back + 0.7, up: 0.36, does: 'tread' })),
    dyer: ({ back }) => [{ u: 1.58, v: back + 1.18, to: [-0.55, -0.83], does: 'paddle', holds: 'stirring pole' }],
    smith: ({ back }) => [{ u: 1.05, v: back + 1.4, to: LEFT, does: 'hammer', holds: 'hammer', mouth: 'strain' }],
    potter: ({ L }) => [{ u: L / 2, v: -1, does: 'shape', holds: 'pot' }],
    cloth: ({ L }) => [{ u: 0.1 + Math.min(1.5, L - 0.75) / 2, v: -1.06, does: 'fold', holds: 'cloth to fold' }],
    cobbler: () => [{ u: 0.6, v: -1.24, up: 0.03, sits: true, does: 'hammer', holds: 'shoe and hammer' }],
    leather: ({ L }) => [{ u: L - 0.85, v: -1.34, does: 'chop', holds: 'knife' }],
    butcher: () => [{ u: 0.65, v: -1.32, does: 'chop', holds: 'knife' }],
    barber: ({ r }) => [{ u: 1.2, v: -1.44, does: 'trim', holds: 'knife' }].concat(r() < 0.75 ? { u: 1.2, v: -1, sits: true, sort: 'townsman' } : []),
    oil: () => [{ u: 0.7, v: -0.94, does: 'pour', holds: 'jug and cup' }],
    grain: () => [{ u: 0.95, v: -1.05, does: 'weigh', holds: 'scales' }],
    greengrocer: ({ L }) => [{ u: L / 2, v: -1, does: 'weigh', holds: 'scales' }],
    carpenter: ({ L }) => [L > 2.75 ? { u: 2.32, v: -0.95, to: LEFT, does: 'plane', holds: 'plane' } : { u: 1.1, v: -1.56, does: 'plane', holds: 'plane' }],
    mason: () => [{ u: 1.64, v: -0.72, to: LEFT, does: 'carve', holds: 'mallet and chisel' }],
    jeweller: () => [{ u: 0.48, v: -1.05, does: 'stitch' }],
    perfumer: () => [{ u: 0.95, v: -1, does: 'pour', holds: 'jug and cup' }],
    bookseller: () => [{ u: 0.95, v: -1.05, does: 'read', holds: 'open scroll' }],
    florist: () => [{ u: 0.85, v: -1.08, does: 'fold', holds: 'garland' }],
    wine: ({ L }) => [{ u: L / 2, v: -1.1, does: 'pour', holds: 'jug and cup' }],
  };
  WORK.tavern = WORK.bar;
  /** What is done in a shop of no particular trade, and in a workshop. */
  const SHOP = [['weigh', 'scales'], ['wipe', 'wiping cloth'], ['pour', 'jug and cup'], ['fold', 'cloth to fold']], CRAFT = [['stitch', ''], ['shape', 'pot'], ['carve', 'mallet and chisel'], ['fold', 'cloth to fold']];

  /** The people of the open shop `s` (a spot of world/errands.js), the keeper first: { x, y, z, to: [x, z], does, holds, mouth, sits, sort }. */
  function peopleOf(s, r) {
    const L = s.hw, back = -s.deep, make = s.bar === undefined && (s.kind === 'bar' || s.kind === 'tavern') ? null : WORK[s.kind];
    const any = (list) => { const [does, holds] = list[Math.floor(r() * list.length)]; return [{ u: L / 2 + (r() - 0.5) * Math.max(0, L - 1.6), v: -1.15, does, holds }]; };
    const ex = -s.dz, ez = s.dx; // along the front
    return (make ? make({ L, back, bar: s.bar, r }) : any(s.kind === 'craft' ? CRAFT : SHOP)).map((w) => {
      const u = w.u - L / 2, v = Math.max(w.v, back + 0.4), [a, b] = w.to || OUT, x = s.x + ex * u + s.dx * v, z = s.z + ez * u + s.dz * v;
      return Object.assign({}, w, { x, y: s.y + (w.up || 0), z, to: [x + ex * a + s.dx * b, z + ez * a + s.dz * b] });
    });
  }

  /** The things one can hold and still point and pay with the right hand: a basket on the left arm, but no load on the head. */
  const LEFT_ONLY = new Set(Object.keys(Rome.garments.HANDS).filter((k) => {
    const { blocks, o } = Rome.garments.HANDS[k];
    return o.right === Rome.garments.SWING && (o.left < 1.5 || o.left === Rome.garments.SWING) && !blocks.some((b) => b && (b.move === 'armR' || b.move === 'handR'));
  }).map((k) => Rome.schema.CLOTHES.HANDS.indexOf(k)));

  /** What a customer who holds `hand` (an index of HANDS) does before a shop of `kind`, as [task, thing in the hand, way of the mouth], or null; `r` 0 to 1. */
  const FOOD = new Set(['thermopolium', 'bar', 'tavern']);
  const customer = (kind, hand, r) => (!hand && FOOD.has(kind) && r < 0.6 ? ['eat', 'bowl', 'chew'] : LEFT_ONLY.has(hand) ? ['buy', '', 'calm'] : null);

  Rome.trades = { WORK, peopleOf, customer };
})(window.Rome);
