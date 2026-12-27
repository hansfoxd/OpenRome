/**
 * Mouths: what the mouths of the people do. The faces of render/skins.js are painted without one; this file says which of the 16 painted
 * mouths (tools/skins/mouths.webp) is laid on a face at each moment. The shader does it, so it costs the same for one person as for a
 * thousand and nothing is worked out for anybody on the processor.
 *
 * What somebody does with the mouth is a number, the place in WAYS: a mouth that is held, or one that moves by itself. It travels with the
 * number of the face, FACES + face + 8 * way, so whatever draws a face can have it:
 *
 *   built in the page     Rome.skins.faceOf(woman, age, way), and beardOf(way) for a beard; `give` changes it on a finished mesh
 *   a row of the crowd    in the phase beside the gesture or the task (`turns`, Crowd.gesture). 0 there: by itself, from what they do: who speaks
 *                         talks, a runner pants, a sleeper sleeps, a piper blows, one who works the field strains
 *
 * `own` below is a whole number of each person's, so that no two mouths go together.
 */
(function (Rome) {
  'use strict';

  /** The painted mouths, in the order of the sheet. */
  const SHAPES = ['smile', 'calm', 'sad', 'tight', 'ajar', 'ah', 'oh', 'ee', 'shout', 'laugh', 'wail', 'teeth', 'blow', 'chew', 'sleep', 'sing'];
  const at = (name) => SHAPES.indexOf(name).toFixed(1);

  /**
   * What a mouth can do, and how it is called in the editor. Numbers are kept in tours by key, in the crowd by place: add at the end only.
   * `is`: the shape, as shader code; without one it is held as painted. `b(n)` is a new number from 0 to 1 at each beat, n beats a second.
   */
  const WAYS = [
    { key: 'rest', title: 'At rest', is: `r = fract(own * 0.618); return r < 0.45 ? ${at('smile')} : r < 0.92 ? ${at('calm')} : ${at('sad')};` },
    { key: 'smile', title: 'Smiles' },
    { key: 'calm', title: 'Closed' },
    { key: 'sad', title: 'Sad' },
    { key: 'tight', title: 'Angry' },
    // words, with a breath between them
    { key: 'talk', title: 'Talks', is: `r = b(7.5); return fract(uMouthTime * 0.42 + own * 0.618) > 0.86 || r < 0.16 ? ${at('calm')} : r < 0.5 ? ${at('ajar')} : r < 0.68 ? ${at('ee')} : r < 0.84 ? ${at('oh')} : ${at('ah')};` },
    { key: 'loud', title: 'Talks loudly', is: `r = b(7.5); return fract(uMouthTime * 0.5 + own * 0.618) > 0.9 ? ${at('calm')} : r < 0.3 ? ${at('ah')} : r < 0.55 ? ${at('ee')} : r < 0.75 ? ${at('oh')} : ${at('shout')};` },
    { key: 'shout', title: 'Shouts', is: `r = b(3.0); return r < 0.7 ? ${at('shout')} : ${at('ah')};` },
    { key: 'sing', title: 'Sings', is: `r = b(2.4); return r < 0.45 ? ${at('sing')} : r < 0.65 ? ${at('oh')} : r < 0.9 ? ${at('ah')} : ${at('ajar')};` },
    { key: 'laugh', title: 'Laughs', is: `r = fract(uMouthTime * 0.3 + own * 0.618); return r > 0.75 ? ${at('smile')} : fract(uMouthTime * 4.5) < 0.6 ? ${at('laugh')} : ${at('ee')};` },
    { key: 'wail', title: 'Wails', is: `return fract(uMouthTime * 0.45 + own * 0.618) < 0.8 ? ${at('wail')} : ${at('sad')};` },
    { key: 'strain', title: 'Strains', is: `return fract(uMouthTime * 0.6 + own * 0.618) < 0.6 ? ${at('teeth')} : ${at('tight')};` },
    { key: 'blow', title: 'Blows', is: `return fract(uMouthTime * 0.25 + own * 0.618) < 0.92 ? ${at('blow')} : ${at('ajar')};` },
    { key: 'chew', title: 'Eats', is: `r = fract(uMouthTime * 0.16 + own * 0.618); return r < 0.06 ? ${at('ah')} : r > 0.8 || fract(uMouthTime * 2.1) < 0.5 ? ${at('calm')} : ${at('chew')};` },
    { key: 'sleep', title: 'Sleeps', is: `return fract(uMouthTime * 0.24 + own * 0.618) < 0.55 ? ${at('sleep')} : ${at('calm')};` },
    { key: 'pant', title: 'Out of breath', is: `return fract(uMouthTime * 2.0 + own * 0.618) < 0.55 ? ${at('ajar')} : ${at('sleep')};` },
    { key: 'gape', title: 'Astonished', shape: 'oh' },
  ];
  const N = Object.fromEntries(WAYS.map((w, i) => [w.key, i]));

  const TURN = 32 * Math.PI; // in the phase of a row of the crowd: a step, sixteen whole turns, so that the gait stays as it was
  const TALK = 3; // steps for the hands: none, talk, heated words, and after them the tasks of render/tasks.js
  const GESTURES = TALK + Rome.tasks.LIST.length;
  const OWN = 8; // added to u of the corners of a face for each step of `own`: the picture itself lies between -4 and 4

  const BEARD = 32; // added to the way on the front of a beard (render/skins.js)

  const GLSL = {
    /** For a fragment shader: the shape at this moment for one who does `way`. */
    shape: `
      uniform highp float uMouthTime;
      float npcBeat(float n, float own) { return fract(sin(floor(uMouthTime * n + own * 0.37) * 12.9898 + own * 78.233) * 437.585); }
      #define b(n) npcBeat(n, own)
      float npcMouth(float way, float own) {
        float r;
        ${WAYS.map((w, i) => `if (way < ${i}.5) { ${w.is || `return ${at(w.shape || w.key)};`} }`).join('\n        ')}
        return ${at('calm')};
      }
      #undef b`,
    /** For the shaders of the crowd: the phase without its steps, the gesture, the task (0 for none), and the way of the mouth, 0 for by itself. */
    phase: `
      float npcSteps(float phase) { return floor(phase / ${TURN.toFixed(6)} + 0.0001); }
      float npcPhase(float phase) { return phase - npcSteps(phase) * ${TURN.toFixed(6)}; }
      float npcHands(float phase) { return mod(npcSteps(phase), ${GESTURES}.0); }
      float npcSays(float phase) { float h = npcHands(phase); return h < ${TALK - 0.5} ? h : 0.0; }
      float npcTask(float phase) { return max(0.0, npcHands(phase) - ${TALK - 1}.0); }
      float npcWay(float phase) { return floor(npcSteps(phase) / ${GESTURES}.0); }`,
  };

  const mouths = {
    SHAPES, WAYS, GLSL, OWN, BEARD,
    /** The uniform uMouthTime: the clock that everything in the city moves by. */
    get time() { return Rome.textures.time; },
    /** The number of a way, by its key; 0 for one there is not. */
    of: (key) => N[key] || 0,

    /** What a row of the crowd adds to its phase for `how`, a gesture (0 to 2) or the key of a task (render/tasks.js), and the mouth `key`. */
    turns: (how, key) => TURN * ((typeof how === 'string' ? (Rome.tasks.of(how) ? TALK - 1 + Rome.tasks.of(how) : 0) : how) + GESTURES * mouths.of(key)),
    /** `phase` without its steps. */
    phase: (phase) => phase - Math.floor(phase / TURN + 1e-4) * TURN,

    /** How a line is said, by its words: the key of a way. */
    said: (words) => (/!\W*$/.test(words || '') ? 'loud' : 'talk'),
    /** Seconds that it takes to say `words`. */
    seconds: (words) => 0.5 + (words || '').length / 15,

    /**
     * Gives the people of a prop's geometry (world/props/people.js) the mouth `key` from now on. `own` keeps two of a kind apart. The
     * corners have to be the geometry's own.
     */
    give(geometry, key, own) {
      const a = geometry.getAttribute('aTex'), { PROPS, FACES } = Rome.skins, from = PROPS + FACES, way = mouths.of(key);
      for (let i = 0; i < a.count; i++) {
        const z = a.getZ(i);
        if (z < from - 0.5) continue;
        a.setZ(i, from + ((z - from) % 8) + 8 * (way + (z - from > 8 * BEARD - 0.5 ? BEARD : 0)));
        const u = a.getX(i);
        a.setX(i, u - Math.floor((u + OWN / 2) / OWN) * OWN + OWN * ((own || 0) % 32));
      }
      a.needsUpdate = true;
    },
  };

  Rome.mouths = mouths;
})(window.Rome);
