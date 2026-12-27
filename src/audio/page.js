/**
 * The page sounds.html: hear every sound of the game beside its recordings, and change which are used (data/city/sounds.js,
 * see samples.js). `hear` of a role calls the game's own engines, so it sounds as it does there. Save goes to
 * tools/serve.js when the page came from it, else it downloads a file for usr/, as the editor does (src/editor/files.js).
 */
(function (Rome) {
  'use strict';

  const audio = new Rome.Audio();
  audio.setMuted = () => {};
  audio.muted = false; // the game's mute and volume do not count here
  audio.volume = 1;
  audio.voices.volume = 0.7; // as the slider stands at first
  const game = { audio };
  const modes = {};
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));

  const STAY = 7; // s a background is played for
  const steps = (ground, wet) => async () => { audio.weather(wet || 0, false); for (let i = 0; i < 6; i++) { audio.step(1.5, false, false, ground); await wait(0.52); } audio.weather(0, false); };
  /** Somebody goes by from left to right, 1.5 m in front. */
  const passes = (runs, soft) => async () => { const v = runs ? 3 : 1.3, pace = runs ? 3.3 : 1.9; for (let x = -6; x < 6; x += v / pace) { audio.tread(0, x, -1.6, -1.5, runs, soft, 1, false); await wait(1 / pace); } };
  const work = (kind) => async () => audio.work(kind, 1.5, 0, -3);
  const call = (kind) => async () => audio.call(kind, 2, 1, -4);
  /** Something that runs on, at its loudest: all round, or `placed` a few metres ahead. */
  const bed = (name, placed) => async () => {
    audio.running(new Map([[name, { role: 'bed.' + name, level: 1, at: placed ? [1, 0, -3] : null }]]));
    await wait(STAY);
    audio.running(new Map());
  };
  const flight = async () => { for (let t = 0; t < 11; t += 0.033) { audio.rush(t < 3 ? 40 : t < 8 ? 160 - 120 * Math.exp((3 - t) * 4) : 160 * Math.exp((8 - t) * 2), 0, 0); await wait(0.033); } audio.rush(0, 0, 0); };
  const pair = (mode, type, arg) => async () => { modes[mode].event(type, true, arg); await wait(1.1); modes[mode].event(type, true, arg); };
  const once = (mode, type) => async () => modes[mode].event(type, true);
  /** `frame(m)` of a game, for as long as a background is played. */
  const frames = (mode, frame, after) => async () => { const m = modes[mode]; for (let i = 0; i < STAY * 30; i++) { frame(m); await wait(0.033); } after(m); };
  const race = (mood, speed) => frames('circus', (m) => m.update(0.033, mood, speed, 16), (m) => { m.update(0, 0, 0, 16); hush(m); });
  const fight = (mood, winded) => frames('arena', (m) => m.update(0.033, mood, winded), (m) => { m.update(0, 0, false); hush(m); });
  const hush = (m) => { for (const v of [m.murmur, m.crowd, m.roar]) if (v) v.g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.3); };
  const seats = (level) => frames('theatre', (m) => m.update(0.033, level), hush);
  /** A role that is only a part of a sound, alone. */
  const alone = (role, n) => async () => { for (let i = 0; i < (n || 1); i++) { Rome.sounds.play(audio.ctx, role, audio.master, {}); await wait(0.5); } };

  /** One who speaks, as in a talk and then as from some way down the street. */
  const speaks = (who) => async () => { audio.voice('voice.' + who, [0.5, 0, -1.5], { ref: 2, reach: 11, level: 0.65 }); await wait(2.2); audio.voice('voice.' + who, [2, 0, -6], { level: 0.75, dull: 2.5 }); };

  // [role or null when there is nothing to choose, title, when it is heard, how to hear it]
  const GROUPS = [
    ['All round', [
      ['city.bed.street', 'Talk of the street', 'the more people are near, the louder, and from their side; a great crowd has the first, and the two others change over every few streets', bed('street')],
      ['city.bed.group', 'A few people talking', 'by day, where only some are about', bed('group')],
      ['city.bed.market', 'Market', 'in its place in the market streets and halls', bed('market')],
      ['city.bed.tavern', 'Talk in a popina', 'with its guests, loudest in the evening; each house has one of the two', bed('tavern')],
      ['city.bed.bath', 'In the baths', 'in the halls of a bath with people in it, faint outside', bed('bath')],
      ['city.bed.hall', 'In a basilica', 'the talk under the high roof of a court or a market hall', bed('hall')],
      ['city.bed.dawn', 'Quiet lane, morning and evening', 'where few people are, more in gardens and fields', bed('dawn')],
      ['city.bed.noon', 'Quiet lane, midday', 'the same between about ten and five', bed('noon')],
      ['city.bed.night', 'Night, dogs far off', 'after dark, where few people are', bed('night')],
      ['city.bed.wind', 'Wind', 'faint, in the streets and up high', bed('wind')],
      ['city.bed.rush', 'Air in flight', 'while flying, a little louder with the speed: here at the usual one, then at the fastest', flight],
      ['city.bed.river', 'The Tiber', 'within 70 m of its bank', bed('river')],
      ['city.bed.rain', 'Rain', 'in the open', bed('rain')],
      ['city.bed.roof', 'Rain on a roof', 'when one is under it', bed('roof')],
      ['city.thunder', 'Thunder', 'some seconds after lightning', async () => audio.thunder(200, 60, -340)],
    ]],
    ['Your feet', [
      ['city.step.stone', 'Footsteps on paving', 'streets, squares, floors', steps('stone')],
      ['city.step.earth', 'Footsteps on earth', 'bare ground, yards', steps('earth')],
      ['city.step.grass', 'Footsteps on grass', 'planted ground', steps('grass')],
      ['city.step.rustle', 'Rustle of the grass', 'on top of a step on grass', alone('city.step.rustle', 4)],
      ['city.land', 'Landing from a jump', 'with two steps of the ground', async () => audio.step(3, false, true, 'stone')],
      [null, 'Splash of a step on wet ground', 'after rain', steps('stone', 1)],
    ]],
    ['The feet of others', [
      ['city.walk.stone', 'Somebody walks by on paving', 'the nearest four, within 7 m, from where their feet are', passes(false, false)],
      ['city.walk.earth', 'Somebody walks by on earth', 'the same on bare or planted ground', passes(false, true)],
      ['city.run.stone', 'Somebody runs by on paving', 'the same within 12 m', passes(true, false)],
      ['city.run.earth', 'Somebody runs by on earth', '', passes(true, true)],
    ]],
    ['Water, animals and carts', [
      ['city.bed.fountain', 'Fountain', 'within 15 m, the nearest two', bed('fountain', true)],
      ['city.drip', 'Drip', 'in the gutter of a latrine', async () => { for (let i = 0; i < 4; i++) { audio.drip(0.5, 0, -2); await wait(0.8); } }],
      ['city.bird', 'Sparrows', 'by day, from a roof or a tree close by', call('bird')],
      ['city.coo', 'Pigeons', 'near a flock on a square', call('coo')],
      ['city.wings', 'Pigeons fly up', 'when a flock near by does', call('wings')],
      ['city.dog', 'Dog', 'now and then, where one is about, at night too', call('dog')],
      ['city.hens', 'Hens', 'near a yard with hens or a coop', call('hens')],
      ['city.donkey', 'Donkey', 'seldom, from a mule cart or a beast in a yard', call('donkey')],
      ['city.fly', 'Flies', 'in a latrine and at a butcher\u2019s', call('fly')],
      ['city.cricket', 'Crickets', 'at night, in quiet places', async () => { for (let i = 0; i < 3; i++) { audio.call('cricket', 2, 0, -5); await wait(1); } }],
      ['city.meow', 'Cat', 'when one is petted', alone('city.meow', 2)],
      ['city.bed.flock', 'Sheep and goats', 'near a flock at grass', bed('flock', true)],
      ['city.bed.oxcart', 'Ox cart', 'a cart or a wagon that rolls by', bed('oxcart', true)],
      ['city.bed.cart', 'Mule cart', 'a light one', bed('cart', true)],
      ['city.hoof', 'Horse at a trot', 'a courier close by', async () => { for (let i = 0; i < 4; i++) { audio.hoof(1, 0, -3, 0.8, false); await wait(0.8); } }],
      ['city.bed.gallop', 'Horse at a gallop', 'a courier close by', bed('gallop', true)],
    ]],
    ['Soldiers, processions and people at something', [
      ['city.bed.march', 'Soldiers marching', 'a column that comes by, as fast as it goes', bed('march', true)],
      ['city.bed.drill', 'Drill ground', 'by day, while the soldiers train there', bed('drill', true)],
      ['city.bed.funeral', 'Funeral', 'a funeral procession close by', bed('funeral', true)],
      ['city.bed.sacrifice', 'Procession to a sacrifice', 'in the morning', bed('sacrifice', true)],
      ['city.bed.murmur', 'People who stand together', 'four or more, within 30 m, from where they are; the more, the louder', bed('murmur', true)],
      ['city.speak', 'Two people talk', 'a man and a woman who meet in the street and say one of the talks that were recorded, within 12 m', async () => { for (const n of ['salve1', 'salve2', 'salve3', 'salve4']) { audio.speak(n, /[13]/.test(n) ? -0.7 : 0.7, 0, -2.5); await wait(2.9); } }],
      ['city.bed.children', 'Children at play', 'near a group of them in a street', bed('children', true)],
      ['city.bed.quay', 'Unloading at a quay', 'where a boat is loaded or unloaded', bed('quay', true)],
    ]],
    ['Voices in a made-up tongue', [
      ['voice.latinMan', 'A man of the city', 'at the start of what he says in a talk, and now and then in the street within 10 m; angry, calm and sad ones go with the words', speaks('latinMan')],
      ['voice.latinWoman', 'A woman of the city', 'the same; a little lower for an old one', speaks('latinWoman')],
      ['voice.latinOld', 'An old man of the city', 'with grey hair', speaks('latinOld')],
      ['voice.latinGirl', 'A child of the city', 'higher the smaller it is', speaks('latinGirl')],
      ['voice.rhineMan', 'A man from the north', 'by the Rhine and in Rome', speaks('rhineMan')],
      ['voice.rhineRough', 'A rougher one', 'the tall ones, and some others', speaks('rhineRough')],
      ['voice.rhineWoman', 'A woman from the north', 'much higher for a child', speaks('rhineWoman')],
    ]],
    ['Shops and workshops', [
      ['city.hammer', 'Smith\u2019s hammer', 'an open smithy', work('hammer')],
      ['city.mallet', 'Carpenter\u2019s hammer and mallet', 'workshops and building sites', work('mallet')],
      ['city.work.saw', 'Saw', 'carpenters and building sites', work('saw')],
      ['city.work.chisel', 'Stonecutter\u2019s chisel', 'marble yards and building sites', work('chisel')],
      ['city.work.stone', 'Millstone', 'bakeries', work('stone')],
      ['city.work.crock', 'Earthenware', 'potters, wine sellers, taverns', work('crock')],
      ['city.work.pots', 'Pots of a cook-shop', 'cook-shops and taverns', work('pots')],
      ['city.work.knife', 'Butcher\u2019s knife', 'butchers', work('knife')],
      ['city.work.cloth', 'Cloth shaken out', 'cloth sellers, fulleries', work('cloth')],
      ['city.work.tap', 'Shoemaker\u2019s hammer', 'shoemakers', work('tap')],
      ['city.work.leather', 'Leather worked', 'shoemakers and tanners', work('leather')],
      ['city.work.pages', 'Book rolls', 'booksellers', work('pages')],
      ['city.work.scales', 'Money on a table', 'most shops', work('scales')],
      ['city.coin', 'Coins', 'a counter close by, when the street is busy', async () => audio.coin(1, 0, -3)],
      ['city.work.crate', 'Loads set down', 'shops of food, the port, building sites', work('crate')],
      ['city.work.creak', 'Creaking wood', 'carpenters, cranes and mills', work('creak')],
      ['city.work.door', 'Doors', 'houses, and those one opens', work('door')],
      ['city.work.dice', 'Dice', 'in a popina', work('dice')],
      ['city.work.chime', 'Small metal', 'jewellers', work('chime')],
    ]],
    ['Chariot races', [
      ['circus.murmur', 'The seats before the start', '', race(0.05, 0)],
      ['circus.crowd', 'The crowd in full voice', 'follows the race', race(1, 0)],
      ['circus.hoof', 'Your team', 'faster and louder with the speed, with the wheels', race(0, 14)],
      ['circus.whip', 'Whip', '', pair('circus', 'whip')],
      ['circus.crash', 'Wreck', 'with the debris and a gasp', once('circus', 'crash')],
      ['circus.debris', 'Debris', 'on top of the wreck', alone('circus.debris', 3)],
      ['circus.contact', 'Chariots touching, or the wall', '', pair('circus', 'contact')],
      ['circus.horn', 'Horns before the race', '', once('circus', 'trumpet')],
      ['circus.signal', 'Horn at the start and the finish', '', once('circus', 'mappa')],
      ['circus.cheer', 'Cheer at the finish', 'with the horn', once('circus', 'finish')],
    ]],
    ['Colosseum games', [
      ['arena.murmur', 'The seats between fights', '', fight(0.05, false)],
      ['arena.crowd', 'The crowd in full voice', 'follows the fight', fight(1, false)],
      ['arena.clang', 'Blade on blade', '', pair('arena', 'clang')],
      ['arena.parry', 'Parry', '', pair('arena', 'parry')],
      ['arena.block', 'Blow on a shield', '', pair('arena', 'block')],
      ['arena.hit', 'A blow that lands', 'with a gasp', pair('arena', 'hit')],
      ['arena.kill', 'The last blow', 'with a gasp', pair('arena', 'kill')],
      ['arena.swing', 'Swing, throw and bow shot', '', pair('arena', 'swing')],
      ['arena.net', 'Net', '', pair('arena', 'net')],
      ['arena.beast', 'Lions, leopards and bears', 'each at a pitch of its own', pair('arena', 'beast', 'Lion')],
      ['arena.hatch', 'Hatch of a beast', 'other beasts are only heard by it', pair('arena', 'beast', '')],
      ['arena.horn', 'Horns of the procession', '', once('arena', 'trumpet')],
      ['arena.signal', 'Horn at the start and the end of a fight', '', once('arena', 'start')],
      ['arena.cheer', 'Cheer of your section', '', once('arena', 'cheer')],
      ['arena.boo', 'Your section calls for the end', '', once('arena', 'boo')],
      ['arena.coin', 'Tokens for the crowd', '', pair('arena', 'coin')],
      [null, 'Water organ', 'in the interval', async () => { modes.arena.setOrgan(true); await wait(4); modes.arena.setOrgan(false); }],
      [null, 'Your breath when winded', '', fight(0, true)],
    ]],
    ['Theatre and dice', [
      ['theatre.murmur', 'The house before the show', '', seats(0.12)],
      ['theatre.crowd', 'The house in full voice', 'with clapping', seats(1)],
      ['theatre.boo', 'The house boos', 'after a poor show', once('theatre', 'boo')],
      ['theatre.flute', 'Flute before the show', 'after three knocks', once('theatre', 'staff')],
      ['theatre.lyre', 'Lyre', 'in the music. Its six strings have to stay as they are', async () => { const m = modes.theatre, t = audio.ctx.currentTime; [220, 262, 330, 440, 523, 659].forEach((f, i) => m._pluck(t + i * 0.3, f, 0.7)); }],
      ['dice.die', 'Dice in the cup and on the table', '', frames('dice', (m) => m.update(0.033, true), (m) => { m.update(0, false); m.play('land'); })],
      ['dice.coin', 'Stakes', '', async () => modes.dice.play('coin')],
      ['dice.piece', 'Pieces on the board', '', async () => { for (let i = 0; i < 3; i++) { modes.dice.play('piece'); await wait(0.5); } }],
      ['dice.lyre', 'A game won, a game lost', '', async () => { modes.dice.play('win'); await wait(1.8); modes.dice.play('lose'); }],
    ]],
  ];

  const CODE = new Set(['city.cricket', 'city.work.chime']); // without a recording these are made in code
  const table = Rome.data.get('sounds');
  let base = copy(table);
  let names = []; // all recordings, once their files are here

  const say = (text) => { $('status').textContent = text; };
  const dirty = () => JSON.stringify(table) !== JSON.stringify(base);
  const changed = () => { $('save').disabled = !dirty(); say(dirty() ? 'Changed, not saved yet.' : 'Nothing to save.'); };

  /** Starts the engines at the first press and has every chosen recording ready. */
  async function ready() {
    audio.unlock();
    if (!audio.ctx) { say('This browser cannot play the sounds.'); return false; }
    if (!modes.arena) {
      Object.assign(modes, { circus: new Rome.circus.CircusAudio(game), arena: new Rome.arena.ArenaAudio(game), theatre: new Rome.theatre.TheatreAudio(game), dice: new Rome.dice.DiceAudio(game) });
      for (const m of Object.values(modes)) m.start();
    }
    if (audio.ctx.state !== 'running') await audio.ctx.resume();
    for (const g of ['city', ...Object.keys(modes)]) await Rome.sounds.need(audio.ctx, g);
    return true;
  }

  async function hear(title, fn) {
    if (!(await ready())) return;
    say('Playing: ' + title);
    await fn();
  }

  async function hearFile(name) {
    if (!(await ready())) return;
    say('Playing: ' + name);
    const bytes = Uint8Array.from(atob(Rome.soundPack[name]), (c) => c.charCodeAt(0));
    const buf = await audio.ctx.decodeAudioData(bytes.buffer);
    const s = audio.ctx.createBufferSource(), g = audio.ctx.createGain();
    s.buffer = buf; g.gain.value = 0.5;
    s.connect(g); g.connect(audio.master); s.start();
  }

  function dial(m, key, title, min, max) {
    const box = el('label', 'dial', title), input = el('input'), out = el('output');
    Object.assign(input, { type: 'range', min, max, step: 0.01, value: m[key] });
    out.textContent = Number(m[key]).toFixed(2);
    input.oninput = () => { m[key] = Number(input.value); out.textContent = m[key].toFixed(2); changed(); };
    box.append(input, out);
    return box;
  }

  function filesOf(role, m) {
    const box = el('div', 'files');
    const draw = () => {
      box.textContent = '';
      if (!m.files.length) box.append(el('span', 'code', CODE.has(role) ? 'made in code' : 'silent'));
      for (const n of m.files) {
        const chip = el('span', 'chip'), play = el('button', null, n), out = el('button', null, '\u00d7');
        play.title = 'Hear ' + n + ' alone, as recorded';
        play.onclick = () => hearFile(n);
        out.title = 'Do not use ' + n + ' here';
        out.setAttribute('aria-label', 'Take out ' + n);
        out.onclick = () => { m.files = m.files.filter((x) => x !== n); draw(); changed(); };
        chip.append(play, out);
        box.append(chip);
      }
      const add = el('select');
      add.setAttribute('aria-label', 'Add a recording');
      add.append(new Option('Add\u2026', ''));
      for (const n of names) if (!m.files.includes(n)) add.append(new Option(n, n));
      add.onchange = () => { const n = add.value; m.files = m.files.concat(n); draw(); changed(); hearFile(n); };
      box.append(add);
    };
    draw();
    return box;
  }

  function draw() {
    const root = $('roles');
    root.textContent = '';
    for (const [title, rows] of GROUPS) {
      root.append(el('h2', null, title));
      for (const [role, name, note, fn] of rows) {
        const row = el('div', 'role'), what = el('div', null, name), m = role && table[role];
        what.append(el('small', null, note));
        const play = el('button', null, 'Play');
        play.setAttribute('aria-label', 'Play ' + name);
        if (fn) play.onclick = () => hear(name, fn); else play.hidden = true;
        const first = el('div'); first.append(play);
        row.append(first, what);
        if (m) {
          const dials = el('div', 'dials');
          dials.append(dial(m, 'rate', 'Pitch', 0.4, 2), dial(m, 'level', 'Loudness', 0, 2));
          row.append(filesOf(role, m), dials);
        } else row.append(el('div', 'files code', 'made in code'));
        root.append(row);
      }
    }
  }


  $('undo').onclick = () => {
    for (const role of Object.keys(table)) table[role] = copy(base[role]);
    draw(); changed();
  };

  function download() {
    const file = { rome: 'edits', page: 'sounds-' + Date.now().toString(36), saved: new Date().toISOString(), files: { sounds: { base, mine: table } } };
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
    a.download = 'rome-edits-sounds-' + new Date().toISOString().slice(0, 19).replace(/:/g, '-') + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  $('save').onclick = async () => {
    const mine = copy(table);
    if (location.protocol.startsWith('http')) {
      try {
        const text = 'Rome.data.define("sounds", ' + JSON.stringify(mine) + ');\n';
        const res = await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Rome-Editor': '1' }, body: JSON.stringify({ files: { sounds: text }, base: { sounds: base } }) });
        const out = await res.json();
        if (!res.ok) throw new Error(out.error || res.statusText);
        base = mine;
        changed();
        say('Saved. Reload the game to hear it there.');
      } catch (err) { say('Not saved: ' + err.message + '. Is start.sh still running?'); }
      return;
    }
    download();
    say('Downloaded a file. Put it in the project\u2019s usr folder and start the game with start.sh, which takes it in.');
  };

  window.addEventListener('beforeunload', (e) => { if (dirty()) e.preventDefault(); });
  Rome.sounds.load(['pack', 'street', 'beds', 'games']).then(() => Rome.sounds.load(Rome.sounds.extra())).then(() => {
    names = Object.keys(Rome.soundPack).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    for (const n of names) { const b = el('button', null, n); b.onclick = () => hearFile(n); $('all').append(b); }
    draw();
  }, (err) => say(err.message));
})(window.Rome);
