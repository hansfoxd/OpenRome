/**
 * Named characters: the plan's `characters` records, each one person with a place or a short
 * route, a look and lines to say. They join the crowd (render/crowd.js) like everyone else while the camera is near and
 * their hours have come, so they cost what a passer-by costs. Where a walker is follows from the clock alone.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** A character is put into the crowd within this many metres of the camera and taken out beyond `radius + keep`. */
    radius: 260,
    keep: 60,
    /** One who stands turns to a listener this close, m. */
    notice: 7,
    /** Walking speed, m/s, and the wait at each point of a route, s, when the record gives none. */
    pace: 1.1,
    pause: 5,
    /** Longest straight piece of a walk, m, so that it follows the ground. */
    piece: 4,
  };

  const { WOOLS: WOOL, HAIR } = Rome.schema.CLOTHES; // render/crowd.js has their colours
  const SKIN = ['light', 'mid', 'dark'];
  const DRESS = { tunic: [0, 0], toga: [1, 0], 'long dress': [0, 1], soldier: [0, 2], officer: [0, 3], towel: [0, 5] }; // [toga, role] of a crowd row

  const at = (list, name, other) => { const i = list.indexOf(name); return i < 0 ? other : i; };

  /** True when the record's hours hold `hour`. Hours may run over midnight; none given is always. */
  function awake(rec, hour) {
    const a = rec.hourFrom, b = rec.hourTo;
    if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) return true;
    return a < b ? hour >= a && hour < b : hour >= a || hour < b;
  }

  class Character {
    constructor(rec, terrain) {
      this.rec = rec;
      this.terrain = terrain;
      const phase = (Rome.crowdgen.hash(rec.id) % 6283) / 1000, dress = DRESS[rec.dress] || DRESS.tunic, size = rec.size || 1;
      this.look = [at(WOOL, rec.tunic, 1), at(WOOL, rec.cloak, -1), at(SKIN, rec.skin, 1) + 3 * at(HAIR, rec.hair, 0), size];
      this.dress = Rome.wardrobe.ofRecord(rec) || undefined;
      this.misc = [phase, rec.carries === 'load' ? 1 : 0, this.dress ? 0 : dress[0], rec.sits ? 8 : dress[1]]; // 8: seated (render/crowd.js)
      this.lantern = rec.carries === 'lantern'; // no `rank`: their own hours say when they are out
      const lines = Rome.speech.parse(rec.lines), words = Rome.schema.describe('characters', rec);
      const said = { key: '', urgent: false, lines };
      this.voice = Rome.speech.inTongue({ title: words.title, category: words.category, tag: words.tag, description: words.description,
        kind: 'characters', recordId: rec.id, height: 1.8 * size, partner: rec.talksWith || '', now: () => said }, rec.language);
      this._path();
    }

    /** The closed walk: from the place through the points of the route and back, with a wait at each. */
    _path() {
      const rec = this.rec, stops = [rec.position].concat((Array.isArray(rec.route) ? rec.route : []).filter(Rome.schema.isPoint));
      this.legs = [];
      let s = 0, t = 0;
      if (stops.length < 2) return;
      this.v = rec.pace > 0 ? rec.pace : settings.pace;
      const wait = Number.isFinite(rec.pause) ? rec.pause : settings.pause;
      for (let i = 0; i < stops.length; i++) {
        const a = stops[i], b = stops[(i + 1) % stops.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 0.1) continue;
        this.legs.push({ a, b, len, s, t, move: len / this.v, dx: (b[0] - a[0]) / len, dz: (b[1] - a[1]) / len });
        s += len; t += len / this.v + wait;
      }
      this.length = s;
      this.period = t;
    }

    /** [x, y, z, dx, dz, metres left on this leg] at `s` metres along the walk. */
    _place(s) {
      s = ((s % this.length) + this.length) % this.length;
      let l = this.legs[0];
      for (const k of this.legs) if (k.s <= s + 1e-6) l = k;
      const u = s - l.s, x = l.a[0] + l.dx * u, z = l.a[1] + l.dz * u;
      return [x, this._ground(x, z), z, l.dx, l.dz, l.len - u];
    }

    /** The paving where it is loaded (near the player), else the ground under it. */
    _ground(x, z) {
      const h = this.terrain.heightAt(x, z) + (this.rec.above || 0), floor = Rome.game && Rome.game.collision ? Rome.game.collision.groundAt(x, z, h + (this.rec.sits ? 0.3 : 1.1)) : -Infinity; // a street on a slope lies up to a metre over the ground under its middle
      return floor > h - 0.3 ? floor + 0.01 : h + 0.03;
    }

    start(now) { return this.next(now); }

    next(t) {
      return this.legs.length ? this._walk(t) : this._stand(t);
    }

    _stand(t) {
      const [x, z] = this.rec.position, h = ((this.rec.headingDeg || 0) * Math.PI) / 180;
      let fx = Math.sin(h), fz = -Math.cos(h);
      const cam = Rome.game && Rome.game.render && Rome.game.render.camera.position;
      const to = this.towards; // whom they talk to (world/bathtalk.js)
      if (to && !this.rec.sits) {
        const dx = to[0] - x, dz = to[2] - z, d = Math.hypot(dx, dz) || 1;
        fx = dx / d; fz = dz / d;
      } else if (cam) {
        const dx = cam.x - x, dz = cam.z - z, d = Math.hypot(dx, dz);
        if (d > 0.3 && d < settings.notice && !this.rec.sits) { fx = dx / d; fz = dz / d; }
      }
      const y = this._ground(x, z);
      if (this.misc[2] < 0.5) this.misc[2] = Rome.bathers.shade([x, y, z, t, x, y, z, 0]); // under a roof
      return {
        misc: this.misc, seg: [x, y, z, t, x + fx, y, z + fz, 0], at: t + 0.8 };
    }

    _walk(t) {
      const behind = this.rec.behind || 0, c = Math.floor(t / this.period), tau = t - c * this.period;
      let l = this.legs[0];
      for (const k of this.legs) if (k.t <= tau) l = k;
      const left = l.t + l.move - tau; // seconds until the leader of the walk stops
      if (left < 0.05) {
        const p = this._place(l.s + l.len - 1e-3 - behind), n = this.legs[(this.legs.indexOf(l) + 1) % this.legs.length];
        const end = n === this.legs[0] ? (c + 1) * this.period : c * this.period + n.t;
        return { seg: [p[0], p[1], p[2], t, p[0] + p[3], p[1], p[2] + p[4], 0], at: Math.max(t + 0.1, end + 0.01) };
      }
      const s = l.s + (tau - l.t) * this.v - behind, p = this._place(s);
      const go = Math.max(0.1, Math.min(settings.piece, left * this.v, p[5] > 0.05 ? p[5] : settings.piece));
      const x = p[0] + p[3] * go, z = p[2] + p[4] * go;
      return { seg: [p[0], p[1], p[2], t, x, this._ground(x, z), z, go / this.v], at: t + go / this.v };
    }
  }

  const PREFIX = 'character:';
  let stale = false;

  /** Puts the characters near the camera into the crowd and takes the others out. Called by CrowdSystem. */
  function scan(plan, terrain, crowd, cam) {
    const hour = Rome.sky ? Rome.sky.hour : 12;
    if (stale) {
      stale = false;
      for (const key of [...crowd.byChunk.keys()]) if (key.startsWith(PREFIX)) crowd.dropChunk(key);
    }
    for (const rec of plan.records('characters')) {
      if (!Rome.schema.isPoint(rec.position) || !plan.built(rec.position[0], rec.position[1])) continue;
      const key = PREFIX + rec.id, has = crowd.has(key);
      const d = Math.hypot(rec.position[0] - cam.x, rec.position[1] - cam.z), out = awake(rec, hour);
      if (!has && out && d < settings.radius) crowd.add(key, new Character(rec, terrain), Rome.clock.t); // full: asked again at the next scan
      else if (has && (!out || d > settings.radius + settings.keep)) crowd.dropChunk(key);
    }
  }

  /** Builds the characters again, and reads the troop leaders' lines again, after a record of either was changed. */
  function refresh() {
    stale = true;
    Rome.speech.refresh();
  }

  Rome.characters = { scan, refresh, awake, settings, Character, PREFIX };
})(window.Rome);
