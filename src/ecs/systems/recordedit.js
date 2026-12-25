/**
 * More (a tab of the editor): every kind of plan record that has no tab of its own. Which kinds those are follows from
 * plan/schema.js, so a new kind shows up here by itself. Choose the kind, then click one on the map or find it by
 * name; handles, form, undo and saving are the shared ones (ecs/systems/editsession.js). A kind that is not on the map
 * by itself (inscriptions and plantings belong to a landmark, sources to nothing) is found by name only.
 *
 * `REDRAW` says what is worked out again after a change; a kind that is not in it shows its change after Save and reload.
 */
(function (Rome) {
  'use strict';

  const REACH = 12; // m from a place or a line that still picks it
  // Kinds left out: `fragments` are outlines on the Marble Plan's wall, not in the city: editor.html has those.
  // `groundshape` and `fences` have tabs of their own, which come after this one.
  const NOT_HERE = new Set(['fragments', 'groundshape', 'fences']);

  /** By kind: what `(mode, live)` draws again; it returns chunk keys. `live`: while something is dragged. */
  const REDRAW = {
    statues: (m, live) => (live ? [] : m.plan.reindexDerived(['statues'])),
    decor: (m) => m.plan.reindexDerived(['decor']),
    tombs: (m, live) => (live ? [] : m.plan.reindexDerived(['tombs'])),
    plantings: (m) => m.plan.reindexDerived(['planting']),
    waters: (m) => { m.water(); return []; },
    watercourses: (m, live) => { m.water(); return live ? [] : m.plan.reindexDerived(['canals', 'drains']); },
    aqueducts: (m, live) => m.plan.reindexWorks(m.lastId).concat(live ? [] : m.plan.reindexDerived(['waterworks'])),
    walls: (m) => m.plan.reindexWorks(m.lastId),
    gates: (m, live) => m.plan.reindexWorks(m.lastId).concat(live ? [] : m.plan.reindexStreets(live)),
    characters: () => { if (Rome.characters) Rome.characters.refresh(); return []; },
    speech: () => { if (Rome.characters) Rome.characters.refresh(); return []; },
  };
  /** Kinds whose change also moves paving, planting or houses round them, which wait for a reload. */
  const WIDE = new Set(['waters', 'watercourses', 'aqueducts', 'walls', 'gates', 'statues', 'plantings', 'regions']);
  /** Plainer names than the schema's, for the list of kinds. */
  const TITLES = { waters: 'Rivers and pools', watercourses: 'Streams and canals', walls: 'City walls', landforms: 'Hills and valleys', decor: 'Inscriptions and gables', plantings: 'Planted grounds' };
  const NOTES = {
    regions: 'How densely the city is built inside, where no area says otherwise. Houses follow after Save and reload.',
    landforms: 'Names of hills and valleys. Nothing is drawn but the sherds of a mound; the crosshair and the map read them.',
    walls: 'The line of the wall is on the map; only its gates are drawn in the city.',
    decor: 'Lettering and painted gables. Measures are in the building\'s own frame: across, up, and the plane of the face.',
    plantings: 'Rows, hedges and beds laid out in the grounds of a landmark, measured in its own frame.',
    sources: 'The books and plans that records refer to.',
  };

  class RecordEditSystem extends Rome.systems.EditModeSystem {
    constructor(services) {
      const taken = new Set(services.session.modes.flatMap((m) => m.kinds));
      const kinds = Rome.schema.KIND_NAMES.filter((k) => !taken.has(k) && !NOT_HERE.has(k));
      kinds.sort((a, b) => !Rome.schema.KINDS[a].geometry - !Rome.schema.KINDS[b].geometry); // those on the map first
      super(services, { name: 'RecordEdit', title: 'More', kinds, shown: true });
      this.lastId = '';
    }

    get def() { return Rome.schema.KINDS[this.kind]; }
    get noun() { return this.shape === 'none' ? '' : this.shape === 'polygon' ? 'inside an outline' : 'near a mark'; }
    set noun(v) { /* follows from the kind */ }
    get newNoun() { return this.kind === 'decor' ? 'inscription' : this.def.label.toLowerCase(); }
    set newNoun(v) { /* follows from the kind */ }
    get newKind() { return this.kind; }
    set newKind(v) { /* follows from the kind */ }

    findKinds() { return [this.kind]; }
    shownKinds() { return [this.kind]; }

    setKind(kind) {
      this.draft = null;
      this.select(kind, null);
      this.kind = kind;
      this._backStale = true;
      this._key = '';
      this.session.tell();
    }

    select(kind, rec, g) {
      if (kind !== this.kind) this._backStale = true; // an undo in another kind
      super.select(kind, rec, g);
    }

    pick(ray, g) {
      if (!g || this.shape === 'none') return null;
      let best = null, rank = Infinity;
      for (const rec of this.plan.records(this.kind)) {
        const pts = this.pointsOf(this.kind, rec);
        if (!pts.length) continue;
        let r;
        if (this.shape === 'polygon') r = Rome.geom.pointInRing(g[0], g[1], pts) ? Math.abs(Rome.geom.signedArea(pts)) : Infinity; // the smallest one round the point
        else {
          r = pts.length === 1 ? Math.hypot(pts[0][0] - g[0], pts[0][1] - g[1]) : Rome.editPath.nearestOnPath(g, pts).d - (rec.width || 0) / 2;
          if (r > REACH) r = Infinity;
        }
        if (r < rank) { rank = r; best = rec; }
      }
      return best ? [this.kind, best] : null;
    }

    /** Inscriptions and plantings stand where their landmark does. */
    placeOf(kind, rec) {
      const lm = rec.landmarkId && this.plan.records('landmarks').find((l) => l.id === rec.landmarkId);
      return lm ? lm.position : super.placeOf(kind, rec);
    }

    make(kind, points) {
      const rec = super.make(kind, points);
      if (this.geometry(kind).shape === 'none' && this.def.fields.some((f) => f.key === 'landmarkId')) {
        // It belongs to the landmark nearest to what is looked at.
        const at = this.cursor || (this._eye ? [this._eye.x, this._eye.z] : [0, 0]);
        let best = Infinity;
        for (const l of this.plan.records('landmarks')) {
          const d = Rome.schema.isPoint(l.position) ? Math.hypot(l.position[0] - at[0], l.position[1] - at[1]) : Infinity;
          if (d < best) { best = d; rec.landmarkId = l.id; }
        }
      }
      return rec;
    }

    startDraft() {
      super.startDraft();
      if (this.shape === 'none') this.finishDraft();
    }

    changed(kind, id) {
      super.changed(kind, id);
      this.lastId = id || this.record.id;
    }

    reindex(live) {
      const kind = this.kind, run = REDRAW[kind];
      if (!live && WIDE.has(kind)) this.plan.derivedStale = true;
      const keys = run ? run(this, live) : [];
      // The words or colours of a piece can change without its shape: the chunk it stands in is drawn again in any case.
      const c = !live && run && this.record && this.placeOf(kind, this.record);
      if (c && this.geometry(kind).shape !== 'polygon') keys.push(this.plan.chunkCol(c[0]) + ',' + this.plan.chunkRow(c[1]));
      return keys;
    }

    controls() {
      if (this.draft) return [];
      const list = [];
      if (!this.record) {
        list.push({ label: 'What to edit', options: this.kinds.map((k) => [k, TITLES[k] || Rome.schema.KINDS[k].plural]), value: this.kind, set: (v) => this.setKind(v) });
        if (NOTES[this.kind]) list.push({ note: NOTES[this.kind] });
      }
      return list;
    }

    hint() {
      if (!this.record && !this.draft && this.shape === 'none') return 'Choose one from the list, or press N for a new ' + this.newNoun + '.';
      if (this.record && this.shape === 'none') return 'Change it in the card on the left.';
      return super.hint();
    }
  }

  Rome.systems.RecordEditSystem = RecordEditSystem;
})(window.Rome);
