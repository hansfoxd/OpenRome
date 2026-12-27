/**
 * CatSystem: a street cat (world/cats.js) can be petted by who gets to it. It tells the cats how the player comes along, which decides
 * how near they let one: nearly all run from somebody who runs, two thirds from somebody who walks up to them, and none from somebody who
 * creeps up crouched. Beside one that sits still, the button of what one can do here (actions.js) offers to pet it.
 */
(function (Rome) {
  'use strict';

  const REACH = 1.5, REACH_UP = 1.5; // m from the feet to a cat, on the plan and up or down
  const HURRY = 2.6; // m/s from which one runs
  const ECHO = 0.6; // s that a run is still minded after it, as the cats look up twice a second
  const LOW = 0.4; // m that a body is lower than its height when it creeps
  const AIM = 0.22, AHEAD = 1; // radians from the middle of the view within which one aims at a cat, and has it before one
  const HEAD = 0.35; // m over its feet
  const PETTED = 7, MEOW = 1; // s that it holds still for it, and of them before it purrs

  class CatSystem {
    constructor(game) {
      this.name = 'Cats';
      this.order = Rome.SystemOrder.Cats;
      this.game = game;
      this.near = null; // the cat in reach: { cat, key, aside }
      this._purr = null; // the one that is petted: { cat, stop }
      this._ran = -1e9;
      this._time = 0;
      this._to = new THREE.Vector3();
      this._ahead = new THREE.Vector3();
    }

    _manner(body, v) {
      const speed = Math.hypot(v.x, v.z);
      if (speed > HURRY) this._ran = this._time;
      if (this._time - this._ran < ECHO) return 'run';
      return body.curHeight < body.height - LOW ? 'creep' : 'walk';
    }

    /** The sitting cat within reach that the view is nearest to, of those that do not mind. */
    _reach(t) {
      const cam = this.game.render.camera;
      let best = null, least = AHEAD;
      cam.getWorldDirection(this._ahead);
      for (const [key, list] of Rome.cats.near) for (const cat of list) {
        const p = cat.pos;
        if (Math.abs(p[0] - t.x) > REACH || Math.hypot(p[0] - t.x, p[2] - t.z) > REACH || Math.abs(p[1] - t.y) > REACH_UP || !cat.still || Rome.cats.wary(cat) > 0) continue;
        const aside = this._to.set(p[0], p[1] + HEAD, p[2]).sub(cam.position).angleTo(this._ahead);
        if (aside < least) { least = aside; best = { cat, key, aside }; }
      }
      return best;
    }

    update(dt, world) {
      const g = this.game, player = world.get(g.player, 'PlayerControlled'), body = world.get(g.player, 'Body');
      this._time += dt;
      this.near = null;
      if (this._purr && !this._purr.cat.petted) { this._purr.stop(); this._purr = null; } // it had enough, or ran
      Rome.cats.manner = 'walk';
      if (!body || player.flying || !Rome.ui.gamesOpen(g)) return;
      Rome.cats.manner = this._manner(body, world.get(g.player, 'Velocity'));
      this.near = this._reach(world.get(g.player, 'Transform'));
    }

    /** The cat in reach, as something to do. */
    actions() {
      if (!this.near) return [];
      const { cat, key, aside } = this.near, p = cat.pos;
      return [{ id: 'cat', rank: 2, verb: '', line: 'Pet the cat', small: true, aimed: aside < AIM, at: p.slice(), open: () => this._pet(cat, key) }];
    }

    _pet(cat, key) {
      const g = this.game, p = cat.pos, t = g.world.get(g.player, 'Transform');
      cat.pet(Rome.clock.t, PETTED, t.x, t.z);
      g.animals.rouse(key, Rome.clock.t);
      if (!g.audio) return;
      g.audio.call('meow', p[0], p[1] + HEAD, p[2]);
      const stop = g.audio.purr(p[0], p[1] + HEAD, p[2], PETTED - MEOW, MEOW);
      if (stop) this._purr = { cat, stop };
    }
  }

  Rome.systems.CatSystem = CatSystem;
})(window.Rome);
