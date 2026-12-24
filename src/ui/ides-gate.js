/**
 * The way to the Ides of March: in the hall of the Curia of Pompey, where Caesar was killed, or
 * in the garden before it, one can call up that day as Camuccini painted it. The travel menu has the hall as a place of its own. This is all the main game knows of it. src/ides/ and its data are loaded on demand (gamesgate.js),
 * are never listed in index.html, and nothing in the city reads `Rome.ides`.
 */
(function (Rome) {
  'use strict';

  const scene = {
    record: 'lm-0032',
    glyph: 'history',
    verb: 'See',
    title: 'The killing of Caesar',
    place: '15 March 44 BC',
    leave: 'back to AD 210',
    files: ['data/scenes/ides-1.js', 'data/scenes/ides-2.js', 'data/scenes/ides-3.js', 'data/scenes/ides-4.js', 'data/scenes/ides-5.js', 'src/ides/scene.js', 'src/ides/ui.js', 'src/ides/mode.js'],
    mode: () => Rome.ides,
  };
  Rome.ui.gamesGate({
    ...scene,
    at: [-66, 176.4], // the middle of the hall, between the way in and the later concrete block
    out: [0, 1],
    reach: 4.2,
    lift: 2.3,
    back: [-63.6, 173.4],
    travel: {
      name: 'The killing of Julius Caesar',
      english: 'Assassination of Julius Caesar, Death of Caesar, Caesar\u2019s murder, Ides of March, Curia of Pompey, Senate hall of Pompey',
      about: 'The hall behind the garden of Pompey\u2019s Theatre where Julius Caesar was stabbed on the Ides of March, 15 March 44 BC, by Brutus, Cassius and the other senators. There one can walk into the scene as Camuccini painted it.',
      special: 'scene to walk into',
    },
  });
  // The hall was walled up and is hard to find, so it can be called up from the garden too, before the columns in line with the latrine that leads to it.
  Rome.ui.gamesGate({ ...scene, at: [-68, 140.5], out: [0, -1], post: [-68, 139.5] });
})(window.Rome);
