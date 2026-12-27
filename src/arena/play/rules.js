/**
 * Numbers of the fights the player takes part in (play/): the body, breath and wounds, the weapons and shields, what each gladiator
 * does on F, the opponents and the beasts. Metres and seconds; blood and breath from 0 to 100. All of it is estimated.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});

  C.play = C.play || {};
  C.play.rules = {
    step: 1 / 60,
    r: 0.36, h: 1.76, eye: 1.62,
    move: { walk: 2.9, run: 4.9, back: 0.75, side: 0.85, grip: 17, step: 9, stepFor: 0.2, stepRest: 0.45, gravity: 14, drag: 7 },
    pace: { murmillo: 0.95, secutor: 0.93, thraex: 1.08, retiarius: 1.14, hoplomachus: 1, venator: 1.12 },
    // breath: what things cost and how fast it comes back. Under `low` the arm is heavy, and one can neither run nor spring aside
    tires: true, // false: fights cost no breath at all, and its line is not shown (World.tires, for one fight)
    breath: { strike: 14, miss: 7, step: 13, run: 11, hold: 2.5, block: 9, shaft: 15, move: 20, back: 15, guardBack: 7, rest: 0.55, low: 14, beaten: 0.9, least: 55 },
    // a blow: wind (drawing back), then it lands, then rest. slow: how much longer without breath
    weapons: {
      gladius: { dmg: 21, wind: 0.19, rest: 0.42, reach: 2.05, way: 'thrust' },
      sica: { dmg: 26, wind: 0.2, rest: 0.36, reach: 1.95, way: 'cut' },
      trident: { dmg: 26, wind: 0.26, rest: 0.5, reach: 2.9, way: 'shaft' },
      spear: { dmg: 19, wind: 0.26, rest: 0.5, reach: 2.75, way: 'shaft' },
      venabulum: { dmg: 40, wind: 0.26, rest: 0.5, reach: 2.8, way: 'shaft' },
    },
    blow: { slow: 0.5, aim: 0.13, forward: 1.7, stopped: 0.18, turned: 0.6, fresh: 0.2, stagger: 0.26, push: 1.1, soft: 0.45 },
    // where a blow lands (m above the sand; arm: to the side of the weapon) and how much it matters there
    zones: { head: 1.47, legs: 0.82, arm: -0.2, dmg: { head: 1.35, body: 1, arm: 0.6, legs: 0.65 } },
    // a shield stops what lands on it, and nothing else. [to the left, half its width, from, to] hanging and raised, as it is drawn
    shields: {
      large: { name: 'scutum', low: [0.15, 0.32, 0.42, 1.3], up: [0.04, 0.35, 0.48, 1.5] },
      small: { name: 'parma', low: [0.2, 0.22, 0.72, 1.22], up: [0.06, 0.27, 0.86, 1.42] },
      none: { name: 'shaft', low: null, up: [0, 0.24, 0.8, 1.45] },
    },
    guard: { arc: 1.15, slow: 0.6 },
    // the moment a blow of or on the player lands: both stand still for so long (s), longer when it is the last one
    jolt: { hit: 0.06, block: 0.035, fall: 0.11 },
    // a fight in a crowd (World.quick): the same rules, but faster, with looser guards. Times and costs are multiplied; `low` is how the shields hang,
    // `steady` how long (s) after a stagger another blow does not stop a man, `open` how much rest (s) after the other's blow is enough to answer it
    quick: {
      wind: 0.75, rest: 0.6, move: 1.15, breath: 0.45, pause: 0.6, stagger: 1.15, steady: 1.1, open: 0.1, push: 1.9, blocked: 4.5, turned: 0.5,
      low: { large: [0.4, 0.28, 0.42, 1.3], small: [0.36, 0.22, 0.72, 1.22], none: null },
    },
    // the one move each has on F
    skills: {
      murmillo: { id: 'shove', name: 'Shield shove', tip: 'throws the weight behind the shield and beats the other\'s guard down', wind: 0.24, rest: 0.45, cool: 3, reach: 1.45, dmg: 5 },
      thraex: { id: 'hook', name: 'Hooked cut', tip: 'brings the curved blade round behind a shield', wind: 0.36, rest: 0.5, cool: 2, dmg: 1.35 },
      retiarius: { id: 'net', name: 'Net', tip: 'tangles the other; it has to be picked up again', wind: 0.3, rest: 0.4, cool: 1, speed: 11, up: 2.2, hold: 2.1, struggle: 0.2, r: 0.75 },
      secutor: { id: 'press', name: 'Press forward', tip: 'runs in behind the raised shield, past net and trident', time: 1.1, cool: 5, speed: 1.75 },
      hoplomachus: { id: 'lunge', name: 'Lunge', tip: 'the longest thrust in the arena, but it leaves you open', wind: 0.36, rest: 0.75, cool: 3, reach: 0.75, dmg: 1.25 },
    },
    javelin: { speed: 21, up: 1.2, dmg: 46, n: 3, cool: 0.9 }, bow: { speed: 40, dmg: 30, n: 12, draw: 0.95, least: 0.3 },
    shotGravity: 9.8,
    // what the crowd thinks of a fighter (0 to 100). It is heard, and it counts when the editor decides
    favour: { start: 30, hit: 5, turned: 8, move: 5, stopped: 1.5, same: 0.5, idle: 6, fade: 1.4 },
    timeUp: 240, yieldHold: 0.8,
    // opponents. tell: how much longer they draw back, so that it can be seen; lag: how old the picture is they act on; miss: how far they aim beside (m); the rest are chances
    levels: {
      novice: { turn: 4, tell: 0.26, lag: 0.3, miss: 0.2, pause: [1.2, 2.6], row: 0.15, block: 0.4, step: 0.1, skill: 0.1, eye: 0.35, dmg: 0.62 },
      fighter: { turn: 6, tell: 0.16, lag: 0.21, miss: 0.12, pause: [0.8, 1.9], row: 0.4, block: 0.7, step: 0.25, skill: 0.25, eye: 0.7, dmg: 0.95 },
      champion: { turn: 9, tell: 0.09, lag: 0.15, miss: 0.06, pause: [0.4, 1.1], row: 0.6, block: 0.92, step: 0.4, skill: 0.4, eye: 0.95, dmg: 1.1 },
    },
    // hold: how little a blow stops it; tell: how long one sees it coming
    beasts: {
      boar: { name: 'Boar', hp: 60, dmg: 24, r: 0.42, h: 0.85, speed: 3.6, run: 8.6, tell: 0.85, hold: 0.6, way: 'charge' },
      bull: { name: 'Bull', hp: 150, dmg: 46, r: 0.62, h: 1.45, speed: 3, run: 9.2, tell: 1.05, hold: 0.15, way: 'charge' },
      lion: { name: 'Lion', hp: 95, dmg: 32, r: 0.48, h: 1.05, speed: 4.6, run: 9.5, tell: 0.7, hold: 0.6, way: 'pounce', rest: 2 },
      leopard: { name: 'Leopard', hp: 60, dmg: 22, r: 0.36, h: 0.75, speed: 5.4, run: 10, tell: 0.55, hold: 0.8, way: 'pounce', rest: 1.6 },
      bear: { name: 'Bear', hp: 150, dmg: 36, r: 0.6, h: 1.2, speed: 3.4, run: 5, tell: 0.8, hold: 0.2, way: 'maul', rest: 1.6 },
      ostrich: { name: 'Ostrich', hp: 28, dmg: 0, r: 0.38, h: 1.9, speed: 7, run: 7, tell: 0, hold: 1, way: 'flee' },
      deer: { name: 'Deer', hp: 28, dmg: 0, r: 0.36, h: 1.3, speed: 7.4, run: 7.4, tell: 0, hold: 1, way: 'flee' },
    },
    beastGuard: { stop: { large: 0.75, small: 0.6, none: 0.45 }, breath: 26 },
    // the hunt: each wave is one of these, drawn by lot
    waves: [
      { name: 'Prima missus', scenery: 'rocks', of: [['boar', 'deer', 'ostrich'], ['leopard', 'ostrich', 'ostrich'], ['boar', 'boar', 'deer']] },
      { name: 'Secunda missus', scenery: 'silva', of: [['lion', 'boar'], ['bear', 'deer', 'deer'], ['leopard', 'leopard', 'deer']] },
      { name: 'Tertia missus', scenery: 'monster', of: [['bull', 'leopard'], ['bear', 'lion'], ['bull', 'boar', 'ostrich']] },
    ],
    bound: 20,
    helpers: { novice: 2, fighter: 2, champion: 1 },
    controls: {
      gladiator: [['Mouse', 'look; your blow lands where you look'], ['W A S D', 'move; Shift to run'], ['Left button', 'strike. Aim past the shield: at the bare chest, the weapon arm, the legs or a bare head'], ['Right button (hold)', 'raise the shield. It stops what lands on it; raised just before a blow, it turns the blade aside'], ['{fight.step}', 'spring aside, the way you are moving (back if you stand still); in the net, struggle'], ['{fight.move}', 'the move of your type'], ['Breath', 'the line at the bottom. Blows, blocks and running take it; step back and breathe'], ['{fight.yield} (hold)', 'raise a finger: give up the fight'], ['{menu}', 'pause: go on, the sound, or leave']],
      hunter: [['Mouse', 'look; you hit what you look at'], ['W A S D', 'move; Shift to run'], ['1 2 3 or the wheel', 'spear, javelins, bow'], ['Left button', 'thrust or throw; with the bow hold to draw, let go to shoot'], ['Right button (hold)', 'raise the shield. It does not hold a charging bull'], ['{fight.step}', 'spring aside, the way you are moving'], ['{menu}', 'pause: go on, the sound, or leave']],
    },
  };
})(window.Rome);
