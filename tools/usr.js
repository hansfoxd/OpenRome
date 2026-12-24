/**
 * Takes the edits a person saved as downloads into the plan. Used by tools/serve.js when it starts and when the page is
 * loaded; needs nothing from the person but to put the file into usr/. Two kinds of file are taken, oldest first:
 *
 *  - rome-edits-<time>.json, the download of the game and of editor.html: what was changed, and what it was changed from
 *    (src/editor/files.js). Merged as Save does, so it does not matter how old it is: what others wrote since stays, and
 *    where both sides changed the same field the person's stands, with a copy of the file before it in tmp/edit-backup/.
 *  - <name>.js, a whole plan file such as streets.js or "streets (1).js". It does not say what was changed in it. If
 *    data/city/<name>.js was written later it is skipped and stays where it is; else its records are put in, records that
 *    only the project has are kept, and the file before it goes to tmp/edit-backup/.
 *
 * What is taken moves to usr/imported/, so nothing is applied twice; what is refused or skipped stays and is named again
 * the next time. usr/imported/ids.json remembers the new ids that records were given, for later downloads of the same page.
 */
'use strict';
const fs = require('fs');
const path = require('path');

/**
 * `io`: { root, Rome, planFile(name), parsePlan(name, text), check(name, value), backup(name, file), write([[name, file, text]]) }.
 * Returns { lines, names }: what to tell the person, and the plan files that were written.
 */
module.exports = function takeEdits(io) {
  const { root, Rome } = io;
  const dir = path.join(root, 'usr'), done = path.join(dir, 'imported'), idFile = path.join(done, 'ids.json');
  const lines = [], names = new Set();
  let list = [];
  try {
    list = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && /\.(json|js)$/i.test(e.name));
  } catch (err) {
    return { lines, names: [] }; // no usr folder
  }
  if (!list.length) return { lines, names: [] };
  let ids = {};
  try { ids = JSON.parse(fs.readFileSync(idFile, 'utf8')); } catch (err) { /* none yet */ }

  const readFile = (name) => {
    const file = path.join(dir, name), at = fs.statSync(file).mtimeMs, text = fs.readFileSync(file, 'utf8');
    if (/\.js$/i.test(name)) return { name, at, text };
    const json = JSON.parse(text);
    if (!json || json.rome !== 'edits' || !json.files || typeof json.files !== 'object') throw new Error('not a file of edits');
    return { name, at: Date.parse(json.saved) || at, json };
  };
  const files = [];
  for (const e of list) {
    try { files.push(readFile(e.name)); } catch (err) { lines.push('Not taken from usr/' + e.name + ': ' + err.message + '.'); }
  }
  files.sort((a, b) => a.at - b.at);

  for (const f of files) {
    try {
      const writes = [], said = [], keep = [];
      if (f.json) {
        const mine = (ids[f.json.page] = ids[f.json.page] || {});
        for (const [name, part] of Object.entries(f.json.files)) {
          const file = io.planFile(name);
          if (!part || typeof part !== 'object' || part.mine === undefined) throw new Error('no changes given for ' + name);
          const known = mine[name] || {};
          for (const side of [part.base, part.mine]) if (Array.isArray(side)) for (const r of side) if (r && known[r.id]) r.id = known[r.id];
          io.check(name, part.mine);
          const out = Rome.merge.three(part.base, part.mine, Rome.merge.read(fs.readFileSync(file, 'utf8')));
          io.check(name, out.value);
          if (out.clashes.length) {
            keep.push([name, file]);
            said.push(name + ': your version was kept for ' + out.clashes.map((c) => c.title + ' (' + c.what + ')').join('; '));
          }
          mine[name] = Object.assign(known, out.renamed);
          writes.push([name, file, Rome.schema.serialize(name, out.value)]);
        }
      } else {
        const name = f.name.replace(/( \(\d+\))?\.js$/i, ''), file = io.planFile(name), value = io.parsePlan(name, f.text);
        io.check(name, value);
        if (fs.statSync(file).mtimeMs > f.at) {
          lines.push('Skipped usr/' + f.name + ': data/city/' + name + '.js was written later. Delete the file, or save from the game again.');
          continue;
        }
        const now = Rome.merge.read(fs.readFileSync(file, 'utf8'));
        let next = value;
        if (Array.isArray(value)) {
          const given = new Set(value.map((r) => r.id)), only = now.filter((r) => !given.has(r.id));
          if (only.length) said.push(name + ': ' + only.length + ' records that this file does not have were kept');
          next = value.concat(only);
        }
        keep.push([name, file]);
        writes.push([name, file, Rome.schema.serialize(name, next)]);
      }
      for (const [name, file] of keep) said.push('the ' + name + '.js before it is ' + io.backup(name, file));
      io.write(writes);
      for (const [name] of writes) names.add(name);
      fs.mkdirSync(done, { recursive: true });
      fs.writeFileSync(idFile, JSON.stringify(ids));
      let to = path.join(done, f.name);
      if (fs.existsSync(to)) to = path.join(done, Date.now().toString(36) + '-' + f.name);
      fs.renameSync(path.join(dir, f.name), to);
      lines.push('Took usr/' + f.name + ' into ' + writes.map((w) => w[0]).join(', ') + '.' + (said.length ? ' ' + said.join('. ') + '.' : ''));
    } catch (err) {
      lines.push('Not taken from usr/' + f.name + ': ' + err.message + '.');
    }
  }
  return { lines, names: Array.from(names) };
};
