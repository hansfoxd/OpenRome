/**
 * The look of the lost coins: the two faces, drawn once each on a canvas, for the coin in the city
 * (ecs/systems/coins.js) and for the list (ui/coins.js), and the coin itself with its glint. A head is one outline that `look` of the
 * record bends: `nose` and `jowl` in px of 256, and the hair ('short', 'curls' or 'bald').
 */
(function (Rome) {
  'use strict';

  const N = 256, M = N / 2; // px
  const RADIUS = 0.17, THICK = 0.035; // m: some seventeen times a real one, or nobody would find it
  const css = (hex, k) => { const c = new THREE.Color(hex).multiplyScalar(k); return '#' + c.getHexString(); };

  function blank() {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), gold = Rome.palette.travelGold;
    cv.width = cv.height = N;
    const field = g.createRadialGradient(M * 0.75, M * 0.65, 10, M, M, M);
    field.addColorStop(0, css(gold, 0.95)); field.addColorStop(1, css(gold, 0.62));
    g.fillStyle = field;
    g.beginPath(); g.arc(M, M, M - 1, 0, 7); g.fill();
    g.strokeStyle = css(gold, 1.1); g.lineWidth = 7;
    g.beginPath(); g.arc(M, M, M - 5, 0, 7); g.stroke();
    g.fillStyle = css(gold, 1); // the ring of dots
    for (let i = 0; i < 64; i++) { const a = (i * Math.PI) / 32; g.beginPath(); g.arc(M + Math.cos(a) * (M - 15), M + Math.sin(a) * (M - 15), 2.6, 0, 7); g.fill(); }
    return { cv, g, gold };
  }

  /** Draws `shape(g)` raised from the field: a shadow at one side, a light at the other. */
  function raised(g, gold, shape) {
    for (const [d, k] of [[3, 0.32], [-2, 1.25], [0, 0.98]]) {
      g.save(); g.translate(d, d); g.fillStyle = g.strokeStyle = css(gold, k); shape(g); g.restore();
    }
  }

  /** Words round the edge, from the lower left over the top to the lower right. */
  function legend(g, gold, text) {
    const step = Math.min(0.2, 4.5 / text.length);
    g.font = '700 25px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    raised(g, gold, () => [...text].forEach((c, i) => {
      const a = (i - (text.length - 1) / 2) * step;
      g.save(); g.translate(M + Math.sin(a) * 98, M - Math.cos(a) * 98); g.rotate(a); g.fillText(c, 0, 0); g.restore();
    }));
  }

  function leaf(g, x, y, turn, long) {
    g.save(); g.translate(x, y); g.rotate(turn);
    g.beginPath(); g.ellipse(long / 2, 0, long / 2, long / 5, 0, 0, 7); g.fill();
    g.restore();
  }

  function head(g, { nose = 0, jowl = 0, hair = 'short' }) {
    g.beginPath();
    g.moveTo(92, 212);
    g.quadraticCurveTo(100, 188, 92, 166); // the nape
    g.quadraticCurveTo(72, 142, 76, 112);
    g.quadraticCurveTo(82, 72, 124, 66); // the crown
    g.quadraticCurveTo(156, 66, 163, 92);
    g.lineTo(167, 106); // the brow
    g.lineTo(165, 111);
    g.quadraticCurveTo(178 + nose * 0.6, 120 - nose * 0.4, 181 + nose * 0.5, 132 + nose * 0.3); // the nose
    g.lineTo(170, 137);
    g.lineTo(174, 145); g.lineTo(168, 148); g.lineTo(172, 154); // the lips
    g.lineTo(167, 160);
    g.quadraticCurveTo(176, 170, 164, 176); // the chin
    g.quadraticCurveTo(152, 180 + jowl, 143, 180 + jowl);
    g.quadraticCurveTo(142, 196, 152, 212);
    g.quadraticCurveTo(122, 224, 92, 212);
    g.fill();
    if (hair === 'curls') for (let i = 0; i < 13; i++) { const a = -0.35 - i * 0.24; g.beginPath(); g.arc(122 + Math.cos(a) * 47, 112 + Math.sin(a) * 46, 8, 0, 7); g.fill(); }
  }

  /** What is cut into the head: the eye, the ear, the mouth and the hair. */
  function cut(g, gold, { hair = 'short' }) {
    g.strokeStyle = css(gold, 0.4); g.lineWidth = 2.6; g.lineCap = 'round';
    const line = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); };
    line(146, 107, 156, 101, 165, 106); line(149, 114, 156, 110, 160, 115); line(150, 117, 155, 118, 160, 115);
    line(168, 148, 162, 150, 157, 149);
    line(118, 122, 104, 118, 108, 134); line(108, 134, 112, 144, 118, 134);
    if (hair === 'bald') { for (const y of [128, 138, 148]) line(82, y, 90, y + 5, 97, y + 2); return; }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7 - r; i++) {
      const a = -0.75 - i * 0.36 - r * 0.1, d = 42 - r * 12, x = 122 + Math.cos(a) * d, y = 114 + Math.sin(a) * d;
      line(x, y, x + 1, y - 7, x + 8, y - 5);
    }
  }

  const drawn = new Map();
  /** The face of a coin with the head of its emperor, as a canvas. */
  function face(rec) {
    let cv = drawn.get(rec.id);
    if (cv) return cv;
    const b = blank(), g = b.g;
    cv = b.cv;
    raised(g, b.gold, () => head(g, rec.look));
    cut(g, b.gold, rec.look);
    raised(g, b.gold, () => { // the laurel, and its ribbon at the nape
      for (let i = 0; i < 8; i++) { const u = i / 7, x = 160 - u * 78, y = 88 + u * 32 - Math.sin(u * Math.PI) * 9; for (const s of [-1, 1]) leaf(g, x, y, -0.35 + s * 0.55, 17); }
      leaf(g, 82, 124, 2.1, 30); leaf(g, 82, 124, 1.6, 34);
    });
    legend(g, b.gold, rec.legend);
    drawn.set(rec.id, cv);
    return cv;
  }

  /** The other side, the same for all: SPQR in a wreath of oak. */
  function reverse() {
    const { cv, g, gold } = blank();
    raised(g, gold, () => {
      for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const a = Math.PI / 2 - s * (0.12 + i * 0.27), x = M + Math.cos(a) * 82, y = M + Math.sin(a) * 82; for (const k of [-0.6, 0.6]) leaf(g, x, y, a - s * (Math.PI / 2 + k), 26); }
      g.font = '700 46px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('S\u00b7P', M, M - 22); g.fillText('Q\u00b7R', M, M + 26);
    });
    return cv;
  }

  /** A star of light with four points. */
  function star() {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), n = 64;
    cv.width = cv.height = n;
    g.translate(n / 2, n / 2);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, n / 5);
    glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow; g.fillRect(-n / 2, -n / 2, n, n);
    g.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -n / 2); g.lineTo(2.2, 0); g.lineTo(-2.2, 0); g.fill(); }
    return cv;
  }

  function texture(cv) {
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }

  /** The one coin that is drawn in the city: { group, show(rec), light(k), glint(opacity, size) }. */
  function make() {
    const plain = (fields) => new THREE.MeshBasicMaterial(Object.assign({ toneMapped: false }, fields));
    const group = new THREE.Group(), maps = new Map(), disc = new THREE.CircleGeometry(RADIUS, 32);
    const front = new THREE.Mesh(disc, plain({ map: null })), back = new THREE.Mesh(disc, plain({ map: texture(reverse()) }));
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS, RADIUS, THICK, 32, 1, true), plain({ color: Rome.palette.travelGold }));
    front.position.z = THICK / 2;
    back.position.z = -THICK / 2; back.rotation.y = Math.PI;
    rim.rotation.x = Math.PI / 2;
    const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(star()), transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    group.add(front, back, rim, spark);
    group.traverse((o) => { o.raycast = () => {}; o.userData.castShadow = false; }); // never what the crosshair is aimed at
    Object.assign(group.userData, { overlay: true, noFarShadow: true });
    const edge = new THREE.Color(Rome.palette.travelGold);
    return {
      group,
      show(rec) {
        if (!maps.has(rec.id)) maps.set(rec.id, texture(face(rec)));
        const first = !front.material.map;
        front.material.map = maps.get(rec.id);
        if (first) front.material.needsUpdate = true;
      },
      light(k) {
        for (const m of [front, back]) m.material.color.setScalar(k);
        rim.material.color.copy(edge).multiplyScalar(k * 0.75);
      },
      glint(opacity, size) {
        spark.visible = opacity > 0.01;
        spark.material.opacity = opacity;
        spark.scale.setScalar(size);
      },
      spark,
    };
  }

  Rome.coins = { face, make };
})(window.Rome);
