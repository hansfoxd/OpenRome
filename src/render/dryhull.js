/**
 * DryHull: keeps the river out of the boats. The water is one level sheet that knows nothing of what floats in it, and the floor of a small boat lies at
 * its height or under it, so without this the river would be seen in the boat.
 *
 * Every open boat has a lid: a sheet over its opening, from side to side just under the rim. It is never seen. It is drawn after all solid things, and only
 * marks the pixels (in the stencil buffer) where one looks through it into the boat. The water and what lies on it (wakes, rings) come after that and leave
 * the marked pixels out. So the edge is that of the boat itself, at any distance, however it rocks and turns, and whoever sits in it hides the lid as
 * they hide the floor. The depth of the picture stays as it is, for the effects that read it (render/depthlight.js).
 *
 *   keepOut(material)     for what is water: it is not drawn where a boat is open
 *   shape(rows)           the geometry of a lid; `rows` from one end to the other: [z, half its width, height] in the boat's own frame
 *   lid(rows)             the lid as a mesh, to be put into the group of the boat (or of a geometry and a material, `lid(geometry, material)`)
 *   mark(material)        for a lid that is placed by a shader of its own (render/boats.js)
 */
(function (Rome) {
  'use strict';

  const OPEN = 1; // what is written into the stencil buffer where one looks into a boat
  const ORDER = { lid: 1, water: 2 }; // `renderOrder`: solid things have 0

  function keepOut(material) {
    return Object.assign(material, { stencilWrite: true, stencilWriteMask: 0, stencilRef: OPEN, stencilFunc: THREE.NotEqualStencilFunc });
  }

  function mark(material) {
    return Object.assign(material, { colorWrite: false, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: OPEN, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  }

  function shape(rows) {
    const g = new THREE.BufferGeometry(), pos = [], index = [];
    rows.forEach(([z, half, y], i) => {
      pos.push(-half, y, z, half, y, z);
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    });
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    return g;
  }

  /** `material`: made with `mark`; without one the lid lies where its mesh does. */
  function lid(geometry, material) {
    const mesh = new THREE.Mesh(Array.isArray(geometry) ? shape(geometry) : geometry, material || plain());
    mesh.renderOrder = ORDER.lid;
    mesh.raycast = () => {};
    mesh.userData.castShadow = false;
    mesh.userData.noFarShadow = true;
    return mesh;
  }

  let shared = null;
  const plain = () => (shared = shared || mark(new THREE.MeshBasicMaterial({ fog: false })));

  Rome.dryhull = { ORDER, keepOut, mark, shape, lid };
})(window.Rome);
