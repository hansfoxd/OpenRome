/**
 * Boats: draws the river traffic of world/boats.js. One instanced mesh per kind of boat, two
 * more for the gangs and ox teams on the towpath, one for all ropes and one for the wakes, so at most ten draw calls. There
 * are few boats, so every frame each is written out where it lies; the vertex shader does the small things: oars, sweeps
 * and poles, men swaying as they row, the mast that goes down, a load that shrinks as it is carried off, the rocking.
 *
 * Hulls are lofted in code from a few sections, everything on them is boxes and the men of render/vehicles.js, with no art
 * files. A boat faces +z with its waterline at y 0, 1 unit = 1 m; +x is its left hand.
 *
 * Rows (4 floats each): aAt x y z yaw; aDo stroke phase, work 0 to 1, mast lowered 0 to 1, share of the load aboard;
 * aLook wool, animal, load, scale; aMisc phase, rocking, lamp, lean of a hauling man. Per vertex: aCls colour class; aAnim (type, pivot y, pivot z,
 * pivot x); aLoadK as in vehicles.js; aRank (it is there while the share aboard is that much, 0 always; and which man it is).
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette, V = Rome.vehicleParts;

  const settings = {
    radius: 1500,     // metres to which boats are drawn
    people: 420,      // and the hauling gangs and ropes
    caps: [40, 24, 12, 24, 8, 12, 160, 40],
    ropes: 48,
    wakes: 110,
    mastAt: 2.6, mastTop: 7.6, // of the barge: metres forward of its middle, and its height over the water
  };

  const CLS = Object.assign({}, V.CLS, { pitch: 11, lamp: 12, net: 13 });
  const ANIM = Object.assign({}, V.ANIM, { oar: 4, sway: 5, sweep: 6, pole: 7, mast: 8 });
  const WOOLS = [1, 2, 6, 3, 0, 5, 9, 11, 15]; // the wools of working men's tunics (schema.js), as for the drivers of carts
  // Loads (as in world/boats.js): 1 sacks, 2 amphorae, 3 timber, 4 stone, 5 bricks, 6 barrels
  const LOADCOL = [P.crowdLoad, P.woolUndyed, P.terracotta, P.timber, P.travertine, P.brick, P.wood_weathered];

  // ---- building the parts -----------------------------------------------------------------------------------------
  class Builder extends V.Builder {
    constructor() { super(); this.rank = []; this.now = 0; this.man = 0; this.turn = null; this.lean = null; }

    _push(p, n, cls, an, lk) {
      if (this.lean && p[1] > this.lean[0] + 0.12) an = [ANIM.sway, this.lean[0], this.lean[1], 0];
      if (this.turn) { // a man who looks aft: half round about his own place
        const [x, z] = this.turn;
        p = [2 * x - p[0], p[1], 2 * z - p[2]]; n = [-n[0], n[1], -n[2]];
        if (an[0]) an = [an[0], an[1], 2 * z - an[2], an[3]];
      }
      super._push(p, n, cls, an, lk);
      this.rank.push(this.now, this.man);
    }

    /** Triangle a, b, c looking the way of `hint`. */
    tri(a, b, c, hint, cls, o) {
      let n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
      const l = Math.hypot(n[0], n[1], n[2]);
      if (l < 1e-6) return;
      n = n.map((q) => q / l);
      if (n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0) { [b, c] = [c, b]; n = n.map((q) => -q); }
      const an = o && o.anim ? [o.anim, o.py || 0, o.pz || 0, o.px || 0] : [0, 0, 0, 0];
      for (const v of [a, b, c]) this._push(v, n, cls, an, -1);
    }

    quad(a, b, c, d, hint, cls, o) { this.tri(a, b, c, hint, cls, o); this.tri(a, c, d, hint, cls, o); }

    /** A beam of square section w from a to b. o: { anim, px, py, pz }. */
    beam(a, b, w, cls, o) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, u = d.map((q) => q / l);
      let s = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [u[2], 0, -u[0]];
      const sl = Math.hypot(s[0], s[1], s[2]); s = s.map((q) => q / sl);
      const t = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]], h = w / 2;
      const c = (p, i, j) => [0, 1, 2].map((k) => p[k] + s[k] * i * h + t[k] * j * h), R = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      for (let i = 0; i < 4; i++) { const p = R[i], q = R[(i + 1) % 4]; this.quad(c(a, p[0], p[1]), c(b, p[0], p[1]), c(b, q[0], q[1]), c(a, q[0], q[1]), [0, 1, 2].map((k) => s[k] * (p[0] + q[0]) + t[k] * (p[1] + q[1])), cls, o); }
      for (const [p, sg] of [[a, -1], [b, 1]]) this.quad(c(p, 1, 1), c(p, -1, 1), c(p, -1, -1), c(p, 1, -1), u.map((q) => q * sg), cls, o);
    }

    /**
     * A hull lofted through `S`, sections from the stern to the bow: [z, half beam at the rim, half beam at the bottom, height of the
     * bottom, height of the rim]. Tarred up to `tar` over the water, bare wood above, a rubbing strake below the rim, and inside a
     * floor at `floor`.
     */
    hull(S, tar, floor, thick) {
      const at = (q, y) => { const f = Math.max(0, Math.min(1, (y - q[3]) / (q[4] - q[3] || 1))); return q[2] + (q[1] - q[2]) * Math.sqrt(f); }; // full below, upright at the rim
      for (let i = 0; i + 1 < S.length; i++) {
        const a = S[i], b = S[i + 1];
        for (const sx of [-1, 1]) {
          const ta = Math.min(a[4] - 0.24, Math.max(tar, a[3] + 0.1)), tb = Math.min(b[4] - 0.24, Math.max(tar, b[3] + 0.1));
          const rows = [[a[3], b[3]], [(a[3] * 2 + ta) / 3, (b[3] * 2 + tb) / 3], [ta, tb], [a[4] - 0.17, b[4] - 0.17], [a[4], b[4]]], cls = [CLS.pitch, CLS.pitch, CLS.timber, CLS.weathered];
          for (let r = 0; r < 4; r++) {
            const e = r === 3 ? 0.06 : 0, p = (q, y) => [sx * (at(q, y) + e), y, q[0]];
            this.quad(p(a, rows[r][0]), p(b, rows[r][1]), p(b, rows[r + 1][1]), p(a, rows[r + 1][0]), [sx, -0.2, 0], cls[r]);
          }
          const rim = (q, d) => [sx * Math.max(0.02, q[1] + 0.06 - d), q[4], q[0]], inn = (q) => [sx * Math.max(0.02, at(q, Math.max(floor, q[3])) - thick), Math.max(floor, q[3] + 0.05), q[0]];
          this.quad(rim(a, 0), rim(b, 0), rim(b, thick + 0.06), rim(a, thick + 0.06), [0, 1, 0], CLS.weathered);
          this.quad(rim(a, thick + 0.06), rim(b, thick + 0.06), inn(b), inn(a), [-sx, 0, 0], CLS.timber);
          this.quad([0, inn(a)[1], a[0]], [0, inn(b)[1], b[0]], inn(b), inn(a), [0, 1, 0], CLS.weathered);
          this.quad([0, a[3], a[0]], [0, b[3], b[0]], [sx * b[2], b[3], b[0]], [sx * a[2], a[3], a[0]], [0, -1, 0], CLS.pitch);
        }
      }
      for (const [q, d] of [[S[0], -1], [S[S.length - 1], 1]]) this.quad([-q[2], q[3], q[0]], [q[2], q[3], q[0]], [q[1], q[4], q[0]], [-q[1], q[4], q[0]], [0, 0, d], CLS.timber);
    }

    /** A man at (x, y, z), standing or `seated`, looking forward or `aft`; `row`: he sways with the oars; `rank`: he is aboard while the load is. */
    hand(x, y, z, o) {
      o = o || {};
      this.man += 1;
      this.now = o.rank || 0;
      if (o.aft) this.turn = [x, z];
      if (o.row) this.lean = [y + 0.24, z];
      this.person(x, y, z, !!o.seated, { stola: o.stola });
      this.turn = this.lean = null; this.now = 0;
    }

    /** A standing man whose legs are still (person() lets them walk). */
    stand(x, y, z, o) {
      const from = this.anim.length;
      this.hand(x, y, z, o);
      for (let i = from; i < this.anim.length; i += 4) if (this.anim[i] === ANIM.legA || this.anim[i] === ANIM.legB) this.anim[i] = 0;
    }

    /** A pair of oars whose rower sits at z; the rim there is at (hw, y). */
    oars(z, hw, y, len) {
      for (const s of [-1, 1]) {
        const o = { anim: ANIM.oar, px: s * hw, py: y, pz: z }, out = hw + len * 0.72, low = -0.22;
        this.beam([s * hw * 0.25, y + 0.2, z], [s * out, low, z], 0.07, CLS.weathered, o);
        this.quad([s * (out - 0.5), low + 0.25, z], [s * (out + 0.25), low - 0.1, z], [s * (out + 0.25), low - 0.32, z], [s * (out - 0.5), low - 0.02, z], [0, 0, 1], CLS.timber, o);
        this.quad([s * (out - 0.5), low + 0.25, z], [s * (out + 0.25), low - 0.1, z], [s * (out + 0.25), low - 0.32, z], [s * (out - 0.5), low - 0.02, z], [0, 0, -1], CLS.timber, o);
      }
    }

    /** A long steering sweep from the hands at a to its blade at b, over a pivot. */
    sweep(a, b, pz, py) {
      const o = { anim: ANIM.sweep, px: a[0], py, pz };
      this.beam(a, b, 0.09, CLS.weathered, o);
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), u = d.map((q) => q / l), e = [0, 1, 2].map((k) => b[k] - u[k] * 1.1);
      for (const s of [1, -1]) this.quad([e[0], e[1] + 0.2, e[2]], [b[0], b[1] + 0.22, b[2]], [b[0], b[1] - 0.22, b[2]], [e[0], e[1] - 0.2, e[2]], [s, 0, 0], CLS.timber, o);
    }

    /** Cargo of the given kinds on the floor y between z0 and z1, hx either side of the middle, each piece with its rank. */
    cargo(kinds, y, z0, z1, hx) {
      const len = z1 - z0, fill = (n, draw) => { for (let i = 0; i < n; i++) { this.now = (i + 1) / n; draw(i); } this.now = 0; };
      const grid = (load, w, d, h, layers, cls, gap) => {
        const nx = Math.max(1, Math.floor((2 * hx) / (w + gap))), nz = Math.max(1, Math.floor(len / (d + gap)));
        fill(nx * nz * layers, (i) => {
          const l = Math.floor(i / (nx * nz)), k = i % (nx * nz), ix = k % nx, iz = Math.floor(k / nx), in1 = l * 0.12;
          this.box((ix - (nx - 1) / 2) * (w + gap) * (1 - in1), y + h * (l + 0.5), (z0 + z1) / 2 + (iz - (nz - 1) / 2) * (d + gap) * (1 - in1 * 0.6), w, h, d, cls, { load });
        });
      };
      for (const k of kinds) {
        if (k === 1) grid(1, 0.62, 0.95, 0.36, 2, CLS.load, 0.17);
        else if (k === 2) grid(2, 0.42, 0.42, 0.85, 1, CLS.load, 0.2);
        else if (k === 3) fill(8, (i) => this.box(((i % 4) - 1.5) * hx * 0.48, y + 0.16 + Math.floor(i / 4) * 0.31, (z0 + z1) / 2, hx * 0.44, 0.3, len * (0.86 + (i % 3) * 0.06), CLS.load, { load: 3 }));
        else if (k === 4) grid(4, hx * 0.9, 1.5, 0.75, 1, CLS.load, 0.25);
        else if (k === 5) grid(5, hx * 0.62, 1.05, 0.42, 2, CLS.load, 0.05);
        else if (k === 6) grid(6, 0.85, 1.15, 0.8, 1, CLS.load, 0.16);
      }
    }

    done() { return Object.assign(this.finish(), { rank: new Float32Array(this.rank) }); }
  }

  /** The kinds, in the order of world/boats.js, then a hauling man and a yoke of oxen. */
  const KINDS = [
    { name: 'codicaria', build(b) { // the barge of the lower river: round in the hull, a tall curled sternpost, the mast well forward for the tow rope
      b.hull([[-8.3, 0.35, 0.05, 1.0, 2.35], [-7.4, 1.55, 0.6, -0.15, 1.95], [-5.4, 2.3, 1.6, -0.75, 1.4], [-2, 2.55, 2.0, -0.9, 1.1], [2, 2.55, 2.0, -0.9, 1.1], [5.4, 2.25, 1.5, -0.75, 1.3], [7.4, 1.3, 0.5, -0.2, 1.75], [8.4, 0.3, 0.05, 0.8, 2.3]], 0.35, 0.5, 0.14);
      b.beam([0, 2.1, -8.2], [0, 3.3, -8.9], 0.3, CLS.weathered); b.beam([0, 3.2, -8.9], [0, 4.0, -8.5], 0.24, CLS.weathered); b.beam([0, 3.95, -8.55], [0, 3.8, -7.95], 0.2, CLS.curtain); // the sternpost
      b.beam([0, 1.9, 8.3], [0, 2.75, 8.75], 0.24, CLS.weathered);
      b.box(0, 1.2, -6.9, 2.5, 0.12, 1.5, CLS.timber); // the helmsman's deck, the cabin before it
      b.box(0, 1.35, -4.9, 2.7, 1.7, 2.3, CLS.timber); b.box(0, 2.26, -4.9, 3.0, 0.12, 2.6, CLS.canvas); b.box(0, 2.36, -4.9, 1.8, 0.1, 2.6, CLS.canvas);
      b.box(0, 1.35, -3.73, 0.8, 1.25, 0.06, CLS.dark); for (const s of [-1, 1]) b.box(s * 1.36, 1.6, -4.9, 0.05, 0.4, 0.6, CLS.dark);
      for (const s of [-1, 1]) { // rim of the hold, and the two steering oars
        b.box(s * 1.75, 0.68, -0.7, 0.14, 0.4, 5.6, CLS.weathered);
        b.beam([s * 1.7, 2.7, -6.6], [s * 2.45, -0.75, -8.0], 0.12, CLS.weathered); b.box(s * 2.4, -0.35, -7.9, 0.08, 1.1, 0.55, CLS.timber, { rx: -0.35 });
        b.box(s * 2.0, 1.85, -7.0, 0.9, 0.14, 0.2, CLS.weathered);
      }
      for (const z of [-3.5, 2.1]) b.box(0, 0.68, z, 3.64, 0.4, 0.14, CLS.weathered);
      const m = { anim: ANIM.mast, py: 0.9, pz: settings.mastAt };
      b.beam([0, 0.55, settings.mastAt], [0, settings.mastTop + 0.35, settings.mastAt], 0.24, CLS.timber, m); // the towing mast, cleats up it to climb by
      for (let y = 2; y < 7; y += 0.8) b.box(0, y, settings.mastAt, 0.5, 0.07, 0.1, CLS.weathered, { anim: ANIM.mast, py: 0.9, pz: settings.mastAt });
      b.box(0, settings.mastTop, settings.mastAt, 0.34, 0.24, 0.34, CLS.iron, { anim: ANIM.mast, py: 0.9, pz: settings.mastAt });
      b.box(0, 0.78, settings.mastAt, 1.3, 0.5, 0.5, CLS.weathered);
      b.cargo([1, 2, 4, 5], 0.52, -3.3, 1.9, 1.6);
      b.stand(0.4, 1.26, -7.0);
      for (const s of [-1, 1]) { b.stand(s * 1.35, 0.52, 4.6 - s * 0.7); b.beam([s * 1.75, 3.6, 5.0 - s * 0.7], [s * 2.55, -1.6, 3.6 - s * 0.7], 0.07, CLS.weathered, { anim: ANIM.pole, px: s * 1.9, py: 1.9, pz: 4.6 - s * 0.7 }); }
      b.box(0.9, 2.9, -8.0, 0.2, 0.28, 0.2, CLS.lamp); b.box(0.9, 2.3, -8.0, 0.06, 1.2, 0.06, CLS.dark);
    } },
    { name: 'freighter', build(b) { // flat-bottomed, square ends that rise from the water
      b.hull([[-6, 1.0, 0.75, 0.35, 0.95], [-4.9, 1.28, 1.0, -0.2, 0.75], [-3, 1.5, 1.25, -0.42, 0.65], [3, 1.5, 1.25, -0.42, 0.65], [4.9, 1.25, 0.95, -0.2, 0.75], [6, 0.9, 0.65, 0.4, 1.0]], 0.15, 0.08, 0.1);
      for (const z of [1.1, 2.7, 4.1]) b.box(0, 0.42, z, 2.7, 0.09, 0.32, CLS.weathered);
      for (const z of [2.7, 4.1]) { b.hand(-0.02, 0.44, z, { seated: true, aft: true, row: true }); b.oars(z - 0.5, 1.42, 0.7, 3.2); }
      b.cargo([1, 3, 4, 6], 0.1, -3.9, 0.7, 1.15);
      b.stand(0.1, 0.36, -4.9); b.box(0, 0.3, -4.95, 2.1, 0.1, 1.1, CLS.weathered);
      b.sweep([0.35, 1.5, -4.6], [0.1, -0.35, -8.6], -5.9, 1.0);
      b.box(0.6, 1.35, -5.8, 0.2, 0.26, 0.2, CLS.lamp); b.box(0.6, 1.05, -5.8, 0.05, 0.5, 0.05, CLS.dark);
    } },
    { name: 'raft', build(b) { // tree trunks lashed under cross poles, taken apart from the outside in
      const n = 11;
      for (let i = 0; i < n; i++) {
        const j = i % 2 ? (n - 1) / 2 + (i + 1) / 2 : (n - 1) / 2 - i / 2, l = 14 + ((i * 37) % 10) / 5, r = 0.19 + ((i * 13) % 5) / 90;
        b.now = 0.12 + (0.86 * (i + 1)) / n;
        b.beam([(j - (n - 1) / 2) * 0.43, 0.04, -l / 2 + ((i * 7) % 5) / 6], [(j - (n - 1) / 2) * 0.43, 0.04, l / 2 + ((i * 7) % 5) / 6], r * 2, i % 3 ? CLS.weathered : CLS.timber);
      }
      b.now = 0.5; for (const z of [-5.2, -0.3, 5]) b.beam([-2.3, 0.28, z], [2.3, 0.28, z], 0.14, CLS.timber);
      for (const [z, w] of [[-4.2, 0.9], [-4.2, 0.6]]) { b.beam([-w, 0.3, z], [0, 1.5, z], 0.07, CLS.timber); b.beam([w, 0.3, z + 2], [0, 1.5, z + 2], 0.07, CLS.timber); }
      for (const s of [-1, 1]) { b.quad([0, 1.52, -4.3], [0, 1.52, -2.1], [s * 1.05, 0.3, -2.1], [s * 1.05, 0.3, -4.3], [s, 0.8, 0], CLS.canvas); b.quad([0, 1.5, -4.3], [0, 1.5, -2.1], [s * 1.03, 0.28, -2.1], [s * 1.03, 0.28, -4.3], [-s, -0.8, 0], CLS.canvas); }
      b.now = 0.35;
      b.sweep([0.3, 1.35, -5.2], [0.2, -0.3, -9.6], -7, 0.75); b.sweep([-0.3, 1.35, 5.4], [-0.2, -0.3, 9.8], 7.2, 0.75);
      b.stand(0.45, 0.3, -5.5, { rank: 0.35 }); b.stand(-0.45, 0.3, 5.6, { rank: 0.35, aft: true });
      b.stand(0.45, 0.3, 1.2, { rank: 0.28 }); // the last man goes ashore before the trunk he stands on, of rank 0.276
    } },
    { name: 'skiff', build(b) { // a light boat with one rower
      b.hull([[-3.2, 0.5, 0.25, 0.2, 0.75], [-2.2, 0.8, 0.5, -0.12, 0.55], [0, 0.9, 0.6, -0.2, 0.46], [1.9, 0.72, 0.42, -0.14, 0.56], [2.7, 0.4, 0.15, 0.05, 0.72], [3.2, 0.08, 0.03, 0.35, 0.92]], 0.1, 0.05, 0.06);
      for (const z of [-2.1, -0.9, 0.75]) b.box(0, 0.32, z, 1.4, 0.06, 0.28, CLS.weathered);
      b.hand(0, 0.34, 0.75, { seated: true, aft: true, row: true }); b.oars(0.25, 0.86, 0.52, 2.5);
      b.hand(0.02, 0.34, -2.1, { seated: true, rank: 0.3 }); b.hand(-0.3, 0.34, -0.95, { seated: true, rank: 0.6 }); b.hand(0.32, 0.34, -0.95, { seated: true, rank: 0.95, stola: true });
      b.box(0, 0.26, 1.9, 0.5, 0.36, 0.6, CLS.load, { load: 1 });
      b.box(0, 1.15, 2.8, 0.16, 0.22, 0.16, CLS.lamp); b.box(0, 0.85, 2.8, 0.05, 0.5, 0.05, CLS.dark);
    } },
    { name: 'ferry', build(b) { // a long punt with benches, worked by a man with a sweep at the stern
      b.hull([[-4.2, 0.7, 0.55, 0.25, 0.7], [-3, 1.0, 0.8, -0.18, 0.5], [0, 1.1, 0.9, -0.25, 0.45], [3, 1.0, 0.8, -0.18, 0.5], [4.2, 0.65, 0.5, 0.3, 0.75]], 0.08, 0.05, 0.07);
      for (const z of [-1.3, 0, 1.3, 2.5]) b.box(0, 0.32, z, 1.8, 0.06, 0.3, CLS.weathered);
      [[-0.45, -1.3], [0.4, 0], [-0.4, 1.3], [0.45, 1.3], [0, 2.5]].forEach(([x, z], i) => b.hand(x, 0.34, z, { seated: true, rank: (i + 1) / 5 - 0.05, stola: i === 2 }));
      b.stand(0, 0.12, -2.9); b.sweep([0.3, 1.25, -2.6], [0.1, -0.35, -6.6], -4.1, 0.75);
      b.box(-0.5, 1.15, -3.9, 0.18, 0.24, 0.18, CLS.lamp); b.box(-0.5, 0.85, -3.9, 0.05, 0.5, 0.05, CLS.dark);
    } },
    { name: 'fisher', build(b) { // five metres, with a well for the catch, as the one found at Fiumicino
      b.hull([[-2.5, 0.45, 0.25, 0.1, 0.62], [-1.5, 0.7, 0.45, -0.12, 0.45], [0.3, 0.75, 0.5, -0.18, 0.4], [1.7, 0.5, 0.25, -0.05, 0.52], [2.5, 0.08, 0.03, 0.25, 0.8]], 0.08, 0.05, 0.05);
      b.box(0, 0.26, -0.1, 1.15, 0.34, 0.9, CLS.timber); b.box(0, 0.44, -0.1, 0.8, 0.03, 0.6, CLS.dark);
      b.box(0, 0.32, 0.95, 1.1, 0.06, 0.26, CLS.weathered); b.hand(0, 0.34, 0.95, { seated: true, aft: true, row: true }); b.oars(0.5, 0.68, 0.45, 2.1);
      b.stand(0.05, 0.1, -1.5, { aft: true });
      for (const [x, z, w] of [[0, -2.1, 0.5], [0.12, -2.0, 0.36]]) b.box(x, 0.36 + (w < 0.4 ? 0.12 : 0), z, w, 0.16, w * 0.9, CLS.net);
      b.beam([-0.2, 1.05, -1.9], [-0.35, 0.02, -4.2], 0.035, CLS.net); b.beam([0.3, 1.05, -1.9], [0.55, 0.02, -4.4], 0.035, CLS.net); // the net's lines over the stern
      b.box(0, 1.2, 2.35, 0.26, 0.24, 0.26, CLS.lamp); b.box(0, 0.9, 2.35, 0.05, 0.5, 0.05, CLS.iron); // a fire basket for the night
    } },
    { name: 'hauler', build(b) { b.hand(0, 0, 0); b.beam([0.2, 1.38, 0.13], [-0.18, 1.0, -0.12], 0.1, CLS.net); } },
    { name: 'oxen', build(b) {
      b.animal(-0.42, 0, true); b.animal(0.42, 0, true); b.box(0, 1.42, 0.95, 1.5, 0.12, 0.14, CLS.weathered);
      b.beam([0, 1.3, 0.9], [0, 1.1, -1.6], 0.06, CLS.net); b.hand(1.25, 0, 0.2); b.beam([1.5, 1.1, 0.4], [1.2, 1.9, 1.7], 0.035, CLS.weathered);
    } },
  ];

  // ---- shader code ---------------------------------------------------------------------------------------------------
  const GLSL = `
    uniform float uTime;
    uniform vec3 uCol[14]; uniform vec3 uAnimal[3]; uniform vec3 uLoad[7]; uniform vec3 uTunic[9];
    attribute float aCls; attribute vec4 aAnim; attribute float aLoadK; attribute vec2 aRank;
    attribute vec4 aAt; attribute vec4 aDo; attribute vec4 aLook; attribute vec4 aMisc;
    varying float vGlow;
    vec3 boatColour() {
      int c = int(aCls + 0.5);
      if (c == 5) return uAnimal[int(aLook.y + 0.5)];
      if (c == 8) return uTunic[int(mod(aLook.x + aRank.y * 5.0, 9.0) + 0.01)];
      if (c == 9) return uLoad[int(aLoadK + 0.5)];
      if (c == 12 && aMisc.z < 0.01) return uCol[2]; // a lamp that is not lit
      return uCol[c] * (c == 0 || c == 1 ? aLook.w : 1.0);
    }
    vec3 aboutX(vec3 p, float y, float z, float a) { float c = cos(a), s = sin(a); vec3 q = p - vec3(0.0, y, z); return vec3(p.x, y + q.y * c - q.z * s, z + q.y * s + q.z * c); }
    vec3 aboutY(vec3 p, float x, float z, float a) { float c = cos(a), s = sin(a); vec2 q = p.xz - vec2(x, z); return vec3(x + q.x * c - q.y * s, p.y, z + q.x * s + q.y * c); }
    vec3 boatPose(vec3 p) {
      if (aLoadK > -0.5 && abs(aLoadK - aLook.z) > 0.5) return vec3(0.0);
      if (aLoadK < -1.5 && abs(-2.0 - aLoadK - mod(floor(aLook.x) + aRank.y * 3.0, 4.0)) > 0.5) return vec3(0.0);
      if (aRank.x > aDo.w + 0.001) return vec3(0.0);
      int t = int(aAnim.x + 0.5);
      float w = aDo.y, th = aDo.x;
      if (t == 2 || t == 3) p = aboutX(p, aAnim.y, aAnim.z, (t == 2 ? 1.0 : -1.0) * sin(th * 2.6 + aMisc.x) * 0.5 * w);
      else if (t == 4) { // an oar: forward, down into the water, back, up; at rest it trails along the side
        float side = sign(aAnim.w), lift = mix(0.22, 0.24 * smoothstep(-0.25, 0.25, -sin(th)), w), out1 = (p.x - aAnim.w) * side;
        p.y += out1 * lift;
        p = aboutY(p, aAnim.w, aAnim.z, side * mix(-1.25, 0.5 * cos(th), w));
      }
      else if (t == 5) p = aboutX(p, aAnim.y, aAnim.z, -0.24 * cos(th) * w);
      else if (t == 6) p = aboutY(p, aAnim.w, aAnim.z, 0.2 * sin(th) * w + 0.05 * sin(uTime * 0.4 + aMisc.x));
      else if (t == 7) p = aboutX(p, aAnim.y, aAnim.z, 0.32 * sin(th) * w) + vec3(0.0, mix(1.3, 0.35 * cos(th), w), 0.0);
      else if (t == 8) p = aboutX(p, aAnim.y, aAnim.z, -1.42 * aDo.z);
      return aMisc.w != 0.0 ? aboutX(p, 0.9, 0.0, aMisc.w * smoothstep(0.7, 1.0, p.y)) : p; // a man leaning into the rope
    }
    vec3 boatWorld(vec3 p) {
      float k = aMisc.y, r = sin(uTime * 0.9 + aMisc.x) * 0.013 * k, q = sin(uTime * 0.7 + aMisc.x * 1.7) * 0.006 * k;
      p.y += p.x * r + p.z * q + sin(uTime * 1.1 + aMisc.x * 2.3) * 0.025 * k;
      p.x -= p.y * r;
      float s = sin(aAt.w), c = cos(aAt.w);
      return aAt.xyz + vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
    }`;

  function uniforms() {
    const v = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); }, W = Rome.crowdPalette.WOOL;
    const pitch = v(P.hairDark).lerp(v(P.wood_weathered), 0.12);
    return {
      uTime: Rome.textures.time,
      uCol: { value: [P.timber, P.wood_weathered, P.cartIron, P.woolUndyed, P.woolRed, P.oxHide, P.hairDark, P.skinMid, P.woolBrown, P.crowdLoad, P.woolWhite].map(v).concat([pitch, v(P.lampGlow), v(P.hemp)]) },
      uAnimal: { value: [P.oxHide, P.muleBay, P.muleGrey].map(v) },
      uLoad: { value: LOADCOL.map(v) },
      uTunic: { value: WOOLS.map((i) => v(W[i])) },
    };
  }

  function rows(g, cap, names) {
    const out = {};
    for (const name of names) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      out[name] = a;
    }
    return out;
  }

  const ROPE = `
    attribute vec4 aFrom; attribute vec4 aTo;
    #include <fog_pars_vertex>
    void main() {
      float u = position.z;
      vec3 p = mix(aFrom.xyz, aTo.xyz, u);
      p.y -= aFrom.w * 4.0 * u * (1.0 - u);
      vec3 d = normalize(aTo.xyz - aFrom.xyz), s = normalize(cross(d, vec3(0.0, 1.0, 0.0))), t = cross(s, d);
      float w = max(0.035, distance(p, cameraPosition) * 0.0007); // never thinner than about a pixel
      vec3 transformed = p + (s * position.x + t * position.y) * w;
      vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`;
  const FLAT = `
    uniform vec3 uColor;
    #include <fog_pars_fragment>
    void main() {
      gl_FragColor = vec4(uColor * uSkyLight, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
  // The wake: two lines of broken water that spread from the bow, and a churned strip behind the stern.
  const WAKE_VERTEX = `
    attribute vec4 aAt; attribute vec4 aHull; // length, beam, strength, phase
    varying vec2 vP; varying vec4 vHull;
    #include <fog_pars_vertex>
    void main() {
      float back = position.z * aHull.x * 3.2, w = aHull.y * 0.7 + back * 0.36;
      vP = vec2(position.x * w, back); vHull = aHull;
      vec2 q = vec2(vP.x, aHull.x * 0.46 - back);
      float s = sin(aAt.w), c = cos(aAt.w);
      vec3 transformed = aAt.xyz + vec3(q.x * c + q.y * s, 0.05, -q.x * s + q.y * c);
      vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`;
  const WAKE_FRAGMENT = `
    uniform float uTime; uniform vec3 uColor;
    varying vec2 vP; varying vec4 vHull;
    #include <fog_pars_fragment>
    float wkHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float wkNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wkHash(i), wkHash(i + vec2(1.0, 0.0)), f.x), mix(wkHash(i + vec2(0.0, 1.0)), wkHash(i + vec2(1.0, 1.0)), f.x), f.y); }
    void main() {
      float x = abs(vP.x), back = vP.y, L = vHull.x, half1 = vHull.y * 0.5, far = 1.0 - back / (L * 3.2);
      float n = wkNoise(vec2(vP.x * 1.7, back * 0.9 - uTime * 1.2) + vHull.w * 9.0), m = wkNoise(vec2(vP.x * 4.1, back * 2.6 - uTime * 2.1) + vHull.w * 5.0);
      float arm = x - (half1 * 0.55 + back * 0.23), wide = 0.1 + back * 0.018;
      float a = exp(-arm * arm / (wide * wide)) * (0.35 + 0.65 * n);
      float stern = smoothstep(L * 0.85, L * 0.95, back) * exp(-x * x / (half1 * half1 * 0.8)) * smoothstep(0.35, 0.8, 0.5 * n + 0.5 * m) * 0.9;
      float alpha = (a * 0.38 + stern * 0.6) * far * far * vHull.z;
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(uColor * uSkyLight, min(alpha, 0.75));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;

  // ---- the class -------------------------------------------------------------------------------------------------------
  class Boats {
    /** `river`: the traffic, a Rome.boats.River. */
    constructor(river, terrain) {
      this.river = river;
      this.terrain = terrain;
      this.reach = 1;
      this.stats = { boats: 0, people: 0 };
      this.group = new THREE.Group();
      this.group.userData.noFarShadow = true;
      const u = uniforms();
      this.kinds = KINDS.map((k, i) => this._kind(k, u, settings.caps[i]));
      this._ropes(u); this._wakes(u);
      for (const k of this.kinds) this.group.add(k.mesh);
      this.group.add(this.rope.mesh, this.wake.mesh);
    }

    setQuality(pop, reach) { this.reach = reach; }

    _kind(kind, u, cap) {
      const b = new Builder();
      kind.build(b);
      const f = b.done(), g = new THREE.InstancedBufferGeometry();
      for (const [name, list, size] of [['position', f.pos, 3], ['normal', f.nrm, 3], ['color', new Float32Array(f.count * 3), 3], ['aCls', f.cls, 1], ['aAnim', f.anim, 4], ['aLoadK', f.loadK, 1], ['aRank', f.rank, 2]]) g.setAttribute(name, new THREE.BufferAttribute(list, size));
      const attrs = rows(g, cap, ['aAt', 'aDo', 'aLook', 'aMisc']);
      g.instanceCount = 0;
      const common = `#include <common>\n${GLSL}`, place = 'vGlow = abs(aCls - 12.0) < 0.5 ? aMisc.z : 0.0;\n vec3 transformed = boatWorld(boatPose(position));';
      const material = new THREE.MeshLambertMaterial({ vertexColors: true });
      material.customProgramCacheKey = () => 'rome-boat';
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, u);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', common)
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
            objectNormal = vec3(objectNormal.x * cos(aAt.w) + objectNormal.z * sin(aAt.w), objectNormal.y, -objectNormal.x * sin(aAt.w) + objectNormal.z * cos(aAt.w));`)
          .replace('#include <begin_vertex>', place)
          .replace('#include <color_vertex>', '#include <color_vertex>\n vColor = vec4(boatColour(), 1.0);');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n varying float vGlow;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vGlow * 6.0;');
      };
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      depth.customProgramCacheKey = () => 'rome-boat-depth';
      depth.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, u);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', common).replace('#include <begin_vertex>', place);
      };
      const mesh = new THREE.Mesh(g, material);
      mesh.customDepthMaterial = depth;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.userData.castShadow = true;
      return { name: kind.name, mesh, geometry: g, attrs, cap, n: 0, triangles: f.count / 3 };
    }

    _extra(g, material, shadow) {
      const mesh = new THREE.Mesh(g, material);
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.userData.castShadow = shadow;
      return mesh;
    }

    _ropes(u) {
      const g = new THREE.InstancedBufferGeometry(), pos = [], ring = [[1, 0], [-0.5, 0.87], [-0.5, -0.87]], N = 10;
      for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) {
        const a = ring[k], b = ring[(k + 1) % 3], z0 = i / N, z1 = (i + 1) / N;
        pos.push(a[0], a[1], z0, b[0], b[1], z0, b[0], b[1], z1, a[0], a[1], z0, b[0], b[1], z1, a[0], a[1], z1);
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const attrs = rows(g, settings.ropes, ['aFrom', 'aTo']);
      g.instanceCount = 0;
      const material = new THREE.ShaderMaterial({ vertexShader: ROPE, fragmentShader: FLAT, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: u.uCol.value[13].clone().multiplyScalar(0.55) } }]), fog: true, side: THREE.DoubleSide });
      this.rope = { mesh: this._extra(g, material, false), geometry: g, attrs, cap: settings.ropes, n: 0 };
    }

    _wakes(u) {
      const g = new THREE.InstancedBufferGeometry(), pos = [], N = 6;
      for (let i = 0; i < N; i++) for (const [a, b] of [[-1, 0], [0, 1]]) { const z0 = i / N, z1 = (i + 1) / N; pos.push(a, 0, z0, b, 0, z0, b, 0, z1, a, 0, z0, b, 0, z1, a, 0, z1); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const attrs = rows(g, settings.wakes, ['aAt', 'aHull']);
      g.instanceCount = 0;
      const material = new THREE.ShaderMaterial({ vertexShader: WAKE_VERTEX, fragmentShader: WAKE_FRAGMENT, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Vector3(0.62, 0.68, 0.66) } }]), fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      material.uniforms.uTime = u.uTime;
      this.wake = { mesh: this._extra(g, material, false), geometry: g, attrs, cap: settings.wakes, n: 0 };
    }

    _row(T, values) {
      if (T.n >= T.cap) return false;
      const o = T.n++ * 4;
      let i = 0;
      for (const name in T.attrs) T.attrs[name].array.set(values[i++], o);
      return true;
    }

    /** One hauling gang: men in file or two yokes of oxen, from the last (nearest the boat) forward. Returns the ends of the rope along them. */
    _gang(g, cam, far) {
      const N = this.river.net, S = Rome.boats.settings.team, away = g.rest > 0 || g.moving === undefined, step = g.oxen ? 3.6 : S.gap, n = g.oxen ? 2 : S.men;
      const home = this.river.gangs.includes(g), dir = home && g.rest <= 0 ? 1 : -1, out = [];
      for (let i = 0; i < n; i++) {
        const s = home && g.rest <= 0 ? g.s - (n - 1 - i) * step * 1.3 : g.s - i * step; // walking home they turn about
        if (s > N.axes[0].L || s < 0) continue;
        const p = Rome.river.pathAt(N, g.side, s, (i % 2 ? 0.28 : -0.28) * (g.oxen ? 0 : 1)), y = this.terrain.meshHeightAt(p[0], p[1]) + Rome.river.D.path.lift;
        if (!this._seen(p[0], y, p[1], cam, far)) continue;
        out.push([p[0], y + (g.oxen ? 1.15 : 1.15), p[1]]);
        const yaw = Math.atan2(p[2] * dir, p[3] * dir), at = [p[0], y, p[1], yaw], moving = g.moving ? 1 : 0;
        this._row(this.kinds[g.oxen ? 7 : 6], [at, [g.walked, moving, 0, 1], [(g.seed * 3 + i * 5) % 9, 0, 0, 1], [i * 1.9, 0, 0, g.oxen || home ? 0 : 0.42 * moving + 0.08]]);
      }
      return away ? [] : out;
    }

    _seen(x, y, z, cam, far) { const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, d = dx * dx + dy * dy + dz * dz; return d < far * far && (d < 4e4 || this.river.plan.built(x, z)); }

    frame(camera) {
      const R = this.river, cam = camera.position, far = settings.radius * Math.max(0.5, this.reach), near = settings.people * Math.max(0.5, this.reach);
      if (!R.net.axes.length) return;
      const y = R.net.surface, stream = Rome.boats.settings.stream, glow = Rome.atmosphere && Rome.atmosphere.uniforms && Rome.atmosphere.uniforms.uLamp ? Rome.atmosphere.uniforms.uLamp.value : 0;
      for (const k of this.kinds) k.n = 0;
      this.rope.n = this.wake.n = 0;
      for (const b of R.boats) {
        if (!b.on || !this._seen(b.x, y, b.z, cam, far)) continue;
        const big = b.name === 'codicaria';
        this._row(this.kinds[b.kind], [[b.x, y, b.z, b.yaw], [b.stroke, b.work, b.mast, b.fill], [b.tunic, 0, b.load, b.tone], [b.phase, big || b.kind === 2 ? 0.6 : 2.2, b.lamp ? Math.max(0.3, glow) : 0, 0]]);
        // the water runs past a hull at its speed over the ground less the stream's: hauled boats throw a wave, drifting ones hardly any
        const t = R.net.axes[b.k].at(b.s, 0), wx = b.vx - t[2] * stream, wz = b.vz - t[3] * stream, fast = Math.abs(wx * Math.sin(b.yaw) + wz * Math.cos(b.yaw));
        const wave = Math.min(1, Math.max(0, (fast - 0.25) / 1.4)) * (b.kind === 2 ? 0.4 : 1) * (b.state === 'moor' ? 0.35 : 1);
        if (wave > 0.03) this._row(this.wake, [[b.x, y, b.z, b.yaw], [b.L, b.B, wave, b.phase]]);
        if (b.gang) {
          const file = this._gang(b.gang, cam, near);
          if (file.length) {
            const m = settings.mastAt, x = b.x + Math.sin(b.yaw) * m, z = b.z + Math.cos(b.yaw) * m, last = file[file.length - 1];
            this._row(this.rope, [[x, y + settings.mastTop, z, b.v > 0.1 ? 0.7 : 1.8], [...file[0], 0]]);
            if (file.length > 1) this._row(this.rope, [[...file[0], 0.05], [...last, 0]]);
          }
        }
      }
      for (const g of R.gangs) this._gang(g, cam, near);
      for (const T of this.kinds.concat(this.rope, this.wake)) {
        for (const name in T.attrs) if (T.n) T.attrs[name].needsUpdate = true;
        T.geometry.instanceCount = T.n;
      }
      this.stats.boats = this.kinds.slice(0, 6).reduce((a, k) => a + k.n, 0); this.stats.people = this.kinds[6].n;
    }
  }

  Rome.Boats = Boats;
  Rome.boatSettings = settings;
})(window.Rome);
