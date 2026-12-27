/**
 * Interiors: what stands in the rooms of a building one can walk about in (benches, pools, columns, floors, lamps), and
 * who is there. The walls, vaults and doors are part of the landmark's model like any other building; the rest is a data
 * script of its own, data/interiors/<model id>.js (written by tools/models/convert.py), which is loaded with a script tag
 * when one comes near and never at the start. It is drawn as one merged mesh apart from the chunk's, built a few
 * milliseconds a frame, and taken away when one has gone. A model has an interior when it is in `MODELS`; nothing else names one.
 *
 *   { id, parts, lamps: [[x, y, z, glow, 1 for one lit after dark only]], steam: [[x, y, z, width]], air, people, water, texts, drawings }    all in the
 *   model's frame: x east, y north, z up; `people` is for world/bathers.js. Any of them may be missing.
 *   steam     wisps; those a metre wide and more stand over a hot pool, and are spread over its water
 *   air       rooms full of steam: [x0, x1, y0, y1, z0, z1, amount], 1 for a hot room, less for a warm one (render/steam.js)
 *   water     running water, as the emitters `jet` and `spray` (world/emitters.js) but with `at` [x, y, z] and `d` [x, y]
 *   texts     words on the walls: { entry, at: the middle, o: [x, y] out of the wall, w, h } (world/writing.js, `onWall`)
 *   drawings  pictures scratched into plaster: { o, pen: width of a line in m, lines: [[[x, y, z], ...]] }
 *
 * A model in `PEOPLED` has no rooms to furnish, only `people`: its file is written by the model's own build script.
 */
(function (Rome) {
  'use strict';

  const MODELS = ['MT_thermae_titi', 'K42_balneum_a', 'K42_balneum_b', 'K42_balneum_c', 'lm-0073_thermae_agrippae', 'lm-0075_thermae_neronis', 'M31_baths_of_trajan', 'K45_house_gathering',
    'lm-0015_domus_augustana_et_flavia', 'K49_popina_a', 'K49_popina_b', 'K49_popina_c', 'K70_lupanar_a', 'K70_lupanar_b', 'K70_lupanar_c', 'lm-0032_theatrum_pompei', 'lm-0146_thermae_suranae', 'lm-0005_curia_iulia', 'lm-0006_basilica_aemilia', 'lm-0007_basilica_iulia'];

  const PEOPLED = ['lm-0159_aedes_aesculapii', 'lm-0092_rostra_augusti'];

  const settings = {
    /** Metres from the building's edge at which its interior is loaded, and beyond which it is dropped. */
    load: 110,
    drop: 190,
    /** Milliseconds a frame spent on building one. */
    budget: 2.5,
  };

  const asked = new Map(); // model id -> 'loading' or 'failed'

  /** The interior's data, or null while it is not there yet (the first call asks for it). */
  function data(id) {
    const raw = Rome.data.get('interior/' + id);
    if (raw || asked.has(id)) return raw || null;
    asked.set(id, 'loading');
    const s = document.createElement('script');
    s.src = 'data/interiors/' + id + '.js';
    s.onerror = () => { asked.set(id, 'failed'); console.error('could not load ' + s.src); };
    document.head.appendChild(s);
    return null;
  }

  /** From the model's frame (x east, y north, z up) to the world, for landmark `rec` standing at height `base`: (x, y, z) => [x, y, z]. */
  function frame(rec, base) {
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), [px, pz] = rec.position;
    return (x, y, z) => [px + x * c + y * s, base + z, pz + x * s - y * c];
  }

  /** A direction (x, y) in the model's plan as one in the world, [x, z]. */
  function turned(rec, x, y) {
    const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
    return [x * c + y * s, x * s - y * c];
  }

  /** The lamps, the steam and the fountains of an interior as emitters (world/emitters.js). */
  function emitters(rec, raw, place) {
    const out = [];
    for (const [x, y, z, s, dusk] of raw.lamps || []) { const p = place(x, y, z); out.push({ t: 'lamp', x: p[0], y: p[1], z: p[2], s, day: !dusk }); } // `day`: the flames of a bath burn by day too
    const wisp = (x, y, z, w, kind) => { const p = place(x, y, z), e = Object.assign({ t: 'smoke', x: p[0], y: p[1], z: p[2], indoors: true }, Rome.emitters.PLUME[kind]); e.s *= w; out.push(e); };
    for (const [x, y, z, w] of raw.steam || []) {
      if (w < 1) wisp(x, y, z, w, 'steam');
      else {
        const [x0, x1, y0, y1] = (raw.air || []).find((b) => x > b[0] && x < b[1] && y > b[2] && y < b[3]) || [-1e4, 1e4, -1e4, 1e4], m = 1.6 * w; // m from the walls, so that none comes out through them
        for (let i = 0; i < 4; i++) wisp(Math.max(x0 + m, Math.min(x1 - m, x + w * Math.cos(i * 1.5708 + y))), Math.max(y0 + m, Math.min(y1 - m, y + w * Math.sin(i * 1.5708 + y))), z, w, 'pool');
      }
    }
    const turn = turned(rec, 1, 0), back = ([x, y, z]) => [x * turn[0] + z * turn[1], y, z * turn[0] - x * turn[1]];
    for (const [x0, x1, y0, y1, z0, z1, amount] of raw.air || []) out.push({ t: 'air', low: back(place(x0, y1, z0)), high: back(place(x1, y0, z1)), turn, amount });
    for (const w of raw.water || []) {
      const p = place(...w.at), d = w.d ? turned(rec, ...w.d) : [0, 0];
      out.push(Object.assign({}, w, { x: p[0], y: p[1], z: p[2], dx: d[0], dz: d[1] }));
    }
    return out;
  }

  let scratch = null; // the material of drawings: ink that is multiplied into the plaster, as in render/writing.js
  /** The scratched pictures of an interior as one mesh of thin strips, or null. They are finer than the centimetre a model is written to. */
  function drawings(rec, raw, place) {
    const pos = [];
    for (const g of raw.drawings || []) for (const line of g.lines) for (let i = 0; i + 1 < line.length; i++) {
      const a = place(...line[i]), b = place(...line[i + 1]), n = turned(rec, ...g.o);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (l < 1e-6) continue;
      const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], k = g.pen / 2;
      const v = [u[1] * n[1] * k, (u[2] * n[0] - u[0] * n[1]) * k, -u[1] * n[0] * k]; // across the line, in the wall
      const P = (p, s) => [p[0] + s * v[0], p[1] + s * v[1], p[2] + s * v[2]];
      pos.push(...P(a, -1), ...P(b, -1), ...P(b, 1), ...P(a, -1), ...P(b, 1), ...P(a, 1));
    }
    if (!pos.length) return null;
    scratch = scratch || new THREE.MeshBasicMaterial({
      color: Rome.palette.ink_scratch, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return new THREE.Mesh(geometry, scratch);
  }

  /** The words on the walls of an interior, for `Rome.writing.store`. */
  function texts(rec, raw, place) {
    return (raw.texts || []).map((t) => Rome.writing.onWall(t.entry, place(...t.at), turned(rec, ...t.o), t.w, t.h));
  }

  function* marked(parts) {
    for (const p of parts) {
      if (p.key === 'lampGlow') p.mark = Rome.shoplife.MARK.ember; // flames, embers and the furnace mouth
      yield p;
    }
  }

  /** The mesh of the interior of `rec`, whose data must be there, built in steps: a generator that yields as it goes and returns the mesh. */
  function* meshSteps(rec, terrain, material) {
    const raw = Rome.data.get('interior/' + rec.modelId), place = frame(rec, terrain.heightAt(rec.position[0], rec.position[1]));
    const mesh = yield* Rome.massing.interiorMeshSteps(rec, marked(Rome.models.interior(rec.modelId)), terrain, material, emitters(rec, raw, place));
    const drawn = drawings(rec, raw, place);
    if (drawn) mesh.add(drawn);
    mesh.userData.texts = texts(rec, raw, place);
    return mesh;
  }

  /** The same mesh all at once (the checks). */
  function mesh(rec, terrain, material) {
    const steps = meshSteps(rec, terrain, material);
    let r;
    do { r = steps.next(); } while (!r.done);
    return r.value;
  }

  Rome.interiors = { MODELS, settings, data, frame, turned, mesh, meshSteps, has: (id) => MODELS.includes(id),
    /** Whether a model has people of its own to be asked for (world/bathers.js). */
    peopled: (id) => PEOPLED.includes(id) };
})(window.Rome);
