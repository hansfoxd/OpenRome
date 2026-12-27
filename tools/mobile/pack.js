#!/usr/bin/env node
/**
 * Packs the finished city for the phone page (mobile/index.html). Run it again when the city has changed:
 *
 *     node tools/mobile/pack.js            writes mobile/data/, all of it, in some minutes
 *
 * A phone has not the memory to build the city as the game does. So this opens the game in browsers that nobody sees, lets the
 * game's own generators build every piece of the city at every level of detail (src/render/lod.js), and writes what they made,
 * by tiles of SIDE by SIDE chunks; the page loads those round the camera. It needs a browser and playwright, so it runs where
 * those are: `CHROME` names the browser if playwright does not find one, `JOBS` how many work at a time (3).
 *
 * What it writes are scripts that call `window.romePart(name, text)`, as the page opens from disk too, like the game. The text
 * is base64 of deflated bytes: the length of a header, the header (JSON: where everything is), and the arrays it points at.
 * Every array is laid out so that it deflates well: byte by byte, and what was there a moment ago as how long ago (gather.js).
 *     index.js        the tiles with their boxes and triangles, and which file holds which part
 *     shared.js       light, names, heights, what lies on the ground, water, the map: gather.js
 *     n<..>.js        some tiles in full, m<..>.js in less detail, f<..>.js as shells; g<n>.js the bare ground;
 *                     l<..>.js the people and their ways, smoke, fountains, lamps, shops and doors
 *     i<n>.js         the furniture of a building, props.js the things set down by hand, doors and windows, tours.js what the tours add
 */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), cp = require('child_process'), { promisify } = require('util');
const { pathToFileURL } = require('url');
const deflate = promisify(zlib.deflateRaw);
const ROOT = path.resolve(__dirname, '../..'), OUT = path.join(ROOT, 'mobile/data'), JOBS = +process.env.JOBS || 3;
const SIDE = 2; // chunks to the side of a tile
const GROUP = { near: 2, mid: 3, far: 6, life: 6 }; // tiles to the side of what one file holds: small enough to come quickly, and not thousands of files
const GROUNDS = 16; // pieces of ground in a file
let pw;
try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }

async function open() {
  const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--js-flags=--max-old-space-size=8000'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
  page.on('pageerror', (e) => console.log('ERROR in the game: ' + e.message));
  page.setDefaultTimeout(600000);
  await page.goto(pathToFileURL(path.join(ROOT, 'index.html')) + '?area=0&nocrowd&noboats&nosound&nolivedin&nopost&notiles');
  await page.evaluate(() => {
    Rome.RenderContext.prototype.render = function () {}; // nobody looks, so nothing is drawn
    const set = Rome.textures.setCover;
    Rome.textures.setCover = (map) => { if (map) window.laidGround = map; set(map); };
  });
  await page.waitForFunction(() => window.Rome && Rome.game && Rome.game._last > 0, null, { polling: 300 });
  await page.addScriptTag({ path: path.join(__dirname, 'gather.js') });
  return { browser, page, tiles: await page.evaluate((side) => { window.packer = window.makePacker(side); return packer.tiles; }, SIDE) };
}

const bytesOf = (text) => Buffer.concat(text.split('|').map((t) => Buffer.from(t, 'base64')));

/** The call that hands one part to the page. */
async function part(name, head, bytes) {
  const json = Buffer.from(JSON.stringify(head)), length = Buffer.alloc(4);
  length.writeUInt32LE(json.length);
  const packed = await deflate(Buffer.concat([length, json, bytes]), { level: 9 });
  return { text: "window.romePart('" + name + "','" + packed.toString('base64') + "');\n", size: packed.length };
}

const GLARE = 2.2; // the light that white stands for in the picture of the city from above
/**
 * The city from straight above, lit by the sun of the page, for what is too far away to be drawn piece by piece: the colours
 * `paint` with the slope of the heights `high`, and the shadows they cast on each other.
 */
function sunlit(high, paint, { map: { W, H, cell }, light }) {
  const out = Buffer.alloc(paint.length), [sx, sy, sz] = light.dir, flat = Math.hypot(sx, sz), at = (i, j) => high[Math.max(0, Math.min(H - 1, j)) * W + Math.max(0, Math.min(W - 1, i))];
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i, y = high[k], slope = (d) => Math.max(-0.7, Math.min(0.7, d / (2 * cell))), nx = -slope(at(i + 1, j) - at(i - 1, j)), nz = -slope(at(i, j + 1) - at(i, j - 1)), l = Math.hypot(nx, 1, nz);
      let open = 1;
      for (let s = 1; s < 14 && open; s++) if (at(Math.round(i + (sx / flat) * s), Math.round(j + (sz / flat) * s)) > y + 1 + (s * cell * sy) / flat) open = 0;
      const sun = open * Math.max(0, (nx * sx + sy + nz * sz) / l), up = 0.5 + 0.5 / l;
      for (let c = 0; c < 3; c++) {
        const own = (paint[k * 3 + c] / 255) ** 2, lit = own * (light.sun[c] * sun + light.grd[c] * (1 - up) + light.sky[c] * up) * 0.3183;
        out[k * 3 + c] = Math.min(255, Math.round(Math.sqrt(lit / GLARE) * 255));
      }
    }
  }
  return out;
}

(async () => {
  const began = Date.now(), seconds = () => Math.round((Date.now() - began) / 1000);
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (/^([nmfgli][-\d_]*|index|shared|props|tours)\.js$/.test(f)) fs.unlinkSync(path.join(OUT, f)); // of the last run
  const index = { group: Object.assign({ ground: GROUNDS }, GROUP), tiles: {}, ground: {}, life: {}, rooms: {} }, total = { near: 0, mid: 0, far: 0, life: 0, ground: 0, shared: 0, things: 0 };
  let files = 0;
  const write = async (file, list, kind) => {
    const parts = await Promise.all(list.map(([name, head, text]) => part(name, head, bytesOf(text))));
    fs.writeFileSync(path.join(OUT, file + '.js'), parts.map((p) => p.text).join(''));
    for (const p of parts) total[kind] += p.size;
    files++;
  };

  let units = null, done = 0;
  const grids = [], doors = []; // of the houses
  let last = null; // the page that is kept open to the end
  async function work(first) {
    const { browser, page, tiles } = await open();
    if (!units) {
      const by = new Map(), G = GROUP.far;
      for (const key of tiles) { const [c, r] = key.split(',').map(Number), k = Math.floor(c / G) + '_' + Math.floor(r / G); if (!by.has(k)) by.set(k, []); by.get(k).push(key); }
      units = Array.from(by.values()).sort((a, b) => a.length - b.length); // the largest is taken first
    }
    if (first) {
      const { head, text, ground } = await page.evaluate(() => packer.shared());
      const pieces = ground.map((g, i) => ['g' + i, g.head, g.text]);
      pieces.forEach(([name, head]) => { index.ground[name] = [head.min, head.max, head.m / 3]; });
      for (let i = 0; i < pieces.length; i += GROUNDS) await write('g' + i / GROUNDS, pieces.slice(i, i + GROUNDS), 'ground');
      grids.push({ shared: { head, text } });
    }
    while (units.length) {
      const keys = units.pop(), sets = new Map(); // file -> its parts
      for (const key of keys) {
        const [c, r] = key.split(',').map(Number), entry = {}, name = c + '_' + r;
        for (const level of ['near', 'mid', 'far']) {
          const got = await page.evaluate(([k, l]) => packer.tile(k, l), [key, level]);
          if (!got) continue;
          const put = (kind, head, text) => {
            const G = GROUP[kind], file = kind[0] + Math.floor(c / G) + '_' + Math.floor(r / G);
            if (!sets.has(file)) sets.set(file, { level: kind, list: [] });
            sets.get(file).list.push([kind[0] + name, head, text]);
          };
          if (got.life) { for (const p of got.life.head.parts) doors.push(...p.doors); index.life[name] = got.life.head.o; put('life', got.life.head, got.life.text); }
          if (!got.head) continue;
          entry[level] = Math.round(got.head.m / 3);
          entry.min = got.head.min.map((v, k) => Math.min(v, entry.min ? entry.min[k] : v));
          entry.max = got.head.max.map((v, k) => Math.max(v, entry.max ? entry.max[k] : v));
          put(level, got.head, got.text);
        }
        if (entry.min) index.tiles[name] = [entry.min, entry.max, entry.near || 0, entry.mid || 0, entry.far || 0];
      }
      for (const [file, { level, list }] of sets) await write(file, list, level);
      done++;
      if (done % 10 === 0) console.log(done + ' of ' + (done + units.length) + ' done, ' + seconds() + ' s');
    }
    grids.push({ seen: await page.evaluate(() => packer.seen()) });
    if (first) last = page; else await browser.close();
  }
  const jobs = [work(true)];
  await new Promise((res) => { const t = setInterval(() => { if (units) { clearInterval(t); res(); } }, 200); });
  for (let i = 1; i < JOBS; i++) jobs.push(work(false));
  await Promise.all(jobs);

  // The highest surface over every square of the map, and whose it is: the highest that any of the browsers saw.
  let high = null, whose = null, paint = null, sure = null, sorts = null;
  const houses = []; // the ordinary buildings that something is written about, as rows of the names: each browser numbered those it met
  for (const { seen } of grids) {
    if (!seen) continue;
    const b = Buffer.from(seen.high, 'base64'), h = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), w = Buffer.from(seen.whose, 'base64'), p = Buffer.from(seen.paint, 'base64'), g = Buffer.from(seen.sure, 'base64'), s = Buffer.from(seen.sorts, 'base64');
    const number = seen.houses.map((house) => { if (!house) return 0; const at = houses.findIndex((o) => o[0] === house[0]); return (at < 0 ? houses.push([house[0], '', '', null, house[1], 'D']) - 1 : at) + 1; });
    for (let i = 0; i < s.length; i++) s[i] = number[s[i]];
    if (!high) { high = h; whose = w; paint = p; sure = g; sorts = s; continue; }
    for (let i = 0; i < h.length; i++) if (h[i] > high[i]) { high[i] = h[i]; whose[i] = w[i]; sure[i] = g[i]; sorts[i] = s[i]; p.copy(paint, i * 3, i * 3, i * 3 + 3); }
  }
  const { head, text } = grids.find((g) => g.shared).shared, own = bytesOf(text), tall = Buffer.alloc(high.length);
  high.forEach((v, i) => { tall[i] = Math.max(0, Math.min(255, Math.ceil(v / head.map.step))); });
  const picture = Buffer.from(await last.evaluate((rgb) => packer.photo(rgb), sunlit(high, paint, head).toString('base64')), 'base64');
  const things = async (name, run, arg) => { const got = await last.evaluate(run, arg); await write(name, [[name, got.head, got.text]], 'things'); };
  await things('props', (list) => packer.props(list), doors);
  await things('tours', () => packer.tours());
  for (const [i, id] of (await last.evaluate(() => packer.rooms)).entries()) {
    const { head, text } = await last.evaluate((r) => packer.room(r), id);
    index.rooms['i' + i] = [head.min, head.max, head.m / 3];
    await write('i' + i, [['i' + i, head, text]], 'things');
  }
  await last.context().browser().close();
  head.map.h = own.length;
  head.map.o = own.length + tall.length;
  // The grades for the view from afar: a byte for four squares, that of the highest of them.
  const { W, H } = head.map, w = W >> 1, h = H >> 1, coarse = Buffer.alloc(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) coarse[j * w + i] = sure[[0, 1, W, W + 1].map((d) => j * 2 * W + i * 2 + d).reduce((a, b) => (high[b] > high[a] ? b : a))];
  head.sorts = own.length + tall.length + whose.length;
  head.houses = head.names.length - 1; // these come after the landmarks: the number of a sort goes on from here
  head.names.push(...houses);
  head.sure = [head.sorts + sorts.length, w, h];
  head.photo = [head.sure[0] + coarse.length, picture.length, GLARE];
  const shared = await part('shared', head, Buffer.concat([own, tall, whose, sorts, coarse, picture]));
  fs.writeFileSync(path.join(OUT, 'shared.js'), shared.text);
  total.shared = shared.size;
  fs.writeFileSync(path.join(OUT, 'index.js'), '/** Written by tools/mobile/pack.js. */\nwindow.ROME_TILES = ' + JSON.stringify(index) + ';\n');
  console.log(Object.keys(index.tiles).length + ' tiles in ' + (files + 2) + ' files, MB: ' + Object.entries(total).map(([k, v]) => k + ' ' + (v / 1e6).toFixed(1)).join(', ') + '; ' + seconds() + ' s');
})().catch((e) => { console.error(e); process.exit(1); });
