/**
 * Component shapes. Components are plain data: each function here returns a
 * fresh object with defaults and nothing else. Create entities with
 * `world.create({ Transform: C.Transform({ x: 1 }), ... })`.
 */
(function (Rome) {
  'use strict';

  const make = (defaults) => (values) => Object.assign({}, defaults, values);

  Rome.C = {
    /** Position of the feet in world metres. yaw 0 looks north, positive turns east. */
    Transform: make({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }),
    Velocity: make({ x: 0, y: 0, z: 0 }),
    /** `flyThrough`: flight passes through solid things (settings, "Collision when flying" off). `slowFlight`, `slowWalk`: flight, and the walk, go slowly (Z switches the one that applies). `headMove`: the view rises and falls with the steps on foot (settings). */
    PlayerControlled: make({ walkSpeed: 1.9, runSpeed: 6, sprintSpeed: 11, flySpeed: 40, flying: false, flyThrough: false, slowFlight: false, slowWalk: false, headMove: false, streetLight: false, lookSensitivity: 0.0022 }),
    /** The entity the camera sits on: the player. `zoom`: how many times larger things look than with the plain view (the right button, held); `lens`: the same as chosen in the photo mode, which `zoom` goes to. */
    CameraTarget: make({ eyeHeight: 1.6, roll: 0, zoom: 1, lens: 1 }),
    /**
     * The walking body of a player: a vertical capsule of `radius` and
     * `curHeight` (between `crouchHeight` and `height`) that climbs anything
     * lower than `stepHeight`. The eye sits `eyeDrop` below the top. `wish*`
     * are set by input; the rest is kept by PlayerBodySystem. Velocity holds
     * the motion, with y the vertical speed. `accel`, `sprintAccel` (beyond a run),
     * `brake` and `airAccel` are in m/s2. `bobPhase` counts the steps, PI for each.
     * `stepOffset` is how far the eye is from where the feet put it, `eyeSpeed` its
     * own upward speed; `grade` and `climb` the slope underfoot over a short and a longer way.
     * `wall` is how long the wall last touched, facing (`wallX`, `wallZ`), still counts.
     * Where `mayLie` is set, a crouch that is held lies down in the end, `lieHeight` tall; `low` is how long it has been held.
     * In water (world/wading.js) `depth` is how far the feet are under its surface at height `water`, 0 on dry ground; `swims` is true where
     * it is too deep to stand; `plunge` is the speed of a fall into it, in the frame when it happens. `flowX`, `flowZ` is the current that carries
     * the body, `press` how long it has pushed against a side it could climb, and `climbs` the way it is then taken up: { from, to, t, time }, or null.
     */
    Body: make({
      radius: 0.3, height: 1.8, crouchHeight: 1.1, curHeight: 1.8, eyeDrop: 0.15, stepHeight: 0.34,
      jumpSpeed: 3.05, gravity: 11.4, accel: 22, sprintAccel: 8, brake: 30, airAccel: 4,
      bobBase: 0.008, bobGain: 0.002, bobAmp: 0, bobPhase: 0, stepOffset: 0, eyeSpeed: 0, grade: 0, climb: 0,
      jumpHeld: false, jumpWant: 0, stood: 0, wall: 0, wallX: 0, wallZ: 0,
      lieHeight: 0.42, mayLie: false, low: 0,
      water: 0, depth: 0, swims: false, plunge: 0, flowX: 0, flowZ: 0, press: 0, climbs: null,
      grounded: false, fastFall: false, adrift: false, wishX: 0, wishZ: 0, wishJump: false, wishCrouch: false,
    }),
    /**
     * What the view of this entity is aimed at, kept by CrosshairSystem.
     * `active` is true whenever the entity is the view (walking or flying).
     * `kind` and `recordId` name a plan record, or kind is 'terrain' for bare
     * ground; `title`, `category` and `description` are the words to show for
     * it. `distance` is in metres from the eye. `near` is set on bare ground
     * that is described by a named landform: metres from its marked point.
     * `translation` is the English of a written text, which `description` holds too; `about` is the description without it.
     */
    Crosshair: make({ range: 1400, active: false, hit: false, kind: '', recordId: '', title: '', category: '', tag: '', description: '', translation: '', about: '', distance: 0, near: null, x: 0, y: 0, z: 0 }),
    /** Keeps y on the terrain surface. */
    GroundSnap: make({ offset: 0 }),
    /** A three.js object owned by RenderSyncSystem. `follow` copies Transform onto it, and is read when the component is added. */
    Renderable: make({ object: null, follow: false, added: false }),

    // City plan (see the plan's "Components" table).
    Footprint: make({ recordId: '', area: 0, radius: 0 }),
    BuildingKind: make({ type: '', storeys: 1, seed: 0 }),
    Provenance: make({ grade: '', sourceIds: [], fragmentId: '', label: '' }),
    RegionMember: make({ region: 0 }),
    StreetSegment: make({ recordId: '', width: 0, name: '' }),
    Landmark: make({ recordId: '', name: '', dateBuilt: null }),
    ChunkMember: make({ col: 0, row: 0 }),
    /** What stands in the rooms of a building (world/interiors.js); `key` names its collision and its lamps. */
    Interior: make({ key: '' }),
    /** One loaded chunk. Its Renderable is the chunk's single merged mesh. */
    Chunk: make({ key: '', col: 0, row: 0, members: [], detail: 'near' }),
  };
})(window.Rome);
