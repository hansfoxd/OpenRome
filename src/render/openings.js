/**
 * Openings: what is seen in a window or a doorway that has no real room behind it. An opening is one flat
 * rectangle of the palette key `shadow` at the back of its reveal. MeshBuilder (world/massing.js) finds these faces by their
 * colour and writes, in the texture coordinates such a face does not use, where on the opening each corner lies and a code for
 * its size and closing. The shader (render/textures.js) then draws the room behind it: it follows the line of sight through the
 * rectangle to a floor, a ceiling and walls that are not there, lit by the sky through the opening, by the sun where the sun really
 * falls in, and by a lamp after dark. In front of the room stands a closing: shutters, one leaf, a lattice, a curtain or a plank door.
 *
 * Nothing here adds a triangle, a texture or a draw call. A new generator only draws its opening as one `shadow` rectangle to get
 * all of it; the marks DOOR and ARCH (`Emit.mark`, `MeshBuilder.mark`) say that it starts at the floor or has a round head.
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;
  const DOOR = 12, ARCH = 13; // marks of a `shadow` face, clear of those of Rome.shoplife.MARK, which reach the shader
  /** Closings, by their number in the shader; the shares are estimates. An opening narrower than OWN has its joinery as geometry (K09). */
  const ROOM = 0, SHUT = 1, LEAF = 2, LATTICE = 3, CURTAIN = 4, PLANKS = 5, AJAR = 6;
  const SHARES = {
    small: [[ROOM, 65], [CURTAIN, 35]],
    grille: [[LATTICE, 80], [ROOM, 20]],
    vent: [[LATTICE, 65], [ROOM, 35]],
    window: [[ROOM, 26], [SHUT, 16], [LEAF, 20], [LATTICE, 14], [CURTAIN, 24]],
    arch: [[ROOM, 28], [LEAF, 20], [LATTICE, 20], [CURTAIN, 32]],
    door: [[PLANKS, 45], [AJAR, 25], [ROOM, 30]],
  };
  const OWN = 0.92, VENT = 0.85, LEAST = 0.35; // m: narrower than OWN; lower than VENT; smaller than LEAST is a plain dark hole

  function hash(x, y) {
    let h = Math.imul(Math.round(x * 4) + 40009, 374761393) ^ Math.imul(Math.round(y * 4) + 9001, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  }

  /**
   * The code of an opening `w` by `h` m whose middle lies `along` its wall at sill height `y`: a whole number below 2^23, so a
   * float holds it: 6 bits of width and 7 of height in tenths of a metre, 1 for a round head, 3 of closing, 6 of seed.
   */
  function code(along, y, w, h, mark) {
    const kind = mark === DOOR ? 'door' : w < OWN ? (h < VENT ? 'grille' : 'small') : h < VENT ? 'vent' : mark === ARCH ? 'arch' : 'window';
    const r = hash(along, y), list = SHARES[kind];
    let roll = r % 100, closing = ROOM;
    for (const [k, share] of list) { if (roll < share) { closing = k; break; } roll -= share; }
    const wi = Math.min(63, Math.max(1, Math.round(w * 10))), hi = Math.min(127, Math.max(1, Math.round(h * 10)));
    return (((wi * 128 + hi) * 2 + (mark === ARCH ? 1 : 0)) * 8 + closing) * 64 + ((r >>> 8) & 63);
  }

  const u = [0, 0, 0, 0];
  /**
   * For a triangle a, b, c of a `shadow` face: { layer, at: [u, v of each corner] } if it is half of an upright rectangle large
   * enough to look into, else null. Both halves of the rectangle have its box, so each finds the same opening on its own.
   */
  function face(a, b, c, mark) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, nz);
    if (l < 1e-6 || Math.abs(ny) > 0.05 * l) return null;
    const ex = -nz / l, ez = nx / l; // along the wall, as the shader has it from the normal
    u[0] = a[0] * ex + a[2] * ez; u[1] = b[0] * ex + b[2] * ez; u[2] = c[0] * ex + c[2] * ez;
    const u0 = Math.min(u[0], u[1], u[2]), w = Math.max(u[0], u[1], u[2]) - u0;
    const y0 = Math.min(a[1], b[1], c[1]), h = Math.max(a[1], b[1], c[1]) - y0;
    if (w < LEAST || h < LEAST || Math.abs(l - w * h) > 0.02 * w * h) return null;
    const m = u0 + w / 2;
    return { layer: -2 - code(m, y0, w, h, mark), at: [u[0] - m, a[1] - y0, u[1] - m, b[1] - y0, u[2] - m, c[1] - y0] };
  }

  // ------------------------------------------------------------------ the shader
  /** Of the windows, those shut at night: where no lamp is ever lit, and where one is (its light comes through the cracks). Estimates. */
  const NIGHT = { dark: 0.95, lit: 0.4 };
  const NEAR = [80, 130]; // m: rooms are drawn up to here, then melt into one dim tone
  const rgb = (key) => Rome.atmosphere.vec3(P[key], 1);
  const pickOf = (r, keys) => keys.slice(1).reduceRight((s, k, i) => `(${r} < ${((i + 1) / keys.length).toFixed(3)} ? ${rgb(keys[i])} : ${s})`, rgb(keys[keys.length - 1]));

  /** Functions, for the head of the fragment shader. `vTexUv` is metres from the middle of the sill, `vTexLayer` the code. */
  const head = () => `
          struct RomeRoom { vec3 front; float cover; vec3 wall; float sky; float sun; vec3 lamp; float crack; };
          /** The closing \`kind\` of a window \`h\` high as it is now: one house after the other shuts its windows as it gets dark. */
          float romeKind(float kind, float seed, float h) {
            if (kind == ${SHUT}.0 || kind == ${LATTICE}.0 || kind >= ${PLANKS}.0 || h > 1.95) return kind;
            float share = romeHash(vec2(seed, 71.1)) * 0.97 + 0.02 > 0.75 ? ${NIGHT.dark.toFixed(2)} : ${NIGHT.lit.toFixed(2)};
            return romeHash(vec2(seed, 97.3)) < uWindows * share ? ${SHUT}.0 : kind;
          }
          /** How much of the opening its closing covers at \`q\`, 0 to 1; \`px\` is the size of a pixel there. */
          float romeClosing(vec2 q, float w, float h, float arch, int kind, float r, float px) {
            float side = r < 0.5 ? -1.0 : 1.0;
            if (kind == ${SHUT} || kind == ${PLANKS}) return 1.0;
            if (kind == ${LEAF} || kind == ${AJAR}) return step(0.0, q.x * side);
            if (kind == ${LATTICE}) {
              float cell = w > 1.6 ? 0.29 : 0.19, bar = w > 1.6 ? 0.038 : 0.026;
              vec2 g = abs(fract(vec2(q.x + 0.5 * cell, q.y) / cell) - 0.5) * cell;
              vec2 b = 1.0 - smoothstep(bar - px, bar + px, g);
              return mix(max(b.x, b.y), 0.35, smoothstep(0.25, 0.8, px / cell * 2.0));
            }
            if (kind == ${CURTAIN}) {
              float drop = h * (0.3 + 0.4 * fract(r * 7.0)) + 0.05 * sin(q.x * 5.0 + r * 40.0);
              if (fract(r * 3.0) < 0.5) return smoothstep(drop - px, drop + px, q.y); // let down part of the way
              float x = (q.x * side + 0.5 * w) / w, hem = 0.5 + 0.2 * q.y / h; // or drawn to one side and gathered there
              return 1.0 - smoothstep(hem - px / w, hem + px / w, x);
            }
            return 0.0;
          }
          RomeRoom romeRoom(vec2 at, float px) {
            float c = -vTexLayer - 2.0;
            float seed = mod(c, 64.0); c = floor(c / 64.0);
            int kind = int(mod(c, 8.0) + 0.5); c = floor(c / 8.0);
            float arch = mod(c, 2.0); c = floor(c / 2.0);
            float h = mod(c, 128.0) * 0.1, w = floor(c / 128.0) * 0.1;
            int own = kind;
            kind = int(romeKind(float(kind), seed, h) + 0.5);
            float r1 = romeHash(vec2(seed, 3.7)), r2 = romeHash(vec2(seed, 17.3)), r3 = romeHash(vec2(seed, 41.9)), r4 = romeHash(vec2(seed, 71.1));
            bool door = kind >= ${PLANKS} || (kind == ${ROOM} && h > 1.95 && arch < 0.5);
            RomeRoom R;
            R.lamp = vec3(0.0); R.sun = 0.0; R.sky = 0.5; R.crack = 0.0;
            // the closing: planks, slats or cloth, on the face itself and lit as a wall is
            R.cover = romeClosing(at, w, h, arch, kind, r1, px);
            if (kind == ${CURTAIN}) {
              R.front = ${pickOf('r3', ['woolRed', 'woolOchre', 'cloth', 'woolBlue', 'woolUndyed'])};
              R.front *= 0.8 + 0.2 * sin(at.x * 21.0 + 2.0 * sin(at.y * 1.3 + r2 * 9.0));
            } else {
              R.front = kind == ${LATTICE} ? ${rgb('timber')} : ${pickOf('r3', ['timber', 'wood_weathered', 'timber', 'painted_red_faded', 'wood_weathered', 'woolGreen'])};
              if (kind != ${LATTICE}) {
                float n = floor(at.x / 0.17), e = abs(fract(at.x / 0.17) - 0.5) * 0.17;
                R.front *= 0.8 + 0.3 * romeHash(vec2(n, seed));
                R.front *= 1.0 - 0.6 * smoothstep(0.085 - 0.012 - px, 0.085, e) * (1.0 - smoothstep(0.02, 0.09, px)); // between the planks
                R.front *= 1.0 - 0.8 * (1.0 - smoothstep(0.012, 0.012 + px, abs(at.x))); // between the leaves
                if (own != kind) R.crack = max(0.35 * smoothstep(0.085 - 0.007 - px, 0.085, e) * step(0.45, romeHash(vec2(n, seed + 5.0))), 1.0 - smoothstep(0.008, 0.008 + px, abs(at.x))) * (1.0 - smoothstep(0.02, 0.09, px));
                float b = min(abs(at.y - 0.16 * h), abs(at.y - 0.84 * h));
                R.front *= b < 0.07 ? 1.22 : (b < 0.1 ? 0.7 : 1.0); // the battens, and their shadow
              }
            }
            R.wall = vec3(0.0);
            if (R.cover > 0.99) return R;
            // the room: the line of sight in the opening's own frame, x along the wall, y up, z into the house
            vec3 d = vWorld - cameraPosition;
            vec2 e = vec2(-vWN.z, vWN.x);
            vec3 D = vec3(dot(d.xz, e), d.y, max(-dot(d.xz, vWN.xz), 1e-3));
            float fl = door ? 0.0 : -0.95, top = h + (door ? 0.5 : 0.35), deep = 2.6 + 2.2 * r2;
            float xl = -0.5 * w - 0.35 - 1.6 * r3, xr = 0.5 * w + 0.35 + 1.6 * r4;
            vec3 t = vec3(((D.x > 0.0 ? xr : xl) - at.x) / (abs(D.x) < 1e-4 ? 1e-4 : D.x), ((D.y > 0.0 ? top : fl) - at.y) / (abs(D.y) < 1e-4 ? 1e-4 : D.y), deep / D.z);
            t.xy = abs(t.xy);
            float s = min(t.x, min(t.y, t.z));
            vec3 p = vec3(at, 0.0) + D * s, n;
            vec3 plaster = ${pickOf('r1', ['plaster_cream', 'stucco_ochre', 'stucco_white', 'plaster_ochre_faded', 'plaster_patch', 'painted_red_faded', 'plaster_cream'])};
            float up = p.y - fl;
            if (s == t.y) {
              n = vec3(0.0, D.y > 0.0 ? -1.0 : 1.0, 0.0);
              if (D.y > 0.0) R.wall = ${rgb('timber')} * (abs(fract(p.x / 0.7) - 0.5) < 0.16 ? 0.55 : 1.0); // the beams and the boards over them
              else R.wall = r4 < 0.6 ? ${rgb('cocciopesto')} : ${rgb('mosaic')};
            } else {
              n = s == t.x ? vec3(D.x > 0.0 ? -1.0 : 1.0, 0.0, 0.0) : vec3(0.0, 0.0, -1.0);
              R.wall = up < 0.95 ? ${pickOf('r4', ['painted_red', 'plaster_soot', 'painted_red_faded'])} : plaster;
              if (abs(up - 0.98) < 0.03) R.wall = ${rgb('stucco_white')};
              if (s == t.z) { // against the back wall: a chest, a shelf of jars, a hanging or the door to the next room
                float x = p.x - mix(xl + 0.8, xr - 0.8, r2);
                if (r3 < 0.35) {
                  if (abs(x) < 0.55 && up < 0.7) R.wall = ${rgb('timber')} * (abs(up - 0.52) < 0.02 ? 0.4 : 0.9);
                } else if (r3 < 0.65) {
                  if (abs(x) < 0.7 && abs(up - 1.45) < 0.035) R.wall = ${rgb('timber')};
                  else if (abs(x) < 0.62 && up > 1.48 && up < 1.75 && abs(fract(x / 0.25) - 0.5) < 0.3) R.wall = ${rgb('terracotta')};
                } else if (r3 < 0.85) {
                  if (abs(x) < 0.45 && up < 2.05) R.wall = ${rgb('shadow')};
                } else if (abs(x) < 0.8 && up > 1.1 && up < 2.1) R.wall = ${rgb('woolRed')};
              }
            }
            // the light of the sky and the street through the opening, less with the distance from it, and what the walls pass on
            vec3 q = p - vec3(0.0, 0.5 * h, 0.0);
            float area = w * h * (1.0 - 0.65 * (kind == ${LEAF} || kind == ${AJAR} || kind == ${CURTAIN} ? 0.7 : (kind == ${LATTICE} ? 0.5 : 0.0)));
            float facing = n.y > 0.5 ? 1.0 : (n.y < -0.5 ? 0.45 : 0.75);
            R.sky = 0.55 * (facing + 0.2) + 1.9 * facing * area / (area + 1.8 * dot(q, q));
            R.wall *= vec3(1.06, 1.0, 0.9); // thrown about between the walls, the light of the sky turns warm
            // the sun, where it comes through: back along its light to the plane of the opening
            vec3 S = vec3(dot(R_SUN_DIR.xz, e), R_SUN_DIR.y, dot(R_SUN_DIR.xz, vWN.xz)); // z out of the house
            float nl = max(dot(n * vec3(1.0, 1.0, -1.0), S), 0.0);
            if (S.z > 0.02 && nl > 0.0) {
              vec2 o = p.xy + S.xy * (p.z / S.z);
              float in1 = step(abs(o.x), 0.5 * w) * step(0.0, o.y) * step(o.y, h);
              float y1 = o.y - (h - 0.5 * w);
              if (arch > 0.5 && y1 > 0.0) in1 *= step(length(vec2(o.x, y1)), 0.5 * w);
              if (in1 > 0.0) {
                vec3 out0 = vWorld + vec3(e.x * (o.x - at.x), o.y - at.y, e.y * (o.x - at.x)) + vec3(vWN.x, 0.0, vWN.z) * 0.6;
                R.sun = nl * in1 * (1.0 - romeClosing(o, w, h, arch, kind, r1, max(px, 0.02))) * romeSunAt(out0);
              }
            }
            // after dark, in some houses, a lamp on a stand to one side
            if (uWindows > 0.01) {
              float on = step(r4 * 0.97 + 0.02, uWindows * 0.75);
              vec3 lp = p - vec3(r2 < 0.5 ? xl + 0.6 : xr - 0.6, 1.3 + fl, 0.62 * deep);
              float flick = 0.88 + 0.12 * sin(uTime * (3.0 + 5.0 * r1) + seed);
              R.lamp = R_WINDOW * on * flick / (0.35 + dot(lp, lp) * 0.55);
            }
            return R;
          }`;

  /** After the colour of the face is known: the closing and the room take its place. `rmOn` is 1 on an opening, 0 elsewhere. */
  const COLOR = () => `
          vec2 rmW = fwidth(vTexUv);
          float rmOn = 0.0, rmSky = 1.0; vec3 rmSun = vec3(0.0), rmFront = vec3(0.0), rmGlow = vec3(0.0);
          if (vTexLayer < -1.5 && dot(vColor.rgb - R_WINDOW_KEY, vColor.rgb - R_WINDOW_KEY) < 0.0004) {
            rmOn = 1.0;
            float rmFar = smoothstep(${NEAR[0].toFixed(1)}, ${NEAR[1].toFixed(1)}, vTexDist), rmC = -vTexLayer - 2.0;
            float rmK = romeKind(mod(floor(rmC / 64.0), 8.0), mod(rmC, 64.0), mod(floor(rmC / 1024.0), 128.0) * 0.1);
            vec3 dim = vec3(0.1, 0.083, 0.064), wood = ${rgb('timber')} * 0.75;
            vec3 plain = rmK == ${SHUT}.0 || rmK == ${PLANKS}.0 ? wood : (rmK == ${ROOM}.0 ? dim : mix(dim, wood, 0.4));
            diffuseColor.rgb = plain; rmFront = plain;
            rmGlow = R_WINDOW * 0.5 * (rmK == ${SHUT}.0 || rmK == ${PLANKS}.0 ? 0.0 : step(romeHash(vec2(mod(rmC, 64.0), 71.1)) * 0.97 + 0.02, uWindows * 0.75)) * (1.0 - smoothstep(350.0, 600.0, vTexDist));
            if (rmFar < 1.0) {
              RomeRoom rm = romeRoom(vTexUv, max(max(rmW.x, rmW.y), 1e-4) * 0.7);
              float see = 1.0 - rm.cover;
              // seen through one factor for the light of the sky, the two are weighed by their own light here
              rmFront = mix(rm.front * rm.cover, rmFront, rmFar);
              diffuseColor.rgb = mix(rm.front * rm.cover * 1.25 + rm.wall * rm.sky * see, diffuseColor.rgb, rmFar);
              rmSun = rm.wall * rm.sun * see * (1.0 - rmFar);
              if (rm.crack > 0.0) rm.crack *= step(romeHash(vec2(mod(rmC, 64.0), 71.1)) * 0.97 + 0.02, uWindows * 0.75);
              rmGlow = mix(rm.wall * rm.lamp * see + R_WINDOW * rm.crack * 0.8 + (rmK == ${CURTAIN}.0 ? rm.front * rm.cover * rm.lamp * 0.25 : vec3(0.0)), rmGlow, rmFar);
            }
          }`;

  /** Where the light is known: the sun lies on the closing as computed, on the room as traced. */
  const LIGHT = `
            if (rmOn > 0.5) {
              reflectedLight.directDiffuse *= rmFront / max(diffuseColor.rgb, vec3(1e-4));
              #if NUM_DIR_LIGHTS > 0
              reflectedLight.directDiffuse += rmSun * RECIPROCAL_PI * directionalLights[0].color;
              #endif
            }`;

  Rome.openings = { DOOR, ARCH, face, code, head, color: COLOR, light: LIGHT };
})(window.Rome);
