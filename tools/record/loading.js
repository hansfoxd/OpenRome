#!/usr/bin/env node
/**
 * Makes the film behind the loading screens: `node tools/record/loading.js` records a street of the Viminal at first light with tools/record.js
 * and writes src/ui/loading-loop.webm and its first picture, src/ui/loading-still.webp. Run it again when that street has changed.
 *
 * The last LAP seconds run over into those before the first picture, so that the film goes round without a jump. It has no sound.
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');

const EYE = [804.1, 58.7, -642.6], AIM = [806.7, 59, -648.2], HOUR = 4, WEATHER = 'overcast', LOOK = 'hazy';
const SETTLED = 27; // s until the clouds have come up and stand
const LENGTH = 12, LAP = 1.5, FPS = 30; // s, s
const QUALITY = 22; // of VP9: lower is better and larger

const UI = path.resolve(__dirname, '../../src/ui'), FFMPEG = process.env.FFMPEG || 'ffmpeg', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openrome-loading-'));
function run(program, args) {
  const r = spawnSync(program, args, { cwd: dir, stdio: 'inherit' });
  if (r.status !== 0) throw new Error(path.basename(program) + ' failed');
}
try {
  const end = SETTLED + LENGTH + LAP + 10, camera = (n, t) => ({ n, track: 'camera', t, d: 0, pos: EYE, yaw: 0, pitch: 0, zoom: 1, join: 'glide', at: AIM });
  const tour = { id: 'loading', name: 'loading', about: '', by: '', items: [camera(1, 0), camera(2, end), { n: 3, track: 'light', t: 0, d: 0, hour: HOUR, weather: WEATHER }, { n: 4, track: 'light', t: end, d: 0, hour: HOUR, weather: WEATHER }] };
  fs.writeFileSync(path.join(dir, 'view.json'), JSON.stringify(tour));
  run(process.execPath, [path.resolve(__dirname, '../record.js'), '--file', 'view.json', '--out', dir, '--size', '1080', '--fps', String(FPS), '--from', '1', '--to', String(end - 5), '--plain', '--look', LOOK]);
  const film = fs.readdirSync(dir).find((f) => f.endsWith('.mp4'));
  run(FFMPEG, ['-v', 'error', '-ss', String(SETTLED), '-t', String(LENGTH + LAP), '-i', film, '-an', '-filter_complex',
    '[0:v]split[a][b];[a]trim=0:' + LAP + ',setpts=PTS-STARTPTS,settb=1/' + FPS + '[head];[b]trim=' + LAP + ',setpts=PTS-STARTPTS,settb=1/' + FPS + '[rest];[rest][head]xfade=transition=fade:duration=' + LAP + ':offset=' + (LENGTH - LAP) + ',format=yuv420p',
    '-c:v', 'ffv1', 'round.mkv']);
  const vp9 = ['-v', 'error', '-y', '-i', 'round.mkv', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', String(QUALITY), '-g', String(LENGTH * FPS), '-row-mt', '1', '-threads', '8', '-cpu-used', '1', '-an'];
  run(FFMPEG, [...vp9, '-pass', '1', '-f', 'null', '-']);
  run(FFMPEG, [...vp9, '-pass', '2', path.join(UI, 'loading-loop.webm')]);
  run(FFMPEG, ['-v', 'error', '-y', '-i', 'round.mkv', '-frames:v', '1', '-c:v', 'libwebp', '-quality', '84', path.join(UI, 'loading-still.webp')]);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
