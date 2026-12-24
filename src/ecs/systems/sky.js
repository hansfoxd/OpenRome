/**
 * SkySystem: the clock and the weather. Each frame it moves the sky clock (render/sky.js) on and lets the rain
 * and the birds follow it. It also reads the keys, while the mouse is captured and no edit mode is open:
 *   T / Shift+T   the hour forward / back; outside the builder T alone opens the panel for all this (ui/skypanel.js)
 *   0             the clock: stopped, running (a game hour a minute), fast (a game hour in ten seconds)
 *   1 2 3 4       clear, hazy, overcast, rain shower
 * `sky.onChange(sky)` is called when the person changes something, so the HUD can say so.
 */
(function (Rome) {
  'use strict';

  const WEATHER_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];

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
      // The hour and the clock have the same keys in the builder; the numbers are its tabs there.
      if (input.pointing) {
        const back = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
        if (input.wasPressed('KeyT') && (back || this.edits.active)) sky.addHours(back ? -1 : 1);
        if (input.wasPressed('Digit0')) sky.cycleClock();
        if (!this.edits.active) WEATHER_KEYS.forEach((code, i) => { if (input.wasPressed(code)) sky.setWeather(Rome.weatherNames[i]); });
      }
      sky.update(Rome.clock.paused || Rome.clock.held ? 0 : dt);
      if (this.rain) this.rain.frame(sky);
      if (this.birds && this.edits.still) this.birds.object.visible = false;
      else if (this.birds) this.birds.frame(sky);
    }
  }

  Rome.systems.SkySystem = SkySystem;
})(window.Rome);
