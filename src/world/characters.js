/**
 * Named characters: the plan's `characters` records, each one person with a place or a short
 * route, a look and lines to say. They join the crowd (render/crowd.js) like everyone else while the camera is near and
 * their hours have come, so they cost what a passer-by costs. Where a walker is follows from the clock alone.
 *
 * Whoever stands keeps to what they are at: the way of the record, or the one they talk with. Only a record that says so
 * (`looks`) has them turn to the player, who then has to come up to them and look at them, or to an audience.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** A character is put into the crowd within this many metres of the camera and taken out beyond `radius + keep`. */
    radius: 260,
    keep: 60,
    /** One who `looks` at visitors turns to a player this close, m, who looks at them, and back so many seconds after that ends. */
    notice: 3.5,
    minds: 2.5,
    /** Farthest that two who talk with each other turn to each other, m. */
    partner: 8,
    /** One who speaks to an `audience` glances to a side every so many seconds, for so long, so far (radians). */
    glance: { every: [7, 12], lasts: 1.6, far: [0.35, 0.7] },
    /** Radians a second at which they turn, and the seconds from one step of it to the next. */
    turn: 1.8,
    step: 0.04,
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
      this.until = -1; // they mind the player until then
      const phase = (Rome.crowdgen.hash(rec.id) % 6283) / 1000, dress = DRESS[rec.dress] || DRESS.tunic, size = rec.size || 1;
      this.look = [at(WOOL, rec.tunic, 1), at(WOOL, rec.cloak, -1), at(SKIN, rec.skin, 1) + 3 * at(HAIR, rec.hair, 0), size];
      this.dress = Rome.wardrobe.ofRecord(rec) || undefined;
      this.misc = [phase + (rec.does ? Rome.mouths.turns(rec.does, '') : 0), rec.carries === 'load' ? 1 : 0, this.dress ? 0 : dress[0], rec.sits ? 8 : dress[1]]; // 8: seated (render/crowd.js)
      this.company = 0; // m within which they give a player who comes up to them one short glance; 0 for none
      this.met = false; // they gave it, and the player is still there
      this.yaw = null; // where they look now, radians from north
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
      if (this.legs.length) return this._walk(t);
      const r = this._stand(t), [x, , z, , tx, , tz] = r.seg, to = Math.atan2(tx - x, z - tz);
      // round to it step by step
      const left = this.yaw === null ? 0 : Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)), most = settings.turn * settings.step;
      this.yaw = Math.abs(left) > most ? this.yaw + Math.sign(left) * most : to;
      if (this.yaw === to) return r;
      r.seg[4] = x + Math.sin(this.yaw);
      r.seg[6] = z - Math.cos(this.yaw);
      r.at = t + settings.step;
      return r;
    }

    /** One stretch of standing, turned to where they look (_looks). */
    _stand(t) {
      const [x, z] = this.rec.position, y = this._ground(x, z), h = this._looks(t, x, y, z), was = this.misc[2];
      if (was < 0.5) this.misc[2] = Rome.bathers.shade([x, y, z, t, x, y, z, 0]); // under a roof
      const r = { seg: [x, y, z, t, x + Math.sin(h), y, z - Math.cos(h), 0], at: t + 0.8 };
      if (this.misc[2] !== was) r.misc = this.misc; // only then: it stills the hands and the mouth of one who speaks (Crowd.gesture)
      return r;
    }

    /** Where one who stands at (x, y, z) looks at time `t`, radians from north. */
    _looks(t, x, y, z) {
      const rec = this.rec, ahead = ((rec.headingDeg || 0) * Math.PI) / 180, to = this.towards, G = Rome.game; // `towards`: whom they talk to (world/bathtalk.js)
      if (rec.sits) return ahead;
      if (to) return Math.atan2(to[0] - x, z - to[2]);
      const cam = G && G.render && G.render.camera;
      if (cam && (this.company || rec.looks === 'visitors') && this._minds(t, cam, x, y, z)) return Math.atan2(cam.position.x - x, z - cam.position.z);
      if (rec.looks === 'audience') return ahead + this._glance(t);
      const other = rec.talksWith && G && G.plan && G.plan.get('characters', rec.talksWith), p = other && other.position;
      if (p && !(Array.isArray(other.route) && other.route.length) && Math.hypot(p[0] - x, p[1] - z) < settings.partner && awake(other, Rome.sky ? Rome.sky.hour : 12)) return Math.atan2(p[0] - x, z - p[1]);
      return ahead;
    }

    /** True while the player is before them and means them. */
    _minds(t, cam, x, y, z) {
      const c = cam.position, dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz);
      if (d < 0.3) return false;
      if (this.company) {
        if (d < this.company && !this.met) { this.met = true; this.until = t + settings.glance.lasts; }
        else if (d > this.company * 2) this.met = false;
        return t < this.until;
      }
      const e = cam.matrixWorld.elements, view = Math.hypot(e[8], e[10]) || 1; // the camera looks along minus its third axis
      if (d < settings.notice && Math.abs(c.y - 1.6 - y) < 1.5 && -(dx * e[8] + dz * e[10]) / (d * view) > 0.8) this.until = t + settings.minds;
      return t < this.until && d < settings.notice * 1.5;
    }

    /** How far to a side one who speaks to an audience looks at time `t`, radians: mostly not at all. */
    _glance(t) {
      const { every, lasts, far } = settings.glance, own = Rome.crowdgen.hash(this.rec.id), long = every[0] + ((own % 97) / 97) * (every[1] - every[0]);
      const n = Math.floor(t / long);
      if (t - n * long < long - lasts) return 0;
      const h = Rome.crowdgen.hash(this.rec.id + ' ' + n);
      return (h & 1 ? 1 : -1) * (far[0] + ((h >>> 4) % 97) / 97 * (far[1] - far[0]));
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
