/**
 * Ornament: the paint on marble. Capitals, friezes, gables and the heads and clothes of statues
 * are plain blocks in the models; the shader draws the painted leaves, scrolls, faces and folds on them, so none of it adds a
 * triangle, a texture or a draw call. Which faces are painted is worked out by world/polychromy.js and world/statues.js.
 *
 * Such a face has the mark MARK (`MeshBuilder.mark`; on top of a hall's mark it stays a hall) and carries in place of texture
 * coordinates where on the ornament each corner lies: u, and v from 0 at the foot to 1 at the top, together with a code for the
 * kind of ornament and its variant (`at`). What u means depends on the kind:
 *   CAPITAL   -1 to 1 across the side of the block
 *   ARCHITRAVE, FRIEZE, CORNICE, WHOLE (all three on one beam), LOWER (the first two)   along it, in heights of the band
 *   GABLE     -1 to 1 along its foot
 *   HEAD, CLOTH   the angle round the figure over pi: 0 is its front
 * Close by the pattern is sharp; where it is finer than a pixel it gives way to its mean, so nothing shimmers. The paint is worn:
 * in patches the marble shows through.
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;
  /** A fraction of a mark, clear of PAINTABLE and LANE_GROUND (plan/schema.js), so the shader reads it as the mark below it elsewhere. */
  const MARK = 0.42;
  const KIND = { CAPITAL: 0, ARCHITRAVE: 1, FRIEZE: 2, CORNICE: 3, WHOLE: 4, LOWER: 5, GABLE: 6, HEAD: 7, CLOTH: 8 };
  const VARIANTS = 8;
  /** What the clothes of a statue are painted, by variant: the tunic or gown, the cloak or toga over it, and its border. */
  const CLOTHES = [
    ['paint_white', 'paint_white', 'paint_purple'], // a magistrate's toga
    ['paint_white', 'paint_red', 'paint_gold'],
    ['paint_ochre', 'paint_blue', 'paint_gold'],
    ['paint_white', 'paint_purple', 'paint_gold'],
    ['paint_rose', 'paint_green', 'paint_ochre'],
    ['paint_blue', 'paint_white', 'paint_red'],
    ['paint_white', 'paint_white', 'paint_red'],
    ['paint_white', 'paint_ochre', 'paint_red'],
  ];

  /** The second texture coordinate of a point `v` (0 to 1) up an ornament of `kind`. */
  const at = (kind, variant, v) => (kind * VARIANTS + variant) * 4 + 1 + Math.min(1, Math.max(0, v));

  /** The functions for the head of the fragment shader (render/textures.js). */
  const head = () => {
    const rgb = (key) => Rome.atmosphere.vec3(P[key], 1), K = KIND;
    const pick = (i) => CLOTHES.map((c, n) => (n < VARIANTS - 1 ? `v < ${n}.5 ? ` : '') + rgb(c[i])).join(' : ');
    return `
          /** 1 within \`r\` of 0, \`px\` being what a pixel covers. */
          float romeLine(float d, float r, float px) { return 1.0 - smoothstep(r - px, r + px, abs(d)); }
          vec3 romeGround(float v) { return mod(v, 2.0) < 0.5 ? ${rgb('paint_red')} : ${rgb('paint_blue')}; }
          /** The bands of an entablature: q.x along in heights of the band, q.y up it, both 0 to 1 a height; w what a pixel covers of them. */
          vec3 romeBand(int kind, vec2 q, vec2 w, float v, vec3 stone) {
            const vec3 gold = ${rgb('paint_gold')}, white = ${rgb('paint_white')}, red = ${rgb('paint_red')}, blue = ${rgb('paint_blue')}, green = ${rgb('paint_green')};
            vec3 ground = romeGround(v), other = romeGround(v + 1.0);
            float px = max(w.x, w.y), seen = 1.0 - smoothstep(0.12, 0.4, px);
            if (kind == ${K.ARCHITRAVE}) {
              // three plain faces with a painted fillet over each, and a row of leaves along the top
              vec3 c = mix(stone, white, 0.35);
              c = mix(c, ground, romeLine(q.y - 0.3, 0.025, w.y));
              c = mix(c, other, romeLine(q.y - 0.58, 0.03, w.y));
              float on = smoothstep(0.84 - w.y, 0.84 + w.y, q.y), x = abs(fract(q.x * 4.0) - 0.5) * 2.0, y = (q.y - 0.84) / 0.16;
              vec3 leaf = mix(ground, gold, 1.0 - smoothstep(-0.12 - w.x * 6.0, 0.12 + w.x * 6.0, x - 0.85 * (1.0 - y * y)));
              return mix(c, mix(mix(ground, gold, 0.55), leaf, 1.0 - smoothstep(0.05, 0.14, px)), on);
            }
            if (kind == ${K.CORNICE}) {
              // white dentils on a red ground, eggs over them, and a gilded lip
              float x = q.x * 3.2, d = romeLine(fract(x) - 0.5, 0.3, w.x * 3.2);
              vec3 c = mix(red, white, mix(0.6, d, seen)) ;
              float e = length(vec2((fract(q.x * 2.2) - 0.5) / 0.4, (q.y - 0.56) / 0.17));
              vec3 egg = mix(blue, mix(white, gold, 0.4), mix(0.55, 1.0 - smoothstep(0.85, 1.0 + px * 5.0, e), seen));
              c = mix(c, egg, smoothstep(0.38 - w.y, 0.38 + w.y, q.y));
              c = mix(c, gold, romeLine(q.y - 0.37, 0.03, w.y));
              return mix(c, mix(white, gold, 0.55), smoothstep(0.78 - w.y, 0.78 + w.y, q.y));
            }
            // the frieze: a scroll of leaves, garlands between ox skulls, or palmettes, gilded on a red or a blue ground
            float style = floor(v * 0.5), on = 0.0, tone = 1.0;
            vec3 c = ground, mean = mix(ground, gold, 0.34);
            vec2 p = vec2(q.x, (q.y - 0.5) / 0.76); // the field between the borders, -0.5 to 0.5
            if (style < 1.5) {
              float x = p.x / 1.05, n = floor(x), s = mod(n, 2.0) < 0.5 ? 1.0 : -1.0;
              vec2 o = vec2((fract(x) - 0.5) * 1.05, p.y * s + 0.02); // each half wave holds one coil, turned over from the next
              float r = length(o), a = atan(o.y, o.x);
              float coil = romeLine(fract((r - a * 0.0276) / 0.1733) - 0.5, 0.17, px * 5.8) * step(r, 0.4) * step(0.1, r);
              float flower = 1.0 - smoothstep(0.0, px + 0.03, r - 0.085 - 0.035 * cos(a * 5.0));
              float leaf = 1.0 - smoothstep(-0.02 - px, 0.02 + px, abs(r - 0.44) - 0.05 * (0.6 + 0.6 * sin(a * 9.0)));
              on = max(max(coil, flower), leaf * step(abs(p.y), 0.5));
              c = mix(ground, gold, on);
              c = mix(c, white, flower * 0.7);
            } else if (style < 2.5) {
              float x = p.x / 1.9, f = (fract(x) - 0.5) * 2.0, sag = 0.2 - 0.42 * (1.0 - f * f), y = p.y - sag;
              float hang = 1.0 - smoothstep(-px, px, abs(y) - 0.1 - 0.06 * (1.0 - f * f));
              vec2 bit = floor(vec2(p.x * 11.0, p.y * 11.0));
              vec3 leaves = romeHash(bit) > 0.7 ? red * 1.25 : (romeHash(bit + 9.0) > 0.7 ? gold : green * 1.15);
              c = mix(ground, mix(green, gold, 0.25), hang);
              c = mix(c, leaves, hang * (1.0 - smoothstep(0.03, 0.09, px)));
              float rose = length(vec2(f * 0.95, p.y - 0.24));
              c = mix(c, gold, 1.0 - smoothstep(-px, px, rose - 0.14)); // a rosette over each swag
              vec2 k = vec2((1.0 - abs(f)) * 0.95, p.y);
              float skull = 1.0 - smoothstep(-px, px, k.x - (p.y > 0.05 ? 0.17 : 0.09 + 0.16 * max(p.y + 0.3, 0.0)));
              c = mix(c, white, skull * step(-0.32, p.y) * step(p.y, 0.24)); // the ox skull it hangs from
              mean = mix(mix(ground, green, 0.35), gold, 0.2);
            } else {
              float x = p.x / 0.72, f = (fract(x) - 0.5) * 1.44, up = mod(floor(x), 2.0) < 0.5 ? 1.0 : -1.0;
              vec2 o = vec2(f, p.y * up + 0.36);
              float a = atan(o.x, o.y), r = length(o);
              on = 1.0 - smoothstep(-px, px + 0.02, r - 0.74 * (0.55 + 0.45 * abs(cos(a * 4.0))) * (1.0 - 0.35 * abs(a)));
              c = mix(ground, up > 0.0 ? gold : white, on * step(abs(a), 1.45));
              c = mix(c, other, 1.0 - smoothstep(-px, px, r - 0.13));
            }
            c = mix(mean, c, seen);
            return mix(c, gold, max(romeLine(q.y - 0.05, 0.05, w.y), romeLine(q.y - 0.95, 0.05, w.y)));
          }
          vec3 romeOrnament(vec2 uv, vec2 dx, vec2 dy, vec3 stone, vec3 world) {
            float code = floor(uv.y * 0.25), v = mod(code, ${VARIANTS}.0);
            int kind = int(code / ${VARIANTS}.0 + 0.001);
            vec2 q = vec2(uv.x, uv.y - code * 4.0 - 1.0), w = max(abs(dx) + abs(dy), vec2(1e-4)) * 0.7;
            const vec3 gold = ${rgb('paint_gold')}, white = ${rgb('paint_white')};
            vec3 ground = romeGround(v), c;
            float px = max(w.x, w.y), wear = 0.75;
            if (kind == ${K.CAPITAL}) {
              // Corinthian: two rows of gilded leaves, a coil at each corner and a slab with a flower on top
              float seen = 1.0 - smoothstep(0.1, 0.3, px), on = 0.0, rib = 0.0;
              vec2 p = q;
              for (int i = 0; i < 2 + int(uNought); i++) {
                // the tall row stands behind; each leaf is lobed and bends out at its tip
                float x = p.x * 1.5 + (i == 0 ? 0.0 : 0.5), h = i == 0 ? 0.8 : 0.5, y = p.y / h;
                float f = abs(fract(x) - 0.5) * 2.0, wide = (0.5 + 0.42 * sin(min(y, 1.0) * 2.7)) * sqrt(max(1.0 - y * y * y * y, 0.0)) - 0.11 * (0.5 + 0.5 * sin(y * 25.0));
                float leaf = 1.0 - smoothstep(-w.x * 3.0, w.x * 3.0, f - wide);
                on = max(on * (1.0 - 0.45 * step(f, wide + 0.16) * step(y, 1.05)), leaf); // the near row throws a little shade on the far one
                rib = max(rib * (1.0 - leaf), leaf * romeLine(f, 0.05, w.x * 3.0) * step(y, 0.8));
              }
              vec2 o = vec2(abs(p.x) - 0.74, (p.y - 0.72) * 1.1);
              float r = length(o), coil = 1.0 - smoothstep(-px, px, r - 0.17);
              c = mix(ground, gold, on);
              c = mix(c, gold * vec3(0.62, 0.5, 0.4), rib * 0.6);
              c = mix(c, mix(gold, ground, romeLine(r - 0.09, 0.025, px)), coil);
              c = mix(mix(ground, gold, 0.62), c, seen);
              c = mix(c, mix(white, gold, 0.25), smoothstep(0.87 - w.y, 0.87 + w.y, p.y));
              c = mix(c, romeGround(v + 1.0), 1.0 - smoothstep(-px, px, length(vec2(p.x, (p.y - 0.9) * 0.9)) - 0.11));
            } else if (kind < ${K.GABLE}) {
              // a band by itself, or one beam for several: architrave, frieze and cornice, or the first two
              int part = kind;
              float lo = 0.0, hi = 1.0;
              if (kind >= ${K.WHOLE}) {
                vec2 cut = kind == ${K.WHOLE} ? vec2(0.34, 0.7) : vec2(0.45, 1.01);
                part = q.y < cut.x ? ${K.ARCHITRAVE} : q.y < cut.y ? ${K.FRIEZE} : ${K.CORNICE};
                lo = q.y < cut.x ? 0.0 : q.y < cut.y ? cut.x : cut.y; hi = q.y < cut.x ? cut.x : min(q.y < cut.y ? cut.y : 1.0, 1.0);
              }
              c = romeBand(part, vec2(q.x, q.y - lo) / (hi - lo), w / (hi - lo), v, stone);
            } else if (kind == ${K.GABLE}) {
              // the field of a pediment: a gilded wreath in the middle and scrolls that run out into the corners
              float edge = (1.0 - abs(q.x)) - q.y, slope = w.x + w.y;
              vec2 p = vec2(q.x * 4.4, q.y);
              float r = length(p - vec2(0.0, 0.4)), a = atan(p.y - 0.4, p.x), x = abs(p.x) - 0.42;
              float room = max(1.0 - abs(q.x) - 0.1, 0.0) * 0.5, wave = room * (0.95 + 0.75 * sin(x * 4.2));
              float on = romeLine(r - 0.27, 0.045 + 0.018 * sin(a * 14.0), px * 3.0);
              on = max(on, 1.0 - smoothstep(-px * 3.0, px * 3.0, r - 0.13));
              float stem = romeLine(q.y - wave, 0.028, px * 3.0) * step(0.0, x);
              float s = x * 4.2 / 3.14159 + 0.5, k = floor(s), side = mod(k, 2.0) < 0.5 ? -1.0 : 1.0;
              vec2 o = vec2((s - k - 0.5) * 0.748, q.y - room * (0.95 - side * 0.25));
              float coil = romeLine(length(o) - room * 0.3, 0.022, px * 3.0) + 1.0 - smoothstep(-px * 3.0, px * 3.0, length(o) - room * 0.14);
              on = max(on, max(stem, min(coil, 1.0) * step(0.1, x)) * step(0.12, room));
              c = mix(ground, gold, on * (1.0 - smoothstep(0.03, 0.09, px)) + 0.16 * smoothstep(0.03, 0.09, px));
              float rim = max(1.0 - smoothstep(0.05 - slope, 0.05 + slope, edge), 1.0 - smoothstep(0.05 - w.y, 0.05 + w.y, q.y));
              c = mix(c, gold, rim);
              wear = 0.55;
            } else if (kind == ${K.HEAD}) {
              // a face: hair round it and over the brow, brows, eyes and lips
              vec3 skin = v < 3.5 ? ${rgb('paint_skin')} : ${rgb('paint_skin_pale')}, hair = mod(v, 4.0) < 1.5 ? ${rgb('paint_hair')} : mod(v, 4.0) < 2.5 ? ${rgb('paint_hair_dark')} : ${rgb('paint_hair_fair')};
              float x = abs(q.x), brow = 0.84 - 0.55 * x * x, seen = 1.0 - smoothstep(0.03, 0.09, px);
              float locks = max(smoothstep(brow - w.y, brow + w.y, q.y), smoothstep(0.43 - w.x, 0.43 + w.x, x) * smoothstep(0.24, 0.3, q.y));
              c = mix(skin, skin * vec3(1.05, 0.84, 0.78), (1.0 - smoothstep(0.05, 0.12, length(vec2(x - 0.2, (q.y - 0.5) * 0.7)))) * 0.6);
              c = mix(c, hair, romeLine(q.y - 0.705 + 0.3 * abs(x - 0.13), 0.012, w.y) * romeLine(x - 0.14, 0.075, w.x) * seen);
              float eye = length(vec2((x - 0.135) / 0.058, (q.y - 0.63) / 0.03));
              c = mix(c, white, (1.0 - smoothstep(0.8, 1.0 + px * 10.0, eye)) * seen);
              c = mix(c, vec3(0.03, 0.02, 0.015), (1.0 - smoothstep(0.0, 0.02 + px, length(vec2(x - 0.135, (q.y - 0.632) * 0.8)) - 0.017)) * seen);
              c = mix(c, vec3(0.42, 0.1, 0.07), (1.0 - smoothstep(0.75, 1.0 + px * 8.0, length(vec2(x / 0.075, (q.y - 0.43) / 0.02)))) * seen);
              c = mix(c, hair * (0.75 + 0.4 * sin(q.x * 70.0 + q.y * 9.0) * seen * 0.6 + 0.2), locks);
              wear = 0.3;
            } else {
              // clothes: a tunic, a cloak or toga drawn across it from the left shoulder, its border, and the folds of both
              vec3 under = ${pick(0)}, over = ${pick(1)}, hem = ${pick(2)};
              float edge = q.y - 0.62 - 0.55 * q.x, cloak = smoothstep(-w.y - w.x, w.y + w.x, -edge) * smoothstep(0.1, 0.13, q.y);
              if (abs(q.x) > 0.5) cloak = smoothstep(0.1, 0.13, q.y);
              float fold = sin(q.x * 26.0 + q.y * 7.0) * 0.5 + sin(q.x * 47.0 - q.y * 11.0) * 0.3;
              c = mix(under, over, cloak);
              c = mix(c, hem, romeLine(edge + 0.045, 0.035, px) * step(abs(q.x), 0.5));
              c = mix(c, hem, max(romeLine(q.y - 0.125, 0.025, w.y), romeLine(q.y - 0.02, 0.022, w.y)));
              c *= 1.0 + 0.16 * fold * (1.0 - smoothstep(0.03, 0.1, px));
              wear = 0.4;
            }
            // old paint: thin in patches, where the stone shows, and never quite even
            vec2 m = world.xz * vec2(1.0, 0.83) + world.y * vec2(0.61, 1.0);
            float patchy = romeNoise(m * 1.7) * 0.55 + romeNoise(m * 6.1 + 5.0) * 0.45, grain = dot(stone, vec3(0.3333)) / ${(() => { const c = new THREE.Color(P.marble); return ((c.r + c.g + c.b) / 3).toFixed(4); })()};
            c *= 0.55 + 0.45 * clamp(grain, 0.4, 1.4);
            return mix(c, stone, smoothstep(0.6, 0.82, patchy) * wear * 0.8);
          }`;
  };

  /** After the colour of the surface is known (`#include <color_fragment>`). */
  const color = 'if (vOrnament > 0.5) diffuseColor.rgb = romeOrnament(vTexUv, rdx, rdy, diffuseColor.rgb, vWorld);';

  Rome.ornament = { MARK, KIND, VARIANTS, CLOTHES, at, head, color };
})(window.Rome);
