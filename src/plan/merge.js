/**
 * Merging plan data: saving keeps what the person edited and what others wrote to the same file meanwhile. Used by
 * the browser when it writes into the project folder itself (src/editor/files.js) and by tools/serve.js.
 *
 * `three(base, mine, current)` takes the records as the page loaded them, as they are in the page now, and as they are
 * in the file now. A record the person did not touch is taken from the file. One the person changed is merged field by
 * field: only the fields that were changed here replace those in the file. If both sides changed the same field, the
 * person's stands and it is listed in `clashes`. A new record whose id was given to another in the meantime gets the
 * next free id, listed in `renamed`. Returns { value, clashes: [{ id, title, what }], renamed: { old: new } }.
 */
(function (Rome) {
  'use strict';

  /** JSON with the keys in order, so that two records written in a different order compare as the same. */
  function text(v) {
    if (Array.isArray(v)) return '[' + v.map(text).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + text(v[k])).join(',') + '}';
    return v === undefined ? '' : JSON.stringify(v);
  }
  const same = (a, b) => text(a) === text(b);
  const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

  /** Object `current` with the fields that differ between `base` and `mine` put in; `hit(key)` for those the file changed too. */
  function fields(base, mine, current, hit) {
    const out = copy(current);
    for (const k of new Set(Object.keys(base).concat(Object.keys(mine)))) {
      if (same(base[k], mine[k])) continue;
      if (!same(current[k], base[k]) && !same(current[k], mine[k])) hit(k);
      if (mine[k] === undefined) delete out[k]; else out[k] = copy(mine[k]);
    }
    return out;
  }

  function nextFree(id, taken) {
    const m = /^(.*?)(\d+)$/.exec(id) || [id, id + '-', '0'];
    let n = parseInt(m[2], 10), next;
    do next = m[1] + String(++n).padStart(m[2].length, '0'); while (taken.has(next));
    return next;
  }

  function three(base, mine, current) {
    const clashes = [], renamed = {};
    if (!Array.isArray(mine)) {
      if (!base || !mine || !current) return { value: copy(mine), clashes, renamed };
      const value = fields(base, mine, current, (k) => clashes.push({ id: k, title: k, what: 'changed on both sides' }));
      return { value, clashes, renamed };
    }
    // By id; the second record that carries the same id by mistake is kept apart as `id#2`, so that neither is lost.
    const byId = (list) => {
      const map = new Map();
      for (const r of list || []) {
        let key = r.id;
        for (let n = 2; map.has(key); n++) key = r.id + '#' + n;
        map.set(key, r);
      }
      return map;
    };
    const b = byId(base), m = byId(mine), c = byId(current);
    const title = (r) => r.name || r.title || r.label || r.id;
    const result = new Map(Array.from(c, ([id, r]) => [id, copy(r)]));
    const taken = new Set([...b.keys(), ...m.keys(), ...c.keys()]);
    for (const [id, was] of b) {
      if (m.has(id) || !c.has(id)) continue;
      if (!same(c.get(id), was)) clashes.push({ id, title: title(was), what: 'deleted here, changed in the file' });
      result.delete(id);
    }
    for (const [id, now] of m) {
      const was = b.get(id), there = c.get(id);
      if (was && same(was, now)) continue; // not touched here: whatever the file has, or that it has gone
      if (!was) {
        if (!there) result.set(id, copy(now));
        else if (!same(there, now)) {
          const next = nextFree(id, taken);
          taken.add(next);
          renamed[id] = next;
          result.set(next, Object.assign(copy(now), { id: next }));
        }
      } else if (!there) {
        clashes.push({ id, title: title(now), what: 'changed here, deleted in the file' });
        result.set(id, copy(now));
      } else {
        const both = [];
        result.set(id, fields(was, now, there, (k) => both.push(k)));
        if (both.length) clashes.push({ id, title: title(now), what: both.join(', ') + ' changed on both sides' });
      }
    }
    return { value: Array.from(result.values()), clashes, renamed };
  }

  /**
   * What a page changed in one file, small enough to carry as a file of its own: { base, mine } with only the records
   * that differ, for `three` later. Records that share their id with a changed one come along, so that they are told apart.
   */
  function changes(base, mine) {
    if (!Array.isArray(mine)) return { base: copy(base), mine: copy(mine) };
    const texts = (list) => {
      const map = new Map();
      for (const r of list || []) map.set(r.id, (map.get(r.id) || '') + text(r) + '\n');
      return map;
    };
    const b = texts(base), m = texts(mine);
    const touched = (r) => b.get(r.id) !== m.get(r.id);
    return { base: copy((base || []).filter(touched)), mine: copy(mine.filter(touched)) };
  }

  /** The value in the text of a data/city file: run as the game does, with a `Rome` that only takes the data. */
  function read(source) {
    let value;
    new Function('Rome', source)({ data: { define: (name, v) => { value = v; } } });
    return copy(value);
  }

  Rome.merge = { three, changes, read, same };
})(window.Rome);
