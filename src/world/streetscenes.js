/**
 * Street scenes: small groups that stand in the streets by day, near the camera, beside the
 * children at play (world/play.js).
 *
 *   school   a schoolmaster with his stick and a few boys who sit on the ground with their tablets, against a wall, from early
 *            morning. After the forum paintings of the House of Julia Felix at Pompeii; Martial complains of the noise in Rome.
 *   notice   people who read a painted notice on a wall, one of them aloud: it is the very notice that is there (world/writing.js)
 *   beggar   a beggar on the ground with his dog, and mostly a woman who stops to give him something (the same paintings)
 *   wreck    a shipwrecked sailor with a painted piece of his ship on his shoulder, and one or two who listen (Persius, Martial)
 *
 * All are rows of the crowd (render/crowd.js), the dog one of the animals, so they add no draw call. Nothing is stored. A group
 * comes where nobody looks and goes the same way. Not on the Forum Romanum, nor in the rain. Grade D.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Groups at once, how near the camera they come (m), how far off they are given up, how far they are from each other, and s from one try to the next. */
    most: 2, near: [18, 95], drop: 170, apart: 40, every: 5,
    /** For each scene: the hours, how often it comes against the others, and the least half width of the street (m). */
    scenes: {
      school: { hours: [6, 13], weight: 3, half: 2.2 }, notice: { hours: [7, 18.5], weight: 3, half: 0 },
      beggar: { hours: [7, 18.5], weight: 3, half: 1.7 }, wreck: { hours: [8, 18], weight: 1.5, half: 2 },
    },
    /** Of the beggars, that somebody is giving something to. */
    alms: 0.7,
  };
  const SEAT = 0.45; // as in world/play.js: how far one who sits on the ground is let down, of a figure 1 high

  const WORDS = {
    schoolmaster: ['Schoolmaster', 'He teaches under the open sky for a few coins a month. Paintings at Pompeii show such a school in the forum, with a boy being beaten; Martial could not sleep in Rome for the noise of the schoolmasters.'],
    beggar: ['Beggar with his dog', 'A painting at Pompeii shows a woman who gives something to a beggar with a dog.'],
    'shipwrecked sailor': ['Shipwrecked sailor', 'He begs with a piece of his ship, on which the wreck is painted. Persius and Martial knew such men in the streets of Rome.'],
    'notice reader': ['Reading a notice', 'Games, houses to let and lost things were announced in paint on the walls. Many could not read, so somebody read it out.'],
  };

  /** What someone of `who` says: the lines of the `speech` records, or `lines`. */
  const voice = (who, height, lines) => ({ title: WORDS[who][0], category: 'person', tag: 'Inferred', description: WORDS[who][1], kind: 'speech', recordId: '', height, partner: '', now: () => ({ key: 'cry', urgent: false, lines: lines || Rome.speech.linesFor(who, 'cry') }) });

  /** One of `sort` (world/wardrobe.js) as a crowd row; `own`: { garment, holds, trim } in place of theirs. `scale`: height against a man. */
  function one(r, sort, scale, own) {
    const o = Rome.wardrobe.outfit(sort, r), dress = o.dress.slice(), woman = Rome.wardrobe.WOMENS.has(dress[0]);
    if (own) {
      const d = Rome.wardrobe.row(own.garment || 'tunic', 'short hair', own.holds || 'nothing', own.trim || 'none', 'dark');
      if (own.garment) dress[0] = d[0];
      dress[2] = d[2];
      dress[3] = (own.trim ? d[3] % 256 : dress[3] % 256) + 256 * (own.garment ? d[0] : dress[0]);
    }
    return { look: [o.look[0], o.look[1], (o.old ? 3 : [0, 1, 1, 2][Math.floor(r() * 4)] === 2 ? 4 : 0) + (r() < 0.3 ? 12 : 0), scale * (woman ? 0.94 : 1)], misc: [r() * 6.28, 0, 0, 0], dress };
  }

  function stays(look, pos, to, seed, sits) {
    if (sits) look.misc[3] = 8;
    const p = new Rome.errands.Resident(look, sits ? [pos[0], pos[1] - SEAT * look.look[3], pos[2]] : pos, [to], seed);
    p.keeps = true;
    if (sits) p.close = true;
    p.chatty = () => false;
    return p;
  }

  /** Where things stand: `at(u, v)` is u m along the street and v m from the wall, on the floor there, or null if it is taken or more than a kerb off the rest. `any`: only the way there. */
  function stage(footing, x, z, y, T, N) {
    return (u, v, any) => {
      const px = x + T[0] * u + N[0] * v, pz = z + T[1] * u + N[1] * v, py = Rome.crowdgen.floorAt(px, pz, y);
      return !any && (Math.abs(py - y) > 0.3 || footing.blocked(px, pz, py)) ? null : [px, py, pz];
    };
  }

  function school(r, at) {
    const t = at(1.25, 0.75), mid = at(-0.4, 0.8, true), out = []; // the master, and the middle of the class
    if (!t) return null;
    const master = stays(one(r, 'scholar', 1, { holds: 'stick' }), t, [mid[0], mid[2]], 1);
    master.voice = voice('schoolmaster', 1.8);
    out.push(master);
    for (const [u, v] of [[0.1, 0.45], [0.05, 1.15], [-0.7, 0.4], [-0.65, 1.2], [-1.4, 0.75]]) {
      const p = at(u + (r() - 0.5) * 0.12, v);
      if (p && (out.length < 4 || r() < 0.75)) out.push(stays(one(r, 'boy', 0.62 + r() * 0.12, { garment: 'tunic', holds: 'writing tablet' }), p, [t[0], t[2]], out.length, true));
    }
    const says = at(0.55, 1.55); // the one who has to stand up and say it
    if (says) out.push(stays(one(r, 'boy', 0.74, { holds: 'nothing' }), says, [t[0], t[2]], 8));
    const slave = at(-2.1, 0.5); // the slave who brought one of them
    if (slave) out.push(stays(one(r, 'house slave', 1, { holds: 'nothing' }), slave, [t[0], t[2]], 9));
    return out.length > 4 ? { people: out } : null;
  }

  function beggar(r, at) {
    const p = at(0, 0.4), front = at(0, 2.5, true);
    if (!p) return null;
    const man = stays(one(r, 'beggar', 0.98, { garment: 'loose tunic', holds: 'nothing', trim: 'patched' }), p, [front[0], front[2]], 1, true), out = [man];
    man.voice = voice('beggar', 1.4);
    const giver = r() < settings.alms && at(0.35, 1.4);
    if (giver) out.push(stays(one(r, r() < 0.5 ? 'matron' : 'townswoman', 1, { holds: 'nothing' }), giver, [p[0], p[2]], 2));
    const d = at(-0.85, 0.5), C = Rome.animalCoats;
    if (!d) return { people: out };
    const coat = [[C.tan, C.dark], [C.brown, C.dark], [C.grey, C.dark]][Math.floor(r() * 3)], own = Rome.crowdgen.rng(Math.floor(r() * 1e9));
    const dog = { kind: 'dog', look: [coat[0], coat[1], 0.8 + r() * 0.2, r() * 6.28], next: (t) => ({ seg: [d[0], d[1], d[2], t, front[0], d[1], front[2], 0], at: t + 3 + own() * 9, pose: [own() < 0.35 ? 0.9 : 0, 0, 0, 0] }) };
    return { people: out, animals: [dog] };
  }

  function wreck(r, at) {
    const p = at(0, 0.7), front = at(0, 2.6, true);
    if (!p) return null;
    const man = stays(one(r, 'labourer', 1, { garment: 'work tunic', holds: 'wreck board', trim: 'patched' }), p, [front[0], front[2]], 1), out = [man];
    man.voice = voice('shipwrecked sailor', 1.85);
    for (const [u, v, sort] of [[-0.6, 2, 'townsman'], [0.75, 1.9, r() < 0.5 ? 'boy' : 'townswoman']]) {
      const q = at(u, v);
      if (q && r() < 0.8) out.push(stays(one(r, sort, sort === 'boy' ? 0.72 : 1, { holds: 'nothing' }), q, [p[0], p[2]], out.length + 1));
    }
    return { people: out };
  }

  function notice(r, footing, t) {
    const y = Rome.crowdgen.floorAt(t.x + t.ox * 1.2, t.z + t.oz * 1.2, t.y - 1.7), at = stage(footing, t.x, t.z, y, [t.oz, -t.ox], [t.ox, t.oz]), out = [];
    if (t.y - y > 2.8 || t.y - y < 0.8) return null;
    for (const [u, v, sort] of [[-0.35, 1.15, 'merchant'], [0.4, 1.3, 'townsman'], [-1, 1.6, r() < 0.5 ? 'craftsman' : 'townswoman'], [1.05, 1.75, r() < 0.5 ? 'house slave' : 'boy']]) {
      const p = at(u, v);
      if (!p || (out.length > 1 && r() < 0.35)) continue;
      const q = stays(one(r, sort, sort === 'boy' ? 0.74 : 1, { holds: 'nothing' }), p, [t.x + (t.oz * u) / 3, t.z - (t.ox * u) / 3], out.length + 1);
      if (!out.length) q.voice = voice('notice reader', 1.85, [{ la: t.entry.la.join(' '), en: t.entry.en }]);
      out.push(q);
    }
    return out.length > 1 ? { people: out } : null;
  }

  /** A notice on a wall `near` the camera that `fits`(x, z), where nobody looks, or null. */
  function noticeNear(cam, ahead, near, r, fits) {
    const out = [];
    for (const list of Rome.writing.store.chunks.values()) for (const t of list) {
      if (t.entry.k !== 'n' || !t.entry.en) continue;
      const dx = t.x - cam.x, dz = t.z - cam.z, d = Math.hypot(dx, dz);
      if (d > near[0] && d < near[1] && dx * ahead.x + dz * ahead.z <= 0 && fits(t.x, t.z)) out.push(t);
    }
    return out.length ? out[Math.floor(r() * out.length)] : null;
  }

  const groups = new Map(); // key -> { x, z, scene }
  let nextAt = 0, count = 0;

  /** Called with the other scans of the crowd (ecs/systems/crowd.js). `ahead`: the way the camera looks. */
  function scan(plan, terrain, crowd, animals, cam, ahead, now) {
    const S = settings, footing = crowd.footing, hour = Rome.sky ? Rome.sky.hour : 12, dry = !(Rome.sky && Rome.sky.weather === 'rain');
    const open = (k) => dry && hour >= S.scenes[k].hours[0] && hour < S.scenes[k].hours[1];
    for (const [key, g] of groups) {
      const slots = crowd.byChunk.get(key) || [];
      if (Math.hypot(g.x - cam.x, g.z - cam.z) < S.drop && slots.length && (open(g.scene) || !slots.every((s) => crowd.unseen(s, now, cam, ahead)))) continue;
      crowd.dropChunk(key);
      if (animals) animals.drop(key);
      groups.delete(key);
    }
    if (groups.size >= S.most || now < nextAt || !footing || !footing.known(cam.x, cam.z)) return;
    nextAt = now + S.every;
    const scenes = Object.keys(S.scenes).filter((k) => open(k) && ![...groups.values()].some((g) => g.scene === k)); // each once
    if (!scenes.length) return;
    const r = Rome.crowdgen.rng(Rome.crowdgen.hash('scene' + ++count) + Math.floor(now));
    let x = r() * scenes.reduce((n, k) => n + S.scenes[k].weight, 0), scene = scenes[0];
    for (const k of scenes) { scene = k; x -= S.scenes[k].weight; if (x <= 0) break; }
    const bu = Rome.carts.builtUp(plan), forum = Rome.streetlife.forumTest(plan), carts = Rome.streetlife.driven(plan);
    const others = [...groups.values(), ...Rome.play.groups.values()];
    const fits = (px, pz) => footing.known(px, pz) && bu.dist(px, pz) < 5 && !forum(px, pz) && !others.some((g) => Math.hypot(g.x - px, g.z - pz) < S.apart);
    let made = null, where = null;
    if (scene === 'notice') {
      const t = noticeNear(cam, ahead, S.near, r, fits);
      if (t) { made = notice(r, footing, t); where = [t.x, t.z]; }
    } else {
      const start = Rome.rhythm.startNear(plan, cam, ahead, S.near, r, (e, i, s) => s.half >= S.scenes[scene].half && !s.flush && !carts.near(s.x, s.z, 4) && fits(s.x, s.z));
      if (start) {
        const [edge, idx] = start, s = edge.samples[idx], h = Rome.roads.heights(edge, terrain)[idx], turn = r() < 0.5 ? 1 : -1;
        for (const k of r() < 0.5 ? [1, -1] : [-1, 1]) {
          const x0 = s.x + s.nx * s.half * k, z0 = s.z + s.nz * s.half * k, at = stage(footing, x0, z0, Rome.crowdgen.floorAt(x0 - s.nx * 0.5 * k, z0 - s.nz * 0.5 * k, h), [s.tx * turn, s.tz * turn], [-s.nx * k, -s.nz * k]);
          if ((made = (scene === 'school' ? school : scene === 'beggar' ? beggar : wreck)(r, at))) { where = [x0, z0]; break; }
        }
      }
    }
    if (!made) return;
    const key = 'scene:' + count;
    groups.set(key, { x: where[0], z: where[1], scene });
    crowd.reserve(key);
    for (const p of made.people) if (!crowd.add(key, p, now)) break;
    if (animals && made.animals) animals.add(key, made.animals, now);
  }

  Rome.streetscenes = { settings, scan, groups };
})(window.Rome);
