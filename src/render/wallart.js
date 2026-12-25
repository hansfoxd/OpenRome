/**
 * WallArtField: draws the pictures on the walls of shops and bars (world/wallart.js) near the camera. All of them are
 * painted once, when the game starts, on one canvas (no image files), and one mesh holds a rectangle for each picture
 * within `reach`: one draw call for the whole city. Like the letters of render/writing.js, whose field holds
 * this one, a picture is multiplied into the plaster behind it, so sun, shade, lamplight, rain and haze hold for it too.
 */
(function (Rome) {
  'use strict';

  const settings = {
    reach: 110, // m from the camera within which pictures are drawn
    fade: 80, // m where they begin to go
    step: 4, // m the camera moves before they are picked again
  };
  const SIZE = [1024, 3072], GAP = 4; // px of the texture; white between the pictures, so that a small copy takes no colour from its neighbour
  const PX = { sign: [138, 166], scene: [500, 312], shrine: [312, 312], motif: [248, 194], frieze: [570, 270], relief: [138, 138], lintel: [760, 140], plaque: [158, 124] }, UNITS = { sign: 100, scene: 160, shrine: 120, motif: 128, frieze: 190, relief: 100, lintel: 250, plaque: 100 }; // size in the texture, and width in the units it is drawn in
  const shapeOf = (e) => (e.w > 2 ? 'lintel' : e.w < 0.6 ? (e.w === e.h ? 'relief' : e.w > e.h ? 'plaque' : 'sign') : e.w === e.h ? 'shrine' : e.w > 1.85 ? 'frieze' : e.w > 1.4 ? 'scene' : 'motif');

  // ------------------------------------------------------------------ the brush
  /** A brush on canvas context `g`: colours are palette keys, `k` makes them lighter (above 1) or darker, shapes are SVG paths. */
  function brush(g) {
    const ink = (key, k = 1) => 'rgb(' + [16, 8, 0].map((s) => Math.min(255, Math.round(((Rome.palette[key] >> s) & 255) * k))).join() + ')';
    const b = {
      g, ink,
      fill(key, d, k) { g.fillStyle = ink(key, k); g.fill(new Path2D(d)); return b; },
      line(key, w, d, k) { g.strokeStyle = ink(key, k); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); return b; },
      dot(key, x, y, rx, ry, k) { g.fillStyle = ink(key, k); g.beginPath(); g.ellipse(x, y, rx, ry === undefined ? rx : ry, 0, 0, 7); g.fill(); return b; },
      box(key, x, y, w, h, k) { g.fillStyle = ink(key, k); g.fillRect(x, y, w, h); return b; },
      /** Draws `f` with its origin at (x, y), `s` times as large (sx: mirrored if below 0). */
      at(x, y, s, f, sx, turn) { g.save(); g.translate(x, y); if (turn) g.rotate(turn); g.scale(sx === undefined ? s : sx, s); f(b); g.restore(); return b; },
    };
    return b;
  }

  /** The ground and the frame of a sign: `ground` a palette key, `rim` that of the lines round it. */
  function ground(b, W, H, key, rim) {
    b.box(key, 0, 0, W, H);
    b.g.lineJoin = 'miter';
    b.g.strokeStyle = b.ink(rim); b.g.lineWidth = 5; b.g.strokeRect(2.5, 2.5, W - 5, H - 5);
    b.g.lineWidth = 1.2; b.g.strokeRect(8.5, 8.5, W - 17, H - 17);
  }

  // ------------------------------------------------------------------ people: 10 units tall, feet at the origin, looking to +x
  /**
   * o: { tunic, cloak, hair, sit, arms: [[elbow x, y, hand x, y], ...], bare, long }. Heights are negative, as on the canvas.
   */
  function person(b, o) {
    const skin = o.skin || 'skinMid', t = o.tunic || 'woolWhite', arm = (a, k) => b.line(skin, 0.62, 'M.5,-7.6L' + a[0] + ',' + a[1] + 'L' + a[2] + ',' + a[3], k);
    const arms = o.arms || [[1.3, -6.2, 2.2, -6]];
    if (arms[1]) arm(arms[1], 0.82);
    if (o.sit) {
      b.line(skin, 0.85, 'M2.2,-3.9L2.3,-.4', 0.85).line('timber', 0.5, 'M2.2,-.2L3,-.15');
      b.fill(t, 'M-1.1,-8Q0,-8.5 1,-8L1.2,-5L2.9,-4.7L2.9,-2.9L-1,-3.2Q-1.7,-5 -1.1,-8Z').fill(t, 'M-1.1,-8L-.4,-8.2L-.5,-3.2L-1,-3.2Q-1.7,-5 -1.1,-8Z', 0.75).line(t, 0.18, 'M1,-4.9L2.8,-3.8', 0.7);
    } else {
      const hem = o.long ? -0.7 : -3.3;
      b.line(skin, 0.8, 'M-.6,-3.6L-.9,-.2M.6,-3.6L.8,-.2', 0.9).line('timber', 0.45, 'M-.9,-.1L-.2,-.1M.8,-.1L1.5,-.1');
      b.fill(t, 'M-1.1,-8Q0,-8.5 1.1,-8L1.1,-5.6L1.6,' + hem + 'L-1.6,' + hem + 'L-1.1,-5.6Z').fill(t, 'M-1.1,-8L-.3,-8.2L-.5,' + hem + 'L-1.6,' + hem + 'L-1.1,-5.6Z', 0.75).line(t, 0.18, 'M-1.1,-5.5L1.1,-5.5M.5,-5.3L.8,' + (hem - 0.2), 0.65);
    }
    if (o.cloak) b.fill(o.cloak, 'M-1.3,-8.1Q-.2,-8.6 1,-7.9L-.6,-5.2L-1.2,-2.6L-2.3,-2.8Q-2,-6 -1.3,-8.1Z').line(o.cloak, 0.15, 'M-.5,-7.4L-1.6,-3', 0.65);
    b.box(skin, -0.3, -8.6, 0.6, 0.8, 0.85).dot(skin, 0.05, -9.2, 0.72, 0.85).dot(skin, 0.75, -9.1, 0.18, 0.16);
    b.fill(o.hair || 'hairDark', 'M.55,-9.75Q.1,-10.4 -.55,-9.9Q-1,-9.2 -.55,-8.6L-.3,-9.1L-.1,-9.5Z');
    b.dot('painted_black', 0.4, -9.3, 0.09);
    arm(arms[0]);
  }
  const stool = (b, x, y, s) => b.box('timber', x - 1.3 * s, y - 3.1 * s, 2.6 * s, 0.5 * s).line('timber', 0.35 * s, 'M' + (x - s) + ',' + (y - 2.8 * s) + 'V' + y + 'M' + (x + s) + ',' + (y - 2.8 * s) + 'V' + y, 0.8);
  const cup = (b) => b.fill('terracotta', 'M-1,-1.6H1Q1,-.4 .3,-.3L.5,0H-.5L-.3,-.3Q-1,-.4 -1,-1.6Z');
  const flagon = (b) => b.fill('terracotta', 'M-.5,-4.2H.5L.4,-3.2Q1.5,-2.4 1.2,-1L.6,0H-.6L-1.2,-1Q-1.5,-2.4 -.4,-3.2Z').line('terracotta', 0.35, 'M.5,-4Q1.9,-3.6 1.1,-2.3', 0.8);
  const jar = (b) => b.fill('terracotta', 'M-.9,-10H.9L.8,-8Q2.6,-7 2.3,-4.6Q1.8,-1.6 .3,0H-.3Q-1.8,-1.6 -2.3,-4.6Q-2.6,-7 -.8,-8Z').fill('terracotta', 'M-.9,-10H-.2L-.3,-8Q-1.5,-6.5 -1.2,-4Q-.9,-1.5 -.1,0H-.3Q-1.8,-1.6 -2.3,-4.6Q-2.6,-7 -.8,-8Z', 0.78).line('terracotta', 0.45, 'M.9,-9.6Q2.6,-9.4 1.9,-7.2M-.9,-9.6Q-2.6,-9.4 -1.9,-7.2', 0.85);
  /** A leaf or petal from the origin along +x, `l` long. */
  const leaf = (b, x, y, turn, l, key, k) => b.at(x, y, l, () => b.fill(key, 'M0,0Q.5,-.35 1,0Q.5,.35 0,0Z', k), l, turn);
  /** A ham by its hock, 10 long, hanging from the origin. */
  const ham = (b) => b.line('timber', 0.4, 'M0,0V2').fill('painted_red_faded', 'M-.6,1.6H.6L.9,4Q3.4,6 2.6,9Q0,11.4 -2.6,9Q-3.4,6 -.9,4Z').fill('stucco_white', 'M-1.9,8.1Q0,9.8 1.9,8.1Q0,10.9 -1.9,8.1Z').line('painted_red', 0.4, 'M1.2,5Q2.4,6.6 2,8.4');
  const sausage = (b) => b.line('timber', 0.3, 'M0,0V1').line('woolRust', 1.2, 'M0,1Q-2,3.5 0,6Q2,3.5 0,1').line('woolRust', 0.3, 'M-.8,2.6Q-1.2,3.5 -.7,4.6', 1.4);
  const onions = (b) => { b.line('foliage_olive', 0.4, 'M0,0V5'); for (const [x, y] of [[-0.8, 2.6], [0.8, 3.2], [-0.7, 4.4], [0.5, 5]]) b.dot('stucco_ochre', x, y, 0.85).dot('stucco_ochre', x - 0.25, y - 0.2, 0.3, 0.3, 1.2); };
  const snake = (b) => b.line('foliage_olive', 3.4, 'M0,0C8,-8 12,8 20,0C26,-6 30,4 34,-4', 0.75).line('stucco_ochre', 0.9, 'M0,.7C8,-7 12,9 20,1C26,-5 30,5 34,-3').fill('foliage_olive', 'M32,-4Q33,-8.5 38,-7Q38,-3.5 34.5,-2.5Z', 0.75).fill('painted_red', 'M33,-7L34.5,-10.5L36,-7.4Z').dot('painted_black', 35.6, -6, 0.5);

  // ------------------------------------------------------------------ the pictures
  const SIGNS = { // 100 wide, 120 tall
    mercury(b) {
      ground(b, 100, 120, 'stucco_white', 'painted_red');
      b.box('stucco_ochre', 11, 102, 78, 7);
      b.at(48, 102, 8.6, () => {
        person(b, { tunic: 'woolRust', cloak: 'painted_blue', arms: [[1.8, -6.4, 3, -6.6], [-1.5, -6.2, -2.4, -5.2]] });
        b.fill('stucco_ochre', 'M-1.3,-9.7H1.3L.7,-10.1Q0,-10.9 -.7,-10.1Z', 0.85).fill('stucco_white', 'M-.6,-10.2Q-2,-11.6 -2.3,-11Q-1.8,-10.2 -.6,-10Z', 0.85).fill('stucco_white', 'M.6,-10.2Q2,-11.6 2.3,-11Q1.8,-10.2 .6,-10Z', 0.85);
        b.fill('stucco_ochre', 'M3,-6.7Q4.4,-5.4 3.9,-4.2Q3,-3.5 2.2,-4.2Q1.7,-5.4 3,-6.7Z', 0.8).line('painted_red', 0.25, 'M2.5,-6.3H3.5');
        b.line('timber', 0.3, 'M-2.5,-2.6L-2.3,-9').line('foliage_olive', 0.35, 'M-2.4,-6.6Q-3.6,-7.4 -2.35,-8Q-1.2,-8.8 -3,-9.6M-2.4,-6.6Q-1.2,-7.2 -2.35,-8Q-3.6,-8.7 -1.8,-9.6', 0.8);
        b.fill('stucco_ochre', 'M-1,-.6L-2,-1.8L-.8,-1.2ZM.7,-.6L-.3,-1.8L.9,-1.2Z');
      });
    },
    eye(b) {
      ground(b, 100, 120, 'stucco_white', 'painted_black');
      b.fill('stucco_ochre', 'M16,62Q50,30 84,62Q50,92 16,62Z', 1.1).line('painted_black', 3, 'M16,62Q50,30 84,62Q50,92 16,62Z').dot('painted_blue', 50, 61, 15).dot('painted_black', 50, 61, 7).dot('stucco_white', 45, 56, 2.4);
      b.line('timber', 2.6, 'M76,16L55,52').fill('basalt_dark', 'M55,52L52,44L60,47Z', 0.7);
      b.at(16, 94, 1.05, snake);
      // a bird on the left, a scorpion on the right
      b.fill('painted_black', 'M20,42Q16,30 26,27Q32,24 35,30L42,34L34,35Q33,44 24,45L14,50Z', 1.3).dot('stucco_white', 32, 29.5, 1);
      b.fill('painted_red', 'M80,92Q90,92 88,84Q84,80 78,84Q74,90 80,92Z').line('painted_red', 1.6, 'M88,86Q95,78 88,73M78,86L70,82L73,78M79,91L71,94L72,99M84,92L85,98M88,90L92,95');
    },
    plenty(b) {
      ground(b, 100, 120, 'painted_blue', 'stucco_ochre');
      b.fill('stucco_ochre', 'M22,98Q18,90 28,88Q50,82 56,46L84,58Q72,100 34,104Q26,104 22,98Z').line('timber', 1.8, 'M36,86L42,102M47,76L57,96M53,62L73,82').line('stucco_white', 4, 'M54,46L85,59');
      for (const [x, y, k, s] of [[58, 40, 'painted_red', 8], [72, 34, 'stucco_ochre', 9], [84, 46, 'painted_red', 8], [70, 46, 'painted_green', 8], [60, 27, 'woolPurple', 5], [66, 22, 'woolPurple', 5], [54, 21, 'woolPurple', 5]]) b.dot(k, x, y, s).dot(k, x - s * 0.3, y - s * 0.3, s * 0.3, s * 0.3, 1.35);
      leaf(b, 80, 34, -0.8, 18, 'foliage_laurel'); leaf(b, 52, 34, -2.6, 18, 'foliage_laurel');
    },
    wine(b) {
      ground(b, 100, 120, 'stucco_ochre', 'painted_red');
      b.at(38, 107, 8.8, jar).at(72, 107, 13, cup);
      b.fill('woolPurple', 'M59,87H85L84,91H60Z');
    },
    bread(b) {
      ground(b, 100, 120, 'painted_red', 'stucco_ochre');
      b.dot('timber', 50, 66, 35, 33).dot('sand', 50, 62, 34, 31, 0.92).dot('sand', 50, 60, 27, 24, 1.05);
      let d = ''; for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4 + 0.2, c = Math.cos(a) * 31, s = Math.sin(a) * 28; d += 'M' + (50 - c) + ',' + (61 - s) + 'L' + (50 + c) + ',' + (61 + s); }
      b.line('timber', 3, d).dot('timber', 50, 61, 5);
    },
    mill(b) {
      ground(b, 100, 120, 'stucco_white', 'painted_red');
      b.box('stucco_ochre', 11, 100, 78, 9).box('tufa', 24, 84, 52, 17).box('tufa', 24, 84, 14, 17, 0.8);
      b.fill('basalt_dark', 'M30,84L45,58L28,26H72L55,58L70,84Z').fill('basalt_dark', 'M30,84L45,58L28,26H42L49,58L42,84Z', 0.75).line('timber', 5, 'M10,58H90').box('painted_black', 28, 24, 44, 4);
    },
    food(b) {
      ground(b, 100, 120, 'stucco_white', 'painted_red');
      b.line('timber', 4, 'M14,22H86').at(36, 22, 7.2, ham);
      b.line('timber', 1.5, 'M70,22V34').fill('woolSky', 'M70,32Q84,46 78,74L87,92H56L64,74Q56,48 70,32Z', 0.95).fill('woolSky', 'M70,32Q58,48 65,74L56,92H70Z', 0.75).dot('painted_black', 73, 42, 2).line('painted_black', 1.2, 'M64,50Q70,54 77,50');
    },
    dice(b) {
      ground(b, 100, 120, 'painted_red', 'stucco_ochre');
      b.fill('stucco_ochre', 'M30,22H70L63,66H37Z').fill('stucco_ochre', 'M30,22H42L46,66H37Z', 0.78).line('timber', 2, 'M32,34H68M35,54H65').dot('painted_black', 50, 22, 20, 4);
      for (const [x, y, n] of [[22, 78, 0], [54, 82, 1]]) { b.box('stucco_white', x, y, 24, 24).box('stucco_white', x, y + 20, 24, 4, 0.75); for (const [i, j] of n ? [[6, 6], [18, 6], [12, 12], [6, 18], [18, 18]] : [[6, 6], [12, 12], [18, 18]]) b.dot('painted_black', x + i, y + j, 2.3); }
    },
    tunic(b) {
      ground(b, 100, 120, 'painted_blue', 'stucco_white');
      b.line('timber', 3, 'M12,30H88').fill('stucco_white', 'M14,28H40Q50,38 60,28H86V52L70,50L72,102H28L30,50L14,52Z').fill('stucco_white', 'M14,28H26L30,50L36,102H28L30,50L14,52Z', 0.8).line('woolPurple', 4, 'M38,31L38,101M62,31L62,101');
    },
    skeins(b) {
      ground(b, 100, 120, 'stucco_white', 'painted_red');
      b.line('timber', 4, 'M14,26H86');
      ['painted_red', 'painted_blue', 'stucco_ochre'].forEach((k, i) => { const x = 27 + i * 23; b.line(k, 7, 'M' + (x - 4) + ',28V84Q' + x + ',94 ' + (x + 4) + ',84V28').line(k, 1.4, 'M' + (x - 5) + ',34V84M' + (x + 3) + ',34V84', 0.7).line('timber', 3, 'M' + (x - 8) + ',44H' + (x + 8)); });
    },
    jug(b) {
      ground(b, 100, 120, 'stucco_ochre', 'painted_black');
      b.fill('terracotta', 'M36,20H60L56,38Q80,54 72,82L62,102H36L26,82Q18,54 42,38Z', 0.95).fill('terracotta', 'M36,20H44L47,38Q30,54 38,84L44,102H36L26,82Q18,54 42,38Z', 0.72).line('terracotta', 5, 'M58,26Q86,30 72,56', 0.8).line('painted_black', 2.6, 'M25,62Q48,70 74,62M27,72Q48,80 73,72');
    },
    anvil(b) {
      ground(b, 100, 120, 'stucco_ochre', 'painted_red');
      b.box('timber', 34, 82, 34, 26).fill('painted_black', 'M12,58H82V70H66L62,84H40L36,72Q20,70 12,58Z', 1.3).line('timber', 5, 'M30,48L70,24').at(68, 25, 1, () => b.box('painted_black', -7, -13, 14, 26, 1.5), 1, -0.54);
      b.line('painted_red', 2, 'M50,52L46,44M58,52V42M66,52L72,45');
    },
    grapes(b) {
      ground(b, 100, 120, 'stucco_white', 'painted_green');
      b.line('timber', 3, 'M20,24Q48,18 78,28');
      leaf(b, 46, 24, 2.5, 30, 'foliage_vine'); leaf(b, 46, 24, 0.5, 32, 'foliage_vine', 0.85); leaf(b, 74, 28, 1.1, 24, 'foliage_vine');
      for (let j = 0; j < 6; j++) for (let i = 0; i < 6 - j; i++) { const x = 42 + (i - (5 - j) / 2) * 10, y = 44 + j * 9; b.dot('woolPurple', x, y, 6.2, 6.2, 0.9 + ((i + j) % 2) * 0.25).dot('woolPurple', x - 1.8, y - 2, 1.7, 1.7, 2); }
      for (const [x, y] of [[74, 92], [84, 80]]) b.fill('painted_green', 'M' + x + ',' + (y - 13) + 'Q' + (x + 12) + ',' + y + ' ' + x + ',' + (y + 9) + 'Q' + (x - 12) + ',' + y + ' ' + x + ',' + (y - 13) + 'Z', 0.85);
    },
    sandal(b) {
      ground(b, 100, 120, 'painted_red', 'stucco_ochre');
      b.fill('stucco_ochre', 'M34,102Q22,84 32,64Q36,50 30,36Q32,16 52,16Q74,20 70,46Q64,64 66,84Q62,106 46,107Q38,107 34,102Z', 0.95).line('timber', 5, 'M52,30Q40,46 32,60M52,30Q62,46 65,62M31,76Q48,66 66,78M50,30V22').dot('stucco_white', 52, 32, 3.5);
    },
    cleaver(b) {
      ground(b, 100, 120, 'stucco_white', 'painted_red');
      b.at(32, 16, 8, ham).fill('basalt_dark', 'M56,30H86V74Q70,80 56,72Z', 1.25).line('stucco_white', 1.5, 'M83,34V73').box('timber', 60, 14, 8, 17).dot('stucco_white', 78, 38, 2.4);
    },
    shears(b) {
      ground(b, 100, 120, 'stucco_ochre', 'painted_red');
      b.line('basalt_dark', 5, 'M22,72Q16,96 32,100Q48,96 42,72', 0.8).fill('basalt_dark', 'M20,74L24,20L36,74ZM44,74L40,20L28,74Z', 1.15);
      b.dot('bronze', 72, 48, 17).dot('stucco_white', 72, 48, 13, 13, 0.95).line('bronze', 5, 'M72,65V98').line('stucco_white', 2, 'M65,46Q67,40 73,39', 1.1);
    },
    olive(b) {
      ground(b, 100, 120, 'stucco_white', 'painted_green');
      b.line('timber', 3, 'M18,98Q40,70 46,22');
      for (const [x, y, a] of [[24, 90, -2.3], [31, 80, -0.1], [35, 70, -2.7], [40, 58, -0.2], [41, 50, -2.8], [45, 36, -0.4], [45, 30, -2.6], [46, 23, -1.4]]) leaf(b, x, y, a, 24, 'foliage_olive', 0.85);
      b.dot('painted_green', 52, 70, 5, 6.5, 0.7).dot('woolPurple', 24, 62, 5, 6.5).dot('painted_green', 58, 47, 5, 6.5, 0.7);
      b.fill('terracotta', 'M68,60H80L78,70Q92,80 86,98L82,106H66L62,98Q56,80 70,70Z').line('terracotta', 3, 'M80,62Q92,66 85,76', 0.8);
    },
    modius(b) {
      ground(b, 100, 120, 'painted_blue', 'stucco_white');
      for (const [x, a] of [[34, -0.22], [44, -0.08], [54, 0.06], [64, 0.2]]) b.at(x, 66, 1, () => { b.line('sand', 2, 'M0,0V-28'); for (let i = 0; i < 5; i++) { leaf(b, 0, -20 - i * 6, -0.9, 9, 'sand', 1.05); leaf(b, 0, -20 - i * 6, -2.2, 9, 'sand', 0.9); } }, 1, a);
      b.fill('timber', 'M24,62H76L72,106H28Z', 1.1).fill('timber', 'M24,62H36L38,106H28Z', 0.8).line('bronze', 4, 'M25,70H75M28,98H72').dot('sand', 50, 62, 26, 6);
    },
    saw(b) {
      ground(b, 100, 120, 'stucco_white', 'painted_red');
      b.line('timber', 6, 'M30,106L38,26').fill('basalt_dark', 'M34,22L60,14Q68,30 60,48L36,38Z').line('stucco_white', 1.5, 'M61,17Q66,31 60,45');
      b.line('bronze', 4.5, 'M72,56L58,104M72,56L88,104').dot('bronze', 72, 54, 6).line('bronze', 2.5, 'M64,84Q73,78 82,84');
    },
    hide(b) {
      ground(b, 100, 120, 'stucco_ochre', 'painted_black');
      b.fill('woolBrown', 'M42,20L50,28L58,20L62,32L84,24L78,44Q70,60 80,80L88,98L64,92L50,104L36,92L12,98L20,80Q30,60 22,44L16,24L38,32Z').fill('woolTan', 'M44,34H56L68,44Q60,62 68,82L50,92L32,82Q40,62 32,44Z').line('timber', 1.2, 'M50,38V86');
    },
    mallet(b) {
      ground(b, 100, 120, 'painted_blue', 'stucco_white');
      b.at(40, 62, 1, () => b.box('timber', -4, -6, 8, 50, 1.2).fill('timber', 'M-17,-34H17L14,-4H-14Z', 1.5).fill('timber', 'M-17,-34H-7L-6,-4H-14Z'), 1, -0.35);
      b.at(68, 60, 1, () => b.box('basalt_dark', -3.5, -38, 7, 62, 1.5).fill('basalt_dark', 'M-3.5,24H3.5L7,40H-7Z', 1.7), 1, 0.35);
    },
    ring(b) {
      ground(b, 100, 120, 'painted_black', 'stucco_ochre');
      b.g.strokeStyle = b.ink('bronze_gilt'); b.g.lineWidth = 9; b.g.beginPath(); b.g.ellipse(50, 72, 25, 28, 0, 0, 7); b.g.stroke();
      b.line('stucco_white', 2, 'M28,64Q32,50 42,46').fill('bronze_gilt', 'M34,46L38,30H62L66,46Z', 0.85).dot('painted_red', 50, 34, 14, 11, 1.15).dot('stucco_white', 45, 30, 3, 2);
    },
    flask(b) {
      ground(b, 100, 120, 'stucco_white', 'woolPurple');
      b.fill('woolTeal', 'M42,22H58V28L54,32V54Q76,64 74,86Q70,104 50,104Q30,104 26,86Q24,64 46,54V32L42,28Z', 1.35).fill('woolTeal', 'M42,22H48V54Q34,64 36,88Q38,100 46,104Q30,102 26,86Q24,64 46,54V32L42,28Z', 1.05).line('stucco_white', 3, 'M64,72Q68,80 64,90');
      b.line('smoke', 2, 'M66,46Q74,38 68,30Q62,22 70,14', 0.8);
    },
    scroll(b) {
      ground(b, 100, 120, 'painted_red', 'stucco_ochre');
      b.box('stucco_white', 24, 30, 52, 60).box('sand', 17, 26, 12, 68, 0.9).box('sand', 71, 26, 12, 68, 0.9).box('timber', 21, 18, 4, 84).box('timber', 75, 18, 4, 84);
      let d = ''; for (let i = 0; i < 7; i++) d += 'M33,' + (40 + i * 7) + 'H47M53,' + (40 + i * 7) + 'H' + (67 - (i % 3) * 3);
      b.line('painted_black', 1.8, d);
    },
    wreath(b) {
      ground(b, 100, 120, 'stucco_white', 'painted_green');
      for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; leaf(b, 50 + Math.cos(a) * 27, 60 + Math.sin(a) * 30, a + 1.2 + (i % 2) * 0.9, 17, 'foliage_laurel', 0.8 + (i % 3) * 0.15); }
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2, x = 50 + Math.cos(a) * 28, y = 60 + Math.sin(a) * 31, k = i % 3 ? 'painted_red' : 'woolRose'; b.dot(k, x, y, 7).dot(k, x, y, 4, 4, 1.35).dot('stucco_ochre', x, y, 1.6); }
      b.line('painted_red', 3, 'M50,92Q42,102 34,106M50,92Q58,102 66,106');
    },
  };

  /** The ground of a tavern picture, 160 by 100: white in a red frame, with a strip of floor. */
  function stage(b) { ground(b, 160, 100, 'stucco_white', 'painted_red'); b.box('stucco_ochre', 9, 82, 142, 9.5).box('stucco_ochre', 9, 82, 142, 1.5, 0.75); }
  const table = (b, x, y, w) => b.line('timber', 2, 'M' + (x - w / 2 + 3) + ',' + (y - 19) + 'L' + (x - w / 2) + ',' + y + 'M' + (x + w / 2 - 3) + ',' + (y - 19) + 'L' + (x + w / 2) + ',' + y, 0.8).box('timber', x - w / 2 - 2, y - 22, w + 4, 3.6);
  // ------------------------------------------------------------------ the emperor's house: heads 20 units across, the chin at the origin
  /** o: { skin, hair, beard, wreath, boy, wig, robe }: a face from the front with big eyes, in the manner of the round panel in Berlin. */
  function head(b, o) {
    const skin = o.skin, hair = o.hair;
    if (o.wig) b.fill(hair, 'M-13,1Q-17,-16 -9,-25Q0,-31 9,-25Q17,-16 13,1Q9,4 6,0L-6,0Q-9,4 -13,1Z').line(hair, 1, 'M-11,-3Q-14,-13 -7,-22M-13,-9Q-13,-17 -5,-25M11,-3Q14,-13 7,-22M13,-9Q13,-17 5,-25', 1.6);
    b.fill(o.robe, 'M-19,20Q-17,5 -6,2L6,2Q17,5 19,20Z').fill(o.robe, 'M-19,20Q-17,5 -6,2L-3,20Z', 0.8);
    if (o.gem) b.line('bronze_gilt', 2.2, 'M-14,9L-4,20M14,9L4,20').line('bronze_gilt', 1.4, 'M-7,4Q0,9 7,4');
    b.box(skin, -4, -4, 8, 9, 0.82).fill(skin, 'M-8,-14Q-8.6,-24 0,-24Q8.6,-24 8,-14Q7.4,-3 0,0Q-7.4,-3 -8,-14Z').fill(skin, 'M-8,-14Q-8.6,-24 -1,-24Q-4,-12 -2,-.4Q-7.4,-3 -8,-14Z', 0.88);
    if (!o.wig) { b.fill(hair, 'M-9,-13Q-11,-27 0,-27.5Q11,-27 9,-13Q8,-20 4,-21Q0,-19 -4,-21Q-8,-20 -9,-13Z'); for (const x of [-7, -3.5, 0, 3.5, 7]) b.dot(hair, x, -24.6 + Math.abs(x) * 0.42, 2.5, 2.3, 1.25); }
    else b.fill(hair, 'M-9,-12Q-9,-23 0,-24.5Q9,-23 9,-12Q6,-20 0,-20.5Q-6,-20 -9,-12Z', 1.15);
    if (o.beard) { b.fill(hair, 'M-8.4,-12Q-9,-1 -4,3L-2.6,6.5L-.6,3.2H.6L2.6,6.5L4,3Q9,-1 8.4,-12Q6,-7 3.4,-7.6Q0,-9 -3.4,-7.6Q-6,-7 -8.4,-12Z').line(hair, 0.7, 'M-6,-6Q-6,0 -3,4M6,-6Q6,0 3,4M-2,-3V2M2,-3V2', 0.7); }
    b.line('hairDark', 1, 'M-6,-15.6Q-3.8,-17.2 -1.8,-15.6M1.8,-15.6Q3.8,-17.2 6,-15.6');
    for (const s of [-1, 1]) b.dot('stucco_white', s * 3.8, -13.2, 2.3, 1.7).dot('hairDark', s * 3.8, -13.2, 1.25).line('hairDark', 0.45, s < 0 ? 'M-6.2,-13Q-3.8,-15.6 -1.6,-13' : 'M1.6,-13Q3.8,-15.6 6.2,-13');
    b.line(skin, 0.9, 'M.4,-14L1.3,-9.4H-.8', 0.62).line('painted_red', 1.2, 'M-2,-6Q0,-5.2 2,-6', 0.95);
    if (o.wreath) { for (let i = 0; i < 9; i++) { const a = Math.PI * (0.08 + (i / 8) * 0.84); b.dot('bronze_gilt', Math.cos(a) * 9.6, -18 - Math.sin(a) * 8.2, 2.1, 1.3, i % 2 ? 1 : 1.2); } b.dot('painted_red', 0, -26.4, 1.7); }
    if (o.wig) { b.line('bronze_gilt', 1.3, 'M-7,-21.5Q0,-25 7,-21.5').dot('stucco_white', -8.2, -7, 1.2).dot('stucco_white', 8.2, -7, 1.2); for (const x of [-5, -2.5, 0, 2.5, 5]) b.dot('stucco_white', x, 5.2 - Math.abs(x) * 0.25, 1.1); }
  }
  const HOUSE = {
    severus: { skin: 'skinDark', hair: 'hairGrey', beard: true, wreath: true, robe: 'woolWhite', gem: true },
    domna: { skin: 'skinMid', hair: 'hairDark', wig: true, robe: 'woolPurple' },
    elder: { skin: 'skinMid', hair: 'hairDark', wreath: true, robe: 'woolWhite', gem: true },
    younger: { skin: 'skinMid', hair: 'hairBrown', wreath: true, robe: 'woolWhite', gem: true },
  };
  Object.assign(SIGNS, {
    family(b) { // a round panel on a dark board, the parents behind, the sons before them
      b.box('timber', 0, 0, 100, 120, 0.72).dot('bronze_gilt', 50, 60, 48).dot('woolBlue', 50, 60, 45, 45, 0.85);
      b.g.save(); b.g.beginPath(); b.g.arc(50, 60, 45, 0, 7); b.g.clip();
      b.at(31, 56, 1.12, () => head(b, HOUSE.domna)).at(69, 54, 1.18, () => head(b, HOUSE.severus));
      b.at(33, 95, 0.86, () => head(b, HOUSE.younger)).at(67, 95, 0.9, () => head(b, HOUSE.elder));
      b.g.restore();
    },
    severus(b) { ground(b, 100, 120, 'painted_red', 'timber'); b.at(50, 76, 2, () => head(b, HOUSE.severus)); b.box('timber', 0, 114, 100, 6); },
    domna(b) { ground(b, 100, 120, 'stucco_ochre', 'timber'); b.at(50, 76, 1.95, () => head(b, HOUSE.domna)); b.box('timber', 0, 114, 100, 6); },
  });
  const SCENES = {
    drinkers(b) {
      stage(b);
      b.line('timber', 2.4, 'M24,16H134').at(38, 16, 2.6, sausage).at(54, 16, 2.6, onions).at(72, 16, 2.4, ham).at(90, 16, 2.6, sausage).at(108, 16, 2.6, onions).at(124, 16, 2.4, ham);
      stool(b, 44, 86, 5.2); stool(b, 100, 86, 5.2);
      b.at(44, 86, 5.2, () => person(b, { sit: true, tunic: 'woolYellow', cloak: 'painted_blue', arms: [[1.6, -6.3, 3.2, -7.2], [1.2, -5.8, 2.8, -5.8]] })).at(61, 49, 2.6, cup);
      b.at(100, 86, 5.2, () => person(b, { sit: true, tunic: 'woolGreen', hair: 'woolGrey', arms: [[1.6, -6, 3.2, -5.4]] }), -5.2);
      table(b, 72, 87, 26); b.at(67, 65, 3, cup).at(77, 65, 2.8, flagon).dot('sand', 84, 63, 4, 2.4);
      b.at(130, 87, 5.4, () => person(b, { tunic: 'woolBrown', arms: [[1.6, -6.6, 2.8, -7.2], [1.2, -5.8, 2, -5]] }), -5.4).at(114, 54, 3, flagon);
    },
    dicers(b) {
      stage(b);
      stool(b, 50, 86, 5.6); stool(b, 110, 86, 5.6);
      b.at(28, 85, 5.6, () => person(b, { tunic: 'woolRust', long: true, arms: [[1.6, -6.2, 2.4, -5.4]] }));
      b.at(134, 85, 5.8, () => person(b, { tunic: 'woolWhite', cloak: 'woolRed', arms: [[1.6, -7.2, 2.6, -8.6]] }), -5.8);
      b.at(50, 86, 5.6, () => person(b, { sit: true, tunic: 'woolBlue', arms: [[1.8, -6.2, 3.6, -5.8], [1.4, -5.6, 3, -4.8]] }));
      b.at(110, 86, 5.6, () => person(b, { sit: true, tunic: 'woolYellow', hair: 'hairDark', arms: [[1.6, -6.8, 3.2, -8], [1.4, -5.6, 3, -4.8]] }), -5.6);
      b.box('timber', 64, 57, 32, 4).box('sand', 65, 55, 30, 2.4).box('stucco_white', 76, 51.4, 3.6, 3.6, 0.9).box('stucco_white', 82, 51.4, 3.6, 3.6, 0.9).dot('painted_black', 77.8, 53.2, 0.7).dot('painted_black', 83.8, 53.2, 0.7);
      b.at(71, 54, 3, cup, 3, 2.2);
    },
    cart(b) {
      stage(b);
      b.fill('woolTan', 'M46,58Q42,34 64,32Q96,28 118,34Q132,40 126,58Z', 0.9).fill('woolTan', 'M46,58Q42,50 48,44Q84,56 126,48Q128,54 126,58Z', 0.68).line('timber', 1.4, 'M66,33L68,57M88,31V57M110,33L108,57', 0.8).line('woolTan', 5, 'M48,50L36,58', 0.75);
      b.box('timber', 42, 57, 90, 5);
      for (const x of [62, 112]) { b.dot('timber', x, 73, 13).dot('stucco_white', x, 73, 10, 10, 0.98); let d = ''; for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, c = Math.cos(a) * 10, s = Math.sin(a) * 10; d += 'M' + (x - c) + ',' + (73 - s) + 'L' + (x + c) + ',' + (73 + s); } b.line('timber', 1.6, d).dot('timber', x, 73, 2.6); }
      // the man with the jar, and the mules at rest
      b.at(22, 86, 5, () => person(b, { tunic: 'woolRed', arms: [[1.5, -6.4, 2.6, -5.2], [1.2, -6, 2.4, -4.4]] })).at(35, 88, 2.5, jar);
      for (const [x, y, k] of [[143, 82, 1], [134, 86, 0.82]]) b.at(x, y, 1, () => b.fill('woolBrown', 'M-14,-24Q-6,-28 6,-25L10,-36L9,-42L12,-39L14,-42L14,-36L17,-28L13,-27Q10,-18 7,-14L7,0H4L3,-13H-9L-11,0H-14L-14,-14Q-17,-20 -14,-24Z', k), 0.72);
    },
    larder(b) {
      ground(b, 160, 100, 'stucco_white', 'painted_red');
      b.box('stucco_ochre', 9, 74, 142, 5).box('timber', 9, 79, 142, 3).box('stucco_ochre', 9, 82, 142, 9.5, 0.8);
      b.fill('terracotta', 'M18,60H50Q48,72 38,74H30Q20,72 18,60Z'); for (const [x, y] of [[24, 58], [31, 56], [38, 57], [45, 58], [28, 52], [35, 51], [41, 53]]) b.dot('painted_green', x, y, 4.2, 3.6, 0.9).dot('painted_green', x - 1, y - 1, 1.2, 1.2, 1.5);
      b.fill('stucco_white', 'M66,42Q82,46 78,60Q74,68 66,74Q58,68 54,60Q50,46 66,42Z', 0.93).fill('woolPurple', 'M55,49Q60,42 66,42Q74,43 78,50Q66,55 55,49Z', 1.4).line('foliage_vine', 2.4, 'M66,43Q62,30 56,24M66,43Q67,30 68,20M66,43Q72,32 80,27');
      b.fill('woolSky', 'M90,38H118L114,74H94Z', 1.15); for (const [x, y] of [[99, 66], [108, 66], [103, 57]]) b.dot('sand', x, y, 5, 6, 1.1); b.line('woolSky', 1.6, 'M90,38H118M92,48H116', 0.75).line('stucco_white', 2, 'M95,44L97,68');
      b.dot('painted_black', 131, 18, 1.8).line('timber', 1.4, 'M131,18L125,34M131,18L137,40').dot('painted_red', 125, 43, 9.5).dot('painted_red', 137, 50, 9.5, 9.5, 1.15).dot('painted_red', 122, 40, 2.6, 2.6, 1.5).dot('painted_red', 134, 47, 2.6, 2.6, 1.5);
    },
  };
  const SHRINES = { // 120 by 120
    lares(b) {
      b.box('stucco_white', 0, 0, 120, 120).box('painted_red', 0, 78, 120, 3);
      b.fill('painted_red', 'M4,20L60,3L116,20Z').fill('stucco_ochre', 'M20,18L60,7L100,18Z').box('painted_red', 6, 20, 108, 4); for (const x of [8, 105]) b.box('stucco_ochre', x, 24, 7, 54).box('stucco_ochre', x, 24, 2.4, 54, 0.75);
      b.dot('painted_red', 60, 14, 2.6);
      const lar = (s) => () => { person(b, { tunic: 'painted_green', cloak: 'painted_red', arms: [[1.2, -9, 0.6, -10.6], [1.8, -6, 2.6, -5.2]] }); b.line('stucco_ochre', 0.5, 'M.6,-10.6Q1.6,-11.8 2.8,-10.4', s); };
      b.at(29, 77, 4.5, lar(0.8)).at(91, 77, 4.5, lar(0.8), -4.5);
      b.at(54, 77, 4.8, () => { person(b, { tunic: 'woolWhite', long: true, arms: [[1.6, -6.2, 2.8, -5.6]] }); b.line('woolWhite', 0.8, 'M-.8,-8.6Q-1.2,-10.2 .1,-10.3', 0.85).line('woolPurple', 0.3, 'M-.9,-7.8L1,-3'); });
      b.line('bronze', 1.6, 'M66,77L70,62L75,77M70,62V77').box('bronze', 64, 60, 13, 3).fill('painted_red', 'M67,60Q70,50 73,60Z', 1.2);
      b.box('stucco_white', 0, 81, 120, 39, 0.97).box('foliage_vine', 0, 114, 120, 6, 0.9).at(12, 104, 1.05, snake).at(108, 104, 1.05, snake, -1.05);
      b.box('stucco_ochre', 54, 94, 12, 20).box('painted_red', 52, 92, 16, 3).dot('stucco_white', 57, 90, 2.4, 3).dot('stucco_white', 63, 90, 2.4, 3);
      for (let i = 0; i < 6; i++) { leaf(b, 6 + i * 21, 114, -1.2, 9, 'foliage_laurel'); leaf(b, 8 + i * 21, 114, -2, 9, 'foliage_laurel', 0.8); }
      b.g.strokeStyle = b.ink('painted_red'); b.g.lineWidth = 3; b.g.strokeRect(1.5, 1.5, 117, 117);
    },
    peacock(b) {
      b.box('stucco_white', 0, 0, 120, 120).fill('painted_red', 'M6,30L60,5L114,30Z').fill('stucco_white', 'M22,27L60,10L98,27Z').box('painted_red', 6, 30, 108, 5);
      for (const x of [9, 101]) b.box('stucco_ochre', x, 35, 10, 72).box('stucco_ochre', x, 35, 3, 72, 0.78).box('painted_red', x - 2, 35, 14, 4).box('painted_red', x - 2, 103, 14, 5);
      b.fill('stucco_white', 'M26,107V66Q28,42 60,41Q92,42 94,66V107Z', 0.93).line('painted_red', 1.6, 'M26,107V66Q28,42 60,41Q92,42 94,66V107');
      b.fill('stucco_ochre', 'M52,74Q72,76 92,98Q86,107 74,104Q56,96 46,86Z').line('woolRose', 2.4, 'M56,80Q72,84 84,98M52,84Q66,92 76,101'); for (const [x, y] of [[70, 84], [80, 92], [86, 99], [68, 92], [77, 99]]) b.dot('painted_blue', x, y, 2.6).dot('painted_black', x, y, 1.1);
      b.fill('painted_blue', 'M40,52Q46,50 47,58Q48,66 58,74Q62,84 52,90Q40,92 36,80Q34,72 40,64Q41,58 38,56L32,55Z', 0.72).line('painted_blue', 1.2, 'M42,51L38,44M43,51L43,43M44,51L48,45', 0.72).dot('stucco_white', 41, 55, 1.1).line('timber', 1.8, 'M46,90V104M52,89V104M42,105H50M49,105H56');
      b.dot('painted_blue', 32, 70, 4.5, 4.5, 0.9).dot('stucco_ochre', 32, 70, 3).dot('painted_blue', 32, 70, 1.8);
      b.box('stucco_ochre', 4, 108, 112, 9);
    },
  };
  /** The thin double frame of the time round a motif, 128 by 100, on the bare wall. */
  function lines(b) {
    b.g.fillStyle = '#fff'; b.g.fillRect(0, 0, 128, 100); // white leaves the wall as it is
    b.g.strokeStyle = b.ink('painted_red'); b.g.lineWidth = 2.6; b.g.strokeRect(4, 4, 120, 92); b.g.lineWidth = 0.9; b.g.strokeStyle = b.ink('stucco_ochre', 0.9); b.g.strokeRect(12, 12, 104, 76);
    for (const [x, y, sx, sy] of [[12, 12, 1, 1], [116, 12, -1, 1], [12, 88, 1, -1], [116, 88, -1, -1]]) b.line('painted_green', 1.1, 'M' + x + ',' + (y + 11 * sy) + 'L' + (x + 11 * sx) + ',' + y);
  }
  const MOTIFS = {
    bird(b) {
      lines(b);
      b.line('timber', 1.8, 'M34,68Q60,60 94,70'); for (const [x, y, a] of [[42, 66, 2.4], [52, 64, 0.9], [84, 67, -0.6], [92, 69, 0.5], [76, 65, 1.2]]) leaf(b, x, y, a, 11, 'foliage_laurel');
      b.fill('painted_green', 'M46,62Q42,42 58,36Q62,28 70,32L78,36L71,39Q74,56 62,62L40,74L36,71Z').fill('stucco_ochre', 'M60,60Q72,54 71,42Q64,44 60,60Z').line('painted_blue', 3.4, 'M52,48Q50,58 42,68').dot('painted_black', 67, 35, 1.2).line('painted_red', 1.3, 'M58,62V66M62,61V65');
    },
    dolphin(b) {
      lines(b);
      b.fill('painted_blue', 'M28,56Q42,30 70,36Q84,40 92,52L104,44L102,58L108,68L92,62Q80,52 66,54Q52,56 42,64L30,66Q36,62 28,56Z').fill('stucco_white', 'M34,60Q48,48 68,50Q52,54 42,63Z', 0.9).fill('painted_blue', 'M58,36Q62,24 74,26Q68,32 70,38Z', 0.8).dot('painted_black', 42, 50, 1.6).line('painted_red', 1.4, 'M30,58L42,56');
      b.line('painted_green', 1.4, 'M26,76Q34,72 42,76T58,76T74,76T90,76T104,76');
    },
    flowers(b) {
      lines(b);
      for (let i = 0; i < 17; i++) { const t = i / 16, x = 26 + t * 76, y = 34 + Math.sin(t * Math.PI) * 28; leaf(b, x, y, 0.6 + (i % 2) * 1.7, 13, 'foliage_laurel', 0.85 + (i % 3) * 0.12); }
      for (let i = 0; i < 7; i++) { const t = (i + 0.5) / 7, x = 26 + t * 76, y = 37 + Math.sin(t * Math.PI) * 28, k = ['painted_red', 'stucco_ochre', 'woolRose'][i % 3]; b.dot(k, x, y, 5).dot(k, x, y, 2.4, 2.4, 1.35); }
      b.line('painted_red', 2, 'M26,34L22,26M26,34Q20,44 24,54M102,34L106,26M102,34Q108,44 104,54');
    },
    mask(b) {
      lines(b);
      b.fill('hairDark', 'M42,52Q36,24 64,22Q92,24 86,52L84,72H44Z').fill('skinLight', 'M48,46Q50,32 64,32Q78,32 80,46Q80,70 64,78Q48,70 48,46Z').fill('painted_black', 'M57,60H71Q72,72 64,73Q56,72 57,60Z').line('painted_black', 2.2, 'M52,42Q56,38 60,43M68,43Q72,38 76,42').dot('stucco_white', 56, 48, 3.6, 2.4).dot('stucco_white', 72, 48, 3.6, 2.4).dot('painted_black', 56, 48, 1.7).dot('painted_black', 72, 48, 1.7).line('skinLight', 1.8, 'M64,46L62,56H66', 0.75);
      for (const x of [44, 54, 64, 74, 84]) b.dot(x % 20 === 4 ? 'painted_red' : 'foliage_laurel', x, 28 + Math.abs(x - 64) * 0.3, 4.4);
    },
  };

  const FRIEZES = { // 190 by 90
    snakes(b) {
      b.box('stucco_white', 0, 0, 190, 90).box('foliage_vine', 0, 76, 190, 14, 0.9);
      const one = () => {
        const body = 'M14,72C2,58 14,44 26,54S44,78 54,62S58,34 68,34Q76,34 80,40';
        b.line('woolRust', 7.4, body, 0.7).line('stucco_ochre', 5, body, 0.95).line('woolRust', 1.1, 'M12,66C8,56 16,50 25,57S45,80 56,63S60,38 69,37', 0.55);
        b.line('stucco_ochre', 2.6, 'M14,72Q8,79 3,72', 0.8);
        b.fill('stucco_ochre', 'M75,36Q80,31 87,35L91,39Q86,45 79,43Z').dot('painted_black', 83.5, 37, 1).line('painted_red', 0.9, 'M90,39L95,37M90,39L94,41').fill('painted_red', 'M76,34Q77,28 81,31L83,33Z').line('painted_red', 1, 'M79,43Q79,48 82,48');
      };
      b.at(0, 0, 1, one).at(190, 0, 1, one, -1);
      // the altar, with eggs and a pine cone
      b.box('stucco_ochre', 84, 52, 22, 25).box('stucco_ochre', 84, 52, 6, 25, 0.75).box('painted_red', 81, 48, 28, 4.5).box('painted_red', 81, 75, 28, 4);
      b.dot('stucco_white', 89, 45, 2.6, 3.4, 0.86).dot('stucco_white', 101, 45, 2.6, 3.4, 0.86).fill('timber', 'M91,48Q90,38 95,33Q100,38 99,48Z', 1.2).line('timber', 0.7, 'M92,44L98,39M92,39L98,44M91.5,47L98.5,42', 0.6);
      for (let i = 0; i < 9; i++) if (i !== 4) { leaf(b, 12 + i * 21, 78, -1.15, 11, 'foliage_laurel'); leaf(b, 14 + i * 21, 78, -1.95, 11, 'foliage_laurel', 0.8); }
      b.g.strokeStyle = b.ink('painted_red'); b.g.lineWidth = 2.6; b.g.strokeRect(2, 2, 186, 86);
    },
  };

  /** The carvings over the spouts of the fountains, 100 by 100: tones of grey only, which darken the stone they lie on. The pipe comes out at (50, 70). */
  /** Four heads of gods, each in a red frame on a saffron ground. */
  const LINTELS = (() => { // 250 by 46
    const F = [31, 94, 156, 219];
    /** A head and shoulders round (0, 0), looking out of the picture: hair, robe, a beard or none, long hair or short. */
    const head = (b, o) => {
      b.fill(o.robe, 'M-15,17Q-14,7 -5,6H5Q14,7 15,17Z').fill(o.robe, 'M-15,17Q-14,7 -5,6L-3,17Z', 0.75);
      if (o.over) b.fill(o.over, 'M-15,17Q-14,8 -7,6.5L6,17Z');
      b.fill(o.hair, o.long ? 'M-8,8Q-10,-13 0,-13.5Q10,-13 8,8Q5,10 0,9Q-5,10 -8,8Z' : 'M-7,1Q-9,-13 0,-13.5Q9,-13 7,1Z', 0.9);
      b.box(o.skin, -2.6, 3, 5.2, 6, 0.8).fill(o.skin, 'M-5.6,-5Q-5,-10.5 0,-10.5Q5,-10.5 5.6,-5Q5.8,3 0,6.4Q-5.8,3 -5.6,-5Z').fill(o.skin, 'M-5.6,-5Q-5,-10.5 -1,-10.5Q-3,-4 -1,6Q-5.8,3 -5.6,-5Z', 0.88);
      if (o.beard) b.fill(o.hair, 'M-5.9,-3Q-6.6,9 0,10.5Q6.6,9 5.9,-3Q4,1.4 0,1.2Q-4,1.4 -5.9,-3Z').line(o.skin, 0.8, 'M-1.6,3H1.6', 0.7);
      else b.line('painted_red', 0.9, 'M-1.7,2.6Q0,3.4 1.7,2.6', 0.8);
      b.dot('painted_black', -2.4, -3.2, 0.85).dot('painted_black', 2.4, -3.2, 0.85).line(o.hair, 0.7, 'M-4,-5Q-2.4,-6 -1,-5M1,-5Q2.4,-6 4,-5', 0.6).line(o.skin, 0.8, 'M0,-3L-.7,.2H.6', 0.72);
    };
    const wall = (b, four) => {
      b.box('stucco_ochre', 0, 0, 250, 46, 1.06);
      four.forEach((f, i) => {
        b.box('stucco_white', F[i] - 24, 4, 48, 38, 0.96);
        b.g.strokeStyle = b.ink('painted_red'); b.g.lineWidth = 2; b.g.strokeRect(F[i] - 24, 4, 48, 38);
        b.g.save(); b.g.beginPath(); b.g.rect(F[i] - 23, 5, 46, 36); b.g.clip(); b.at(F[i], 24, 1, f); b.g.restore();
      });
      b.g.strokeStyle = b.ink('painted_red'); b.g.lineWidth = 1.6; b.g.strokeRect(1, 1, 248, 44);
    };
    const man = 'skinMid', pale = 'skinLight';
    return {
      planets: (b) => wall(b, [
        (q) => { for (let i = 0; i < 9; i++) { const a = -2.9 + i * 0.33; q.line('stucco_ochre', 1.3, 'M' + (Math.cos(a) * 12).toFixed(1) + ',' + (Math.sin(a) * 12 - 4).toFixed(1) + 'L' + (Math.cos(a) * 17.5).toFixed(1) + ',' + (Math.sin(a) * 17.5 - 4).toFixed(1), 0.85); } head(q, { skin: pale, hair: 'stucco_ochre', robe: 'painted_red', long: true }); },
        (q) => { head(q, { skin: man, hair: 'hairDark', robe: 'woolWhite', over: 'woolPurple', beard: true, long: true }); q.line('timber', 1.3, 'M17,16V-14').dot('stucco_ochre', 17, -14.5, 1.8); },
        (q) => { head(q, { skin: man, hair: 'hairDark', robe: 'painted_red' }); q.fill('stucco_ochre', 'M-9,-8Q0,-10.5 9,-8Q7,-14.5 0,-15Q-7,-14.5 -9,-8Z', 0.8).fill('stucco_white', 'M-7,-11Q-15,-17 -14,-11Q-11,-8.5 -7,-9Z', 0.8).fill('stucco_white', 'M7,-11Q15,-17 14,-11Q11,-8.5 7,-9Z', 0.8).line('stucco_ochre', 1, 'M-17,16V-3M-17,-3Q-20.5,-6 -17,-9Q-13.5,-6 -17,-3', 0.75); },
        (q) => { head(q, { skin: pale, hair: 'hairDark', robe: 'painted_blue', long: true }); q.fill('stucco_ochre', 'M-6,-17Q-5,-10.5 0,-10.5Q5,-10.5 6,-17Q3,-13 0,-13Q-3,-13 -6,-17Z', 0.9); },
      ]),
      protectors: (b) => wall(b, [
        (q) => { head(q, { skin: pale, hair: 'hairBrown', robe: 'woolRose', long: true }); q.fill('stucco_ochre', 'M-7,-10L-6,-15.5L-3,-12.5L0,-17L3,-12.5L6,-15.5L7,-10Q0,-13 -7,-10Z', 0.85); },
        (q) => { head(q, { skin: man, hair: 'hairDark', robe: 'painted_red', beard: true }); q.fill('painted_blue', 'M-7.5,1Q-9.5,-13.5 0,-14Q9.5,-13.5 7.5,1L5.6,-6Q0,-9 -5.6,-6Z', 0.9).fill('painted_red', 'M-8,-14Q0,-21 8,-14Q0,-16 -8,-14Z').line('timber', 1.2, 'M17,16V-10').fill('painted_black', 'M17,-17L19.2,-10H14.8Z', 1.5); },
        (q) => { head(q, { skin: pale, hair: 'hairDark', robe: 'painted_green', long: true }); q.fill('stucco_ochre', 'M-8,-4Q-9.5,-14 0,-14.5Q9.5,-14 8,-4Q4,-9.5 0,-9.5Q-4,-9.5 -8,-4Z', 0.8).fill('painted_red', 'M-3,-14Q0,-20 9,-16Q6,-15 5,-13Z').dot('stucco_ochre', 0, 12, 3.2, 3.2, 0.75); },
        (q) => { head(q, { skin: man, hair: 'hairBrown', robe: 'stucco_ochre', beard: true }); q.line('stucco_ochre', 2.4, 'M-6.6,2Q-9,-13 0,-13.6Q9,-13 6.6,2', 0.7).fill('timber', 'M13,17L15,-13Q18,-17 20,-12L17,17Z'); },
      ]),
    };
  })();

  /** Carvings on a small plaque of terracotta, in greys that the clay behind them colours. */
  const PLAQUES = (() => { // 100 by 78
    const S = 'stucco_white';
    const field = (b) => { b.box(S, 0, 0, 100, 79, 0.98).fill(S, 'M6,6H94V73H6Z', 0.66).fill(S, 'M6,6H94L91,9H9V70L6,73Z', 0.44).fill(S, 'M94,73H6L9,70H91V9L94,6Z', 0.86); };
    const up = (b, d, k = 0.98) => { b.g.save(); b.g.translate(1.2, 1.9); b.fill(S, d, 0.38); b.g.restore(); return b.fill(S, d, k).line(S, 0.7, d, 0.72); };
    const rod = (b, w, d, k = 0.98) => { b.g.save(); b.g.translate(1.1, 1.8); b.line(S, w, d, 0.38); b.g.restore(); return b.line(S, w, d, k); };
    return {
      porters(b) {
        field(b);
        const man = () => { rod(b, 4.6, 'M22,48L16,68M23,48L30,67', 0.9); up(b, 'M17,30Q23,27 28,31L30,50H15Z'); b.dot(S, 24.2, 23.4, 5, 5.4, 0.38).dot(S, 23, 22, 5, 5.4, 0.98); rod(b, 3.4, 'M25,33L32,37L31,28', 0.92); };
        b.at(0, 0, 1, man).at(100, 0, 1, man, -1);
        rod(b, 3, 'M12,27H88', 0.9); rod(b, 1.6, 'M50,28V34', 0.8);
        up(b, 'M46,33H54L53.4,37Q60,41 58.6,49Q56.4,59 50.8,66H49.2Q43.6,59 41.4,49Q40,41 46.6,37Z').line(S, 1.1, 'M42.6,46H57.4M44.4,54H55.6', 0.68);
        b.line(S, 1.4, 'M10,70H90', 0.55);
      },
      donkey(b) {
        field(b);
        up(b, 'M54,66L58,52L53,30H81L76,52L80,66Z', 0.92).fill(S, 'M53,30H81L80,34H54Z', 0.74); up(b, 'M49,66H85V71H49Z', 0.86); rod(b, 2.6, 'M36,42H78', 0.86);
        up(b, 'M16,37Q26,34 38,37L42,27L41,20L44.6,25L50,31L47.6,34L44,33L40,46Q28,50 17,46Z');
        rod(b, 2.6, 'M19,46L17,67M23,47L24,67M36,46L35,67M39,45L42,66', 0.92); rod(b, 1.4, 'M16,38Q11,46 13,53', 0.88); b.dot(S, 45, 27.6, 0.9, 0.9, 0.3);
      },
      tools(b) {
        field(b);
        rod(b, 3.6, 'M24,66L24,24', 0.94); up(b, 'M13,16H36V26H13Z');
        up(b, 'M44,16H49V46L51,64H42L44,46Z', 0.94); b.fill(S, 'M42,58H51V64H42Z', 0.74);
        rod(b, 3.4, 'M60,18V44H86', 0.96); rod(b, 1.2, 'M74,14V56', 0.86); up(b, 'M70,55H78L74,68Z');
      },
      goat(b) {
        field(b);
        up(b, 'M22,36Q38,31 58,35L66,24L78,24L83,31L76,35L71,34L64,48Q42,54 24,49Q19,42 22,36Z');
        rod(b, 3, 'M26,48L23,68M32,50L33,68M56,50L55,68M62,47L66,67', 0.92); rod(b, 2, 'M68,24Q62,12 50,13M71,24Q68,13 58,11', 0.9); rod(b, 1.8, 'M22,37L15,31', 0.9);
        b.line(S, 2, 'M77,35L76,42', 0.86).dot(S, 74, 28, 1, 1, 0.3); up(b, 'M42,50Q46,59 50,50Z', 0.86);
      },
      horn(b) {
        field(b);
        up(b, 'M20,66Q10,58 22,54Q42,52 50,30L78,40Q68,66 34,69Q24,70 20,66Z', 0.92).line(S, 1.4, 'M34,54L41,67M45,46L58,61M50,36L73,48', 0.64).line(S, 2.8, 'M48,30L79,41', 1);
        for (const [x, y, r] of [[56, 26, 6], [68, 24, 6.6], [78, 33, 5.6], [66, 33, 5], [61, 16, 4.6], [73, 14, 4.2], [82, 23, 4]]) b.dot(S, x + 1, y + 1.5, r, r, 0.42).dot(S, x, y, r, r, 0.88).dot(S, x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.5, 1);
      },
    };
  })();

  const RELIEFS = (() => {
    const S = 'stucco_white', both = (b, f) => b.at(0, 0, 1, f).at(100, 0, 1, f, -1);
    /** A sunk field with a raised rim, lit from above. */
    const field = (b) => b.box(S, 0, 0, 100, 100, 0.97).fill(S, 'M8,8H92V92H8Z', 0.62).fill(S, 'M8,8H92L89,12H12V89L8,92Z', 0.42).fill(S, 'M92,92H8L12,89H89V12L92,8Z', 0.8);
    /** A raised shape: its shadow, itself, and a lit edge. */
    const up = (b, d, k = 0.95) => { b.g.save(); b.g.translate(1.6, 2.6); b.fill(S, d, 0.36); b.g.restore(); return b.fill(S, d, k).line(S, 0.9, d, 0.7); };
    const eyes = (b, x, y, r) => both(b, () => b.dot(S, x, y, r * 1.5, r * 1.1, 0.5).dot(S, x, y, r, r * 0.8, 0.98).dot(S, x + 0.4, y, r * 0.4, r * 0.4, 0.3));
    return {
      bull(b) {
        field(b);
        both(b, () => { up(b, 'M34,30Q16,30 15,12Q23,22 38,20Z').fill(S, 'M31,33L13,37L28,44Z', 0.85); });
        up(b, 'M33,20Q50,14 67,20L70,38L62,64Q61,82 50,82Q39,82 38,64L30,38Z');
        b.fill(S, 'M38,62Q50,56 62,64Q61,82 50,82Q39,82 38,66Z', 0.83).line(S, 1.4, 'M42,78Q50,82 58,78', 0.4);
        for (const [x, y] of [[42, 22], [50, 19], [58, 22], [46, 27], [54, 27], [50, 32]]) b.dot(S, x, y, 3.6, 3, 0.72).dot(S, x - 0.8, y - 0.8, 2, 1.6, 1);
        eyes(b, 37, 43, 2.8); both(b, () => b.dot(S, 44, 70, 2.2, 1.6, 0.35).line(S, 1.2, 'M42,46Q43,56 41,62', 0.72));
      },
      lion(b) {
        field(b);
        for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.2832; up(b, 'M' + [[a - 0.24, 24], [a, 40], [a + 0.24, 24]].map(([t, r]) => (50 + Math.cos(t) * r).toFixed(1) + ',' + (50 + Math.sin(t) * r * 0.96).toFixed(1)).join('L') + 'Z', 0.78 + 0.14 * (i % 2)); }
        b.dot(S, 50, 50, 26, 26, 0.86); up(b, 'M31,38Q36,26 50,28Q64,26 69,38Q70,56 60,66Q56,78 50,78Q44,78 40,66Q30,56 31,38Z');
        b.fill(S, 'M45,44L55,44L58,58Q50,63 42,58Z', 0.88).fill(S, 'M44,57H56L50,63Z', 0.45).fill(S, 'M42,66Q50,62 58,66Q57,76 50,76Q43,76 42,66Z', 0.35); eyes(b, 40, 44, 3); both(b, () => b.line(S, 2, 'M34,38Q40,34 45,40', 0.65));
      },
      cockerel(b) {
        field(b);
        up(b, 'M20,56Q10,40 18,20Q26,34 34,40Q26,24 32,14Q38,34 46,42Q58,42 62,30L64,18Q70,12 77,18L84,22L77,25Q80,44 68,56Q58,66 44,62Q30,62 20,56Z');
        up(b, 'M66,16Q64,8 69,11Q71,5 74,10Q79,7 78,15L74,18Z', 0.84).fill(S, 'M77,25Q82,29 78,33Q74,31 75,26Z', 0.8).dot(S, 74, 19, 1.5, 1.5, 0.3);
        b.line(S, 1.3, 'M36,46Q48,44 60,50M34,51Q46,50 56,56M22,48Q20,36 21,28M34,34Q33,28 33,22', 0.62).line(S, 2.6, 'M46,62L44,84L38,86M44,84L50,86M56,61L60,84L54,86M60,84L66,86', 0.9);
      },
      eagle(b) {
        field(b);
        up(b, 'M44,44Q26,42 12,16Q14,40 24,54Q32,62 44,62Z', 0.88); up(b, 'M56,44Q74,42 88,16Q86,40 76,54Q68,62 56,62Z', 0.88);
        both(b, () => b.line(S, 1.4, 'M18,30Q28,46 42,48M20,40Q30,54 43,54M26,50Q34,58 43,59', 0.6));
        up(b, 'M42,30Q42,18 52,18Q60,18 62,26L66,29L60,31Q60,42 58,60L54,66H46L42,60Z').dot(S, 54, 25, 1.6, 1.6, 0.3).line(S, 1.2, 'M46,38Q50,41 55,38M45,46Q50,49 56,46', 0.65);
        up(b, 'M20,82Q26,72 42,76Q58,74 70,78L80,70L86,72L80,78Q84,84 76,86H26Z', 0.84).line(S, 2, 'M80,71L74,62M83,71L80,61', 0.84).dot(S, 80, 76, 1.2, 1.2, 0.3);
      },
      hermes(b) {
        field(b);
        up(b, 'M26,88Q28,66 42,62L43,54H57L58,62Q72,66 74,88Z', 0.82).line(S, 1.6, 'M36,68Q50,80 66,68', 0.6);
        up(b, 'M36,30Q50,20 64,30Q67,50 58,58Q50,64 42,58Q33,50 36,30Z'); eyes(b, 43, 42, 2.4); b.line(S, 1.6, 'M50,42L48,50H52M45,55Q50,57 55,55', 0.6);
        for (const x of [35, 38, 62, 65]) b.dot(S, x, 40 + (x % 3) * 3, 3.2, 3.6, 0.7);
        up(b, 'M28,32Q30,14 50,13Q70,14 72,32Q50,25 28,32Z', 0.9); both(b, () => up(b, 'M34,20Q20,16 12,6Q12,20 22,26Q28,29 34,27Z', 0.98).line(S, 1, 'M16,13Q24,22 32,23', 0.6));
      },
      gorgon(b) {
        field(b);
        for (let i = 0; i < 9; i++) { const a = -2.9 + i * 0.66, c = Math.cos(a), s = Math.sin(a) * 0.9; b.line(S, 5.5, 'M' + (50 + c * 24) + ',' + (48 + s * 24) + 'Q' + (50 + c * 36 - s * 7) + ',' + (48 + s * 36 + c * 7) + ' ' + (50 + c * 39 + s * 5) + ',' + (48 + s * 39 - c * 5), i % 2 ? 0.92 : 0.8); }
        up(b, 'M28,40Q32,24 50,24Q68,24 72,40Q74,60 62,72Q50,82 38,72Q26,60 28,40Z').dot(S, 50, 27, 20, 6, 0.75);
        eyes(b, 40, 44, 4); both(b, () => b.line(S, 2.2, 'M32,36Q40,32 47,39', 0.6)); b.fill(S, 'M46,54H54L57,59H43Z', 0.75).fill(S, 'M36,64Q50,60 64,64Q62,75 50,75Q38,75 36,64Z', 0.35).box(S, 41, 64, 18, 2.6, 0.98);
      },
      silenus(b) {
        field(b);
        up(b, 'M30,56Q24,84 38,86Q50,92 62,86Q76,84 70,56Z', 0.82); for (const [x, y] of [[34, 66], [40, 78], [60, 78], [66, 66], [33, 76], [67, 76], [46, 85], [54, 85]]) b.line(S, 1.6, 'M' + (x - 3) + ',' + (y - 4) + 'Q' + (x + 3) + ',' + y + ' ' + (x - 1) + ',' + (y + 5), 0.58);
        up(b, 'M30,36Q32,16 50,16Q68,16 70,36Q72,52 62,60H38Q28,52 30,36Z'); eyes(b, 40, 42, 2.8); both(b, () => { b.line(S, 2.4, 'M33,36Q40,32 46,37', 0.7).fill(S, 'M30,38L20,30L26,46Z', 0.88).line(S, 1, 'M38,24Q50,21 50,22', 0.72); });
        b.dot(S, 50, 51, 6, 4.6, 0.98).dot(S, 50, 53, 6, 2, 0.7).fill(S, 'M38,60Q50,54 62,60L50,64Z', 0.74).fill(S, 'M43,65Q50,62 57,65Q56,75 50,75Q44,75 43,65Z', 0.34);
        for (const x of [28, 38, 62, 72]) b.dot(S, x, 20 + Math.abs(x - 50) * 0.35, 5, 4, 0.8).dot(S, x - 1, 19 + Math.abs(x - 50) * 0.35, 2.4, 2, 1);
      },
      comedy(b) {
        field(b);
        up(b, 'M22,34Q22,12 50,12Q78,12 78,34L74,62Q68,86 50,86Q32,86 26,62Z').fill(S, 'M22,34Q22,12 50,12Q78,12 78,34Q64,24 50,26Q36,24 22,34Z', 0.76); for (let i = 0; i < 7; i++) b.line(S, 1.4, 'M' + (26 + i * 8) + ',28V' + (17 - Math.abs(i - 3) * -1.6), 0.56);
        both(b, () => b.line(S, 3, 'M30,42Q36,32 46,40', 0.68).fill(S, 'M32,46Q38,41 44,47Q38,52 32,46Z', 0.3)); b.fill(S, 'M46,46H54L58,57H42Z', 0.88).line(S, 1.2, 'M42,57H58', 0.55);
        b.fill(S, 'M32,62Q50,58 68,62Q64,82 50,82Q36,82 32,62Z', 0.8).fill(S, 'M37,65Q50,61 63,65Q60,78 50,78Q40,78 37,65Z', 0.3);
      },
      abundance(b) {
        field(b);
        up(b, 'M20,82Q12,74 22,68Q42,64 50,38L78,48Q70,78 34,86Q24,88 20,82Z', 0.88).line(S, 1.6, 'M32,68L40,84M44,58L58,76M50,44L74,56', 0.6).line(S, 3.4, 'M48,38L79,49', 0.98);
        for (const [x, y, r] of [[56, 34, 7], [70, 32, 8], [79, 42, 6.5], [66, 42, 6], [62, 22, 6], [74, 21, 5], [52, 23, 5]]) b.dot(S, x + 1.2, y + 1.8, r, r, 0.42).dot(S, x, y, r, r, 0.86).dot(S, x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.5, 1);
      },
      dove(b) {
        field(b);
        up(b, 'M10,60L32,48Q40,34 56,36Q60,22 70,22Q78,23 79,31L86,34L79,36Q80,54 64,62Q48,68 32,60L14,68Z');
        b.fill(S, 'M30,52Q44,36 62,44Q56,60 34,58Z', 0.8).line(S, 1.2, 'M36,54Q46,46 58,47M38,57Q48,52 55,52', 0.58).dot(S, 72, 29, 1.6, 1.6, 0.3).line(S, 2, 'M50,64L48,72M58,63L58,71', 0.85);
        b.line(S, 2.4, 'M20,80Q50,70 80,80', 0.86); for (const [x, y, a] of [[30, 77, -2.2], [40, 75, 1], [62, 75, -0.9], [72, 78, 0.8], [52, 74, 2]]) leaf(b, x, y, a, 11, S, 0.9);
      },
      rosette(b) {
        field(b); b.dot(S, 51, 52, 39, 39, 0.38).dot(S, 50, 50, 39, 39, 0.72);
        for (const [n, r, w, k] of [[8, 37, 0.36, 0.9], [8, 25, 0.34, 1]]) for (let i = 0; i < n; i++) { const a = (i + (r < 30 ? 0.5 : 0)) * 6.2832 / n, c = Math.cos(a), s = Math.sin(a), q = (t, l) => (50 + (c * Math.cos(t) - s * Math.sin(t)) * l).toFixed(1) + ',' + (50 + (s * Math.cos(t) + c * Math.sin(t)) * l).toFixed(1); b.fill(S, 'M50,50Q' + q(-w, r * 0.8) + ' ' + q(0, r) + 'Q' + q(w, r * 0.8) + ' 50,50Z', k).line(S, 1, 'M50,50L' + q(0, r * 0.85), 0.62); }
        b.dot(S, 50, 50, 8, 8, 0.6).dot(S, 49, 49, 6, 6, 1);
      },
    };
  })();

  /** Age: flecks where the paint has come away, and a little unevenness. The same on every start. */
  function weather(g, x, y, w, h, seed) {
    let s = seed;
    const r = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    for (let i = 0; i < (w * h) / 260; i++) {
      const lost = r() < 0.45, d = 0.5 + r() * r() * 2.6;
      g.fillStyle = lost ? 'rgba(255,255,255,' + (0.25 + r() * 0.5) + ')' : 'rgba(70,60,45,' + r() * 0.13 + ')';
      g.beginPath(); g.ellipse(x + r() * w, y + r() * h, lost ? d : d * 2.5, lost ? d * 0.7 : d * 1.6, r() * 3, 0, 7); g.fill();
    }
  }

  /** Paints them all: { canvas, cells: name -> [u0, v0, u1, v1] }, v from the top. */
  function paintAll() {
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), cells = {}, draw = Object.assign({}, SIGNS, SCENES, SHRINES, MOTIFS, FRIEZES, RELIEFS, LINTELS, PLAQUES), b = brush(g);
    [canvas.width, canvas.height] = SIZE;
    g.fillStyle = '#fff'; g.fillRect(0, 0, SIZE[0], SIZE[1]);
    let x = 0, y = 0, row = 0, n = 0;
    for (const name in Rome.wallart.PICTURES) {
      const shape = shapeOf(Rome.wallart.PICTURES[name]), [w, h] = PX[shape];
      if (x + w + 2 * GAP > SIZE[0] || (row && h !== row)) { x = 0; y += row + 2 * GAP; }
      row = h;
      const X = x + GAP, Y = y + GAP;
      g.save();
      g.beginPath(); g.rect(X, Y, w, h); g.clip();
      g.translate(X, Y); g.scale(w / UNITS[shape], w / UNITS[shape]);
      draw[name](b);
      g.restore();
      g.save(); g.beginPath(); g.rect(X, Y, w, h); g.clip(); weather(g, X, Y, w, h, 77 + 131 * n++); g.restore();
      cells[name] = [X / SIZE[0], Y / SIZE[1], (X + w) / SIZE[0], (Y + h) / SIZE[1]];
      x += w + 2 * GAP;
    }
    if (y + row + GAP > SIZE[1]) console.warn('wall art: the pictures do not fit their texture');
    return { canvas, cells };
  }

  // ------------------------------------------------------------------ the field
  const VERT = `attribute vec2 aUv;
    varying vec2 vUv; varying float vFade;
    uniform vec2 uReach;
    void main() {
      vUv = aUv;
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      vFade = 1.0 - smoothstep(uReach.x, uReach.y, length(p.xyz));
      gl_Position = projectionMatrix * p;
    }`;
  const FRAG = `uniform sampler2D uArt;
    varying vec2 vUv; varying float vFade;
    void main() { gl_FragColor = vec4(mix(vec3(1.0), texture2D(uArt, vUv).rgb, vFade), 1.0); }`;

  class WallArtField {
    constructor() {
      const { canvas, cells } = paintAll(), map = new THREE.CanvasTexture(canvas);
      map.flipY = false; // the cells count from the top
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      this.cells = cells;
      this.count = 0; // pictures drawn now
      const material = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG,
        uniforms: { uArt: { value: map }, uReach: { value: new THREE.Vector2(settings.fade, settings.reach) } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      });
      this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
      this.mesh.frustumCulled = false;
      this.mesh.visible = false;
      this.mesh.raycast = () => {}; // the wall behind it is what the crosshair and a prop in the hand find
      this.mesh.userData.castShadow = false;
      this._at = null;
      this._version = -1;
      this._grow(256);
    }

    _grow(n) {
      this._cap = Math.ceil(n * 1.3);
      const g = this.mesh.geometry, cap = this._cap, ix = new Uint32Array(cap * 6);
      g.dispose();
      const attr = (name, size) => { const a = new THREE.BufferAttribute(new Float32Array(cap * 4 * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a.array; };
      this._pos = attr('position', 3);
      this._uv = attr('aUv', 2);
      for (let i = 0; i < cap; i++) ix.set([0, 1, 2, 0, 2, 3].map((k) => i * 4 + k), i * 6);
      g.setIndex(new THREE.BufferAttribute(ix, 1));
    }

    /** Picks the pictures near `cam` again, if it has moved or a chunk has come or gone. */
    update(cam) {
      const store = Rome.writing.store, p = this._at;
      if (p && this._version === store.version && Math.hypot(cam.x - p[0], cam.y - p[1], cam.z - p[2]) < settings.step) return;
      this._version = store.version;
      this._at = [cam.x, cam.y, cam.z];
      const near = [], r = settings.reach + settings.step;
      for (const list of store.chunks.values()) {
        if (Math.hypot(list[0].x - cam.x, list[0].z - cam.z) > r + 160) continue; // no two of a chunk are farther apart
        for (const t of list) {
          if (t.entry.k !== 'p') continue;
          const dx = cam.x - t.x, dy = cam.y - t.y, dz = cam.z - t.z;
          if (dx * dx + dy * dy + dz * dz <= r * r && dx * t.ox + dz * t.oz > -settings.step) near.push(t);
        }
      }
      if (near.length > this._cap) this._grow(near.length);
      this.count = near.length;
      near.forEach((t, i) => {
        const c = this.cells[t.entry.pic], rx = t.oz, rz = -t.ox; // to the right, for someone in front of the wall
        [[-0.5, -0.5, 0, 3], [0.5, -0.5, 2, 3], [0.5, 0.5, 2, 1], [-0.5, 0.5, 0, 1]].forEach((q, j) => {
          const a = q[0] * t.w, v = i * 4 + j;
          this._pos[v * 3] = t.x + rx * a; this._pos[v * 3 + 1] = t.y + q[1] * t.h; this._pos[v * 3 + 2] = t.z + rz * a;
          this._uv[v * 2] = c[q[2]]; this._uv[v * 2 + 1] = c[q[3]];
        });
      });
      const g = this.mesh.geometry;
      g.setDrawRange(0, this.count * 6);
      for (const name of ['position', 'aUv']) {
        const a = g.getAttribute(name);
        a.clearUpdateRanges();
        a.addUpdateRange(0, this.count * 4 * a.itemSize);
        a.needsUpdate = this.count > 0;
      }
      this.mesh.visible = this.count > 0;
    }
  }

  WallArtField.settings = settings;
  WallArtField.paintAll = paintAll;
  Rome.WallArtField = WallArtField;
})(window.Rome);
