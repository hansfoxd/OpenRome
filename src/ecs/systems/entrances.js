/**
 * EntranceSystem: the stand with the icon at the way in to each game mode (ui/gamesgate.js), the test of whether the player
 * stands at it, the place in the view of the Play button that shows then, and the return to it when the games end. An entrance is a point in the model frame of a landmark, so it
 * moves with the building. These icons are apart from the monument icons (markers.js, Y), which start switched off, but their kinds can be left out in the same legend.
 */
(function (Rome) {
  'use strict';

  const RANGE = 300; // m from the view; no stand beyond this
  const ROOM_RANGE = 40; // m; for a door with a `lift`, in a room
  const MIN_PX = 32; // the medallion is never smaller on the screen: from afar the whole stand is drawn larger, its foot on the ground
  const GAIN = 1.3; // brightness of the icon before the film curve, which darkens white a little
  const BESIDE = [2, 2]; // m from the entrance towards the building and to its side, where the stand is
  const LOOK = 1; // s between two looks at the ground it is on
  const REACH = 7; // m from the entrance on the ground plan
  const REACH_UP = 4; // m above the ground: flying over does not count

  class EntranceSystem {
    constructor(plan, terrain, render, collision, game) {
      this.name = 'Entrances';
      this.order = Rome.SystemOrder.Entrances;
      this.plan = plan;
      this.terrain = terrain;
      this.render = render;
      this.collision = collision;
      this.game = game;
      this.time = 0;
      this._v = new THREE.Vector3();
    }

    /** Where the entrance (or `at`, a point of the same model frame) is now: x, z, the ground there and the yaw that looks away from the building; null without it. */
    spot(door, at) {
      const rec = this.plan.get('landmarks', door.record);
      if (!rec || !Rome.schema.isPoint(rec.position) || !this.plan.builtRecord(rec)) return null;
      const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
      const turn = ([x, y]) => [x * c + y * s, x * s - y * c]; // model frame to world, as in world/seating.js
      const [dx, dz] = turn(at || door.at), [ox, oz] = turn(door.out);
      const x = rec.position[0] + dx, z = rec.position[1] + dz;
      const y = door.lift ? this.terrain.heightAt(rec.position[0], rec.position[1]) : this.terrain.heightAt(x, z); // a house stands level
      return { x, z, y, yaw: Math.atan2(ox, -oz) };
    }

    /** True while the player is at the entrance, on foot or flying low. */
    at(door) {
      const t = this.game.world.get(this.game.player, 'Transform'), p = this.spot(door);
      return !!t && !!p && Math.hypot(t.x - p.x, t.z - p.z) < (door.reach || REACH) && t.y - p.y < REACH_UP;
    }

    /** Set the player down at the entrance, on foot, looking away from the building; or at the door's `back`, looking at the entrance. */
    putBack(door) {
      const w = this.game.world, id = this.game.player, p = this.spot(door, door.back), to = p && door.back && this.spot(door);
      const t = w.get(id, 'Transform'), v = w.get(id, 'Velocity'), pc = w.get(id, 'PlayerControlled'), body = w.get(id, 'Body');
      if (!p || !t) return;
      if (to) p.yaw = Math.atan2(to.x - p.x, p.z - to.z);
      t.x = p.x; t.y = Math.max(p.y, this.collision.groundAt(p.x, p.z, p.y + 2)) + 0.05; t.z = p.z; t.yaw = p.yaw; t.pitch = 0;
      if (v) v.x = v.y = v.z = 0;
      if (pc) pc.flying = false;
      if (body) { body.grounded = false; body.wishX = body.wishZ = 0; }
    }

    update(dt) {
      this.time += dt;
      const doors = Rome.gamesDoors || [];
      for (const door of doors) {
        const on = door.active();
        if (door.wasOn && !on && door.used !== false) this.putBack(door);
        door.wasOn = on;
      }
      const free = doors.length > 0 && Rome.ui.gamesOpen(this.game);
      for (const door of doors) this._draw(door, free);
      const near = free ? doors.find((door) => this.at(door)) : null;
      Rome.ui.gamesPlay(near || null, near && this._button(near));
    }

    /** Where the Play button hangs, under the medallion of the stand, in pixels of the view; null behind the eye. */
    _button(door) {
      const g = door.stand && door.stand.group;
      if (!g) return null;
      this.render.camera.updateMatrixWorld();
      return this.render.toScreen(g.position.x, g.position.y + Rome.gameStand.UNDER * g.scale.y, g.position.z);
    }

    /** Where the stand of an entrance is: beside it, before the building; in a room, at the very place. `size` is 1 for one of full height. */
    _foot(door) {
      const [ax, ay] = door.at, [ox, oy] = door.out, [on, side] = BESIDE;
      const p = this.spot(door, door.lift ? door.at : door.post || [ax - ox * on - oy * side, ay - oy * on + ox * side]);
      if (!p) return null;
      if (door.foot) p.y += door.foot;
      else {
        const y = this.collision.groundAt(p.x, p.z, p.y + 1.5);
        if (y > p.y - 1) p.y = y;
      }
      p.size = door.lift ? (this.spot(door).y + door.lift - p.y) / Rome.gameStand.TALL : 1;
      p.until = this.time + LOOK;
      return p;
    }

    _draw(door, free) {
      const { make, R } = Rome.gameStand, cam = this.render.camera;
      let p = null;
      if (free && this.game.markers.wants(door.glyph)) p = door.where && this.time < door.where.until ? door.where : (door.where = this._foot(door));
      const d = p && this._v.set(p.x, p.y, p.z).distanceTo(cam.position);
      if (!p || d > (door.lift ? ROOM_RANGE : RANGE)) { if (door.stand) door.stand.group.visible = false; return; }
      if (!door.stand) this.game.factories.gamesIcon((door.stand = make(door.glyph)).group);
      const { group, face } = door.stand;
      group.visible = true;
      group.position.copy(this._v);
      group.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z); // the medallion to the viewer
      group.scale.setScalar(Math.max(p.size, (this.render.metresPerPixel(d) * MIN_PX) / (2 * R)));
      group.updateMatrix();
      group.updateMatrixWorld(true);
      // The post chain brightens the scene by the hour: undo that, so the icon looks the same by day and by night.
      const post = this.render.post;
      face.color.setScalar(post ? (GAIN * 0.6) / post.finalMat.uniforms.uExposure.value : 1);
    }
  }

  Object.assign(Rome.systems, { EntranceSystem });
})(window.Rome);
