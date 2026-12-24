/**
 * The doors into the dice mode, one for each popina of the plan. This is all the main game knows of it:
 * the icon is on a small stand on the first dice table of the back room, the Play button shows beside it, and loads src/dice/ on demand (gamesgate.js). The mode's code is
 * never listed in index.html and nothing in the city reads `Rome.dice`. A popina added to the plan later gets its door by itself.
 */
(function (Rome) {
  'use strict';

  const MIRROR = { K49_popina_b: -1 }; // models whose plan is turned over (models/K49_popina_build.py)
  const FILES = ['rules', 'sim/rng', 'sim/throws', 'sim/lines', 'render/figures', 'render/table', 'ui/ui', 'audio', 'mode'].map((f) => 'src/dice/' + f + '.js');

  for (const rec of Rome.data.get('landmarks') || []) {
    if (!/^K49_popina/.test(rec.modelId || '')) continue;
    const e = MIRROR[rec.modelId] || 1;
    Rome.ui.gamesGate({
      record: rec.id,
      at: [e * -2.6, -9.6], // the table the mode plays at: half way between the first two `dice` places of the interior (dice/render/table.js)
      out: [0, 1],
      reach: 2.4, // the dice room, not the bar behind the wall
      foot: 0.89, // on the table
      lift: 1.5,
      back: [e * -3.8, -8.1], // the free floor inside the doorway of the room
      glyph: 'dice',
      title: 'Dice',
      place: 'at this table',
      files: FILES,
      mode: () => (Rome.dice && Rome.dice.at ? Rome.dice.at(rec.id) : null),
    });
  }
})(window.Rome);
