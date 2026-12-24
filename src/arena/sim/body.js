/** A movement body on the floor plane: a circle with a facing. Shared by fighters and beasts. No allocation per step. */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const TAU = Math.PI * 2;
  const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };

  class Body {
    constructor(x, y, r) { this.x = x || 0; this.y = y || 0; this.r = r || 0.4; this.vx = 0; this.vy = 0; this.psi = 0; this.px = this.x; this.py = this.y; this.ppsi = 0; }
    /** Saves the pose for the renderer to interpolate from. */
    mark() { this.px = this.x; this.py = this.y; this.ppsi = this.psi; }
    /** Eases the velocity to (wx, wy) m/s: full speed in `acc` seconds, rest in `dec`. */
    drive(wx, wy, vmax, dt, acc, dec) {
      const sp = Math.hypot(wx, wy);
      if (sp > 1e-4) {
        // A straight ramp, so full speed really takes `acc` seconds (an exponential never arrives). Speeding up uses the
        // `acc` ramp; slowing, or reversing against the present velocity, uses the quicker `dec` ramp.
        const dx = wx - this.vx, dy = wy - this.vy, dl = Math.hypot(dx, dy), v = Math.hypot(this.vx, this.vy);
        const speeding = sp >= v && this.vx * wx + this.vy * wy >= 0, step = (vmax / (speeding ? acc : dec)) * dt;
        if (dl <= step) { this.vx = wx; this.vy = wy; } else { this.vx += (dx / dl) * step; this.vy += (dy / dl) * step; }
      } else {
        const v = Math.hypot(this.vx, this.vy), cut = (vmax / dec) * dt;
        if (v <= cut) { this.vx = 0; this.vy = 0; } else { this.vx -= (this.vx / v) * cut; this.vy -= (this.vy / v) * cut; }
      }
    }
    advance(dt) { this.x += this.vx * dt; this.y += this.vy * dt; }
    turnTo(target, rate, dt) { const d = angDiff(target, this.psi); const s = Math.max(-rate * dt, Math.min(rate * dt, d)); this.psi += s; if (this.psi > Math.PI) this.psi -= TAU; else if (this.psi < -Math.PI) this.psi += TAU; }
  }
  /** Pushes two bodies apart if they overlap (half each). */
  function separate(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
    if (d >= min) return false;
    const nx = d > 1e-6 ? dx / d : 1, ny = d > 1e-6 ? dy / d : 0, push = (min - d) / 2;
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    return true;
  }
  C.Body = Body; C.angDiff = angDiff; C.separate = separate;
})(window.Rome);
