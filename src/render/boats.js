/**
 * Boats: draws the river traffic of world/boats.js, the gangplanks, piles, cranes and sledges of world/unloading.js, and the fishermen of world/fishing.js. One instanced mesh per kind of boat, two
 * more for the gangs and ox teams on the towpath, four for the quays, four for the fishing, one for all ropes and one for the wakes, so at most eighteen draw calls. There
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
    caps: [40, 24, 12, 24, 8, 12, 200, 40, 60, 16, 60, 16, 24, 24, 24, 16],
    ropes: 72,
    quay: 300,        // and what lies on the quays
    wakes: 110,
    mastAt: 2.6, mastTop: 7.6, // of the barge: metres forward of its middle, and its height over the water
  };

  /**
   * Metres round its place within which each thing lies, for leaving out what a picture does not show: a crane with its arm and
   * what hangs from it down to a boat, a pile or a sledge, a man; and of world/fishing.js a man on the bank with his baskets and
   * the one he throws out, an angler with his rod, a diver wherever he swims and goes down.
   */
  const ROUND = { crane: 14, pile: 4, man: 2.6, basket: 8, angler: 5, diver: 15 };

  const CLS = Object.assign({}, V.CLS, { pitch: 11, lamp: 12, net: 13 });
  const ANIM = Object.assign({}, V.ANIM, { oar: 4, sway: 5, sweep: 6, pole: 7, mast: 8, wheel: 9, hook: 10, rope: 11, slope: 12 });
  const WOOLS = [1, 2, 6, 3, 0, 5, 9, 11, 15]; // the wools of working men's tunics (schema.js), as for the drivers of carts
  // Loads (as in world/boats.js): 1 sacks, 2 amphorae, 3 timber, 4 stone, 5 bricks, 6 barrels
  const LOADCOL = [P.crowdLoad, P.woolUndyed, P.terracotta, P.timber, P.travertine, P.brick, P.wood_weathered];

  const DRY = 0.3; // m over the water from which a floor stays dry however the boat rocks

  // ---- building the parts -----------------------------------------------------------------------------------------
  class Builder extends V.Builder {
    constructor() { super(); this.rank = []; this.soft = []; this.now = 0; this.man = 0; this.crew = false; this.turn = null; this.lean = null; }

    _push(p, n, cls, an, lk, t, i) {
      if (this.lean && p[1] > this.lean[0] + 0.12) an = [ANIM.sway, this.lean[0], this.lean[1], 0];
      if (this.turn) { // a man who looks aft: half round about his own place
        const [x, z] = this.turn;
        p = [2 * x - p[0], p[1], 2 * z - p[2]]; n = [-n[0], n[1], -n[2]];
        if (an[0]) an = [an[0], an[1], 2 * z - an[2], an[3]];
      }
      super._push(p, n, cls, an, lk, t, i);
      this.rank.push(this.now, this.man);
      this.soft.push(this.crew || cls === CLS.net);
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
     * floor at `floor`. `lid`: what closes it to the water, if the floor is low (render/dryhull.js).
     */
    hull(S, tar, floor, thick) {
      if (floor < DRY) this.lid = S.map((q) => [q[0], q[1] - 0.02, q[4] - 0.02]);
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
      this.crew = true;
      this.person(x, y, z, !!o.seated, { stola: o.stola });
      this.crew = false;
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
    { name: 'pile', build(b) { b.cargo([1, 2, 3, 4, 5, 6], 0, -1.6, 1.6, 0.8); } }, // on the quay, as much of it as has come ashore
    { name: 'crane', build(b) { // turns about its post; +z is the way the arm points, y 0 the paving
      const C = Rome.unloading.settings.crane, tip = [0, C.tip, C.reach], W = [0, 2.25, -1.75], R = 1.62, N = 10, wheel = { anim: ANIM.wheel, py: W[1], pz: W[2] };
      for (const s of [-1, 1]) {
        b.beam([s * 0.2, 0.5, 0.75], [s * 0.1, C.tip + 0.1, C.reach + 0.1], 0.26, CLS.timber); // the two spars of the arm
        b.beam([s * 0.78, 0.5, 0.75], [s * 0.78, 0.5, -3.1], 0.24, CLS.weathered); // the bed it stands on
        b.beam([s * 0.78, 0.5, -0.5], [s * 0.78, W[1] + 0.1, W[2]], 0.18, CLS.weathered); b.beam([s * 0.78, 0.5, -3.0], [s * 0.78, W[1] + 0.1, W[2]], 0.18, CLS.weathered); // the trestles of the wheel
        b.beam([s * 0.6, 0.6, 0.2], [s * 0.08, 5.3, 0.1], 0.22, CLS.timber); // the post
        for (let i = 0; i < N; i++) {
          const a = (i / N) * 6.2832, e = ((i + 1) / N) * 6.2832, p = (q, r) => [s * 0.56, W[1] + Math.cos(q) * r, W[2] + Math.sin(q) * r];
          b.beam(p(a, R), p(e, R), 0.13, CLS.weathered, wheel);
          if (i % 2 === 0) b.beam(p(a, 0.1), p(a, R), 0.09, CLS.weathered, wheel);
        }
      }
      for (let i = 0; i < N; i++) { // the boards one treads on
        const a = (i / N) * 6.2832, e = ((i + 1) / N) * 6.2832, p = (x, q) => [x, W[1] + Math.cos(q) * R, W[2] + Math.sin(q) * R], m = (a + e) / 2;
        for (const s of [1, -1]) b.quad(p(-0.56, a), p(0.56, a), p(0.56, e), p(-0.56, e), [0, Math.cos(m) * s, Math.sin(m) * s], CLS.timber, wheel);
      }
      for (const z of [0.7, -0.9, -3.0]) b.beam([-0.9, 0.5, z], [0.9, 0.5, z], 0.2, CLS.weathered);
      b.beam([-0.95, W[1], W[2]], [0.95, W[1], W[2]], 0.2, CLS.timber, wheel); // its axle, which winds the rope
      b.beam([0, 5.2, 0.1], [0, C.tip - 0.1, C.reach - 0.2], 0.05, CLS.net); b.beam([0, 5.3, 0.1], [0, 0.6, -3.0], 0.06, CLS.net); // stays
      b.beam([0, W[1] + 0.1, W[2]], [0, C.tip, C.reach - 0.1], 0.04, CLS.net);
      b.box(0, C.tip - 0.12, C.reach, 0.3, 0.34, 0.3, CLS.weathered);
      b.hand(0, W[1] - R + 0.07, W[2], { rank: 0.05 }); // he walks in the wheel, and goes home at night
      const rope = { anim: ANIM.rope, py: C.tip - 0.2 }, hook = { anim: ANIM.hook };
      for (const x of [-0.06, 0.06]) b.box(x, C.tip - 0.7, C.reach, 0.04, 1, 0.04, CLS.net, rope); // 1 m long; the shader draws it out
      b.box(0, C.tip - 0.25, C.reach, 0.22, 0.26, 0.16, CLS.weathered, hook); // the lower block, and what hangs from it
      b.now = 0.5;
      for (const s of [-1, 1]) for (const z of [-0.5, 0.5]) b.beam([0, C.tip - 0.35, C.reach], [s * 0.62, C.tip - C.block + 0.72, C.reach + z], 0.045, CLS.net, hook);
      b.box(0, C.tip - C.block + 0.375, C.reach, 1.3, 0.75, 1.4, CLS.load, Object.assign({ load: 4 }, hook));
      b.now = 0;
    } },
    { name: 'plank', build(b) { // 1 m along +z; the shader gives it its length and its rise
      const o = { anim: ANIM.slope };
      b.box(0, -0.03, 0.5, 0.62, 0.07, 1, CLS.weathered, o);
      for (let i = 1; i < 9; i++) b.box(0, 0.02, i / 9, 0.56, 0.03, 0.012, CLS.timber, o);
    } },
    { name: 'sledge', build(b) {
      for (const s of [-1, 1]) { b.beam([s * 0.42, 0.1, -1.05], [s * 0.42, 0.1, 1.0], 0.18, CLS.weathered); b.beam([s * 0.42, 0.1, 1.0], [s * 0.42, 0.3, 1.3], 0.16, CLS.weathered); }
      for (const z of [-0.8, 0, 0.8]) b.beam([-0.55, 0.24, z], [0.55, 0.24, z], 0.12, CLS.timber);
      b.now = 0.5;
      b.box(0, 0.68, 0, 1.3, 0.75, 1.4, CLS.load, { load: 4 });
      b.now = 0;
    } },
    { name: 'fence', build(b) { // 3 m of a weir along +z: stakes, and a net between them; y 0 the water
      for (const [z, h, l] of [[0, 0.95, 0.06], [1.5, 0.7, -0.05], [3, 0.85, 0.03]]) b.beam([l, h, z], [-l, -1.9, z], 0.1, CLS.weathered);
      for (const y of [0.55, 0.3, 0.05, -0.25]) b.beam([0, y, 0], [0, y - 0.02, 3], y > 0.5 ? 0.05 : 0.03, CLS.net);
      for (let i = 0; i < 12; i++) for (const s of [1, -1]) { const z = i * 0.25 + 0.125; b.beam([0, s > 0 ? 0.55 : -0.3, z], [0, s > 0 ? -0.3 : 0.55, Math.min(3, z + 0.42)], 0.022, CLS.net); }
    } },
    { name: 'trap', build(b) { // an eel basket: a long wicker jar with a narrow mouth, 0.9 m
      const S = [[-0.45, 0.07], [-0.3, 0.17], [0.05, 0.21], [0.3, 0.15], [0.42, 0.18], [0.45, 0.1]], N = 6;
      for (let k = 0; k + 1 < S.length; k++) for (let i = 0; i < N; i++) {
        const p = (j, q) => [Math.cos((j / N) * 6.2832) * q[1], Math.sin((j / N) * 6.2832) * q[1], q[0]], m = ((i + 0.5) / N) * 6.2832;
        b.quad(p(i, S[k]), p(i + 1, S[k]), p(i + 1, S[k + 1]), p(i, S[k + 1]), [Math.cos(m), Math.sin(m), 0], k % 2 ? CLS.net : CLS.weathered);
      }
      b.box(0, 0, 0.45, 0.13, 0.13, 0.01, CLS.dark); b.box(0, 0, -0.45, 0.09, 0.09, 0.01, CLS.dark);
    } },
    { name: 'angler', build(b) { // sits on a stone at the edge, a rod over the water, a basket for the catch beside him
      const o = { anim: ANIM.mast, py: 0.85, pz: 0.3 };
      b.box(0, 0.1, 0, 0.42, 0.24, 0.4, CLS.iron); b.hand(0, 0.2, 0, { seated: true });
      b.beam([0.12, 0.8, 0.2], [0.1, 1.9, 3.2], 0.035, CLS.timber, o);
      b.beam([0.1, 1.88, 3.17], [0.1, -0.1, 3.35], 0.014, CLS.white, o);
      b.box(0.1, 0.04, 3.34, 0.07, 0.07, 0.07, CLS.curtain, o); // the float
      b.now = 0.5;
      b.box(0.1, -0.26, 3.36, 0.05, 0.3, 0.11, CLS.white, o);
      b.now = 0;
      b.box(-0.5, 0.14, -0.05, 0.3, 0.28, 0.3, CLS.net); b.box(-0.5, 0.29, -0.05, 0.22, 0.02, 0.22, CLS.dark);
    } },
    { name: 'diver', build(b) { // a man in a loincloth: those who dive, wade or haul baskets
      b.box(0, 1.14, 0, 0.34, 0.5, 0.2, CLS.skin); b.box(0, 0.85, 0, 0.36, 0.2, 0.24, CLS.white);
      for (const [s, a] of [[-1, ANIM.legA], [1, ANIM.legB]]) {
        const o = { anim: a, py: 0.8, pz: 0 };
        b.box(s * 0.09, 0.42, 0, 0.14, 0.7, 0.15, CLS.skin, o); b.box(s * 0.09, 0.04, 0.04, 0.12, 0.08, 0.22, CLS.skin, o);
        b.box(s * 0.225, 1.29, 0.02, 0.12, 0.2, 0.15, CLS.skin); b.beam([s * 0.23, 1.2, 0.04], [s * 0.13, 1.08, 0.42], 0.09, CLS.skin);
      }
      b.box(0, 1.55, 0, 0.19, 0.24, 0.21, CLS.skin); b.box(0, 1.68, -0.02, 0.22, 0.08, 0.24, CLS.dark); b.box(0, 1.58, -0.11, 0.21, 0.18, 0.05, CLS.dark);
    } },
  ];

  /** What a kind of boat is made of, for world/boathulls.js: per vertex `pos`, `anim`, `loadK`, `rank` as in the header and `soft`, true for the crew and for ropes and nets; `ranks` in order. */
  const shapes = [];
  function boatShape(kind) {
    if (shapes[kind]) return shapes[kind];
    const b = new Builder();
    KINDS[kind].build(b);
    const f = b.done();
    return (shapes[kind] = { pos: f.pos, anim: f.anim, loadK: f.loadK, rank: f.rank, soft: b.soft, ranks: Array.from(new Set(Array.from(f.rank).filter((_, i) => i % 2 === 0))).sort((p, q) => p - q) });
  }

  /** How much a boat rocks (aMisc.y): the big ones less. */
  const rocking = (b) => b.rocks || (b.name === 'codicaria' || b.kind === 2 ? 0.6 : 2.2);

  // ---- shader code ---------------------------------------------------------------------------------------------------
  /** Where a point of a boat lies in the world; it asks for `uTime`, `aAt` and `aMisc`. */
  const WORLD = `
    vec3 boatWorld(vec3 p) {
      float k = aMisc.y, r = sin(uTime * 0.9 + aMisc.x) * 0.013 * k, q = sin(uTime * 0.7 + aMisc.x * 1.7) * 0.006 * k;
      p.y += p.x * r + p.z * q + sin(uTime * 1.1 + aMisc.x * 2.3) * 0.025 * k;
      p.x -= p.y * r;
      float s = sin(aAt.w), c = cos(aAt.w);
      return aAt.xyz + vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
    }`;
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
      else if (t == 9) p = aboutX(p, aAnim.y, aAnim.z, th / 1.6); // the treadwheel: th is what its man has walked
      else if (t == 10) p.y -= aDo.z; // on the rope of a crane
      else if (t == 11) p.y = aAnim.y - (aAnim.y - p.y) * aDo.z;
      else if (t == 12) p = vec3(p.x, p.y + p.z * aDo.z, p.z * aDo.y);
      return aMisc.w != 0.0 ? aboutX(p, 0.9, 0.0, aMisc.w * smoothstep(0.7, 1.0, p.y)) : p; // a man leaning into the rope
    }${WORLD}`;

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
    constructor(river, terrain, quayside, fishery) {
      this.river = river;
      this.fishery = fishery;
      this.quayside = quayside;
      this.terrain = terrain;
      this.reach = 1;
      this.stats = { boats: 0, people: 0 };
      this._view = new THREE.Frustum();
      this._matrix = new THREE.Matrix4();
      this._light = new THREE.Vector3(0, 1, 0);
      this._sharp = this._long = 0;
      this.group = new THREE.Group();
      this.group.userData.noFarShadow = true;
      const u = uniforms();
      this.kinds = KINDS.map((k, i) => this._kind(k, u, settings.caps[i]));
      this._ropes(u); this._wakes(u);
      for (const k of this.kinds) { this.group.add(k.mesh); if (k.lid) this.group.add(k.lid); }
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
      for (const [name, list] of Object.entries(f.marks)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), list.length / f.count));
      const material = Rome.person.painted(new THREE.MeshLambertMaterial({ vertexColors: true }), 'rome-boat', (shader) => {
        Object.assign(shader.uniforms, u);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', common)
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
            objectNormal = vec3(objectNormal.x * cos(aAt.w) + objectNormal.z * sin(aAt.w), objectNormal.y, -objectNormal.x * sin(aAt.w) + objectNormal.z * cos(aAt.w));`)
          .replace('#include <begin_vertex>', place)
          .replace('#include <color_vertex>', '#include <color_vertex>\n vColor = vec4(boatColour(), 1.0);');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n varying float vGlow;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vGlow * 6.0;');
      });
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
      return { name: kind.name, mesh, geometry: g, attrs, cap, n: 0, shade: false, triangles: f.count / 3, lid: b.lid ? this._lid(b.lid, attrs, u) : null };
    }

    /** The lids that keep the water out of the boats of one kind, each where its boat is. */
    _lid(rows, attrs, u) {
      const flat = Rome.dryhull.shape(rows), g = new THREE.InstancedBufferGeometry();
      g.setIndex(flat.index);
      g.setAttribute('position', flat.getAttribute('position'));
      for (const name of ['aAt', 'aMisc']) g.setAttribute(name, attrs[name]);
      g.instanceCount = 0;
      const material = Rome.dryhull.mark(new THREE.ShaderMaterial({
        uniforms: { uTime: u.uTime },
        vertexShader: `uniform float uTime; attribute vec4 aAt; attribute vec4 aMisc;${WORLD}
          void main() { gl_Position = projectionMatrix * viewMatrix * vec4(boatWorld(position), 1.0); }`,
        fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
      }));
      const mesh = Rome.dryhull.lid(g, material);
      mesh.frustumCulled = false;
      return mesh;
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
      Rome.dryhull.keepOut(material);
      this.wake = { mesh: this._extra(g, material, false), geometry: g, attrs, cap: settings.wakes, n: 0 };
    }

    /** `shade` false: it stands beyond the sun's sharp shadows. Ropes and wakes throw none, and keep no note of it. */
    _row(T, values, shade) {
      if (T.n >= T.cap) return false;
      const o = T.n++ * 4;
      let i = 0;
      for (const name in T.attrs) T.attrs[name].array.set(values[i++], o);
      if (shade !== false && T.shade === false) T.shade = true;
      return true;
    }

    /** A row for what is `r` m round (x, y, z), unless the picture does not show it. */
    _put(T, values, x, y, z, r, cam) {
      return this._shown(x, y, z, r, cam) && this._row(T, values, this._shades(x, y, z, r, cam));
    }

    /** One hauling gang: men in file or two yokes of oxen, from the last (nearest the boat) forward. Returns the ends of the rope along them. `each`: those of them that the picture does not show are left out; a gang that hauls goes with its boat. */
    _gang(g, cam, far, each) {
      const N = this.river.net, S = Rome.boats.settings.team, away = g.rest > 0 || g.moving === undefined, step = g.oxen ? 3.6 : S.gap, n = g.oxen ? 2 : S.men;
      const home = this.river.gangs.includes(g), dir = home && g.rest <= 0 ? 1 : -1, out = [];
      for (let i = 0; i < n; i++) {
        const s = home && g.rest <= 0 ? g.s - (n - 1 - i) * step * 1.3 : g.s - i * step; // walking home they turn about
        if (s > N.axes[0].L || s < 0) continue;
        const p = Rome.river.pathAt(N, g.side, s, (i % 2 ? 0.28 : -0.28) * (g.oxen ? 0 : 1)), y = this.terrain.meshHeightAt(p[0], p[1]) + Rome.river.D.path.lift;
        if (!this._seen(p[0], y, p[1], cam, far) || (each && !this._shown(p[0], y + 1, p[1], 3, cam))) continue;
        out.push([p[0], y + (g.oxen ? 1.15 : 1.15), p[1]]);
        const yaw = Math.atan2(p[2] * dir, p[3] * dir), at = [p[0], y, p[1], yaw], moving = g.moving ? 1 : 0;
        this._row(this.kinds[g.oxen ? 7 : 6], [at, [g.walked, moving, 0, 1], [(g.seed * 3 + i * 5) % 9, 0, 0, 1], [i * 1.9, 0, 0, g.oxen || home ? 0 : 0.42 * moving + 0.08]], this._shades(p[0], y, p[1], 3, cam));
      }
      return away ? [] : out;
    }

    /** The planks, piles, cranes and sledges of the quays. */
    _quays(cam, near, far) {
      const Q = this.quayside, [, , , , , , hauler, , pile, crane, plank, sledge] = this.kinds, S = Rome.unloading.settings.sledge;
      for (const s of Q.sites) {
        if (!this._seen(s.x, 6, s.z, cam, near)) continue;
        if (s.boat && s.boat.on && !s.geo) s.plan(null);
        const G = s.geo;
        if (!G) continue;
        if (s.boat && s.boat.t > 6) for (const [a, b] of G.planks) {
          const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
          this._put(plank, [[...a, Math.atan2(b[0] - a[0], b[2] - a[2])], [0, len + 0.35, (b[1] + 0.04 - a[1]) / len, 1], [0, 0, 0, 1], [0, 0, 0, 0]], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, len / 2 + 1.5, cam);
        }
        if (G.heap && s.pile.amount > 0.03) this._put(pile, [[...G.heap, G.yaw], [0, 0, 0, s.pile.amount], [0, 0, s.pile.load, 1], [0, 0, 0, 0]], G.heap[0], G.heap[1], G.heap[2], ROUND.pile, cam);
      }
      for (const c of Q.cranes) {
        if (!this._seen(c.x, c.y, c.z, cam, far)) continue;
        this._put(crane, [[c.x, c.y, c.z, c.yaw], [c.walked, c.tread, c.drop, c.load ? 1 : Q.river.day ? 0.1 : 0.01], [c.i * 2, 0, 4, 1], [c.phase, 0, 0, 0]], c.x, c.y + 3.6, c.z, ROUND.crane, cam);
        const d = c.sledge;
        if (!d || !this._seen(c.x, c.y, c.z, cam, near)) continue;
        const p = Q.track(c, d.u), q = Q.track(c, d.u + 0.5), yaw = Math.atan2(q[0] - p[0], q[2] - p[2]);
        if (d.far) this._put(sledge, [[...p, yaw], [0, 0, 0, d.load ? 1 : 0.1], [0, 0, 4, 1], [0, 0, 0, 0]], p[0], p[1], p[2], ROUND.pile, cam);
        const w = Q.shore(c.q, c.l0 + c.way * (d.far + 0.2), Rome.unloading.settings.pile), e = [];
        this._put(pile, [[...w, yaw], [0, 0, 0, d.stack], [0, 0, 4, 1], [0, 0, 0, 0]], w[0], w[1], w[2], ROUND.pile, cam);
        if (!d.far || (!Q.river.day && d.state === 'home')) continue; // the men are home
        const round = 1 - Math.abs(d.side), pull = d.moving && round < 0.01 && d.load ? 1 : 0;
        for (let i = 0; i < S.men; i++) { // two files before the sledge; when they go back they pull at the other end
          const file = i % 2 ? 1 : -1, m = Q.track(c, d.u + d.side * (2.3 + (i >> 1) * 1.25), file * (0.3 + 0.45 * round)), turned = (d.side < 0) !== (round > 0.01) ? Math.PI : 0;
          this._put(hauler, [[...m, yaw + (round > 0.01 ? (d.state === 'off' ? Math.PI : 0) : turned)], [d.walked, d.moving, 0, 1], [(c.i * 3 + i * 5) % 9, 0, 0, 1], [i * 1.9, 0, 0, 0.4 * pull]], m[0], m[1] + 1, m[2], ROUND.man, cam);
          if (round < 0.01) e[i] = m;
        }
        if (e.length) for (const f of [0, 1]) { // a rope by the ball about its two ends
          const m = e[S.men - 2 + f];
          this._put(this.rope, [[p[0], p[1] + 0.3, p[2], 0.05], [m[0], m[1] + 1.1, m[2], 0]], (p[0] + m[0]) / 2, (p[1] + m[1]) / 2 + 0.7, (p[2] + m[2]) / 2, Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]) / 2 + 1.5, cam);
        }
      }
    }

    /** The weirs, baskets, anglers and divers round the island. */
    _fishing(cam, far) {
      const F = this.fishery, [, , , , , , , , , , , , fence, trap, angler, diver] = this.kinds, day = this.river.day, y = F.y, none = [0, 0, 0, 1];
      const seen = (p, r) => this._seen(p.x, p.y, p.z, cam, far) && this._shown(p.x, p.y, p.z, r, cam); // `r`: all of it is within so many m of its place
      const man = (x, h, z, yaw, walked, moving, lean, i) => this._row(diver, [[x, h, z, yaw], [walked, moving, 0, 1], [i, 0, 0, 1], [i, 0, 0, lean]]);
      F.weirs.forEach((w, i) => {
        if (!seen(w, w.r + 3)) return;
        for (const p of w.panels) this._row(fence, [[p[0], y, p[1], w.yaw], none, none, [0, 0, 0, 0]]);
        this._row(trap, [[w.end[0], y - 0.02, w.end[1], w.yaw], none, none, [i, 1, 0, 0]]);
        if (!day) return;
        const p = F.tender(w), out = F.at(p[0], p[1]);
        man(p[0], Math.max(y - 0.85, y - 0.1 - Math.max(0, out) * 0.35), p[1], w.moving ? w.yaw + (w.go > 0 ? 0 : Math.PI) : w.yaw + Math.PI / 2 * w.side, w.walked, w.moving, w.moving ? 0.1 : 0.45, i);
      });
      F.baskets.forEach((b, i) => {
        if (!seen(b, ROUND.basket)) return;
        const tx = -b.nz, tz = b.nx, p = F.basket(b);
        for (let k = 0; k < 3; k++) this._row(trap, [[b.x + tx * (1 + k * 0.45) - b.nx * 0.5, F.terrain.meshHeightAt(b.x + tx * (1 + k * 0.45) - b.nx * 0.5, b.z + tz * (1 + k * 0.45) - b.nz * 0.5) + 0.2, b.z + tz * (1 + k * 0.45) - b.nz * 0.5, b.yaw + 0.2 * (k - 1)], none, none, [0, 0, 0, 0]]);
        if (!day) return;
        this._row(trap, [[p[0], p[1], p[2], b.yaw + 1.2 * b.u], none, none, [0, 0, 0, 0]]);
        man(b.x - b.nx * 0.1, b.y, b.z - b.nz * 0.1, b.yaw, 0, 0, b.state === 'pull' ? 0.3 + 0.25 * Math.sin(b.t * 4) : b.state === 'look' ? 0.35 : 0, i + 3);
        if (b.state !== 'look') this._row(this.rope, [[b.x + b.nx * 0.3, b.y + 1.05, b.z + b.nz * 0.3, b.state === 'wait' ? 0.15 : 0.03], [p[0], p[1] + 0.15, p[2], 0]]);
      });
      if (!day) return;
      F.anglers.forEach((a, i) => { if (seen(a, ROUND.angler)) this._row(angler, [[a.x, a.y, a.z, a.yaw + a.turn], [0, 0, 0.3 * a.lift + 0.012 * Math.sin(F.river.hour * 900 + i), a.full ? 1 : 0.1], [(i * 5) % 9, 0, 0, 1], [i * 1.3, 0, 0, 0]]); });
      F.divers.forEach((d, i) => { if (seen(d, ROUND.diver) && d.py > y - 1.9) man(d.px, d.py, d.pz, d.head === undefined ? d.yaw : d.head, d.walked, d.moving, d.lean, i + 6); });
    }

    _seen(x, y, z, cam, far) { const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, d = dx * dx + dy * dy + dz * dz; return d < far * far && (d < 4e4 || this.river.plan.built(x, z)); }

    /** Whether a ball of `r` m there can throw one of the sun's sharp shadows: those are drawn in a box of `_sharp` m each way round the eye. */
    _shades(x, y, z, r, cam) { return Math.hypot(x - cam.x, y - cam.y, z - cam.z) < this._sharp * 1.42 + r; }

    /** Whether a ball of `r` m there is in the picture, or the sharp shadow of something as high as a mast in it falls into the picture. */
    _shown(x, y, z, r, cam) {
      const L = this._light, len = this._shades(x, y, z, r, cam) ? this._long : 0;
      for (const { normal: n, constant } of this._view.planes) {
        const s = n.x * x + n.y * y + n.z * z + constant;
        if (s < -r && s - (n.x * L.x + n.y * L.y + n.z * L.z) * len < -r) return false; // beyond one edge, and so is the end of its shadow
      }
      return true;
    }

    /**
     * Lays out what the picture taken by `camera` shows. `light`: the way to the sun; `sharp`: metres from the eye to which
     * its sharp shadows are drawn. A kind of which nothing is shown is not drawn at all, and one of which nothing stands
     * within reach of those shadows is not drawn into them.
     */
    frame(camera, light, sharp) {
      const R = this.river, cam = camera.position, far = settings.radius * Math.max(0.5, this.reach), near = settings.people * Math.max(0.5, this.reach);
      if (!R.net.axes.length) return;
      const y = R.net.surface, stream = Rome.boats.settings.stream, glow = Rome.atmosphere && Rome.atmosphere.uniforms && Rome.atmosphere.uniforms.uLamp ? Rome.atmosphere.uniforms.uLamp.value : 0;
      camera.updateMatrixWorld();
      this._view.setFromProjectionMatrix(this._matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      if (light) this._light.copy(light);
      this._sharp = sharp || 0;
      this._long = Math.min(2 * this._sharp, (settings.mastTop + 2) / Math.max(0.05, this._light.y));
      for (const k of this.kinds) { k.n = 0; k.shade = false; }
      this.rope.n = this.wake.n = 0;
      for (const b of R.boats) {
        // a boat goes with its wake, its rope and the gang that hauls it: one ball holds them all
        if (!b.on || !this._seen(b.x, y, b.z, cam, far) || !this._shown(b.x, y + 2, b.z, b.L * 3.2 + 4, cam)) continue;
        this._row(this.kinds[b.kind], [[b.x, y, b.z, b.yaw], [b.stroke, b.work, b.mast, b.fill], [b.tunic, 0, b.load, b.tone], [b.phase, rocking(b), b.lamp ? Math.max(0.3, glow) : 0, 0]], this._shades(b.x, y, b.z, b.L, cam));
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
      for (const g of R.gangs) this._gang(g, cam, near, true);
      if (this.quayside) this._quays(cam, settings.quay * Math.max(0.5, this.reach), far);
      if (this.fishery && this.fishery.near) this._fishing(cam, settings.quay * Math.max(0.5, this.reach));
      for (const T of this.kinds.concat(this.rope, this.wake)) {
        for (const name in T.attrs) if (T.n) T.attrs[name].needsUpdate = true;
        T.geometry.instanceCount = T.n;
        T.mesh.visible = T.n > 0;
        if (T.lid) { T.lid.geometry.instanceCount = T.n; T.lid.visible = T.n > 0; }
        if (T.shade !== undefined) T.mesh.castShadow = T.shade;
      }
      this.stats.boats = this.kinds.slice(0, 6).reduce((a, k) => a + k.n, 0); this.stats.people = this.kinds[6].n;
    }
  }

  Rome.Boats = Boats;
  Rome.boatShape = boatShape;
  Rome.boatRocking = rocking;
  Rome.boatSettings = settings;
})(window.Rome);
