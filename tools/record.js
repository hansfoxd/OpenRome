#!/usr/bin/env node
/**
 * Records the guided tours as videos for YouTube.
 *
 *     node tools/record.js              lists the tours
 *     node tools/record.js 1            records the first tour of the list
 *     node tools/record.js 2 5 tour-0011    several, one after the other
 *     node tools/record.js all          all of them
 *
 * Each tour is drawn frame by frame in a browser without a window (tools/record/page.js), with a clock that waits for each picture, so the video is
 * smooth however long a frame takes. The sound is evened out, loud places softer and quiet ones louder, and set to the loudness of YouTube (tools/record/level.js). Beside each video comes a text for its description: what it is, the chapters and the credits (tools/record/credits.txt).
 *
 *   --out <folder>      where they go; without it OpenRome in your folder for videos
 *   --size 2160         height of the picture: 2160 (4K), 1440 or 1080
 *   --fps 60            60 or 30
 *   --sign "<text>"     the words in the corner at the bottom left; without it those of the loading screen of the game, --sign "" for none
 *   --from 30 --to 45   only these seconds of the tour, to try something, without what comes before and after: the title belongs to second 0
 *   --notitle           without the name of the tour at the start; where the tour itself begins with it, it is left out anyway
 *   --plain             the picture alone: no logo, no title, no words of the tour
 *   --look <name>       a look of the settings (clear, gentle, painted, hazy) instead of the usual one
 *   --encoder <name>    an encoder of ffmpeg, instead of the first that works here
 *   --file <json>       a tour from a file instead of those of the game
 *   --software          also where the browser has no graphics card, which is very slow
 *
 * It needs ffmpeg, and Chrome or Chromium (`CHROME` and `FFMPEG` name others). No npm, no packages.
 */
'use strict';
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), { spawn, spawnSync } = require('child_process'), level = require('./record/level.js');

const ROOT = path.resolve(__dirname, '..'), PAGE = path.join(__dirname, 'record');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.webm': 'video/webm', '.mp3': 'audio/mpeg' };
const QUIET = 10 * 60, STUCK = 2 * 60; // s without a sign of life after which a recording is given up: while the city loads, and once it draws
const LOUD = -14, PEAK = -1.5; // LUFS and dBTP: YouTube turns down what is louder, and leaves what is softer as it is

// ------------------------------------------------------------------ what is asked for

const args = process.argv.slice(2), opt = { size: 2160, fps: 60 }, wanted = [];
for (let i = 0; i < args.length; i++) {
  const m = /^--(out|size|fps|sign|from|to|look|encoder|file)$/.exec(args[i]);
  if (m) { if (args[++i] === undefined) stop('--' + m[1] + ' needs a value'); opt[m[1]] = args[i]; } else if (/^--(notitle|plain|software)$/.test(args[i])) opt[args[i].slice(2)] = true;
  else if (args[i].startsWith('--')) stop('There is no ' + args[i] + '. See the top of tools/record.js');
  else wanted.push(args[i]);
}
for (const k of ['size', 'fps', 'from', 'to']) if (opt[k] !== undefined && !(opt[k] = +opt[k]) && opt[k] !== 0) stop('--' + k + ' needs a number');
const width = Math.round((opt.size * 16) / 9 / 4) * 4, height = opt.size;
if (height % 4 || height < 360 || height > 2160) stop('--size is a height from 360 to 2160 that can be divided by four');

function stop(text) { console.error(text); process.exit(1); }

/** The tours of the game, in the order of the list. */
function tours() {
  let list = [];
  new Function('Rome', fs.readFileSync(path.join(ROOT, 'data/city/tours.js'), 'utf8'))({ data: { define: (name, value) => { list = value; } } });
  return list;
}

const list = opt.file ? [JSON.parse(fs.readFileSync(opt.file, 'utf8'))] : tours();
const lengthOf = (t) => Math.max(...t.items.map((i) => i.t + (i.d || 0)));
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
if (!wanted.length && !opt.file) {
  list.forEach((t, i) => console.log(String(i + 1).padStart(3) + '  ' + clock(lengthOf(t)) + '  ' + t.name));
  console.log('\nnode tools/record.js <number>    records one; "all" records them all');
  process.exit(0);
}
const chosen = opt.file || wanted.includes('all') ? list : wanted.map((q) => list[q - 1] || list.find((t) => t.id === q) || stop('There is no tour ' + q));

// ------------------------------------------------------------------ the programs it needs

/** The folder for videos of whoever runs this, under whatever name. */
function videos() {
  const r = spawnSync('xdg-user-dir', ['VIDEOS'], { encoding: 'utf8' }), dir = r.status === 0 && r.stdout.trim();
  return dir && dir !== os.homedir() ? dir : path.join(os.homedir(), 'Videos');
}

function findBrowser() {
  if (process.env.CHROME) return [process.env.CHROME];
  const names = ['google-chrome-stable', 'google-chrome', 'chromium-browser', 'chromium', 'brave-browser', 'microsoft-edge-stable', 'vivaldi-stable'];
  const dirs = (process.env.PATH || '').split(path.delimiter).concat('/Applications/Google Chrome.app/Contents/MacOS');
  for (const n of names.concat('Google Chrome')) for (const d of dirs) { const f = path.join(d, n); if (fs.existsSync(f)) return [f]; }
  for (const id of ['com.google.Chrome', 'org.chromium.Chromium']) if (spawnSync('flatpak', ['info', id]).status === 0) return ['flatpak', 'run', '--filesystem=' + os.tmpdir(), id];
  return stop('No Chrome or Chromium was found. Install one, or say where it is: CHROME=/path/to/chrome node tools/record.js ...');
}

const FFMPEG = process.env.FFMPEG || 'ffmpeg', CARD = '/dev/dri/renderD128';
const rate = Math.round((height / 2160) ** 1.5 * (opt.fps > 30 ? 80 : 55)); // Mbit/s: above what YouTube asks for (53 to 68 for 4K at 60), as it packs the video once more
const onCard = (name, more) => ({ name, before: ['-vaapi_device', CARD], args: ['-vf', 'format=nv12,hwupload', '-c:v', name, '-rc_mode', 'VBR', '-b:v', rate + 'M', '-maxrate', rate * 1.5 + 'M', '-bufsize', rate * 2 + 'M', ...more] });
const ENCODERS = [
  onCard('hevc_vaapi', ['-tag:v', 'hvc1']),
  onCard('h264_vaapi', ['-profile:v', 'high']),
  onCard('av1_vaapi', []),
  { name: 'libx264', args: ['-c:v', 'libx264', '-preset', 'fast', '-profile:v', 'high', '-crf', '16', '-maxrate', rate * 1.5 + 'M', '-bufsize', rate * 3 + 'M', '-bf', '2', '-pix_fmt', 'yuv420p'] },
  { name: 'libsvtav1', args: ['-c:v', 'libsvtav1', '-preset', '9', '-crf', '20', '-pix_fmt', 'yuv420p'] },
];

/** The first encoder that makes a picture of this size here. */
function findEncoder() {
  if (spawnSync(FFMPEG, ['-version']).status !== 0) stop('ffmpeg was not found. Install it, or say where it is: FFMPEG=/path/to/ffmpeg node tools/record.js ...');
  for (const e of ENCODERS) {
    if (opt.encoder && opt.encoder !== e.name) continue;
    const r = spawnSync(FFMPEG, ['-v', 'error', ...(e.before || []), '-f', 'lavfi', '-i', 'testsrc2=s=' + width + 'x' + height + ':r=' + opt.fps, '-frames:v', '5', ...e.args, '-f', 'null', '-'], { encoding: 'utf8' });
    if (r.status === 0) return e;
    if (opt.encoder) stop(e.name + ' does not work here:\n' + r.stderr);
  }
  return stop('This ffmpeg has no encoder that works here. One of these is needed: ' + ENCODERS.map((e) => e.name).join(', '));
}

// ------------------------------------------------------------------ one tour

const left = new Set(); // what has to go when this ends: functions
const clean = () => { for (const f of [...left].reverse()) { left.delete(f); try { f(); } catch (e) { /* gone already */ } } };
process.on('exit', clean);
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { console.log('\nStopped. Nothing of the unfinished tour is kept.'); process.exit(130); });

const read = (req) => new Promise((res, rej) => { const all = []; req.on('data', (c) => all.push(c)).on('end', () => res(Buffer.concat(all))).on('error', rej); });

function ffmpeg(params, input) {
  const p = spawn(FFMPEG, ['-hide_banner', '-nostdin', '-y', ...params], { stdio: [input ? 'pipe' : 'ignore', 'ignore', 'pipe'] });
  let said = '';
  p.stderr.on('data', (d) => { said = (said + d).slice(-20000); });
  p.ended = new Promise((res, rej) => { p.on('error', rej).on('close', (code) => (code === 0 ? res(said) : rej(new Error('ffmpeg stopped (' + code + '):\n' + said.slice(-2000))))); });
  p.ended.catch(() => {}); // told where it is waited for
  if (input) p.stdin.on('error', () => {});
  return p;
}

async function record(tour, number, dir, browser, encoder) {
  const name = String(number).padStart(2, '0') + ' ' + tour.name.replace(/[\/\\:*?"<>|]/g, '').trim() + (opt.from || opt.to ? ' (' + (opt.from || 0) + ' to ' + (opt.to || 'end') + ' s)' : '');
  const file = path.join(dir, name + '.mp4'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'openrome-record-')), picture = path.join(dir, '.' + name + '.part.mkv'), sound = path.join(tmp, 'sound.f32'), part = path.join(dir, '.' + name + '.part.mp4');
  const tidy = () => { for (const f of [picture, part]) fs.rmSync(f, { force: true }); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); };
  left.add(tidy);

  const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), signed = /<p id="signature">([^<]*)</.exec(home);
  const job = { id: tour.id, tour, width, height, fps: opt.fps, from: opt.from, to: opt.to, plain: opt.plain, look: opt.look, title: opt.notitle || opt.plain ? '' : tour.name, sign: opt.plain ? '' : opt.sign !== undefined ? opt.sign : signed ? signed[1] : '', software: opt.software };
  const video = ffmpeg([...(encoder.before || []), '-f', 'rawvideo', '-pix_fmt', 'nv12', '-s', width + 'x' + height, '-r', String(opt.fps), '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-i', 'pipe:0',
    ...encoder.args, '-g', String(Math.round(opt.fps / 2)), '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', picture], true);
  left.add(() => video.kill('SIGKILL'));

  const key = require('crypto').randomBytes(12).toString('hex'), start = Date.now(), waiting = new Map();
  let turn = 0, total = 0, begun = 0, alive = Date.now(), shown = 0, end;
  const result = new Promise((res, rej) => { end = { res, rej }; });
  video.ended.then(() => { if (!end.over) end.rej(new Error('the encoder stopped too early')); }, end.rej);
  const say = (text) => { if (process.stdout.isTTY) process.stdout.write('\r\x1b[K  ' + text); else console.log('  ' + text); };

  /** What the page tells. */
  function hear(m) {
    if (m.what === 'loading') say('loading the city');
    else if (m.what === 'card') { total = m.total; begun = Date.now(); say('drawing ' + total + ' frames with ' + m.card); } else if (m.what === 'error') console.log('\n  ! in the game: ' + m.text);
    else if (m.what === 'at') {
      const share = m.done / total, step = process.stdout.isTTY ? 0 : 0.05;
      if (share < shown + step) return;
      shown = share;
      const gone = (Date.now() - begun) / 1000;
      say(Math.floor(share * 100) + '%, ' + (m.done / gone).toFixed(1) + ' frames a second, about ' + clock((gone / share) * (1 - share)) + ' left');
    } else if (m.what === 'done') end.res(m);
    else if (m.what === 'failed') end.rej(new Error(m.text));
  }
  /** Gives the frames to the encoder in their order, and answers each when it has room for the next. */
  function pass() {
    while (waiting.has(turn)) {
      const { bytes, done } = waiting.get(turn);
      waiting.delete(turn++);
      if (video.stdin.write(bytes)) done(); else video.stdin.once('drain', done);
    }
  }
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x'), own = '/record-' + key + '/', send = (code, body, type) => { res.writeHead(code, { 'Content-Type': type || 'text/plain', 'Cache-Control': 'no-store' }); res.end(body); };
    try {
      if (req.headers.host !== '127.0.0.1:' + server.address().port) return send(403, 'Forbidden');
      if (url.pathname.startsWith(own)) {
        const what = url.pathname.slice(own.length);
        alive = Date.now();
        if (what === 'job') return send(200, JSON.stringify(job), TYPES['.json']);
        if (req.method === 'POST') {
          const body = await read(req);
          if (what === 'frame') await new Promise((done) => { waiting.set(+url.searchParams.get('n'), { bytes: body, done }); pass(); });
          else if (what === 'sound') fs.writeFileSync(sound, body);
          else if (what === 'tell') hear(JSON.parse(body.toString()));
          return send(200, 'ok');
        }
        return send(200, fs.readFileSync(path.join(PAGE, path.basename(what))), TYPES[path.extname(what)]);
      }
      const at = path.resolve(ROOT, '.' + decodeURIComponent(url.pathname));
      if (req.method !== 'GET' || !at.startsWith(ROOT + path.sep) || path.relative(ROOT, at).split(path.sep).some((p) => p.startsWith('.'))) return send(403, 'Forbidden');
      return fs.readFile(at, (err, data) => (err ? send(404, 'Not found') : send(200, data, TYPES[path.extname(at)] || 'application/octet-stream')));
    } catch (err) { return send(500, err.message); }
  });
  await new Promise((res) => server.listen(0, '127.0.0.1', res));
  left.add(() => { server.close(); server.closeAllConnections(); });

  const chrome = spawn(browser[0], [...browser.slice(1), '--headless=new', '--user-data-dir=' + path.join(tmp, 'browser'), '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--mute-audio', '--window-size=1920,1200', '--force-device-scale-factor=1', '--hide-scrollbars',
    '--use-angle=' + (opt.software ? 'swiftshader' : process.platform === 'linux' ? 'gl-egl' : 'default'), ...(opt.software ? ['--enable-unsafe-swiftshader'] : []), '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--js-flags=--max-old-space-size=8192 --expose-gc',
    ...(process.env.CHROME_FLAGS || '').split(' ').filter(Boolean), 'http://127.0.0.1:' + server.address().port + '/record-' + key + '/page.html'], { stdio: ['ignore', 'ignore', 'pipe'], detached: process.platform !== 'win32' });
  let grumble = '';
  chrome.stderr.on('data', (d) => { grumble = (grumble + d).slice(-3000); });
  chrome.on('error', end.rej).on('exit', (code) => end.rej(new Error('the browser closed (' + code + ')\n' + grumble)));
  const quit = () => { try { process.kill(-chrome.pid, 'SIGKILL'); } catch (e) { chrome.kill('SIGKILL'); } };
  left.add(quit);
  const watch = setInterval(() => { const most = begun && !opt.software ? STUCK : QUIET; if (Date.now() - alive > most * 1000) end.rej(new Error('the browser has been silent for ' + most / 60 + ' minutes; its page may have crashed')); }, 5000);
  try {
    console.log(name + ' (' + clock(lengthOf(tour)) + ', ' + width + ' x ' + height + ', ' + opt.fps + ' frames a second, ' + encoder.name + ')');
    const m = await result;
    end.over = true;
    say('putting picture and sound together');
    video.stdin.end();
    await video.ended;
    const raw = ['-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', sound];
    // The fader first (record/level.js), then all of it louder or softer by the same amount; a limiter catches the loudest blows, at twice the rate so that none slips through between two samples.
    const { peak } = level(sound, m.leaps);
    const heard = (await ffmpeg([...raw, '-af', 'loudnorm=I=' + LOUD + ':TP=' + PEAK + ':print_format=json', '-f', 'null', '-']).ended).match(/\{[^{}]*\}/), found = heard ? JSON.parse(heard[0]) : {};
    const gain = Number.isFinite(+found.input_i) ? Math.min(LOUD - found.input_i, PEAK - peak + 6) : 0;
    const fade = opt.to ? '' : ',afade=t=out:st=' + (m.seconds - 2.5) + ':d=2.5';
    await ffmpeg(['-i', picture, ...raw, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...(encoder.name === 'hevc_vaapi' ? ['-tag:v', 'hvc1'] : []), '-af', 'volume=' + gain.toFixed(2) + 'dB,aresample=96000,alimiter=limit=' + (10 ** (PEAK / 20)).toFixed(3) + ':level=false,aresample=48000' + fade, '-c:a', 'aac', '-b:a', '384k', '-movflags', '+faststart', '-metadata', 'title=' + tour.name, part]).ended;
    fs.renameSync(part, file);
    fs.writeFileSync(path.join(dir, name + '.txt'), describe(tour, m.chapters));
    const took = (Date.now() - start) / 1000, size = fs.statSync(file).size;
    say('done in ' + clock(took) + ': ' + file + ' (' + (size / 1e9).toFixed(2) + ' GB, ' + Math.round((size * 8) / m.seconds / 1e6) + ' Mbit/s)' + (m.errors ? ', with ' + m.errors + ' errors in the game' : '') + '\n');
  } finally {
    end.over = true;
    clearInterval(watch);
    clean();
  }
}

/** The text for the description on YouTube. Chapters begin at 0:00 and last 10 s or more, or YouTube shows none. */
function describe(tour, chapters) {
  const marks = [{ t: 0, title: chapters.length && chapters[0].t < 10 ? chapters[0].title : tour.name }];
  for (const c of chapters) if (c.t - marks[marks.length - 1].t >= 10) marks.push(c);
  return tour.name + '\n\n' + (tour.about || '') + '\n\nCHAPTERS\n' + marks.map((c) => clock(c.t) + ' ' + c.title).join('\n') + '\n\n' + fs.readFileSync(path.join(PAGE, 'credits.txt'), 'utf8');
}

(async () => {
  const dir = path.resolve(opt.out || path.join(videos(), 'OpenRome')), browser = findBrowser(), encoder = findEncoder();
  if (dir === ROOT || dir.startsWith(ROOT + path.sep)) { const kept = path.relative(ROOT, dir).split(path.sep)[0]; if (kept !== 'tmp') stop('Videos are too large for the folder of the game. Choose another with --out'); }
  fs.mkdirSync(dir, { recursive: true });
  for (const t of chosen) await record(t, opt.file ? 1 : list.indexOf(t) + 1, dir, browser, encoder);
})().catch((err) => { console.error('\n' + (err.message || err)); process.exit(1); });
