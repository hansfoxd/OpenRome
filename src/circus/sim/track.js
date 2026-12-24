/**
 * The track as geometry, in the Circus model's own frame: x along the arena (the carceres at -X), y across (north when the
 * heading is 0), metres. The numbers come from `Rome.seating.trackOf` (the arena, the twelve carceres, the spina); nothing
 * is copied here. The race runs counter-clockwise: east along the south side with the spina on the left, round the far
 * meta, west along the north side, round the near meta.
 *
 * A "lane" is a rounded rectangle round the spina axis at `r = halfW + d`, d metres from the spina's edge. A car is
 * placed on the track by (d, progress): progress is the distance along the reference lane, unwrapped over the laps.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.circus = Rome.circus || {});
  const TAU = Math.PI * 2;

  class Lane {
    constructor(track, r) {
      this.t = track; this.r = r;
      this.Lb = track.x1 - track.x0;
      this.len = 2 * this.Lb + TAU * r / 2 * 2 / 1; // two half circles
    }

    /** Distance along the lane (0 at the west end of the south straight) of the point on it nearest (x, y). */
    project(x, y) {
      const t = this.t, r = this.r, Lb = this.Lb;
      if (x > t.x1) return Lb + r * (Math.atan2(y, x - t.x1) + Math.PI / 2);
      if (x < t.x0) {
        const f = Math.atan2(y, x - t.x0);
        return 2 * Lb + Math.PI * r + r * (f > 0 ? f - Math.PI / 2 : f + 3 * Math.PI / 2);
      }
      return y < 0 ? x - t.x0 : Lb + Math.PI * r + (t.x1 - x);
    }

    /** The point at distance u along the lane: { x, y, h (heading), k (curvature) }. */
    at(u) {
      const t = this.t, r = this.r, Lb = this.Lb;
      u = ((u % this.len) + this.len) % this.len;
      if (u < Lb) return { x: t.x0 + u, y: -r, h: 0, k: 0 };
      u -= Lb;
      if (u < Math.PI * r) { const a = -Math.PI / 2 + u / r; return { x: t.x1 + r * Math.cos(a), y: r * Math.sin(a), h: a + Math.PI / 2, k: 1 / r }; }
      u -= Math.PI * r;
      if (u < Lb) return { x: t.x1 - u, y: r, h: Math.PI, k: 0 };
      u -= Lb;
      const a = Math.PI / 2 + u / r;
      return { x: t.x0 + r * Math.cos(a), y: r * Math.sin(a), h: a + Math.PI / 2, k: 1 / r };
    }
  }

  class Track {
    /** `t` is Rome.seating.trackOf(modelId): { arena: { XS, XC, RA }, carceres, spina }. */
    constructor(t, rules) {
      this.rules = rules;
      this.XS = t.arena.XS; this.XC = t.arena.XC; this.RA = t.arena.RA;
      this.x0 = t.spina.x0; this.x1 = t.spina.x1;
      this.halfW = rules.spinaHalfWidth;
      const c = t.carceres;
      this.gates = [];
      for (let k = 0; k < c.count; k++) this.gates.push({ k, x: c.XS + 3.0, y: (k - (c.count - 1) / 2) * c.pitch });
      this.gateHalf = c.half;
      this.lineX = this.x0 + rules.finishOffset;        // finish line across the south straight
      this.releaseX = rules.laneReleaseX;
      this.laneMin = 2.5; this.laneMax = this.RA - this.halfW - 4.6;
      this.ref = new Lane(this, 20);
      this.length = this.ref.len;                       // one lap along the reference lane (the line is at u = finishOffset)
      this.sLine = rules.finishOffset;
      this.laneCache = new Map();
    }

    lane(d) {
      const key = Math.round(d * 4);
      let l = this.laneCache.get(key);
      if (!l) this.laneCache.set(key, (l = new Lane(this, this.halfW + key / 4)));
      return l;
    }

    /** Distance from the edge of the spina (negative inside it). */
    spinaDist(x, y) {
      const dx = Math.max(this.x0 - x, 0, x - this.x1);
      return Math.hypot(dx, y) - this.halfW;
    }

    /** Signed distance outside the arena edge: negative inside; with the unit vector pointing out. */
    edge(x, y, out) {
      if (x > this.XC) {
        const dx = x - this.XC, r = Math.hypot(dx, y) || 1e-6;
        out.nx = dx / r; out.ny = y / r; return r - this.RA;
      }
      const sy = Math.abs(y) - this.RA, sx = this.XS - x;
      if (sy >= sx) { out.nx = 0; out.ny = y < 0 ? -1 : 1; return sy; }
      out.nx = -1; out.ny = 0; return sx;
    }

    /** Where the start guide wants a car from gate `k` to be at x: a smooth drift to its lane (gate order keeps the cars from crossing). */
    startLaneD(k) { const n = this.gates.length; return this.laneMin + (n - 1 - k) * 2.8; }

    /** Which gate-order lane a car leaves for: north gates (high k) take the inside, south gates the outside. */
    guideY(car, x) {
      const g = this.gates[car.gate];
      const yEnd = -(this.halfW + this.startLaneD(car.gate));
      const a = g.x + 6, b = this.x0 - 30;
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      const e = t * t * (3 - 2 * t);
      return g.y + (yEnd - g.y) * e;
    }
  }

  C.Lane = Lane;
  C.Track = Track;
})(window.Rome);
