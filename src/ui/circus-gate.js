/**
 * The door into the chariot race mode. This is all the main game knows of it: the icon
 * and the Play button stand at the porta pompae of the Circus Maximus, on its forecourt, and it loads src/circus/ on demand
 * (gamesgate.js). The mode's code is never listed in index.html and nothing in the city reads `Rome.circus`.
 */
(function (Rome) {
  'use strict';

  Rome.ui.gamesGate({
    record: 'lm-0030',
    at: [-318, 0], // outside the main gate in the middle of the carceres end
    out: [-1, 0],
    glyph: 'races',
    title: 'Chariot races',
    place: 'the Circus Maximus',
    files: ['rules', 'sim/rng', 'sim/track', 'sim/chariot', 'sim/ai', 'sim/race', 'render/stage', 'ui/ui', 'audio', 'mode'].map((f) => 'src/circus/' + f + '.js'),
    mode: () => Rome.circus,
  });
})(window.Rome);
