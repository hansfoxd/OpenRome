/**
 * A show from the herald to the applause: its parts one after another, the steps of the dance and how well they are met, the
 * favour of the house. Time comes from outside (`step(dt)`, in seconds), so the music and the steps can follow the clock of the
 * sound. The dancer is the player (`press`, `release`) or, for a spectator, one who misses very little. No three.js, no DOM.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.theatre = Rome.theatre || {});

  class Show {
    /** o = { story, level, seed, player } */
    constructor(o) {
      const R = C.rules;
      this.story = R.stories[o.story] || R.stories.mars; this.levelKey = R.levels[o.level] ? o.level : 'histrio'; this.level = R.levels[this.levelKey];
      this.player = !!o.player; this.rng = new C.Rng(o.seed); this.seed = o.seed;
      this.parts = [{ kind: 'herald', secs: R.times.herald, line: R.lines.herald }, { kind: 'curtain', secs: R.times.curtain, line: R.lines.curtain }];
      this.story.scenes.forEach((scene, i) => {
        if (i) this.parts.push({ kind: 'change', secs: R.times.change, scene, i, line: R.lines.change });
        this.parts.push({ kind: 'caption', secs: R.times.caption, scene, i, line: { la: scene.la, en: scene.en } });
        const score = C.compose(scene, this.levelKey, o.seed * 31 + i * 977 + 5);
        this.parts.push({ kind: 'dance', secs: (score.beats + 1.5) * score.spb, scene, i, score });
      });
      this.parts.push({ kind: 'bow', secs: R.times.bow, line: R.lines.end });
      this.favour = R.favour.start; this.stats = { perfect: 0, good: 0, miss: 0, wrong: 0, held: 0, best: 0 }; this.combo = 0;
      this.events = []; this.t = 0; this.done = false; this.hissed = false; this.role = this.story.scenes[0].role;
      this._to(0);
    }

    get part() { return this.parts[this.index]; }
    /** The beat of the scene that is danced; negative before the first. Null when nobody dances. */
    get beat() { return this.part.kind === 'dance' ? this.t / this.part.score.spb : null; }
    takeEvents() { const e = this.events; this.events = []; return e; }

    _to(i, late) {
      this.index = i; this.t = late || 0; const p = this.part;
      if (p.scene) this.role = p.scene.role;
      this.steps = p.kind === 'dance' ? p.score.steps.map((s) => Object.assign({ state: 'coming', q: 0, held: 0 }, s)) : [];
      this.pose = { key: 'rest', at: -9, len: 0 };       // the last pose struck and the beat it came on
      this.holding = null; this.combo = 0;
      this.events.push({ type: 'part', part: p });
    }

    step(dt) {
      if (this.done) return;
      this.t += dt;
      const p = this.part;
      if (p.kind === 'dance') this._dance(p);
      if (this.hissed && p.kind === 'dance') { this._end(); return; }
      if (this.t >= p.secs) {
        if (this.index + 1 >= this.parts.length) { this.done = true; this.events.push({ type: 'end' }); } else this._to(this.index + 1, Math.min(0.1, this.t - p.secs));
      }
    }
    /** On to the next part (N of a spectator); a dance with its caption is one. */
    skip() { if (this.done || this.index + 1 >= this.parts.length) return; this._to(this.index + 1); }

    _end() {
      this.parts = this.parts.slice(0, this.index + 1).concat([{ kind: 'hissed', secs: 7, line: C.rules.lines.hissed }]);
      this._to(this.index + 1);
    }

    _dance(p) {
      const beat = this.t / p.score.spb, spb = p.score.spb, L = this.level;
      for (const s of this.steps) {
        if (s.state !== 'coming') continue;
        if (!this.player && beat >= s.b) { if (this.rng.chance(0.985)) this._hit(s, this.rng.chance(0.86) ? 'perfect' : 'good', p); else this._miss(s, p); continue; }
        if ((beat - s.b) * spb > L.good) this._miss(s, p);
        else break;
      }
      const h = this.holding;
      if (h && beat >= h.b + h.len - 0.15) { h.state = 'done'; this.stats.held++; this.holding = null; this._favour(0.5 * C.rules.favour.perfect, p); this.events.push({ type: 'held', step: h }); }
    }

    /** Points for one step: a scene of nothing but such steps gives the whole amount. */
    _favour(amount, p) {
      this.favour = Math.max(0, Math.min(100, this.favour + amount / Math.max(8, p.score.steps.length)));
      if (this.player && this.favour <= C.rules.favour.hissed) this.hissed = true;
    }
    _hit(s, q, p) {
      s.state = s.len ? 'held' : 'done'; s.q = q; this.stats[q]++; this.combo++; this.stats.best = Math.max(this.stats.best, this.combo);
      this.pose = { key: s.key, at: s.b, len: s.len }; if (s.len) this.holding = s;
      this._favour(C.rules.favour[q], p);
      this.events.push({ type: 'hit', step: s, q, combo: this.combo });
      if (this.combo % 12 === 0) this.events.push({ type: 'burst', combo: this.combo });
    }
    _miss(s, p) {
      s.state = 'missed'; this.stats.miss++; this.combo = 0; this._favour(C.rules.favour.miss, p);
      this.events.push({ type: 'miss', step: s });
    }

    /** The player strikes a pose now. */
    press(key) {
      const p = this.part; if (!this.player || p.kind !== 'dance' || this.done) return null;
      const beat = this.t / p.score.spb, spb = p.score.spb;
      const near = this.steps.filter((s) => s.state === 'coming' && Math.abs(s.b - beat) * spb <= this.level.good).sort((a, b) => Math.abs(a.b - beat) - Math.abs(b.b - beat));
      const s = near.find((x) => x.key === key);
      if (s) { this._hit(s, Math.abs(s.b - beat) * spb <= this.level.perfect ? 'perfect' : 'good', p); return s; }
      this.pose = { key, at: beat, len: 0 };
      if (near.length) { near[0].state = 'missed'; this.stats.wrong++; this.stats.miss++; this.combo = 0; this._favour(C.rules.favour.miss, p); this.events.push({ type: 'miss', step: near[0], wrong: true }); }
      else { this.stats.wrong++; this.combo = 0; this._favour(C.rules.favour.wrong, p); this.events.push({ type: 'wrong', key }); }
      return null;
    }
    release(key) {
      const h = this.holding; if (!h || h.key !== key || !this.player) return;
      const part = Math.max(0, Math.min(1, (this.beat - h.b) / h.len));
      h.state = 'done'; this.holding = null; this.pose = Object.assign({}, this.pose, { len: 0, at: this.beat - 0.6 });
      if (part < 0.8) { this._favour(0.5 * C.rules.favour.miss * (1 - part), this.part); this.events.push({ type: 'broke', step: h }); }
      else { this.stats.held++; this._favour(0.5 * C.rules.favour.perfect * part, this.part); this.events.push({ type: 'held', step: h }); }
    }

    /** What the house thought of it. */
    verdict() {
      const s = this.stats, n = s.perfect + s.good + s.miss, share = n ? (s.perfect + 0.6 * s.good) / n : 0, f = Math.round(this.favour);
      const grade = this.hissed ? 'hissed' : f >= 85 && share > 0.8 ? 'crowned' : f >= 60 ? 'praised' : f >= 35 ? 'heard' : 'cold';
      return { grade, favour: f, share, steps: n, purse: { hissed: 0, cold: 400, heard: 1500, praised: 4000, crowned: 10000 }[grade] };
    }
  }
  C.Show = Show;
})(window.Rome);
