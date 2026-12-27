/**
 * Camera control: first-person mouse look, walking, running and a fly mode for
 * surveying, which the builder uses too.
 * Walking is a body with a radius and a height: it accelerates and slows
 * smoothly, steps up kerbs and stairs, jumps, crouches and is
 * stopped by solid things (see world/collision.js). Flying is stopped by them
 * too and slides along, unless that is switched off in the settings
 * (`PlayerControlled.flyThrough`).
 * In water (world/wading.js) one wades, slower the deeper it is, and swims where one cannot stand; there the river carries one along.
 * Pushing on against the side of a pool or a low quay takes one up on it.
 * The boats of the river are solid to the player too, and take along who stands on them (world/boathulls.js).
 * C crouches, and where a body may lie (`mayLie`) whoever goes on holding it lies down, and can crawl in under a bench. Ctrl does nothing here: held with W it is the browser's key
 * for closing the tab, which a page cannot cancel (core/input.js).
 * The right button, held, zooms in, on foot and in flight. Not in the builder, where it has other work.
 */
(function (Rome) {
  'use strict';

  const LIMIT = Math.PI / 2 - 0.01;
  const CROUCH_SPEED = 1.8; // m/s while crouched
  const BACKWARDS = 0.75; // share of the speed when stepping back
  const EASE_OFF = 12; // m/s2: slowing to a gentler pace or on a climb, with a key still held
  const GRADE_VIEW = 0.7, GRADE_LEGS = 2.5; // m of ground over which its slope is judged, for the eye and for the pace
  const EYE_SPRING = 14; // 1/s: how firmly the eye follows the feet over steps and after a landing
  const EYE_FALL = 8; // m/s: a harder landing than this bends the knees no further
  const JUMP_MEMORY = 0.12; // s: Space pressed this shortly before landing still jumps
  const WALL_MEMORY = 0.1; // s: after touching a wall the legs push along it, not into it
  const LAND_PAUSE = 0.15; // s on the ground before the next jump
  const LIE = { after: 0.7, crawl: 0.35 }; // s of crouching on the spot after which one lies down; share of the pace of a crouch that is left then
  const BURIED = 20; // m: a floor this far below the terrain still counts as the floor there
  const STEP_DOWN = 0.4; // m: walking down a drop this small keeps the feet on it
  const LIFT = 4; // m: a body inside a solid is lifted out through a top no higher than this
  const STRIDE = 1.5; // m: a body further than this from where it was a frame ago was put there, and did not walk
  /**
   * In water. m: how far the eye is over it while swimming. Share of the pace that is left there where one can just stand; m/s of a swimmer, at least
   * and at most; share of the grip of the feet that the arms have. The body floats on a spring, `lift` (1/s2) with `drag` (1/s), and does not go under
   * with the eyes. `bob`: m and turns a second of the swell. `up`: m over the water that one can climb out, `quay` where one swims, as the walls of a quay or a basin are higher there, `press` s after one begins to push; `rise`: s for a metre of it.
   */
  const WATER = { eye: 0.3, pace: 0.37, slow: 1.1, fast: 3.2, grip: 0.16, lift: 16, drag: 6, under: 0.08, bob: 0.035, swell: 0.32, up: 2.2, quay: 3.8, press: 0.15, rise: 0.35 };
  const FLY_EASE = 4; // 1/s: how quickly flight speed follows the keys
  const SLOW_FLIGHT = 0.1; // share of the flight speed while slow flying is on
  const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // the points round the feet that are held up too
  const FAST_FALL = 4; // gravity multiple when dropping out of flight
  const ZOOM = 3; // times larger while the right button is held
  const ZOOM_EASE = 14; // 1/s: how quickly the view goes in and out

  /** Z switches slow flying on and off in flight, and slow walking on foot. Ctrl+Z is not Z. */
  function switchSlow(input, player) {
    if (!Rome.keys.pressed(input, 'slow') || input.isDown('ControlLeft') || input.isDown('ControlRight')) return;
    if (player.flying) player.slowFlight = !player.slowFlight;
    else player.slowWalk = !player.slowWalk;
  }

  /** True while the player walks: has a body and is not flying. */
  function walking(world, id) {
    const p = world.get(id, 'PlayerControlled');
    return !!p && !p.flying && !!world.get(id, 'Body');
  }

  class PlayerInputSystem {
    constructor(input) {
      this.name = 'PlayerInput';
      this.order = Rome.SystemOrder.PlayerInput;
      this.input = input;
    }

    update(dt, world) {
      const input = this.input;
      world.each(['PlayerControlled', 'CameraTarget', 'Transform', 'Velocity'], (id, player, eye, t, v) => {
        if (Rome.keys.pressed(input, 'fly') && !input.editing) { // the builder stays in the air
          player.flying = !player.flying;
          // Keep the momentum: take-off carries on from the walk, and a landing
          // drops fast and straight down from where the flight left the player.
          const body = world.get(id, 'Body');
          if (body) {
            body.grounded = false;
            body.fastFall = !player.flying;
            if (!player.flying) { v.x = v.z = 0; v.y = Math.min(v.y, 0); } // drop straight down, land where you were
          }
        }

        const zoom = !input.editing && input.isDown('Mouse2') ? ZOOM : eye.lens;
        eye.zoom += (zoom - eye.zoom) * (1 - Math.exp(-dt * ZOOM_EASE));
        if (Math.abs(zoom - eye.zoom) < 0.005) eye.zoom = zoom;
        const look = player.lookSensitivity / eye.zoom; // so the picture slides under the hand as fast as without the zoom
        t.yaw += input.lookX * look;
        t.pitch = Math.max(-LIMIT, Math.min(LIMIT, t.pitch - input.lookY * look));

        const fwd = input.axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']);
        const side = input.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
        const fast = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
        const body = world.get(id, 'Body');
        const crouch = !!body && !player.flying && Rome.keys.held(input, 'down');
        switchSlow(input, player);
        // On foot: a brisk run by default, a stroll with slow walking on, and Shift sprints either way (forwards only).
        let speed = player.flying ? player.flySpeed : fast && fwd > 0 ? player.sprintSpeed : player.slowWalk ? player.walkSpeed : player.runSpeed;
        if (player.flying) {
          if (fast) speed *= 4;
          if (player.slowFlight) speed *= SLOW_FLIGHT;
        }
        if (crouch) speed = CROUCH_SPEED;
        if (!player.flying && fwd < 0) speed *= BACKWARDS;

        // yaw 0 faces north (-Z); positive yaw turns towards east (+X).
        const sin = Math.sin(t.yaw);
        const cos = Math.cos(t.yaw);
        let x = sin * fwd + cos * side;
        let z = -cos * fwd + sin * side;
        const len = Math.hypot(x, z);
        if (len > 1) {
          x /= len;
          z /= len;
        }
        if (body && !player.flying) {
          // Walking: the body system turns these wishes into motion.
          body.wishX = x * speed;
          body.wishZ = z * speed;
          body.wishJump = Rome.keys.held(input, 'up') || Rome.keys.pressed(input, 'up');
          body.wishCrouch = crouch;
          return;
        }
        // Flying eases towards the wish rather than snapping to it.
        const k = 1 - Math.exp(-dt * FLY_EASE);
        v.x += (x * speed - v.x) * k;
        v.z += (z * speed - v.z) * k;
        v.y += ((player.flying ? input.axis(Rome.keys.codes('sink'), Rome.keys.codes('rise')) * speed : 0) - v.y) * k;
      });
    }
  }

  /**
   * The body of the player. Flying, it goes where its velocity takes it, stopped
   * by solids from every side. Walking: a person with weight. They need a moment to get going and to stop, longer
   * to reach a sprint, are slowed by climbs and stairs and stopped by what they run into, jump once per press
   * and lose pace on landing. Collision is with the solids in the CollisionWorld
   * (and the terrain, which is the ground wherever nothing solid is higher).
   * The mouse turns the view at once; only the height of the eye is eased, by a spring that rides over steps.
   * Horizontally the body is a vertical capsule; anything below `stepHeight`
   * does not stop it but is climbed.
   */
  class PlayerBodySystem {
    constructor(plan, terrain, collision) {
      this.name = 'PlayerBody';
      this.order = Rome.SystemOrder.PlayerBody;
      this.plan = plan;
      this.terrain = terrain;
      this.collision = collision;
      this._pos = { x: 0, z: 0 };
      this._was = { x: NaN, y: 0, z: 0, over: NaN }; // where the walker was a frame ago, and the top over them there (`_buried`)
      this._low = 0; // the feet in flight, plus a step: what lies higher is not the floor there
      this._floorAt = (x, z) => this._bare(x, z, this._low);
      this.water = null; // the water one can walk into (world/wading.js); set by the game. Without it water is a floor
      this._flow = [0, 0];
      this.solidRound = null; // (x, z): what stands there is built and solid (ChunkStreamingSystem); set by the game
      this._hold = (p) => plan.hold(p); // on the map, or in the part of it that is loaded
    }

    /** Flight by velocity `v` for `dt` seconds; `flyThrough` leaves the solids out of it. */
    fly(dt, player, body, t, v) {
      if (!player.flyThrough) {
        if (body.adrift) this.collision.letLoose(t);
        body.adrift = false;
        this._low = t.y + body.stepHeight;
        if (this.collision.boats.length) this.collision.pushOut(t, body.radius, t.y, t.y + body.height); // a boat that comes on moves who hangs in its way
        this.collision.fly(t, v, dt, body.radius, body.height, this._floorAt, this._hold);
        return;
      }
      t.x += v.x * dt;
      t.y += v.y * dt;
      t.z += v.z * dt;
      this.plan.hold(t);
      body.adrift = true; // switched on again inside a building, collision lets the player out
    }

    /**
     * Height of the terrain at (x, z), or of the floor laid there if it is lower: under a building the ground is cut away
     * (`covered`, world/terrain.js), so where it was left higher than the floor nothing is seen of it and nobody stands on it.
     * Of floors one over another (the cellars of a palace) it is the highest that is no higher than `reach`.
     */
    _bare(x, z, reach) {
      const h = this.terrain.heightAt(x, z);
      if (!this.collision.colliders.size || !this.terrain.covered(x, z)) return h;
      const floor = this.collision.groundAt(x, z, Math.min(h + 0.1, reach));
      return floor > h - BURIED ? Math.min(h, floor) : h;
    }

    /** Highest ground (terrain or solid surface up to `reach`) under the body. */
    _ground(t, r, reach) {
      let g = this._bare(t.x, t.z, reach);
      const k = r * 0.8;
      const c = this.collision, w = this.water;
      if (w) {
        g = w.ground(t.x, t.z, reach, g);
        for (const [dx, dz] of c.colliders.size ? SIDES : []) g = Math.max(g, w.ground(t.x + dx * k, t.z + dz * k, reach, -Infinity));
        return g;
      }
      g = Math.max(g, c.groundAt(t.x, t.z, reach));
      if (c.colliders.size) {
        g = Math.max(g, c.groundAt(t.x + k, t.z, reach), c.groundAt(t.x - k, t.z, reach),
          c.groundAt(t.x, t.z + k, reach), c.groundAt(t.x, t.z - k, reach));
      }
      return g;
    }

    /**
     * The top through which a body held in a solid is to be lifted out, else NaN. Not every top over the feet is that of a solid:
     * a lean-to roof or the head of a door may have no underside. Nobody walks into a solid, its sides see to that. So one
     * who walked here from a place where nothing changed is under a roof, unless there is no room under it even to crouch.
     */
    _buried(body, t) {
      const c = this.collision, was = this._was, over = c.insideAt(t.x, t.z, t.y + 0.05);
      let out = over > t.y && over - t.y < LIFT ? over : NaN;
      if (out === out && !(body.grounded && out - t.y < body.crouchHeight) && Math.hypot(t.x - was.x, t.z - was.z) < STRIDE) {
        const now = c.insideAt(was.x, was.z, was.y + 0.05);
        if (now === was.over || (now !== now && was.over !== was.over)) out = NaN;
      }
      was.x = t.x; was.y = t.y; was.z = t.z; was.over = over;
      return out;
    }

    /** Lowest ceiling over the body at or above `minY`. */
    _ceiling(t, r, minY) {
      const c = this.collision;
      if (!c.colliders.size) return Infinity;
      const k = r * 0.8;
      return Math.min(c.ceilingAt(t.x, t.z, minY), c.ceilingAt(t.x + k, t.z, minY), c.ceilingAt(t.x - k, t.z, minY),
        c.ceilingAt(t.x, t.z + k, minY), c.ceilingAt(t.x, t.z - k, minY));
    }

    /** Share of the pace that is left on ground rising (or, below 0, falling) by `grade`. */
    _effort(grade) {
      return grade > 0 ? 1 / (1 + 1.6 * grade) : 1 / (1 + 0.8 * Math.max(0, -grade - 0.1));
    }

    /**
     * Brings the velocity on the ground towards the wish. The part across the wish goes as fast as in braking, so a turn
     * does not drift; the part along it builds up, briskly to a run and more slowly beyond. `grip`: less than 1 in water.
     */
    _stride(dt, player, body, v, wishX, wishZ, grip = 1) {
      const speed = Math.hypot(wishX, wishZ), brake = body.brake * grip;
      if (speed < 1e-4) {
        const now = Math.hypot(v.x, v.z), k = now > 0 && now > brake * dt ? 1 - (brake * dt) / now : 0;
        v.x *= k;
        v.z *= k;
        return;
      }
      const nx = wishX / speed, nz = wishZ / speed, want = speed * this._effort(body.climb);
      let along = v.x * nx + v.z * nz, across = v.x * nz - v.z * nx;
      across -= Math.sign(across) * Math.min(Math.abs(across), brake * dt);
      if (along > want) along = Math.max(want, along - EASE_OFF * dt);
      else along = Math.min(want, along + (along < 0 ? brake : (along < player.runSpeed ? body.accel : body.sprintAccel) * grip) * dt);
      v.x = nx * along + nz * across;
      v.z = nz * along - nx * across;
    }

    /** The feet went from height t.y to `ground` over `dist` metres: how steep it is there, and the eye left behind by it. */
    _tread(body, t, ground, dist) {
      const rise = ground - t.y;
      body.stepOffset = Math.max(-0.4, Math.min(0.4, body.stepOffset - rise));
      if (dist < 1e-5) return;
      const near = 1 - Math.exp(-dist / GRADE_VIEW), far = 1 - Math.exp(-dist / GRADE_LEGS);
      body.grade = Math.max(-0.8, Math.min(0.8, body.grade + near * (rise / dist - body.grade)));
      body.climb = Math.max(-0.8, Math.min(0.8, body.climb + far * (rise / dist - body.climb)));
    }

    /**
     * The eye over the feet. On the ground it hangs on a spring that expects the slope underfoot, so it glides up a stair
     * and does not lag on a hill, and it goes on down for a moment after a landing. `pace` is the speed really made.
     */
    _eye(dt, player, body, v, pace) {
      if (body.grounded) {
        const rise = body.grade * pace, n = Math.max(1, Math.ceil(dt * 90)), h = dt / n;
        for (let i = 0; i < n; i++) {
          body.eyeSpeed += (2 * EYE_SPRING * (rise - body.eyeSpeed) - EYE_SPRING * EYE_SPRING * body.stepOffset) * h;
          body.stepOffset += body.eyeSpeed * h;
        }
        body.stepOffset = Math.max(-0.4, Math.min(0.4, body.stepOffset));
      } else {
        body.stepOffset *= Math.exp(-dt * 10);
        body.eyeSpeed = Math.max(-EYE_FALL, v.y);
      }
      // Steps: bobPhase grows by PI for each, and the foot comes down as it passes a multiple of PI (AudioSystem hears that).
      const moving = body.grounded && pace > 0.4;
      if (moving) body.bobPhase += Math.PI * (1.5 + 0.21 * Math.min(pace, player.sprintSpeed)) * dt;
      else body.bobPhase = (Math.floor(body.bobPhase / Math.PI) + 0.6) * Math.PI; // the first step comes soon after setting off
      const amp = moving && player.headMove ? body.bobBase + body.bobGain * pace : 0;
      body.bobAmp += (amp - body.bobAmp) * Math.min(1, dt * 6);
      return body.curHeight - body.eyeDrop + body.stepOffset - Math.cos(2 * body.bobPhase) * body.bobAmp;
    }

    /** What the water leaves of a wish to go at `speed`: how many times as fast one goes, by how deep one stands in it or that one swims. */
    _wade(body, speed) {
      if (!(body.depth > 0) || !speed) return 1;
      const k = Math.min(1, body.depth / (body.height - body.eyeDrop - WATER.eye));
      const share = 1 - (1 - WATER.pace) * Math.pow(k, 0.7);
      return body.swims ? Math.max(WATER.slow, Math.min(WATER.fast, speed * share)) / speed : Math.min(share, (WATER.fast + (1 - k) * 8) / speed);
    }

    /** The current, on a body that swims or stands deep in the river. It takes hold, and lets go, within a second or two. */
    _carry(dt, body, t) {
      const w = this.water, f = this._flow;
      f[0] = f[1] = 0;
      const k = body.swims ? 1 : body.depth > 0.9 ? 0.3 : 0;
      if (w && k && w.hit.river) w.flow(t.x, t.z, w.hit.off, f);
      const ease = Math.min(1, dt * (k ? 1.5 : 8));
      body.flowX += (f[0] * k - body.flowX) * ease;
      body.flowZ += (f[1] * k - body.flowZ) * ease;
    }

    /**
     * Out of the water: whether one who pushes the way (dx, dz), a unit vector, can get up on what is there. Begins the climb if so.
     * The top may be the rim of a basin, a parapet, a step or a quay; there has to be room over it.
     */
    _climbOut(body, t, dx, dz) {
      const c = this.collision, r = body.radius, highest = body.water + (body.swims || !body.depth ? WATER.quay : WATER.up);
      for (const far of [r + 0.12, r + 0.35, r + 0.9]) {
        const x = t.x + dx * far, z = t.z + dz * far;
        let top = Math.max(c.groundAt(x, z, highest), this._bare(x, z, highest));
        const over = c.insideAt(x, z, top + 0.05); // a block or a rail on it, that one gets over
        if (over > top + 0.05 && over < highest + 1) top = over;
        if (!(top > t.y + body.stepHeight * 0.9) || this.water.isFace(x, z, top)) continue;
        if (c.ceilingAt(x, z, top + 0.05) < top + body.crouchHeight + 0.1) continue;
        const pos = { x, z };
        if (c.pushOut(pos, r, top + body.stepHeight, top + body.height) && Math.hypot(pos.x - x, pos.z - z) > 0.1) continue;
        body.climbs = { from: [t.x, t.y, t.z], to: [pos.x, top, pos.z], t: 0, time: 0.3 + WATER.rise * (top - t.y) };
        return;
      }
    }

    /** Up, and then over the edge. True while it lasts. */
    _climb(dt, body, t, v, eye) {
      const C = body.climbs;
      if (!C) return false;
      C.t = Math.min(1, C.t + dt / C.time);
      const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, up = ease(C.t / 0.75), over = ease((C.t - 0.45) / 0.55);
      t.x = C.from[0] + (C.to[0] - C.from[0]) * over;
      t.z = C.from[2] + (C.to[2] - C.from[2]) * over;
      t.y = C.from[1] + (C.to[1] - C.from[1]) * up;
      v.x = v.y = v.z = body.plunge = 0;
      body.swims = false;
      body.depth = Math.max(0, body.water - t.y);
      if (C.t >= 1) { body.climbs = null; body.grounded = true; body.depth = 0; }
      body.stepOffset = body.eyeSpeed = body.grade = body.climb = body.press = 0;
      if (eye) { eye.eyeHeight = body.curHeight - body.eyeDrop; eye.roll = 0; }
      return true;
    }

    /**
     * Up and down in the water, over the bed at height `ground`. Where it is too deep to stand the body floats, and this returns true; a fall
     * takes it down and it comes up again, the eye always over the water. Where one can stand it is false, and the feet do the rest.
     */
    _float(dt, body, t, v, ground) {
      const w = this.water, level = w ? w.hit.level : -Infinity, was = body.depth;
      const eye = body.height - body.eyeDrop, rest = level - (eye - WATER.eye);
      body.plunge = 0;
      body.depth = Math.max(0, level - Math.max(t.y, ground));
      if (level > -Infinity) body.water = level;
      if (!body.grounded && !body.swims && body.depth > 0 && !was && v.y < -1) body.plunge = -v.y;
      if (!(ground < rest - 0.02) || (body.swims ? body.depth <= 0 : t.y > rest + 0.02 && !(body.depth > 0.4 && !body.grounded))) {
        if (body.swims) { body.swims = false; body.grounded = true; t.y = Math.max(ground, t.y); }
        return false;
      }
      if (!body.swims) { body.swims = true; body.grounded = false; body.fastFall = false; body.stepOffset = body.grade = body.climb = 0; }
      const n = Math.max(1, Math.ceil(dt * 60)), h = dt / n, least = Math.max(ground, level - (eye - WATER.under));
      for (let i = 0; i < n; i++) {
        v.y += ((rest - t.y) * WATER.lift - v.y * WATER.drag) * h;
        t.y += v.y * h;
        if (t.y < least) { t.y = least; v.y = Math.max(0, v.y); }
      }
      body.depth = level - t.y;
      return true;
    }

    /** The height of a swimmer's eye over the feet: on the swell, and up and down with each stroke. `bobPhase` grows by PI for each. */
    _swell(dt, player, body, v) {
      const pace = Math.hypot(v.x, v.z), moving = pace > 0.4;
      this._t = (this._t || 0) + dt;
      if (moving) body.bobPhase += Math.PI * (0.55 + 0.2 * pace) * dt;
      body.bobAmp += ((moving && player.headMove ? 0.03 : 0) - body.bobAmp) * Math.min(1, dt * 3);
      body.stepOffset *= Math.exp(-dt * 8);
      body.eyeSpeed = v.y;
      const swell = Math.sin(this._t * WATER.swell * 6.2832) * 0.6 + Math.sin(this._t * WATER.swell * 10.7) * 0.4;
      return body.curHeight - body.eyeDrop + body.stepOffset + swell * WATER.bob - Math.cos(2 * body.bobPhase) * body.bobAmp;
    }

    update(dt, world) {
      this.collision.afloat = true; // the boats are solid to the player
      this._move(dt, world);
      this.collision.afloat = false;
    }

    _move(dt, world) {
      world.each(['PlayerControlled', 'Body', 'Transform', 'Velocity'], (id, player, body, t, v) => {
        const eye = world.get(id, 'CameraTarget');
        if (player.flying) {
          this._was.x = NaN;
          body.depth = body.flowX = body.flowZ = body.press = body.plunge = 0;
          body.swims = false;
          body.climbs = null;
          if (eye) {
            eye.eyeHeight = body.height - body.eyeDrop;
            eye.roll = 0;
          }
          body.stepOffset = body.eyeSpeed = body.grade = body.climb = body.bobAmp = 0;
          this.fly(dt, player, body, t, v);
          return;
        }
        // Where the city is not built yet (the builder was closed far away), wait: there are no floors or walls to stand on.
        if (this.solidRound && !this.solidRound(t.x, t.z)) {
          v.x = v.y = v.z = 0;
          return;
        }
        if (this._climb(dt, body, t, v, eye)) return;
        // Without the camera on them the player stands still.
        let wishX = eye ? body.wishX : 0, wishZ = eye ? body.wishZ : 0;
        const wishJump = eye && body.wishJump;
        const wishCrouch = eye && body.wishCrouch;
        const r = body.radius;
        const left = this._wade(body, Math.hypot(wishX, wishZ));
        wishX *= left;
        wishZ *= left;
        const pushX = wishX, pushZ = wishZ;

        // Height: crouch at once, as far as the water allows, lie down after a while, stand up only where there is room.
        body.low = wishCrouch && body.mayLie && body.grounded && !body.depth && (body.low > LIE.after || Math.hypot(wishX, wishZ) < 0.1) ? body.low + dt : 0;
        const lies = body.low > LIE.after;
        if (lies) { wishX *= LIE.crawl; wishZ *= LIE.crawl; }
        let want = wishCrouch && !body.swims ? Math.min(body.height, Math.max(lies ? body.lieHeight : body.crouchHeight, body.depth + body.eyeDrop + 0.25)) : body.height;
        if (want > body.curHeight) {
          const room = this._ceiling(t, r, t.y + body.stepHeight) - t.y;
          want = Math.max(body.curHeight, Math.min(want, room));
        }
        body.curHeight += (want - body.curHeight) * Math.min(1, dt * 12);

        // Safety net: a body that starts, or ends up, inside a solid (a spawn
        // on a paved platform, a model placed over it) is lifted out through
        // the top, if that is within a few metres, rather than held fast.
        if (this.collision.colliders.size) {
          this.collision.afloat = false; // not through a boat
          const out = this._buried(body, t);
          this.collision.afloat = true;
          if (out > t.y && !(this.water && this.water.isFace(t.x, t.z, out))) {
            t.y = out;
            v.y = 0;
            body.grounded = true;
          }
        }

        // Along a wall just touched the legs push past it, so it is slid along rather than stuck to.
        if (body.wall > 0) {
          body.wall -= dt;
          const into = wishX * body.wallX + wishZ * body.wallZ;
          if (into < 0) {
            wishX -= body.wallX * into;
            wishZ -= body.wallZ * into;
          }
        }
        // On the ground the legs drive; in the air there is only a little steering, and none without a key.
        if (body.grounded || body.swims) this._stride(dt, player, body, v, wishX, wishZ, 1 - (1 - WATER.grip) * Math.min(1, body.depth / 1.3));
        else if (wishX || wishZ) {
          const dx = wishX - v.x, dz = wishZ - v.z, k = Math.min(1, (body.airAccel * dt) / Math.max(1e-6, Math.hypot(dx, dz)));
          v.x += dx * k;
          v.z += dz * k;
        }

        // Horizontal move in short steps, so nothing thin is stepped through. The current of the river comes on top.
        this._carry(dt, body, t);
        const startX = t.x, startZ = t.z;
        const dist = Math.hypot(v.x + body.flowX, v.z + body.flowZ) * dt;
        let held = false; // by a side that one pushes against
        const steps = Math.max(1, Math.ceil(dist / (r * 0.4)));
        const pos = this._pos;
        for (let i = 0; i < steps; i++) {
          t.x += ((v.x + body.flowX) * dt) / steps;
          t.z += ((v.z + body.flowZ) * dt) / steps;
          pos.x = t.x;
          pos.z = t.z;
          if (this.collision.pushOut(pos, r, t.y + body.stepHeight, t.y + body.curHeight)) {
            // What is run into takes the speed towards it, so nobody shoots off where a wall ends.
            const px = pos.x - t.x, pz = pos.z - t.z, d = Math.hypot(px, pz);
            const into = d > 1e-6 ? (v.x * px + v.z * pz) / d : 0;
            if (into < 0) {
              v.x -= (px / d) * into;
              v.z -= (pz / d) * into;
              body.wallX = px / d;
              body.wallZ = pz / d;
              body.wall = WALL_MEMORY;
            }
            if (d > 1e-6 && pushX * px + pushZ * pz < -0.5 * d * Math.hypot(pushX, pushZ)) held = true;
            t.x = pos.x;
            t.z = pos.z;
          }
        }
        this.plan.hold(t); // on the map, or in the part of it that is loaded
        const went = Math.hypot(t.x - startX, t.z - startZ);
        // In the water, and on the mud under a quay, pushing on against its side takes one up on it.
        const urge = Math.hypot(pushX, pushZ), low = body.depth > 0.2 || !!this.water && this.water.underQuay(t.x, t.z, t.y);
        if (low && !body.depth) body.water = this.water.net.surface;
        const against = held || body.wall > 0 && pushX * body.wallX + pushZ * body.wallZ < -0.5 * urge;
        body.press = low && urge ? Math.max(0, body.press + (against ? dt : -dt)) : 0; // the touch comes and goes
        if (body.press > WATER.press) {
          this._climbOut(body, t, -body.wallX, -body.wallZ);
          body.press = 0;
        }

        // Vertical: stay on the ground, step up and down, or fall.
        const reach = t.y + body.stepHeight; // what can be stepped onto from where the feet were
        const ground = this._ground(t, r, reach);
        if (this._float(dt, body, t, v, ground)) {
          body.jumpWant = body.stood = 0;
          body.jumpHeld = !!wishJump;
          const height = this._swell(dt, player, body, v);
          if (eye) {
            eye.roll = 0;
            eye.eyeHeight = height;
          }
          return;
        }
        body.jumpWant = wishJump && !body.jumpHeld ? JUMP_MEMORY : Math.max(0, body.jumpWant - dt); // one jump for each press
        body.jumpHeld = !!wishJump;
        body.stood = body.grounded ? body.stood + dt : 0;
        if (body.stood > LAND_PAUSE && body.jumpWant > 0 && body.curHeight > body.crouchHeight + 0.2) {
          v.y = body.jumpSpeed * (1 - 0.45 * Math.min(1, body.depth / 1.3));
          body.jumpWant = 0;
          body.grounded = false;
        }
        if (body.grounded) {
          if (ground > t.y - STEP_DOWN - went * 0.5) { // more in a long frame, so that a run downhill stays on the ground
            this._tread(body, t, ground, went);
            t.y = ground;
            v.y = 0;
          } else {
            body.grounded = false; // walked off an edge
            v.y = 0;
          }
        }
        if (!body.grounded) {
          v.y -= body.gravity * (body.fastFall ? FAST_FALL : 1) * dt;
          let ny = t.y + v.y * dt;
          if (v.y > 0) {
            const ceiling = this._ceiling(t, r, t.y + body.stepHeight);
            if (ny + body.curHeight > ceiling) {
              ny = ceiling - body.curHeight;
              v.y = 0;
            }
          }
          if (v.y <= 0 && ny <= ground) {
            const kept = Math.max(0.4, 1 + v.y * 0.07); // the harder the landing, the more of the pace it takes
            v.x *= kept;
            v.z *= kept;
            body.eyeSpeed = Math.max(-EYE_FALL, v.y);
            body.grade = body.climb = 0;
            ny = ground;
            v.y = 0;
            body.grounded = true;
            body.fastFall = false;
          }
          t.y = ny;
        }

        const height = this._eye(dt, player, body, v, went / Math.max(dt, 1e-4));
        if (eye) {
          eye.roll = 0;
          eye.eyeHeight = height;
        }
      });
    }
  }

  /** Keeps what is flying or lying on the ground at the terrain surface. */
  class GroundSnapSystem {
    constructor(terrain) {
      this.name = 'GroundSnap';
      this.order = Rome.SystemOrder.GroundSnap;
      this.terrain = terrain;
    }

    update(dt, world) {
      world.each(['GroundSnap', 'Transform'], (id, snap, t) => {
        const player = world.get(id, 'PlayerControlled');
        if (walking(world, id)) return; // PlayerBodySystem keeps a walker on the ground
        const ground = this.terrain.heightAt(t.x, t.z) + snap.offset;
        t.y = player && player.flying ? Math.max(t.y, ground) : ground;
      });
    }
  }

  class CameraSystem {
    constructor(render) {
      this.name = 'Camera';
      this.order = Rome.SystemOrder.Camera;
      this.camera = render.camera;
      this.half = Math.tan((this.camera.fov * Math.PI) / 360); // of the plain view
    }

    update(dt, world) {
      world.each(['CameraTarget', 'Transform'], (id, target, t) => {
        const fov = (Math.atan(this.half / target.zoom) * 360) / Math.PI;
        if (Math.abs(this.camera.fov - fov) > 1e-4) { // also after a game that was entered while zoomed in
          this.camera.fov = fov;
          this.camera.updateProjectionMatrix();
        }
        this.camera.position.set(t.x, t.y + target.eyeHeight, t.z);
        this.camera.rotation.set(t.pitch, -t.yaw, target.roll || 0);
      });
    }
  }

  Object.assign(Rome.systems, {
    PlayerInputSystem, PlayerBodySystem, GroundSnapSystem, CameraSystem,
  });
})(window.Rome);
