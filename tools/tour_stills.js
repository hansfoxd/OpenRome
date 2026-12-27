#!/usr/bin/env node
/**
 * Still pictures of a tour, to look at every stop without flying it. Needs a browser and playwright, so it runs where those are.
 *
 *     node tools/tour_stills.js tmp/tours/x.json out/            one picture in the middle of every text, and one of the end
 *     node tools/tour_stills.js tmp/tours/x.json out/ 12 47.5    at these seconds
 *
 * `--people` at the end draws the people and animals of the streets too, which takes longer; a tour with a stop up in a flat has them anyway, as the flats
 * come with the people. `--noflats` plays it as where there are none. Pictures at the same seconds are written over, others stay.
 *
 * Writes out/0012.0.jpg and so on, and all of them on out/sheet.jpg. `CHROME` names the browser if playwright does not find one.
 */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..'), all = process.argv.slice(2), flags = all.filter((a) => a.startsWith('--')), [file, dir, ...at] = all.filter((a) => !a.startsWith('--'));
if (!dir) { console.error('usage: node tools/tour_stills.js <tour.json> <folder> [seconds ...]'); process.exit(1); }
let pw;
try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }
const tour = JSON.parse(fs.readFileSync(file, 'utf8')), cams = tour.items.filter((i) => i.track === 'camera'), end = Math.max(...tour.items.map((i) => i.t + (i.d || 0)));
const times = at.length ? at.map(Number) : tour.items.filter((i) => i.track === 'text').map((i) => i.t + i.d / 2).concat(end - 0.1);
const reach = Math.max(...cams.map((i) => Math.max(Math.abs(i.pos[0]), Math.abs(i.pos[2])))) + 300; // m from the Forum: no more of the city than the tour needs

(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.log('ERROR in the page: ' + e.message));
  page.setDefaultTimeout(600000);
  await page.goto('file://' + path.join(ROOT, 'index.html') + '?go&nosound' + (flags.includes('--people') || tour.items.some((i) => i.track === 'flats') ? '' : '&nocrowd') + '&area=' + Math.ceil(reach));
  await page.waitForFunction(() => window.Rome && Rome.game && Rome.ui.gamesOpen(Rome.game));
  if (flags.includes('--noflats')) await page.evaluate(() => { Rome.quality.saved.flats = false; return Rome.ui.flats.use(); });
  await page.keyboard.press('KeyU');
  await page.waitForFunction(() => Rome.tours && Rome.tours.active);
  await page.evaluate((t) => { const m = Rome.tours.active; m.play(Rome.tours.model.clean(t)); m.screen.show.play(false); }, tour);
  const shots = [];
  for (const t of times) {
    await page.evaluate((s) => { const show = Rome.tours.active.screen.show; show.seek(s, true); show.hold(); }, t);
    await page.waitForFunction(() => !Rome.tours.active.screen.show.wait);
    await page.waitForTimeout(1500); // the light and the last pieces
    const f = String(t.toFixed(1)).padStart(6, '0') + '.jpg';
    await page.screenshot({ path: path.join(dir, f), type: 'jpeg', quality: 80 });
    shots.push([t, f]);
    console.log(f);
  }
  const sheet = await browser.newPage({ viewport: { width: 1460, height: 400 } });
  const pic = (f) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64');
  await sheet.setContent('<body style="margin:0;background:#222;color:#fff;font:14px sans-serif;display:grid;grid-template-columns:repeat(3,480px);gap:8px;padding:4px">' + shots.map(([t, f]) => `<div><img width=480 src="${pic(f)}"><br>${t.toFixed(1)} s</div>`).join(''));
  await sheet.screenshot({ path: path.join(dir, 'sheet.jpg'), type: 'jpeg', quality: 80, fullPage: true });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
