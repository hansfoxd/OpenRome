/**
 * The door into the theatre mode. This is all the main game knows of it: an icon and a Play button
 * before the south side passage of Pompey's Theatre, which leads in between the seats and the stage, and another in the garden behind
 * the stage, before the middle door. It loads src/theatre/ on demand (gamesgate.js). The mode's code is never listed in index.html and nothing in the city reads `Rome.theatre`.
 */
(function (Rome) {
  'use strict';

  const show = {
    record: 'lm-0032',
    glyph: 'shows',
    title: 'Stage shows',
    place: 'Pompey\u2019s Theatre',
    files: ['rules', 'sim/rng', 'sim/score', 'sim/show', 'sim/crowd', 'render/figures', 'render/stage', 'ui/ui', 'audio', 'mode'].map((f) => 'src/theatre/' + f + '.js'),
    mode: () => Rome.theatre,
  };
  Rome.ui.gamesGate({ ...show, at: [80, 2.1], out: [1, 0] }); // 5 m outside the passage on the south flank of the stage building
  Rome.ui.gamesGate({ ...show, at: [0, 34.1], out: [0, 1], post: [-0.8, 34.1] }); // between the columns of the portico, in line with the middle door of the stage
})(window.Rome);
