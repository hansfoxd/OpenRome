/**
 * The recorded sounds: which recording is played for what, loading them, and playing one.
 *
 * Every sound the game makes has a role, such as `city.step.stone` or `arena.clang`. data/city/sounds.js (the match table,
 * changed in sounds.html) gives each role its recordings and how to play them:
 *   files  names in the packs of data/sounds; one is picked each time, never the same twice running. None: the sound made
 *          in code is played, where there is one
 *   rate   speed and pitch, 1 as recorded; each time it is varied by a few per cent
 *   level  loudness, 1 as in the pack, where all recordings are equally loud; the games need more, their mix is turned down
 *   run    [least, most, s from one to the next]: blows come in runs, of one tool each, that is of names that differ only
 *          in their number (hammerA1, hammerA2). `whole` are the names of recordings that are a run already
 *   cut    s after which the recording fades out; soft: Hz above which it is dulled, also for one that runs on (both optional)
 *   pack   the packs its recordings are in, such as made/march, if not in those that are loaded anyway: they are asked for when it is first heard
 * Some roles run on (RUNS): their recordings are loops (`loop`), closed by tools/sfx/build_recordings.py or build_made.py. So is the music.
 *
 * The packs are asked for when the sound starts, at the first click, not with the page; those of the backgrounds and the games
 * when they are first needed. A recording is decoded when it is first played, so memory holds only what has been heard; a loop
 * is let go a minute after it was last heard. Footsteps, and all that a game plays, are decoded beforehand (`need`).
 * pack.js is built by tools/sfx/build_samples.py, music.js, music2.js, gates.js and ambush.js by build_music.py, those in made/ by build_made.py, the others by build_recordings.py.
 */
(function (Rome) {
  'use strict';

  const VARY = 0.08; // the spread of the pitch round its mean
  const RATE = 32000; // Hz of a loop: enough for a background, and a third less memory than what most sound cards run at
  const RUNS = /^city\.bed\.|\.(murmur|crowd)$|^circus\.hoof$/; // the roles that are loops
  const PAD = 0.1; // s of a loop that stand once more before and after it
  const KEEP = 60; // s a loop is kept after it was last heard
  const LATE = 0.4; // s a sound may come late, while it is decoded; later it is left out
  const FETCHED = 1.5; // the same for one whose pack has to be fetched first
  const buffers = {}; // name -> AudioBuffer, once it is decoded
  const decoding = {}; // name -> promise, so that whoever asks while one is decoded waits for it too
  const held = {}; // name of a loop -> how many are playing it
  const last = {}; // role, or role and tool -> the recording played last
  const asked = {}; // file -> promise
  let slow = null; // decodes at RATE

  const script = (src) => asked[src] || (asked[src] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error('could not load ' + src));
    document.head.appendChild(s);
  }));

  /** Loads the match table and the packs of `names`. A promise. */
  function load(names) {
    return Promise.all((names || ['pack', 'street']).map((n) => script('data/sounds/' + n + '.js')).concat(Rome.data.get('sounds') ? [] : script('data/city/sounds.js')));
  }

  /** The packs that only the match table names, once it is loaded. */
  const extra = () => Array.from(new Set([].concat(...Object.values(Rome.data.get('sounds') || {}).map((m) => m.pack || []))));

  const roleOf = (role) => (Rome.data.get('sounds') || {})[role] || null;
  const has = (name) => !!(Rome.soundPack && Rome.soundPack[name]);
  const toolOf = (name) => name.replace(/\d+$/, '');

  function decode(ctx, name, runs) {
    if (decoding[name]) return decoding[name];
    if (!has(name)) return Promise.resolve();
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (runs && !slow) slow = Off ? new Off(1, 1, RATE) : ctx;
    const bin = atob(Rome.soundPack[name]), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return (decoding[name] = new Promise((resolve) => {
      const p = (runs ? slow : ctx).decodeAudioData(bytes.buffer, (buf) => { buffers[name] = buf; resolve(); }, () => { console.warn('could not decode the sound ' + name); resolve(); });
      if (p && p.catch) p.catch(() => {}); // told above
    }));
  }

  /** Gets the sounds of `group` ready: 'city', or a game such as 'arena', whose recordings are all decoded at once. A promise. */
  function need(ctx, group) {
    const city = group === 'city', now = city ? 'city.step.' : group + '.';
    return load(city ? ['pack', 'street', 'water'] : ['pack', 'street', 'games']).then(() => {
      const table = Rome.data.get('sounds') || {}, names = new Set();
      for (const role of Object.keys(table)) if (role.startsWith(now) && !RUNS.test(role)) for (const n of table[role].files || []) names.add(n);
      return Promise.all(Array.from(names, (n) => decode(ctx, n)));
    }).catch((err) => { console.error(err.message); });
  }

  /** A recording of `role`, not the one played last if there is another; `tool` keeps to the recordings of one tool. */
  function pick(role, tool) {
    const m = roleOf(role), key = tool ? role + ' ' + tool : role;
    const there = m && m.files ? m.files.filter((n) => has(n) && (!tool || toolOf(n) === tool)) : [];
    if (!there.length) return null;
    const fresh = there.length > 1 ? there.filter((n) => n !== last[key]) : there;
    return (last[key] = fresh[Math.floor(Math.random() * fresh.length)]);
  }

  /** The way into `dest` through a filter that dulls what is above `hz`. */
  function dull(ctx, hz, dest) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = hz; f.Q.value = 0.5;
    f.connect(dest);
    return f;
  }

  function start(ctx, m, name, dest, at, rate, level, began) {
    if (ctx.currentTime - at > LATE) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = Math.max(at, ctx.currentTime);
    s.buffer = buffers[name];
    s.playbackRate.value = rate;
    g.gain.value = level;
    s.connect(m.soft ? dull(ctx, m.soft, g) : g);
    g.connect(dest);
    s.start(t);
    if (m.cut) {
      g.gain.setValueAtTime(level, t + m.cut);
      g.gain.linearRampToValueAtTime(0, t + m.cut + 0.06);
      s.stop(t + m.cut + 0.08);
    }
    if (began) began(s.buffer.duration / rate, () => { const now = ctx.currentTime; g.gain.setTargetAtTime(0, now, 0.02); s.stop(now + 0.12); });
  }

  const levelOf = (m) => (m.level === undefined ? 1 : m.level);

  /**
   * Plays `role` into the node `dest`, `opt.level` and `opt.rate` times its own, `opt.delay` s from now; `opt.name` says which
   * recording, `opt.steady` leaves the pitch as it is, `opt.began(s, end)` is called when it starts, with how long it is and what ends it sooner. False if there is no recording for it (yet).
   */
  function play(ctx, role, dest, opt) {
    const o = opt || {}, m = roleOf(role), name = o.name || pick(role), asks = ctx.currentTime;
    if (m && m.pack && !has(name) && !o.fetched) {
      load(m.pack).then(() => { if (ctx.currentTime - asks < FETCHED) play(ctx, role, dest, Object.assign({}, o, { fetched: true })); }).catch((err) => { console.error(err.message); });
      return true;
    }
    if (!m || !name || !has(name)) return false;
    const at = ctx.currentTime + (o.delay || 0), rate = (m.rate || 1) * (o.rate || 1) * (o.steady ? 1 : 1 + (Math.random() - 0.5) * VARY);
    const go = () => { if (buffers[name]) start(ctx, m, name, dest, at, rate, levelOf(m) * (o.level === undefined ? 1 : o.level), o.began); };
    if (buffers[name]) go(); else decode(ctx, name).then(go);
    return true;
  }

  /** Plays `role` as it is done: a run of blows with one tool where the table says so, or one recording. False if there is none. */
  function work(ctx, role, dest, opt) {
    const m = roleOf(role), first = pick(role), o = opt || {};
    if (!first) return false;
    const single = !m.run || (m.whole || []).includes(first);
    const n = single ? 1 : m.run[0] + Math.floor(Math.random() * (m.run[1] - m.run[0] + 1)), pitch = (o.rate || 1) * (1 + (Math.random() - 0.5) * VARY);
    let t = o.delay || 0;
    for (let i = 0; i < n; i++) {
      play(ctx, role, dest, { name: i ? pick(role, toolOf(first)) : first, delay: t, steady: true, rate: pitch * (0.99 + Math.random() * 0.02), level: (o.level === undefined ? 1 : o.level) * (n > 1 ? 0.8 + Math.random() * 0.25 : 1) });
      if (n > 1) t += m.run[2] * (0.88 + Math.random() * 0.24);
    }
    return true;
  }

  /**
   * The recording of `role` as a sound that runs on, into `dest`, from a random moment in it, but music from its start: { rate(k) sets its speed, stop() },
   * and once it runs `began`, when that was (s), and `long`, how long one round of it takes.
   * It starts as soon as it is there. `packs`: where it is, if not where the table says or in beds.js; `take`: which of its recordings, by number, if not
   * any of them.
   */
  function loop(ctx, role, dest, packs, take) {
    const L = { source: null, gone: false, name: null, k: 1 };
    L.rate = (k) => { L.k = k; if (L.source) L.source.playbackRate.setTargetAtTime(k * L.own, ctx.currentTime, 0.15); };
    L.stop = () => {
      if (L.gone) return;
      L.gone = true;
      if (!L.source) return;
      L.source.stop();
      const name = L.name;
      if (--held[name] === 0) setTimeout(() => { if (!held[name]) { delete buffers[name]; delete decoding[name]; } }, KEEP * 1000);
    };
    load([]).then(() => load(packs || (roleOf(role) || {}).pack || ['beds'])).then(() => { const own = take === undefined ? [] : roleOf(role).files.filter(has); L.name = own.length ? own[take % own.length] : pick(role); return L.name && decode(ctx, L.name, true); }).then(() => {
      const buf = buffers[L.name], m = roleOf(role);
      if (!buf || L.gone) return;
      const s = (L.source = ctx.createBufferSource()), g = ctx.createGain(), long = Math.round((buf.duration - 2 * PAD) * 100) / 100;
      s.buffer = buf; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + long;
      L.own = m.rate || 1;
      s.playbackRate.value = L.own * L.k;
      g.gain.value = levelOf(m);
      s.connect(m.soft ? dull(ctx, m.soft, g) : g); g.connect(dest);
      s.start(0, PAD + (/^music/.test(role) ? 0 : Math.random() * long));
      Object.assign(L, { began: ctx.currentTime, long });
      held[L.name] = (held[L.name] || 0) + 1;
    }).catch((err) => { console.error(err.message); });
    return L;
  }

  const ready = (role) => { const m = roleOf(role); return !!(m && m.files && m.files.some(has)); };
  Rome.sounds = { script, load, extra, need, pick, play, work, loop, roleOf, ready, buffer: (name) => buffers[name] || null };
})(window.Rome);
