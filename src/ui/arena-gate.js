/**
 * The door into the arena games mode. This is all the main game knows of it: the icon
 * and the Play button stand at the west gate of the Colosseum, on the square where the Via Sacra comes in, and it loads src/arena/
 * on demand (gamesgate.js). The mode's code is never listed in index.html and nothing in the city reads `Rome.arena`.
 */
(function (Rome) {
  'use strict';

  Rome.ui.gamesGate({
    record: 'lm-0001',
    at: [-101, 0], // 7 m outside the gate at the west end of the long axis, inside the ring of boundary stones
    out: [-1, 0],
    glyph: 'games',
    title: 'Gladiator games',
    place: 'the Colosseum',
    files: ['rules', 'sim/rng', 'sim/arena', 'sim/body', 'sim/fighter', 'sim/fighterai', 'sim/bout', 'sim/beast', 'sim/hunt', 'sim/crowd', 'sim/programme',
      'render/figures', 'render/gear', 'render/stage', 'ui/ui', 'audio', 'play/rules', 'play/world', 'play/brains', 'play/models', 'play/view', 'play/hud', 'play/play', 'mode'].map((f) => 'src/arena/' + f + '.js'),
    mode: () => Rome.arena,
  });
})(window.Rome);
