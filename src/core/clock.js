/**
 * Rome.clock: the world's own time, in seconds. It runs with the frames and stands still while paused (Backspace or
 * the settings), so everything that is moved by it stops together: the people, troops and garrison, clouds, rain, birds,
 * smoke, water and the clock of the day (ecs/systems/sky.js). The camera and the player are driven by the frame's dt
 * and keep moving. Read `Rome.clock.t` where `performance.now() / 1000` would have been.
 */
(function (Rome) {
  'use strict';

  Rome.clock = {
    t: performance.now() / 1000,
    paused: false,
    held: false, // stands still for a moment without the person having paused it (render/still.js)
    advance(dt) { if (!this.paused && !this.held) this.t += dt; },
    toggle() { this.paused = !this.paused; if (this.onChange) this.onChange(this.paused); return this.paused; },
  };
})(window.Rome);
