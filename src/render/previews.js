/**
 * Previews: the small pictures beside the choices in the builder's lists (ui/editpanel.js), drawn from the game's own
 * shapes and textures, so a new prop, model or paving has one without any further work. A picture is asked for with
 *   { prop, look }      a kind of plan/propkinds.js; look: the clothes of a person
 *   { model, part }     a model of data/models, or one part of a kit
 *   { fence }           a kind of plan/fencekinds.js
 *   { statue }          a type of world/statues.js
 *   { surface }         a palette key, seen from above
 *   { road, paving }    a piece of road of that kind
 * Nothing is drawn before a list with the picture in it is on the screen. Then the game's own renderer draws it once, a
 * few at a time between two frames, and the picture is kept as an image of about 3 KB; the geometry is thrown away. The
 * material is simple and lit the same at every hour.
 */
(function (Rome) {
  'use strict';

  const SIZE = 128; // px of a picture; shown at half that
  const AT_ONCE = 6; // pictures drawn together
  const BUDGET = 8; // ms of building shapes for one draw, after which it takes no more
  const VIEW = new THREE.Vector3(0.62, 0.55, -1).normalize(); // from where a thing is seen: its front is to -Z
  const MOST = 30000; // triangles of a model; the far one is drawn of a larger
  const ACROSS = 2.6; // m of a surface that is shown
  const ROAD_WIDTH = { via_monumentalis: 11, via_publica: 7.5 }; // m in the picture; the others as they are drawn new
  /** What the pavings of the plan are laid with (world/roads.js, world/massing.js), as palette keys. */
  const PAVED = {
    munita_basalt: 'basalt_street', munita_slab: 'travertine', glareata: 'gravel', terrena: 'ground',
    travertine: 'travertine_paving', marble: 'marble', basalt: 'basalt_street', gravel: 'gravel', sand: 'openSpace',
  };
  const GRADE = [0.27, 0.27, 0.27];
  const UP = [0, 1, 0];

  const surfaces = {};
  function surf(key) {
    if (surfaces[key]) return surfaces[key];
    const c = new THREE.Color(Rome.palette[key]);
    const s = surfaces[key] = [c.r, c.g, c.b];
    s.tex = Rome.textures.of(key);
    return s;
  }

  const VERTEX = `
    attribute vec3 aTex; attribute float aAo; attribute vec3 color;
    varying vec3 vPos; varying vec3 vColor; varying vec2 vUvs; flat varying float vLayer; varying float vAo;
    void main() {
      vPos = position; vColor = color; vUvs = aTex.xy; vLayer = floor(aTex.z + 0.01); vAo = aAo;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`;
  const FRAGMENT = `
    precision highp sampler2DArray;
    uniform sampler2DArray uAtlas; uniform float uFlat;
    varying vec3 vPos; varying vec3 vColor; varying vec2 vUvs; flat varying float vLayer; varying float vAo;
    void main() {
      vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
      vec3 c = vColor;
      vec3 t = texture(uAtlas, vec3(vUvs, max(vLayer, 0.0))).rgb;
      if (vLayer > -0.5) c *= t * (vLayer == ${Rome.textures.layerOf('brick').toFixed(1)} ? 4.0 : 2.0); // painted bricks: see romeBricks (render/textures.js)
      float sun = max(dot(n, normalize(vec3(0.9, 1.3, -0.55))), 0.0);
      c *= mix((0.42 + 0.2 * n.y + 0.95 * sun) * mix(0.55, 1.0, vAo), 1.05, uFlat);
      gl_FragColor = vec4(pow(min(c, vec3(1.0)), vec3(1.0 / 2.2)), 1.0);
    }`;

  // ---------------------------------------------------------------- the shapes: each into a MeshBuilder

  const trianglesOf = (parts) => parts.reduce((n, p) => n + p.indices.length / 3, 0);

  function addParts(mb, parts) {
    for (const part of parts) {
      const base = surf(part.key), p = part.positions, ix = part.indices, ao = part.ao;
      const v = (k) => { const i = ix[k] * 3; return [p[i], p[i + 1], p[i + 2], ao ? ao[k] / 255 : 1]; };
      for (let k = 0; k < ix.length; k += 3) mb.raw(v(k), v(k + 1), v(k + 2), base, GRADE);
    }
  }

  /** A flat piece from (x0, z0) to (x1, z1) at height y, and its edges down to the ground if it is raised. */
  function slab(mb, x0, x1, z0, z1, y, key) {
    const base = surf(key), quad = (a, b, c, d, n) => { mb.tri(a, b, c, n[0], n[1], n[2], base, GRADE); mb.tri(a, c, d, n[0], n[1], n[2], base, GRADE); };
    quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], UP);
    if (y < 0.05) return;
    for (const [x, n] of [[x0, -1], [x1, 1]]) quad([x, 0, z0], [x, 0, z1], [x, y, z1], [x, y, z0], [n, 0, 0]);
    for (const [z, n] of [[z0, -1], [z1, 1]]) quad([x0, 0, z], [x1, 0, z], [x1, y, z], [x0, y, z], [0, 0, n]);
  }

  function road(mb, kind, paving) {
    const k = Rome.roadkinds.of(kind), w = ROAD_WIDTH[kind] || k.width, half = w / 2, foot = k.footway(w), z = half + 1.2;
    if (k.unseen) { // the square's slabs, and the way over them as the builder marks it
      slab(mb, -half - 1.2, half + 1.2, -z, z, 0, 'travertine_paving');
      for (let i = 0; i < 3; i++) slab(mb, -0.3, 0.3, -z + (i * 2 + 0.6) * (z / 3), -z + (i * 2 + 1.6) * (z / 3), 0.04, 'roadHandleHot');
      return;
    }
    if (k.draw.worn) { // two ruts in the field, in pieces of uneven width: the ground itself shows them in the game (world/tracks.js)
      slab(mb, -half - 1.2, half + 1.2, -z, z, 0, 'field_stubble');
      for (let i = 0; i < 14; i++) for (const s of [-1, 1]) {
        const w = 0.24 + 0.1 * Math.sin(i * 2.4 + s), m = s * 0.72 + 0.07 * Math.sin(i * 0.9);
        slab(mb, m - w, m + w, -z + (i * z) / 7, -z + ((i + 1) * z) / 7, 0.02, 'trampled');
      }
      return;
    }
    const own = kind === 'footpath' ? 'footpath' : k.name === 'terrena' ? 'ground' : k.unpaved ? 'gravel' : 'basalt_street', laid = w <= k.small && (!paving || paving === 'munita_basalt') ? 'lane_basalt' : PAVED[paving] || own;
    slab(mb, -half - 1.2, half + 1.2, -z, z, 0, k.unpaved ? 'pasture' : 'trampled');
    const lane = half - foot;
    if (k.draw.steps) for (let i = 0; i < 6; i++) slab(mb, -lane, lane, -z + (i * z) / 3, -z + ((i + 1) * z) / 3, 0.06 + i * 0.22, laid);
    else slab(mb, -lane, lane, -z, z, 0.04, laid);
    if (foot) for (const s of [-1, 1]) slab(mb, Math.min(s * lane, s * half), Math.max(s * lane, s * half), -z, z, 0.32, 'travertine_paving');
  }

  function statue(mb, type, material) {
    const at = (v) => [v[0], v[1], -v[2]];
    for (const { v, n, k, flat } of Rome.statues.template(type, material).full) mb.tri(at(v[0]), at(v[1]), at(v[2]), n[0], n[1], -n[2], surf(flat || k), GRADE);
  }

  function shapeOf(spec) {
    const mb = new Rome.massing.MeshBuilder();
    if (spec.prop) Rome.propkit.draw(mb, spec.prop, spec.look);
    else if (spec.fence) Rome.fencing.sample(mb, spec.fence);
    else if (spec.model) {
      const parts = Rome.models.part(spec.model, spec.part || 'L0'), far = !spec.part && parts && trianglesOf(parts) > MOST && Rome.models.part(spec.model, 'L1');
      if (parts) addParts(mb, far || parts);
    } else if (spec.statue) statue(mb, spec.statue, spec.material || 'bronze');
    else if (spec.surface) slab(mb, 0, ACROSS, 0, ACROSS, 0, spec.surface);
    else if (spec.road) road(mb, spec.road, spec.paving);
    return mb.empty ? null : mb.build(null).geometry;
  }

  // ---------------------------------------------------------------- the pictures

  class Previews {
    constructor(renderer) {
      this.renderer = renderer;
      this.pictures = new Map(); // key -> { spec, img, state: '' | 'wanted' | 'done' | 'none' }
      this.wanted = [];
      this._used = new Set(); // keys that are in the card that is being put together
      this._busy = false;
      this._scene = null; // made with the first picture
      this._seen = new IntersectionObserver((list) => {
        for (const e of list) if (e.isIntersecting) this._want(e.target);
      });
    }

    /** A card is put together: every picture may be used in it again. */
    begin() { this._used.clear(); }

    /**
     * The <img> of `spec`: always the same element, so that a list that is built again does not flicker; a second one if
     * it is in this card already. It is filled when it is first seen.
     */
    of(spec) {
      const key = JSON.stringify(spec);
      let p = this.pictures.get(key);
      if (!p) {
        const img = new Image();
        img.className = 'ui-picture';
        img.alt = '';
        img.draggable = false;
        img.dataset.picture = key;
        this.pictures.set(key, (p = { spec, img, state: '' }));
        this._seen.observe(img);
      }
      if (!this._used.has(key)) { this._used.add(key); return p.img; }
      const second = p.img.cloneNode();
      if (p.state !== 'done') this._seen.observe(second);
      return second;
    }

    _want(img) {
      this._seen.unobserve(img);
      const p = this.pictures.get(img.dataset.picture);
      if (img !== p.img) (p.more = p.more || []).push(img);
      if (p.state) { if (p.state === 'done') this._fill(p); return; }
      p.state = 'wanted';
      this.wanted.push(p);
    }

    _fill(p) {
      for (const img of [p.img].concat(p.more || [])) img.src = p.url;
      p.more = null;
    }

    /** Draws the next few that are wanted. Called between two frames of the game while the builder is open (main.js). */
    work() {
      if (this._busy || !this.wanted.length || !Rome.textures.ready()) return;
      const from = performance.now(), batch = [];
      while (this.wanted.length && batch.length < AT_ONCE && (!batch.length || performance.now() - from < BUDGET)) {
        const p = this.wanted.shift(), geometry = shapeOf(p.spec);
        if (geometry) batch.push({ p, geometry }); else p.state = 'none';
      }
      if (batch.length) this._draw(batch);
    }

    _setup() {
      const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uAtlas: { value: Rome.textures.atlas(this.renderer) }, uFlat: { value: 0 } } });
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
      mesh.frustumCulled = false;
      this._scene = new THREE.Scene();
      this._scene.add(mesh);
      this._mesh = mesh;
      this._camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
      this._target = new THREE.WebGLRenderTarget(SIZE * AT_ONCE, SIZE, { samples: 4 });
      this._canvas = document.createElement('canvas');
      this._canvas.width = this._canvas.height = SIZE;
    }

    /** Points the camera so that the whole shape fills the picture. */
    _aim(geometry, spec) {
      const cam = this._camera;
      geometry.computeBoundingBox();
      const b = geometry.boundingBox, mid = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3()).length() || 1;
      if (spec.surface) {
        cam.up.set(0, 0, -1);
        cam.position.set(mid.x, mid.y + 5, mid.z);
      } else {
        cam.up.set(0, 1, 0);
        cam.position.copy(mid).addScaledVector(VIEW, size);
      }
      cam.lookAt(mid);
      cam.updateMatrixWorld(true);
      let half = 0;
      if (spec.surface) half = ACROSS / 2;
      else {
        const v = new THREE.Vector3(), at = geometry.getAttribute('position'), box = [1e9, -1e9, 1e9, -1e9];
        for (let i = 0; i < at.count; i++) {
          v.fromBufferAttribute(at, i).applyMatrix4(cam.matrixWorldInverse);
          box[0] = Math.min(box[0], v.x); box[1] = Math.max(box[1], v.x); box[2] = Math.min(box[2], v.y); box[3] = Math.max(box[3], v.y);
        }
        half = (Math.max(box[1] - box[0], box[3] - box[2]) / 2) * 1.04 || 1;
        cam.translateX((box[0] + box[1]) / 2);
        cam.translateY((box[2] + box[3]) / 2);
        cam.updateMatrixWorld(true);
      }
      cam.left = cam.bottom = -half;
      cam.right = cam.top = half;
      cam.near = 0.01;
      cam.far = size * 2 + 10;
      cam.updateProjectionMatrix();
    }

    _draw(batch) {
      if (!this._scene) this._setup();
      const r = this.renderer, t = this._target, mesh = this._mesh;
      const old = { target: r.getRenderTarget(), color: r.getClearColor(new THREE.Color()), alpha: r.getClearAlpha(), auto: r.autoClear };
      r.autoClear = false;
      r.setClearColor(0x000000, 0);
      t.viewport.set(0, 0, t.width, SIZE);
      r.setRenderTarget(t);
      r.clear();
      const empty = mesh.geometry;
      batch.forEach(({ p, geometry }, i) => {
        this._aim(geometry, p.spec);
        mesh.geometry = geometry;
        mesh.material.uniforms.uFlat.value = p.spec.surface ? 1 : 0;
        mesh.material.uniformsNeedUpdate = true;
        t.viewport.set(i * SIZE, 0, SIZE, SIZE);
        r.setRenderTarget(t);
        r.render(this._scene, this._camera);
        geometry.dispose();
      });
      mesh.geometry = empty;
      r.setRenderTarget(old.target);
      r.setClearColor(old.color, old.alpha);
      r.autoClear = old.auto;
      this._busy = true;
      const w = SIZE * batch.length, bytes = new Uint8Array(w * SIZE * 4);
      r.readRenderTargetPixelsAsync(t, 0, 0, w, SIZE, bytes).then(() => {
        batch.forEach(({ p }, i) => this._keep(p, bytes, i * SIZE, w));
      }).catch(() => { for (const { p } of batch) p.state = 'none'; }).then(() => { this._busy = false; });
    }

    /** Turns the square of `bytes` that starts at column `x0` into the picture. */
    _keep(p, bytes, x0, w) {
      const ctx = this._canvas.getContext('2d', { willReadFrequently: true }), out = ctx.createImageData(SIZE, SIZE), d = out.data;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const s = ((SIZE - 1 - y) * w + x0 + x) * 4, o = (y * SIZE + x) * 4, a = bytes[s + 3] / 255; // rows come from the bottom up
        for (let k = 0; k < 3; k++) d[o + k] = a ? bytes[s + k] / a : 0;
        d[o + 3] = bytes[s + 3];
      }
      ctx.putImageData(out, 0, 0);
      p.url = this._canvas.toDataURL('image/webp', 0.85);
      p.state = 'done';
      this._fill(p);
    }
  }

  /** The fields of a record whose values have a look: 'kind.field' -> what to draw for a value. */
  const FIELDS = {
    'landmarks.modelId': (v) => ({ model: v }),
    'statues.statueType': (v, rec) => ({ statue: v, material: rec.material || 'bronze' }),
    'streets.kind': (v) => ({ road: v }),
    'streets.paving': (v) => ({ surface: PAVED[v] }),
    'fences.kind': (v) => ({ fence: v }),
    'footprints.paving': (v) => ({ surface: PAVED[v] }),
  };
  const fieldPicture = (kind, key) => FIELDS[kind + '.' + key] || null;

  Rome.Previews = Previews;
  Rome.fieldPicture = fieldPicture;
  Rome.PAVED = PAVED;
})(window.Rome);
