/**
 * The recording itself, in a browser that tools/record.js starts. The game runs in a frame of this page exactly as it is played, but its time is
 * moved on by hand (time.js), its sound worked out (sound.js) and each picture taken, with what the tour shows over it (overlay.js), and sent
 * to the encoder (frames.js). While the city is built after a leap, which one waits for in the game, nothing is recorded.
 */
(async function () {
  'use strict';

  const HIGH = 810; // px of the page that the video shows (1440 x 810), fewer than most screens have, so that the words are large enough on a phone or in a small window
  const SETTLE = 24; // frames in the dark after a leap for shadows, people and light to come to rest
  const LEAD = 3.5, TITLE = [0.7, 3.4], TAIL = 2; // s: the first view stands still with the title over it, and the last one while it goes dark
  const SOON = 5; // s of the tour: when its own first words come so early and are its name, the title would stand there twice, and is left out
  const EASE = 0.7; // s for the title and the dark to come and go

  const post = async (what, body) => { const r = await fetch(what, { method: 'POST', body }), said = await r.text(); if (!r.ok) throw new Error(said || 'the recorder has stopped'); };
  const tell = (what, more) => post('tell', JSON.stringify(Object.assign({ what }, more)));
  const rest = (ms) => new Promise((res) => setTimeout(res, ms));
  const clamp = (v) => Math.min(1, Math.max(0, v));

  async function run() {
    const job = await (await fetch('job')).json(), { fps, width, height } = job, scale = height / HIGH;
    const frame = document.getElementById('game'), errors = new Set();

    // The game, as somebody sees it who opens it for the first time, at the best quality.
    localStorage.clear();
    localStorage.setItem('rome.settings', JSON.stringify({ quality: 'ultra', look: job.look }));
    frame.src = '/index.html?go&area=0';
    await new Promise((res) => { frame.onload = res; });
    const w = frame.contentWindow, until = async (ready) => { while (!ready()) await rest(100); };
    const wrong = (err) => { const text = String((err && (err.stack || err.message)) || err); if (!errors.has(text)) { errors.add(text); tell('error', { text }); } };
    w.addEventListener('error', (e) => wrong(e.error || e.message));
    w.addEventListener('unhandledrejection', (e) => wrong(e.reason));
    Object.defineProperty(w, 'devicePixelRatio', { get: () => scale });
    tell('loading');
    await until(() => w.Rome && w.Rome.game && w.Rome.game.fps > 0 && w.Rome.ui.gamesOpen(w.Rome.game)); // it has drawn: the city is loaded and the game runs
    const { Rome } = w, game = Rome.game;
    await until(() => Rome.flats && game.world.systems.some((s) => s.name === 'Flats'));
    game.maxFps = 0;
    const fault = game._fault.bind(game);
    game._fault = (err) => { wrong(err); fault(err); };
    game.render.setPixelRatioCap(scale);
    if (game.render.canvasSize().join() !== [width, height].join()) throw new Error('the picture is ' + game.render.canvasSize().join(' x ') + ' and not ' + width + ' x ' + height);

    game.audio.unlock = () => {}; // a key starts the sound of the game: not before it goes to the recording
    w.dispatchEvent(new w.KeyboardEvent('keydown', { code: 'KeyU' }));
    await until(() => Rome.tours && Rome.tours.active);
    const M = Rome.tours.model, tour = M.clean(job.tour || Rome.data.get('tours').find((t) => t.id === job.id));
    const from = Math.max(0, job.from || 0), to = Math.min(M.lengthOf(tour), job.to || Infinity), lead = from ? 0 : LEAD, tail = job.to ? 0 : TAIL;
    const count = (s) => Math.round(s * fps), total = count(lead) + count(to - from) + count(tail);

    const time = new StepTime(w), sound = new StepSound(w, total / fps);
    await time.take();
    delete game.audio.unlock;
    game.audio.unlock();
    await Rome.sounds.load(['pack', 'street', 'water', 'beds', 'games', 'music']);
    await Rome.sounds.load(Rome.sounds.extra());
    await sound.begin();

    const canvas = Object.assign(document.createElement('canvas'), { width, height }), ctx = canvas.getContext('2d', { alpha: false });
    const sender = new Worker('sender.js'), under = new Map(); // the frames on their way
    sender.onmessage = ({ data: { n, bytes, failed } }) => { const { res, rej } = under.get(n); under.delete(n); if (failed) rej(new Error(failed)); else res(bytes); };
    sender.onerror = (e) => { for (const { rej } of under.values()) rej(new Error(e.message || 'the frames could not be sent')); };
    const out = new Frames(width, height, (n, bytes) => new Promise((res, rej) => { under.set(n, { res, rej }); sender.postMessage({ n, bytes }, [bytes.buffer]); }));
    await tell('card', { card: out.card, total, width, height, fps });
    if (/swiftshader|llvmpipe|software/i.test(out.card) && !job.software) throw new Error('the browser draws without the graphics card (' + out.card + ')');

    const mode = Rome.tours.active;
    mode.play(tour, from);
    const player = mode.screen, show = player.show, brand = w.document.createElement('style');
    brand.textContent = '.tour-brand { font-size: 20px; gap: 9px; } .tour-brand img { height: 36px; }'; // as on a small screen
    w.document.head.append(brand);
    const overlay = new Overlay(w, ctx, scale);
    const plain = (text) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), first = tour.items.filter((i) => i.track === 'text').sort((a, b) => a.t - b.t)[0];
    const twice = first && first.t < SOON && plain(first.title) === plain(job.title);
    await overlay.prepare(lead && !twice && job.title, job.sign);

    let waited = null, done = 0, told = 0;
    /** The next frame that is to be seen, on the canvas, with what belongs over it. */
    const next = async (bare) => {
      for (;;) {
        time.step(1000 / fps);
        if (!show.wait) break;
        if (waited !== show.wait) { waited = show.wait; waited.frames = -SETTLE; }
        if (!show.stage.ready) waited.since = time.now; // a game is being loaded: that takes as long as it takes
        await sound.settle();
        await rest(0);
      }
      ctx.drawImage(game.canvas, 0, 0); // at once: a picture on the card is gone after this turn of the browser
      return job.plain ? [] : overlay.look(player, bare);
    };
    const finish = async (list, title, dark) => {
      await overlay.lay(list, title, dark);
      await out.add(canvas);
      await sound.settle();
      done++;
      if (done < total) await sound.to(done / fps);
      if (performance.now() - told > 1000) { told = performance.now(); tell('at', { done }); }
    };

    if (lead) {
      show.play(true);
      let list = await next(true);
      show.play(false);
      show.t = from;
      for (let i = 0; i < count(lead); i++) {
        const s = i / fps;
        if (i) list = await next(true);
        await finish(list, Math.min(clamp((s - TITLE[0]) / EASE), clamp((TITLE[1] - s) / EASE)), 1 - clamp(s / EASE));
      }
      show.play(true);
    }
    for (let i = 0; i < count(to - from); i++) await finish(await next(), 0, 0);
    show.play(false);
    for (let i = 0; i < count(tail); i++) await finish(await next(true), 0, clamp((i + 1) / count(tail)));

    await out.finish();
    await post('sound', await sound.finish());
    const chapters = M.chapters(tour).map((c) => ({ t: c.t + lead - from, title: c.title }));
    const leaps = tour.items.filter((i) => i.track === 'camera' && i.join !== 'glide' && i.t > from && i.t < to).map((i) => i.t + lead - from); // where another place begins
    await tell('done', { chapters, leaps, seconds: total / fps, errors: errors.size });
  }

  run().catch((err) => tell('failed', { text: String((err && (err.stack || err.message)) || err) }).catch(() => {}));
})();
