/**
 * The stand of an icon in the city, at the way in to a game (ecs/systems/entrances.js) or where a painting is seen
 * (ecs/systems/paintings.js): a round post on a stone foot, with the medallion (render/emblems.js) on top. One unit is one metre, the foot at the origin, the medallion to the south (+z).
 */
(function (Rome) {
  'use strict';

  const TALL = 2.7, R = 0.48; // m: the whole stand, and the medallion from its middle to its edge
  const UNDER = TALL - 2 * R; // m up to the lower edge of the medallion
  const MIN_PX = 32; // the medallion is never smaller on the screen: from afar the whole stand is drawn larger, its foot on the ground
  const GAIN = 1.3; // brightness of the icon before the film curve, which darkens white a little

  let shared = null;
  function parts() {
    const P = Rome.palette, lit = (colour) => new THREE.MeshLambertMaterial({ color: colour, flatShading: true });
    const at = (geometry, y, z = 0) => geometry.translate(0, y, z);
    const disc = new THREE.CylinderGeometry(R, R, 0.06, 32).rotateX(Math.PI / 2);
    return [
      [at(new THREE.BoxGeometry(0.52, 0.5, 0.52), -0.13), lit(P.travertine)], // part of it in the ground, for a slope
      [at(new THREE.BoxGeometry(0.36, 0.1, 0.36), 0.17), lit(P.travertine)],
      [at(new THREE.CylinderGeometry(0.055, 0.075, UNDER, 10), UNDER / 2 + 0.05), lit(P.travelPole)],
      [at(new THREE.CylinderGeometry(0.11, 0.085, 0.1, 10), UNDER - 0.05), lit(P.iconGold)],
      [at(disc, UNDER + R), lit(P.iconGoldDark)],
    ];
  }

  /** A new stand: `group`, and `face`, the material of the painted side, which is not lit. */
  function make(glyph) {
    shared = shared || parts();
    const group = new THREE.Group(), map = new THREE.CanvasTexture(Rome.icons.medal(glyph));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const face = new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, fog: false, toneMapped: false });
    for (const [geometry, material] of shared) group.add(new THREE.Mesh(geometry, material));
    group.add(new THREE.Mesh(new THREE.CircleGeometry(R, 40).translate(0, UNDER + R, 0.034), face));
    group.traverse((o) => { o.frustumCulled = false; o.raycast = () => {}; }); // never what the crosshair is aimed at
    group.userData.noFarShadow = true;
    return { group, face };
  }

  /** Sets a stand down with its foot at `p`, `size` times as tall as it is made, the medallion to the viewer. */
  function place({ group, face }, p, size, render) {
    const cam = render.camera, d = group.position.set(p.x, p.y, p.z).distanceTo(cam.position), post = render.post;
    group.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z);
    group.scale.setScalar(Math.max(size, (render.metresPerPixel(d) * MIN_PX) / (2 * R)));
    group.updateMatrix();
    group.updateMatrixWorld(true);
    // The post chain brightens the scene by the hour: undo that, so the icon looks the same by day and by night.
    face.color.setScalar(post ? (GAIN * 0.6) / post.finalMat.uniforms.uExposure.value : 1);
  }

  /** The lower edge of the medallion of a stand, where its button hangs, and how many metres high it is (ecs/systems/actions.js). */
  function sign({ group }) {
    const k = group.scale.y;
    return { at: [group.position.x, group.position.y + UNDER * k, group.position.z], tall: 2 * R * k };
  }

  Rome.gameStand = { make, place, sign, TALL };
})(window.Rome);
