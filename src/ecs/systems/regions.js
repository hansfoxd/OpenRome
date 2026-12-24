/**
 * RegionTrackSystem: follows the camera target through the density regions (plan/regions.js) and tells whoever
 * listens when it crosses into another. The hook for ambient sound and visual effects: a system that plays
 * `region.sound` or `region.effects` calls `onChange(fn)`; none is wired yet. `current` is always a region.
 */
(function (Rome) {
  'use strict';

  class RegionTrackSystem {
    constructor(plan) {
      this.name = 'RegionTrack';
      this.order = Rome.SystemOrder.RegionTrack;
      this.plan = plan;
      this.current = Rome.regions.UNMAPPED;
      this.listeners = [];
    }

    /** `fn(region, previous)` is called when the camera target enters a different region. Returns `fn`. */
    onChange(fn) {
      this.listeners.push(fn);
      return fn;
    }

    update(dt, world) {
      const target = world.first(['CameraTarget', 'Transform']);
      if (!target) return;
      const t = target[2];
      const region = Rome.regions.of(this.plan).at(t.x, t.z);
      if (region === this.current) return;
      const previous = this.current;
      this.current = region;
      for (const fn of this.listeners) fn(region, previous);
    }
  }

  Rome.systems.RegionTrackSystem = RegionTrackSystem;
})(window.Rome);
