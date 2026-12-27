/**
 * Game: the composition root. It builds the services, the systems and the
 * world from the plan data, then runs the frame loop.
 */
(function (Rome) {
  'use strict';

  const S = Rome.systems;
  const GIVE_UP = 60; // frames in a row that fail before the game stops

  class Game {
    /**
     * `options.staged`: build nothing yet; call `load(onStep)` (the loading screen does) which builds in
     * steps, yielding to the browser between them so the page can paint. Without it the constructor builds
     * everything at once, as before.
     */
    constructor(canvas, options) {
      this.canvas = canvas;
      this.options = Object.assign({ viewDistance: 1400 }, options);
      this.fps = 0;
      this._counted = this._took = 0; // the frames and the seconds behind it
      this._failed = 0; // frames that failed in a row
      this._last = 0;
      this._frame = this._frame.bind(this);
      if (!this.options.staged) for (const _ of this._build()) { /* run to the end */ }
    }

    /**
     * Builds the game in steps. Each yield is { stage, at }: the stage that is about to run and how far
     * along the whole load it is, 0 to 1. `onStep` is called for each and the returned promise lets the
     * browser paint before the next; the first chunks around the spawn are built last.
     */
    async load(onStep) {
      const paint = () => new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0)));
      const report = (stage, at) => { if (onStep) onStep(stage, at); };
      for (const step of this._build()) {
        report(step.stage, step.at);
        await paint();
      }
      // The first chunks near the spawn, nearest first.
      const NEAR = 350;
      const s = this.streaming;
      s.update(0, this.world);
      const near = (q) => { let n = 0; for (const e of q) if (e.d <= NEAR) n++; return n; };
      const total = Math.max(1, near(s.queue));
      s.finish(); // `update` has begun the nearest one
      while (s.queue.length && s.queue[s.queue.length - 1].d <= NEAR) {
        report('chunks', 0.82 + 0.1 * (1 - near(s.queue) / total));
        await paint();
        const start = performance.now();
        do {
          const { chunk, level } = s.queue.pop();
          s.build(chunk, level);
        } while (s.queue.length && s.queue[s.queue.length - 1].d <= NEAR && performance.now() - start < 40);
      }
      for (const system of [this.eye, this.sync]) system.update(0, this.world); // what has been built goes into the scene, seen from where the player stands
      await this.render.prepare((done, all) => { report('graphics', 0.92 + 0.08 * (done / all)); return paint(); });
      report('ready', 1);
      await paint();
    }

    *_build() {
      const step = (stage, at) => ({ stage, at });
      const canvas = this.canvas;
      yield step('plan', 0.02);
      // Services.
      // How much of the map, and whether with the generated neighbourhoods: the start screen, the settings or the address (ui/start.js).
      const what = Rome.start.choice();
      this.plan = new Rome.CityPlan(Rome.data.snapshot(), what);
      this.plan.monumentsOnly = what.monumentsOnly;
      this.input = new Rome.Input(canvas);
      yield step('textures', 0.08);
      this.render = new Rome.RenderContext(canvas, this.options.viewDistance);
      if (this.plan.paint) {
        Rome.textures.setPaint(this.plan.paint.atlas, true);
        this.plan.paint.onChange = (grown) => Rome.textures.setPaint(this.plan.paint.atlas, grown);
      }
      yield step('ground', 0.14);
      this.terrain = new Rome.Terrain(this.plan);
      // The street-edge fill needs the ground's heights; the derived sources (waterworks, yards,
      // vegetation) and the fill are indexed one at a time, so the loading screen can name each.
      const derived = Rome.derived ? Rome.derived.sources.size : 0;
      let n = 0;
      for (const name of this.plan.useGroundSteps(this.terrain)) {
        yield step(name, 0.2 + 0.5 * (n++ / (derived + 1)));
      }
      yield step('systems', 0.7);
      this.world = new Rome.World();
      this.collision = new Rome.CollisionWorld();
      this.wading = new Rome.wading.Wading(this.plan, this.terrain, this.collision); // the water one can walk into
      this.particles = new Rome.Particles(Rome.emitters.supplyOf(this.plan));
      this.factories = new Rome.Factories(this.world, this.plan, this.terrain, this.render, this.collision, this.particles);

      this.factories.wading = this.wading;

      // Systems.
      const w = this.world;
      w.addSystem(new S.PlayerInputSystem(this.input));
      const body = w.addSystem(new S.PlayerBodySystem(this.plan, this.terrain, this.collision));
      this.ripples = new Rome.Ripples();
      w.addSystem(new S.WadingSystem(this, this.ripples)); // what the water does round the player
      w.addSystem(new S.GroundSnapSystem(this.terrain));
      this.regionTrack = w.addSystem(new S.RegionTrackSystem(this.plan)); // hook for ambient sound and effects
      this.streaming = w.addSystem(
        new S.ChunkStreamingSystem(this.plan, this.factories, { loadRadius: this.options.viewDistance })
      );
      this.sight = w.addSystem(new S.SightSystem(this.plan, this.render, this.streaming)); // how far one sees, by how high one is
      w.addSystem(new S.VelariumSystem(this.plan, this.terrain, this.render, this.factories, this.streaming)); // the awning of the Colosseum
      body.water = this.wading;
      body.solidRound = (x, z) => this.streaming.solidAt(x, z);
      w.addSystem(new S.InteriorSystem(this.plan, this.terrain, this.factories)); // what stands in the rooms of the great buildings
      // The doors and gates that the player opens (world/doors.js).
      this.doors = w.addSystem(new S.DoorSystem(this.plan, this.terrain, this.collision, this.input, new Rome.DoorField(this.render, this.factories), this));
      // The props set down by hand (render/props.js).
      this.props = new Rome.PropField(this.plan, this.terrain, this.render, this.collision, this.particles);
      this.props.factories = this.factories;
      // The fences drawn there (render/fences.js).
      this.fences = new Rome.FenceField(this.plan, this.terrain, this.render, this.collision, this.props);
      this.fences.factories = this.factories;
      this.lamplight = new Rome.Lamplight(this.props, this.particles); // what lamps and fires throw on their surroundings
      this.factories.lampPools(this.lamplight.pools);
      // The edit modes (ecs/systems/editsession.js): one editor, one mode at a time.
      this.edits = new Rome.EditSession(this.plan, this.input);
      this.maxRender = w.addSystem(new S.MaxRenderSystem(this.streaming, this.render, this.edits, this)); // all there is, for a screenshot
      this.travel = w.addSystem(new S.TravelSystem(this.streaming, new Rome.Landing(this.plan, this.terrain, this.collision), this.edits));
      this.tracks = new Rome.Tracks(this.plan, this.terrain, this.render); // the rural roads, worn into the ground
      const services = { plan: this.plan, terrain: this.terrain, tracks: this.tracks, input: this.input, factories: this.factories, streaming: this.streaming,
        flight: body, render: this.render, session: this.edits, props: this.props, fences: this.fences, water: () => this._drawWater() };
      for (const Mode of [S.BuildEditSystem, S.RoadEditSystem, S.AreaEditSystem, S.FillEditSystem, S.FillOverrideEditSystem, S.PaintEditSystem, S.PropEditSystem, S.RecordEditSystem, S.TerrainEditSystem, S.FenceEditSystem]) w.addSystem(new Mode(services));
      this.eye = w.addSystem(new S.CameraSystem(this.render));
      w.addSystem(new S.PropSystem(this.props, this.render));
      w.addSystem(new S.FenceSystem(this.fences, this.render));
      // The words on walls, shops and tombs (render/writing.js).
      this.writing = new Rome.WritingField();
      w.addSystem(new S.WritingSystem(this.writing, this.render));
      this.factories.writingField(this.writing.mesh);
      // The clock, the weather, the rain and the flocks (render/sky.js, rain.js, birds.js). The keys are read here.
      this.sky = this.render.skyClock;
      Rome.sky = this.sky; // other systems read the hour from it: Rome.sky.hour, .daylight, .isNight()
      // What people hang and set out at their windows (world/livedin.js, render/livedin.js). ?nolivedin leaves it out.
      if (!/[?&]nolivedin/.test(window.location.search)) {
        this.livedin = new Rome.LivedInField(this.render, this.factories);
        w.addSystem(new S.LivedInSystem(this.livedin, this.sky));
      }
      this.rain = new Rome.Rain(this.render.openness);
      this.birds = new Rome.Birds(this.plan, this.terrain);
      w.addSystem(new S.SkySystem(this.sky, this.input, this.edits, this.rain, this.birds));
      w.addSystem(new S.LamplightSystem(this.lamplight, this.render));
      w.addSystem(new S.LooseSystem(this.edits, this.factories, this.particles));
      w.addSystem(new S.ParticleSystem(this.particles, this.render));
      w.addSystem(new S.CrosshairSystem(this.render, this.plan));
      this.markers = w.addSystem(new S.MarkerSystem(this.plan, this.terrain, this.render, this));
      this.entrances = w.addSystem(new S.EntranceSystem(this.plan, this.terrain, this.render, this.collision, this));
      this.paintings = w.addSystem(new S.PaintingSystem(this.plan, this.render, this.travel.landing, this)); // where the painters of Rome stood
      this.coins = w.addSystem(new S.CoinSystem(this.plan, this.terrain, this.collision, this.render, this)); // the lost coins, to be found on foot
      const walls = new Rome.Graffiti(this.collision, (x, z) => this.terrain.heightAt(x, z), new Rome.GraffitiBox()); // what the player writes on them, kept in the browser
      this.graffiti = w.addSystem(new S.GraffitiSystem(walls, this.render, this));
      this.cats = w.addSystem(new S.CatSystem(this)); // the street cats, for who gets near one
      this.actions = w.addSystem(new S.ActionSystem(this.render, this, [this.entrances, this.paintings, this.doors, this.cats, this.markers])); // what Enter or a click does here
      this.marks = new Rome.UserMarks(); // the person's own markers, kept in the browser
      this.pins = w.addSystem(new S.UserMarkSystem(this.marks, this.markers, this.render, this.input, this.edits));
      this.travelMark = new Rome.TravelMark(this.plan, this.travel.landing); // the one place set out for, kept in the browser
      w.addSystem(new S.TravelMarkSystem(this.travelMark, this.terrain, this.render, this.travel, this.edits, this.factories));
      this.translation = w.addSystem(new S.TranslationSystem(this)); // the English of a text, above it
      this.overlay = w.addSystem(new S.ProvenanceOverlaySystem());
      this.sync = w.addSystem(new S.RenderSyncSystem(this.render));

      yield step('meshes', 0.74);
      // World.
      for (const mesh of this.terrain.buildMeshes(this.render.groundMaterial)) this.render.addStatic(mesh);
      this.tracks.build();
      if (!/[?&]noboats/.test(window.location.search)) this.river = new Rome.boats.River(this.plan, this.terrain); // its berths keep the shore clear
      this._drawWater();
      // Past the map edge: the ground there and the arcades that carry on (world/beyond.js).
      for (const mesh of Rome.beyond.build(this.plan, this.terrain, this.render.planMaterial)) this.render.addStatic(mesh);
      // The open country round it, seen from the air (render/country.js).
      this.render.country = Rome.country.build(this.plan, this.terrain);
      if (this.render.country) this.render.addStatic(this.render.country);
      this.player = this.factories.player();
      Rome.start.place(this);
      this.factories.particleField();
      this.factories.crowdField(this.ripples);
      this.factories.skyField(this.rain.object);
      this.factories.skyField(this.birds.object);
      // The people (render/crowd.js). ?nocrowd leaves them out.
      if (!/[?&]nocrowd/.test(window.location.search)) {
        this.crowd = new Rome.Crowd();
        this.factories.crowdField(this.crowd);
        // The carts and carriages of the roads (render/vehicles.js, world/carts.js). ?nocarts leaves them out.
        if (!/[?&]nocarts/.test(window.location.search)) {
          this.vehicles = new Rome.Vehicles();
          this.factories.crowdField(this.vehicles);
        }
        // Dogs, flocks and pigeons (render/animals.js, world/animalgen.js). ?noanimals leaves them out.
        if (!/[?&]noanimals/.test(window.location.search)) {
          this.animals = new Rome.Animals();
          this.factories.crowdField(this.animals);
        }
        this.crowdSystem = w.addSystem(new S.CrowdSystem(this.plan, this.terrain, this.crowd, this.render, this.vehicles, this.animals, this.collision, this.edits));
        // The speech bubbles (world/speech.js). ?nospeech leaves them out.
        if (!/[?&]nospeech/.test(window.location.search)) this.speech = w.addSystem(new S.SpeechSystem(this));
      }
      // The boats on the river (world/boats.js, render/boats.js). ?noboats leaves them out.
      if (this.river) {
        this.quayside = new Rome.unloading.Quayside(this.plan, this.terrain, this.river);
        this.fishery = new Rome.fishing.Fishery(this.plan, this.terrain, this.river, (x, z) => this.wading.shore.at(x, z), this.ripples);
        this.boats = new Rome.Boats(this.river, this.terrain, this.quayside, this.fishery);
        this.factories.crowdField(this.boats);
        w.addSystem(new S.BoatSystem(this.river, this.boats, this.render, this.edits, this.quayside, this.fishery, this.crowd || null, new Rome.BoatHulls(this.river, this.collision)));
        if (this.crowdSystem) this.crowdSystem.quayside = this.quayside;
      }
      // The sound (audio/audio.js) starts on the first click or key; ?nosound leaves it out.
      if (!/[?&]nosound/.test(window.location.search)) {
        this.audio = new Rome.Audio();
        this.music = new Rome.Music(this.audio); // audio/music.js
        w.addSystem(new S.AudioSystem(this));
      }

    }

    /** The open water, and again after an edit of it. */
    _drawWater() {
      for (const mesh of this._water || []) this.render.remove(mesh);
      const shore = Rome.shore.chart(this.plan, this.terrain, this.river);
      Rome.riverwater.setMap(shore);
      this._water = Rome.water.buildMeshes(this.plan, this.terrain, this.render.waterMaterial);
      this.wading.open(shore, this._water);
      if (shore) this._water.push(...Rome.shore.buildMeshes(this.plan, this.terrain, shore, this.render.riverMaterial));
      for (const mesh of this._water) this.render.addStatic(mesh);
    }

    start() {
      this._last = performance.now();
      requestAnimationFrame(this._frame);
    }

    _frame(now) {
      // `maxFps` (settings): frames that come sooner than that are skipped, so a fast screen is not drawn more than needed.
      if (this.maxFps && now - this._last < 1000 / this.maxFps - 1.5) { requestAnimationFrame(this._frame); return; }
      // The first frame can bear a time from before `start`: time never runs backwards.
      const dt = Math.max(0, Math.min((now - this._last) / 1000, 0.1));
      this._last = now;
      Rome.clock.advance(dt);
      // The frames of about the last second by the time they took. A mean of the rates of single frames reads far too high as soon as they are uneven.
      if (dt > 0) {
        const fade = Math.exp(-dt);
        this._counted = this._counted * fade + 1;
        this._took = this._took * fade + dt;
        this.fps = this._counted / this._took;
      }

      if (Rome.keys.pressed(this.input, 'evidence')) this.overlay.active = !this.overlay.active;

      // One bad frame does not stop the game, and what went wrong is kept (src/report.js).
      try {
        this.world.update(dt);
        this.render.render();
        if (this.onFrame) this.onFrame(this);
        this._failed = 0;
      } catch (err) {
        this._fault(err);
      }
      this.input.endFrame();
      if (this._failed < GIVE_UP) requestAnimationFrame(this._frame);
    }

    _fault(err) {
      const report = window.RomeReport;
      if (!this._failed) console.error(err);
      report.add('frame', err);
      if (report.isMemory(err)) this.maxRender.set(false, 'Turned off: the browser has run out of memory.');
      if (report.isMemory(err)) { if (!this._failed) report.tell(report.FULL); } else if (this._failed + 1 === GIVE_UP) {
        report.tell('The picture has stopped: ' + report.text(err) + '. Save your changes, then reload the page.');
      }
      this._failed++;
    }
  }

  Rome.Game = Game;
})(window.Rome);
