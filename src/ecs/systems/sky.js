/**
 * SkySystem: the clock and the weather. Each frame it moves the sky clock (render/sky.js) on and lets the rain
 * and the birds follow it. It also reads the keys, while the mouse is captured and no edit mode is open:
 *   T / Shift+T   the hour forward / back; outside the builder T alone opens the panel for all this (ui/skypanel.js)
 *   0             the clock: stopped, running (a game hour a minute), fast (a game hour in ten seconds)
 * The weather has no keys; it is chosen in that panel or in the settings.
 * `sky.onChange(sky)` is called when the person changes something, so the HUD can say so.
 */
(function (Rome) {
  'use strict';

  class SkySystem {
    /** `edits` is the editor (editsession.js), whose modes have keys of their own; `rain` and `birds` may be null. */
    constructor(sky, input, edits, rain, birds) {
      this.name = 'Sky';
      this.order = Rome.SystemOrder.Sky;
      this.sky = sky;
      this.input = input;
      this.edits = edits;
      this.rain = rain || null;
      this.birds = birds || null;
    }

    update(dt, world) {
      const input = this.input, sky = this.sky;
      // Street-level light (render/sky.js) while the player walks, not in flight; in the photo mode as it was before (`streetLight`).
      let onFoot = false;
      if (world) {
        world.each(['PlayerControlled', 'CameraTarget'], (id, player) => { onFoot = !player.flying || player.streetLight; });
      }
      sky.onFoot = onFoot;
      // The hour and the clock have the same keys in the builder.
      if (input.pointing) {
        const back = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
        if (Rome.keys.pressed(input, 'time') && (back || this.edits.active)) sky.addHours(back ? -1 : 1);
        if (Rome.keys.pressed(input, 'clock')) sky.cycleClock();
      }
      sky.update(Rome.clock.paused || Rome.clock.held ? 0 : dt);
      if (this.rain) this.rain.frame(sky);
      if (this.birds && this.edits.still) this.birds.object.visible = false;
      else if (this.birds) this.birds.frame(sky);
    }
  }

  Rome.systems.SkySystem = SkySystem;
})(window.Rome);
