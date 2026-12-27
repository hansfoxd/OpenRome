/**
 * Tasks: what the people of the crowd do with their hands while they stand or sit in one place, and how they stand when they do nothing.
 * The vertex shader of render/crowd.js works it all out from the clock, as render/mouths.js does for the mouths, so it costs the
 * processor nothing for anybody, and it is only drawn on the people near by.
 *
 * What somebody does is a number, the place in LIST, kept in the phase of their row beside the gesture of who speaks
 * (`Rome.mouths.turns(key, mouth)`). Words come before work: who speaks lets it rest, and goes on after the last line.
 *
 * A task says where the hands are: `hand`, in metres on somebody 1.7 m tall who looks along z: x out from the middle on the side of that
 * hand, y up, z forward. The shader bends shoulder and elbow to get there, so a hand comes down on a counter that is as high as it says.
 * Who works where, with what in the hands, is in world/trades.js; the things themselves are in render/garments.js.
 */
(function (Rome) {
  'use strict';

  /**
   * `key`: its name in plan/schema.js CLOTHES.TASKS, in the same order; add at the end only. `rests`: the share of the time in which they
   * let it be and look about. `is`: shader code. It has `s` 1 for the left hand and -1 for the right, `t` seconds, `own` a whole
   * number of each person's, and sets `w`: `hand`; `lean` of the body, `nod` and `look` of the head, `tip` of what is in the hand, all in
   * radians forward; `step` how far through a step (radians); `free` true for an arm that is left as it was. `stroke(n)`: up slowly and down at
   * once, n times a second: 0 as it hits, 1 at the top.
   */
  const LIST = [
    { key: 'knead', rests: 0.16, is: `float a = sin(t * 2.7 + s * 0.35); w.hand = vec3(0.1, 1.07 - 0.03 * a, 0.36 + 0.1 * a); w.lean = 0.2 + 0.07 * a; w.nod = 0.4;` },
    { key: 'stir', rests: 0.2, is: `w.hand = s < 0.0 ? vec3(0.07 + 0.08 * cos(t * 2.1), 1.24, 0.44 + 0.07 * sin(t * 2.1)) : vec3(0.27, 1.03, 0.26); w.lean = 0.12; w.nod = 0.42;` },
    { key: 'pour', rests: 0.3, is: `float f = fract(t * 0.16), a = smoothstep(0.15, 0.3, f) * (1.0 - smoothstep(0.62, 0.75, f)); w.hand = s < 0.0 ? vec3(0.1 - 0.06 * a, 1.1 + 0.2 * a, 0.33) : vec3(0.03, 1.05, 0.33 + 0.12 * a); w.tip = s < 0.0 ? 1.25 * a : 0.0; w.nod = 0.15 + 0.3 * a;` },
    { key: 'wipe', rests: 0.35, is: `w.hand = s < 0.0 ? vec3(0.06 + 0.22 * sin(t * 2.4), 1.01, 0.42 + 0.05 * cos(t * 4.8)) : vec3(0.26, 1.02, 0.26); w.lean = 0.16; w.nod = 0.35;` },
    { key: 'fold', rests: 0.25, is: `float a = 0.5 + 0.5 * sin(t * 1.5), b = 0.5 + 0.5 * sin(t * 0.75); w.hand = vec3(0.08 + 0.2 * a, 1.14 + 0.16 * a * b, 0.36); w.lean = 0.06; w.nod = 0.38;` },
    { key: 'weigh', rests: 0.2, is: `float a = smoothstep(-0.2, 0.7, sin(t * 0.9)); w.hand = s < 0.0 ? vec3(0.1, 1.33 + 0.015 * sin(t * 2.0), 0.37) : vec3(0.2 - 0.08 * a, 0.98 + 0.12 * a, 0.3 + 0.1 * a); w.nod = 0.22;` },
    { key: 'hammer', rests: 0.22, is: `float k = stroke(1.05); w.hand = s < 0.0 ? mix(vec3(0.08, 1.0, 0.4), vec3(0.2, 1.46, 0.2), k) : vec3(0.05, 0.9, 0.44); w.tip = s < 0.0 ? 0.5 * k - 0.55 : 0.0; w.lean = 0.24 - 0.08 * k; w.nod = 0.32;` },
    { key: 'chop', rests: 0.25, is: `float k = fract(t * 0.13) < 0.7 ? stroke(1.4) : 0.0; w.hand = s < 0.0 ? mix(vec3(0.06, 1.0, 0.4), vec3(0.14, 1.36, 0.27), k) : vec3(0.13, 0.95, 0.38); w.tip = s < 0.0 ? 0.35 * k - 0.1 : 0.0; w.lean = 0.2; w.nod = 0.36;` },
    { key: 'carve', rests: 0.18, is: `float k = fract(t * 0.17) < 0.75 ? stroke(1.9) : 0.5; w.hand = s < 0.0 ? mix(vec3(0.02, 1.15, 0.33), vec3(0.13, 1.3, 0.25), k) : vec3(0.03, 1.08, 0.42); w.tip = s < 0.0 ? 0.5 * k : 0.25; w.lean = 0.1; w.nod = 0.32;` },
    { key: 'stitch', rests: 0.15, is: `float a = smoothstep(0.3, 0.9, sin(t * 1.7)); w.hand = s < 0.0 ? mix(vec3(0.03, 1.12, 0.3), vec3(0.24, 1.3, 0.32), a) : vec3(0.05, 1.1, 0.3 + 0.01 * sin(t * 3.0)); w.nod = 0.5;` },
    { key: 'plane', rests: 0.18, is: `float a = sin(t * 2.3); w.hand = vec3(0.06, 0.98, 0.36 + 0.12 * a); w.lean = 0.26 + 0.12 * a; w.nod = 0.2;` },
    { key: 'paddle', rests: 0.16, is: `w.hand = vec3(0.04 + 0.1 * s * cos(t * 1.5), s < 0.0 ? 1.12 : 1.3, 0.34 + 0.09 * sin(t * 1.5)); w.lean = 0.14; w.nod = 0.4;` },
    { key: 'tread', rests: 0.12, is: `w.hand = vec3(0.23, 1.02, 0.06); w.step = t * 4.4; w.nod = 0.12;` },
    { key: 'trim', rests: 0.1, is: `w.hand = s < 0.0 ? vec3(0.04 + 0.07 * sin(t * 0.8), 1.36 + 0.015 * sin(t * 9.0), 0.36) : vec3(0.1, 1.33, 0.34); w.lean = 0.05; w.nod = 0.34; w.look = 0.2 * sin(t * 0.8);` },
    { key: 'read', rests: 0.12, is: `w.hand = vec3(0.17, 1.12 + 0.01 * sin(t), 0.34); w.nod = 0.4; w.look = 0.12 * (fract(t * 0.3) - 0.5);` },
    { key: 'shape', rests: 0.15, is: `w.hand = s < 0.0 ? vec3(0.02 + 0.08 * cos(t * 2.0), 1.16 + 0.06 * sin(t * 2.0), 0.36) : vec3(0.03, 1.05, 0.36); w.tip = s > 0.0 ? 0.25 * sin(t * 0.7) : 0.0; w.nod = 0.42;` },
    // those before a counter: look the goods over, point at one of them, take a coin from the belt and hand it over; and eat from a bowl, with the mouth
    { key: 'buy', rests: 0, is: `float f = fract(t * 0.085), a = smoothstep(0.3, 0.36, f) * (1.0 - smoothstep(0.52, 0.58, f)), b = smoothstep(0.68, 0.73, f) * (1.0 - smoothstep(0.92, 0.97, f)), c = smoothstep(0.78, 0.84, f);
      w.free = s > 0.0 || a + b < 0.001; w.hand = mix(vec3(0.27, 0.84, 0.05), vec3(0.08 + 0.05 * sin(t * 1.3), 1.2 + 0.03 * sin(t * 2.6), 0.52), a); w.hand = mix(w.hand, mix(vec3(0.12, 1.0, 0.18), vec3(0.06, 1.12, 0.48), c), b);
      w.nod = f < 0.62 ? 0.3 : 0.05 + 0.25 * (b - c * b); w.look = (0.5 - smoothstep(0.1, 0.16, f)) * 0.5 * (1.0 - smoothstep(0.26, 0.32, f)); w.lean = 0.06 + 0.05 * (a + b);` },
    { key: 'eat', rests: 0, is: `float f = fract(time * 0.16 + own * 0.618), a = smoothstep(0.86, 0.97, f) + 1.0 - smoothstep(0.05, 0.14, f); w.hand = s < 0.0 ? mix(vec3(0.0, 1.16, 0.3), vec3(0.02, 1.42, 0.2), a) : vec3(0.04, 1.08, 0.3); w.nod = 0.32 - 0.22 * a;` },
    // an arm out to what is before them
    { key: 'point', rests: 0, is: `w.free = s > 0.0; w.hand = vec3(0.1, 1.27 + 0.012 * sin(t * 2.2), 0.6); w.lean = 0.07; w.nod = 0.1;` },
  ];
  const N = Object.fromEntries(LIST.map((w, i) => [w.key, i + 1]));

  const GLSL = `
    struct NpcWork { vec3 hand; float lean; float nod; float look; float tip; float step; bool free; };
    /** Numbers 0 to 1 that hold for a while and then change over: about \`t\` of them a unit. */
    float npcHeld(float t, float own) {
      float i = floor(t);
      vec2 r = fract(sin((vec2(i, i + 1.0) + own * 3.7) * 12.9898) * 437.585);
      return mix(r.x, r.y, smoothstep(0.0, 0.2, fract(t)));
    }
    /** To a side now and then, -1 to 1, and ahead for half of the time. */
    float npcGlance(float t, float own) { float r = npcHeld(t, own); return r < 0.5 ? 0.0 : r * 4.0 - 3.0 + (r < 0.6 ? (0.6 - r) * 10.0 : 0.0); }
    #define stroke(n) (smoothstep(0.0, 0.62, fract(t * n)) * (1.0 - smoothstep(0.74, 0.88, fract(t * n))))
    /** What somebody who does \`task\` does at time \`time\`, on the side \`s\`: 1 left, -1 right. */
    NpcWork npcWork(float task, float s, float time, float own) {
      NpcWork w = NpcWork(vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, false);
      float t = time + own * 7.31, rests = 0.0;
      ${LIST.map((w, i) => `${i ? 'else ' : ''}if (task < ${i + 1}.5) { rests = ${w.rests.toFixed(2)}; ${w.is} }`).join('\n      ')}
      if (rests > 0.0) { // a moment's rest, with the hands down
        float f = fract(time * 0.055 + own * 0.618), k = smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(rests, rests + 0.05, f));
        w.hand = mix(w.hand, vec3(0.25, 0.93, 0.16), k);
        w.lean *= 1.0 - k; w.nod *= 1.0 - k; w.tip *= 1.0 - k;
        w.look = mix(w.look, 0.7 * npcGlance(time * 0.3, own), k);
      }
      return w;
    }
    #undef stroke`;

  Rome.tasks = {
    LIST, GLSL,
    /** The number of a task by its key; 0 for one there is not. */
    of: (key) => N[key] || 0,
  };
})(window.Rome);
