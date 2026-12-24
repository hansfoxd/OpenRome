/**
 * The plants of the monuments' models and what a person clears away (the Clear tool, plan.cleared).
 * The trees and hedges of the horti, the cypresses of a tomb, the hedges of a bath's garden are part of the model, not things
 * of their own. This finds them in it: each piece of a foliage surface that hangs together is a crown, a trunk or a hedge.
 * `keep(rec, parts, plan)` gives the parts of a model without those that stand in cleared ground:
 *
 *   trees, shrubs   as a whole, by where the trunk stands
 *   hedges (boxes)  metre by metre, with a clean end
 *   lawns, mounds   stay: they are the ground
 *
 * What one piece is, is worked out once for a part; only a landmark that cleared ground reaches is looked at.
 */
(function (Rome) {
  'use strict';

  const PLANT = /^(foliage|crop)/; // surfaces
  const FLAT = 0.15; // m: lower than this is a lawn
  const WIDE = 9; // m: wider than this and no box is planted ground (the mound of a tomb)
  const HEDGE = 2.5; // m: a box longer than this is a hedge
  const ALOFT = 0.8; // m above the foot of a trunk: a piece that begins higher is its crown

  const known = new WeakMap(); // part -> its pieces, or null if it has none

  /** The pieces of `part`: { tris: places in its indices, box, at: [x, z], hedge }. */
  function piecesOf(part) {
    if (known.has(part)) return known.get(part);
    const P = part.positions, ix = part.indices, ids = new Map(), up = [];
    const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    const corner = (v) => {
      const k = P[v * 3] + ',' + P[v * 3 + 1] + ',' + P[v * 3 + 2];
      let i = ids.get(k);
      if (i === undefined) { ids.set(k, (i = up.length)); up.push(i); }
      return i;
    };
    const first = [];
    for (let k = 0; k < ix.length; k += 3) {
      const a = corner(ix[k]), b = corner(ix[k + 1]), c = corner(ix[k + 2]);
      up[root(a)] = root(b); up[root(b)] = root(c);
      first.push(a);
    }
    const found = new Map();
    first.forEach((a, t) => {
      const r = root(a);
      let q = found.get(r);
      if (!q) found.set(r, (q = { tris: [], corners: new Set(), box: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity] }));
      q.tris.push(t * 3);
      for (let j = 0; j < 3; j++) {
        const v = ix[t * 3 + j];
        q.corners.add(corner(v));
        for (let i = 0; i < 3; i++) { q.box[i] = Math.min(q.box[i], P[v * 3 + i]); q.box[i + 3] = Math.max(q.box[i + 3], P[v * 3 + i]); }
      }
    });
    const list = [];
    for (const q of found.values()) {
      const b = q.box, wide = Math.max(b[3] - b[0], b[5] - b[2]);
      if (b[4] - b[1] < FLAT) continue;
      const hedge = q.corners.size === 8 && wide > HEDGE;
      if (!hedge && wide > WIDE) continue;
      list.push({ tris: q.tris, box: b, at: [(b[0] + b[3]) / 2, (b[2] + b[5]) / 2], hedge });
    }
    // a crown goes with the trunk under it
    const low = list.filter((q) => !q.hedge && q.box[3] - q.box[0] < 1.5);
    for (const q of list) {
      if (q.hedge) continue;
      const trunk = low.find((t) => t !== q && t.box[1] < q.box[1] - ALOFT && t.at[0] > q.box[0] && t.at[0] < q.box[3] && t.at[1] > q.box[2] && t.at[1] < q.box[5]);
      if (trunk) q.at = trunk.at;
    }
    known.set(part, list.length ? list : null);
    return known.get(part);
  }

  /** The hedge `q` of `part` as what is left of it: a list of [from, to] along it (0 to 1), and for each corner of its triangles where it lies along it. */
  function hedgeRuns(part, q, gone) {
    const P = part.positions, ix = part.indices, vs = Array.from(new Set(q.tris.flatMap((k) => [ix[k], ix[k + 1], ix[k + 2]])));
    const pt = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    // its long axis: from the middle of one end to the middle of the other; a hedge may stand at any angle in the model
    const all = Array.from(new Map(vs.map((v) => [pt(v).join(), pt(v)])).values());
    const [cx, cz] = q.at;
    let far = all[0];
    for (const p of all) if (Math.hypot(p[0] - cx, p[2] - cz) > Math.hypot(far[0] - cx, far[2] - cz)) far = p;
    const ends = all.slice().sort((a, b) => Math.hypot(a[0] - far[0], a[2] - far[2]) - Math.hypot(b[0] - far[0], b[2] - far[2])); // four corners of its end, then the others
    const mid = (l) => [0, 1, 2].map((i) => (l[0][i] + l[1][i] + l[2][i] + l[3][i]) / 4), A = mid(ends.slice(0, 4)), B = mid(ends.slice(4));
    const L = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.max(1, Math.round(L)), runs = [];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      if (gone(A[0] + (B[0] - A[0]) * t, A[2] + (B[2] - A[2]) * t)) continue;
      const last = runs[runs.length - 1];
      if (last && last[1] === i / n) last[1] = (i + 1) / n; else runs.push([i / n, (i + 1) / n]);
    }
    return { runs, whole: runs.length === 1 && runs[0][0] === 0 && runs[0][1] === 1, axis: [B[0] - A[0], B[1] - A[1], B[2] - A[2]], start: new Set(ends.slice(0, 4).map((p) => p.join())) };
  }

  /** `part` without its plants for which `gone(x, z)`, in the model's own metres, is true. */
  function without(part, gone) {
    const pieces = PLANT.test(part.key) && piecesOf(part);
    if (!pieces) return part;
    const drop = new Set(), cut = [];
    for (const q of pieces) {
      if (!q.hedge) { if (gone(q.at[0], q.at[1])) q.tris.forEach((k) => drop.add(k)); continue; }
      const h = hedgeRuns(part, q, gone);
      if (h.whole) continue;
      q.tris.forEach((k) => drop.add(k));
      if (h.runs.length) cut.push([q, h]);
    }
    if (!drop.size) return part;
    const P = part.positions, ix = part.indices, pos = [], idx = [], ao = part.ao ? [] : null;
    for (let k = 0; k < ix.length; k += 3) {
      if (drop.has(k)) continue;
      for (let j = 0; j < 3; j++) { idx.push(ix[k + j]); if (ao) ao.push(part.ao[k + j]); }
    }
    let next = P.length / 3;
    for (const [q, { runs, axis, start }] of cut) for (const [from, to] of runs) for (const k of q.tris) for (let j = 0; j < 3; j++) {
      const v = ix[k + j], p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], move = start.has(p.join()) ? from : to - 1; // along the hedge, from its own end
      pos.push(p[0] + axis[0] * move, p[1] + axis[1] * move, p[2] + axis[2] * move);
      idx.push(next++);
      if (ao) ao.push(part.ao[k + j]);
    }
    const positions = new Float32Array(P.length + pos.length);
    positions.set(P);
    positions.set(pos, P.length);
    return Object.assign({}, part, { positions, indices: next > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), ao: ao && new Uint8Array(ao) });
  }

  const reach = new WeakMap(); // model -> m from its origin to its farthest plant, 0 if it has none
  /** How far from landmark `rec` its plants stand, m. */
  function reachOf(rec) {
    const model = Rome.models.get(rec.modelId);
    if (!model || !model.L0) return 0;
    if (!reach.has(model)) {
      let r = 0;
      for (const part of model.L0) if (PLANT.test(part.key)) for (const q of piecesOf(part) || []) for (const x of [q.box[0], q.box[3]]) for (const z of [q.box[2], q.box[5]]) r = Math.max(r, Math.hypot(x, z));
      reach.set(model, r);
    }
    return reach.get(model);
  }

  /** The `parts` of the model of landmark `rec` without the plants in ground that was cleared. */
  function keep(rec, parts, plan) {
    const clear = plan && plan.cleared, r = clear ? reachOf(rec) : 0, [x, z] = rec.position;
    if (!r || !clear.touches(x - r, z - r, x + r, z + r)) return parts;
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
    return parts.map((part) => without(part, (px, pz) => clear.at(x + px * c - pz * s, z + px * s + pz * c) > 0));
  }

  /** The keys of the chunks that hold a landmark with plants within the box: they are drawn with the landmark, wherever they stand. */
  function chunksNear(plan, x0, z0, x1, z1) {
    const out = [];
    for (const rec of plan.records('landmarks')) {
      const p = rec.position;
      if (!Rome.schema.isPoint(p)) continue;
      const dx = Math.max(x0 - p[0], 0, p[0] - x1), dz = Math.max(z0 - p[1], 0, p[1] - z1);
      if (Math.hypot(dx, dz) < 400 && Math.hypot(dx, dz) <= reachOf(rec)) out.push(plan.chunkCol(p[0]) + ',' + plan.chunkRow(p[1]));
    }
    return out;
  }

  Rome.modelPlants = { keep, chunksNear, without, piecesOf };
})(window.Rome);
