/**
 * What is picked in the editor, with all that can be set about it; without anything picked the tour itself and what is wrong with it. Also the
 * catalogue of props, which are the same as in the builder (plan/propkinds.js).
 */
(function (Rome) {
  'use strict';
  const C = (Rome.tours = Rome.tours || {});
  const ui = Rome.ui, M = C.model;
  const PAGE = 120; // pictures shown at once in the catalogue
  const WEATHER = [['clear', 'Clear'], ['hazy', 'Hazy'], ['overcast', 'Overcast'], ['rain', 'Rain']];
  const GROUPS = { city: 'City', circus: 'Circus', arena: 'Arena', theatre: 'Theatre' };
  const SOUNDS = {
    'city.step.stone': 'Step on stone', 'city.step.earth': 'Step on earth', 'city.step.grass': 'Step on grass', 'city.step.rustle': 'Rustle of clothes', 'city.land': 'Thud', 'city.hammer': 'Hammer on iron', 'city.mallet': 'Mallet', 'city.coin': 'Coins',
    'city.work.saw': 'Saw', 'city.work.chisel': 'Chisel on stone', 'city.work.chime': 'Chime', 'city.work.tap': 'Tapping', 'city.work.pots': 'Pots', 'city.work.door': 'Door', 'city.work.cloth': 'Cloth', 'city.work.knife': 'Knife on a board', 'city.work.pages': 'Turning pages', 'city.work.leather': 'Leather',
    'city.work.scales': 'Scales', 'city.work.crate': 'Crate set down', 'city.work.creak': 'Creaking wood', 'city.work.crock': 'Crockery', 'city.work.dice': 'Dice', 'city.work.stone': 'Millstone', 'city.drip': 'Dripping water', 'city.bird': 'Sparrows', 'city.coo': 'Pigeons', 'city.wings': 'Pigeons fly up', 'city.dog': 'Dog', 'city.hens': 'Hens', 'city.donkey': 'Donkey', 'city.fly': 'Flies', 'city.hoof': 'Horse, two steps', 'city.cricket': 'Cricket', 'city.thunder': 'Thunder',
    'circus.whip': 'Whip', 'circus.crash': 'Crash', 'circus.debris': 'Debris', 'circus.contact': 'Wheels touching', 'circus.horn': 'Horns', 'circus.signal': 'Horn, one call', 'circus.cheer': 'Cheer at the finish',
    'arena.clang': 'Clang of iron', 'arena.parry': 'Parry', 'arena.block': 'Blow on a shield', 'arena.hit': 'Blow', 'arena.swing': 'Swing of a blade', 'arena.net': 'Net', 'arena.kill': 'Stab', 'arena.coin': 'Purse', 'arena.beast': 'Lion', 'arena.cheer': 'Cheering crowd', 'arena.boo': 'Booing crowd', 'theatre.flute': 'Flute',
  };
  C.soundName = (role) => SOUNDS[role] || role;
  const WAYS = () => Rome.mouths.WAYS.map((w) => [w.key, w.title]);
  const round = (v, k) => Math.round(v * k) / k;
  const deg = (v) => Math.round(v) + '°';

  class Inspector {
    constructor(editor) {
      this.ed = editor;
      this.game = editor.game;
      this.el = ui.el('aside', 'tour-side');
      editor.el.append(this.el);
      this.previews = C.previews || (C.previews = new Rome.Previews(this.game.render.renderer));
      this.find = { text: '', group: 'folk' };
      this.synced = [];
    }

    // ---------------------------------------------------------------- fields

    /** A row whose control follows the tour: `get` reads the value, `ctl.set` shows it. */
    _row(label, ctl, get, note) {
      this.synced.push(() => ctl.set(get()));
      ctl.set(get());
      return ui.row(label, ctl.el, note);
    }

    _number(get, set, step, least, unit) {
      const box = ui.el('span', 'tour-number'), e = ui.el('input');
      Object.assign(e, { type: 'number', step });
      if (least !== undefined) e.min = least;
      e.addEventListener('input', () => { if (e.value !== '' && Number.isFinite(+e.value)) set(least === undefined ? +e.value : Math.max(least, +e.value)); });
      box.append(e, ui.el('small', null, unit || ''));
      return { el: box, set: (v) => { if (document.activeElement !== e) e.value = round(v, 100); }, get };
    }

    _num(label, field, step, least, unit, note) { const i = this.i; return this._row(label, this._number(null, (v) => this.ed.set(field, v), step, least, unit), () => this._now(i)[field] || 0, note); }

    /** The item as it is now: undo makes new ones. */
    _now(i) { return this.ed.get(i.n) || i; }

    _words(field, long, hint) {
      const i = this.i, e = ui.el(long ? 'textarea' : 'input', 'tour-field');
      e.placeholder = hint;
      if (long) e.rows = 7;
      e.addEventListener('input', () => this.ed.set(field, e.value));
      const set = () => { if (document.activeElement !== e) e.value = this._now(i)[field] || ''; };
      this.synced.push(set);
      set();
      if (!this.main || long) this.main = e;
      return e;
    }

    _slide(label, field, lo, hi, step, format, none, note) { const i = this.i; return this._row(label, ui.slider(lo, hi, step, format, (v) => this.ed.set(field, v)), () => { const v = this._now(i)[field]; return v === undefined ? none : v; }, note); }
    _choice(label, field, options, none) { const i = this.i; return this._row(label, ui.choice(options, (v) => this.ed.set(field, v, null)), () => this._now(i)[field] || none); }
    _switch(label, field, note) { const i = this.i; return this._row(label, ui.toggle((on) => this.ed.set(field, on || undefined, null)), () => !!this._now(i)[field], note); }
    _buttons(...list) { const b = ui.el('div', 'ui-buttons'); b.append(...list.filter(Boolean)); return b; }

    // ---------------------------------------------------------------- drawing

    draw() {
      const ed = this.ed;
      if (this.picking !== undefined && (this.change ? !ed.sel.has(this.change.n) : ed.sel.size)) { this.picking = undefined; this.change = null; } // something else was picked
      const i = ed.item, key = this.picking !== undefined ? 'catalogue' + this.picking : ed.sel.size > 1 ? 'many' + ed.sel.size : i ? [i.n, i.track, i.on, !!i.at, i.type || i.show || i.who, (i.way || []).length, ed.tool && ed.tool.name].join() : 'tour';
      if (key === this.key) { for (const f of this.synced) f(); this.frame(true); return; }
      this.key = key;
      this.synced = [];
      this.main = this.checks = null;
      this.i = i;
      const box = ui.el('div', 'ui-body');
      if (this.picking !== undefined) this._catalogue(box);
      else if (ed.sel.size > 1) this._many(box);
      else if (i) this['_' + i.track](box, i);
      else this._tour(box);
      this.el.replaceChildren(box);
      this.frame(true);
    }

    /** Puts the cursor into the words of what is picked. */
    write() { if (this.main) { this.main.focus(); this.main.select(); } }

    frame(checks) {
      if (this.picking !== undefined) this.previews.work();
      if (checks && this.checks) this._check();
    }

    _head(box, title, i) {
      const ed = this.ed, s = ui.section(title);
      box.append(s);
      if (!i) return s;
      s.append(this._num('Starts at', 't', 0.1, 0, 's'));
      if (M.trackOf(i.track).span !== false && i.track !== 'camera') s.append(this._num('Lasts', 'd', 0.1, M.LEAST, 's'));
      return s;
    }

    _foot(box) { const ed = this.ed; box.append(this._buttons(ui.button('Double', () => ed.double()), ui.button('Delete', () => ed.remove()))); }

    /** What a camera point looks at, a name hangs on or a highlight lies over. */
    _target(s, i, label, free) {
      const ed = this.ed, near = ed.monuments(), options = [['', free]].concat(i.at ? [['at', 'A point in the picture']] : [], near.map((m) => [m.id, m.name + (m.far < 1000 ? '  ' + Math.round(m.far) + ' m' : '')]));
      const menu = ui.menu(options, (v) => { if (v === 'at') return; ed.change(() => { const k = this._now(i); delete k.at; delete k.up; if (v) k.on = v; else if (k.track === 'camera') { const e = ed.eye(); delete k.on; if (!ed.free) { k.yaw = e.yaw; k.pitch = e.pitch; } } else k.on = ''; }); });
      s.append(this._row(label, menu, () => { const k = this._now(i); return k.on || (k.at ? 'at' : ''); }));
      const picking = ed.tool && ed.tool.name === 'target';
      s.append(this._buttons(ui.button(picking ? 'Click in the picture' : 'Pick in the picture', () => (picking ? ed.endTool() : ed.pick('target', 'Click a monument or any other point in the picture.', (hit) => ed.change(() => {
        const k = this._now(i);
        delete k.on; delete k.at; delete k.up;
        if (hit.kind === 'landmarks') k.on = hit.id; else if (i.track !== 'glow') k.at = [hit.x, hit.y + (i.track === 'names' ? 2 : 0), hit.z].map((v) => round(v, 100));
        else ed.say('Only monuments can be highlighted.');
      }))), picking ? 'on' : '')));
      const m = i.on && ed.show.stage.monument(i.on);
      if (m && i.track !== 'glow') s.append(this._slide(i.track === 'names' ? 'Height' : 'Looks at height', 'up', 0, Math.ceil((m.top[1] - m.ground) * 1.3) + 2, 0.5, (v) => v.toFixed(0) + ' m', round((i.track === 'names' ? m.top[1] + 1 : m.mid[1]) - m.ground, 10)));
    }

    // ---------------------------------------------------------------- one item of each track

    _camera(box, i) {
      const ed = this.ed, at = () => ed.cameras.findIndex((k) => k.item.n === i.n), s = this._head(box, 'Camera point ' + (at() + 1), i);
      s.append(this._num('Stays for', 'd', 0.1, 0, 's'));
      if (at() > 0) s.append(this._choice('Reached by', 'join', M.JOINS, 'glide'));
      s.append(this._switch('Stops here', 'stop', 'slows to a halt, and starts again'));
      const look = ui.section('Look');
      this._target(look, i, 'Looks at', 'Straight ahead');
      if (!i.on && !i.at) look.append(this._num('Turned to', 'yaw', 1, undefined, '°', '0 is north, 90 east'), this._num('Up or down', 'pitch', 1, undefined, '°'));
      look.append(this._slide('Zoom', 'zoom', 0.6, 4, 0.05, (v) => v.toFixed(2) + '×', 1));
      const where = ui.section('Place');
      ['East', 'Height', 'South'].forEach((label, k) => where.append(this._row(label, this._number(null, (v) => ed.change(() => { this._now(i).pos[k] = v; }, i.n + 'pos' + k), 0.5, undefined, 'm'), () => this._now(i).pos[k], k === 1 ? 'above the sea; the ground here is ' + this.game.terrain.heightAt(i.pos[0], i.pos[2]).toFixed(1) : '')));
      where.append(ui.el('p', 'ui-note', 'Easier: fly to a better view and press Enter. Or drag the numbered points in the picture, with Shift up and down.'));
      box.append(look, where);
      this._foot(box);
    }

    _text(box, i) {
      const ed = this.ed, s = this._head(box, 'Text', i), note = ui.el('p', 'ui-note');
      const fit = ui.button('Fit to reading time', () => { const k = this._now(i), d = M.readingTime(k), more = round(d - k.d, 100); ed.change((t) => { const end = M.end(k); if (ed.ripple) for (const o of t.items) if (o !== k && o.t >= end - 0.01) o.t = round(o.t + more, 100); k.d = d; }); });
      const say = () => { const k = this._now(i), want = M.readingTime(k); note.textContent = 'Reading it takes about ' + want.toFixed(0) + ' s' + (k.d < want - 0.5 ? ', it is shown for ' + k.d.toFixed(0) + ' s: too short.' : '.'); note.classList.toggle('bad', k.d < want - 0.5); };
      this.synced.push(say);
      say();
      s.append(this._words('title', false, 'Title: begins a chapter'), this._words('text', true, 'What is there to know about what one sees?'), note, this._buttons(fit), this._choice('Where', 'place', [['low', 'Below'], ['middle', 'In the middle']], 'low'));
      this._foot(box);
    }

    _names(box, i) {
      const s = this._head(box, 'Name', i);
      s.append(this._words('text', false, i.on ? 'As the monument is called' : 'Name'));
      this._target(s, i, 'Hangs over', 'Nothing');
      this._foot(box);
    }

    _glow(box, i) {
      const s = this._head(box, 'Highlight', i);
      this._target(s, i, 'Lies over', 'Nothing');
      this._foot(box);
    }

    _props(box, i) {
      const ed = this.ed, k = Rome.propKinds.get(i.type) || {}, s = this._head(box, k.title || i.type, i);
      if (k.about && typeof k.about === 'string') s.firstChild.after(ui.el('p', 'ui-note', k.about));
      const tool = ed.tool && ed.tool.name;
      s.append(this._buttons(ui.button('Another prop', () => this.catalogue(i.t, i)), ui.button(tool === 'move' ? 'Click where it goes' : 'Set down elsewhere', () => (tool === 'move' ? ed.endTool() : this._carry(i)), tool === 'move' ? 'on' : '')));
      const at = ui.section('How it stands');
      at.append(this._row('Turned', ui.slider(-180, 180, 5, deg, (v) => ed.set('headingDeg', v)), () => ((((this._now(i).headingDeg + 180) % 360) + 360) % 360) - 180, i.way ? 'from where it goes' : ''), this._slide('Size', 'scale', 0.25, 4, 0.05, (v) => v.toFixed(2) + '×', 1), this._num('Above the ground', 'lift', 0.05, undefined, 'm'), this._choice('Comes and goes', 'enter', [['grow', 'Growing'], ['now', 'At once']], 'grow'));
      if (k.person) {
        at.append(this._slide('Clothes', 'look', 1, Rome.propKinds.LOOKS, 1, (v) => String(v), 1));
        at.append(this._row('Mouth', ui.menu([['', 'As usual']].concat(WAYS()), (v) => ed.set('mouth', v || undefined, null)), () => this._now(i).mouth || '', 'all the time; what is on the track Mouths comes before it'), this._buttons(ui.button('Move the mouth at the clock', () => ed.addMouth(ed.t))));
      }
      if (k.fire) at.append(this._row('Burns', ui.choice([['', 'Always'], ['dark', 'After dark']], (v) => ed.set('burns', v || undefined, null)), () => this._now(i).burns || ''));
      if (k.mount === 'ceiling') at.append(this._slide('Chain', 'drop', 0.2, 8, 0.1, (v) => v.toFixed(1) + ' m', Rome.propkit.CHAIN));
      const way = ui.section('Movement'), n = (i.way || []).length;
      way.append(ui.el('p', 'ui-note', n ? 'It goes along ' + n + (n === 1 ? ' point' : ' points') + ' while it is there, at ' + this._pace(i).toFixed(1) + ' m/s. People walk at about 1.3.' : 'It stands still. Give it a way and it goes along it while it is there.'));
      way.append(this._buttons(ui.button(tool === 'way' ? 'Done' : n ? 'Go on with the way' : 'Draw a way', () => (tool === 'way' ? ed.endTool() : this._draw(i)), tool === 'way' ? 'on' : ''), n ? ui.button('Walking pace', () => ed.change(() => { const q = this._now(i); q.d = round((this._pace(q) * q.d) / 1.3, 10); })) : null, n ? ui.button('No way', () => ed.set('way', undefined, null)) : null));
      box.append(at, way);
      this._foot(box);
    }

    _pace(i) { let far = 0, was = i.position; for (const p of i.way || []) { far += Math.hypot(p[0] - was[0], p[1] - was[1]); was = p; } return far / Math.max(0.1, i.d); }

    _mouths(box, i) {
      const ed = this.ed, s = this._head(box, 'Mouth', i), all = ed.people(i.t);
      s.append(this._row('Who', ui.menu((all.some(([p]) => p.n === i.who) ? [] : [[String(i.who), 'Nobody']]).concat(all.map(([p, title]) => [String(p.n), title + ', from ' + M.clock(p.t)])), (v) => ed.set('who', +v, null)), () => String(this._now(i).who)), this._row('Does', ui.menu(WAYS(), (v) => ed.set('mouth', v, null)), () => this._now(i).mouth));
      const text = () => M.onTrack(ed.tour, 'text').filter((q) => q.t < M.end(this._now(i)) && M.end(q) > this._now(i).t)[0];
      s.append(this._buttons(ui.button('As long as the text', () => { const q = text(); if (!q) { ed.say('There is no text at that time.'); return; } ed.change(() => Object.assign(this._now(i), { t: q.t, d: q.d })); }), ui.button('Go to the person', () => { if (ed.get(i.who)) ed.goTo(i.who); })),
        ui.el('p', 'ui-note', 'The mouth moves by itself for as long as this lasts; before and after it the person looks as usual. It is seen with Painted people on, in the settings.'));
      this._foot(box);
    }

    _games(box, i) {
      const s = this._head(box, 'Games', i), race = i.show === 'race';
      s.append(this._choice('What', 'show', Object.entries(C.games.KINDS).map(([k, v]) => [k, v.title]), 'race'));
      if (i.show === 'killing') s.append(ui.el('p', 'ui-note', 'The hall behind Pompey\u2019s Theatre on the Ides of March. It shows while the camera is inside the hall; nobody moves in it.'));
      else {
        s.append(this._num('Begin at', 'from', 1, 0, 's', race ? 'after the gates open' : 'after the first blow'), this._num('Course', 'seed', 1, 0, '', 'another number, and they go another way'),
          ui.el('p', 'ui-note', race ? 'Twelve chariots in the Circus Maximus. A lap takes them about a minute and a quarter.' : 'Three pairs in the Colosseum, with their referees.'));
      }
      this._foot(box);
    }

    _sound(box, i) {
      const s = this._head(box, 'Sound', i), roles = Object.keys(Rome.data.get('sounds') || {}).filter((r) => SOUNDS[r]);
      s.append(this._row('Plays', ui.menu(roles.map((r) => [r, GROUPS[r.split('.')[0]] + ': ' + SOUNDS[r]]), (v) => { this.ed.set('role', v, null); this._hear(); }), () => this._now(i).role), this._slide('Loudness', 'level', 0, 4, 0.1, (v) => v.toFixed(1), 1), this._buttons(ui.button('Listen', () => this._hear())));
      this._foot(box);
    }

    async _hear() {
      const i = this.ed.item, a = this.game.audio;
      if (!i || !a) return;
      a.unlock();
      if (!a.live) { this.ed.say('The sound is off. Press P to switch it on.'); return; }
      await Rome.sounds.need(a.ctx, i.role.split('.')[0]);
      Rome.sounds.work(a.ctx, i.role, a.master, { level: i.level * C.soundLevel(i.role) });
    }

    _light(box, i) {
      const s = this._head(box, 'Time and weather', i);
      s.append(this._slide('Hour', 'hour', 0, 24, 0.25, (v) => M.clock(v * 60), 10), this._choice('Weather', 'weather', WEATHER, 'clear'), ui.el('p', 'ui-note', 'The hour runs on from one of these to the next. A tour without any keeps the hour and the weather one came with.'));
      this._foot(box);
    }

    _evidence(box, i) {
      this._head(box, 'Evidence colours', i).append(ui.el('p', 'ui-note', 'The city in the colours that say how well each place is known, as with G in the walk, with what they mean at the top left.'));
      this._foot(box);
    }

    _flats(box, i) {
      this._head(box, 'Stretch with flats', i).append(ui.el('p', 'ui-note', 'For a stop up in a rented room. Where there are no flats to climb to, because they are switched off or on a phone, the tour passes over this stretch. Let it begin and end where the view cuts to another place, and nothing in the rest of the tour should speak of it.'));
      this._foot(box);
    }

    // ---------------------------------------------------------------- several, and the tour

    _many(box) {
      const ed = this.ed, s = ui.section(ed.sel.size + ' things picked'), by = this._number(null, () => {}, 0.5, undefined, 's');
      by.set(1);
      s.append(ui.el('p', 'ui-note', 'Drag one of them on the timeline and all move.'), ui.row('Move by', by.el), this._buttons(ui.button('Move', () => { const v = +by.el.firstChild.value || 0, least = Math.min(...ed.picked.map((i) => i.t)); ed.change(() => { for (const i of ed.picked) i.t = round(i.t + Math.max(-least, v), 100); }); })));
      box.append(s);
      this._foot(box);
    }

    _tour(box) {
      const ed = this.ed, s = ui.section('The tour'), field = (key, tag, hint) => {
        const e = ui.el(tag, 'tour-field');
        e.placeholder = hint;
        e.addEventListener('input', () => ed.change((t) => { t[key] = e.value; }, 'tour' + key));
        const set = () => { if (document.activeElement !== e) e.value = ed.tour[key]; };
        this.synced.push(set);
        set();
        return e;
      };
      const about = field('about', 'textarea', 'What it is about, for the list of tours');
      about.rows = 3;
      const length = this._number(null, () => {}, 1, 1, 's'), input = length.el.firstChild;
      input.addEventListener('change', () => ed.stretch(+input.value));
      s.append(about, field('by', 'input', 'Made by'), this._row('Whole length', length, () => M.lengthOf(ed.tour), 'changing it stretches everything'),
        this._row('People talk', ui.toggle((on) => ed.change((t) => { if (on) t.speech = true; else delete t.speech; })), () => !!ed.tour.speech, 'what the people of the city say, over their heads within 26 m of the camera; to be seen with Watch'));
      this.checks = ui.section('To look at');
      this.checks.append(ui.el('div'));
      const how = ui.section('How to');
      how.append(ui.keys([['W A S D Q E', 'fly (Shift: faster)'], ['Right button', 'look round'], ['Wheel', 'nearer, farther'], ['N', 'camera point with this view'], ['Enter', 'give the point this view'], ['Esc', 'back to the tour\'s view'], ['O', 'see the flight from above'], ['Space', 'play, pause'], ['← →', 'a tenth of a second (Shift: one)'], ['↑ ↓', 'camera point before, after'], ['Ctrl Z, Y', 'undo, redo'], ['Ctrl C, V, D', 'copy, put in, double'], ['Del', 'delete']]));
      box.append(s, this.checks, how);
    }

    _check() {
      const ed = this.ed, out = [], tour = ed.tour, add = (text, n, t) => out.push([text, n, t]);
      if (!ed.cameras.length) add('There is no camera point yet');
      for (const i of M.onTrack(tour, 'text')) if (i.d < M.readingTime(i) - 0.5) add('"' + (i.title || i.text.slice(0, 24)) + '" is too short to read', i.n);
      const texts = M.onTrack(tour, 'text');
      texts.forEach((i, k) => { if (texts[k + 1] && texts[k + 1].t < M.end(i) - 0.05) add('"' + (texts[k + 1].title || 'A text') + '" begins before the one before it ends', texts[k + 1].n); });
      for (const i of tour.items) {
        if (i.on !== undefined && !this.game.plan.get('landmarks', i.on)) add(M.trackOf(i.track).one + ' at ' + M.clock(i.t) + (i.on ? ': its monument is no longer there' : ' is on nothing'), i.n);
        if (i.track === 'mouths') { const p = ed.get(i.who), k = p && Rome.propKinds.get(p.type); if (!k || !k.person) add('A mouth at ' + M.clock(i.t) + ' is nobody\u2019s', i.n); else if (M.end(i) < p.t || i.t > M.end(p)) add('A mouth moves at ' + M.clock(i.t) + ' when its person is not there', i.n); }
        if (i.track === 'props' && !Rome.propKinds.get(i.type)) add('Unknown prop at ' + M.clock(i.t), i.n);
      }
      for (const [a, b] of ed.overlay.walls) add('The flight goes through something solid at ' + M.clock(a), 0, (a + b) / 2);
      const f = ed.show.flight;
      f.keys.forEach((k, i) => { const n = f.keys[i + 1]; if (!n || n.first) return; const v = f.metres(i) / Math.max(0.01, n.t0 - k.t1); if (v > 25) add('Very fast to point ' + (i + 2) + ' (' + v.toFixed(0) + ' m/s)', n.item.n); });
      const key = JSON.stringify(out);
      if (this.checks._key === key) return;
      this.checks._key = key;
      this.checks.lastChild.replaceChildren(...(out.length ? out.slice(0, 12).map(([text, n, t]) => { const b = ui.button(text, () => (n ? ed.goTo(n) : t !== undefined && ed.seek(t)), 'tour-check'); return b; }) : [ui.el('p', 'ui-note', 'Nothing. It can be flown as it is.')]));
    }

    // ---------------------------------------------------------------- props: the catalogue and setting them down

    /** Opens the catalogue for a new prop at time `t`, or for another kind of `change`. */
    catalogue(t, change) {
      this.picking = t;
      this.change = change || null;
      this.key = '';
      this.draw();
    }

    _catalogue(box) {
      const ed = this.ed, s = ui.section(this.change ? 'Another prop' : 'A prop for ' + M.clock(this.picking)), P = Rome.propKinds;
      const find = ui.el('input', 'tour-field'), grid = ui.el('div'), note = ui.el('p', 'ui-note'), close = () => { this.picking = undefined; this.change = null; this.key = ''; this.draw(); };
      find.placeholder = 'Search ' + P.names.length + ' props';
      find.value = this.find.text;
      const group = ui.menu(P.PAGES, (v) => { this.find.group = v; this.find.text = find.value = ''; fill(); });
      group.set(this.find.group);
      const fill = () => {
        const words = Rome.places.fold(this.find.text).split(' ').filter(Boolean);
        const all = P.inGroup(words.length ? 'all' : this.find.group).filter((k) => { if (!words.length) return true; const text = Rome.places.fold(k.title + ' ' + k.key.replace(/_/g, ' ') + ' ' + (typeof k.about === 'string' ? k.about : '')); return words.every((w) => text.includes(w)); });
        this.previews.begin();
        const list = ui.pictures(all.slice(0, PAGE).map((k) => [k.key, k.title]), (type) => {
          const change = this.change, t = this.picking;
          this.picking = undefined;
          this.change = null;
          this.key = '';
          if (change) { ed.sel = new Set([change.n]); ed.change(() => { const k = this._now(change); k.type = type; delete k.look; delete k.burns; delete k.drop; }); } else this._place(type, t);
        }, (v) => this.previews.of({ prop: v }));
        note.textContent = all.length > PAGE ? 'The first ' + PAGE + ' of ' + all.length + '. Search for the others.' : all.length ? '' : 'Nothing is called that.';
        grid.replaceChildren(list.el);
      };
      find.addEventListener('input', () => { this.find.text = find.value; fill(); });
      s.append(find, group.el, grid, note, this._buttons(ui.button('Close', close)));
      s.classList.add('tour-catalogue');
      box.append(s);
      fill();
    }

    /** Where the pointer sets something down: [x, z], height over the ground, and the wall it is on. */
    _spot(aim) {
      const hit = this.game.props.surfaceAlong({ o: aim.o, d: aim.d });
      if (!hit) return null;
      return { x: round(hit.x, 100), z: round(hit.z, 100), lift: hit.under ? 0 : round(Math.max(0, hit.y - this.game.terrain.heightAt(hit.x, hit.z)), 100), wall: hit.wall };
    }

    /** The tool that carries a prop of `like` until a click sets it down: `done(record)`. */
    _hand(name, say, like, done) {
      const field = this.game.props, rec = Object.assign({ headingDeg: 0, scale: 1, lift: 0 }, like), ed = this.ed, mount = (Rome.propKinds.get(rec.type) || {}).mount;
      let turned = !!like.headingDeg, last = null;
      const move = (aim) => {
        const p = this._spot(aim);
        last = aim;
        if (!p) { field.setGhost(null); return false; }
        if (mount === 'wall' && p.wall) { p.x = round(p.wall.x, 100); p.z = round(p.wall.z, 100); p.lift = round(p.wall.y - this.game.terrain.heightAt(p.x, p.z), 100); rec.headingDeg = round(p.wall.heading, 10); }
        else if (!turned) rec.headingDeg = Math.round(ed.eye().yaw + 180) % 360; // looking at whoever sets it down
        Object.assign(rec, { position: [p.x, p.z], lift: p.lift });
        field.setGhost(rec, true);
        return true;
      };
      ed.use({ name, say, move, wheel: (n) => { turned = true; rec.headingDeg = (((rec.headingDeg + n * 15) % 360) + 360) % 360; if (last) move(last); }, end: () => field.setGhost(null),
        click: (aim) => { if (move(aim)) done(rec); } });
    }

    _place(type, t) {
      const ed = this.ed, k = Rome.propKinds.get(type);
      this._hand('place', 'Click where it stands. The wheel turns it, Esc ends.', { type }, (rec) => {
        const i = { t, type, position: rec.position, headingDeg: rec.headingDeg > 180 ? rec.headingDeg - 360 : rec.headingDeg, lift: rec.lift, d: Math.max(5, Math.min(20, ed.show.length - t)) };
        if (k.person) i.look = 1 + ((ed.tour.items.length * 7) % Rome.propKinds.LOOKS); // not everybody in the same clothes
        ed.endTool();
        ed.add('props', i);
      });
    }

    _carry(i) {
      const ed = this.ed;
      this._hand('move', 'Click where it goes. The wheel turns it, Esc leaves it where it is.', { type: i.type, look: i.look, scale: i.scale, headingDeg: i.headingDeg }, (rec) => {
        ed.endTool();
        ed.change(() => { const k = this._now(i), dx = rec.position[0] - k.position[0], dz = rec.position[1] - k.position[1]; Object.assign(k, { position: rec.position, lift: rec.lift, headingDeg: rec.headingDeg > 180 ? rec.headingDeg - 360 : rec.headingDeg }); if (k.way) k.way = k.way.map((p) => [round(p[0] + dx, 100), round(p[1] + dz, 100)]); });
      });
    }

    _draw(i) {
      const ed = this.ed;
      ed.use({ name: 'way', say: 'Click the points it goes to, one after another. Esc when it is done.', click: (aim) => { const p = this._spot(aim); if (p) ed.change(() => { const k = this._now(i); (k.way = k.way || []).push([p.x, p.z]); }); } });
    }

    close() { this.el.remove(); }
  }

  C.Inspector = Inspector;
})(window.Rome);
