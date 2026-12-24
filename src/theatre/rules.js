/**
 * Data of the theatre mode: the stage in the model's frame, the stories with their scenes and
 * the lines of the announcer, the poses of the dance, the three levels of the dancer's game and the numbers of the crowd.
 * What pantomime was like comes from the research; tempo, music, steps and every game number are estimates (est).
 * Nothing here touches the page.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.theatre = Rome.theatre || {});

  const rules = {
    recordId: 'lm-0032', modelId: 'lm-0032_theatrum_pompei',
    // from models/lm_scaenae_frons.py: x along the stage, y away from the seats, z up
    stage: { z: 1.6, front: 4.4, slot: 5.1, half: 31.4, dancer: { x: 9, y: 7.6 }, chorus: -16.5, band: 15.5, masks: 5.6, wall: 13 },
    awning: { mast: 75.6, top: 41.2, ring: 40, low: 38.2, bays: 45 },
    occasion: 'Ludi scaenici, a day of stage shows, summer AD 210',
    hour: 15,                         // the show is held in afternoon light, which falls on the stage front; the city's hour comes back afterwards
    career: 'rome.theatre.career',

    /** The poses (schemata) a key stands for. */
    keys: { up: ['ArrowUp', 'KeyW'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], down: ['ArrowDown', 'KeyS'], turn: ['Space'] },
    signs: { up: '\u2191', left: '\u2190', right: '\u2192', down: '\u2193', turn: '\u21bb' },

    // seconds either side of the beat; how thick the steps come, in beats
    levels: {
      tiro: { name: 'Tiro', gloss: 'A pupil. A step every second beat.', perfect: 0.09, good: 0.2, every: 2, half: 0, holds: true },
      histrio: { name: 'Histrio', gloss: 'A working dancer. A step on most beats.', perfect: 0.075, good: 0.16, every: 1, half: 0.12, holds: true },
      pantomimus: { name: 'Pantomimus', gloss: 'A star. Steps between the beats as well.', perfect: 0.06, good: 0.13, every: 1, half: 0.45, holds: true },
    },
    favour: { start: 45, perfect: 11, good: 5, miss: -36, wrong: -16, hissed: 8 },      // points a whole scene of such steps would give

    ranks: {
      senator: { name: 'Senator', tier: 'proedria', gloss: 'A chair by the orchestra, with the Senate and the priests.' },
      eques: { name: 'Eques', tier: 'ima', gloss: 'The first fourteen rows belong to the equestrian order.' },
      citizen: { name: 'Citizen', tier: 'media', gloss: 'In a toga in the middle rows, as the law of Augustus asks.' },
      plebs: { name: 'Poor citizen or woman', tier: 'summa', gloss: 'The highest rows, with the best view of the whole house.' },
    },

    controls: {
      spectator: [['Mouse', 'look round'], ['A, D', 'move along the row'], ['W, S', 'a row up or down'], ['Z or right mouse button', 'look closer'], ['C', 'follow the dancer, or look freely'],
        ['E (hold)', 'cheer'], ['F (hold)', 'clap'], ['1', 'call \u201cEuge!\u201d'], ['2', 'whistle'], ['N', 'on to the next scene'], ['Esc', 'pause'], ['J twice', 'leave']],
      dancer: [['Arrows or W, A, S, D', 'the four poses, when the sign reaches the ring'], ['Space', 'the turn'], ['Hold the key', 'a long sign: stand like a statue until it ends'], ['C', 'see the stage from the house, or the house from the stage'],
        ['Esc', 'pause'], ['J twice', 'leave']],
    },

    /**
     * The stories. One silent dancer plays every part and changes the mask between scenes, a chorus sings the tale, and an announcer says what comes.
     * role: { name, latin, look (render/figures.js), style: how the part moves }. scene: { role, title, la, en, bpm, bars (of 4 beats), mode, mood, props }.
     */
    stories: {
      mars: {
        title: 'Mars and Venus', latin: 'Mars et Venus',
        gloss: 'The love of Mars and Venus, and the net of Vulcan. Lucian tells of a dancer who played all the parts of it alone, without music, to win over a philosopher.',
        source: 'Lucian, On the Dance 63; the tale is in Homer, Odyssey 8',
        roles: {
          venus: { name: 'Venus', look: 'venus', style: { amp: 0.95, sway: 1.5, lean: 0.8 } },
          mars: { name: 'Mars', look: 'mars', style: { amp: 1.15, sway: 0.6, lean: 1.1 } },
          sol: { name: 'Sol', look: 'sol', style: { amp: 1.05, sway: 0.8, lean: 0.6 } },
          vulcan: { name: 'Vulcan', look: 'vulcan', style: { amp: 0.9, sway: 0.7, lean: 1.5, limp: 1 } },
        },
        scenes: [
          { role: 'venus', title: 'Venus waits', la: 'Venus amantem exspectat.', en: 'Venus waits for her lover, in the house of her husband Vulcan.', bpm: 84, bars: 10, mode: 'lydius', mood: 'soft', props: ['couch'] },
          { role: 'mars', title: 'Mars comes', la: 'Mars arma deponit.', en: 'Mars comes from the war and lays down his arms.', bpm: 104, bars: 12, mode: 'dorius', mood: 'proud', props: ['couch', 'spear'] },
          { role: 'sol', title: 'The Sun sees it', la: 'Sol omnia videt.', en: 'The Sun, who sees everything, sees them, and goes to tell the husband.', bpm: 96, bars: 10, mode: 'ionius', mood: 'bright', props: ['couch'] },
          { role: 'vulcan', title: 'Vulcan makes the net', la: 'Vulcanus rete fabricat.', en: 'Vulcan hammers a net of bronze, as thin as a spider\u2019s thread.', bpm: 112, bars: 12, mode: 'phrygius', mood: 'hard', props: ['anvil'] },
          { role: 'venus', title: 'The net falls', la: 'Capti sunt! Di rident.', en: 'They are caught. The gods come to look, and laugh.', bpm: 124, bars: 14, mode: 'phrygius', mood: 'wild', props: ['couch', 'net'] },
        ],
      },
      bacchae: {
        title: 'The Bacchae', latin: 'Bacchae',
        gloss: 'Bacchus comes to Thebes and the king will not know him. A Greek epigram praises a dancer who was Bacchus, Tiresias, Cadmus, the messenger and Agave in one evening.',
        source: 'Greek Anthology 16.289; the tale is in Euripides, Bacchae',
        roles: {
          bacchus: { name: 'Bacchus', look: 'bacchus', style: { amp: 1.0, sway: 1.6, lean: 0.9 } },
          cadmus: { name: 'Cadmus', look: 'cadmus', style: { amp: 0.75, sway: 0.6, lean: 1.5, limp: 0.5 } },
          pentheus: { name: 'Pentheus', look: 'pentheus', style: { amp: 1.15, sway: 0.5, lean: 1.0 } },
          nuntius: { name: 'The messenger', look: 'nuntius', style: { amp: 1.1, sway: 0.8, lean: 1.2 } },
          agave: { name: 'Agave', look: 'agave', style: { amp: 1.25, sway: 1.8, lean: 1.4 } },
        },
        scenes: [
          { role: 'bacchus', title: 'The god comes', la: 'Bacchus Thebas venit.', en: 'Bacchus comes to Thebes, the city of his mother, and nobody knows him.', bpm: 92, bars: 10, mode: 'phrygius', mood: 'soft', props: ['altar'] },
          { role: 'cadmus', title: 'Cadmus dances', la: 'Cadmus senex saltat.', en: 'Old Cadmus takes the ivy and dances like a young man.', bpm: 88, bars: 10, mode: 'lydius', mood: 'bright', props: ['altar'] },
          { role: 'pentheus', title: 'The king forbids it', la: 'Pentheus deum negat.', en: 'King Pentheus says that this is no god, and orders him bound.', bpm: 108, bars: 12, mode: 'dorius', mood: 'proud', props: ['altar'] },
          { role: 'nuntius', title: 'News from the mountain', la: 'Nuntius de monte venit.', en: 'A herdsman runs down from Cithaeron: the women took the king for a lion.', bpm: 126, bars: 12, mode: 'phrygius', mood: 'hard', props: [] },
          { role: 'agave', title: 'Agave', la: 'Agave filium agnoscit.', en: 'Agave dances home with her prize, and sees whose head it is.', bpm: 116, bars: 14, mode: 'phrygius', mood: 'wild', props: ['altar'] },
        ],
      },
    },
    // what the announcer says before and after (est)
    lines: {
      herald: { la: 'Silentium! Fabula saltabitur.', en: 'Silence! A story will be danced.' },
      curtain: { la: 'Aulaeum mittitur.', en: 'The curtain goes down: in Rome it sinks into the stage.' },
      change: { la: 'Personam mutat.', en: 'He changes the mask.' },
      end: { la: 'Valete et plaudite!', en: 'Farewell, and give us your applause!' },
      hissed: { la: 'Exsibilatus est.', en: 'He is whistled off the stage.' },
    },
    times: { herald: 9, curtain: 7, caption: 6.5, change: 5.5, bow: 16 },
  };
  C.rules = rules;
})(window.Rome);
