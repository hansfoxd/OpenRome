/**
 * Voices: a remark of a second or so in a made-up tongue at the start of what somebody says, so that a line that is read is heard as well.
 * No word of it means anything. Fetched when somebody first speaks (`Audio.remark`), and with it the recordings of each speaker when that one is
 * first needed (data/sounds/made/<speaker>.js, from tools/sfx/build_made.py; loudness in data/city/sounds.js, roles `voice.*`).
 *
 * Who sounds like what goes by the person's looks alone (`voiceOf`): sex, age and whether they are from the north, and a small change of pitch that
 * is always the same for the same looks. Which remark goes by the words of the line (`kindOf`). Nobody makes the same one twice running.
 *
 * In a talk that has the screen each line has one (`close`). In the street few do (`STREET`): the nearest, one at a time, with long pauses, dull at a
 * distance.
 */
(function (Rome) {
  'use strict';

  const STREET = {
    reach: 10, // m from the camera
    level: 0.75,
    rest: [6, 15], // s of quiet after one, or after one and its answer
    again: 25, // s before the same person is heard again
    answer: 12, // s within which the other of two who talk may answer
  };
  const CLOSE = { ref: 2, reach: 11, level: 0.65 }; // a talk: m within which it is at its loudest, and at which nothing is left
  const DULL = 2.5; // m at which the high end begins to go, for somebody in the street
  const CHILD = 0.81; // the size up to which one is a child

  // ------------------------------------------------------------------ whose voice

  const { HAIR } = Rome.schema.CLOTHES, GREY = HAIR.indexOf('grey');

  function hash(list) {
    let h = 2166136261;
    for (const c of list.join(' ')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return (h >>> 0) / 4294967296;
  }

  /** { role, rate } of a person of the crowd or on a horse; `runes`: their words are Germanic. */
  function voiceOf(person, runes) {
    const look = person.look || [], dress = person.dress || [], size = look[3] || 1, hair = Math.floor((look[2] || 0) / 3);
    const woman = Rome.wardrobe.WOMENS.has(dress[0]) || (person.misc || [])[3] === 1, child = size <= CHILD, grey = hair === GREY;
    const north = runes || person.tongue === 'Germanic';
    const own = hash([look[2], size.toFixed(3), look[0], look[1], dress[0], dress[1]]);
    let role, rate = 0.95 + 0.11 * own;
    if (child) { role = north ? 'rhineWoman' : 'latinGirl'; rate = (north ? 1.17 : 1) * (0.98 + 0.04 * own) * (1 + (0.72 - size) * 0.6); }
    else if (woman) { role = north ? 'rhineWoman' : 'latinWoman'; if (grey) rate *= 0.94; }
    else if (north) { role = size >= 1.05 || own > 0.6 ? 'rhineRough' : 'rhineMan'; rate *= 1 - (size - 1) * 0.5; }
    else { role = grey ? 'latinOld' : 'latinMan'; rate *= 1 - (size - 1) * 0.5; }
    return { role, rate, key: role + rate.toFixed(4) };
  }

  // ------------------------------------------------------------------ which remark

  /** What a line is, by its words: the first that fits. */
  const KINDS = [
    ['Laugh', /\bha(,? ?ha)+\b/i],
    ['Sad', /\b(dead|died|dies|dying|burn(t|ed) down|buried|bury|grave|mourn|weep|wept|grief|never (came|come) (back|home)|killed|my poor)\b/i],
    ['Angry', /(^|[.!?] )\W*(you )?(thief|thieves|fool|idiot|liar|scoundrel|rascal|dog of a|get out|get away|go away|off with you|out of (my|the) way|hands off|how dare|shut up|be quiet|silence|enough of|curse)\b/i],
    ['Greet', /^\W*(good (day|morning|evening)|hello|hail|greetings|welcome|peace|there you are|ah, )/i],
    ['Ask', /\?\W*$/],
    ['Agree', /^\W*(yes|good|well|all right|very well|right|agreed|of course|certainly|done|thank|so be it|that is (so|true|right))\b/i],
    ['Haggle', /\b(coins?|sesterti\w*|denari\w*|price|cheap|dear|pay|paid|sell|buy|bargain|fresh|for (one|two|three|four|five|six|ten) )\b/i],
    ['Start', /^\W*(oh|look|there|what|gods|by (the|my|all)|help|quick|run|careful|watch|stop)\b.*!/i],
    ['Haggle', /!\W*$/],
  ];
  const BY_MOUTH = { laugh: 'Laugh', sad: 'Sad', gape: 'Start' }; // what a line says of its mouth (render/mouths.js) comes first
  const PLAIN = [['Agree', 'Grumble', 'Haggle'], ['Agree', 'Grumble', 'Haggle', 'Laugh']]; // a line that is nothing of all this is any of these, in a talk and in the street
  /** What is as good where there is none of a kind, or it was the last one. */
  const ELSE = {
    Plain: ['Calm'], Laugh: ['Agree', 'Greet'], Sad: ['Calm', 'Grumble'], Calm: ['Grumble', 'Agree'], Angry: ['Grumble', 'Start', 'Haggle'],
    Greet: ['Agree', 'Calm'], Ask: ['Start', 'Calm'], Agree: ['Greet', 'Calm'], Haggle: ['Grumble', 'Agree'], Start: ['Ask', 'Haggle'],
  };
  const GRAVE = 2; // lines after a sad one that stay calm, if nothing else is in them
  let grave = 0;

  function kindOf(line, person, close) {
    const words = line.en || '', drill = (person.misc || [])[3] > 1 && (person.misc || [])[3] < 4 && /!\W*$/.test(words); // the shout of a soldier or an officer
    let kind = BY_MOUTH[line.mouth] || (drill ? 'Angry' : (KINDS.find((k) => k[1].test(words)) || ['Plain'])[0]);
    if (!close) return kind;
    if (kind === 'Sad') grave = GRAVE;
    else if (kind === 'Laugh') grave = 0;
    else if (grave > 0) { grave--; if (kind === 'Plain' || kind === 'Agree' || kind === 'Haggle') kind = 'Calm'; }
    return kind;
  }

  const last = new Map(); // key of a voice -> the recording it had last

  /** A recording of the kind, or of the next best, for this voice: never the one it had last. */
  function choose(voice, kind, close) {
    const all = (Rome.sounds.roleOf('voice.' + voice.role) || {}).files || [], was = last.get(voice.key), any = (a) => a[Math.floor(Math.random() * a.length)];
    const of = (k) => all.filter((n) => n !== was && n.slice(voice.role.length).replace(/\d+$/, '') === k);
    let there = kind === 'Plain' ? [].concat(...PLAIN[close ? 0 : 1].map(of)) : of(kind);
    for (const k of ELSE[kind]) if (!there.length) there = of(k);
    const name = there.length ? any(there) : null;
    if (name) last.set(voice.key, name);
    return name;
  }

  // ------------------------------------------------------------------ whether, and playing it

  const heard = new WeakMap(); // person -> when they were last heard, s
  let busy = -1, rest = -1, pair = null; // until when somebody in the street speaks, until when all are quiet, and the talk of two that waits for its answer: { of, until }

  /** True if somebody in the street may be heard now; `o` as in `remark`. */
  function may(person, o, now) {
    if (o.d > STREET.reach || now < busy) return false;
    if (o.first || (pair && o.pair && pair.of === o.pair && now < pair.until)) return true;
    return o.aimed || (now > rest && now - (heard.has(person) ? heard.get(person) : -1e9) > STREET.again);
  }

  /**
   * `person` says `line` ({ en, la, mouth, how }) at `at`, [x, y, z] of the mouth. `o`: `close` in a talk that has the screen; in the street `d`, m from the
   * camera, `first` for one who comes before all others, `aimed` when the player looks at them, `pair`, what two who talk to each other have in common, and `runes`. `began(s)` is
   * called when it is heard, with how long it is. Returns { stop() }, which ends it at once, or null if nothing is to be heard.
   */
  function remark(audio, person, line, at, o) {
    const now = audio.ctx.currentTime;
    if (Rome.clock.paused || !line.en || line.how === 'mute' || line.mouth === 'wail' || !(o.close || may(person, o, now))) return null; // without English it is a word to be learned, or no words at all
    const voice = voiceOf(person, o.runes), name = choose(voice, kindOf(line, person, o.close), o.close);
    if (!name) return null;
    if (!o.close) {
      const answer = pair && pair.of === o.pair;
      busy = now + 2;
      rest = now + 2 + STREET.rest[0] + Math.random() * (STREET.rest[1] - STREET.rest[0]);
      pair = o.pair && !answer ? { of: o.pair, until: now + STREET.answer } : null;
      heard.set(person, now);
    }
    const said = { gone: false, end: null, stop() { this.gone = true; if (this.end) this.end(); } };
    audio.voice('voice.' + voice.role, at, {
      name, rate: voice.rate, level: o.close ? CLOSE.level : STREET.level, ref: o.close ? CLOSE.ref : 0, reach: o.close ? CLOSE.reach : STREET.reach + 2, dull: o.close ? 0 : DULL, inside: o.close ? false : undefined,
      began: (long, end) => {
        said.end = end;
        if (said.gone) end(); else if (o.began) o.began(long);
      },
    });
    return said;
  }

  Rome.voices = { remark, voiceOf, kindOf, choose };
})(window.Rome);
