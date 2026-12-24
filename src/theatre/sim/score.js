/**
 * The score of a scene: a tune for the pipes, what the lyre, the drum and the chorus do under it, and the steps of the dancer
 * set to it. Made from a seed, so the player, the announcer and the checks (tools/theatre_check.js) see the same one. No three.js, no DOM.
 * No tune of a pantomime survives: the modes are named after the Greek ones, the melodies are invented (est).
 *
 *   compose(scene, level, seed) -> { bpm, beats, spb, events: [{ b, k, f, len, v }], steps: [{ b, key, len }] }      b and len in beats
 */
(function (Rome) {
  'use strict';
  const C = (Rome.theatre = Rome.theatre || {});
  const MODES = { lydius: [0, 2, 4, 6, 7, 9, 11], phrygius: [0, 1, 4, 5, 7, 8, 10], dorius: [0, 2, 3, 5, 7, 9, 10], ionius: [0, 2, 4, 5, 7, 9, 11] };
  const CELLS = {
    soft: [[2, 2], [1, 1, 2], [3, 1], [1.5, 0.5, 2]],
    bright: [[1, 1, 1, 1], [1, 0.5, 0.5, 2], [0.5, 0.5, 1, 2]],
    proud: [[1, 1, 2], [1.5, 0.5, 1, 1], [2, 1, 1]],
    hard: [[1, 1, 1, 1], [0.5, 0.5, 1, 0.5, 0.5, 1], [1, 0.5, 0.5, 1, 1]],
    wild: [[0.5, 0.5, 0.5, 0.5, 1, 1], [1, 0.5, 0.5, 0.5, 0.5, 1], [1, 1, 0.5, 0.5, 1]],
  };
  const DRUM = { soft: [0, 2], bright: [0, 1.5, 2], proud: [0, 1, 2], hard: [0, 1, 2, 2.5, 3], wild: [0, 0.5, 1, 2, 2.5, 3] };

  function compose(scene, level, seed) {
    const L = C.rules.levels[level] || C.rules.levels.histrio, rng = new C.Rng(seed), scale = MODES[scene.mode] || MODES.dorius, cells = CELLS[scene.mood] || CELLS.proud;
    const beats = scene.bars * 4, events = [], steps = [], root = 220 * Math.pow(2, rng.pick([-2, 0, 2]) / 12);
    const pitch = (d) => root * Math.pow(2, (scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7)) / 12);
    /** A phrase of two bars: [offset, length, degree]. */
    const phrase = (start, end) => {
      const out = []; let d = start, b = 0;
      for (let bar = 0; bar < 2; bar++) for (const len of rng.pick(cells)) {
        out.push([b, len, d]); b += len;
        d = Math.max(-3, Math.min(9, d + rng.pick([-2, -1, -1, 1, 1, 2]) + (d < 1 ? 1 : d > 6 ? -1 : 0)));
      }
      out[out.length - 1][2] = end; return out;
    };
    const A = phrase(0, 4), B = phrase(4, 2), Z = phrase(4, 0), plan = [A, B, A, Z];
    for (let bar = 0; bar < scene.bars; bar += 2) {
      const last = bar + 2 >= scene.bars, ph = last ? Z : plan[(bar / 2) % 4], lift = (bar / 2) % 8 >= 4 ? 2 : 0;
      for (const [o, len, d] of ph) {
        const b = bar * 4 + o; if (b >= beats) continue;
        events.push({ b, k: 'pipe', f: pitch(d + 7 + (last ? 0 : lift)), len: len * 0.92, v: o % 4 === 0 ? 1 : 0.8 });
      }
      events.push({ b: bar * 4, k: 'drone', f: pitch(0), len: Math.min(8, beats - bar * 4), v: 1 });
      if ((bar / 2) % 2 === 1 || scene.mood === 'wild') for (const [o, len, d] of ph) if (len >= 1) events.push({ b: bar * 4 + o, k: 'chorus', f: pitch(d) , len: len * 0.95, v: 1 });
    }
    for (let bar = 0; bar < scene.bars; bar++) {
      for (const o of DRUM[scene.mood] || DRUM.proud) events.push({ b: bar * 4 + o, k: 'drum', len: 0.2, v: o === 0 ? 1 : 0.55 });
      for (let o = 0; o < 4; o++) events.push({ b: bar * 4 + o, k: 'scabellum', len: 0.1, v: o === 0 ? 1 : 0.7 });
      const chord = [0, 4, 7, 9];
      for (let o = 0; o < 4; o += scene.mood === 'soft' ? 1 : 0.5) events.push({ b: bar * 4 + o, k: 'lyre', f: pitch(chord[Math.floor(rng.next() * 4)]), len: 1, v: 0.5 + 0.3 * rng.next() });
      if (bar % 4 === 3 || scene.mood === 'wild') events.push({ b: bar * 4 + 3, k: 'cymbal', len: 0.5, v: 0.7 });
    }
    events.sort((p, q) => p.b - q.b);

    // the steps follow the tune: up when it climbs, down when it falls, to a side when it stands, a turn or a held pose where a phrase ends
    let side = rng.chance(0.5) ? 'left' : 'right', before = null, free = 0;
    const tune = events.filter((e) => e.k === 'pipe');
    for (let b = 4; b < beats - 0.01; b += 0.5) {      // one bar to listen
      if (b < free - 0.01) continue;
      const whole = Math.abs(b - Math.round(b)) < 0.01, inBar = b % 4, end = b % 8 === 6;
      const note = tune.filter((e) => e.b <= b + 0.01).pop(), onset = !!note && Math.abs(note.b - b) < 0.01;
      if (end) {
        const hold = L.holds && (Math.floor(b / 8) % 2 === 1 || b > beats - 4);
        steps.push(hold ? { b, key: b > beats - 4 ? 'up' : 'down', len: 1.5 } : { b, key: 'turn', len: 0 });
        free = b + 2; before = note; continue;
      }
      if (!whole ? !(onset && rng.chance(L.half)) : L.every > 1 ? b % L.every !== 0 : !(onset || inBar === 0 || rng.chance(0.45))) continue;
      const df = note && before ? note.f - before.f : 0;
      let key = df > 1 && rng.chance(0.75) ? 'up' : df < -1 && rng.chance(0.75) ? 'down' : (side = side === 'left' ? 'right' : 'left');
      const prev = steps[steps.length - 1];
      if (prev && prev.key === key && (key === 'up' || key === 'down')) key = side = side === 'left' ? 'right' : 'left';
      steps.push({ b, key, len: 0 }); before = note;
    }
    return { bpm: scene.bpm, spb: 60 / scene.bpm, beats, events, steps };
  }
  C.compose = compose; C.MODES = MODES;
})(window.Rome);
