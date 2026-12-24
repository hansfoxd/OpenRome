/**
 * The geometry of the fighting floor: an ellipse inside the podium wall, hatches, scenery as circles, the gates the
 * fighters and beasts come from. Plain numbers in the model's frame (x along the long axis, y across); no three.js.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});

  class ArenaGeom {
    constructor(spec, rules) {
      this.a = spec.axes[0]; this.b = spec.axes[1];
      this.floorZ = spec.floorZ || 0; this.podiumTop = spec.podiumTop;
      this.wall = 0.9;
      this.hatches = rules.hatches.map((h, i) => ({ id: i, x: h[0] * this.a, y: h[1] * this.b, open: 0, busy: false }));
      this.gates = [{ x: this.a, y: 0, dx: -1, dy: 0, name: 'Porta Triumphalis' }, { x: -this.a, y: 0, dx: 1, dy: 0, name: 'Porta Libitinensis' }];
      this.scenery = [];      // { x, y, r, kind, rise }
    }
    clearScenery() { this.scenery.length = 0; }
    addScenery(o) { this.scenery.push(o); return o; }
    /** > 1 outside the playable ellipse for a body of radius r. */
    metric(x, y, r) { const A = this.a - this.wall - r, B = this.b - this.wall - r; return (x * x) / (A * A) + (y * y) / (B * B); }
    inside(x, y, r) { return this.metric(x, y, r || 0) <= 1; }
    /** Pushes a body (x, y, r) back inside the wall and out of the scenery. Returns true if it moved. */
    clamp(p, r) {
      let moved = false;
      const m = this.metric(p.x, p.y, r);
      if (m > 1) { const k = 1 / Math.sqrt(m); p.x *= k; p.y *= k; moved = true; }
      for (const o of this.scenery) {
        const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy), min = o.r + r;
        if (d < min) { const nx = d > 1e-6 ? dx / d : 1, ny = d > 1e-6 ? dy / d : 0; p.x = o.x + nx * min; p.y = o.y + ny * min; moved = true; }
      }
      return moved;
    }
    /** True if the segment (x0,y0)-(x1,y1) is blocked by scenery (for shots and sight). */
    blocked(x0, y0, x1, y1) {
      for (const o of this.scenery) {
        if (o.low) continue;
        const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
        let t = ((o.x - x0) * dx + (o.y - y0) * dy) / l2; t = Math.max(0, Math.min(1, t));
        if (Math.hypot(x0 + dx * t - o.x, y0 + dy * t - o.y) < o.r) return true;
      }
      return false;
    }
    /** A point on the floor well inside the wall, at `f` of the way out (0 centre, 1 the wall) along angle `ang`. */
    ring(ang, f) { return { x: Math.cos(ang) * (this.a - this.wall - 1) * f, y: Math.sin(ang) * (this.b - this.wall - 1) * f }; }
    nearestHatch(x, y) { let best = null, bd = 1e9; for (const h of this.hatches) { const d = Math.hypot(h.x - x, h.y - y); if (d < bd) { bd = d; best = h; } } return best; }
  }
  C.ArenaGeom = ArenaGeom;
})(window.Rome);
