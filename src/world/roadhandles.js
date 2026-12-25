/**
 * Edit handles: the markers the edit modes draw (ecs/systems/editsession.js). For the thing being edited: its line,
 * outline or place, a square on each control point (a post stands on it, so that it is found from far), a small square
 * halfway between two points (drag it to add a point there), and a box round a model. For a line or outline being
 * drawn: its course so far, its width, and the next stretch up to the pointer. A cyan square marks the ground under the
 * pointer. The markers keep their size on screen and show through anything.
 *
 * `all` lays a coloured band on every road, by what kind it is, for *View all roads*.
 *
 * `routes` marks the routes through squares, of which nothing is seen in the game, as a dashed band.
 *
 * `zones` is the picture of what was cleared away (plan/groundpaint.js, the layer `clearings`): stripes and an outline
 * draped over the ground, in one colour where trees and loose things went and in another, hatched both ways, where the
 * houses went too. With `colour` it is that of a layer the game keeps by itself, the clear zones of the monuments
 * (world/monumentzones.js): an outline and a faint tint, no stripes.
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;
  const mats = {};
  function material(key, make) {
    return mats[key] || (mats[key] = make());
  }
  let rimmed = null; // a square with a dark rim, which keeps it in sight on pale ground
  const rim = () => {
    if (rimmed) return rimmed;
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 32;
    g.fillStyle = '#1c1812';
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#fff';
    g.fillRect(5, 5, 22, 22);
    return (rimmed = new THREE.CanvasTexture(c));
  };
  const points = (color, size) => material('p' + color + ',' + size, () => new THREE.PointsMaterial({
    color, map: size > 7 ? rim() : null, size: size > 7 ? size + 3 : size, sizeAttenuation: false, depthTest: false, depthWrite: false, fog: false,
  }));
  const lines = (color, opacity) => material('l' + color + ',' + opacity, () => new THREE.LineBasicMaterial({
    color, depthTest: false, depthWrite: false, fog: false, transparent: true, opacity,
  }));

  /** The mark where a point would be added: a plus on a square. */
  const plus = (color = P.roadHandleHot, size = 18) => material('plus' + color + ',' + size, () => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 32;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#1c1812';
    g.fillRect(13, 5, 6, 22);
    g.fillRect(5, 13, 22, 6);
    return new THREE.PointsMaterial({ color, map: new THREE.CanvasTexture(c), size, sizeAttenuation: false, depthTest: false, depthWrite: false, fog: false });
  });

  const POST = 12; // metres a post stands above its point
  const PIECE = 4; // metres: a marker line is cut this fine, so that it lies on the ground
  const LIFT = 0.5;

  /**
   * @param state {
   *   record, kind      the thing being edited, or null
   *   points            its control points, [] for none; `closed` if they are an outline
   *   vertices          the control points can be taken hold of
   *   mids              the places halfway that add a point
   *   hot, sel          the point under the pointer, and the one that was clicked last (indexes or -1)
   *   hotMid            the halfway place under the pointer
   *   marked            further places that can be taken hold of: [{ p, on, plus }], `on` if it is picked or under the pointer
   *   width             of the thing being edited, if it is shown as a band
   *   draft             { points, closed, width, next } of what is being drawn, or null; `next` is where the pointer adds
   *   adds              where a right click would add a point: [x, z] or null
   *   cursor            [x, z] or null
   * }
   * @returns a THREE.Group, to be given to a Renderable
   */
  function build(terrain, state) {
    const group = new THREE.Group();
    group.userData.overlay = group.userData.noFarShadow = true;
    const put = (mat, positions, Kind) => {
      if (!positions.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const o = new Kind(g, mat);
      o.frustumCulled = false;
      o.renderOrder = 1000;
      group.add(o);
    };
    const at = (x, z, up) => [x, terrain.heightAt(x, z) + up, z];
    const along = (path, out) => {
      for (let i = 0; i < path.length - 1; i++) {
        const p = path[i], q = path[i + 1];
        const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / PIECE));
        for (let k = 0; k < n; k++) {
          const u = k / n, v = (k + 1) / n;
          out.push(...at(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, LIFT), ...at(p[0] + (q[0] - p[0]) * v, p[1] + (q[1] - p[1]) * v, LIFT));
        }
      }
      return out;
    };
    const shapeOf = (pts, closed, straight) => (closed ? pts.concat([pts[0]]) : straight || pts.length < 2 ? pts : Rome.roadnet.curve(pts, 2));

    /** A line as wide as it is. */
    const strip = (path, width) => {
      put(sheet(P.roadCursor, 0.35), band(terrain, path, width, LIFT), THREE.Mesh);
      for (const side of [-1, 1]) put(lines(P.roadCursor, 0.8), along(offset(path, (side * width) / 2), []), THREE.LineSegments);
    };

    const pts = state.points || [];
    if (state.record && pts.length) {
      if (state.width && pts.length > 1) strip(shapeOf(pts, state.closed, state.straight), state.width);
      if (pts.length > 1) put(lines(P.roadLine, 0.85), along(shapeOf(pts, state.closed, state.straight), []), THREE.LineSegments);
      const box = state.kind === 'landmarks' ? modelOutline(state.record) : null;
      if (box) put(lines(P.roadLine, 0.85), along(box.concat([box[0]]), []), THREE.LineSegments);
      const normal = [], hot = [], sel = [], posts = [];
      pts.forEach((p, i) => {
        const to = i === state.hot ? hot : i === state.sel ? sel : normal;
        to.push(...at(p[0], p[1], 0.4));
        if (state.vertices || pts.length === 1) posts.push(...at(p[0], p[1], 0), ...at(p[0], p[1], POST));
      });
      put(lines(P.roadHandle, 0.85), posts, THREE.LineSegments);
      if (state.vertices) {
        put(points(P.roadHandle, 11), normal, THREE.Points);
        put(points(P.roadLine, 15), sel, THREE.Points);
        put(points(P.roadHandleHot, 18), hot, THREE.Points);
        const mids = [], midHot = [];
        (state.mids || []).forEach((m, i) => (i === state.hotMid ? midHot : mids).push(...at(m[0], m[1], 0.4)));
        put(points(P.roadLine, state.width ? 8 : 6), mids, THREE.Points);
        put(points(P.roadHandleHot, 14), midHot, THREE.Points);
        for (const on of [false, true]) put(points(on ? P.roadHandleHot : P.roadCursor, on ? 17 : 13), (state.marked || []).filter((m) => m.on === on && !m.plus).flatMap((m) => at(m.p[0], m.p[1], 0.4)), THREE.Points);
        for (const on of [false, true]) put(plus(on ? P.roadHandleHot : P.roadCursor, on ? 22 : 18), (state.marked || []).filter((m) => m.on === on && m.plus).flatMap((m) => at(m.p[0], m.p[1], 0.4)), THREE.Points);
        if (state.adds) put(plus(), at(state.adds[0], state.adds[1], 0.4), THREE.Points);
      }
    }
    const d = state.draft;
    if (d) {
      const all = d.next ? d.points.concat([d.next]) : d.points;
      if (all.length > 1) {
        const path = shapeOf(all, d.closed && all.length > 2, d.straight);
        put(lines(P.roadLine, 0.95), along(path, []), THREE.LineSegments);
        if (d.width) strip(path, d.width);
      }
      put(points(P.roadHandle, 11), d.points.flatMap((p) => at(p[0], p[1], 0.4)), THREE.Points);
    }
    if (state.cursor) put(points(P.roadCursor, d ? 12 : 7), at(state.cursor[0], state.cursor[1], 0.3), THREE.Points);
    return group;
  }

  const sheet = (color, opacity) => material('s' + color + ',' + opacity, () => new THREE.MeshBasicMaterial({
    color, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false, transparent: true, opacity,
  }));

  /** The triangles of a strip `width` m wide along `path`, `up` m over the ground. */
  function band(terrain, path, width, up) {
    const L = offset(path, width / 2), R = offset(path, -width / 2), at = (p) => [p[0], terrain.heightAt(p[0], p[1]) + up, p[1]], out = [];
    let a = at(L[0]), d = at(R[0]);
    for (let i = 1; i < path.length; i++) {
      const b = at(L[i]), c = at(R[i]);
      out.push(...a, ...b, ...c, ...a, ...c, ...d);
      a = b;
      d = c;
    }
    return out;
  }

  const laid = new WeakMap(); // road record -> its band, for as long as neither it nor the ground changes
  const ALL_STEP = 3; // m between the places of a road's band

  /** A band on every road of `records`, in the colour of its kind (`roads` of the palette), with a line that keeps it in sight from far off. */
  function all(terrain, records) {
    const group = new THREE.Group(), kinds = {};
    group.userData.overlay = group.userData.noFarShadow = true;
    for (const rec of records) {
      const key = [terrain.rev, rec.width, JSON.stringify(rec.points)].join('|');
      let own = laid.get(rec);
      if (!own || own.key !== key) {
        const path = Rome.roadnet.curve(rec.points, ALL_STEP), line = [];
        for (let i = 0; i < path.length - 1; i++) for (const p of [path[i], path[i + 1]]) line.push(p[0], terrain.heightAt(p[0], p[1]) + LIFT, p[1]);
        laid.set(rec, (own = { key, band: new Float32Array(band(terrain, path, rec.width || 4, LIFT)), line: new Float32Array(line) }));
      }
      const colour = P.roads[rec.kind || 'vicus'] || P.roads.vicus;
      (kinds[colour] || (kinds[colour] = [])).push(own);
    }
    for (const [colour, list] of Object.entries(kinds)) {
      for (const [Kind, mat, part] of [[THREE.Mesh, sheet(+colour, 0.75), 'band'], [THREE.LineSegments, lines(+colour, 0.95), 'line']]) {
        const positions = new Float32Array(list.reduce((n, o) => n + o[part].length, 0));
        let n = 0;
        for (const o of list) { positions.set(o[part], n); n += o[part].length; }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const o = new Kind(g, mat);
        o.renderOrder = 996;
        o.frustumCulled = false;
        o.raycast = () => {};
        o.userData.castShadow = false;
        group.add(o);
      }
    }
    return group;
  }

  /** `path` moved `by` metres to its left. */
  function offset(path, by) {
    return path.map((p, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] - ((b[1] - a[1]) / l) * by, p[1] + ((b[0] - a[0]) / l) * by];
    });
  }

  /** The four corners on the ground of the box round a landmark's model, or null without a model. */
  function modelOutline(rec) {
    const b = rec.modelId && Rome.modelBox(rec.modelId);
    if (!b) return null;
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
    return [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]].map(([x, z]) => [rec.position[0] + x * c - z * s, rec.position[1] + x * s + z * c]);
  }

  /** Faint marks for many things at once: `list` of { points, closed, straight }; a lone point is a square of `size` pixels. */
  function marks(terrain, list, size) {
    const group = new THREE.Group();
    group.userData.overlay = group.userData.noFarShadow = true;
    const seg = [], dots = [];
    const at = (p) => [p[0], terrain.heightAt(p[0], p[1]) + LIFT, p[1]];
    for (const { points: pts, closed, straight } of list) {
      if (pts.length === 1) { dots.push(...at(pts[0])); continue; }
      if (pts.length < 2) continue;
      const path = closed ? pts.concat([pts[0]]) : straight ? pts : Rome.roadnet.curve(pts, 2);
      for (let i = 0; i < path.length - 1; i++) {
        const p = path[i], q = path[i + 1], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 8));
        for (let k = 0; k < n; k++) {
          for (const u of [k / n, (k + 1) / n]) seg.push(...at([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]));
        }
      }
    }
    for (const [mat, positions, Kind] of [[lines(P.roadCursor, 0.45), seg, THREE.LineSegments], [points(P.roadCursor, size || 9), dots, THREE.Points]]) {
      if (!positions.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const o = new Kind(g, mat);
      o.renderOrder = 999;
      o.frustumCulled = false;
      group.add(o);
    }
    return group;
  }

  const DASH = [3, 2], BAND = 0.9; // m: a dash and the gap after it, and its width

  /** The routes through squares (`records` of kind `iter`), dashed along their middle; seen through anything. */
  function routes(terrain, records) {
    const group = new THREE.Group(), pos = [], seg = [];
    group.userData.overlay = group.userData.noFarShadow = true;
    for (const rec of records) {
      const path = Rome.roadnet.curve(rec.points, 1), L = offset(path, BAND / 2), R = offset(path, -BAND / 2);
      const at = (p) => [p[0], terrain.meshHeightAt(p[0], p[1]) + 0.3, p[1]];
      for (let i = 0; i < path.length - 1; i++) {
        if (i % (DASH[0] + DASH[1]) >= DASH[0]) continue;
        const [a, b, c, d] = [at(L[i]), at(L[i + 1]), at(R[i + 1]), at(R[i])];
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
        seg.push(...at(path[i]), ...at(path[i + 1])); // keeps it in sight from far off
      }
    }
    const fill = material('routes', () => new THREE.MeshBasicMaterial({ color: P.roadHandleHot, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false, transparent: true, opacity: 0.85 }));
    for (const [Kind, mat, positions] of [[THREE.Mesh, fill, pos], [THREE.LineSegments, lines(P.roadHandleHot, 0.85), seg]]) {
      if (!positions.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const o = new Kind(g, mat);
      o.renderOrder = 998;
      o.frustumCulled = false;
      o.raycast = () => {};
      o.userData.castShadow = false;
      group.add(o);
    }
    return group;
  }

  const TILE = 64, RIM = 4, WIDE = TILE + 2 * RIM; // m: a tile of the layer, and how much of its neighbours its picture has round it
  const MESH = 2; // m between the points of a tile's sheet: fine enough to lie on the drawn ground
  const ZONE_VERTEX = `
    varying vec2 vCell;
    varying vec2 vPlace;
    void main() {
      vCell = uv;
      vPlace = position.xz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`;
  // The outline is about two pixels wide and the stripes keep about 14 pixels apart, so a zone is as clear from far off.
  const ZONE_FRAGMENT = `
    uniform sampler2D uCells;
    uniform vec3 uTrees;
    uniform vec3 uHouses;
    uniform float uStrength;
    uniform float uPlain;
    varying vec2 vCell;
    varying vec2 vPlace;
    int cell(vec2 p) { return int(texelFetch(uCells, ivec2(clamp(floor(p), 0.0, ${(WIDE - 1).toFixed(1)})), 0).r * 255.0 + 0.5); }
    float stripe(float at, float apart, float soft) { return smoothstep(0.32 + soft, 0.32 - soft, abs(fract(at / apart) - 0.5) * 2.0); }
    void main() {
      int c = cell(vCell);
      if (c == 0) discard;
      float px = max(length(dFdx(vPlace)), length(dFdy(vPlace)));
      float w = clamp(px * 2.0, 0.25, ${(RIM - 0.5).toFixed(1)}), v = w * 0.7;
      bool edge = cell(vCell + vec2(w, 0.0)) != c || cell(vCell - vec2(w, 0.0)) != c || cell(vCell + vec2(0.0, w)) != c || cell(vCell - vec2(0.0, w)) != c
        || cell(vCell + vec2(v, v)) != c || cell(vCell - vec2(v, v)) != c || cell(vCell + vec2(v, -v)) != c || cell(vCell - vec2(v, -v)) != c;
      float apart = 2.0 * exp2(ceil(log2(max(1.0, px * 7.0)))), soft = clamp(px * 2.0 / apart, 0.02, 0.3);
      float s = stripe((vPlace.x + vPlace.y) * 0.7071, apart, soft);
      if (c == 2) s = max(s, stripe((vPlace.x - vPlace.y) * 0.7071, apart, soft));
      gl_FragColor = vec4(c == 2 ? uHouses : uTrees, (edge ? 0.95 : 0.14 + 0.36 * s * (1.0 - uPlain)) * uStrength);
      #include <colorspace_fragment>
    }`;

  const AT_ONCE = 24; // tiles that are laid in one frame

  /** The cleared zones of `layer`: `group` is for a Renderable, `sync(strength)` brings it up to date; `strength` up to 1. */
  function zones(terrain, layer, colour) {
    const group = new THREE.Group(), tiles = new Map(); // key -> { meshes, texture, rev }
    group.userData.overlay = group.userData.noFarShadow = true;
    const strength = { value: 1 }, faint = { value: 0.3 };
    const trees = { value: new THREE.Color(colour === undefined ? P.roadCursor : colour) }, houses = { value: new THREE.Color(P.gizmoX) };
    const make = (t) => {
      const n = TILE / MESH, pos = [], uv = [], index = [], x0 = t.col * TILE, z0 = t.row * TILE;
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const x = x0 + i * MESH, z = z0 + j * MESH;
        pos.push(x, terrain.meshHeightAt(x, z) + 0.3, z);
        uv.push(RIM + i * MESH, RIM + j * MESH);
        if (i < n && j < n) { const a = j * (n + 1) + i, b = a + n + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeBoundingSphere();
      const texture = new THREE.DataTexture(new Uint8Array(WIDE * WIDE), WIDE, WIDE, THREE.RedFormat, THREE.UnsignedByteType);
      texture.unpackAlignment = 1;
      // Drawn twice: as it lies on the ground, and faintly through whatever stands in front of it.
      const meshes = [strength, faint].map((uStrength, k) => {
        const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
          vertexShader: ZONE_VERTEX, fragmentShader: ZONE_FRAGMENT, uniforms: { uCells: { value: texture }, uTrees: trees, uHouses: houses, uStrength, uPlain: { value: colour === undefined ? 0 : 1 } },
          transparent: true, depthWrite: false, depthTest: k === 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16,
        }));
        m.renderOrder = 997 + k;
        m.userData.castShadow = false;
        m.raycast = () => {};
        group.add(m);
        return m;
      });
      return { meshes, texture, rev: -1 };
    };
    const drop = (at) => {
      at.texture.dispose();
      at.meshes[0].geometry.dispose();
      for (const m of at.meshes) { m.material.dispose(); group.remove(m); }
    };
    let seen = -1, laid = terrain.rev;
    return {
      group,
      sync(by) {
        strength.value = by;
        faint.value = by * 0.3;
        if (laid !== terrain.rev) { // the ground was shaped: the sheets are laid again
          for (const at of tiles.values()) drop(at);
          tiles.clear();
          laid = terrain.rev;
          seen = -1;
        }
        if (seen === layer.rev) return;
        seen = layer.rev;
        let made = 0;
        for (const [key, t] of layer.tiles) {
          const round = [];
          let rev = 0;
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
            const o = layer.tiles.get((t.col + i) + ',' + (t.row + j));
            if (o) { round.push([o, i, j]); rev += o.rev + 1; }
          }
          let at = tiles.get(key);
          if (at && at.rev === rev) continue;
          if (!t.cells.some(Boolean)) { if (at) { drop(at); tiles.delete(key); } continue; }
          if (!at) {
            if (made++ >= AT_ONCE) { seen = -1; break; } // the rest in the next frames
            tiles.set(key, (at = make(t)));
          }
          at.rev = rev;
          const data = at.texture.image.data;
          data.fill(0);
          for (const [o, i, j] of round) {
            for (let z = Math.max(0, RIM + j * TILE); z < Math.min(WIDE, RIM + (j + 1) * TILE); z++) {
              for (let x = Math.max(0, RIM + i * TILE); x < Math.min(WIDE, RIM + (i + 1) * TILE); x++) data[z * WIDE + x] = o.cells[(z - RIM - j * TILE) * TILE + x - RIM - i * TILE] & 15;
            }
          }
          at.texture.needsUpdate = true;
        }
      },
    };
  }

  Rome.roadHandles = { all, build, marks, modelOutline, routes, zones };
})(window.Rome);
