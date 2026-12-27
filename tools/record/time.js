/**
 * StepTime: the time of a page, moved on by hand. From `take()` on, everything in the page `w` that asks for the time, waits for a frame or sets
 * a timer goes by this clock, which moves only in `step`. So a frame may take as long as it needs to draw, and still lasts exactly its share of a second.
 *
 * Within a frame the clock stands still. What is built "for a few milliseconds a frame" is therefore always built to its end, and the city is never seen half built.
 */
(function (global) {
  'use strict';

  const FIRST = 1e9; // numbers of the timers made here begin at this, so that those of the browser can be told apart

  class StepTime {
    constructor(w) {
      this.w = w;
      this.now = 0; // ms
      this.frames = []; // [number, function]
      this.timers = new Map(); // number -> { at, run, every }
      this.next = FIRST;
    }

    /** Takes the time over; resolves when the page has asked for its next frame here. */
    async take() {
      const w = this.w, old = { clear: w.clearTimeout.bind(w), cancel: w.cancelAnimationFrame.bind(w) };
      this.now = w.performance.now();
      const day = w.Date.now() - this.now;
      w.performance.now = () => this.now;
      w.Date.now = () => Math.floor(day + this.now);
      w.requestAnimationFrame = (run) => { this.frames.push([this.next, run]); return this.next++; };
      w.cancelAnimationFrame = (n) => { if (n >= FIRST) this.frames = this.frames.filter((f) => f[0] !== n); else old.cancel(n); };
      const timer = (again) => (run, ms = 0, ...args) => {
        this.timers.set(this.next, { at: this.now + Math.max(0, ms), run: () => run(...args), every: again ? Math.max(1, ms) : 0 });
        return this.next++;
      };
      w.setTimeout = timer(false);
      w.setInterval = timer(true);
      w.clearTimeout = w.clearInterval = (n) => { if (n >= FIRST) this.timers.delete(n); else old.clear(n); };
      while (!this.frames.length) await new Promise((res) => setTimeout(res, 10)); // the frame that the browser still owes
    }

    /** Moves on by `ms` and does what falls due in it: the timers in their order, then the frame. */
    step(ms) {
      this.now += ms;
      const due = [...this.timers].filter(([, t]) => t.at <= this.now).sort((a, b) => a[1].at - b[1].at);
      for (const [n, t] of due) {
        if (!this.timers.has(n)) continue; // cleared by one before it
        if (t.every) t.at = this.now + t.every; else this.timers.delete(n);
        t.run();
      }
      const frames = this.frames;
      this.frames = [];
      for (const [, run] of frames) run(this.now);
    }
  }

  global.StepTime = StepTime;
})(window);
