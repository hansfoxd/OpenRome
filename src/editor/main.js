/** Entry point for editor.html. */
(function (Rome) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const UNDERLAY_KEY = 'rome.editor.underlay.v1';
  const LEGEND_KEY = 'rome.editor.legend.v1';

  const doc = new Rome.PlanDoc(Rome.data.snapshot());
  const files = new Rome.PlanFiles();
  const map = new Rome.MapView($('map'), doc);
  const panel = new Rome.Panel($('panel'), doc, map);
  const legend = new Rome.Legend($('legend'), map);
  Rome.editor = { doc, files, map, panel, legend };

  // Tracing image placement is remembered between sessions (the image is not).
  try {
    Object.assign(map.underlay, JSON.parse(localStorage.getItem(UNDERLAY_KEY) || '{}'));
  } catch (err) {
    /* start with defaults */
  }
  map.saveUnderlay = () => {
    const { x, z, mpp, rotationDeg, opacity } = map.underlay;
    try {
      localStorage.setItem(UNDERLAY_KEY, JSON.stringify({ x, z, mpp, rotationDeg, opacity }));
    } catch (err) {
      /* not essential */
    }
  };

  // ---- toolbar -----------------------------------------------------------

  const toolButtons = Array.from(document.querySelectorAll('[data-tool]'));
  function setTool(tool) {
    map.setTool(tool);
    for (const b of toolButtons) b.classList.toggle('on', b.dataset.tool === tool);
  }
  for (const b of toolButtons) b.addEventListener('click', () => setTool(b.dataset.tool));

  $('snap').addEventListener('change', (e) => {
    map.snap = e.target.checked;
  });
  $('relief').addEventListener('change', (e) => {
    map.relief = e.target.checked;
    map.redraw();
    legend.render();
  });
  // The legend stays as it was left: shown, unless it was switched off.
  let legendOn = true;
  try {
    legendOn = localStorage.getItem(LEGEND_KEY) !== 'off';
  } catch (err) {
    /* shown by default */
  }
  $('legendOn').checked = legendOn;
  $('legend').hidden = !legendOn;
  $('legendOn').addEventListener('change', (e) => {
    $('legend').hidden = !e.target.checked;
    try {
      localStorage.setItem(LEGEND_KEY, e.target.checked ? 'on' : 'off');
    } catch (err) {
      /* not essential */
    }
  });
  $('undo').addEventListener('click', () => doc.undo());
  $('redo').addEventListener('click', () => doc.redo());
  $('fit').addEventListener('click', () => {
    const b = doc.config.bounds;
    map.fit(b.minX, b.minZ, b.maxX, b.maxZ);
  });

  const status = $('status');
  let notice = '';
  function setNotice(text) {
    notice = text;
    refresh();
  }

  function refresh() {
    const n = doc.dirty.size;
    $('save').disabled = n === 0;
    $('save').textContent = files.dir ? 'Save' : 'Save (download)';
    $('undo').disabled = doc.undoStack.length === 0;
    $('redo').disabled = doc.redoStack.length === 0;
    $('connect').hidden = !files.supported;
    $('connect').textContent = files.dir ? 'Project folder connected' : 'Connect project folder';
    $('discard').hidden = n === 0;
    $('commit').hidden = !files.server;
    $('commit').disabled = n > 0 || files.savedNames.size === 0;
    const state = n ? 'Unsaved changes in ' + Array.from(doc.dirty).map((f) => f + '.js').join(', ') + '.' : 'All changes saved.';
    status.textContent = [notice, doc.draftError, state].filter(Boolean).join(' ');
    document.title = (n ? '* ' : '') + 'OpenRome plan editor';
  }
  doc.onChange(refresh);

  async function save() {
    const names = Array.from(doc.dirty);
    if (!names.length) return;
    try {
      const mode = await files.save(doc, names);
      doc.markSaved(names);
      const kept = files.notes ? ' ' + files.notes : '';
      setNotice(mode === 'folder'
        ? 'Saved to data/city. Reload the game to see it.' + kept
        : 'Downloaded your changes as rome-edits-….json. Move that file into the usr folder of the project; the next start of the server (start.sh) puts it into the plan.');
    } catch (err) {
      setNotice('Not saved: ' + err.message);
    }
  }
  $('save').addEventListener('click', save);

  $('commit').addEventListener('click', async () => {
    const names = Array.from(files.savedNames);
    const message = window.prompt('Commit message for ' + names.map((f) => f + '.js').join(', '), 'Edit ' + names.join(', ') + ' in the plan editor');
    if (message === null) return;
    try {
      const out = await files.commit(message);
      setNotice(out.committed ? 'Committed: ' + out.message : out.message);
    } catch (err) {
      setNotice('Not committed: ' + err.message);
    }
    refresh();
  });

  $('connect').addEventListener('click', async () => {
    try {
      await files.connect();
      setNotice('Project folder connected. Save now writes straight into data/city.');
    } catch (err) {
      if (err.name !== 'AbortError') setNotice(err.message);
    }
  });

  $('discard').addEventListener('click', () => {
    doc.discardDraft();
    window.removeEventListener('beforeunload', warn);
    location.reload();
  });

  function warn(e) {
    if (doc.dirty.size) e.preventDefault();
  }
  window.addEventListener('beforeunload', warn);

  // ---- map and keyboard --------------------------------------------------

  map.onSelect = (sel) => {
    if (sel) panel.tab = 'selection';
    panel.render();
  };

  const coords = $('coords');
  map.onCursor = (p) => {
    const cfg = doc.config;
    let text = 'x ' + p[0].toFixed(2) + '  z ' + p[1].toFixed(2) + ' m';
    if (map.terrain.field) text += '   ground ' + map.terrain.heightAt(p[0], p[1]).toFixed(1) + ' m';
    if (Rome.frames.hasAnchor(cfg.anchor)) {
      const g = Rome.frames.worldToGeo(cfg.anchor, p[0], p[1]);
      text += '   lat ' + g[0].toFixed(6) + '  lon ' + g[1].toFixed(6);
    }
    text += '   chunk ' + Math.floor((p[0] - cfg.bounds.minX) / cfg.chunkSize) + ', ' + Math.floor((p[1] - cfg.bounds.minZ) / cfg.chunkSize);
    coords.textContent = text;
  };

  const toolKeys = { v: 'select', f: 'footprints', s: 'streets', l: 'landmarks', w: 'waters', c: 'watercourses', a: 'aqueducts', h: 'landforms', m: 'walls', p: 'gates', i: 'fills', r: 'regions', n: 'filllines', b: 'neighbourhoods', t: 'statues', e: 'characters' };
  window.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
      return;
    }
    const t = e.target;
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) doc.redo();
      else doc.undo();
    } else if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      doc.redo();
    } else if (map.key(e)) {
      e.preventDefault();
    } else if (e.key === 'Escape') {
      setTool('select');
    } else if (!mod && toolKeys[e.key.toLowerCase()]) {
      setTool(toolKeys[e.key.toLowerCase()]);
    }
  });

  // ---- start -------------------------------------------------------------

  if (doc.restoredDraft) notice = 'Restored unsaved changes from your last session.';
  files.restore().then(refresh);
  setTool('select');
  panel.render();
  refresh();
})(window.Rome);
