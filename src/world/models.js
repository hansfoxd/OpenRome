/**
 * Models: the data scripts written by tools/models/convert.py from the
 * Blender .glb files (data/models/*.js). `Rome.models.get(id)` returns a
 * model's parts decoded once into typed arrays, or null if no such model was
 * loaded: { L0: [{ key, room, positions: Float32Array (metres), indices, ao }], ... }; `room` marks the faces inside a hall.
 * Colours are not stored in a model; `key` names the palette entry.
 */
(function (Rome) {
  'use strict';

  const cache = new Map();
  const TILED = new Set(['M13b_temple_of_venus_and_roma', 'lm-0026_templum_divi_claudii']); // their tiled roofs are modelled in plain terracotta, which is on nothing else

  const MONUMENT = /^(lm-|M)/; // painted marble (world/polychromy.js) is for monuments, not for the kits

  function bytes(b64) {
    const s = atob(b64);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out.buffer;
  }

  function decode(entry) {
    const cm = new Int16Array(bytes(entry.positions));
    const positions = new Float32Array(cm.length);
    for (let i = 0; i < cm.length; i++) positions[i] = cm[i] / 100;
    return {
      key: entry.key, room: !!entry.room, positions, indices: new Uint16Array(bytes(entry.indices)),
      ao: entry.ao ? new Uint8Array(bytes(entry.ao)) : null, // one per index: how open that corner is, 0 to 255
    };
  }

  function get(id) {
    if (!id) return null;
    if (cache.has(id)) return cache.get(id);
    const raw = Rome.data.get('model/' + id);
    let model = null;
    if (raw) {
      model = {};
      for (const part in raw.parts) model[part] = raw.parts[part].map(decode);
      if (TILED.has(id)) for (const part in model) for (const e of model[part]) if (e.key === 'terracotta') e.key = 'tile';
      if (model.L0 && Rome.doors) model.L0 = Rome.doors.strip(id, model.L0); // its doors swing (world/doors.js)
      if (MONUMENT.test(id) && Rome.polychromy) Rome.polychromy.paint(id, model);
    }
    cache.set(id, model);
    return model;
  }

  /** One part of a model, not kept unless the game uses the model already: for a picture of it (render/previews.js). Null if there is none. */
  function part(id, name) {
    const known = cache.get(id), raw = known ? null : Rome.data.get('model/' + id);
    if (known) return known[name] || null;
    return raw && raw.parts[name] ? raw.parts[name].map(decode) : null;
  }

  /** The parts of what stands in a building's rooms (data/interiors, loaded on demand by world/interiors.js), each decoded as it is asked for and not kept. */
  function* interior(id) {
    const raw = Rome.data.get('interior/' + id);
    if (raw) for (const entry of raw.parts) yield* Rome.polychromy ? Rome.polychromy.statues(id, [decode(entry)]) : [decode(entry)];
  }

  /** The ids of all models that can be placed, in order: those with a body (`L0`). */
  function names() {
    return Rome.data.names().filter((n) => n.startsWith('model/') && (Rome.data.get(n).parts || {}).L0).map((n) => n.slice(6)).sort();
  }

  Rome.models = { get, part, interior, names };
})(window.Rome);
