/**
 * Chariot race mode: the rules and the four factions, as plain data.
 * Loaded on demand by src/ui/circus-gate.js, never listed in index.html. Everything the mode adds lives in
 * `Rome.circus`; the main game never reads it. Numbers marked (est) have no source.
 */
(function (Rome) {
  'use strict';

  const C = (Rome.circus = Rome.circus || {});

  C.rules = {
    modelId: 'lm-0030_circus_maximus',
    recordId: 'lm-0030',
    laps: 7,                       // usually seven, sometimes five (Wikipedia, Chariot racing)
    lapOptions: [3, 5, 7],
    gates: 12,                     // twelve carceres; up to three chariots per faction
    perFaction: 3,
    step: 1 / 60,                  // fixed simulation step, s
    countdown: 9,                  // s from the gates shut to the white cloth dropping (the procession is left out)
    wreckClearTime: 25,            // s a wreck lies on the track before the marshals clear it (est)
    afterWinner: 60,               // s the race runs on after the winner finishes, for the others to come in
    finishOffset: 25,              // m after the west end of the spina (the line across the south straight), est
    laneReleaseX: -225,            // the model's white line: lanes are held until it (sources: the first laps, est)
    spinaHalfWidth: 3.5,           // spina 7 m wide (est)
    // Prize ladder in sesterces: first up to 60,000 (Wikipedia); second to fourth are est. A starter's fee is paid even without finishing.
    prizes: [60000, 15000, 5000, 2000],
    fee: 500,
    occasion: 'Ludi Apollinares, 6 to 13 July, AD 210',
    editor: 'the praetor urbanus (est)',
  };

  /**
   * The four factions. `speed`, `stamina`, `nerve` (0 to 1) are shown on the team screen and drive the horses:
   * top speed 15 + 1 speed m/s, a stamina pool and cornering margin scaled by the others (all est).
   * The Greens and Blues were the great factions; in 210 Caracalla backed the Blues and Geta the Greens (Wikipedia, Circus factions).
   */
  C.factions = [
    { id: 'red', latin: 'Russata', name: 'Reds', colour: 'factionRed', god: 'Mars', folk: 'soldiers and veterans',
      blurb: 'Sturdy stables, patient drivers. Under the patronage of the great factions, and proud of it.', speed: 0.60, stamina: 0.90, nerve: 0.70 },
    { id: 'white', latin: 'Albata', name: 'Whites', colour: 'factionWhite', god: 'Zephyrus, the west wind', folk: 'merchants and freedmen',
      blurb: 'Light teams that fly down the straights but tire in a long race.', speed: 0.82, stamina: 0.60, nerve: 0.62 },
    { id: 'green', latin: 'Prasina', name: 'Greens', colour: 'factionGreen', god: 'Terra, the spring earth', folk: 'craftsmen, harbour hands, country people; Geta\'s colour',
      blurb: 'Agile and bold round the metae. The crowd of working Rome shouts for them.', speed: 0.70, stamina: 0.70, nerve: 0.90 },
    { id: 'blue', latin: 'Veneta', name: 'Blues', colour: 'factionBlue', god: 'sky and sea, autumn', folk: 'officials and the well-to-do; Caracalla\'s colour',
      blurb: 'The richest stables and hard-running horses. Everybody wants to beat them.', speed: 0.80, stamina: 0.68, nerve: 0.65 },
  ];

  // Invented names (grade D: no real ancient name for an invented person), drawn without repeats.
  C.names = {
    driver: ['Aelius Corvus', 'Marcius Rufo', 'Valerius Cato', 'Sentius Brutus', 'Fabius Nasica', 'Cassius Lupus', 'Tullius Aper', 'Pomponius Dama',
      'Licinius Ursus', 'Naevius Gallus', 'Quintus Vero', 'Flavius Mela', 'Appius Sabo', 'Titius Falco', 'Rutilius Pavo', 'Volusius Taurus',
      'Caecilius Lynx', 'Sextus Aquila', 'Gavius Orca', 'Lucilius Vulpes', 'Anicius Hirtus', 'Larcius Bubo', 'Statius Ferox', 'Vettius Rapax',
      'Cornelius Mus', 'Atilius Grus', 'Minucius Cervus', 'Plautius Draco', 'Helvius Pardus', 'Octavius Ibis', 'Furius Lepus', 'Sulpicius Vento',
      'Papirius Noto', 'Aufidius Auster', 'Servius Boreas', 'Julius Eurus'],
    horse: ['Aquilo', 'Victor', 'Nilus', 'Cyclops', 'Tigris', 'Hirpinus', 'Ferox', 'Passerinus', 'Pardus', 'Sagitta', 'Oceanus', 'Callidromus',
      'Raptor', 'Euphrates', 'Silvanus', 'Corax', 'Nauta', 'Boreas', 'Ignotus', 'Fulgor', 'Pegasus', 'Lydius', 'Mars', 'Cursor'],
  };

  /** Physics and AI tuning (est). Metres, seconds, m/s². */
  C.tuning = {
    kappaMin: 1 / 5.5,      // tightest turn at a walk, 1/m
    kappaSpeed: 0.08,       // radius grows with speed squared: r = 5.5 + 0.08 v²
    gripLimit: 8.6,         // lateral acceleration the sand holds (about 0.88 g)
    tipLimit: 6.6,          // lateral acceleration at which a wheel lifts (half track 0.75 over centre of gravity 1.1, about 0.68 g)
    leanGain: 0.14,         // lean towards the turn raises the tip limit by this share
    accel: 3.0,
    brake: 8.0,
    vBase: 15.0, vSpan: 1.0,
    tired: 0.18,            // below this much stamina the team slows, down to 0.86 of its speed when spent
    // The whip. Struck as the team comes out of a turn it is worth most and costs least; struck in a turn, or before the
    // horses have their breath back, it does little, costs more, and in a turn it unsettles the car.
    whipGap: 0.8,           // s before another stroke does anything at all
    whipReady: 9,           // s for the team to get its breath back after a stroke
    exitCurv: 1 / 32, exitTurn: 1.6, exitWindow: 2.2,   // leaving a turn tighter than this, of exitTurn radians to the left at least, opens the window for exitWindow s
    whip: {
      good:  { boost: 0.20, push: 2.4, time: 4.4, cost: 0.042, tip: 0 },
      plain: { boost: 0.10, push: 1.5, time: 3.0, cost: 0.046, tip: 0 },
      poor:  { boost: 0.03, push: 1.0, time: 1.4, cost: 0.054, tip: 0.12 },   // tip only when struck in a turn
    },
    // Stamina is reckoned for a seven-lap race; a shorter one drains it faster, so the same tactics hold (race.js).
    staminaDrain: 0.0025,   // per s at top speed
    draftRest: 0.0036,      // per s won back close behind another chariot (and the drain is mostly spared)
    draftNear: 4, draftFar: 18, draftSide: 2.4,   // m behind and to the side within which he breaks the wind and sets the pace
    tipRise: 3.0, tipFall: 0.9,
    carRadius: 1.28, carHalfLength: 1.5,   // contact: two circles 3 m apart along the car, each this radius (the real team is about 3 m wide; this keeps twelve abreast possible at the start)
  };
})(window.Rome);
