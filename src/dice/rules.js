/**
 * The dice games of the popinae: data only. Three games, the houses with their
 * boards and regulars, stakes and purse, controls. What is known and what the game fills in is said in `known` and `filled` of
 * each game, and shown to the player. Money is in sesterces; four make a denarius.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.dice = Rome.dice || {});

  C.rules = {
    career: 'rome.dice.career',
    purse: 100, // sesterces a new player brings
    loan: 40, // what the keeper lends when it is gone
    stakes: { as: { name: 'A sestertius', unit: 1, gloss: 'Small change.' }, denarius: { name: 'A denarius', unit: 4, gloss: 'What Augustus played for: a denarius for each bad bone.' }, aureus: { name: 'Five denarii', unit: 20, gloss: 'Days of wages on one throw.' } },

    games: {
      tali: {
        name: 'Tali', en: 'Knucklebones', seats: 4, ante: 1,
        gloss: 'Four bones, four players, one pot. Throw the Venus and it is yours.',
        rules: ['Everyone puts one stake into the pot, then you throw in turn, four knucklebones at a time.', 'A bone can lie on four sides, which count 1, 3, 4 and 6. A one is the <i>Dog</i>, a six the <i>Senio</i>: for each of them you pay one stake into the pot.', 'All four different is the <i>Venus</i>: it takes the whole pot.'],
        known: 'The pot, the fines for Dog and Six and the winning Venus: Augustus describes them in a letter about his own dinner table (Suetonius, Augustus 71).',
        filled: 'The first stake each, and what happens when you leave: you lose what you put in.',
      },
      tesserae: {
        name: 'Tesserae', en: 'Three dice, highest throw', seats: 4, ante: 2,
        gloss: 'The highest throw wins. Double the stake if you dare, or make the others give up.',
        rules: ['Everyone puts in the stake, then each throws three dice. The highest sum takes the pot; those who tie throw again.', 'Three sixes win at once, and everyone still in pays again. Three ones, the Dogs, lose at once, and you pay again.', 'Before your throw you may double. The others must match it or give up. Each player may double once in a round.'],
        known: 'Three dice, and the proverb \u201ceither three sixes or three ones\u201d for winning or losing everything (Plato, Laws 968e; Suda, tau 1006).',
        filled: 'The doubling, the extra payments and the order of play.',
      },
      lines: {
        name: 'Duodecim Scripta', en: 'The game of twelve lines', seats: 2, ante: 12,
        gloss: 'A race for two on a board of 36 letters, cousin of backgammon. The only one of the three that needs a head.',
        rules: ['Throw three dice. Each die moves one piece that many letters; one piece may use several, one after another.', 'Pieces come in on the middle row, then go round: top row from right to left, bottom row from left to right. Nobody leaves the middle row until all their pieces are on the board.', 'On the middle row nobody is in danger. After it, two or more pieces on a letter hold it, and the other player may not land there; a piece alone can be hit, and starts again.', 'When all your pieces are on the last six letters you may take them off: by the exact number, or by a higher one if none stands further back. First to clear all their pieces wins.'],
        known: 'The board of three rows of twelve, often written as six words of six letters, three dice, up to 15 pieces a side. \u201cExsi\u201d, I am out, says the winner in a Pompeian tavern.',
        filled: 'The way round the board follows R. G. Austin\u2019s reading of a lettered board from Ostia. Hitting, blocking and taking off follow the later game of alea and backgammon. The short game with 5 pieces is ours.',
      },
    },
    sizes: { short: { name: 'Short game', n: 5, gloss: '5 pieces each, a few minutes' }, full: { name: 'Full game', n: 15, gloss: '15 pieces each, a long evening' } },

    /** The boards, all three found in Rome (P. Schamber's catalogue, nos. 83, 15, 56), and the regulars of each house, who are made up. */
    houses: {
      K49_popina_a: {
        board: ['LEVATE', 'DALOCV', 'LVDERE', 'NESCIS', 'IDIOTA', 'RECEDE'], says: 'Get up, make room! You don\u2019t know how to play. Idiot, go away!', found: 'a gaming board from Rome',
        folk: [
          { id: 'felix', name: 'Felix', trade: 'fuller', bold: 0.35, skill: 0.55, look: { tunic: 'woolOchre', skin: 'skinMid', hair: 'hairDark', beard: true } },
          { id: 'chreste', name: 'Chreste', trade: 'seller of onions', bold: 0.2, skill: 1, woman: true, look: { tunic: 'woolGreen', skin: 'skinLight', hair: 'hairBrown' } },
          { id: 'hilarus', name: 'Hilarus', trade: 'barber', bold: 0.75, skill: 0.25, look: { tunic: 'woolBlue', skin: 'skinDark', hair: 'hairDark' } },
        ],
      },
      K49_popina_b: {
        board: ['CIRCVS', 'PLENVS', 'CLAMOR', 'INGENS', 'IANVAE', 'TENSAE'], says: 'The Circus full, the shouting huge, the gates straining.', found: 'a gaming board from the Via Portuensis, Rome',
        folk: [
          { id: 'fuscus', name: 'Fuscus', trade: 'stable hand of the Greens', bold: 0.7, skill: 0.3, look: { tunic: 'woolGreen', skin: 'skinDark', hair: 'hairDark', beard: true } },
          { id: 'ianuarius', name: 'Ianuarius', trade: 'hirer of cushions', bold: 0.25, skill: 1, look: { tunic: 'woolUndyed', skin: 'skinLight', hair: 'hairGrey', beard: true } },
          { id: 'galla', name: 'Galla', trade: 'sausage seller', bold: 0.5, skill: 0.6, woman: true, look: { tunic: 'woolRust', skin: 'skinMid', hair: 'hairRed' } },
        ],
      },
      K49_popina_c: {
        board: ['ABEMVS', 'INCENA', 'PVLLVM', 'PISCEM', 'PERNAM', 'PAONEM'], says: 'We have for dinner: chicken, fish, ham, peacock.', found: 'a tavern\u2019s board from Rome, near the Praetorian camp',
        folk: [
          { id: 'serapio', name: 'Serapio', trade: 'sailor of the grain fleet', bold: 0.8, skill: 0.55, look: { tunic: 'woolSky', skin: 'skinDark', hair: 'hairDark', beard: true } },
          { id: 'tyche', name: 'Tyche', trade: 'mender of nets', bold: 0.3, skill: 1, woman: true, look: { tunic: 'woolRose', skin: 'skinMid', hair: 'hairDark' } },
          { id: 'probus', name: 'Probus', trade: 'customs clerk', bold: 0.15, skill: 0.3, look: { tunic: 'woolWhite', skin: 'skinLight', hair: 'hairFair' } },
        ],
      },
    },

    /** What is said at the table, [Latin, English]; made up but for `exsi`, `two`, `out` and `room` (CIL IV 3494 and the gaming boards). */
    says: {
      venus: [['Venus! Venus mea est!', 'Venus! Venus is mine!'], ['Venerem ieci! Date nummos!', 'I threw the Venus! Hand over the coins!']],
      pay: [['Canis! Iterum canis!', 'The Dog! The Dog again!'], ['Di perdant has tesseras.', 'Gods ruin these bones.'], ['Fortuna me odit.', 'Fortune hates me.']],
      free: [['Nihil solvo.', 'I pay nothing.'], ['Gratias, Fortuna.', 'Thank you, Fortune.']],
      six: [['Ter sex!', 'Three sixes!']], dogs: [['Tres canes. Perii.', 'Three Dogs. I am done for.']],
      double: [['Duplum pono!', 'I put down double!'], ['Duplum! Quis audet?', 'Double! Who dares?']],
      match: [['Pono.', 'I am in.'], ['Non timeo.', 'I am not afraid.']], yield: [['Cedo.', 'I give up.'], ['Sine me. Cedo.', 'Without me. I give up.']],
      win: [['Exsi!', 'I am out! (I have won.)'], ['Vici!', 'I have won!']], lose: [['Iterum! Iterum ludamus!', 'Again! Let us play again!'], ['Quis has tesseras fecit?', 'Who made these dice?']],
      hit: [['Vale, amice!', 'Goodbye, my friend!'], ['Da locum!', 'Make room!']], hurt: [['Non tria, duas est!', 'It is not three, it is two!'], ['Oculos meos!', 'My eyes!']],
      taunt: [['Ludere nescis.', 'You do not know how to play.'], ['Iace iam!', 'Throw already!']],
    },

    controls: {
      tali: [['Hold Space or the mouse button', 'shake the cup'], ['Let go', 'throw'], ['{view}', 'look at the players or at the table'], ['{menu}', 'pause: go on, the sound, or leave']],
      tesserae: [['Hold Space or the mouse button', 'shake the cup'], ['Let go', 'throw'], ['{dice.double}', 'double before your throw'], ['{dice.match} or {dice.yield}', 'match a double, or yield'], ['{view}', 'look at the players or at the table'], ['{menu}', 'pause: go on, the sound, or leave']],
      lines: [['Hold Space or the mouse button', 'shake the cup, let go to throw'], ['Click a piece, then a lit letter', 'move it'], ['Left and Right, then Enter', 'the same by keyboard'], ['{dice.undo}', 'take the whole turn back, while dice are left'], ['{view}', 'look at the players or at the table'], ['{menu}', 'pause: go on, the sound, or leave']],
    },
  };
})(window.Rome);
