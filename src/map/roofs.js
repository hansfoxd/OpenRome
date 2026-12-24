/**
 * The monuments as they look from above: each model is drawn once into a small picture, straight down, in the colours of the
 * palette, lit from the north-west like the ground of the map and with a short shadow. So a landmark on the map has its true
 * plan and roofs, and a new model needs nothing done for it. The models are read one at a time and not kept.
 */
(function (Rome) {
  'use strict';

  const atlas = Rome.atlas;
  const FINE = 2.5; // pixels a metre
  const MOST = 1500; // pixels across the largest picture
  const EDGE = 6; // m round the model, for its shadow
  const SUN = [-0.5, 0.72, -0.48]; // towards the light: x east, y up, z south
  const REACH = 0.9; // m of shadow for each metre of height
  const boxes = new Map(), pictures = new Map(); // model id -> box; id of the landmark -> { canvas, box, k }

  const partsOf = (id) => Rome.models.part(id, 'L0') || Rome.models.part(id, 'L1');

  /** The box a model takes on the ground, in its own frame, or null. */
  function box(id) {
    if (boxes.has(id)) return boxes.get(id);
    const parts = Rome.models.part(id, 'L1') || partsOf(id); // the far one has the same outline and is quick to read
    let b = null;
    if (parts) {
      b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
      for (const { positions: p } of parts) for (let i = 0; i < p.length; i += 3) { b.x0 = Math.min(b.x0, p[i]); b.x1 = Math.max(b.x1, p[i]); b.z0 = Math.min(b.z0, p[i + 2]); b.z1 = Math.max(b.z1, p[i + 2]); }
    }
    boxes.set(id, b);
    return b;
  }

  function draw(parts, turn) {
    const b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (const { positions: p } of parts) for (let i = 0; i < p.length; i += 3) { b.x0 = Math.min(b.x0, p[i]); b.x1 = Math.max(b.x1, p[i]); b.z0 = Math.min(b.z0, p[i + 2]); b.z1 = Math.max(b.z1, p[i + 2]); }
    b.x0 -= EDGE; b.z0 -= EDGE; b.x1 += EDGE; b.z1 += EDGE;
    const k = Math.min(FINE, MOST / Math.max(b.x1 - b.x0, b.z1 - b.z0)), w = Math.ceil((b.x1 - b.x0) * k), h = Math.ceil((b.z1 - b.z0) * k);
    const high = new Float32Array(w * h).fill(-1e3), rgb = new Uint8ClampedArray(w * h * 3), c = Math.cos(turn), s = Math.sin(turn);
    const sx = SUN[0] * c + SUN[2] * s, sz = SUN[2] * c - SUN[0] * s; // the light in the frame of the model
    for (const part of parts) {
      const p = part.positions, ix = part.indices, hex = Rome.palette[part.key] === undefined ? Rome.palette.massing : Rome.palette[part.key];
      const col = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
      for (let t = 0; t < ix.length; t += 3) {
        const a = ix[t] * 3, d = ix[t + 1] * 3, e = ix[t + 2] * 3;
        const ux = p[d] - p[a], uy = p[d + 1] - p[a + 1], uz = p[d + 2] - p[a + 2], vx = p[e] - p[a], vy = p[e + 1] - p[a + 1], vz = p[e + 2] - p[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz);
        if (ny <= len * 0.03) continue; // upright or looking down
        const lit = 0.5 + 0.68 * Math.max(0, (nx * sx + ny * SUN[1] + nz * sz) / len);
        const ax = (p[a] - b.x0) * k - 0.5, az = (p[a + 2] - b.z0) * k - 0.5, area = uz * vx - ux * vz; // = ny, twice the area on the ground
        const x0 = Math.max(0, Math.ceil(ax + Math.min(0, ux, vx) * k)), x1 = Math.min(w - 1, Math.floor(ax + Math.max(0, ux, vx) * k));
        const z0 = Math.max(0, Math.ceil(az + Math.min(0, uz, vz) * k)), z1 = Math.min(h - 1, Math.floor(az + Math.max(0, uz, vz) * k));
        for (let z = z0; z <= z1; z++) {
          for (let x = x0; x <= x1; x++) {
            const qx = (x - ax) / k, qz = (z - az) / k, m = (qz * vx - qx * vz) / area, n = (uz * qx - ux * qz) / area;
            if (m < -1e-4 || n < -1e-4 || m + n > 1.0001) continue;
            const y = p[a + 1] + uy * m + vy * n, o = z * w + x;
            if (y <= high[o]) continue;
            high[o] = y;
            for (let i = 0; i < 3; i++) rgb[o * 3 + i] = col[i] * lit;
          }
        }
      }
    }
    // The shadow: whatever stands higher towards the light, less the way the light comes down.
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d'), img = g.createImageData(w, h), out = img.data, flat = Math.hypot(sx, sz), dx = sx / flat, dz = sz / flat;
    const steps = [0.8, 1.8, 3.2, 5, 7.5].map((m) => [Math.round(dx * m * k), Math.round(dz * m * k), m / REACH]);
    for (let z = 0; z < h; z++) {
      for (let x = 0; x < w; x++) {
        const o = z * w + x, there = high[o] > -5, y = there ? high[o] : 0;
        let dark = false;
        for (const [i, j, up] of steps) { const X = x + i, Z = z + j; if (X >= 0 && Z >= 0 && X < w && Z < h && high[Z * w + X] > y + up) { dark = true; break; } }
        if (there) {
          const f = dark ? 0.68 : 1;
          for (let i = 0; i < 3; i++) out[o * 4 + i] = rgb[o * 3 + i] * f;
          out[o * 4 + 3] = 255;
        } else if (dark) { out[o * 4] = 58; out[o * 4 + 1] = 44; out[o * 4 + 2] = 30; out[o * 4 + 3] = 96; }
      }
    }
    g.putImageData(img, 0, 0);
    return { canvas, box: b, k };
  }

  /** The picture of a landmark, if it is there: { canvas, box, k }, `box` in metres in the frame of the model. */
  const get = (rec) => pictures.get(keyOf(rec)) || null;
  const keyOf = (rec) => rec.modelId + '@' + (rec.headingDeg || 0);

  /** Draws pictures that are missing for `sights`, for about `ms` milliseconds. Returns whether more are to come. */
  function work(sights, ms) {
    const until = performance.now() + ms;
    for (const p of sights) {
      if (p.kind !== 'landmarks' || !p.rec.modelId || pictures.has(keyOf(p.rec))) continue;
      if (performance.now() > until) return true;
      const parts = partsOf(p.rec.modelId);
      pictures.set(keyOf(p.rec), parts ? draw(parts, p.turn) : null);
    }
    return false;
  }

  /** The outline of a picture filled with one colour, without the shadow: for the line round what is picked. */
  function shape(pic) {
    if (pic.shape) return pic.shape;
    const { width: w, height: h } = pic.canvas, c = (pic.shape = document.createElement('canvas'));
    c.width = w;
    c.height = h;
    const g = c.getContext('2d'), img = pic.canvas.getContext('2d').getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const on = d[i + 3] > 200; d[i] = 240; d[i + 1] = 179; d[i + 2] = 92; d[i + 3] = on ? 255 : 0; }
    g.putImageData(img, 0, 0);
    return c;
  }

  atlas.roofs = { box, get, work, shape };
})(window.Rome);
