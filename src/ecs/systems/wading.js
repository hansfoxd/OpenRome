/**
 * WadingSystem: what the water does when the player is in it (PlayerBodySystem keeps how deep they stand and whether they swim). A step throws up drops
 * and starts a ring, a stroke of a swimmer parts the water before them, a fall into it makes a great splash. It draws with render/ripples.js, moves the net of the
 * river's surface (`uStir`, render/riverwater.js), and is heard through audio/audio.js.
 */
(function (Rome) {
  'use strict';

  const IDLE = 1.7; // s from one ring to the next round somebody who stands still
  const STIR = { stand: 0.25, wade: 0.7, swim: 1, ease: 2.5, turn: 4.2 }; // how far the net of the river's surface rises round one, how soon, and how fast the waves run (1/s)

  class WadingSystem {
    constructor(game, ripples) {
      this.name = 'Wading';
      this.order = Rome.SystemOrder.Wading;
      this.game = game;
      this.ripples = ripples;
      this._half = null; // of the step or stroke that one is in
      this._idle = 0;
      this._was = 0; // how deep one stood in the last frame
      this._run = [0, 0];
      this._go = [0, 0];
    }

    /** The sounds of the water; null while there is no sound. */
    get audio() { return this.game.audio || null; }

    update(dt, world) {
      const R = this.ripples, id = this.game.player, body = world.get(id, 'Body'), player = world.get(id, 'PlayerControlled');
      if (player.flying && Rome.clock.paused) return; // photo mode: a splash hangs in the air, as all else
      const wet = body.depth > 0.02 && !player.flying;
      if (wet || body.plunge) this._stirred(dt, body, world.get(id, 'Transform'), world.get(id, 'Velocity'));
      else {
        this._half = null;
        this._was = 0;
      }
      this._net(dt, wet, body, world.get(id, 'Transform'), world.get(id, 'Velocity'));
      R.frame(dt);
    }

    _stirred(dt, body, t, v) {
      const R = this.ripples, y = body.water, pace = Math.hypot(v.x, v.z), run = this._run, go = this._go, audio = this.audio;
      run[0] = body.flowX; run[1] = body.flowZ;
      const sin = Math.sin(t.yaw), cos = Math.cos(t.yaw), before = (far, side) => [t.x + sin * far + cos * side, t.z - cos * far + sin * side];
      if (body.plunge) {
        const k = Math.min(1, body.plunge / 7), [x, z] = before(0.35, 0);
        go[0] = v.x * 0.2; go[1] = v.z * 0.2;
        R.spray(x, y, z, Math.round(10 + 45 * k), 1.6 + 3 * k, 0.8 + 1.9 * k, 0.045 + 0.03 * k, go);
        for (let i = 0; i < 3; i++) R.ring(x, y, z, 0.25, 1.4 + 2.6 * k + i * 0.3, 1.4 + 0.8 * k, 0.9 - i * 0.2, run, i * 0.22);
        if (audio) audio.splash(k);
        this._idle = 0;
      } else if (body.climbs && body.climbs.t < 0.05 && this._was > 0.2) {
        go[0] = go[1] = 0;
        R.spray(t.x, y, t.z, 14, 1.8, 0.8, 0.045, go);
        R.ring(t.x, y, t.z, 0.3, 1.5, 1.5, 0.7, run);
        if (audio) audio.splash(0.12);
      }
      this._was = body.depth;
      const half = Math.floor(body.bobPhase / Math.PI);
      if (pace > 0.4 && !body.climbs) {
        if (this._half !== null && half !== this._half) (body.swims ? this._stroke : this._step).call(this, half % 2 ? 1 : -1, before, y, v, pace, body);
        this._half = half;
        this._idle = 0;
      } else {
        this._half = null;
        this._idle += dt;
        if (this._idle > IDLE) { this._idle = 0; R.ring(t.x, y, t.z, 0.3, 1.1, 2.2, 0.3, run); }
      }
    }

    /** One step through the water: more is thrown up the faster it is, and the less the deeper one stands. */
    _step(side, before, y, v, pace, body) {
      const R = this.ripples, k = Math.min(1, pace / 5), shallow = 1 - Math.min(1, body.depth / 1.3), [x, z] = before(0.35 + 0.05 * pace, side * 0.16), go = this._go;
      go[0] = v.x * 0.45; go[1] = v.z * 0.45;
      R.spray(x, y, z, Math.round(3 + 11 * k * (0.35 + 0.65 * shallow)), 0.9 + 1.7 * k, 0.4 + 0.8 * k, 0.03 + 0.02 * k, go);
      R.ring(x, y, z, 0.12, 0.7 + 0.8 * k, 1.3, 0.45 + 0.35 * k, this._run);
      if (this.audio) this.audio.wade(pace, body.depth);
    }

    /** One stroke of the arms, on one side after the other. */
    _stroke(side, before, y, v, pace) {
      const R = this.ripples, k = Math.min(1, pace / 3), [x, z] = before(1.15, side * 0.45), go = this._go;
      go[0] = v.x * 0.6; go[1] = v.z * 0.6;
      R.spray(x, y, z, Math.round(6 + 7 * k), 0.9 + 0.8 * k, 0.5, 0.024, go);
      R.ring(x, y, z, 0.15, 1.3, 1.7, 0.6 + 0.2 * k, this._run);
      R.ring(x, y, z, 0.05, 0.9, 1.7, 0.4, this._run, 0.25);
      if (this.audio) this.audio.stroke(pace);
    }

    /** The river's surface rises and falls in rings round whoever is in it. */
    _net(dt, wet, body, t, v) {
      const u = Rome.riverwater.uniforms.uStir.value, river = wet && this.game.wading.hit.river;
      const want = river ? (body.swims ? STIR.swim : STIR.stand + (STIR.wade - STIR.stand) * Math.min(1, Math.hypot(v.x, v.z) / 3)) : 0;
      u.z += (want + (river && body.plunge ? 2.5 : 0) - u.z) * Math.min(1, dt * (body.plunge ? 60 : STIR.ease));
      if (u.z < 0.002) u.z = 0;
      if (river) { u.x = t.x; u.y = t.z; }
      u.w = (u.w + dt * STIR.turn) % 6.283185;
    }
  }

  Rome.systems.WadingSystem = WadingSystem;
})(window.Rome);
