/**
 * CoinSystem: the lost coins (data/city/coins.js). Twelve lie hidden in the city; the nearest that is not found
 * yet turns over the floor at its place, glints now and then and clinks for who is close, and is picked up by walking to it.
 * Only one is ever drawn, from RANGE on, and walls hide it, so the rest cost nothing. They are off until the player switches them on in
 * the Explore menu (ui/explorepanel.js): then nothing is looked for, drawn or heard. That and what was found is kept in Rome.progress,
 * the part `coins`: { on: true, found: { 'coin-01': time } }. The list and the notice are ui/coins.js.
 */
(function (Rome) {
  'use strict';

  const RANGE = 55, FADE = 10; // m from the eye at which it is drawn, and over which it grows to its size
  const REACH = 1.5, REACH_UP = 1.8; // m from the body to pick it up, on the plan and up or down
  const OVER = 1.05; // m from the floor to its middle
  const CLINK = 12; // m within which it is heard
  const STEP = 1; // m its floor may lie over the height of the record
  const TURN = 1.3; // radians a second
  const GAIN = 2; // brightness before the film curve, as in entrances.js; more, so that it shines in the shade

  class CoinSystem {
    constructor(plan, terrain, collision, render, game) {
      this.name = 'Coins';
      this.order = Rome.SystemOrder.Coins;
      Object.assign(this, { plan, terrain, collision, render, game });
      this.time = 0;
      this.near = null; // the one that is drawn
      this.onFind = null; // (record, how many are found now)
      this.coin = null; // made when the first comes near
      this._y = 0;
      this._look = 0; // s until the nearest is looked for again
      this._read(Rome.progress.get('coins'));
      Rome.progress.watch('coins', (part) => this._read(part));
    }

    _read(part) {
      this.on = part.on === true;
      this.found = part.found && typeof part.found === 'object' ? part.found : {};
      this._look = 0;
    }

    get all() { return Rome.data.get('coins') || []; }
    has(rec) { return !!this.found[rec.id]; }
    get count() { return this.all.filter((r) => this.has(r)).length; }
    /** False for a coin outside the part of the city that is loaded. */
    open(rec) { return this.plan.walkable(rec.pos[0], rec.pos[2], 0); }

    /** Switches the search on or off. What was found stays found. */
    turn(on) { Rome.progress.keep('coins', { on, found: this.found }); }

    /** Hides all of them again. */
    reset() { Rome.progress.keep('coins', { on: this.on }); }

    /** The city walk has the screen, and it is the walker themselves who moves: no builder, mode or journey. */
    _walking() {
      const g = this.game;
      return Rome.ui.gamesOpen(g) && !g.travel.busy;
    }

    /** The floor at a coin: the ground or the paving over it, as the solids there have it now. */
    _floor(rec) {
      const [x, y, z] = rec.pos, h = this.terrain.heightAt(x, z), c = this.collision.groundAt(x, z, y + STEP);
      return c > h || (c > y - STEP && this.terrain.covered(x, z)) ? c : h;
    }

    _nearest(p) {
      let best = null, least = RANGE;
      for (const rec of this.all) {
        const d = Math.hypot(rec.pos[0] - p.x, rec.pos[1] - p.y, rec.pos[2] - p.z);
        if (d < least && !this.has(rec) && this.open(rec)) { best = rec; least = d; }
      }
      return best;
    }

    update(dt) {
      if (!this.on) {
        this.near = null;
        if (this.coin) this.coin.group.visible = false;
        return;
      }
      this.time += dt;
      const on = this._walking();
      if ((this._look -= dt) <= 0) {
        this._look = 0.5;
        this.near = this._nearest(this.render.camera.position);
        if (this.near) this._y = this._floor(this.near); // again and again, as the houses round it come later than the ground
      }
      if (this.coin) this.coin.group.visible = on && !!this.near;
      if (!on || !this.near) return;
      const rec = this.near, t = this.game.world.get(this.game.player, 'Transform');
      this._draw(rec);
      const audio = this.game.audio, d = Math.hypot(rec.pos[0] - t.x, rec.pos[2] - t.z), up = Math.abs(t.y - this._y);
      if (audio && d < CLINK && audio.due('lostCoin', 3, 6, 1)) audio.coin(rec.pos[0], this._y + OVER, rec.pos[2]);
      if (d < REACH && up < REACH_UP) this._find(rec);
    }

    _find(rec) {
      const found = Object.assign({}, this.found, { [rec.id]: Date.now() });
      Rome.progress.keep('coins', { on: true, found });
      this.near = null;
      this.coin.group.visible = false;
      const a = this.game.audio;
      if (a) { a.coin(rec.pos[0], this._y + OVER, rec.pos[2]); a.work('chime', rec.pos[0], this._y + OVER, rec.pos[2], false); }
      if (this.onFind) this.onFind(rec, this.count);
    }

    _draw(rec) {
      if (!this.coin) { this.coin = Rome.coins.make(); this.game.factories.gamesIcon(this.coin.group); }
      const { group, spark } = this.coin, cam = this.render.camera;
      this.coin.show(rec);
      group.visible = true;
      group.position.set(rec.pos[0], this._y + OVER + 0.05 * Math.sin(this.time * 1.8), rec.pos[2]);
      group.rotation.y = this.time * TURN;
      const d = group.position.distanceTo(cam.position);
      group.scale.setScalar(Math.max(0.01, Math.min(1, (RANGE - d) / FADE)));
      // The post chain brightens the scene by the hour: undo that, as entrances.js does. A face that is turned to the eye is brighter.
      const post = this.render.post, k = post ? (GAIN * 0.6) / post.finalMat.uniforms.uExposure.value : 1;
      const to = Math.atan2(cam.position.x - group.position.x, cam.position.z - group.position.z) - group.rotation.y, facing = Math.abs(Math.cos(to));
      this.coin.light(k * (0.62 + 0.38 * facing));
      // It flashes each time a side comes round.
      const flash = Math.pow(Math.max(0, Math.cos(2 * (to - 0.5))), 24);
      const lie = to; // towards the eye, off the metal
      spark.position.set(Math.sin(lie) * 0.12 + 0.07 * Math.cos(lie), 0.09, Math.cos(lie) * 0.12 - 0.07 * Math.sin(lie));
      this.coin.glint(flash, 0.3 + Math.min(0.5, d * 0.014));
      group.updateMatrix();
      group.updateMatrixWorld(true);
    }
  }

  Object.assign(Rome.systems, { CoinSystem });
})(window.Rome);
