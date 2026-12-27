/** Every colour in the game comes from here. */
(function (Rome) {
  'use strict';

  Rome.palette = {
    // The air (render/atmosphere.js). The strengths are set there.
    sky: 0xc9c6bd, // clear colour behind everything; the sky dome covers it
    skyMid: 0x7fa8d6, // clear sky low down, behind the haze
    skyZenith: 0x386db6,
    sunGlow: 0xffd9a0, // the sun's disc and the glow round it
    hazeSun: 0xf6d9a6, // haze and smoke lit from behind, looking towards the sun
    hazeShade: 0xb9c0c6, // haze looking away from the sun
    smoke: 0xcdb99f, // tint of the smoke layer seen from above
    cloud: 0xfff3e2, // high thin cloud
    mountainWood: 0x4a5a3a, // the hills on the horizon (render/mountains.js): woods,
    mountainField: 0x8f8a58, // fields and pasture low on their slopes,
    mountainRock: 0xa39c8c, // and the bare limestone of the high tops
    sea: 0x47707c, // the Tyrrhenian Sea on the horizon, seen from the air
    spray: 0xeaf3f6, // drops of running water (render/particles.js)
    steam: 0xe9e4da, // the wet air of the hot baths (render/steam.js)
    smokePale: 0xd2cfc8, // plumes (render/smoke.js): steam, incense and dry wood at one end,
    smokeBlue: 0xa3b5c9, // charcoal and dry wood that burn clean,
    smokeOchre: 0xd2ae72, // and damp wood and straw,
    smokeSoot: 0x5d554d, // the soot they leave on walls,
    smokeDark: 0x463f39, // and the blackest smoke, of forges and furnaces
    // The sky through the day (render/sky.js). Each key above has a variant for low sun (Dusk: golden hour and sunset),
    // twilight and night; the clock blends between them by the sun's height. Cloud, horizon and moon keys are new.
    sunDusk: 0xff9a50,
    sunTwilight: 0x6a78b8,
    sunNight: 0x8896c8,
    sunGlowDusk: 0xff8a3a,
    sunGlowTwilight: 0xe0708a,
    sunGlowNight: 0x6d7fb0,
    hazeSunDusk: 0xf4a062,
    hazeSunTwilight: 0xa07090,
    hazeSunNight: 0x2a3555,
    hazeShadeDusk: 0xb59c98,
    hazeShadeTwilight: 0x4d5478,
    hazeShadeNight: 0x161c30,
    smokeDusk: 0xb99a82,
    smokeTwilight: 0x4b4a5e,
    smokeNight: 0x151a28,
    skyMidDusk: 0xe8a070,
    skyMidTwilight: 0x6b6aa0,
    skyMidNight: 0x131c38,
    skyZenithDusk: 0x3f5f9c,
    skyZenithTwilight: 0x1f2c60,
    skyZenithNight: 0x040818,
    skyLightDusk: 0xc9b2b6,
    skyLightTwilight: 0x5a6aa8,
    skyLightNight: 0x2a3d7a,
    groundLightDusk: 0x7a5d50,
    groundLightTwilight: 0x2a2a3a,
    groundLightNight: 0x14161f,
    bounceDusk: 0xe58f58,
    // What the sky's light is multiplied by on faces turned to the sun's side of the sky and away from it (times the
    // `side` strengths of render/sky.js); at night the sky is even.
    fillSunDay: 0xfff4e4, fillSunDusk: 0xffdcb8, fillSunTwilight: 0xf2c4c0, fillSunNight: 0xffffff,
    fillAwayDay: 0xdfe9ff, fillAwayDusk: 0xc4d2ff, fillAwayTwilight: 0xd4dcff, fillAwayNight: 0xffffff,
    bounceTwilight: 0x40466a,
    bounceNight: 0x1a2036,
    cloudDusk: 0xffb27a,
    cloudTwilight: 0x9a86a8,
    cloudNight: 0x2c3552,
    cloudShade: 0x9aa4b0, // the underside of cloud
    cloudShadeDusk: 0x8a6a7a,
    cloudShadeTwilight: 0x3a3f66,
    cloudShadeNight: 0x0f1424,
    horizonDay: 0x000000, // colour added to the haze along the horizon on the light's side
    horizonDusk: 0x6a2a0c,
    horizonTwilight: 0x3a1d3a,
    horizonNight: 0x000000,
    moonLight: 0xb4c4ee, // light of the moon on the ground
    moonDisc: 0xe9e6d6,
    windowGlow: 0xffb35c, // lamplight in windows and doorways
    lampGlow: 0xff9d4a, // lamps, braziers and furnace mouths (render/particles.js)
    overcastSky: 0xaab0b6, // sky and haze under thick cloud and rain
    overcastCloud: 0xc9ccd0,
    overcastShade: 0x7e858c,
    rainCloud: 0x6a7077,
    rainStreak: 0xcfd9e2,
    bird: 0x2e2a26, // flocks (render/birds.js)
    gradeShadow: 0xeef3ff, // grading (render/post.js): what dark tones are multiplied by,
    gradeLight: 0xfff8ea, // and light tones
    gradeLightGold: 0xfff0d2, // light tones in the hazy one
    gradeShadowWarm: 0xfff3e4, // dark tones in the softer looks (render/looks.js)
    ground: 0x9c9273,
    groundDry: 0xa99a72, // trodden, dry earth; the ground varies between this
    groundGreen: 0x87895f, // and summer grass (render/textures.js)
    groundWorn: 0x8d7a59, // bare earth worn by feet, wheels and hooves: yards and the ground round buildings (K28)
    gridLine: 0x6f6850,
    massing: 0xd6ccb8,
    openSpace: 0xb8ad90,
    street: 0x55524d, // the dark inside a well head (K03); streets take the basalt and gravel keys below
    water: 0x4f8586,
    river: 0x5c6b48, // the Tiber, brown-green with silt
    river_shallow: 0x969660, // where its bed shows through by the banks
    river_foam: 0xe9e4cf, // its foam, and the threads of the current
    marker: 0x9a3b2e,
    // Map-marker icons over the monuments (render/icons.js), one colour per use, and the glyph on them.
    iconGlyph: 0xfffdf7,
    iconReligious: 0x7a4fa3,
    iconCivic: 0x2f6fb0,
    iconMilitary: 0xb23a32,
    iconInfrastructure: 0x5d6b78,
    iconEntertainment: 0xd9822b,
    iconBaths: 0x1f9aa8,
    iconPalace: 0xb08a1c,
    iconGardens: 0x4c8f3f,
    iconCommercial: 0x8a5a33,
    iconFunerary: 0x4a4a52,
    iconCommemorative: 0xc2477a,
    iconPopina: 0xc4512d, // the eating houses (K49)
    iconGames: 0x9c1f2e, // the ways in to the games (ui/gamesgate.js), the field of each medallion
    iconRaces: 0x1f6b52,
    iconShows: 0x5b2a78,
    iconDice: 0x1f4a7a,
    iconHistory: 0x7d3c14,
    iconGold: 0xe9b44a, // and what is painted on them (render/emblems.js): the rim, helmets and fittings,
    iconGoldLight: 0xffe6a3,
    iconGoldDark: 0xa86c22,
    iconSteel: 0xe6ebf0, // blades,
    iconSteelDark: 0xa3afbc,
    iconIvory: 0xfff6e2, // horses, masks and dice,
    iconIvoryMid: 0xecd9b4,
    iconIvoryDark: 0xcfb484,
    iconCrest: 0xd8392f, // plumes, straps and hair,
    iconMane: 0x6b3a1e,
    iconInk: 0x24120d, // and the dark edges
    iconMarker: 0xe0128a, // the person's own markers (ui/usermarks.js)
    iconLatrine: 0x7b2d52, // the public latrines (world/publicrooms.js)
    iconLupanar: 0x1f2a4d, // the brothels (K70)
    iconPainting: 0x2c7a6b, // where a painter stood (ecs/systems/paintings.js)
    iconTravel: 0xd9841c, // the travel marker (ui/travelmark.js)
    iconSpecial: 0xb5562a, // places with more to do, in the travel menu
    iconSquare: 0xa08a68, // these are only in the travel menu (ui/travel.js)
    iconRoad: 0x7b6a55,
    iconGate: 0x9a4f2c,
    iconHill: 0x6f8f3a,
    iconQuarter: 0xa8623f,
    iconStream: 0x3a78b5,
    iconSculpture: 0x8c6f9e,
    iconFigure: 0x3f7f74,
    roadHandle: 0xfaf6ec, // road edit mode: a control point,
    roadHandleHot: 0xff8a2b, // the one under the crosshair or being dragged,
    roadCursor: 0x35c4d8, // the ground under the crosshair,
    roadLine: 0xffd24a, // and the street being edited
    // View all roads in the builder (world/roadhandles.js, `all`): great roads, streets, lanes and stairs, unpaved ways.
    roads: {
      via_monumentalis: 0xff3f6e, via_publica: 0xff3f6e, vicus: 0x1f74ff, clivus: 0x1f74ff, angiportus: 0xffffff, scalae: 0xffffff,
      glareata: 0xb23cff, terrena: 0xb23cff, vicinalis: 0xb23cff, footpath: 0xb23cff, iter: 0xff8a2b,
    },
    travelCloth: 0xa3231c, // the travel marker in the world (ecs/systems/travelmark.js): its cloth,
    travelGold: 0xf0bd55, // border and fittings,
    travelPole: 0x6b4526, // pole,
    travelLight: 0xffa01e, // and the light over it
    gizmoX: 0xe5484d, // the handles that move and turn a thing (world/gizmo.js): across,
    gizmoZ: 0x3e8bff, // along,
    gizmoRing: 0x46c265, // and round
    // The areas mode of the editor (world/areatint.js), by the density of a neighbourhood.
    areas: {
      dense: 0xe0403a, ordinary: 0xf2a53a, sparse: 0xf4e27a, outskirts: 0x86b83c, patrician: 0x8a55d6, industrial: 0x4f6272, central: 0x2f8fe0, monumental: 0xf2f2ee, auto: 0x9a9a9a,
    },
    wallLine: 0x3b3630,
    sun: 0xffdcae, // high summer sun through dust
    skyLight: 0xaec6ee, // light from the sky, which fills the shade with blue
    groundLight: 0x8f7a5c, // light from the ground, on faces that look down
    bounce: 0xe2b98a, // sunlight thrown back up by sunlit ground and walls
    // Building materials, used by Blender models as pal_<key>.
    travertine: 0xddd2bc,
    travertine_paving: 0xddd2bc, // the same stone laid as slabs: square paving
    travertine_block: 0xe4dac6, // and as squared blocks, in the walls of arches
    aqueduct_cover: 0xcfc3aa, // cover slabs of an aqueduct channel (K03), greyed by the weather
    marble: 0xeeeae0,
    // Brick is a picture of its own, data/new_brick_flat.webp; its keys are greyer than that, so that it looks like it once graded.
    brick: 0xc89a80,
    brick_rose: 0xc08c76, // redder, and
    brick_brown: 0xad8568, // browner: what neighbouring houses of bare brick are built of (world/blocks.js)
    bronze: 0x9a7a3c,
    bronze_gilt: 0xd4af4e, // gilded bronze: crowns, rays, orbs
    bronze_dark: 0x6e5530, // patinated bronze: hair, drapery
    timber: 0x7b5b3d,
    drain_iron: 0x2c2a27, // street drain inlet: the dark slot of a gully (K36)
    drain_bar: 0x6a655b, // the stone bars across it
    sewer_dark: 0x161513, // inside the Cloaca Maxima's mouth
    hemp: 0x9b8a62, // rope
    sand: 0xd9c48f,
    tufa: 0x9c8a68,
    tufa_block: 0xb2a88e, // the squared yellow tufa of the republican wall and its gates
    peperino: 0x9a9384, // grey stone of the Alban hills: wedge stones, imposts and string courses of the gates
    basalt_dark: 0x716e67, // things made of basalt: mills, vats, dark blocks
    basalt_floor: 0x8a867d, // the paved floor of a room
    basalt_street: 0x817f7d, // the great worn blocks of the streets (tools/textures/paving.py; the layer is made for this colour)
    basalt_wear: 0x8e8c8a, // the same blocks where they are paler: wheel tracks, footways and the paving beside the streets
    lane_basalt: 0x777572, // the small stones of the lanes
    gravel: 0xa89d88, // loose stones of a gravel road or square (K01f): pale, between the grey of the stones and the earth under them
    footpath: 0xb9a985, // beaten gravel of a hand-drawn footpath (K01g): light and warm, brighter than the yards' trampled earth
    footpath_edge: 0x9a8560, // its worn margin
    trampled: 0x7d6a4c, // packed earth of yards and camps (kit K28)
    // Ground the game lays out or a person paints (plan/schema.js GROUND_TYPES, world/groundcover.js).
    path_worn: 0xa8966f, // a track worn across grass and yards: beaten pale, with nothing growing on it
    mud: 0x5e4e3a, // wet earth round fountains, troughs and pens
    river_silt: 0x7b7058, // what the Tiber leaves on its banks: grey-brown silt, sand where it has dried
    tufa_rock: 0x9a8566, // the bare rock of the hills where they are too steep for earth to lie
    marble_chips: 0xa8a293, // chips and dust of a stone yard, trodden into the earth
    ash: 0x5f5a54, // cinders and ash raked out of kilns and forges
    straw: 0x9e9476, // straw trodden into the earth of stables, pens and markets
    sherds: 0x866852, // broken amphorae and tiles
    opus_spicatum: 0xb98667, // small bricks set on edge in a herringbone, the floor of courts and workshops
    garden_soil: 0x66523c, // dug beds
    reed: 0x8c9658, // reeds and rushes on the river bank, in summer
    dung: 0x54452c, // droppings in the streets (K47)
    dust: 0xcbb793, // raised by carts on a dry road
    street_dirt: 0x62594a, // what the rain and the brooms leave along the kerbs: dust, ash and trodden dung
    tile: 0xb07a60, // roof tiles, inferred (grade D)
    // The clays of the roofs of ordinary houses (world/blocks.js TILES), greyer than they look in the game's light:
    tile_red: 0xa9705a, // iron-rich clay, or new,
    tile_rose: 0xb18b7c, // pinkish,
    tile_buff: 0xb39680, // the pale yellow clay of the Tiber valley,
    tile_brown: 0x8c6a55,
    tile_grey: 0x9a8a7c, // old, under a skin of dust and lichen
    roof_lichen: 0xaca692, // what grows on them (render/textures.js romeTiles)
    roof_moss: 0x5b573f,
    granite: 0xb0b0ac, // grey granite columns
    // Paint on marble (render/ornament.js): cinnabar and red earth, Egyptian blue, malachite and gold leaf,
    paint_red: 0xa23a28,
    paint_blue: 0x2f62a0,
    paint_green: 0x4d7c50,
    paint_gold: 0xe0ac3e,
    paint_white: 0xf4ecda,
    paint_ochre: 0xd09a45,
    paint_purple: 0x7a2c4c, // and what statues wear and are: purple and rose from madder,
    paint_rose: 0xcf8a7c,
    paint_skin: 0xcf9268,
    paint_skin_pale: 0xe0b290,
    paint_hair: 0x6a4024,
    paint_hair_dark: 0x3a271c,
    paint_hair_fair: 0xb98540,
    foliage: 0x6f7448, // dull olive green: a fig's crown (kit K22)
    // Vegetation (V01): summer colours of the species the plan plants.
    bark: 0x5b4a3a, // trunks of pine, oak, olive, laurel (the only solid part of a tree)
    bark_plane: 0xa29e8a, // the pale mottled trunk and limbs of a plane
    foliage_pine: 0x4f6338, // stone pine
    foliage_cypress: 0x34462f, // Italian cypress, nearly black-green
    foliage_oak: 0x41563a, // holm oak
    foliage_olive: 0x7d8963, // olive, grey-green
    foliage_laurel: 0x5f7d3b, // bay laurel
    foliage_plane: 0x7b6f50, // plane in full leaf
    foliage_shrub: 0x587245, // myrtle and oleander
    foliage_box: 0x3e5934, // clipped box
    // Farmland (K35): summer fields, grass and hay.
    field_plough: 0x6a553b, // furrow bottoms and shaded ridge sides of ploughed earth
    field_ridge: 0x87714d, // lit crest of a ridge, and the sides of garden beds
    crop_green: 0x62803f, // summer vegetables on a garden bed
    vine_soil: 0x80704c, // dry soil under a vineyard
    pasture: 0x78854c, // summer grass of meadows and olive groves
    hay: 0xc4a95e, // a hay stack
    field_stubble: 0xb39d62, // cut grain
    crop_rose: 0x9a4a52, // roses and
    crop_violet: 0x6a5a86, // violets in the flower beds near the city
    foliage_vine: 0x6c8236, // vines in summer leaf
    foliage_osier: 0x7f9358, // willow rods
    vine_rows: 0x7a6d3c, // a vineyard from afar: leaves and soil together
    // Finishes (textured through render/textures.js).
    stucco_white: 0xeee6d3, // lime stucco on brick
    stucco_ochre: 0xcfa763,
    painted_red: 0xa3402e, // painted plaster, Pompeian red
    painted_blue: 0x56789a,
    painted_black: 0x2f2a28, // the dark dado and fields of painted walls
    painted_green: 0x5f7a58,
    marble_giallo: 0xd8b765, // giallo antico
    marble_pavonazzetto: 0xa890a8,
    marble_cipollino: 0x8fa58c,
    marble_black: 0x2b2a2c, // black marble of the Lapis Niger pavement
    porphyry: 0x6b2f36, // purple stone of Egypt: discs in cut-marble floors, columns of the palace
    serpentine: 0x44624c, // green porphyry of Sparta
    granite_red: 0xb58a7a, // red granite of Syene
    basalt_green: 0x4b5a50, // bekhen, the dark green stone of the palace's Hercules and Bacchus
    reticulatum: 0x9a8b6a, // opus reticulatum, tufa blocks
    terracotta: 0xbf6b45, // roof and floor tiles
    mosaic: 0xcfc3a6,
    mosaic_dark: 0x5f6b7a,
    wood_weathered: 0x8a7050,
    // Ordinary neighbourhoods (K09): plaster, brick and roofs of
    // insulae, tabernae and houses, from fresh to failing.
    plaster_cream: 0xd9ccb0, // everyday lime plaster
    plaster_grey: 0xb3aa98, // old unpainted plaster
    plaster_ochre_faded: 0xc8b07e, // ochre gone pale
    plaster_soot: 0x8a7f70, // damp bands, soot over bars, shop interiors
    plaster_patch: 0xe4dcc8, // fresh repair
    painted_red_faded: 0xb5654f, // old dado
    ink_red: 0xcc4f3a, // letters (render/writing.js): multiplied into the wall behind them. Red paint
    ink_scratch: 0x8f8a84, // scratched into plaster
    ink_carved: 0x9c5a4a, // cut in stone, with what is left of the red
    brick_old: 0x9c7863, // weathered brick, substrate under fallen plaster
    brick_pale: 0xdab594, // yellow-red brick
    thatch: 0x8d7f62, // a roof of straw or reed, greyed by the weather 
    thatch_fresh: 0xb59d62, // and one just laid
    wood_fresh: 0xae8d60, // oak just split
    charred: 0x2b2623, // what a fire leaves of posts and thatch
    fire_warm: 0xff7a22, // the body of an open fire; its heart is lampGlow,
    fire_low: 0xb5300c, // and its edges
    foliage_birch: 0x8c9e4c, // trees of the north: birch and poplar in young leaf,
    foliage_alder: 0x5f7339, // alder and hazel,
    foliage_willow: 0x95a267, // willow,
    foliage_beech: 0x64793a, // oak and beech in summer
    foliage_blossom: 0xe4d9cb, // apple and hawthorn in flower
    blossom_almond: 0xf2cfd2, // almond in flower, before its leaves
    bark_birch: 0xcfcabd,
    daub: 0xb49a72, // infill of craticium
    cocciopesto: 0xb98a72, // terraces, court floors
    footway_grid: 0x8f8b84, // footways the owners of houses laid (tools/textures/footways.py; the layers are made for these colours, not their means): white stones in a dark ground
    footway_lattice: 0xb08c78, // crushed brick with a net of white chips
    footway_chips: 0xb39a88, // many-coloured marble in mortar
    tile_weathered: 0x9c7864, // old roof
    tile_dark: 0x7d5e4e, // sooted roof
    shadow: 0x2b2622, // the back of a window or door
    cloth: 0xcdbf9d, // laundry
    // People (render/crowd.js): skin, hair and the wool of tunics and cloaks. Undyed and white wool were the commonest.
    skinLight: 0xd9a981,
    skinMid: 0xc08a62,
    skinDark: 0x8e6044,
    hairDark: 0x3a2d24,
    hairFair: 0xc2a063,
    hairRed: 0x9a5530,
    hairGrey: 0xa9a499,
    hairBrown: 0x5b3f2a,
    woolWhite: 0xe8e0cc, // toga, bleached
    woolUndyed: 0xcbb994,
    woolBrown: 0x7a5a3c,
    woolOchre: 0xb8893c,
    woolRed: 0x9a4a38,
    woolBlue: 0x4f6478,
    woolGrey: 0x7d7a70,
    woolGreen: 0x66704a,
    woolYellow: 0xcfa748, // weld and saffron,
    woolRust: 0x9c5b34,
    woolPurple: 0x6e2c4c, // stripes of rank, and the cheap purples from lichen and madder,
    woolDark: 0x453a33, // the wool of black sheep, for mourning and for the poor,
    woolSky: 0x8fa3ab,
    woolRose: 0xbf7f74,
    woolTeal: 0x4c7468,
    woolTan: 0xa5835a,
    shoeRed: 0x5e3427, // a senator's or a rich man's shoes
    legionRed: 0x9a2f26, // soldiers' shields, crests and standards
    crowdLoad: 0x8a6a45, // a sack, a bundle, an amphora on the back
    // Carts and carriages (render/vehicles.js): draught animals and iron tyres. Wood, canvas and loads reuse timber, wool and stone keys.
    oxHide: 0x8a6e52,
    muleBay: 0x5e4632,
    muleGrey: 0x8b8378,
    // Animals (render/animals.js); their other coats reuse the wool, mule and hair keys.
    dogTan: 0xa9794a,
    catFur: 0xfbf8f3, // a white Persian,
    catFurShade: 0xf1ebe1, // the deeper locks,
    catFurLine: 0xcfc4b4, // between the toes,
    catLine: 0x4a3a34, // rims of the eyes, the mouth,
    catEye: 0xc9862c, // copper,
    catPink: 0xdf9f98, // nose and ears
    pigeon: 0x8b94a0,
    pigeonDark: 0x4d5662,
    cartIron: 0x3f3c39,
    // The chariot races (src/circus/): the four factions, horses and harness.
    factionRed: 0xb3392c,
    factionWhite: 0xf1ede0,
    factionGreen: 0x3f7f4a,
    factionBlue: 0x2f5f9e,
    tunicUndyed: 0xd6c7a4, tunicWhite: 0xeee9da, tunicBrown: 0x6e5035, tunicOchre: 0xc39a3a, tunicMadder: 0xa8442f, // the crowd's tunics (src/circus)
    tunicBlue: 0x3d6291, tunicGreen: 0x56733f, tunicGrey: 0x837c6e, tunicPurple: 0x6d3d63,
    horseBay: 0x6b4228,
    horseGrey: 0x9a9892,
    horseBlack: 0x2a2623,
    horseChestnut: 0x8f5326,
    // The arena games (src/arena/): armour, hides, the view's red edge. Cloth and skin reuse the wool and skin keys.
    armourBronze: 0xa9803a,
    armourIron: 0x7d8087,
    diceBone: 0xe9dcb8, // dice, knucklebones and white gaming pieces (src/dice/)
    diceInk: 0x2e2620, // their drilled marks, rubbed with soot
    leatherDark: 0x4a3524,
    tunicRed: 0x9a3a2c,
    netHemp: 0xb7a27a,
    beastLion: 0xb58a4a,
    beastBear: 0x4a3626,
    beastBoar: 0x4d4238,
    beastBull: 0x3b2f28,
    beastLeopard: 0xc29a4e,
    bloodPale: 0x7a1d18, // only on the edge of the view, never on a figure
    torchOchre: 0xd9a441,
    gapDebug: 0xff00cc, // ?gaps: foundation walls and caps, drawn loud
  };
})(window.Rome);
