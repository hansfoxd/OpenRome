/**
 * Street-edge fill, the finding half. Pure 2D, like roadnet.js: it
 * knows nothing of heights, kits or three.js. From every road sample a ray leaves the street's outer
 * edge on each side and stops at the first shape within REACH. Shapes are passed in by the caller
 * (world/edgefill.js): hosts (landmark cells, building footprints, squares) carry a `host`, blockers
 * (streets, junctions, waters, aqueducts, walls, gates, open ground records) do not.
 *
 *   runs     neighbouring samples on one side of an edge with the same host and widths within BREAK
 *            of each other, at least MIN_RUN long: { id, edge, side, host, samples, L, wMin, wMed, wMax,
 *            taper, startNode, endNode }. A sample is { i, u, x, z, ox, oz, tx, tz, w }: its point on
 *            the street's outer edge, the outward unit vector, the direction along the run (u grows
 *            that way) and the gap to the host.
 *   pockets  ground at a junction corner closed off by hosts and streets within REACH: free cells of
 *            CELL metres joined to the kerb return, POCKET_MIN to POCKET_MAX square metres:
 *            { id, node, legs, corner, out, cells: [[x0, z0], ...], cell, area, hosts }.
 */
(function (Rome) {
  'use strict';

  const REACH = 14; // farthest a host is looked for; beyond is an empty lot for the block generator
  const STEP = 0.25; // ray step
  const FIRST = 0.3; // first point tested beyond the street's outer edge
  const BREAK = 1.5; // widths that differ by this much end a run
  const MIN_RUN = 4; // shorter runs are dropped
  const CELL = 0.5; // pocket cells
  const POCKET_MIN = 12, POCKET_MAX = 200; // m2
  const BUCKET = 16;

  /** True when point (x, z) is inside ring (a list of [x, z]). */
  function inRing(ring, x, z) {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }

  /**
   * A lookup of shapes: `hit(x, z)` returns the shape there, a host before a blocker, or null.
   * A shape is { host, ring } or { host, rect: [x0, z0, x1, z1] }; host is null for a blocker.
   */
  function lookup(shapes) {
    const grid = new Map();
    for (const s of shapes) {
      let x0, z0, x1, z1;
      if (s.rect) [x0, z0, x1, z1] = s.rect;
      else {
        x0 = z0 = Infinity; x1 = z1 = -Infinity;
        for (const p of s.ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      }
      s.box = [x0, z0, x1, z1];
      for (let i = Math.floor(x0 / BUCKET); i <= Math.floor(x1 / BUCKET); i++) {
        for (let j = Math.floor(z0 / BUCKET); j <= Math.floor(z1 / BUCKET); j++) {
          const k = i + ',' + j;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(s);
        }
      }
    }
    return function hit(x, z) {
      const list = grid.get(Math.floor(x / BUCKET) + ',' + Math.floor(z / BUCKET));
      if (!list) return null;
      let blocker = null;
      for (const s of list) {
        const b = s.box;
        if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
        if (s.ring && !inRing(s.ring, x, z)) continue;
        if (s.host) return s;
        blocker = s;
      }
      return blocker;
    };
  }

  /** The gap from a sample's outer edge to the first shape, refined to 2 cm: { w, shape } or null. */
  function cast(hit, x, z, ox, oz) {
    for (let d = FIRST; d <= REACH + 1e-6; d += STEP) {
      const s = hit(x + ox * d, z + oz * d);
      if (!s) continue;
      let lo = Math.max(0, d - STEP), hi = d;
      if (d > FIRST) {
        while (hi - lo > 0.02) {
          const m = (lo + hi) / 2;
          if (hit(x + ox * m, z + oz * m) === s) hi = m; else lo = m;
        }
      } else hi = Math.min(hi, FIRST);
      return { w: d > FIRST ? hi : Math.min(d, hi), shape: s, seam: d <= FIRST };
    }
    return null;
  }

  function median(a) {
    const s = a.slice().sort((p, q) => p - q);
    return s[s.length >> 1];
  }

  /** @returns { runs, pockets } */
  function build(net, shapes) {
    const hit = lookup(shapes);
    const runs = [];
    const counts = new Map(); // street|side|host -> runs so far, for stable ids
    const close = (run) => {
      if (!run) return;
      const S = run.samples;
      run.L = S.length * Rome.roadnet.STEP;
      if (run.L < MIN_RUN) return;
      const ws = S.map((s) => s.w);
      run.wMin = Math.min(...ws);
      run.wMax = Math.max(...ws);
      run.wMed = median(ws);
      run.taper = (run.wMax - run.wMin) / run.L;
      const key = run.edge.record.id + '|' + run.side + '|' + run.host.id;
      const n = counts.get(key) || 0;
      counts.set(key, n + 1);
      run.id = run.edge.record.id + '.' + (run.side > 0 ? 'l' : 'r') + '.' + run.host.id + '.' + n;
      runs.push(run);
    };
    for (const edge of net.edges) {
      if (edge.unseen) continue; // nothing is built towards a route through a square
      const S = edge.samples;
      for (const side of [1, -1]) {
        let run = null;
        for (let i = 0; i < S.length; i++) {
          const s = S[i];
          const ox = s.nx * side, oz = s.nz * side;
          const x = s.x + ox * s.half, z = s.z + oz * s.half;
          const c = cast(hit, x, z, ox, oz);
          if (!c || !c.shape.host) { close(run); run = null; continue; }
          const host = c.shape.host;
          // u runs along the street's own direction on the left side and against it on the right,
          // so that seen from the street the host is always ahead and u grows to the right.
          const tx = s.tx * side, tz = s.tz * side;
          const sample = { i, x, z, ox, oz, tx, tz, w: c.w };
          if (run && run.host === host && Math.abs(run.samples[run.samples.length - 1].w - c.w) < BREAK) {
            run.samples.push(sample);
          } else {
            close(run);
            run = { edge, side, host, samples: [sample] };
          }
        }
        close(run);
      }
    }
    for (const run of runs) {
      // Right-side runs are walked in reverse, so u always grows with the run's own direction.
      if (run.side < 0) run.samples.reverse();
      let u = 0;
      run.samples.forEach((s, k) => {
        if (k) u += Math.hypot(s.x - run.samples[k - 1].x, s.z - run.samples[k - 1].z);
        s.u = u;
      });
      run.L = Math.max(run.L, u);
      const S = run.edge.samples;
      const first = run.samples[0].i, last = run.samples[run.samples.length - 1].i;
      const nodeAt = (i) => (i === 0 ? run.edge.from : i === S.length - 1 ? run.edge.to : null);
      run.startNode = nodeAt(first);
      run.endNode = nodeAt(last);
    }
    runs.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return { runs, pockets: pockets(net, hit) };
  }

  /** Junction pockets: the ground behind each kerb return, if hosts and streets close it off within REACH. */
  function pockets(net, hit) {
    const out = [];
    const r2 = REACH * REACH;
    net.nodes.forEach((node, n) => {
      if (!node.runs || !node.mouths || node.streets < 2) return;
      node.runs.forEach((run, k) => {
        if (run.pts.length < 3) return; // no corner (a straight run or a bulge)
        const corner = run.pts[run.pts.length >> 1];
        let ox = corner[0] - node.x, oz = corner[1] - node.z;
        const ol = Math.hypot(ox, oz) || 1;
        ox /= ol; oz /= ol;
        const seed = [corner[0] + ox * (run.foot + 0.6), corner[1] + oz * (run.foot + 0.6)];
        if (hit(seed[0], seed[1])) return;
        const key = (i, j) => i + ',' + j;
        const gi = Math.floor(seed[0] / CELL), gj = Math.floor(seed[1] / CELL);
        const seen = new Set([key(gi, gj)]);
        const stack = [[gi, gj]];
        const cells = [];
        const hosts = new Map();
        let open = false;
        while (stack.length && !open && cells.length * CELL * CELL <= POCKET_MAX) {
          const [i, j] = stack.pop();
          const cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL;
          if ((cx - corner[0]) ** 2 + (cz - corner[1]) ** 2 > r2) { open = true; break; }
          cells.push([i * CELL, j * CELL]);
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const ni = i + di, nj = j + dj, nk = key(ni, nj);
            if (seen.has(nk)) continue;
            seen.add(nk);
            const s = hit((ni + 0.5) * CELL, (nj + 0.5) * CELL);
            if (s) { if (s.host) hosts.set(s.host.id, s.host); continue; }
            stack.push([ni, nj]);
          }
        }
        const area = cells.length * CELL * CELL;
        if (open || stack.length || area < POCKET_MIN || area > POCKET_MAX || !hosts.size) return;
        out.push({ id: 'pocket.' + Math.round(node.x) + '_' + Math.round(node.z) + '.' + k, node, legs: node.streets,
          corner, out: [ox, oz], cells, cell: CELL, area, hosts: Array.from(hosts.values()) });
      });
    });
    return out;
  }

  Rome.edgefill = Object.assign(Rome.edgefill || {}, { build, inRing, REACH });
})(window.Rome);
