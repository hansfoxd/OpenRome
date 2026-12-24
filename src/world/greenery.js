/**
 * Greenery on the buildings: potted evergreens on the balconies of
 * tenements and on roof terraces, drawn into the chunk's Emit like shoplife.js, so no Blender part is needed. Summer AD 210:
 * evergreens and herbs are shown (myrtle, bay laurel, box, rosemary, small olives in tubs). Pliny (Natural History
 * 19.59) names window gardens in the city's upper floors. Sizes are estimates (grade D).
 * Used by world/blocks.js (balcony, terrace). Each pot is 22 to 30 triangles; a balcony takes at most MAX_POTS.
 */
(function (Rome) {
  'use strict';

  const PLANTS = ['foliage_shrub', 'foliage_box', 'foliage_laurel', 'foliage_shrub', 'foliage_olive'];
  const MAX_POTS = 8;

  /** A pot at (u, v) on the floor y: a six-sided terracotta drum (r0 at the foot, r1 at the rim) and a bush of two tiers. */
  function pot(E, c, u, v, y, size, plant, tub) {
    const n = 6, P = c.P, r0 = 0.13 * size, r1 = 0.18 * size, h = 0.28 * size;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, m = (a0 + a1) / 2;
      const nrm = [c.X[0] * Math.cos(m) + c.Y[0] * Math.sin(m), 0.2, c.X[2] * Math.cos(m) + c.Y[2] * Math.sin(m)];
      E.quad(P(u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), y), P(u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), y),
        P(u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), y + h), P(u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), y + h), nrm, 'terracotta');
    }
    const top = y + h, rb = r1 * 1.5, up = tub ? 0.9 * size : 0.3 * size;
    // a tub plant has a short trunk
    if (tub) {
      const t = 0.025 * size;
      E.quad(P(u - t, v, top), P(u + t, v, top), P(u + t, v, top + up), P(u - t, v, top + up), c.Y, 'bark');
      E.quad(P(u + t, v, top), P(u - t, v, top), P(u - t, v, top + up), P(u + t, v, top + up), c.nY, 'bark');
    }
    const y1 = top + up, y2 = y1 + 0.28 * size, k = 5;
    for (let i = 0; i < k; i++) {
      const a0 = (i / k) * Math.PI * 2, a1 = ((i + 1) / k) * Math.PI * 2, m = (a0 + a1) / 2;
      const nrm = [c.X[0] * Math.cos(m) + c.Y[0] * Math.sin(m), 0.6, c.X[2] * Math.cos(m) + c.Y[2] * Math.sin(m)];
      const p0 = P(u + rb * Math.cos(a0), v + rb * Math.sin(a0), y1), p1 = P(u + rb * Math.cos(a1), v + rb * Math.sin(a1), y1);
      E.tri(p0, p1, P(u, v, y2), nrm, plant);
      E.tri(p1, p0, P(u, v, y1 - 0.12 * size), [-nrm[0], -0.5, -nrm[2]], plant);
    }
  }

  /** Pots along the floor of a balcony run from bay `from` to bay `to` (bays bw wide), standing on its deck at height y. */
  function balconyPots(E, c, from, to, bw, y, masonry, r) {
    const deck = y + 0.2; // above the plank floor (coplanar faces fight)
    let count = 0;
    for (let i = from; i < to && count < MAX_POTS; i++) {
      const k = r() < 0.55 ? 1 + Math.floor(r() * 2.2) : 0;
      for (let j = 0; j < k && count < MAX_POTS; j++, count++) {
        const u = (i + 0.15 + 0.7 * r()) * bw, v = masonry ? 0.6 : 0.62 + 0.15 * r();
        pot(E, c, u, v, deck, 0.9 + 0.5 * r(), PLANTS[Math.floor(r() * PLANTS.length)], r() < 0.2);
      }
    }
  }

  /**
   * A row of pots and tubs along the inside of a roof terrace's front parapet: o2 is the corner, ex the unit edge, ey the
   * unit inward direction, L the length, top the terrace surface.
   */
  function terracePots(E, c, L, top, r) {
    let u = 0.6 + r() * 0.5, n = 0;
    while (u < L - 0.5 && n < 12) {
      pot(E, c, u, 0.0, top + 0.02, 1.1 + 0.5 * r(), PLANTS[Math.floor(r() * PLANTS.length)], r() < 0.3);
      u += 1.0 + r() * 1.1; n++;
    }
  }

  Rome.greenery = { pot, balconyPots, terracePots };
})(window.Rome);
