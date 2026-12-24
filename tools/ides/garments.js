/** Writes the tables of src/render/garments.js and the colours they name as JSON, for blocks.py. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.env.ROME || path.resolve(__dirname, '../..');
globalThis.window = globalThis; globalThis.location = { search: '' }; globalThis.document = {};
globalThis.THREE = { DataTexture: class {} };
for (const f of ['src/rome.js', 'src/render/palette.js', 'src/render/garments.js']) vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
const G = Rome.garments, P = Rome.palette, colours = {};
for (const k of [...G.SKIN, ...G.HAIR, ...G.WOOL, ...G.FIXED, 'tunicBlue']) colours[k] = P[k];
console.log(JSON.stringify({ colours, names: G.COLOURS, fixed: G.FIXED, garments: G.GARMENTS, heads: G.HEADS }));
