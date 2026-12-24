/**
 * The view of a painting, as numbers: no page, no three.js, so that tools/paintings_check.js can use it.
 *
 * A painting's place (data/city/paintings.js) is `pos` [x, y above the sea, z], the painter's eye; `yaw` and `pitch` in degrees,
 * as in the tours (yaw 0 is north, 90 east); `fov`, the degrees the painting is wide; and `shift` [right, down], how far the point
 * straight ahead lies from the middle of the canvas, in parts of its width and height. A painter keeps walls upright and puts the horizon
 * high or low on the canvas, which is a shift and not a tilt.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.paintings = Rome.paintings || {});
  const DEG = Math.PI / 180;
  const LAYOUTS = [['side', 'Side by side'], ['fade', 'Fade'], ['wipe', 'Wipe']];

  /** The degrees the painting is high, for one that is `fov` wide with sides `size`. */
  const upright = (fov, size) => (2 * Math.atan((Math.tan((fov * DEG) / 2) * size[1]) / size[0])) / DEG;

  /** The largest rectangle with the sides of `size` in the middle of `room` { x, y, w, h }, whole pixels. */
  function fit(size, room) {
    const k = Math.min(room.w / size[0], room.h / size[1]), w = Math.max(2, Math.round(size[0] * k)), h = Math.max(2, Math.round(size[1] * k));
    return { x: Math.round(room.x + (room.w - w) / 2), y: Math.round(room.y + (room.h - h) / 2), w, h };
  }

  /** Where the painting and the city go in `room`: { painting, city }. Side by side they are of one size; else they lie on each other. A narrow window has them one above the other. */
  function layout(kind, size, room, gap) {
    if (kind !== 'side') { const r = fit(size, room); return { painting: r, city: r }; }
    const across = { a: { x: room.x, y: room.y, w: (room.w - gap) / 2, h: room.h }, b: { x: room.x + (room.w + gap) / 2, y: room.y, w: (room.w - gap) / 2, h: room.h } };
    const down = { a: { x: room.x, y: room.y, w: room.w, h: (room.h - gap) / 2 }, b: { x: room.x, y: room.y + (room.h + gap) / 2, w: room.w, h: (room.h - gap) / 2 } };
    const use = fit(size, across.a).w >= fit(size, down.a).w ? across : down;
    const painting = fit(size, use.a), city = fit(size, use.b);
    if (use === across) { painting.x = Math.round(room.x + room.w / 2 - gap / 2 - painting.w); city.x = Math.round(room.x + room.w / 2 + gap / 2); }
    return { painting, city };
  }

  /** The place of a painting with nothing missing, from a record or null. */
  function pose(rec) {
    if (!rec || !Array.isArray(rec.pos) || !rec.pos.every(Number.isFinite)) return null;
    return { pos: rec.pos.slice(), yaw: rec.yaw || 0, pitch: rec.pitch || 0, fov: rec.fov || 60, shift: (rec.shift || [0, 0]).slice() };
  }

  /** Whether anything within `reach` m of the point (x, z) can be seen from pose `p`, by its direction alone. */
  function framed(p, x, z, reach) {
    const a = p.yaw * DEG, dx = x - p.pos[0], dz = z - p.pos[2], ahead = dx * Math.sin(a) - dz * Math.cos(a), right = dx * Math.cos(a) + dz * Math.sin(a);
    const wide = 2 * Math.tan((p.fov * DEG) / 2), l = (-0.5 - p.shift[0]) * wide, r = (0.5 - p.shift[0]) * wide;
    return ahead > -reach && right > l * ahead - reach * Math.hypot(1, l) && right < r * ahead + reach * Math.hypot(1, r);
  }

  /**
   * Where names go in a view of `w` by `h` px: for each of `tags` { x, y: the point it names, w, h: its size, fixed: true for one at
   * the top of the view }, its left top corner { x, y }. A name hangs LIFT over its point; one that would cover another goes up until it is free, or down if there is no room.
   */
  function tidy(tags, w, h) {
    const LIFT = 16, GAP = 4, EDGE = 4, placed = [], out = [];
    const order = tags.map((t, i) => i).sort((a, b) => !!tags[b].fixed - !!tags[a].fixed || tags[b].y - tags[a].y || tags[a].x - tags[b].x);
    const over = (x, y, t) => placed.find((p) => x < p.x + p.w + GAP && x + t.w + GAP > p.x && y < p.y + p.h + GAP && y + t.h + GAP > p.y);
    for (const i of order) {
      const t = tags[i], x = Math.max(EDGE, Math.min(w - EDGE - t.w, t.x - t.w / 2)), first = Math.max(EDGE, Math.min(h - EDGE - t.h, t.y - LIFT - t.h));
      let y = first, p;
      while (y >= EDGE && (p = over(x, y, t))) y = p.y - GAP - t.h;
      if (y < EDGE) for (y = first; y <= h - EDGE - t.h && (p = over(x, y, t));) y = p.y + p.h + GAP;
      const at = { x: Math.round(x), y: Math.round(Math.max(EDGE, Math.min(h - EDGE - t.h, y))), w: t.w, h: t.h };
      placed.push(at);
      out[i] = { x: at.x, y: at.y };
    }
    return out;
  }

  const round = (v, n) => { const k = Math.pow(10, n); return Math.round(v * k) / k; };
  /** A place as it is written into the record. */
  const written = (p) => ({ pos: p.pos.map((v) => round(v, 2)), yaw: round(((p.yaw % 360) + 360) % 360, 2), pitch: round(p.pitch, 2), fov: round(p.fov, 1), shift: p.shift.map((v) => round(v, 3)) });

  Object.assign(C, { LAYOUTS, upright, fit, layout, pose, framed, tidy, written });
})(typeof window === 'undefined' ? globalThis.Rome : window.Rome);
