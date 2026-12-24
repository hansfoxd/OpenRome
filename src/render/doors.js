/**
 * DoorField: draws the leaves of the doors near the camera (world/doors.js). Every leaf of the same
 * make and size is a copy in one instanced mesh, as the props are (render/props.js), so a door that swings costs a matrix.
 * DoorSystem (ecs/systems/doors.js) says which doors there are and how far each is open.
 */
(function (Rome) {
  'use strict';

  const X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const LOOK = { // the frame of a leaf, what fills it, and its fittings
    gilt: ['bronze_gilt', 'bronze', 'bronze_gilt'],
    bronze: ['bronze', 'bronze_dark', 'bronze'],
    grille: ['bronze_dark', 'bronze_dark', 'bronze'],
    timber: ['timber', 'wood_weathered', 'cartIron'],
    garden: ['wood_weathered', 'timber', 'cartIron'],
  };

  /** A leaf `len` by `h` and `t` thick, hung at x 0, its foot at y 0, the same from both sides. */
  const MAKE = {
    /** Cast panels between a frame, bosses on the rails, a ring to pull. */
    bronze(s, len, h, t, [frame, fill, trim]) {
      const x0 = -t / 2, w = len - x0, sw = Math.min(0.2, w * 0.14), rows = Math.max(2, Math.min(6, Math.round(h / 1.7))), rh = sw * 0.95, box = boxes(s);
      box(x0 + 0.01, len - 0.01, 0.01, h - 0.01, t * 0.5, fill);
      box(x0, x0 + sw, 0, h, t, frame); box(len - sw, len, 0, h, t, frame);
      const step = (h - rh) / rows;
      for (let i = 0; i <= rows; i++) {
        const y = i * step;
        box(x0 + sw, len - sw, y, y + rh, t * 0.96, frame);
        for (const u of [0.18, 0.5, 0.82]) { const x = x0 + w * u, k = sw * 0.2; box(x - k, x + k, y + rh / 2 - k, y + rh / 2 + k, t + 0.05, trim); }
        if (i < rows) box(x0 + sw * 1.6, len - sw * 1.6, y + rh + sw * 0.6, y + step - sw * 0.6, t * 0.76, frame);
      }
      ring(s, len - sw / 2 - 0.02, 1.25, t, 0.11, trim);
    },
    timber(s, len, h, t, [a, b, iron]) {
      const x0 = -t / 2, w = len - x0, n = Math.max(2, Math.round(w / 0.27)), box = boxes(s);
      box(x0 + 0.01, len - 0.01, 0.02, h - 0.02, t * 0.6, b);
      for (let i = 0; i < n; i++) box(x0 + (w * i) / n + 0.006, x0 + (w * (i + 1)) / n - 0.006, 0, h - 0.004 * (i % 3), t * (0.9 + 0.06 * (i % 2)), i % 3 === 1 ? b : a);
      for (let i = 0, k = h > 3.6 ? 4 : 3; i < k; i++) {
        const y = 0.3 + ((h - 0.7) * i) / (k - 1);
        box(x0 + 0.01, len - 0.05, y, y + 0.09, t + 0.025, iron);
        for (let j = 0; j < n; j++) { const x = x0 + (w * (j + 0.5)) / n; box(x - 0.022, x + 0.022, y + 0.023, y + 0.067, t + 0.06, iron); }
      }
      ring(s, len - 0.14, 1.15, t, 0.075, iron);
    },
    /** Bars from top to bottom: one can look through it. */
    grille(s, len, h, t, [frame, , trim]) {
      const x0 = -t / 2, w = len - x0, n = Math.max(3, Math.round(w / 0.17)), box = boxes(s);
      for (const x of [x0, len - t]) box(x, x + t, 0, h, t, frame);
      for (const y of [0.05, h * 0.36, h * 0.72, h - 0.16]) box(x0 + t, len - t, y, y + 0.07, t * 0.9, frame);
      for (let i = 1; i < n; i++) { const x = x0 + (w * i) / n; box(x - 0.014, x + 0.014, 0.05, h - 0.03, 0.028, frame); box(x - 0.03, x + 0.03, h * 0.54, h * 0.54 + 0.06, 0.06, trim); }
      ring(s, len - t / 2, h * 0.36 + 0.24, t, 0.07, trim);
    },
    /** Boards below, slats above. */
    garden(s, len, h, t, [frame, fill, iron]) {
      const x0 = -t / 2, w = len - x0, box = boxes(s), n = Math.max(3, Math.round(w / 0.16)), mid = h * 0.52;
      for (const x of [x0, len - 0.09]) box(x, x + 0.09, 0, h, t, frame);
      for (const y of [0.06, mid, h - 0.12]) box(x0 + 0.09, len - 0.09, y, y + 0.1, t * 0.9, frame);
      box(x0 + 0.05, len - 0.05, 0.1, mid + 0.02, t * 0.45, fill);
      for (let i = 1; i < n; i++) { const x = x0 + (w * i) / n; box(x - 0.02, x + 0.02, mid + 0.05, h - 0.05, 0.03, frame); }
      ring(s, len - 0.05, mid - 0.12, t, 0.06, iron);
    },
  };
  MAKE.gilt = MAKE.bronze;

  /** Boxes from side to side round the middle plane of the leaf. */
  const boxes = (s) => (x0, x1, y0, y1, t, key) => { if (x1 > x0 && y1 > y0) s.box((x0 + x1) / 2, y0, 0, x1 - x0, y1 - y0, t, key); };
  /** A ring that hangs on both faces of the leaf, from (x, y). */
  function ring(s, x, y, t, r, key) {
    const n = 7, at = (i, z) => { const a = (i / n) * Math.PI * 2; return [x + Math.sin(a) * r, y - r + Math.cos(a) * r, z]; };
    for (const z of [t / 2 + 0.035, -t / 2 - 0.035]) {
      for (let i = 0; i < n; i++) s.bar(at(i, z), at(i + 1, z), 0.022, key);
      s.box(x, y - 0.035, z * 0.8, 0.075, 0.075, 0.09, key);
    }
  }
  /** The fixed grating in the round of an arch, over the leaves: `r` its radius. */
  function lunette(s, r, t, frame) {
    const n = 12, at = (i, q) => { const a = (i / n) * Math.PI; return [Math.cos(a) * q, Math.sin(a) * q, 0]; };
    s.box(0, -0.02, 0, r * 2, 0.16, t * 1.2, frame);
    for (const q of [r - 0.05, r * 0.45]) for (let i = 0; i < n; i++) s.bar(at(i, q), at(i + 1, q), [0.1, 0.09], frame);
    for (let i = 1; i < n; i++) s.bar(at(i, r * 0.45), at(i, r - 0.05), 0.05, frame);
  }

  class DoorField {
    constructor(render, factories) {
      this.render = render;
      this.factories = factories;
      this.shapes = new Map(); // what they are made like -> { geometry, mesh, id (entity), cap, near: [door], put: [matrix values] }
    }

    _shape(name, draw) {
      let k = this.shapes.get(name);
      if (k) return k;
      const mb = new Rome.massing.MeshBuilder(), s = new Rome.propkit.Shaper(mb);
      s.floor = -1e9; // a leaf is not darker at its foot
      draw(s);
      k = { geometry: mb.build(null, true).geometry, mesh: null, id: 0, cap: 0, near: [], put: [] };
      this.shapes.set(name, k);
      return k;
    }

    _put(k, door, x, y, z, dx, dz) {
      X.set(dx, 0, dz); Z.set(-dz, 0, dx);
      m4.makeBasis(X, Y, Z).setPosition(x, y, z);
      m4.toArray(k.put, k.near.length * 16);
      k.near.push(door);
    }

    /** Draws `doors`: [{ d: a door of world/doors.js, open: 0 to 1 }]. Called when one came, went or moved. */
    show(doors) {
      for (const k of this.shapes.values()) k.near.length = 0;
      for (const { d, open } of doors) {
        const t = Rome.doors.thick(d), len = Rome.doors.reach(d), look = LOOK[d.style], h = d.h - 0.03;
        const k = this._shape([d.style, len.toFixed(2), h.toFixed(2)].join(' '), (s) => MAKE[d.style](s, len, h, t, look));
        for (let i = 0; i < d.leaves; i++) { const l = Rome.doors.leaf(d, i, open); this._put(k, d, l.x, l.y + 0.02, l.z, l.dx, l.dz); }
        if (d.arch) this._put(this._shape('arch ' + d.style + ' ' + d.w, (s) => lunette(s, d.w / 2, t, look[0])), d, d.x, d.y + d.h, d.z, d.ax, d.az);
      }
      for (const k of this.shapes.values()) this._fill(k);
    }

    _fill(k) {
      const n = k.near.length;
      if (!k.mesh && !n) return;
      if (n > k.cap) this._grow(k, n);
      k.mesh.instanceMatrix.array.set(k.put.length > n * 16 ? k.put.slice(0, n * 16) : k.put);
      k.mesh.count = n;
      k.mesh.visible = n > 0;
      k.mesh.boundingSphere = null;
      k.mesh.instanceMatrix.needsUpdate = true;
    }

    _grow(k, n) {
      if (k.id) this.factories.world.destroy(k.id);
      k.cap = Math.max(4, Math.ceil(n * 1.5));
      const mesh = (k.mesh = new THREE.InstancedMesh(k.geometry, this.render.propMaterial, k.cap));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false; // the copies stand all round
      mesh.userData.noFarShadow = true;
      mesh.userData.recordAt = (i) => (k.near[i] ? { kind: k.near[i].kind, id: k.near[i].rec } : null);
      k.id = this.factories.doorField(mesh);
    }
  }

  Rome.DoorField = DoorField;
})(window.Rome);
