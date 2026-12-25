/**
 * The handles that move and turn a thing in the edit modes: a red and a blue arrow along its two directions, a white
 * disc in the middle that moves it freely over the ground, and a green ring round it that turns it. They keep their size
 * on the screen and show through anything.
 *
 * `create()` gives { group, place(at, hot) }; `at` is { x, y, z, angle, scale, ring }: the middle, the turn of the red
 * arrow from east towards south in radians, the metres that one unit of the handles measures, and whether the ring is
 * shown. `hit(at, px, toScreen)` says which part the pixel `px` is on: 'x', 'z', 'free', 'ring' or null.
 */
(function (Rome) {
  'use strict';

  const RADIUS = 0.8; // of the ring, in units
  const TIP = 1.25; // how far the arrows reach
  const INNER = 0.16; // where they start: outside the disc
  const SIDES = 48;
  const PIXELS = 105; // one unit on the screen
  const NEAR = 9; // px from an arrow or the ring that still take it
  const DISC = 14; // px round the middle
  const KNOB = 17; // px round a footprint's knob

  function material(color) {
    return new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, fog: false, toneMapped: false, transparent: true, side: THREE.DoubleSide });
  }

  function create() {
    const P = Rome.palette;
    const group = new THREE.Group();
    group.userData.overlay = group.userData.noFarShadow = true;
    const parts = {};
    const add = (name, color, geometries) => {
      const mat = material(color);
      parts[name] = { mat, color, meshes: geometries.map((g) => {
        const m = new THREE.Mesh(g, mat);
        m.userData.castShadow = false;
        m.frustumCulled = false;
        m.renderOrder = name === 'ring' ? 1001 : 1002;
        group.add(m);
        return m;
      }) };
    };
    const arrow = (turn) => [
      new THREE.CylinderGeometry(0.018, 0.018, TIP - 0.2 - INNER, 8).translate(0, (TIP - 0.2 + INNER) / 2, 0),
      new THREE.ConeGeometry(0.065, 0.2, 12).translate(0, TIP - 0.1, 0),
    ].map((g) => g.rotateZ(-Math.PI / 2).rotateY(turn));
    add('ring', P.gizmoRing, [new THREE.TorusGeometry(RADIUS, 0.016, 6, SIDES).rotateX(Math.PI / 2)]);
    add('x', P.gizmoX, arrow(0));
    add('z', P.gizmoZ, arrow(-Math.PI / 2));
    add('free', P.roadHandle, [new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20)]);
    return {
      group,
      place(at, hot) {
        group.visible = !!at;
        if (!at) return;
        group.position.set(at.x, at.y, at.z);
        group.rotation.set(0, -at.angle, 0);
        group.scale.setScalar(at.scale);
        group.updateMatrix();
        group.updateMatrixWorld(true);
        for (const name of Object.keys(parts)) parts[name].mat.color.setHex(name === hot ? P.roadHandleHot : parts[name].color);
        for (const m of parts.ring.meshes) m.visible = at.ring;
      },
    };
  }

  /** Distance in pixels from `p` to the segment a-b; Infinity if either end is behind the camera. */
  function off(p, a, b) {
    return a && b ? Rome.geom.distToSegment(p[0], p[1], a, b).d : Infinity;
  }

  function hit(at, px, toScreen) {
    const c = Math.cos(at.angle), s = Math.sin(at.angle);
    const point = (u, w) => toScreen(at.x + (c * u - s * w) * at.scale, at.y, at.z + (s * u + c * w) * at.scale);
    const mid = point(0, 0);
    if (mid && Math.hypot(mid[0] - px[0], mid[1] - px[1]) <= DISC) return 'free';
    const dx = off(px, point(INNER, 0), point(TIP, 0)), dz = off(px, point(0, INNER), point(0, TIP));
    if (Math.min(dx, dz) <= NEAR) return dx <= dz ? 'x' : 'z';
    if (!at.ring) return null;
    let last = point(RADIUS, 0), best = Infinity;
    for (let i = 1; i <= SIDES; i++) {
      const a = (i / SIDES) * Math.PI * 2, q = point(Math.cos(a) * RADIUS, Math.sin(a) * RADIUS);
      best = Math.min(best, off(px, last, q));
      last = q;
    }
    return best <= NEAR ? 'ring' : null;
  }

  /**
   * The mark round a prop's foot: a ring with a pointer to its front (heading 0 looks north, to -Z).
   * `place(at, color)`; `at` is { x, y, z, r, heading, knob }, r the radius in metres, or null for none. With `knob`,
   * the metres that a knob's radius measures, the ring can be taken hold of (`grip`): the knob stands before the front.
   */
  function footprint() {
    const group = new THREE.Group(), mat = material(Rome.palette.roadHandle);
    group.userData.overlay = group.userData.noFarShadow = true;
    const nose = new THREE.BufferGeometry();
    nose.setAttribute('position', new THREE.Float32BufferAttribute([-0.22, 0, -1.12, 0.22, 0, -1.12, 0, 0, -1.5], 3));
    for (const g of [new THREE.RingGeometry(1, 1.07, SIDES).rotateX(-Math.PI / 2), nose]) {
      const m = new THREE.Mesh(g, mat);
      m.userData.castShadow = false;
      m.frustumCulled = false;
      m.renderOrder = 1000;
      group.add(m);
    }
    const nail = group.children[1], dark = material(Rome.palette.roadHandle), knob = new THREE.Group();
    const tip = new THREE.BufferGeometry();
    tip.setAttribute('position', new THREE.Float32BufferAttribute([-0.62, 0, -1.2, 0.62, 0, -1.2, 0, 0, -2.1], 3));
    for (const [g, mat2, order] of [[new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), mat, 1001], [new THREE.CircleGeometry(0.45, 20).rotateX(-Math.PI / 2), dark, 1002], [tip, mat, 1001]]) {
      const m = new THREE.Mesh(g, mat2);
      m.userData.castShadow = false;
      m.frustumCulled = false;
      m.renderOrder = order;
      knob.add(m);
    }
    group.add(knob);
    group.visible = false;
    return {
      group,
      place(at, color) {
        group.visible = !!at;
        if (!at) return;
        mat.color.setHex(color);
        group.position.set(at.x, at.y + 0.04, at.z);
        group.rotation.set(0, (-at.heading * Math.PI) / 180, 0);
        group.scale.setScalar(at.r);
        nail.visible = !at.knob;
        knob.visible = !!at.knob;
        if (at.knob) {
          knob.scale.setScalar(at.knob / at.r);
          knob.position.z = -knobAt(at) / at.r;
        }
        group.updateMatrix();
        group.updateMatrixWorld(true);
      },
    };
  }

  /** m from the middle of a footprint to the middle of its knob: just outside the ring. */
  const knobAt = (at) => at.r * 1.07 + at.knob;

  /**
   * What of a footprint the pixel `px` is on: { part: 'knob', 'ring' or null, bearing: degrees from north of the place on the
   * ring that is nearest, inside: it is within the ring }.
   */
  function grip(at, px, toScreen) {
    const place = (deg, m) => { const a = (deg * Math.PI) / 180; return toScreen(at.x + Math.sin(a) * m, at.y, at.z - Math.cos(a) * m); };
    const pts = [];
    let best = Infinity, bearing = 0;
    for (let i = 0; i <= SIDES; i++) {
      const deg = (i / SIDES) * 360, q = place(deg, at.r * 1.035);
      if (q) pts.push(q);
      const d = i ? off(px, pts[pts.length - 2], q) : Infinity;
      if (d < best) { best = d; bearing = deg - 180 / SIDES; }
    }
    const k = at.knob ? place(at.heading, knobAt(at)) : null, inside = pts.length > SIDES && Rome.geom.pointInRing(px[0], px[1], pts);
    if (k && Math.hypot(k[0] - px[0], k[1] - px[1]) <= KNOB) return { part: 'knob', bearing: at.heading, inside };
    return { part: at.knob && best <= NEAR ? 'ring' : null, bearing, inside };
  }

  Rome.gizmo = { create, hit, footprint, grip, PIXELS };
})(window.Rome);
