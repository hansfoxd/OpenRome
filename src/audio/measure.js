/**
 * How loud the sounds of the city are at the player's ear, measured instead of heard: for whoever adds or changes one. Only sounds.html loads this.
 * There, in the console:   console.table(await Rome.measureSounds())
 *
 * Each sound goes through the game's own engine (audio.js) without a loudspeaker, from a place to the right of the ear at some distances, or all
 * round. A line says how loud its loudest 0.4 s are, in dB, weighted as the ear hears (0: the talk of a full street), and how much louder the near
 * ear hears it than the other. `most` is what the rule allows there; `over` is by how much it is louder than that.
 *
 * The rule. The walker's own steps are as loud as a full street, 4 dB more when they run. What others do is to be found by its direction, not by its loudness:
 *   - What has a place gets one (`at`, or `call`, `work`, `tread`), never a level alone: near ear at least 3 dB louder.
 *   - At 3 m a passing thing (feet, cart, a column, children) is no louder than MOST.near over the street, something sudden and rare MOST.rare.
 *   - At half of how far it carries it is under the street, by MOST.half.
 *   - How far it carries: feet 7 m and 12, a voice or a beast 15 to 40, a body of men, a quay or a procession up to 50.
 *   - What is all round (a hall, a market) is no louder than the street but for MOST.round, and outside its room it comes from the room.
 * When in doubt, quieter.
 */
(function (Rome) {
  'use strict';

  const SR = 48000, MOST = { near: 6, rare: 12, half: -6, round: 3 };
  const STREET = 0.25; // the level that the talk of a full street gets (ecs/systems/audio.js TALK)

  /** Runs `play(audio)` through an engine of its own for `secs` s and returns its loudness { l, r, all } (RMS of the loudest 0.4 s, or of all of it if it `runs` on). */
  async function render(play, secs, runs) {
    const ctx = new OfflineAudioContext(2, SR * secs, SR), a = new Rome.Audio(), hp = ctx.createBiquadFilter(), shelf = ctx.createBiquadFilter();
    a.ctx = ctx; a.volume = 1; a.voices.volume = 0.7; a._build(); a.ready = true;
    Object.defineProperty(a, 'live', { value: true });
    hp.type = 'highpass'; hp.frequency.value = 60; hp.Q.value = -3; shelf.type = 'highshelf'; shelf.frequency.value = 1500; shelf.gain.value = 4;
    a.out.disconnect(); a.out.connect(hp).connect(shelf).connect(ctx.destination);
    a._lastStep = -1;
    a.listener(0, 0, 0, 0, 0, -1);
    play(a);
    for (let i = 0; i < 100; i++) { await new Promise((r) => setTimeout(r, 30)); if (i > 4 && Array.from(a._on.values()).every((v) => v.loop.source)) break; }
    const buf = await ctx.startRendering(), ch = [buf.getChannelData(0), buf.getChannelData(1)];
    const rms = (d, s, e) => { let sum = 0; for (let i = s; i < e; i++) sum += d[i] * d[i]; return sum / (e - s); };
    let best = { all: 0, l: 0, r: 0 };
    const w = Math.round((runs ? secs - 3 : 0.4) * SR), from = runs ? 3 * SR : 0;
    for (let s = from; s + w <= buf.length; s += w >> 3) { const l = rms(ch[0], s, s + w), r = rms(ch[1], s, s + w), all = (l + r) / 2; if (all > best.all) best = { all, l, r }; }
    return best;
  }

  const dB = (p) => 10 * Math.log10(p + 1e-14);

  /** What the system asks for: [name, what it is held to, m at which it is gone, metres to measure, how]. */
  const run = (role, level, reach, at, edge) => (a, d) => a.running(new Map([[role, Object.assign({ role, level: level * (at ? a.fade(d, reach) : 1), edge: edge || a.edge(d, false) }, at ? { at: [d, 0, 0] } : { lean: 0 })]]));
  const CASES = [
    ['own steps', '', 0, (a) => a.step(1.5, false, false, 'stone')],
    ['own steps, running', '', 0, (a) => a.step(6, false, false, 'stone')],
    ['a few people', 'round', 0, run('bed.group', 0.1)],
    ['market, full', 'round', 0, run('bed.market', STREET)],
    ['bath, inside', 'round', 0, run('bed.bath', 1)],
    ['basilica, inside', 'round', 0, run('bed.hall', 1)],
    ['popina, inside', 'round', 0, run('bed.tavern', 1)],
    ['walker on paving', 'near', 7, (a, d) => a.tread(0, d, 0, 0, false, false, 1, false)],
    ['walker on earth', 'near', 7, (a, d) => a.tread(0, d, 0, 0, false, true, 1, false)],
    ['runner on paving', 'near', 12, (a, d) => a.tread(0, d, 0, 0, true, false, 1, false)],
    ['runner on earth', 'near', 12, (a, d) => a.tread(0, d, 0, 0, true, true, 1, false)],
    ['ox cart', 'near', 40, run('bed.oxcart', 1, 40, true)],
    ['mule cart', 'near', 40, run('bed.cart', 1, 40, true)],
    ['courier at a gallop', 'near', 45, run('bed.gallop', 1, 45, true)],
    ['soldiers marching', 'near', 32, run('bed.march', 1, 32, true)],
    ['drill', 'near', 60, run('bed.drill', 1, 60, true)],
    ['funeral', 'near', 50, run('bed.funeral', 1, 50, true)],
    ['sacrifice', 'near', 50, run('bed.sacrifice', 1, 50, true)],
    ['children at play', 'near', 32, run('bed.children', 1, 32, true)],
    ['people who stand together', 'near', 30, run('bed.murmur', 1, 30, true)],
    ['two who talk', 'near', 12, (a, d) => a.speak(['salve2', 'father1', 'smell1', 'sons1', 'ship1', 'drinks1'][Math.floor(Math.random() * 6)], d, 0, 0)],
    ...['latinMan', 'latinWoman', 'latinOld', 'latinGirl', 'rhineMan', 'rhineRough', 'rhineWoman'].flatMap((who) => [
      ['voice in a talk, ' + who, 'near', 11, (a, d) => a.voice('voice.' + who, [d, 0, 0], { ref: 2, reach: 11, level: 0.65 })],
      ['voice in the street, ' + who, 'near', 12, (a, d) => a.voice('voice.' + who, [d, 0, 0], { level: 0.75, dull: 2.5 })]]),
    ['quay', 'near', 50, run('bed.quay', 1, 50, true)],
    ['flock', 'near', 38, run('bed.flock', 1, 38, true)],
    ['fountain', 'near', 15, run('bed.fountain', 1, 15, true)],
    ['cat', 'near', 15, (a, d) => a.call('meow', d, 0, 0)],
    ['dog', 'rare', 75, (a, d) => a.call('dog', d, 0, 0)],
    ['donkey', 'rare', 70, (a, d) => a.call('donkey', d, 0, 0)],
    ['smith', 'rare', 40, (a, d) => a.work('hammer', d, 0, 0, false)],
  ];

  /** The table of all of them, or of those whose name has `only` in it. Single sounds are measured `times` times, as each has several recordings. */
  Rome.measureSounds = async function (only, times) {
    await Rome.sounds.load(['pack', 'street', 'beds', 'water']);
    await Rome.sounds.load(Rome.sounds.extra());
    const mean = async (play, runs, n) => {
      const sum = { all: 0, l: 0, r: 0 };
      for (let k = 0; k < n; k++) { const m = await render(play, runs ? 11 : 2.5, runs); for (const i in sum) sum[i] += m[i] / n; }
      return sum;
    };
    const base = dB((await mean((a) => a.running(new Map([['s', { role: 'bed.street', take: 1, level: STREET, edge: 9000, lean: 0 }]])), true, 2)).all), out = [];
    for (const [name, kind, reach, how] of CASES) {
      if (only && !name.includes(only)) continue;
      const runs = /running\(/.test(how.toString());
      for (const d of reach ? [3, reach / 2] : [0]) {
        const m = await mean((a) => how(a, d), runs, runs ? 2 : times || 6), level = dB(m.all) - base, most = !kind ? null : reach && d === reach / 2 ? MOST.half : MOST[kind];
        out.push({ name, m: d, level: +level.toFixed(1), near_ear: +(dB(m.r) - dB(m.l)).toFixed(1), most, over: most === null ? 0 : +Math.max(0, level - most).toFixed(1) });
      }
    }
    return out;
  };
})(window.Rome);
