/**
 * Report: what went wrong, kept and told. A classic script loaded first, so that it also hears of an error in the scripts after it.
 *
 * Every error is kept in this browser (localStorage, the last KEEP) and, when the game was opened with start.sh, sent to the
 * server, which adds it to tmp/game-errors.txt (tools/serve.js, /api/log): what it was, where, and what the game was doing.
 * Nothing leaves the computer. What the person has to know stands in a box at the top until they close it (`tell`).
 *
 * An error need not be an Error: when Firefox runs out of memory it throws the plain text "out of memory".
 */
(function (global) {
  'use strict';

  const KEY = 'rome-errors', KEEP = 30;
  const MOST = 40; // of one page: an error in every frame must not fill the log
  const MEMORY = /out of memory|allocation (failed|size overflow)|invalid (typed )?array length|CONTEXT_LOST/i;
  const counts = new Map();
  let sent = 0, box = null;

  /** What `err` says, whatever it is. */
  const text = (err) => String((err && (err.message || err.name)) || err || 'unknown error');
  const isMemory = (err) => MEMORY.test(text(err));

  /** What the game was doing, for the log. It must work when hardly anything else does. */
  function doing() {
    const out = {};
    try {
      const g = global.Rome && global.Rome.game, mode = g && g.edits && g.edits.active;
      if (g && g.plan) out.area = g.plan.limit || 'whole city';
      if (mode) out.editing = mode.title + (mode.record ? ' ' + mode.record.id : '') + (mode.drag ? ', dragging' : '');
      const m = g && g.render && g.render.renderer.info.memory;
      if (m) out.meshes = m.geometries;
      if (global.performance.memory) out.heapMB = Math.round(global.performance.memory.usedJSHeapSize / 1e6);
      out.minutes = Math.round(global.performance.now() / 6e3) / 10;
    } catch (e) { /* leave it out */ }
    return out;
  }

  /** Puts an error in the log. `where`: what was going on. */
  function add(where, err) {
    const what = text(err), n = (counts.get(where + what) || 0) + 1;
    counts.set(where + what, n);
    if (n > 1 || sent >= MOST) return; // the same again says nothing new
    sent++;
    const entry = Object.assign({ at: new Date().toISOString(), where, what, stack: String((err && err.stack) || '').split('\n').slice(0, 8).join('\n') }, doing());
    try {
      const list = JSON.parse(global.localStorage.getItem(KEY) || '[]');
      global.localStorage.setItem(KEY, JSON.stringify(list.concat(entry).slice(-KEEP)));
    } catch (e) { /* storage blocked or full */ }
    if (global.location.protocol !== 'http:') return;
    try {
      global.fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Rome-Editor': '1' }, body: JSON.stringify(entry), keepalive: true }).catch(() => {});
    } catch (e) { /* the server has stopped */ }
  }

  /** Shows `message` at the top, with `buttons` [[title, fn]] and Close. The last one told stands. */
  function tell(message, buttons) {
    if (box) box.remove();
    box = document.createElement('div');
    box.id = 'report';
    const p = document.createElement('p'), row = document.createElement('div');
    p.textContent = message;
    for (const [title, fn] of (buttons || []).concat([['Close', () => {}]])) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ui-button';
      b.textContent = title;
      b.addEventListener('click', () => { box.remove(); fn(); });
      row.append(b);
    }
    box.append(p, row);
    document.body.append(box);
  }

  const FULL = 'The browser has run out of memory. Save your changes if you can, then close every OpenRome tab, or the whole browser, and open the game again.';

  global.addEventListener('error', (e) => {
    if (!e.message && !e.error) return; // a file that could not be loaded says so itself
    const err = e.error || e.message;
    add('page', err);
    if (isMemory(err)) tell(FULL);
  });
  global.addEventListener('unhandledrejection', (e) => { add('promise', e.reason); if (isMemory(e.reason)) tell(FULL); });

  global.RomeReport = { add, tell, text, isMemory, FULL };
})(window);
