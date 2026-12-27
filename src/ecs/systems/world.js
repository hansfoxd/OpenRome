/** Chunk streaming, the crosshair, the evidence-grade overlay and the bridge to three.js. */
(function (Rome) {
  'use strict';

  /**
   * Loads the plan chunks near the camera target and unloads the ones that
   * fall behind. Only chunks that hold records are ever created, and building
   * is spread over frames so walking never stalls.
   */
  const boxes = new Map(); // model id -> footprint box of its L0 in the model's frame, r its farthest reach and `top` its height

  function modelBox(id) {
    if (boxes.has(id)) return boxes.get(id);
    const m = Rome.models.get(id);
    let b = null;
    if (m && m.L0) {
      b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, r: 0, top: 0 };
      for (const part of m.L0) {
        const p = part.positions;
        for (let i = 0; i < p.length; i += 3) {
          b.x0 = Math.min(b.x0, p[i]); b.x1 = Math.max(b.x1, p[i]);
          b.z0 = Math.min(b.z0, p[i + 2]); b.z1 = Math.max(b.z1, p[i + 2]);
          b.top = Math.max(b.top, p[i + 1]);
        }
      }
      b.r = Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2;
    }
    boxes.set(id, b);
    return b;
  }

  Rome.modelBox = modelBox;

  const LEAVE = 30; // chunks taken away in a frame at most: on the way down from high up most of the city goes
  const WARM_MS = 2;
  const REFRESH_MS = 10; // a frame, while changed chunks wait to be drawn again: the person is looking at them

  class ChunkStreamingSystem {
    constructor(plan, factories, options) {
      this.name = 'ChunkStreaming';
      this.order = Rome.SystemOrder.ChunkStreaming;
      this.plan = plan;
      this.factories = factories;
      this.setReach(options.loadRadius);
      this.budgetMs = options.budgetMs || 4;
      this.loaded = new Map(); // key -> entity id
      this.levels = new Map(); // key -> level of detail it is drawn at (render/lod.js)
      this.rush = 0; // ms a frame for building, when it is more than `budgetMs` (ecs/systems/maxrender.js)
      this.queue = [];
      this.sharp = null; // keys of the chunks a still view wants in full, however far they are (`sharpen`), or null
      this.fair = null; // the same for chunks that need not be in full, but better than flat shells
      this.stale = new Set(); // keys of loaded chunks that wait to be drawn again (`refresh`)
      this._lastKey = null;
      this.placed = 0; // goes up whenever a chunk comes or goes
      this._eye = { x: 0, z: 0, h: 0 }; // where the camera is, and how high above the ground
    }

    /**
     * Distance of the camera (x, z) from `chunk` for level of detail and loading: to the chunk centre, or, if the chunk holds a
     * landmark whose model is wider than a chunk (the Circus Maximus is 621 m long, all filed in the chunk of its centre), to the
     * nearest point of that model's footprint box, so standing at the far end of it is still 'near'.
     */
    distanceTo(chunk, x, z) {
      const c = this.plan.chunkCentre(chunk.col, chunk.row);
      let d = Math.hypot(c[0] - x, c[1] - z);
      for (const l of chunk.landmarks) {
        const box = modelBox(l.modelId);
        if (!box || box.r < this.plan.chunkSize) continue;
        const h = ((l.headingDeg || 0) * Math.PI) / 180, co = Math.cos(h), si = Math.sin(h);
        const dx = x - l.position[0], dz = z - l.position[1];
        const px = dx * co + dz * si, pz = -dx * si + dz * co; // the camera in the model's own frame
        const ex = Math.max(box.x0 - px, 0, px - box.x1), ez = Math.max(box.z0 - pz, 0, pz - box.z1);
        d = Math.min(d, Math.hypot(ex, ez));
      }
      return d;
    }

    /** The level `chunk` should be drawn at from where the camera is now. */
    levelOf(chunk) { return this._levelAt(chunk, this.distanceTo(chunk, this._eye.x, this._eye.z)); }

    /** The same, with the camera `d` metres away over the ground. */
    _levelAt(chunk, d) {
      if (this.sharp && this.sharp.has(chunk.key)) return 'near';
      const level = Rome.lod.levelFor(Math.hypot(d, this._eye.h), this.levels.get(chunk.key) || null);
      return level === 'far' && this.fair && this.fair.has(chunk.key) ? 'mid' : level;
    }

    /** Loads chunks up to `radius` metres from the camera. */
    setReach(radius) {
      if (this.loadRadius === radius) return;
      this.loadRadius = radius;
      this.unloadRadius = radius + this.plan.chunkSize * 2;
      this._lastKey = null;
    }

    /** Builds the chunks `keys` (a Set) in full and before the others, however far they are, until this is called again; null: none. For a view that stands still, and for a flight that is known ahead (tours/show.js). `fair`: more keys, for mid at least. `soon`: keys that are built as they would be, but before the rest. */
    sharpen(keys, fair, soon) {
      this.sharp = keys;
      this.fair = fair || null;
      this.soon = soon || null;
      this._lastKey = null;
    }

    /** How many of the chunks that `sharpen` named are still to be built. */
    blunt() {
      let n = 0;
      if (this.sharp) for (const key of this.sharp) if (this.levels.get(key) !== 'near') n++;
      if (this.fair) for (const key of this.fair) if ((this.levels.get(key) || 'far') === 'far') n++;
      return n;
    }

    /** How many triangles the chunk `key` is drawn with, if it is drawn at `level`; else 0. */
    trianglesOf(key, level) {
      const id = this.levels.get(key) === level ? this.loaded.get(key) : undefined;
      const r = id !== undefined && this.factories.world.get(id, 'Renderable'), g = r && r.object && r.object.geometry;
      return g ? g.getAttribute('position').count / 3 : 0;
    }

    /** True where what stands at (x, z) is built in full, and so solid. */
    solidAt(x, z) {
      const key = this.plan.chunkCol(x) + ',' + this.plan.chunkRow(z);
      return this.levels.get(key) === 'near' || !this.plan.chunks.has(key);
    }

    /** Builds `chunk` at the level it should have, replacing what is loaded of it. */
    build(chunk, level) {
      const old = this.loaded.get(chunk.key);
      if (old !== undefined) this.factories.unloadChunk(old);
      level = level || this.levelOf(chunk);
      this.loaded.set(chunk.key, this.factories.chunk(chunk, level));
      this.placed++;
      this.levels.set(chunk.key, level);
      this.stale.delete(chunk.key);
    }

    /** Draws the chunks `keys` again over the next frames, the nearest first; until each is ready the old one stays. */
    refresh(keys) {
      for (const key of keys) {
        if (this.loaded.has(key)) this.stale.add(key);
        if (this._job && this._job.chunk.key === key) this._job = null; // begun from the old records
      }
      this._lastKey = null;
    }

    /** Draws the chunks `keys` again, in this frame, after their plan records changed. */
    reload(keys) {
      if (this._job && keys.has && keys.has(this._job.chunk.key)) this._job = null; // it would come out stale
      else if (this._job && Array.isArray(keys) && keys.includes(this._job.chunk.key)) this._job = null;
      for (const key of keys) {
        const chunk = this.plan.chunks.get(key);
        const id = this.loaded.get(key);
        if (!chunk || id === undefined) continue;
        this.build(chunk, this.levels.get(key));
      }
      this._lastKey = null; // a chunk that has just got roads may need loading
    }

    update(dt, world) {
      const target = world.first(['CameraTarget', 'Transform']);
      if (!target) return;
      const t = target[2];
      const plan = this.plan;
      // Height above the ground counts as distance: from 400 m up nothing is near, whatever is underneath.
      const h = Math.max(0, t.y - (plan.ground ? plan.ground.heightAt(t.x, t.z) : 0));
      const key = plan.chunkCol(t.x) + ',' + plan.chunkRow(t.z) + ',' + Math.floor(h / 40);
      this._eye.x = t.x;
      this._eye.z = t.z;
      this._eye.h = h;

      if (key !== this._lastKey) {
        this._lastKey = key;
        const queue = [];
        let left = 0;
        for (const chunk of plan.chunks.values()) {
          const d = this.distanceTo(chunk, t.x, t.z);
          const id = this.loaded.get(chunk.key);
          const asked = this.sharp && this.sharp.has(chunk.key); // also beyond the view distance: a tour leaps there soon
          if (id === undefined && (asked || d <= this.loadRadius)) queue.push({ chunk, d, level: this._levelAt(chunk, d) });
          else if (id !== undefined && d > this.unloadRadius && !asked) {
            if (++left > LEAVE) { this._lastKey = null; continue; } // the rest in the next frames
            this.factories.unloadChunk(id);
            this.placed++;
            this.loaded.delete(chunk.key);
            this.levels.delete(chunk.key);
            this.stale.delete(chunk.key);
          } else if (id !== undefined) {
            const level = this._levelAt(chunk, d);
            if (level !== this.levels.get(chunk.key) || this.stale.has(chunk.key)) queue.push({ chunk, d, level }); // moved into another level, or changed
          }
        }
        const sharp = this.sharp, next = (key) => (this.fair && this.fair.has(key)) || (this.soon && this.soon.has(key)), late = (q) => (sharp && !sharp.has(q.chunk.key) ? (next(q.chunk.key) ? 1 : 2) : 0);
        queue.sort((a, b) => late(b) - late(a) || b.d - a.d); // nearest last, so pop() takes it first
        this.queue = queue;
      }

      // Chunks are built a few milliseconds a frame: a chunk in progress is a generator (factories.chunkSteps) that is
      // advanced until the budget is spent, then picked up again next frame. One that is heavy no longer stops a frame.
      if (this._job || this.queue.length) {
        const start = performance.now(), budget = Math.max(this.stale.size ? REFRESH_MS : this.budgetMs, this.rush);
        do {
          if (!this._job) {
            const { chunk, level } = this.queue.pop();
            if (this.loaded.has(chunk.key) && this.levels.get(chunk.key) === level && !this.stale.has(chunk.key)) continue; // built meanwhile
            this._job = { chunk, level, steps: this.factories.chunkSteps(chunk, level) };
          }
          const job = this._job;
          let r;
          do { r = job.steps.next(); } while (!r.done && performance.now() - start < budget);
          if (r.done) {
            this._job = null;
            // The camera may have left it behind while it was built, or come back: then what is there already may be right,
            // and a cheap chunk without collision must not take the place of a near one.
            const want = this.levelOf(job.chunk), as = this.levels.get(job.chunk.key);
            if (want !== job.level) this._lastKey = null; // look again
            if (((this.sharp && this.sharp.has(job.chunk.key)) || this.distanceTo(job.chunk, this._eye.x, this._eye.z) <= this.unloadRadius) && (want === job.level || want !== as)) this._place(job.chunk, job.level, r.value);
          }
        } while ((this._job || this.queue.length) && performance.now() - start < budget);
      } else {
        this._warm(t);
      }
    }

    /** Builds the chunk that is in progress to its end, now. */
    finish() {
      const job = this._job;
      if (!job) return;
      let r;
      do r = job.steps.next(); while (!r.done);
      this._job = null;
      this._place(job.chunk, job.level, r.value);
    }

    /** Puts a chunk built by `factories.chunkSteps` into the world, in place of what it replaces. */
    _place(chunk, level, create) {
      const old = this.loaded.get(chunk.key);
      if (old !== undefined) this.factories.unloadChunk(old);
      const id = create();
      this.loaded.set(chunk.key, id);
      this.placed++;
      if (old !== undefined) { const r = this.factories.world.get(id, 'Renderable'); if (r) r.urgent = true; } // it takes another's place: no frame without it (render/fartiles.js)
      this.levels.set(chunk.key, level);
      this.stale.delete(chunk.key);
    }

    /**
     * With nothing to build, gets the big landmarks' foundations ready (footprint raster and wall segments, up to 200 ms
     * for the largest), nearest the camera first, so the first build of a chunk flown into is short. It does WARM_MS of it a frame.
     */
    _warm(t) {
      if (!Rome.foundations || !Rome.foundations.prepareSteps) return;
      if (this._warming) {
        const start = performance.now();
        while (performance.now() - start < WARM_MS) if (this._warming.next().done) { this._warming = null; return; }
        return;
      }
      if (!this._cold) {
        this._cold = this.plan.records('landmarks').filter((r) => r.modelId && Array.isArray(r.position) && this.plan.builtRecord(r));
      }
      if (!this._cold.length) return;
      const ground = this.plan.ground;
      if (!ground) return;
      let best = 0, bd = Infinity;
      for (let i = 0; i < this._cold.length; i++) {
        const p = this._cold[i].position, d = Math.hypot(p[0] - t.x, p[1] - t.z);
        if (d < bd) { bd = d; best = i; }
      }
      const rec = this._cold[best];
      this._cold[best] = this._cold[this._cold.length - 1];
      this._cold.pop();
      this._warming = Rome.foundations.prepareSteps(rec, ground);
    }
  }

  /**
   * Names what the view is aimed at while walking or flying: the
   * plan record under the middle of the screen, with its category and short
   * description from the plan. Bare ground is described by the nearest named
   * landform within reach, since a landform is a point and has no surface of
   * its own. Looks a few times a second, not every frame.
   */
  class CrosshairSystem {
    constructor(render, plan) {
      this.name = 'Crosshair';
      this.order = Rome.SystemOrder.Crosshair;
      this.render = render;
      this.plan = plan;
      this.interval = 0.1;
      this.landformReach = 400;
      this.springReach = 25; // a spring is a spot, not a hill or a valley: it names only the ground beside it
      this._wait = 0;
    }

    update(dt, world) {
      this._wait -= dt;
      const look = this._wait <= 0;
      if (look) this._wait = this.interval;
      world.each(['Crosshair', 'CameraTarget'], (id, cross) => {
        if (!look && cross.active) return;
        cross.active = true;
        this._aim(cross, this.render.pickCentre(cross.range));
      });
    }

    _aim(cross, hit) {
      cross.hit = !!hit;
      cross.near = null;
      cross.translation = cross.about = '';
      if (!hit) {
        cross.kind = cross.recordId = cross.title = cross.category = cross.tag = cross.description = '';
        return;
      }
      let kind = hit.kind;
      let rec = kind === 'terrain' ? null : this.plan.get(kind, hit.id);
      const lettered = kind !== 'decor' && Rome.decor && Rome.decor.at && hit.kind !== 'terrain' ? Rome.decor.at(hit.x, hit.y, hit.z) : '';
      if (lettered) { kind = 'decor'; rec = Rome.decor.recordOf(this.plan, lettered) || rec; }
      // a crossroads shrine is named and its dedication read out, though it is drawn with the statues or the street-edge fill
      else if (rec && (kind === 'statues' || kind === 'fills') && Rome.compita) rec = Rome.compita.at(kind, hit.x, hit.z) || rec;
      if (!rec) {
        let best = this.landformReach;
        for (const r of this.plan.records('landforms')) {
          if (!Rome.schema.isPoint(r.position)) continue;
          const d = Math.hypot(r.position[0] - hit.x, r.position[1] - hit.z);
          if (d < best && (r.type !== 'spring' || d < this.springReach)) {
            best = d;
            rec = r;
          }
        }
        if (rec) {
          kind = 'landforms';
          cross.near = best;
        }
      }
      cross.distance = hit.distance;
      cross.x = hit.x; cross.y = hit.y; cross.z = hit.z; // plan coordinates of the point aimed at, as in the data files
      if (rec) {
        const words = Rome.schema.describe(kind, rec);
        cross.kind = kind;
        cross.recordId = rec.id;
        cross.title = words.title;
        cross.category = words.category;
        cross.tag = words.tag;
        if (kind === 'landmarks' && !Rome.models.get(rec.modelId)) cross.category += ', not yet modelled';
        cross.description = words.description;
        if (rec.translation) { cross.translation = rec.translation; cross.about = rec.description || ''; }
      } else {
        cross.kind = 'terrain';
        cross.recordId = '';
        cross.title = 'Ground';
        cross.category = 'terrain';
        cross.tag = '';
        cross.description = 'Open ground at ' + hit.y.toFixed(0) + ' m above sea level, with no named landform nearby.';
      }
    }
  }

  /** Development overlay: colours every plan object by its evidence grade. */
  class ProvenanceOverlaySystem {
    constructor() {
      this.name = 'ProvenanceOverlay';
      this.order = Rome.SystemOrder.ProvenanceOverlay;
      this.active = false;
    }

    update(dt, world) {
      // Idle, it did nothing but walk all 1,200 chunk entities every frame (0.3 ms): it runs while the overlay is on, and once more to switch it off.
      if (!this.active && !this._was) return;
      this._was = this.active;
      const which = this.active ? 'grade' : 'base';
      const tiles = Rome.game && Rome.game.render.farTiles;
      if (tiles) tiles.setOn(!this.active); // the grades are colours of the chunks' own meshes
      world.each(['Chunk', 'Renderable'], (id, chunk, r) => {
        const colors = r.object.userData.colors;
        if (colors && r.object.geometry.getAttribute('color') !== colors[which]) {
          r.object.geometry.setAttribute('color', colors[which]);
          if (!this.active) colors.drop();
        }
      });
    }
  }

  /** The only system that adds, moves or removes three.js objects. */
  class RenderSyncSystem {
    constructor(render) {
      this.name = 'RenderSync';
      this.order = Rome.SystemOrder.RenderSync;
      this.render = render;
      this._hooked = false;
      this._seen = -1; // the world's count of Renderables that came or went, when they were last walked
      this._moving = []; // those that follow their Transform, as [id, Renderable]
    }

    update(dt, world) {
      if (!this._hooked) {
        this._hooked = true;
        world.onRemove('Renderable', (r) => {
          if (r.object && r.added && this.render.farTiles) this.render.farTiles.remove(r.object);
          if (r.object && r.added) this.render.remove(r.object);
        });
      }
      // There are over a thousand, nearly all of them chunks that never move: they are walked only when one has come or gone.
      const n = world.changes('Renderable');
      if (n !== this._seen) {
        this._seen = n;
        this._moving.length = 0;
        world.each(['Renderable'], (id, r) => {
          if (!r.added) {
            r.added = true;
            this.render.addStatic(r.object);
            const c = this.render.farTiles && world.get(id, 'Chunk');
            if (c && c.detail === 'far') this.render.farTiles.add(c, r.object, !!r.urgent);
          }
          if (r.follow) this._moving.push([id, r]);
        });
      }
      for (const [id, r] of this._moving) {
        const t = world.get(id, 'Transform');
        if (t) {
          r.object.position.set(t.x, t.y, t.z);
          r.object.rotation.y = -t.yaw;
          r.object.updateMatrix();
          r.object.updateMatrixWorld(true);
        }
      }
    }
  }

  Object.assign(Rome.systems, { ChunkStreamingSystem, CrosshairSystem, ProvenanceOverlaySystem, RenderSyncSystem });
})(window.Rome);
