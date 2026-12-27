/**
 * SpeechSystem: what people say, as text over the heads of those who have a `voice` (world/speech.js, characters.js,
 * bathtalk.js, streettalk.js). A few at a time, for speakers near the camera that it can see. The text (a "bubble" here)
 * is a slim dark strip close over the head: the English, and under it, smaller, the Latin or Greek in carved capitals, or the runes.
 * Only the nearest few are written out; whoever else says something has three dots over the head. Aim at a speaker (the
 * crosshair, or the cursor when the mouse is free) and their line is written out and stays for as long as the aim is held,
 * and the card names the speaker. Hidden while a tool, a panel, the map or a mode has the screen, but for a guided tour that
 * asks for it and the photo mode with its switch on (`lend`). In a photo everybody's words are written out and nobody is aimed at.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Metres from the camera within which people are heard, and over which a bubble fades out. */
    range: 26,
    fade: 6,
    /** Speakers heard at once, and so the most bubbles. Of two who talk to each other only one speaks at a time. */
    max: 6,
    /** Lines written out at once: that of whoever is aimed at, those that are being read, and those of the nearest speakers. */
    shown: 2,
    /** Size and strength of the text beside the speaker, and at the end of the range. */
    size: [1, 0.9],
    strength: [1, 0.9],
    /** Pixels between a head and the foot of the text over it, which has a small point there, and between two texts. */
    lift: 8,
    apart: 3,
    /** People in a conversation count as this much nearer, m, so that neither is left out for somebody else. */
    talkers: 8,
    /** Seconds a line stays: this, and so much for each letter. */
    hold: 2.6,
    perLetter: 0.06,
    /** Seconds of silence between two lines of one speaker, and between the two sides of a conversation. */
    gap: [5, 11],
    reply: 0.7,
    /** Seconds between two looks round for speakers. */
    look: 0.25,
    /** Pixels round a figure that still count as aiming at it. */
    pad: 12,
    /** What is on the screen while walking, and the words of a guided tour; a bubble moves off these. */
    panels: ['target-description', 'side', 'gear', 'notices', 'coords', 'speechlog', 'hint', 'keybar', 'bar-back', 'tour-words'],
    /** Pixels kept clear at the top (the compass) and at the sides. */
    top: 64,
    side: 8,
  };

  /** What a speaker is known by to the one they talk to. */
  const idOf = (v) => v.id || v.recordId;

  class SpeechSystem {
    constructor(game) {
      this.name = 'Speech';
      this.order = Rome.SystemOrder.Speech;
      this.game = game;
      this.crowd = game.crowd;
      this.camera = game.render.camera;
      this.speakers = []; // those in range and in sight, nearest first
      this.aimed = null;
      this._since = 1e9;
      this._v = new THREE.Vector3();
      this._talks = new Map(); // conversation -> { step, next }
      this._pointer = null;
      this.panels = []; // where the panels on the screen are: [left, top, right, bottom]
      this._shown = false;
      this.english = null; // fn(voice, line): the English that a line is shown with, if it is not to be all of it
      this.others = []; // who speaks and is no row of the crowd, with `spot(now)` as a rider has it
      this.only = null; // fn(voice): only these speak
      this.lent = null; // the mode that has the screen and has people speak over it
      this.remark = null; // what is heard of the last who spoke (Audio.remark)
      this.onSaid = null; // fn(voice, line, person): somebody in hearing begins a line, on the screen or not (ui/speechlog.js)
      this.root = document.createElement('div');
      this.root.id = 'speech';
      this.pool = [];
      for (let i = 0; i < settings.max; i++) {
        const el = document.createElement('div'), main = document.createElement('b'), small = document.createElement('i');
        el.append(small, main);
        el.hidden = true;
        this.root.append(el);
        this.pool.push({ el, main, small, person: null, line: null, text: '', w: 0, h: 0, box: null, point: -1 });
      }
      game.canvas.after(this.root); // right over the view, so that every panel of the page lies over the bubbles
      // measured again in the lettering, Latin and Greek, when it is there
      if (document.fonts) Promise.all([document.fonts.load('500 11px Cinzel'), document.fonts.load("500 11px 'EB Garamond Greek'", '\u0391')]).then(() => { for (const b of this.pool) b.w = 0; });
      window.addEventListener('mousemove', (e) => { this._pointer = e.target === game.canvas ? [e.clientX, e.clientY] : null; });
    }

    /** People speak while the mode `name` has the screen ('tours' or 'photo', as it took it), or no longer: null. The mode lists 'Speech' among what rests (ui/screen.js). */
    lend(name) {
      this.lent = name;
      this.enabled = !!name;
      this._since = 1e9;
    }

    /** True while the bubbles are for a picture (ui/photo.js). */
    get _photo() { return this.lent === 'photo'; }

    update(dt, world) {
      const game = this.game;
      if (game.edits.still || Rome.ui.busyElsewhere(game) || Rome.screen.holder !== this.lent) {
        if (this._shown) this._hide();
        return;
      }
      this._shown = true;
      if (Rome.clock.paused) this._hush();
      const now = Rome.clock.t;
      this._since += dt;
      if (this._since >= settings.look) { this._since = 0; this._look(now); }
      const w = window.innerWidth, h = window.innerHeight;
      for (const s of this.speakers) this._project(s, now, w, h);
      if (this._photo) this.aimed = null;
      else this._aim(world, w, h);
      for (const s of this.speakers) this._talk(s, now);
      if (this._photo && Rome.clock.paused) this._prompt(now, w, h);
      for (const s of this.speakers) this._hands(s, s.say.line);
      this._draw(w, h);
    }

    /** While time stands still what was being said stays, and nobody would begin: if nobody in the view says anything, the nearest who can does. */
    _prompt(now, w, h) {
      const there = this.speakers.filter((s) => this._inView(s, w, h));
      for (const s of there) {
        if (there.some((q) => q.say.line)) return;
        s.say.next = now;
        if (s.voice.partner) this._talkOf(s.voice, now).next = now;
        this._talk(s, now);
      }
    }

    _inView(s, w, h) { return s.front && s.x > -60 && s.x < w + 60 && s.head < h && s.foot > 0; }

    /**
     * The hands and the mouth of one of the crowd go with the line they say, more so when it ends in an exclamation mark (`gesture` of
     * render/crowd.js). A line can have a `mouth` of its own (render/mouths.js). `line` null: no more.
     */
    _hands(s, line) {
      if (s.say.hands === line || typeof s.slot !== 'number') return;
      s.say.hands = line;
      if (this.crowd.people[s.slot] === s.person) {
        const words = line ? line.la || line.en : '', M = Rome.mouths;
        this.crowd.gesture(s.slot, line ? (/!\W*$/.test(words) ? 2 : 1) : 0, line && (line.mouth || M.said(words)), line && (s.say.heard || M.seconds(words)));
      }
    }

    /** They break off. */
    _hush() {
      if (this.remark) this.remark.stop();
      this.remark = null;
    }

    /** What is heard of a line that begins: now and then a remark, close by (audio/voices.js). The mouth goes as long as that. */
    _voice(s, line) {
      const { say, voice: v } = s, { audio } = this.game;
      say.heard = 0;
      if (!audio) return;
      const own = audio.remark(s.person, line, [s.at[0], s.at[1] + v.height - 0.2, s.at[2]], { d: s.d, first: v.first, aimed: s === this.aimed, runes: v.runes, pair: v.talk || (v.partner && [idOf(v), v.partner].sort().join(' ')),
        began: (long) => { if (say.line === line) { say.heard = long; say.hands = undefined; } } });
      if (own) this.remark = own;
    }

    _hide() {
      this._shown = false;
      this._hush();
      for (const s of this.speakers) this._hands(s, null);
      this.speakers.length = 0;
      this.aimed = null;
      for (const b of this.pool) { b.el.hidden = true; b.person = null; b.box = null; }
    }

    /** The people with a voice near the camera, with a clear line to their heads. */
    _look(now) {
      const crowd = this.crowd, cam = this.camera.position, found = [];
      for (let slot = 0; slot < crowd.high; slot++) {
        const person = crowd.people[slot];
        if (!person || !person.voice || (this.only && !this.only(person.voice))) continue;
        const p = this._where(slot, now), d = Math.hypot(p[0] - cam.x, p[1] + 1.6 - cam.y, p[2] - cam.z);
        if (d < settings.range) found.push({ slot, person, voice: person.voice, d });
      }
      for (const person of this.only ? [] : [...Rome.couriers.near, ...this.others]) { // on horseback, so no row of the crowd: `slot` is the rider
        const p = this._where(person, now), d = Math.hypot(p[0] - cam.x, p[1] + 1.6 - cam.y, p[2] - cam.z);
        if (d < settings.range) found.push({ slot: person, person, voice: person.voice, d });
      }
      const rank = (f) => f.d - (f.voice.first ? settings.range : f.voice.talk ? settings.talkers : 0); // `first`: they come before all others
      found.sort((a, b) => rank(a) - rank(b));
      const out = [];
      const seen = (f) => { const p = this._where(f.slot, now); return this.game.collision.clear(cam.x, cam.y, cam.z, p[0], p[1] + f.voice.height - 0.2, p[2]); };
      for (const f of found) {
        if (out.length >= settings.max) break;
        if (f.voice.talk && !out.some((q) => q.voice.talk === f.voice.talk)) { // both, or neither
          const g = found.find((q) => idOf(q.voice) === f.voice.partner);
          if (out.length + 2 > settings.max || !g || !seen(g)) continue;
        }
        if (!seen(f)) continue;
        f.say = f.person.say || (f.person.say = { line: null, until: 0, next: now + 0.4 + Math.random() * 1.5, i: Math.floor(Math.random() * 100), key: '' });
        out.push(f);
      }
      for (const s of this.speakers) if (!out.some((f) => f.person === s.person)) this._hands(s, null); // out of hearing: their hands come down
      this.speakers = out;
      this.panels = [];
      if (!out.length || this._photo) return; // no panel is in the picture
      for (const id of settings.panels) {
        const e = document.getElementById(id), r = e && !e.hidden && e.getBoundingClientRect();
        if (r && r.width && r.height) this.panels.push([r.left, r.top, r.right, r.bottom]);
      }
    }

    /** Moves a bubble (`x` its middle, `y` its foot) off the panels, above or beside each, whichever is nearer. Returns [x, y]. */
    _offPanels(x, y, bw, bh, w) {
      const gap = 8;
      for (const p of this.panels) {
        if (x - bw / 2 >= p[2] || x + bw / 2 <= p[0] || y - bh >= p[3] || y + gap <= p[1]) continue;
        const left = p[0] - gap - bw / 2, right = p[2] + gap + bw / 2, up = p[1] - gap - 4;
        const ways = [];
        if (up - bh >= settings.top) ways.push([y - up, x, up]);
        if (left - bw / 2 >= settings.side) ways.push([x - left, left, y]);
        if (right + bw / 2 <= w - settings.side) ways.push([right - x, right, y]);
        ways.sort((a, b) => a[0] - b[0]);
        if (ways.length) [, x, y] = ways[0];
      }
      return [x, y];
    }

    /** Where a person of the crowd stands now: the place on their segment and the push of the near tier. */
    _where(slot, now) {
      if (slot.spot) return slot.spot(now); // a rider (world/couriers.js)
      const c = this.crowd, a = c.seg1, b = c.seg2, i = slot * 4;
      const u = b[i + 3] > 0 ? Math.min(1, Math.max(0, (now - a[i + 3]) / b[i + 3])) : 0;
      return [a[i] + (b[i] - a[i]) * u + c.shoveNew[slot * 2], a[i + 1] + (b[i + 1] - a[i + 1]) * u, a[i + 2] + (b[i + 2] - a[i + 2]) * u + c.shoveNew[slot * 2 + 1]];
    }

    /** The speaker on the screen: `x`, `head` and `foot` in pixels, `half` the half width; `front` false behind the camera. */
    _project(s, now, w, h) {
      const p = (s.at = this._where(s.slot, now)), v = this._v;
      v.set(p[0], p[1] + s.voice.height - 0.02, p[2]).project(this.camera);
      s.front = v.z < 1;
      s.x = (v.x * 0.5 + 0.5) * w;
      s.head = (0.5 - v.y * 0.5) * h;
      v.set(p[0], p[1], p[2]).project(this.camera);
      s.front = s.front && v.z < 1;
      s.foot = (0.5 - v.y * 0.5) * h;
      s.half = Math.abs(s.foot - s.head) * 0.2;
    }

    /** Finds who is aimed at, and puts them on the card of the crosshair in place of what is behind them. */
    _aim(world, w, h) {
      const locked = this.game.input.locked, at = locked ? [w / 2, h / 2] : this._pointer;
      this.aimed = null;
      if (!at) return;
      const [x, y] = at, pad = settings.pad;
      for (const s of this.speakers) {
        if (!s.front) continue;
        const b = this.pool.find((q) => q.person === s.person), box = b && b.box;
        if ((Math.abs(x - s.x) < s.half + pad && y > s.head - pad && y < s.foot + pad) || (box && x > box[0] && x < box[2] && y > box[1] && y < box[3])) {
          this.aimed = s;
          break;
        }
      }
      const s = this.aimed, view = locked && s && world.first(['CameraTarget', 'Crosshair']);
      if (!view || !view[2].active) return;
      const c = this.camera.position;
      Object.assign(view[2], { hit: true, near: null, kind: s.voice.kind, recordId: s.voice.recordId, title: s.voice.title, category: s.voice.category, tag: s.voice.tag || '',
        description: s.voice.description, x: s.at[0], y: s.at[1], z: s.at[2], distance: Math.hypot(s.at[0] - c.x, s.at[1] + 1.6 - c.y, s.at[2] - c.z) });
    }

    /** Says the next line when it is time, at once when something happens or when they are aimed at. */
    _talk(s, now) {
      const say = s.say, v = s.voice, said = v.now(now, this.camera.position), aimed = s === this.aimed;
      if (!said.lines.length) { say.line = null; return; }
      if (said.key !== say.key) {
        say.key = said.key;
        if (said.urgent && !aimed) { say.line = null; say.next = now; }
      }
      const other = v.partner && this.speakers.find((q) => idOf(q.voice) === v.partner);
      if (say.line) {
        if (aimed) say.until = Math.max(say.until, now + 1.2); // time to read it
        if (now < say.until) return;
        say.line = null;
        if (v.talk && say.read) v.talk.read = (v.talk.read || 0) + 1; // a line of a talk that was on the screen: what counts as heard
        say.next = now + settings.gap[0] + Math.random() * (settings.gap[1] - settings.gap[0]);
        if (say.turn && (other || v.talk)) this._pass(v, now);
      }
      if (v.talk && (!other || v.talk.step >= v.talk.turns)) return; // the other is not heard, or all is said
      if (other) {
        const talk = this._talkOf(v, now);
        const mine = (v.talk ? v.side : idOf(v) < v.partner ? 0 : 1) === talk.step % 2;
        if (!mine || other.say.line || now < talk.next) return;
        say.i = Math.floor(talk.step / 2);
      } else if (now < say.next && !aimed) return;
      const line = said.lines[say.i++ % said.lines.length];
      say.line = line;
      if (this.onSaid) this.onSaid(v, this.english ? Object.assign({}, line, { en: this.english(v, line) }) : line, s.person);
      if (v.talk && v.talk.aloud && this.game.audio && !Rome.clock.paused) this.game.audio.speak(v.talk.aloud + (v.talk.step + 1), s.at[0], s.at[1] + v.height - 0.2, s.at[2]); // it was recorded (world/streettalk.js)
      else this._voice(s, line);
      say.read = false;
      say.turn = !!other; // said in a conversation: the other has the word after it
      say.until = now + settings.hold + settings.perLetter * (line.la.length + line.en.length / 2);
    }

    _talkOf(v, now) {
      if (v.talk) return v.talk;
      const id = idOf(v), key = id < v.partner ? id + ' ' + v.partner : v.partner + ' ' + id;
      let talk = this._talks.get(key);
      if (!talk) this._talks.set(key, (talk = { step: 0, next: now + 1 }));
      return talk;
    }

    /** The other side of a conversation has the word; after an answer both are silent for a while, unless it goes on (`turns`). */
    _pass(v, now) {
      const talk = this._talkOf(v, now);
      talk.step++;
      talk.next = now + (talk.step % 2 || talk.step < talk.turns ? settings.reply : settings.gap[0]);
    }

    _draw(w, h) {
      // a line that is written out stays so until it is said, so that nothing changes under the eyes of whoever reads it
      const written = (s) => this.pool.some((q) => q.person === s.person && q.line === s.say.line);
      const talking = this.speakers.filter((s) => s.say.line && this._inView(s, w, h))
        .sort((a, b) => (b === this.aimed) - (a === this.aimed) || !!b.voice.first - !!a.voice.first || written(b) - written(a) || a.d - b.d).slice(0, this.pool.length);
      for (const b of this.pool) if (b.person && !talking.some((s) => s.person === b.person)) { b.person = b.line = b.box = null; b.el.hidden = true; }
      const boxes = [], shown = this._photo ? settings.max : settings.shown, top = this._photo ? settings.side : settings.top;
      talking.forEach((s, n) => {
        const mark = n >= shown; // too many at once: three dots, and the words when one aims at them
        let b = this.pool.find((q) => q.person === s.person);
        if (!b) {
          b = this.pool.find((q) => !q.person);
          b.person = s.person;
          b.el.hidden = false;
        }
        const line = s.say.line, aimed = (s === this.aimed || (this.aimed && s.voice.partner && idOf(this.aimed.voice) === s.voice.partner)), // and the one they talk to
          runes = !!s.voice.runes, text = mark ? '' : (runes && aimed ? 'read ' : '') + (line.la || line.en);
        if (b.text !== text || !b.w) {
          b.text = text;
          b.line = mark ? null : line;
          if (runes && !mark) b.main.innerHTML = Rome.speech.runes(line.la);
          else b.main.textContent = mark ? '' : Rome.speech.carved(line.la);
          b.small.textContent = mark ? '' : (this.english ? this.english(s.voice, line) : line.en) + (runes && aimed ? '\n(' + line.la + ')' : ''); // runes aimed at also as they sound
          b.el.classList.toggle('mark', mark);
          b.el.classList.toggle('runes', runes && !mark);
          b.el.classList.toggle('answer', !!s.voice.partner && (s.voice.talk ? s.voice.side === 1 : idOf(s.voice) > s.voice.partner));
          b.w = b.el.offsetWidth; // read only when the words change
          b.h = b.el.offsetHeight;
        }
        if (!mark) s.say.read = true;
        const far = Math.min(1, s.d / settings.range), size = settings.size[0] + (settings.size[1] - settings.size[0]) * far, bw = b.w * size, bh = b.h * size;
        let x = Math.max(settings.side + bw / 2, Math.min(w - settings.side - bw / 2, s.x));
        const close = s.head - settings.lift; // close over the head, with a point down to it: that is all that says who speaks
        let y = Math.max(top + bh, close);
        [x, y] = this._offPanels(x, y, bw, bh, w);
        const over = () => boxes.find((q) => x - bw / 2 < q[2] && x + bw / 2 > q[0] && y - bh < q[3] && y > q[1]);
        for (let q = over(), tries = 0; q && !mark && tries < 4; q = over(), tries++) y = q[1] - settings.apart; // above a nearer one
        const hidden = !!over() && mark; // dots give way to words
        const point = y === close ? Math.round((s.x - (x - bw / 2)) / size) : 0; // none when the text was moved away from the head
        if (b.point !== point) {
          b.point = point;
          b.el.classList.toggle('moved', !(point > 9 && point < b.w - 9));
          b.el.style.setProperty('--point', point + 'px');
        }
        b.box = hidden ? null : [x - bw / 2, y - bh, x + bw / 2, y];
        if (b.box) boxes.push(b.box);
        b.el.style.transform = 'translate(' + Math.round(x - bw / 2) + 'px,' + Math.round(y - bh) + 'px) scale(' + size.toFixed(3) + ')'; // on whole pixels, where letters are sharp
        b.el.style.opacity = hidden ? '0' : (Math.min(1, (settings.range - s.d) / settings.fade) * (settings.strength[0] + (settings.strength[1] - settings.strength[0]) * (aimed ? 0 : far))).toFixed(2);
      });
    }
  }

  Rome.systems.SpeechSystem = SpeechSystem;
  Rome.speechSettings = settings;
})(window.Rome);
