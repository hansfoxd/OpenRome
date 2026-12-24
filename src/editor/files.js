/**
 * Saving plan files without a server.
 *
 * Best: when the page is served by tools/serve.js (http://127.0.0.1:8765), files
 * are written by that local server, which can also commit them to git.
 * Otherwise the File System Access API. The person picks the project folder
 * once and the editor writes data/city/*.js in place (Chrome and Edge).
 * Fallback: the changes are downloaded as one file, rome-edits-<time>.json, to be put into the project's usr/ folder:
 * tools/serve.js merges what it finds there into data/city/ when it starts or the page is loaded.
 *
 * Others may have written to the same files since the page was loaded, so a save never replaces a file as a whole:
 * what was changed here is merged into what the file holds now (src/plan/merge.js), by the server or, for the project
 * folder, here. `notes` says after a save what met: fields changed on both sides (what was edited here stands),
 * and `renamed` gives new records that had to take another id.
 *
 * `lost` says that the server the page came from does not answer (`check`); what was changed stays in the page meanwhile.
 */
(function (Rome) {
  'use strict';

  const DB = 'rome-editor';
  const STORE = 'handles';
  const KEY = 'cityDir';
  const SERVER = { server: true }; // stands in for a folder handle when tools/serve.js is running

  const ALIVE = 'src/rome.js'; // asked for its head only: /api/ping would hand out what was taken from usr/
  const WAIT_MS = 4000; // a server that takes longer counts as gone

  async function api(path, body) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Rome-Editor': '1' },
      body: JSON.stringify(body),
    }).catch(() => { throw new Error('the server does not answer. Your changes are still here: run start.sh in the project folder, then save again.'); });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error || 'The editor server refused (' + res.status + ').');
    return out;
  }

  function idb(mode, fn) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open(DB, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req && req.result);
        tx.onerror = () => reject(tx.error);
      };
    });
  }

  class PlanFiles {
    constructor() {
      this.supported = typeof window.showDirectoryPicker === 'function';
      this.dir = null;
      this.server = false;
      this.lost = false;
      this.ready = false; // `restore` has looked for a server or folder
      this.base = {}; // the files as this page last knew them, by name; until a save, as they were loaded
      this.notes = '';
      this.renamed = {}; // { file: { id: new id } } of the last save
      this.page = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); // marks the downloads of one page
      this.imported = ''; // what the server took from usr/ since it was last asked
      this.savedNames = new Set(); // written through the server since the last commit (kept in localStorage: the game reloads after saving)
      try {
        for (const n of JSON.parse(localStorage.getItem('rome-uncommitted') || '[]')) this.savedNames.add(n);
      } catch (err) {
        /* none */
      }
    }

    _remember() {
      try {
        localStorage.setItem('rome-uncommitted', JSON.stringify(Array.from(this.savedNames)));
      } catch (err) {
        /* not essential */
      }
    }

    /** A save would reach the project. */
    get linked() { return !!this.dir && !this.lost; }

    /** Asks whether the server is still there. True if that has changed since the last time. */
    async check() {
      if (!this.server) return false;
      const there = () => fetch(ALIVE, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(WAIT_MS) }).then((res) => res.ok, () => false);
      const lost = !(await there()) && !(await there()), was = this.lost; // twice, or one that is only busy would count as gone
      this.lost = lost;
      return lost !== was;
    }

    /** Picks up the folder chosen in an earlier session, if the browser kept it. */
    async restore() {
      const found = await this._restore();
      this.ready = true;
      return found;
    }

    async _restore() {
      if (location.protocol === 'http:') {
        try {
          const res = await fetch('/api/ping', { cache: 'no-store' });
          const out = res.ok ? await res.json() : {};
          if (out.ok) {
            if (out.imported && out.imported.lines.length) {
              this.imported = out.imported.lines.join('\n');
              for (const n of out.imported.names) this.savedNames.add(n);
              this._remember();
            }
            this.server = true;
            this.supported = false; // no folder picker needed
            this.dir = SERVER;
            return true;
          }
        } catch (err) {
          /* a plain static server: fall through */
        }
      }
      if (!this.supported) return false;
      try {
        this.dir = (await idb('readonly', (s) => s.get(KEY))) || null;
      } catch (err) {
        this.dir = null;
      }
      return !!this.dir;
    }

    /** Asks for the project folder. Must be called from a click. */
    async connect() {
      const picked = await window.showDirectoryPicker({ id: 'rome-project', mode: 'readwrite' });
      let dir = null;
      try {
        dir = await (await picked.getDirectoryHandle('data')).getDirectoryHandle('city');
      } catch (err) {
        if (picked.name === 'city') dir = picked;
      }
      if (!dir) throw new Error('That folder has no data/city inside it. Pick the folder that holds index.html.');
      this.dir = dir;
      try {
        await idb('readwrite', (s) => s.put(dir, KEY));
      } catch (err) {
        /* the folder still works for this session */
      }
    }

    /** File `name` as this page last knew it. */
    baseOf(name) {
      return this.base[name] === undefined ? Rome.data.get(name) : this.base[name];
    }

    /** After a save: what is here is what the next save compares with, under the ids the new records were given. */
    _saved(doc, name, sent, result) {
      const renamed = result.renamed || {};
      if (Object.keys(renamed).length) {
        this.renamed[name] = renamed;
        for (const list of [sent, doc.data[name]]) for (const r of list) if (renamed[r.id]) r.id = renamed[r.id];
      }
      this.base[name] = sent;
      if (result.clashes.length) {
        this.notes += (this.notes ? '\n' : '') + name + '.js was also changed by someone else. Your version was kept for: '
          + result.clashes.map((c) => c.title + ' (' + c.what + ')').join('; ') + '.' + (result.backup ? ' The other version is in ' + result.backup + '.' : '');
      }
    }

    /** Writes the named files. Returns 'folder' or 'download'. Call from a click. */
    async save(doc, names) {
      this.notes = '';
      this.renamed = {};
      const sent = {};
      for (const name of names) sent[name] = JSON.parse(JSON.stringify(doc.data[name]));
      if (this.dir === SERVER) {
        const files = {}, base = {};
        for (const name of names) {
          files[name] = Rome.schema.serialize(name, sent[name]);
          base[name] = this.baseOf(name);
        }
        const out = await api('/api/save', { files, base });
        if (!out.merged) this.notes = 'This server is an old one that cannot merge. Stop it and run node tools/serve.js again.';
        else for (const name of names) this._saved(doc, name, sent[name], out.merged[name]);
        for (const name of names) this.savedNames.add(name);
        this._remember();
        return 'folder';
      }
      if (this.dir) {
        if ((await this.dir.queryPermission({ mode: 'readwrite' })) !== 'granted') {
          if ((await this.dir.requestPermission({ mode: 'readwrite' })) !== 'granted') {
            throw new Error('The browser was not allowed to write to the project folder.');
          }
        }
        for (const name of names) {
          const file = await this.dir.getFileHandle(name + '.js', { create: true });
          const there = await (await file.getFile()).text();
          const result = there.trim() ? Rome.merge.three(this.baseOf(name), sent[name], Rome.merge.read(there)) : { value: sent[name], clashes: [] };
          const out = await file.createWritable();
          await out.write(Rome.schema.serialize(name, result.value));
          await out.close();
          this._saved(doc, name, sent[name], result);
        }
        return 'folder';
      }
      const saved = new Date().toISOString(), files = {};
      for (const name of names) {
        files[name] = Rome.merge.changes(this.baseOf(name), sent[name]);
        this.base[name] = sent[name]; // the next download carries only what is changed after this one
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ rome: 'edits', page: this.page, saved, files })], { type: 'application/json' }));
      a.download = 'rome-edits-' + saved.slice(0, 19).replace(/[:T]/g, '-') + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      return 'download';
    }
  }

  /** Commits the files saved through the server to git. Resolves to the server's answer. */
  PlanFiles.prototype.commit = async function (message) {
    if (!this.server) throw new Error('Commit needs the local server: run node tools/serve.js and open the page from it.');
    const names = Array.from(this.savedNames);
    if (!names.length) return { ok: true, committed: false, message: 'Nothing saved to commit.' };
    const out = await api('/api/commit', { names, message });
    this.savedNames.clear();
    this._remember();
    return out;
  };

  /**
   * Reads GeoJSON (longitude, latitude) into plan records through the anchor.
   * Polygons become footprints, lines become streets and points become
   * landmarks. Properties whose names match a schema field are kept.
   */
  function importGeoJSON(doc, json) {
    const anchor = doc.config.anchor;
    if (!Rome.frames.hasAnchor(anchor)) throw new Error('Set the anchor latitude and longitude first.');
    const toWorld = (c) => Rome.frames.geoToWorld(anchor, c[1], c[0]).map((v) => Math.round(v * 1000) / 1000);
    const summary = { footprints: 0, streets: 0, landmarks: 0, skipped: 0, holes: 0 };

    const features = json.type === 'FeatureCollection' ? json.features
      : json.type === 'Feature' ? [json] : [{ type: 'Feature', geometry: json, properties: {} }];

    const fieldsFor = (kind, props) => {
      const out = {};
      for (const f of Rome.schema.KINDS[kind].fields) {
        if (props && props[f.key] !== undefined && props[f.key] !== null) out[f.key] = props[f.key];
      }
      return out;
    };
    const add = (kind, key, geometry, props) => {
      doc.create(kind, Object.assign(fieldsFor(kind, props), { [key]: geometry }));
      summary[kind]++;
    };
    const polygon = (rings, props) => {
      const ring = rings[0].map(toWorld);
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (ring.length > 1 && first[0] === last[0] && first[1] === last[1]) ring.pop();
      if (rings.length > 1) summary.holes += rings.length - 1;
      add('footprints', 'polygon', ring, props);
    };

    for (const f of features) {
      const g = f && f.geometry;
      if (!g) {
        summary.skipped++;
        continue;
      }
      const c = g.coordinates;
      if (g.type === 'Polygon') polygon(c, f.properties);
      else if (g.type === 'MultiPolygon') c.forEach((p) => polygon(p, f.properties));
      else if (g.type === 'LineString') add('streets', 'points', c.map(toWorld), f.properties);
      else if (g.type === 'MultiLineString') c.forEach((l) => add('streets', 'points', l.map(toWorld), f.properties));
      else if (g.type === 'Point') add('landmarks', 'position', toWorld(c), f.properties);
      else summary.skipped++;
    }
    return summary;
  }

  Rome.PlanFiles = PlanFiles;
  Rome.importGeoJSON = importGeoJSON;
})(window.Rome);
