#!/usr/bin/env node
/*
 * Optional local server for editing: serves the project folder and lets the
 * editor (editor.html) and the in-game road and building edit write plan data
 * straight into data/city/, and commit it.
 *
 *   node tools/serve.js [port] [--open]     --open also opens the game in the browser (start.sh does this)
 *
 * When it starts, and when a page is loaded, it takes the downloads it finds in usr/ into the plan (tools/usr.js).
 *
 * The game still opens from disk with no server (index.html); this only adds
 * Save and Commit without the browser's folder picker. No npm, no packages.
 *
 * Local only: listens on 127.0.0.1, refuses other Host headers (DNS rebinding)
 * and other origins, writes only data/city/<existing name>.js, and commits only
 * those files through tools/commit.sh.
 *
 *   GET  /api/ping    -> { ok: true, imported: { lines, names } }   what was taken from usr/ since the last ping
 *   POST /api/save    { files: { streets: "<js text>" }, base: { streets: [...] } }
 *                     merges what the page changed (files against base, the file as the page loaded it) into
 *                     data/city/streets.js as it is now, so that a save never undoes what others wrote meanwhile
 *                     (src/plan/merge.js). Answers with the clashes and new ids. When both sides changed the
 *                     same thing the page's stands, and the file as it was is kept in tmp/edit-backup/.
 *                     After a change that the ground or the housing depends on, tools/ground.js works the ground out again
 *                     (data/city/terrain.js), tools/plots.js brings data/city/plots.js up to date, and tools/districts.js
 *                     the saved districts (data/city/district-….js).
 *   POST /api/commit  { names: ["streets"], message: "..." }    commits those files
 *   POST /api/log     { what, where, ... }    an error in the game (src/report.js), added to tmp/game-errors.txt
 *
 * What goes wrong in the server itself is added to the same file.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawn, spawnSync } = require('child_process');
const takeEdits = require('./usr.js');

const ROOT = path.resolve(__dirname, '..');
const CITY = path.join(ROOT, 'data', 'city');
const ARGS = process.argv.slice(2);
const PORT = parseInt(ARGS.find((a) => /^\d+$/.test(a)) || process.env.PORT || '8765', 10);
const HOST = '127.0.0.1';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.webm': 'video/webm',
  '.glb': 'model/gltf-binary', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain; charset=utf-8',
};

// The game's own schema and merge, run apart from this file's globals.
const Rome = (() => {
  const ctx = vm.createContext({ console });
  ctx.window = ctx;
  for (const f of ['src/rome.js', 'src/geo/geometry.js', 'src/plan/schema.js', 'src/plan/merge.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  return ctx.Rome;
})();

function send(res, code, body, type) {
  res.writeHead(code, { 'Content-Type': type || 'application/json', 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const LOG = path.join(ROOT, 'tmp', 'game-errors.txt'), LOG_MOST = 1024 * 1024; // bytes; then it starts anew, and the one before is kept as .old

/** Adds one error to the log: the fields of `entry`, a line each. A log that cannot be written stops nothing. */
function logError(from, entry) {
  try {
    fs.mkdirSync(path.dirname(LOG), { recursive: true });
    if (fs.existsSync(LOG) && fs.statSync(LOG).size > LOG_MOST) fs.renameSync(LOG, LOG + '.old');
    const lines = Object.entries(entry).slice(0, 20).map(([k, v]) => '  ' + String(k).slice(0, 30) + ': ' + String(v).slice(0, 3000).replace(/\r?\n/g, '\n    '));
    fs.appendFileSync(LOG, new Date().toISOString() + '  ' + from + '\n' + lines.join('\n') + '\n\n');
  } catch (err) {
    console.log('The error log could not be written: ' + err.message);
  }
}

process.on('uncaughtException', (err) => {
  logError('server, stopped', { what: err.message || err, stack: err.stack || '' });
  console.error(err);
  process.exit(1);
});

function hostOk(req) {
  return req.headers.host === HOST + ':' + PORT || req.headers.host === 'localhost:' + PORT;
}

function planFile(name) {
  if (typeof name !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(name)) throw new Error('Bad file name: ' + name);
  const file = path.join(CITY, name + '.js');
  if (!fs.existsSync(file)) throw new Error('data/city/' + name + '.js does not exist');
  return file;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 64 * 1024 * 1024) { reject(new Error('Request too large')); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (err) { reject(new Error('Bad JSON')); }
    });
    req.on('error', reject);
  });
}

/** The value in the text of a plan file as the editor writes it: strict JSON inside `Rome.data.define`. */
function parsePlan(name, text) {
  const head = 'Rome.data.define(' + JSON.stringify(name) + ',';
  if (typeof text !== 'string' || !text.startsWith(head)) throw new Error('data/city/' + name + '.js: not plan data');
  return JSON.parse(text.slice(head.length).trim().replace(/\);$/, ''));
}

/** Throws unless `value` can be the content of plan file `name`: records with an id for a kind, an object for the rest. */
function check(name, value) {
  if (!Rome.schema.KINDS[name]) {
    if (!value || typeof value !== 'object') throw new Error(name + ': not plan data');
  } else if (!Array.isArray(value) || !value.every((r) => r && typeof r === 'object' && typeof r.id === 'string' && r.id)) {
    throw new Error(name + ': not a list of records with ids');
  }
}

/** Keeps the file as it is now in tmp/edit-backup/; returns where, from the project folder. */
function backup(name, file) {
  const rel = path.join('tmp', 'edit-backup', name + '-' + new Date().toISOString().replace(/[:.]/g, '-') + '.js');
  fs.mkdirSync(path.join(ROOT, 'tmp', 'edit-backup'), { recursive: true });
  fs.copyFileSync(file, path.join(ROOT, rel));
  return rel;
}

function save(body) {
  const files = body && body.files;
  if (!files || typeof files !== 'object') throw new Error('No files given');
  const plan = [], merged = {};
  for (const name of Object.keys(files)) {
    const file = planFile(name);
    const mine = parsePlan(name, files[name]);
    check(name, mine);
    const was = fs.readFileSync(file, 'utf8');
    if (!body.base || body.base[name] === undefined) {
      // A page from before the merge does not say what it changed: written as it is, with a copy of what it replaces.
      merged[name] = { clashes: [], renamed: {}, backup: backup(name, file) };
      console.log('Saved ' + name + '.js from an old page as a whole; the file before it is ' + merged[name].backup);
      plan.push([name, file, files[name]]);
      continue;
    }
    const out = Rome.merge.three(body.base[name], mine, Rome.merge.read(was));
    merged[name] = { clashes: out.clashes, renamed: out.renamed };
    if (out.clashes.length) merged[name].backup = backup(name, file);
    plan.push([name, file, Rome.schema.serialize(name, out.value)]);
  }
  return { ok: true, written: write(plan), merged };
}

/** Writes [[name, file, text]], each replaced in one step. */
function write(plan) {
  fs.mkdirSync(path.join(ROOT, 'tmp'), { recursive: true });
  const written = [];
  for (const [name, file, text] of plan) {
    const tmp = path.join(ROOT, 'tmp', '.save-' + process.pid + '-' + name + '.js');
    fs.writeFileSync(tmp, text);
    fs.renameSync(tmp, file); // replaces in place; nothing is deleted
    written.push(name);
  }
  return written;
}

/** The kinds of record that the housing is laid out in and between. */
const LAID_ROUND = new Set(['neighbourhoods', 'regions', 'streets', 'landmarks', 'footprints', 'waters', 'aqueducts', 'walls', 'gates', 'terrain', 'groundshape']);
let laying = null, again = false; // tools/ground.js, tools/plots.js or tools/districts.js at work, and whether something was saved meanwhile

/** Saves the ground, the lanes and the houses again (data/city/terrain.js, plots.js, then the saved districts) after a change to one of `names`, in a process of its own. */
function keepPlots(names) {
  if (!names.some((n) => LAID_ROUND.has(n))) return;
  if (laying) { again = true; return; }
  const run = (tool, then, ...args) => {
    laying = spawn(process.execPath, [path.join(ROOT, 'tools', tool), ...args], { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'] });
    laying.on('error', () => then(false)).on('exit', (code) => then(code === 0));
  };
  const done = (ok) => {
    if (!laying) return;
    laying = null;
    if (!ok) console.log('The ground and the houses were not saved again. Run: node tools/ground.js --write, then node tools/plots.js, then node tools/districts.js');
    if (again) { again = false; keepPlots(['neighbourhoods']); }
  };
  run('ground.js', (ok) => (ok ? run('plots.js', (laid) => (laid ? run('districts.js', done) : done(false))) : done(false)), '--write');
}

/** What was taken from usr/ and not yet told to a page. */
const news = { lines: [], names: [] };

function takeUsr() {
  const out = takeEdits({ root: ROOT, Rome, planFile, parsePlan, check, backup, write });
  for (const line of out.lines) if (!news.lines.includes(line)) { console.log(line); news.lines.push(line); }
  news.names.push(...out.names);
  keepPlots(out.names);
}

function git(args) {
  return spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
}

function commit(body) {
  const names = body && body.names;
  if (!Array.isArray(names) || !names.length) throw new Error('No files to commit');
  const paths = names.map((n) => 'data/city/' + path.basename(planFile(n)));
  if (names.some((n) => LAID_ROUND.has(n)) && !names.includes('plots') && fs.existsSync(path.join(CITY, 'plots.js'))) paths.push('data/city/terrain.js', 'data/city/plots.js', ...fs.readdirSync(CITY).filter((f) => /^district-.*\.js$/.test(f)).map((f) => 'data/city/' + f));
  const status = git(['status', '--porcelain', '--'].concat(paths));
  if (status.status !== 0) throw new Error('git status failed: ' + status.stderr);
  if (!status.stdout.trim()) return { ok: true, committed: false, message: 'Nothing changed in ' + paths.join(', ') + '.' };
  let message = typeof body.message === 'string' ? body.message.trim().split('\n')[0] : '';
  if (!message) message = 'Update plan data: ' + names.join(', ');
  message = message.slice(0, 72);
  const r = spawnSync('bash', [path.join(ROOT, 'tools', 'commit.sh'), message].concat(paths), { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error((r.stderr || r.stdout || 'commit failed').trim());
  return { ok: true, committed: true, message: (r.stdout || '').trim().split('\n').pop() };
}

function serveStatic(req, res) {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.resolve(ROOT, '.' + rel);
  const inside = file === ROOT || file.startsWith(ROOT + path.sep);
  const hidden = path.relative(ROOT, file).split(path.sep).some((p) => p.startsWith('.'));
  if (!inside || hidden) return send(res, 403, 'Forbidden', 'text/plain');
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, 'Not found', 'text/plain');
    sendFile(req, res, data, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
  });
}

/** A file, or the part of it that is asked for: the browser needs parts to play the music again from the start. */
function sendFile(req, res, data, type) {
  const size = data.length, asked = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''), head = { 'Content-Type': type, 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' };
  let from = 0, to = size - 1, code = 200;
  if (asked && (asked[1] || asked[2])) {
    if (asked[1]) { from = +asked[1]; if (asked[2]) to = Math.min(to, +asked[2]); } else from = Math.max(0, size - asked[2]);
    if (from > to) { res.writeHead(416, { 'Content-Range': 'bytes */' + size }); return res.end(); }
    code = 206;
    head['Content-Range'] = 'bytes ' + from + '-' + to + '/' + size;
  }
  head['Content-Length'] = to - from + 1;
  res.writeHead(code, head);
  res.end(data.subarray(from, to + 1));
}

const server = http.createServer(async (req, res) => {
  try {
    if (!hostOk(req)) return send(res, 403, { error: 'Forbidden host' });
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) {
      if (url.pathname === '/api/ping' && req.method === 'GET') return send(res, 200, { ok: true, imported: { lines: news.lines.splice(0), names: news.names.splice(0) } });
      const origin = req.headers.origin;
      if (req.method !== 'POST' || (origin && origin !== 'http://' + req.headers.host) || req.headers['x-rome-editor'] !== '1') {
        return send(res, 403, { error: 'Forbidden' });
      }
      const body = await readBody(req);
      if (url.pathname === '/api/save') {
        const out = save(body);
        send(res, 200, out);
        return keepPlots(out.written);
      }
      if (url.pathname === '/api/commit') return send(res, 200, commit(body));
      if (url.pathname === '/api/log') {
        if (!body || typeof body !== 'object') throw new Error('No error given');
        console.log('An error in the game: ' + String(body.what).slice(0, 200) + '   (tmp/game-errors.txt)');
        logError('game', body);
        return send(res, 200, { ok: true });
      }
      return send(res, 404, { error: 'No such endpoint' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', 'text/plain');
    if (/^\/(index\.html|editor\.html)?$/.test(url.pathname)) takeUsr();
    serveStatic(req, res);
  } catch (err) {
    logError('server, ' + req.method + ' ' + String(req.url).slice(0, 200), { what: err.message || err, stack: err.stack || '' });
    send(res, 400, { error: err.message || String(err) });
  }
});

function openGame() {
  if (!ARGS.includes('--open')) return;
  const url = 'http://' + HOST + ':' + PORT + '/index.html';
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => console.log('Open ' + url + ' in the browser.')).unref();
}

server.on('error', (err) => {
  if (err.code !== 'EADDRINUSE') throw err;
  // Most likely this server is running already: open the game on it.
  http.get({ host: HOST, port: PORT, path: '/index.html' }, (res) => {
    res.resume();
    console.log(res.statusCode === 200 ? 'The server is already running.' : 'Port ' + PORT + ' is in use by another program. Try: node tools/serve.js 8766');
    if (res.statusCode === 200) openGame();
  }).on('error', () => console.log('Port ' + PORT + ' is in use by another program. Try: node tools/serve.js 8766'));
});
server.listen(PORT, HOST, () => {
  console.log('The game: http://' + HOST + ':' + PORT + '/index.html   The map editor: /editor.html   Ctrl+C stops the server.');
  takeUsr();
  openGame();
});
