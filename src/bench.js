/**
 * Frame-rate benchmark, on only when the page is opened with ?bench (index.html?bench). It flies the camera to
 * three zoomed-out viewpoints (over the Forum, over the Colosseum valley, over the whole city), waits until
 * chunk streaming has finished, then counts frames for a few seconds and shows the average and the slowest
 * frames, plus the draw calls and triangles three.js reports. Results are shown on the screen, logged to the
 * console and kept in `window.benchResult`.
 *
 *     index.html?bench             with levels of detail (render/lod.js)
 *     index.html?bench&nolod       everything at full detail, as before the levels existed
 *     index.html?flytest           flies fast across the city (frame spikes while chunks stream in; see runFly)
 *
 * Run both in the same browser window and compare. Keep the window the same size and in front.
 */
(function (Rome) {
  'use strict';

  if (!/[?&](bench|flytest)/.test(window.location.search)) return;
  const SAMPLE_MS = 4000;
  const SETTLE_MS = 90000;

  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:8px;bottom:8px;margin:0;padding:8px 10px;background:#000c;color:#fff;font:12px monospace;z-index:99;max-width:60ch;white-space:pre-wrap';
  document.body.append(box);
  const say = (text) => { box.textContent = text; };
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const frame = () => new Promise((res) => requestAnimationFrame(res));

  async function run() {
    while (!Rome.game || !Rome.game.world || !Rome.game.player || !Rome.game.fps) await wait(200);
    const game = Rome.game, plan = game.plan, render = game.render;
    const c = plan.config.bounds;
    const colosseum = plan.get('landmarks', 'lm-0001');
    const views = [
      { name: 'Forum', x: 0, z: 0, back: 300, up: 260, pitch: -38 },
      { name: 'Colosseum valley', x: colosseum ? colosseum.position[0] : 200, z: colosseum ? colosseum.position[1] : 150, back: 350, up: 300, pitch: -38 },
      { name: 'Whole city', x: (c.minX + c.maxX) / 2, z: (c.minZ + c.maxZ) / 2, back: 900, up: 1100, pitch: -50 },
    ];
    const t = game.world.get(game.player, 'Transform');
    game.world.get(game.player, 'PlayerControlled').flying = true;
    const out = [];
    for (const v of views) {
      t.x = v.x; t.z = v.z + v.back; t.y = game.terrain.heightAt(v.x, v.z) + v.up;
      t.yaw = 0; t.pitch = (v.pitch * Math.PI) / 180;
      const start = performance.now();
      // streaming is done when its queue is empty and has stayed so for a second
      let quiet = 0;
      while (quiet < 1000 && performance.now() - start < SETTLE_MS) {
        say(v.name + ': loading chunks, ' + game.streaming.queue.length + ' left');
        await wait(250);
        quiet = game.streaming.queue.length ? 0 : quiet + 250;
      }
      await wait(500);
      const dts = [];
      let last = await frame();
      const begin = last;
      while (last - begin < SAMPLE_MS) {
        const now = await frame();
        dts.push(now - last);
        last = now;
        say(v.name + ': measuring ' + Math.round((last - begin) / 100) / 10 + ' s');
      }
      dts.sort((a, b) => a - b);
      const mean = dts.reduce((a, b) => a + b, 0) / dts.length;
      const info = render.renderer.info.render; // of the last frame, including the shadow and post passes
      const levels = { near: 0, mid: 0, far: 0 };
      for (const l of game.streaming.levels.values()) levels[l]++;
      out.push({
        view: v.name, fps: +(1000 / mean).toFixed(1), worst1pct_fps: +(1000 / dts[Math.floor(dts.length * 0.99)]).toFixed(1),
        frames: dts.length, drawCalls: info.calls, triangles: info.triangles, chunks: game.streaming.loaded.size, levels,
      });
    }
    window.benchResult = out;
    const mode = /[?&]nolod/.test(window.location.search) ? 'no levels of detail' : 'levels of detail';
    const text = 'bench (' + mode + ')\n' + out.map((r) => r.view + ': ' + r.fps + ' fps (worst 1%: ' + r.worst1pct_fps + '), ' + r.drawCalls + ' draw calls, '
      + (r.triangles / 1e6).toFixed(2) + ' M triangles, ' + r.chunks + ' chunks (near ' + r.levels.near + ', mid ' + r.levels.mid + ', far ' + r.levels.far + ')').join('\n');
    say(text);
    console.log(text);
    console.log(JSON.stringify(out));
  }

  /**
   * Flight test: the camera crosses the city twice at SPEED m/s, 150 m up, with the chunks streaming in as in play,
   * and every frame's length is kept. What matters is not the average but the spikes: a frame over 33 ms is a visible
   * hitch. Reports the 50th, 95th and 99th percentile and the worst frame, how many frames ran over 16.7 and 33 ms,
   * and the dearest chunk builds (the usual cause: a chunk built whole in one frame). A heavy new kind of building
   * near the centre or the Colosseum shows up here as a worse worst frame; compare before and after in one window.
   */
  async function runFly() {
    const SPEED = 200, ALT = 150;
    while (!Rome.game || !Rome.game.world || !Rome.game.player || !Rome.game.fps) await wait(200);
    const game = Rome.game, c = game.plan.config.bounds;
    const t = game.world.get(game.player, 'Transform');
    game.world.get(game.player, 'PlayerControlled').flying = true;
    const builds = [];
    const f = game.factories, orig = f.chunk.bind(f);
    f.chunk = (chunk, level) => { const a = performance.now(); const r = orig(chunk, level); builds.push({ chunk: chunk.key, level, ms: performance.now() - a }); return r; };
    const legs = [[c.minX + 200, c.minZ + 200, c.maxX - 200, c.maxZ - 200], [c.maxX - 200, c.minZ + 200, c.minX + 200, c.maxZ - 200]];
    const dts = [];
    for (const [x0, z0, x1, z1] of legs) {
      const len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(x1 - x0), -(z1 - z0));
      t.x = x0; t.z = z0; t.yaw = yaw; t.pitch = (-25 * Math.PI) / 180;
      let last = await frame(), run = 0;
      while (run < len) {
        const now = await frame();
        run += (SPEED * Math.min(now - last, 100)) / 1000;
        dts.push(now - last); last = now;
        const k = Math.min(run / len, 1);
        t.x = x0 + (x1 - x0) * k; t.z = z0 + (z1 - z0) * k; t.y = game.terrain.heightAt(t.x, t.z) + ALT;
        say('flight: ' + Math.round(k * 100) + '%');
      }
    }
    const s = dts.slice().sort((a, b) => a - b), q = (p) => +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1);
    builds.sort((a, b) => b.ms - a.ms);
    const out = {
      frames: dts.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), worst: +s[s.length - 1].toFixed(1),
      over16: dts.filter((d) => d > 16.7).length, over33: dts.filter((d) => d > 33.4).length,
      chunkBuilds: builds.length, buildSeconds: +(builds.reduce((a, b) => a + b.ms, 0) / 1000).toFixed(1),
      dearest: builds.slice(0, 5).map((b) => b.chunk + ' ' + b.level + ' ' + Math.round(b.ms) + ' ms'),
    };
    window.flyResult = out;
    const text = 'flight test: ' + out.frames + ' frames, p50 ' + out.p50 + ' / p95 ' + out.p95 + ' / p99 ' + out.p99 + ' / worst ' + out.worst
      + ' ms, over 16.7 ms: ' + out.over16 + ', over 33 ms: ' + out.over33 + '\n' + out.chunkBuilds + ' chunk builds, ' + out.buildSeconds
      + ' s; dearest: ' + out.dearest.join(', ');
    say(text);
    console.log(text);
    console.log(JSON.stringify(out));
  }

  if (/[?&]flytest/.test(window.location.search)) runFly(); else run();
})(window.Rome);
