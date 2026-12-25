/**
 * What people say. A line is Latin, or Greek in its own letters, with its English: "Date viam! | Make way!". The lines of the
 * troop leaders are the plan's `speech` records, chosen by who speaks and by what the column is doing; a named
 * character (world/characters.js) carries its own. Nothing here draws: ecs/systems/speech.js shows the bubbles.
 *
 * Anyone in the crowd with a `voice` can speak. A voice is { title, category, description, recordId, kind, height,
 * partner, now(t, listener) }, and in a conversation of a few turns (world/bathtalk.js) also { id, talk, side }, where `now` gives { key, urgent, lines }: a new `key` that is urgent is said at once.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** A listener this close (m) before the head of a marching column, and this near its axis, is told to make way. */
    way: 11,
    wayAside: 2.6,
  };

  /**
   * Languages besides Latin that people speak: how the card names them, whether they are written in runes, and whether their speakers
   * are so `few` that they are asked to talk before the others (world/streettalk.js). Greek is written in Greek letters in the records.
   */
  const LANGUAGES = { Germanic: { name: 'early West Germanic', runes: true, few: true }, Greek: { name: 'Greek' } };

  /**
   * The runes of the Elder Futhark, drawn as strokes 10 high, so that they show without a font that has them:
   * sound: [width, SVG path]. Letters that share a rune are in `SAME`.
   */
  const RUNES = {
    f: [6, 'M1 0V10M1 3.5L4.5 0M1 6.5L5.5 2'], u: [6, 'M1 10V0L5 4V10'], '\u00fe': [5.5, 'M1 0V10M1 2.5L4.5 5L1 7.5'],
    a: [6, 'M1 0V10M1 0L5 3.5M1 3.5L5 7'], r: [6, 'M1 10V0L5 2.5L1 5L5 10'], k: [5, 'M4 2.5L1 5L4 7.5'],
    g: [7, 'M1 1L6 9M6 1L1 9'], w: [5.5, 'M1 10V0L4.5 2.5L1 5'], h: [6, 'M1 0V10M5 0V10M1 3.5L5 6.5'],
    n: [6, 'M3 0V10M1 3.5L5 6.5'], i: [2, 'M1 0V10'], j: [6, 'M3 1L1 3.2L3 5.4M3 4.6L5 6.8L3 9'],
    p: [6, 'M1 0V10M1 0L3 2.5L5 0M1 10L3 7.5L5 10'], z: [6, 'M3 0V10M1 0L3 4L5 0'], s: [5.5, 'M4.5 0L1 2.5L4.5 5L1 7.5L4.5 10'],
    t: [6, 'M3 0V10M1 2.5L3 0L5 2.5'], b: [5.5, 'M1 0V10M1 0L4.5 2.5L1 5L4.5 7.5L1 10'], e: [6, 'M1 10V0L3 3L5 0V10'],
    m: [6, 'M1 0V10M5 0V10M1 0L5 4.5M5 0L1 4.5'], l: [5.5, 'M1 10V0L4.5 3'], d: [7, 'M1 0V10M6 0V10M1 0L6 10M6 0L1 10'],
    o: [6, 'M1 10L5 3.5L3 0.5L1 3.5L5 10'],
  };
  const SAME = { c: 'k', q: 'k', v: 'w' };

  /**
   * A line in runes, as HTML: one small drawing a word, a dot between words and two between sentences. Written by sound,
   * as the early inscriptions are: a long vowel as a short one, a doubled letter once.
   */
  function runes(text) {
    const words = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z\u00fe]+|[.!?]+/g) || [];
    let out = '';
    words.forEach((word, i) => {
      if (/[.!?]/.test(word)) return;
      let x = 0, d = '', last = '';
      const put = (width, path) => { d += '<path transform="translate(' + x + ' 0)" d="' + path + '"/>'; x += width + 1; };
      for (const c of word) {
        const rune = RUNES[SAME[c] || c];
        if (c !== last && rune) put(rune[0], rune[1]);
        last = c;
      }
      const next = words[i + 1], ends = next && /[.!?]/.test(next) && i + 2 < words.length;
      if (ends) put(2, 'M1 3v.1M1 7v.1');
      else if (next && !/[.!?]/.test(next)) put(2, 'M1 5v.1');
      out += '<svg viewBox="-0.5 -1 ' + x + ' 12" style="width:' + (x / 12).toFixed(3) + 'em">' + d + '</svg> ';
    });
    return out;
  }

  /**
   * A line as it was carved: capitals, in Latin with V for U and I for J, in Greek without accents and breathings. One line may hold
   * both. For show only; the records keep the plain spelling.
   */
  const carved = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/U/g, 'V').replace(/J/g, 'I');

  const cache = new Map();

  /** The lines of a text, one a row, "Latin | English": [{ la, en }]. A row that begins with // is kept but not said. */
  function parse(text) {
    let out = cache.get(text);
    if (!out) {
      out = String(text || '').split('\n').filter((row) => !/^\s*\/\//.test(row)).map((row) => {
        const i = row.indexOf('|');
        return i < 0 ? { la: row.trim(), en: '' } : { la: row.slice(0, i).trim(), en: row.slice(i + 1).trim() };
      }).filter((l) => l.la);
      cache.set(text, out);
    }
    return out;
  }

  let book = null; // 'who when' -> lines, gathered from the plan's records once

  function linesFor(who, when) {
    if (!book) book = new Map();
    const key = who + ' ' + when;
    let out = book.get(key);
    if (!out) {
      out = [];
      const plan = Rome.game && Rome.game.plan;
      for (const r of (plan && plan.records('speech')) || []) {
        if (r.when === when && (r.who === who || r.who === 'any')) out.push(...parse(r.lines));
      }
      book.set(key, out);
    }
    return out;
  }

  const OFFICERS = {
    praetorian: { title: 'Centurion of the Praetorian Guard', description: 'Leads a column of the emperor\'s guard, based in the Castra Praetoria.' },
    cohort: { title: 'Centurion of the urban cohorts', description: 'Leads a column of the city\'s own soldiers, who keep order in Rome.' },
  };

  /** The voice of the officer at the head of `troop` (world/troops.js). */
  function officer(troop) {
    const who = OFFICERS[troop.kind] ? troop.kind : 'cohort';
    return {
      title: OFFICERS[who].title, category: 'person', tag: 'Invented', description: OFFICERS[who].description,
      kind: 'speech', recordId: '', height: 1.95, partner: '',
      now(t, listener) {
        let when = troop.doing(t);
        if (listener && (when === 'march' || when === 'start')) {
          const p = troop.place(troop.S(t + troop.offset), 0), dx = listener.x - p[0], dz = listener.z - p[2];
          const ahead = dx * p[3] + dz * p[4];
          if (ahead > 0 && ahead < settings.way && Math.abs(dz * p[3] - dx * p[4]) < settings.wayAside) when = 'way';
        }
        let lines = linesFor(who, when);
        if (!lines.length) lines = linesFor(who, 'march');
        return { key: when, urgent: when === 'way' || when === 'start' || when === 'stop', lines };
      },
    };
  }

  /** `voice`, for somebody who speaks `language` (a key of LANGUAGES; none is Latin): written as that is, and the card names it. */
  function inTongue(voice, language) {
    const tongue = LANGUAGES[language];
    voice.runes = !!(tongue && tongue.runes);
    if (tongue) voice.description += ' Speaks ' + tongue.name + '.';
    return voice;
  }

  /** The language that all of `people` have as their own, or '' for Latin, which everybody speaks. */
  const tongueOf = (people) => (people.length && people.every((p) => p.tongue && p.tongue === people[0].tongue) ? people[0].tongue : '');

  /** Forget the gathered lines, after a `speech` record was changed. */
  function refresh() { book = null; }

  /** True when a `talks` record asks for an hour of the day or for the weather. */
  const timed = (rec) => !!rec.weather || Number.isFinite(rec.hourFrom) && Number.isFinite(rec.hourTo) && rec.hourFrom !== rec.hourTo;

  /** True when the hours and the weather that a `talks` record asks for hold now. One that asks for neither is always said. */
  function timely(rec) {
    const sky = Rome.sky;
    if (!sky || !timed(rec)) return true;
    if (rec.weather && (rec.weather === 'rain') !== !!sky.raining) return false;
    return Rome.characters.awake(rec, sky.hour);
  }

  /**
   * What has been heard to the end: ids of `talks` records, kept in the browser, so that a later visit begins with what is new
   * and a talk that follows another (`after`) can come. `heardAt` is when, by the game's clock, for those of this visit. `begun`:
   * those that were broken off after words of theirs had been on the screen, kept in the same way. They are not new any more.
   */
  const HEARD = 'rome-heard', BEGUN = 'rome-begun', heard = new Set(), begun = new Set(), heardAt = new Map();
  for (const [key, set] of [[HEARD, heard], [BEGUN, begun]]) {
    try { for (const id of JSON.parse(window.localStorage.getItem(key) || '[]')) set.add(id); } catch (e) { /* nothing kept, or no store */ }
  }
  function keep(key, set, id) {
    if (set.has(id)) return;
    set.add(id);
    try { window.localStorage.setItem(key, JSON.stringify(Array.from(set))); } catch (e) { /* full, or no store */ }
  }

  function hear(id, now) {
    heardAt.set(id, now);
    keep(HEARD, heard, id);
  }

  /**
   * When a record was last said, for the choice of the next: `used` holds this visit, an earlier visit is long ago, what was only
   * begun before the player is longer ago, and never is longest.
   */
  const lastSaid = (used, id) => (used.has(id) ? used.get(id) : heard.has(id) ? -5e5 : begun.has(id) ? -7.5e5 : -1e6);

  /**
   * A talk that was said where the player did not see it is as if it had not begun: `before` is what `used` held for it (undefined
   * for nothing). It may be tried again after `wait` seconds. One that was broken off after words of it were on the screen (`shown`)
   * stays said: the player knows how it begins, and would meet the same words again and again where few records suit the place.
   */
  const later = new Map();
  function unsaid(used, id, before, now, wait, shown) {
    if (shown) { keep(BEGUN, begun, id); return; }
    if (before === undefined) used.delete(id); else used.set(id, before);
    later.set(id, now + wait);
  }

  /** True when `rec` may be said: not broken off just now, and what it follows (`after`) has been heard, on this visit at least `wait` seconds ago. */
  const due = (rec, now, wait) => !(later.get(rec.id) > now) && (!Array.isArray(rec.after) || rec.after.every((id) => heard.has(id) && (!heardAt.has(id) || now - heardAt.get(id) >= wait)));

  Rome.speech = { parse, linesFor, officer, inTongue, tongueOf, refresh, timed, timely, hear, heard, lastSaid, unsaid, due, settings, runes, carved, LANGUAGES };
})(window.Rome);
