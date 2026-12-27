/**
 * Country: the open land round the city as one sees it from the air: the fields and woods of the Campagna, the Tiber on its way through
 * them, and the ground out to the hills of render/mountains.js. In the streets nothing of it is there; it comes with height and at the edge of the map (`uAloft`,
 * ecs/systems/sight.js), when the haze that ends the view there makes way.
 *
 * One function in GLSL, `romeLand`, says what colour the land has at a point. Three things are drawn with it, so that they meet without
 * a seam: the ring just outside the map (world/beyond.js), the ground HALF metres each way made here from the heights in
 * data/country.js, and the low ground of the mountains' own mesh from there to the horizon and the sea. The fields are guesses: their
 * lie, size and crops come from noise, in the colours of the farms on the map.
 *
 * `Carpet` is the city from so far off that it is not built yet, or never is on a small computer: the ground of the
 * built quarters takes the colours of roofs and lanes wherever their chunk is not there.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** m: from here to there the ground passes from its own heights to those drawn too high like the mountains behind it. */
    lift: [3000, 10000],
    /** m outside the map over which the ground at its edge passes into the heights of the open country. */
    join: [700, 2600],
    /** m that it lies below the ring and the map, which are drawn over it; and more near the map, where its cells are too coarse for the hills. */
    under: 5,
    deep: 30,
    /** m, half the width of the river. */
    river: 46,
    /** m, about the size of a field, along and across. */
    field: [210, 120],
    /** m, the size of the stretches in which the fields lie the same way. */
    stretch: 900,
    /** m from one furrow to the next, seen close by. */
    furrow: 1.3,
    /** The trees round the map: m from its edge to the last, m of the cells with one tree at most, the share of cells that has one in a wood and elsewhere, m of a mesh. */
    trees: { reach: 1500, cell: 12, wood: 0.6, open: 0.03, sector: 900 },
  };
  const REACH = 255; // m from the river that its map tells
  const TEXELS = 512; // of that map along a side
  const f = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  const uniforms = { uRiverMap: { value: null }, uCountry: { value: 1 } };

  /** How far each place is from the river, a byte a metre: a line stays sharp in it however large it is drawn. */
  function riverMap(data) {
    const bytes = new Uint8Array(TEXELS * TEXELS).fill(255);
    if (data) {
      const size = (2 * data.half) / TEXELS, line = data.river;
      const cell = (v) => Math.min(TEXELS - 1, Math.max(0, Math.floor((v + data.half) / size)));
      for (let k = 1; k < line.length; k++) {
        const [ax, az] = line[k - 1], [bx, bz] = line[k], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        for (let j = cell(Math.min(az, bz) - REACH); j <= cell(Math.max(az, bz) + REACH); j++) {
          for (let i = cell(Math.min(ax, bx) - REACH); i <= cell(Math.max(ax, bx) + REACH); i++) {
            const x = (i + 0.5) * size - data.half, z = (j + 0.5) * size - data.half;
            const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2));
            const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
            if (d < bytes[j * TEXELS + i]) bytes[j * TEXELS + i] = d;
          }
        }
      }
    }
    const map = new THREE.DataTexture(bytes, TEXELS, TEXELS, THREE.RedFormat, THREE.UnsignedByteType);
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.unpackAlignment = 1;
    map.needsUpdate = true;
    return map;
  }

  /** `romeLand` and `romeRiverAt`. After the atmosphere's own GLSL. */
  function glsl() {
    const s = settings, P = Rome.palette, c = (key, k) => Rome.atmosphere.vec3(P[key], k || 1);
    return `
      uniform sampler2D uRiverMap; uniform float uCountry;
      /** How much of a pixel at p, \`px\` metres wide, is the river. */
      float romeRiverAt(vec2 p, float px) {
        vec2 uv = p * uCountry + 0.5;
        if (min(uv.x, uv.y) <= 0.0 || max(uv.x, uv.y) >= 1.0) return 0.0;
        float d = texture2D(uRiverMap, uv).r * 255.0, soft = max(px * 0.6, 3.0);
        return (1.0 - smoothstep(${f(s.river)} - soft, ${f(s.river)} + soft, d)) * min(1.0, ${f(2 * s.river)} / px);
      }
      /** The colour of the land at p: \`low\` is how far it lies in a valley (0 to 1), \`steep\` its slope, \`px\` the width of a pixel there in metres. */
      vec3 romeLand(vec2 p, float low, float steep, float px) {
        // stretches of land, each with its fields lying one way
        vec2 q = p / ${f(s.stretch)} + 0.35 * vec2(romeNoise(p * 0.0031), romeNoise(p * 0.0031 + 9.1)), cell = floor(q);
        vec2 own = cell; float best = 9.0;
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
          vec2 k = cell + vec2(float(i), float(j));
          float d = distance(q, k + 0.5 + 0.7 * (vec2(romeHash(k), romeHash(k + 31.7)) - 0.5));
          if (d < best) { best = d; own = k; }
        }
        float turn = romeHash(own + 5.3) * 3.1416, co = cos(turn), si = sin(turn);
        vec2 r = vec2(co * p.x + si * p.y, co * p.y - si * p.x) / vec2(${f(s.field[0])}, ${f(s.field[1])});
        r.x += 0.5 * romeHash(vec2(floor(r.y), own.x + own.y * 7.0));
        vec2 at = floor(r), in_ = fract(r);
        float h = romeHash(at + own * 13.7), tone = romeHash(at + own * 5.1 + 40.0);
        float broad = romeNoise(p * 0.0007 + 4.4) * 0.6 + romeNoise(p * 0.0019 + 1.3) * 0.4; // more grass here, more corn there
        vec3 grass = ${c('pasture')}, corn = ${c('field_stubble')}, earth = ${c('field_ridge')}, trees = ${c('foliage_olive', 0.8)}, wood = ${c('mountainWood')};
        float one = h + (broad - 0.5) * 0.9;
        float rows = one < 0.42 ? 1.0 : 0.0;
        vec3 crop = one < 0.3 ? corn : one < 0.42 ? earth : one < 0.56 ? trees : grass;
        crop *= 0.84 + 0.32 * tone;
        // a bank or a hedge between two fields
        vec2 rim = min(in_, 1.0 - in_) * vec2(${f(s.field[0])}, ${f(s.field[1])});
        crop = mix(mix(crop, wood, 0.55), crop, smoothstep(2.0, 5.0 + px, min(rim.x, rim.y)));
        // from far off the fields run together
        vec3 mean = mix(corn, grass, smoothstep(0.3, 0.62, broad)) * 0.86;
        vec3 land = mix(crop, mean, 0.25 + 0.75 * smoothstep(35.0, 150.0, px));
        land *= 0.9 + 0.2 * romeNoise(p * 0.012);
        // rough grass on the slopes, trees along the streams and in the woods
        land = mix(land, grass * 0.85, smoothstep(0.05, 0.16, steep) * 0.7);
        float woods = romeNoise(p * 0.0016 + 21.0) * 0.55 + romeNoise(p * 0.0052 + 3.0) * 0.3 + romeNoise(p * 0.021) * 0.15;
        float shade = smoothstep(0.6, 0.66, woods + 0.16 * low + 0.5 * min(steep, 0.2));
        shade = max(shade, smoothstep(0.62, 0.95, low + 0.35 * (romeNoise(p * 0.013) - 0.5)) * 0.8);
        float crowns = mix(0.72 + 0.56 * romeNoise(p * 0.09), 1.0, smoothstep(6.0, 25.0, px));
        land = mix(land, wood * crowns, shade * 0.9);
        // close by: the furrows of a field, tufts and bare spots in the grass
        float close = 1.0 - smoothstep(0.12, 0.9, px);
        if (close > 0.0) {
          float across = r.y * ${f(s.field[1])} + 0.25 * romeNoise(p * 0.4), fine = romeNoise(p * 2.1) * 0.5 + romeNoise(p * 6.3) * 0.3 + romeNoise(p * 17.0) * 0.2;
          land *= 1.0 + close * (0.62 * (fine - 0.5) + 0.2 * rows * (1.0 - shade) * sin(across * ${f(2 * Math.PI / s.furrow)}));
          land = mix(land, earth, close * 0.45 * smoothstep(0.62, 0.8, romeNoise(p * 0.7) * 0.7 + fine * 0.3));
        }
        return land;
      }
    `;
  }

  /** The height grid of data/country.js as a function of (x, z): metres above the sea. */
  function heights(data) {
    const n = data.heights.length, h = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = parseInt(data.heights[j].substr(i * 2, 2), 36);
    return { n, h };
  }

  /** How far a height grid lies below the ground some way round it, 0 to 1 in valleys of 25 m. */
  function valleys(h, n) {
    const R = 5, low = new Float32Array(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        let sum = 0, k = 0;
        for (let b = -R; b <= R; b += 1) {
          for (let a = -R; a <= R; a += 1) {
            const y = j + b, x = i + a;
            if (y >= 0 && x >= 0 && y < n && x < n) { sum += h[y * n + x]; k++; }
          }
        }
        low[j * n + i] = Math.min(1, Math.max(0, (sum / k - h[j * n + i]) / 14));
      }
    }
    return low;
  }

  /**
   * The colour of the land in a lit material: `out_` metres outside the map it is all `romeLand`, at the edge what the map's
   * ground is. The colours of the vertices are only for who draws it without this material (tools/mobile/gather.js).
   */
  function material() {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const P = Rome.palette;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, carpet);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\n attribute vec2 aLand; varying vec2 vLand; varying vec3 vPlace; varying vec3 vLean;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vLand = aLand; vPlace = position; vLean = normal;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n varying vec2 vLand; varying vec3 vPlace; varying vec3 vLean; float landWater = 0.0;' + glsl() + carpetGlsl())
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            float px = max(length(dFdx(vPlace.xz)), length(dFdy(vPlace.xz)));
            vec3 land = romeLand(vPlace.xz, vLand.y, 1.0 - normalize(vLean).y, px);
            if (vLand.x < 95.0) { // the bare ground of the map, dry or green as there (render/textures.js romeEarth), and its grain
              vec2 p = vPlace.xz;
              float green = romeNoise(p * 0.0093 + 3.1) * 0.65 + romeNoise(p * 0.031) * 0.35, close = 1.0 - smoothstep(0.12, 0.9, px);
              vec3 bare = mix(${Rome.atmosphere.vec3(P.groundDry, 1)}, ${Rome.atmosphere.vec3(P.groundGreen, 1)}, smoothstep(0.3, 0.7, green));
              if (close > 0.0) bare *= 1.0 + close * 0.5 * (romeNoise(p * 2.1) * 0.5 + romeNoise(p * 6.3) * 0.3 + romeNoise(p * 17.0) * 0.2 - 0.5);
              land = mix(bare, land, smoothstep(0.0, 25.0, vLand.x - 70.0 * romeNoise(p * 0.035)));
            }
            land = mix(land, vec3(dot(land, vec3(0.2126, 0.7152, 0.0722)) * 0.8), 0.5 * uNight); // the eye sees no colour by moonlight
            if (vLand.x <= 0.0) land = romeCarpet(land, vPlace.xz, px);
            landWater = vLand.x > 0.0 ? romeRiverAt(vPlace.xz, px) : 0.0;
            diffuseColor.rgb = mix(land, ${Rome.atmosphere.vec3(P.river, 1)}, landWater);
          }`)
        .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse *= mix(1.0, romeCloudShadow(vPlace), 0.6);')
        .replace('#include <envmap_fragment>', `if (landWater > 0.0) { // the sky in the river, most of it at a low angle
            vec3 v = normalize(vPlace - cameraPosition);
            outgoingLight = mix(outgoingLight, romeSkyClear(vec3(v.x, abs(v.y), v.z)), landWater * (0.05 + 0.45 * pow(1.0 - abs(v.y), 5.0)));
          }`);
    };
    return mat;
  }

  let shared = null;
  /** The one material of the ring and the open country. */
  const land = () => shared || (shared = material());

  /** `romeHash` and `romeNoise` of render/atmosphere.js, so that the trees stand where the land is coloured as a wood. */
  const fract = (v) => v - Math.floor(v);
  function hash(x, y) {
    let a = fract(x * 0.1031), b = fract(y * 0.1031), c = a;
    const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    a += d; b += d; c += d;
    return fract((a + b) * c);
  }
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  }

  /** m from (x, z) to the line `points`. */
  function toLine(points, x, z) {
    let best = Infinity;
    for (let k = 1; k < points.length; k++) {
      const [ax, az] = points[k - 1], dx = points[k][0] - ax, dz = points[k][1] - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
    }
    return best;
  }

  /**
   * Trees on the ring round the map, thick in the woods of `romeLand`, one here and there in the fields, fewer farther out: the
   * models of world/vegetation.js, those near the edge whole and the others as they are drawn far off. A mesh for each sector.
   */
  function plant(plan, terrain, data) {
    const s = settings.trees, model = Rome.models && Rome.models.get('V01_vegetation'), b = plan.bounds;
    if (!model || !plan.records) return [];
    const kinds = ['holm_oak_a', 'holm_oak_b', 'stone_pine_a', 'olive_a', 'holm_oak_a', 'laurel_a', 'olive_b', 'stone_pine_b', 'cypress_a', 'holm_oak_b'];
    const lines = plan.records('aqueducts').filter((r) => Number.isFinite(r.beyondBearing) && r.points).map((r) => {
      const [x, z] = r.points[0], turn = (r.beyondBearing * Math.PI) / 180;
      return [[x, z], [x + Math.sin(turn) * 1600, z - Math.cos(turn) * 1600]];
    });
    const sectors = new Map(), colours = new Map();
    const colour = (key) => colours.get(key) || colours.set(key, new THREE.Color(Rome.palette[key]).toArray()).get(key);
    for (let cz = b.minZ - s.reach; cz < b.maxZ + s.reach; cz += s.cell) {
      for (let cx = b.minX - s.reach; cx < b.maxX + s.reach; cx += s.cell) {
        const h = hash(cx + 3.7, cz + 8.1), x = cx + s.cell * hash(cx + 51.3, cz), z = cz + s.cell * hash(cx, cz + 77.7);
        const out = Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
        if (h > s.wood || out < 5 || out > s.reach) continue;
        const woods = noise(x * 0.0016 + 21, z * 0.0016 + 21) * 0.55 + noise(x * 0.0052 + 3, z * 0.0052 + 3) * 0.3 + noise(x * 0.021, z * 0.021) * 0.15;
        if (h > (s.open + (s.wood - s.open) * smooth(0.6, 0.66, woods)) * (1 - 0.8 * smooth(150, s.reach, out))) continue;
        if (lines.some((l) => toLine(l, x, z) < 14) || toLine(data.river, x, z) < settings.river + 14) continue;
        const kind = kinds[Math.floor(hash(cx + 19.9, cz + 4.4) * kinds.length)], size = 0.8 + 0.5 * hash(cx + 6.6, cz + 60.2), turn = h * 97;
        const key = Math.floor(x / s.sector) + ',' + Math.floor(z / s.sector), y = terrain.heightAt(x, z) - 0.2, co = Math.cos(turn) * size, si = Math.sin(turn) * size;
        let m = sectors.get(key);
        if (!m) sectors.set(key, (m = { pos: [], col: [], index: [] }));
        for (const part of (out > 120 && model[kind + '_far']) || model[kind]) {
          const p = part.positions, first = m.pos.length / 3, c = colour(part.key);
          for (let k = 0; k < p.length; k += 3) { m.pos.push(x + co * p[k] + si * p[k + 2], y + size * p[k + 1], z - si * p[k] + co * p[k + 2]); m.col.push(c[0], c[1], c[2]); }
          for (let k = 0; k < part.indices.length; k++) m.index.push(first + part.indices[k]);
        }
      }
    }
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    return [...sectors.values()].map((m) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(m.col, 3));
      g.setIndex(m.index);
      const mesh = new THREE.Mesh(g, material);
      mesh.raycast = () => {};
      return mesh;
    });
  }

  /**
   * The ground of the open country round `plan`, in a group that is not shown until one is aloft, or null without the data.
   * `floored`: also a floor under the map, for the holes in its ground (the phone page has none).
   */
  function build(plan, terrain, floored = !plan.limit) {
    const data = Rome.data.get('country');
    if (!data) return null;
    const s = settings, b = plan.bounds, M = Rome.mountains.settings, { n, h } = heights(data), low = valleys(h, n);
    const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3).fill(1), at = new Float32Array(n * n * 2), index = [];
    for (let j = 0, k = 0; j < n; j++) {
      for (let i = 0; i < n; i++, k++) {
        const x = i * data.cell - data.half, z = j * data.cell - data.half;
        const out = Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
        const high = 1 + (M.lift - 1) * smooth(s.lift[0], s.lift[1], Math.hypot(x, z)), join = smooth(s.join[0], s.join[1], out);
        const edge = join < 1 ? terrain.heightAt(x, z) : 0;
        pos[k * 3] = x;
        pos[k * 3 + 1] = edge + (M.plain + (h[k] - M.plain) * high - edge) * join - s.under - (plan.limit ? 0 : s.deep * (1 - smooth(200, 600, out)));
        pos[k * 3 + 2] = z;
        at[k * 2] = plan.limit ? 1000 : out; // on part of the map this ground also lies in place of what is not built
        at[k * 2 + 1] = low[k];
      }
    }
    const inside = (k) => pos[k * 3] > b.minX && pos[k * 3] < b.maxX && pos[k * 3 + 2] > b.minZ && pos[k * 3 + 2] < b.maxZ;
    for (let j = 0; j < n - 1; j++) {
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i, c = a + n;
        if (!plan.limit && inside(a) && inside(a + 1) && inside(c) && inside(c + 1)) continue; // under the map
        index.push(a, c, a + 1, a + 1, c, c + 1);
      }
    }
    // The map's own ground has holes where streets and houses cover it. Until those are built, this shows in them.
    const floor = [];
    if (floored) {
      const F = 20, nx = Math.floor((b.maxX - b.minX) / F), nz = Math.floor((b.maxZ - b.minZ) / F), first = n * n;
      for (let j = 0; j <= nz; j++) {
        for (let i = 0; i <= nx; i++) {
          const x = b.minX + (i * (b.maxX - b.minX)) / nx, z = b.minZ + (j * (b.maxZ - b.minZ)) / nz;
          let y = Infinity;
          for (let dz = -F; dz <= F; dz += F / 2) for (let dx = -F; dx <= F; dx += F / 2) y = Math.min(y, terrain.heightAt(x + dx, z + dz));
          floor.push(x, y - 1, z);
          const k = first + j * (nx + 1) + i;
          if (i < nx && j < nz) index.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
        }
      }
    }
    const join = (a, more) => { const all = new Float32Array(a.length + more.length); all.set(a); all.set(more, a.length); return all; };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(join(pos, floor), 3));
    g.setAttribute('color', new THREE.BufferAttribute(join(col, new Float32Array(floor.length).fill(1)), 3));
    g.setAttribute('aLand', new THREE.BufferAttribute(join(at, new Float32Array((floor.length / 3) * 2)), 2)); // 0: on the map
    g.setIndex(index);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, land());
    Rome.dryhull.keepOut(mesh.material); // the river is painted on this land, and boats go on it
    mesh.renderOrder = Rome.dryhull.ORDER.water;
    mesh.userData.castShadow = false;
    mesh.raycast = () => {};
    const group = new THREE.Group(); // it is not one of the map's own meshes, which the tools read from the scene
    group.userData.noFarShadow = true;
    group.visible = false;
    group.add(mesh);
    for (const trees of plant(plan, terrain, data)) group.add(trees);
    uniforms.uRiverMap.value = riverMap(data);
    uniforms.uCountry.value = 1 / (2 * data.half);
    return group;
  }

  /** How far off the sea begins on each bearing, as a function of the bearing in turns; Infinity without the data. */
  function coast() {
    const data = Rome.data.get('country');
    if (!data) return () => Infinity;
    const n = data.coast.length / 2, km = Array.from({ length: n }, (_, k) => parseInt(data.coast.substr(k * 2, 2), 36) * 100);
    return (turn) => { const x = (((turn % 1) + 1) % 1) * n, i = Math.floor(x) % n; return km[i] + (km[(i + 1) % n] - km[i]) * (x - Math.floor(x)); };
  }

  // ---- the city from far off

  const PER = 4; // texels along a chunk's side
  const carpet = { uCarpet: { value: null }, uCarpetBox: { value: new THREE.Vector4() } };

  /** GLSL for the ground's material: `romeCarpet(c, p)`, the ground's colour c at world x, z `p` with the roofs of what is not built there. */
  function carpetGlsl() {
    const P = Rome.palette, c = (key, k) => Rome.atmosphere.vec3(P[key], k || 1);
    return `
      uniform sampler2D uCarpet; uniform vec4 uCarpetBox;
      vec3 romeCarpet(vec3 ground, vec2 p, float px) {
        if (uAloft <= 0.0) return ground;
        float full = texture2D(uCarpet, (p - uCarpetBox.xy) * uCarpetBox.zw).r * uAloft;
        if (full < 0.01) return ground;
        float turn = floor(romeNoise(p * 0.006) * 5.0) * 0.4, co = cos(turn), si = sin(turn);
        vec2 q = vec2(co * p.x + si * p.y, co * p.y - si * p.x) / vec2(17.0, 12.0);
        q.x += 0.5 * romeHash(vec2(floor(q.y), turn));
        vec2 at = floor(q), rim = min(fract(q), 1.0 - fract(q)) * vec2(17.0, 12.0);
        float h = romeHash(at + turn * 9.0), tone = romeHash(at + 7.7), far = smoothstep(5.0, 22.0, px);
        vec3 roof = (h < 0.45 ? ${c('tile_red')} : h < 0.7 ? ${c('tile_brown')} : h < 0.9 ? ${c('tile_rose')} : ${c('tile_buff')}) * (0.62 + 0.4 * tone);
        roof = mix(ground * 0.45, roof, smoothstep(0.8, 2.2 + px, min(rim.x, rim.y)));
        roof = mix(roof, ${c('tile_red', 0.66)} * (0.85 + 0.3 * romeNoise(p * 0.03)), far);
        return mix(ground, roof, full);
      }`;
  }

  class Carpet {
    /** `plan` and the `loaded` map of ChunkStreamingSystem: what is in it stands there and needs no carpet. */
    constructor(plan, loaded) {
      this.plan = plan;
      this.loaded = loaded;
      const b = plan.bounds, S = plan.chunkSize;
      this.cols = Math.ceil((b.maxX - b.minX) / S);
      this.rows = Math.ceil((b.maxZ - b.minZ) / S);
      const w = (this.w = this.cols * PER), hh = this.rows * PER, d = S / PER;
      this.built = new Uint8Array(w * hh); // how much of the ground there is roofs
      const share = { central: 215, dense: 215, ordinary: 200, industrial: 170, patrician: 150, monumental: 120, outskirts: 120, sparse: 80 };
      for (const r of plan.monumentsOnly ? [] : plan.records('neighbourhoods')) {
        const ring = r.polygon;
        if (!Array.isArray(ring) || ring.length < 3) continue;
        const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), v = share[r.density] || 180;
        const cell = (at, from, most) => Math.min(most - 1, Math.max(0, Math.floor((at - from) / d)));
        for (let j = cell(Math.min(...zs), b.minZ, hh); j <= cell(Math.max(...zs), b.minZ, hh); j++) {
          for (let i = cell(Math.min(...xs), b.minX, w); i <= cell(Math.max(...xs), b.minX, w); i++) {
            if (Rome.geom.pointInRing(b.minX + (i + 0.5) * d, b.minZ + (j + 0.5) * d, ring)) this.built[j * w + i] = v;
          }
        }
      }
      this.bytes = new Uint8Array(w * hh);
      const map = (this.map = new THREE.DataTexture(this.bytes, w, hh, THREE.RedFormat, THREE.UnsignedByteType));
      map.magFilter = map.minFilter = THREE.LinearFilter;
      map.unpackAlignment = 1;
      carpet.uCarpet.value = map;
      carpet.uCarpetBox.value.set(b.minX, b.minZ, 1 / (w * d), 1 / (hh * d));
      this.lay();
    }

    /** Lays it anew: everywhere but where a chunk is loaded. */
    lay() {
      const { cols, rows, w, built, bytes } = this;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const key = c + ',' + r, there = this.loaded.has(key) || !this.plan.chunks.has(key);
          for (let j = r * PER; j < (r + 1) * PER; j++) for (let i = c * PER; i < (c + 1) * PER; i++) bytes[j * w + i] = there ? 0 : built[j * w + i];
        }
      }
      this.map.needsUpdate = true;
    }
  }

  Rome.country = { settings, uniforms, glsl, land, build, coast, Carpet, carpet, carpetGlsl };
})(window.Rome);
