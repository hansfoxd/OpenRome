/**
 * Data of the arena games mode: the occasion, the gladiator types, the weapons, the
 * beasts, the programme, the controls and the timing table. Every combat and beast number is an estimate (est);
 * tools/arena_check.js is what tunes them. Nothing here touches the page.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});

  const rules = {
    recordId: 'lm-0001', modelId: 'M14_colosseum',
    step: 1 / 120,                    // the simulation rate: bouts turn on 50 to 100 ms windows
    aiRate: 10,                       // opponent decisions per second
    occasion: 'A munus given in the name of the Augusti Severus, Caracalla and Geta, for the safe return of the emperor from Britain (est), summer AD 210',
    box: { caracalla: 'Caracalla favours the Blues', geta: 'Geta favours the Greens', note: 'Severus is in Britain' },
    sens: 0.0022,                     // rad per pixel (est)

    body: { radius: 0.5, height: 1.75, eye: 1.62 },
    move: { accel: 0.12, decel: 0.08, strafe: 0.85, back: 0.7, run: 1.45, runCost: 6 },   // seconds to full speed and to rest; run in stamina per second

    // action timings (seconds), stamina costs (est). windup, active, recovery
    act: {
      quick: { wind: 0.30, act: 0.10, rec: 0.32, sta: 8, dmg: 9 },
      heavy: { wind: 0.65, act: 0.12, rec: 0.55, sta: 20, dmg: 19 },
      thrust: { wind: 0.35, act: 0.10, rec: 0.38, sta: 9, dmg: 11 },
      heavyThrust: { wind: 0.65, act: 0.12, rec: 0.55, sta: 20, dmg: 18 },
      bash: { wind: 0.28, act: 0.08, rec: 0.35, sta: 12, dmg: 4 },
      net: { wind: 0.40, act: 0.10, rec: 0.60, sta: 10, dmg: 0 },
      guardUp: 0.12, guardDown: 0.12, guardCost: 2, parryWindow: 0.15,
      dodge: { wind: 0.05, act: 0.25, rec: 0.20, sta: 14 },
    },
    buffer: 0.15, feintFrac: 0.4,
    stamina: { max: 100, regenStand: 14, regenWalk: 7 },
    vitality: { max: 100, bleed: 0.12, thresholds: [7, 16, 28] },
    knockdown: { time: 3.5, staminaBelow: 15, riseAfter: 0.45, pinAfter: 0.5, roll: 0.35, up: 0.3, dist: 1.8 },      // the count; when the fallen may roll; when a blow pins them; the roll and the rise
    // the two lines of a blow and of a guard. A guard stops its own line; `off` is what a shield still covers on the other (est)
    lines: {
      cover: { large: { on: 0.92, off: 0.3 }, small: { on: 0.85, off: 0 }, none: { on: 0.7, off: 0 } },
      head: 0.3, legs: 0.7,           // share of high blows that reach the head, of low blows that reach the legs; the rest strike the body
      lowPitch: -0.22, highPitch: -0.15,      // the player's line follows the look: below the first it is low, above the second high (rad)
    },
    punish: { blockedRec: 0.24, blockedSta: 5, missRec: 0.14, missSta: 4, counter: 0.6, counterWind: 0.75, riposte: 0.9, riposteWind: 0.6, riposteDmg: 1.4 },      // the cost of a blow that fails; the chance it gives the other
    net: { reach: 4.0, hold: 1.5, guarded: 0.7, struggle: 0.25, pick: 0.5, near: 1.2 },      // seconds tangled, and behind a raised guard; what one struggle takes off; time and distance to pick it up
    boutMax: 300, yieldHold: 1.0,

    // gladiator types: weapon reach (m) and arc (half angle), armour coverage per zone (0..1), shield cover per zone, speed (m/s), dodge distance (m)
    types: {
      murmillo: { name: 'Murmillo', gloss: 'gladius and a large scutum; helmet with a crest and a broad brim', weapon: 'gladius', shield: 'large', armour: { head: 0.85, body: 0.2, arm: 0.6, legs: 0.35 }, speed: 3.0, dodge: 2.0, regen: 0.85, skin: 'armourBronze', crest: 'armourBronze' },
      thraex: { name: 'Thraex', gloss: 'curved sica and a small parma; visored helmet, two high greaves', weapon: 'sica', shield: 'small', armour: { head: 0.8, body: 0.15, arm: 0.6, legs: 0.6 }, speed: 3.5, dodge: 3.0, regen: 1, skin: 'armourIron', crest: 'tunicRed' },
      retiarius: { name: 'Retiarius', gloss: 'trident, dagger and net; a shoulder guard and a bare head', weapon: 'trident', alt: 'dagger', shield: 'none', armour: { head: 0.0, body: 0.1, arm: 0.5, legs: 0.0 }, speed: 3.5, dodge: 2.7, regen: 1, net: true, skin: 'netHemp', crest: null },
      secutor: { name: 'Secutor', gloss: 'gladius and scutum; a smooth egg helmet with two eye holes', weapon: 'gladius', shield: 'large', armour: { head: 0.9, body: 0.15, arm: 0.6, legs: 0.35 }, speed: 3.0, dodge: 2.1, regen: 0.9, eyeholes: true, skin: 'armourIron', crest: null },
      hoplomachus: { name: 'Hoplomachus', gloss: 'long spear and a small round shield; greaves on both legs', weapon: 'spear', alt: 'gladius', shield: 'small', armour: { head: 0.75, body: 0.2, arm: 0.55, legs: 0.6 }, speed: 3.2, dodge: 2.4, regen: 1, skin: 'armourBronze', crest: 'woolBlue' },
      venator: { name: 'Venator', gloss: 'a trained hunter of the Ludus Matutinus: venabulum, javelins and bow', weapon: 'venabulum', shield: 'small', armour: { head: 0.1, body: 0.1, arm: 0.2, legs: 0.1 }, speed: 3.8, dodge: 3.4, regen: 1.1, skin: 'leatherDark', crest: null },
    },
    // weapons: reach (m), half-arc (rad), thrust or slash, damage and time multipliers (est)
    weapons: {
      gladius: { reach: 0.9, arc: 0.85, thrust: false, dmg: 1.0, time: 1.0 },
      sica: { reach: 0.8, arc: 0.95, thrust: false, dmg: 0.86, time: 1.0 },
      trident: { reach: 1.5, arc: 0.3, thrust: true, dmg: 1.15, time: 1.0 },
      dagger: { reach: 0.4, arc: 0.7, thrust: false, dmg: 0.7, time: 0.7 },
      spear: { reach: 1.55, arc: 0.28, thrust: true, dmg: 0.9, time: 1.14 },
      venabulum: { reach: 1.9, arc: 0.3, thrust: true, dmg: 1.4, time: 1.0 },
    },
    // shields: front guard half-arc, share of a blow absorbed per zone
    shields: {
      large: { arc: 0.9, cover: { head: 0.5, body: 0.9, legs: 0.85 }, bash: true },
      small: { arc: 0.7, cover: { head: 0.8, body: 0.7, legs: 0.0 }, bash: true },
      none: { arc: 0.5, cover: { head: 0.4, body: 0.5, legs: 0.3 }, bash: false },     // the trident held across
    },
    // the ladder of opponents for a gladiator's run; skill 0..1. tell: how much longer their windup is than the player's; guard: how
    // often they stand covered in reach; feint: share of blows that change line; learn: how far they trust your habits; cue: the HUD marks their blows
    difficulty: {
      novice: { skill: 0.25, aggr: 0.45, react: 0.40, noise: 0.35, tell: 1.7, guard: 0.5, feint: 0, learn: 0.4, cue: true },
      fighter: { skill: 0.65, aggr: 0.65, react: 0.24, noise: 0.12, tell: 1.35, guard: 0.9, feint: 0.12, learn: 0.9, cue: true },
      champion: { skill: 0.8, aggr: 0.75, react: 0.20, noise: 0.08, tell: 1.2, guard: 0.9, feint: 0.25, learn: 1, cue: false },
    },
    styles: ['wall', 'rusher', 'counter', 'fencer'],
    matchups: { murmillo: ['thraex', 'hoplomachus', 'murmillo'], thraex: ['murmillo', 'hoplomachus', 'thraex'], retiarius: ['secutor', 'murmillo', 'thraex'], secutor: ['retiarius', 'thraex', 'secutor'], hoplomachus: ['murmillo', 'thraex', 'hoplomachus'] },

    // beasts (est): speed m/s, health, bite damage, radius, height
    beasts: {
      boar: { name: 'Boar', speed: 8, hp: 40, dmg: 15, r: 0.55, h: 0.9, colour: 'beastBoar', behaviour: 'charger' },
      lion: { name: 'Lion', speed: 11, hp: 55, dmg: 20, r: 0.6, h: 1.1, colour: 'beastLion', behaviour: 'stalker' },
      leopard: { name: 'Leopard', speed: 13, hp: 30, dmg: 12, r: 0.45, h: 0.8, colour: 'beastLeopard', behaviour: 'erratic' },
      bear: { name: 'Bear', speed: 5, hp: 70, dmg: 18, r: 0.7, h: 1.4, colour: 'beastBear', behaviour: 'swiper' },
      bull: { name: 'Bull', speed: 9, hp: 60, dmg: 20, r: 0.75, h: 1.5, colour: 'beastBull', behaviour: 'bull' },
      ostrich: { name: 'Ostrich', speed: 13, hp: 8, dmg: 0, r: 0.45, h: 1.9, colour: 'woolBrown', behaviour: 'prey' },
      deer: { name: 'Deer', speed: 14, hp: 8, dmg: 0, r: 0.4, h: 1.3, colour: 'beastLeopard', behaviour: 'prey' },
    },
    // a hunt: waves of beasts (the Latin "missus" is est); scenery is placed from the hatch table
    waves: [
      { name: 'Prima missus', scenery: 'rocks', beasts: ['boar', 'boar', 'deer', 'ostrich'] },
      { name: 'Secunda missus', scenery: 'silva', beasts: ['lion', 'boar', 'leopard'] },
      { name: 'Tertia missus', scenery: 'monster', beasts: ['bull', 'lion', 'bear', 'bear', 'bear'] },
    ],
    hunt: { javelins: 3, javelinSpeed: 28, javelinDmg: 30, arrows: 12, arrowSpeed: 40, arrowRange: 30, arrowDmg: 20, draw: 0.7, spearDmg: 22, plantTime: 0.8, plantMul: 2, release: 12, timeout: 150 },
    // hatch positions as fractions of the arena's semi-axes (x along the long axis, y across); scaled by the model's arena
    hatches: [[0.62, 0.0], [-0.62, 0.0], [0.3, 0.55], [-0.3, 0.55], [0.3, -0.55], [-0.3, -0.55], [0.0, 0.0], [0.78, 0.35], [-0.78, -0.35], [0.0, 0.62]],

    // ranks and the tiers they sit in (the tier names are those of Rome.seating.arenaOf)
    ranks: {
      senator: { name: 'Senator', tier: 'podium', gloss: 'On the podium, in your own chair, in the toga with the broad stripe.', toga: true },
      eques: { name: 'Eques', tier: 'primum', gloss: 'The first maenianum, for the knights.', toga: true },
      citizen: { name: 'Citizen', tier: 'imum', gloss: 'The middle seats, in a toga if you can afford one.', toga: true },
      poor: { name: 'Poor, woman or slave', tier: 'summum', gloss: 'The wooden gallery at the top, in a plain tunic.', toga: false },
    },
    prizes: { palm: 300, purse: [400, 1500], rudisWins: 15 },
    names: ['Aelianus', 'Bassus', 'Calamus', 'Dracon', 'Eros', 'Faustus', 'Gaetulus', 'Hermes', 'Ingenuus', 'Kapros', 'Lucrio', 'Marsus', 'Niger', 'Orpheus', 'Pardus', 'Rufio', 'Saturninus', 'Tetraites', 'Urbicus', 'Verus', 'Xanthus', 'Zethus', 'Ursus', 'Felix', 'Crescens', 'Vitalis', 'Aper', 'Sabinus', 'Nasica', 'Priscus'],
    ludi: ['Ludus Magnus', 'Ludus Magnus', 'Ludus Dacicus', 'Ludus Gallicus'],
    career: 'rome-arena-career',

    // bindings: one table, so a rebind screen is a data change later
    keys: {
      fwd: ['KeyW'], back: ['KeyS'], left: ['KeyA'], right: ['KeyD'], run: ['ShiftLeft', 'ShiftRight'], dodge: ['Space'], bash: ['KeyF'], swap: ['KeyE'],
      yield: ['KeyQ'], lock: ['Tab'], pause: ['Escape'], help: ['KeyH'], javelin: ['Digit2'], spear: ['Digit1'], bow: ['Digit3'],
    },
    controls: {
      gladiator: [['Mouse', 'look (direct, no smoothing)'], ['W A S D', 'move; Shift to run'], ['Left button', 'tap: quick strike; hold and release: heavy strike'], ['Look up or down', 'choose the line: level strikes and guards high, down at the legs low'], ['Right button (hold)', 'guard the line you look at; raised just before a blow it is a parry, and your next strike is a fast, hard riposte'], ['Space', 'dodge step; when you are down, roll away and stand up; in the net, struggle free'], ['F', 'shield bash; for the retiarius, throw the net, or pick it up when you stand by it'], ['E', 'change weapon (retiarius, hoplomachus)'], ['Q (hold)', 'raise a finger: yield'], ['Tab', 'lock on to the opponent'], ['Esc', 'pause'], ['Backspace', 'leave the games (twice while they run)']],
      hunter: [['Mouse', 'look'], ['W A S D', 'move; Shift to run'], ['Left button', 'thrust the venabulum, or throw or shoot'], ['Right button (hold)', 'plant the spear, or draw the bow'], ['1 2 3', 'spear, javelins, bow'], ['Space', 'dodge roll'], ['Q', 'signal the staff to open the hatches'], ['Esc', 'pause'], ['Backspace', 'leave the games (twice while they run)']],
      spectator: [['Mouse', 'look'], ['A D', 'walk along the row'], ['W S', 'up or down the stairs, in your block'], ['Right button or Z', 'zoom'], ['C', 'free look or follow the action'], ['E', 'cheer'], ['1 or 2', '"Mitte!" or "Iugula!" when the crowd decides'], ['F', 'catch a token'], ['N', 'skip to the next event'], ['Esc', 'pause'], ['Backspace', 'leave the games (twice while they run)']],
    },
  };
  C.rules = rules;
})(window.Rome);
