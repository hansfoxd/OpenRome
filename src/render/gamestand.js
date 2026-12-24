/**
 * The stand at the way in to a game (ecs/systems/entrances.js): a round post on a stone foot, with the medallion of the game
 * (render/emblems.js) on top. One unit is one metre, the foot at the origin, the medallion to the south (+z).
 */
(function (Rome) {
  'use strict';

  const TALL = 2.7, R = 0.48; // m: the whole stand, and the medallion from its middle to its edge
  const UNDER = TALL - 2 * R; // m up to the lower edge of the medallion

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

  Rome.gameStand = { make, TALL, R, UNDER };
})(window.Rome);
