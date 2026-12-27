/**
 * The plan's record types. This one description drives the editor's forms,
 * validation, the data files and the game's factories, so a new field is added
 * here and nowhere else.
 *
 * Every drawn type has a `category`, the general category its records fall
 * back on, and the `identity` fields (category, description) that the game
 * shows under the crosshair.
 *
 * Field types: text, longtext, number, int, select, ids (list of record ids of
 * `ref`), ints (list of whole numbers), json.
 * Geometry: { key, shape: polygon | line | point, frame: world | wall }.
 *
 * The terrain is not a list of records. It is one heightfield (format in
 * world/terrain.js) that carries its own grade, sourceIds and notes.
 */
(function (Rome) {
  'use strict';

  /** The evidence grades, best first. `basis` is the short rule for the editors, `name` and `about` tell the player (ui/gradelegend.js). */
  const GRADES = {
    A: { label: 'A', basis: 'Remains in place, alone or with the marble plan, fix site and plan', color: '#3f9b57',
      name: 'Well proven', about: 'Enough of it survives in place to know where it stood and what its ground plan was.' },
    B: { label: 'B', basis: 'Known in part: a marble plan fragment alone, or few remains', color: '#3d7fc4',
      name: 'Partly proven', about: 'Only a piece of the marble plan of Rome shows it, or only some of its ruins were found.' },
    C: { label: 'C', basis: 'Named in texts, position the best estimate of scholars', color: '#d39a2c',
      name: 'Known from texts', about: 'Ancient texts name it, but its place is the best estimate of scholars.' },
    D: { label: 'D', basis: 'Inferred fill from typology and counts', color: '#8d8d8d',
      name: 'Inferred', about: 'No direct evidence for it here. It is filled in from what was usual in Rome.' },
  };
  const UNGRADED_COLOR = '#c2493d';
  const GRADE_KEYS = Object.keys(GRADES);

  const BUILDING_TYPES = [
    'taberna', 'insula', 'domus', 'horrea', 'balneum', 'porticus', 'temple',
    'theatre', 'circus', 'amphitheatre', 'open', 'plaza', 'other',
  ];
  /** Paving of a `plaza`. */
  const PLAZA_PAVINGS = ['travertine', 'marble', 'basalt', 'gravel', 'sand'];

  /**
   * The kinds of road: `vicus` (neighbourhood street, the
   * default), `angiportus` (service alley), `via_publica` (paved state road),
   * `via_monumentalis` (processional street), `clivus` (stepped hill street),
   * `scalae` (public stairway up a hill, K01i), `glareata` (gravel road), `terrena` (earth track), `vicinalis` (rural road between farms, K01j), `footpath` (a narrow path drawn by hand, K01g) and `iter`
   * (a route through a square, K01h: people take it, nothing is drawn of it).
   */
  /** What stands along a street. */
  const FRONTAGES = ['auto', 'arcade'];
  const ROAD_KINDS = ['vicus', 'angiportus', 'via_publica', 'via_monumentalis', 'clivus', 'scalae', 'glareata', 'terrena', 'vicinalis', 'footpath', 'iter'];
  const PAVINGS = ['munita_basalt', 'munita_slab', 'glareata', 'terrena'];

  const WATER_TYPES = ['river', 'basin', 'canal', 'marsh'];
  const WATERCOURSE_TYPES = ['stream', 'canal', 'sewer'];
  /**
   * How an aqueduct stretch is carried, in Frontinus' terms: `arcade` (opus
   * arcuatum), `substruction` (a solid wall, substructio) or `underground`
   * (rivus subterraneus). Only the first two are drawn in the game.
   */
  const AQUEDUCT_STRUCTURES = ['arcade', 'substruction', 'underground'];
  /** Facing of an aqueduct's masonry. Each is a key in render/palette.js. */
  const AQUEDUCT_FACINGS = ['tufa', 'travertine', 'brick'];
  /** The tank an aqueduct ends in, where it ends inside the plan. */
  const AQUEDUCT_TERMINALS = ['castellum', 'piscina', 'none'];
  /**
   * How a stretch of a city wall is built: `agger` (a wall backed by an earth
   * rampart, with a ditch in front), `scarp` (a wall facing the edge of a
   * cliff) or `curtain` (a free-standing wall on level or sloping ground).
   */
  const WALL_STRUCTURES = ['agger', 'scarp', 'curtain'];
  /**
   * What had become of a wall by the plan's date: `standing` (still read as a
   * wall), `absorbed` (built against, through or over, and seen only in
   * parts) or `gone` (pulled down). Walls are drawn as an outline only, in the
   * editor and on the ground in the game.
   */
  const WALL_STATES = ['standing', 'absorbed', 'gone'];
  /**
   * The gate parts of kit K04. `half` is how far
   * the part reaches along the wall each side of the gate, where the wall stops; `open` is half the (middle) opening;
   * `on` is a further part laid on it.
   */
  const GATE_DESIGNS = {
    towers: { model: 'gate_towers', half: 8, open: 2.4 },
    tower: { model: 'gate_tower', half: 8, open: 2.4 },
    horned: { model: 'gate_towers', half: 8, open: 2.4, on: 'gate_horned_head' },
    double: { model: 'gate_double', half: 8, open: 2.4 },
    aqueduct: { model: 'gate_aqueduct', half: 5, open: 2.4 },
    arch_single: { model: 'gate_arch_single', half: 5, open: 2.4 },
    arch_triple: { model: 'gate_arch_triple', half: 10.5, open: 2.5 },
    agger: { model: 'gate_agger', half: 7.2, open: 2.4 },
  };
  /**
   * Gates whose form is told apart from the rest. In AD 211 four had been rebuilt or kept as arches. The Porta Carmentalis had two
   * passages, one of them shunned (Livy 2.49), and the Porta Raudusculana a bronze head with horns over it (Valerius
   * Maximus 5.6.3). The hill gates with one tower are a guess, so that not all are alike.
   */
  const GATE_FORMS = {
    'Porta Caelimontana': 'arch_single', 'Porta Trigemina': 'arch_single', 'Porta Esquilina': 'arch_triple', 'Porta Capena': 'aqueduct',
    'Porta Carmentalis': 'double', 'Porta Raudusculana': 'horned',
    'Porta Lavernalis': 'tower', 'Porta Sanqualis': 'tower', 'Porta Salutaris': 'tower', 'Porta Quirinalis': 'tower',
  };
  /** The design of a gate, from its name and the structures of the walls that meet it. */
  function gateDesign(rec, structures) {
    const named = GATE_FORMS[rec.name];
    if (named) return GATE_DESIGNS[named];
    if (structures && structures.length && structures.every((k) => k === 'agger')) return GATE_DESIGNS.agger;
    return GATE_DESIGNS.towers;
  }
  /** Whether a stretch of city wall is drawn in the game: only the standing wall of the agger. */
  function wallShown(rec) {
    return rec.state === 'standing' && rec.structure === 'agger';
  }
  /** A gate with no recorded state is drawn as standing (the spec's default). */
  function gateShown(rec) {
    return !rec.state || rec.state === 'standing';
  }
  const LANDFORM_TYPES = ['hill', 'spur', 'saddle', 'valley', 'plain', 'island', 'spring', 'mound']; // a mound is made ground: a heap of sherds (world/groundcover.js)
  /**
   * Street-edge fill is derived from the streets and buildings, with no
   * record. A `fills` record overrules it for the strip or junction pocket nearest its point (within 10 m):
   * `kit` auto (the spec's tables), none (leave bare), margin (K19), tabernae (K20), portico (K21),
   * square (K22) or wall (K24 only); `furniture` auto, none, lacus (K13), shrine (K23), bench or tree.
   */
  const FILL_KITS = ['auto', 'none', 'margin', 'tabernae', 'portico', 'square', 'wall'];
  const FILL_FURNITURE = ['auto', 'none', 'lacus', 'shrine', 'bench', 'tree'];
  /**
   * What had become of a water by the plan's date: `open` to the sky,
   * `covered` (running underground in a sewer) or `gone` (drained or filled).
   * Only open water is drawn in the game.
   */
  const WATER_STATES = ['open', 'covered', 'gone'];

  /**
   * The general category of an object, in plain words. It is shown with the
   * object's description under the crosshair in the game. Each record type
   * has one it falls back on (`category` in KINDS) when a record gives none.
   */
  const CATEGORIES = [
    'building', 'open space', 'monument', 'street', 'water supply', 'fortification', 'water', 'terrain', 'person',
  ];
  /** What a landmark was for, shown with its general category under the crosshair. */
  const LANDMARK_USES = [
    'religious', 'civic', 'military', 'infrastructure', 'entertainment', 'baths', 'palace', 'gardens',
    'commercial', 'funerary', 'commemorative',
  ];
  /** Icons for landmarks that are to be told from others of the same use (render/icons.js). */
  const LANDMARK_ICONS = ['popina', 'lupanar'];
  /** Longest description that fits under the crosshair on one or two lines. */
  const DESCRIPTION_LENGTH = 140;
  /**
   * The short tag beside the title on the crosshair's card, for what is not known from the sources: Inferred (the thing is
   * likely, its place and look are worked out), Invented (made up for the game) or Unchecked (after a known text whose
   * wording was not checked). What is known has none. Never say this in a description: set `tag`, or let the kind's
   * `tag(rec)` below or a generated piece's grade D give it (`tagOf`).
   */
  const TAGS = ['Inferred', 'Invented', 'Unchecked'];

  /** Storey height in metres, from the plan's modelling rules. */
  const STOREY_HEIGHT = 3.2;
  /** Last year (AD) that may appear in the city. */
  const LATEST_YEAR = 211;

  /** What the object is, for the player: shown under the crosshair in the game. */
  const identity = [
    { key: 'english', label: 'English names', type: 'text', hint: 'What it is called in English, the common name first, with commas between: the travel menu (L) finds it by these' },
    { key: 'category', label: 'General category', type: 'select', options: CATEGORIES },
    { key: 'description', label: 'Short description', type: 'text', maxLength: DESCRIPTION_LENGTH,
      hint: 'One sentence, shown under the crosshair in the game. That something is a guess goes in the tag' },
    { key: 'tag', label: 'Tag', type: 'select', options: TAGS, hint: 'Shown beside the title, for what is not known from the sources; blank is what the kind gives' },
  ];

  const provenance = [
    { key: 'grade', label: 'Evidence grade', type: 'select', options: GRADE_KEYS, required: true },
    { key: 'sourceIds', label: 'Sources', type: 'ids', ref: 'sources', required: true },
    { key: 'notes', label: 'Notes', type: 'longtext' },
  ];

  const KINDS = {
    sources: {
      label: 'Source', plural: 'Sources', prefix: 'src',
      title: (r) => r.ref,
      fields: [
        { key: 'ref', label: 'Short reference', type: 'text', required: true },
        { key: 'kind', label: 'Kind', type: 'select', options: ['fragment', 'excavation', 'text', 'synthesis', 'survey'], required: true },
        { key: 'url', label: 'Link', type: 'text' },
        { key: 'notes', label: 'Notes', type: 'longtext' },
      ],
    },
    fragments: {
      label: 'Fragment group', plural: 'Fragment groups', prefix: 'frag',
      title: (r) => (r.group ? 'Group ' + r.group : ''),
      geometry: { key: 'outline', shape: 'polygon', frame: 'wall' },
      fields: [
        { key: 'group', label: 'Group number', type: 'text', required: true },
        { key: 'fit', label: 'Fit (dx, dz in m, rotationDeg)', type: 'json', hint: '{"dx": 0, "dz": 0, "rotationDeg": 0}' },
        { key: 'residual', label: 'Residual (m)', type: 'number', min: 0 },
        { key: 'controlPoints', label: 'Control points', type: 'json', hint: '[{"wall": [u, v], "world": [x, z], "sourceId": ""}]' },
        { key: 'sourceIds', label: 'Sources', type: 'ids', ref: 'sources', required: true },
        { key: 'notes', label: 'Notes', type: 'longtext' },
      ],
    },
    footprints: {
      label: 'Footprint', plural: 'Footprints', prefix: 'fp', category: 'building',
      title: (r) => r.name || r.label || r.type,
      tag: (r) => (r.grade === 'D' ? 'Inferred' : ''),
      geometry: { key: 'polygon', shape: 'polygon', frame: 'world' },
      fields: [
        { key: 'type', label: 'Type', type: 'select', options: BUILDING_TYPES, required: true },
        { key: 'name', label: 'Name', type: 'text', hint: 'Ancient or modern name of a square (type plaza)' },
        { key: 'place', label: 'Name on the screen', type: 'text', hint: 'What the place is called in the bar when the player is in it (plan/whereabouts.js). Blank takes the name' },
        { key: 'level', label: 'Paving level (m above sea level)', type: 'number', hint: 'Plaza only. Ground is levelled to it by tools/ground.js; blank takes the highest ground under the outline' },
        { key: 'paving', label: 'Paving', type: 'select', options: PLAZA_PAVINGS, hint: 'Plaza only. Blank is travertine' },
        { key: 'drill', label: 'Drill ground (1 = yes)', type: 'int', min: 0, max: 1, hint: 'Plaza only. Soldiers train here in formation by day and passers-by keep off it. They find their places by themselves in whatever outline it has (world/drill.js)' },
        { key: 'storeys', label: 'Storeys', type: 'int', min: 0, max: 8 },
        { key: 'label', label: 'Label as carved', type: 'text' },
        { key: 'region', label: 'Region (1 to 14)', type: 'int', min: 1, max: 14 },
        { key: 'fragmentId', label: 'Fragment group', type: 'ids', ref: 'fragments', single: true },
        { key: 'doorEdges', label: 'Door edges', type: 'ints', hint: 'Edge numbers, edge 0 runs from vertex 0 to 1' },
        { key: 'colonnadeEdges', label: 'Colonnade edges', type: 'ints' },
      ].concat(identity, provenance),
    },
    streets: {
      label: 'Street', plural: 'Streets', prefix: 'st', category: 'street',
      title: (r) => r.name,
      tag: (r) => (r.grade === 'D' ? 'Inferred' : ''),
      geometry: { key: 'points', shape: 'line', frame: 'world' },
      fields: [
        { key: 'name', label: 'Ancient name', type: 'text' },
        { key: 'width', label: 'Width (m)', type: 'number', min: 0.5, required: true },
        { key: 'kind', label: 'Kind of road', type: 'select', options: ROAD_KINDS, hint: 'Blank is a vicus' },
        { key: 'paving', label: 'Paving', type: 'select', options: PAVINGS },
        { key: 'busy', label: 'How much a rural road is used (0 to 1)', type: 'number', min: 0, max: 1, hint: 'For a road of plain earth. 0 or blank: two ruts with grass between them. 0.5: worn bare in patches. 1: bare earth from side to side' },
        { key: 'bank', label: 'Ground eased out beside it over (m)', type: 'number', min: 4, max: 60, hint: 'How far the ground beside the street takes to come back to the lie of the land. Blank is 12' },
        { key: 'levels', label: 'Heights along it', type: 'json',
          hint: '[[0, 26.5], [32, 25], [134, 33]] : metres from its start, metres above the sea. The street has these heights from the first place named to the last, on a wall of its own if the ground beside it lies lower. Blank: an even way over the ground there is (tools/ground.js)' },
        { key: 'frontage', label: 'Frontage', type: 'select', options: FRONTAGES,
          hint: 'arcade: the neighbourhoods beside it build blocks of flats wall to wall over a continuous arcade of shops (K34). Blank or auto: whatever the neighbourhood gives' },
      ].concat(identity, provenance),
    },
    landmarks: {
      label: 'Landmark', plural: 'Landmarks', prefix: 'lm', category: 'monument',
      title: (r) => r.name,
      geometry: { key: 'position', shape: 'point', frame: 'world' },
      fields: [
        { key: 'name', label: 'Latin name', type: 'text', required: true },
        { key: 'use', label: 'Use', type: 'select', options: LANDMARK_USES, hint: 'What it was for; shown under the crosshair beside its general category' },
        { key: 'icon', label: 'Icon over it', type: 'select', options: LANDMARK_ICONS, hint: 'For the icons over monuments (Y). Blank: the icon of its use' },
        { key: 'headingDeg', label: 'Heading (degrees from north)', type: 'number' },
        { key: 'modelId', label: 'Model id', type: 'text',
          hint: 'Leave blank until a model exists: the game shows a marker pillar meanwhile and drops it once the model loads' },
        { key: 'planned', label: 'Size before there is a model (m)', type: 'json',
          hint: '[70, 220] : the width and depth it is thought to have had, seen from its front. Drawn as a red frame round the marker pillar and on the map, and dropped with the pillar' },
        { key: 'passageHalf', label: 'Road half width through the model (m)', type: 'number', min: 0,
          hint: 'For an arch over a street: a street end within 4 m narrows to this half width and loses its footways' },
        { key: 'passageAt', label: 'Passages beside the middle (m)', type: 'json',
          hint: '[-6.4, 6.4] : for an arch with more than one road through it, how far each passage lies to the right of the position, seen from behind the front' },
        { key: 'drape', label: 'Follow the terrain (1 = yes)', type: 'int', min: 0, max: 1 },
        { key: 'ownSkirt', label: 'Model carries its own skirt (1 = yes)', type: 'int', min: 0, max: 1, hint: 'The model\'s walls reach down to the ground themselves: the foundation then draws no wall over ground lower than the floor, only a seam at the ground line.' },
        { key: 'ownFloor', label: 'Model closes its own floors (1 = yes)', type: 'int', min: 0, max: 1, hint: 'The model has rooms under its floors and a floor of its own everywhere: the foundation then lays no cap under them, which would jut out over the rooms and courts below.' },
        { key: 'pad', label: 'Levelled ground (ellipse, m)', type: 'json', hint: '{"a": 100, "b": 80, "level": 22.7, "blend": 60} (add "shape": "rect" for a walled platform, "footprint": true to also cut the ground to the model\'s real outline)' },
        { key: 'bridge', label: 'Bridge over the river (m)', type: 'json', hint: '{"length": 150, "width": 10.9, "landing": {"end": 1, "offset": 24, "width": 12}} : the model runs along its heading; the river quays (K30) keep clear of its length and width, and with `landing` build wide steps and a ramp on the bank at the +Y end (end 1) or -Y end (-1), `offset` m to the left of its axis' },
        { key: 'walk', label: 'Walkable decks for the crowd', type: 'json',
          hint: '{"decks": [{"level": 53.65, "ring": [[x, z], ...], "blocked": [[x0, z0, x1, z1], ...], "looks": [[x, z], ...], "stairs": [[[x, z, y], ...top to foot]], "widths": [10]}]} in plan coordinates: people wander the ring outside the blocked rectangles (or outlines, [[x, z], ...]), stop to look at the looks, and use a stair to a street that ends within 9 m of its foot (world/crowdgen.js). With `widths`, one for each stair, tools/ground.js brings the ground to the foot of the stairs' },
        { key: 'approach', label: 'Way in from the street', type: 'json',
          hint: '[[x, z], ...] in plan coordinates, from a point on the street to one inside the door: tools/walk_check.js walks it, so a change to the ground, a street or the model that shuts the way is noticed' },
        { key: 'clearMargin', label: 'Kept clear round it (m)', type: 'number', min: -1, max: 30,
          hint: 'The game keeps its own houses, sheds, trees and loose things off the monument and this far round it. Blank is 2; -1 switches it off. 0 is a house among the others: they stand wall to wall with it, and its lane runs past' },
        { key: 'arrive', label: 'Where travel sets one down', type: 'json',
          hint: '[[x, z], [x, z, height]] in plan coordinates: where to stand, and what to look at. Blank: the travel menu (L) takes the first point of the way in, else a spot before the front' },
        { key: 'special', label: 'What there is to do here', type: 'text',
          hint: 'A few words, such as "seats to climb": puts it under Special places in the travel menu (L). A game, furnished rooms and people who talk are found by themselves and need not be named' },
        { key: 'unlisted', label: 'Left off map and menus (1 = yes)', type: 'int', min: 0, max: 1, hint: 'For a find: no name on the map, no icon, not in the travel menu. One has to come upon it' },
        { key: 'dateBuilt', label: 'Year built (AD, negative for BC)', type: 'int' },
      ].concat(identity, provenance),
    },
    waters: {
      label: 'Water', plural: 'Waters', prefix: 'wat', category: 'water',
      title: (r) => r.name || r.type,
      geometry: { key: 'polygon', shape: 'polygon', frame: 'world' },
      fields: [
        { key: 'name', label: 'Ancient name', type: 'text' },
        { key: 'type', label: 'Type', type: 'select', options: WATER_TYPES, required: true },
        { key: 'state', label: 'State in AD 211', type: 'select', options: WATER_STATES, required: true },
        { key: 'surface', label: 'Water surface (m above sea level)', type: 'number' },
        { key: 'stepsEdges', label: 'Steps down to the water', type: 'ints', hint: 'Open basin only. Edge numbers, edge 0 runs from corner 0 to 1: steps there instead of a wall and a parapet (world/canals.js)' },
      ].concat(identity, provenance),
    },
    watercourses: {
      label: 'Watercourse', plural: 'Watercourses', prefix: 'wc', category: 'water',
      title: (r) => r.name || r.type,
      geometry: { key: 'points', shape: 'line', frame: 'world' },
      fields: [
        { key: 'name', label: 'Ancient name', type: 'text' },
        { key: 'type', label: 'Type', type: 'select', options: WATERCOURSE_TYPES, required: true },
        { key: 'state', label: 'State in AD 211', type: 'select', options: WATER_STATES, required: true },
        { key: 'width', label: 'Width (m)', type: 'number', min: 0.5, required: true },
      ].concat(identity, provenance),
    },
    aqueducts: {
      label: 'Aqueduct', plural: 'Aqueducts', prefix: 'aq', category: 'water supply',
      title: (r) => (r.name || 'Aqueduct') + (r.structure ? ', ' + r.structure : ''),
      geometry: { key: 'points', shape: 'line', frame: 'world' },
      fields: [
        { key: 'name', label: 'Ancient name', type: 'text' },
        { key: 'carries', label: 'Waters carried', type: 'text', hint: 'Lowest channel first, for example Marcia, Tepula, Iulia' },
        { key: 'structure', label: 'Structure', type: 'select', options: AQUEDUCT_STRUCTURES, required: true },
        { key: 'levelStart', label: 'Channel floor at the first point (m above sea level)', type: 'number' },
        { key: 'levelEnd', label: 'Channel floor at the last point (m above sea level)', type: 'number' },
        { key: 'width', label: 'Width of the structure (m)', type: 'number', min: 0.3, required: true },
        { key: 'bay', label: 'Bay, pier centre to pier centre (m)', type: 'number', min: 1 },
        { key: 'pier', label: 'Pier length along the run (m)', type: 'number', min: 0.3 },
        { key: 'tiers', label: 'Tiers of arches', type: 'int', min: 1, max: 4 },
        { key: 'channelRise', label: 'From one channel floor to the next (m)', type: 'number', min: 1, max: 4,
          hint: 'Height of each channel on the arches. Blank: 1.9 for the lowest and 1.55 for those stacked on it, as on the Marcia' },
        { key: 'facing', label: 'Facing', type: 'select', options: AQUEDUCT_FACINGS },
        { key: 'kit', label: 'Kit part family', type: 'text', hint: 'For example K03_virgo' },
        { key: 'terminal', label: 'Tank at the last point', type: 'select', options: AQUEDUCT_TERMINALS,
          hint: 'Where the line ends in the plan: castellum (default), piscina, a settling reservoir, or none' },
        { key: 'intake', label: 'Tank at the first point', type: 'select', options: ['castellum', 'none'],
          hint: 'Where the line leaves another: castellum (default), or none, where the water was parted up in the channel' },
        { key: 'beyondBearing', label: 'Bearing past the map edge (degrees clockwise from north)', type: 'number', min: 0, max: 360,
          hint: 'For an arcade whose first point is on the map edge: the way it runs on beyond it, drawn only as a far, faded continuation (world/beyond.js, grade D)' },
        { key: 'dateBuilt', label: 'Year built (AD, negative for BC)', type: 'int' },
      ].concat(identity, provenance),
    },
    walls: {
      label: 'Wall', plural: 'Walls', prefix: 'wall', category: 'fortification',
      title: (r) => (r.name || 'Wall') + (r.stretch ? ', ' + r.stretch : ''),
      geometry: { key: 'points', shape: 'line', frame: 'world' },
      fields: [
        { key: 'name', label: 'Ancient name', type: 'text' },
        { key: 'stretch', label: 'Stretch', type: 'text', hint: 'From gate to gate, for example Porta Collina to Porta Viminalis' },
        { key: 'structure', label: 'Structure', type: 'select', options: WALL_STRUCTURES, required: true },
        { key: 'state', label: 'State in AD 211', type: 'select', options: WALL_STATES, required: true },
        { key: 'width', label: 'Thickness of the wall (m)', type: 'number', min: 0.3 },
        { key: 'height', label: 'Height of the wall (m)', type: 'number', min: 0 },
        { key: 'facing', label: 'Facing', type: 'select', options: AQUEDUCT_FACINGS },
        { key: 'dateBuilt', label: 'Year built (AD, negative for BC)', type: 'int' },
      ].concat(identity, provenance),
    },
    gates: {
      label: 'Gate', plural: 'Gates', prefix: 'gate', category: 'fortification',
      title: (r) => r.name,
      geometry: { key: 'position', shape: 'point', frame: 'world' },
      fields: [
        { key: 'name', label: 'Latin name', type: 'text', required: true },
        { key: 'state', label: 'State in AD 211', type: 'select', options: WALL_STATES },
        { key: 'dateBuilt', label: 'Year the standing gate was built (AD, negative for BC)', type: 'int' },
        { key: 'outwardDeg', label: 'Out of the city (degrees from north)', type: 'number', hint: 'Which of its two fronts looks out. Blank: worked out from the wall that meets it' },
      ].concat(identity, provenance),
    },
    landforms: {
      label: 'Landform', plural: 'Landforms', prefix: 'lf', category: 'terrain',
      title: (r) => r.name,
      geometry: { key: 'position', shape: 'point', frame: 'world' },
      fields: [
        { key: 'name', label: 'Latin name', type: 'text', required: true },
        { key: 'type', label: 'Type', type: 'select', options: LANDFORM_TYPES, required: true },
        { key: 'elevation', label: 'Ground height (m above sea level)', type: 'number' },
      ].concat(identity, provenance),
    },
  };

  KINDS.fills = {
    label: 'Fill override', plural: 'Fill overrides', prefix: 'fill', category: 'building',
    title: (r) => r.title || 'Street-edge fill' + (r.kit && r.kit !== 'auto' ? ', ' + r.kit : ''),
    tag: () => 'Inferred',
    geometry: { key: 'position', shape: 'point', frame: 'world' },
    fields: [
      { key: 'kit', label: 'Kit', type: 'select', options: FILL_KITS,
        hint: 'For the strip or junction pocket nearest this point, within 10 m. Blank or auto follows the rules; none keeps it bare (an entrance)' },
      { key: 'furniture', label: 'Furniture', type: 'select', options: FILL_FURNITURE, hint: 'Fountain, shrine, bench or tree; blank or auto follows the caps' },
      { key: 'grade', label: 'Evidence grade', type: 'select', options: ['D'], required: true, hint: 'Always D: fill is inferred' },
      { key: 'notes', label: 'Notes', type: 'longtext' },
    ],
  };

  /**
   * Named statues (world/statues.js): one statue whose place is attested. `lift` is metres
   * above the ground (a statue on a roof or column); `scale` stretches the template (a colossal equestrian is 2 to 3).
   * Generated statues round monuments, in squares and at street corners are not records.
   */
  const STATUE_TYPES = ['standing', 'togate', 'equestrian', 'seated', 'chariot', 'lararium'];
  const STATUE_MATERIALS = ['marble', 'bronze', 'gilt'];
  KINDS.statues = {
    label: 'Statue', plural: 'Statues', prefix: 'stat', category: 'monument',
    defaults: { statueType: 'standing', material: 'bronze' },
    title: (r) => r.name || 'Statue',
    tag: (r) => (r.grade === 'D' ? 'Inferred' : ''),
    geometry: { key: 'position', shape: 'point', frame: 'world' },
    fields: [
      { key: 'name', label: 'Latin name', type: 'text', required: true },
      { key: 'statueType', label: 'Type', type: 'select', options: STATUE_TYPES, required: true },
      { key: 'material', label: 'Material', type: 'select', options: STATUE_MATERIALS, hint: 'Blank is bronze; gilt is gilded bronze' },
      { key: 'headingDeg', label: 'Facing (degrees from north)', type: 'number' },
      { key: 'scale', label: 'Scale of the template', type: 'number', min: 0.3, max: 5 },
      { key: 'lift', label: 'Height above the ground (m)', type: 'number' },
      { key: 'dateBuilt', label: 'Year set up (AD, negative for BC)', type: 'int' },
    ].concat(identity, provenance),
  };

  /**
   * Decor (world/decor.js): lettering and paint on a landmark's faces. The band is in the
   * landmark's model frame (metres; the front is -Z), `z` is the face's plane (the back is its mirror, or `zBack`).
   * `text` lines are separated by "/". A gable is a painted field inside a pediment's tympanum (the band is its box).
   */
  const DECOR_TYPES = ['inscription', 'gable'];
  const DECOR_FACES = ['front', 'back', 'both'];
  const DECOR_INKS = ['painted_red', 'painted_red_faded', 'bronze_gilt', 'bronze_dark', 'painted_blue', 'marble'];
  KINDS.decor = {
    label: 'Decor', plural: 'Decor', prefix: 'dec', category: 'monument',
    defaults: { decorType: 'inscription', face: 'front', ink: 'painted_red' },
    title: (r) => r.name || (r.status === 'reconstructed' ? 'Inscription' : 'Decor'),
    tag: (r) => (r.status === 'reconstructed' ? 'Invented' : ''),
    fields: [
      { key: 'name', label: 'Name', type: 'text', hint: 'Not for grade D: a reconstruction carries no ancient name' },
      { key: 'status', label: 'Text status', type: 'select', options: ['attested', 'reconstructed'], hint: 'Reconstructed: no text survives; the wording is a guess modelled on attested formulae. Use grade D and a faded ink' },
      { key: 'decorType', label: 'Type', type: 'select', options: DECOR_TYPES, required: true },
      { key: 'landmarkId', label: 'Landmark', type: 'ids', ref: 'landmarks', also: ['gates'], single: true, required: true, hint: 'Or the id of a city gate that stands' },
      { key: 'face', label: 'Face', type: 'select', options: DECOR_FACES, hint: 'Front is the model\'s -Z side' },
      { key: 'text', label: 'Text (inscription)', type: 'longtext', hint: 'Capitals; "/" starts a new line' },
      { key: 'translation', label: 'Translation', type: 'longtext', hint: 'English, shown when the crosshair rests on the inscription' },
      { key: 'axis', label: 'Face across', type: 'select', options: ['z', 'x'], hint: 'z (default): a face looking along the model\'s Z axis, the band runs along X. x: a face looking along X (a bridge side), the band runs along Z' },
      { key: 'tilt', label: 'Lean back (degrees)', type: 'number', min: 0, max: 60, hint: 'A sloping face (a pyramid); blank is upright' },
      { key: 'x0', label: 'Band start (m, model frame)', type: 'number', required: true },
      { key: 'x1', label: 'Band end (m)', type: 'number', required: true },
      { key: 'y0', label: 'Band bottom (m)', type: 'number', required: true },
      { key: 'y1', label: 'Band top (m)', type: 'number', required: true },
      { key: 'z', label: 'Front face plane z (m)', type: 'number', required: true },
      { key: 'zBack', label: 'Back face plane z (m)', type: 'number', hint: 'Blank mirrors the front' },
      { key: 'ink', label: 'Colour', type: 'select', options: DECOR_INKS },
      { key: 'minLetter', label: 'Smallest letter (m)', type: 'number', min: 0.03, max: 1, hint: 'Letters that would come out lower than this are not drawn; blank is 0.15. Set it lower for a small stone that one reads from close by' },
    ].concat(identity, provenance),
  };

  /**
   * Plantings (world/planting.js): trees, hedges and vines laid out inside a landmark's
   * court or garden, in the landmark's model frame (metres; +X right, the front is -Z, so Blender's Y is -Z). The area
   * is a rectangle x0..x1, z0..z1; `avoid` lists rectangles inside it that stay bare (altars, fountains, walks).
   * `bed` is the planted ground itself (grass, raised a little over the paving); `fountain` a round basin that fills it.
   */
  const PLANTING_TYPES = ['border', 'rows', 'hedge', 'vine', 'bed', 'fountain'];
  KINDS.plantings = {
    label: 'Planting', plural: 'Plantings', prefix: 'plt', category: 'monument',
    defaults: { plantType: 'rows', spacing: 8 },
    title: (r) => r.name || 'Planting',
    tag: () => 'Inferred', // which tree stood where is not recorded anywhere
    fields: [
      { key: 'name', label: 'Name', type: 'text' },
      { key: 'landmarkId', label: 'Landmark', type: 'ids', ref: 'landmarks', single: true, required: true },
      { key: 'plantType', label: 'Layout', type: 'select', options: PLANTING_TYPES, required: true, hint: 'border: along the rectangle\'s edge; rows: a staggered grid inside it; hedge: box hedge and clipped box along the edge; vine: stems at both sides of a walk (long axis); bed: grass over the whole rectangle; fountain: a round basin as wide as the rectangle' },
      { key: 'species', label: 'Species (comma list)', type: 'text', hint: 'plane, laurel, cypress, myrtle, box_ball, olive, fig, holm_oak, stone_pine, oleander' },
      { key: 'x0', label: 'West edge (m, model frame)', type: 'number', required: true },
      { key: 'x1', label: 'East edge (m)', type: 'number', required: true },
      { key: 'z0', label: 'Near edge z (m)', type: 'number', required: true },
      { key: 'z1', label: 'Far edge z (m)', type: 'number', required: true },
      { key: 'spacing', label: 'Spacing (m)', type: 'number', min: 1 },
      { key: 'avoid', label: 'Bare rectangles', type: 'json', hint: '[[x0, z0, x1, z1], ...] in the model frame' },
      { key: 'lift', label: 'Height above the ground (m)', type: 'number' },
    ].concat(identity, provenance),
  };

  /**
   * Density regions (plan/regions.js): a polygon that says how built-up a part of the city
   * is and gives other systems something to key on. `density` is the level; `sound` names an ambient sound and
   * `effects` lists visual effects ([{ "kind": "smoke", "strength": 0.6 }]), both open for the systems that play
   * them; `modifiers` is { system: { key: number } } and overrules the density's own table (plan/regions.js) for
   * that system. Where regions overlap the higher `priority` wins, then the smaller polygon. Not the 14 Augustan
   * regions of the footprints.
   */
  const DENSITIES = ['high', 'medium', 'low'];
  KINDS.regions = {
    label: 'Density region', plural: 'Density regions', prefix: 'reg', category: 'open space',
    defaults: { density: 'medium', grade: 'D' }, // what a new record from the map starts with
    title: (r) => r.title || (r.density ? r.density + ' density' : 'Density region'),
    geometry: { key: 'polygon', shape: 'polygon', frame: 'world' },
    fields: [
      { key: 'title', label: 'Title', type: 'text', hint: 'Plain label for the map, for example Subura' },
      { key: 'density', label: 'Density', type: 'select', options: DENSITIES, required: true,
        hint: 'High, medium or low. Ground that no region covers counts as medium' },
      { key: 'priority', label: 'Priority', type: 'int', min: 0, max: 99, hint: 'Where regions overlap the higher number wins; blank is 0, then the smaller polygon wins' },
      { key: 'sound', label: 'Ambient sound', type: 'text', hint: 'Open: the name of a sound for the audio system, for example crowd_dense' },
      { key: 'effects', label: 'Visual effects', type: 'json', hint: '[{"kind": "smoke", "strength": 0.6}] ; kinds are open (smoke, haze, dust ...)' },
      { key: 'modifiers', label: 'System modifiers', type: 'json', hint: '{"edgefill": {"clutter": 2, "stalls": 3}} ; keys a system does not read are ignored' },
      { key: 'grade', label: 'Evidence grade', type: 'select', options: ['D'], required: true, hint: 'Always D: a region is a design choice' },
      { key: 'notes', label: 'Notes', type: 'longtext' },
    ],
  };

  /**
   * Neighbourhoods (plan/blocks.js, world/blocks.js): a polygon inside which all
   * free ground becomes an ordinary quarter of lanes, lots, insulae, tabernae and houses (K09). Only the polygon and
   * these few settings are stored; the layout is derived at load and after every edit. Overlaps: the higher id wins.
   */
  const NB_QUALITIES = ['auto', 'shabby', 'mixed', 'well kept'];
  const NB_MIXES = ['auto', 'tenements', 'houses', 'trades'];
  const NB_LANES = ['auto', 'straight', 'slight', 'crooked', 'none'];
  /** Density variants (plan/blocks.js, VARIANTS): auto follows the density region. */
  const NB_DENSITIES = ['auto', 'dense', 'ordinary', 'sparse', 'outskirts', 'patrician', 'industrial', 'central', 'monumental'];
  /** Trades of an industrial quarter (plan/blocks.js, TRADES). */
  const NB_TRADES = ['general', 'horrea', 'docks', 'tanning', 'pottery', 'mills', 'shipyard', 'riverside'];
  /** What sets a quarter apart: its trades, people, litter and sounds (plan/quarters.js, CHARACTERS). */
  const NB_CHARACTERS = ['auto', 'plain', 'subura', 'books', 'incense', 'velabrum', 'jewels', 'fashion', 'produce', 'port', 'marble', 'tanners', 'potters', 'mills', 'across', 'shows', 'road', 'quiet'];
  KINDS.neighbourhoods = {
    label: 'Neighbourhood', plural: 'Neighbourhoods', prefix: 'nb', category: 'building',
    defaults: { density: 'auto', quality: 'auto', mix: 'auto', lanes: 'auto', trade: 'general', grade: 'D' },
    title: (r) => r.title || 'Neighbourhood',
    geometry: { key: 'polygon', shape: 'polygon', frame: 'world' },
    fields: [
      { key: 'title', label: 'Title', type: 'text', hint: 'Plain label for the map; never an ancient name (grade D)' },
      { key: 'place', label: 'Name on the screen', type: 'text', hint: 'What the place is called in the bar when the player is in it (plan/whereabouts.js). Blank takes the title' },
      { key: 'density', label: 'Density', type: 'select', options: NB_DENSITIES,
        hint: 'dense: tall court insulae, narrow alleys; ordinary: 2 to 3 floor shophouses and insulae; sparse: low houses, workshops, yards and gardens; outskirts: low houses, timber yards, garden plots, gaps; industrial: warehouses, quay sheds, workshops, open stacks (set a Trade); patrician: great houses with atrium and peristyle, horti, quiet wide lanes (K10); central: the monumental core, brick blocks of 3 to 5 floors wall to wall over an arcade of shops, paved lanes and courts (K34); monumental: no housing, shops behind tall stone arcades on a stepped platform, court warehouses and public halls, for the processional street (K38). Blank or auto follows the density region' },
      { key: 'trade', label: 'Trade', type: 'select', options: NB_TRADES, hint: 'Industrial density only. horrea: court stores and long halls; docks: quay sheds and stacks; tanning: tanneries and vats; pottery: potters and kilns; mills: mills and granaries; shipyard: slip sheds and timber yards; riverside: stores and shops behind a covered walk along a street with arcades, and the bank before them kept open' },
      { key: 'character', label: 'Character', type: 'select', options: NB_CHARACTERS, hint: 'Which trades, people, litter and sounds are common here. Changes no building. Blank or auto follows the density and the trade' },
      { key: 'quality', label: 'State of repair', type: 'select', options: NB_QUALITIES, hint: 'Blank or auto takes it from the density region' },
      { key: 'mix', label: 'Mix', type: 'select', options: NB_MIXES, hint: 'tenements: more and taller insulae; houses: more shophouses and domus; trades: more workshops and taberna rows' },
      { key: 'storeysMax', label: 'Most floors', type: 'int', min: 1, max: 5, hint: 'Blank is 5' },
      { key: 'lanes', label: 'Lanes', type: 'select', options: NB_LANES, hint: 'How crooked they are. auto: slight, but straight where the density is industrial, central or monumental; none: only the drawn streets divide it' },
      { key: 'seed', label: 'Seed', type: 'int', hint: 'Blank is a hash of the id; change it for another layout' },
      { key: 'grade', label: 'Evidence grade', type: 'select', options: ['D'], required: true, hint: 'Always D: the quarter is inferred fill' },
      { key: 'notes', label: 'Notes', type: 'longtext' },
    ],
  };

  /**
   * Fill lines: a line the street-edge fill treats like a street's outer edge, so the
   * ground between it and the buildings, squares and landmarks beside it is filled by the same kits (shops, margin,
   * portico, pocket square ...) by the density region. It carries no paving of its own and no traffic. Footprints
   * (plazas included) and landmarks are fill lines by default round their outline: `fillEdge` 0 turns that off.
   */
  const FILL_SURFACES = ['paved', 'ground'];
  KINDS.filllines = {
    label: 'Fill line', plural: 'Fill lines', prefix: 'fl', category: 'open space',
    defaults: { grade: 'D', width: 1 },
    title: (r) => r.title || 'Fill line',
    geometry: { key: 'points', shape: 'line', frame: 'world' },
    fields: [
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'width', label: 'Clearance (m)', type: 'number', min: 0.5, hint: 'Ground kept clear along the line, half to each side, before the fill starts' },
      { key: 'surface', label: 'Surface', type: 'select', options: FILL_SURFACES, hint: 'Blank is paved; ground is bare earth' },
      { key: 'grade', label: 'Evidence grade', type: 'select', options: ['D'], required: true, hint: 'Always D: fill is inferred' },
      { key: 'notes', label: 'Notes', type: 'longtext' },
    ],
  };
  const FILL_EDGE_FIELD = { key: 'fillEdge', label: 'Fill line round it (1 = yes)', type: 'int', min: 0, max: 1,
    hint: 'Blank or 1: the ground round its outline is filled (apron, forecourts, props, markets). 0 turns it off' };
  // What the ground round it is like (world/occupancy.js `setting`), read by the surrounds (K26) and the yards (K28).
  const SETTING_FIELD = { key: 'setting', label: 'Ground round it', type: 'select', options: ['monumental', 'working', 'military'],
    hint: 'Blank: guessed from the name. monumental: clean ground, paving and benches. working: yards of cargo, carts and stalls. military: tents and huts' };
  const MARKET_FIELD = { key: 'market', label: 'Market square (1 = yes)', type: 'int', min: 0, max: 1,
    hint: 'A plaza: 1 lays market stalls on it, 0 keeps it clear. Blank: stalls on the known markets (Holitorium, Boarium ...) by name' };
  KINDS.footprints.fields.splice(KINDS.footprints.fields.findIndex((f) => f.key === 'doorEdges'), 0, FILL_EDGE_FIELD, SETTING_FIELD, MARKET_FIELD);
  KINDS.landmarks.fields.splice(KINDS.landmarks.fields.findIndex((f) => f.key === 'dateBuilt'), 0, FILL_EDGE_FIELD, SETTING_FIELD);

  /**
   * Ground that can be painted by hand (plan/groundpaint.js). `code` is the letter in the records and must not change;
   * `key` the palette colour, which also gives the texture; blank is natural ground, dry and green by turns.
   * `bare`: nothing grows on it. `clean`: laid by masons, so its edge is a clean line; the edge of the others is ragged.
   * `look`: what the shader draws into it beyond colour and texture (puddles, sherds, the bricks of a herringbone floor:
   * `PAINT_LOOKS` in render/textures.js). The game lays the same types out by itself (world/groundcover.js), so add a
   * type here and it can be both painted and laid. New types go at the end: up to GROUND_SLOTS - 2 of them.
   */
  const GROUND_TYPES = [
    { code: 'n', title: 'Natural ground', key: '' },
    { code: 'e', title: 'Trodden earth', key: 'trampled' },
    { code: 'g', title: 'Grass', key: 'pasture' },
    { code: 'v', title: 'Gravel', key: 'footpath' },
    { code: 's', title: 'Sand', key: 'sand' },
    { code: 'p', title: 'Ploughed soil', key: 'field_plough', bare: true },
    { code: 'b', title: 'Basalt paving', key: 'basalt_wear', bare: true, clean: true },
    { code: 't', title: 'Travertine paving', key: 'travertine_paving', bare: true, clean: true },
    { code: 'm', title: 'Marble paving', key: 'marble', bare: true, clean: true },
    { code: 'c', title: 'Mortar floor', key: 'cocciopesto', bare: true, clean: true },
    { code: 'w', title: 'Worn path', key: 'path_worn', look: 'path', bare: true },
    { code: 'u', title: 'Mud and puddles', key: 'mud', look: 'mud', bare: true },
    { code: 'r', title: 'River mud and sand', key: 'river_silt', look: 'bank' },
    { code: 'f', title: 'Tufa rock', key: 'tufa_rock', look: 'rock', bare: true },
    { code: 'x', title: 'Marble chips', key: 'marble_chips', look: 'chips', bare: true },
    { code: 'a', title: 'Ash and cinders', key: 'ash', look: 'ash', bare: true },
    { code: 'h', title: 'Straw', key: 'straw', look: 'straw', bare: true },
    { code: 'k', title: 'Broken pottery', key: 'sherds', look: 'sherds', bare: true },
    { code: 'o', title: 'Herringbone brick', key: 'opus_spicatum', look: 'spicatum', bare: true, clean: true },
    { code: 'd', title: 'Garden soil', key: 'garden_soil', look: 'beds', bare: true },
    { code: 'q', title: 'Street basalt', key: 'basalt_street', bare: true, clean: true }, // the carriageway; 'Basalt paving' is the paler footway
  ];
  /** How many types of ground the shader holds: none, those of GROUND_TYPES, and as the last one a floor that keeps its own surface (world/groundcover.js). */
  const GROUND_SLOTS = 32;
  if (GROUND_TYPES.length > GROUND_SLOTS - 2) throw new Error('More types of ground than the shader holds');
  /** The mark (MeshBuilder.mark) of a floor that paint may replace: a quarter of a step, so that the shader reads it as mark 0 elsewhere. */
  const PAINTABLE = 0.25;
  /** The mark of the ground of a lane, which paint may replace too: the shader draws its surface (world/lanes.js, render/textures.js). */
  const LANE_GROUND = 0.33;
  /** The marks of the outer walls of a house by its state of repair, clear of the two above; the shader wears them by it (`romeAged` in render/textures.js). A wall without one is that of a monument, which is looked after. */
  const REPAIR = { 'well kept': 0.04, ordinary: 0.08, shabby: 0.12 };
  KINDS.groundpaint = {
    label: 'Painted ground', plural: 'Painted ground', prefix: 'gp', category: 'ground',
    title: (r) => 'Painted ground, tile ' + r.col + ', ' + r.row,
    fields: [
      { key: 'col', label: 'Tile, east', type: 'int', required: true, hint: 'Tiles of 64 m, counted from world 0,0' },
      { key: 'row', label: 'Tile, south', type: 'int', required: true },
      { key: 'cells', label: 'Paint', type: 'longtext', required: true, hint: 'Runs of square metres; painted in the game, not here' },
    ],
  };

  /**
   * Characters (world/characters.js): one person with a place or a short walk, a look, and lines
   * to say. A line is a row of `lines`, "Latin | English". A real person has a `name`; an invented one a `title` only.
   */
  const WOOLS = ['white', 'undyed', 'brown', 'ochre', 'red', 'blue', 'grey', 'green', 'yellow', 'rust', 'purple', 'dark', 'pale blue', 'rose', 'sea green', 'tan'];
  /** What the people of the crowd can wear: the rows of render/garments.js, in the same order. */
  const CLOTHES = {
    WOOLS,
    HAIR: ['dark', 'fair', 'red', 'grey', 'brown'],
    GARMENTS: ['tunic', 'long-sleeved tunic', 'work tunic', 'loincloth', 'tunic and apron', 'toga', 'folded toga', 'Greek mantle', 'hooded cloak', 'tunic and cloak', 'tunic and trousers', 'trousers and cloak',
      'eastern coat', 'loose tunic', 'long dress', 'stola and mantle', 'dress and shawl', 'dress and apron', 'two-coloured dress', 'plate armour', 'mail armour', "officer's armour", 'soldier off duty', 'towel', "woman's towel", 'linen robe'],
    HEADS: ['short hair', 'full hair', 'beard', 'bald', 'bald with a beard', 'felt cap', 'straw hat', 'hood', 'hair in a bun', 'waved hair', 'veil', 'headscarf', 'high braids', 'ponytail', 'pointed cap', 'wreath', 'helmet', 'crested helmet',
      'wolf skin', 'long hair and moustache', 'shaved', 'leather cap', 'turban', 'ancestor mask', 'bridal veil', 'loose hair'],
    HANDS: ['nothing', 'lantern', 'load on the back', 'basket', 'jar on the head', 'amphora', 'stick', 'scroll', 'crate', 'tool on the shoulder', 'yoke', 'bucket', 'shield and spear', 'standard', 'vine stick', 'tray on the head', 'bundle', 'staff',
      'sword', 'rods', 'writing tablet', 'hoe', 'torch', 'double pipe', 'bier', 'bier pole', 'incense box', 'dish', 'axe', 'pedlar tray', 'litter', 'litter pole', 'nuts', 'hoop', 'wreck board', 'shield before', 'shield overhead', 'shield to the right', 'shield to the left', 'wooden sword', 'oar',
      'hammer', 'knife', 'ladle', 'jug and cup', 'wiping cloth', 'cloth to fold', 'scales', 'shoe and hammer', 'mallet and chisel', 'stirring pole', 'plane', 'open scroll', 'pot', 'dough', 'bowl', 'garland', 'paddle to the right', 'paddle to the left', 'steering paddle'],
    /** What they can be at (render/tasks.js, in the same order). */
    TASKS: ['knead', 'stir', 'pour', 'wipe', 'fold', 'weigh', 'hammer', 'chop', 'carve', 'stitch', 'plane', 'paddle', 'tread', 'trim', 'read', 'shape', 'buy', 'eat', 'point'],
    /** Rows of the same tables that no character can be given: somebody in a litter, a boy with his hoop, a ball in the air, and no head at all. */
    FIGURES: ['in a litter', 'tunic and hoop', 'ball'], HEADLESS: ['no head'],
    TRIMS: ['none', 'narrow stripes', 'broad stripes', 'hem', 'stripes and hem', 'patched', 'checked', 'banded'],
  };
  const LINES_HINT = 'One line a row: Latin | English. The Latin stands over the speaker, with the English in smaller type over it. A row that begins with // is kept but not said';
  KINDS.characters = {
    label: 'Character', plural: 'Characters', prefix: 'char', category: 'person',
    defaults: { title: 'Passer-by', dress: 'tunic', tunic: 'undyed', lines: 'Salve! | Hello!', grade: 'D' },
    title: (r) => r.name || 'Character',
    tag: (r) => (r.name ? '' : 'Invented'), // a name is that of a real person
    geometry: { key: 'position', shape: 'point', frame: 'world' },
    fields: [
      { key: 'title', label: 'Title', type: 'text', hint: 'What they are, for example Town crier; shown when aimed at' },
      { key: 'name', label: 'Name (a real person)', type: 'text', hint: 'Only for someone known from the sources; leave the title blank then' },
      { key: 'lines', label: 'Lines', type: 'longtext', required: true, hint: LINES_HINT },
      { key: 'language', label: 'Language', type: 'select', options: ['Germanic', 'Greek'], hint: 'Blank is Latin. Germanic: the bubble is in runes, so write the line in Latin letters (\u00fe for th). Greek: lines in Greek letters are shown in Greek capitals, the others as Latin' },
      { key: 'talksWith', label: 'Talks with', type: 'ids', ref: 'characters', single: true, hint: 'Another character close by, who names this one too: they answer each other, line for line' },
      { key: 'dress', label: 'Dress', type: 'select', options: ['tunic', 'toga', 'long dress', 'soldier', 'officer', 'towel'], hint: 'The plain clothes; Garment below says it more closely' },
      { key: 'garment', label: 'Garment', type: 'select', options: CLOTHES.GARMENTS, hint: 'In place of the plain one' },
      { key: 'head', label: 'Hair or hat', type: 'select', options: CLOTHES.HEADS },
      { key: 'holds', label: 'Holds', type: 'select', options: CLOTHES.HANDS.slice(2) },
      { key: 'does', label: 'Does', type: 'select', options: CLOTHES.TASKS, hint: 'What the hands are at while they stand. Give them the thing for it under Holds, such as a ladle to stir with' },
      { key: 'trim', label: 'Decoration', type: 'select', options: CLOTHES.TRIMS },
      { key: 'trimColour', label: 'Colour of the trim', type: 'select', options: WOOLS, hint: 'Also of an apron, trousers, a headscarf, a belt' },
      { key: 'tunic', label: 'Colour of the clothes', type: 'select', options: WOOLS },
      { key: 'cloak', label: 'Colour of the cloak', type: 'select', options: WOOLS, hint: 'Blank is no cloak' },
      { key: 'skin', label: 'Skin', type: 'select', options: ['light', 'mid', 'dark'] },
      { key: 'hair', label: 'Colour of the hair', type: 'select', options: CLOTHES.HAIR, hint: 'Blank is dark; a soldier\u2019s helmet hides it' },
      { key: 'carries', label: 'Carries', type: 'select', options: ['load', 'lantern'], hint: 'load: a sack or basket on the back; lantern: a light after dark' },
      { key: 'size', label: 'Size (1 is a grown man)', type: 'number', min: 0.5, max: 1.2 },
      { key: 'notable', label: 'In the travel menu (1 = yes)', type: 'int', min: 0, max: 1, hint: 'For someone with a name or a story of their own, worth a journey. Blank: they are in the city, but not in the menu' },
      { key: 'unlisted', label: 'Left off map and menus (1 = yes)', type: 'int', min: 0, max: 1, hint: 'For a find: no name on the map, no icon, not in the travel menu. One has to come upon it' },
      { key: 'headingDeg', label: 'Facing (degrees from north)', type: 'number', hint: 'For one who stands: what they are at, or where their audience is' },
      { key: 'looks', label: 'Looks at', type: 'select', options: ['visitors', 'audience'], hint: 'For one who stands. Blank: at what they are at, or at the one they talk with. visitors: turns to a player who comes up and looks at them, as a seller or a doorkeeper does. audience: speaks to people before them, with a glance to the sides now and then' },
      { key: 'hourFrom', label: 'Out from (hour, 0 to 24)', type: 'number', min: 0, max: 24, hint: 'Blank: at every hour. 19 to 5 runs through the night' },
      { key: 'hourTo', label: 'Out until (hour, 0 to 24)', type: 'number', min: 0, max: 24 },
      { key: 'above', label: 'Stands above the ground (m)', type: 'number', min: 0, max: 30, hint: 'For one on the floor of a hall or on a platform. Blank: on the ground or the paving' },
      { key: 'sits', label: 'Sits (1 = yes)', type: 'int', min: 0, max: 1, hint: 'On something 0.46 m high' },
      { key: 'route', label: 'Walk', type: 'json', hint: '[[x, z], ...] : points walked to in turn from the place, and then back to it. Blank stands still' },
      { key: 'pace', label: 'Walking speed (m/s)', type: 'number', min: 0.2, max: 3, hint: 'Blank is 1.1' },
      { key: 'pause', label: 'Wait at each point (s)', type: 'number', min: 0, hint: 'Blank is 5' },
      { key: 'behind', label: 'Walks behind (m)', type: 'number', min: 0, hint: 'For a second character with the same place, walk, speed and wait: follows the first at this distance' },
    ].concat(identity, provenance),
  };

  /** The words of the troop leaders (world/speech.js): lines for one kind of troop and one moment. No place on the map. */
  KINDS.speech = {
    label: 'Troop leader lines', plural: 'Troop leader lines', prefix: 'say',
    defaults: { who: 'any', when: 'march' },
    title: (r) => [r.who, r.when].filter(Boolean).join(', '),
    fields: [
      { key: 'who', label: 'Who speaks', type: 'select', options: ['any', 'praetorian', 'cohort', 'courier', 'vigiles', 'funeral herald', 'wailing woman', 'wedding guest', 'sacrifice herald', 'priest', 'litter runner', 'sausage seller', 'chickpea seller', 'bread seller', 'match seller', 'nut players', 'ball players', 'hoop runner', 'schoolmaster', 'beggar', 'shipwrecked sailor'], required: true, hint: 'courier: an imperial courier on horseback; only the lines of way are used. vigiles: the night watch; only march and way. The five after it and the litter runner walk in processions; only procession and arrival. The sellers, the children at play, the schoolmaster, the beggar and the sailor: only cry' },
      { key: 'when', label: 'When', type: 'select', options: ['start', 'march', 'stop', 'halt', 'way', 'drill', 'procession', 'arrival', 'cry', 'column', 'line', 'battle', 'advance', 'testudo', 'wedge', 'charge', 'orb', 'post'], required: true,
        hint: 'start: moving off; march: on the way; stop: coming to a halt; halt: standing; way: someone is in the way; drill: in a camp; procession and arrival: a funeral, a wedding or a sacrifice on its way, and where it ends; column to orb: the orders on a drill ground; post: to the recruits at the posts there' },
      { key: 'lines', label: 'Lines', type: 'longtext', required: true, hint: LINES_HINT },
      { key: 'sourceIds', label: 'Sources', type: 'ids', ref: 'sources' },
      { key: 'notes', label: 'Notes', type: 'longtext' },
    ],
  };

  /** Conversations in the public baths and the popinae (world/bathtalk.js) and in the streets (world/streettalk.js): two people who answer each other, line by line. No place on the map. */
  KINDS.talks = {
    label: 'Conversation', plural: 'Conversations', prefix: 'talk',
    defaults: { place: 'bench', who: 'any', lines: 'Salve! | Hello!\nSalve et tu! | Hello to you too!', grade: 'D' },
    title: (r) => [r.staff || r.place, String(r.lines || '').split('|')[0].trim()].filter(Boolean).join(': '),
    fields: [
      { key: 'place', label: 'Where', type: 'select', options: ['cold pool', 'hot pool', 'bench', 'changing', 'sand', 'dressed', 'table', 'dice', 'bar', 'staff', 'street', 'alone', 'latrine', 'noticed', 'greeting', 'followed', 'senate', 'court', 'hearers', 'business', 'bank', 'shop', 'auction', 'listening'], required: true,
        hint: 'bench: bathers sitting or standing; changing: the changing room; sand: the exercise court; dressed: visitors in their clothes; table, dice and bar: in a popina; staff: wherever the one named below is; street: two passers-by; alone: one passer-by, who says every line; latrine: two who sit in a public latrine; senate to listening: in the halls of the Forum and before the Rostra. Said to the player by one person: noticed, by one of two who talk when the player stands in their faces; greeting, by somebody who comes towards the player; followed, by somebody the player keeps walking behind' },
      { key: 'staff', label: 'First speaker', type: 'text', hint: 'With staff above: the title of a character in a bath or a popina, for example Masseur. Blank: two bathers or guests' },
      { key: 'who', label: 'Hours', type: 'select', options: ['any', 'women', 'men'], required: true, hint: 'women: only in the women\u2019s hours; men: only in the men\u2019s. In the street: only between women, or men' },
      { key: 'lines', label: 'Lines', type: 'longtext', required: true, hint: LINES_HINT + '. The two speakers take turns, the first line is the first speaker\u2019s' },
      { key: 'language', label: 'Language', type: 'select', options: ['Germanic', 'Greek'], hint: 'Blank is Latin. Only between those who speak it. Germanic: in runes, so write the line in Latin letters (\u00fe for th). Greek: write the line in Greek letters, with ; for a question' },
      { key: 'mixed', label: 'Across two languages (1 = yes)', type: 'int', min: 0, max: 1, hint: 'In the street, with a language above: only the first speaker has it, and the lines of the second are in Latin' },
      { key: 'at', label: 'Only in these buildings', type: 'ids', ref: 'landmarks', hint: 'Blank: in all of them. In the street: only near these' },
      { key: 'hourFrom', label: 'Said from (hour, 0 to 24)', type: 'number', min: 0, max: 24, hint: 'Blank: at every hour. 19 to 5 runs through the night' },
      { key: 'hourTo', label: 'Said until (hour, 0 to 24)', type: 'number', min: 0, max: 24 },
      { key: 'weather', label: 'Weather', type: 'select', options: ['rain', 'dry'], hint: 'Blank: in any weather' },
      { key: 'district', label: 'Only in these districts', type: 'text', hint: 'In the street: names of neighbourhoods as the screen shows them, with commas, for example Subura, Argiletum. Blank: everywhere' },
      { key: 'after', label: 'Follows', type: 'ids', ref: 'talks', hint: 'Said only once the player has heard these to the end: how a story goes on' },
      { key: 'procession', label: 'Speaks of a procession', type: 'select', options: ['funeral', 'wedding', 'sacrifice'], hint: 'In the street: said only when such a procession is due or goes by. When it was heard, the procession comes' },
      { key: 'voice', label: 'Recorded as', type: 'text', hint: 'In the street, between a man and a woman: the name of the recordings, one a line, for example salve for salve1, salve2 (city.speak in sounds.html). Blank: only written. Change no line that is recorded' },
      { key: 'first', label: 'Who begins, if recorded', type: 'select', options: ['man', 'woman'] },
      { key: 'description', label: 'What it is about', type: 'text', maxLength: DESCRIPTION_LENGTH, hint: 'In the street: shown when one of the speakers is aimed at' },
    ].concat(provenance),
  };

  /**
   * What the game made on its own and a person has cleared away, kept like painted ground (plan/groundpaint.js) and applied
   * when a chunk is drawn (world/massing.js), so it holds whatever the generators do later.
   */
  const CLEAR_TYPES = [
    { code: 'p', title: 'Trees and loose things' },
    { code: 'h', title: 'Houses and sheds too' },
  ];
  KINDS.clearings = {
    label: 'Cleared ground', plural: 'Cleared ground', prefix: 'cl', category: 'ground',
    title: (r) => 'Cleared ground, tile ' + r.col + ', ' + r.row,
    fields: KINDS.groundpaint.fields.map((f) => (f.key === 'cells' ? Object.assign({}, f, { label: 'Cleared' }) : f)),
  };

  /** How far the ground was raised or lowered by hand (plan/groundshape.js), on top of data/city/terrain.js. */
  KINDS.groundshape = {
    label: 'Shaped ground', plural: 'Shaped ground', prefix: 'gs', category: 'ground',
    title: (r) => 'Shaped ground, tile ' + r.col + ', ' + r.row,
    fields: [
      { key: 'col', label: 'Tile, east', type: 'int', required: true, hint: 'Tiles of 16 by 16 points, counted from the first point of the height grid' },
      { key: 'row', label: 'Tile, south', type: 'int', required: true },
      { key: 'offsets', label: 'Raised by (cm)', type: 'longtext', required: true, hint: 'Shaped in the game, not here' },
    ],
  };

  /**
   * Props set down by hand in the builder (render/props.js): one thing each, of the kinds in
   * plan/propkinds.js. Set dressing, always inferred, so they carry no grade or sources and the file stays small.
   */
  const PROPS = Rome.propKinds || null; // not loaded by tools/serve.js, which needs only the ids
  const hiddenProp = (r) => !!PROPS && !!(PROPS.get(r.type) || {}).hidden;
  KINDS.props = {
    label: 'Prop', plural: 'Props', prefix: 'prop', category: 'street furniture',
    defaults: { type: 'crate' },
    title: (r) => r.name || (PROPS && PROPS.get(r.type) ? PROPS.get(r.type).title : r.type),
    about: (r) => (PROPS && PROPS.get(r.type) ? PROPS.get(r.type).about : ''),
    tag: (r) => (hiddenProp(r) ? '' : 'Invented'),
    bare: (r) => hiddenProp(r),
    geometry: { key: 'position', shape: 'point', frame: 'world' },
    fields: [
      { key: 'type', label: 'Type', type: 'select', options: PROPS ? PROPS.names : [], unlisted: (v) => !!PROPS && !!PROPS.get(v), required: true },
      { key: 'name', label: 'Name', type: 'text', hint: 'For one with a name of its own; blank is the name of the type' },
      { key: 'headingDeg', label: 'Facing (degrees from north)', type: 'number' },
      { key: 'scale', label: 'Scale', type: 'number', min: 0.5, max: 2, hint: 'Blank is 1' },
      { key: 'look', label: 'Clothes', type: 'int', min: 1, max: PROPS ? PROPS.LOOKS : 6, hint: 'For a person: which set of clothes, hair and skin; blank is 1' },
      { key: 'lift', label: 'Height above the ground (m)', type: 'number', hint: 'For one that stands on a floor, a step or another prop; blank is on the ground' },
      { key: 'drop', label: 'Chain (m)', type: 'number', min: 0.1, max: 40, hint: 'For a hanging lamp, whose height above the ground is that of its hook; blank is 0.6' },
      { key: 'burns', label: 'Burns', type: 'select', options: ['always', 'dark'], hint: 'For a lamp or a fire: day and night, or after dark only; blank is day and night' },
      { key: 'within', label: 'Drawn within (m)', type: 'number', min: 10, max: 480, hint: 'For one inside a room, which nobody sees from far away; blank is by its size' },
      { key: 'on', label: 'Tied to', type: 'ids', ref: 'landmarks', also: ['footprints', 'statues', 'gates', 'tombs', 'props'], single: true, hint: 'It is moved, turned and raised with this object. How that stood is kept in `onAt` (plan/ties.js)' },
      { key: 'description', label: 'Short description', type: 'text', maxLength: DESCRIPTION_LENGTH, hint: 'Shown under the crosshair in place of the usual words' },
      { key: 'unlisted', label: 'Left off map and menus (1 = yes)', type: 'int', min: 0, max: 1, hint: 'For a find: no name on the map, no icon, not in the travel menu. One has to come upon it' },
    ].concat(identity.filter((f) => f.key !== 'description')),
  };

  /**
   * Fences, railings, low walls and hedges drawn in the builder (render/fences.js), of the kinds in plan/fencekinds.js. Besides the fields:
   * `openings`, the gaps in it: [{ at: [x, z], width, gate: 'open' or 'shut', or none }]; `lifts`, how far each of its posts stands
   * above the bare ground, on steps and floors; left out if all stand on the ground.
   */
  const FENCES = Rome.fenceKinds || null; // as PROPS above
  const fenceOf = (r) => (FENCES && FENCES.get(r.kind)) || null;
  KINDS.fences = {
    label: 'Fence', plural: 'Fences', prefix: 'fence', category: 'street furniture',
    defaults: { kind: 'marble' },
    title: (r) => r.name || (fenceOf(r) ? fenceOf(r).title : r.kind),
    about: (r) => (fenceOf(r) ? fenceOf(r).about : ''),
    tag: () => 'Invented',
    geometry: { key: 'points', shape: 'line', frame: 'world' },
    fields: [
      { key: 'kind', label: 'Type', type: 'select', options: FENCES ? FENCES.names : [], required: true },
      { key: 'name', label: 'Name', type: 'text', hint: 'For one with a name of its own; blank is the name of the type' },
      { key: 'height', label: 'Height (m)', type: 'number', min: FENCES ? FENCES.HEIGHT[0] : 0.4, max: FENCES ? FENCES.HEIGHT[1] : 3, hint: 'Blank is usual for the type' },
      { key: 'closed', label: 'Joined into a ring (1 = yes)', type: 'int', min: 0, max: 1, hint: 'The last corner is joined to the first' },
      { key: 'description', label: 'Short description', type: 'text', maxLength: DESCRIPTION_LENGTH, hint: 'Shown under the crosshair in place of the usual words' },
    ],
  };

  /**
   * Roadside tombs set down by hand (world/tombs.js), among the ones the game lays out: the
   * same shapes, but each keeps its place whatever changes round it. The crosshair's card is that of its neighbours.
   */
  const TOMB_TYPES = { cella: 'House tomb', altar: 'Altar tomb', stelae: 'Gravestones', enclosure: 'Burial plot', temple: 'Temple tomb', tower: 'Tower tomb', round: 'Round tomb', pyramid: 'Pyramid tomb', grave: 'Grave' };
  KINDS.tombs = {
    label: 'Tomb', plural: 'Tombs', prefix: 'tomb', category: 'monument',
    defaults: { type: 'altar' },
    title: (r) => TOMB_TYPES[r.type] || 'Tomb',
    tag: () => 'Inferred',
    geometry: { key: 'position', shape: 'point', frame: 'world' },
    fields: [
      { key: 'type', label: 'Type', type: 'select', options: Object.keys(TOMB_TYPES), required: true },
      { key: 'headingDeg', label: 'Facing (degrees from north)', type: 'number', hint: 'The position is the middle of its front' },
      { key: 'width', label: 'Frontage (m)', type: 'number', min: 1, max: 12, hint: 'Blank is usual for the type' },
      { key: 'depth', label: 'Depth (m)', type: 'number', min: 1, max: 12, hint: 'Blank is usual for the type' },
      { key: 'seed', label: 'Look', type: 'int', hint: 'Any whole number: which stone, and how high' },
      { key: 'sign', label: 'Carved sign', type: 'select', options: ['anchor', 'dove'], hint: 'For a grave: an anchor between two fish, or a dove with an olive branch, as Christians had. Blank is none' },
      { key: 'epitaph', label: 'Epitaph', type: 'longtext', hint: 'Capitals; "/" starts a new line. Blank: one put together by the game' },
      { key: 'epitaphEnglish', label: 'Epitaph in English', type: 'longtext', hint: 'Shown when the crosshair rests on the inscription' },
      { key: 'description', label: 'Short description', type: 'text', maxLength: DESCRIPTION_LENGTH, hint: 'Shown under the crosshair' },
      { key: 'notes', label: 'Notes', type: 'longtext' },
    ],
  };

  const KIND_NAMES = Object.keys(KINDS);
  /** Every data file, in the order the pages load them. */
  const FILES = ['config'].concat(KIND_NAMES, ['terrain']);

  function isPoint(p) {
    return Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);
  }

  function isEmpty(v) {
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
  }

  /**
   * Problems with one record, as plain sentences. `lookup(kind, id)` returns a
   * record or undefined and is used to check references.
   */
  function validate(kind, rec, lookup) {
    const def = KINDS[kind];
    const out = [];
    if (!rec.id) out.push('Has no id.');

    for (const f of def.fields) {
      const v = rec[f.key];
      if (isEmpty(v)) {
        if (f.required) out.push(f.label + ' is missing.');
        continue;
      }
      if ((f.type === 'number' || f.type === 'int') && (f.min !== undefined || f.max !== undefined)) {
        if ((f.min !== undefined && v < f.min) || (f.max !== undefined && v > f.max)) {
          out.push(f.label + ' is out of range.');
        }
      }
      if (f.maxLength !== undefined && String(v).length > f.maxLength) {
        out.push(f.label + ' is longer than ' + f.maxLength + ' characters.');
      }
      if (f.type === 'select' && !f.options.includes(v) && !(f.unlisted && f.unlisted(v))) out.push(f.label + ' "' + v + '" is not a known value.');
      if (f.type === 'ids' && lookup) {
        for (const id of f.single ? [v] : v) {
          if (![f.ref].concat(f.also || []).some((kind) => lookup(kind, id))) out.push(f.label + ': "' + id + '" does not exist.');
        }
      }
    }

    const g = def.geometry;
    if (g) {
      const v = rec[g.key];
      if (g.shape === 'point') {
        if (!isPoint(v)) out.push('Has no position.');
      } else {
        const min = g.shape === 'polygon' ? 3 : 2;
        if (!Array.isArray(v) || v.length < min || !v.every(isPoint)) {
          out.push('Needs at least ' + min + ' points.');
        } else if (g.shape === 'polygon' && Rome.geom.selfIntersects(v)) {
          out.push('Outline crosses itself.');
        }
      }
    }

    // Rules from the city plan.
    if (rec.grade === 'D' && (rec.label || rec.name)) {
      out.push('Grade D objects never carry an ancient name or label.');
    }
    if ((kind === 'landmarks' || kind === 'aqueducts' || kind === 'walls' || kind === 'gates') && Number.isFinite(rec.dateBuilt) && rec.dateBuilt > LATEST_YEAR) {
      out.push('Built after AD ' + LATEST_YEAR + ', so it does not belong in this city.');
    }
    if (kind === 'regions') {
      if (rec.effects !== undefined && !(Array.isArray(rec.effects) && rec.effects.every((e) => e && typeof e === 'object' && typeof e.kind === 'string'))) {
        out.push('Visual effects must be a list of { "kind": "..." }.');
      }
      const m = rec.modifiers;
      if (m !== undefined && !(m && typeof m === 'object' && !Array.isArray(m) && Object.values(m).every((v) => v && typeof v === 'object' && Object.values(v).every(Number.isFinite)))) {
        out.push('System modifiers must be { "system": { "key": number } }.');
      }
    }
    if (kind === 'fragments' && Number.isFinite(rec.residual) && rec.residual > 5) {
      out.push('Residual above 5 m: objects from this group drop one grade.');
    }
    return out;
  }

  /** The tag of a record (TAGS), or ''. A generated piece has no kind; it is inferred if its grade is D. */
  function tagOf(kind, rec) {
    const def = KINDS[kind];
    if (rec.tag !== undefined) return rec.tag;
    if (def) return def.tag ? def.tag(rec) : '';
    return rec.grade === 'D' ? 'Inferred' : '';
  }

  /**
   * What to show for a record: `{ title, category, tag, description }`. A record
   * that gives no category takes its type's, and one with no description is
   * described by its type, structure and state.
   */
  function describe(kind, rec) {
    const def = KINDS[kind] || { label: rec.title || kind }; // a derived piece's stand-in has no kind
    const title = rec.title || (def.title && def.title(rec)) || def.label;
    return {
      title: title.charAt(0).toUpperCase() + title.slice(1),
      category: [rec.use, rec.category || (def.bare && def.bare(rec) ? '' : def.category)].filter(Boolean).join(' '),
      tag: tagOf(kind, rec),
      description: rec.translation ? '\u201c' + rec.translation + '\u201d' + (rec.description ? ' (' + rec.description + ')' : '')
        : rec.description || (def.about && def.about(rec)) || [rec.type, rec.structure, rec.state].filter(Boolean).join(', '),
    };
  }

  function nextId(kind, records) {
    const prefix = KINDS[kind].prefix + '-';
    let max = 0;
    for (const r of records) {
      if (typeof r.id === 'string' && r.id.startsWith(prefix)) {
        const n = parseInt(r.id.slice(prefix.length), 10);
        if (n > max) max = n;
      }
    }
    return prefix + String(max + 1).padStart(4, '0');
  }

  /** Text of a data file. One record per line, so git diffs stay readable. */
  function serialize(name, value) {
    let body;
    if (Array.isArray(value)) {
      body = '[\n' + value.map((r) => JSON.stringify(r)).join(',\n') + (value.length ? '\n' : '') + ']';
    } else if (value && typeof value === 'object' && name === 'config') {
      const keys = Object.keys(value);
      body = '{\n' + keys.map((k) => JSON.stringify(k) + ': ' + JSON.stringify(value[k])).join(',\n') + '\n}';
    } else {
      body = JSON.stringify(value === undefined ? null : value);
    }
    return 'Rome.data.define(' + JSON.stringify(name) + ', ' + body + ');\n';
  }

  Rome.schema = {
    GRADES, GRADE_KEYS, UNGRADED_COLOR, BUILDING_TYPES, STOREY_HEIGHT, LATEST_YEAR,
    ROAD_KINDS, PAVINGS, WATER_TYPES, WATERCOURSE_TYPES, LANDFORM_TYPES, WATER_STATES, AQUEDUCT_STRUCTURES, AQUEDUCT_FACINGS, WALL_STRUCTURES, WALL_STATES, STATUE_TYPES, DECOR_TYPES, DECOR_FACES, DECOR_INKS,
    GATE_DESIGNS, gateDesign, gateShown, wallShown, FILL_KITS, FILL_FURNITURE, DENSITIES, FILL_SURFACES, NB_QUALITIES, NB_MIXES, NB_LANES, NB_DENSITIES, GROUND_TYPES, GROUND_SLOTS, CLEAR_TYPES, PAINTABLE, REPAIR, LANE_GROUND, CLOTHES,
    CATEGORIES, DESCRIPTION_LENGTH, TAGS, KINDS, KIND_NAMES, FILES, validate, describe, nextId, serialize, isPoint,
  };
})(window.Rome);
