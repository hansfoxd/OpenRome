/**
 * Textures: detail for the flat palette colours. The layers come from
 * data/textures.js (written by tools/textures/build.py) and live in one array
 * texture, so a chunk's merged mesh can mix any of them. A layer carries no
 * colour of its own (its average is neutral grey): the shader multiplies the
 * palette colour of a surface by the layer, so the palette stays the single
 * source of colour. `Rome.textures.of(key)` says which layer a palette key
 * uses and how many metres one repeat covers. Surfaces are projected from
 * world space (u, v = metres / size), so no model needs UVs.
 */
(function (Rome) {
  'use strict';

  /**
   * palette key -> [layer name, metres per repeat]. Keys without an entry stay
   * plain. A repeat holds many courses or tiles, so the size is chosen so that
   * one course or tile is about 10 to 20 cm on a wall and 25 to 40 cm on a roof:
   * finer than that turns to shimmer (moire) a few metres away, whatever the
   * mipmaps do. Large flat surfaces (roofs, long walls) get the larger sizes.
   * Check a new key by standing 10 m from a big wall of it.
   */
  const USES = {
    ground: ['dirt', 8],
    water: ['water', 6],
    massing: ['plaster', 4],
    openSpace: ['sand', 3],
    wallLine: ['ashlar', 4],
    travertine: ['travertine', 4],
    travertine_paving: ['travertine_slab', 4.8], // slabs 1.2 by 0.8 m in running bond
    travertine_block: ['ashlar', 4.72],
    aqueduct_cover: ['concrete', 3], // plain: the joints are geometry, and the pits of travertine read as blotches on so wide a top
    marble: ['marble_white', 3],
    brick: ['brick', 1.2], // 24 courses of 5 cm with their joints, five to 25 cm as at Ostia, bricks 20 cm long: see romeBricks
    brick_rose: ['brick', 1.2],
    brick_brown: ['brick', 1.2],
    timber: ['timber', 3],
    sand: ['sand', 3],
    tufa: ['cliff', 5],
    tufa_block: ['ashlar', 4.72], // courses of two Roman feet, 59 cm
    peperino: ['concrete', 3], // plain: its joints are geometry
    basalt_dark: ['basalt', 3],
    basalt_floor: ['basalt', 3],
    basalt_street: ['basalt_great', 5.4], // blocks of about 0.74 m
    basalt_wear: ['basalt_great', 5.4],
    lane_basalt: ['basalt_small', 3], // stones of about 0.17 m
    trampled: ['dirt', 4],
    path_worn: ['dirt', 3],
    mud: ['dirt', 5],
    river_silt: ['sand', 4],
    tufa_rock: ['cliff', 5],
    marble_chips: ['sand', 2.5],
    ash: ['dirt', 2],
    straw: ['sand', 2],
    sherds: ['dirt', 2],
    opus_spicatum: ['concrete', 3], // the bricks are drawn by the shader (romeLook), 6.5 cm wide: the layer is their grain
    garden_soil: ['dirt', 3],
    reed: ['moss', 2],
    dung: ['dirt', 1],
    street_dirt: ['dirt', 2],
    gravel: ['gravel', 3], // stones of 2 to 7 cm
    footpath: ['gravel', 2], // finer ones
    footpath_edge: ['dirt', 2],
    tile: ['tile', 3.55], // Roman pans 44 cm wide with covers over their joints, courses of 51 cm (tools/textures/rooftiles.py): see romeTiles
    tile_red: ['tile', 3.55],
    tile_rose: ['tile', 3.55],
    tile_buff: ['tile', 3.55],
    tile_brown: ['tile', 3.55],
    tile_grey: ['tile', 3.55],
    bronze: ['bronze', 2],
    bronze_gilt: ['bronze', 2],
    bronze_dark: ['bronze', 2],
    granite: ['concrete', 3],
    paint_red: ['painted', 4],
    paint_blue: ['painted', 4],
    paint_green: ['painted', 4],
    paint_gold: ['painted', 4],
    paint_white: ['painted', 4],
    paint_ochre: ['painted', 4],
    paint_purple: ['painted', 4],
    paint_rose: ['painted', 4],
    paint_skin: ['painted', 4],
    paint_skin_pale: ['painted', 4],
    paint_hair: ['painted', 4],
    paint_hair_dark: ['painted', 4],
    paint_hair_fair: ['painted', 4],
    foliage: ['moss', 2],
    foliage_pine: ['moss', 2],
    foliage_cypress: ['moss', 2],
    foliage_oak: ['moss', 2],
    foliage_olive: ['moss', 2],
    foliage_laurel: ['moss', 2],
    foliage_plane: ['moss', 2],
    foliage_shrub: ['moss', 2],
    foliage_box: ['moss', 2],
    field_plough: ['dirt', 3],
    field_ridge: ['dirt', 3],
    crop_green: ['moss', 2],
    vine_soil: ['dirt', 4],
    pasture: ['moss', 3],
    hay: ['sand', 2],
    field_stubble: ['sand', 2],
    crop_rose: ['moss', 2],
    crop_violet: ['moss', 2],
    foliage_vine: ['moss', 2],
    foliage_osier: ['moss', 2],
    foliage_birch: ['moss', 2],
    foliage_alder: ['moss', 2],
    foliage_willow: ['moss', 2],
    foliage_beech: ['moss', 2],
    foliage_blossom: ['moss', 2],
    thatch: ['timber', 2],
    thatch_fresh: ['timber', 2],
    wood_fresh: ['timber', 3],
    charred: ['timber', 3],
    vine_rows: ['moss', 3],
    bark: ['wood', 2],
    bark_plane: ['wood', 2],
    bark_birch: ['wood', 2],
    stucco_white: ['stucco', 4],
    stucco_ochre: ['stucco', 4],
    painted_red: ['painted', 4],
    painted_blue: ['painted', 4],
    painted_black: ['painted', 4],
    painted_green: ['painted', 4],
    marble_giallo: ['marble_veined', 3],
    marble_pavonazzetto: ['marble_veined', 3],
    marble_cipollino: ['marble_veined', 3],
    marble_black: ['marble_veined', 3],
    porphyry: ['concrete', 3], // fine grains, no veins
    serpentine: ['concrete', 3],
    granite_red: ['concrete', 3],
    basalt_green: ['marble_veined', 3],
    reticulatum: ['reticulatum', 1.5],
    terracotta: ['terracotta', 2.5],
    mosaic: ['mosaic', 1.5],
    mosaic_dark: ['mosaic', 1.5],
    wood_weathered: ['wood', 2],
    plaster_cream: ['stucco', 4],
    plaster_grey: ['stucco', 4],
    plaster_ochre_faded: ['stucco', 4],
    plaster_soot: ['stucco', 4],
    plaster_patch: ['stucco', 4],
    painted_red_faded: ['painted', 4],
    brick_old: ['brick', 1.2],
    brick_pale: ['brick', 1.2],
    daub: ['stucco', 4],
    cocciopesto: ['concrete', 3],
    footway_grid: ['footway_grid', 1.44], // these three lie along the street (world/footways.js)
    footway_lattice: ['footway_lattice', 1.44],
    footway_chips: ['footway_chips', 1.8],
    tile_weathered: ['tile', 3.55],
    tile_dark: ['tile', 3.55],
  };
  /**
   * From FADE[0] to FADE[1] m from the eye the texture gives way to a copy of itself four times as large;
   * from FADE[2] to FADE[3] that melts into the plain colour.
   */
  const FADE = [30, 110, 260, 650];
  /** Shared by every material: those distances, and how sharp textures are: x: the part of a pixel they are looked up for, y: its log2. Changed for a still only (render/still.js). */
  const sharp = { fade: { value: new THREE.Vector4().fromArray(FADE) }, fine: { value: new THREE.Vector2(1, 0) } };
  /** m: the width of a brick of a herringbone floor as it is drawn, four to its length (the real ones are about 2.5 cm by 11: too fine to draw). */
  const SPICATUM = 0.065;
  /** Steep ground shows this layer instead of the ground layer. */
  const STEEP = ['moss', 6];

  const data = Rome.data.get('textures');
  const names = data ? data.layers.map((l) => l.name) : [];
  const layerOf = (name) => names.indexOf(name);

  /**
   * The wet of the rain. `romeRings`: the slope of the water where drops fall into it, two scatters of rings that spread and die
   * away. `romeWet`: what a wet surface with colour `c` sends to the eye. Level paving and earth have puddles in their hollows,
   * the rest a thin film, less on porous stuff; water in a lane is drawn on its own and left as it is.
   */
  const WET_GLSL = `
          vec2 romeRings(vec2 p, float t) {
            vec2 slope = vec2(0.0);
            for (int i = 0; i < 2; i++) {
              vec2 q = p * (i == 0 ? 3.1 : 4.7) + float(i) * 7.3, cell = floor(q);
              float own = romeHash(cell + 3.7), beat = t * (0.9 + 0.5 * own) + own * 9.0, age = fract(beat), n = floor(beat);
              vec2 o = q - cell - 0.5 - 0.25 * (vec2(romeHash(cell + n * 1.7), romeHash(cell.yx + n * 2.3)) - 0.5);
              float r = length(o), w = (r - age * 0.36) * 34.0;
              slope += o / max(r, 0.01) * sin(w) * exp(-w * w * 0.12) * (1.0 - age) * smoothstep(0.5, 0.4, r);
            }
            return slope;
          }
          vec3 romeWet(vec3 c, vec3 p, vec3 n, float kind, float dist, float drawn) {
            vec3 v = normalize(cameraPosition - p);
            float level = smoothstep(0.985, 0.998, n.y) * (1.0 - drawn);
            float hollow = romeNoise(p.xz * 0.37 + 5.0) * 0.5 + romeNoise(p.xz * 1.13 + 2.0) * 0.32 + romeNoise(p.xz * 3.3) * 0.18;
            float edge = 0.82 - 0.19 * wetHere; // the puddles grow while it rains, and shrink after
            float pool = level * smoothstep(edge, edge + 0.07, hollow) * smoothstep(0.25, 0.7, wetHere);
            vec3 m = n;
            float close = 1.0 - smoothstep(8.0, 32.0, dist);
            if (pool > 0.0 && uRain > 0.01 && close > 0.0) { vec2 s = romeRings(p.xz, uTime) * 0.16 * uRain * close * pool; m = normalize(n - vec3(s.x, 0.0, s.y)); }
            vec3 r = reflect(-v, m);
            r.y = abs(r.y);
            // under cloud the sky is even, so its haze and its cloud are enough of it
            vec3 sky = mix(romeHaze(r), mix(uCloudShade, uCloudLit, 0.3), smoothstep(0.05, 0.6, r.y) * uCloudCover)
              * mix(0.5, 1.0, smoothstep(0.0, 0.35, r.y)); // low down it is the houses that lie in it
            float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(v, m), 0.0), 5.0 - 1.3 * uMirrorOn);
            float film = kind > 3.5 && kind < 7.5 ? 0.55 : kind > 7.5 && kind < 8.5 ? 0.22 : 0.4;
            float shine = mix(film * wetHere * (1.0 - 0.5 * drawn), 1.0, pool) * fresnel, seen = seenHere * seenHere;
            if (shine > 0.02) { // the houses themselves, where they are in the picture (render/depthlight.js); in the film between the puddles, blurred by the stone
              vec3 rough = vec3(romeHash(p.xz * 91.7) - 0.5, 0.0, romeHash(p.zx * 73.3) - 0.5) * 0.03 * (1.0 - pool);
              vec4 there = romeMirror(p, normalize(r + rough), dist);
              sky = mix(sky, there.rgb, there.a);
              seen = mix(seen, 1.4, there.a);
            }
            shine = min(shine * seen, 0.9);
            return mix(c * (1.0 - 0.45 * pool), sky, shine);
          }`;

  /**
   * What the shader adds on top of a layer, procedurally and from world position (so it needs no UVs and
   * costs no sampler): the photo layers carry the fine pattern, this carries what a flat tile cannot, the
   * weather and the wear of each material. Fine detail (pits, grain, veins) fades with the texture, between
   * FADE[0] and FADE[1]; broad weathering (streaks, moss, patina) lasts to FADE[2].
   */
  const KINDS = {
    clay: 1, bricks: 1.25, tiles: 1.45, plaster: 2, pitted: 3, marble: 4, basalt: 5, wood: 6, metal: 7, ground: 8, stone: 9, water: 10,
    gravel: 8.25, // a sort of ground, so what holds for ground holds for it; `bricks` and `tiles` are sorts of clay
    blocks: 9.25, // and squared blocks a sort of stone
  };
  const KIND_OF = {
    brick: 'bricks', tile: 'tiles', terracotta: 'clay', reticulatum: 'clay',
    stucco: 'plaster', plaster: 'plaster', painted: 'plaster',
    travertine: 'pitted', travertine_slab: 'pitted',
    marble_white: 'marble', marble_veined: 'marble',
    basalt: 'basalt', basalt_great: 'basalt', basalt_small: 'basalt', timber: 'wood', wood: 'wood', bronze: 'metal',
    dirt: 'ground', gravel: 'gravel', sand: 'ground', moss: 'ground',
    ashlar: 'blocks', cliff: 'stone', concrete: 'stone', water: 'water', footway_grid: 'stone', footway_lattice: 'stone', footway_chips: 'stone',
  };
  const kindTable = new Float32Array(32);
  names.forEach((n, i) => { kindTable[i] = KIND_OF[n] ? KINDS[KIND_OF[n]] : 0; });

  const cache = {};
  /** { layer, size } for a palette key; layer is -1 when it has no texture. */
  function of(key) {
    if (cache[key]) return cache[key];
    const use = USES[key];
    return (cache[key] = use ? { layer: layerOf(use[0]), size: use[1] } : { layer: -1, size: 1 });
  }

  const time = { value: 0 };
  /** The weather's wind, [x, z], about 1 long on a clear day (render/sky.js); set each frame by render/context.js. */
  const wind = { value: new THREE.Vector2() };
  /**
   * Washing, awnings and trees near the camera move in the wind. `aSway` (MeshBuilder, world/massing.js) says how far a
   * corner goes: above 0 cloth, which hangs downwind and flaps, a third for the foot of a cloth a metre long, with a third more for
   * light cloth, which flutters, and two for what is heavy or wet and only swings a little; below 0 plants, which rock slowly, -1 for the top of a tree of 9 m. A mesh without the attribute reads 0 and stands still.
   */
  const SWAY = `attribute float aSway; uniform vec2 uWind;
    vec3 swaying(vec3 p, float t) {
      if (aSway == 0.0) return p;
      #ifdef USE_INSTANCING
      // a copy of a thing (render/livedin.js) is turned and stands elsewhere: the wind in its own frame, and a beat of its own
      vec2 wind = (vec3(uWind.x, 0.0, uWind.y) * mat3(instanceMatrix)).xz, at = p.xz + instanceMatrix[3].xz;
      #else
      vec2 wind = uWind, at = p.xz;
      #endif
      vec2 side = vec2(-wind.y, wind.x);
      if (aSway > 0.0) {
        float ph = dot(at, vec2(0.71, 0.53));
        float far = aSway * 3.0, kind = max(0.0, ceil(far - 0.002) - 1.0);
        far -= kind;
        if (kind < 0.5) p.xz += far * (wind * (0.07 + 0.09 * sin(t * 1.9 + ph)) + side * 0.04 * sin(t * 3.3 + ph * 1.7));
        else if (kind < 1.5) p.xz += far * (wind * (0.12 + 0.1 * sin(t * 2.6 + ph) + 0.035 * sin(t * 6.3 + ph * 2.9)) + side * 0.06 * sin(t * 4.4 + ph * 1.7));
        else p.xz += far * (wind * (0.03 + 0.04 * sin(t * 1.3 + ph)) + side * 0.015 * sin(t * 2.1 + ph * 1.7));
      } else {
        float ph = dot(at, vec2(0.061, 0.047));
        p.xz -= aSway * (wind * (0.06 + 0.2 * sin(t * 0.9 + ph) + 0.07 * sin(t * 2.3 + ph * 5.0)) + side * 0.09 * sin(t * 1.3 + ph * 3.0));
      }
      return p;
    }`;
  /** The `aSway` of a plant's corner `h` metres above its foot: rooted there, most at the top. */
  const plantSway = (h) => (h > 0 ? -Math.min(1, Math.pow(h / 9, 1.4)) : 0);
  let depthMaterial = null;
  /** The shared shadow material of meshes with something that sways. */
  function swayDepth() {
    if (depthMaterial) return depthMaterial;
    depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depthMaterial.customProgramCacheKey = () => 'rome-sway-depth';
    depthMaterial.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uTime: time, uWind: wind });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uTime;\n${SWAY}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = swaying(transformed, uTime);');
    };
    return depthMaterial;
  }
  let array = null, decoded = false;

  function build(renderer) {
    if (array || !data) return array;
    const S = data.size;
    const bytes = new Uint8Array(S * S * 4 * names.length).fill(128);
    for (let i = 3; i < bytes.length; i += 4) bytes[i] = 255;
    array = new THREE.DataArrayTexture(bytes, S, S, names.length);
    array.wrapS = array.wrapT = THREE.RepeatWrapping;
    array.minFilter = THREE.LinearMipmapLinearFilter;
    array.magFilter = THREE.LinearFilter;
    array.generateMipmaps = true;
    array.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    array.needsUpdate = true;
    // The game starts at once on plain grey layers and gains detail as the
    // JPEGs decode.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = S;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    Promise.all(data.layers.map((l, i) => {
      const img = new Image();
      img.src = l.uri;
      return img.decode().then(() => {
        ctx.drawImage(img, 0, 0, S, S);
        bytes.set(ctx.getImageData(0, 0, S, S).data, i * S * S * 4);
        if (!l.mask) return null;
        const mask = new Image(); // grey: a number of its own for every stone, kept in the fourth channel (romeLane)
        mask.src = l.mask;
        return mask.decode().then(() => {
          ctx.drawImage(mask, 0, 0, S, S);
          const m = ctx.getImageData(0, 0, S, S).data, at = i * S * S * 4;
          for (let k = 0; k < m.length; k += 4) bytes[at + k + 3] = m[k];
        });
      });
    })).then(() => { array.needsUpdate = decoded = true; });
    return array;
  }

  const NO_WEAR = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat, THREE.UnsignedByteType);
  NO_WEAR.needsUpdate = true;
  const wearMap = { value: NO_WEAR }, wearBox = { value: new THREE.Vector4(0, 0, 0, 0) }; // shared by every material: see setWear

  // Ground painted by hand (plan/groundpaint.js): what the shader looks up, shared by every material.
  const paintMap = { value: NO_WEAR }, paintBox = { value: new THREE.Vector4(0, 0, 0, 0) };
  // The ground the game laid out by itself (world/groundcover.js), which lies under the paint: one byte for each cell of 2 m.
  const coverMap = { value: NO_WEAR }, coverBox = { value: new THREE.Vector4(0, 0, 0, 0) };
  const PAINT_TYPES = Rome.schema.GROUND_SLOTS;
  /** In the picture of the laid ground: a floor that keeps the surface it was built with, and the mark of a cell with nothing else near it. */
  const COVER_OWN = PAINT_TYPES - 1, COVER_ALONE = 128;
  /** What is drawn into a type of ground beyond its colour and texture (`look` in plan/schema.js GROUND_TYPES; `romeLook` below). */
  const PAINT_LOOKS = { gravel: 1, path: 2, mud: 3, bank: 4, rock: 5, chips: 6, ash: 7, straw: 8, sherds: 9, spicatum: 10, beds: 11 };
  const LOOSE_LOOKS = new Set([PAINT_LOOKS.chips, PAINT_LOOKS.sherds, PAINT_LOOKS.straw]); // their bits lie scattered over the edge, as the stones of gravel do

  /**
   * `romePaint(p)`: the type of ground painted at world x, z `p`, 0 for none. Where nothing is painted near, it costs one
   * look at the index. Between the centres of four cells the type with the most weight wins, so an edge runs smooth
   * and not in steps, and straight where the cells along it say how much of them is covered; the edge of earth, grass and the like is ragged besides, that of paving is clean.
   *
   * `romeCover(p)`: the same for the ground the game laid out, in cells of 2 m: 0 where it says nothing, COVER_OWN where a
   * floor keeps its own surface. A cell that says nothing has no say in what its neighbours are, so a yard runs up to the
   * wall of a house; one that keeps its own surface has. Where a cell and all within two of it are the same, it costs one look.
   */
  const PAINT_GLSL = `
          uniform highp sampler2D uPaint; uniform vec4 uPaintBox; uniform vec4 uPaintColor[${PAINT_TYPES}]; uniform vec3 uPaintTex[${PAINT_TYPES}];
          uniform highp sampler2D uCover; uniform vec4 uCoverBox;
          ivec2 romePaintBytes(ivec2 at) { return ivec2(texelFetch(uPaint, at, 0).rg * 255.0 + 0.5); }
          int romePaintCell(ivec2 c) {
            if (c.x < 0 || c.y < 0 || c.x >= int(uPaintBox.z) * 64 || c.y >= int(uPaintBox.w) * 64) return 0;
            ivec2 t = c >> 6;
            int slot = romePaintBytes(ivec2(2 * t.x, t.y)).x + (romePaintBytes(ivec2(2 * t.x + 1, t.y)).x & 127) * 256;
            if (slot == 0) return 0;
            ivec2 v = romePaintBytes(ivec2((slot & 15) * 64 + (c.x & 63), 64 + (slot >> 4) * 64 + (c.y & 63)));
            return v.x + v.y * 256; // the type, and above it the sixteenths that are missing
          }
          /** For each of the four types t the sum of the weights w of those that are the same. */
          vec4 romeSums(vec4 w, vec4 t) {
            return w + w.yxwz * vec4(equal(t, t.yxwz)) + w.zwxy * vec4(equal(t, t.zwxy)) + w.wzyx * vec4(equal(t, t.wzyx));
          }
          float romeMost(vec4 s) { return max(max(s.x, s.y), max(s.z, s.w)); }
          /** The first of the types t whose sum s is most. */
          float romeFirst(vec4 s, float most, vec4 t) { return s.x == most ? t.x : s.y == most ? t.y : s.z == most ? t.z : t.w; }
          int romePaintAt(vec2 q) {
            q -= 0.5;
            ivec2 c = ivec2(floor(q));
            vec2 f = fract(q);
            ivec4 k = ivec4(romePaintCell(c), romePaintCell(c + ivec2(1, 0)), romePaintCell(c + ivec2(0, 1)), romePaintCell(c + ivec2(1, 1)));
            if (k.x == k.y && k.y == k.z && k.z == k.w && k.x < 256) return k.x;
            vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y), t = vec4(k & 255);
            vec4 has = w * (1.0 - vec4(k >> 8) / 16.0); // what the paint of each covers; the rest of it belongs to its neighbour
            vec4 s = romeSums(has, t);
            float most = romeMost(s), first = romeFirst(s, most, t);
            vec4 mine = vec4(equal(t, vec4(first))), rest = w - has;
            s *= 1.0 - mine;
            float next = romeMost(s), second = next > 0.0 ? romeFirst(s, next, t) : 0.0;
            if (second == first) return most >= 0.5 ? int(first) : 0;
            return int(most + dot(rest, 1.0 - mine) >= next + dot(rest, mine) ? first : second);
          }
          int romePaint(vec2 p) {
            vec2 q = p - uPaintBox.xy;
            ivec2 t = ivec2(floor(q / 64.0));
            if (t.x < 0 || t.y < 0 || t.x >= int(uPaintBox.z) || t.y >= int(uPaintBox.w)) return 0;
            if (romePaintBytes(ivec2(2 * t.x + 1, t.y)).x < 128) return 0;
            const vec4 k = vec4(1.3, 1.3, 15.0, 15.0), o = vec4(0.0, 17.0, 0.0, 31.0);
            vec4 off = romeNoise4(p.x * k + o, p.y * k + o, 4) - 0.5;
            int clean = 0, ragged = 0;
            for (int i = 0; i < 3 + int(uNought); i++) {
              ragged = romePaintAt(q);
              if (i == 0) { clean = ragged; q += off.xy * 1.6; }
              else {
                if (min(uPaintTex[clean].y, uPaintTex[ragged].y) >= -0.5) break;
                q += off.zw; // the stones of gravel lie scattered over its edge
              }
            }
            return uPaintTex[clean].y > 0.5 || uPaintTex[ragged].y > 0.5 ? clean : ragged;
          }
          int romeCoverCell(ivec2 c) {
            if (c.x < 0 || c.y < 0 || c.x >= int(uCoverBox.z) || c.y >= int(uCoverBox.w)) return 0;
            return int(texelFetch(uCover, c, 0).r * 255.0 + 0.5);
          }
          int romeCoverAt(vec2 q) {
            q -= 0.5;
            ivec2 c = ivec2(floor(q));
            vec2 f = fract(q);
            ivec4 k = ivec4(romeCoverCell(c), romeCoverCell(c + ivec2(1, 0)), romeCoverCell(c + ivec2(0, 1)), romeCoverCell(c + ivec2(1, 1))) & ${COVER_ALONE - 1};
            if (k.x == k.y && k.y == k.z && k.z == k.w) return k.x;
            vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
            vec4 t = vec4(k), s = romeSums(w, t) * vec4(greaterThan(t, vec4(0.5)));
            return int(romeFirst(s, romeMost(s), t));
          }
          int romeCover(vec2 p) {
            if (uCoverBox.z < 0.5) return 0;
            vec2 q = (p - uCoverBox.xy) * 0.5;
            int k = romeCoverCell(ivec2(floor(q)));
            if (k >= ${COVER_ALONE}) return k - ${COVER_ALONE};
            int clean = romeCoverAt(q);
            // the edge wanders by a metre or so over some metres, and frays over a pace
            const vec4 kk = vec4(0.43, 0.43, 1.9, 1.9), o = vec4(3.0, 23.0, 0.0, 17.0);
            vec4 n = romeNoise4(p.x * kk + o, p.y * kk + o, 4) - 0.5;
            vec2 off = n.xy * 2.6 + n.zw * 1.1;
            int ragged = romeCoverAt(q + off * 0.5);
            if (min(uPaintTex[clean].y, uPaintTex[ragged].y) < -0.5) ragged = romeCoverAt(q + (off + vec2(romeNoise(p * 15.0), romeNoise(p * 15.0 + 31.0)) - 0.5) * 0.5);
            return uPaintTex[clean].y > 0.5 || uPaintTex[ragged].y > 0.5 ? clean : ragged;
          }`;

  /**
   * `romeLook(look, c, tex, p, near, px, water)`: what lies in a type of ground (PAINT_LOOKS), drawn from the place alone. `c` is its colour
   * times its texture `tex`; `near` 1 where the texture is seen, `px` the metres a pixel covers: what is too small to tell apart there
   * gives way to its mean. `water` takes how much of the point is under standing water, which then mirrors the sky.
   *
   * `romeBit(q, share, size, px, id)`: loose things scattered one to a cell of `q`, in `share` of the cells: 1 inside the
   * angular bit of that cell, about `size` of the cell across; `id` are two numbers of its own.
   */
  const LOOK_GLSL = () => {
    const rgb = (key) => Rome.atmosphere.vec3(Rome.palette[key], 1), L = PAINT_LOOKS;
    return `
          float romeBit(vec2 q, float share, float size, float px, out vec2 id) {
            vec2 c = floor(q);
            id = vec2(romeHash(c + 21.7), romeHash(c + 5.1));
            size *= 0.55 + 0.6 * romeHash(c + 41.9);
            vec2 o = fract(q) - 0.5 - (vec2(romeHash(c + 3.3), romeHash(c + 8.8)) - 0.5) * (0.96 - 2.0 * size);
            float a = id.y * 6.2832, cs = cos(a), sn = sin(a);
            o = vec2(o.x * cs + o.y * sn, o.y * cs - o.x * sn);
            float d = max(abs(o.x), abs(o.y) * (1.0 + 1.3 * romeHash(c + 13.3))) * 0.7 + abs(o.x + o.y) * 0.3;
            return step(1.0 - share, id.x) * (1.0 - smoothstep(size - px, size + px, d));
          }
          vec3 romeLook(int look, vec3 c, vec3 tex, vec2 p, float near, float px, inout float water) {
            float g0 = dot(tex, vec3(0.6667)); // the texture alone, about 1
            float seen = 1.0 - smoothstep(0.03, 0.12, px); // 1 where a thing of a hand's breadth can be told from the next
            const vec4 k = vec4(0.23, 0.83, 2.9, 0.0), o = vec4(9.0, 4.0, 1.3, 0.0);
            vec4 n = romeNoise4(p.x * k + o, p.y * k + o, 3);
            float n1 = n.x, n2 = n.y, n3 = n.z, heap = smoothstep(0.3, 0.75, n1 * 0.5 + n2 * 0.5); // where loose things lie thick
            vec2 pr = vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6), id = vec2(0.0); // turned, for a second scatter that does not line up with the first
            vec3 earth = ${rgb('trampled')} * tex * 2.0; // the trodden earth that loose things lie on
            // the noises that a look has for itself, and the first of the things scattered in it: cells to a metre, share, size
            vec4 ox = vec4(0.0), oy = ox;
            vec3 b1 = vec3(0.0);
            int own = 0;
            if (look == ${L.path}) b1 = vec3(5.0, 0.12, 0.16);
            else if (look == ${L.mud}) { b1 = vec3(3.1, 0.34, 0.2); own = 1; ox.x = p.x * 0.41 + 19.0; oy.x = p.y * 0.41 + 19.0; }
            else if (look == ${L.bank}) { b1 = vec3(4.3, 0.16, 0.2); own = 2; ox.xy = p.x * vec2(0.09, 0.29) + vec2(31.0, 7.0); oy.xy = p.y * vec2(0.09, 0.29) + vec2(31.0, 7.0); }
            else if (look == ${L.rock}) { own = 3; ox.xyz = vec3(dot(p, vec2(0.06, 0.035)), p.x * 0.55 + 61.0, p.x * 0.7 + 44.0); oy.xyz = vec3(vWorld.y * 1.3 + n1 * 1.5, p.y * 0.55 + 61.0, p.y * 0.7 + 44.0); }
            else if (look == ${L.chips}) b1 = vec3(9.0, 0.12 + 0.3 * heap, 0.3);
            else if (look == ${L.ash}) b1 = vec3(11.0, 0.16, 0.27);
            else if (look == ${L.sherds}) { own = 1; ox.x = p.x * 2.9 + 8.1; oy.x = p.y * 2.9 + 8.1; }
            vec4 m = romeNoise4(ox, oy, own);
            float bit = b1.x > 0.0 ? romeBit(p * b1.x, b1.y, b1.z, px * b1.x, id) : 0.0;
            if (look == ${L.path}) {
              // a path: beaten smooth, a little darker where the damp stays, a stone here and there
              c *= 0.95 + 0.1 * n2 + 0.08 * (n3 - 0.5) * near;
              c = mix(c, c * (0.7 + 0.5 * id.y) * vec3(0.95, 0.97, 1.0), bit * seen * 0.8);
            } else if (look == ${L.mud}) {
              // mud: water in the hollows, more of it in the rain; the high spots dry to a pale crust; prints of feet and hooves
              float hollow = m.x * 0.55 + n2 * 0.3 + n3 * 0.15, wet = 0.5 + 0.5 * wetHere;
              c = mix(c, c * vec3(1.45, 1.38, 1.24), smoothstep(0.5, 0.72, 1.0 - hollow) * (1.0 - wetHere) * 0.7);
              c *= 1.0 - 0.24 * bit * seen;
              float edge = 0.76 - 0.15 * wet;
              c *= 1.0 - 0.28 * smoothstep(edge - 0.12, edge, hollow);
              float pool = smoothstep(edge, edge + 0.02, hollow) * (0.6 + 0.4 * wet);
              c = mix(c, c * 0.55, pool);
              water = max(water, pool * 0.9);
            } else if (look == ${L.bank}) {
              // a river bank: silt, sand where it has dried, lines of what the water left as it fell, pebbles and bits of wood, a pool here and there
              float dry = smoothstep(0.42, 0.66, n1 * 0.55 + n2 * 0.45);
              c = mix(c, mix(c, ${rgb('sand')} * tex * 2.0, 0.5), dry * 0.75);
              float drift = abs(fract(m.x * 7.0 + n2 * 0.5) - 0.5);
              c *= 1.0 - 0.22 * (1.0 - smoothstep(0.02, 0.07, drift)) * (0.4 + 0.6 * near);
              c = mix(c, id.y < 0.7 ? c * (0.55 + 0.7 * id.y) : ${rgb('wood_weathered')} * 0.8, bit * seen * 0.85);
              float pool = smoothstep(0.7, 0.725, m.y * 0.65 + n2 * 0.35 + 0.08 * wetHere) * (1.0 - dry);
              c = mix(c, c * 0.55, pool);
              water = max(water, pool * 0.85);
            } else if (look == ${L.rock}) {
              // rock: the beds of the tufa lie level, with partings between them and clefts running down; lichen; earth and dry grass on every ledge
              c *= 0.8 + 0.34 * m.x;
              float parting = abs(fract(vWorld.y * 0.45 + n1 * 0.8 + n2 * 0.12) - 0.5);
              c *= 1.0 - 0.3 * (1.0 - smoothstep(0.015, 0.05, parting)) * near;
              float cleft = abs(m.y - 0.5);
              c *= 1.0 - 0.2 * (1.0 - smoothstep(0.004, 0.018, cleft)) * (0.5 + 0.5 * near);
              c = mix(c, c * vec3(0.78, 0.86, 0.66), smoothstep(0.55, 0.8, m.z) * 0.45);
              float ledge = (1.0 - smoothstep(0.035, 0.17, vSteep)) * smoothstep(0.28, 0.6, n2 * 0.6 + n3 * 0.4);
              c = mix(c, uGround * earthHere * tex * 2.0, ledge * 0.85);
            } else if (look == ${L.chips}) {
              // a stone yard: marble dust trodden into the earth, chips thick round where the blocks are dressed
              vec3 dust = mix(earth, c, 0.3 + 0.4 * heap);
              vec3 chip = ${rgb('marble')} * (0.6 + 0.26 * id.y) * (id.x > 0.985 ? vec3(1.0, 0.86, 0.55) : vec3(1.0));
              vec2 id2;
              float b = romeBit(pr * 4.1 + 7.7, 0.05 + 0.13 * heap, 0.33, px * 4.1, id2);
              vec3 close = mix(mix(dust, chip, bit * 0.85), ${rgb('marble')} * (0.68 + 0.22 * id2.y), b);
              c = mix(mix(dust, ${rgb('marble')} * 0.8, 0.04 + 0.14 * heap), close, seen);
            } else if (look == ${L.ash}) {
              // raked out of kilns and forges: black cinders, pale wood ash, charcoal, burnt clay and clinker
              float pale = smoothstep(0.35, 0.7, n2 * 0.55 + n3 * 0.2 + n1 * 0.25);
              c = mix(c * 0.8, c * vec3(1.42, 1.4, 1.36), pale * (0.45 + 0.55 * near));
              c = mix(c, id.y < 0.72 ? c * 0.3 : (id.y < 0.92 ? ${rgb('terracotta')} * 0.55 : c * 1.6), bit * seen * 0.8);
            } else if (look == ${L.straw}) {
              // straw on trodden earth: matted where it lies thick, single stalks where it is thin
              float mat = heap, on = 0.0, tone = 0.5;
              for (int l = 0; l < 2 + int(uNought); l++) {
                float sc = l == 0 ? 3.7 : 6.3;
                vec2 q = (l == 0 ? p : pr) * sc + float(l) * 13.3, cc = floor(q), o = fract(q) - 0.5 - 0.3 * (vec2(romeHash(cc + 3.3), romeHash(cc + 8.8)) - 0.5);
                float a = romeHash(cc + 21.7) * 3.1416, h = romeHash(cc + 5.1);
                vec2 dir = vec2(cos(a), sin(a));
                float s = step(0.7 - 0.4 * mat, h) * (1.0 - smoothstep(0.035, 0.06 + px * sc, abs(o.x * dir.y - o.y * dir.x))) * (1.0 - smoothstep(0.36, 0.44, abs(dot(o, dir))));
                if (s > on) { on = s; tone = h; }
              }
              vec3 stalk = mix(c, ${rgb('hay')} * g0, 0.3) * (0.85 + 0.3 * tone);
              vec3 close = mix(mix(earth, c, 0.1 + 0.4 * mat), stalk, on * 0.9);
              c = mix(mix(earth, c, 0.2 + 0.4 * mat), close, seen);
            } else if (look == ${L.sherds}) {
              // broken jars: every sherd its own, red, buff or burnt, edge to edge with dark earth between
              vec3 close = c;
              if (near * seen > 0.01) {
                vec2 q = p * 7.5 + (vec2(n3, m.x) - 0.5) * 0.5, cc = floor(q), own = vec2(0.0);
                float a = 9.0, b = 9.0;
                for (int i = 0; i < 9 + int(uNought); i++) {
                  vec2 k = cc + vec2(float(i % 3), float(i / 3)) - 1.0, o = k + 0.15 + 0.7 * vec2(romeHash(k), romeHash(k + 71.7)) - q;
                  float d = max(abs(o.x), abs(o.y)) * 0.55 + length(o) * 0.45;
                  if (d < a) { b = a; a = d; own = k; } else if (d < b) b = d;
                }
                float h = romeHash(own + 13.1), h2 = romeHash(own + 37.9);
                vec3 sh = h < 0.52 ? ${rgb('terracotta')} * (0.6 + 0.45 * h2) : (h < 0.78 ? ${rgb('brick_pale')} * (0.7 + 0.3 * h2) : (h < 0.93 ? ${rgb('terracotta')} * 0.42 : ${rgb('travertine')} * 0.85));
                close = mix(c * 0.64, mix(c * 1.1, sh, 0.4) * (0.8 + 0.26 * g0), smoothstep(0.04, 0.13 + px * 7.5, b - a) * step(0.22, romeHash(own + 91.3)));
              }
              c = mix(c, close, seen * near);
            } else if (look == ${L.spicatum}) {
              // opus spicatum: small bricks on edge, each a quarter as wide as it is long, laid in a herringbone across the floor
              vec2 q = vec2(p.x + p.y, p.y - p.x) * ${(Math.SQRT1_2 / SPICATUM).toFixed(3)}, cc = floor(q), bid;
              float s = mod(cc.x - cc.y, 8.0), along, across;
              if (s < 4.0) { along = s + fract(q.x); across = fract(q.y); bid = vec2(floor((cc.x - cc.y) / 8.0), cc.y); }
              else { along = 7.0 - s + fract(q.y); across = fract(q.x); bid = vec2(cc.x, floor((cc.x - cc.y) / 8.0) + 211.0); }
              float pw = px * ${(1 / SPICATUM).toFixed(2)}, e = min(min(along, 4.0 - along), min(across, 1.0 - across));
              float h = romeHash(bid), h2 = romeHash(bid + 17.3);
              vec3 br = c * (0.8 + 0.36 * h) * (h2 > 0.9 ? vec3(0.8, 0.72, 0.7) : (h2 < 0.12 ? vec3(1.12, 1.08, 0.92) : vec3(1.0)));
              vec3 close = mix(c * 0.48, br, smoothstep(0.04, 0.11 + pw, e)) * (0.92 + 0.16 * n2);
              c = mix(c * 0.92, close, 1.0 - smoothstep(0.012, 0.045, px));
            } else if (look == ${L.beds}) {
              // a kitchen or flower garden: dug beds a pace wide with trodden paths between, raked in rows, some planted
              vec2 blk = floor(p / 14.0);
              vec2 q = romeHash(blk + 9.9) > 0.5 ? p.yx : p;
              float bed = floor(q.y / 1.6), v = fract(q.y / 1.6) * 1.6, plot = floor(q.x / 7.0), u = fract(q.x / 7.0) * 7.0;
              float on = smoothstep(0.0, 0.1, v) * (1.0 - smoothstep(1.14, 1.24, v)) * smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(6.4, 6.5, u));
              vec3 path = mix(earth, ${rgb('path_worn')} * tex * 2.0, 0.45) * (0.92 + 0.14 * n3);
              vec3 soil = c * (0.88 + 0.22 * smoothstep(0.08, 0.42, abs(fract(v / 0.3) - 0.5)) * near) * (0.9 + 0.2 * n3);
              float hb = romeHash(vec2(bed, plot) + blk * 3.1);
              vec2 pc = floor(vec2(u, v) / 0.3), pq = fract(vec2(u, v) / 0.3) - 0.5;
              float grown = step(hb, 0.62) * step(0.18, romeHash(pc + hb * 91.0)), leaf = grown * (1.0 - smoothstep(0.2, 0.3 + px * 3.3, length(pq))) * step(0.3, v) * step(v, 0.95);
              vec3 green = ${rgb('crop_green')} * (0.8 + 0.4 * romeHash(pc + 4.4)) * g0;
              if (hb < 0.14 && length(pq) < 0.1) green = hb < 0.07 ? ${rgb('crop_rose')} : ${rgb('crop_violet')};
              float far = step(hb, 0.62) * 0.3 * step(0.3, v) * step(v, 0.95);
              vec3 beds = mix(path, mix(mix(soil, ${rgb('crop_green')}, far), mix(soil, green, leaf), seen), on);
              // further off than the beds can be told apart, the garden is their mean
              c = mix(mix(path, mix(c, ${rgb('crop_green')}, 0.19), 0.68), beds, 1.0 - smoothstep(0.1, 0.4, px));
            }
            return c;
          }`;
  };

  /**
   * Before the texture is looked up: the type of ground painted here, or laid out, whose colour (`laid`), layer and look then take the place of
   * the surface's own. It is weathered as a floor of that stuff is (PROCEDURAL below); what has a look of its own is done with that.
   */
  const PAINT_HERE_GLSL = `
          int pt = PAINT_HERE ? romePaint(vWorld.xz) : 0;
          if (pt == 0 && PAINT_HERE) {
            pt = romeCover(vWorld.xz);
            if (pt == ${COVER_OWN} || (NATURAL_AS_IS && pt == 1)) pt = 0;
          }
          if (pt > 0) {
            painted = true;
            vec4 pc = uPaintColor[pt];
            vec3 pk = uPaintTex[pt]; // repeats per metre, the edge, the look
            layer = pc.w; laid = pc.rgb; scale = pk.x;
            natural = pt == 1; // that of the terrain beside it, worn where that is worn
            look = int(pk.z + 0.5);
          }`;

  /** The uniforms of the paint: colour and layer, and repeats per metre, the edge (1 clean, 0 ragged, -1 loose stones) and the look, by type. */
  function paintUniforms() {
    const P = Rome.palette, colors = [], tex = [];
    for (let i = 0; i < PAINT_TYPES; i++) {
      const t = Rome.schema.GROUND_TYPES[i - 1], key = t ? t.key || 'ground' : 'ground', c = new THREE.Color(P[key]), at = of(key);
      const gravel = KIND_OF[names[at.layer]] === 'gravel', look = t && t.look ? PAINT_LOOKS[t.look] || 0 : gravel ? PAINT_LOOKS.gravel : 0;
      colors.push(new THREE.Vector4(c.r, c.g, c.b, at.layer));
      tex.push(new THREE.Vector3(1 / at.size, i === COVER_OWN || (t && t.clean) ? 1 : gravel || LOOSE_LOOKS.has(look) ? -1 : 0, look));
    }
    return { uPaint: paintMap, uPaintBox: paintBox, uPaintColor: { value: colors }, uPaintTex: { value: tex }, uCover: coverMap, uCoverBox: coverBox };
  }

  /** Shows the picture of a GroundPaint (`atlas`); `fresh` if it is another one or has grown, else its bytes changed. */
  function setPaint(atlas, fresh) {
    if (fresh || paintMap.value === NO_WEAR) {
      if (paintMap.value !== NO_WEAR) paintMap.value.dispose();
      const t = paintMap.value = new THREE.DataTexture(atlas.data, atlas.width, atlas.height, THREE.RGFormat, THREE.UnsignedByteType);
      t.unpackAlignment = 1;
      paintBox.value.set(atlas.x0, atlas.z0, atlas.cols, atlas.rows);
    }
    paintMap.value.needsUpdate = true;
  }

  /**
   * Shows the ground the game laid out (world/groundcover.js): `map` is { data (one byte per cell: a type of
   * plan/schema.js GROUND_TYPES from 1, 0 for none, COVER_OWN for a floor that keeps its surface, plus COVER_ALONE if the
   * cells within two of it are all the same), cols, rows, x0, z0 } in cells of 2 m, or null for none.
   */
  function setCover(map) {
    if (coverMap.value !== NO_WEAR) coverMap.value.dispose();
    if (!map) { coverMap.value = NO_WEAR; coverBox.value.set(0, 0, 0, 0); return; }
    const t = coverMap.value = new THREE.DataTexture(map.data, map.cols, map.rows, THREE.RedFormat, THREE.UnsignedByteType);
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    coverBox.value.set(map.x0, map.z0, map.cols, map.rows);
  }

  /**
   * `romeEarth(p)`: the tint of natural ground at world x, z `p`, times the palette's `ground`: dry and trodden here,
   * green there, over about 100 m, and worn to bare earth where the wear map says so (setWear), its edge broken up over
   * about 1 m and 6 m.
   *
   * `romeGravel(c, t, p, bare, tone, near, dx, dz)`: gravel of colour `c`, already multiplied by its texture `t`, with the earth it lies on
   * showing through. `bare`: how much is worn off there, 0 to 1 (1: the natural ground beside the road, so its edge has
   * no line); patches of their own come on top. Earth fills the gaps first and the light tops of the stones go last.
   * `tone`: what the earth is multiplied by, as `c` was already. The earth is that of `earthHere`. `near`: 1 where stones can be told apart, 0 where only the average is seen; `dx`, `dz`: the derivatives of `p`.
   */
  const GRAVEL_GLSL = `
          vec3 earthHere = vec3(1.0); // romeEarth at this point, where it is wanted
          vec3 romeEarth(vec2 p) {
            const vec4 k = vec4(0.0093, 0.031, 0.17, 0.9), o = vec4(3.1, 0.0, 11.0, 2.7);
            vec4 n = romeNoise4(p.x * k + o, p.y * k + o, 4);
            float gv = n.x * 0.65 + n.y * 0.35;
            float ww = texture(uWear, (p - uWearBox.xy) * uWearBox.zw).r;
            float wn = n.z * 0.6 + n.w * 0.4;
            ww = smoothstep(0.28, 0.62, ww * (0.7 + 0.6 * wn));
            return mix(mix(uDry, uGreen, smoothstep(0.3, 0.7, gv)), uWorn * (0.94 + 0.12 * wn), ww);
          }
          vec3 romeGravel(vec3 c, vec3 t, vec2 p, float bare, float tone, float near, vec2 dx, vec2 dz) {
            float thin = romeNoise(p * 0.31 + 5.7) * 0.6 + romeNoise(p * 1.3 + 1.9) * 0.4;
            float e = clamp(bare + (thin - 0.5) * (0.5 + bare * (1.0 - bare) * 2.4) + 0.08, 0.0, 1.0);
            e = max(e, smoothstep(0.8, 1.0, bare));
            float level = e * 1.24 - 0.12, h = dot(t, vec3(0.3333));
            float earth = mix(e, smoothstep(h - 0.12, h + 0.12, level), near);
            vec3 soil = textureGrad(uTexArray, vec3(p * SOIL_SCALE, SOIL_LAYER), dx * SOIL_SCALE, dz * SOIL_SCALE).rgb * 2.0;
            soil = mix(vec3(1.0), soil, 1.0 - smoothstep(uFade.y, uFade.z, vTexDist));
            soil *= tone * uGround * mix(uWorn, earthHere, smoothstep(0.55, 0.95, bare));
            return mix(c, soil, earth);
          }`;

  /**
   * `romeBricks(q, layer, dx, dy)`: painted brickwork at `q`, in repeats of the picture along the wall and up it. The picture has
   * BRICKS bricks to a course and COURSES courses, every second one shifted by half a brick. Each brick of the wall takes one of
   * the picture's at random, joints and all, from a course that lies the same way, so a wall of any size never repeats.
   * The layer holds a quarter of the colour's ratio to its mean, since the mortar is far lighter and bluer than that
   * (tools/textures/build.py); it comes back as half of it, like every other layer. `dx`, `dy`: the derivatives of `q`.
   */
  const BRICKS = 6, COURSES = 24;
  const BRICK_GLSL = `
          vec3 romeBricks(vec2 q, float layer, vec2 dx, vec2 dy) {
            vec2 g = q * vec2(${BRICKS.toFixed(1)}, ${COURSES.toFixed(1)});
            float course = floor(g.y);
            vec2 own = vec2(floor(g.x - 0.5 * mod(course, 2.0)), course);
            vec2 other = floor(vec2(romeHash(own), romeHash(own + 43.7)) * vec2(${BRICKS.toFixed(1)}, ${(COURSES / 2).toFixed(1)}));
            return textureGrad(uTexArray, vec3(q + other / vec2(${BRICKS.toFixed(1)}, ${(COURSES / 2).toFixed(1)}), layer), dx, dy).rgb * 2.0;
          }`;

  /**
   * The weather on the outside of what is built. The layers `worn` and `worn2` hold a grey picture in each channel; what they are is told in
   * tools/textures/wear.py. `romeAged` lays them on a wall by the place on it alone, so no wall repeats
   * and no mesh knows of it. Every mark has a reason to be where it is: rain runs down from the roof, damp rises from the ground, and there plaster and paint come off. The eaves and the foot of the wall are found in the height map (render/openness.js), and so are rooms, which stay as they are.
   * Bare brick only has its light and dark, its stains and its damp. Walls of
   * tufa are laid in blocks of two Roman feet by four, and finer stone has only the stains of the rain. `romeScreed` is the floor of a terrace.
   * `q`: the place on the wall in metres, along it and up, and `dx`, `dy` its derivatives; `own`: the colour of the surface, which is multiplied in later.
   */
  const AGED = { plaster: 0, brick: 1, paint: 2, tufa: 3, stone: 4 };
  const AGED_OF = { stucco: 'plaster', brick: 'brick', painted: 'paint', cliff: 'tufa', travertine: 'stone', travertine_slab: 'stone', ashlar: 'stone', marble_white: 'stone', reticulatum: 'stone' };
  const agedTable = new Float32Array(32).fill(-1);
  names.forEach((n, i) => { if (AGED_OF[n]) agedTable[i] = AGED[AGED_OF[n]]; });
  /** Whether the walls of palette key `key` take the weather, and so want the mark of the state of repair (world/blocks.js). */
  const agesOf = new Map(), ages = (key) => { let a = agesOf.get(key); if (a === undefined) { const at = of(key); agesOf.set(key, (a = !!at && at.layer >= 0 && !!AGED_OF[names[at.layer]])); } return a; };
  const aged = { value: /[?&]unworn/.test(window.location.search) ? 0 : 1 }; // 0: everything as new (?unworn), to compare
  const AGED_GLSL = () => {
    const rgb = (key) => Rome.atmosphere.vec3(Rome.palette[key], 1), W1 = layerOf('worn').toFixed(1), W2 = layerOf('worn2').toFixed(1), B = Rome.Openness.BASE.toFixed(1), F = (v) => v.toFixed(5);
    return `
          uniform float uAged; uniform float uAgedAs[32];
          float romeTop(vec2 p) { vec2 q = (p - uOpenBox.xy) * uOpenBox.z; return texture2D(uOpenMap, vec2(0.5 + q.x, 0.5 - q.y)).b + ${B}; }
          /** Channel \`ch\` of a picture \`m\` metres wide, -1 to 1: two places of it melted together, others every few metres. */
          float romeWash(vec2 q, vec2 dx, vec2 dy, float m, float layer, int ch) {
            float k = romeNoise(q * 0.075 + 3.0) * 7.0, i = floor(k), f = smoothstep(0.3, 0.7, k - i);
            q /= m; dx /= m; dy /= m;
            return mix(textureGrad(uTexArray, vec3(q + vec2(romeHash(vec2(i, 1.0)), romeHash(vec2(i, 2.0))), layer), dx, dy)[ch],
              textureGrad(uTexArray, vec3(q + vec2(romeHash(vec2(i + 1.0, 1.0)), romeHash(vec2(i + 1.0, 2.0))), layer), dx, dy)[ch], f) * 2.0 - 1.0;
          }
          vec3 romeAged(int as, float repair, vec3 c, vec3 own, vec2 q, vec2 dx, vec2 dy, vec3 p, vec3 n, float near) {
            // out of doors: open to the sky before the wall, or a step further, past an awning, a stall or a balcony; a room is covered all through
            if (uOpenBox.w < 0.5) return c; // a hall by itself, without a city round it
            float open = romeRained(p, n), street = min(min(romeTop(p.xz + n.xz * 1.2), romeTop(p.xz + n.xz * 2.2)), romeTop(p.xz + n.xz * 3.2));
            if (open < 1.0) open = max(open, 1.0 - smoothstep(0.5, 2.5, street - p.y));
            if (open <= 0.0 && as != ${AGED.tufa}) return c;
            // how worn: by the state of repair of the house (1 well kept, 2 ordinary, 3 shabby; 0 a monument, which is looked after), and a little by the place
            float worn = clamp((repair < 0.5 ? 0.16 : repair < 1.5 ? 0.04 : repair < 2.5 ? 0.42 : 0.9) + 0.24 * (romeNoise(p.xz * 0.023 + 9.0) - 0.5), 0.0, 1.0), wash = 0.0;
            vec3 w = c;
            if (as < ${AGED.tufa}) {
              // brick has the broad light and dark of the brushwork alone: its strokes and cracks are those of plaster
              wash = as == ${AGED.brick} ? romeWash(q, vec2(0.4, 0.0), vec2(0.0, 0.4), 13.0, ${W1}, 3) : romeWash(q, dx, dy, 13.0, ${W1}, 3);
              w *= 1.0 + wash * (0.3 + 0.7 * worn) * (as == ${AGED.plaster} ? 1.0 : 1.25);
              w *= mix(vec3(1.0), vec3(1.03, 0.99, 0.93), smoothstep(0.35, 0.75, romeNoise(q * 0.13 + 21.0)));
            }
            if (as == ${AGED.tufa}) { // every block of the wall is one of the picture's, from a course that lies the same way
              vec2 g = q / vec2(${F(9.44 / 8)}, ${F(9.44 / 16)});
              float row = floor(g.y), half_ = 0.5 * mod(row, 2.0), col = floor(g.x - half_);
              vec2 pick = floor(vec2(romeHash(vec2(col, row)), romeHash(vec2(col + 31.7, row))) * 8.0);
              vec2 u = vec2((pick.x + g.x - col) / 8.0, (2.0 * pick.y + 2.0 * half_ + 1.0 - (g.y - row)) / 16.0);
              float b = textureGrad(uTexArray, vec3(u, ${W2}), dx * vec2(${F(1 / 9.44)}, ${F(-1 / 9.44)}), dy * vec2(${F(1 / 9.44)}, ${F(-1 / 9.44)})).a * 2.0 - 1.0;
              w *= (1.0 + b * 0.8) * (0.93 + 0.14 * romeHash(vec2(col + 7.1, row)));
            }
            float down = 99.0, up = p.y - street;
            if (open > 0.0) {
              // under the eaves: what the rain brings down from the roof
              down = max(romeTop(p.xz - n.xz * 0.35), romeTop(p.xz - n.xz * 1.3)) - p.y;
              float n1 = romeNoise(vec2(q.x * 0.19 + 5.0, 1.5)), n2 = romeNoise(vec2(q.x * 0.43, 7.5));
              float dirt = open * (as == ${AGED.stone} ? 0.5 : as == ${AGED.brick} ? 0.8 : 1.0);
              if (down < 7.0) {
                float len = 1.8 + 4.5 * n2, v = clamp(down / len, 0.02, 0.97);
                float st = textureGrad(uTexArray, vec3(q.x * 0.17, v, ${W1}), dx * vec2(0.17, 1.0 / len), dy * vec2(0.17, 1.0 / len)).b;
                w *= 1.0 - st * smoothstep(0.25, 0.5, n1) * (0.08 + 0.55 * worn) * dirt * vec3(0.9, 1.0, 1.12);
              }
              // at the foot: damp and what splashes up
              float damp = 1.0 - smoothstep(0.15, 0.7 + 1.5 * n2, up + wash * 1.6);
              w *= mix(vec3(1.0), vec3(0.74, 0.7, 0.62), damp * smoothstep(-1.5, -0.3, up) * (0.12 + 0.75 * worn) * dirt);
            }
            if (as == ${AGED.tufa}) return mix(c, w, uAged);
            if (as == ${AGED.brick}) return mix(c, w, open * uAged);
            if (as == ${AGED.paint}) {
              // paint comes off where the wall is damp: at its foot, and a little under the eaves
              float thin = textureGrad(uTexArray, vec3(q * 0.2, ${W2}), dx * 0.2, dy * 0.2).b;
              float lim = 1.02 - 0.95 * max(0.0, worn - 0.2) * max(1.0 - smoothstep(0.2, 1.7, up), 0.6 - 0.6 * smoothstep(0.3, 1.6, down)) * smoothstep(0.25, 0.6, romeNoise(q * 0.21 + 13.0));
              w = mix(w, ${rgb('plaster_cream')} * (0.82 + 0.2 * thin) / max(own, vec3(0.002)), smoothstep(lim, lim + 0.06, thin));
            }
            // plaster falls off to the brick in the same two places: at the foot, where the damp rises in it, and right under the eaves, where water
            // gets behind it. A patch hangs from the height of the ground or the roof at its own middle, so it goes with them
            bool foot = up < 2.6;
            if (up > -1.0 && (foot || down < 2.2)) {
              const float wide = 5.3;
              float x = q.x / wide + (foot ? 0.0 : 0.37), i = floor(x);
              vec2 id = vec2(i, foot ? 3.0 : 8.0);
              if (romeHash(id + 11.3) < (foot ? 0.9 * (worn - 0.25) : 0.7 * (worn - 0.45))) {
                float size = (foot ? 1.5 : 1.1) + 1.4 * romeHash(id + 47.1), mid = (wide - size) * (romeHash(id + 5.3) - 0.5);
                vec2 at = p.xz + normalize(vec2(n.z, -n.x)) * (mid - (x - i - 0.5) * wide);
                float base = foot ? min(min(romeTop(at + n.xz * 1.2), romeTop(at + n.xz * 2.2)), romeTop(at + n.xz * 3.2)) - 0.3 * size : max(romeTop(at - n.xz * 0.35), romeTop(at - n.xz * 1.3)) - 0.8 * size;
                vec2 l = vec2(((x - i - 0.5) * wide - mid) / size + 0.5, (p.y - base) / size);
                if (min(l.x, l.y) > 0.0 && max(l.x, l.y) < 1.0) {
                  if (romeHash(id + 31.7) < 0.5) l.x = 1.0 - l.x;
                  vec2 s = textureGrad(uTexArray, vec3((l.x + step(foot ? 0.6 : 0.3, romeHash(id + 71.9))) * 0.5, 1.0 - l.y, ${W1}), dx * vec2(0.5, 1.0) / size, dy * vec2(0.5, 1.0) / size).rg;
                  w *= 1.0 + (s.r * 2.0 - 1.0) * 1.15;
                  if (s.g > 0.01) {
                    vec3 b = mix(vec3(0.5), romeBricks(q * ${F(1 / USES.brick[1])}, ${layerOf('brick').toFixed(1)}, dx * ${F(1 / USES.brick[1])}, dy * ${F(1 / USES.brick[1])}), near);
                    w = mix(w, ${rgb('brick_old')} * b * 4.0 * s.r / max(own, vec3(0.002)), s.g);
                  }
                }
              }
            }
            return mix(c, w, open * uAged);
          }
          /** The floor of a terrace: the sweeps of the trowel, mended places and dried puddles, darker round its edge where the rain stands. */
          vec3 romeScreed(vec3 c, vec3 p, vec2 dx, vec2 dy) {
            if (uOpenBox.w < 0.5) return c;
            float wash = romeWash(p.xz, dx, dy, 9.0, ${W2}, 0), open = romeRained(p, vec3(0.0));
            float edge = smoothstep(0.02, 0.5, texture2D(uOpenMap, vec2(0.5) + (p.xz - uOpenBox.xy) * uOpenBox.z * vec2(1.0, -1.0)).r + ${B} - p.y);
            vec3 w = c * (1.0 + wash * 0.8) * mix(vec3(1.0), vec3(0.78, 0.76, 0.7), edge * 0.7);
            w = mix(w, w * vec3(0.9, 0.97, 0.95), smoothstep(0.45, 0.75, romeNoise(p.xz * 0.21 + 4.0)));
            return mix(c, w, open * uAged);
          }`;
  };

  /**
   * Roofs of tiles. The picture (tools/textures/rooftiles.py) has PANS flat pans to a course and COURSES_UP courses, with a half-round
   * cover over every joint between two pans. `u` runs along the eaves and `v` down the slope, in repeats (world/massing.js `_push`).
   * A roof that knows more about itself says so with `roofUv`: it is laid from its own eaves up, so that no tile is cut
   * there, and carries how worn it is and how old, 0 to 15 each, in whole blocks of ROOF_BLOCK repeats added to u and v.
   *
   * `romeTiles(q, dx, dy, n, clay)`: what the colour `clay` of the roof is multiplied by at `q`; `n`: the normal of the roof. Every pan
   * and every cover is one of the picture's, dealt at random, with a clay of its own; a worn roof has patches relaid with other tiles,
   * slipped tiles and holes; an old one has streaks of soot, lichen, and moss in its joints, most on the side away from the sun and
   * along the eaves. `roofLean` comes back as how the surface leans along the eaves, `roofLit` as how much sun the covers leave the
   * pans beside them. What is smaller than a few pixels gives way to its mean, so nothing shimmers from the air, and past TILE_SEEN
   * metres a pixel the picture is not looked at at all.
   */
  const PANS = 8, COURSES_UP = 7, ROOF_BLOCK = 32, ROOF_FROM = 1024, RIDGE = 16, TILE_SEEN = 0.42;
  const roofUv = {
    pan: USES.tile[1] / PANS, // m: the width of a pan with its joint
    course: USES.tile[1] / COURSES_UP,
    /** [u, v] of a point `along` m along the eaves (from their left end, looking up the roof from the street) and `up` m up the slope. */
    at: (along, up, worn, old) => [ROOF_BLOCK * worn + 1 + along / USES.tile[1], ROOF_FROM + ROOF_BLOCK * old + ROOF_BLOCK - 1 - up / USES.tile[1]],
    /** The same for the cap of a ridge: `along` m along it, `across` -1 to 1 from one foot of the cap to the other. */
    ridge: (along, across, worn) => [ROOF_BLOCK * worn + 1 + (across * 0.17) / PANS, ROOF_FROM + ROOF_BLOCK * RIDGE + 1 + along / USES.tile[1]],
  };
  const TILE_GLSL = () => {
    const rgb = (key) => Rome.atmosphere.vec3(Rome.palette[key], 1), F = (v) => v.toFixed(4), size = USES.tile[1];
    return `
          vec3 roofLean = vec3(0.0); float roofLit = 1.0;
          vec3 romeTiles(vec2 q, vec2 dx, vec2 dy, vec3 n, vec3 clay) {
            const vec2 N = vec2(${F(PANS)}, ${F(COURSES_UP)});
            float px = max(length(dx), length(dy)) * ${F(size)}; // metres a pixel covers
            float seen = 1.0 - smoothstep(0.12, ${F(TILE_SEEN)}, px);
            float worn, old, own, up = 99.0;
            bool ridge = false;
            if (q.y > ${F(ROOF_FROM)}) {
              vec2 k = floor(vec2(q.x, q.y - ${F(ROOF_FROM)}) / ${F(ROOF_BLOCK)});
              worn = k.x / 15.0; old = k.y / 15.0; own = k.x * 7.3 + k.y * 3.1;
              ridge = k.y > ${F(RIDGE - 0.5)};
              if (ridge) old = 0.4; else up = (${F(ROOF_FROM + ROOF_BLOCK - 1)} + ${F(ROOF_BLOCK)} * k.y - q.y) * ${F(size)};
            } else {
              // the roof of a monument or a shed: kept in repair, some better than others
              worn = 0.05 + 0.35 * romeNoise(vWorld.xz * 0.017 + 3.0); old = 0.15 + 0.6 * romeNoise(vWorld.xz * 0.013 + 41.0); own = 0.0;
            }
            own += (n.x > 0.0 ? 3.7 : 0.0) + (n.z > 0.0 ? 8.9 : 0.0); // the two sides of a roof are not alike
            vec2 g = q * N;
            float mid = floor(g.x + 0.5);
            bool cover = abs(g.x - mid) < 0.21;
            float col = cover ? mid : floor(g.x) + 0.5;
            g.y -= romeHash(vec2(col, own + 2.0)) * (cover ? 0.2 : 0.05 + 0.1 * worn) + (cover ? 0.35 : 0.0); // laid by hand: no course is quite straight
            vec2 id = vec2(col, floor(g.y));
            float f = g.y - id.y, h1 = romeHash(id + own), h2 = romeHash(id * 1.7 + own + 17.3), h3 = romeHash(id.yx + own + 71.3);
            vec3 t = vec3(1.0), c = vec3(1.0);
            float lean = 0.0;
            if (seen > 0.0) {
              vec4 s = textureGrad(uTexArray, vec3(g / N + floor(vec2(h1, h3) * N) / N, TILE_LAYER), dx, dy);
              t = mix(t, s.rgb * 2.0, seen);
              lean = (s.a * 2.0 - 1.004) * seen;
              // every tile has a clay of its own: a little redder or paler; some burnt dark, some pale, some new
              vec3 own3 = (cover ? 0.93 + 0.14 * h1 : 0.88 + 0.24 * h1) * mix(vec3(1.05, 0.98, 0.93), vec3(0.96, 1.01, 1.05), h2);
              float odd = h3 / (0.03 + 0.13 * worn);
              if (odd < 1.0) own3 = (0.9 + 0.2 * h1) * (odd < 0.4 ? vec3(0.66, 0.6, 0.62) : odd < 0.72 ? vec3(1.18, 1.24, 1.2) : vec3(1.2, 0.92, 0.76));
              c = mix(c, own3, seen);
            }
            // patches relaid with tiles of another making, tile by tile where tiles can be seen
            vec2 at = px < 0.25 ? id + 0.5 : g;
            float lim = 0.97 - 0.36 * worn, which = romeHash(vec2(own, 5.5));
            vec4 n1 = romeNoise4(vec4(at.x * 0.17 + own * 1.3, g.x * 0.8 + own, g.x * 0.23 + own * 2.0, vWorld.x * 0.21 + 31.0 + own),
              vec4(at.y * 0.21 + own * 1.3, g.y * 0.12, g.y * 0.31, vWorld.z * 0.21 + 31.0 + own), 4);
            float patched = smoothstep(lim - 0.01, lim + 0.01 + px * 0.2, n1.x);
            c *= mix(vec3(1.0), which < 0.4 ? vec3(1.15, 0.95, 0.84) : which < 0.7 ? vec3(1.13, 1.15, 1.12) : vec3(0.76, 0.72, 0.72), patched);
            // what the rain washes down the slope: soot in streaks, broken where a course ends
            float run = n1.y * 0.65 + n1.z * 0.35;
            c *= 1.06 - 0.5 * old * smoothstep(0.42, 0.78, run);
            c *= t;
            // lichen, a pale crust, and moss, which starts in the joints
            float lum = dot(t, vec3(0.3333)), shade = 0.5 - 0.5 * n.z / max(length(n.xz), 0.05);
            float damp = old * (0.3 + 0.7 * shade + 0.35 * exp(-up * 0.8));
            float grown = romeNoise(vWorld.xz * 0.29 + own) * 0.6 + romeNoise(vWorld.xz * 1.37 + 4.0) * 0.4;
            float moss = smoothstep(0.0, 0.2, grown - 0.84 + 0.4 * damp + 0.3 * (1.0 - lum));
            float crust = smoothstep(0.0, 0.22, n1.w * 0.7 + 0.3 * h2 * seen + 0.15 * (1.0 - seen) - 0.72 + 0.26 * old);
            c = mix(c, ${rgb('roof_lichen')} * (0.3 + 0.7 * lum) / clay, crust * 0.5);
            c = mix(c, ${rgb('roof_moss')} * (0.45 + 0.6 * lum) / clay, moss * 0.72);
            // where a pan has slid away or broken, the boards under it lie open, in the shade of the covers
            if (!cover && !ridge && h2 > 1.0 - 0.035 * max(worn - 0.45, 0.0)) {
              float side = abs(fract(g.x) - 0.5), rag = 0.12 * romeNoise(g * vec2(9.0, 9.0));
              float gap = smoothstep(0.0, 0.03, min(0.38 + 0.6 * h1 - f - rag * 1.6, f - 0.03)) * smoothstep(0.0, 0.02, 0.32 - side - rag * 0.3) * seen;
              float board = abs(fract(f * 4.0) - 0.5);
              c = mix(c, ${rgb('wood_weathered')} * (0.24 + 0.2 * f) * smoothstep(0.5, 0.42, board) * (0.8 + 0.4 * romeNoise(g * vec2(1.5, 30.0))) / clay, gap);
            }
            if (!ridge) {
              // the covers stand 7 cm over the pans: their round side is lit from where the sun is, and their shadow lies across the pans
              vec3 e = n.y > 0.9998 ? vec3(0.0) : normalize(vec3(-n.z, 0.0, n.x));
              roofLean = e * lean;
              float le = dot(R_SUN_DIR, e), reach = 0.16 * abs(le) / max(dot(R_SUN_DIR, n), 0.06), w = 0.03 + px;
              float from = (le > 0.0 ? 1.0 - fract(g.x) : fract(g.x)) - 0.18;
              float sh = cover ? 0.0 : 1.0 - smoothstep(reach - w, reach + w, from);
              roofLit = 1.0 - 0.8 * mix(sh, min(reach, 0.64), smoothstep(0.1, 0.3, px));
            }
            return c;
          }`;
  };

  /**
   * `romeTrack(p, mid, wear, dx, dz)`: the bare earth of the ruts of a rural road (world/tracks.js), and in its fourth part how much of
   * the ground it covers, so that whatever lies there shows beside them and tracks may lie over each other where they meet.
   * `mid`: metres from the middle of the track; `wear`: 0 none, 1 two ruts, 2 bare from side to side. The ruts wander, widen
   * and are grown over for a stretch; their edges are frayed. Nothing is left of them 1.4 m from the middle, so the track has no edge.
   */
  const TRACK_GLSL = `
          /** The stones pressed into the earth at p, one to some cells of \`cell\` m: how much of the point is stone, and its light side. */
          vec2 romePebbles(vec2 p, float cell, float some) {
            vec2 g = p / cell, i = floor(g), f = g - i, h = fract(sin(vec2(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)))) * 43758.5453);
            float big = 0.16 + 0.2 * fract(h.x * 7.3 + h.y * 3.1);
            vec2 d = (f - (big + h * (1.0 - 2.0 * big))) / big;
            d = vec2(d.x * (0.8 + 0.5 * h.y) + d.y * (h.x - 0.5), d.y);
            return vec2((1.0 - smoothstep(0.75, 1.0, length(d))) * step(fract(h.x * 13.7 + h.y * 5.9), some), clamp(0.5 - 0.35 * (d.x + d.y), 0.0, 1.0));
          }
          vec4 romeTrack(vec2 p, float mid, float wear, vec2 dx, vec2 dz, out float puddle) {
            puddle = 0.0;
            float n1 = romeNoise(p * 0.21 + 41.0), n2 = romeNoise(p * 0.9 + 6.0), n3 = romeNoise(p * 3.7 + 2.0), n4 = romeNoise(p * 12.0 + 5.0);
            float near = 1.0 - smoothstep(uFade.x, uFade.y, vTexDist);
            float fray = ((n3 - 0.5) * 0.24 + (n4 - 0.5) * 0.14) * near;
            float m = abs(abs(mid) + (n1 - 0.5) * 0.3 + (n2 - 0.5) * 0.12), r = abs(m - 0.72) + fray, w = 0.1 + 0.14 * n2;
            float rut = (1.0 - smoothstep(w, w + 0.24, r)) * (0.62 + 0.38 * smoothstep(0.25, 0.6, n1 * 0.5 + n2 * 0.5));
            float trod = (1.0 - smoothstep(0.5, 1.3, m + fray * 2.0)) * (0.1 + 0.3 * n2 * n3); // the grass between them is thin
            float busy = clamp(wear - 1.0, 0.0, 1.0), keeps = 0.62 * n2 + 0.38 * n3 + 0.2 * (1.0 - smoothstep(0.1, 0.45, m)); // the grass holds out longest in the middle
            float all = smoothstep(keeps, keeps + 0.3, busy * 1.5) * (1.0 - smoothstep(0.85, 1.35, m + fray * 1.5));
            float bare = max(max(rut, trod), all) * min(wear, 1.0) * (1.0 - smoothstep(1.2, 1.45, abs(mid)));
            vec3 soil = textureGrad(uTexArray, vec3(p * SOIL_SCALE, SOIL_LAYER), dx * SOIL_SCALE, dz * SOIL_SCALE).rgb * 2.0;
            soil = mix(vec3(1.0), soil, 1.0 - smoothstep(uFade.y, uFade.z, vTexDist));
            vec3 worn = uGround * uWorn;
            worn = mix(worn, dot(worn, vec3(0.3, 0.6, 0.1)) * vec3(1.0, 0.98, 0.6), 0.55) * 0.96; // beaten earth: greyer than where it lies open
            soil *= worn * (0.9 + 0.14 * n2 + 0.08 * (n3 - 0.5) * near) * (1.0 - 0.4 * wetHere);
            return vec4(soil, bare);
          }`;

  /**
   * The ground of a lane, from wall to wall (world/lanes.js). A floor with the mark LANE_GROUND (plan/schema.js: paint may replace it, as it
   * may one marked PAINTABLE) carries in place of texture coordinates how far a point is from the middle of the lane, `mid`, and
   * from the nearest wall, `wall`, in metres, and in place of the occlusion how well it is paved there, `made`, 0 to 1.
   *
   * `romeLane` lays the small stones of the layer `basalt_small` one by one, by the number each has in its fourth channel
   * (tools/textures/paving.py): a patch of paving ends where stones are missing or have sunk into the earth, never on a line. Down the middle runs a gutter that wanders and is lost here and there; feet keep to the ground beside it;
   * dirt, moss and sherds gather against the walls. `water` comes back as how much of the point is under standing water. Past
   * the distance at which stones can be told apart they give way to their mean colour.
   */
  const LANE_GLSL = () => {
    const rgb = (key) => Rome.atmosphere.vec3(Rome.palette[key], 1);
    return `
          vec3 romeLane(vec3 soil, vec3 grain, vec2 p, float mid, float wall, float made, vec2 dx, vec2 dz, out float water) {
            float px = max(length(dx), length(dz));
            const vec4 ka = vec4(0.21, 0.83, 2.9, 0.11), oa = vec4(9.0, 4.0, 1.3, 77.0), kb = vec4(0.17, 0.33, 7.0, 11.0), ob = vec4(31.0, 23.0, 0.0, 0.0);
            const vec4 kc = vec4(0.62, 0.55, 1.7, 0.0), oc = vec4(19.0, 13.0, 40.0, 0.0);
            vec4 na = romeNoise4(p.x * ka + oa, p.y * ka + oa, 4), nb = romeNoise4(p.x * kb + ob, p.y * kb + ob, 4), nc = romeNoise4(p.x * kc + oc, p.y * kc + oc, 3);
            float n1 = na.x, n2 = na.y, n3 = na.z, n4 = na.w;
            float g0 = dot(grain, vec3(0.6667)); // about 1
            float seen = 1.0 - smoothstep(0.05, 0.16, px);
            // the middle people walk along and the water runs down wanders from side to side
            float m = abs(mid + (nb.x - 0.5) * 1.3 + (n2 - 0.5) * 0.35);
            float w = wall + (n3 - 0.5) * 0.32, whole = smoothstep(0.72, 0.95, made);
            float foot = 1.0 - smoothstep(0.04, 0.5, w); // the dirt against the walls
            // earth: greyer than that of the fields from ash and slops, beaten hard and lighter where feet go, darker and loose beside it
            vec3 earth = mix(soil, vec3(dot(soil, vec3(0.3333))) * vec3(1.06, 1.0, 0.9), 0.3 + 0.35 * n1);
            earth *= 0.94 + 0.3 * n2 + 0.2 * (1.0 - smoothstep(0.35, 1.15, abs(m - 0.55)));
            earth *= mix(1.0, 0.62 + 0.2 * n3, foot);
            earth = mix(earth, soil, smoothstep(2.8, 4.4, abs(mid))); // out in the yards it is the earth of the yards
            // the gutter: a hollow, silted dark, lost for a stretch here and there, with some stones set along it
            float gw = 0.05 + 0.12 * n2, run = smoothstep(0.3, 0.48, n4) * (1.0 - 0.45 * whole);
            float cover = made + ((n1 - 0.5) * 1.35 + (n2 - 0.5) * 0.6) * mix(1.0, 0.3, whole) - 0.32 * foot * (1.0 - 0.6 * whole);
            cover += 0.4 * run * smoothstep(0.45, 0.65, nb.y) * (1.0 - smoothstep(gw + 0.2, gw + 0.45, m));
            cover = smoothstep(0.3, 0.74, cover);
            // the small stones: each lies whole, has sunk so far that earth covers its rim, or is gone
            vec4 st = textureGrad(uTexArray, vec3(p * SMALL_SCALE, SMALL_LAYER), dx * SMALL_SCALE, dz * SMALL_SCALE);
            float lies = smoothstep(st.a - 0.02, st.a + 0.12, cover), tall = dot(st.rgb, vec3(0.6667)); // about 1 on a stone, under a half between
            vec3 stone = ${rgb('lane_basalt')} * st.rgb * 2.0;
            stone *= (1.08 - 0.16 * smoothstep(0.5, 1.6, m)) * (0.94 + 0.12 * n2);
            stone = mix(stone, earth * 0.95, 0.6 * (1.0 - smoothstep(0.35, 0.8, lies)) + 0.4 * foot); // dirt lies on what is half under
            stone = mix(stone, ${rgb('foliage_shrub')} * 0.55, (1.0 - smoothstep(0.4, 0.65, tall)) * smoothstep(0.6, 0.75, n2) * smoothstep(0.5, 1.3, m) * 0.7);
            float sunk = 1.0 - lies;
            vec3 close = mix(earth, stone, smoothstep(sunk - 0.12, sunk + 0.12, tall + 0.12) * smoothstep(0.02, 0.35, lies) * (1.0 - smoothstep(0.0, 0.02, st.a - cover)));
            vec3 far = mix(earth, ${rgb('lane_basalt')}, cover * 0.85);
            vec3 c = mix(far, close, seen);
            float gut = run * (1.0 - smoothstep(gw, gw + 0.09, m + (nb.z - 0.5) * 0.09)), lip = run * smoothstep(gw + 0.28, gw + 0.14, m) * (1.0 - gut);
            c = mix(c, c * (0.38 + 0.4 * g0 * nb.w + 0.1 * n2) * vec3(0.97, 1.0, 1.0), gut * 0.9) * (1.0 + 0.07 * lip);
            // damp, and water: in the gutter now and then, in the hollows when it rains
            float hollow = nc.x * 0.62 + n2 * 0.2 + n3 * 0.18 - 0.1 * cover - 0.1 * foot;
            water = max(gut * smoothstep(0.62, 0.74, nc.y) * (0.55 + 0.45 * wetHere), smoothstep(0.6, 0.625, hollow) * smoothstep(0.35, 0.8, wetHere));
            c *= 1.0 - 0.3 * smoothstep(0.46, 0.61, hollow) * (0.35 + 0.65 * wetHere);
            // against the walls moss and, all about, sherds, bones and straw
            c = mix(c, ${rgb('foliage_shrub')} * (0.45 + 0.3 * n3), smoothstep(0.58, 0.72, nc.z) * (1.0 - smoothstep(0.05, 0.3, w)) * 0.75);
            vec2 lc = floor(p * 9.0), lq = fract(p * 9.0) - 0.2 - 0.6 * vec2(romeHash(lc + 3.3), romeHash(lc + 8.8));
            float lh = romeHash(lc + 21.7), ln = romeHash(lc + 5.1);
            float bit = step(mix(0.965, 0.8, foot) + 0.03 * whole, lh) * (1.0 - smoothstep(0.14, 0.14 + px * 9.0 + 0.03, length(lq * vec2(1.0, 0.5 + 1.6 * ln)))) * seen;
            c = mix(c, ln < 0.5 ? mix(c, ${rgb('terracotta')} * 0.55, 0.65) : (ln < 0.8 ? mix(c, ${rgb('hay')} * 0.6, 0.6) : ${rgb('travertine')} * 0.55), bit * 0.8 * (1.0 - gut));
            return mix(c, c * 0.5, water);
          }`;
  };

  /**
   * The shader patch. Makes `material` read the texture layer in geometry
   * attribute `aTex` (u, v, layer; layer below 0 = plain colour), and gives it
   * the parts of the lighting that three.js' Lambert material lacks. Options:
   *   scroll [du, dv] per second (water);
   *   steep: true to blend in the steep-ground layer by the slope, and to
   *     vary the ground between dry and green (terrain);
   *   track: true for a rural road, which is the ground with ruts in it (world/tracks.js): `aTex` says how far the point is
   *     from the middle of the track and how worn it is there;
   *   occlusion: true if the geometry has `aAo`, the ambient occlusion baked
   *     per corner (0 = shut in, 1 = open to the sky; world/massing.js);
   *   windows: true for what is built, with its shops, windows and tiled roofs; plain: true besides for the props, which
   *     have nothing of what only the chunks lay down (painted ground, lanes, painted marble), so their program is far shorter;
   *   far: the far shadow map of the RenderContext;
   *   open: the openness map (render/openness.js), for the sky light in lanes, courts and at the feet of walls;
   *   water: true for a surface that mirrors the sky;
   *   river: true for the open river, whose colour and light come from render/riverwater.js (its geometry has no texture).
   * Lighting added here: surfaces vary a little from place to place, so a
   * long wall is not one flat tone; sunlight bounced off the ground reaches
   * faces turned away from the sun; occlusion dims the light of the sky in
   * corners and under arches; shadows carry on beyond the sun's own shadow box.
   */
  /**
   * Per-material weathering, in the fragment shader after the texture is applied. Uses `vWorld`, `vWN`, the
   * layer's kind (uKind) and the fade weights `fine` (to FADE[1]) and `broad` (to FADE[2]).
   */
  const PROCEDURAL = `
            float kind = wk;
            if (painted) kind = natural ? 8.0 : look > 1 || kind < 2.5 || (kind > 5.5 && kind < 7.5) ? 0.0 : kind;
            if (roofed) {
              TILES
            } else if (kind > 8.1 && kind < 8.4) {                // gravel: what is worn off comes with the occlusion (world/roads.js)
              GRAVEL
            } else if (kind > 0.5 && kind < 9.5) {
              vec3 wn = normalize(vWN);
              float vert = painted ? 0.0 : 1.0 - abs(wn.y);       // 1 on a wall, 0 on a roof or a floor
              float fine = texNear;
              float broad = 1.0 - smoothstep(uFade.y, uFade.z, vTexDist);
              vec2 sq = vert > 0.5 ? vec2(dot(vWorld.xz, normalize(vec2(wn.z, -wn.x) + 1e-4)), vWorld.y) : vWorld.xz;
              vec3 c = diffuseColor.rgb;
              // the noises each stuff needs, up to four
              vec4 nx = vec4(0.0), ny = nx;
              int count = 2;
              if (kind < 1.5) { count = 3; nx.xyz = vec3(sq.x * 0.7, vWorld.x * 0.35 + 5.0, sq.x * 6.0); ny.xyz = vec3(vWorld.y * 0.12, vWorld.z * 0.35 + 5.0, sq.y * 6.0); }
              else if (kind < 2.5) { count = 4; nx = sq.x * vec4(1.3, 4.0, 3.0, 11.0) + vec4(0.0, 0.0, 9.0, 0.0); ny = vec4(vWorld.yy, sq.yy) * vec4(0.18, 0.5, 3.0, 11.0) + vec4(0.0, 0.0, 9.0, 0.0); }
              else if (kind > 5.5 && kind < 6.5) {
                vec2 gq = vert > 0.5 ? vec2(sq.x * 26.0, vWorld.y * 1.5) : vec2(vWorld.x * 1.5, vWorld.z * 26.0);
                count = 3; nx.xyz = vec3(gq.x, gq.x * 2.3 + 1.7, sq.x * 0.8); ny.xyz = vec3(gq.y, gq.y * 2.3 + 1.7, sq.y * 0.8);
              } else if (kind > 8.5) { nx.xy = sq.x * vec2(0.6, 3.0); ny.xy = vec2(vWorld.y * 0.1, sq.y * 3.0); }
              else {
                // two sizes of the same: scale and offset of each
                vec4 k = kind < 3.5 ? vec4(13.0, 0.45, 0.0, 3.0) : kind < 4.5 ? vec4(1.6, 4.7, 0.0, 4.0) : kind < 5.5 ? vec4(0.35, 1.7, 0.0, 0.0) : kind < 7.5 ? vec4(2.5, 0.0, 8.0, 0.0) : vec4(2.1, 7.3, 0.0, 2.0);
                vec2 at = kind > 7.5 ? vWorld.xz : sq;
                nx.xy = at.x * k.xy + k.zw; ny.xy = at.y * k.xy + k.zw;
              }
              vec4 n = romeNoise4(nx, ny, count);
              if (kind < 1.5) {                                   // fired clay: soot streaks below eaves, moss on the roofs
                c *= 1.0 - (kind > 1.1 ? 0.08 : 0.2) * smoothstep(0.45, 0.8, n.x) * vert * broad; // painted bricks stay calm
                float ms = smoothstep(0.64, 0.8, n.y) * broad * (1.0 - vert);
                c = mix(c, c * vec3(0.78, 0.95, 0.68), ms * 0.65);
                c *= 0.94 + 0.12 * n.z * fine;
              } else if (kind < 2.5) {                            // plaster: rain streaks, damp, flaking down to the brick
                c *= 1.0 - 0.08 * smoothstep(0.5, 0.85, n.x * 0.6 + n.y * 0.4) * vert * broad;
                float fl = smoothstep(0.80, 0.86, n.z * 0.7 + n.w * 0.3) * vert * fine;
                c = mix(c, c * vec3(0.93, 0.85, 0.78), fl * 0.35);
              } else if (kind < 3.5) {                            // travertine: pits and a little rust
                c *= 1.0 - 0.3 * smoothstep(0.74, 0.82, n.x) * fine;
                c = mix(c, c * vec3(1.05, 0.92, 0.78), smoothstep(0.55, 0.8, n.y) * 0.5 * broad);
              } else if (kind < 4.5) {                            // marble: veins, clean and bright
                vec2 v = 1.0 - abs(n.xy * 2.0 - 1.0);
                c *= 1.04 * (1.0 - 0.22 * smoothstep(0.93, 0.99, v.x) * fine - 0.12 * smoothstep(0.94, 0.99, v.y) * fine);
              } else if (kind < 5.5) {                            // basalt: polished where feet and wheels pass, dark in the gaps
                c *= 0.88 + 0.3 * smoothstep(0.35, 0.8, n.x * 0.65 + n.y * 0.35) * broad;
              } else if (kind < 6.5) {                            // timber: grain
                c *= 1.0 + 0.5 * (n.x * 0.65 + n.y * 0.35 - 0.5) * fine;
                c *= 0.92 + 0.16 * n.z;
              } else if (kind < 7.5) {                            // bronze and gilt: patina in the recesses, gilding stays bright
                bool gilt = c.r > c.b * 2.0;
                c = mix(c, c * vec3(0.55, 1.05, 0.9), smoothstep(0.58, 0.82, n.x) * broad * (gilt ? 0.12 : 0.5));
              } else if (kind < 8.5) {                            // ground, sand, moss: dapple at the foot
                c *= 1.0 + (n.x * 0.5 + n.y * 0.5 - 0.5) * 0.28 * fine;
              } else {                                            // ashlar, cliff, concrete: streaks and stains
                c *= 1.0 - 0.2 * smoothstep(0.5, 0.85, n.x) * vert * broad;
                c *= 0.93 + 0.14 * n.y * fine;
              }
              WEATHER
              diffuseColor.rgb = c;
            }`;

  /** In aTex of a prop, layers from here on are those of the people's skins (PROPS in render/skins.js); without those they are plain. */
  const PEOPLE = 64;

  function install(material, renderer, options) {
    const opt = options || {};
    const tex = build(renderer);
    if (!tex) return material;
    const A = Rome.atmosphere;
    const P = Rome.palette;
    const ratio = (key) => new THREE.Color(P[key]).multiply(new THREE.Color(1 / new THREE.Color(P.ground).r, 1 / new THREE.Color(P.ground).g, 1 / new THREE.Color(P.ground).b));
    const uniforms = {
      uTexArray: { value: tex },
      uTime: time,
      uAged: aged,
      uAgedAs: { value: agedTable },
      uWind: wind,
      uScroll: { value: new THREE.Vector2().fromArray(opt.scroll || [0, 0]) },
      uSteepLayer: { value: opt.steep ? layerOf(STEEP[0]) : -1 },
      uSteepScale: { value: USES.ground[1] / STEEP[1] },
      uFade: sharp.fade,
      uFine: sharp.fine,
      uGround: { value: new THREE.Color(P.ground) },
      uDry: { value: ratio('groundDry') },
      uGreen: { value: ratio('groundGreen') },
      uWorn: { value: ratio('groundWorn') },
      uWear: wearMap,
      uKind: { value: kindTable },
      uWearBox: wearBox,
    };
    if (Rome.DepthLight) Object.assign(uniforms, Rome.DepthLight.mirror);
    const plan = opt.windows && !opt.plain; // the chunks
    const painted = opt.steep || plan; // the ground, and what the chunks lay on it
    const rooms = opt.windows && opt.far; // rooms behind windows and doorways (render/openings.js)
    if (opt.river) Object.assign(uniforms, Rome.riverwater.uniforms);
    if (opt.steep && !opt.track) Object.assign(uniforms, Rome.country.carpet);
    if (painted) Object.assign(uniforms, paintUniforms());
    if (opt.far) Object.assign(uniforms, { uFarMap: opt.far.map, uFarMatrix: opt.far.matrix, uFarFade: opt.far.fade, uFarNear: opt.far.near });
    if (opt.open) Object.assign(uniforms, { uOpenMap: opt.open.map, uOpenBox: opt.open.box });
    if (opt.open) Object.assign(uniforms, { uSkyNear: opt.sky.near, uSkyFar: opt.sky.far, uSkyNearM: opt.sky.nearMatrix, uSkyFarM: opt.sky.farMatrix, uSkyFrom: opt.sky.from, uSkyTexel: opt.sky.texel });
    const skins = () => (opt.plain && Rome.skins && Rome.skins.on ? Rome.skins : null);
    material.onBeforeCompile = (shader) => {
      const skin = skins();
      Object.assign(shader.uniforms, uniforms, skin ? skin.uniforms : null);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec3 aTex;${skin ? ' flat varying float vSkin;' : ''}
          ${opt.occlusion ? 'attribute float aAo; varying float vAo;' : ''}
          ${opt.windows ? 'uniform float uShopShut; uniform float uShopLamp; flat varying float vMark;' : ''}
          ${plan ? 'flat varying float vPaint; flat varying float vLane; flat varying float vOrnament; flat varying float vRepair;' : ''}
          ${opt.sway ? 'uniform float uTime; ' + SWAY : ''}
          varying vec2 vTexUv; flat varying float vTexLayer; varying float vSteep; varying float vTexDist; varying vec3 vWorld; varying vec3 vWN;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          ${opt.sway ? 'transformed = swaying(transformed, uTime);' : ''}
          vTexUv = aTex.xy; vTexLayer = aTex.z; ${opt.plain ? `if (aTex.z > ${PEOPLE - 0.5}) vTexLayer = -1.0;${skin ? ` vSkin = aTex.z - ${PEOPLE}.0;` : ''}` : ''} vSteep = 1.0 - normalize(objectNormal).y;
          #ifdef USE_INSTANCING
          vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
          #else
          vWN = normalize(mat3(modelMatrix) * objectNormal);
          #endif
          ${opt.occlusion ? 'vAo = aAo;' : ''}`)
        .replace('#include <fog_vertex>', '#ifdef USE_FOG\n vFogWorld = vWorld;\n#endif') // of the instance, too
        .replace('#include <project_vertex>', `#include <project_vertex>
          vTexDist = length(mvPosition.xyz);
          #ifdef USE_INSTANCING
          vWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          #else
          vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
          #endif
          ${opt.windows ? `// Shops (the marks of Rome.shoplife.MARK, in sixteenths of the layer): shutters that are down and lamps that
          // are out are folded away to a point outside the view, so neither costs a fragment.
          vMark = floor(fract(aTex.z) * 16.0 + 0.5);
          ${plan ? `float repair = aTex.z > -0.5 ? fract(aTex.z) * 16.0 : 0.0;
          vRepair = repair < 0.15 ? floor(repair * 25.0 + 0.5) : 0.0; // REPAIR in plan/schema.js
          vPaint = abs(fract(aTex.z) * 16.0 - ${Rome.schema.PAINTABLE.toFixed(2)}) < 0.1 ? 1.0 : 0.0; // a floor that paint may replace
          vOrnament = abs(fract(fract(aTex.z) * 16.0) - ${Rome.ornament.MARK.toFixed(2)}) < 0.03 && aTex.z > -0.5 ? 1.0 : 0.0; // painted marble (render/ornament.js)
          vLane = abs(fract(aTex.z) * 16.0 - ${Rome.schema.LANE_GROUND.toFixed(2)}) < 0.03 ? 1.0 : 0.0; // the ground of a lane` : ''}
          if ((vMark > 3.5 && vMark < 6.5 && uShopShut < (vMark - 3.0) * 0.25) || (vMark > 2.5 && vMark < 3.5 && uShopLamp < 0.05)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);` : ''}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>
          uniform sampler2DArray uTexArray; uniform float uTime; uniform vec2 uScroll;${skin ? ' flat varying float vSkin;' + skin.GLSL.paint : ''}
          uniform float uSteepLayer; uniform float uSteepScale; uniform vec4 uFade; uniform vec2 uFine;
          uniform float uKind[32]; varying vec3 vWN;
          float wetHere = 0.0, seenHere = 1.0; // how wet this point is (uWet, but dry under a roof), and how much of the sky it sees
          ${Rome.DepthLight ? Rome.DepthLight.GLSL : 'vec4 romeMirror(vec3 p, vec3 r, float dist) { return vec4(0.0); }'}
          ${WET_GLSL}
          uniform vec3 uGround; uniform vec3 uDry; uniform vec3 uGreen; uniform vec3 uWorn; uniform sampler2D uWear; uniform vec4 uWearBox;
          varying vec2 vTexUv; flat varying float vTexLayer; varying float vSteep; varying float vTexDist; varying vec3 vWorld;
          ${opt.occlusion ? 'varying float vAo;' : ''}
          ${GRAVEL_GLSL.replace(/SOIL_LAYER/g, layerOf(USES.ground[0]).toFixed(1)).replace(/SOIL_SCALE/g, (1 / USES.ground[1]).toFixed(4))}
          ${BRICK_GLSL}
          ${opt.windows ? TILE_GLSL().replace(/TILE_LAYER/g, layerOf('tile').toFixed(1)) : ''}
          ${painted ? PAINT_GLSL + LOOK_GLSL() : ''}
          ${opt.track ? TRACK_GLSL.replace(/SOIL_LAYER/g, layerOf(USES.ground[0]).toFixed(1)).replace(/SOIL_SCALE/g, (1 / USES.ground[1]).toFixed(4)) : ''}
          ${plan ? LANE_GLSL().replace(/SMALL_LAYER/g, layerOf(USES.lane_basalt[0]).toFixed(1)).replace(/SMALL_SCALE/g, (1 / USES.lane_basalt[1]).toFixed(4)) : ''}
          ${plan ? 'flat varying float vPaint; flat varying float vLane; flat varying float vOrnament; flat varying float vRepair;' : ''}
          ${opt.windows ? `flat varying float vMark;
          const vec3 R_LAMP = ${A.vec3(P.lampGlow, 1)};` : ''}
          ${opt.open ? Rome.Openness.GLSL + Rome.Still.GLSL : ''}
          ${plan ? AGED_GLSL() : ''}
          const vec3 R_WINDOW = ${A.vec3(P.windowGlow, 1)};
          const vec3 R_WINDOW_KEY = ${A.vec3(P.shadow, 1)};
          ${opt.far ? `uniform highp sampler2DShadow uFarMap; uniform mat4 uFarMatrix; uniform vec3 uFarFade; uniform float uFarNear;
          /** 1 in the sun, 0 in shadow, from the far shadow map; always 1 close to the eye, where the sun's own map rules. */
          float romeFarShadow(vec3 p, vec3 n) {
            float w = smoothstep(uFarFade.x, uFarFade.y, distance(p, cameraPosition));
            if (w <= 0.0) return 1.0;
            vec4 q = uFarMatrix * vec4(p + (n * 1.5 + R_SUN_DIR * 0.75) * uFarNear, 1.0);
            if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0;
            vec4 o = vec4(-0.6, -0.6, 0.6, 0.6) * uFarFade.z;
            float lit = texture(uFarMap, vec3(q.xy + o.xy, q.z)) + texture(uFarMap, vec3(q.xy + o.zy, q.z))
                      + texture(uFarMap, vec3(q.xy + o.xw, q.z)) + texture(uFarMap, vec3(q.xy + o.zw, q.z));
            return mix(1.0, lit * 0.25, w);
          }
          /** 1 where the sun reaches \`p\`, from the far shadow map at any distance: for what is lit through an opening. */
          float romeSunAt(vec3 p) {
            vec4 q = uFarMatrix * vec4(p + R_SUN_DIR * 0.75, 1.0);
            if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0;
            return texture(uFarMap, q.xyz);
          }` : ''}
          ${rooms ? Rome.openings.head() : ''}
          ${opt.river ? Rome.riverwater.glsl() : ''}
          ${opt.steep && !opt.track ? Rome.country.carpetGlsl() : ''}
          ${plan ? Rome.ornament.head() : ''}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 pdx = dFdx(vWorld.xz), pdz = dFdy(vWorld.xz), wdx = pdx * uFine.x, wdz = pdz * uFine.x; // outside the branch, where they are defined
          float laneWater = 0.0;
          ${opt.water ? '' : `if (uWet > 0.0) wetHere = uWet${opt.open ? ' * romeRained(vWorld, normalize(vWN))' : ''};`}
          // Painted bricks lie along the wall whichever way it faces, so they are as long on a slanting wall as on a straight one.
          vec2 bq = (abs(vWN.y) < 0.7 ? vec2(dot(vWorld.xz, normalize(vec2(vWN.z, -vWN.x) + 1e-4)), vWorld.y) : vWorld.xz) * ${(1 / USES.brick[1]).toFixed(4)};
          vec2 bdx = dFdx(bq) * uFine.x, bdy = dFdy(bq) * uFine.x;
          ${opt.windows ? 'vec2 rdx = dFdx(vTexUv) * uFine.x, rdy = dFdy(vTexUv) * uFine.x;' : ''}
          // What the point is made of: its own texture layer, unless other ground is painted on it.
          float layer = vTexLayer, scale = 1.0;
          vec3 laid = vec3(1.0);
          bool painted = false, natural = false;
          int look = 0;
          ${painted ? PAINT_HERE_GLSL.replace(/PAINT_HERE/g, plan ? 'vPaint > 0.5' : 'true').replace('NATURAL_AS_IS', plan ? 'false' : 'true') : ''}
          if (layer > -0.5) {
            vec2 tuv = ${opt.track ? `vWorld.xz * ${(1 / USES.ground[1]).toFixed(4)}` : `${plan ? `vLane > 0.5 ? vWorld.xz * ${(1 / USES.trampled[1]).toFixed(4)} : vOrnament > 0.5 ? bq * ${(USES.brick[1] / USES.marble[1]).toFixed(4)} : ` : ''}vTexUv + uScroll * uTime`};
            float wk = uKind[int(layer + 0.5)];
            bool bricks = !painted && wk > 1.1 && wk < 1.4, tiles = !painted && wk > 1.4 && wk < 1.5, roofed = ${opt.windows ? 'tiles && vWN.y > 0.15' : 'false'};
            ${painted ? `if (natural || look == ${PAINT_LOOKS.gravel} || look == ${PAINT_LOOKS.rock} || ${opt.steep ? '!painted' : '(!painted && wk > 8.1 && wk < 8.4)'}) earthHere = romeEarth(vWorld.xz);
            if (natural) laid = uGround * earthHere;` : opt.windows ? 'if (wk > 8.1 && wk < 8.4) earthHere = romeEarth(vWorld.xz);' : ''}
            vec3 t = painted ? textureGrad(uTexArray, vec3(vWorld.xz * scale, layer), pdx * scale, pdz * scale).rgb
              : bricks ? romeBricks(bq, floor(layer + 0.5), bdx, bdy) : tiles ? vec3(0.5) : texture(uTexArray, vec3(tuv, layer), uFine.y).rgb;
            if (uSteepLayer > -0.5 && !painted) {
              vec3 s = texture(uTexArray, vec3(tuv * uSteepScale, uSteepLayer), uFine.y).rgb;
              t = mix(t, s, smoothstep(0.02, 0.10, vSteep));
            }
            // Far away the pattern is below a pixel and the mipmaps have averaged it to plain grey.
            // So that paving and walls do not go blank there, the same layer drawn four times as
            // large takes over (at that distance it looks the size the fine one does close by),
            // and only that melts into the plain colour, much further off.
            float texNear = 1.0 - smoothstep(uFade.x, uFade.y, vTexDist);
            vec3 coarse = painted ? textureGrad(uTexArray, vec3(vWorld.xz * scale * 0.25, layer), pdx * scale * 0.25, pdz * scale * 0.25).rgb
              : bricks || tiles || (wk > 9.1 && wk < 9.4) ? vec3(0.5) : texture(uTexArray, vec3(tuv * 0.25, layer), uFine.y).rgb; // no giant bricks, tiles or blocks: an even wall
            coarse = mix(vec3(0.5), coarse, 0.7 * (1.0 - smoothstep(uFade.z, uFade.w, vTexDist)));
            t = mix(mix(coarse, t, texNear), vec3(0.5), painted ? 0.0 : uCalm);
            if (painted) diffuseColor.rgb = laid;
            // Water is one clear tone; its ripples are normals, worked out in the sheen below.
            if (wk < 9.5 || uScroll.x > 0.05) diffuseColor.rgb *= t * 2.0;
            ${painted ? `if (look > ${PAINT_LOOKS.gravel}) diffuseColor.rgb = romeLook(look, diffuseColor.rgb, t, vWorld.xz, texNear, max(length(pdx), length(pdz)), laneWater);` : ''}
            ${opt.water ? '' : `// No large surface is one even tone: weathering, damp and patching, over about 25 m and 5 m.
            vec2 mp = vWorld.xz + vWorld.y * vec2(0.37, 0.61);
            float mv = romeNoise(mp * 0.041) * 0.6 + romeNoise(mp * 0.19 + 7.3) * 0.4;
            diffuseColor.rgb *= wk > 9.5 ? 1.0 : 0.87 + 0.26 * mv;
            ${PROCEDURAL.replace('WEATHER', plan ? `if (broad > 0.0 && uAged > 0.0 && vMark < 0.5 && !painted) {
                float as = uAgedAs[int(layer + 0.02)];
                if (vert > 0.8 && as > -0.5) c = mix(c, romeAged(int(as + 0.5), vRepair, c, vColor.rgb, bq * ${USES.brick[1].toFixed(4)}, bdx * ${USES.brick[1].toFixed(4)}, bdy * ${USES.brick[1].toFixed(4)}, vWorld, wn, fine), broad);
                else if (vert < 0.05 && wn.y > 0.0 && distance(vColor.rgb, ${A.vec3(P.cocciopesto, 1)}) < 0.02) c = mix(c, romeScreed(c, vWorld, wdx, wdz), broad);
              }` : '').replace('TILES', opt.windows ? 'diffuseColor.rgb *= mix(romeTiles(vTexUv, rdx, rdy, normalize(vWN), max(vColor.rgb, vec3(0.002))), vec3(1.0), 0.6 * uCalm);' : '').replace('GRAVEL', !painted && !opt.windows ? '' : opt.windows // the colour of the vertices is multiplied in later (color_fragment), and the earth has its own
              ? `vec3 own = painted ? vec3(1.0) : vColor.rgb;
              diffuseColor.rgb = romeGravel(diffuseColor.rgb * own, t, vWorld.xz, painted ? 0.0 : 1.0 - vAo, 0.87 + 0.26 * mv, texNear, wdx, wdz) / max(own, vec3(0.002));`
              : 'if (painted) diffuseColor.rgb = romeGravel(diffuseColor.rgb, t, vWorld.xz, 0.0, 0.87 + 0.26 * mv, texNear, wdx, wdz);')}`}
            ${plan ? 'if (vLane > 0.5) diffuseColor.rgb = romeLane(diffuseColor.rgb * vColor.rgb, t, vWorld.xz, vTexUv.x, vTexUv.y, vAo, wdx, wdz, laneWater) / max(vColor.rgb, vec3(0.002));' : ''}
            // Rain darkens what it falls on, the more so on porous stone, earth and plaster.
            ${opt.water ? '' : 'diffuseColor.rgb *= 1.0 - 0.3 * wetHere * (painted ? 1.0 : wk > 9.5 ? 0.0 : (wk > 3.5 && wk < 7.5 ? 0.55 : 1.0));'}
            ${opt.steep ? 'if (!painted) diffuseColor.rgb *= earthHere;' : ''}
            laid = diffuseColor.rgb;
          }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          ${skin ? 'if (vSkin > -0.5) diffuseColor.rgb = npcPainted(diffuseColor.rgb, vec3(vTexUv, vSkin), 0.9);' : ''}
          ${painted ? 'if (painted) diffuseColor.rgb = laid; // the colour of the corners is that of what it covers' : ''}
          ${opt.steep && !opt.track ? 'diffuseColor.rgb = romeCarpet(diffuseColor.rgb, vWorld.xz, max(length(wdx), length(wdz)) / uFine.x);' : ''}
          ${opt.track ? 'diffuseColor = romeTrack(vWorld.xz, vTexUv.x, vTexUv.y, wdx, wdz, laneWater);' : ''}
          ${rooms ? Rome.openings.color() : ''}
          ${plan ? Rome.ornament.color : ''}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          ${opt.windows ? `if (roofLean != vec3(0.0)) { // the round of the covers of a tiled roof
            float rl = min(dot(roofLean, roofLean), 0.95);
            normal = normalize(normal * sqrt(1.0 - rl) + (viewMatrix * vec4(roofLean, 0.0)).xyz);
          }` : ''}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          ${opt.windows ? `// Windows and doorways glow with lamplight at night, a few at first, most at the dead of night.
          if (vMark > 0.5) {
            float flick = 0.9 + 0.07 * sin(uTime * 6.1 + vWorld.x * 0.2) + 0.05 * sin(uTime * 13.7 + vWorld.z * 0.2);
            if (vMark < 1.5) {
              // a room lit by the street alone
            } else if (vMark < 2.5) {
              // A cook-shop or bar with its lamps lit: painted on the room, strongest deep inside where the lamps and
              // the hearth are (the occlusion of the room's corners says how deep), weaker by the street.
              float deep = vAo > 0.95 ? 0.75 : 1.0 - 0.6 * smoothstep(0.35, 0.75, vAo);
              totalEmissiveRadiance += diffuseColor.rgb * R_LAMP * (1.7 - 1.0 * uNight) * deep * flick * uShopLamp;
            } else if (vMark < 3.5) {
              totalEmissiveRadiance += R_LAMP * 6.0 * flick; // the flame of a lamp
            } else if (vMark > 8.5) {
              totalEmissiveRadiance += R_LAMP * (2.5 + 3.0 * uShopLamp) * flick; // the flame of a lamp or a fire that was set down as a prop
            } else if (vMark > 7.5) {
              // a hall of a great building: lamps on stands, which tell in its dark corners by day too
              totalEmissiveRadiance += diffuseColor.rgb * R_LAMP * (0.07 + 0.2 * uNight) * vAo * flick;
            } else if (vMark > 6.5) {
              totalEmissiveRadiance += R_LAMP * (0.5 + 1.5 * uShopLamp) * flick; // the mouth of an oven or a forge, day and night
            }
          }
          totalEmissiveRadiance += rmGlow;` : ''}`)
        .replace('#include <aomap_fragment>', `{
            vec3 rn = inverseTransformDirection(normal, viewMatrix);
            float rk = vTexLayer > -0.5 ? uKind[int(vTexLayer + 0.5)] : 0.0;
            if (rk > 3.5 && rk < 7.5 && rk != 6.0) {
              // Polished surfaces take a sheen from the sun: marble a little, basalt a little, bronze and gilt a lot.
              vec3 sv = normalize(cameraPosition - vWorld);
              float nh = max(dot(rn, normalize(sv + R_SUN_DIR)), 0.0);
              float gild = diffuseColor.r > diffuseColor.b * 2.0 ? 1.0 : 0.0;
              float amt = rk < 4.5 ? 0.12 : (rk < 5.5 ? 0.07 : 0.5 + 0.5 * gild);
              float pw = rk < 4.5 ? 90.0 : (rk < 5.5 ? 30.0 : 26.0);
              vec3 tint = rk > 6.5 ? diffuseColor.rgb * 2.0 : vec3(1.0);
              float lit = smoothstep(0.02, 0.2, dot(reflectedLight.directDiffuse, vec3(0.333)) / max(dot(diffuseColor.rgb, vec3(0.333)), 0.05));
              reflectedLight.directDiffuse += tint * uLightColor * amt * pow(nh, pw) * lit * max(dot(rn, R_SUN_DIR), 0.0) * (1.0 - smoothstep(uFade.y, uFade.w, vTexDist));
            }
            // The sky is not one colour all round: a face takes that of the side it looks to, warm towards the sun and
            // cool away from it, the more so the lower the sun (render/sky.js). Level ground sees both sides.
            float side = dot(rn.xz, normalize(uSunPos.xz + vec2(1e-4)));
            reflectedLight.indirectDiffuse *= side > 0.0 ? mix(vec3(1.0), uFillSun, side) : mix(vec3(1.0), uFillAway, -side);
            reflectedLight.indirectDiffuse += R_BOUNCE * max(dot(rn, R_BOUNCE_DIR), 0.0) * BRDF_Lambert(diffuseColor.rgb);
            ${opt.open ? 'vec2 opened = romeOpenness(vWorld, rn); float sees = seenHere = opened.x;' : 'float sees = 1.0;'}
            ${opt.occlusion ? '' : `reflectedLight.indirectDiffuse *= ${opt.open ? 'romeSkySeen(sees, vWorld, rn)' : 'sees'};`}
            ${opt.occlusion ? `// The model's own occlusion or the city's, whichever shuts the point in more: they measure the same thing.
            float ao = rk > 8.1 && rk < 8.4${plan ? ' || vLane > 0.5' : ''} ? 1.0 : vAo; // gravel and the lanes say something else with it
            float open = min(ao, sees);
            ${opt.open ? 'open = romeSkySeen(open, vWorld, rn);' : ''}
            // A shop is open to the street over nearly its whole front, and the bright paving throws the day back in: its
            // room gets far more than a corner as shut in, falling off towards the back. Not at night (uShopShut).
            ${opt.windows ? 'if (vMark > 0.5 && vMark < 2.5) open = mix(vAo, min(0.95 + 1.3 * vAo, 1.8), 1.0 - 0.8 * uShopShut);' : ''}
            ${opt.windows ? 'if (vMark > 7.5) open = 1.25 * vAo;' : ''} // a hall: the openness map sees only its roof, not its high windows
            ${rooms ? 'if (rmOn > 0.5) open = min(open, sees); // its own light is in its colour (render/openings.js)' : ''}
            reflectedLight.indirectDiffuse *= open;
            // Light that has gone round a hall is even and a little warm: no blue floors under a yellow vault.
            ${opt.windows ? 'if (vMark > 7.5 && vMark < 8.5) reflectedLight.indirectDiffuse = diffuseColor.rgb * vec3(1.07, 1.0, 0.9) * dot(reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.004)), vec3(0.3333));' : ''}
            reflectedLight.directDiffuse *= 0.7 + 0.3 * ao;` : ''}
            ${opt.open ? `// Between houses, the sun on the upper walls and the paving comes down into the shade (uLane, render/sky.js).
            reflectedLight.indirectDiffuse += uLane * opened.y ${opt.occlusion ? '* (0.4 + 0.6 * ao)' : ''} * BRDF_Lambert(diffuseColor.rgb);` : ''}
            ${rooms ? Rome.openings.light : ''}
            ${opt.far ? 'reflectedLight.directDiffuse *= romeFarShadow(vWorld, rn);' : ''}
            ${opt.windows ? 'reflectedLight.directDiffuse *= roofLit;' : ''}
            // The low clouds throw soft shadows that drift over the city (the same clouds the sky draws).
            reflectedLight.directDiffuse *= mix(1.0, romeCloudShadow(vWorld), 1.0 - smoothstep(900.0, 3000.0, vTexDist) * 0.5);
          }`)
        .replace('#include <envmap_fragment>', `{
            ${opt.water || opt.track ? '' : `// Wet stone and earth shine: the grey sky lies on them at a low angle, and whole in the puddles.
            if (wetHere > 0.01 && vWN.y > 0.3${opt.windows ? ' && vMark < 0.5' : ''}) {
              float wk = vTexLayer > -0.5 ? uKind[int(vTexLayer + 0.5)] : 0.0;
              if (wk < 9.5) outgoingLight = romeWet(outgoingLight, vWorld, normalize(vWN), wk, vTexDist, laneWater);
            }`}
            ${painted || opt.track ? `// Water lying in a lane, in a rut, or in the mud: a piece of the sky, as much as the walls leave of it.
            if (laneWater > 0.01) {
              vec3 pv = normalize(cameraPosition - vWorld), pr = reflect(-pv, vec3(0.0, 1.0, 0.0));
              float pf = 0.04 + 0.96 * pow(1.0 - max(pv.y, 0.0), 5.0);
              ${opt.open ? 'float po = romeOpenness(vWorld, vec3(0.0, 1.0, 0.0)).x;' : 'float po = 1.0;'}
              outgoingLight += min(romeSky(pr, cameraPosition.y, romeSkyClear(pr), 0.0), vec3(3.0)) * (pf * 0.9 + 0.05) * po * laneWater;
            }` : ''}
            // Open water (any surface on the water layer): small ripples tilt the normal, the sky mirrors in it,
            // most of all at a low angle, and the sun glints. Shallow basins show their floor through it.
            ${opt.river ? `{ // the sun and the sky on level water, before the river's own colour
              vec3 bare = max(diffuseColor.rgb, vec3(0.004)), sun = uLightColor * max(R_SUN_DIR.y, 0.0) * ${(A.settings.sun / Math.PI).toFixed(4)};
              float lit = clamp(dot(reflectedLight.directDiffuse / bare, vec3(0.3333)) / max(dot(sun, vec3(0.3333)), 0.001), 0.0, 1.0);
              outgoingLight = romeRiver(vWorld, vTexUv.x, vTexDist, sun, reflectedLight.indirectDiffuse / bare, lit);
            }` : ''}
            float wlay = vTexLayer > -0.5 ? uKind[int(vTexLayer + 0.5)] : 0.0;
            if (wlay > 9.5 && uScroll.x < 0.05 && vWN.y > 0.9) {
              float wd = 1.0 - smoothstep(60.0, 320.0, vTexDist);
              vec2 wp = vWorld.xz;
              float wt = uTime;
              vec2 q1 = wp * 1.9 + vec2(0.35, 0.22) * wt, q2 = wp * 4.3 + vec2(-0.5, 0.3) * wt, q3 = wp * 9.0 + vec2(0.2, -0.6) * wt;
              const vec4 ex = vec4(0.06, -0.06, 0.0, 0.0), ey = vec4(0.0, 0.0, 0.06, -0.06); // two points along and two across: how it slopes
              vec4 w1 = romeNoise4(q1.x + ex, q1.y + ey, 4), w2 = romeNoise4(q2.x + ex, q2.y + ey, 4), w3 = romeNoise4(q3.x + ex, q3.y + ey, 4);
              vec2 sl = (w1.xz - w1.yw) * 0.9 + (w2.xz - w2.yw) * 0.6 + (w3.xz - w3.yw) * 0.35 * (1.0 - smoothstep(25.0, 90.0, vTexDist));
              vec3 wv = normalize(cameraPosition - vWorld);
              if (uRain > 0.01) sl += romeRings(wp, wt) * uRain * 1.6 * (1.0 - smoothstep(12.0, 45.0, vTexDist)); // drops falling in it
              vec3 wn = normalize(vec3(-sl.x * 0.5 * wd, 1.0, -sl.y * 0.5 * wd));
              vec3 wr = reflect(-wv, wn);
              wr.y = abs(wr.y);
              float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(wv, wn), 0.0), 5.0);
              vec3 mirrored = min(romeSky(wr, cameraPosition.y, romeSkyClear(wr), 1.0), vec3(6.0));
              // What stands on the bank is drawn long and calm, not in shreds: the slopes that tilt it get smaller with the distance.
              vec3 calm = reflect(-wv, normalize(vec3(-sl.x, 2.0 + vTexDist * 0.12, -sl.y)));
              calm.y = abs(calm.y);
              vec4 there = romeMirror(vWorld, calm, vTexDist);
              mirrored = mix(mirrored, there.rgb, there.a);
              // body colour: clearer, a little green, lighter where seen steeply (the floor shows)
              float steep = max(dot(wv, vec3(0.0, 1.0, 0.0)), 0.0);
              vec3 body = outgoingLight * vec3(0.8, 1.12, 1.02) + diffuseColor.rgb * vec3(0.5, 0.9, 0.8) * (0.25 + 0.35 * steep) * 0.3;
              outgoingLight = mix(body, mirrored, clamp(fresnel * 0.9 + 0.06, 0.0, 1.0));
              float sg = max(dot(wr, R_SUN_DIR), 0.0);
              outgoingLight += uLightColor * (3.2 * pow(sg, 260.0) + 0.35 * pow(sg, 36.0)) * (1.0 - smoothstep(uFade.z, uFade.w, vTexDist));
            }
          }`);
    };
    material.customProgramCacheKey = () => 'rome-textured-' + ['steep', 'track', 'occlusion', 'far', 'open', 'water', 'river', 'windows', 'plain'].map((k) => (opt[k] ? 1 : 0)).join('') + (skins() ? '-skins' : '');
    material.needsUpdate = true;
    return material;
  }

  /**
   * The wear of the ground, for the terrain's shader: `map` is { data (one byte per cell, row by row along x),
   * width, height, x0, z0, cell } in world metres (world/yards.js works it out), or null for none. The ground is
   * tinted `groundWorn` where a cell is 255, fading with the value; read between cells, so nothing is stepped.
   */
  function setWear(map) {
    if (wearMap.value && wearMap.value !== NO_WEAR) wearMap.value.dispose();
    if (!map) { wearMap.value = NO_WEAR; wearBox.value.set(0, 0, 0, 0); return; }
    const t = new THREE.DataTexture(map.data, map.width, map.height, THREE.RedFormat, THREE.UnsignedByteType);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    wearMap.value = t;
    // texel centres: cell (0, 0) covers x0 .. x0 + cell
    wearBox.value.set(map.x0, map.z0, 1 / (map.width * map.cell), 1 / (map.height * map.cell));
  }

  /** The array itself for a material of one's own (render/previews.js), and whether the pictures are in it yet. */
  const atlas = build, ready = () => decoded || !data;

  Rome.textures = { aged, ages, of, roofUv, install, atlas, ready, time, wind, sharp, plantSway, SWAY, swayDepth, layerOf, setWear, setPaint, setCover, COVER_OWN, COVER_ALONE, PAINT_LOOKS };
})(window.Rome);
